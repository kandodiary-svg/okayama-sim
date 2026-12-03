"""v109: 車線の上に突き出た縦の薄い板（橋の板の縁・高欄・幕。坂の面を消した後に残った「ひれ」）を消す（clear.json に追記）。

見つけ方: 橋・高欄・幕（skirt・cutface）の層の、ほぼ縦の三角形（法線の上向き成分 0.15 未満）で、画面の高さ（持ち上げ・合わせ込み後）で
      中心が車線の中心線から 1.6m 以内（車線の幅の中）にあり、車線の高さより 0.1m 以上上に出ていて、下端が車線の高さ＋2m より下のもの
      （頭の上の桁は残す）。
使い方: python3 fin_clear.py <data_dir>   （orphan_road.py の後）
"""
import json, os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Geo, Lift, Conform
from orphan_road import lane_points, screen_y


def main():
    DATA = sys.argv[1]
    T = load(DATA); P = lane_points(T, 0.5); tr = cKDTree(P[:, [0, 2]])
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    J = json.load(open(os.path.join(DATA, "clear.json"))); CH = J["chunks"]; st = collections.Counter()
    for c in G.S["chunks"]:
        lay = c["layer"]
        if lay not in ("bridge", "brail", "skirt", "cutface"): continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        V = V[:n * 3].copy(); V[:, 1] = screen_y(LF, CF, V, lay == "bridge"); Tr = V.reshape(-1, 3, 3)
        nrm = np.cross(Tr[:, 1] - Tr[:, 0], Tr[:, 2] - Tr[:, 0]); L = np.linalg.norm(nrm, axis=1)
        vert = (L > 1e-6) & (np.abs(nrm[:, 1]) < 0.15 * np.maximum(L, 1e-9))
        if not vert.any(): continue
        idx = np.where(vert)[0]; cen = Tr[idx].mean(1)
        d, j = tr.query(cen[:, [0, 2]], k=8, distance_upper_bound=1.6)
        kill = []
        for t, dd, jj in zip(idx, d, j):
            ok = np.isfinite(dd)
            if not ok.any(): continue
            ly = P[jj[ok], 1]; top = Tr[t, :, 1].max(); bot = Tr[t, :, 1].min()
            if ((top > ly + 0.1) & (bot < ly + 2.0)).any(): kill.append(int(t))
        if not kill: continue
        key = c["file"] + ":" + str(c["pos"]); CH[key] = sorted(set(CH.get(key, [])) | set(kill)); st[lay] += len(kill)
    J["note"] = J.get("note", "") + " / v109: 車線の上に突き出た縦の板（fin_clear.py）"
    json.dump(J, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    print("fins removed", dict(st))


if __name__ == "__main__":
    main()
