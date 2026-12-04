"""v112: 作り直した橋（data/bridges.json）の古い PLATEAU 橋脚のうち、床版の外へ長くはみ出す部分を消す一覧を作る。
古い橋脚は流れの向きに長い壁で、床版の幅の外まで長く続くことがある（新鶴見橋・百間川橋）。画面側（BridgeKit.apply）は
幅＋1.5m までしか消さないので、その外に柱の切れ端が残っていた。ここでは三角形のつながり（同じ頂点）で部品に分け、
・部品の全部が床版より 0.6m 以上下
・部品の一部が床版の幅＋1.5m の内（＝画面側が消している橋脚の続き）・橋脚らしい形（流れの向きの壁か小さい部品）
・部品の全部が床版の幅＋20m の内、線路から 6m 以上離れている
を満たす部品の三角形を bridges.json の "xcut"（キー "file:pos" → [三角形の番号の範囲 開始, 個数, ...]）に入れる。
使い方: python3 tools/pipeline/bridge_pier_cut.py data   （bridge_kit.py の後）"""
import json, os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo

D = sys.argv[1] if len(sys.argv) > 1 else "data"
G = Geo(D); S = G.S
J = json.load(open(os.path.join(D, "bridges.json"))); B = J["b"]
pts = []; info = []
for bi, b in enumerate(B):
    p = np.array(b["p"]).reshape(-1, 3); t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    for k in range(len(p)): pts.append(p[k, [0, 2]]); info.append((p[k, 1], t[k, 0], t[k, 1], b["wl"][k] / 100, b["wr"][k] / 100, b["kind"] == "river"))
pts = np.array(pts); info = np.array(info); KD = cKDTree(pts)
JR = json.load(open(os.path.join(D, "jr.json"))); RP = np.vstack([np.array(l["p"]).reshape(-1, 3) for l in JR["lines"]]); RKD = cKDTree(RP[:, [0, 2]])
xcut = {}; ntri = 0
for c in S["chunks"]:
    if c["layer"] != "bridge": continue
    P = G.pos(c); T = P.reshape(-1, 3, 3); cen = T.mean(1); nt = len(T)
    d, j = KD.query(cen[:, [0, 2]], distance_upper_bound=60)
    if not np.isfinite(d).any(): continue
    jj = np.minimum(j, len(pts) - 1); y, tx, tz, wl, wr, riv = info[jj].T
    sd = (cen[:, 0] - pts[jj, 0]) * (-tz) + (cen[:, 2] - pts[jj, 1]) * tx
    e = np.where(sd > 0, sd - wl, -sd - wr); e[~np.isfinite(d)] = 1e9
    below = cen[:, 1] < y - 0.6
    q = np.round(P * 50).astype(np.int64); _, vid = np.unique(q, axis=0, return_inverse=True); vid = vid.ravel()
    g = coo_matrix((np.ones(3 * nt), (np.repeat(np.arange(nt), 3), vid)), shape=(nt, vid.max() + 1)).tocsr()
    n, lab = connected_components(g @ g.T, directed=False)
    cut = np.zeros(nt, bool)
    for l in range(n):
        m = lab == l
        if not below[m].all() or not (e[m] <= 1.5).any() or (e[m] > 20).any() or not (e[m] > 1.5).any(): continue
        # 橋脚らしい形: 水平の広がりの長い向きが橋の向きと 45° 以上ちがう（流れの向きの壁）か、小さい（6m 以内）。橋と平行な隣の高架・ランプは残す
        V = T[m].reshape(-1, 3)[:, [0, 2]]; V = V - V.mean(0); w_, U = np.linalg.eigh(V.T @ V); ax = U[:, 1]
        ext = np.ptp(V @ ax); k0 = jj[m][0]; tb = np.array([tx[m][0], tz[m][0]])
        if ext > 6 and abs(float(ax @ tb)) > 0.7071: continue
        if np.ptp(T[m][:, :, 1]) < 2.0 and not riv[m].all(): continue   # 平たい部品（下を通る別の橋の床版など）は残す。川の橋の下の平たい部品（橋脚の根元）は消す
        if (RKD.query(cen[m][:, [0, 2]])[0] < 6).any(): continue
        cut |= m
    if cut.any():
        idx = np.where(cut)[0]; rng = []; s0 = idx[0]; pv = idx[0]
        for v in idx[1:]:
            if v != pv + 1: rng += [int(s0), int(pv - s0 + 1)]; s0 = v
            pv = v
        rng += [int(s0), int(pv - s0 + 1)]
        xcut[f'{c["file"]}:{c["pos"]}'] = rng; ntri += int(cut.sum())
J["xcut"] = xcut
json.dump(J, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("xcut chunks", len(xcut), "triangles", ntri)
