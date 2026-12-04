"""v108: 画面の路面（道路の面・白線・橋）を車線の高さに合わせる升（data/conform.bin）を作る。

症状: 車線の高さを路面に合わせても（v107）、PLATEAU の立体交差の坂の面がくしゃくしゃに折れている所・段差がある所では、
      なめらかな車線が路面より沈む／浮く点が 1.2 万点残った（岡山西バイパス、国道2号の立体交差など）。
直し方: 逆に、路面を車線に合わせる。車線の点（0.5m おき）で、画面の路面の段のうち車線に近い段の高さ lv と、
      車線の高さとの差 dl = y − lv を求め、差のある点（|dl| > 0.1m）の 6m 以内の 1m 升に、
      近い車線の点の (lv, dl, 重み w) を段ごとに（最大 3 段）書く。w は車線から 2.4m までは 1、6m で 0。
      画面側（Conform）は、各頂点で高さが近い段の dl を w を掛けて足す（道路の面・白線で段から離れた頂点は、
      段の高さ＋dl へ寄せる＝くしゃくしゃの面を平らにする）。差の無い車線の点も dl=0 として使う（周りの路面を動かさない）。
出力: data/conform.bin（deflate）: int32 n, m | int32 key[n]（(z+16384)*32768 + x+16384、昇順）| int16 lv[m] | int16 dl[m] | uint8 cnt[n] | uint8 w[m]
使い方: python3 conform.py <data_dir>   （lift.json・traffic を作り終えた後。surface_check.py は conform も含めて調べる）
"""
import os, sys, zlib, struct, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Surf

FLAG = 0.1; R_IN = 2.4; R_OUT = 6.0; MAXD = 4.0


def samples(T, step):
    P = []
    # v110: 高架と地上を直接つなぐ急な交差点の中の線（元データの誤り）の周り 30m だけ、急坂の点で路面を引っ張らない
    X = []
    for c in T["conns"]:
        q = np.asarray(c["p"], float); sl = np.hypot(*np.diff(q[:, [0, 2]], axis=0).T).sum(); dy = abs(q[-1, 1] - q[0, 1])
        if dy > 2.5 and dy / max(sl, 1.0) > 0.09: X.append(q)
    xt = cKDTree(np.vstack(X)[:, [0, 2]]) if X else None
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = np.asarray(e["p"], float); s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
            if s[-1] < 0.1: continue
            t = np.arange(0, s[-1] + 1e-6, step)
            Q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]
            # v110: 急すぎる坂（前後 2.5m で 9% 超）の点のうち、上の線の周りのものでは路面を引っ張らない（路面が折れて切れ端に見えた）
            ya = np.interp(t - 2.5, s, p[:, 1]); yb = np.interp(t + 2.5, s, p[:, 1]); sp = np.minimum(t + 2.5, s[-1]) - np.maximum(t - 2.5, 0)
            steep = np.abs(yb - ya) / np.maximum(sp, 0.5) > 0.09
            if xt is not None and steep.any(): steep &= np.isfinite(xt.query(Q[:, [0, 2]], distance_upper_bound=30.0)[0])
            else: steep[:] = False
            P.append(Q[~steep])
    return np.vstack(P)


