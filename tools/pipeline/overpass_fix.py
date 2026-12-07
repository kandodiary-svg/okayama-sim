"""v126: 平らに潰れていた高架（PLATEAU では 7m 近くまで上がる跨道橋）を、元の路面の高さへ戻す。泉田 (-560,4210) の国道30号。

症状: 国道30号は泉田の交差点を高架（OSM bridge=yes layer=1、長さ 270m、頂上 7.3m）で越えるが、橋の縦断（bridges.json の p）と
      本線 4 車線は 2.28m の平らな面になっていた。PLATEAU の高架の路面（3〜7.4m）はその上に残り、一部は「車線より高い」として消され、
      高架の下には 2.26m の穴埋めの面・舗装の帯・BridgeKit の床版が重なり、車は盛り土の中を走っていた。側道（trunk_link）は
      高架の上（本線の車線とほぼ同じ位置）を 1.3→6.9m と上り下りし、交差する道の車線も 3.6m に持ち上がっていた。
      本線の車線は高架の床から 2〜7m 横へずれ、途中で床の外へはみ出していた。
直し方（場所ごとの値は SITE に書く）:
  1. PLATEAU の道路の面（消した三角形も含む、0.5m 升）の上面・下面を作る。
  2. 橋の縦断 = 中心線の 1m 以内の上面の中央値を、端の高さを固定してなめらかにしたもの（下へ外れた点は重みを下げて繰り返す）。
  3. 本線の車線: 橋の中心線（OSM の上下線それぞれの中心）から ±1.6m へ平行に置き直し（両端 25m でもとの線へつなぐ）、高さは新しい縦断。
  4. 側道: 指定の車線・交差点の線を中心線から OFF m の地上の道へ寄せる（前後を TAPER でつなぐ）。つながる交差点の線は端だけ動かす。
  5. それ以外の範囲の車線・交差点の線: 高さを下面（地上の道。GRADE_MAX より高い所は無いものとして前後から補う）へ。
  6. 範囲の中で、消した道路・標示の三角形のうち、新しい車線の高さ（4m 以内）か橋の縦断の 0.5m 以内にあるものを戻す。
  7. 穴埋めの三角形（roadfix）は、上面・下面・近くの車線のどれの高さにも無いもの（高架の下に浮いた 2.26m の面）を外す。
  8. 舗装の帯（lift.json t=1）は、本線・側道に沿う物と高架の下の物を外し、ほかは近くの車線の高さへ。持ち上げた床（t なし）も範囲の中は外す。
  9. 路面の合わせ込み（conform.bin）は範囲の中を 0 に（車線を元の面へ戻したので不要）。
 10. 走行格子（2m）の範囲の中を、元の面と車線から作り直す（地上と高架の 2 段。上の段の表 ui/uh/uk も書き直す）。
 11. 道路のなめらかな面（road_dem.bin）の範囲の中を、地上の段 = 下面、高架の段 = 橋の縦断の上面で置き直す。
使い方: python3 overpass_fix.py <data_dir>
"""
import os, sys, json, zlib, struct
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import diags
from scipy.sparse.linalg import spsolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from lane_to_surface import raw_tris
import rail_clearance as RC
import rfpack

SITE = dict(
    name="泉田 国道30号",
    box=(-720, 4000, -430, 4420),
    bk=[20, 99],                         # 橋（bridges.json の b の番号）。最初の橋の中心線を座標の基準にする
    main={20: [(14568, -1.6), (14567, 1.6)], 99: [(30256, -1.6), (30257, 1.6)]},   # 本線の車線と、その橋の中心線からの横位置（基準の橋の向きで測る）
    chain=dict(lanes=[30259, 30260, 30261, 49769, 49770], conns=[83678, 83679, 83680], off=-7.0, a0=-35, a1=-5, b0=262, b1=292),
    attach=[46125, 74252, 79672, 79675, 67744, 71324, 71325, 84493],               # 側道につながる交差点の線（側道側の端だけ動かす）
    reach=34.0,                          # 中心線からこの距離までを範囲とする
    arange=(-30, 300),
    grade_max=2.5,
    fill_zone=(150, 230, 12, 32),        # 張り出しを消した跡（a0, a1, s0, s1）: 地上の路面の切れ目を埋める
)
S = 0.5


# ---------------------------------------------------------------- 元の面
def rasters(RT, box):
    x0, z0, x1, z1 = box; nx = int((x1 - x0) / S); nz = int((z1 - z0) / S)
    TOP = np.full((nz, nx), -np.inf); LOW = np.full((nz, nx), np.inf)
    for lay, key, k, kd, P in RT:
        if lay != "road": continue
        n = np.cross(P[1] - P[0], P[2] - P[0])
        if abs(n[1]) < 0.7 * np.linalg.norm(n) + 1e-9: continue
        i0 = int((P[:, 0].min() - x0) / S); i1 = int((P[:, 0].max() - x0) / S) + 1; j0 = int((P[:, 2].min() - z0) / S); j1 = int((P[:, 2].max() - z0) / S) + 1
        I, J = np.meshgrid(np.arange(max(i0, 0), min(i1 + 1, nx)), np.arange(max(j0, 0), min(j1 + 1, nz)))
        X = x0 + (I + 0.5) * S; Z = z0 + (J + 0.5) * S; a, b, c = P
        d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if abs(d) < 1e-9: continue
        l1 = ((b[2] - c[2]) * (X - c[0]) + (c[0] - b[0]) * (Z - c[2])) / d; l2 = ((c[2] - a[2]) * (X - c[0]) + (a[0] - c[0]) * (Z - c[2])) / d; l3 = 1 - l1 - l2
        m = (l1 >= -1e-6) & (l2 >= -1e-6) & (l3 >= -1e-6); Y = l1 * a[1] + l2 * b[1] + l3 * c[1]
        TOP[J[m], I[m]] = np.maximum(TOP[J[m], I[m]], Y[m]); LOW[J[m], I[m]] = np.minimum(LOW[J[m], I[m]], Y[m])
    return TOP, LOW


