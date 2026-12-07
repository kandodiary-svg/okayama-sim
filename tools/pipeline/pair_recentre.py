"""v125: 幅の狭い対面通行の道で、片方の車線だけが PLATEAU の路面の上を通り、もう片方が路面の外（法面・草地の上）を通っている所を直す。

症状: 百間川の堤防の坂道 (6506,53) で、幅 3.6m の坂道に対面の 2 車線が 3.5m 離れて置かれ、東側の車線が坂道の外の
      法面の上 0.5〜1m を通っていた。その車線に沿って敷いた舗装の帯（lift.json decks t=1）が坂道と堤防の上の道の間に浮き、
      縁から壁が垂れて、ぎざぎざの段に見えた。
直し方: 路面に乗っている方の車線 A の点ごとに、横方向に PLATEAU の路面（A の高さ ±0.5m、消した三角形を除く）がどこまで続くかを見て
      路面の中心と幅を出し（なめらかにする）、2 本の車線を中心 ±min(元の間隔/2, max(0.9, 幅/2−0.9)) に置き直す。
      高さは両方とも A の高さ（A は路面の上）。両端の 12m は元の位置へなめらかにつなぐ（交差点の中の線はそのまま）。
      2 本に沿った舗装の帯（t=1）は、帯の点ごとに近い方の車線の移動量だけ動かし、高さも合わせる。
使い方: python3 pair_recentre.py <data_dir> A B [A B ...]   （A = 路面に乗っている方の車線番号）
"""
import os, sys, json
import numpy as np
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Geo

TAPER = 12.0


def road_raster(DATA, box):
    """box (x0, z0, x1, z1) の中の、消していない PLATEAU の道路の三角形を 0.25m 升に描く（升ごとの高さの最小・最大）"""
    sc = json.load(open(os.path.join(DATA, "scene.json"))); G = Geo(DATA)
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]
    x0, z0, x1, z1 = box; st = 0.25; nx = int((x1 - x0) / st) + 1; nz = int((z1 - z0) / st) + 1
    TOP = np.full((nz, nx), -1e4); BOT = np.full((nz, nx), 1e4)
    for c in sc["chunks"]:
        if c["layer"] != "road": continue
        b = c.get("bbox")
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        Tr = V[:n * 3].reshape(-1, 3, 3)
        if Tr[:, :, 0].max() < x0 or Tr[:, :, 0].min() > x1 or Tr[:, :, 2].max() < z0 or Tr[:, :, 2].min() > z1: continue
        kl = CL.get(c["file"] + ":" + str(c["pos"]), [])
        if kl: m = np.ones(len(Tr), bool); m[[k for k in kl if k < len(Tr)]] = False; Tr = Tr[m]
        Tr = Tr[(np.ptp(Tr[:, :, 1], 1) < 2.0) & (Tr[:, :, 0].max(1) > x0) & (Tr[:, :, 0].min(1) < x1) & (Tr[:, :, 2].max(1) > z0) & (Tr[:, :, 2].min(1) < z1)]
        for t in Tr:
            lo = np.floor((t[:, [0, 2]].min(0) - [x0, z0]) / st).astype(int); hi = np.ceil((t[:, [0, 2]].max(0) - [x0, z0]) / st).astype(int)
            lo = np.maximum(lo, 0); hi = np.minimum(hi, [nx - 1, nz - 1])
            if (hi < lo).any(): continue
            I, J = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
            px = x0 + (I + 0.5) * st; pz = z0 + (J + 0.5) * st
            a, b_, c_ = t[0], t[1], t[2]
            d = (b_[2] - c_[2]) * (a[0] - c_[0]) + (c_[0] - b_[0]) * (a[2] - c_[2])
            if abs(d) < 1e-9: continue
            l1 = ((b_[2] - c_[2]) * (px - c_[0]) + (c_[0] - b_[0]) * (pz - c_[2])) / d
            l2 = ((c_[2] - a[2]) * (px - c_[0]) + (a[0] - c_[0]) * (pz - c_[2])) / d; l3 = 1 - l1 - l2
            m = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
            if not m.any(): continue
            y = l1 * a[1] + l2 * b_[1] + l3 * c_[1]
            jj, ii = J[m], I[m]; TOP[jj, ii] = np.maximum(TOP[jj, ii], y[m]); BOT[jj, ii] = np.minimum(BOT[jj, ii], y[m])
    return dict(x0=x0, z0=z0, st=st, nx=nx, nz=nz, TOP=TOP, BOT=BOT)


def on(R, x, z, y, tol=0.5):
    i = np.clip(np.floor((x - R["x0"]) / R["st"]).astype(int), 0, R["nx"] - 1); j = np.clip(np.floor((z - R["z0"]) / R["st"]).astype(int), 0, R["nz"] - 1)
    return (R["BOT"][j, i] - tol <= y) & (y <= R["TOP"][j, i] + tol)


