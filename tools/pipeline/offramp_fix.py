"""v159: 高架から下りる側道（オフランプ）と、その先の地上の側道を走るはずの車線が、高架の上に置かれていたのを、坂と地上の道へ置き直す。

症状: 泉田の国道 30 号の高架の東行きオフランプ（b14 の東端 (-515,3905)）。
      坂を下りる車線 14552 は本線の 2 車線の間（高架の上）を走り、坂のふもとから先の地上の側道の車線（39948/39949 → 39959/39960 →
      39961〜39963 → 39950）も 7.6m の高さに置かれ（高架の床の上か、床の縁の外の空中）、160m 先の交差点の手前 25m で地上へ落ちていた。
      39949 だけは坂のふもとの上で 2.6m まで落ち込んで 40m で 7.6m へ戻り、その下の地上の走行格子・地面・路面が持ち上がって、
      浮いた板・こぶになっていた。本線の右端の車線 29027 は床の縁から 0.3m の所を走り、車体が縁の欄干にかかっていた。
直し方（場所ごとの値は SITES。s = 軸に沿う距離、lat = 軸からの横〔南が正〕。先に bk_split_ramp.py で床版を分けておく）:
  1. lanes の車線を、s ごとの lat の折れ線（なめらかにつなぐ）へ置き直す。高さは、坂の床版（BK）の上はその縦断、その先は PLATEAU の
     地上の路面（いちばん低い面）。ground の車線は高さだけ地上の路面へ。clamp の車線は lat を下限の折れ線以上へ（本線。床の縁の欄干から離す）。
  2. conns の交差点の線は、前後の車線の新しい端どうしをなめらかな曲線でつなぎ直す。
  3. 動かした線の古い道筋に沿っていた物を外す: 車線の床・舗装の帯（lift.json）、車線の中心の帯・穴埋めの三角形（roadfix）のうち、
     本物の高架の路面（PLATEAU の 7m 以上の面）の上に無いか、地上と高架の間の高さの物。路面の合わせ込み（conform.bin）で地上の路面を
     持ち上げていた所・間の高さへ寄せていた所は 0 に。
  4. 走行格子: 古い道筋・新しい道筋の 4.5m 以内の道の升を、地上の路面と高架の床（PLATEAU の高い面・BK の床版）から作り直す
     （地上の上に床がある所は 2 段。上の段の表 ui/uh/uk も書き直す）。新しい地上の道筋の下で路面がある升は道の升にする。
  5. road_dem.bin: box の中の点は OLD_DEM（橋の端の先を走行の高さへ置き直す前のファイル）の値へ戻し、道筋の 5m 以内で、地上と高架の
     間の高さ・床の無い所の高架の高さの点は使わない点にする。
  6. ground の範囲で、落ち込みに合わせて盛り上がっていた地面の節点（地上の路面より高いもの）を路面の 0.15m 下へ。
  7. narrow の床版（東行きの本線。浮いた車線を覆うよう右へ広げてあった）の右の幅を、PLATEAU の高架の路面の縁＋0.3m まで戻す
     （ただし床に残る車線の外側 1.6m までは覆う）。
使い方: python3 offramp_fix.py <data_dir> <site> [前の road_dem.bin]
"""
import os, sys, json, struct, zlib, base64
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
import lane_to_surface as LT
import rail_clearance as RC
import rfpack
import overpass_fix as OF
from overpass_fix import Frame, Grid

