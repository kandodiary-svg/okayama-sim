"""v102: 線路と道路の立体交差の高さを直す（跨線橋が電車・架線に当たる・高架の下を車が通れない・踏切の段差）。

入力: data/traffic.json・traffic_pts.txt（lane_oppfix.py の後）・jr.json・geo_drive.txt・geo_ground.txt・scene.json
出力: 同じファイル（traffic・jr・geo_drive を書き換え）と data/lift.json（画面側の Lift が道路の形・壁を持ち上げる量）

1. 道路が線路の上を通る所（跨線橋）: 路面をレール面から 電化 6.6m・非電化 5.8m 以上にする（桁の下で約 5.2m / 4.5m。
   電車の屋根・下げた架線の高さ）。必要な高さから勾配 7% で前後へ下りる「下限」を、車線・交差点の中の線（conns）の
   つながりに沿って広げ、今の高さより高い所だけ上げる（ランプが延び、近い交差点は交差点ごと上がり、交わる道もランプで下りる）。
   同じ道（同じ名前・同じ区間の逆向き）の隣の車線とはほぼ水平に結ぶので、横断面は傾かない。
2. 踏切の段差（地上の線路と道路の高さの差 0.3〜1.6m）: 道路をレール面の高さまで上げる（同じやり方、勾配 7%）。
3. 線路が道路の上を通る所（高架・ガード）: 1. の後の路面から 桁の下 4.7m を取れるよう、線路を勾配 1.0%（新幹線）/ 1.5%（在来線）で
   上げる。駅のホーム（停車駅の前後）にかかる所は上げない（報告だけ）。高架の橋脚の高さも合わせる。
4. 走行格子（車・人が立つ高さ）: 上げた車線の近くの道路の升目を同じだけ上げる（上の段がある所は近い方の段）。
5. lift.json: 1m 升の上げ量 D・元の路面の高さ Y0・地面の高さ G（cm）。画面側の Lift がこれで道路・橋・柵・街灯などの頂点を
   持ち上げ（G〜Y0 の間は比例して伸ばす＝橋脚・擁壁が伸びる）、地上の道を持ち上げた所の縁に擁壁を立てる。
使い方: python3 rail_clearance.py <data_dir>   （RC_OUT=出力先）
"""
import json, os, sys, zlib, base64, heapq, collections, math
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
from lane_straighten import load, save

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "../../data")
OUT = os.environ.get("RC_OUT", DATA)
ELEC = {"shinkansen", "sanyo", "uno"}
CLR_OVER = {True: 6.6, False: 5.8}      # 跨線橋: 路面 − レール面（電化 / 非電化）
ROAD_G = 0.07                             # 道路の勾配の上限
RAIL_G = {"shinkansen": 0.010}            # 線路の勾配の上限（他は 1.5%）
HEAD = 4.7                                # 線路の桁の下と路面の間
DECK = {"hs": 1.95, "el": 1.95, "grade": 1.3}   # レール面から桁の下まで
PROTECT = 330.0                           # 停車駅の中心から（ホームの半分 + 余裕）は線路の高さを変えない


def rd(fn): return zlib.decompress(base64.b64decode(open(os.path.join(DATA, fn)).read().strip()))


