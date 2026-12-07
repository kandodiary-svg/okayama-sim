"""v132: 跨道橋の手前でくぼんだ上の道を、1 本のなめらかな縦断（坂）にそろえる。新中島竹田橋の東端 b12/b8 (2150,-2190)。

症状: 新中島竹田橋から東へ下る 4 車線の道は、堤防の下の道（6.5m）を短い橋 BK133/134 でまたぐ。橋の東の端（9.9m）のすぐ先で、
      PLATEAU の上の道の面が 8.1〜8.9m までくぼみ（下の道まで 2m もない）、車線も 9.4→8.1→9.4→10.6m と上下し、
      橋の上では 1.5m で 1m 跳ね上がっていた。くぼみの路面は一部が消され、残りは段・縦の壁・すき間になっていた。
      反対車線（北側）の車線と BK134 の縦断はなめらか（9.3→9.9→11.3m）なので、それを道全体の縦断にする。
直し方（場所ごとの値は SITES に書く）:
  1. 道の軸（点 c0、向き u。a = 軸に沿う距離、s = 横）で、指定した車線・交差点の線・橋の縦断の点から、
     なめらかな縦断 Y(a) を作る（2 階差分の罰則つき最小二乗。橋の点は重く）。
  2. 上の道の車線・交差点の線（UP）の高さを Y(a) に（範囲 A0..A1、外側 BLEND m でもとへつなぐ）。橋（BK）の縦断も Y(a) に。
  3. 上の道の「面の範囲」= 軸から s0..s1 で、元の PLATEAU の面（消した三角形を含む）か車線が Y の 1.6m 以内にある 0.5m 升。
  4. その範囲で: 消した道路・標示の三角形のうち Y の 0.6m 以内のものを戻す。Y より 1.6m 以上低く、下の道より 1m 以上高い
     （宙に浮いた中途半端な）三角形は消す。穴埋め（roadfix）・舗装の帯（t=1）の点、路面の合わせ込み（conform.bin）、
     走行格子（2m、上の段の表も）を、Y の 1.6m 以内なら Y へ。道路のなめらかな面（road_dem.bin）は、地上の段が使えないか
     Y の 1.5m 以内なら地上の段に、下の道があれば高架の段に Y を入れる。
  5. 車線から FW m 以内で、Y の 1.2m 以内の路面が無く、まわりを路面に囲まれた 0.25m 升を Y − 0.02m の穴埋めでふさぐ（橋の床 BK の範囲 deck_a0..deck_a1 は除く）。
使い方: python3 profile_fix.py <data_dir> <site>
"""
import os, sys, json, zlib, struct
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import diags
from scipy.sparse.linalg import spsolve
from scipy.ndimage import binary_closing, binary_dilation
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
import lane_to_surface as LT
import overpass_fix as OF
import rail_clearance as RC
import rfpack

SITES = {
    "b12": dict(
        c0=(2150.0, -2190.0), u=(-0.674, 0.739),
        up_lanes=[26934, 26935, 28813, 28814, 36784, 36785, 36786, 36787, 36788, 36789, 36790, 36791],
        up_conns=[41963, 41964, 53448, 53449, 53450, 53451, 53452, 53453],
        prof_lanes=[28813, 28814, 36791, 36787, 26934, 26935, 36786], prof_conns=[53452, 53453],
        prof_a=(-24.0, 6.0),             # この範囲の車線の点は縦断に使わない（くぼみ・跳ね上がりのある所）。ただし s>0 の側は使う
        prof_keep_s=0.0,
        bk=[133, 134],
        a_fit=(-45.0, 36.0), A0=-24.0, A1=26.0, BLEND=6.0,
        s_range=(-15.0, 13.0), deck_a0=-3.3, deck_a1=13.6, kill_bridge=(-30.0, 32.0), FW=2.6, lam=40.0,
    ),
}
S = 0.5


