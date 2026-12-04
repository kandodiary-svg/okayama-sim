#!/usr/bin/env python3
"""v112: 橋を作り直す（data/bridges.json）。

利用者の報告（2026-12-04）: 「橋の表現が何度言ってもまったく改善されていない。凸凹で違和感しかない」。
画面で見た原因:
  ・橋の上の路面が PLATEAU の面・持ち上げ（lift）・合わせ込み（conform）・穴埋めの帯（roadfix）・床版（decks）の重ね合わせで、
    数十 cm の段・波・欠けがあった（車線の高さも同じく波打つ）。
  ・桁は輪郭を下へ伸ばしただけの板、欄干の無い橋・水面まで届く幕・たもとで崩れた面が残っていた。
直し方（この道具はデータだけを作る。画面は app.js の BridgeKit）:
  1. OSM の highway の橋（bridge=yes/viaduct。高速道路は MW が描くので除く）を、端の節点がつながる向きの近い道ごとに 1 本の「橋」にまとめる。
  2. 中心線に 2m おきの点を置き、その橋の車線（traffic.json）の高さから縦断を求める:
     上側の包絡（下へのへこみ＝波は捨てる、ただし 30m の中央値より 0.5m 以上高いとげは除く）を、2 階差分に罰を与える最小二乗で
     なめらかにする。両端はたもとの道の高さに固定（段を作らない）。
  3. 路面の幅（左右の半幅）: 画面の路面（surface_lib.Surf）で、中心線から横へ縦断の高さ ±0.6m の路面が続く所まで。
     となりの橋（上下線が別の橋）との中間で止め、そこまで路面が続いていればその側は「つながっている」（欄干を付けない）。
  4. 下の地面（geo_ground）・下を通る道（車線）・線路（jr.json）から、橋脚を立てる所（下が 2.5m 以上空き、道・線路の上でない）を決める。
  5. 車線（traffic.json）の、橋の上で縦断から 2.5m 以内の点を縦断の高さへ置き直す。
出力: data/bridges.json {"b": [{"n": 名前, "p": [x,y,z,...] 2m おき, "wl": [...], "wr": [...] cm, "rl": 0/1, "rr": 0/1, "g": [地面 cm], "pier": [点の番号], "kind": "river|road|small"}]}
使い方: python3 tools/pipeline/bridge_kit.py <data_dir> [--no-lanes]
"""
import json, os, sys, math, collections
import numpy as np
from scipy.sparse import diags
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from surface_lib import Surf, Waymap
from lane_straighten import load, save

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "../../data")
STEP = 2.0
CARW = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service",
        "trunk_link", "primary_link", "secondary_link", "tertiary_link", "road"}
MIN_L = float(os.environ.get("BK_MINL", 12))
ONLY = os.environ.get("BK_ONLY")


def xy(lat, lon): return ((lon - 133.91968) * 91545, (34.66551 - lat) * 110540)


def load_ways():
    W = json.load(open("/tmp/osm_ways_v107.json"))
    out = []
    for w in W:
        t = w["tags"]
        if t.get("highway") not in CARW or t.get("bridge") in (None, "no"): continue
        if not w.get("geometry") or len(w["geometry"]) < 2: continue
        P = np.array([xy(g["lat"], g["lon"]) for g in w["geometry"]])
        out.append(dict(id=w["id"], nodes=w["nodes"], tags=t, P=P))
    return out


