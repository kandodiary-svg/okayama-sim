"""v118: 車線が通る所の路面の切れ目（車線の前後には同じ高さの路面があるのに、その間 2m 升に路面が無い）を埋める（data/roadfix.json の "tri" に追記）。

症状: 高速の横の盛り土の側道（-2650,-3775）などで、PLATEAU の路面が車線を横切って 2m ほど欠け、欠けた所から下の斜面の地面と両側の壁が見えた。
      gap_fill.py は地面から 1.5m 以内の車線・向かい合う 4 組のうち 3 組で囲まれた所だけなので、道の縁まで抜けた切れ目は残っていた。
見つけ方: すべての車線・交差点の中の線の 1m おきの点から 1.6m 以内の 2m 升で、画面の路面に車線の高さから 0.35m 以内の段が無く、
      車線の向きの前と後ろの両方（2・4・6m 先）に車線の高さ ±0.5m の路面がある升。橋の床版・線路 8m 以内は除く。
直し方: 升の 4 隅の高さは、6m 以内で升の車線の高さから 1m 以内の車線の点の距離の重み平均 − 0.08m（なめらかな面があればその高さ）。
使い方: python3 gap_lane.py <data_dir>   （gap_fill.py の後。埋めた升は次から路面になるので、もう一度流しても増えない）
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Surf
import rail_clearance as RC
from hole_fill import dens, DROP, load_dem

CELL = 2.0; RW = 2.2; TOL = 0.35   # v120: 1.6→2.2m（車線と車線の間 1.65m の所の欠けが漏れていた）


def merge(DATA, files):
    import pickle; out = collections.defaultdict(list); st = collections.Counter()
    for f in files:
        o, c = pickle.load(open(f, "rb")); st.update(c)
        for k, v in o.items(): out[k] += v
    return out, st


def main():
    DATA = sys.argv[1]
    if os.environ.get("GL_MERGE"):
        out, st = merge(DATA, os.environ["GL_MERGE"].split(","))
        if os.environ.get("GL_SLIVERS"):   # 前の結果から細いすき間の板だけを足す（升は 0.1m の倍数の座標）
            o2, _ = merge(DATA, os.environ["GL_SLIVERS"].split(","))
            for f, v in o2.items():
                q = np.asarray(v, float).reshape(-1, 6, 3); r = np.abs(q[:, :, [0, 2]] * 10 - np.round(q[:, :, [0, 2]] * 10)).max((1, 2)) > 1e-6
                out[f] += q[r].reshape(-1).tolist(); st["slivers filled"] += int(r.sum())
        import rfpack; J = rfpack.load(DATA); tri = J.get("tri", {})
        for f, v in out.items(): tri[f] = tri.get(f, []) + v
        J["tri"] = tri; J["note"] = J.get("note", "") + " / v120: 車線の左右に路面がある所・半分欠けた升・細いすき間も埋めた（gap_lane.py）"
        rfpack.save(DATA, J); print(dict(st), "files", len(out)); return
    DATA = sys.argv[1]; DEM = load_dem(); RC.DATA = DATA; T = load(DATA); S = Surf(DATA)
    S.LAYERS = {"road", "bridge"}   # v120: 白線・標示の面は路面に数えない（路面の欠けを標示だけが覆っていた所が残っていた (-3673,1214)）
    segs = [np.asarray(e["p"], float) for e in list(T["lanes"]) + list(T["conns"]) if len(e["p"]) > 1]
    P = []; DIR = []
    for p in segs:
        q = dens(p); d = np.gradient(q[:, [0, 2]], axis=0); n = np.linalg.norm(d, axis=1, keepdims=True); d = d / np.maximum(n, 1e-6)
        P.append(q); DIR.append(d)
    P = np.vstack(P); DIR = np.vstack(DIR); tr = cKDTree(P[:, [0, 2]])
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"]
    BP = np.vstack([np.array(b["p"]).reshape(-1, 3) for b in BJ]); bt = cKDTree(BP[:, [0, 2]])
    BR = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ])
    def onbr(x, z):
        d, i = bt.query([x, z], distance_upper_bound=14); return bool(np.isfinite(d) and d < BR[min(i, len(BR) - 1)])
    RP, _ = RC.rails(json.load(open(os.path.join(DATA, "jr.json")))); rt = cKDTree(RP[:, [0, 2]])
    cells = {}; cd2 = {}
    r = int(np.ceil(RW / CELL))
    for k in range(len(P)):
        x, y, z = P[k]; ci, cj = int(np.floor(x / CELL)), int(np.floor(z / CELL))
        for di in range(-r, r + 1):
            for dj in range(-r, r + 1):
                cx, cz = (ci + di + 0.5) * CELL, (cj + dj + 0.5) * CELL
                d2 = (cx - x) ** 2 + (cz - z) ** 2
                if d2 <= RW * RW and ((ci + di, cj + dj) not in cells or d2 < cd2[(ci + di, cj + dj)]): cells[(ci + di, cj + dj)] = k; cd2[(ci + di, cj + dj)] = d2   # v120: いちばん近い車線の点
    print("candidate cells", len(cells), flush=True)
    keys = sorted(cells, key=lambda k: (int(k[0] * CELL // 800), int(k[1] * CELL // 800)))
    sh = os.environ.get("GL_SHARD")   # v120: "k/n" で 800m 区画ごとに n 本へ分けて並べて流す（GL_OUT に途中結果）。GL_MERGE=ファイル,... でまとめて書き込む
    if sh:
        sa, sb = map(int, sh.split("/")); keys = [k for k in keys if (int(k[0] * CELL // 800) * 7 + int(k[1] * CELL // 800)) % sb == sa]
    out = collections.defaultdict(list); st = collections.Counter()
    def hgt(x, z, y):
        ii = tr.query_ball_point([x, z], 6.0)
        if not ii: return None
        X = P[ii]; m = np.abs(X[:, 1] - y) < 1.0
        if not m.any(): return None
        X = X[m]; w = 1.0 / np.maximum(0.5, np.hypot(X[:, 0] - x, X[:, 2] - z)) ** 2; return float((X[:, 1] * w).sum() / w.sum())
    def both(px, pz, ux, uz, R, y):
        for sg in (1, -1):
            hit = False
            for rr in R:
                l2 = S.levels(px + sg * rr * ux, pz + sg * rr * uz)
                if len(l2) and np.abs(l2 - y).min() < 0.2: hit = True; break   # v120: 0.5→0.2m（車道より 0.25m 低い植え込みの帯を路面と数え、間を埋めた面が帯を隠した）
            if not hit: return False
        return True
    def road(x, z, y, tol=0.2):
        l = S.levels(x, z); return bool(len(l) and np.abs(l - y).min() < tol)
    def put(f, x0, z0, L, y):
        # v120: 升の外 0.7m に路面がある辺は 0.7m 広げる（升と元の路面の間に幅 30cm ほどの黒いすき間が残っていた (-3674.2,1214)）
        e = [0.7 if road(*q, y) else 0.0 for q in ((x0 - 0.7, z0 + L / 2), (x0 + L + 0.7, z0 + L / 2), (x0 + L / 2, z0 - 0.7), (x0 + L / 2, z0 + L + 0.7))]
        xa, xb, za, zb = x0 - e[0], x0 + L + e[1], z0 - e[2], z0 + L + e[3]
        quad(f, [(xa, za), (xb, za), (xb, zb), (xa, zb)], y, 0.6 * L, "cells filled" if L > 1.5 else "subcells filled")
    def quad(f, C, y, steep, tag):
        hs = [hgt(x, z, y) for x, z in C]
        if DEM is not None:
            hd = DEM(np.array([c[0] for c in C]), np.array([c[1] for c in C]))
            hs = [float(a) if np.isfinite(a) and abs(a - y) < 1.0 else b for a, b in zip(hd, hs)]
        if any(h is None for h in hs): st["no height"] += 1; return
        if max(hs) - min(hs) > steep: st["steep"] += 1; return
        A, B, Cc, D = [[C[k][0], hs[k] - DROP, C[k][1]] for k in range(4)]
        for v in (A, B, Cc, A, Cc, D): out[f] += [round(v[0], 2), round(v[1], 2), round(v[2], 2)]
        st[tag] += 1
    for n_, (i, j) in enumerate(keys):
        if n_ % 200000 == 0: print("cells", n_, len(keys), flush=True)
        k = cells[(i, j)]; y = P[k, 1]; dx, dz = DIR[k]
        cx, cz = (i + 0.5) * CELL, (j + 0.5) * CELL
        f = "road@" + f"{int(np.floor(cx / 800))}_{int(np.floor(cz / 800))}"
        if f not in S.G.S["files"]: st["no tile"] += 1; continue
        lv = S.levels(cx, cz)
        if not (len(lv) and np.abs(lv - y).min() < TOL):
            # v119: 升の真ん中に路面が無い升（前後に同じ高さの路面）
            if len(lv) and np.abs(lv - y).min() < 1.2: st["near level"] += 1; continue   # 高さが少しずれた路面がある所（重ねると白線を隠す）
            if onbr(cx, cz) or rt.query([cx, cz])[0] < 8.0: st["bridge/rail"] += 1; continue
            # v120: 左右（車線に直角）に路面がある升も埋める（4 車線の道の真ん中で車線に沿って細長く欠けた所が残っていた (-3673,1215)）
            #       前後だけで埋めるのは車線から 1.6m 以内の升（道の縁の出入りした所を升で埋めると縁が段々になった）
            near = np.hypot(cx - P[k, 0], cz - P[k, 2]) <= 1.2   # 1.6 だと道の縁がふくらんだ所の間を升で埋め、縁が段々になった (-3677,1217)
            if not (near and both(cx, cz, dx, dz, (2.0, 4.0, 6.0), y)) and not both(cx, cz, -dz, dx, (1.5, 2.5, 3.5, 4.5), y): st["open"] += 1; continue
            put(f, i * CELL, j * CELL, CELL, y); continue
        # v120: 真ん中に路面がある升でも、車線の線から横 1m 以内の 1m 升（四分の一）に路面が無ければ、その 1m 升だけ埋める（半分欠けた升が残っていた）
        px, pz = P[k, 0], P[k, 2]
        for ox, oz in ((0, 0), (1, 0), (0, 1), (1, 1)):
            qx, qz = i * CELL + ox + 0.5, j * CELL + oz + 0.5
            if abs((qx - px) * -dz + (qz - pz) * dx) > 1.0: continue
            l = S.levels(qx, qz)
            if len(l) and np.abs(l - y).min() < TOL: continue
            if len(l) and np.abs(l - y).min() < 1.2: st["near level"] += 1; continue
            if onbr(qx, qz) or rt.query([qx, qz])[0] < 8.0: st["bridge/rail"] += 1; continue
            if not both(qx, qz, dx, dz, (1.5, 3.0, 5.0), y) and not both(qx, qz, -dz, dx, (1.0, 2.0, 3.0, 4.0), y): st["open"] += 1; continue
            put(f, i * CELL + ox, j * CELL + oz, 1.0, y)
    # v120: 車線の 1m おきの点から横 ±2m を 0.25m おきに見て、路面が無く、すぐ左右（0.25〜0.75m）の両方に同じ高さの路面がある
    #       細いすき間（幅 0.5m 未満）は、車線の向きの 1.2m × 横 0.9m の板で埋める
    seen = set(); kk = [k for k in range(len(P)) if not sh or (int(P[k, 0] // 800) * 7 + int(P[k, 2] // 800)) % sb == sa]
    kk.sort(key=lambda k: (int(P[k, 0] // 800), int(P[k, 2] // 800)))
    del cells, cd2, keys; import gc; gc.collect()   # 細いすき間を探す間のメモリを減らす   # 800m 区画ごとに（Surf の区画の作り直しを減らす）
    print("cells done", dict(st), "sliver points", len(kk), flush=True)
    if os.environ.get("GL_NOSLIVER"): kk = []
    for k in kk:
        x, y, z = P[k]; dx, dz = DIR[k]; nx, nz = -dz, dx
        f = "road@" + f"{int(np.floor(x / 800))}_{int(np.floor(z / 800))}"
        if f not in S.G.S["files"]: continue
        for o in np.arange(-2.0, 2.01, 0.25):
            px, pz = x + nx * o, z + nz * o; key = (round(px * 4), round(pz * 4))
            if key in seen: continue
            l = S.levels(px, pz)
            if len(l) and np.abs(l - y).min() < 1.2: continue
            if not all(any(road(px + sg * r * nx, pz + sg * r * nz, y) for r in (0.25, 0.5, 0.75)) for sg in (1, -1)): continue
            if onbr(px, pz) or rt.query([px, pz])[0] < 8.0: continue
            seen.add(key)
            C = [(px + sx * 0.45 * nx + sz * 0.6 * dx, pz + sx * 0.45 * nz + sz * 0.6 * dz) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            quad(f, C, y, 0.5, "slivers filled")
    if sh:
        import pickle; pickle.dump((dict(out), dict(st)), open(os.environ["GL_OUT"], "wb")); print(dict(st)); return
    if os.environ.get("GL_DRY"): print(dict(st)); return
    import rfpack; J = rfpack.load(DATA); tri = J.get("tri", {})
    for f, v in out.items(): tri[f] = tri.get(f, []) + v
    J["tri"] = tri
    J["note"] = J.get("note", "") + " / v118: 車線が通る所の路面の切れ目（前後に同じ高さの路面）を埋めた三角形も tri に追記（gap_lane.py）"
    rfpack.save(DATA, J)
    print(dict(st), "files", len(out))


if __name__ == "__main__":
    main()
