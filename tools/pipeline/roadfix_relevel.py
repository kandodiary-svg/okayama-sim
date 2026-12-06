"""v109: 道路の穴埋めの帯（data/roadfix.json、v86）の高さを今の車線に合わせる。

症状: 穴埋めの帯は v86 の車線の高さで作ったまま、画面で lift.json の持ち上げだけを足していた。その後に車線の高さを
      直した（v101〜v108）ので、立体交差の坂（岡山西バイパスなど）で帯が今の路面・車線と食い違い、くしゃくしゃに折れて見えた。
直し方: 帯の各点の高さを、2.5m 以内で元の高さから 2m 以内の今の車線（交差点の中の線も）の高さにする（画面の高さそのもの。
      画面では持ち上げを足さない: screen=1）。近くに車線の無い点・傾きが 12% を超える区間は帯を切って捨てる。
使い方: python3 roadfix_relevel.py <data_dir>
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from orphan_road import lane_points

R = 2.5; DYMAX = 2.0; GMAX = 0.12


def main():
    DATA = sys.argv[1]; p = os.path.join(DATA, "roadfix.json"); J = __import__("rfpack").load(DATA)   # v120: tri は roadfix_tri.bin
    if J.get("screen"): print("already releveled"); return
    T = load(DATA); P = lane_points(T, 0.5); tr = cKDTree(P[:, [0, 2]])
    from surface_lib import Lift
    LF = Lift(os.path.join(DATA, "lift.json"))
    out = {}; kept = drop = 0
    for f, L in J["files"].items():
        res = []
        for a in L:
            q = np.array(a, float).reshape(-1, 3)
            if LF.R: q[:, 1] += LF.dy(q[:, 0], q[:, 1], q[:, 2], np.zeros(len(q), bool))   # 画面で足していた持ち上げ
            ok = np.zeros(len(q), bool); y = q[:, 1].copy()
            for k, ii in enumerate(tr.query_ball_point(q[:, [0, 2]], R)):
                if not ii: continue
                ii = np.array(ii); c = ii[np.abs(P[ii, 1] - q[k, 1]) < DYMAX]
                if not len(c): continue
                j = c[np.argmin(np.hypot(P[c, 0] - q[k, 0], P[c, 2] - q[k, 2]))]; y[k] = P[j, 1]; ok[k] = True
            q[:, 1] = y
            seg = ok[:-1] & ok[1:]
            L2 = np.hypot(np.diff(q[:, 0]), np.diff(q[:, 2])); seg &= np.abs(np.diff(q[:, 1])) <= GMAX * np.maximum(L2, 0.5)
            run = []
            for k in range(len(q) - 1):
                if seg[k]:
                    if not run: run = [k]
                    run.append(k + 1)
                else:
                    if len(run) >= 2: res.append([round(float(v), 2) for v in q[run].ravel()])
                    run = []
            if len(run) >= 2: res.append([round(float(v), 2) for v in q[run].ravel()])
            kept += int(seg.sum()); drop += int((~seg).sum())
        if res: out[f] = res
    J["files"] = out; J["screen"] = 1
    J["note"] = J.get("note", "") + " / v109: 高さを今の車線に合わせた（画面の高さ。持ち上げは足さない。roadfix_relevel.py）"
    __import__("rfpack").save(DATA, J)
    print("segments kept", kept, "dropped", drop)


if __name__ == "__main__":
    main()
