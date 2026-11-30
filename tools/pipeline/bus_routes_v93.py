"""v93: 岡山市内の路線バス（両備・岡電・宇野・中鉄）の走行経路をまとめて作る（bus_route.py の方法を系統ごとに使う）。
停留所の順: tools/work/bus/routes_def.js（各社の主な系統を参考に、再現範囲の中を簡略化）。標柱: OSM の bus_stop（同じ名前）。
道路: OSM の車道（一方通行を守る・転回しない）を「辺単位のダイクストラ」（右左折に費用）で結び、Viterbi で標柱の候補を選ぶ。
走る位置: 中心線をならし、左の縁石から 1.8m（PLATEAU の車道の範囲 roads_final の KIND 格子。範囲の外は 両方向の道で中央線の左 1.75m）。
停留所の前後は縁石へ寄せる。岡山駅東口ののりばから出る系統は、西大寺線（data/bus.json）の構内の経路を借りて交差点から先をつなぐ。
高さ（y）はここでは入れない（ブラウザで Car.hAt を使って入れる: tools/work/bus/fill_y.js）。
使い方: OSM=/path/osm.json ROADS=/path/roads_final.pkl python3 bus_routes_v93.py > /tmp/bus_routes_xz.json
"""
import os, sys, json, math, heapq, re
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, median_filter
LAT0, LON0 = 34.66551000032155, 133.91967999999633   # common.py と同じ（岡山駅前駅）
KX = math.cos(math.radians(LAT0)) * 111320.0; KZ = 110540.0
def proj(lat, lon): return (lon - LON0) * KX, -(lat - LAT0) * KZ
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
d = json.load(open(os.environ.get("OSM", "/tmp/osm/osm_core/osm.json")))
ways, nodes = [], []
for e in d["elements"]:
    if e["type"] == "way" and "geometry" in e:
        ways.append(dict(id=e["id"], tags=e.get("tags", {}), xy=np.array([proj(g["lat"], g["lon"]) for g in e["geometry"]]), nodes=e.get("nodes", [])))
    elif e["type"] == "node":
        x, z = proj(e["lat"], e["lon"]); nodes.append(dict(id=e["id"], tags=e.get("tags", {}), x=x, z=z))
# 停留所の定義（JS の配列をそのまま読む）
src = open(os.path.join(REPO, "tools/work/bus/routes_def.js"), encoding="utf-8").read()
src = src[src.index("["):src.rindex("]") + 1]
src = re.sub(r"//[^\n]*", "", src)
src = re.sub(r"([{,]\s*)([A-Za-z_]+)\s*:", r'\1"\2":', src)
src = re.sub(r",\s*([}\]])", r"\1", src)
DEFS = json.loads(src)

CLS = {"trunk": 1.0, "primary": 1.0, "secondary": 1.05, "tertiary": 1.1, "unclassified": 2.2, "residential": 4.0,
       "trunk_link": 1.0, "primary_link": 1.0, "secondary_link": 1.05, "tertiary_link": 1.1, "service": 1.6}
def usable(t):
    hw = t.get("highway")
    if hw not in CLS: return False
    if hw == "service": return t.get("bus") == "yes" or t.get("psv") == "yes"
    if t.get("access") in ("no", "private") and t.get("bus") != "yes" and t.get("psv") != "yes": return False
    return True
rw = [w for w in ways if usable(w["tags"]) and len(w["nodes"]) >= 2]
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
def turn_cost(pa, pb, pc):
    d1 = pb - pa; d2 = pc - pb; n1 = np.linalg.norm(d1); n2 = np.linalg.norm(d2)
    if n1 < 1e-6 or n2 < 1e-6: return 0.0
    th = math.degrees(math.atan2((d1[0] * d2[1] - d1[1] * d2[0]) / (n1 * n2), (d1 @ d2) / (n1 * n2)))
    if abs(th) > 150: return 1e6
    if abs(th) < 30: return 0.0
    return 25.0 if th > 0 else 10.0
