"""v113: 作り直した橋（data/bridges.json）の歩道の幅を求める（"sl"・"sr": 中心線から歩道の内側の縁までの距離、cm。0 = 歩道なし）。

症状: 歩道のある橋（蓬莱橋など）で、PLATEAU の歩道の面（舗装 paving）の内側の縁がギザギザで、すき間から下敷きの
      アスファルトが見えていた。
直し方: 橋の上の舗装の三角形の、中心線からの横の位置を 2m の点ごと・左右ごとに集め、内側の縁（外側から続く舗装の
      いちばん内側）を求めて前後をならす。画面側（BridgeKit）は、この幅で縁石つきのまっすぐな歩道を作り、
      元の舗装の三角形は消す。
使い方: python3 tools/pipeline/bridge_sidewalk.py data   （bridge_kit.py・bridge_pier_cut.py の後）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo

D = sys.argv[1] if len(sys.argv) > 1 else "data"
G = Geo(D); S = G.S
J = json.load(open(os.path.join(D, "bridges.json"))); B = J["b"]
from lane_straighten import load as _load
_T = _load(D); LP = np.vstack([np.asarray(l["p"], float) for l in _T["lanes"]]); LK = cKDTree(LP[:, [0, 2]])
pts = []; own = []
for bi, b in enumerate(B):
    p = np.array(b["p"]).reshape(-1, 3)
    for k in range(len(p)): pts.append(p[k]); own.append((bi, k))
pts = np.array(pts); own = np.array(own); KD = cKDTree(pts[:, [0, 2]])
# 舗装の三角形の重心（橋の近くだけ）
C = []
for c in S["chunks"]:
    if c["layer"] != "road" or c.get("mat") != "paving": continue
    P = G.pos(c); cen = P.reshape(-1, 3, 3).mean(1)
    d, _ = KD.query(cen[:, [0, 2]], distance_upper_bound=16)
    m = np.isfinite(d)
    if m.any(): C.append(cen[m])
C = np.vstack(C) if C else np.zeros((0, 3))
print("paving centroids near bridges", len(C))
CK = cKDTree(C[:, [0, 2]]) if len(C) else None
nsw = 0
for bi, b in enumerate(B):
    p = np.array(b["p"]).reshape(-1, 3); n = len(p)
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nm = np.c_[-t[:, 1], t[:, 0]]
    wl = np.array(b["wl"]) / 100; wr = np.array(b["wr"]) / 100
    SL = np.full(n, np.nan); SR = np.full(n, np.nan)
    for k in range(n):
        if CK is None: break
        ids = CK.query_ball_point(p[k, [0, 2]], max(wl[k], wr[k]) + 1)
        if not ids: continue
        q = C[ids]; v = q[:, [0, 2]] - p[k, [0, 2]]
        along = v @ t[k]; lat = v @ nm[k]
        sel = (np.abs(along) < 2.5) & (np.abs(q[:, 1] - p[k, 1]) < max(1.0, b.get("tol", 2.5)))
        for side, W, out in ((1, wl[k], SL), (-1, wr[k], SR)):
            l = lat[sel] * side; l = l[(l > 0.5) & (l < W + 0.5)]
            if len(l) < 3: continue
            # 外側（縁）から続く舗装の内側の縁: 外側 1.5m に舗装があること
            if (l > W - 1.5).sum() == 0: continue
            out[k] = np.percentile(l, 8)
    def fin(A, W):
        ok = np.isfinite(A)
        if ok.mean() < 0.5: return np.zeros(n, int)
        A = np.where(ok, A, np.interp(np.arange(n), np.where(ok)[0], A[ok]))
        A = np.array([np.median(A[max(0, k - 5):k + 6]) for k in range(n)])
        for _ in range(6): A[1:-1] = 0.25 * A[:-2] + 0.5 * A[1:-1] + 0.25 * A[2:]
        wid = W - A
        if np.median(wid) < 1.2: return np.zeros(n, int)
        A = np.minimum(A, W - 1.0); A = np.maximum(A, 1.5)
        return np.round(A * 100).astype(int)
    sl = fin(SL, wl) if b["rl"] else np.zeros(n, int); sr = fin(SR, wr) if b["rr"] else np.zeros(n, int)
    # 歩道の帯の中を車線が通る側（交差点の中の短い橋など）は歩道にしない
    for side, A in ((1, sl), (-1, sr)):
        if not A.any(): continue
        W = wl if side > 0 else wr; hit = 0
        for k in range(n):
            ids = LK.query_ball_point(p[k, [0, 2]], W[k] + 0.5)
            if not ids: continue
            v = LP[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
            if ((np.abs(al) < 1.5) & (la > A[k] / 100 - 0.3) & (la < W[k]) & (np.abs(LP[ids, 1] - p[k, 1]) < 1.0)).any(): hit += 1
        if hit > 0.2 * n: A[:] = 0; print(f"  {b['n'] or '-'} L={2 * n} side {side}: lanes inside the sidewalk band ({hit}/{n}) -> no sidewalk")
    b["sl"] = sl.tolist(); b["sr"] = sr.tolist()
    if sl.any() or sr.any():
        nsw += 1; print(f"  {b['n'] or '-'} L={2 * n} sidewalk L {np.median(wl - sl / 100) if sl.any() else 0:.1f}m R {np.median(wr - sr / 100) if sr.any() else 0:.1f}m")
json.dump(J, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("bridges with sidewalks", nsw, "of", len(B))
