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
# v113c: 車線の無い路面（路肩・歩道・広い踏切の脇）も。PLATEAU の路面の三角形の頂点・辺の中点・重心（津山線 (2260,-4308) で、
#        車線の外の路面が地面に埋もれ、踏切板だけが土の上に出ていた）
from surface_lib import Geo
G = Geo(D); S = []
for c in G.S["chunks"]:
    if c["layer"] != "road": continue
    V = G.pos(c).reshape(-1, 3, 3)
    dd, _ = RK.query(V.mean(1)[:, [0, 2]], distance_upper_bound=30); V = V[np.isfinite(dd)]
    if len(V): S.append(np.vstack([V.reshape(-1, 3), (V[:, 0] + V[:, 1]) / 2, (V[:, 1] + V[:, 2]) / 2, (V[:, 2] + V[:, 0]) / 2, V.mean(1)]))
if S:
    S = np.vstack(S); d2, j2 = RK.query(S[:, [0, 2]], distance_upper_bound=25); k2 = np.isfinite(d2); k2[k2] &= np.abs(S[k2, 1] - R[j2[k2], 2]) < 1.0
    Q = np.vstack([Q, S[k2]])
# 1.5m の升ごとに、いちばん低い点だけ残す
key = np.floor(Q[:, [0, 2]] / 1.5).astype(int); o = np.lexsort((Q[:, 1], key[:, 1], key[:, 0])); Q = Q[o]; key = key[o]
_, u = np.unique(key, axis=0, return_index=True); Q = Q[u]
BJ["lcroad"] = [round(float(v), 2) for q in Q[:, [0, 2, 1]] for v in q]
# v113d: 路面の三角形から取った点だけ（画面側で踏切のまわりの低い地面を路面の下まで上げる基準。車線の点は路面より高い所がある）
if len(S):
    Qr = S[k2]; key = np.floor(Qr[:, [0, 2]] / 1.5).astype(int); o = np.lexsort((Qr[:, 1], key[:, 1], key[:, 0])); Qr = Qr[o]; key = key[o]
    _, u = np.unique(key, axis=0, return_index=True); Qr = Qr[u]
    BJ["lcroadr"] = [round(float(v), 2) for q in Qr[:, [0, 2, 1]] for v in q]; print("lcroadr points", len(Qr))
json.dump(BJ, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("lcroad points", len(Q))
# v113e: 踏切の上・近くの床版（lift.json decks）を床版の幅（±2m）の中で最も低いレール面の 10cm 下まで下げる（下げるだけ。何度流しても同じ）。
#        山陽線 (1057,-1433) で、線路の間の水路を渡る床版がレールより 1.7m 高く、踏切の上に灰色の箱が乗っていた
LJ = json.load(open(os.path.join(D, "lift.json"))); nd = 0
for Dk in LJ.get("decks", []):
    a = np.array(Dk["p"], float).reshape(-1, 3); dd, jj = RK.query(a[:, [0, 2]])
    if dd.min() > 10: continue
    w = np.where(dd < 4, 1.0, np.where(dd < 10, 0.5 + 0.5 * np.cos(np.pi * (dd - 4) / 6), 0.0))
    tgt = np.array([R[RK.query_ball_point(q, 4.0), 2].min() if len(RK.query_ball_point(q, 4.0)) else R[j_, 2] for q, j_ in zip(a[:, [0, 2]], jj)]) - 0.10; y2 = np.where(a[:, 1] > tgt, a[:, 1] + w * (tgt - a[:, 1]), a[:, 1])
    if np.abs(y2 - a[:, 1]).max() > 0.005:
        a[:, 1] = y2; Dk["p"] = [round(float(v), 2) for v in a.ravel()]; nd += 1
json.dump(LJ, open(os.path.join(D, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("decks lowered at crossings", nd)
