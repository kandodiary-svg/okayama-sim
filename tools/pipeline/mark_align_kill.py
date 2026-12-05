"""v115: 交差点の中などで、向きのばらばらな白線の切れ端を消す（clear.json に追記）。

症状: 国道2号の橋のたもとの交差点などで、路面の上に白い棒（細い線の切れ端）が車線と関係ない向きに散らばって見えた。
      PLATEAU の路面標示の、別の段・別の時期の線が重なって残ったもの。
消すもの: 白線の三角形のうち細い線（幅 0.25m 未満、長さ 1m 以上）で、
          ・交差点の中（6m 以内の同じ高さ（±2m）の車線が、どれもその手前で終わっている所）にあるもの（markings.py が道の線を
            交差点を横切って引いた切れ端）。または
          ・すぐ横の車線（3m 以内。無ければいちばん近い車線。その車線の始まりと終わりの間）のどの向きとも 15° 以上ずれているもの
            （ただし車線に 30〜60° の斜めで、5m 以内に横へずれて同じ向き（±6°）の線が 2 枚以上ある所はゼブラの縞として残す）
          （橋の床版の上も同じ。床版の上の白線は BridgeKit が縦断へ置くだけなので、切れ端はここで消す）
使い方: python3 mark_align_kill.py <data_dir>   （mark_hidden_kill.py の後）
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo
from lane_straighten import load

WMAX = 0.25; LMIN = 1.0; RL = 6.0; ANG = 15.0; RS = 5.0; ANGS = 6.0


def dens(p, step=1.0):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
    if s[-1] < 1e-6: return None
    t = np.arange(0, s[-1] + 1e-6, step); q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]
    g = np.gradient(q[:, [0, 2]], axis=0) if len(q) > 1 else np.zeros((1, 2))
    return q, np.arctan2(g[:, 1], g[:, 0])


def main():
    DATA = sys.argv[1]; G = Geo(DATA); T = load(DATA)
    P = []; A = []; NL = 0; AH = []; BH = []
    for k, e in enumerate(list(T["lanes"]) + list(T["conns"])):
        if k == len(T["lanes"]): NL = sum(len(a) for a in A)
        if len(e["p"]) < 2: continue
        r = dens(np.asarray(e["p"], float))
        if r is None: continue
        P.append(r[0]); A.append(r[1]); m = len(r[0]); s0 = np.arange(m, dtype=float); AH.append(s0[::-1].copy()); BH.append(s0)
    P = np.vstack(P); A = np.concatenate(A); AH = np.concatenate(AH); BH = np.concatenate(BH); lt = cKDTree(P[:, [0, 2]])
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"] if os.path.exists(os.path.join(DATA, "bridges.json")) else []
    BP = np.vstack([np.array(b["p"]).reshape(-1, 3) for b in BJ]) if BJ else np.zeros((1, 3)) + 1e9; bt = cKDTree(BP[:, [0, 2]])
    BR = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ]) if BJ else np.zeros(1)
    p = os.path.join(DATA, "clear.json"); J = json.load(open(p)); CH = J["chunks"]
    # 細い線の三角形を集める
    S = []   # (key, idx, cx, cy, cz, ang)
    for c in G.S["chunks"]:
        if c["layer"] != "mark": continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        key = c["file"] + ":" + str(c["pos"]); kl = set(CH.get(key, []))
        Tr = V[:n * 3].reshape(-1, 3, 3)
        E = [Tr[:, b] - Tr[:, a] for a, b in ((0, 1), (1, 2), (2, 0))]
        L = np.stack([np.hypot(e[:, 0], e[:, 2]) for e in E], 1); k = L.argmax(1); Lm = L.max(1)
        ar = 0.5 * np.abs(np.cross(E[0], -E[2])[:, 1]); w = 2 * ar / np.maximum(Lm, 1e-6)
        ok = (Lm >= LMIN) & (w < WMAX)
        for i in np.where(ok)[0]:
            if i in kl: continue
            e = E[k[i]][i]; S.append((key, int(i), *Tr[i].mean(0), float(np.arctan2(e[2], e[0])), float(Lm[i])))
    print("thin strokes", len(S), flush=True)
    if not S: return
    C = np.array([s[2:5] for s in S]); AN = np.array([s[5] for s in S]); Lj = np.array([s[6] for s in S])
    def adiff(a, b): d = np.abs((a - b) % np.pi); return np.minimum(d, np.pi - d)
    st = collections.Counter(); kill = collections.defaultdict(set); stt = cKDTree(C[:, [0, 2]])
    near = lt.query_ball_point(C[:, [0, 2]], RL)
    sib = stt.query_ball_point(C[:, [0, 2]], RS)
    db, ib = bt.query(C[:, [0, 2]], distance_upper_bound=14)
    for j in range(len(S)):
        nb = [q for q in near[j] if abs(P[q, 1] - C[j, 1]) < 2.0]
        if not nb: st["no lane"] += 1; continue
        nl = np.array([q for q in nb if q < NL], int)
        if len(nl):   # 車線の横（車線の始まりと終わりの間）か
            dx = C[j, 0] - P[nl, 0]; dz = C[j, 2] - P[nl, 2]; lon = dx * np.cos(A[nl]) + dz * np.sin(A[nl])
            nl = nl[(lon <= AH[nl] + 0.5) & (lon >= -BH[nl] - 0.5)]
        if not len(nl):   # 交差点の中（車線が切れた先）: 道の線が交差点を横切って引かれた切れ端。細い線は残さない
            kill[S[j][0]].add(S[j][1]); st["junction"] += 1; continue
        dl = np.hypot(P[nl, 0] - C[j, 0], P[nl, 2] - C[j, 2]); nc = nl[dl < 3.0] if (dl < 3.0).any() else nl[np.argsort(dl)[:3]]   # すぐ横の車線（3m 以内、無ければ近い 3 点）
        da = adiff(A[nc], AN[j]).min()
        if da < np.radians(ANG): st["aligned"] += 1; continue
        if np.radians(30) < da < np.radians(60):   # ゼブラ（導流帯）の縞: 車線に斜め、横にずれて並ぶ同じ向きの線が 2 枚以上
            dv = C[sib[j]][:, [0, 2]] - C[j, [0, 2]]; lat = np.abs(-dv[:, 0] * np.sin(AN[j]) + dv[:, 1] * np.cos(AN[j]))
            same = [q for q, l in zip(sib[j], lat) if abs(C[q, 1] - C[j, 1]) < 1.0 and adiff(AN[q], AN[j]) < np.radians(ANGS) and l > 0.5]
            if len(same) >= 2: st["zebra"] += 1; continue
        kill[S[j][0]].add(S[j][1]); st["killed"] += 1
    for key, s in kill.items(): CH[key] = sorted(set(CH.get(key, [])) | s)
    J["note"] = J.get("note", "") + " / v115: 向きのばらばらな白線の切れ端（mark_align_kill.py）"
    if os.environ.get("DRY") != "1": json.dump(J, open(p, "w"), separators=(",", ":"))
    print(dict(st))
    if os.environ.get("DUMP"): json.dump([[S[j][2], S[j][4]] for j in range(len(S)) if S[j][1] in kill.get(S[j][0], ())], open(os.environ["DUMP"], "w"))


if __name__ == "__main__":
    main()
