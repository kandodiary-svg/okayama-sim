"""v114: 道路のなめらかな高さの面（路面 DEM）を段ごとに作り、車線をそこへ合わせる。

症状: 市内全域で、交差点・坂道・高架の路面が折れて、黒っぽい切れ端・段・まだら・浮いた白線が見えた（青江、国道30号、牛窓線の坂など）。
      原因: 車線の高さに元データの凸凹（交差する道どうしで 0.5〜1m の食い違い、途中のこぶ）があり、PLATEAU の路面にも小さな折れがある。
直し方: 車線の 1m おきの点を段に分ける（橋 bridges.json の上・踏切の前後 60m は除く。それぞれ別の仕組みが形を決める）
        G: 地上（地面から −2.5〜2.5m、持ち上げていない）  A: 高架・持ち上げた道（地面から 2.5m より上、または持ち上げた升）  B: 地下・切り通し（−2.5m より下）
      段ごとに
      1. 点の NEAR m 以内の 1m 升を「その段の路面の升」とする。
      2. 各升の観測: PLATEAU の道路の面（消していない平らな三角形）の点のうち、近い車線の高さ ±1.2m の中央値（重み 1）、無ければ車線の点の中央値（重み 0.3）。
      3. 200m の区画ごとに（16m 重ねて）、観測との差の二乗＋λ×（2 階差分）² を最小にする高さ H を解く（λ=30。波長 10m 以下の凸凹を消す）。
         勾配が 15%（8m 以内の車線の勾配 ×1.3＋3% の方が大きければそれ）を超える所（高さの違う道が隣り合う所。面が段を坂でつないでしまう）は H を使わない。
      4. その段の車線・交差点の中の線の点を H へ（|y−H| < 1.2m の点だけ。区間の端は 8m かけてなめらかに）。
出力: data の traffic を書き換え、H を DEM_OUT（既定 /tmp/w/road_dem.npz。x0, z0, nx, nz, H_G / H_A / H_B（cm, int16, 無い升は -32768））に保存。
      dem_pack.py が画面用の data/road_dem.bin にする。hole_fill.py・gap_fill.py は H_G を使う。
使い方: python3 road_dem.py <data_dir>   （bridge_kit.py・level_crossing.py の後。続けて dem_pack.py → drive_fit.py → conform.py → unkill_draped.py → mark_hidden_kill.py → hole_fill.py → gap_fill.py
      → mark_align_kill.py → GAP_ALL=1 gap_fill.py（v115））
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import diags, csr_matrix
from scipy.sparse.linalg import spsolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Geo, Lift
import rail_clearance as RC

MASK = os.environ.get("DEM_MASK", "grad")
GH = 2.5; STEEP = 0.15; BAND = 1.2; LAM = 30.0; TILE = 200; OV = 16; BLEND = 8.0
NEARS = {"G": 10, "A": 8, "B": 8}
OUTP = os.environ.get("DEM_OUT", "/tmp/w/road_dem.npz")


def dens(p, step=1.0):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
    if s[-1] < 1e-6: return p[:1].copy(), np.zeros(1)
    t = np.arange(0, s[-1] + 1e-6, step)
    return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])], t


def level_ctx(DATA, T=None):
    """点の段の判定 cls(Q) → 'S'（除く: 橋の上・踏切の前後）/ 'G' / 'A' / 'B' の配列"""
    RC.DATA = DATA; D = RC.load_drive(); T = T or load(DATA)
    LF = Lift(os.path.join(DATA, "lift.json"))
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"] if os.path.exists(os.path.join(DATA, "bridges.json")) else []
    BP = np.vstack([np.array(b["p"]).reshape(-1, 3) for b in BJ]) if BJ else np.zeros((1, 3)) + 1e9; bt = cKDTree(BP[:, [0, 2]])
    # 床版の半幅（中心線の点ごとの左右の大きい方 + 1m）。たもと・周りの路面はこちらで直す（踏切・橋スレッドとの分担 2026-12-05）
    BR = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ]) if BJ else np.zeros(1)
    JR = json.load(open(os.path.join(DATA, "jr.json"))); RP, _ = RC.rails(JR); rt = cKDTree(RP[:, [0, 2]])
    def cls(Q):
        d1, i1 = bt.query(Q[:, [0, 2]], distance_upper_bound=14); d2, i2 = rt.query(Q[:, [0, 2]], distance_upper_bound=60)
        ib = np.minimum(i1, len(BP) - 1)
        sk = (np.isfinite(d1) & (d1 < BR[ib]) & (np.abs(BP[ib, 1] - Q[:, 1]) < 3.0)) | \
             (np.isfinite(d2) & (np.abs(RP[np.minimum(i2, len(RP) - 1), 1] - Q[:, 1]) < 3.0))   # 橋の床版の上・踏切の前後 60m（下をくぐる道・線路の上の道は除かない）
        lift = LF.dy(Q[:, 0], Q[:, 1], Q[:, 2], np.zeros(len(Q), bool)) if LF.R else np.zeros(len(Q))
        g = RC.ground_at(D, Q[:, 0], Q[:, 2]); h = Q[:, 1] - g
        out = np.full(len(Q), "G")
        out[(np.abs(lift) > 0.05) | (h > GH)] = "A"; out[h < -GH] = "B"; out[sk] = "S"
        return out
    return T, cls


def lane_points(T, cls, conns=True):
    """段ごとの車線（と交差点の中の線）の 1m おきの点"""
    P = collections.defaultdict(list)
    for kind in (("L", "C") if conns else ("L",)):
        for e in T["lanes" if kind == "L" else "conns"]:
            if len(e["p"]) < 2: continue
            q, _ = dens(np.asarray(e["p"], float)); c = cls(q)
            for s in "GABS": P[s].append(q[c == s])
    return {s: np.vstack(v) if v else np.zeros((0, 3)) for s, v in P.items()}


def solve(M, OBS, WT, nz, nx):
    from scipy import ndimage
    H = np.full((nz, nx), np.nan, np.float32)
    for tj in range(0, nz, TILE):
        for ti in range(0, nx, TILE):
            j0 = max(0, tj - OV); j1 = min(nz, tj + TILE + OV); i0 = max(0, ti - OV); i1 = min(nx, ti + TILE + OV)
            m = M[j0:j1, i0:i1]
            if not m.any(): continue
            ob = OBS[j0:j1, i0:i1]; wt = WT[j0:j1, i0:i1]
            if not (wt > 0).any(): continue
            idxm = -np.ones(m.shape, int); cj, ci = np.nonzero(m); idxm[cj, ci] = np.arange(len(cj)); N = len(cj)
            rows = []; cols = []; vals = []; r = 0
            for dj, di in ((0, 1), (1, 0)):   # 2 階差分（x 方向・z 方向）。3 升とも升の中にある所だけ
                a = idxm[:-2 * dj if dj else None, :-2 * di if di else None]
                b = idxm[dj:(-dj if dj else None), di:(-di if di else None)]
                c = idxm[2 * dj:, 2 * di:]
                sh = (min(a.shape[0], b.shape[0], c.shape[0]), min(a.shape[1], b.shape[1], c.shape[1]))
                a = a[:sh[0], :sh[1]]; b = b[:sh[0], :sh[1]]; c = c[:sh[0], :sh[1]]
                ok = (a >= 0) & (b >= 0) & (c >= 0); a = a[ok]; b = b[ok]; c = c[ok]; k = len(a)
                rr = np.arange(r, r + k); rows += [rr, rr, rr]; cols += [a, b, c]; vals += [np.ones(k), -2 * np.ones(k), np.ones(k)]; r += k
            Dm = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(r, N)) if r else csr_matrix((0, N))
            w = wt[cj, ci].astype(float); d = np.nan_to_num(ob[cj, ci].astype(float))
            w = np.where(np.isnan(ob[cj, ci]), 0, w) + 1e-4   # 観測の無い升もほんの少し（近くの観測で埋めた値へ）
            if (w < 1e-3).any():
                fill = ndimage.distance_transform_edt(np.isnan(ob), return_distances=False, return_indices=True)
                d = np.where(np.isnan(ob[cj, ci]), ob[fill[0], fill[1]][cj, ci], d); d = np.nan_to_num(d)
            h = spsolve((diags(w) + LAM * (Dm.T @ Dm)).tocsc(), w * d)
            sub = np.full(m.shape, np.nan, np.float32); sub[cj, ci] = h
            a0 = tj - j0; b0 = ti - i0; H[tj:min(nz, tj + TILE), ti:min(nx, ti + TILE)] = sub[a0:a0 + min(TILE, nz - tj), b0:b0 + min(TILE, nx - ti)]
    return H


def main():
    DATA = sys.argv[1]; G = Geo(DATA)
    T, cls = level_ctx(DATA); L, C = T["lanes"], T["conns"]
    PS = lane_points(T, cls); print({s: len(v) for s, v in PS.items()}, flush=True)
    ROI = [float(v) for v in os.environ["ROI"].split(",")] if os.environ.get("ROI") else None   # 試験用: 範囲だけ解く（traffic は書かない）
    if ROI:
        for s in list(PS): q = PS[s]; PS[s] = q[(q[:, 0] > ROI[0] - 40) & (q[:, 0] < ROI[2] + 40) & (q[:, 2] > ROI[1] - 40) & (q[:, 2] < ROI[3] + 40)]
    allp = np.vstack([PS[s] for s in "GAB"]); NM = max(NEARS.values())
    x0 = int(np.floor(allp[:, 0].min())) - NM - 2; z0 = int(np.floor(allp[:, 2].min())) - NM - 2
    nx = int(np.ceil(allp[:, 0].max())) - x0 + NM + 3; nz = int(np.ceil(allp[:, 2].max())) - z0 + NM + 3
    from scipy import ndimage
    from orphan_road import lattice
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]
    # PLATEAU の道路の面の平らな三角形（消していないもの）
    TRS = []
    for c in G.S["chunks"]:
        if c["layer"] != "road": continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        Tr = V[:n * 3].reshape(-1, 3, 3); kl = CL.get(c["file"] + ":" + str(c["pos"]))
        keep = np.ones(n, bool)
        if kl: kl = np.array(kl); keep[kl[kl < n]] = False
        nn = np.cross(Tr[:, 1] - Tr[:, 0], Tr[:, 2] - Tr[:, 0]); Ln = np.linalg.norm(nn, axis=1)
        keep &= (Ln > 1e-6) & (np.abs(nn[:, 1]) / np.maximum(Ln, 1e-9) > 0.985)
        if keep.any(): TRS.append(Tr[keep].astype(np.float32))
    TRS = np.concatenate(TRS); print("flat road triangles", len(TRS), flush=True)
    E = np.max([np.hypot(*(TRS[:, a_] - TRS[:, b_])[:, [0, 2]].T) for a_, b_ in ((0, 1), (1, 2), (2, 0))], axis=0)
    MM = np.minimum(40, np.maximum(1, np.ceil(E))).astype(int)
    cx = np.floor(TRS[:, :, 0].mean(1)).astype(np.int64) - x0; cz = np.floor(TRS[:, :, 2].mean(1)).astype(np.int64) - z0
    inb = (cx >= 0) & (cz >= 0) & (cx < nx) & (cz < nz)
    # 車線の縦断勾配（点の前後 3m）の、8m 以内の最大（段 s）
    QG = []
    for e in L:
        if len(e["p"]) < 2: continue
        q, t = dens(np.asarray(e["p"], float))
        if len(q) < 7: continue
        gr = np.abs(q[6:, 1] - q[:-6, 1]) / np.maximum(1e-6, t[6:] - t[:-6]); q = q[3:-3]
        c = cls(q); QG.append(np.c_[q, gr, (c == "G") * 1 + (c == "A") * 2 + (c == "B") * 3])
    QG = np.vstack(QG)
    def lane_grade(s):
        q = QG[QG[:, 4] == " GAB".index(s)]; g = np.full((nz, nx), -1.0, np.float32)
        q = q[(q[:, 0] >= x0) & (q[:, 0] < x0 + nx) & (q[:, 2] >= z0) & (q[:, 2] < z0 + nz)]
        np.maximum.at(g, (np.floor(q[:, 2]).astype(int) - z0, np.floor(q[:, 0]).astype(int) - x0), q[:, 3].astype(np.float32))
        g = ndimage.grey_dilation(g, size=(17, 17)); g[g < 0] = np.nan; return g
    out = {}
    for s in "GAB":
        GP = PS[s]; NEAR = NEARS[s]
        if not len(GP): continue
        M = np.zeros((nz, nx), bool); M[np.floor(GP[:, 2]).astype(int) - z0, np.floor(GP[:, 0]).astype(int) - x0] = True
        yy, xx = np.mgrid[-NEAR:NEAR + 1, -NEAR:NEAR + 1]; M = ndimage.binary_dilation(M, (xx * xx + yy * yy) <= NEAR * NEAR)
        print(s, "cells", int(M.sum()), flush=True)
        key = (np.floor(GP[:, 2]).astype(np.int64) - z0) * nx + np.floor(GP[:, 0]).astype(np.int64) - x0
        o = np.lexsort((GP[:, 1], key)); ks = key[o]; ys = GP[o, 1]
        uk, st0, cnt = np.unique(ks, return_index=True, return_counts=True)
        LV = np.full((nz, nx), np.nan, np.float32); LV.flat[uk] = ys[st0 + cnt // 2]
        idx = ndimage.distance_transform_edt(np.isnan(LV), return_distances=False, return_indices=True)
        LVf = LV[idx[0], idx[1]]; del idx
        KEY = []; YS = []
        M2 = ndimage.binary_dilation(M, iterations=2)
        near = np.zeros(len(TRS), bool); near[inb] = M2[cz[inb], cx[inb]]; near |= MM > 4; del M2   # 重心が段の升の近く（大きな三角形はすべて）
        for m in np.unique(MM[near]):
            B, _ = lattice(int(m)); Q = np.einsum("pk,tkd->tpd", B, TRS[near & (MM == m)]).reshape(-1, 3)
            jj = np.floor(Q[:, 2]).astype(np.int64) - z0; ii = np.floor(Q[:, 0]).astype(np.int64) - x0
            ins = (jj >= 0) & (ii >= 0) & (jj < nz) & (ii < nx); jj = jj[ins]; ii = ii[ins]; Q = Q[ins]
            ins = M[jj, ii]; jj = jj[ins]; ii = ii[ins]; Q = Q[ins]
            ok2 = np.abs(Q[:, 1] - LVf[jj, ii]) < BAND
            KEY.append((jj[ok2] * nx + ii[ok2]).astype(np.int64)); YS.append(Q[ok2, 1].astype(np.float32))
        del LVf
        KEY = np.concatenate(KEY); YS = np.concatenate(YS); print(s, "surface samples", len(KEY), flush=True)
        o = np.lexsort((YS, KEY)); KEY = KEY[o]; YS = YS[o]
        uk, st0, cnt = np.unique(KEY, return_index=True, return_counts=True)
        OBS = np.full((nz, nx), np.nan, np.float32); WT = np.zeros((nz, nx), np.float32)
        OBS.flat[uk] = YS[st0 + cnt // 2]; WT.flat[uk] = 1.0; del KEY, YS
        lm = np.isnan(OBS) & ~np.isnan(LV); OBS[lm] = LV[lm]; WT[lm] = 0.3; del LV
        H = solve(M, OBS, WT, nz, nx); del M
        RES = np.where(WT >= 1.0, np.abs(H - OBS), 0); RES = np.nan_to_num(RES, nan=0); del OBS, WT
        # 勾配が 15% を超える所（高さの違う道が隣り合い、面が段をなめらかにつないだ所）は面を使わない（2m 広げる）
        gx = np.zeros(H.shape, np.float32); gz = np.zeros(H.shape, np.float32)
        gx[:, 2:-2] = (H[:, 4:] - H[:, :-4]) / 4; gz[2:-2, :] = (H[4:, :] - H[:-4, :]) / 4
        # 車線そのものが急な所（山道の坂）は、車線の勾配 ×1.3＋3% までは使う
        LGs = lane_grade(s); lim = np.where(np.isfinite(LGs), np.maximum(STEEP, LGs * 1.3 + 0.03), STEEP)
        if MASK == "res":   # v116: 面が観測（PLATEAU の路面）から 0.25m 以上離れた所（高さの違う道の境目）と、とても急な所だけ使わない。
            #               勾配だけで決めると、橋の取り付けの坂の横の平らな道まで広く抜けて、たもとの舗装が浮いたまま残った
            steep = ndimage.binary_dilation(RES > 0.25, iterations=1) | ndimage.binary_dilation(np.nan_to_num(np.hypot(gx, gz), nan=0) > np.maximum(lim, 0.30), iterations=1)
        else:
            steep = ndimage.binary_dilation(np.nan_to_num(np.hypot(gx, gz), nan=0) > lim, iterations=2)
        del gx, gz, lim, LGs, RES
        print(s, "steep cells", int((steep & np.isfinite(H)).sum()), flush=True); H[steep] = np.nan; del steep
        out["H_" + s] = np.where(np.isnan(H), -32768, np.round(H * 100)).astype(np.int16); del H
        print(s, "solved", flush=True)
    np.savez_compressed(OUTP, x0=x0, z0=z0, nx=nx, nz=nz, **out)
    print("dem saved", OUTP, flush=True)
    if ROI: return
    # 4. 車線を段ごとの H へ
    def Hat(s, x, z):
        i = np.floor(x).astype(int) - x0; j = np.floor(z).astype(int) - z0
        ok = (i >= 0) & (j >= 0) & (i < nx) & (j < nz); r = np.full(len(x), np.nan)
        if "H_" + s not in out: return r
        v = out["H_" + s][j[ok], i[ok]].astype(float); v[v == -32768] = np.nan; r[ok] = v / 100; return r
    st = collections.Counter(); dev = []
    old_end = {}; moved = set()
    for kind, arr in (("L", L), ("C", C)):
        for k, e in enumerate(arr):
            p = np.asarray(e["p"], float)
            if len(p) < 2: continue
            c = cls(p); tgt = np.full(len(p), np.nan)
            for s in "GAB":
                m = c == s
                if m.any(): h = Hat(s, p[m, 0], p[m, 2]); tgt[m] = np.where(np.isfinite(h) & (np.abs(p[m, 1] - h) < BAND), h, np.nan)
            if not np.isfinite(tgt).any(): continue
            s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
            good = np.isfinite(tgt); dlt = np.where(good, tgt - p[:, 1], 0.0)
            if not good.all():   # 合わせない点へは、近い合わせた点の差を BLEND m かけて 0 へ
                gs = s_[good]; gd = dlt[good]
                for q in np.where(~good)[0]:
                    k2 = np.argmin(np.abs(gs - s_[q])); dd = abs(gs[k2] - s_[q])
                    dlt[q] = gd[k2] * 0.5 * (1 + np.cos(np.pi * min(1.0, dd / BLEND)))
            if np.abs(dlt).max() < 0.01: continue
            if kind == "L": old_end[k] = (float(p[0, 1]), float(p[-1, 1]))
            else: moved.add(k)
            dev.append(np.abs(dlt[good]))
            for q in range(len(p)): e["p"][q][1] = float(p[q, 1] + dlt[q])
            st[kind] += 1
    # 動かしていない交差点の中の線の端を、両端の車線に合わせる
    nc = 0
    for k, c in enumerate(C):
        if k in moved: continue
        da = db = 0.0
        if c["a"] in old_end: da = float(L[c["a"]]["p"][-1][1]) - old_end[c["a"]][1]
        if c["b"] in old_end: db = float(L[c["b"]]["p"][0][1]) - old_end[c["b"]][0]
        if abs(da) < 0.005 and abs(db) < 0.005: continue
        for q in range(len(c["p"])):
            u = q / max(1, len(c["p"]) - 1); c["p"][q][1] = float(c["p"][q][1] + da * (1 - u) + db * u)
        nc += 1
    dv = np.concatenate(dev) if dev else np.zeros(1)
    print("snapped", dict(st), "other conns shifted", nc, "|dy| p50 %.2f p95 %.2f max %.2f" % (np.percentile(dv, 50), np.percentile(dv, 95), dv.max()))
    save(T, DATA)


if __name__ == "__main__":
    main()
