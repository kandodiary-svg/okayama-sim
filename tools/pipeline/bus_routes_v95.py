"""v95: 岡山市内の路線バス（両備・岡電・宇野・中鉄）の走行経路を作り直す。定義: tools/work/bus/routes_v95.py
v93 (bus_routes_v93.py) の問題: 停留所の目安の座標が雑で、道の反対側の標柱に合わせて経路を「寄せた」ため、
  標柱の手前で U ターンしたり街区を 1 周したりする経路になり、青い案内帯がとんでもない軌道を描いた。
v95 の方法:
  1. 停留所 = OSM の同じ名前の標柱（実際の位置）。進行方向の左側（日本は左側通行で、標柱は左の歩道）にある標柱だけを候補にする。
  2. OSM の車道（一方通行を守る・転回しない・右左折に費用）を「辺単位のダイクストラ」で結び、停留所と via（通る道の目安）を Viterbi で選ぶ。
  3. できた経路を検査する: 急な折り返し（向きが 150 度以上変わる）・同じ所を 2 度通る（街区の 1 周）が 1 つでもあればエラー。
  4. 走る位置: 中心線をならし、左の縁石から 1.8m（PLATEAU の車道の範囲 KIND）。範囲の外は 両方向の道で中央線の左 1.75m。
     停留所の前後は標柱へ寄せる（前扉の横 0.5〜1m に縁石）。標柱は OSM の位置のまま（車道の上なら歩道の縁へ出す）。
  5. 岡山駅東口ののりばから出る系統は、西大寺線（data/bus.json）の構内の経路を借り、途中の停留所もそのまま使う。
高さ（y）と信号は tools/work/bus/fill_y.js（ブラウザ）で入れ、tools/work/bus/pack.py で data/bus_routes.json に。
使い方: OSM=/tmp/osm/osm_core/osm.json ROADS=/tmp/rd/roads_final.pkl python3 bus_routes_v95.py > /tmp/bus_routes_xz.json
"""
import os, sys, json, math, heapq, pickle
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, median_filter
LAT0, LON0 = 34.66551000032155, 133.91967999999633
KX = math.cos(math.radians(LAT0)) * 111320.0; KZ = 110540.0
def proj(lat, lon): return (lon - LON0) * KX, -(lat - LAT0) * KZ
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(REPO, "tools/work/bus")); from routes_v95 import ROUTES
d = json.load(open(os.environ.get("OSM", "/tmp/osm/osm_core/osm.json")))
ways, nodes = [], []
for e in d["elements"]:
    if e["type"] == "way" and "geometry" in e:
        ways.append(dict(id=e["id"], tags=e.get("tags", {}), xy=np.array([proj(g["lat"], g["lon"]) for g in e["geometry"]]), nodes=e.get("nodes", [])))
    elif e["type"] == "node":
        x, z = proj(e["lat"], e["lon"]); nodes.append(dict(id=e["id"], tags=e.get("tags", {}), x=x, z=z))
CLS = {"trunk": 1.0, "primary": 1.0, "secondary": 1.05, "tertiary": 1.1, "unclassified": 2.5, "residential": 5.0,
       "trunk_link": 1.0, "primary_link": 1.0, "secondary_link": 1.05, "tertiary_link": 1.1, "service": 1.6}
# 構内の道（service）を使ってよい所: 岡山駅西口の乗り場の島・岡山大学病院の中の転回場
SERVICE_ZONES = [(-320, -290, -110, -40), (0, 1440, 260, 1560)]
# 折り返し・同じ所を 2 度通るのを許す所（ターミナルの中を回る）: 東口・西口・大学病院
LOOP_ZONES = [(-200, -40, -60, 150), (-320, -290, -110, -40), (0, 1440, 260, 1560)]
def inz(x, z, Z): return any(a <= x <= c and b <= z <= d for a, b, c, d in Z)
def usable(t, xy=None):
    hw = t.get("highway")
    if hw not in CLS: return False
    if hw == "service":
        if xy is not None and all(inz(x, z, SERVICE_ZONES) for x, z in xy) and t.get("service") != "parking_aisle": return True   # 乗り場の島の道は access=no（バス専用）
        return t.get("bus") == "yes" or t.get("psv") == "yes"
    if t.get("access") in ("no", "private") and t.get("bus") != "yes" and t.get("psv") != "yes": return False
    return True