def dijkstra(src_edges, dst_edges):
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
        if dd > 40000: break
        for w_, L, wi in adj.get(v, []):
            if w_ == u: continue
            tc = turn_cost(coord[u], coord[v], coord[w_])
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
def snap_candidates(p, rad=35.0, strict=False):
    out = []
    for i in ek.query_ball_point(p, rad + 60):
        a, b, wi = E[i]; A = coord[a]; B = coord[b]; dd = B - A; L = np.linalg.norm(dd)
        if L < 1e-6: continue
        t = float(np.clip((p - A) @ dd / (L * L), 0, 1)); q = A + dd * t; dist = float(np.linalg.norm(p - q))
        if dist > rad: continue
        left = np.array([dd[1], -dd[0]]) / L; side = float((p - q) @ left); pole = p; pen = 0.0
        if side < 0 and dist > 1.5:
            if strict: continue
            pole = q + left * max(4.0, dist); pen = 80.0
        out.append(dict(a=a, b=b, wi=wi, t=t, q=q, dist=dist, L=L, pole=pole, pen=pen))
    out.sort(key=lambda c: c["dist"] + c["pen"]); return out[:8]
bs_nodes = [n for n in nodes if n["tags"].get("highway") == "bus_stop" or (n["tags"].get("public_transport") == "platform" and n["tags"].get("bus") == "yes")]
def stop_cands(nm, x, z, osm_nm):
    p0 = np.array([x, z], float); key = (osm_nm or nm).replace(" ", "")
    poles = [np.array([n["x"], n["z"]]) for n in bs_nodes if (n["tags"].get("name") or "").replace(" ", "") == key and math.hypot(n["x"] - x, n["z"] - z) < 70]
    if not poles: poles = [p0]
    cs = []
    for q in poles: cs += snap_candidates(q)
    if not cs: cs = snap_candidates(p0, 70.0)
    cs.sort(key=lambda c: c["dist"] + c["pen"]); return cs[:8]
def leg(c1, c2):
    if c1["a"] == c2["a"] and c1["b"] == c2["b"] and c2["t"] >= c1["t"]:
        return (c2["t"] - c1["t"]) * c1["L"], [(c1["a"], c1["b"])]
    return dijkstra([(c1["a"], c1["b"], (1 - c1["t"]) * c1["L"])], {(c2["a"], c2["b"]): -(1 - c2["t"]) * c2["L"]})
# ---- 車道の範囲（左の縁石を測る） ----
import pickle
RD = pickle.load(open(os.environ.get("ROADS", "/tmp/rd/roads_final.pkl"), "rb")); KIND = RD["KIND"]; G0 = RD["grid"]
def kind(x, z):
    i = int((x - G0[0]) / G0[2]); j = int((z - G0[1]) / G0[2])
    return KIND[j, i] if 0 <= j < KIND.shape[0] and 0 <= i < KIND.shape[1] else -1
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

