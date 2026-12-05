"""v116: 地上の道より低い地面（4m 格子）を道の下まで上げる。山道・盛土の道の横で、道が地面から浮いて縁の幕・法面がぎざぎざの板に見えていた。
画面に描く路面（PLATEAU の道路の三角形から消したものを除き、穴埋めの帯を加え、持ち上げ・合わせ込み・なめらかな面を当てた高さ）を
1m 升に描き、升ごとの一番低い路面の高さ BOT を出す。
  ・道の下の節点（周り 4 升のうち 2 升以上が路面）: 地面を BOT − 0.3m まで上げる（上げる幅 3m まで）
  ・その周り 8m の節点: 一番近い路面の縁から 1:3 で下る面まで上げる（建物の中・水面・線路の 4m 以内・橋の床版の下は上げない）
  ・2.5m 以内に 1m 以上低い路面（別の低い道）がある節点は、その 0.25m 下より上には上げない（低い道の上へ地面が出ない）
地面の格子（geo_ground.txt）を書き直し、走行格子（geo_drive.txt。地面からの予測との差で持つ）は高さを変えずに符号化し直す。
使い方: python3 ground_raise.py <data_dir>   （hole_fill・gap_fill・mark_align_kill の後。上げるだけなので、もう一度流しても変わらない）
"""
import os, sys, json, zlib, base64, collections
import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
DATA = sys.argv[1]
import rail_clearance as RC
RC.DATA = DATA; RC.OUT = DATA
from surface_lib import Geo, Lift, Conform
from orphan_road import screen_y


def ground_pred(Hc, dnx, dnz):
    """build_v5.ground_pred と同じ（build_v5 は読み込むと出力先を消すので写す）"""
    nz_, nx_ = Hc.shape; H_ = np.asarray(Hc, np.int64)
    fi4 = 2 * np.arange(dnx) + 1; i0 = np.minimum(fi4 >> 2, nx_ - 2); a = np.minimum(fi4 - 4 * i0, 4)
    fj4 = 2 * np.arange(dnz) + 1; j0 = np.minimum(fj4 >> 2, nz_ - 2); b = np.minimum(fj4 - 4 * j0, 4)
    J = j0[:, None]; I = i0[None, :]; A = a[None, :]; B = b[:, None]
    P16 = (H_[J, I] * (4 - A) + H_[J, I + 1] * A) * (4 - B) + (H_[J + 1, I] * (4 - A) + H_[J + 1, I + 1] * A) * B
    return (P16 + 8) // 16 - 12


def grad_encode(H):
    """build_v5.grad_encode と同じ"""
    H = np.asarray(H, np.int32); E = H.copy()
    E[:, 1:] -= H[:, :-1]; E[1:, :] -= H[:-1, :]; E[1:, 1:] += H[:-1, :-1]
    assert np.abs(E).max() < 32768
    u = E.astype(np.int16).view(np.uint16)
    return (u & 255).astype(np.uint8).tobytes() + (u >> 8).astype(np.uint8).tobytes()

LIFT_MAX = 3.0; GAP = 0.30; CAPR = 2.5; CAPG = 0.25; SLOPE = 0.34; NR = 2; LOWER = 1.0


def subdiv(T, lim=0.8):
    out = []
    while len(T):
        e = np.max([np.linalg.norm(T[:, 0, [0, 2]] - T[:, 1, [0, 2]], axis=1), np.linalg.norm(T[:, 1, [0, 2]] - T[:, 2, [0, 2]], axis=1),
                    np.linalg.norm(T[:, 2, [0, 2]] - T[:, 0, [0, 2]], axis=1)], 0)
        ok = e < lim; out.append(T[ok]); T = T[~ok]
        if not len(T): break
        a, b, c = T[:, 0], T[:, 1], T[:, 2]; ab = (a + b) / 2; bc = (b + c) / 2; ca = (c + a) / 2
        T = np.concatenate([np.stack([a, ab, ca], 1), np.stack([ab, b, bc], 1), np.stack([ca, bc, c], 1), np.stack([ab, bc, ca], 1)])
    return np.concatenate(out) if out else np.zeros((0, 3, 3))