def measure(S, P):
    """各点の (近い段の高さ lv, 差 dl)。段が無い・4m 以上離れている点は nan"""
    lv = np.full(len(P), np.nan)
    order = np.lexsort((P[:, 2] // 800, P[:, 0] // 800))
    for j in order:
        x, y, z = P[j]; L = S.levels(x, z)
        if len(L):
            k = int(np.argmin(np.abs(L - y)))
            if abs(L[k] - y) < MAXD: lv[j] = L[k]
    return lv, P[:, 1] - lv


def main():
    DATA = sys.argv[1]
    T = load(DATA); S = Surf(DATA, conform=False)
    # 1. 2m おきで差のある所を探す
    P2 = samples(T, 2.0); lv2, dl2 = measure(S, P2)
    bad = np.isfinite(dl2) & (np.abs(dl2) > FLAG)
    print("pass1 pts", len(P2), "with diff", int(bad.sum()))
    # 2. その周り（12m 以内）を 0.5m おきで
    P = samples(T, 0.5); bt = cKDTree(P2[bad][:, [0, 2]])
    d, _ = bt.query(P[:, [0, 2]], distance_upper_bound=12.0); P = P[np.isfinite(d)]
    lv, dl = measure(S, P)
    ok = np.isfinite(lv); P = P[ok]; lv = lv[ok]; dl = dl[ok]
    flag = np.abs(dl) > FLAG
    print("pass2 pts", len(P), "with diff", int(flag.sum()))
    np.savez(os.environ.get("CF_CACHE", "/tmp/conform_pass.npz"), P=P, lv=lv, dl=dl)
    build(DATA, P, lv, dl)


def build(DATA, P, lv, dl):
    flag = np.abs(dl) > FLAG
    # 3. 升: 差のある点の R_OUT 以内（1m の格子に塗って広げる）
    from scipy import ndimage
    F = P[flag]; x0 = int(np.floor(F[:, 0].min())) - 8; z0 = int(np.floor(F[:, 2].min())) - 8
    nx = int(np.ceil(F[:, 0].max())) - x0 + 9; nz = int(np.ceil(F[:, 2].max())) - z0 + 9
    G = np.zeros((nz, nx), bool); G[np.floor(F[:, 2]).astype(int) - z0, np.floor(F[:, 0]).astype(int) - x0] = True
    r = int(np.ceil(R_OUT)); yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; G = ndimage.binary_dilation(G, (xx * xx + yy * yy) <= (R_OUT + 0.5) ** 2)
    cz, cx = np.nonzero(G); del G
    cells = np.c_[cx + x0, cz + z0]; print("candidate cells", len(cells))
    st = cKDTree(P[:, [0, 2]]); Y = P[:, 1]
    keys = []; cnt = []; E = []
    B = 400000
    for b0 in range(0, len(cells), B):
        c = cells[b0:b0 + B]; cen = c + 0.5
        d, ix = st.query(cen, k=16, distance_upper_bound=R_OUT)
        ok = np.isfinite(d); ixs = np.where(ok, ix, 0)
        yA = Y[ixs[:, 0]]
        oth = ok & (np.abs(Y[ixs] - yA[:, None]) > 2.0)
        has_b = oth.any(1); kb = np.argmax(oth, 1)
        # 3 段目（A とも B とも 2m 以上違う）
        yB = Y[ixs[np.arange(len(c)), kb]]
        oth3 = oth & (np.abs(Y[ixs] - yB[:, None]) > 2.0)
        has_c = oth3.any(1); kc = np.argmax(oth3, 1)
        ent = []
        for has, k in ((ok[:, 0], np.zeros(len(c), int)), (has_b, kb), (has_c, kc)):
            j = ixs[np.arange(len(c)), k]; dd = d[np.arange(len(c)), k]
            w = np.where(dd <= R_IN, 1.0, np.clip((R_OUT - dd) / (R_OUT - R_IN), 0, 1))
            keep = has & np.isfinite(dd) & (w * np.abs(dl[j]) >= 0.015)
            ent.append((keep, np.round(lv[j] * 100), np.round(dl[j] * 100), np.round(w * 100)))
        n_e = sum(e[0].astype(int) for e in ent)
        sel = n_e > 0
        for q in np.where(sel)[0]:
            keys.append((int(c[q, 1]) + 16384) * 32768 + int(c[q, 0]) + 16384); cnt.append(int(n_e[q]))
            for keep, a, b_, w_ in ent:
                if keep[q]: E.append((int(a[q]), int(b_[q]), int(w_[q])))
    keys = np.array(keys, np.int64); o = np.argsort(keys, kind="stable")
    # 並べ替えに合わせて entries も
    offs = np.r_[0, np.cumsum(cnt)]; cnt = np.array(cnt)
    E = np.array(E, np.int64).reshape(-1, 3)
    assert (np.diff(keys) > 0).all()   # 升は z, x の順に作るので、もう並んでいる
    Eo = E
    keys = keys[o]; cnt = cnt[o]
    n, m = len(keys), len(Eo)
    raw = struct.pack("<ii", n, m) + keys.astype("<i4").tobytes() + Eo[:, 0].astype("<i2").tobytes() + Eo[:, 1].astype("<i2").tobytes() \
        + cnt.astype("u1").tobytes() + Eo[:, 2].astype("u1").tobytes()
    open(os.path.join(DATA, "conform.bin"), "wb").write(zlib.compress(raw, 9))
    print("cells", n, "entries", m, "bytes", len(raw), "->", os.path.getsize(os.path.join(DATA, "conform.bin")),
          "| |dl| >0.3:", int((np.abs(dl) > 0.3).sum()), ">1.0:", int((np.abs(dl) > 1.0).sum()))


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[2] == "--cached":
        Z = np.load(os.environ.get("CF_CACHE", "/tmp/conform_pass.npz")); build(sys.argv[1], Z["P"], Z["lv"], Z["dl"])
    else: main()