rw = [w for w in ways if usable(w["tags"], w["xy"]) and len(w["nodes"]) >= 2]
coord, adj = {}, {}
for wi, w in enumerate(rw):
    ns = w["nodes"]; xy = w["xy"]; t = w["tags"]
    ow = t.get("oneway"); fwd = ow != "-1"; bwd = not (ow in ("yes", "true", "1", "-1") or t.get("junction") == "roundabout") or ow == "-1"
    for k, nid in enumerate(ns): coord[nid] = np.array(xy[k], float)
    for a, b in zip(ns[:-1], ns[1:]):
        L = float(np.hypot(*(coord[a] - coord[b])))
        if L < 1e-6: continue
        if fwd: adj.setdefault(a, []).append((b, L, wi))
        if bwd: adj.setdefault(b, []).append((a, L, wi))
def turn_ang(pa, pb, pc):
    d1 = pb - pa; d2 = pc - pb; n1 = np.linalg.norm(d1); n2 = np.linalg.norm(d2)
    if n1 < 1e-6 or n2 < 1e-6: return 0.0
    return math.degrees(math.atan2((d1[0] * d2[1] - d1[1] * d2[0]) / (n1 * n2), (d1 @ d2) / (n1 * n2)))
def turn_cost(pa, pb, pc):
    th = turn_ang(pa, pb, pc)
    if abs(th) > 125: return 1e6
    if abs(th) < 30: return 0.0
    return 40.0 if th > 0 else 20.0       # 右折（+）は左折より重く
def dijkstra_all(src, dsts, limit=9000):
    """辺 src=(u,v,c0) から、辺の集合 dsts {(a,b): 補正} までの最短（全部見つかるか limit まで）"""
    pq = [(src[2], src[0], src[1])]; dist = {(src[0], src[1]): src[2]}; prev = {}; found = {}
    need = set(dsts)
    while pq and need:
        dd, u, v = heapq.heappop(pq)
        if dd > dist.get((u, v), 1e18): continue
        if (u, v) in need:
            need.discard((u, v)); path = [(u, v)]
            while path[-1] in prev: path.append(prev[path[-1]])
            path.reverse(); found[(u, v)] = (dd + dsts[(u, v)], path)
        if dd > limit: break
        bu = (u, v); acc = 0.0
        while acc < 12.0:
            acc += float(np.linalg.norm(coord[bu[1]] - coord[bu[0]]))
            if acc >= 12.0 or bu not in prev: break
            bu = prev[bu]
        pa = coord[bu[0]]
        for w_, L, wi in adj.get(v, []):
            if w_ == u: continue
            tc = turn_cost(coord[u], coord[v], coord[w_])
            if tc < 1e6 and abs(turn_ang(pa, coord[v], coord[w_])) > 125: tc = 1e6
            if tc >= 1e6: continue
            nd = dd + L * CLS[rw[wi]["tags"]["highway"]] + tc
            if nd < dist.get((v, w_), 1e18):
                dist[(v, w_)] = nd; prev[(v, w_)] = (u, v); heapq.heappush(pq, (nd, v, w_))
    return found
