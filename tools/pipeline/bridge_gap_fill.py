"""v113: となり合う橋（上下線が別の橋・合流部）の床版のすき間（6m 以下）を埋める（wl / wr を広げる）。

症状: 上下線の橋のあいだの細いすき間から下の水面・地面・古い路面のくぼみが見え、路面に黒い溝や穴が空いていた
      （国道2号 旭川大橋の西のたもとの楕円の穴、国道2号 (6784,2718) の小さな橋の黒い帯など）。
直し方: 欄干の無い側で、同じ高さ（±0.3m）のとなりの橋の床版の縁まで 0.3〜6m のすき間があれば、両方からすき間の半分＋0.6m ずつ広げて
      つなぐ（前後をならす）。
使い方: python3 tools/pipeline/bridge_gap_fill.py data   （bridge_width_fix.py の後、bridge_sidewalk.py・bridge_open.py の前）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree

D = sys.argv[1] if len(sys.argv) > 1 else "data"
J = json.load(open(os.path.join(D, "bridges.json"))); B = J["b"]
BP = [np.array(b["p"]).reshape(-1, 3) for b in B]
TN = []
for p in BP:
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; TN.append(t)
BA = np.vstack(BP); BT = np.vstack(TN); BO = np.concatenate([[i] * len(p) for i, p in enumerate(BP)])
BK = cKDTree(BA[:, [0, 2]])
GMAX = 6.0


def once():
    BWL = np.concatenate([np.array(b["wl"]) / 100 for b in B]); BWR = np.concatenate([np.array(b["wr"]) / 100 for b in B])
    add = {}
    for bi, b in enumerate(B):
        p = BP[bi]; n = len(p); t = TN[bi]; nm = np.c_[-t[:, 1], t[:, 0]]
        for key, side, R in (("wl", 1, b["rl"]), ("wr", -1, b["rr"])):
            if R: continue
            W = np.array(b[key]) / 100; g = np.full(n, np.nan)
            for k in range(n):
                ids = np.array(BK.query_ball_point(p[k, [0, 2]], W[k] + GMAX + 16))
                if not len(ids): continue
                ids = ids[BO[ids] != bi]
                if not len(ids): continue
                v = BA[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
                # となりの橋の、こちらを向いた側の半幅（となりの法線とこちらへの向きの内積で左右を決める）
                onm = np.c_[-BT[ids, 1], BT[ids, 0]]; face = ((-v) * onm).sum(1) > 0
                ow = np.where(face, BWL[ids], BWR[ids])
                par = np.abs((BT[ids] * t[k]).sum(1)) > 0.6
                m = (np.abs(al) < 1.5) & (la > 0) & par & (np.abs(BA[ids, 1] - p[k, 1]) < 0.3)
                if not m.any(): continue
                gap = (la[m] - ow[m] - W[k]).min()
                if 0.05 < gap <= GMAX: g[k] = gap / 2 + 0.6
            ok = np.isfinite(g)
            if ok.sum() < 2: continue
            e = np.where(ok, g, 0.0)
            # 前後をならす（すき間の両端は 2 点で 0 へ）
            e2 = e.copy()
            for k in range(n):
                if ok[k]: continue
                lo = [abs(k - j) for j in np.where(ok)[0]]; dmin = min(lo)
                if dmin <= 2: j = np.where(ok)[0][np.argmin(lo)]; e2[k] = e[j] * (1 - dmin / 3)
            e2 = np.array([np.max(e2[max(0, k - 1):k + 2]) for k in range(n)])
            add[(bi, key)] = e2
    nf = 0
    for (bi, key), e in add.items():
        b = B[bi]; W = np.array(b[key]) / 100; Wn = W + e
        b[key] = [int(round(v * 100)) for v in Wn]; nf += 1
        print(f"  {bi:3d} {b['n'] or '-'} {key} filled {int((e > 0.05).sum())} pts  max +{e.max():.1f}m  at {BP[bi][int(np.argmax(e))].round().tolist()}")
    return nf


# となりの橋の幅も広がるので、すき間が無くなるまで繰り返す（最大 4 回）
tot = 0
for it in range(4):
    c = once(); tot += c
    if not c: break
json.dump(J, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("gap sides filled", tot)
