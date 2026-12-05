"""v114: 画面の路面の粗さを市内全域で数える（20m 升ごと）。
  tilt : 道路・橋・穴埋めの三角形で、画面の高さで 14° より急（法線の上向き 0.15〜0.97）、高さの差 0.3m 以上（折れた切れ端）。面積 m²
  stack: 地面から 3m 以内で、0.1〜0.8m 離れた路面の段が 2 つ以上重なっている点（まだら）。1m 点の数
  mark : 路面標示の三角形で、すぐ下の路面より 0.25m 以上浮いているか 0.1m 以上沈んでいるもの（散らばった白線）。面積 m²
使い方: python3 rough_scan.py <data_dir> [out.json]
"""
import os, sys, json, collections
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "../pipeline"))
from surface_lib import Geo, Lift, Conform, Surf
from orphan_road import screen_y
import rail_clearance as RC

C = 20.0


def main():
    DATA = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else None
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]
    RF = json.load(open(os.path.join(DATA, "roadfix.json")))
    RC.DATA = DATA; D = RC.load_drive()
    BJ = json.load(open(os.path.join(DATA, "bridges.json"))) if os.path.exists(os.path.join(DATA, "bridges.json")) else {"b": []}
    from scipy.spatial import cKDTree
    BP = [np.array(b["p"]).reshape(-1, 3) for b in BJ["b"]]
    bt = cKDTree(np.vstack(BP)[:, [0, 2]]) if BP else None   # 橋の床版（別スレッドの BridgeKit が描く所。中心線から半幅＋1m）は除く
    BRr = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ["b"]]) if BP else None
    def onbr(P):
        d, i = bt.query(np.atleast_2d(P), distance_upper_bound=14); ok = np.isfinite(d); i = np.minimum(i, len(BRr) - 1)
        return ok & (d < BRr[i])
    sc = collections.defaultdict(lambda: collections.Counter())
    def key(x, z): return (int(np.floor(x / C)), int(np.floor(z / C)))
    def area(T): return 0.5 * np.abs(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 1])
    marks = []
    for c in G.S["chunks"]:
        lay = c["layer"]
        if lay not in ("road", "mark", "bridge"): continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        V = V[:n * 3].copy(); kl = CL.get(c["file"] + ":" + str(c["pos"]))
        keep = np.ones(n, bool)
        if kl: kl = np.array(kl); keep[kl[kl < n]] = False
        if not keep.any(): continue
        T0 = V.reshape(-1, 3, 3)[keep]; P = T0.reshape(-1, 3).copy()
        P[:, 1] = screen_y(LF, CF, P, lay == "bridge"); T = P.reshape(-1, 3, 3)
        if lay == "mark": marks.append(T); continue
        nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(nn, axis=1)
        ny = np.where(L > 1e-9, np.abs(nn[:, 1]) / np.maximum(L, 1e-9), 1)
        bad = (ny > 0.15) & (ny < 0.97) & (np.ptp(T[:, :, 1], axis=1) > 0.3)
        bad &= T[:, :, 1].mean(1) > RC.ground_at(D, T[:, :, 0].mean(1), T[:, :, 2].mean(1)) - 0.3   # 地面の下に隠れた面は数えない
        if not bad.any(): continue
        cen = T[bad].mean(1); a = area(T[bad])
        if bt is not None: nb = onbr(cen[:, [0, 2]]); cen = cen[~nb]; a = a[~nb]
        for (x, _, z), aa in zip(cen, a): sc[key(x, z)]["tilt"] += float(aa); sc[key(x, z)]["t_" + lay] += float(aa)
    for f, arr in RF.get("tri", {}).items():
        T = np.array(arr, float).reshape(-1, 3, 3)
        nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(nn, axis=1); ny = np.abs(nn[:, 1]) / np.maximum(L, 1e-9)
        bad = (ny < 0.97) & (np.ptp(T[:, :, 1], axis=1) > 0.3)
        for (x, _, z), aa in zip(T[bad].mean(1), area(T[bad])): sc[key(x, z)]["tilt"] += float(aa); sc[key(x, z)]["t_tri"] += float(aa)
    print("tilt done", flush=True)
    S = Surf(DATA)
    if marks:
        M = np.concatenate(marks); cen = M.mean(1); a = area(M)
        big = a > 0.02
        order = np.lexsort((cen[:, 2] // 800, cen[:, 0] // 800))
        for j in order:
            if not big[j]: continue
            x, y, z = cen[j]; lv = S.levels(x, z, raw=True)
            lv = lv[lv < y + 1.0] if len(lv) else lv
            if not len(lv): continue
            d = y - lv.max()
            if d > 0.25 or d < -0.1:
                if bt is not None and onbr([x, z])[0]: continue
                sc[key(x, z)]["mark"] += float(a[j])
    print("mark done", flush=True)
    # まだら: 地上の車線の近くの 2m 点
    from lane_straighten import load
    T = load(DATA); pts = set()
    for e in T["lanes"]:
        p = np.asarray(e["p"], float)
        for q in p[::2]: pts.add((int(q[0] // 2), int(q[2] // 2)))
    pts = sorted(pts, key=lambda k: (k[0] // 400, k[1] // 400))
    for i, j in pts:
        x, z = i * 2 + 1.0, j * 2 + 1.0; g = float(RC.ground_at(D, x, z)); lv = S.levels(x, z, raw=True)
        lv = lv[lv < g + 3.0] if len(lv) else lv
        if len(lv) < 2: continue
        d = np.diff(np.sort(lv))
        if ((d > 0.1) & (d < 0.8)).sum() >= 1 and lv.max() - lv.min() > 0.15:
            if bt is not None and onbr([x, z])[0]: continue
            sc[key(x, z)]["stack"] += 1
    tot = collections.Counter()
    for v in sc.values(): tot.update(v)
    rows = sorted(([k[0] * C + C / 2, k[1] * C + C / 2, round(v["tilt"], 1), round(v["mark"], 1), v["stack"]] for k, v in sc.items()),
                  key=lambda r: -(r[2] + 3 * r[3] + 0.5 * r[4]))
    print("totals", {k: round(v, 1) for k, v in tot.items()}, "cells", len(rows))
    print("cells tilt>2", sum(r[2] > 2 for r in rows), "mark>0.5", sum(r[3] > 0.5 for r in rows), "stack>5", sum(r[4] > 5 for r in rows))
    for r in rows[:40]: print(r)
    if OUT: json.dump({"tot": tot, "rows": rows}, open(OUT, "w"))


if __name__ == "__main__":
    main()
