"""v111: 地上の車線の下に路面が無い所（高架の下など）を舗装で埋める（data/roadfix.json の "tri" に追記）。

症状: 国道2号バイパスの高架の下の交差点などで、PLATEAU の道路の面が高架の形に抜けていて、地上の車線の下が地形（航空写真）だった。
      写真に写った高架の屋根が黒っぽい切れ端に見え、路面と交互にまだらに見えた（青江・国道30号など）。
見つけ方: 真上に高架（車線より 2.5m 以上高い路面）があり、地上の車線・交差点の中の線（地面から 1.5m 以内）の 1m おきの点から 2.6m 以内の 2m 升で、
      画面の路面（持ち上げ・合わせ込み・穴埋めの後）に車線の高さから 0.35m 以内の段が無く、周り（8 方向、18m 以内）の 4 方向以上に
      同じ高さの路面がある升（PLATEAU の道の無い郊外の道は埋めない）。
直し方: その升を 2 枚の三角形にし、各頂点の高さを 15m 以内の地上の車線の点に当てはめた平面の高さ − 0.08m にする（hole_fill.py と同じ）。
使い方: [GAP_ALL=1] python3 gap_fill.py <data_dir>   （hole_fill.py の後。GAP_ALL=1: v115 高架の下に限らず、道の中の車線の下の抜け（向かい合う 4 組のうち 3 組で両側 6m 以内に路面）も埋める（橋の床版・踏切 8m 以内は除く））
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Surf
import rail_clearance as RC
from hole_fill import dens, GLV, DROP, load_dem

CELL = 2.0; RW = 2.6; TOL = 0.35; PR = 15.0


def plane_h(GP, tr, x, z):
    dd, ii = tr.query([x, z], k=48, distance_upper_bound=PR); m = np.isfinite(dd)
    if not m.any(): return None
    X = GP[ii[m]]; w = 1.0 / np.maximum(1.0, dd[m]); use = np.ones(len(X), bool); coef = None
    if len(X) >= 6:
        for _ in range(2):
            A = np.c_[np.ones(use.sum()), X[use, 0] - x, X[use, 2] - z]
            coef = np.linalg.lstsq(A * w[use, None], X[use, 1] * w[use], rcond=None)[0]
            nu = np.abs(X[:, 1] - (coef[0] + coef[1] * (X[:, 0] - x) + coef[2] * (X[:, 2] - z))) < 0.3
            if nu.sum() < 6: break
            use = nu
        if abs(coef[1]) < 0.12 and abs(coef[2]) < 0.12: return float(coef[0])
    k6 = np.argsort(dd[m])[:6]; ww = 1.0 / np.maximum(0.5, dd[m][k6]) ** 2
    return float((X[k6, 1] * ww).sum() / ww.sum())


def main():
    DATA = sys.argv[1]; DEM = load_dem(); RC.DATA = DATA; D = RC.load_drive(); T = load(DATA); S = Surf(DATA)
    P = np.vstack([dens(np.asarray(e["p"], float)) for e in list(T["lanes"]) + list(T["conns"]) if len(e["p"]) > 1])
    gl = P[:, 1] - RC.ground_at(D, P[:, 0], P[:, 2]) < GLV
    GP = P[gl]; tr = cKDTree(GP[:, [0, 2]])
    # v115: GAP_ALL=1 なら高架の下に限らず、周りを路面に囲まれた車線の下の抜け（PLATEAU の道の面の間の溝・切れ目）も埋める
    ALL = os.environ.get("GAP_ALL") == "1"
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"] if os.path.exists(os.path.join(DATA, "bridges.json")) else []
    BP = np.vstack([np.array(b["p"]).reshape(-1, 3) for b in BJ]) if BJ else np.zeros((1, 3)) + 1e9; bt = cKDTree(BP[:, [0, 2]])
    BR = np.concatenate([np.maximum(np.array(b["wl"], float), np.array(b["wr"], float)) / 100 + 1.0 for b in BJ]) if BJ else np.zeros(1)
    def onbr(x, z):
        d, i = bt.query([x, z], distance_upper_bound=14); return bool(np.isfinite(d) and d < BR[min(i, len(BR) - 1)])
    RP, _ = RC.rails(json.load(open(os.path.join(DATA, "jr.json")))); rt = cKDTree(RP[:, [0, 2]])
    # 候補の升（車線の点から RW 以内）
    cells = {}
    r = int(np.ceil(RW / CELL))
    for x, y, z in GP[::1]:
        ci, cj = int(np.floor(x / CELL)), int(np.floor(z / CELL))
        for di in range(-r, r + 1):
            for dj in range(-r, r + 1):
                cx, cz = (ci + di + 0.5) * CELL, (cj + dj + 0.5) * CELL
                if (cx - x) ** 2 + (cz - z) ** 2 <= RW * RW:
                    k = (ci + di, cj + dj)
                    if k not in cells: cells[k] = y
    print("candidate cells", len(cells))
    keys = sorted(cells, key=lambda k: (int(k[0] * CELL // 800), int(k[1] * CELL // 800)))
    out = collections.defaultdict(list); st = collections.Counter(); hc = {}
    def H(i, j):
        if (i, j) not in hc: hc[(i, j)] = plane_h(GP, tr, i * CELL, j * CELL)
        return hc[(i, j)]
    for (i, j) in keys:
        cx, cz = (i + 0.5) * CELL, (j + 0.5) * CELL
        lv = S.levels(cx, cz); y = cells[(i, j)]
        if len(lv) and np.abs(lv - y).min() < TOL: continue
        if not ALL and (not len(lv) or lv.max() < y + 2.5): continue   # 頭の上に高架がある所だけ（道の縁の外・郊外の道は埋めない）
        if ALL and (onbr(cx, cz) or rt.query([cx, cz])[0] < 8.0): st["bridge/rail"] += 1; continue   # 橋の床版（BridgeKit）・踏切は別の仕組み
        f = "road@" + f"{int(np.floor(cx / 800))}_{int(np.floor(cz / 800))}"
        if f not in S.G.S["files"]: st["no tile"] += 1; continue
        # 周りに同じ高さの路面がある所の穴だけ（PLATEAU の道が無い郊外の道は埋めない）
        nb = 0; hit = []
        for ang in np.arange(8) * np.pi / 4:
            h_ = False
            for rr in ((2.0, 4.0, 6.0) if ALL else (6.0, 12.0, 18.0)):
                l2 = S.levels(cx + rr * np.cos(ang), cz + rr * np.sin(ang))
                if len(l2) and np.abs(l2 - y).min() < 0.5: nb += 1; h_ = True; break
            hit.append(h_)
        if nb < 4: st["isolated"] += 1; continue
        # GAP_ALL: 道の中のすき間だけ（向かい合う 4 組のうち 3 組以上で、両側 6m 以内に路面）。道の縁の外へは広げない
        if ALL and sum(hit[k] and hit[k + 4] for k in range(4)) < 3: st["edge"] += 1; continue
        # 下に車線の高さの路面がある（地上の路面より高い段だけの所は埋める）
        hs = [H(i, j), H(i + 1, j), H(i + 1, j + 1), H(i, j + 1)]
        if DEM is not None:
            hd = DEM(np.array([i, i + 1, i + 1, i]) * CELL, np.array([j, j, j + 1, j + 1]) * CELL)
            hs = [float(a) if np.isfinite(a) else b for a, b in zip(hd, hs)]
        if any(h is None for h in hs): st["no plane"] += 1; continue
        if len(lv) and np.abs(lv - np.mean(hs)).min() < TOL: continue
        a = [i * CELL, hs[0] - DROP, j * CELL]; b = [(i + 1) * CELL, hs[1] - DROP, j * CELL]
        c = [(i + 1) * CELL, hs[2] - DROP, (j + 1) * CELL]; d = [i * CELL, hs[3] - DROP, (j + 1) * CELL]
        for v in (a, b, c, a, c, d): out[f] += [round(v[0], 1), round(v[1], 2), round(v[2], 1)]
        st["cells filled"] += 1
    p = os.path.join(DATA, "roadfix.json"); J = json.load(open(p)); tri = J.get("tri", {})
    for f, v in out.items(): tri[f] = tri.get(f, []) + v
    J["tri"] = tri
    J["note"] = J.get("note", "") + " / v111: 地上の車線の下に路面が無い所（高架の下など）を埋めた三角形も tri に追記（gap_fill.py）"
    json.dump(J, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
    print(dict(st), "files", len(out))


if __name__ == "__main__":
    main()