def main():
    DATA = sys.argv[1]; C = SITES[sys.argv[2]]
    c0 = np.array(C["c0"]); u = np.array(C["u"], float); u /= np.linalg.norm(u); nv = np.array([-u[1], u[0]])
    def AS(x, z): d = np.c_[np.ravel(x) - c0[0], np.ravel(z) - c0[1]]; return d @ u, d @ nv
    T = load(DATA); BJ = json.load(open(os.path.join(DATA, "bridges.json"))); LJ = json.load(open(os.path.join(DATA, "lift.json")))

    # 1. 縦断
    pa, py, pw = [], [], []
    for kind, ids in (("lanes", C["prof_lanes"]), ("conns", C["prof_conns"])):
        for i in ids:
            p = np.asarray(T[kind][i]["p"], float); a, s = AS(p[:, 0], p[:, 2])
            m = (a >= C["a_fit"][0]) & (a <= C["a_fit"][1]) & ~((a > C["prof_a"][0]) & (a < C["prof_a"][1]) & (s < C["prof_keep_s"]))
            pa += list(a[m]); py += list(p[m, 1]); pw += [1.0] * int(m.sum())
    for bi in C["bk"]:
        P = np.array(BJ["b"][bi]["p"], float).reshape(-1, 3); a, s = AS(P[:, 0], P[:, 2])
        if bi == C["bk"][-1]:   # 北側の橋（BK134）の縦断はなめらか。南側（BK133）は端で跳ねるので弱く
            pa += list(a); py += list(P[:, 1]); pw += [4.0] * len(a)
        else:
            pa += list(a); py += list(P[:, 1]); pw += [0.5] * len(a)
    pa = np.array(pa); py = np.array(py); pw = np.array(pw)
    ag = np.arange(C["a_fit"][0], C["a_fit"][1] + 0.01, 0.5); n = len(ag)
    W = np.zeros(n); b = np.zeros(n)
    k = np.clip(np.round((pa - ag[0]) / 0.5).astype(int), 0, n - 1)
    np.add.at(W, k, pw); np.add.at(b, k, pw * py)
    D2 = diags([1.0, -2.0, 1.0], [0, 1, 2], shape=(n - 2, n))
    Y = spsolve((diags(W + 1e-6) + C["lam"] * (D2.T @ D2)).tocsc(), b)
    print("profile:", " ".join("%.0f:%.2f" % (a, y) for a, y in zip(ag[::8], Y[::8])))
    res = py - np.interp(pa, ag, Y); print("profile fit max resid %.2f (rms %.2f)" % (np.abs(res).max(), np.sqrt((res ** 2).mean())))
    def Yat(a): return np.interp(a, ag, Y)
    def wt(a):
        A0, A1, B = C["A0"], C["A1"], C["BLEND"]
        w = np.clip(np.minimum(a - (A0 - B), (A1 + B) - a) / B, 0, 1); return w * w * (3 - 2 * w)

    # 2. 車線・橋
    ON = []
    for kind, ids in (("lanes", C["up_lanes"]), ("conns", C["up_conns"])):
        for i in ids:
            p = T[kind][i]["p"]; a, s = AS(p[:, 0], p[:, 2]); y0 = p[:, 1].copy()
            p[:, 1] = y0 + (Yat(a) - y0) * wt(a); ON.append(np.c_[p[:, 0], y0, p[:, 2], p[:, 1]])
            print("%s %d: max change %.2f" % (kind[0], i, np.abs(p[:, 1] - y0).max()))
    for bi in C["bk"]:
        bb = BJ["b"][bi]; P = np.array(bb["p"], float).reshape(-1, 3); a, s = AS(P[:, 0], P[:, 2]); y0 = P[:, 1].copy()
        P[:, 1] = y0 + (Yat(a) - y0) * wt(a); bb["p"] = [round(float(v), 2) for v in P.ravel()]
        print("bridge %d: %s -> %s" % (bi, " ".join("%.2f" % v for v in y0), " ".join("%.2f" % v for v in P[:, 1])))
    ON = np.vstack(ON); trl = cKDTree(ON[:, [0, 2]])
    LOW = np.vstack([np.asarray(e["p"], float) for kind in ("lanes", "conns") for i, e in enumerate(T[kind])
                     if not ((kind == "lanes" and i in C["up_lanes"]) or (kind == "conns" and i in C["up_conns"]))
                     and len(e["p"]) and np.hypot(*(np.asarray(e["p"])[:, [0, 2]].mean(0) - c0)) < 150])
    trlow = cKDTree(LOW[:, [0, 2]])

    # 3. 面の範囲
    s0, s1 = C["s_range"]; A0 = C["A0"] - C["BLEND"]; A1 = C["A1"] + C["BLEND"]
    corners = np.array([c0 + a * u + s * nv for a in (A0, A1) for s in (s0, s1)])
    box = (corners[:, 0].min() - 2, corners[:, 1].min() - 2, corners[:, 0].max() + 2, corners[:, 1].max() + 2)
    RT, CL = LT.raw_tris(DATA, box)
    TOPa, _ = OF.rasters(RT, box); nz, nx = TOPa.shape
    XX, ZZ = np.meshgrid(box[0] + (np.arange(nx) + 0.5) * S, box[1] + (np.arange(nz) + 0.5) * S)
    ga, gs = AS(XX, ZZ); ga = ga.reshape(nz, nx); gs = gs.reshape(nz, nx); gY = Yat(ga)
    inr = (ga >= A0) & (ga <= A1) & (gs >= s0) & (gs <= s1)
    dl, _ = trl.query(np.c_[XX.ravel(), ZZ.ravel()]); dl = dl.reshape(nz, nx)
    foot = inr & ((np.isfinite(TOPa) & (np.abs(TOPa - gY) < 1.6)) | (dl < 2.0))
    foot = binary_closing(foot, np.ones((5, 5))) & inr
    print("footprint cells", int(foot.sum()))
    def infoot(x, z):
        i = np.floor((np.asarray(x) - box[0]) / S).astype(int); j = np.floor((np.asarray(z) - box[1]) / S).astype(int)
        ok = (i >= 0) & (i < nx) & (j >= 0) & (j < nz); r = np.zeros(np.shape(i), bool); r[ok] = foot[j[ok], i[ok]]; return r
    def lowat(x, z):
        d, j = trlow.query([x, z]); return LOW[j, 1] if d < 6 else -1e9

    # 4a. 三角形
    un = kl = 0
    for lay, key, kk, killed, P in RT:
        c = P.mean(0)
        if not infoot(c[0], c[2]): continue
        a, s = AS(c[0], c[2]); y = float(Yat(a[0])); w = float(wt(a)[0])
        if w < 0.99: continue
        if killed:
            if np.abs(P[:, 1] - y).max() < 0.6 and np.ptp(P[:, 1]) < 0.6:
                CL["chunks"][key] = [v for v in CL["chunks"][key] if v != kk]; un += 1
        else:
            if P[:, 1].max() < y - 1.6 and P[:, 1].min() > lowat(c[0], c[2]) + 1.0:
                CL["chunks"].setdefault(key, []).append(kk); kl += 1
    # 橋の手すり（PLATEAU の brail）が上の道の車線の 2.2m 以内・路面の高さにあるもの（道の真ん中に立つ手すり）を消す
    RB, _ = LT.raw_tris(DATA, box, layers=("brail",)); kb = 0
    for lay, key, kk, killed, P in RB:
        if killed: continue
        c = P.mean(0); d, j = trl.query(c[[0, 2]])
        if d < 2.2 and -0.5 < c[1] - ON[j, 3] < 2.0: CL["chunks"].setdefault(key, []).append(kk); kb += 1
    # PLATEAU の橋の部品（bridge）は BridgeKit の橋に置き換わっている。範囲の中（kill_bridge の a、s0..s1）に残った物は、
    # 床の下の重なった梁・垂れた板に見えるので、路面より 1.2m 以上下にある物だけ消す（路面まで届く縁の壁は残す）
    kbr = 0
    if C.get("kill_bridge"):
        RBr, _ = LT.raw_tris(DATA, box, layers=("bridge",))
        for lay, key, kk, killed, P in RBr:
            if killed: continue
            a, s_ = AS(*P.mean(0)[[0, 2]])
            if C["kill_bridge"][0] < a[0] < C["kill_bridge"][1] and s0 <= s_[0] <= s1 and P[:, 1].max() < float(Yat(a[0])) - 1.2: CL["chunks"].setdefault(key, []).append(kk); kbr += 1
    print("unkilled", un, "killed (between levels)", kl, "railings on the road", kb, "PLATEAU bridge parts", kbr)
    json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))

    # 4b. 帯
    nd = nr = 0; keep = []
    for d in LJ["decks"]:
        q = np.array(d["p"], float).reshape(-1, 3); m = infoot(q[:, 0], q[:, 2])
        if not m.any(): keep.append(d); continue
        a, s = AS(q[:, 0], q[:, 2]); y = Yat(a); w = wt(a)
        if not d.get("t"):
            print("lift deck (box) in footprint: y %.2f..%.2f, Y %.2f" % (q[:, 1].min(), q[:, 1].max(), y.mean())); keep.append(d); continue
        dq, _ = trl.query(q[:, [0, 2]]); mm = m & ((np.abs(q[:, 1] - y) < 1.6) | (dq < 2.0))   # 上の道の車線に沿う帯は、古い車線の高さ（2m 下など）のままでも Y へ
        if mm.any(): q[mm, 1] = q[mm, 1] + (y[mm] - 0.05 - q[mm, 1]) * w[mm]; d["p"] = [round(float(v), 2) for v in q.ravel()]; nd += 1
        keep.append(d)
    LJ["decks"] = keep; print("ribbons levelled", nd)
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))

    # 4c. 穴埋め
    RF = rfpack.load(DATA); nvx = 0
    for f, arr in RF["tri"].items():
        q = np.asarray(arr, float).reshape(-1, 3)
        if not len(q) or q[:, 0].max() < box[0] or q[:, 0].min() > box[2] or q[:, 2].max() < box[1] or q[:, 2].min() > box[3]: continue
        m = infoot(q[:, 0], q[:, 2]); a, s = AS(q[:, 0], q[:, 2]); y = Yat(a); w = wt(a)
        m &= np.abs(q[:, 1] - y) < 1.6
        if m.any(): q[m, 1] += (y[m] - 0.02 - q[m, 1]) * w[m]; RF["tri"][f] = np.round(q, 3).reshape(-1).tolist(); nvx += int(m.sum())
    print("roadfix vertices levelled", nvx)

    # 4d. conform
    cp = os.path.join(DATA, "conform.bin"); raw = zlib.decompress(open(cp, "rb").read()); n_, m_ = struct.unpack("<ii", raw[:8]); o = 8
    keys = np.frombuffer(raw, "<i4", n_, o).copy(); o += 4 * n_
    lv = np.frombuffer(raw, "<i2", m_, o).copy(); o += 2 * m_
    dlv = np.frombuffer(raw, "<i2", m_, o).copy(); o += 2 * m_
    cnt = np.frombuffer(raw, "u1", n_, o).copy(); o += n_
    wv = np.frombuffer(raw, "u1", m_, o).copy(); off = np.r_[0, np.cumsum(cnt.astype(np.int64))]
    kz = keys.astype(np.int64) // 32768 - 16384; kx = keys.astype(np.int64) % 32768 - 16384
    cand = np.where((kx >= box[0]) & (kx <= box[2]) & (kz >= box[1]) & (kz <= box[3]))[0]; nce = 0
    for kk in cand:
        x = kx[kk] + 0.5; z = kz[kk] + 0.5
        if not infoot(x, z): continue
        a, s = AS(x, z); y = float(Yat(a[0])); w = float(wt(a)[0])
        for e in range(off[kk], off[kk + 1]):
            tg = (lv[e] + dlv[e]) / 100
            if abs(tg - y) < 1.6: dlv[e] = int(round(dlv[e] + (y - tg) * w * 100)); nce += 1
    open(cp, "wb").write(zlib.compress(struct.pack("<ii", n_, m_) + keys.astype("<i4").tobytes() + lv.astype("<i2").tobytes() + dlv.astype("<i2").tobytes() + cnt.astype("u1").tobytes() + wv.astype("u1").tobytes(), 9))
    print("conform entries levelled", nce)

    # 4e. 走行格子
    RC.DATA = DATA; RC.OUT = DATA; D = RC.load_drive(); sd = D["s"]; H = D["H"]; K = D["K"]; nc = nu_ = 0
    i0 = int((box[0] - sd["x0"]) / sd["step"]); i1 = int((box[2] - sd["x0"]) / sd["step"]) + 1; j0 = int((box[1] - sd["z0"]) / sd["step"]); j1 = int((box[3] - sd["z0"]) / sd["step"]) + 1
    for j in range(j0, j1 + 1):
        for ii in range(i0, i1 + 1):
            if K[j, ii] not in (1, 2): continue
            x = sd["x0"] + (ii + 0.5) * sd["step"]; z = sd["z0"] + (j + 0.5) * sd["step"]
            if not infoot(x, z): continue
            a, s = AS(x, z); y = float(Yat(a[0])); w = float(wt(a)[0])
            if abs(H[j, ii] / 100 - y) < 1.6: H[j, ii] = int(round((H[j, ii] / 100 + (y - H[j, ii] / 100) * w) * 100)); nc += 1
    for e, ci in enumerate(D["ui"]):
        j, ii = divmod(int(ci), sd["nx"]); x = sd["x0"] + (ii + 0.5) * sd["step"]; z = sd["z0"] + (j + 0.5) * sd["step"]
        if not (box[0] <= x <= box[2] and box[1] <= z <= box[3]) or not infoot(x, z): continue
        a, s = AS(x, z); y = float(Yat(a[0])); w = float(wt(a)[0])
        if abs(D["uh"][e] / 100 - y) < 1.6: D["uh"][e] = int(round((D["uh"][e] / 100 + (y - D["uh"][e] / 100) * w) * 100)); nu_ += 1
    RC.save_drive(D); print("drive cells levelled", nc, "up cells", nu_)
    sc = json.load(open(os.path.join(DATA, "scene.json"))); sf = sc["files"].get("drive")
    if sf: sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt")); json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)

    # 4f. road_dem
    dp = os.path.join(DATA, "road_dem.bin"); raw = zlib.decompress(open(dp, "rb").read()); nl = struct.unpack("<i", raw[:4])[0]; o = 4; L = []
    for l in range(nl):
        x0, z0, nx_, nz_, st = struct.unpack("<5i", raw[o:o + 20]); o += 20; nn = nx_ * nz_
        Hd = np.cumsum(np.frombuffer(raw, "<i2", nn, o).reshape(nz_, nx_).astype(np.int32), 1); o += 2 * nn
        V = np.unpackbits(np.frombuffer(raw, np.uint8, (nn + 7) // 8, o))[:nn].reshape(nz_, nx_).astype(bool); o += (nn + 7) // 8
        L.append([x0, z0, nx_, nz_, st, Hd, V])
    footd = binary_dilation(foot, np.ones((3, 3)))
    def infootd(x, z):
        i = int(np.floor((x - box[0]) / S)); j = int(np.floor((z - box[1]) / S)); return 0 <= i < nx and 0 <= j < nz and footd[j, i]
    # 下の道がある節点（地上の段が下の道の高さ、または下の道の車線が 3.5m 以内）とその 1 つ隣までは、Y を高架の段に入れ、
    # 地上の段は下の道の高さだけ残す。その外側 1 つ（2 つ隣）は地上・高架の両方に Y を入れる
    # （4 隅がそろわない 4m 升は使われないので、同じ段の中で上と下の高さを混ぜると中途半端な高さの面になる）
    x0, z0, nx_, nz_, st, Hd, V = L[0]; a0, b0, anx, anz, ast, H2, V2 = L[1]
    jr = range(max(0, int((box[1] - z0) // st)), min(nz_, int((box[3] - z0) // st) + 2)); ir = range(max(0, int((box[0] - x0) // st)), min(nx_, int((box[2] - x0) // st) + 2))
    J0, I0 = jr[0], ir[0]; tgt = np.full((len(jr), len(ir)), np.nan); low = np.zeros((len(jr), len(ir)), bool)
    for j in jr:
        for i in ir:
            x = x0 + i * st; z = z0 + j * st
            if not infootd(x, z): continue
            a, s_ = AS(x, z); y = float(Yat(a[0])); w = float(wt(a)[0])
            if w < 0.01: continue
            if w < 0.99:   # つなぎの所: 今の高さ（無ければ元の面）と Y の間
                ii_ = int(np.floor((x - box[0]) / S)); jj_ = int(np.floor((z - box[1]) / S))
                base = Hd[j, i] / 100 if V[j, i] else TOPa[max(0, min(nz - 1, jj_)), max(0, min(nx - 1, ii_))]
                if not np.isfinite(base) or abs(base - y) > 1.6: base = y
                y = base + (y - base) * w
            tgt[j - J0, i - I0] = y
            dlw, jl = trlow.query([x, z])
            low[j - J0, i - I0] = (V[j, i] and Hd[j, i] / 100 < y - 1.5) or (dlw < 3.5 and LOW[jl, 1] < y - 2.0)
    Z1 = binary_dilation(low, np.ones((3, 3))); Z2 = binary_dilation(low, np.ones((5, 5))) & ~Z1
    n0 = n1 = 0
    for j in jr:
        for i in ir:
            y = tgt[j - J0, i - I0]
            if not np.isfinite(y): continue
            x = x0 + i * st; z = z0 + j * st; ii = (x - a0) // ast; jj = (z - b0) // ast
            ok2 = 0 <= ii < anx and 0 <= jj < anz
            lower0 = V[j, i] and Hd[j, i] / 100 < y - 1.5
            if Z1[j - J0, i - I0]:
                if not lower0: V[j, i] = False
                if ok2: H2[jj, ii] = int(round(y * 100)); V2[jj, ii] = True; n1 += 1
                continue
            if lower0: continue
            Hd[j, i] = int(round(y * 100)); V[j, i] = True; n0 += 1
            for l2 in L[1:]:
                c0_, d0_, cnx, cnz, cst, H3, V3 = l2; i3 = (x - c0_) // cst; j3 = (z - d0_) // cst
                if 0 <= i3 < cnx and 0 <= j3 < cnz and V3[j3, i3] and abs(H3[j3, i3] / 100 - y) < 2.5: V3[j3, i3] = False
            if Z2[j - J0, i - I0] and ok2: H2[jj, ii] = int(round(y * 100)); V2[jj, ii] = True; n1 += 1
    out = [struct.pack("<i", nl)]
    for x0, z0, nx_, nz_, st, Hd, V in L:
        fill = Hd.copy()
        for r in range(nz_):
            mm = V[r]
            if not mm.any(): continue
            idx = np.where(mm, np.arange(nx_), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(mm); fill[r] = fill[r][idx]
        out.append(struct.pack("<5i", x0, z0, nx_, nz_, st) + np.diff(fill, axis=1, prepend=0).astype("<i2").tobytes() + np.packbits(V.ravel()).tobytes())
    open(dp, "wb").write(zlib.compress(b"".join(out), 9)); print("road_dem ground level", n0, "upper level", n1)

    # 5. すき間（橋の床 deck_a0..deck_a1 の外）
    RT2, _ = LT.raw_tris(DATA, box, layers=("road",)); tris = [t[4] for t in RT2 if not t[3]]
    for f, arr in RF["tri"].items():
        q = np.asarray(arr, float).reshape(-1, 3, 3)
        if not len(q): continue
        cx = q[:, :, 0].mean(1); cz = q[:, :, 2].mean(1); m = (cx > box[0]) & (cx < box[2]) & (cz > box[1]) & (cz < box[3])
        tris += list(q[m])
    Sg = 0.25; gx = int((box[2] - box[0]) / Sg); gz = int((box[3] - box[1]) / Sg)
    Xc = box[0] + (np.arange(gx) + 0.5) * Sg; Zc = box[1] + (np.arange(gz) + 0.5) * Sg
    X2, Z2 = np.meshgrid(Xc, Zc); a2, s2 = AS(X2, Z2); a2 = a2.reshape(gz, gx); s2 = s2.reshape(gz, gx); Y2 = Yat(a2)
    D2l, _ = trl.query(np.c_[X2.ravel(), Z2.ravel()]); D2l = D2l.reshape(gz, gx)
    cov = np.zeros((gz, gx), bool)
    for Pt in tris:
        a_, b_, c_ = Pt
        i0 = int((Pt[:, 0].min() - box[0]) / Sg); i1 = int((Pt[:, 0].max() - box[0]) / Sg) + 1; j0 = int((Pt[:, 2].min() - box[1]) / Sg); j1 = int((Pt[:, 2].max() - box[1]) / Sg) + 1
        i0, j0 = max(i0, 0), max(j0, 0); i1, j1 = min(i1 + 1, gx), min(j1 + 1, gz)
        if i0 >= i1 or j0 >= j1: continue
        I, J = np.meshgrid(np.arange(i0, i1), np.arange(j0, j1)); X = Xc[I]; Z = Zc[J]
        d = (b_[2] - c_[2]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[2] - c_[2])
        if abs(d) < 1e-9: continue
        l1 = ((b_[2] - c_[2]) * (X - c_[0]) + (c_[0] - b_[0]) * (Z - c_[2])) / d; l2 = ((c_[2] - a_[2]) * (X - c_[0]) + (a_[0] - c_[0]) * (Z - c_[2])) / d; l3 = 1 - l1 - l2
        y = l1 * a_[1] + l2 * b_[1] + l3 * c_[1]
        m = (l1 >= -0.01) & (l2 >= -0.01) & (l3 >= -0.01) & (np.abs(y - Y2[J, I]) < 1.6); cov[J[m], I[m]] = True
    zone = (a2 >= C["A0"]) & (a2 <= C["A1"]) & ~((a2 > C["deck_a0"]) & (a2 < C["deck_a1"])) & (s2 >= s0) & (s2 <= s1)
    # 舗装の帯（t=1）だけが覆っている所（元の面の穴）も埋める。帯は薄い板なので、下の道から見上げると黒い板が浮いて見えるが、
    # 穴埋め（道路）なら縁から地面まで壁（EdgeWall）が立つ
    rib = np.zeros((gz, gx), bool)
    for d in LJ["decks"]:
        if not d.get("t"): continue
        q = np.array(d["p"], float).reshape(-1, 3)
        if q[:, 0].max() < box[0] or q[:, 0].min() > box[2] or q[:, 2].max() < box[1] or q[:, 2].min() > box[3]: continue
        hw = np.array(d.get("w") or [d.get("hw", 2.0)] * len(q), float)
        for k in range(len(q) - 1):
            A_, B_ = q[k, [0, 2]], q[k + 1, [0, 2]]; t = B_ - A_; L2 = max(t @ t, 1e-9)
            i0 = max(0, int((min(A_[0], B_[0]) - 3 - box[0]) / Sg)); i1 = min(gx, int((max(A_[0], B_[0]) + 3 - box[0]) / Sg) + 1)
            j0 = max(0, int((min(A_[1], B_[1]) - 3 - box[1]) / Sg)); j1 = min(gz, int((max(A_[1], B_[1]) + 3 - box[1]) / Sg) + 1)
            if i0 >= i1 or j0 >= j1: continue
            PX = X2.reshape(gz, gx)[j0:j1, i0:i1] - A_[0]; PZ = Z2.reshape(gz, gx)[j0:j1, i0:i1] - A_[1]
            tt = np.clip((PX * t[0] + PZ * t[1]) / L2, 0, 1); dd = np.hypot(PX - tt * t[0], PZ - tt * t[1])
            rib[j0:j1, i0:i1] |= dd <= hw[k] + (hw[k + 1] - hw[k]) * tt - 0.1
    need = ((binary_closing(cov, np.ones((13, 13))) & (D2l <= C["FW"])) | (rib & (D2l <= C["FW"] + 1.0))) & ~cov & zone; add = {}; e = Sg / 2 + 0.03
    for j, i in zip(*np.where(need)):
        x = Xc[i]; z = Zc[j]; f = "road@" + f"{int(np.floor(x / 800))}_{int(np.floor(z / 800))}"
        q4 = [(x + dx, float(Yat(AS(x + dx, z + dz)[0])[0]) - 0.02, z + dz) for dx, dz in ((-e, -e), (e, -e), (e, e), (-e, e))]
        A, B, Cc, Dd = q4; add.setdefault(f, [])
        for v in (A, B, Cc, A, Cc, Dd): add[f] += [round(v[0], 3), round(v[1], 3), round(v[2], 3)]
    for f, v in add.items(): RF["tri"][f] = list(RF["tri"].get(f, [])) + v
    rfpack.save(DATA, RF); print("gap cells filled", int(need.sum()))

    json.dump(BJ, open(os.path.join(DATA, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    save(T, DATA)


if __name__ == "__main__":
    main()