class Grid:
    def __init__(s, box, A): s.box = box; s.A = A
    def at(s, x, z, r=0.0, f=np.median):
        x0, z0 = s.box[0], s.box[1]; nz, nx = s.A.shape
        i0 = int((x - r - x0) / S); i1 = int((x + r - x0) / S); j0 = int((z - r - z0) / S); j1 = int((z + r - z0) / S)
        if i1 < 0 or j1 < 0 or i0 >= nx or j0 >= nz: return np.nan
        v = s.A[max(j0, 0):j1 + 1, max(i0, 0):i1 + 1].ravel(); v = v[np.isfinite(v)]
        return float(f(v)) if len(v) else np.nan


# ---------------------------------------------------------------- 中心線の座標（a: 沿う距離、s: 横。左右は中心線の向きで決まる）
class Frame:
    def __init__(s, P, ext=80):
        P = np.asarray(P, float); t0 = P[1] - P[0]; t0 /= np.linalg.norm(t0); t1 = P[-1] - P[-2]; t1 /= np.linalg.norm(t1)
        s.P = np.vstack([P[0] - t0 * ext, P, P[-1] + t1 * ext]); s.A = np.r_[0, np.cumsum(np.hypot(*np.diff(s.P, axis=0).T))] - ext
        s.kd = cKDTree(s.P)
    def fwd(s, x, z):
        q = np.array([x, z]); _, j = s.kd.query(q); best = None
        for jj in (j - 1, j):
            if jj < 0 or jj >= len(s.P) - 1: continue
            a = s.P[jj]; t = s.P[jj + 1] - a; L = np.linalg.norm(t); t = t / L; u = (q - a) @ t; uc = np.clip(u, 0, L)
            dd = np.hypot(*(q - a - t * uc)); sv = t[0] * (q - a)[1] - t[1] * (q - a)[0]
            if best is None or dd < best[0]: best = (dd, s.A[jj] + u, sv)
        return best[1], best[2]
    def inv(s, a, sv):
        j = int(np.clip(np.searchsorted(s.A, a) - 1, 0, len(s.P) - 2)); t = s.P[j + 1] - s.P[j]; L = np.linalg.norm(t); t = t / L
        c = s.P[j] + t * (a - s.A[j]); return c + np.array([-t[1], t[0]]) * sv


def smooth(y, w, lam, fix):
    n = len(y); D2 = diags([1, -2, 1], [0, 1, 2], shape=(n - 2, n)); W = w.copy(); b = W * y
    for i, v in fix: W[i] = 1e6; b[i] = 1e6 * v
    return spsolve((diags(W) + lam * (D2.T @ D2)).tocsc(), b)


def arclen(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]


