"""v107: 高さ・立体交差・車道の上の物の検査（全マップ）。
  1. 車線の高さ − 画面の路面（最も近い段）: |差| > 0.15 / 0.3 / 1.0m の点の数（2m おき）
  2. 走行格子（自分の車・人の高さ。車線の高さに近い段）− 車線の高さ
  3. OSM の階層が違う道の車線が交わる所で高さの差 < 4.6m（立体交差なのに同じ高さ）の数
使い方: python3 surface_check.py <data_dir> [out.json]"""
import json, os, sys, collections
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../pipeline"))
from lane_straighten import load
from surface_lib import Surf, Waymap
DATA = sys.argv[1]; OUTF = sys.argv[2] if len(sys.argv) > 2 else None
STEP = float(os.environ.get("STEP", "2.0"))


def samples(T):
    P = []; K = []
    for k, L in ((0, T["lanes"]), (1, T["conns"])):
        for i, e in enumerate(L):
            p = e["p"]; s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
            if s[-1] < 0.1: continue
            t = np.arange(0, s[-1] + 1e-6, STEP)
            for c in range(3): pass
            q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]
            P.append(q); K += [(k, i)] * len(q)
    return np.vstack(P), K


def drive(data):
    sys.argv = [sys.argv[0], data]
    import rail_clearance as RC
    RC.DATA = data; D = RC.load_drive(); s = D["s"]
    UM = {int(u): k for k, u in enumerate(D["ui"])}
    H = D["H"]; nx = s["nx"]
    def hk(j, i, yref):
        h = H[j, i]; u = UM.get(int(j * nx + i))
        if u is None: return h
        hu = D["uh"][u]; return hu if abs(yref * 100 - hu) < abs(yref * 100 - h) else h
    def hat(x, z, yref):
        fx = (x - s["x0"]) / s["step"] - 0.5; fz = (z - s["z0"]) / s["step"] - 0.5
        i = int(min(max(0, np.floor(fx)), nx - 2)); j = int(min(max(0, np.floor(fz)), s["nz"] - 2))
        tx = min(1, max(0, fx - i)); tz = min(1, max(0, fz - j))
        hs = np.array([hk(j, i, yref), hk(j, i + 1, yref), hk(j + 1, i, yref), hk(j + 1, i + 1, yref)])
        w = np.array([(1 - tx) * (1 - tz), tx * (1 - tz), (1 - tx) * tz, tx * tz])
        near = np.abs(hs - yref * 100) < 120   # v108: 画面と同じく、yref から 1.2m 以上離れた隅は除く
        if near.any() and not near.all() and w[near].sum() > 1e-3: return float((hs[near] * w[near]).sum() / w[near].sum()) / 100
        return float((hs * w).sum()) / 100
    return hat


def main():
    T = load(DATA); S = Surf(DATA); P, K = samples(T)
    hat = drive(DATA)
    res = np.full(len(P), np.nan); dres = np.full(len(P), np.nan)
    order = np.lexsort((P[:, 2] // 800, P[:, 0] // 800))   # 800m のタイルごとにまとめて（タイルの読み直しを避ける）
    for j in order:
        x, y, z = P[j]
        lv = S.levels(x, z)
        if len(lv): res[j] = lv[np.argmin(np.abs(lv - y))] - y
        dres[j] = hat(x, z, y) - y
    ok = np.isfinite(res)
    rep = {"pts": int(len(P)), "with_surface": int(ok.sum())}
    for th in (0.15, 0.3, 1.0):
        rep[f"lane_vs_surface>{th}"] = int((np.abs(res[ok]) > th).sum())
        rep[f"drive_vs_lane>{th}"] = int((np.abs(dres) > th).sum())
    rep["lane_sink>0.3 (surface above lane)"] = int((res[ok] > 0.3).sum()); rep["lane_float>0.3"] = int((res[ok] < -0.3).sum())
    W = Waymap()
    import grade_sep as GS
    X = GS.crossings(T, W); bad = []
    for x, z, ya, yb, ka, kb, wa, wb in X:
        la = max(W.layer(w) for w in wa); lb = max(W.layer(w) for w in wb)
        if la != lb and abs(ya - yb) < 4.6: bad.append([round(x, 1), round(z, 1), round(ya, 2), round(yb, 2), la, lb, sorted(wa)[0], sorted(wb)[0]])
    rep["layer_crossings_dy<4.6"] = len(bad)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    if OUTF:
        bads = [[float(P[j, 0]), float(P[j, 1]), float(P[j, 2]), float(res[j]), float(dres[j])] for j in range(len(P)) if (np.isfinite(res[j]) and abs(res[j]) > 0.3) or abs(dres[j]) > 0.3]
        json.dump({"report": rep, "bad_pts": bads, "bad_cross": bad}, open(OUTF, "w"))


if __name__ == "__main__":
    main()