def dijkstra(src_edges, dst_edges, limit=12000):
    pq = []; dist = {}; prev = {}
    for u, v, c in src_edges:
        dist[(u, v)] = c; heapq.heappush(pq, (c, u, v))
    best = None
    while pq:
        dd, u, v = heapq.heappop(pq)
        if dd > dist.get((u, v), 1e18): continue
        if (u, v) in dst_edges:
            tot = dd + dst_edges[(u, v)]
            if best is None or tot < best[0]: best = (tot, (u, v))
        if best is not None and dd > best[0]: break
        if dd > limit: break
        # 来た向き: 12m 以上さかのぼった点から（交差点の中の短い辺を何本も使って鋭く折り返すのを防ぐ）
        bu = (u, v); acc = 0.0
        while acc < 12.0:
            acc += float(np.linalg.norm(coord[bu[1]] - coord[bu[0]]))
            if acc >= 12.0 or bu not in prev: break
            bu = prev[bu]
        pa = coord[bu[0]]
        for w_, L, wi in adj.get(v, []):
            if w_ == u: continue
            tc = turn_cost(coord[u], coord[v], coord[w_])
            if tc < 1e6 and abs(turn_ang(pa, coord[v], coord[w_])) > 125: tc = 1e6
            if tc >= 1e6: continue
            nd = dd + L * CLS[rw[wi]["tags"]["highway"]] + tc
            if nd < dist.get((v, w_), 1e18):
                dist[(v, w_)] = nd; prev[(v, w_)] = (u, v); heapq.heappush(pq, (nd, v, w_))
    if best is None: return None, None
    path = [best[1]]
    while path[-1] in prev: path.append(prev[path[-1]])
    path.reverse(); return best[0], path
E = [(a, b, wi) for a, lst in adj.items() for b, L, wi in lst]
Emid = np.array([(coord[a] + coord[b]) / 2 for a, b, _ in E]); ek = cKDTree(Emid)
def edge_near(p, rad):
    out = []
    for i in ek.query_ball_point(p, rad + 80):
        a, b, wi = E[i]; A = coord[a]; B = coord[b]; dd = B - A; L = np.linalg.norm(dd)
        if L < 1e-6: continue
        t = float(np.clip((p - A) @ dd / (L * L), 0, 1)); q = A + dd * t; dist = float(np.linalg.norm(p - q))
        if dist > rad: continue
        out.append(dict(a=a, b=b, wi=wi, t=t, q=q, dist=dist, L=L, dir=dd / L))
    return out
bs_nodes = [n for n in nodes if n["tags"].get("highway") == "bus_stop"]
# ---- 車道の範囲（KIND: 0 = 外、1 = 車道、2 = 歩道） ----
RD = pickle.load(open(os.environ.get("ROADS", "/tmp/rd/roads_final.pkl"), "rb")); KIND = RD["KIND"]; G0 = RD["grid"]
def kind(x, z):
    i = int((x - G0[0]) / G0[2]); j = int((z - G0[1]) / G0[2])
    return int(KIND[j, i]) if 0 <= j < KIND.shape[0] and 0 <= i < KIND.shape[1] else -1
def stop_cands(nm, hint, osm_nm=None):
    key = (osm_nm or nm).replace(" ", "")
    poles = [np.array([n["x"], n["z"]]) for n in bs_nodes if (n["tags"].get("name") or "").replace(" ", "") == key]
    if hint is not None: poles = [p for p in poles if np.hypot(*(p - np.array(hint, float))) < 40]
    cs = []
    for p in poles:
        en = edge_near(p, 26.0)
        if not en: continue
        dmin = min(c["dist"] for c in en)
        for c in en:
            left = np.array([c["dir"][1], -c["dir"][0]]); side = float((p - c["q"]) @ left)
            if side < 1.0: continue                         # 左側（歩道側）の標柱だけ
            if c["dist"] > dmin + 2.5: continue              # 標柱にいちばん近い車道（上下線が分かれた道で、向こう側の車線の標柱を使わない）
            c = dict(c, pole=p, cost=c["dist"] * 3); cs.append(c)
    cs.sort(key=lambda c: c["cost"]); return cs[:10], len(poles)
def via_cands(x, z, ang):
    v = np.array([math.cos(math.radians(ang)), math.sin(math.radians(ang))]); p = np.array([x, z], float)
    cs = [dict(c, pole=None, cost=c["dist"] * 2) for c in edge_near(p, 30.0) if c["dir"] @ v > 0.75]
    cs.sort(key=lambda c: c["cost"]); return cs[:8]