def smooth(v, n=9):
    k = np.ones(n) / n; p = np.pad(v, n // 2, mode="edge"); return np.convolve(p, k, "valid")


def main():
    DATA = sys.argv[1]; pairs = [(int(a), int(b)) for a, b in zip(sys.argv[2::2], sys.argv[3::2])]
    T = load(DATA); L = T["lanes"]; LJ = json.load(open(os.path.join(DATA, "lift.json")))
    for a, b in pairs:
        A = L[a]["p"].copy(); B = L[b]["p"].copy()
        pts = np.vstack([A, B]); box = (pts[:, 0].min() - 12, pts[:, 2].min() - 12, pts[:, 0].max() + 12, pts[:, 2].max() + 12)
        R = road_raster(DATA, box)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(A[:, [0, 2]], axis=0).T))]
        tg = np.gradient(A[:, [0, 2]], axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-9; nr = np.c_[tg[:, 1], -tg[:, 0]]
        O = np.arange(-7, 7.001, 0.25); cen = np.full(len(A), np.nan); wid = np.full(len(A), np.nan); ob = np.zeros(len(A))
        for k in range(len(A)):
            jb = np.argmin(np.hypot(B[:, 0] - A[k, 0], B[:, 2] - A[k, 2])); ob[k] = (B[jb, [0, 2]] - A[k, [0, 2]]) @ nr[k]
            m = on(R, A[k, 0] + nr[k, 0] * O, A[k, 2] + nr[k, 1] * O, np.full(len(O), A[k, 1]))
            c = len(O) // 2
            if not m[c - 2:c + 3].any(): continue
            c = c - 2 + int(np.argmax(m[c - 2:c + 3])); lo = hi = c
            while lo > 0 and m[lo - 1]: lo -= 1
            while hi < len(O) - 1 and m[hi + 1]: hi += 1
            cen[k] = (O[lo] + O[hi]) / 2; wid[k] = O[hi] - O[lo] + 0.25
        ok = np.isfinite(cen)
        cen = np.interp(s, s[ok], cen[ok]); wid = np.interp(s, s[ok], wid[ok])
        sg = np.sign(np.median(ob)); sep = np.abs(ob)
        cen = smooth(cen, 11); wid = smooth(wid, 11)
        half = np.minimum(sep / 2, np.maximum(0.9, wid / 2 - 0.9))
        # 路面が広い所（両方の車線が乗る）は動かさない
        need = sep / 2 > half + 0.2
        w = np.clip(np.minimum(s, s[-1] - s) / TAPER, 0, 1) * smooth(need.astype(float), 15)
        newA = A.copy(); dA = (cen - sg * half)[:, None] * nr * w[:, None]
        newA[:, 0] += dA[:, 0]; newA[:, 2] += dA[:, 1]
        # B は A の点に対応させて作り直す（同じ点数のまま、各点を A の最も近い点の横へ）
        sB = np.r_[0, np.cumsum(np.hypot(*np.diff(B[:, [0, 2]], axis=0).T))]; newB = B.copy()
        for j in range(len(B)):
            k = int(np.argmin(np.hypot(A[:, 0] - B[j, 0], A[:, 2] - B[j, 2]))); wj = w[k] * np.clip(min(sB[j], sB[-1] - sB[j]) / TAPER, 0, 1)
            tgt = A[k, [0, 2]] + nr[k] * (cen[k] + sg * half[k])
            # B の点を A の法線上で目標へ（法線方向の成分だけ動かす）
            cur = (B[j, [0, 2]] - A[k, [0, 2]]) @ nr[k]; tgt_o = cen[k] + sg * half[k]
            newB[j, [0, 2]] = B[j, [0, 2]] + nr[k] * (tgt_o - cur) * wj
            newB[j, 1] = B[j, 1] + (A[k, 1] - B[j, 1]) * wj
        print("pair", a, b, "len %.0f moved pts A %d B %d  max dA %.2f max dB %.2f" % (s[-1], (w > 0.01).sum(), 0, np.abs(dA).max(), np.abs(newB - B)[:, [0, 2]].max()))
        # 舗装の帯（t=1）を近い車線に合わせて動かす
        nd = 0
        for d in LJ["decks"]:
            if not d.get("t"): continue
            q = np.array(d["p"]).reshape(-1, 3)
            if np.hypot(q[:, 0] - (box[0] + box[2]) / 2, q[:, 2] - (box[1] + box[3]) / 2).min() > max(box[2] - box[0], box[3] - box[1]): continue
            da = np.array([np.hypot(A[:, 0] - p[0], A[:, 2] - p[2]).min() for p in q]); db = np.array([np.hypot(B[:, 0] - p[0], B[:, 2] - p[2]).min() for p in q])
            if min(da.mean(), db.mean()) > 0.6: continue
            S, N = (A, newA) if da.mean() < db.mean() else (B, newB)
            ww = list(d.get("w") or [d.get("hw", 2.0)] * len(q))
            for i_, p in enumerate(q):
                k = int(np.argmin(np.hypot(S[:, 0] - p[0], S[:, 2] - p[2]))); p += N[k] - S[k]
                # 帯の幅は路面の幅まで（2 本の帯で路面を覆い、縁から外へ出さない）
                ka = int(np.argmin(np.hypot(A[:, 0] - p[0], A[:, 2] - p[2])))
                if w[ka] > 0.01: ww[i_] = round(float(min(ww[i_], max(0.5, wid[ka] / 2 - half[ka] + 0.1))), 2)
            d["w"] = ww
            d["p"] = [round(float(v), 2) for v in q.ravel()]; nd += 1
        print("  ribbons moved", nd)
        L[a]["p"] = newA; L[b]["p"] = newB
    save(T, DATA)
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