# ---------------------------------------------------------------- 走行格子
def load_drive():
    sc = json.load(open(os.path.join(DATA, "scene.json"))); s = sc["drive"]; g = sc["ground"]
    graw = rd("geo_ground.txt"); gn = g["nx"] * g["nz"]
    lo = np.frombuffer(graw[:gn], np.uint8).astype(np.uint16); hi = np.frombuffer(graw[gn:2 * gn], np.uint8).astype(np.uint16)
    Hc = np.cumsum(np.cumsum((lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(g["nz"], g["nx"]), 0), 1)
    raw = rd("geo_drive.txt"); n = s["nx"] * s["nz"]
    lo = np.frombuffer(raw[:n], np.uint8).astype(np.uint16); hi = np.frombuffer(raw[n:2 * n], np.uint8).astype(np.uint16)
    E = (lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(s["nz"], s["nx"])
    nz_, nx_ = Hc.shape
    fi4 = 2 * np.arange(s["nx"]) + 1; i0 = np.minimum(fi4 >> 2, nx_ - 2); a = np.minimum(fi4 - 4 * i0, 4)
    fj4 = 2 * np.arange(s["nz"]) + 1; j0 = np.minimum(fj4 >> 2, nz_ - 2); b = np.minimum(fj4 - 4 * j0, 4)
    J = j0[:, None]; I = i0[None, :]; A = a[None, :]; B = b[:, None]
    P = (Hc[J, I] * (4 - A) + Hc[J, I + 1] * A) * (4 - B) + (Hc[J + 1, I] * (4 - A) + Hc[J + 1, I + 1] * A) * B
    pred = (P + 8) // 16 - 12
    H = E + pred
    K = np.frombuffer(raw[2 * n:3 * n], np.uint8).reshape(s["nz"], s["nx"])
    o = n * 3 + s["brow"] * s["bnz"]; c = s["up"]
    ui = np.frombuffer(raw[o:o + 4 * c], np.int32); uh = np.frombuffer(raw[o + 4 * c:o + 6 * c], np.int16).astype(np.int64); uk = np.frombuffer(raw[o + 6 * c:o + 7 * c], np.uint8)
    return dict(s=s, g=g, Hc=Hc, raw=raw, H=H, K=K, pred=pred, ui=ui, uh=uh, uk=uk, o=o, n=n)


def save_drive(D):
    s = D["s"]; n = D["n"]; raw = bytearray(D["raw"])
    E = D["H"] - D["pred"]
    assert np.abs(E).max() < 32768
    u = E.astype(np.int16).view(np.uint16).ravel()
    raw[:n] = (u & 255).astype(np.uint8).tobytes(); raw[n:2 * n] = (u >> 8).astype(np.uint8).tobytes()
    c = s["up"]; o = D["o"]
    raw[o + 4 * c:o + 6 * c] = D["uh"].astype(np.int16).tobytes()
    open(os.path.join(OUT, "geo_drive.txt"), "w").write(base64.b64encode(zlib.compress(bytes(raw), 9)).decode())


def ground_at(D, x, z):
    g = D["g"]; fx = (np.asarray(x) - g["x0"]) / g["step"]; fz = (np.asarray(z) - g["z0"]) / g["step"]
    i = np.clip(np.floor(fx).astype(int), 0, g["nx"] - 2); j = np.clip(np.floor(fz).astype(int), 0, g["nz"] - 2)
    tx = np.clip(fx - i, 0, 1); tz = np.clip(fz - j, 0, 1); H = D["Hc"]
    return ((H[j, i] * (1 - tx) + H[j, i + 1] * tx) * (1 - tz) + (H[j + 1, i] * (1 - tx) + H[j + 1, i + 1] * tx) * tz) / 100.0


# ---------------------------------------------------------------- 線路
def rails(JR):
    P = []; meta = []
    for li, l in enumerate(JR["lines"]):
        p = np.array(l["p"]).reshape(-1, 3); P.append(p)
        meta += [(li, k) for k in range(len(p))]
    return np.vstack(P), np.array(meta)


def protected(l, i):
    s = 2.0 * i
    return any(abs(s - st["s"]) < PROTECT for st in l.get("stops", []))


# ---------------------------------------------------------------- 道路の持ち上げ
# 持ち上げない所: 上下 2 段の道が重なる立体交差（上の段に下の段への開口部がある）。持ち上げると開口部が埋まり、路面が山のように盛り上がって壊れた
SKIP_AREAS = [(-3561.0, 1582.0, 45.0, "西バイパス（山陽本線の上、下の道への開口部がある交差点）")]
SRC = {}   # 持ち上げの元の点（線路の真上・踏切）: 点の番号 → 必要な高さ


def road_lift(T, JR, log=print):
    L = T["lanes"]; C = T["conns"]
    segs = [("l", i, e) for i, e in enumerate(L)] + [("c", i, e) for i, e in enumerate(C)]
    off = []; P = []; tag = []
    o = 0
    for kind, i, e in segs:
        p = e["p"]; off.append(o); o += len(p); P.append(p)
    P = np.vstack(P); N = len(P)
    seg_of = np.zeros(N, np.int64); idx_of = np.zeros(N, np.int64)
    for si, (kind, i, e) in enumerate(segs):
        a = off[si]; m = len(e["p"]); seg_of[a:a + m] = si; idx_of[a:a + m] = np.arange(m)
    RP, RM = rails(JR)
    rtree = cKDTree(RP[:, [0, 2]])
    d, ix = rtree.query(P[:, [0, 2]], distance_upper_bound=1.0)
    src = {}
    nlev = nover = 0
    for j in np.where(np.isfinite(d))[0]:
        li, k = RM[ix[j]]; l = JR["lines"][li]; ry = RP[ix[j], 1]; dy = P[j, 1] - ry
        el = l["el"][k] or l["key"] == "shinkansen"
        if dy > 1.6 or (dy > 0.8 and l["key"] == "shinkansen"):
            req = ry + CLR_OVER[l["key"] in ELEC]; nover += 1
        elif l["key"] != "shinkansen" and -1.6 <= dy < -0.25:
            req = ry - 0.03; nlev += 1          # 踏切: 道路をレール面へ
        else:
            continue
        if any(math.hypot(P[j, 0] - ax, P[j, 2] - az) < ar for ax, az, ar, _ in SKIP_AREAS): continue
        if req > P[j, 1] + 0.05: src[j] = max(src.get(j, -1e9), req)
    log("road over rail / level-crossing points", nover, nlev, "need lift", len(src))
    SRC.clear(); SRC.update(src)
    if not src: return np.zeros(N), P, segs, off
    # 近くの点だけでグラフを作る（持ち上げは 7% で 8m → 115m。交差点を越えて広がるので 400m）
    sp = P[list(src.keys())][:, [0, 2]]
    near = np.zeros(N, bool)
    for i in cKDTree(P[:, [0, 2]]).query_ball_point(sp, 400.0): near[i] = True
    nodes = np.where(near)[0]; loc = -np.ones(N, np.int64); loc[nodes] = np.arange(len(nodes))
    adj = collections.defaultdict(list)
    def link(a, b, w):
        if loc[a] < 0 or loc[b] < 0: return
        adj[a].append((b, w)); adj[b].append((a, w))
    for si, (kind, i, e) in enumerate(segs):
        a = off[si]; m = len(e["p"])
        if not near[a:a + m].any(): continue
        seg = np.hypot(*(np.diff(e["p"][:, [0, 2]], axis=0)).T)
        for k in range(m - 1): link(a + k, a + k + 1, seg[k])
    lane_off = {i: off[si] for si, (kind, i, e) in enumerate(segs) if kind == "l"}
    for si, (kind, i, e) in enumerate(segs):
        if kind != "c": continue
        a = off[si]; m = len(e["p"])
        if not near[a:a + m].any(): continue
        la = L[e["a"]]; lb = L[e["b"]]
        link(a, lane_off[e["a"]] + len(la["p"]) - 1, 0.0); link(a + m - 1, lane_off[e["b"]], 0.0)
    # 横のつながり: 同じ道（名前・区間）の隣の車線、交差点の中の線どうし・車線（同じ高さ ±1m・4m 以内）
    name = np.full(N, -1, np.int64); isconn = np.zeros(N, bool)
    for si, (kind, i, e) in enumerate(segs):
        a = off[si]; m = len(e["p"])
        if kind == "l": name[a:a + m] = e.get("nm") if e.get("nm") is not None else -2 - hash((min(e["fr"], e["to"]), max(e["fr"], e["to"]))) % 10 ** 9
        else: isconn[a:a + m] = True
    sub = P[nodes]
    pr = cKDTree(sub[:, [0, 2]]).query_pairs(4.0, output_type="ndarray")
    a = nodes[pr[:, 0]]; b = nodes[pr[:, 1]]
    # 進む向き（点ごと）
    dirs = np.zeros((N, 2))
    for si, (kind, i, e) in enumerate(segs):
        a_ = off[si]; m = len(e["p"])
        if m < 2 or not near[a_:a_ + m].any(): continue
        d_ = np.gradient(e["p"][:, [0, 2]], axis=0); dirs[a_:a_ + m] = d_ / np.maximum(1e-6, np.hypot(d_[:, 0], d_[:, 1]))[:, None]
    ok = (np.abs(P[a, 1] - P[b, 1]) < 1.0) & (seg_of[a] != seg_of[b])
    same = (name[a] == name[b]) & (name[a] != -1)
    v_ = P[b][:, [0, 2]] - P[a][:, [0, 2]]
    along = np.abs((v_ * dirs[a]).sum(1))
    hd = np.hypot(v_[:, 0], v_[:, 1])
    # 同じ道の隣の車線（真横）はほぼ水平に結ぶ。交差点の中の線と他の線は、ふつうの勾配で結ぶ（横づたいに遠くまで広がらない）
    lat = ok & same & (along < 1.0)
    cn = ok & ~lat & (isconn[a] | isconn[b])
    # 重さは前後の距離 ＋ 横の距離の 1/4（横づたいに前へ進むと安く遠くまで広がるので、前後の分は勾配どおり）
    for x, y, w, al in zip(a[lat], b[lat], hd[lat], along[lat]): link(x, y, al + 0.25 * w)
    for x, y, w in zip(a[cn], b[cn], hd[cn]): link(x, y, w)
    ok = lat | cn
    # 道の横断（同じ道の上り・下りの車線、14m 以内）はほぼ水平に結ぶ。上り・下りの持ち上げ量が違うと路面に 30cm 前後の段ができた
    pr2 = cKDTree(sub[:, [0, 2]]).query_pairs(14.0, output_type="ndarray")
    a2 = nodes[pr2[:, 0]]; b2 = nodes[pr2[:, 1]]
    v2 = P[b2][:, [0, 2]] - P[a2][:, [0, 2]]; hd2 = np.hypot(v2[:, 0], v2[:, 1])
    al2 = np.abs((v2 * dirs[a2]).sum(1))
    cross = ((np.abs(P[a2, 1] - P[b2, 1]) < 1.0) & (seg_of[a2] != seg_of[b2]) & (name[a2] == name[b2]) & (name[a2] != -1)
             & (al2 < 1.5) & (np.abs((dirs[a2] * dirs[b2]).sum(1)) > 0.9) & ~isconn[a2] & ~isconn[b2])
    for x, y, w, al in zip(a2[cross], b2[cross], hd2[cross], al2[cross]): link(x, y, al + 0.05 * w)
    log("cross-road links", int(cross.sum()))
    log("graph nodes", len(nodes), "lateral links", int(ok.sum()))
    # 下限の高さを広げる（最大値を保つダイクストラ: v(q) = v(p) − 勾配 × 距離）
    v = {}
    h = [(-r, j) for j, r in src.items()]; heapq.heapify(h)
    for j, r in src.items(): v[j] = r
    while h:
        nr, j = heapq.heappop(h); r = -nr
        if v.get(j, -1e9) > r + 1e-9: continue
        if r <= P[j, 1] + 0.01 and j not in src: continue     # これ以上は上げなくてよい
        for q, w in adj[j]:
            rq = r - ROAD_G * w
            if rq > v.get(q, -1e9) + 1e-6 and rq > P[q, 1] + 0.01:
                v[q] = rq; heapq.heappush(h, (-rq, q))
    dl = np.zeros(N)
    for j, r in v.items(): dl[j] = max(0.0, r - P[j, 1])
    log("lifted points", int((dl > 0.02).sum()), "max lift %.2fm" % dl.max())
    return dl, P, segs, off


def apply_road(T, dl, P, segs, off):
    for si, (kind, i, e) in enumerate(segs):
        a = off[si]; m = len(e["p"])
        d = dl[a:a + m]
        if (d > 0.005).any(): e["p"] = e["p"].copy(); e["p"][:, 1] += d


# ---------------------------------------------------------------- 線路の持ち上げ
def rail_lift(T, JR, log=print):
    pts = np.vstack([e["p"] for e in T["lanes"] + T["conns"]])
    tree = cKDTree(pts[:, [0, 2]])
    raised = []; blocked = []
    for li, l in enumerate(JR["lines"]):
        p = np.array(l["p"]).reshape(-1, 3); n = len(p)
        need = np.full(n, -1e9)
        for k, near in enumerate(tree.query_ball_point(p[:, [0, 2]], 1.0)):
            if not near: continue
            ry = p[k, 1]; el = l["el"][k] or l["key"] == "shinkansen"
            for j in near:
                dy = pts[j, 1] - ry
                if dy > -1.6 and l["key"] != "shinkansen": continue          # 踏切・跨線橋
                if dy > -0.8: continue
                deck = DECK["hs"] if l["key"] == "shinkansen" else (DECK["el"] if el else DECK["grade"])
                need[k] = max(need[k], pts[j, 1] + HEAD + deck)
        if not (need > p[:, 1] + 0.05).any(): continue
        g = RAIL_G.get(l["key"], 0.015) * 2.0             # 点は 2m おき
        env = need.copy()
        for k in range(1, n): env[k] = max(env[k], env[k - 1] - g)
        for k in range(n - 2, -1, -1): env[k] = max(env[k], env[k + 1] - g)
        def solve(need):
            # 上げ量の空間で広げる（今の縦断の形はそのまま、上げ量の変化だけを勾配の上限以内にする）
            env = np.maximum(0, need - p[:, 1])
            for k in range(1, n): env[k] = max(env[k], env[k - 1] - g)
            for k in range(n - 2, -1, -1): env[k] = max(env[k], env[k + 1] - g)
            return env
        dr = solve(need)
        # 停車駅の範囲にかかる上げは、その原因の要求ごと捨てる（駅の手前で段差を作らない）
        for _ in range(20):
            bad = [k for k in np.where(dr > 0.02)[0] if protected(l, k)]
            if not bad: break
            for b in bad[:1]:
                for k in np.where(need > p[:, 1])[0]:
                    reach = (need[k] - p[k, 1]) / g + 2
                    if abs(k - b) <= reach:
                        blocked.append((l["key"], li, float(p[k, 0]), float(p[k, 2]), float(need[k] - p[k, 1]))); need[k] = -1e9
            dr = solve(need)
        if not (dr > 0.02).any(): continue
        p[:, 1] += dr
        l["p"] = [round(float(v), 2) for v in p.ravel()]
        # 地上の区間を 0.8m 以上上げた所は高架（床版・高欄）にする
        el = list(l["el"]); newel = 0
        for k in np.where(dr > 0.8)[0]:
            if not el[k]: el[k] = 1; newel += 1
        l["el"] = el
        raised.append((l["key"], li, float(dr.max()), int((dr > 0.02).sum()), newel, dr))
        log("  rail", l["key"], li, "raised max %.2fm over %d pts (%d new viaduct pts)" % (dr.max(), (dr > 0.02).sum(), newel))
    for b in blocked: log("  NOT raised (station):", b)
    return raised, blocked


def fix_piers(JR, raised, log=print):
    if not raised: return
    lines = {li: np.array(JR["lines"][li]["p"]).reshape(-1, 3) for (_, li, _, _, _, _) in raised}
    drs = {li: dr for (_, li, _, _, _, dr) in raised}
    allp = np.vstack([lines[li] for li in lines]); alld = np.concatenate([drs[li] for li in lines])
    tree = cKDTree(allp[:, [0, 2]])
    piers = JR["piers"]; nfix = 0
    d, ix = tree.query(np.array([[q[0], q[1]] for q in piers]), distance_upper_bound=4.0)
    for q, dd, j in zip(piers, d, ix):
        if np.isfinite(dd) and alld[j] > 0.02: q[3] = round(q[3] + float(alld[j]), 2); nfix += 1
    # 新しく高架にした所に 20m おきの橋脚
    nnew = 0
    for (_, li, _, _, _, dr) in raised:
        l = JR["lines"][li]; p = lines[li]; last = -1e9
        for k in np.where(dr > 0.8)[0]:
            if k * 2.0 - last < 20: continue
            last = k * 2.0
            if np.isfinite(tree.query([[p[k, 0], p[k, 2]]], distance_upper_bound=0.1)[0][0]) and any(math.hypot(q[0] - p[k, 0], q[1] - p[k, 2]) < 8 for q in piers[-50:]): continue
            a = max(0, k - 1); b = min(len(p) - 1, k + 1); yaw = math.atan2(p[b, 2] - p[a, 2], p[b, 0] - p[a, 0])
            g0 = p[k, 1] - dr[k] - 0.3
            piers.append([round(float(p[k, 0]), 2), round(float(p[k, 2]), 2), round(float(g0), 2), round(float(p[k, 1] - 2.0), 2), round(-yaw, 3)]); nnew += 1
    log("piers adjusted", nfix, "added", nnew)


# ---------------------------------------------------------------- 格子（走行・画面）
def rasters(D, dl, P, log=print, JR=None):
    s = D["s"]; m = dl > 0.02
    if not m.any(): return [], 0
    pts = P[m]
    # 持ち上げた点のまとまりごとに 1m の升（外へ 6m）
    lab = -np.ones(len(pts), int); c = 0; tr = cKDTree(pts[:, [0, 2]])
    for i in range(len(pts)):
        if lab[i] >= 0: continue
        st = [i]; lab[i] = c
        while st:
            k = st.pop()
            for j in tr.query_ball_point(pts[k, [0, 2]], 12):
                if lab[j] < 0: lab[j] = c; st.append(j)
        c += 1
    alltree = cKDTree(P[:, [0, 2]])
    U = {int(k): i for i, k in enumerate(D["ui"])}
    out = []; ncell = 0; cl_list = []
    for ci in range(c):
        q = pts[lab == ci]
        x0 = math.floor(q[:, 0].min()) - 8; x1 = math.ceil(q[:, 0].max()) + 8
        z0 = math.floor(q[:, 2].min()) - 8; z1 = math.ceil(q[:, 2].max()) + 8
        nx = x1 - x0; nz = z1 - z0
        X, Z = np.meshgrid(np.arange(nx) + x0 + 0.5, np.arange(nz) + z0 + 0.5)
        X = X.ravel(); Z = Z.ravel()
        # 近い 8 点（車線・交差点の中の線の全部の点）の重み付き平均: 上げ量・元の高さ。同じ所に高さの違う道（上下の段）がある時は
        # 一番近い点の高さ ±1.5m の点だけ使う
        dd, jj = alltree.query(np.c_[X, Z], k=8, distance_upper_bound=9.0)
        Dl = np.zeros(len(X)); Y0 = np.full(len(X), np.nan)
        for r in range(len(X)):
            ok = np.isfinite(dd[r])
            if not ok.any(): continue
            js = jj[r][ok]; ds = dd[r][ok]
            yref = P[js[0], 1]; sel = np.abs(P[js, 1] - yref) < 1.5
            # 持ち上げる道の点がある時はその段を優先
            if (dl[js] > 0.02).any():
                yref = P[js[np.argmax(dl[js] > 0.02)], 1]; sel = np.abs(P[js, 1] - yref) < 1.5
            w = 1.0 / np.maximum(ds[sel], 0.5) ** 2
            Dl[r] = float((dl[js[sel]] * w).sum() / w.sum()); Y0[r] = float((P[js[sel], 1] * w).sum() / w.sum())
        # 走行格子の升目（2m）: 道路・歩道（種類 1・2）で、高さが Y0 に近い段だけ
        di = np.floor((X - s["x0"]) / s["step"]).astype(int); dj = np.floor((Z - s["z0"]) / s["step"]).astype(int)
        kk = D["K"][dj, di]; kidx = dj * s["nx"] + di
        hb = D["H"][dj, di] / 100.0
        hu = np.array([D["uh"][U[k]] / 100.0 if k in U else np.nan for k in kidx])
        uku = np.array([D["uk"][U[k]] if k in U else 255 for k in kidx])
        use_up = np.isfinite(hu) & (np.abs(hu - Y0) < np.abs(hb - Y0))
        lev_h = np.where(use_up, hu, hb); lev_k = np.where(use_up, uku, kk)
        road = np.isin(lev_k, (1, 2, 3, 4, 5, 6)) & (np.abs(lev_h - Y0) < 1.6) & (Dl > 0.02)
        G = np.where(use_up, hb, ground_at(D, X, Z))
        G = np.minimum(G, Y0)
        # 道路の升目の外 2.5m まで（高欄・擁壁・橋の縁）は最寄りの道路の升目の値
        Dr = np.where(road, Dl, 0.0)
        rt = np.where(road)[0]
        if len(rt):
            t2 = cKDTree(np.c_[X[rt], Z[rt]]); d2, j2 = t2.query(np.c_[X, Z], distance_upper_bound=2.5)
            edge = ~road & np.isfinite(d2)
            Dr[edge] = Dr[rt[j2[edge]]]; Y0 = np.where(edge, Y0[rt[np.minimum(j2, len(rt) - 1)]], Y0)
        Dr = np.where(Dr > 0.02, Dr, 0.0)
        # 地上の道を持ち上げた升（擁壁が立つ）は、線路の中心から 3.2m 以内には広げない（擁壁が線路の砂利・架線柱に食い込んでいた）
        if JR is not None:
            RP_ = rails(JR)[0]; dr_, _ = cKDTree(RP_[:, [0, 2]]).query(np.c_[X, Z], distance_upper_bound=3.2)
            Dr = np.where(np.isfinite(dr_) & ~road & ~use_up & (Y0 - G < 0.8), 0.0, Dr)   # 道の升そのもの（踏切）は残す
        # 升の値をならす（同じ段の隣の升 3x3 の平均を 8 回、σ≈2m）。車線ごとの持ち上げ量の違い（交差点の中の線どうしなど）で
        # 路面に 15〜30cm の段ができ、白線が折れて見えた。車線の点もならした値に合わせる（下の pts_fix）
        Dg = Dr.reshape(nz, nx); Yg = np.nan_to_num(Y0, nan=-99).reshape(nz, nx); M = Dg > 0
        for _ in range(8):
            acc = np.zeros_like(Dg); cnt = np.zeros_like(Dg)
            for dj_ in (-1, 0, 1):
                for di_ in (-1, 0, 1):
                    Ds_ = np.roll(np.roll(Dg, dj_, 0), di_, 1); Ys_ = np.roll(np.roll(Yg, dj_, 0), di_, 1); Ms_ = np.roll(np.roll(M, dj_, 0), di_, 1)
                    ok_ = Ms_ & (np.abs(Ys_ - Yg) < 0.3)
                    acc += np.where(ok_, Ds_, 0.0); cnt += ok_
            Dg = np.where(M & (cnt > 0), acc / np.maximum(cnt, 1), 0.0)
        # 線路の真上の点（持ち上げの元）の近く 3m は元の値より下げない（線路との間を保つ）
        sp_ = np.array([P[j_] for j_ in SRC if x0 <= P[j_, 0] < x0 + nx and z0 <= P[j_, 2] < z0 + nz]).reshape(-1, 3)
        if len(sp_):
            dsrc, _ = cKDTree(sp_[:, [0, 2]]).query(np.c_[X, Z], distance_upper_bound=3.0)
            near_ = np.isfinite(dsrc).reshape(nz, nx) & M
            Dg = np.where(near_, np.maximum(Dg, Dr.reshape(nz, nx)), Dg)
        Dr = Dg.ravel()
        Dl = np.where(road, Dr, Dl)
        cl_list.append((x0, z0, nx, nz, Dr.copy(), np.nan_to_num(Y0, nan=-99).copy()))
        grade = road & ~use_up & (Y0 - G < 0.8)     # 地上の道を持ち上げた所（縁に擁壁）
        # 走行格子へ（2m 升の中の 1m 升の平均）
        upd = collections.defaultdict(list)
        for r in np.where(road)[0]: upd[(int(kidx[r]), bool(use_up[r]))].append(Dl[r])
        for (k, up), lst in upd.items():
            dv = int(round(np.mean(lst) * 100))
            if up: D["uh"][U[k]] += dv
            else: D["H"].ravel()[k] += dv
        ncell += len(upd)
        out.append(dict(x0=int(x0), z0=int(z0), nx=int(nx), nz=int(nz),
                        D=np.round(Dr * 100).astype(int).tolist(), Y0=np.round(np.nan_to_num(Y0, nan=-99) * 100).astype(int).tolist(),
                        G=np.round(np.nan_to_num(G, nan=-99) * 100).astype(int).tolist(), A=grade.astype(int).tolist()))
    # 車線・交差点の中の線の点の持ち上げ量を、ならした升の値に合わせる（同じ段の升だけ）
    nfix = 0
    for (x0, z0, nx, nz, Dr, Yr) in cl_list:
        sel = np.where((P[:, 0] >= x0) & (P[:, 0] < x0 + nx) & (P[:, 2] >= z0) & (P[:, 2] < z0 + nz) & (dl > 0.02))[0]
        for j in sel:
            k = int(P[j, 2] - z0) * nx + int(P[j, 0] - x0)
            if Dr[k] > 0.02 and abs(Yr[k] - P[j, 1]) < 0.5: dl[j] = max(Dr[k], SRC[j] - P[j, 1]) if j in SRC else Dr[k]; nfix += 1
    log("lift rasters", len(out), "drive cells", ncell, "lane points matched", nfix)
    return out, ncell


def compact(r):
    """lift.json を小さく: 上げ量 0 の行を省く（行ごとに [行番号, 開始列, 値...]）"""
    nx = r["nx"]; rows = []
    for j in range(r["nz"]):
        a = j * nx
        d = r["D"][a:a + nx]
        nzr = [i for i, v in enumerate(d) if v]
        if not nzr: continue
        i0, i1 = nzr[0], nzr[-1] + 1
        rows.append([j, i0, d[i0:i1], r["Y0"][a + i0:a + i1], r["G"][a + i0:a + i1], r["A"][a + i0:a + i1]])
    return dict(x0=r["x0"], z0=r["z0"], nx=nx, nz=r["nz"], rows=rows)


def bus_paths(dl, P, log=print):
    """バスの経路（bus.json・bus_routes.json の path は高さ付き）も、近くの車線の上げ量だけ上げる"""
    m = dl > 0.02
    if not m.any(): return
    tree = cKDTree(P[:, [0, 2]])
    def fix(path):
        a = np.asarray(path, float); n = 0
        if a.ndim != 2 or a.shape[1] != 3: return 0
        d, j = tree.query(a[:, [0, 2]], k=6, distance_upper_bound=4.0)
        for r in range(len(a)):
            ok = np.isfinite(d[r])
            if not ok.any(): continue
            js = j[r][ok]; sel = np.abs(P[js, 1] - a[r, 1]) < 1.5
            if not sel.any(): continue
            dv = float(dl[js[sel]].max())
            if dv > 0.02: path[r][1] = round(path[r][1] + dv, 2); n += 1
        return n
    n = 0
    b = json.load(open(os.path.join(DATA, "bus.json")))
    n += fix(b["path"]); json.dump(b, open(os.path.join(OUT, "bus.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    br = json.load(open(os.path.join(DATA, "bus_routes.json")))
    for r in br["routes"]: n += fix(r["path"])
    json.dump(br, open(os.path.join(OUT, "bus_routes.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    log("bus path points lifted", n)


def main():
    T = load(DATA)
    for e in T["lanes"] + T["conns"]: e["p"] = np.asarray(e["p"], float)
    JR = json.load(open(os.path.join(DATA, "jr.json")))
    D = load_drive()
    dl, P, segs, off = road_lift(T, JR)
    R, nc = rasters(D, dl, P, JR=JR)          # dl を升の値に合わせてから道に当てる
    apply_road(T, dl, P, segs, off)
    raised, blocked = rail_lift(T, JR)
    fix_piers(JR, raised)
    json.dump(dict(note="v102 rail_clearance.py: 道路を持ち上げる量（1m 升、cm）。D=上げ量 Y0=元の路面 G=地面 A=地上の道（縁に擁壁）",
                   rasters=[compact(r) for r in R],
                   rail=[dict(line=k, li=li, max=round(m, 2)) for (k, li, m, n, ne, dr) in raised],
                   blocked=[dict(line=b[0], x=round(b[2]), z=round(b[3]), need=round(b[4], 2)) for b in blocked]),
              open(os.path.join(OUT, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    bus_paths(dl, P)
    save(T, OUT)
    save_drive(D)
    json.dump(JR, open(os.path.join(OUT, "jr.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("written", OUT)


if __name__ == "__main__":
    main()