def chains(ways):
    """端の節点でつながる橋の道をまとめる（向きの変化 40° まで）"""
    ends = collections.defaultdict(list)
    for i, w in enumerate(ways): ends[w["nodes"][0]].append(i); ends[w["nodes"][-1]].append(i)
    used = set(); out = []
    def dirv(P, at_end):
        a, b = (P[-2], P[-1]) if at_end else (P[1], P[0])
        d = b - a; return d / (np.linalg.norm(d) + 1e-9)
    for i0 in range(len(ways)):
        if i0 in used: continue
        used.add(i0); seq = [(i0, False)]
        for side in (1, 0):   # 1: 後ろへ伸ばす, 0: 前へ伸ばす
            while True:
                i, rev = seq[-1] if side else seq[0]
                w = ways[i]; P = w["P"][::-1] if rev else w["P"]; nd = w["nodes"][::-1] if rev else w["nodes"]
                node = nd[-1] if side else nd[0]
                dv = dirv(P, side == 1)
                best = None
                for j in ends[node]:
                    if j in used: continue
                    wj = ways[j]
                    if wj["tags"].get("layer", "1") != w["tags"].get("layer", "1"): continue
                    rj = (wj["nodes"][-1] == node) if side else (wj["nodes"][0] == node)
                    Pj = wj["P"][::-1] if rj else wj["P"]
                    dj = dirv(Pj, False) * -1 if side else dirv(Pj, True) * -1
                    dj = (Pj[1] - Pj[0]) if side else (Pj[-1] - Pj[-2]); dj = dj / (np.linalg.norm(dj) + 1e-9)
                    c = float(dv @ dj)
                    if c > math.cos(math.radians(40)) and (best is None or c > best[0]): best = (c, j, rj)
                if best is None: break
                used.add(best[1])
                if side: seq.append((best[1], best[2]))
                else: seq.insert(0, (best[1], best[2]))
        P = []; nodes = []; ids = []
        for i, rev in seq:
            w = ways[i]; Q = w["P"][::-1] if rev else w["P"]; nd = w["nodes"][::-1] if rev else w["nodes"]
            if P: Q = Q[1:]; nd = nd[1:]
            P += list(Q); nodes += list(nd); ids.append(w["id"])
        P = np.array(P); L = float(np.hypot(*np.diff(P, axis=0).T).sum())
        names = [ways[i]["tags"].get("bridge:name") or ways[i]["tags"].get("name") for i, _ in seq if ways[i]["tags"].get("bridge:name") or ways[i]["tags"].get("name")]
        out.append(dict(ids=ids, P=P, L=L, nodes=nodes, name=names[0] if names else "", hw=ways[seq[0][0]]["tags"].get("highway"),
                        oneway=ways[seq[0][0]]["tags"].get("oneway") == "yes", lanes=ways[seq[0][0]]["tags"].get("lanes"), width=ways[seq[0][0]]["tags"].get("width")))
    return out


def resample(P, step):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    n = max(2, int(round(s[-1] / step)) + 1); t = np.linspace(0, s[-1], n)
    Q = np.c_[np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])]
    # 中心線を少しなめらかに（OSM の折れ）。端は動かさない
    if n > 4:
        for _ in range(3): Q[1:-1] = 0.25 * Q[:-2] + 0.5 * Q[1:-1] + 0.25 * Q[2:]
    return Q, t


def tangents(Q):
    T = np.gradient(Q, axis=0); T /= np.maximum(1e-9, np.linalg.norm(T, axis=1))[:, None]; return T


def project(Q, t, X):
    """点 X (n,2) を折れ線 Q へ: (s, d 左が正)"""
    seg_a = Q[:-1]; seg_b = Q[1:]; v = seg_b - seg_a; L2 = np.maximum(1e-9, (v * v).sum(1))
    S = np.empty(len(X)); D = np.empty(len(X)); E = np.empty(len(X))
    for k, x in enumerate(X):
        u = np.clip(((x - seg_a) * v).sum(1) / L2, 0, 1); p = seg_a + v * u[:, None]; dd = np.hypot(*(x - p).T)
        i = int(np.argmin(dd)); uu = ((x - seg_a[i]) @ v[i]) / L2[i]
        S[k] = t[i] + uu * math.sqrt(L2[i]); cr = v[i, 0] * (x[1] - seg_a[i, 1]) - v[i, 1] * (x[0] - seg_a[i, 0])
        D[k] = -np.sign(cr) * dd[i] if False else (np.sign(cr) * dd[i]); E[k] = dd[i]
    return S, D, E


