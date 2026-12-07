"""v125: 車線に沿った舗装の帯（lift.json decks の t=1。orphan_road.py が v109 で敷いた物）の高さを、今の車線の高さへ合わせ直す。

症状: 帯を敷いた後の工程（road_dem の車線合わせ、こぶ・へこみ直し）で車線の高さが変わったのに、帯は古い高さのままだった。
      3,215 本のうち 919 本が車線より 0.3〜1.6m 高く、なめらかな面（路面 DEM）の無い所（堤防・坂・立体交差の脇）では
      縁に壁のついた箱のような板が道の上に浮いて見えた（百間川の堤防 (6511,55) など）。
直し方: 帯の点ごとに、1.0m 以内の車線・交差点の中の線の点のうち高さの一番近い物（差 2.5m まで）の高さにする
      （app の Lift.buildDecks が 7cm 下げて描く）。前後 2 点でなめらかにする。
使い方: python3 ribbon_sync.py <data_dir>   （車線を書き換える工程の後。何度流しても同じ）
"""
import os, sys, json
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load

R = 1.0; DYMAX = 2.5


def main():
    DATA = sys.argv[1]; T = load(DATA); LJ = json.load(open(os.path.join(DATA, "lift.json")))
    P = []
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = e["p"]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
            if s[-1] < 0.1: P.append(p[:1]); continue
            t = np.r_[np.arange(0, s[-1], 0.5), s[-1]]; P.append(np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])])
    P = np.vstack(P); tr = cKDTree(P[:, [0, 2]])
    nd = npt = 0; mx = 0
    for d in LJ["decks"]:
        if not d.get("t"): continue
        q = np.array(d["p"], float).reshape(-1, 3); ny = q[:, 1].copy(); has = np.zeros(len(q), bool)
        for k, ii in enumerate(tr.query_ball_point(q[:, [0, 2]], R)):
            if not ii: continue
            dy = P[ii, 1] - q[k, 1]; j = int(np.argmin(np.abs(dy)))
            if abs(dy[j]) < DYMAX: ny[k] = P[ii[j], 1]; has[k] = True
        if not has.any(): continue
        if not has.all():
            idx = np.arange(len(q)); ny = np.interp(idx, idx[has], ny[has])
        if len(ny) >= 5: ny = np.r_[ny[:2], np.convolve(ny, np.ones(5) / 5, "valid"), ny[-2:]]
        ch = np.abs(ny - q[:, 1])
        if ch.max() > 0.02:
            nd += 1; npt += int((ch > 0.02).sum()); mx = max(mx, float(ch.max()))
            q[:, 1] = ny; d["p"] = [round(float(v), 2) for v in q.ravel()]
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("ribbons re-levelled", nd, "points", npt, "max change %.2f" % mx)


if __name__ == "__main__":
    main()
