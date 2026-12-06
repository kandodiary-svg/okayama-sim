"""v113: 踏切（道路と線路が同じ高さで交わる所）を平らにする。

症状: 踏切で道路が線路を「乗り越える」ように盛り上がり、縁に擁壁と高欄まで立っていた（v102 rail_clearance.py が
      レール面の方が高い踏切で道路をレール面まで持ち上げた）。白線も一緒に山なりに折れていた。逆に、線路の方が道路より
      2m 以上高く浮いて、道路の上を高架の箱が横切っている踏切もあった（吉備線）。踏切の砂利・枕木が路面から突き出ていた。
直し方: 道路の高さを正とする（PLATEAU の道路の面の方が確か。現実の踏切ではレール面＝路面）。
  1. 踏切を見つける: 車線・交差点の中の線が線路の 2.5m 以内を通り、高さの差が 2.5m 未満の所。OSM の範囲の中では
     OSM の railway=level_crossing が 15m 以内にある所だけ（これより低い跨線橋・ガードは
     車が通れないので無い。OSM の railway=level_crossing の点と合うことを確かめた）。線ごと・レールの点 15 個（30m）ごとにまとめる。
  2. 踏切の路面の高さ H（= レール面の目標 T。道路は持ち上げない）: 踏切を通る車線の、前後 40m の点の高さを結んだ直線の、踏切の所の値（盛り上がりを除いた道の高さ）。
  3. 車線: 踏切を通る車線は前後 40m を直線（＋H への小さな寄せ）にする。持ち上げた升（lift.json の踏切の分）の中の
     他の車線は持ち上げ量 D を引いて戻す。交差点の中の線は両端の車線の高さを結ぶ。
  4. 線路: 踏切でレール面を H にする。前後へ cos でなめらかに戻す（長さ max(30m, 差/0.8%)）。踏切の所は高架の印 el を外し、
     jr.json の線に xg（踏切の範囲のレールの点の番号 [i0, i1]。線路の中心線が通る路面・歩道の幅）を書く（画面側は砂利・枕木の
     代わりに踏切板とレール・溝を描く）。
     ホームの高さ・橋脚も同じだけ動かす。
  5. lift.json: 踏切の持ち上げの升（踏切を含み、上げ量 1.5m 以下）を消す（擁壁・高欄が立たない）。走行格子は D を戻してから
     drive_fit.py をかける。バスの経路は近い車線の高さへ。
使い方: python3 tools/pipeline/level_crossing.py <data>   → この後 drive_fit.py <data>、conform.py <data>
"""
import json, os, sys, math, collections, tarfile, io
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
import rail_clearance as RC

DATA = sys.argv[1]
RC.DATA = DATA
R_LANE = 40.0; NEAR = 2.5; DYMAX = 2.5; RAIL_G = 0.008
HERE = os.path.dirname(os.path.abspath(__file__))


def osm_lc():
    tf = tarfile.open(os.path.join(HERE, "../osm/osm_v30_fetch.tar.xz"))
    J = json.load(tf.extractfile("osm_cur.json"))
    return np.array([[(e["lon"] - 133.91968) * 91545, (34.66551 - e["lat"]) * 110540] for e in J["elements"]
                     if e["type"] == "node" and e.get("tags", {}).get("railway") == "level_crossing"])


def arclen(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]


def app_smooth(P):
    """v113e: 画面（JR.init の smoothLine, [4, 6]）と同じガウス窓でならした線路の点。lcrail の高さを画面のレール面とそろえる
    （ならす前の点の高さだと、凸の坂の踏切で画面のレールが数 cm 低くなり、路面に踏切板・レールが隠れていた。山陽線 (1058,-1433)）"""
    P = np.asarray(P, float); n = len(P); out = np.empty_like(P)
    out[:, 1] = P[:, 1]   # 高さは踏切の前後では画面でもならさない（JR.init）
    for c in (0, 2):
        sd = 4.0; hw = int(math.ceil(sd * 3)); ker = np.exp(-0.5 * (np.arange(hw + 1) / sd) ** 2)
        for i in range(n):
            m = min(hw, i, n - 1 - i); a = P[i, c] * ker[0]; w = ker[0]
            if m: a += ((P[i - m:i, c][::-1] + P[i + 1:i + m + 1, c]) * ker[1:m + 1]).sum(); w += 2 * ker[1:m + 1].sum()
            out[i, c] = a / w
    return out


