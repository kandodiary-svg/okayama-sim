"""v108: 交差点の中の線（conns）の高さを、交差点ごとに 1 つのなめらかな面にそろえる。

症状: 交差点の中の線は、入る車線の終わりと出る車線の始まりの高さを直線でつないでいたので、同じ場所を横切る 2 本の線の高さが
      0.2〜1m 違うことがあった。画面の路面は 1 枚なので、どちらかの線を走る車が路面に沈む／浮く（車線と路面の 0.3m 超のずれの 6 割）。
直し方: 交差点（入る車線の行き先のノード）ごとに、そこに入る・出る車線の端の点（高さ）を通る平面（最小二乗）を作り、
      交差点の中の線の各点の高さをその面の値にする（両端は車線の端に合わせ、差は線形に配る）。
      端の高さの差が 1.5m を超える交差点（高さの違う道が同じノードにつながる立体の所）はそのまま。
使い方: python3 conn_level.py <data_dir>
"""
import os, sys, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save


def arcl(p): return np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]


def main():
    DATA = sys.argv[1]
    T = load(DATA); L = T["lanes"]; C = T["conns"]
    bynode = collections.defaultdict(list)
    for i, c in enumerate(C):
        if c["a"] == c["b"]: continue
        bynode[L[c["a"]].get("to")].append(i)
    nn = nc = skip = 0; maxch = []
    for node, cs in bynode.items():
        ends = {}
        for i in cs:
            a, b = C[i]["a"], C[i]["b"]
            ends[("a", a)] = np.asarray(L[a]["p"][-1], float); ends[("b", b)] = np.asarray(L[b]["p"][0], float)
        E = np.array(list(ends.values()))
        if len(E) < 3 or np.ptp(E[:, 1]) > 1.5: skip += 1; continue
        nn += 1
        # 端の点を通る平面（最小二乗）。端と平面の差は各線の中で線形に配る
        cx, cz = E[:, 0].mean(), E[:, 2].mean()
        A = np.c_[E[:, 0] - cx, E[:, 2] - cz, np.ones(len(E))]
        coef = np.linalg.lstsq(A, E[:, 1], rcond=None)[0]
        for i in cs:
            p = np.asarray(C[i]["p"], float)
            y = coef[0] * (p[:, 0] - cx) + coef[1] * (p[:, 2] - cz) + coef[2]
            ya = float(L[C[i]["a"]]["p"][-1][1]); yb = float(L[C[i]["b"]]["p"][0][1])
            f = arcl(p); f = f / max(1e-9, f[-1])
            y = y + (ya - y[0]) * (1 - f) + (yb - y[-1]) * f
            maxch.append(float(np.abs(y - p[:, 1]).max()))
            p2 = p.copy(); p2[:, 1] = y; C[i]["p"] = p2; nc += 1
    mc = np.array(maxch)
    print("junctions", nn, "skipped (mixed levels)", skip, "conns", nc, "| change >0.15m:", int((mc > 0.15).sum()), ">0.5m:", int((mc > 0.5).sum()))
    save(T, DATA)


if __name__ == "__main__":
    main()