def main():
    DATA = sys.argv[1]; C = SITE; box = C["box"]
    T = load(DATA); BJ = json.load(open(os.path.join(DATA, "bridges.json"))); LJ = json.load(open(os.path.join(DATA, "lift.json")))
    RT, CL = raw_tris(DATA, box); TOPa, LOWa = rasters(RT, box); TOP = Grid(box, TOPa); LOW = Grid(box, LOWa)
    BK = {i: np.array(BJ["b"][i]["p"], float).reshape(-1, 3) for i in C["bk"]}
    F = Frame(BK[C["bk"][0]][:, [0, 2]])

    # 2. 橋の縦断
    newprof = {}
    for i, P in BK.items():
        y0 = P[:, 1].copy(); top = np.array([TOP.at(x, z, 1.0) for x, _, z in P])
        ok = np.isfinite(top); top = np.where(ok, top, np.interp(np.arange(len(P)), np.where(ok)[0], top[ok]))
        w = np.ones(len(P)); fix = [(0, y0[0]), (len(P) - 1, y0[-1])]
        for it in range(4):
            y = smooth(top, w, 30.0, fix); w = np.where(top < y - 0.25, 0.05, 1.0)
        newprof[i] = (P.copy(), y)
        print("bridge %d: profile %.2f..%.2f -> %.2f..%.2f (max resid %.2f)" % (i, y0.min(), y0.max(), y.min(), y.max(), float(np.max(np.abs(top - y)[w > 0.5]))))
    Fb = {i: Frame(P[:, [0, 2]]) for i, (P, _) in newprof.items()}
    # 2b. 床の半幅（左 wl が正の側）: 中心線から横へ、上面が縦断の 0.5m 以内で続く所まで。隣の橋の側は中心線どうしの中間（+0.25m）まで。
    #     どこでも、高い所の幅の中央値＋0.4m を超えない（両端の低い所で地上の道まで、途中の張り出しまで広げない）
    for i, (P, y) in newprof.items():
        b = BJ["b"][i]; Q = P[:, [0, 2]]; t = np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; nrm = np.c_[-t[:, 1], t[:, 0]]
        others = [Fb[o] for o in newprof if o != i]; W = {1: [], -1: []}; G = np.array(b["g"]) / 100
        for k in range(len(P)):
            for sg in (1, -1):
                cap = 14.0
                for Fo in others:
                    for dd in np.arange(0.5, 14.0, 0.5):
                        q = Q[k] + nrm[k] * sg * dd; ao, so = Fo.fwd(*q)
                        if abs(so) < dd - 0.01 and abs(so) < 0.6: cap = min(cap, dd / 2 + 0.25); break
                e = 0.0
                for dd in np.arange(0.25, cap + 0.01, 0.25):
                    q = Q[k] + nrm[k] * sg * dd; v = TOP.at(q[0], q[1])
                    if not (v == v) or abs(v - y[k]) > 0.5: break
                    e = dd
                W[sg].append(min(e, cap))
        for sg, key in ((1, "wl"), (-1, "wr")):
            w = np.array(W[sg]); hi = (y - G) > 2.0
            if hi.sum() > 5:
                capo = np.median(w[hi]) + 0.4; w = np.minimum(w, capo)   # 床の脇に張り出した PLATEAU の面（泉田の北西の張り出し）までは広げない
            w = np.maximum(w, 1.0)
            w = np.convolve(np.pad(w, 2, mode="edge"), np.ones(5) / 5, "valid")
            print("bridge %d %s: %.1f..%.1f m (was %.1f..%.1f)" % (i, key, w.min(), w.max(), min(b[key]) / 100, max(b[key]) / 100))
            b[key] = [int(round(v * 100)) for v in w]
    def prof(i, x, z):
        P, y = newprof[i]; a, _ = Fb[i].fwd(x, z); A = Fb[i].A[1:-1]
        return np.interp(a, A, y), np.interp(a, A, P[:, 1]), a, A[-1]

    ON = []   # 古い→新しい（x, y_old, z, y_new, 横の移動の大きさ）
    moved = set()
    # 3. 本線
    for bi, lst in C["main"].items():
        # この橋の中心線の、基準の座標での横位置（a ごと）
        P = BK[bi]; fa = np.array([F.fwd(x, z) for x, _, z in P])
        o = np.argsort(fa[:, 0]); ca = fa[o, 0]; cs = fa[o, 1]
        for li, off in lst:
            e = T["lanes"][li]; p = e["p"]; old = p.copy(); s_ = arclen(p); L = s_[-1]
            w = np.clip(np.minimum(s_, L - s_) / 25.0, 0, 1); w = w * w * (3 - 2 * w)
            for k in range(len(p)):
                a, sv = F.fwd(p[k, 0], p[k, 2]); tgt = np.interp(a, ca, cs) + off
                nx_, nz_ = F.inv(a, sv + w[k] * (tgt - sv)); p[k, 0] = nx_; p[k, 2] = nz_
                yn, yo, ab, aL = prof(bi, nx_, nz_)
                if 0 <= ab <= aL: p[k, 1] = yn + np.clip(old[k, 1] - yo, -0.15, 0.15)
            moved.add(("L", li)); ON.append(np.c_[old, p[:, 1], np.hypot(p[:, 0] - old[:, 0], p[:, 2] - old[:, 2])])
            print("main lane %d: max shift %.1f m, y %.2f..%.2f" % (li, ON[-1][:, 4].max(), p[:, 1].min(), p[:, 1].max()))

    # 4. 側道
    ch = C["chain"]
    def chain_w(a): return np.clip((a - ch["a0"]) / (ch["a1"] - ch["a0"]), 0, 1) * np.clip((ch["b1"] - a) / (ch["b1"] - ch["b0"]), 0, 1)
    ends = []
    for kind, ids in (("L", ch["lanes"]), ("C", ch["conns"])):
        for li in ids:
            e = (T["lanes"] if kind == "L" else T["conns"])[li]; p = e["p"]; old = p.copy()
            for k in range(len(p)):
                a, sv = F.fwd(p[k, 0], p[k, 2]); w = chain_w(a); p[k, 0], p[k, 2] = F.inv(a, sv + w * (ch["off"] - sv))
            moved.add((kind, li)); ends += [(old[0], p[0]), (old[-1], p[-1])]
    # 5'. 側道につながる線: 側道側の端の移動を、線に沿って 0 へ
    for ci in C["attach"]:
        p = T["conns"][ci]["p"]; s_ = arclen(p); L = s_[-1]
        for oe, ne in ends:
            for end, wv in ((0, 1 - s_ / L), (-1, s_ / L)):
                if np.hypot(*(p[end, [0, 2]] - oe[[0, 2]])) < 0.3:
                    d = ne[[0, 2]] - oe[[0, 2]]; wv = wv * wv * (3 - 2 * wv); p[:, 0] += wv * d[0]; p[:, 2] += wv * d[1]

    # 5. 範囲の中の、本線以外の線の高さを地上の道へ
    def deck_y(x, z):
        best = np.nan
        for i in newprof:
            P, y = newprof[i]; a, sv = Fb[i].fwd(x, z); A = Fb[i].A[1:-1]
            b = BJ["b"][i]; k = int(np.clip(np.searchsorted(A, a), 0, len(A) - 1))
            if 0 <= a <= A[-1] and -b["wl"][k] / 100 - 0.5 <= sv <= b["wr"][k] / 100 + 0.5: best = np.interp(a, A, y)
        return best

    def in_site(x, z):
        a, sv = F.fwd(x, z); return C["arange"][0] <= a <= C["arange"][1] and abs(sv - 4.4) <= C["reach"]
    AP0 = np.vstack([e["p"] for LL in (T["lanes"], T["conns"]) for e in LL if e["p"][:, 0].max() > box[0] and e["p"][:, 0].min() < box[2] and e["p"][:, 2].max() > box[1] and e["p"][:, 2].min() < box[3]])
    akd0 = cKDTree(AP0[:, [0, 2]])
    nch = 0
    for kind, LL in (("L", T["lanes"]), ("C", T["conns"])):
        for li, e in enumerate(LL):
            if kind == "L" and any(li == m for lst in C["main"].values() for m, _ in lst): continue
            p = e["p"]
            if p[:, 0].max() < box[0] or p[:, 0].min() > box[2] or p[:, 2].max() < box[1] or p[:, 2].min() > box[3]: continue
            ins = np.array([in_site(x, z) for x, _, z in p])
            if not ins.any(): continue
            old = p.copy(); y0 = p[:, 1].copy(); s_ = arclen(p)
            lo = np.array([LOW.at(x, z, 0.5, np.min) for x, _, z in p]); lo[(lo > C["grade_max"]) | ~ins] = np.nan
            dkp = np.array([deck_y(x, z) for x, _, z in p]); lo[np.isfinite(dkp) & (np.abs(lo - dkp) < 0.3) & (dkp > 1.9)] = np.nan   # 高架の床（坂の下の方）を地上の道と取り違えない
            ok = np.isfinite(lo)
            if ok.sum() == 0:
                # 高架の真下で元の路面が無い短い線（交差する道のくぐる所）は、両端につながる地上の線の高さ
                ev = []
                for end in (0, -1):
                    ii = akd0.query_ball_point(p[end, [0, 2]], 0.5); hv = AP0[ii, 1] if ii else np.zeros(0); hv = hv[hv <= C["grade_max"]]
                    ev.append(np.median(hv) if len(hv) else np.nan)
                if not np.isfinite(ev).any(): continue
                ev = np.where(np.isfinite(ev), ev, np.nanmean(ev)); lo = ev[0] + (ev[1] - ev[0]) * s_ / max(s_[-1], 1e-6); ok = ins.copy()
            if ok.sum() < len(p):
                lo = np.interp(s_, s_[ok], lo[ok]) if ok.sum() > 1 else np.full(len(p), lo[ok][0])
            if len(p) >= 7: lo = np.convolve(np.pad(lo, 3, mode="edge"), np.ones(7) / 7, "valid")
            # 範囲の外の点は元のまま、範囲の端は 10m でつなぐ
            d_out = np.full(len(p), 1e9)
            for k in np.where(~ins)[0]: d_out = np.minimum(d_out, np.abs(s_ - s_[k]))
            w = np.clip(d_out / 10.0, 0, 1)
            bad = np.abs(lo - y0) > 0.15
            if not (bad & (w > 0)).any() and (kind, li) not in moved: continue
            p[:, 1] = y0 + w * (lo - y0)
            if np.abs(p[:, 1] - y0).max() > 0.02 or (kind, li) in moved:
                ON.append(np.c_[old, p[:, 1], np.hypot(p[:, 0] - old[:, 0], p[:, 2] - old[:, 2])]); nch += 1
                if np.abs(p[:, 1] - y0).max() > 0.5 or (kind, li) in moved: print("%s%d: y %.2f..%.2f -> %.2f..%.2f" % (kind, li, y0.min(), y0.max(), p[:, 1].min(), p[:, 1].max()))
    print("lines lowered to grade", nch)
    ON = np.vstack(ON); NEW = np.c_[ON[:, 0] * 0, ON[:, 3], ON[:, 0] * 0]
    # 新しい位置の点の表（車線・交差点の線すべて、範囲の近く）
    AP = np.vstack([e["p"] for LL in (T["lanes"], T["conns"]) for e in LL if e["p"][:, 0].max() > box[0] and e["p"][:, 0].min() < box[2] and e["p"][:, 2].max() > box[1] and e["p"][:, 2].min() < box[3]])
    AP = AP[(AP[:, 0] > box[0]) & (AP[:, 0] < box[2]) & (AP[:, 2] > box[1]) & (AP[:, 2] < box[3])]
    akd = cKDTree(AP[:, [0, 2]])
    def lane_levels(x, z, r):
        idx = akd.query_ball_point([x, z], r); return AP[idx, 1] if idx else np.zeros(0)
    # 6. 消した三角形を戻す
    # 6'. 高架の床の上の標示: PLATEAU は下の交差点の横断歩道・停止線・曲がる線を床の上にも写している。床の上（地面より 1.5m 以上高い所）では、
    #     幅 0.3m 以上の物と、床の向きから 10 度を超えて傾いた線を消す（車線の境の線だけ残す）
    def deck_dir(x, z):
        for i in newprof:
            P_, y_ = newprof[i]; a, sv = Fb[i].fwd(x, z); A_ = Fb[i].A[1:-1]; b = BJ["b"][i]; k = int(np.clip(np.searchsorted(A_, a), 1, len(A_) - 1))
            if 0 <= a <= A_[-1] and -b["wr"][k] / 100 - 0.3 <= sv <= b["wl"][k] / 100 + 0.3:
                g = b["g"][k] / 100; yy = np.interp(a, A_, y_)
                if yy - g > 1.5: t = P_[k, [0, 2]] - P_[k - 1, [0, 2]]; return yy, t / np.linalg.norm(t)
        return None
    nmk = 0; deck_marks = set()
    for lay, key, k, killed, P in RT:
        if lay != "mark": continue
        cx, cy, cz = P.mean(0); dd = deck_dir(cx, cz)
        if dd is None or abs(dd[0] - cy) > 0.6: continue
        deck_marks.add((key, k))
        e = [P[(q + 1) % 3] - P[q] for q in range(3)]; L = [np.hypot(v[0], v[2]) for v in e]; q = int(np.argmax(L))
        area = np.linalg.norm(np.cross(P[1] - P[0], P[2] - P[0])) / 2; wid = 2 * area / max(L[q], 1e-6)
        ang = min(np.degrees(np.arccos(min(1, abs(e[r][0] * dd[1][0] + e[r][2] * dd[1][1]) / max(L[r], 1e-6)))) for r in range(3) if L[r] >= 0.6 * L[q])   # 細い長方形の半分は長い辺が対角線
        bad = wid >= 0.3 or (L[q] >= 0.3 and ang > 10)
        if bad and not killed: CL["chunks"].setdefault(key, []).append(k); nmk += 1
        if bad: deck_marks.discard((key, k)); deck_marks.add(("bad", key, k))
    print("deck marks killed", nmk)
    # 6''. 床の外に張り出した PLATEAU の橋の切れ端（北西の側道の上の 4〜6.8m の張り出し・床の縁の下に垂れた三角形）を消す。
    #      床の縁の外 0.3〜20m で、地面に届かない（いちばん低い頂点が地面＋0.8m より上）・中心が地面＋1.5m より上の物と、
    #      縁の外 0.3m より先で地面＋2m より高くまである橋・高欄の面（張り出しを支える壁・箱）
    RB, _ = raw_tris(DATA, box, layers=("bridge", "brail", "road", "mark")); nfl = 0
    def outside_deck(x, z):
        best = None
        for i in newprof:
            P_, y_ = newprof[i]; a, sv = Fb[i].fwd(x, z); A_ = Fb[i].A[1:-1]; b = BJ["b"][i]; k = int(np.clip(np.searchsorted(A_, a), 0, len(A_) - 1))
            if not (5 <= a <= A_[-1] - 5): continue
            g = b["g"][k] / 100; o = max(sv - b["wl"][k] / 100, -b["wr"][k] / 100 - sv)
            if o <= 0.3: return None
            if best is None or o < best[0]: best = (o, g)
        return best
    for lay, key, k, killed, P in RB:
        if killed: continue
        cx, cy, cz = P.mean(0); od = outside_deck(cx, cz)
        if od is None or od[0] > 20: continue
        if (P[:, 1].min() > od[1] + 0.8 and cy > od[1] + 1.5) or (lay in ("bridge", "brail") and od[0] > 0.3 and P[:, 1].max() > od[1] + 2.0):   # 張り出しを支える壁も
            CL["chunks"].setdefault(key, []).append(k); nfl += 1
    print("overhang pieces killed", nfl)
    un = 0
    for lay, key, k, killed, P in RT:
        if not killed or ("bad", key, k) in deck_marks: continue
        cx, cy, cz = P.mean(0)
        if not in_site(cx, cz): continue
        n = np.cross(P[1] - P[0], P[2] - P[0])
        if abs(n[1]) < 0.9 * np.linalg.norm(n) + 1e-9 or np.ptp(P[:, 1]) > 0.8: continue
        lv = lane_levels(cx, cz, 4.0); dk = deck_y(cx, cz)
        if (len(lv) and np.min(np.abs(lv - cy)) < 0.35) or (dk == dk and abs(dk - cy) < 0.5):
            CL["chunks"][key] = [v for v in CL["chunks"][key] if v != k]; un += 1
    print("unkilled", un)

    # 7. 穴埋めの三角形
    RF = rfpack.load(DATA); nrm = 0
    for f, arr in list(RF["tri"].items()):
        q = np.asarray(arr, float).reshape(-1, 3, 3)
        if not len(q): continue
        c = q.mean(1)
        if c[:, 0].max() < box[0] or c[:, 0].min() > box[2] or c[:, 2].max() < box[1] or c[:, 2].min() > box[3]: continue
        keep = np.ones(len(q), bool)
        for t in range(len(q)):
            x, y, z = c[t]
            if not (box[0] < x < box[2] and box[1] < z < box[3]) or not in_site(x, z): continue
            ok = False
            for v in (TOP.at(x, z, 0.5, np.max), LOW.at(x, z, 0.5, np.min)):
                if v == v and abs(v - y) < 0.3: ok = True
            lv = lane_levels(x, z, 3.0)
            if len(lv) and np.min(np.abs(lv - y)) < 0.3: ok = True
            dk = deck_y(x, z)
            if dk == dk and abs(dk - y) < 0.4: ok = True
            if not ok: keep[t] = False
        if not keep.all(): RF["tri"][f] = np.round(q[keep].reshape(-1), 3).tolist(); nrm += int((~keep).sum())
    # 7'. 張り出しの壁・柱が立っていた所の、地上の路面の細い切れ目・くさび形のすき間（地面が白く見える）を、まわりの路面の 2cm 下の埋め物でふさぐ
    from scipy.ndimage import binary_closing, label
    a0, a1, s0, s1 = C["fill_zone"]; fb = [1e9, 1e9, -1e9, -1e9]
    for a in (a0, a1):
        for sv in (s0, s1):
            q = F.inv(a, sv); fb = [min(fb[0], q[0]), min(fb[1], q[1]), max(fb[2], q[0]), max(fb[3], q[1])]
    fb = [fb[0] - 3, fb[1] - 3, fb[2] + 3, fb[3] + 3]; Sg = 0.25
    gx = int((fb[2] - fb[0]) / Sg); gz = int((fb[3] - fb[1]) / Sg); Hg = np.full((gz, gx), np.nan)
    for lay, key, k, killed, P in RT:
        if lay != "road" or k in set(CL["chunks"].get(key, [])) or P[:, 1].max() > C["grade_max"]: continue
        cx, cz = P[:, 0].mean(), P[:, 2].mean()
        if cx < fb[0] - 5 or cx > fb[2] + 5 or cz < fb[1] - 5 or cz > fb[3] + 5: continue
        i0 = int((P[:, 0].min() - fb[0]) / Sg); i1 = int((P[:, 0].max() - fb[0]) / Sg) + 1; j0 = int((P[:, 2].min() - fb[1]) / Sg); j1 = int((P[:, 2].max() - fb[1]) / Sg) + 1
        I, J = np.meshgrid(np.arange(max(i0, 0), min(i1 + 1, gx)), np.arange(max(j0, 0), min(j1 + 1, gz)))
        X = fb[0] + (I + 0.5) * Sg; Z = fb[1] + (J + 0.5) * Sg; a_, b_, c_ = P
        d = (b_[2] - c_[2]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[2] - c_[2])
        if abs(d) < 1e-9: continue
        l1 = ((b_[2] - c_[2]) * (X - c_[0]) + (c_[0] - b_[0]) * (Z - c_[2])) / d; l2 = ((c_[2] - a_[2]) * (X - c_[0]) + (a_[0] - c_[0]) * (Z - c_[2])) / d; l3 = 1 - l1 - l2
        m = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02); Hg[J[m], I[m]] = (l1 * a_[1] + l2 * b_[1] + l3 * c_[1])[m]
    cov = np.isfinite(Hg); gap = binary_closing(cov, np.ones((11, 11))) & ~cov
    lab, nl = label(gap); add = []; ncell = 0
    for c in range(1, nl + 1):
        J, I = np.where(lab == c)
        if len(J) * Sg * Sg > 15: continue
        for j, i in zip(J, I):
            x = fb[0] + (i + 0.5) * Sg; z = fb[1] + (j + 0.5) * Sg; a, sv = F.fwd(x, z)
            if not (a0 <= a <= a1 and s0 <= sv <= s1): continue
            nb = Hg[max(j - 4, 0):j + 5, max(i - 4, 0):i + 5]; nb = nb[np.isfinite(nb)]
            if not len(nb): continue
            y = float(np.median(nb)) - 0.02; e = Sg / 2 + 0.03; ncell += 1
            add += [x - e, y, z - e, x + e, y, z - e, x + e, y, z + e, x - e, y, z - e, x + e, y, z + e, x - e, y, z + e]
    # 髪の毛ほどの割れ目（三角形の縁どうしのすき間）: 片側にしか三角形の無い辺から外へ 0.4m の帯。外 0.45m に路面がある辺だけ（本当の道の縁は伸ばさない）
    from collections import Counter
    def rk(v): return (round(v[0], 2), round(v[2], 2))
    EC = Counter(); TL = []
    for lay, key, k, killed, P in RT:
        if lay != "road" or k in set(CL["chunks"].get(key, [])) or P[:, 1].max() > C["grade_max"]: continue
        c = P.mean(0)
        if not (fb[0] < c[0] < fb[2] and fb[1] < c[2] < fb[3]): continue
        TL.append(P)
        for q in range(3): EC[tuple(sorted((rk(P[q]), rk(P[(q + 1) % 3]))))] += 1
    nh = 0
    for P in TL:
        c = P.mean(0)
        for q in range(3):
            A_, B_ = P[q], P[(q + 1) % 3]
            if EC[tuple(sorted((rk(A_), rk(B_))))] != 1: continue
            d = B_[[0, 2]] - A_[[0, 2]]; L = np.hypot(*d)
            if L < 0.05: continue
            nrm2 = np.array([-d[1], d[0]]) / L
            if nrm2 @ (c[[0, 2]] - A_[[0, 2]]) > 0: nrm2 = -nrm2
            mid = (A_[[0, 2]] + B_[[0, 2]]) / 2; a, sv = F.fwd(*mid)
            if not (a0 <= a <= a1 and s0 <= sv <= s1): continue
            ok = 0
            for f in (0.15, 0.5, 0.85):
                pq = A_[[0, 2]] + d * f + nrm2 * 0.45; ii = int((pq[0] - fb[0]) / Sg); jj = int((pq[1] - fb[1]) / Sg)
                if 0 <= ii < gx and 0 <= jj < gz and np.isfinite(Hg[jj, ii]) and abs(Hg[jj, ii] - (A_[1] + B_[1]) / 2) < 0.25: ok += 1
            if ok < 2: continue
            o = nrm2 * 0.4; A2 = A_[[0, 2]] + o; B2 = B_[[0, 2]] + o; ya = A_[1] - 0.02; yb = B_[1] - 0.02
            add += [A_[0], ya, A_[2], B_[0], yb, B_[2], B2[0], yb, B2[1], A_[0], ya, A_[2], B2[0], yb, B2[1], A2[0], ya, A2[1]]; nh += 1
    print("hairline edges filled", nh)
    if add:
        key = "road@%d_%d" % (int(np.floor(fb[0] / 800)), int(np.floor(fb[1] / 800)))
        RF["tri"][key] = list(np.asarray(RF["tri"].get(key, []), float)) + [round(v, 3) for v in add]
    print("slit cells filled", ncell)
    rfpack.save(DATA, RF); print("roadfix tris removed", nrm)

    # 8. 舗装の帯
    mv = [ON[:, [0, 2]][ON[:, 4] > 0.5]]; mkd = cKDTree(np.vstack(mv)) if len(mv[0]) else None
    decks = []; ndrop = nsync = 0
    for d in LJ["decks"]:
        q = np.array(d["p"]).reshape(-1, 3)
        ins = np.array([box[0] < x < box[2] and box[1] < z < box[3] and in_site(x, z) for x, _, z in q])
        if ins.mean() < 0.5: decks.append(d); continue
        if not d.get("t"): ndrop += 1; continue
        if mkd is not None and (mkd.query(q[:, [0, 2]])[0] < 2.0).mean() > 0.3: ndrop += 1; continue
        dk = np.array([deck_y(x, z) for x, _, z in q])
        if np.isfinite(dk).mean() > 0.3 and (np.abs(dk - q[:, 1]) > 0.5).any(): ndrop += 1; continue
        ok = True
        for k in range(len(q)):
            lv = lane_levels(q[k, 0], q[k, 2], 1.5)
            if not len(lv): ok = False; break
            q[k, 1] = lv[np.argmin(np.abs(lv - q[k, 1]))]
        if not ok: ndrop += 1; continue
        d["p"] = [round(float(v), 2) for v in q.ravel()]; decks.append(d); nsync += 1
    LJ["decks"] = decks; print("ribbons dropped", ndrop, "synced", nsync)

    # 9. 路面の合わせ込み
    cp = os.path.join(DATA, "conform.bin"); raw = zlib.decompress(open(cp, "rb").read()); n, m = struct.unpack("<ii", raw[:8]); o = 8
    keys = np.frombuffer(raw, "<i4", n, o).copy(); o += 4 * n
    lv_ = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    dl = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    cnt = np.frombuffer(raw, "u1", n, o).copy(); o += n
    wv = np.frombuffer(raw, "u1", m, o).copy(); off = np.r_[0, np.cumsum(cnt.astype(np.int64))]
    kz = keys.astype(np.int64) // 32768 - 16384; kx = keys.astype(np.int64) % 32768 - 16384; nce = 0
    for k in np.where((kx >= box[0]) & (kx <= box[2]) & (kz >= box[1]) & (kz <= box[3]))[0]:
        if not in_site(kx[k] + 0.5, kz[k] + 0.5): continue
        for e in range(off[k], off[k + 1]):
            if dl[e]: dl[e] = 0; nce += 1
    open(cp, "wb").write(zlib.compress(struct.pack("<ii", n, m) + keys.astype("<i4").tobytes() + lv_.astype("<i2").tobytes() + dl.astype("<i2").tobytes() + cnt.astype("u1").tobytes() + wv.astype("u1").tobytes(), 9))
    print("conform entries cleared", nce)

    # 10. 走行格子
    RC.DATA = DATA; RC.OUT = DATA; D = RC.load_drive(); s_ = D["s"]; H = D["H"]; K = D["K"]; nx = s_["nx"]
    up = {int(c): [int(h), int(k)] for c, h, k in zip(D["ui"], D["uh"], D["uk"])}
    i0 = int((box[0] - s_["x0"]) / s_["step"]); i1 = int((box[2] - s_["x0"]) / s_["step"]); j0 = int((box[1] - s_["z0"]) / s_["step"]); j1 = int((box[3] - s_["z0"]) / s_["step"])
    ndc = 0
    for j in range(j0, j1 + 1):
        for i in range(i0, i1 + 1):
            x = s_["x0"] + (i + 0.5) * s_["step"]; z = s_["z0"] + (j + 0.5) * s_["step"]
            if not in_site(x, z): continue
            if K[j, i] not in (1, 2):
                # 道でない升の上の段（消した張り出しの高さ 5.7m など）は、車線か橋の床がその高さに無ければ外す
                kk = j * nx + i
                if kk in up:
                    lv = lane_levels(x, z, 2.0); dk = deck_y(x, z); hu = up[kk][0] / 100
                    if not ((len(lv) and np.min(np.abs(lv - hu)) < 0.6) or (dk == dk and abs(dk - hu) < 0.6)): del up[kk]; ndc += 1
                gnd = float(RC.ground_at(D, x, z))
                if H[j, i] / 100 > gnd + 1.5 and not (deck_y(x, z) == deck_y(x, z)): H[j, i] = int(round(gnd * 100)); ndc += 1   # 消した張り出しの高さのまま
                continue
            lv = list(lane_levels(x, z, 2.0)); dk = deck_y(x, z)
            if dk == dk: lv.append(dk)
            lo = LOW.at(x, z, 0.75, np.min); tp = TOP.at(x, z, 0.75, np.max)
            if lo == lo and lo <= C["grade_max"]: lv.append(lo)
            if tp == tp and dk == dk and abs(tp - dk) < 0.6: lv.append(tp)
            if not lv:
                gnd = float(RC.ground_at(D, x, z))
                if H[j, i] / 100 > gnd + 1.5: lv = [gnd]   # 消した張り出し・床の外の高い面の高さのまま
                else: continue
            lv = np.sort(np.array(lv)); base = lv[0]; top = lv[-1]
            hb = int(round(np.median(lv[lv < base + 1.0]) * 100)); kk = j * nx + i
            if top > base + 2.0:
                ht = int(round(np.median(lv[lv > top - 1.0]) * 100)); up[kk] = [ht, 1]
            elif kk in up: del up[kk]
            if H[j, i] != hb or True: H[j, i] = hb; ndc += 1
    ui = np.array(sorted(up), np.int32); uh = np.array([up[k][0] for k in ui], np.int16); uk = np.array([up[k][1] for k in ui], np.uint8)
    raw = bytearray(D["raw"]); o = D["o"]; c = s_["up"]; tail = bytes(raw[o + 7 * c:])
    E = D["H"] - D["pred"]; assert np.abs(E).max() < 32768; u = E.astype(np.int16).view(np.uint16).ravel(); N = D["n"]
    raw[:N] = (u & 255).astype(np.uint8).tobytes(); raw[N:2 * N] = (u >> 8).astype(np.uint8).tobytes()
    raw = bytes(raw[:o]) + ui.tobytes() + uh.tobytes() + uk.tobytes() + tail
    open(os.path.join(DATA, "geo_drive.txt"), "w").write(__import__("base64").b64encode(zlib.compress(raw, 9)).decode())
    print("drive cells rebuilt", ndc, "up levels", c, "->", len(ui))

    # 11. 道路のなめらかな面
    dp = os.path.join(DATA, "road_dem.bin"); rawd = zlib.decompress(open(dp, "rb").read()); nl = struct.unpack("<i", rawd[:4])[0]; o = 4; layers = []
    for l in range(nl):
        lx0, lz0, lnx, lnz, st = struct.unpack("<5i", rawd[o:o + 20]); o += 20; nn = lnx * lnz
        Dd = np.frombuffer(rawd, "<i2", nn, o).reshape(lnz, lnx).astype(np.int32); o += 2 * nn
        Hh = np.cumsum(Dd, axis=1); V = np.unpackbits(np.frombuffer(rawd, np.uint8, (nn + 7) // 8, o))[:nn].reshape(lnz, lnx).astype(bool); o += (nn + 7) // 8
        layers.append([lx0, lz0, lnx, lnz, st, Hh, V])
    nset = [0] * nl
    for li_, (lx0, lz0, lnx, lnz, st, Hh, V) in enumerate(layers):
        for j in range(lnz):
            z = lz0 + j * st
            if z < box[1] or z > box[3]: continue
            for i in range(lnx):
                x = lx0 + i * st
                if x < box[0] or x > box[2] or not in_site(x, z): continue
                if not V[j, i]: continue
                h = Hh[j, i] / 100; dk = deck_y(x, z); lo = LOW.at(x, z, 1.0, np.median)
                # 置き直し: 地上の段は地上の道の高さ、高架の縦断の近く（2m 以内）は縦断、どちらでもない所は使わない
                if dk == dk and abs(h - dk) < 2.0: Hh[j, i] = int(round(dk * 100))
                elif lo == lo and lo <= C["grade_max"] and abs(h - lo) < 0.3: pass   # 地上の段で既に合っている所はそのまま（縁石の段の高さを変えない）
                elif lo == lo and lo <= C["grade_max"] and abs(h - lo) < 1.2: Hh[j, i] = int(round(lo * 100))
                else: V[j, i] = False
                nset[li_] += 1
    out = [struct.pack("<i", nl)]
    for lx0, lz0, lnx, lnz, st, Hh, V in layers:
        fill = Hh.copy()
        for r in range(lnz):
            mm = V[r]
            if not mm.any(): continue
            idx = np.where(mm, np.arange(lnx), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(mm); fill[r] = fill[r][idx]
        out.append(struct.pack("<5i", lx0, lz0, lnx, lnz, st) + np.diff(fill, axis=1, prepend=0).astype("<i2").tobytes() + np.packbits(V.ravel()).tobytes())
    open(dp, "wb").write(zlib.compress(b"".join(out), 9)); print("road_dem points revisited", nset)

    # 橋の縦断を書く
    for i, (P, y) in newprof.items():
        P = P.copy(); P[:, 1] = np.round(y, 2); BJ["b"][i]["p"] = [round(float(v), 2) for v in P.ravel()]
    json.dump(BJ, open(os.path.join(DATA, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    save(T, DATA)
    sc = json.load(open(os.path.join(DATA, "scene.json")))
    sc["drive"]["up"] = int(len(ui))
    sf = sc["files"].get("drive")
    if sf: sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt"))
    json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