def build(defn, rev):
    stops = [s for s in (defn["stops"][::-1] if rev else defn["stops"]) if not (len(s) > 4 and s[4] and s[4] != ("in" if (rev or defn.get("inOnly")) else "out"))]
    names = [s[0] for s in stops]
    C = [stop_cands(s[0], s[1], s[2], s[3] if len(s) > 3 else None) for s in stops]
    bay = None if rev or defn.get("inOnly") else defn.get("bay")
    prefix = None
    if bay:
        bays = {b["ref"]: b for b in BUS["bays"]["station"]}; b = bays.get(bay) or bays["13"]; pb = np.array([b["x"], b["z"]])
        s0 = max(0.0, float(BS[np.argmin([np.linalg.norm(bus_at(s) - pb) for s in BS[BS < 180]])]) - 1.0)
        SEND = 212.0
        prefix = np.array([bus_at(s) for s in np.arange(s0, SEND, 2.0)] + [bus_at(SEND)])
        e = prefix[-1]; tdir = prefix[-1] - prefix[-3]; tdir /= np.linalg.norm(tdir)
        # 交差点の先の辺（前方 15〜45m・向きが大きく逆でない）を出発の候補に
        first = []
        for i in ek.query_ball_point(e, 70):
            a, b_, wi = E[i]; A = coord[a]; B = coord[b_]; dd = B - A; L = np.linalg.norm(dd)
            if L < 1e-6: continue
            for tt in np.linspace(0, 1, 6):
                q = A + dd * tt; v = q - e; dist = np.linalg.norm(v)
                if dist < 15 or dist > 45 or (v @ tdir) / dist < 0.2: continue
                ang = math.acos(max(-1, min(1, (dd / L) @ tdir)))
                if ang > 2.0: continue
                first.append(dict(a=a, b=b_, wi=wi, t=float(tt), q=q, dist=0.0, L=L, pole=q, pen=dist * 0.5 + ang * 30)); break
        C = [first] + C; names = ["岡山駅"] + names
    # Viterbi
    V = [[(c["pen"], None, None) for c in C[0]]]
    for si in range(1, len(C)):
        row = []
        for c2 in C[si]:
            best = (1e18, None, None)
            for i, c1 in enumerate(C[si - 1]):
                if V[-1][i][0] >= 1e17: continue
                cost, path = leg(c1, c2)
                if cost is None: continue
                tot = V[-1][i][0] + cost + c2["dist"] * 3 + c2["pen"]
                if tot < best[0]: best = (tot, i, path)
            row.append(best)
        if not row or min(r[0] for r in row) >= 1e17: return None, "no path to " + names[si]
        V.append(row)
    j = int(np.argmin([r[0] for r in V[-1]])); sel = [None] * len(C); legs = [None] * len(C)
    for si in range(len(C) - 1, -1, -1):
        sel[si] = C[si][j]
        if si > 0: legs[si] = V[si][j][2]; j = V[si][j][1]
    pts = [sel[0]["q"]]; stop_idx = [0]
    for si in range(1, len(sel)):
        for k, (u, v) in enumerate(legs[si]):
            if k == 0: continue
            pts.append(coord[u])
        pts.append(sel[si]["q"]); stop_idx.append(len(pts) - 1)
    pts = np.array(pts); keep = [0]
    for i in range(1, len(pts)):
        if np.linalg.norm(pts[i] - pts[keep[-1]]) > 0.3 or i in stop_idx: keep.append(i)
    remap = {i: n for n, i in enumerate(keep)}; pts = pts[keep]; stop_idx = [remap.get(i) for i in stop_idx]
    seg = np.hypot(*np.diff(pts, axis=0).T); arc = np.concatenate([[0], np.cumsum(seg)])
    R, rs = resample(pts, 2.0)
    changed = True
    while changed:
        changed = False
        for i in range(len(R) - 3):
            for j in range(min(len(R) - 1, i + 34), i + 2, -1):
                if np.linalg.norm(R[i] - R[j]) < 3.5 and (rs[j] - rs[i]) > 3 * max(1.0, np.linalg.norm(R[i] - R[j])) and (rs[j] - rs[i]) < 90:
                    R = np.concatenate([R[:i + 1], R[j:]]); rs = np.concatenate([rs[:i + 1], rs[j:]]); changed = True; break
            if changed: break
    stop_arc = [float(arc[i]) for i in stop_idx]
    Rs = np.stack([gaussian_filter1d(R[:, 0], 2.0, mode="nearest"), gaussian_filter1d(R[:, 1], 2.0, mode="nearest")], 1)
    tg = np.gradient(Rs, axis=0); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9
    left_ = np.stack([tg[:, 1], -tg[:, 0]], 1); hd = np.unwrap(np.arctan2(tg[:, 1], tg[:, 0])); N_ = len(Rs)
    base = np.full(N_, np.nan); ingrid = np.zeros(N_, bool)
    for i in range(N_):
        k0 = kind(*Rs[i]); ingrid[i] = k0 >= 0
        if k0 == 1: base[i] = 0.0; continue
        for o in np.arange(0.5, 10.01, 0.5):
            if kind(*(Rs[i] + left_[i] * o)) == 1: base[i] = o + 0.5; break
            if kind(*(Rs[i] - left_[i] * o)) == 1: base[i] = -o - 0.5; break
    def edge(i, sgn):
        if not np.isfinite(base[i]): return np.nan
        for o in np.arange(0.25, 25.0, 0.25):
            if kind(*(Rs[i] + left_[i] * (base[i] + o * sgn))) != 1: return o + sgn * base[i]
        return np.nan
    dL = np.array([edge(i, 1) for i in range(N_)]); dR = np.array([edge(i, -1) for i in range(N_)])
    onroad = np.isfinite(base)
    ow = np.zeros(N_, bool)
    for i in range(N_):
        best = None
        for h in ek.query_ball_point(Rs[i], 25.0):
            a_, b_, wi = E[h]; dd = coord[b_] - coord[a_]; L = np.linalg.norm(dd)
            if L < 1e-6 or (dd / L) @ tg[i] < 0.8: continue
            t_ = float(np.clip((Rs[i] - coord[a_]) @ dd / (L * L), 0, 1)); d2 = np.linalg.norm(Rs[i] - (coord[a_] + dd * t_))
            if best is None or d2 < best[0]: best = (d2, wi)
        if best: ow[i] = rw[best[1]]["tags"].get("oneway") in ("yes", "true", "1", "-1")
    dLs = nanmed(dL, 41); dRs = nanmed(dR, 41)
    tgtL = dLs - 1.8; tgtR = np.where(ow, -(dRs - 1.8), 1.8)
    rt = np.array([(hd[min(N_ - 1, i + 30)] - hd[i]) > np.radians(50) for i in range(N_)]).astype(float)
    rt = np.clip(gaussian_filter1d(rt, 6.0, mode="nearest") * 2.0, 0, 1)
    offs = np.where(np.isfinite(tgtL), tgtL, 0.0)
    offs = np.where(~ow & np.isfinite(tgtL), np.maximum(offs, 1.6), offs)
    offs = offs * (1 - rt) + np.where(np.isfinite(tgtR), tgtR, 0.0) * rt
    offs = np.where(onroad, offs, np.where(ow, 0.0, 1.75))      # 範囲の外: 両方向の道は中央線の左 1.75m
    offs = median_filter(offs, size=9, mode="nearest"); offs = gaussian_filter1d(offs, 6.0, mode="nearest")
    kc = np.abs(np.gradient(hd)) / 2.0
    corner = np.clip(gaussian_filter1d((kc > 0.025).astype(float), 5.0, mode="nearest") * 2.5, 0, 1)
    offs = offs * (1 - corner)
    out = Rs + left_ * offs[:, None]
    seg = np.hypot(*np.diff(out, axis=0).T); arc2 = np.concatenate([[0], np.cumsum(seg)])
    res_stops = []
    tg3 = np.gradient(out, axis=0); tg3 /= np.linalg.norm(tg3, axis=1)[:, None] + 1e-9
    shift = np.zeros(len(out))
    for si in range(len(sel)):
        if prefix is not None and si == 0: continue
        k = int(np.argmin(np.abs(rs - stop_arc[si]))); c = out[k]; t = tg3[k]; left = np.array([t[1], -t[0]])
        curb = None
        for o in np.arange(0.5, 12.0, 0.25):
            q = c + left * o
            if kind(*q) == 2 and kind(*(c + left * (o - 0.5))) != 2: curb = o; break
        if curb is None:
            for o in np.arange(0.5, 18.0, 0.25):
                if kind(*(c + left * o)) == 0: curb = o; break
        if curb is None:   # 範囲の外: 車線の左 1.8m を縁石とみなす
            curb = 1.85
        pole = c + left * (curb + 0.5); want = float(np.clip(curb - 1.65, -1.0, 4.5))
        for j in range(len(out)):
            dd = arc2[j] - arc2[k]
            if -45 < dd < 25:
                w = 1.0 if -12 < dd < 6 else ((dd + 45) / 33 if dd <= -12 else (25 - dd) / 19); w = w * w * (3 - 2 * w)
                if abs(want * w) > abs(shift[j]): shift[j] = want * w
        res_stops.append(dict(name=names[si], k=k, pole=[round(float(pole[0]), 2), round(float(pole[1]), 2)]))
    out = out + np.stack([tg3[:, 1], -tg3[:, 0]], 1) * shift[:, None]
    # 終点の先 40m（停まってから見えなくなるまで）
    tend = out[-1] - out[-4]; tend /= np.linalg.norm(tend) + 1e-9
    out = np.concatenate([out, [out[-1] + tend * d_ for d_ in np.arange(2, 42, 2)]])
    if prefix is not None:
        # のりばからの構内の経路 → 交差点の中を 3 次曲線で → 生成した経路の 10m 先
        k1 = int(np.searchsorted(np.concatenate([[0], np.cumsum(np.hypot(*np.diff(out, axis=0).T))]), 10.0))
        p0 = prefix[-1]; t0 = prefix[-1] - prefix[-2]; t0 /= np.linalg.norm(t0); p1 = out[k1]; t1 = out[k1 + 1] - out[k1]; t1 /= np.linalg.norm(t1)
        L = np.linalg.norm(p1 - p0) * 0.42
        bz = [(1 - u) ** 3 * p0 + 3 * (1 - u) ** 2 * u * (p0 + t0 * L) + 3 * (1 - u) * u * u * (p1 - t1 * L) + u ** 3 * p1 for u in np.linspace(0.08, 0.92, 12)]
        head = np.concatenate([prefix, np.array(bz)]); out = np.concatenate([head, out[k1:]])
        for s_ in res_stops: s_["k"] += len(head) - k1
        res_stops = [dict(name="岡山駅", k=0, pole=[round(float(BUS["bays"]["station"][0]["x"]), 2), 0], bay=bay)] + res_stops
        b = {b_["ref"]: b_ for b_ in BUS["bays"]["station"]}.get(bay)
        res_stops[0]["pole"] = [b["x"], b["z"]]
    seg = np.hypot(*np.diff(out, axis=0).T); arcF = np.concatenate([[0], np.cumsum(seg)])
    stops_out = []
    for s_ in res_stops:
        o = dict(name=s_["name"], arc=round(float(arcF[s_["k"]] + (4.6 if s_.get("bay") else 0.0)), 1), pole=s_["pole"])
        if s_.get("bay"): o["bay"] = s_["bay"]; o["arc"] = 0.0
        stops_out.append(o)
    return dict(path=[[round(float(x), 2), round(float(z), 2)] for x, z in out], stops=stops_out), None

routes, log = [], []
for defn in DEFS:
    for rev in (False, True):
        if defn.get("inOnly") and rev: continue
        r, err = build(defn, False if defn.get("inOnly") else rev)
        inward = rev or defn.get("inOnly")
        key = defn["id"] + ("_r" if inward else "")
        if err: log.append(key + " ERR " + err); continue
        r.update(key=key, id=defn["id"], op=defn["op"], no=defn["no"], short=defn["short"], name=defn["name"],
                 dest=(defn.get("inDest") or "岡山駅") if inward else defn["dest"], via=(defn.get("inVia") or defn["via"]) if inward else defn["via"], dir="in" if inward else "out")
        routes.append(r)
        log.append(key + " len %d " % r["stops"][-1]["arc"] + " ".join("%s@%d" % (s["name"], s["arc"]) for s in r["stops"]))
print("\n".join(log), file=sys.stderr)
json.dump(dict(routes=routes), sys.stdout, ensure_ascii=False)