def main():
    sc = json.load(open(os.path.join(DATA, "scene.json"))); g = sc["ground"]; gnx, gnz, st = g["nx"], g["nz"], g["step"]; N = gnx * gnz
    gfile = os.path.join(DATA, sc["files"]["ground"]["file"])
    graw = zlib.decompress(base64.b64decode(open(gfile).read().strip()))
    lo = np.frombuffer(graw[:N], np.uint8).astype(np.uint16); hi = np.frombuffer(graw[N:2 * N], np.uint8).astype(np.uint16)
    H0 = np.cumsum(np.cumsum((lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(gnz, gnx), 0), 1)
    H0 = (H0 + 32768) % 65536 - 32768
    W = np.frombuffer(graw[2 * N:3 * N], np.uint8).reshape(gnz, gnx) > 0
    # 走行格子は今の地面（前回上げた物かもしれない）からの差で読む → 高さそのものを持つ
    D = RC.load_drive(); Hdrive = D["H"].copy()
    s = D["s"]; B = np.unpackbits(np.frombuffer(D["raw"][3 * D["n"]:3 * D["n"] + s["brow"] * s["bnz"]], np.uint8)).reshape(s["bnz"], s["brow"] * 8)[:, :s["bnx"]]
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]; RF = json.load(open(os.path.join(DATA, "roadfix.json")))["tri"]
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"]
    BP = np.vstack([np.c_[np.array(b["p"]).reshape(-1, 3)[:, [0, 2]], np.maximum(np.array(b["wl"]), np.array(b["wr"])) / 100 + 1.0] for b in BJ])
    btree = cKDTree(BP[:, :2])
    RP, _ = RC.rails(json.load(open(os.path.join(DATA, "jr.json")))); rtree = cKDTree(RP[:, [0, 2]])
    NODEB = np.full((gnz, gnx), np.inf); COVN = np.zeros((gnz, gnx), np.int8); CAP = np.full((gnz, gnx), np.inf)
    EDGED = np.full((gnz, gnx), np.inf); EDGEH = np.full((gnz, gnx), np.nan)
    files = sorted(set(c["file"] for c in sc["chunks"] if c["layer"] == "road"))
    if os.environ.get("GR_FILES"): files = [f for f in files if f in os.environ["GR_FILES"].split(",")]
    for f in files:
        tris = []
        for c in sc["chunks"]:
            if c["file"] != f or c["layer"] != "road": continue
            V = G.pos(c); n = len(V) // 3
            if not n: continue
            kl = CL.get(c["file"] + ":" + str(c["pos"]), []); Tr = V[:n * 3].reshape(-1, 3, 3)
            if kl: m = np.ones(len(Tr), bool); m[[k for k in kl if k < len(Tr)]] = False; Tr = Tr[m]
            tris.append(Tr)
        if f in RF: tris.append(np.array(RF[f], float).reshape(-1, 3, 3))
        if not tris: continue
        T = np.concatenate(tris)
        T = T[np.abs(T[:, :, 1].max(1) - T[:, :, 1].min(1)) < 3.0]   # 壁のような三角形は路面に数えない
        P = T.reshape(-1, 3).copy(); P[:, 1] = screen_y(LF, CF, P, False); T = subdiv(P.reshape(-1, 3, 3))
        S = np.concatenate([T.reshape(-1, 3), T.mean(1)])
        x0 = int(np.floor(S[:, 0].min())) - 4; z0 = int(np.floor(S[:, 2].min())) - 4
        nx = int(np.ceil(S[:, 0].max())) - x0 + 5; nz = int(np.ceil(S[:, 2].max())) - z0 + 5
        BOT = np.full((nz, nx), np.inf); np.minimum.at(BOT, (np.floor(S[:, 2] - z0).astype(int), np.floor(S[:, 0] - x0).astype(int)), S[:, 1])
        BOTc = ndimage.minimum_filter(BOT, int(2 * CAPR) + 1)
        # この升の範囲の地面の節点
        gi0 = max(0, int(np.ceil((x0 + 1 - g["x0"]) / st))); gi1 = min(gnx - 1, int(np.floor((x0 + nx - 2 - g["x0"]) / st)))
        gj0 = max(0, int(np.ceil((z0 + 1 - g["z0"]) / st))); gj1 = min(gnz - 1, int(np.floor((z0 + nz - 2 - g["z0"]) / st)))
        if gi1 < gi0 or gj1 < gj0: continue
        GI, GJ = np.meshgrid(np.arange(gi0, gi1 + 1), np.arange(gj0, gj1 + 1))
        ci = (g["x0"] + GI * st - x0).astype(int); cj = (g["z0"] + GJ * st - z0).astype(int)
        q4 = np.stack([BOT[cj - 1, ci - 1], BOT[cj - 1, ci], BOT[cj, ci - 1], BOT[cj, ci]])
        cov = np.isfinite(q4).sum(0); nb = np.where(np.isfinite(q4), q4, np.inf).min(0)
        upd = cov > COVN[GJ, GI]
        COVN[GJ[upd], GI[upd]] = cov[upd]; NODEB[GJ, GI] = np.minimum(NODEB[GJ, GI], nb)
        CAP[GJ, GI] = np.minimum(CAP[GJ, GI], BOTc[cj, ci])
        dd, (ej, ei) = ndimage.distance_transform_edt(~np.isfinite(BOT), return_indices=True)
        dn = dd[cj, ci]; hn = BOT[ej[cj, ci], ei[cj, ci]]; better = (dn < EDGED[GJ, GI]) & np.isfinite(hn)
        EDGED[GJ[better], GI[better]] = dn[better]; EDGEH[GJ[better], GI[better]] = hn[better]
        print(f, "nodes", int((cov >= 2).sum()), flush=True)
    X = g["x0"] + st * np.arange(gnx)[None, :] + 0 * np.arange(gnz)[:, None]; Z = g["z0"] + st * np.arange(gnz)[:, None] + 0 * np.arange(gnx)[None, :]
    GS0 = H0 / 100.0 - 0.12
    # 上げない所: 水面・橋の床版の下・線路の 4m 以内
    cand = ndimage.binary_dilation(COVN >= 2, np.ones((2 * NR + 1, 2 * NR + 1)))
    cj_, ci_ = np.nonzero(cand & ~W); px = X[cj_, ci_]; pz = Z[cj_, ci_]
    d, k = btree.query(np.c_[px, pz], distance_upper_bound=40); onb = np.isfinite(d) & (d < BP[np.minimum(k, len(BP) - 1), 2])
    dr, _ = rtree.query(np.c_[px, pz], distance_upper_bound=4.0); nearr = np.isfinite(dr)
    OK = np.zeros((gnz, gnx), bool); OK[cj_[~onb & ~nearr], ci_[~onb & ~nearr]] = True
    # 建物（走行格子の 1m の「通れない」ビット）
    bi = np.floor((X - s["x0"]) / 1.0).astype(int); bj = np.floor((Z - s["z0"]) / 1.0).astype(int)
    inb = (bi >= 0) & (bj >= 0) & (bi < s["bnx"]) & (bj < s["bnz"])
    BLD = np.zeros((gnz, gnx), bool); BLD[inb] = B[bj[inb], bi[inb]] > 0
    road = (COVN >= 2) & OK & np.isfinite(NODEB)
    # 2.5m 以内の路面の一番低い所が、この節点の路面より 1m 以上低い（別の低い道）時だけ、その 0.25m 下で頭を抑える（同じ坂道の下り側では抑えない）
    capr = np.where(NODEB - CAP > LOWER, CAP - CAPG, np.inf)
    tgt = np.where(road, np.minimum(NODEB - GAP, capr), -np.inf)
    rise = road & (tgt > GS0 + 0.05) & (tgt - GS0 < LIFT_MAX)
    NEW = GS0.copy(); NEW[rise] = tgt[rise]
    print("road nodes", int(road.sum()), "raised", int(rise.sum()), "rise p50/p95", np.percentile((tgt - GS0)[rise], [50, 95]).round(2) if rise.any() else None)
    # 周りの法（1:3）: 道の縁（一番近い路面の升）から測った距離で下る面まで上げる。縁のすぐ外の地面が縁の高さに近づき、道が浮いて見えない
    t = EDGEH - GAP - SLOPE * EDGED
    t = np.minimum(t, np.where(EDGEH - CAP > LOWER, CAP - CAPG, np.inf))
    m = (COVN < 2) & (EDGED <= 4 * NR) & np.isfinite(t) & OK & ~BLD & ~W & (t > GS0 + 0.05) & (t - GS0 < LIFT_MAX)
    NEW[m] = np.maximum(NEW[m], t[m]); nsl = int(m.sum())
    if os.environ.get("GR_DBG"):
        qx, qz = map(float, os.environ["GR_DBG"].split(",")); i = int(round((qx - g["x0"]) / st)); j = int(round((qz - g["z0"]) / st)); sl = (slice(j - 3, j + 4), slice(i - 3, i + 4))
        for nm, A in (("GS0", GS0), ("NODEB", NODEB), ("COVN", COVN), ("CAP", CAP), ("OK", OK), ("rise", rise), ("EDGED", EDGED), ("EDGEH", EDGEH), ("NEW-GS0", NEW - GS0)): print(nm); print(np.round(np.asarray(A[sl], float), 2))
    if os.environ.get("GR_DRY"): return
    H1 = np.where(NEW > GS0 + 0.004, np.round((NEW + 0.12) * 100), H0).astype(np.int64)
    ch = H1 != H0
    print("changed nodes", int(ch.sum()), "slope updates", nsl, "max rise", float(((H1 - H0) / 100).max()))
    # 書き出し: 地面（grad2）・走行格子（gres、高さは変えない）
    out = grad_encode(H1.astype(np.int16)) + graw[2 * N:]
    open(gfile, "w").write(base64.b64encode(zlib.compress(out, 9)).decode())
    D["Hc"] = H1; D["pred"] = ground_pred(H1, s["nx"], s["nz"]); D["H"] = Hdrive
    RC.save_drive(D)
    for k, fn in (("ground", gfile), ("drive", os.path.join(DATA, "geo_drive.txt"))):
        sf = sc["files"].get(k)
        if sf: sf["size"] = os.path.getsize(fn)
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    print("wrote", gfile)


if __name__ == "__main__":
    main()