SITES = {
    "b14": dict(
        O=(-514.79, 3904.75), T=(0.97812325, 0.20802621), YTOP=7.6, YG=1.9, GMAX=3.2, k=14,
        area=(-250, 215, -26, 20),          # 範囲（s0, s1, lat0, lat1）
        lanes={14552: [(-203, 0.5), (-160, -1.25), (-20, -1.25), (0, -0.6)],
               39948: [(3, 1.1), (66, 1.5)], 39949: [(3, -2.1), (66, -2.0)],
               39959: [(87, 2.5), (91, 2.6)], 39960: [(87, -0.6), (89, -0.6)],
               39961: [(120, 3.2), (136, 3.2)], 39962: [(120, 0.0), (135, 0.0)], 39963: [(120, -3.2), (135, -3.2)],
               39950: [(142, 0.5), (144, 0.5)]},
        ground=[39951],
        clamp={29027: [(-100, 4.0), (-75, 4.0), (0, 5.45), (45, 5.6)],     # 車線: (s, lat の下限) の折れ線（両端の先 25m でもとの線へつなぐ）
               29026: [(-100, 6.9), (-75, 6.9), (0, 8.15), (45, 8.3)]},
        conns=[44555, 21298, 21299, 79247, 79248, 79249, 79250, 40916, 56984, 56985, 56986, 56980, 56981, 79253, 79254, 79415],
        box=(-522, 3894, -486, 3920), ground_box=(-522, 3906, -506, 3910),
        narrow={92: (-10, 175)},
    ),
}


def sstep(w): w = np.clip(w, 0, 1); return w * w * (3 - 2 * w)


def lat_at(kn, s):
    kn = sorted(kn); S_ = [a for a, _ in kn]; L_ = [b for _, b in kn]
    if s <= S_[0]: return L_[0]
    if s >= S_[-1]: return L_[-1]
    j = int(np.searchsorted(S_, s) - 1); f = sstep((s - S_[j]) / (S_[j + 1] - S_[j])); return L_[j] + f * (L_[j + 1] - L_[j])


def hermite(P0, d0, P1, d1, n):
    L = np.hypot(*(P1 - P0)); m0 = d0 * L * 0.9; m1 = d1 * L * 0.9; t = np.linspace(0, 1, n)[:, None]
    return (2 * t ** 3 - 3 * t ** 2 + 1) * P0 + (t ** 3 - 2 * t ** 2 + t) * m0 + (-2 * t ** 3 + 3 * t ** 2) * P1 + (t ** 3 - t ** 2) * m1


def unit(v): n = np.hypot(*v); return v / n if n > 1e-9 else np.array([1.0, 0.0])


