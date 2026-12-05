"""v114: 折れた切れ端として消していた路面の三角形のうち、なめらかな面（road_dem.bin）へ置くと平らになるものを戻す（clear.json から外す）。

消した所は穴埋めの帯・三角形（色の違うアスファルト）で埋めていたので、路面がまだらに見えた。面へ置けば元の路面（航空写真の色）が使える。
戻すもの: 道路の層で、base（最初の clear）に無く後から消した三角形のうち、3 頂点とも画面の高さ（持ち上げ・合わせ込みの後）が
          いずれかの段の面から R0 m 以内で、面へ置いた後の傾きが 5° 未満のもの。
使い方: python3 unkill_draped.py <data_dir> <base_clear.json>   （dem_pack.py・conform.py の後、hole_fill.py の前）
"""
import os, sys, json, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo, Lift, Conform, R0
from orphan_road import screen_y


def main():
    DATA = sys.argv[1]; BASE = json.load(open(sys.argv[2]))["chunks"]
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin")); DR = CF.DR
    if DR.H is None: print("no road_dem.bin"); return
    p = os.path.join(DATA, "clear.json"); J = json.load(open(p)); CH = J["chunks"]; st = collections.Counter()
    for c in G.S["chunks"]:
        if c["layer"] != "road": continue   # 白線は戻さない（ずれた複製が多い）
        key = c["file"] + ":" + str(c["pos"]); kl = CH.get(key)
        if not kl: continue
        cand = np.array(sorted(set(kl) - set(BASE.get(key, []))), int)
        if not len(cand): continue
        V = G.pos(c); n = len(V) // 3; cand = cand[cand < n]
        if not len(cand): continue
        P = V[:n * 3].reshape(-1, 3, 3)[cand].reshape(-1, 3).copy()
        h = DR.H; DR.H = None; y = screen_y(LF, CF, P, False); DR.H = h   # 面へ置く前の画面の高さ
        D = DR.at(P[:, 0], P[:, 2], y); ok = np.isfinite(D) & (np.abs(y - D) < R0)
        ok3 = ok.reshape(-1, 3).all(1)
        Q = P.copy(); Q[:, 1] = DR.adj_many(P[:, 0], P[:, 2], y); T = Q.reshape(-1, 3, 3)
        nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(nn, axis=1); ny = np.where(L > 1e-9, np.abs(nn[:, 1]) / np.maximum(L, 1e-9), 1)
        back = cand[ok3 & (ny > 0.996)]
        if not len(back): continue
        rest = sorted(set(kl) - set(back.tolist()))
        if rest: CH[key] = rest
        else: del CH[key]
        st[c["layer"]] += len(back)
    J["note"] = J.get("note", "") + " / v114: なめらかな面へ置くと平らになる切れ端は戻した（unkill_draped.py）"
    json.dump(J, open(p, "w"), separators=(",", ":"))
    print("restored", dict(st))


if __name__ == "__main__":
    main()
