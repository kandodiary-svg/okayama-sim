"""v108: 車線の通らない、急な傾きの路面の三角形（PLATEAU の立体交差の坂の取り残し）を消す（data/clear.json に足す）。

症状: 岡山西バイパス・国道53号の立体交差などで、橋の下や脇に、くしゃくしゃに折れた灰色の路面の板（とげ状の塊）が残っていた。
      車線は通っていない（取り付けの坂の面の切れ端）。車がその中に入って見えることもあった。
見つけ方: 道路・標示・橋の層の三角形で、画面の高さ（lift.json の持ち上げ＋conform.bin の合わせ込み後）で
      面の傾きが 0.36 より急（法線の上向き成分 0.15〜0.94。垂直の壁・桁の側面は除く）で高さの差が 0.6m 以上（縁石は残す）、かつ、
      中心の 3.5m 以内に、高さの差 2.5m 未満の車線・交差点の中の線の点が無いもの。
      v108: 車線がある時も、車線の高さより 0.4m 以上突き出ているものと、車線の外（中心から 2m 超）にあるもの（坂の面の折れた切れ端）。
使い方: python3 orphan_road.py <data_dir>   （road_clear.py の後。clear.json に追記する）
"""
import json, os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Geo, Lift, Conform


def lane_points(T, step=1.0):
    P = []
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = np.asarray(e["p"], float)
            for j in range(len(p) - 1):
                a, b = p[j], p[j + 1]; m = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / step))
                P.append(a + (b - a) * (np.arange(m)[:, None] / m))
            P.append(p[-1:])
    return np.vstack(P)

NYLO, NYHI = 0.15, 0.94; RL = 3.5; DY = 2.5


def main():
    DATA = sys.argv[1]
    T = load(DATA); P = lane_points(T, 1.0); tr = cKDTree(P[:, [0, 2]])
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    J = json.load(open(os.path.join(DATA, "clear.json"))); CH = J["chunks"]
    st = collections.Counter(); log = []
    for c in G.S["chunks"]:
        lay = c["layer"]
        if lay not in ("road", "mark", "bridge"): continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        V = V[:n * 3].copy()
        # 画面の高さ（持ち上げ: 頂点ごと。くぐる道の帯も頂点ごとに）
        deep = np.full(len(V), lay == "bridge")
        dy = np.zeros(len(V))
        if LF.R:
            if LF.U is not None:
                bb = (V[:, 0].min(), V[:, 0].max(), V[:, 2].min(), V[:, 2].max()); U = LF.U
                nearU = ((np.minimum(U[:, 0], U[:, 3]) - 10 < bb[1]) & (np.maximum(U[:, 0], U[:, 3]) + 10 > bb[0]) &
                         (np.minimum(U[:, 2], U[:, 5]) - 10 < bb[3]) & (np.maximum(U[:, 2], U[:, 5]) + 10 > bb[2])).any()
            else: nearU = False
            if nearU:
                for v in range(len(V)): dy[v] = LF.dy(V[v:v + 1, 0], V[v:v + 1, 1], V[v:v + 1, 2], deep[v:v + 1])[0]
            else:
                saveU = LF.U; LF.U = None; dy = LF.dy(V[:, 0], V[:, 1], V[:, 2], deep); LF.U = saveU
        V[:, 1] += dy
        if CF.M:
            surf = lay in ("road", "mark", "bridge")
            for v in range(len(V)): V[v, 1] = CF.adj(V[v, 0], V[v, 2], V[v, 1], surf)
        Tr = V.reshape(-1, 3, 3)
        nrm = np.cross(Tr[:, 1] - Tr[:, 0], Tr[:, 2] - Tr[:, 0]); L = np.linalg.norm(nrm, axis=1)
        ok = L > 1e-6; ny = np.zeros(n); ny[ok] = np.abs(nrm[ok, 1]) / L[ok]
        steep = ok & (ny > NYLO) & (ny < NYHI) & (np.ptp(Tr[:, :, 1], axis=1) >= 0.6)   # 縁石（0.2m 前後）は残す
        if not steep.any(): continue
        cen = Tr.mean(1); idx = np.where(steep)[0]
        nb = tr.query_ball_point(cen[idx][:, [0, 2]], RL)
        kill = []
        for t, ii in zip(idx, nb):
            if not ii: kill.append(int(t)); continue
            ii = np.array(ii); near = ii[np.abs(P[ii, 1] - cen[t, 1]) < DY]
            if not len(near): kill.append(int(t)); continue
            # v108: 車線の高さより 0.4m 以上突き出た急な面は、坂の面の折れた切れ端（本物の坂は 0.36 より急にならない。車線の高さ近くの折れ目は Conform が平らにする）
            dh = np.hypot(P[near, 0] - cen[t, 0], P[near, 2] - cen[t, 2]); ly = P[near[np.argmin(dh)], 1]
            if Tr[t, :, 1].max() > ly + 0.4 or dh.min() > 2.0: kill.append(int(t))   # 突き出た面と、車線の外（中心から 2m 超）の急な面
        if not kill: continue
        key = c["file"] + ":" + str(c["pos"])
        CH[key] = sorted(set(CH.get(key, [])) | set(kill)); st[lay] += len(kill)
        for t in kill[:3]: log.append([round(float(cen[t, 0]), 1), round(float(cen[t, 2]), 1), lay])
    J["note"] = J.get("note", "") + " / v108: 車線の通らない急な路面の三角形（orphan_road.py）"
    json.dump(J, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    json.dump(log, open("/tmp/orphan_road_log.json", "w"))
    print("steep orphan road triangles removed", dict(st))


if __name__ == "__main__":
    main()
