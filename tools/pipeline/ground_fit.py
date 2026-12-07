"""v125: 限られた範囲で、地面（4m 格子）を画面に描いた路面のすぐ下へ合わせる（ground_raise.py の取りこぼしの手直し）。

症状: 百間川の堤防の坂道 (6506,53) で、法面の途中を通る幅 3.6m の坂道の下の地面が道より 0.5〜1m 低く（道が浮いて縁の壁が見えた）、
      山側では地面が道の上へ出ていた。ground_raise.py は、すぐ横の低い道・高い道との頭打ちで、ここを上げていなかった。
直し方: 画面の路面の三角形（app で書き出した物。道路・穴埋め・舗装の帯・縁の蓋）を 0.5m 升に描き、升ごとの一番上の路面 R を出す。
      地面の節点（画面の高さ = 格子の値 − 0.12/0.35）を繰り返し動かし、路面の升では  R − 0.3 ≦ 地面 ≦ R − 0.06  にする
      （上に出る方を必ず直し、浮く方はできるだけ。上げは 3m まで、水面の節点は触らない）。
      走行格子は、道・歩道の升は高さを変えず、それ以外は地面に合わせて符号化し直す（ground_raise.py と同じ）。
使い方: python3 ground_fit.py <data_dir> <tris.json> x0 z0 x1 z1
      tris.json は app で書き出した三角形（[名前, x,y,z ×3] の並び。/tmp/w/dumptri.js）
"""
import os, sys, json, zlib, base64
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rail_clearance as RC
from ground_raise import ground_pred, grad_encode

LAYERS = {"road", "roadhole", "?<liftdeck", "roadcap"}
CELL = 0.5; HI = 0.06; LO = float(os.environ.get("GF_LO", 0.3)); RAISE_MAX = 3.0