def main():
    DATA, site = sys.argv[1], sys.argv[2]; C = SITES[site]; T = load(DATA); YT, YG, GM = C["YTOP"], C["YG"], C["GMAX"]
    O = np.array(C["O"]); tv = np.array(C["T"]); tv /= np.hypot(*tv); uv = np.array([-tv[1], tv[0]])
    def sl(x, z): d = np.array([x, z]) - O; return d @ tv, d @ uv
    def xz(s, l): return O + tv * s + uv * l
    first = next(iter(C["lanes"]))
    if abs(sl(*T["lanes"][first]["p"][0][[0, 2]])[1] - C["lanes"][first][0][1]) < 0.2: print("already done"); return
    a0, a1, l0, l1 = C["area"]; cor = np.array([xz(a, l) for a in (a0, a1) for l in (l0, l1)])
    abox = (cor[:, 0].min() - 2, cor[:, 1].min() - 2, cor[:, 0].max() + 2, cor[:, 1].max() + 2)
    RT, _ = LT.raw_tris(DATA, abox, layers=("road",)); RT = [q for q in RT if not q[3]]
    TOPa, LOWa = OF.rasters(RT, abox); TOP = Grid(abox, np.where(np.isfinite(TOPa), TOPa, np.nan)); LOW = Grid(abox, np.where(np.isfinite(LOWa), LOWa, np.nan))
    def low(x, z, r=0.75):
        v = LOW.at(x, z, r, np.min); return v if v == v and v <= GM else np.nan
    def top(x, z, r=0.75):
        v = TOP.at(x, z, r, np.max); return v if v == v and v >= YT - 1.0 else np.nan
    # 床版（BK）
    bp = os.path.join(DATA, "bridges.json"); BJ = json.load(open(bp)); B0 = BJ["b"][C["k"]]
    if not B0.get("split"): print("run bk_split_ramp.py first"); return
    kstrip, kramp = B0["split"]
    # 7. 本線の床版の右の幅を PLATEAU の路面の縁まで戻す（先にやる: 走行格子の作り直しで使う）
    # 床に残る車線（置き直さない線で高架の高さのもの）の点: その外側 1.6m までは必ず覆う（PLATEAU の高架の路面が欠けた所で狭めすぎ、本線の車が地面へ落ちた）
    KP = np.vstack([np.asarray(e["p"], float) for LL, skip in ((T["lanes"], set(C["lanes"]) | set(C.get("ground", []))), (T["conns"], set(C["conns"])))
                    for i_, e in enumerate(LL) if i_ not in skip and np.asarray(e["p"])[:, 0].max() > abox[0] and np.asarray(e["p"])[:, 0].min() < abox[2]
                    and np.asarray(e["p"])[:, 2].max() > abox[1] and np.asarray(e["p"])[:, 2].min() < abox[3]])
    KP = KP[KP[:, 1] > YT - 1.0]; kpd = cKDTree(KP[:, [0, 2]])
    for kb, (sa, sb) in C.get("narrow", {}).items():
        b = BJ["b"][kb]; P = np.array(b["p"], float).reshape(-1, 3); tt = np.gradient(P[:, [0, 2]], axis=0); nn_ = 0
        for i in range(len(P)):
            s_, _ = sl(P[i, 0], P[i, 2])
            if not (sa <= s_ <= sb): continue
            t_ = unit(tt[i]); u_ = np.array([-t_[1], t_[0]]); d = 0.0; miss = 0.0; edge = 0.0
            while d < b["wr"][i] / 100 + 0.01:
                v = TOP.at(P[i, 0] - u_[0] * d, P[i, 2] - u_[1] * d, 0.3, np.max)
                if v == v and v >= P[i, 1] - 0.8: edge = d; miss = 0.0
                else:
                    miss += 0.25
                    if miss > 1.0: break
                d += 0.25
            need = 0.0
            for q in kpd.query_ball_point(P[i, [0, 2]], b["wr"][i] / 100 + 2.0):
                dq = KP[q, [0, 2]] - P[i, [0, 2]]
                if abs(dq @ t_) < 1.5 and abs(KP[q, 1] - P[i, 1]) < 1.0: need = max(need, -(dq @ u_) + 1.6)
            w = int(round(max(edge + 0.3, need) * 100))
            if w < b["wr"][i]: b["wr"][i] = w; nn_ += 1
        print("BK%d: right width narrowed at %d points" % (kb, nn_))
    Fb = {}
    for kb in [C["k"], kstrip, kramp] + list(C.get("narrow", {})):
        b = BJ["b"][kb]; P = np.array(b["p"], float).reshape(-1, 3); Fb[kb] = (Frame(P[:, [0, 2]]), P[:, 1], np.array(b["wl"]) / 100, np.array(b["wr"]) / 100)
    def bk_y(x, z, only=None):
        best = np.nan
        for kb, (F, y, wl, wr) in Fb.items():
            if only is not None and kb != only: continue
            a, sv = F.fwd(x, z); A = F.A[1:-1]
            if a < -0.5 or a > A[-1] + 0.5: continue
            k = int(np.clip(np.searchsorted(A, a), 0, len(A) - 1))
            if -wr[k] - 0.3 <= sv <= wl[k] + 0.3:
                v = float(np.interp(a, A, y))
                if not (best == best) or v > best: best = v
        return best

    # ---------------------------------------------------------------- 1. 車線
    OLD = []; NEWG = []; moved = {}                    # OLD: [x, y, z, 地上へ下ろす線か]、NEWG: 新しい地上・坂の点
    def record(kind, i, old, new, g):
        moved[(kind, i)] = (old, new)
        n = min(len(old), len(new)); sh = np.hypot(old[:n, 0] - new[:n, 0], old[:n, 2] - new[:n, 2]); dy = np.abs(old[:n, 1] - new[:n, 1])
        m = np.ones(len(old), bool); m[:n] = (sh > 0.3) | (dy > 0.3)
        if len(old) != len(new): m[:] = True
        if m.any(): OLD.append(np.c_[old[m], np.full(int(m.sum()), g)])
        if g: NEWG.append(new)
    def ground_y(p, yold):
        y = np.array([low(x, z) for x, _, z in p]); ok = np.isfinite(y)
        if not ok.any(): return np.full(len(p), YG)
        s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]; y = np.interp(s_, s_[ok], y[ok])
        if len(p) >= 7: y = np.convolve(np.pad(y, 3, mode="edge"), np.ones(7) / 7, "valid")
        return y
    for li, kn in C["lanes"].items():
        e = T["lanes"][li]; old = np.asarray(e["p"], float).copy(); p = old.copy()
        for k in range(len(p)):
            s_, _ = sl(old[k, 0], old[k, 2]); p[k, [0, 2]] = xz(s_, lat_at(kn, s_))
        ry = np.array([bk_y(x, z, kramp) for x, _, z in p]); dk = np.array([bk_y(x, z) for x, _, z in p]); gy = ground_y(p, old[:, 1])
        s_all = np.array([sl(x, z)[0] for x, _, z in p])
        p[:, 1] = np.where(np.isfinite(ry), ry, np.where((s_all < 0) & np.isfinite(dk), np.nan_to_num(dk), gy))
        e["p"] = p; record("L", li, old, p, 1)
        print("lane %d: lat %.1f..%.1f, y %.2f..%.2f -> %.2f..%.2f" % (li, lat_at(kn, s_all.min()), lat_at(kn, s_all.max()), old[:, 1].min(), old[:, 1].max(), p[:, 1].min(), p[:, 1].max()))
    for li in C.get("ground", []):
        e = T["lanes"][li]; old = np.asarray(e["p"], float).copy(); p = old.copy(); p[:, 1] = ground_y(p, old[:, 1]); e["p"] = p; record("L", li, old, p, 1)
        print("lane %d: y %.2f..%.2f -> %.2f..%.2f" % (li, old[:, 1].min(), old[:, 1].max(), p[:, 1].min(), p[:, 1].max()))
    for li, kn in C.get("clamp", {}).items():
        e = T["lanes"][li]; old = np.asarray(e["p"], float).copy(); p = old.copy(); mx = 0; sa, sb, bl = kn[0][0], kn[-1][0], 25.0
        for k in range(len(p)):
            s_, l_ = sl(old[k, 0], old[k, 2]); w = sstep((s_ - (sa - bl)) / bl) * sstep(((sb + bl) - s_) / bl)
            lmin = float(np.interp(s_, [a for a, _ in kn], [b for _, b in kn]))
            if w <= 0 or l_ >= lmin: continue
            p[k, [0, 2]] = xz(s_, l_ + w * (lmin - l_)); mx = max(mx, w * (lmin - l_))
        e["p"] = p; record("L", li, old, p, 0); print("lane %d: moved up to %.1f m toward the deck" % (li, mx))

    # ---------------------------------------------------------------- 2. 交差点の線
    for ci in C["conns"]:
        c = T["conns"][ci]; old = np.asarray(c["p"], float).copy(); A_ = np.asarray(T["lanes"][c["a"]]["p"], float); B_ = np.asarray(T["lanes"][c["b"]]["p"], float)
        P0 = A_[-1]; P1 = B_[0]
        d0 = unit(A_[-1, [0, 2]] - A_[-2, [0, 2]]) if len(A_) > 1 else unit(old[1, [0, 2]] - old[0, [0, 2]])
        d1 = unit(B_[1, [0, 2]] - B_[0, [0, 2]]) if len(B_) > 1 else unit(old[-1, [0, 2]] - old[-2, [0, 2]])
        if ("L", c["a"]) not in moved: P0 = old[0]; d0 = unit(old[min(2, len(old) - 1), [0, 2]] - old[0, [0, 2]])
        if ("L", c["b"]) not in moved: P1 = old[-1]; d1 = unit(old[-1, [0, 2]] - old[max(0, len(old) - 3), [0, 2]])
        L = np.hypot(*(P1[[0, 2]] - P0[[0, 2]]))
        if np.hypot(*(P0[[0, 2]] - old[0, [0, 2]])) < 0.3 and np.hypot(*(P1[[0, 2]] - old[-1, [0, 2]])) < 0.3: q = old[:, [0, 2]]; n = len(q)   # 両端が動かない線は形をそのまま（高さだけ）
        else: n = max(2, int(np.ceil(L / 1.0)) + 1); q = hermite(P0[[0, 2]], d0, P1[[0, 2]], d1, n)
        y = P0[1] + (P1[1] - P0[1]) * np.linspace(0, 1, n); p = np.c_[q[:, 0], y, q[:, 1]]
        g = 1 if max(P0[1], P1[1]) < GM + 0.5 else 0
        if g:
            gy = ground_y(p, None); w = sstep(np.minimum(np.linspace(0, 1, n), 1 - np.linspace(0, 1, n)) * 4); p[:, 1] = y + w * (gy - y)
        c["p"] = p; record("C", ci, old, p, 1)
        print("conn %d (%d -> %d): %d points, %.0f m, y %.2f -> %.2f" % (ci, c["a"], c["b"], n, L, p[0, 1], p[-1, 1]))
    OLD = np.vstack(OLD); okd = cKDTree(OLD[:, [0, 2]]); NEWG = np.vstack(NEWG); nkd = cKDTree(NEWG[:, [0, 2]])
    def mid(h): return YG + 0.4 <= h <= YT - 0.3

    # ---------------------------------------------------------------- 3. 古い道筋に沿っていた物
    def stale(q, r):          # 古い道筋に沿い、本物の高架の路面の上に無いか、間の高さ
        q = np.asarray(q, float).reshape(-1, 3); dd, ii = okd.query(q[:, [0, 2]]); on = (dd < r) & ((np.abs(q[:, 1] - OLD[ii, 1]) < 1.0) | np.array([mid(y) for y in q[:, 1]]))
        if on.mean() <= 0.5: return False
        bad = np.array([mid(y) or not (top(x, z) == top(x, z)) or OLD[i, 3] == 0 for (x, y, z), i in zip(q, ii)])
        return bad.mean() > 0.5
    LJ = json.load(open(os.path.join(DATA, "lift.json"))); keep = []; nd = 0
    for d in LJ["decks"]:
        q = np.array(d["p"], float).reshape(-1, 3)
        if q[:, 0].max() < abox[0] or q[:, 0].min() > abox[2] or q[:, 2].max() < abox[1] or q[:, 2].min() > abox[3] or not stale(q, 1.2): keep.append(d)
        else: nd += 1
    LJ["decks"] = keep; json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":")); print("lane floors / ribbons dropped", nd)
    RF = rfpack.load(DATA); nk = 0
    if RF:
        for f, arr in RF["tri"].items():
            q = np.asarray(arr, float).reshape(-1, 9)
            if not len(q): continue
            cx = q[:, 0::3].mean(1); cz = q[:, 2::3].mean(1); cy = q[:, 1::3].mean(1)
            m_ = (cx >= abox[0]) & (cx <= abox[2]) & (cz >= abox[1]) & (cz <= abox[3])
            if not m_.any(): continue
            dd, _ = okd.query(np.c_[cx, cz]); kill = m_ & (dd < 3.5) & (cy >= YG + 0.4) & (cy <= YT - 0.3)
            if kill.any(): RF["tri"][f] = np.round(q[~kill], 3).reshape(-1).tolist(); nk += int(kill.sum())
        for f, L in RF.get("files", {}).items():
            kp = []
            for pl in L:
                q = np.asarray(pl, float).reshape(-1, 3)
                if q[:, 0].max() < abox[0] or q[:, 0].min() > abox[2] or q[:, 2].max() < abox[1] or q[:, 2].min() > abox[3] or not stale(q, 3.5 if mid(q[:, 1].mean()) else 1.5): kp.append(pl)
                else: nk += 1
            RF["files"][f] = kp
        rfpack.save(DATA, RF)
    print("roadfix triangles/ribbons removed", nk)
    cp = os.path.join(DATA, "conform.bin"); raw = zlib.decompress(open(cp, "rb").read()); n, m = struct.unpack("<ii", raw[:8]); o = 8
    keys = np.frombuffer(raw, "<i4", n, o).copy(); o += 4 * n
    lv = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    dl = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    cnt = np.frombuffer(raw, "u1", n, o).copy(); o += n
    wv = np.frombuffer(raw, "u1", m, o).copy(); off = np.r_[0, np.cumsum(cnt.astype(np.int64))]
    kz = keys.astype(np.int64) // 32768 - 16384; kx = keys.astype(np.int64) % 32768 - 16384; nce = 0
    for k in np.where((kx >= abox[0]) & (kx <= abox[2]) & (kz >= abox[1]) & (kz <= abox[3]))[0]:
        dd, _ = okd.query([kx[k] + 0.5, kz[k] + 0.5])
        if dd > 4.0: continue
        for e in range(off[k], off[k + 1]):
            tgt = (lv[e] + dl[e]) / 100
            if abs(dl[e]) > 20 and (mid(tgt) or (lv[e] / 100 <= GM and dl[e] > 20)): dl[e] = 0; nce += 1
    open(cp, "wb").write(zlib.compress(struct.pack("<ii", n, m) + keys.astype("<i4").tobytes() + lv.astype("<i2").tobytes() + dl.astype("<i2").tobytes() + cnt.astype("u1").tobytes() + wv.astype("u1").tobytes(), 9))
    print("conform entries zeroed", nce)

    # ---------------------------------------------------------------- 4. 走行格子
    RC.DATA = DATA; RC.OUT = DATA; D = RC.load_drive(); s_ = D["s"]; H = D["H"]; K = D["K"].copy(); nx = s_["nx"]; st = s_["step"]
    up = {int(c): [int(h), int(k)] for c, h, k in zip(D["ui"], D["uh"], D["uk"])}; ndc = nroad = 0
    for j in range(int((abox[1] - s_["z0"]) / st), int((abox[3] - s_["z0"]) / st) + 1):
        for i in range(int((abox[0] - s_["x0"]) / st), int((abox[2] - s_["x0"]) / st) + 1):
            x = s_["x0"] + (i + 0.5) * st; z = s_["z0"] + (j + 0.5) * st; do, _ = okd.query([x, z]); dn, _ = nkd.query([x, z])
            if min(do, dn) > 4.5: continue
            kk = j * nx + i; g0 = low(x, z, 1.0); dk = bk_y(x, z); tp = top(x, z, 1.0)
            if not (dk == dk) and tp == tp: dk = tp
            if K[j, i] not in (1, 2):
                if dn < 2.0 and g0 == g0 and not (dk == dk and dk - g0 <= 2.0): K[j, i] = 1; nroad += 1
                else:
                    if kk in up and not (dk == dk and abs(dk - up[kk][0] / 100) < 0.8): del up[kk]; ndc += 1
                    continue
            h0 = H[j, i]; had = kk in up
            if dk == dk and (not (g0 == g0) or dk - g0 <= 2.0): H[j, i] = int(round(dk * 100)); up.pop(kk, None)
            elif dk == dk: H[j, i] = int(round(g0 * 100)); up[kk] = [int(round(dk * 100)), 1]
            elif g0 == g0: H[j, i] = int(round(g0 * 100)); up.pop(kk, None)
            else:
                # 路面も床も無い升: 古い道筋の高さのままなら地面の高さの「道でない升」に
                gnd = float(RC.ground_at(D, x, z)); hh = H[j, i] / 100; hu = up[kk][0] / 100 if kk in up else np.nan
                if do < 3.0 and (hh > gnd + 1.5 or hu == hu):
                    if hh > gnd + 1.5: H[j, i] = int(round(gnd * 100)); K[j, i] = 0
                    up.pop(kk, None)
            if H[j, i] != h0 or had != (kk in up): ndc += 1
    ui = np.array(sorted(up), np.int32); uh = np.array([up[k][0] for k in ui], np.int16); uk = np.array([up[k][1] for k in ui], np.uint8)
    rawd = bytearray(D["raw"]); o = D["o"]; c0 = s_["up"]; tail = bytes(rawd[o + 7 * c0:])
    E = H - D["pred"]; assert np.abs(E).max() < 32768; u16 = E.astype(np.int16).view(np.uint16).ravel(); N = D["n"]
    rawd[:N] = (u16 & 255).astype(np.uint8).tobytes(); rawd[N:2 * N] = (u16 >> 8).astype(np.uint8).tobytes(); rawd[2 * N:3 * N] = K.astype(np.uint8).tobytes()
    rawd = bytes(rawd[:o]) + ui.tobytes() + uh.tobytes() + uk.tobytes() + tail
    open(os.path.join(DATA, "geo_drive.txt"), "w").write(base64.b64encode(zlib.compress(rawd, 9)).decode())
    sc = json.load(open(os.path.join(DATA, "scene.json"))); sc["drive"]["up"] = int(len(ui))
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    print("drive cells changed", ndc, "new road cells", nroad, "up levels", c0, "->", len(ui))

    # ---------------------------------------------------------------- 5. なめらかな面
    dp = os.path.join(DATA, "road_dem.bin"); A = OFd_read(dp); nd = ninv = 0; box = C["box"]
    if len(sys.argv) > 3:
        Bq = OFd_read(sys.argv[3])
        for (x0, z0, nx_, nz_, stp, H1, V1), (_, _, _, _, _, H0, V0) in zip(A, Bq):
            for j in range(nz_):
                for i in range(nx_):
                    x = x0 + i * stp; z = z0 + j * stp
                    if box[0] <= x <= box[2] and box[1] <= z <= box[3] and (V1[j, i] != V0[j, i] or H1[j, i] != H0[j, i]): H1[j, i] = H0[j, i]; V1[j, i] = V0[j, i]; nd += 1
    for x0, z0, nx_, nz_, stp, H1, V1 in A:
        for j in range(max(0, int((abox[1] - z0) / stp)), min(nz_, int((abox[3] - z0) / stp) + 2)):
            for i in range(max(0, int((abox[0] - x0) / stp)), min(nx_, int((abox[2] - x0) / stp) + 2)):
                if not V1[j, i]: continue
                x = x0 + i * stp; z = z0 + j * stp; do, _ = okd.query([x, z]); dn, _ = nkd.query([x, z])
                if min(do, dn) > 5.0: continue
                h = H1[j, i] / 100; dk = bk_y(x, z); tp = top(x, z, 1.5)
                if not (dk == dk) and tp == tp: dk = tp
                if dk == dk and abs(h - dk) < 2.0: continue
                if mid(h) or (h > YT - 0.3 and h < YT + 1.0): V1[j, i] = False; ninv += 1
    OFd_write(dp, A); print("road_dem points restored", nd, "dropped", ninv)

    # ---------------------------------------------------------------- 6. 地面
    sc = json.load(open(os.path.join(DATA, "scene.json")))
    if C.get("ground_box"):
        from ground_raise import ground_pred, grad_encode
        g = sc["ground"]; gnx, gnz, gst = g["nx"], g["nz"], g["step"]; Ng = gnx * gnz; gfile = os.path.join(DATA, sc["files"]["ground"]["file"])
        graw = zlib.decompress(base64.b64decode(open(gfile).read().strip()))
        lo = np.frombuffer(graw[:Ng], np.uint8).astype(np.uint16); hi = np.frombuffer(graw[Ng:2 * Ng], np.uint8).astype(np.uint16)
        H0 = np.cumsum(np.cumsum((lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(gnz, gnx), 0), 1); H0 = (H0 + 32768) % 65536 - 32768
        Wg = np.frombuffer(graw[2 * Ng:3 * Ng], np.uint8).reshape(gnz, gnx) > 0; Rg = np.frombuffer(graw[3 * Ng:4 * Ng], np.uint8).reshape(gnz, gnx) > 0
        OFF = np.where(Rg, 0.35, 0.12) + np.where(Wg, 0.25, 0); H1 = H0.copy(); gb = C["ground_box"]; ng = 0
        for j in range(int(np.ceil((gb[1] - g["z0"]) / gst)), int((gb[3] - g["z0"]) / gst) + 1):
            for i in range(int(np.ceil((gb[0] - g["x0"]) / gst)), int((gb[2] - g["x0"]) / gst) + 1):
                if H0[j, i] / 100 - OFF[j, i] > YG - 0.1: H1[j, i] = int(round((YG - 0.15 + OFF[j, i]) * 100)); ng += 1
        if ng:
            open(gfile, "w").write(base64.b64encode(zlib.compress(grad_encode(H1.astype(np.int16)) + graw[2 * Ng:], 9)).decode())
            D = RC.load_drive(); P0 = D["pred"]; P1 = ground_pred(H1, D["s"]["nx"], D["s"]["nz"]); Kd = D["K"]; Hd = D["H"].copy()
            D["Hc"] = H1; D["pred"] = P1; D["H"] = np.where((Kd == 1) | (Kd == 2), Hd, Hd + (P1 - P0)); RC.save_drive(D)
            sc["files"]["ground"]["size"] = os.path.getsize(gfile)
        print("ground nodes lowered", ng)
    json.dump(BJ, open(bp, "w"), ensure_ascii=False, separators=(",", ":"))
    save(T, DATA)
    for k_, fn in (("drive", "geo_drive.txt"),):
        sf = sc["files"].get(k_)
        if sf: sf["size"] = os.path.getsize(os.path.join(DATA, fn))
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    print("done")


def OFd_read(fp):
    raw = zlib.decompress(open(fp, "rb").read()); nl = struct.unpack("<i", raw[:4])[0]; o = 4; L = []
    for l in range(nl):
        x0, z0, nx, nz, st = struct.unpack("<5i", raw[o:o + 20]); o += 20; nn = nx * nz
        H = np.cumsum(np.frombuffer(raw, "<i2", nn, o).reshape(nz, nx).astype(np.int32), 1); o += 2 * nn
        V = np.unpackbits(np.frombuffer(raw, np.uint8, (nn + 7) // 8, o))[:nn].reshape(nz, nx).astype(bool); o += (nn + 7) // 8
        L.append([x0, z0, nx, nz, st, H, V])
    return L


def OFd_write(fp, L):
    out = [struct.pack("<i", len(L))]
    for x0, z0, nx, nz, st, H, V in L:
        fill = H.copy()
        for r in range(nz):
            mm = V[r]
            if not mm.any(): continue
            idx = np.where(mm, np.arange(nx), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(mm); fill[r] = fill[r][idx]
        out.append(struct.pack("<5i", x0, z0, nx, nz, st) + np.diff(fill, axis=1, prepend=0).astype("<i2").tobytes() + np.packbits(V.ravel()).tobytes())
    open(fp, "wb").write(zlib.compress(b"".join(out), 9))


if __name__ == "__main__":
    main()
