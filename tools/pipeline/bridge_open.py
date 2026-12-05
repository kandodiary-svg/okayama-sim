"""v113: 作り直した橋（data/bridges.json）の縁で、外側に道路が続いている所（交差点の中の短い橋・合流するランプ）を求める
（"ol"・"or": 2m の点ごとに 1 = 外側に同じ高さの車線がある。画面側はそこに欄干・地覆・歩道を作らない）。

症状: 交差点の中の短い橋（水路の上など）で欄干が交差点を横切り、高架の合流部で欄干が路面の真ん中に立っていた。
直し方: 縁の外 0.3〜4m・前後 1.5m・高さ ±1m に車線の点がある点を「開いている」とする。ほかの橋の上の車線（となりの別の橋）は
      数えない。前後 2 点ふくらませ、3 点未満の島は消す。
使い方: python3 tools/pipeline/bridge_open.py data   （bridge_kit.py の後。車線は traffic_pts.txt）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load

D = sys.argv[1] if len(sys.argv) > 1 else "data"
T = load(D)
LP = np.vstack([np.asarray(l["p"], float) for l in T["lanes"]] + [np.asarray(c["p"], float) for c in T["conns"] if len(c["p"])])
J = json.load(open(os.path.join(D, "bridges.json"))); B = J["b"]
# 橋ごとの中心線・半幅（ほかの橋の上の車線を除くため）
BP = []; BO = []; BW = []
for bi, b in enumerate(B):
    p = np.array(b["p"]).reshape(-1, 3); BP.append(p); BO += [bi] * len(p); BW += list(np.maximum(b["wl"], b["wr"]))
BPall = np.vstack(BP); BO = np.array(BO); BW = np.array(BW) / 100; BK = cKDTree(BPall[:, [0, 2]])
# 車線の点ごとに、どの橋の上か（-1 = どの橋でもない）
d, j = BK.query(LP[:, [0, 2]])
on = np.where((d < BW[j] + 0.2) & (np.abs(LP[:, 1] - BPall[j, 1]) < 1.5), BO[j], -1)
LK = cKDTree(LP[:, [0, 2]])


def clean(m):
    m = m.copy(); n = len(m)
    g = m.copy()
    for k in range(n):
        if m[k]: g[max(0, k - 2):k + 3] = True
    # 3 点未満の島を消す
    k = 0
    while k < n:
        if g[k]:
            e = k
            while e < n and g[e]: e += 1
            if e - k < 3: g[k:e] = False
            k = e
        else: k += 1
    return g


nopen = 0
for bi, b in enumerate(B):
    p = BP[bi]; n = len(p)
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nm = np.c_[-t[:, 1], t[:, 0]]
    wl = np.array(b["wl"]) / 100; wr = np.array(b["wr"]) / 100
    res = {}
    for key, side, W, R in (("ol", 1, wl, b["rl"]), ("or", -1, wr, b["rr"])):
        m = np.zeros(n, bool)
        if R:
            for k in range(n):
                ids = LK.query_ball_point(p[k, [0, 2]], W[k] + 4.5)
                if not ids: continue
                ids = np.array(ids); ids = ids[(on[ids] == -1) | (on[ids] == bi)]
                if not len(ids): continue
                v = LP[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
                sel = (np.abs(al) < 1.5) & (la > W[k] + 0.3) & (la < W[k] + 4.0) & (np.abs(LP[ids, 1] - p[k, 1]) < 1.0)
                m[k] = bool(sel.any())
            for k in range(n):   # となりの橋（同じ高さの別の橋の中心線が縁の外 4.5m 以内）とつながる所
                if m[k]: continue
                ids = np.array(BK.query_ball_point(p[k, [0, 2]], W[k] + 4.5))
                if not len(ids): continue
                ids = ids[BO[ids] != bi]
                if not len(ids): continue
                v = BPall[ids][:, [0, 2]] - p[k, [0, 2]]; al = v @ t[k]; la = (v @ nm[k]) * side
                m[k] = bool(((np.abs(al) < 2.0) & (la > W[k] - 0.5) & (la < W[k] + 4.5) & (np.abs(BPall[ids, 1] - p[k, 1]) < 1.0)).any())
            m = clean(m)
        res[key] = m.astype(int).tolist()
    b["ol"] = res["ol"]; b["or"] = res["or"]
    if any(res["ol"]) or any(res["or"]):
        nopen += 1; print(f"  {bi:3d} {b['n'] or '-'} L={2 * n} open L {sum(res['ol'])} R {sum(res['or'])}")
json.dump(J, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("bridges with open edges", nopen, "of", len(B))