def main():
    DATA = sys.argv[1]; TR = json.load(open(sys.argv[2])); bx0, bz0, bx1, bz1 = map(float, sys.argv[3:7])
    RC.DATA = DATA; RC.OUT = DATA
    sc = json.load(open(os.path.join(DATA, "scene.json"))); g = sc["ground"]; gnx, gnz, st = g["nx"], g["nz"], g["step"]; N = gnx * gnz
    gfile = os.path.join(DATA, sc["files"]["ground"]["file"])
    graw = zlib.decompress(base64.b64decode(open(gfile).read().strip()))
    lo = np.frombuffer(graw[:N], np.uint8).astype(np.uint16); hi = np.frombuffer(graw[N:2 * N], np.uint8).astype(np.uint16)
    H0 = np.cumsum(np.cumsum((lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(gnz, gnx), 0), 1)
    H0 = (H0 + 32768) % 65536 - 32768
    W = np.frombuffer(graw[2 * N:3 * N], np.uint8).reshape(gnz, gnx) > 0
    RD = np.frombuffer(graw[3 * N:4 * N], np.uint8).reshape(gnz, gnx) > 0
    OFF = np.where(RD, 0.35, 0.12) + np.where(W, 0.25, 0)
    # 路面の升
    T = np.array([t[1:] for t in TR if t[0] in LAYERS], float).reshape(-1, 3, 3)
    T = T[np.ptp(T[:, :, 1], 1) < 1.5]
    nx = int((bx1 - bx0) / CELL); nz = int((bz1 - bz0) / CELL)
    R = np.full((nz, nx), -np.inf)
    cx = bx0 + (np.arange(nx) + 0.5) * CELL; cz = bz0 + (np.arange(nz) + 0.5) * CELL
    for t in T:
        a, b, c = t
        d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if abs(d) < 1e-9: continue
        i0 = max(0, int((t[:, 0].min() - bx0) / CELL)); i1 = min(nx - 1, int((t[:, 0].max() - bx0) / CELL))
        j0 = max(0, int((t[:, 2].min() - bz0) / CELL)); j1 = min(nz - 1, int((t[:, 2].max() - bz0) / CELL))
        if i1 < i0 or j1 < j0: continue
        X, Z = np.meshgrid(cx[i0:i1 + 1], cz[j0:j1 + 1])
        l1 = ((b[2] - c[2]) * (X - c[0]) + (c[0] - b[0]) * (Z - c[2])) / d; l2 = ((c[2] - a[2]) * (X - c[0]) + (a[0] - c[0]) * (Z - c[2])) / d; l3 = 1 - l1 - l2
        m = (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
        y = l1 * a[1] + l2 * b[1] + l3 * c[1]
        sub = R[j0:j1 + 1, i0:i1 + 1]; sub[m] = np.maximum(sub[m], y[m])
    # v128: GF_PAD=m … 路面の外側 m 以内の路面の無い升も、近い路面の 0.5m 下まで地面を上げる（道の脇の溝で、縁の壁が 1m 以上見えていた s9）。
    #       すぐ近く（4m 以内）に GF_PADLOW（2m）以上低い路面がある升（隣の低い道との間）は上げない。上の限りは付けない（PADS の升）
    PADS = None
    if os.environ.get("GF_PAD"):
        from scipy import ndimage
        pad = float(os.environ["GF_PAD"]); fin = np.isfinite(R)
        dist, (jj, ii) = ndimage.distance_transform_edt(~fin, return_indices=True); near = R[jj, ii]
        Rmin = -ndimage.maximum_filter(np.where(fin, -R, -1e9), size=int(4 / CELL) * 2 + 1)
        cand = ~fin & (dist * CELL <= pad) & (Rmin > near - float(os.environ.get("GF_PADLOW", 2.0)))
        PADS = (np.nonzero(cand), near[cand] - 0.5); print("pad cells", int(cand.sum()))
    J, I = np.nonzero(np.isfinite(R)); X = cx[I]; Z = cz[J]; Ry = R[J, I]
    print("road cells", len(Ry))
    if PADS is not None:
        (pj, pi), py = PADS; J = np.r_[J, pj]; I = np.r_[I, pi]; X = cx[I]; Z = cz[J]; Ry = np.r_[Ry, py + 0.3]; NPAD = len(py)
    else: NPAD = 0
    # （升ごとに一番上の路面。路面の下に隠れた切れ端は数えない）
    # セルが乗る地面の三角形（GroundSurf.at と同じ分け方）
    fx = (X - g["x0"]) / st; fz = (Z - g["z0"]) / st; gi = np.floor(fx).astype(int); gj = np.floor(fz).astype(int); tx = fx - gi; tz = fz - gj
    up = tx + tz <= 1
    # 節点 3 つと重み
    n0 = np.where(up[:, None], np.c_[gj, gi], np.c_[gj + 1, gi + 1]); n1 = np.where(up[:, None], np.c_[gj, gi + 1], np.c_[gj + 1, gi]); n2 = np.where(up[:, None], np.c_[gj + 1, gi], np.c_[gj, gi + 1])
    w1 = np.where(up, tx, 1 - tz); w2 = np.where(up, tz, 1 - tx); w0 = 1 - w1 - w2
    NODES = [n0, n1, n2]; WS = [w0, w1, w2]
    E = H0 / 100.0 - OFF; E0 = E.copy()
    # 触る節点だけを変数にして、罰則つき最小二乗（上に出る方は重く）を L-BFGS-B で解く
    from scipy.optimize import minimize
    allN = np.unique(np.concatenate([n for n in NODES]), axis=0); allN = allN[~W[allN[:, 0], allN[:, 1]]]
    vid = -np.ones(E.shape, int); vid[allN[:, 0], allN[:, 1]] = np.arange(len(allN))
    U = Ry - HI; Lb = Ry - LO
    if NPAD: U[-NPAD:] = 1e9
    if os.environ.get("GF_LANES"):   # 浮きを直すのは、この車線の 2.5m 以内（高さ ±0.6m）の路面の升だけ（隣の高い道・橋の下は上げない）
        from lane_straighten import load
        TT = load(DATA); P = np.vstack([TT["lanes"][int(k)]["p"] for k in os.environ["GF_LANES"].split(",")])
        from scipy.spatial import cKDTree
        dd, kk = cKDTree(P[:, [0, 2]]).query(np.c_[X, Z]); near = (dd < 2.5) & (np.abs(P[kk, 1] - Ry) < 0.6)
        Lb = np.where(near, Lb, -1e9); print("raise cells", int(near.sum()))
        # 車線の横で、周り 1.5m の路面より 0.8m 以上低い切れ端（道の穴から見えていた下の段の板）は、地面で覆ってよい
        from scipy import ndimage
        Rf = np.where(np.isfinite(R), R, -1e9); MX = ndimage.maximum_filter(Rf, size=7)[J, I]
        junk = (dd < 3.5) & (Ry < MX - 0.8) & (np.abs(P[kk, 1] - MX) < 0.6)
        U = np.where(junk, 1e9, U); print("low scraps covered", int(junk.sum()))
    x0 = E0[allN[:, 0], allN[:, 1]]
    def f(x):
        Ex = E0.copy(); Ex[allN[:, 0], allN[:, 1]] = x
        G = sum(w * Ex[n[:, 0], n[:, 1]] for n, w in zip(NODES, WS))
        a = np.maximum(0, G - U); b = np.maximum(0, Lb - G)
        val = 200 * (a ** 2).sum() + (b ** 2).sum() + 0.02 * ((x - x0) ** 2).sum()
        dG = 400 * a - 2 * b
        gr = np.zeros(E.shape)
        for n, w in zip(NODES, WS): np.add.at(gr, (n[:, 0], n[:, 1]), dG * w)
        gx = gr[allN[:, 0], allN[:, 1]] + 0.04 * (x - x0)
        return val, gx
    r = minimize(f, x0, jac=True, method="L-BFGS-B", bounds=list(zip(x0 - 3.0, x0 + RAISE_MAX)), options=dict(maxiter=3000))
    print("opt", r.message, r.fun)
    E = E0.copy(); E[allN[:, 0], allN[:, 1]] = r.x
    def Gv(): return sum(w * E[n[:, 0], n[:, 1]] for n, w in zip(NODES, WS))
    G = Gv(); bad = G > U + 0.05
    for k in np.where(bad)[0][::max(1, bad.sum() // 15)]: print("  above", round(X[k], 1), round(Z[k], 1), "road %.2f ground %.2f" % (Ry[k], G[k]))
    fl = G < Lb - 0.05
    print("raise cells still floating", int(fl.sum()), "of", int((Lb > -1e8).sum()), "gap hist", np.histogram((Ry - G)[Lb > -1e8], [0, .1, .2, .3, .45, .6, .8, 1, 1.5, 3])[0])
    for k in np.where(fl)[0][::max(1, fl.sum() // 15)]: print("  float", round(X[k], 1), round(Z[k], 1), "road %.2f ground %.2f" % (Ry[k], G[k]))
    G = Gv(); print("after: cells above road-%.2f: %d  floating >%.2f: %d (before %d)" % (HI, int((G > Ry - HI + 0.01).sum()), LO, int((G < Ry - LO - 0.05).sum()),
          int((sum(w * E0[n[:, 0], n[:, 1]] for n, w in zip(NODES, WS)) < Ry - LO - 0.05).sum())))
    H1 = np.where(np.abs(E - E0) > 0.004, np.round((E + OFF) * 100), H0).astype(np.int64)
    print("changed nodes", int((H1 != H0).sum()), "max up %.2f max down %.2f" % ((H1 - H0).max() / 100, (H1 - H0).min() / 100))
    D = RC.load_drive(); s = D["s"]; Hdrive = D["H"].copy()
    out = grad_encode(H1.astype(np.int16)) + graw[2 * N:]
    open(gfile, "w").write(base64.b64encode(zlib.compress(out, 9)).decode())
    P0 = D["pred"]; P1 = ground_pred(H1, s["nx"], s["nz"]); K = D["K"]
    D["Hc"] = H1; D["pred"] = P1; D["H"] = np.where((K == 1) | (K == 2), Hdrive, Hdrive + (P1 - P0))
    RC.save_drive(D)
    for k, fn in (("ground", gfile), ("drive", os.path.join(DATA, "geo_drive.txt"))):
        sf = sc["files"].get(k)
        if sf: sf["size"] = os.path.getsize(fn)
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
