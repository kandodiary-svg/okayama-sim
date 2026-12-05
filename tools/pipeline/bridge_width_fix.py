"""v113: 作り直した橋（data/bridges.json）の幅が、橋の上を走る車線より狭い所を広げる（wl / wr）。

症状: 桜橋・京橋・深町橋・小さな水路の橋などで、路面の幅の見積り（PLATEAU の路面を横へたどる）が途中で切れ、床版が車線より
      狭く、欄干が車の走る所に立っていた（桜橋は幅 0m）。
直し方: 橋の上の車線（橋と同じ向き ±30°・縦断の高さ ±0.1m）の中心から外へ 1.6m を最低の幅とし、前後をならして広げる。
      となりの橋とつながる側（欄干の無い側）は広げない。上限 12m。
使い方: python3 tools/pipeline/bridge_width_fix.py data   （bridge_kit.py の後、bridge_sidewalk.py・bridge_open.py の前）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load

D = sys.argv[1] if len(sys.argv) > 1 else "data"
T = load(D)
LP = []; LT = []
for l in T["lanes"]:
    p = np.asarray(l["p"], float)
    if len(p) < 2: continue
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.maximum(1e-9, np.linalg.norm(t, axis=1))[:, None]
    LP.append(p); LT.append(t)
LP = np.vstack(LP); LT = np.vstack(LT); LK = cKDTree(LP[:, [0, 2]])
J = json.load(open(os.path.join(D, "bridges.json"))); B = J["b"]
BPs = [np.array(b["p"]).reshape(-1, 3) for b in B]; BA = np.vstack(BPs); BO = np.concatenate([[i] * len(q) for i, q in enumerate(BPs)]); BK = cKDTree(BA[:, [0, 2]])
nfix = 0
for bi, b in enumerate(B):
    p = np.array(b["p"]).reshape(-1, 3); n = len(p)
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nm = np.c_[-t[:, 1], t[:, 0]]
    msg = []
    for key, side, R in (("wl", 1, b["rl"]), ("wr", -1, b["rr"])):
        if not R: continue
        W = np.array(b[key], float) / 100; need = np.full(n, np.nan)
        for k in range(n):
            ids = LK.query_ball_point(p[k, [0, 2]], 14)
            if not ids: continue
            ids = np.array(ids); v = LP[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
            par = np.abs(LT[ids] @ t[k]) > 0.866
            m = (np.abs(al) < 1.5) & par & (np.abs(LP[ids, 1] - p[k, 1]) < 0.1) & (la > -1.0)
            if m.any(): need[k] = la[m].max() + 1.6
        ok = np.isfinite(need)
        if ok.mean() < 0.3: continue
        need = np.interp(np.arange(n), np.where(ok)[0], need[ok])
        need = np.array([np.median(need[max(0, k - 3):k + 4]) for k in range(n)])
        for _ in range(4): need[1:-1] = 0.25 * need[:-2] + 0.5 * need[1:-1] + 0.25 * need[2:]
        # となりの橋（同じ高さ ±1.5m の別の橋の中心線）との中間で止める
        lim = np.full(n, 99.0)
        for k in range(n):
            ids = np.array(BK.query_ball_point(p[k, [0, 2]], 26)); 
            if not len(ids): continue
            ids = ids[BO[ids] != bi]
            if not len(ids): continue
            v = BA[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
            m = (np.abs(al) < 2.0) & (la > 1.0) & (np.abs(BA[ids, 1] - p[k, 1]) < 1.5)
            if m.any(): lim[k] = la[m].min() / 2 + 0.15
        Wn = np.minimum(np.maximum(W, np.minimum(need, lim)), 12.0)
        if (Wn - W).max() > 0.3:
            b[key] = [int(round(v * 100)) for v in Wn]; msg.append(f"{key} {np.median(W):.1f}->{np.median(Wn):.1f} (max +{(Wn - W).max():.1f})")
    if msg: nfix += 1; print(f"  {bi:3d} {b['n'] or '-'} L={2 * n} " + "  ".join(msg))
json.dump(J, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("bridges widened", nfix, "of", len(B))
