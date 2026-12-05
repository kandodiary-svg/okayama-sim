"""v109: 消した路面の三角形（orphan_road.py など）の跡の穴を、地上の車線の高さの舗装で埋める（data/roadfix.json の "tri"）。

症状: 急な面・突き出た面を消した後、その下に地面（PLATEAU の地形は道路の所が抜いてある）が無く、遠景の地形が
      白っぽく透けて見えていた（国道2号×岡山環状南道路の高架下など）。
やり方: 消した道路の層の三角形のうち、すべてを 5m 以下に分け、各頂点の高さを 15m 以内の地上の車線の点に当てはめた平面の高さにする
      （v111。10m 以内に点が無ければ使わない。平面が当てはまらなければ近い 6 点の重み付き平均）。近くに地上の車線が
      無い頂点は地面の高さ（高架の面を消した下に何も無く空が透けていた）。帯（t=1 の床版）・補修帯より 0.08m 下に置く（重なった所は上の面が見える）。
使い方: python3 hole_fill.py <data_dir> <消す前の clear.json>
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Geo
import rail_clearance as RC

R = 10.0; PR = 15.0; NEAR = 2.5; GLV = 1.5; DROP = 0.08


def load_dem():
    """v114: road_dem.py の地上の路面 DEM（無ければ None）。dem(x, z) → 高さ（m、無い所は nan）"""
    p = os.environ.get("ROAD_DEM", "/tmp/w/road_dem.npz")
    if not os.path.exists(p): return None
    Z = np.load(p); k = "H_G" if "H_G" in Z.files else "H"; H = Z[k].astype(np.float32) / 100; H[Z[k] == -32768] = np.nan; x0, z0 = int(Z["x0"]), int(Z["z0"]); nz, nx = H.shape
    def dem(x, z):
        x = np.asarray(x, float) - x0 - 0.5; z = np.asarray(z, float) - z0 - 0.5
        i = np.clip(np.floor(x).astype(int), 0, nx - 2); j = np.clip(np.floor(z).astype(int), 0, nz - 2); tx = np.clip(x - i, 0, 1); tz = np.clip(z - j, 0, 1)
        return (H[j, i] * (1 - tx) + H[j, i + 1] * tx) * (1 - tz) + (H[j + 1, i] * (1 - tx) + H[j + 1, i + 1] * tx) * tz
    print("road dem", p, flush=True)
    return dem


def dens(p, step=1.0):
    out = [p[:1]]
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / step)); t = (np.arange(1, n + 1) / n)[:, None]; out.append(a + (b - a) * t)
    return np.vstack(out)


def main():
    DATA = sys.argv[1]; base = json.load(open(sys.argv[2]))["chunks"] if len(sys.argv) > 2 else {}
    RC.DATA = DATA; D = RC.load_drive(); G = Geo(DATA); T = load(DATA); DEM = load_dem()
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]
    P = np.vstack([dens(np.asarray(e["p"], float)) for e in list(T["lanes"]) + list(T["conns"]) if len(e["p"]) > 1])
    gl = P[:, 1] - RC.ground_at(D, P[:, 0], P[:, 2]) < GLV
    GP = P[gl]; tr = cKDTree(GP[:, [0, 2]])
    print("ground lane pts", len(GP))
    out = collections.defaultdict(list); st = collections.Counter()
    for c in G.S["chunks"]:
        if c["layer"] != "road": continue
        k = c["file"] + ":" + str(c["pos"]); kl = set(CL.get(k, [])) - set(base.get(k, []))
        if not kl: continue
        V = G.pos(c); n = len(V) // 3; Tr = V[:n * 3].reshape(-1, 3, 3)
        for t in sorted(kl):
            if t >= n: continue
            A, B, C = Tr[t]
            e = max(np.hypot(*(A - B)[[0, 2]]), np.hypot(*(B - C)[[0, 2]]), np.hypot(*(C - A)[[0, 2]]))
            if e < 0.05 or e > 80: st["skip"] += 1; continue
            m = max(1, int(np.ceil(e / 5.0)))
            # 細かい格子の頂点
            pts = {};
            for i in range(m + 1):
                for j in range(m + 1 - i):
                    u, v = i / m, j / m; pts[(i, j)] = A + (B - A) * u + (C - A) * v
            Q = np.array(list(pts.values())); keys = list(pts.keys())
            dd, ii = tr.query(Q[:, [0, 2]], k=48, distance_upper_bound=PR)
            h = Q[:, 1].copy(); ok = np.zeros(len(Q), bool)
            for q in range(len(Q)):
                msk = np.isfinite(dd[q])
                if not msk.any() or dd[q][msk].min() > R: continue
                # v111: 近くの地上の車線の点に平面を当てはめる（外れた点は除いて 2 回）。近い 6 点の重み付き平均だと、
                #       交差点の中で高さの違う線が混ざって穴埋めの面がでこぼこになった
                X = GP[ii[q][msk]]; w = 1.0 / np.maximum(1.0, dd[q][msk]); use = np.ones(len(X), bool); hv = None
                if len(X) >= 6:
                    for _ in range(2):
                        A = np.c_[np.ones(use.sum()), X[use, 0] - Q[q, 0], X[use, 2] - Q[q, 2]]
                        coef = np.linalg.lstsq(A * w[use, None], X[use, 1] * w[use], rcond=None)[0]
                        res = X[:, 1] - (coef[0] + coef[1] * (X[:, 0] - Q[q, 0]) + coef[2] * (X[:, 2] - Q[q, 2]))
                        nu = np.abs(res) < 0.3
                        if nu.sum() < 6: break
                        use = nu
                    if abs(coef[1]) < 0.12 and abs(coef[2]) < 0.12: hv = float(coef[0])
                if hv is None:
                    k6 = np.argsort(dd[q][msk])[:6]; ww = 1.0 / np.maximum(0.5, dd[q][msk][k6]) ** 2; hv = float((X[k6, 1] * ww).sum() / ww.sum())
                h[q] = hv; ok[q] = True
            # 近くに地上の車線が無い頂点は地面の高さ（消した面の下に何も無いと空が透ける）
            if not ok.all(): gq = RC.ground_at(D, Q[~ok, 0], Q[~ok, 2]); h[~ok] = gq; ok[:] = True; st["ground used"] += 1
            if DEM is not None:   # v114: 地上の路面 DEM のある所は DEM の高さ（なめらか）
                hd = DEM(Q[:, 0], Q[:, 2]); m_ = np.isfinite(hd) & (np.abs(hd - h) < 2.5); h[m_] = hd[m_]; st["dem"] += int(m_.sum())
            hm = dict(zip(keys, h - DROP)); okm = dict(zip(keys, ok))
            for i in range(m):
                for j in range(m - i):
                    for tri in (((i, j), (i + 1, j), (i, j + 1)), ((i + 1, j), (i + 1, j + 1), (i, j + 1))):
                        if any(q not in pts for q in tri): continue
                        if not all(okm[q] for q in tri): continue
                        for q in tri: out[c["file"]] += [round(float(pts[q][0]), 1), round(hm[q], 2), round(float(pts[q][2]), 1)]
                        st["pieces"] += 1
            st["filled"] += 1
    p = os.path.join(DATA, "roadfix.json"); J = json.load(open(p))
    J["tri"] = dict(out)
    J["note"] = J.get("note", "") + " / v109: tri は消した路面の穴を地上の車線の高さで埋めた三角形（hole_fill.py、画面の高さそのもの）"
    json.dump(J, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
    print(dict(st), "files", len(out))


if __name__ == "__main__":
    main()
