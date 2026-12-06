"""v116: 地上の道より低い地面（4m 格子）を道の下まで上げる。山道・盛土の道の横で、道が地面から浮いて縁の幕・法面がぎざぎざの板に見えていた。
画面に描く路面（PLATEAU の道路の三角形から消したものを除き、穴埋めの帯を加え、持ち上げ・合わせ込み・なめらかな面を当てた高さ）を
1m 升に描き、升ごとの一番低い路面の高さ BOT を出す。
  ・道の下の節点（周り 4 升のうち 2 升以上が路面）: 地面を BOT − 0.3m まで上げる（上げる幅 3m まで）
  ・その周り 8m の節点: 一番近い路面の縁から 1:3 で下る面まで上げる（建物の中・水面・線路の 4m 以内・橋の床版の下は上げない）
  ・2.5m 以内に 1m 以上（5m 以内に 2m 以上）低い路面（別の低い道）がある節点は、その 0.25m 下より上には上げない（低い道の上へ地面が出ない）
v117:
  ・山の斜面の道（12m 以内に道の高さ −1m 以上の地面がある）は 8m まで上げる（GR_HILL）
  ・道より高い地面は道の下まで下げる（3m まで。それより深い道はトンネルとして触らない）
  ・道の周り 12m の地面は、道の下の節点と外の元の地面を両端にした膜（ラプラス）でつなぐ（つづら折りの道の間の溝をなくす）
  ・低い道を見る頭打ちの範囲を 5m に、橋の下でも床版より 1m 以上低い道の所は合わせる
  ・道でない升（種類 0・9）の走行格子は地面の上げ下げに合わせる（木・人が埋もれない）。道（1）・歩道（2）は高さを変えない
  ・data/road_mask.bin（節点の周り 4m 四方の路面の割合。app の RoadTint が道の下の地面をアスファルトの色にする）
  必ず v116 より前の地面・走行格子から流す（上げ下げの量を元の地面から測るため）。GR_CACHE=npz で路面の集計を再利用
地面の格子（geo_ground.txt）を書き直し、走行格子（geo_drive.txt。地面からの予測との差で持つ）は符号化し直す。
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

LIFT_MAX = float(os.environ.get("GR_LIFT", "3.0")); GAP = 0.30; CAPR = 5.0; CAPR1 = 2.5; CAPG = 0.25; SLOPE = 0.34; NR = 2; LOWER = 1.0; LOWER2 = 2.0
CONE_K = float(os.environ.get("GR_CONE", "1.0"))
_yy, _xx = np.mgrid[-5:6, -5:6]; _d = np.hypot(_yy, _xx); CONE5 = np.where(_d <= 5.0, _d, 1e3); CONE25 = np.where(_d <= 2.5, _d, 1e3)[2:9, 2:9]
CUT_MAX = float(os.environ.get("GR_CUT", "3.0")); CUTSLOPE = 0.8; HILL_MAX = float(os.environ.get("GR_HILL", "8.0")); MEMB_R = 12.0; MEMB_IT = 200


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
    # 走行格子の高さ（app の Car.hAt0 と同じ: 升の中心で双線形、上の段があれば y に近い段）
    KD = np.asarray(D["K"]).reshape(s["nz"], s["nx"]); DH = Hdrive.astype(np.float32) / 100.0; UPH = np.full(DH.shape, np.nan, np.float32); UPH.ravel()[D["ui"]] = D["uh"] / 100.0
    def drive_at(x, z, y):
        fx = (x - s["x0"]) / s["step"] - 0.5; fz = (z - s["z0"]) / s["step"] - 0.5
        i = np.clip(np.floor(fx).astype(int), 0, s["nx"] - 2); j = np.clip(np.floor(fz).astype(int), 0, s["nz"] - 2); tx = np.clip(fx - i, 0, 1); tz = np.clip(fz - j, 0, 1)
        def hk(jj, ii):
            b = DH[jj, ii]; u = UPH[jj, ii]; return np.where(np.isfinite(u) & (np.abs(y - u) < np.abs(y - b)), u, b)
        return (hk(j, i) * (1 - tx) + hk(j, i + 1) * tx) * (1 - tz) + (hk(j + 1, i) * (1 - tx) + hk(j + 1, i + 1) * tx) * tz
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    CL = json.load(open(os.path.join(DATA, "clear.json")))["chunks"]; RF = __import__("rfpack").load(DATA)["tri"]   # v120: tri は roadfix_tri.bin
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"]
    BP = np.vstack([np.c_[np.array(b["p"]).reshape(-1, 3)[:, [0, 2]], np.maximum(np.array(b["wl"]), np.array(b["wr"])) / 100 + 1.0, np.array(b["p"]).reshape(-1, 3)[:, 1]] for b in BJ])
    btree = cKDTree(BP[:, :2])
    RP, _ = RC.rails(json.load(open(os.path.join(DATA, "jr.json")))); rtree = cKDTree(RP[:, [0, 2]])
    NODEB = np.full((gnz, gnx), np.inf); COVN = np.zeros((gnz, gnx), np.int8); CAP = np.full((gnz, gnx), np.inf); CAP1 = np.full((gnz, gnx), np.inf)
    CAPK = np.full((gnz, gnx), np.inf); CAPK1 = np.full((gnz, gnx), np.inf)   # v118: 低い道から 1:1 で上る頭の面（円錐）
    EDGED = np.full((gnz, gnx), np.inf); EDGEH = np.full((gnz, gnx), np.nan); RFR = np.zeros((gnz, gnx), np.float32)
    files = sorted(set(c["file"] for c in sc["chunks"] if c["layer"] == "road"))
    CACHE = os.environ.get("GR_CACHE")   # 路面の升の集計を保存・再利用（同じ路面で定数だけ変えて試す時）
    if CACHE and os.path.exists(CACHE):
        z_ = np.load(CACHE); NODEB, COVN, CAP, CAP1, EDGED, EDGEH, RFR, CAPK, CAPK1 = (z_[k] for k in ("NODEB", "COVN", "CAP", "CAP1", "EDGED", "EDGEH", "RFR", "CAPK", "CAPK1")); files = []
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
        P = T.reshape(-1, 3).copy(); P[:, 1] = screen_y(LF, CF, P, False)
        # v117b: app の GroundDrape と同じく、なめらかな面の無い所は走行格子の高さへ寄せる（1.0m 以内はそのまま、1.5m まで少しずつ）
        Dd = CF.DR.at(P[:, 0], P[:, 2], P[:, 1]) if CF.DR.H is not None else np.full(len(P), np.nan)
        fb = ~np.isfinite(Dd)
        if fb.any():
            Dv = drive_at(P[fb, 0], P[fb, 2], P[fb, 1]); a = np.abs(P[fb, 1] - Dv)
            # v118: app と同じく、車道の升目（上の段なし）では 2.2m 以内はそのまま、2.8m まで少しずつ（急な山道の折れた路面）
            ci_ = np.clip(np.floor((P[fb, 0] - s["x0"]) / s["step"]).astype(int), 0, s["nx"] - 1); cj_ = np.clip(np.floor((P[fb, 2] - s["z0"]) / s["step"]).astype(int), 0, s["nz"] - 1)
            hill = (KD[cj_, ci_] == 1) & ~np.isfinite(UPH[cj_, ci_]); r0 = np.where(hill, 2.2, 1.0); r1 = np.where(hill, 2.8, 1.5)
            w = np.where(a <= r0, 1.0, np.clip((r1 - a) / (r1 - r0), 0, 1)); w = np.where(np.isfinite(Dv), w, 0)
            P[fb, 1] = P[fb, 1] + w * (np.nan_to_num(Dv) - P[fb, 1])
        T = subdiv(P.reshape(-1, 3, 3))
        S = np.concatenate([T.reshape(-1, 3), T.mean(1)])
        x0 = int(np.floor(S[:, 0].min())) - 4; z0 = int(np.floor(S[:, 2].min())) - 4
        nx = int(np.ceil(S[:, 0].max())) - x0 + 5; nz = int(np.ceil(S[:, 2].max())) - z0 + 5
        BOT = np.full((nz, nx), np.inf); np.minimum.at(BOT, (np.floor(S[:, 2] - z0).astype(int), np.floor(S[:, 0] - x0).astype(int)), S[:, 1])
        BOTc = ndimage.minimum_filter(BOT, int(2 * CAPR) + 1); BOTc1 = ndimage.minimum_filter(BOT, int(2 * CAPR1) + 1)
        BOTk = ndimage.grey_erosion(BOT, structure=-CONE_K * CONE5); BOTk1 = ndimage.grey_erosion(BOT, structure=-CONE_K * CONE25)
        # この升の範囲の地面の節点
        gi0 = max(0, int(np.ceil((x0 + 1 - g["x0"]) / st))); gi1 = min(gnx - 1, int(np.floor((x0 + nx - 2 - g["x0"]) / st)))
        gj0 = max(0, int(np.ceil((z0 + 1 - g["z0"]) / st))); gj1 = min(gnz - 1, int(np.floor((z0 + nz - 2 - g["z0"]) / st)))
        if gi1 < gi0 or gj1 < gj0: continue
        GI, GJ = np.meshgrid(np.arange(gi0, gi1 + 1), np.arange(gj0, gj1 + 1))
        ci = (g["x0"] + GI * st - x0).astype(int); cj = (g["z0"] + GJ * st - z0).astype(int)
        q4 = np.stack([BOT[cj - 1, ci - 1], BOT[cj - 1, ci], BOT[cj, ci - 1], BOT[cj, ci]])
        cov = np.isfinite(q4).sum(0); nb = np.where(np.isfinite(q4), q4, np.inf).min(0)
        FR = ndimage.uniform_filter(np.isfinite(BOT).astype(np.float32), size=4)   # 節点の周り 4m 四方のうち路面の割合（道の下の地面の色 road_mask.bin）
        RFR[GJ, GI] = np.maximum(RFR[GJ, GI], FR[cj, ci])
        upd = cov > COVN[GJ, GI]
        COVN[GJ[upd], GI[upd]] = cov[upd]; NODEB[GJ, GI] = np.minimum(NODEB[GJ, GI], nb)
        CAP[GJ, GI] = np.minimum(CAP[GJ, GI], BOTc[cj, ci]); CAP1[GJ, GI] = np.minimum(CAP1[GJ, GI], BOTc1[cj, ci])
        CAPK[GJ, GI] = np.minimum(CAPK[GJ, GI], BOTk[cj, ci]); CAPK1[GJ, GI] = np.minimum(CAPK1[GJ, GI], BOTk1[cj, ci])
        dd, (ej, ei) = ndimage.distance_transform_edt(~np.isfinite(BOT), return_indices=True)
        dn = dd[cj, ci]; hn = BOT[ej[cj, ci], ei[cj, ci]]; better = (dn < EDGED[GJ, GI]) & np.isfinite(hn)
        EDGED[GJ[better], GI[better]] = dn[better]; EDGEH[GJ[better], GI[better]] = hn[better]
        print(f, "nodes", int((cov >= 2).sum()), flush=True)
    if CACHE and not os.path.exists(CACHE): np.savez(CACHE, NODEB=NODEB, COVN=COVN, CAP=CAP, CAP1=CAP1, EDGED=EDGED, EDGEH=EDGEH, RFR=RFR, CAPK=CAPK, CAPK1=CAPK1)
    # v117: 道の下の地面をアスファルトの色にする濃さ（4m 節点、0〜255。app の RoadTint）
    open(os.path.join(DATA, "road_mask.bin"), "wb").write(zlib.compress(np.array([gnx, gnz], "<i4").tobytes() + np.round(RFR * 255).astype(np.uint8).tobytes(), 9))
    X = g["x0"] + st * np.arange(gnx)[None, :] + 0 * np.arange(gnz)[:, None]; Z = g["z0"] + st * np.arange(gnz)[:, None] + 0 * np.arange(gnx)[None, :]
    GS0 = H0 / 100.0 - 0.12
    # 上げない所: 水面・橋の床版の下・線路の 4m 以内
    cand = ndimage.binary_dilation(COVN >= 2, np.ones((2 * NR + 1, 2 * NR + 1)))
    cj_, ci_ = np.nonzero(cand & ~W); px = X[cj_, ci_]; pz = Z[cj_, ci_]
    d, k = btree.query(np.c_[px, pz], distance_upper_bound=40); kk = np.minimum(k, len(BP) - 1); onb = np.isfinite(d) & (d < BP[kk, 2])
    # v117: 橋の下でも、橋の床版より 1m 以上低い道（橋の下をくぐる道・たもとの横の低い道）の所は地面を合わせる（地面がまだらに透けていた）
    lowr = np.minimum(NODEB[cj_, ci_], EDGEH[cj_, ci_]) < BP[kk, 3] - 1.0
    onb &= ~lowr
    dr, _ = rtree.query(np.c_[px, pz], distance_upper_bound=4.0); nearr = np.isfinite(dr)
    OK = np.zeros((gnz, gnx), bool); OK[cj_[~onb & ~nearr], ci_[~onb & ~nearr]] = True
    # 建物（走行格子の 1m の「通れない」ビット）
    bi = np.floor((X - s["x0"]) / 1.0).astype(int); bj = np.floor((Z - s["z0"]) / 1.0).astype(int)
    inb = (bi >= 0) & (bj >= 0) & (bi < s["bnx"]) & (bj < s["bnz"])
    BLD = np.zeros((gnz, gnx), bool); BLD[inb] = B[bj[inb], bi[inb]] > 0
    road = (COVN >= 2) & OK & np.isfinite(NODEB)
    # 2.5m 以内の路面の一番低い所が、この節点の路面より 1m 以上低い（別の低い道）時だけ、その 0.25m 下で頭を抑える（同じ坂道の下り側では抑えない）
    # 2.5m 以内に 1m 以上低い路面、または 5m 以内に 2m 以上低い路面（別の低い道）がある時だけ頭を抑える（急な坂道の下り側では抑えない）
    # v118: 頭の高さは低い道から 1:1 で上る面（ヘアピンの内側で、高い方の道の縁が低い方の道の高さまで切り落とされ、6m の壁の板に見えた）
    def capf(h): return np.minimum(np.where(h - CAP1 > LOWER, CAPK1 - CAPG, np.inf), np.where(h - CAP > LOWER2, CAPK - CAPG, np.inf))
    capr = capf(NODEB)
    tgt = np.where(road, np.minimum(NODEB - GAP, capr), -np.inf)
    # v117: 山の斜面の道（12m 以内に道の高さ −1m 以上の地面がある）は 8m まで上げる（谷側の地面が 4m 格子で低く、道が崖の上の板に見えた）。
    #       平らな所で高い道（高架・橋）は今まで通り 3m まで
    HILLG = ndimage.maximum_filter(np.where(W, -1e9, GS0), size=7)
    HILL = HILLG >= NODEB - 1.0
    LM = np.where(HILL, HILL_MAX, LIFT_MAX)
    rise = road & (tgt > GS0 + 0.05) & (tgt - GS0 < LM)
    NEW = GS0.copy(); NEW[rise] = tgt[rise]
    big = road & (tgt - GS0 >= LM)
    if big.any(): print("over LIFT_MAX", int(big.sum()), "p50/p95/max", np.percentile((tgt - GS0)[big], [50, 95, 100]).round(2))
    if big.any() and os.environ.get("GR_BIG"): np.save(os.environ["GR_BIG"], np.c_[X[big], Z[big], (tgt - GS0)[big], GS0[big]])
    print("road nodes", int(road.sum()), "raised", int(rise.sum()), "rise p50/p95", np.percentile((tgt - GS0)[rise], [50, 95]).round(2) if rise.any() else None)
    # 周りの法（1:3）: 道の縁（一番近い路面の升）から測った距離で下る面まで上げる。縁のすぐ外の地面が縁の高さに近づき、道が浮いて見えない
    t = EDGEH - GAP - SLOPE * EDGED
    t = np.minimum(t, capf(EDGEH))
    LMS = np.where(HILLG >= EDGEH - 1.0, HILL_MAX, LIFT_MAX)
    m = (COVN < 2) & (EDGED <= 4 * NR) & np.isfinite(t) & OK & ~BLD & ~W & (t > GS0 + 0.05) & (t - GS0 < LMS)
    NEW[m] = np.maximum(NEW[m], t[m]); nsl = int(m.sum())
    # v117: 道より高い地面（山の切り通し側・道に埋もれた所）を道の下まで下げる。路面の縁から 1:1.25 で上る面より上の周りの地面も下げる。
    #       4m より深く埋もれた道（トンネル）・建物・水面・線路の近く・橋の下は触らない。上げた所は下げない
    unt = np.abs(NEW - GS0) < 0.004
    ctgt = NODEB - GAP
    cut = road & unt & (GS0 > ctgt + 0.05) & (GS0 - ctgt < CUT_MAX)
    NEW[cut] = ctgt[cut]
    tc = EDGEH - GAP + CUTSLOPE * EDGED
    mc = (COVN < 2) & unt & (EDGED <= 4 * NR) & np.isfinite(tc) & OK & ~BLD & ~W & (GS0 > tc + 0.05) & (GS0 - tc < CUT_MAX)
    NEW[mc] = np.minimum(NEW[mc], tc[mc])
    print("cut road nodes", int(cut.sum()), "cut slope nodes", int(mc.sum()), "cut p50/p95", np.percentile((GS0 - NEW)[cut | mc], [50, 95]).round(2) if (cut | mc).any() else None)
    # v117: 道の周り 12m の地面は、道の下の高さ（道の節点）とその外の元の地面を両端にした膜（ラプラス方程式）にする。
    #       ヘアピン・つづら折りの道の間が谷（溝）になり、道が尾根の上の板に見えていた。2.5m 以内に路面がある節点は路面の 0.25m 下を超えない
    nmb = 0
    if os.environ.get("GR_MEMB", "1") == "1":
        UNK = (COVN < 2) & (EDGED <= MEMB_R) & np.isfinite(EDGEH) & OK & ~BLD & ~W
        CAPM = np.minimum(np.where(np.isfinite(CAP1), CAP1 - CAPG, np.inf), np.where(EDGEH - CAP > LOWER2, CAPK - CAPG, np.inf))
        M = NEW.copy()
        for it in range(MEMB_IT):
            A = M.copy(); A[1:-1, 1:-1] = 0.25 * (M[:-2, 1:-1] + M[2:, 1:-1] + M[1:-1, :-2] + M[1:-1, 2:])
            M = np.where(UNK, np.clip(np.minimum(A, CAPM), GS0 - CUT_MAX, GS0 + LMS), M)
        nmb = int((UNK & (np.abs(M - NEW) > 0.004)).sum()); NEW = np.where(UNK, M, NEW)
        print("membrane nodes", int(UNK.sum()), "changed", nmb, "d p5/p50/p95", np.percentile((NEW - GS0)[UNK], [5, 50, 95]).round(2) if UNK.any() else None)
    if os.environ.get("GR_DBG"):
        qx, qz = map(float, os.environ["GR_DBG"].split(",")); i = int(round((qx - g["x0"]) / st)); j = int(round((qz - g["z0"]) / st)); sl = (slice(j - 3, j + 4), slice(i - 3, i + 4))
        for nm, A in (("GS0", GS0), ("NODEB", NODEB), ("COVN", COVN), ("CAP", CAP), ("OK", OK), ("rise", rise), ("EDGED", EDGED), ("EDGEH", EDGEH), ("NEW-GS0", NEW - GS0)): print(nm); print(np.round(np.asarray(A[sl], float), 2))
    if os.environ.get("GR_DRY"): return
    # v119: 1 節点だけ突き出た上げ（高架・陸橋の床版や高い段の路面へ向けて上げた 4m 格子のとがり）を、周りの高さまで下げる（元の地面より下げない）
    nsp = 0
    for _ in range(3):
        P_ = np.pad(NEW, 1, mode="edge"); n4 = np.stack([P_[:-2, 1:-1], P_[2:, 1:-1], P_[1:-1, :-2], P_[1:-1, 2:]])
        n8 = np.concatenate([n4, np.stack([P_[:-2, :-2], P_[:-2, 2:], P_[2:, :-2], P_[2:, 2:]])])
        sp = (NEW > GS0 + 0.05) & (NEW > n4.max(0) + 0.3) & (NEW > n8.mean(0) + 0.5)
        if not sp.any(): break
        NEW = np.where(sp, np.maximum(GS0, n4.max(0)), NEW); nsp += int(sp.sum())
    print("despiked", nsp)
    H1 = np.where(np.abs(NEW - GS0) > 0.004, np.round((NEW + 0.12) * 100), H0).astype(np.int64)
    ch = H1 != H0
    print("changed nodes", int(ch.sum()), "slope updates", nsl, "max rise", float(((H1 - H0) / 100).max()))
    # 書き出し: 地面（grad2）・走行格子（gres、高さは変えない）
    out = grad_encode(H1.astype(np.int16)) + graw[2 * N:]
    open(gfile, "w").write(base64.b64encode(zlib.compress(out, 9)).decode())
    # v117: 道でない升（歩道・空き地・木や柱の立つ所）の走行格子は地面の上げ下げに合わせる（地面に埋もれない・浮かない）。道の升は高さを変えない
    P0 = D["pred"]; P1 = ground_pred(H1, s["nx"], s["nz"]); K = D["K"]
    D["Hc"] = H1; D["pred"] = P1; D["H"] = np.where((K == 1) | (K == 2), Hdrive, Hdrive + (P1 - P0))
    print("drive off-road cells moved", int(((K != 1) & (K != 2) & (P1 != P0)).sum()))
    RC.save_drive(D)
    for k, fn in (("ground", gfile), ("drive", os.path.join(DATA, "geo_drive.txt"))):
        sf = sc["files"].get(k)
        if sf: sf["size"] = os.path.getsize(fn)
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    print("wrote", gfile)


if __name__ == "__main__":
    main()
