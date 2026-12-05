"""v113: 踏切の前後で、道路より高く盛り上がった地面を道路の下へ下げる点（bridges.json lcroad: x, z, y の並び）。

症状: 高架下の踏切 (278,-1049) などで、地面が踏切の路面より 0.2〜0.3m 高く、路面がくぼみの底に見え、縁の幕が見えていた。
直し方: 踏切のレールの点（lcrail）から 25m 以内で、高さがレール面 ±1m の車線・交差点の中の線の点を集める。画面側
      （BridgeKit.clampGround）で、その点から 5m 以内の地面を路面の 0.12m 下（外へ 1:2 で戻す）より高ければ下げる。
使い方: python3 tools/pipeline/level_crossing_ground.py data   （level_crossing.py の後。何度かけても同じ）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load

D = sys.argv[1] if len(sys.argv) > 1 else "data"
T = load(D)
P = np.vstack([np.asarray(e["p"], float) for L in (T["lanes"], T["conns"]) for e in L if len(e["p"])])
BJ = json.load(open(os.path.join(D, "bridges.json")))
R = np.array(BJ.get("lcrail", [])).reshape(-1, 3)
RK = cKDTree(R[:, :2])
d, j = RK.query(P[:, [0, 2]], distance_upper_bound=25)
ok = np.isfinite(d)
ok[ok] &= np.abs(P[ok, 1] - R[j[ok], 2]) < 1.0
Q = P[ok]
# 2m おきに間引く
key = np.round(Q[:, [0, 2]] / 2).astype(int); _, u = np.unique(key, axis=0, return_index=True); Q = Q[np.sort(u)]
BJ["lcroad"] = [round(float(v), 2) for q in Q[:, [0, 2, 1]] for v in q]
json.dump(BJ, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("lcroad points", len(Q))