def main():
    T = load(DATA); J = json.load(open(os.path.join(DATA, "jr.json"))); LJ = json.load(open(os.path.join(DATA, "lift.json")))
    lines = [np.array(l["p"], float).reshape(-1, 3) for l in J["lines"]]
    RP = np.vstack(lines); RL = np.concatenate([np.full(len(p), li) for li, p in enumerate(lines)]); RI = np.concatenate([np.arange(len(p)) for p in lines])
    RK = cKDTree(RP[:, [0, 2]])
    LC = osm_lc(); LK = cKDTree(LC)
    # ---- 1. 踏切の点
    hits = []   # (kind, idx, k, line, ri)
    for kind in ("lanes", "conns"):
        for li, e in enumerate(T[kind]):
            p = np.asarray(e["p"], float)
            if len(p) < 2: continue
            d, j = RK.query(p[:, [0, 2]])
            for k in np.where(d < NEAR)[0]:
                if (k > 0 and d[k - 1] < d[k]) or (k + 1 < len(p) and d[k + 1] < d[k]): continue
                dy = p[k, 1] - RP[j[k], 1]; dl, _ = LK.query(p[k, [0, 2]])
                if abs(dy) < DYMAX: hits.append((kind, li, int(k), int(RL[j[k]]), int(RI[j[k]])))
    cl = collections.defaultdict(list)
    for h in hits: cl[(h[3], h[4] // 15)].append(h)
    # OSM の踏切で車線の無いもの
    used = set()
    for (ln, b), v in cl.items():
        for h in v: used.add((ln, h[4]))
    xings = []; bx0, bx1, bz0, bz1 = LC[:, 0].min() - 50, LC[:, 0].max() + 50, LC[:, 1].min() - 50, LC[:, 1].max() + 50
    for (ln, b), v in cl.items():
        ris = [h[4] for h in v]; ri = int(np.median(ris)); P = lines[ln]
        # OSM の範囲の中では、OSM の踏切（15m 以内）がある所だけ（道路が線路の下をくぐる所を踏切と取り違えない）
        if bx0 <= P[ri, 0] <= bx1 and bz0 <= P[ri, 2] <= bz1 and LK.query(P[ri, [0, 2]])[0] > 15:
            print("  skip (no OSM level crossing)", J["lines"][ln]["key"], round(P[ri, 0]), round(P[ri, 2])); continue
        # 2. H
        hs = []; laneset = []
        for kind, li, k, _, _ in v:
            p = np.asarray(T[kind][li]["p"], float); s = arclen(p)
            if kind == "lanes":
                a = np.searchsorted(s, s[k] - R_LANE); bb = min(len(p) - 1, np.searchsorted(s, s[k] + R_LANE))
                if a >= k: a = 0
                if bb <= k: bb = len(p) - 1
                if a < k < bb: hs.append(p[a, 1] + (p[bb, 1] - p[a, 1]) * (s[k] - s[a]) / max(1e-6, s[bb] - s[a]))
                else: hs.append(p[k, 1])
            laneset.append((kind, li, k))
        H = float(np.median(hs)) if hs else float(P[ri, 1])
        xings.append(dict(line=ln, ri=ri, ri0=min(ris), ri1=max(ris), H=H, rail=float(P[ri, 1]), lanes=laneset, x=float(P[ri, 0]), z=float(P[ri, 2])))
    # 2b. レール面の目標 T = 路面の高さ H（道路は持ち上げない）。線路が地面＋0.55m より低くなる所は、画面側で線路の脇の
    #     地面を下げて砂利を見せる（bridges.json lcground。路面から 5m 以内は下げない）
    D0 = RC.load_drive()
    for X in xings:
        P = lines[X["line"]]; s = arclen(P); sc = s[X["ri"]]
        m = (np.abs(s - sc) > 6) & (np.abs(s - sc) < 30)
        g = RC.ground_at(D0, P[m, 0], P[m, 2]) if m.any() else np.array([X["H"]])
        X["g"] = float(np.median(g)); X["T"] = X["H"]   # v113b: 道路は持ち上げない（盛り上がりを作らない）。線路の方を路面へ下げ、画面側で線路の脇の地面を下げる
    print("crossings", len(xings), "from", len(hits), "lane hits")
    # ---- 5a. 踏切の持ち上げの升
    lc_r = []
    for r in LJ["rasters"]:
        mx = max((max(row[2]) for row in r["rows"]), default=0)
        if mx > 150: continue
        if any(r["x0"] - 2 <= x["x"] <= r["x0"] + r["nx"] + 2 and r["z0"] - 2 <= x["z"] <= r["z0"] + r["nz"] + 2 for x in xings): lc_r.append(r)
    print("level-crossing lift rasters", len(lc_r), "of", len(LJ["rasters"]))
    def rD(x, z):
        for r in lc_r:
            i = int(math.floor(x - r["x0"])); j = int(math.floor(z - r["z0"]))
            if 0 <= i < r["nx"] and 0 <= j < r["nz"]:
                for row in r["rows"]:
                    if row[0] == j and row[1] <= i < row[1] + len(row[2]): return row[2][i - row[1]] / 100.0, row[3][i - row[1]] / 100.0
        return 0.0, None
    # ---- 4. 線路
    # 踏切ごとの区間 [a, b]（レール面を T にする所）。前後は max(30m, 差/0.8%) でなめらかに 0 へ。となりの踏切の
    # なめらかな区間と重なる時は、2 つの踏切の値を直接つなぐ（重みの平均だと、どちらの踏切でも T にならなかった）
    # 踏切の範囲は車線だけでなく、線路をまたぐ PLATEAU の路面（歩道の舗装を含む）の幅全体（v113b: 歩道が線路の砂利の上に
    # 浮いて段になっていた）。線路の中心線が通る路面の三角形（レール面から ±1.5m）を、踏切の中心から 2m 以下の
    # すき間で続く所まで集める
    from surface_lib import Geo
    GS = Geo(DATA); XK = cKDTree(np.array([[X["x"], X["z"]] for X in xings]))
    RT = []   # 路面の三角形（踏切の 40m 以内）
    for c in GS.S["chunks"]:
        if c["layer"] not in ("road", "mark"): continue
        V = GS.pos(c).reshape(-1, 3, 3); d, _ = XK.query(V.mean(1)[:, [0, 2]], distance_upper_bound=40); m = np.isfinite(d)
        if m.any(): RT.append(V[m])
    # v113c: 穴埋めの帯・三角形（roadfix.json。PLATEAU の路面が欠けた所を画面で埋めている）も路面
    rfp = os.path.join(DATA, "roadfix.json")
    if os.path.exists(rfp):
        RF = __import__("rfpack").load(DATA); hw = RF.get("hw", 1.6); ex = []   # v120: tri は roadfix_tri.bin
        for L_ in RF.get("files", {}).values():
            for a_ in L_:
                q = np.asarray(a_, float).reshape(-1, 3)
                if len(q) < 2: continue
                t_ = np.gradient(q[:, [0, 2]], axis=0); t_ /= np.maximum(1e-9, np.linalg.norm(t_, axis=1))[:, None]; n_ = np.c_[-t_[:, 1], t_[:, 0]]
                Lq = np.c_[q[:, 0] + n_[:, 0] * hw, q[:, 1], q[:, 2] + n_[:, 1] * hw]; Rq = np.c_[q[:, 0] - n_[:, 0] * hw, q[:, 1], q[:, 2] - n_[:, 1] * hw]
                for k in range(len(q) - 1): ex += [[Lq[k], Rq[k], Rq[k + 1]], [Lq[k], Rq[k + 1], Lq[k + 1]]]
        for T_ in RF.get("tri", {}).values(): ex += list(np.asarray(T_, float).reshape(-1, 3, 3))
        if ex:
            ex = np.array(ex); d, _ = XK.query(ex.mean(1)[:, [0, 2]], distance_upper_bound=40); ex = ex[np.isfinite(d)]
            if len(ex): RT.append(ex); print("roadfix tris near crossings", len(ex))
    RT = np.vstack(RT); RTK = cKDTree(RT.mean(1)[:, [0, 2]])
    # 線路の脇の地面を下げる時に避ける路面（線路に沿う道・歩道の縁の幕が見えて溝になる。踏切の 400m 以内）
    RW = []
    for c in GS.S["chunks"]:
        if c["layer"] not in ("road",): continue
        V = GS.pos(c).reshape(-1, 3, 3); d, _ = XK.query(V.mean(1)[:, [0, 2]], distance_upper_bound=400); m = np.isfinite(d)
        if m.any(): RW.append(V[m].reshape(-1, 3))
    RW = np.vstack(RW); RWK = cKDTree(RW[:, [0, 2]])
    LA = np.vstack([np.asarray(e["p"], float).reshape(-1, 3) for kind in ("lanes", "conns") for e in T[kind] if len(e["p"])]); LAK = cKDTree(LA[:, [0, 2]])
    LO = [(kind, li) for kind in ("lanes", "conns") for li, e in enumerate(T[kind]) if len(e["p"]) for _ in range(len(np.asarray(e["p"], float).reshape(-1, 3)))]
    def road_extent(X):
        # 線路の中心線（la=0）が路面の三角形を通る区間を集め、踏切の中心から続く所まで
        P = lines[X["line"]]; s = arclen(P); ri = X["ri"]; sc = s[ri]
        t = P[min(len(P) - 1, ri + 3), [0, 2]] - P[max(0, ri - 3), [0, 2]]; t /= np.linalg.norm(t); nrm = np.array([-t[1], t[0]])
        ids = RTK.query_ball_point([X["x"], X["z"]], 40)
        iv = []
        for tri in RT[ids]:
            v = tri[:, [0, 2]] - np.array([X["x"], X["z"]]); al = v @ t; la = v @ nrm; xs = []
            for e0, e1 in ((0, 1), (1, 2), (2, 0)):
                if (la[e0] <= 0 <= la[e1]) or (la[e1] <= 0 <= la[e0]):
                    if abs(la[e1] - la[e0]) < 1e-9: xs += [al[e0], al[e1]]
                    else: xs.append(al[e0] + (al[e1] - al[e0]) * (0 - la[e0]) / (la[e1] - la[e0]))
            if not xs: continue
            a0, a1 = min(xs), max(xs)
            if a1 - a0 > 30: continue
            ry = np.interp(sc + (a0 + a1) / 2, s, P[:, 1])
            if abs(tri[:, 1].mean() - ry) > 1.5: continue
            iv.append((a0, a1))
        ivp = list(iv); ivl = []
        # v113c: 踏切を渡る車線（半幅 1.9m）も路面とみなす（PLATEAU の路面が欠けて穴埋めの帯で描く交差点では、
        #        踏切板が 2m ほどしか無く、その先の帯の上にバラストの塊が出ていた。津山線 (1068,-2759) など）
        for kind, li, k in X["lanes"]:
            q = np.asarray(T[kind][li]["p"], float)
            for i in range(max(0, k - 6), min(len(q) - 1, k + 6)):
                v0 = q[i, [0, 2]] - np.array([X["x"], X["z"]]); v1 = q[i + 1, [0, 2]] - np.array([X["x"], X["z"]])
                l0, l1 = v0 @ nrm, v1 @ nrm
                if (l0 > 0) == (l1 > 0) or abs(l1 - l0) < 1e-9: continue
                f = l0 / (l0 - l1); al = (v0 @ t) + ((v1 - v0) @ t) * f
                if abs(al) > 25 or abs(q[i, 1] - np.interp(sc + al, s, P[:, 1])) > 1.5: continue
                dv = (v1 - v0) / max(1e-6, np.linalg.norm(v1 - v0)); sn = max(0.3, abs(dv @ nrm))
                ivl.append((al - 1.9 / sn, al + 1.9 / sn))
        # 線路の点のうち、車線の点（全車線・交差点の中の線）が 2.2m 以内・高さ ±1m にある所も路面（線路に浅い角度で沿う道）
        for i in range(len(P)):
            al = s[i] - sc
            if abs(al) > 25: continue
            for j in LAK.query_ball_point(P[i, [0, 2]], 1.0):
                if abs(LA[j, 1] - P[i, 1]) < 1.0: ivl.append((al - 0.6, al + 0.6)); break
        # 車線の分（画面では PLATEAU にない地面の模様の路面もある）。線路に沿う車線は線路から 1m 以内の所だけ（2.2m だと交差する車線の脇まで拾った）
        for a0, a1 in ivl:
            c_ = (a0 + a1) / 2
            c_ = (a0 + a1) / 2
            iv.append((a0, a1))
            if os.environ.get("LC_DEBUG2") and abs(X["x"] - float(os.environ["LC_DEBUG2"])) < 1: print("    ivl", round(a0, 1), round(a1, 1), "ivp", [(round(p0, 1), round(p1, 1)) for p0, p1 in ivp if abs(p0 - c_) < 12])
        ext = []; extra = []
        for sg in (1, -1):
            J2 = sorted((min(a * sg, b * sg), max(a * sg, b * sg)) for a, b in iv); e = 0.0; br = None
            for a0, a1 in J2:
                if a1 < 0: continue
                if a0 > e + 5.0: br = a0; break   # 縁石・歩道・植え込みとのすき間（v113d: 〜5m。2m だと交差点の 2 本の路面の間に砂利の塊が出た）も続きとみなす
                e = max(e, a1)
            ext.append(min(e, 25.0))
            # v113d: 続きの先で線路を覆う路面（踏切の中心から 25m 以内）も、別の踏切板の範囲にする（板が無く、路面が線路を隠していた。津山線 (262,-1058)）
            if br is not None:
                f0 = f1 = None
                for a0, a1 in J2:
                    if a0 < br or a0 > 25.0: continue
                    if f0 is None: f0, f1 = a0, a1
                    elif a0 <= f1 + 5.0: f1 = max(f1, a1)
                    else: extra.append((f0 * sg, min(f1, 25.0) * sg)); f0, f1 = a0, a1
                if f0 is not None: extra.append((f0 * sg, min(f1, 25.0) * sg))
        return ext[0], ext[1], extra
    RTV = RT.reshape(-1, 3); RTVK = cKDTree(RTV[:, [0, 2]])
    def road_h(x, z, y0):
        # v113d: (x, z) の路面（PLATEAU・穴埋め）の高さ（y0 ±1m の三角形で一番低いもの。無ければ 4m 以内の頂点の距離の重み平均、それも無ければ y0）
        best = None
        for tri in RT[RTK.query_ball_point([x, z], 30.0)]:
            a_, b_, c_ = tri[0, [0, 2]], tri[1, [0, 2]], tri[2, [0, 2]]; d = (b_[1] - c_[1]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[1] - c_[1])
            if abs(d) < 1e-9: continue
            l1 = ((b_[1] - c_[1]) * (x - c_[0]) + (c_[0] - b_[0]) * (z - c_[1])) / d; l2 = ((c_[1] - a_[1]) * (x - c_[0]) + (a_[0] - c_[0]) * (z - c_[1])) / d; l3 = 1 - l1 - l2
            if min(l1, l2, l3) < -0.01: continue
            h = l1 * tri[0, 1] + l2 * tri[1, 1] + l3 * tri[2, 1]
            if abs(h - y0) < 1.0 and (best is None or h < best): best = h
        if best is not None: return float(best)
        ids = [j for j in RTVK.query_ball_point([x, z], 4.0) if abs(RTV[j, 1] - y0) < 1.0]
        if ids:
            w = 1.0 / np.maximum(0.3, np.hypot(RTV[ids, 0] - x, RTV[ids, 2] - z)); return float((RTV[ids, 1] * w).sum() / w.sum())
        return float(y0)
    def xf_width():
        # v113d: 板の半幅。となりの線路（6m 以内・高さ ±0.6m）がある所は中間まで（複線の板の間の穴をふさぐ）、無ければ 0 = 画面の既定（レールの外 0.55m）
        for ln, rng in xf.items():
            P = lines[ln]; ix = np.arange(len(P), dtype=float)
            for r in rng:
                fm = (r[0] + r[1]) / 2; q = np.array([np.interp(fm, ix, P[:, 0]), np.interp(fm, ix, P[:, 1]), np.interp(fm, ix, P[:, 2])]); best = 99.0
                for ln2, P2 in enumerate(lines):
                    if ln2 == ln: continue
                    d = np.hypot(P2[:, 0] - q[0], P2[:, 2] - q[2]); k = int(d.argmin())
                    if d[k] < best and abs(P2[k, 1] - q[1]) < 0.6: best = float(d[k])
                w = round(best / 2 + 0.05, 2) if 2.6 < best < 6.0 else 0
                del r[2:]; r.append(w)
    def lc_bands():
        return []   # v113d: 車線の帯はやめた（狭い道で路面の縁の外にはみ出した）。穴埋めは lc_fill だけ
        # v113d: 踏切を渡る車線に沿うアスファルトの帯（踏切の中心から 14m まで。画面側で路面の 4.5cm 下に敷く。
        #        PLATEAU の路面が欠けた所（高架の下など）で、踏切のそばの路面の穴から草の地面が見えていた。山陽線 (280,-1048)）
        out = []; seen = set()
        for X in xings:
            ids = set()   # 踏切の 22m 以内を通る全部の車線（渡る車線・交差点の中の線・沿う道）
            for j in LAK.query_ball_point([X["x"], X["z"]], 22.0): ids.add(LO[j])
            for kind, li in sorted(ids):
                if (kind, li, X["x"]) in seen: continue
                seen.add((kind, li, X["x"]))
                q = np.asarray(T[kind][li]["p"], float); d = np.hypot(q[:, 0] - X["x"], q[:, 2] - X["z"])
                m = (d < 22.0) & (np.abs(q[:, 1] - X["H"]) < 1.0)
                idx = np.where(m)[0]
                if len(idx) < 2: continue
                # 連続した点の並びごと
                runs = np.split(idx, np.where(np.diff(idx) != 1)[0] + 1)
                for r in runs:
                    if len(r) < 2: continue
                    qq = q[r].copy(); qq[:, 1] = [min(qq[t_, 1], road_h(qq[t_, 0], qq[t_, 2], qq[t_, 1])) for t_ in range(len(qq))]   # 車線より低い路面の上に出ない
                    out.append([round(float(v), 2) for v in qq.ravel()])
        return out
    def lc_fill():
        # v113d: 踏切のまわり（中心から 14m）の路面の穴を埋める三角形（画面側で lcband と同じく路面の 6cm 下）。0.5m 升で、
        #        路面（PLATEAU・穴埋め）・車線の帯（2m）・踏切板（線路の中心から 2.2m）を「路面」とし、路面でない升のうち
        #        4 方向（6m 以内）のうち 3 方向以上に路面がある所を穴とする。踏切板の外の線路の 2.4m 以内（砂利）と、地面が路面より
        #        0.8m 以上低い所（水路）は埋めない。穴と、そのまわり 1.5m の路面を marching squares で縁をなめらかにして三角形に
        D0_ = RC.load_drive(); tris = []; W = 14; st_ = 0.5; hc = {}
        for X in xings:
            cx, cz, H = round(X["x"]), round(X["z"]), X["H"]; n = int(2 * W / st_) + 1
            gx = cx - W + st_ * np.arange(n); gz = cz - W + st_ * np.arange(n); GX, GZ = np.meshgrid(gx, gz)   # [j, i] 格子点
            road = np.zeros((n, n), bool); keep = np.zeros((n, n), bool)
            for tri in RT[RTK.query_ball_point([X["x"], X["z"]], W * 1.6 + 30)]:
                if abs(tri[:, 1].mean() - H) > 1.0: continue
                a_, b_, c_ = tri[0, [0, 2]], tri[1, [0, 2]], tri[2, [0, 2]]
                i0 = int(max(0, math.floor((min(a_[0], b_[0], c_[0]) - (cx - W)) / st_))); i1 = int(min(n - 1, math.ceil((max(a_[0], b_[0], c_[0]) - (cx - W)) / st_)))
                j0 = int(max(0, math.floor((min(a_[1], b_[1], c_[1]) - (cz - W)) / st_))); j1 = int(min(n - 1, math.ceil((max(a_[1], b_[1], c_[1]) - (cz - W)) / st_)))
                if i0 > i1 or j0 > j1: continue
                px = GX[j0:j1 + 1, i0:i1 + 1]; pz = GZ[j0:j1 + 1, i0:i1 + 1]
                d = (b_[1] - c_[1]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[1] - c_[1])
                if abs(d) < 1e-9: continue
                l1 = ((b_[1] - c_[1]) * (px - c_[0]) + (c_[0] - b_[0]) * (pz - c_[1])) / d; l2 = ((c_[1] - a_[1]) * (px - c_[0]) + (a_[0] - c_[0]) * (pz - c_[1])) / d
                road[j0:j1 + 1, i0:i1 + 1] |= (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
            # v113d: 車線の円は路面に数えない（狭い道で路面の縁の外に帯がはみ出した）
            pts = np.c_[GX.ravel(), GZ.ravel()]
            for ln2, P2 in enumerate(lines):
                dd = np.hypot(P2[:, 0] - X["x"], P2[:, 2] - X["z"]); near = np.where(dd < W * 1.5 + 5)[0]
                if not len(near): continue
                rngs = xf.get(ln2, [])
                for k in range(max(0, near.min() - 1), min(len(P2) - 1, near.max() + 1)):
                    if abs(P2[k, 1] - H) > 1.5: continue
                    a_, b_ = P2[k, [0, 2]], P2[k + 1, [0, 2]]; ab = b_ - a_; L2 = max(1e-9, ab @ ab)
                    u = np.clip(((pts - a_) @ ab) / L2, 0, 1); q_ = a_ + u[:, None] * ab; dl = np.hypot(*(pts - q_).T).reshape(n, n); uu = (k + u).reshape(n, n)
                    inp = np.zeros((n, n), bool)
                    for r_ in rngs:
                        m_ = (uu >= r_[0]) & (uu <= r_[1]); inp |= m_
                        road |= (dl < ((r_[2] if len(r_) > 2 and r_[2] > 0 else 1.3) - 0.02)) & m_
                    keep |= (dl < 2.4) & ~inp
            g = RC.ground_at(D0_, GX, GZ); keep |= g < H - 0.8
            def shift(M, di, dj):
                o = np.zeros_like(M); ys = slice(max(0, dj), n + min(0, dj)); yd = slice(max(0, -dj), n + min(0, -dj))
                xs = slice(max(0, di), n + min(0, di)); xd = slice(max(0, -di), n + min(0, -di)); o[yd, xd] = M[ys, xs]; return o
            cnt = np.zeros((n, n), int)
            # v113e: 路面の升を半径 2.5m の円で閉じた（膨らませて縮めた）所のうち路面でない升＝路面の穴・幅 5m 未満の切れ込み。
            #        まっすぐな縁の外へは広がらない（4 方向のうち 3 方向に路面、だと斜めの道の縁の外・踏切板の脇が穴とみなされ、
            #        路面の縁からぎざぎざの出っ張りがはみ出していた。津山線 c07）
            from scipy import ndimage as NDI
            rr = int(round(2.5 / st_)); yy_, xx_ = np.mgrid[-rr:rr + 1, -rr:rr + 1]; disk = xx_ ** 2 + yy_ ** 2 <= rr * rr
            pad = np.pad(road, rr + 1, mode="edge"); cl = NDI.binary_erosion(NDI.binary_dilation(pad, disk), disk, border_value=1)[rr + 1:-rr - 1, rr + 1:-rr - 1]
            hole = cl & ~road & ~keep
            if not hole.any(): continue
            nearh = hole.copy()
            for k in range(1, 4):
                for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)): nearh |= shift(hole, di * k, dj * k)
            M = (hole | (road & nearh)) & ~keep
            if os.environ.get("LC_DBG"):
                dx_, dz_ = map(float, os.environ["LC_DBG"].split(","))
                if math.hypot(dx_ - X["x"], dz_ - X["z"]) < 20: np.savez("/tmp/w/lcdbg_%d_%d.npz" % (cx, cz), road=road, keep=keep, hole=hole, M=M, x0=cx - W, z0=cz - W)
            # marching squares（升の 4 隅の内外から、内側の多角形を作って扇に割る）
            for j in range(n - 1):
                for i in range(n - 1):
                    c4 = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; v4 = [M[jj, ii] for ii, jj in c4]
                    if not any(v4): continue
                    poly = []
                    for e in range(4):
                        (ia, ja), (ib, jb) = c4[e], c4[(e + 1) % 4]
                        if v4[e]: poly.append((gx[ia], gz[ja]))
                        if v4[e] != v4[(e + 1) % 4]: poly.append(((gx[ia] + gx[ib]) / 2, (gz[ja] + gz[jb]) / 2))
                    for t in range(1, len(poly) - 1):
                        for q2 in (poly[0], poly[t], poly[t + 1]):
                            kk = (round(q2[0], 2), round(q2[1], 2))
                            if kk not in hc: hc[kk] = road_h(q2[0], q2[1], H)
                            tris += [q2[0], hc[kk], q2[1]]
        return [round(float(v), 2) for v in tris]
    cores = collections.defaultdict(list); xg = collections.defaultdict(list); xf = collections.defaultdict(list)
    for X in xings:
        ln = X["line"]; P = lines[ln]; s = arclen(P); d = X["T"] - P[X["ri"], 1]
        ef, eb, extra = road_extent(X)
        sc = s[X["ri"]]; hw = max(4.0, (s[X["ri1"]] - s[X["ri0"]]) / 2 + 4.0, max(ef, eb) + 1.0); Lt = max(30.0, abs(d) / RAIL_G)
        X["hw"] = hw
        # 踏切板の範囲: 路面のある所だけ（前後で別々。路面の外の地面の上に板を伸ばさない）
        xa, xb = (sc - eb - 0.4, sc + ef + 0.4) if max(ef, eb) > 0 else (sc - hw + 2.0, sc + hw - 2.0)
        cores[ln].append([sc - hw, sc + hw, d, Lt]); X["d"] = d; X["Lt"] = Lt
        # v113c: xf = 板の範囲を点の番号の小数で（画面側で区間の途中で切る。2m の区間ごとだと最大 2m、路面の外の土の上に板がはみ出した）
        ix = np.arange(len(s), dtype=float); fa, fb = float(np.interp(xa, s, ix)), float(np.interp(xb, s, ix))
        xg[ln].append([int(math.floor(fa)), max(int(math.floor(fa)), int(math.ceil(fb)))]); xf[ln].append([round(fa, 3), round(max(fa, fb), 3)])
        if os.environ.get("LC_DEBUG"): print(f"   xg {J['lines'][ln]['key']} ({X['x']:.0f},{X['z']:.0f}) ef {ef:.1f} eb {eb:.1f} xf {fa:.2f}-{fb:.2f}")
        for a0, a1 in extra:
            ea, eb_ = sc + min(a0, a1) - 0.4, sc + max(a0, a1) + 0.4; fa, fb = float(np.interp(ea, s, ix)), float(np.interp(eb_, s, ix))
            xg[ln].append([int(math.floor(fa)), max(int(math.floor(fa)), int(math.ceil(fb)))]); xf[ln].append([round(fa, 3), round(max(fa, fb), 3)])
            if os.environ.get("LC_DEBUG"): print(f"   xg+ {J['lines'][ln]['key']} ({X['x']:.0f},{X['z']:.0f}) extra {a0:.1f}..{a1:.1f} xf {fa:.2f}-{fb:.2f}")
    if os.environ.get("XG_ONLY"):   # 踏切板の範囲だけを今のデータで作り直す（線路・車線・升は変えない）
        xf_width()
        for ln in xf: J["lines"][ln]["xg"] = sorted(xg[ln]); J["lines"][ln]["xf"] = sorted(xf[ln])
        json.dump(J, open(os.path.join(DATA, "jr.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        BJ = json.load(open(os.path.join(DATA, "bridges.json"))); LR = []   # lcrail も板の範囲で作り直す（線路の高さは今のまま）
        for ln, rng in xg.items():
            P = app_smooth(lines[ln])
            for i0, i1 in rng:
                for i in range(max(0, i0 - 1), min(len(P), i1 + 2)): LR += [round(float(P[i, 0]), 2), round(float(P[i, 2]), 2), round(float(P[i, 1]), 2)]
        BJ["lcrail"] = LR; BJ["lcband"] = lc_bands(); BJ["lcfill"] = lc_fill(); json.dump(BJ, open(os.path.join(DATA, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        print("xg/xf/lcrail only", len(LR) // 3, "lcband", len(BJ["lcband"]), "lcfill cells", len(BJ["lcfill"]) // 18); return
    D0g = {}
    LG = []
    for ln, P in enumerate(lines):
        o = np.zeros(len(P))
        if ln in cores:
            s = arclen(P); cs = sorted(cores[ln])
            m = [cs[0]]
            for c in cs[1:]:
                if c[0] <= m[-1][1]: m[-1] = [m[-1][0], max(m[-1][1], c[1]), (m[-1][2] + c[2]) / 2, max(m[-1][3], c[3])]
                else: m.append(c)
            ctrl = []   # (s, 値)
            for k, (a, b, d, Lt) in enumerate(m):
                if k == 0 or m[k - 1][1] + m[k - 1][3] < a - Lt: ctrl.append((a - Lt, 0.0))
                ctrl += [(a, d), (b, d)]
                if k == len(m) - 1 or b + Lt < m[k + 1][0] - m[k + 1][3]: ctrl.append((b + Lt, 0.0))
            cx = np.array([c[0] for c in ctrl]); cy = np.array([c[1] for c in ctrl])
            j = np.clip(np.searchsorted(cx, s) - 1, 0, len(cx) - 2)
            t = np.clip((s - cx[j]) / np.maximum(1e-6, cx[j + 1] - cx[j]), 0, 1); t = t * t * (3 - 2 * t)
            o = np.where((s < cx[0]) | (s > cx[-1]), 0.0, cy[j] + (cy[j + 1] - cy[j]) * t)
            # 下げた所でも地面＋0.45m より下げない
            low = np.where(o < -0.01)[0]
            if len(low):   # 地面＋0.5m より下がった所は、画面側で線路の脇の地面を下げる（bridges.json lcground）
                g = RC.ground_at(D0, P[low, 0], P[low, 2]); y = P[low, 1] + o[low]
                for i_, y_, g_ in zip(low, y, g):
                    if y_ >= g_ + 0.55: continue
                    near = RWK.query_ball_point([P[i_, 0], P[i_, 2]], 5.0)
                    if near and (np.abs(RW[near, 1] - y_) < 1.2).any(): continue   # 路面のそば（踏切・沿う道）は下げない
                    LG.append((float(P[i_, 0]), float(P[i_, 2]), float(y_)))
        P[:, 1] += o
        l = J["lines"][ln]; l["p"] = [round(float(v), 2) for v in P.ravel()]
        # 下げた所で地面から 1.8m 未満になった高架の印は外す（地上の線路。白い箱の高架にしない）
        mv = np.where(np.abs(o) > 0.05)[0]
        if len(mv):
            gg = RC.ground_at(D0, P[mv, 0], P[mv, 2]); nel = 0
            for i, g_ in zip(mv, gg):
                if l["el"][i] and P[i, 1] - g_ < 1.8: l["el"][i] = 0; nel += 1
            if nel: print("  ", l["key"], "elevated flag removed", nel)
        if ln in xg:
            if not getattr(main, "_xfw", 0): xf_width(); main._xfw = 1
            el = l["el"]
            for i0, i1 in xg[ln]:
                for i in range(max(0, i0 - 3), min(len(el), i1 + 4)): el[i] = 0
            l["xg"] = sorted(xg[ln]); l["xf"] = sorted(xf[ln])
        # ホーム・橋脚
        if np.abs(o).max() > 0.01:
            K = cKDTree(P[:, [0, 2]])
            for pf in J["platforms"]:
                if pf["line"] != l["key"]: continue
                c = np.mean(np.array(pf["xy"]), axis=0); dd, j = K.query(c)
                if dd < 8 and abs(o[j]) > 0.01: pf["y"] = round(pf["y"] + float(o[j]), 2); print("  platform", pf["st"], "moved", round(float(o[j]), 2))
    # 踏切の路面の高さは、できたレール面に合わせる（となりの踏切とつないだ所で T から少しずれる）
    for X in xings: X["T"] = float(lines[X["line"]][X["ri"], 1])
    # ---- 3. 車線
    nback = 0
    for kind in ("lanes", "conns"):
        for e in T[kind]:
            p = e["p"]
            for k in range(len(p)):
                d, y0 = rD(p[k][0], p[k][2])
                if d > 0.02 and y0 is not None and abs(p[k][1] - (y0 + d)) < 0.5: p[k][1] -= d; nback += 1
    print("lane points un-lifted", nback)
    nflat = 0; touched = set()
    for X in xings:
        for kind, li, k in X["lanes"]:
            if kind != "lanes": continue
            p = T[kind][li]["p"]; pa = np.array(p, float); s = arclen(pa)
            a = int(np.searchsorted(s, s[k] - R_LANE)); bb = int(min(len(p) - 1, np.searchsorted(s, s[k] + R_LANE)))
            for q in range(a, bb + 1):
                if a < bb: lin = pa[a, 1] + (pa[bb, 1] - pa[a, 1]) * (s[q] - s[a]) / max(1e-6, s[bb] - s[a])
                else: lin = X["T"]
                lin0 = pa[a, 1] + (pa[bb, 1] - pa[a, 1]) * (s[k] - s[a]) / max(1e-6, s[bb] - s[a]) if a < bb else X["T"]
                w = 0.5 * (1 + math.cos(math.pi * min(1.0, abs(s[q] - s[k]) / R_LANE)))
                p[q][1] = float(lin + (X["T"] - lin0) * w); nflat += 1
            touched.add(li)
    # 交差点の中の線: 踏切の 60m 以内のものは、両端の車線の高さを結ぶ（なめらかに）
    xp = np.array([[X["x"], X["z"]] for X in xings]); XK = cKDTree(xp); nconn = 0
    for c in T["conns"]:
        p = c["p"]
        if len(p) < 2: continue
        if XK.query([p[0][0], p[0][2]])[0] > 60 and XK.query([p[-1][0], p[-1][2]])[0] > 60: continue
        ya = T["lanes"][c["a"]]["p"][-1][1]; yb = T["lanes"][c["b"]]["p"][0][1]
        s = arclen(np.asarray(p, float)); L = s[-1] or 1.0
        for q in range(len(p)): t = s[q] / L; p[q][1] = float(ya + (yb - ya) * (3 * t * t - 2 * t * t * t)); nconn += 1
    print("lane points flattened", nflat, "conn points", nconn)
    # 橋脚: 踏切のまわり（el を外した所）のものは消す
    xa = np.array([[lines[X["line"]][X["ri"], 0], lines[X["line"]][X["ri"], 2]] for X in xings])
    keep = []; nrm = 0
    for pr in J["piers"]:
        if cKDTree(xa).query([pr[0], pr[1]])[0] < 14: nrm += 1; continue
        keep.append(pr)
    J["piers"] = keep
    print("piers removed", nrm)
    for X in sorted(xings, key=lambda X: -abs(X["d"])):
        print(f"  {J['lines'][X['line']]['key']:10s} ({X['x']:.0f},{X['z']:.0f}) rail {X['rail']:.2f} road {X['H']:.2f} ground {X['g']:.2f} -> {X['T']:.2f}  d={X['d']:+.2f}  hw {X["hw"]:.0f} taper {X["Lt"]:.0f}m lanes {len(X['lanes'])}")
    # ---- 5. lift.json・走行格子
    D = RC.load_drive(); s_ = D["s"]; U = {int(k): i for i, k in enumerate(D["ui"])}; nd = 0
    for r in lc_r:
        acc = collections.defaultdict(list)
        for row in r["rows"]:
            j = row[0]
            for t, dv in enumerate(row[2]):
                if dv <= 2: continue
                x = r["x0"] + row[1] + t + 0.5; z = r["z0"] + j + 0.5; y0 = row[3][t] / 100.0
                di = int((x - s_["x0"]) // s_["step"]); dj = int((z - s_["z0"]) // s_["step"])
                acc[(dj, di)].append((dv, y0))
        for (dj, di), lst in acc.items():
            dv = int(round(np.mean([a for a, _ in lst]))); y0 = np.mean([b for _, b in lst]); k = dj * s_["nx"] + di
            hb = D["H"][dj, di] / 100.0
            if k in U and abs(D["uh"][U[k]] / 100.0 - (y0 + dv / 100)) < abs(hb - (y0 + dv / 100)): D["uh"][U[k]] -= dv
            elif abs(hb - (y0 + dv / 100)) < 0.6: D["H"][dj, di] -= dv
            else: continue
            nd += 1
    RC.OUT = DATA; RC.save_drive(D)
    LJ["rasters"] = [r for r in LJ["rasters"] if r not in lc_r]
    LJ["note"] += " / v113: 踏切の持ち上げの升を外した（level_crossing.py）"
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("drive cells restored", nd)
    # 画面側で踏切の所の路面をレール面へそろえる点（bridges.json の lcrail: x, z, y の並び。踏切板の範囲のレールの点）
    BJ = json.load(open(os.path.join(DATA, "bridges.json"))); LR = []
    for ln, rng in xg.items():
        P = app_smooth(lines[ln])
        for i0, i1 in rng:
            for i in range(max(0, i0 - 1), min(len(P), i1 + 2)): LR += [round(float(P[i, 0]), 2), round(float(P[i, 2]), 2), round(float(P[i, 1]), 2)]
    BJ["lcground"] = [round(v, 2) for q in LG for v in q]; print("lcground points", len(LG))
    BJ["lcrail"] = LR; BJ["lcband"] = lc_bands(); BJ["lcfill"] = lc_fill(); json.dump(BJ, open(os.path.join(DATA, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("lcrail points", len(LR) // 3)
    J["note"] = J["note"].split(" / v113")[0] + " / v113: 踏切のレール面を路面の高さへ（level_crossing.py）。xg = 踏切の範囲"
    json.dump(J, open(os.path.join(DATA, "jr.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    save(T, DATA); T = load(DATA)
    # バスの経路
    P = np.vstack([np.asarray(e["p"], float) for L in (T["lanes"], T["conns"]) for e in L if len(e["p"])]); PK = cKDTree(P[:, [0, 2]]); nb = 0
    def fix(path):
        nonlocal nb
        for q in path:
            if XK.query([q[0], q[2]])[0] > 80: continue
            d, j = PK.query([q[0], q[2]], k=6, distance_upper_bound=4.0)
            ok = np.isfinite(d)
            if not ok.any(): continue
            js = j[ok]; sel = np.abs(P[js, 1] - q[1]) < 2.0
            if sel.any(): q[1] = round(float(P[js[sel][0], 1]), 2); nb += 1
    b = json.load(open(os.path.join(DATA, "bus.json"))); fix(b["path"]); json.dump(b, open(os.path.join(DATA, "bus.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    br = json.load(open(os.path.join(DATA, "bus_routes.json")))
    for r in br["routes"]: fix(r["path"])
    json.dump(br, open(os.path.join(DATA, "bus_routes.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("bus path points", nb)


if __name__ == "__main__":
    main()
