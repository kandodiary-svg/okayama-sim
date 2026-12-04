"""v111: 同じ道（OSM の同じ way）の並んだ車線どうしで高さが食い違う所を直す。

症状: 国道30号×国道2号バイパスなどで、地上の道の 4 車線のうち 2 車線だけが高架の高さ（7.6m）にあり、
      そこへ上り下りする交差点の中の線・床版が斜めの板になって、くしゃくしゃに見えた（v107 の路面への合わせ込みの誤り）。
見つけ方: 車線の各点で、同じ way の別の車線（中心から 8m 以内、向きがほぼ平行）の一番近い点の高さを 1 本 1 票で集める。
      票を高さの近いもの（0.8m 以内）でまとめ、自分の組から 1.5m 以上離れた組の方が票が多ければ誤り。
      同数の時: 橋（bridge）・layer≥1 の道は高い方、それ以外の地上の道は低い方（地面に近い方）を正しいとする。
      取り付けの坂（*_link）で同数の時は触らない。
直し方: 誤りの点の高さを正しい側の高さにし、つながる交差点の中の線は端の差を線形に配る。
使い方: python3 lane_sib_fix.py <data_dir>   （lane_dip_fix.py の前）
"""
import os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Waymap
import rail_clearance as RC

R = 8.0; BAD = 1.5; AGREE = 0.8


def dens(p, step=1.0):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
    if s[-1] < 1e-6: return p[:1].copy()
    t = np.arange(0, s[-1] + 1e-6, step)
    return np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]


def tangents(p):
    t = np.gradient(p[:, [0, 2]], axis=0) if len(p) > 1 else np.array([[1.0, 0.0]])
    return t / np.maximum(1e-9, np.linalg.norm(t, axis=1))[:, None]


def main():
    DATA = sys.argv[1]; T = load(DATA); W = Waymap(); RC.DATA = DATA; D = RC.load_drive()
    L, C = T["lanes"], T["conns"]
    way = {}
    for i, e in enumerate(L):
        ws = W.lane_ways(e)
        if len(ws) == 1: way[i] = next(iter(ws))
    P = []; LI = []; TG = []
    for i in way:
        q = dens(np.asarray(L[i]["p"], float)); P.append(q); LI += [i] * len(q); TG.append(tangents(q))
    P = np.vstack(P); LI = np.array(LI); TG = np.vstack(TG); WY = np.array([way[i] for i in LI])
    tr = cKDTree(P[:, [0, 2]])
    old_end = {}; nfix = 0; npts = 0; log = collections.Counter()
    for i in sorted(way):
        w = way[i]; tg = W.T[w]; hw = str(tg.get("highway", ""))
        high_ok = bool(tg.get("bridge")) or W.layer(w) >= 1
        link = "link" in hw
        p = np.asarray(L[i]["p"], float); n = len(p)
        if n < 2: continue
        tp = tangents(p); tgt = np.full(n, np.nan)
        for k in range(n):
            idx = tr.query_ball_point(p[k, [0, 2]], R)
            if not idx: continue
            idx = np.array(idx); m = (WY[idx] == w) & (LI[idx] != i) & (np.abs((TG[idx] * tp[k]).sum(1)) > 0.8)
            idx = idx[m]
            if not len(idx): continue
            # 1 本 1 票（その車線の一番近い点）
            best = {}
            for j in idx:
                d = np.hypot(*(P[j, [0, 2]] - p[k, [0, 2]]))
                if LI[j] not in best or d < best[LI[j]][0]: best[LI[j]] = (d, P[j, 1])
            y = p[k, 1]; o = np.array([b[1] for b in best.values()])
            if np.abs(o - y).min() <= AGREE and (np.abs(o - y) <= BAD).mean() >= 0.5: continue
            # 票を高さでまとめる（自分も 1 票）。自分の組が少数なら多数の組へ、同数なら地上の道は低い組・橋は高い組へ
            v = np.r_[o, y]; grp = []
            for h in np.sort(v):
                if grp and h - grp[-1][-1] < AGREE: grp[-1].append(h)
                else: grp.append([h])
            mine = [gp for gp in grp if any(abs(h - y) < 1e-9 for h in gp)][0]
            other = [gp for gp in grp if gp is not mine and abs(np.median(gp) - y) > BAD]
            if not other: continue
            big = max(other, key=len)
            if len(big) > len(mine): tgt[k] = float(np.median(big)); continue
            if len(big) < len(mine) or link: continue
            hb = float(np.median(big)); g = float(RC.ground_at(D, p[k, 0], p[k, 2]))
            if high_ok:
                if hb > y: tgt[k] = hb
            elif hb < y and hb - g < 2.5: tgt[k] = hb
        bad = np.isfinite(tgt)
        if bad.sum() < 2: continue
        # 誤りの点を正しい高さに。区間の外側 1 点との間はなめらかに（つなぎ目の段は lane_grade_fix 系で）
        old_end[i] = (float(p[0, 1]), float(p[-1, 1]))
        for k in np.where(bad)[0]: L[i]["p"][k][1] = float(tgt[k])
        nfix += 1; npts += int(bad.sum()); log[(hw, "high" if high_ok else "ground")] += 1
    nc = 0
    for c in C:
        da = db = 0.0
        if c["a"] in old_end: da = float(L[c["a"]]["p"][-1][1]) - old_end[c["a"]][1]
        if c["b"] in old_end: db = float(L[c["b"]]["p"][0][1]) - old_end[c["b"]][0]
        if abs(da) < 0.005 and abs(db) < 0.005: continue
        q = np.asarray(c["p"], float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]; u = s / max(1e-6, s[-1])
        q[:, 1] += da * (1 - u) + db * u; c["p"] = q; nc += 1
    print("lanes fixed", nfix, "pts", npts, "conns shifted", nc, dict(log))
    save(T, DATA)


if __name__ == "__main__":
    main()