def leg(c1, c2):
    if c1["a"] == c2["a"] and c1["b"] == c2["b"] and c2["t"] >= c1["t"]:
        return (c2["t"] - c1["t"]) * c1["L"], [(c1["a"], c1["b"])]
    return dijkstra([(c1["a"], c1["b"], (1 - c1["t"]) * c1["L"])], {(c2["a"], c2["b"]): -(1 - c2["t"]) * c2["L"]})
BUS = json.load(open(os.path.join(REPO, "data/bus.json"), encoding="utf-8"))
BP = np.array([[p[0], p[2]] for p in BUS["path"]]); BS = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(BP, axis=0).T))])
def bus_at(s): return np.array([np.interp(s, BS, BP[:, 0]), np.interp(s, BS, BP[:, 1])])
def resample(xy, step):
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]); t = np.arange(0, s[-1], step); t = np.append(t, s[-1])
    return np.stack([np.interp(t, s, xy[:, 0]), np.interp(t, s, xy[:, 1])], 1), t
def nanmed(v, w):
    out = np.full(len(v), np.nan); h = w // 2
    for i in range(len(v)):
        sg = v[max(0, i - h):i + h + 1]; sg = sg[np.isfinite(sg)]
        if len(sg): out[i] = np.median(sg)
    return out
def arclen(P): return np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])

