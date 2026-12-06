"""v118: 車線が通る所の路面の切れ目（車線の前後には同じ高さの路面があるのに、その間 2m 升に路面が無い）を埋める（data/roadfix.json の "tri" に追記）。

症状: 高速の横の盛り土の側道（-2650,-3775）などで、PLATEAU の路面が車線を横切って 2m ほど欠け、欠けた所から下の斜面の地面と両側の壁が見えた。
      gap_fill.py は地面から 1.5m 以内の車線・向かい合う 4 組のうち 3 組で囲まれた所だけなので、道の縁まで抜けた切れ目は残っていた。
見つけ方: すべての車線・交差点の中の線の 1m おきの点から 1.6m 以内の 2m 升で、画面の路面に車線の高さから 0.35m 以内の段が無く、
      車線の向きの前と後ろの両方（2・4・6m 先）に車線の高さ ±0.5m の路面がある升。橋の床版・線路 8m 以内は除く。
直し方: 升の 4 隅の高さは、6m 以内で升の車線の高さから 1m 以内の車線の点の距離の重み平均 − 0.08m（なめらかな面があればその高さ）。
使い方: python3 gap_lane.py <data_dir>   （gap_fill.py の後。埋めた升は次から路面になるので、もう一度流しても増えない）
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Surf
import rail_clearance as RC
from hole_fill import dens, DROP, load_dem

CELL = 2.0; RW = 1.6; TOL = 0.35


def main():
    DATA = sys.argv[1]; DEM = load_dem(); RC.DATA = DATA; T = load(DATA); S = Surf(DATA)
    segs = [np.asarray(e["p"], float) for e in list(T["lanes"]) + list(T["conns"]) if len(e["p"]) > 1]
    P = []; DIR = []
    for p in segs:
        q = dens(p); d = np.gradient(q[:, [0, 2]], axis=0); n = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(n, 1e-6)
        P.append(q); DIR.append(d)
    P = np.vstack(P); DIR = np.vstack(DIR); tr = cKDTree(P[:, [0, 2]])
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"]
    BP = np.vstack([np.array(b["p"]).reshape(-1, 3) for b in BJ]); bt = cKDTree(BP[:, [0, 2]])
    BR = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ])
    def onbr(x, z):
        d, i = bt.query([x, z], distance_upper_bound=14); return bool(np.isfinite(d) and d < BR[min(i, len(BR) - 1)])
    RP, _ = RC.rails(json.load(open(os.path.join(DATA, "jr.json")))); rt = cKDTree(RP[:, [0, 2]])
    cells = {}
    r = int(np.ceil(RW / CELL))
    for k in range(len(P)):
        x, y, z = P[k]; ci, cj = int(np.floor(x / CELL)), int(np.floor(z / CELL))
        for di in range(-r, r + 1):
            for dj in range(-r, r + 1):
                cx, cz = (ci + di + 0.5) * CELL, (cj + dj + 0.5) * CELL
                if (cx - x) ** 2 + (cz - z) ** 2 <= RW * RW and (ci + di, cj + dj) not in cells: cells[(ci + di, cj + dj)] = k
    print("candidate cells", len(cells), flush=True)
    keys = sorted(cells, key=lambda k: (int(k[0] * CELL // 800), int(k[1] * CELL // 800)))
    out = collections.defaultdict(list); st = collections.Counter()
    def hgt(x, z, y):
        ii = tr.query_ball_point([x, z], 6.0)
        if not ii: return None
        X = P[ii]; m = np.abs(X[:, 1] - y) < 1.0
        if not m.any(): return None
        X = X[m]; w = 1.0 / np.maximum(0.5, np.hypot(X[:, 0] - x, X[:, 2] - z)) ** 2; return float((X[:, 1] * w).sum() / w.sum())
    for (i, j) in keys:
        k = cells[(i, j)]; y = P[k, 1]; dx, dz = DIR[k]
        cx, cz = (i + 0.5) * CELL, (j + 0.5) * CELL
        lv = S.levels(cx, cz)
        if len(lv) and np.abs(lv - y).min() < TOL: continue
        if len(lv) and np.abs(lv - y).min() < 1.2: st["near level"] += 1; continue   # 高さが少しずれた路面がある所（重ねると白線を隠す）
        if onbr(cx, cz) or rt.query([cx, cz])[0] < 8.0: st["bridge/rail"] += 1; continue
        f = "road@" + f"{int(np.floor(cx / 800))}_{int(np.floor(cz / 800))}"
        if f not in S.G.S["files"]: st["no tile"] += 1; continue
        ok = True
        for s in (1, -1):
            hit = False
            for rr in (2.0, 4.0, 6.0):
                l2 = S.levels(cx + s * rr * dx, cz + s * rr * dz)
                if len(l2) and np.abs(l2 - y).min() < 0.5: hit = True; break
            ok &= hit
        if not ok: st["open"] += 1; continue
        hs = [hgt(a * CELL, b * CELL, y) for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
        if DEM is not None:
            hd = DEM(np.array([i, i + 1, i + 1, i]) * CELL, np.array([j, j, j + 1, j + 1]) * CELL)
            hs = [float(a) if np.isfinite(a) and abs(a - y) < 1.0 else b for a, b in zip(hd, hs)]
        if any(h is None for h in hs): st["no height"] += 1; continue
        if max(hs) - min(hs) > 1.2: st["steep"] += 1; continue
        a = [i * CELL, hs[0] - DROP, j * CELL]; b = [(i + 1) * CELL, hs[1] - DROP, j * CELL]
        c = [(i + 1) * CELL, hs[2] - DROP, (j + 1) * CELL]; d = [i * CELL, hs[3] - DROP, (j + 1) * CELL]
        for v in (a, b, c, a, c, d): out[f] += [round(v[0], 1), round(v[1], 2), round(v[2], 1)]
        st["cells filled"] += 1
    if os.environ.get("GL_DRY"): print(dict(st)); return
    p = os.path.join(DATA, "roadfix.json"); J = json.load(open(p)); tri = J.get("tri", {})
    for f, v in out.items(): tri[f] = tri.get(f, []) + v
    J["tri"] = tri
    J["note"] = J.get("note", "") + " / v118: 車線が通る所の路面の切れ目（前後に同じ高さの路面）を埋めた三角形も tri に追記（gap_lane.py）"
    json.dump(J, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
    print(dict(st), "files", len(out))


if __name__ == "__main__":
    main()