def smooth_profile(t, d, w, ends, lam):
    n = len(t)
    D2 = diags([1, -2, 1], [0, 1, 2], shape=(n - 2, n)); W = diags(w)
    A = (W + lam * (D2.T @ D2)).tocsc(); b = w * d
    return spsolve(A, b)



def ground_fn(data):
    import rail_clearance as RC
    RC.DATA = data; D = RC.load_drive()
    return lambda x, z: RC.ground_at(D, x, z)


def main():
    T = load(DATA); WM = Waymap(); ways = load_ways(); ALL = chains(ways)
    CH = [c for c in ALL if c["L"] >= MIN_L]
    if ONLY:
        if "," in ONLY:
            ox, oz, orr = map(float, ONLY.split(","))
            CH = [c for c in CH if np.hypot(*(c["P"].mean(0) - [ox, oz])) < orr]
        else: CH = [c for c in CH if ONLY in c["name"]]
    B = json.load(open(os.path.join(HERE, "bounds.json")))
    CH = [c for c in CH if (c["P"][:, 0].min() > B["x0"] + 20 and c["P"][:, 0].max() < B["x1"] - 20 and c["P"][:, 1].min() > B["z0"] + 20 and c["P"][:, 1].max() < B["z1"] - 20)]
    print("bridges", len(CH), flush=True)
    w2l = collections.defaultdict(list)
    for li, e in enumerate(T["lanes"]):
        for w in WM.lane_ways(e): w2l[w].append(li)
    # 全部の車線の点（下を通る道の判定・橋の外の車線の除外）
    LP = np.vstack([e["p"] for e in T["lanes"]]); LKD = cKDTree(LP[:, [0, 2]])
    JR = json.load(open(os.path.join(DATA, "jr.json"))); RP = np.vstack([np.array(l["p"]).reshape(-1, 3) for l in JR["lines"]]); RKD = cKDTree(RP[:, [0, 2]])
    gnd = ground_fn(DATA)
    import rail_clearance as RC
    DR = RC.load_drive(); ds = DR["s"]
    def drive_h(x, z):
        i = int((x - ds["x0"]) / ds["step"]); j = int((z - ds["z0"]) / ds["step"])
        if i < 0 or j < 0 or i >= ds["nx"] or j >= ds["nz"]: return float("nan")
        return DR["H"][j, i] / 100.0
    S = Surf(DATA)
    # となりの橋の中心線（上下線が別の橋）: 全部の橋（短いものも）の 2m おきの点
    NB = []; NBi = []
    for ci, c in enumerate(ALL):
        Q, _ = resample(c["P"], STEP); NB.append(Q); NBi += [ci] * len(Q)
    NB = np.vstack(NB); NBi = np.array(NBi); NKD = cKDTree(NB)
    cid = {id(c): ci for ci, c in enumerate(ALL)}
    out = []; lane_fix = {}
    work = list(CH); bi = -1; nsplit = 0
    while work:
        c = work.pop(0); bi += 1
        Q, t = resample(c["P"], STEP); n = len(Q); Tg = tangents(Q); Nm = np.c_[-Tg[:, 1], Tg[:, 0]]
        my = c.get("_my", cid.get(id(c)))
        lanes = sorted({li for wid in c["ids"] for li in w2l.get(wid, [])})
        if lanes:
            X = np.vstack([T["lanes"][li]["p"] for li in lanes]); s_, d_, e_ = project(Q, t, X[:, [0, 2]])
            ok = (s_ > -1) & (s_ < t[-1] + 1) & (e_ < 15); X = X[ok]; s_ = s_[ok]
        if not lanes or len(X) < 3:
            # 車線の無い橋: 画面の路面の段のうち、走行格子の高さ（橋の段）に近いもの
            X = []
            for k in range(n):
                h = drive_h(*Q[k]); lv = S.levels(*Q[k])
                if len(lv) and h == h:
                    j = int(np.argmin(np.abs(lv - h)))
                    if abs(lv[j] - h) < 1.5: X.append([Q[k, 0], lv[j], Q[k, 1]])
            if len(X) < max(3, n // 3): print("  no lanes/surface", c["name"], c["ids"][:3]); continue
            X = np.array(X); s_, _, _ = project(Q, t, X[:, [0, 2]]); lanes = []
        y = X[:, 1]; dat = np.full(n, np.nan)
        for k in range(n):
            m = np.abs(s_ - t[k]) <= 2.0
            if m.any(): dat[k] = np.max(y[m]) if m.sum() < 3 else np.percentile(y[m], 70)
        good = np.isfinite(dat)
        if good.sum() < 2: continue
        # 高さの違う道（高架と地上）が一本の鎖にまざっている所で切る: となりの有効な点との勾配 15% 超、または飛び 1.5m 超
        gi = np.where(good)[0]; cuts = []
        for a, b in zip(gi[:-1], gi[1:]):
            dh = abs(dat[b] - dat[a]); ds_ = t[b] - t[a]
            if (dh > 0.8 and dh / ds_ > 0.15) or dh > 1.5 + 0.06 * ds_: cuts.append((a, b))
        if cuts:
            nsplit += 1; lo = 0; pieces = []
            for a, b in cuts: pieces.append((lo, a)); lo = b
            pieces.append((lo, n - 1))
            for a, b in pieces:
                if t[b] - t[a] >= 12.0:
                    work.append(dict(c, P=Q[a:b + 1].copy(), L=float(t[b] - t[a]), _my=my))
            continue
        dat = np.interp(t, t[good], dat[good])
        med = np.array([np.median(dat[max(0, k - 7):k + 8]) for k in range(n)])
        w = np.where(dat > med + 0.5, 0.0, 1.0); dd = np.where(w > 0, dat, med)
        e0 = float(np.median(dat[:2])); e1 = float(np.median(dat[-2:]))
        w[0] = w[-1] = 1e5; dd[0] = e0; dd[-1] = e1
        lam = 400.0; prof = smooth_profile(t, dd, w, (e0, e1), lam)
        for it in range(4):
            lo = (dd - prof > 0.08) & (w > 0) & (w < 1e5)
            if not lo.any(): break
            w[lo] *= 8; prof = smooth_profile(t, dd, w, (e0, e1), lam)
        gmax = np.abs(np.diff(prof)).max() / STEP
        if gmax > 0.20:
            print(f"  skip (steep {gmax * 100:.0f}%, levels mixed)", c["name"], c["ids"][:3], f"L={t[-1]:.0f}")
            if os.environ.get("BK_DBG"): print("   dat", np.round(dat[::2], 1).tolist()); print("   prof", np.round(prof[::2], 1).tolist())
            continue
        # 別の道の車線が、この橋の上（中心線から 12m 以内）で縦断と 0.3〜4m 違う高さを通る = 立体交差の合流・分岐の所。路面を合わせる幅を狭く
        own = set(lanes); tol = 2.5
        oth = [h for h in LKD.query_ball_point(Q[n // 2], t[-1] / 2 + 12)]
        if oth:
            P = LP[oth]; so, do, eo = project(Q, t, P[:, [0, 2]]); inb = (so > 1) & (so < t[-1] - 1) & (eo < 6)
            if inb.any():
                dy = np.abs(P[inb, 1] - np.interp(so[inb], t, prof))
                if ((dy > 0.3) & (dy < 4.0)).any(): tol = 0.8
        # ---- 幅: 縦断の高さ −tol〜+min(1,tol) の路面が続く所まで（2m までのすき間は越える）。となりの橋との中間で止める
        WL = np.zeros(n); WR = np.zeros(n); JL = np.zeros(n, bool); JR_ = np.zeros(n, bool)
        for k in range(n):
            for sg, Wa, Ja in ((1, WL, JL), (-1, WR, JR_)):
                lim = 22.0
                # となりの橋: この点の横の線上で一番近い他の橋の中心線
                for dist in np.arange(2.0, 30.0, 1.0):
                    px, pz = Q[k] + Nm[k] * sg * dist
                    hits = NKD.query_ball_point([px, pz], 1.6)
                    if any(NBi[h] != my for h in hits): lim = dist / 2; break
                last = 0.0; miss = 0.0; d0 = 0.0
                while d0 < lim:
                    d0 += 0.5; px, pz = Q[k] + Nm[k] * sg * d0
                    lv = S.levels(px, pz)
                    if len(lv) and ((lv > prof[k] - tol) & (lv < prof[k] + min(1.0, tol))).any(): last = d0; miss = 0.0
                    else:
                        miss += 0.5
                        if miss > 2.0: break
                Ja[k] = lim < 22.0 and last >= lim - 1.5
                Wa[k] = lim + 0.15 if Ja[k] else last
        def robust(Wv):
            core = Wv[max(1, n // 10):n - max(1, n // 10)] if n > 10 else Wv
            m = float(np.median(core)) if len(core) else float(np.median(Wv))
            Wv = np.minimum(np.minimum(Wv, m * 1.25 + 1.0), 12.0); Wv = np.maximum(Wv, min(m, 2.5))
            Wv = np.array([np.median(Wv[max(0, k - 3):k + 4]) for k in range(n)])
            for _ in range(4): Wv[1:-1] = 0.25 * Wv[:-2] + 0.5 * Wv[1:-1] + 0.25 * Wv[2:]
            return Wv
        rl = int(JL.mean() < 0.5); rr = int(JR_.mean() < 0.5)
        WL = robust(WL) if rl else np.where(JL, WL, robust(WL)); WR = robust(WR) if rr else np.where(JR_, WR, robust(WR))
        G = np.array([gnd(*Q[k]) for k in range(n)])
        # 下を通る車線・線路の判定（中心線の点ごと: 床版の下 3m より低い所に車線・線路がある）
        under = np.zeros(n, bool)
        for k in range(n):
            for kd, P in ((LKD, LP), (RKD, RP)):
                for h in kd.query_ball_point(Q[k], max(WL[k], WR[k]) + 3.0):
                    if P[h, 1] < prof[k] - 3.0: under[k] = True; break
        depth = 1.1 if c["L"] < 30 else (1.5 if c["L"] < 80 else 1.9)
        clear = prof - depth - G
        piers = []
        if c["L"] >= 24:
            span = 26.0 if c["L"] < 120 else 34.0
            nsp = max(2, int(round(c["L"] / span)))
            for j in range(1, nsp):
                k0 = int(round(j * (n - 1) / nsp)); best = None
                for dk in range(0, 6):
                    for k in (k0 + dk, k0 - dk):
                        if 2 <= k < n - 2 and not under[max(0, k - 1):k + 2].any() and clear[k] > 2.2: best = k; break
                    if best is not None: break
                if best is not None: piers.append(best)
        kind = "road" if under.mean() > 0.3 else ("river" if np.median(clear) > 3.0 else "small")
        out.append(dict(n=c["name"], ids=c["ids"][:6], kind=kind, d=depth, rl=rl, rr=rr, tol=tol, _Q=Q, _clear=clear, _under=under, _L=c["L"],
                        p=[round(float(v), 2) for k in range(n) for v in (Q[k, 0], prof[k], Q[k, 1])],
                        wl=[int(round(v * 100)) for v in WL], wr=[int(round(v * 100)) for v in WR],
                        g=[int(round(v * 100)) for v in G], pier=piers))
        out[-1]["_lanes"] = lanes; out[-1]["_t"] = t; out[-1]["_prof"] = prof
        if bi % 20 == 0 or ONLY:
            print(f"  [{bi}] {c['name'] or '-'} L={c['L']:.0f} kind={kind} wl={np.median(WL):.1f} wr={np.median(WR):.1f} rl={rl} rr={rr} piers={len(piers)} rough={np.abs(np.diff(dat, 2)).max():.2f}->{np.abs(np.diff(prof, 2)).max():.3f} grade={np.abs(np.diff(prof)).max() / STEP * 100:.1f}%", flush=True)
    # 上下線が別の橋（つながっている側がある）: 橋脚の位置をそろえる（長い方の橋脚を、相手の中心線の一番近い点へ）
    done = set()
    for a in range(len(out)):
        if a in done or (out[a]["rl"] and out[a]["rr"]): continue
        Qa = out[a]["_Q"]; best = None
        for b in range(len(out)):
            if b == a or (out[b]["rl"] and out[b]["rr"]): continue
            Qb = out[b]["_Q"]; d = cKDTree(Qb).query(Qa)[0]
            if np.median(d) < 30 and (best is None or np.median(d) < best[0]): best = (np.median(d), b)
        if best is None: continue
        b = best[1]; done |= {a, b}
        src, dst = (a, b) if out[a]["_L"] >= out[b]["_L"] else (b, a)
        Qs = out[src]["_Q"]; Qd = out[dst]["_Q"]; kd = cKDTree(Qd); P = []
        for k in out[src]["pier"]:
            dd, j = kd.query(Qs[k])
            if dd < 40 and 2 <= j < len(Qd) - 2 and not out[dst]["_under"][max(0, j - 1):j + 2].any() and out[dst]["_clear"][j] > 2.2: P.append(int(j))
        out[dst]["pier"] = sorted(set(P)); out[dst]["kind"] = out[src]["kind"]
        # 縦断をそろえる（つながった路面の継ぎ目に段を作らない）: 相手の一番近い点との平均
        pa = out[a]["_prof"].copy(); pb = out[b]["_prof"].copy(); Qa = out[a]["_Q"]; Qb = out[b]["_Q"]
        da, ja = cKDTree(Qb).query(Qa); db, jb = cKDTree(Qa).query(Qb)
        na = np.where(da < 30, (pa + pb[ja]) / 2, pa); nb = np.where(db < 30, (pb + pa[jb]) / 2, pb)
        out[a]["_prof"] = na; out[b]["_prof"] = nb
    for o in out:
        P = np.array(o["p"]).reshape(-1, 3); P[:, 1] = o["_prof"]; o["p"] = [round(float(v), 2) for v in P.ravel()]
        Q = o["_Q"]; t = o["_t"]; prof = o["_prof"]
        for li in o["_lanes"]:
            p = T["lanes"][li]["p"]; s2, d2, e2 = project(Q, t, p[:, [0, 2]])
            for k in range(len(p)):
                if -0.5 <= s2[k] <= t[-1] + 0.5 and e2[k] < 15:
                    yy = float(np.interp(s2[k], t, prof))
                    if abs(p[k, 1] - yy) < o["tol"]: lane_fix[(li, k)] = yy
    for o in out:
        for k in [k for k in o if k.startswith("_")]: del o[k]
    json.dump({"v": 112, "b": out}, open(os.path.join(DATA, "bridges.json") if not os.environ.get("BK_OUT") else os.environ["BK_OUT"], "w"), ensure_ascii=False, separators=(",", ":"))
    print("wrote", len(out), "bridges; lane points", len(lane_fix), flush=True)
    if "--no-lanes" not in sys.argv and not ONLY:
        mv = 0
        for (li, k), yy in lane_fix.items():
            if abs(T["lanes"][li]["p"][k, 1] - yy) > 0.005: mv += 1
            T["lanes"][li]["p"][k, 1] = yy
        # 接続（交差点の中の線）の端も、つながる車線の端へ合わせる
        save(T, DATA); print("lanes saved, moved", mv, flush=True)


if __name__ == "__main__":
    main()