def lane_offset(Rs, ow_flags):
    """中心線 Rs（2m おき）→ 走る位置（左の縁石から 1.8m）"""
    tg = np.gradient(Rs, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9
    left_ = np.stack([tg[:, 1], -tg[:, 0]], 1); hd = np.unwrap(np.arctan2(tg[:, 1], tg[:, 0])); N_ = len(Rs)
    base = np.full(N_, np.nan)
    for i in range(N_):
        if kind(*Rs[i]) == 1: base[i] = 0.0; continue
        for o in np.arange(0.5, 8.01, 0.5):
            if kind(*(Rs[i] + left_[i] * o)) == 1: base[i] = o + 0.5; break
            if kind(*(Rs[i] - left_[i] * o)) == 1: base[i] = -o - 0.5; break
    def edge(i, sgn):
        if not np.isfinite(base[i]): return np.nan
        for o in np.arange(0.25, 25.0, 0.25):
            if kind(*(Rs[i] + left_[i] * (base[i] + o * sgn))) != 1: return o + sgn * base[i]
        return np.nan
    dL = np.array([edge(i, 1) for i in range(N_)]); dR = np.array([edge(i, -1) for i in range(N_)])
    onroad = np.isfinite(base)
    dLs = nanmed(dL, 41); dRs = nanmed(dR, 41); ow = ow_flags
    tgtL = dLs - 1.8
    offs = np.where(np.isfinite(tgtL), tgtL, 0.0)
    offs = np.where(~ow & np.isfinite(tgtL), np.clip(offs, 1.6, 12.0), offs)
    offs = np.where(onroad, offs, np.where(ow, 0.0, 1.75))
    offs = median_filter(offs, size=9, mode="nearest"); offs = gaussian_filter1d(offs, 5.0, mode="nearest")
    # 交差点（中心線の曲がり）の中は寄せを弱める（角を内側へ大回りしない）
    kc = np.abs(np.gradient(hd)) / 2.0
    corner = np.clip(gaussian_filter1d((kc > 0.03).astype(float), 4.0, mode="nearest") * 2.0, 0, 1)
    offs = offs * (1 - 0.25 * corner)
    out = Rs + left_ * offs[:, None]
    # 曲がり角は半径 10m 前後の弧に（中心線の角に車線の寄せを足すと、角でくの字に折れるため）
    out = np.stack([gaussian_filter1d(out[:, 0], 2.5, mode="nearest"), gaussian_filter1d(out[:, 1], 2.5, mode="nearest")], 1)
    return out

def check_path(P, name):
    """急な折り返し・同じ所を 2 度通る（街区の 1 周）を見つける"""
    errs = []
    s = arclen(P); tg = np.gradient(P, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9
    hd = np.unwrap(np.arctan2(tg[:, 1], tg[:, 0]))
    for i in range(len(P)):
        j = np.searchsorted(s, s[i] + 30)
        if inz(*P[i], LOOP_ZONES): continue
        if j < len(P) and abs(hd[j] - hd[i]) > math.radians(150): errs.append("折り返し @%d (%.0f,%.0f)" % (s[i], *P[i])); break
    kd = cKDTree(P)
    for i, j in kd.query_pairs(8.0):
        if abs(s[i] - s[j]) > 60 and not inz(*P[i], LOOP_ZONES): errs.append("同じ所を 2 度 @%d/%d (%.0f,%.0f)" % (s[i], s[j], *P[i])); break
    return errs

def build(R):
    start = R.get("start") or (None, 0)
    anchors, names, prefix, pre_stops = [], [], None, []
    if start[0] in ("station", "main"):
        bays = {b["ref"]: b for b in BUS["bays"]["station"]}; b = bays.get(R.get("bay")) or bays["13"]; pb = np.array([b["x"], b["z"]])
        def lside(s):
            t_ = bus_at(s + 1) - bus_at(s - 1); t_ /= np.linalg.norm(t_) + 1e-9; return float((pb - bus_at(s)) @ np.array([t_[1], -t_[0]]))
        cand = [s for s in np.arange(1.0, 180.0, 0.5) if lside(s) > 0]
        s0 = max(0.0, float(min(cand, key=lambda s: np.linalg.norm(bus_at(s) - pb))) - 1.0)
        send = float(start[1])
        prefix = np.array([bus_at(s) for s in np.arange(s0, send, 2.0)] + [bus_at(send)])
        pre_stops.append(dict(name="岡山駅", arc=0.0, pole=[b["x"], b["z"]], bay=R.get("bay")))
        for st in BUS["stops"]:
            if st["name"] in R.get("take", []):
                o = dict(name=st["name"], arc=round(st["arc"] - s0, 1), pole=st["pole"])
                if st.get("bay"): o["bay"] = st["bay"]; o["tenmaya"] = True
                pre_stops.append(o)
        e = prefix[-1]; tdir = prefix[-1] - prefix[-4]; tdir /= np.linalg.norm(tdir)
        first = []
        for c in edge_near(e + tdir * 22, 22.0):
            if c["dir"] @ tdir < 0.2: continue
            first.append(dict(c, pole=None, cost=c["dist"] + (1 - c["dir"] @ tdir) * 30))
        first.sort(key=lambda c: c["cost"]); anchors.append(("start", first[:8])); names.append("（構内の出口）")
    stops = R["stops"]; seq = []; synth = []
    # via の点は、経路の順に停留所のあいだへ入れる（停留所の目安の位置との距離で）
    vias = list(R.get("via_pts", []))
    items = [("stop", s) for s in stops]
    for v in vias:
        # いちばん近い 2 停留所のあいだ（簡単に: 前後の停留所の位置の線分に最も近いところ）
        P_ = []
        for kind_, s in items:
            if kind_ == "stop":
                cs, _ = stop_cands(s[0], s[1], s[2] if len(s) > 2 else None)
                P_.append(cs[0]["pole"] if cs else None)
            else: P_.append(np.array(s[:2], float))
        best = (1e18, len(items))
        pts = ([prefix[-1]] if prefix is not None else []) + P_
        off = 1 if prefix is not None else 0
        for k in range(len(pts) - 1):
            A, B = pts[k], pts[k + 1]
            if A is None or B is None: continue
            ab = B - A; t = np.clip((np.array(v[:2]) - A) @ ab / max(ab @ ab, 1e-9), 0, 1); dd = np.linalg.norm(A + ab * t - np.array(v[:2]))
            if dd < best[0]: best = (dd, k + 1 - off)
        items.insert(max(0, best[1]), ("via", v))
    for kind_, s in items:
        if kind_ == "stop":
            cs, npole = stop_cands(s[0], s[1], s[2] if len(s) > 2 else None)
            # この向きの標柱が OSM に無い停留所（反対向きの標柱だけ、または名前の標柱が無い）もある: hint か同じ名前の標柱の 30m 以内の車道を、
            # 費用 +80 の候補に加える（標柱は経路の左の縁石に立てる）。標柱のある側へ行くために街区を回る（v93 の誤り）より安くなる
            key = ((s[2] if len(s) > 2 and s[2] else s[0])).replace(" ", "")
            hs = [np.array(s[1], float)] if s[1] is not None else [np.array([n["x"], n["z"]]) for n in bs_nodes if (n["tags"].get("name") or "").replace(" ", "") == key]
            ss = [dict(c, pole=None, cost=c["dist"] * 3 + (80 if cs else 0)) for h in hs for c in edge_near(h, 30.0) if rw[c["wi"]]["tags"]["highway"] not in ("residential", "service", "unclassified")]
            ss.sort(key=lambda c: c["cost"]); seen = set(); ss2 = []
            for c in ss:
                if (c["a"], c["b"]) in seen: continue
                seen.add((c["a"], c["b"])); ss2.append(c)
            cs = cs + ss2[:12]
            if not cs: return None, "停留所 %s: 左側に合う標柱がない（同じ名前の標柱 %d 本）" % (s[0], npole)
            anchors.append(("stop", cs)); names.append(s[0])
        else:
            cs = via_cands(*s)
            if not cs: return None, "via %s: 向きの合う車道がない" % (s,)
            anchors.append(("via", cs)); names.append("via%s" % (s,))
    # Viterbi
    C = [a[1] for a in anchors]
    V = [[(c["cost"], None, None) for c in C[0]]]
    for si in range(1, len(C)):
        row = [(1e18, None, None) for _ in C[si]]
        dsts = {}
        for c2 in C[si]: dsts[(c2["a"], c2["b"])] = min(dsts.get((c2["a"], c2["b"]), 1e18), 0.0)
        for i, c1 in enumerate(C[si - 1]):
            if V[-1][i][0] >= 1e17: continue
            F = dijkstra_all((c1["a"], c1["b"], (1 - c1["t"]) * c1["L"]), dsts)
            for j2, c2 in enumerate(C[si]):
                if c1["a"] == c2["a"] and c1["b"] == c2["b"] and c2["t"] >= c1["t"]:
                    cost, path = (c2["t"] - c1["t"]) * c1["L"], [(c1["a"], c1["b"])]
                elif (c2["a"], c2["b"]) in F and not (c1["a"] == c2["a"] and c1["b"] == c2["b"]):
                    cost, path = F[(c2["a"], c2["b"])]; cost -= (1 - c2["t"]) * c2["L"]
                else: continue
                tot = V[-1][i][0] + cost + c2["cost"]
                if tot < row[j2][0]: row[j2] = (tot, i, path)
        if not row or min(r[0] for r in row) >= 1e17: return None, "道がつながらない: %s → %s" % (names[si - 1], names[si])
        V.append(row)
    j = int(np.argmin([r[0] for r in V[-1]])); sel = [None] * len(C); legs = [None] * len(C)
    for si in range(len(C) - 1, -1, -1):
        sel[si] = C[si][j]
        if si > 0: legs[si] = V[si][j][2]; j = V[si][j][1]
    pts = [sel[0]["q"]]; idx = [0]
    for si in range(1, len(sel)):
        for k, (u, v) in enumerate(legs[si]):
            if k == 0: continue
            pts.append(coord[u])
        pts.append(sel[si]["q"]); idx.append(len(pts) - 1)
    pts = np.array(pts); keep = [0]
    for i in range(1, len(pts)):
        if np.linalg.norm(pts[i] - pts[keep[-1]]) > 0.3: keep.append(i)
        elif i in idx: keep[-1] = keep[-1]
    remap = {}
    for n_, i in enumerate(keep): remap[i] = n_
    def rm(i):
        while i not in remap: i -= 1
        return remap[i]
    idx = [rm(i) for i in idx]; pts = pts[keep]
    arc = arclen(pts); anc_arc = [float(arc[i]) for i in idx]
    # 一方通行かどうか（辺の way から）
    seg_ow = []
    for si in range(1, len(sel)):
        for (u, v) in legs[si]:
            seg_ow.append((coord[u], coord[v], rw[[w for (b_, L, w) in adj[u] if b_ == v][0]]["tags"].get("oneway") in ("yes", "true", "1", "-1")))
    R2, rs = resample(pts, 2.0)
    Rs = np.stack([gaussian_filter1d(R2[:, 0], 1.5, mode="nearest"), gaussian_filter1d(R2[:, 1], 1.5, mode="nearest")], 1)
    sm = np.array([(a + b) / 2 for a, b, _ in seg_ow]); skd = cKDTree(sm)
    ow = np.array([seg_ow[skd.query(p)[1]][2] for p in Rs])
    out = lane_offset(Rs, ow)
    # 停留所: 標柱へ寄せる
    tg3 = np.gradient(out, axis=0); tg3 /= np.linalg.norm(tg3, axis=1)[:, None] + 1e-9; lf = np.stack([tg3[:, 1], -tg3[:, 0]], 1)
    arc2 = arclen(out); shift = np.zeros(len(out)); res_stops = []
    for si, (kd_, cs) in enumerate(anchors):
        if kd_ != "stop": continue
        c = sel[si]; k = int(np.argmin(np.abs(rs - anc_arc[si])))
        # 経路の左の縁石（車道 → 歩道の境目）。8m 以内に無ければ不明
        curb = None
        for o in np.arange(0.5, 8.01, 0.25):
            if kind(*(out[k] + lf[k] * o)) == 2 and kind(*(out[k] + lf[k] * (o - 0.5))) == 1: curb = o; break
        if c["pole"] is None:      # 標柱の無い停留所: 経路の左の縁石の上
            pole = out[k] + lf[k] * ((curb if curb is not None else 2.8) + 0.4)
        else:
            pole = np.array(c["pole"], float)
            # 標柱が縁石から 1m 以上奥（広い歩道の奥・植え込みの向こう）なら、同じ前後位置の縁石の上へ（前扉から乗り降りできる所）
            lat0 = float((pole - out[k]) @ lf[k])
            if curb is not None and lat0 > curb + 1.0: pole = pole - lf[k] * (lat0 - curb - 0.4)
        # 標柱が車道の上なら、歩道の縁まで外へ出す
        k = int(np.argmin(np.linalg.norm(out[max(0, k - 30):k + 30] - pole, axis=1))) + max(0, k - 30)
        for _ in range(40):
            if kind(*pole) != 1: break
            pole = pole + lf[k] * 0.25
        lat = float((pole - out[k]) @ lf[k]); along_k = float(arc2[k] + (pole - out[k]) @ tg3[k])
        want = float(np.clip(lat - 2.75, -1.2, 4.5))
        for jj in range(len(out)):
            dd = arc2[jj] - along_k
            if -50 < dd < 25:
                w = 1.0 if -14 < dd < 5 else ((dd + 50) / 36 if dd <= -14 else (25 - dd) / 20); w = w * w * (3 - 2 * w)
                if abs(want * w) > abs(shift[jj]): shift[jj] = want * w
        res_stops.append(dict(name=names[si], along=along_k, pole=[round(float(pole[0]), 2), round(float(pole[1]), 2)]))
    out = out + lf * shift[:, None]
    # 寄せたあとも前扉から標柱まで遠い（近い）停留所は、標柱を前扉の横 1.6m（経路の中心から 2.9m）へ動かす（広い路肩・植え込みの奥の標柱）
    tg4 = np.gradient(out, axis=0); tg4 /= np.linalg.norm(tg4, axis=1)[:, None] + 1e-9; lf4 = np.stack([tg4[:, 1], -tg4[:, 0]], 1)
    for rs_ in res_stops:
        p_ = np.array(rs_["pole"]); k = int(np.argmin(np.linalg.norm(out - p_, axis=1))); lat = float((p_ - out[k]) @ lf4[k])
        if lat > 3.5 or lat < 1.0:
            p_ = p_ + lf4[k] * (2.9 - lat); rs_["pole"] = [round(float(p_[0]), 2), round(float(p_[1]), 2)]; rs_["moved"] = round(lat - 2.9, 1)
        rs_["along"] = float(arclen(out)[k] + (p_ - out[k]) @ tg4[k])      # 前後の位置は寄せたあとの経路で測り直す
    # 終点の先 40m
    tend = out[-1] - out[-4]; tend /= np.linalg.norm(tend) + 1e-9
    out = np.concatenate([out, [out[-1] + tend * d_ for d_ in np.arange(2, 42, 2)]])
    head_len = 0.0
    if prefix is not None:
        # 構内の経路 → 3 次曲線 → 生成した経路（最初の 8m は捨てる）
        a0 = arclen(out); k1 = int(np.searchsorted(a0, 8.0))
        p0 = prefix[-1]; t0 = prefix[-1] - prefix[-2]; t0 /= np.linalg.norm(t0); p1 = out[k1]; t1 = out[k1 + 1] - out[k1]; t1 /= np.linalg.norm(t1)
        L = np.linalg.norm(p1 - p0) * 0.4
        bz = [(1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * (p0 + t0 * L) + 3 * (1 - u) * u * u * (p1 - t1 * L) + u ** 3 * p1 for u in np.linspace(0.1, 0.9, 9)]
        head = np.concatenate([prefix, np.array(bz)])
        head_len = arclen(np.concatenate([head, [out[k1]]]))[-1] - a0[k1]
        out = np.concatenate([head, out[k1:]])
    else:
        # 最初の停留所の手前 24m（運転の始まりは前扉を標柱の横に合わせた位置。経路はその後ろから）
        t0 = out[3] - out[0]; t0 /= np.linalg.norm(t0) + 1e-9
        out = np.concatenate([[out[0] - t0 * d_ for d_ in np.arange(24, 0, -2)], out]); head_len = 24.0
    aF = arclen(out)
    stops_out = [dict(name=s["name"], arc=0.0, pole=s["pole"], bay=s["bay"]) if s.get("bay") and not s.get("tenmaya") else
                 dict(name=s["name"], arc=s["arc"], pole=s["pole"], **({"bay": s["bay"]} if s.get("bay") else {})) for s in pre_stops]
    for s in res_stops:
        stops_out.append(dict(name=s["name"], arc=round(float(s["along"] + head_len), 1), pole=s["pole"]))
    # 停留所の順（距離）が単調か
    for a, b in zip(stops_out[:-1], stops_out[1:]):
        if b["arc"] <= a["arc"] + 15: return None, "停留所の順が逆／近すぎ: %s @%.0f → %s @%.0f" % (a["name"], a["arc"], b["name"], b["arc"])
    errs = check_path(out, R["id"])
    r = dict(path=[[round(float(x), 2), round(float(z), 2)] for x, z in out], stops=stops_out)
    synth = [names[si] for si, (k_, _) in enumerate(anchors) if k_ == "stop" and sel[si]["pole"] is None]
    if synth: r["synth"] = synth
    return r, ("; ".join(errs) if errs else None)

routes, log, bad = [], [], 0
only = os.environ.get("ONLY")
for R in ROUTES:
    key = R["id"] + ("_r" if R["dir"] == "in" else "")
    if only and key not in only.split(","): continue
    r, err = build(R)
    if r is None: log.append(key + " ERR " + err); bad += 1; continue
    if err: log.append(key + " WARN " + err); bad += 1
    r.update(key=key, id=R["id"], op=R["op"], no=R["no"], short=R["short"], name=R["name"], dest=R["dest"], via=R["via"], dir=R["dir"])
    routes.append(r)
    log.append(key + (" [標柱を補った: %s]" % ",".join(r["synth"]) if r.get("synth") else "") + " len %d " % r["stops"][-1]["arc"] + " ".join("%s@%d" % (s["name"], s["arc"]) for s in r["stops"]))
print("\n".join(log), file=sys.stderr)
json.dump(dict(routes=routes), sys.stdout, ensure_ascii=False)
