"""車のナビ用の「道の地図」 data/navroad.bin を作る（tools/app/carnav.js が読む）。

AI の車が走る車線網（data/traffic.json）は、車線変更が無く、左折は左端・右折は右端の車線からしか出られない。
そのまま道探しに使うと、曲がりたい交差点で曲がれずに大回りになる。ここでは OSM の道を交差点で区切った
「道 1 本 = 1 区間」の地図を作り、どの車線からでも交差点で曲がれるものとして道を選べるようにする。
車線の線・高さ・信号は、アプリの中で traffic.json の車線（fr・to = OSM の節点の番号）と結び付ける。

入力: tools/osm/*.tar.xz（OpenStreetMap, ODbL）を開いたフォルダ、data/traffic.json、data/geo_drive（道幅を測る）
使い方: python3 tools/pipeline/nav_road.py <OSM を開いたフォルダ>
        （osm_core/osm_core/osm.json・osm_v29_fetch/osm_cur.json・osm_v30_fetch/osm_cur.json）
出力の形（JSON を deflate）:
  id  節点の OSM 番号, xy 節点の位置 [x, z]（dm・差分）, nf 節点の印 1=信号 2=車止め 4=踏切, jn 節点 → 交差点の名前の番号 {}
  names 名前の一覧（道・交差点）
  e   区間 [n0, n1, 種別, 印, 道の名前, 国道などの番号, 車線数 前, 後, 道幅 dm, [途中の点（dm・差分）]]
      種別 5=国道 4=主要 3=県道など 2=市道の広い道 1=ふつうの細い道 0=住宅街の道。印 1=逆向きも通れる 2=連絡路 4=橋 8=トンネル 16=環状 32=車線なし
"""
import json, math, os, sys, zlib, re
from collections import Counter
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", ".."); DATA = os.path.join(ROOT, "data")
sys.path.insert(0, HERE)
import geo_io; geo_io.OUT = DATA
LAT0, LON0 = 34.66551000032155, 133.91967999999633
KX = math.cos(math.radians(LAT0)) * 111320.0; KZ = 110540.0
proj = lambda lat, lon: ((lon - LON0) * KX, -(lat - LAT0) * KZ)
B = json.load(open(os.path.join(HERE, "bounds.json")))

def road_name(t):
    """道の名前。県道・国道に、ふだん呼ばれる通り名（桃太郎大通り・城下筋・柳川筋・東山通り など。OSM の alt_name）があれば、そちらを使う"""
    a = t.get("alt_name:ja") or t.get("alt_name") or ""
    return a if a.endswith(("通り", "筋")) else t.get("name:ja") or t.get("name")
def touches(e, b):
    if e["type"] == "node": return b[0] <= e["lat"] <= b[1] and b[2] <= e["lon"] <= b[3]
    bb = e.get("bounds")
    if bb and (bb["maxlat"] < b[0] or bb["minlat"] > b[1] or bb["maxlon"] < b[2] or bb["minlon"] > b[3]): return False
    pts = [g for g in e.get("geometry", []) if g]
    return (bb is not None) if not pts else any(b[0] <= g["lat"] <= b[1] and b[2] <= g["lon"] <= b[3] for g in pts)
def merge(old, new, b):
    have = {(e["type"], e["id"]) for e in old}
    return old + [e for e in new if (e["type"], e["id"]) not in have and not touches(e, b)]
def load_osm(d):
    J = lambda f: json.load(open(os.path.join(d, f)))["elements"]
    a = J("osm_core/osm_core/osm.json")
    a = merge(a, J("osm_v29_fetch/osm_cur.json"), [34.640, 34.676, 133.908, 133.956])     # merge_osm.py と同じ 3 段
    return merge(a, J("osm_v30_fetch/osm_cur.json"), [34.628, 34.697, 133.882, 133.968])

CLS = {"trunk": 5, "primary": 4, "secondary": 3, "tertiary": 2, "unclassified": 1, "residential": 0}
def simplify(p, tol):
    keep = [0, len(p) - 1]; st = [(0, len(p) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        A, C = p[a], p[b]; dx, dz = C[0] - A[0], C[1] - A[1]; L2 = dx * dx + dz * dz or 1e-9; m = (-1, 0)
        for i in range(a + 1, b):
            t = max(0, min(1, ((p[i][0] - A[0]) * dx + (p[i][1] - A[1]) * dz) / L2))
            d = math.hypot(p[i][0] - A[0] - dx * t, p[i][1] - A[1] - dz * t)
            if d > m[0]: m = (d, i)
        if m[0] > tol: keep.append(m[1]); st += [(a, m[1]), (m[1], b)]
    return [p[i] for i in sorted(set(keep))]

BIG = ("旭川", "百間川", "笹ヶ瀬川", "足守川", "吉井川", "砂川")
def rivers(d):
    """歩いて渡れない大きな川の中心線（目的地が川の向こうの道に付かないように使う）。[[x, z, dx, dz, …]（0.1m）]"""
    seen = {}; J = lambda f: json.load(open(os.path.join(d, f)))["elements"]
    for f in ("osm_core/osm_core/extra.json", "osm_v29_fetch/extra_cur.json", "osm_v30_fetch/extra_cur.json"):
        for e in J(f):
            t = e.get("tags") or {}
            if e["type"] == "way" and t.get("waterway") == "river" and t.get("name") in BIG and e.get("geometry"): seen[e["id"]] = [proj(g["lat"], g["lon"]) for g in e["geometry"] if g]
    out = []
    for p in seen.values():
        q = simplify(p, 4); r = []; px = pz = 0
        for x, z in q: X, Z = round(x * 10), round(z * 10); r += [X - px, Z - pz]; px, pz = X, Z
        out.append(r)
    return out

def rails(d):
    """JR の線路（目的地が線路の向こうの道に付かないように使う）"""
    seen = {}
    for f in ("osm_core/osm_core/osm.json", "osm_v29_fetch/osm_cur.json", "osm_v30_fetch/osm_cur.json"):
        for e in json.load(open(os.path.join(d, f)))["elements"]:
            t = e.get("tags") or {}
            if e["type"] == "way" and t.get("railway") == "rail" and not t.get("service") and e.get("geometry"): seen[e["id"]] = [proj(g["lat"], g["lon"]) for g in e["geometry"] if g]
    out = []
    for p in seen.values():
        q = simplify(p, 3); r = []; px = pz = 0
        for x, z in q: X, Z = round(x * 10), round(z * 10); r += [X - px, Z - pz]; px, pz = X, Z
        out.append(r)
    return out

def main():
    osm = load_osm(sys.argv[1]); T = json.load(open(os.path.join(DATA, "traffic.json")))
    lk = Counter((l["fr"], l["to"]) for l in T["lanes"])
    sc = json.load(open(os.path.join(DATA, "scene.json")))["drive"]; raw = geo_io.read_legacy("drive"); n = sc["nx"] * sc["nz"]
    K = np.frombuffer(raw[n * 2:n * 3], np.uint8).reshape(sc["nz"], sc["nx"])
    def kind(x, z):
        i = int((x - sc["x0"]) / sc["step"]); j = int((z - sc["z0"]) / sc["step"])
        return int(K[j, i]) if 0 <= i < sc["nx"] and 0 <= j < sc["nz"] else 0
    tagn = {e["id"]: e.get("tags", {}) for e in osm if e["type"] == "node"}
    ways = []
    for e in osm:
        if e["type"] != "way" or "geometry" not in e: continue
        t = e.get("tags", {}); h = t.get("highway", "")
        if h.replace("_link", "") not in CLS or t.get("area") == "yes": continue
        if any(t.get(k) in ("no", "private") for k in ("access", "motor_vehicle", "vehicle", "motorcar")): continue
        if t.get("psv") == "designated" or t.get("bus") == "designated": continue
        ways.append(e)
    cnt = Counter(q for w in ways for q in w["nodes"])
    names = []; ni = {}
    def nm(s):
        if not s: return -1
        if s not in ni: ni[s] = len(names); names.append(s)
        return ni[s]
    nid = {}; nxy = []; nids = []
    def node(q, p):
        if q not in nid: nid[q] = len(nids); nids.append(str(q)); nxy.append(p)
        return nid[q]
    def width(p):
        """道幅（m）: 走行格子の車道（区分 1）を横に見た幅の中央値"""
        W = []
        for a, b in zip(p, p[1:]):
            L = math.dist(a, b)
            if L < 1: continue
            ux, uz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            for s in np.arange(min(4, L / 2), L, 8.0):
                x, z = a[0] + ux * s, a[1] + uz * s; w = 0
                for sg in (1, -1):
                    d = 0.5
                    while d < 20 and kind(x - uz * d * sg, z + ux * d * sg) == 1: d += 1; w += 1
                W.append(w)
        return float(np.median(W)) if W else 0.0
    E = []; st = Counter()
    for w in ways:
        t = w["tags"]; ns = w["nodes"]; g = [proj(p["lat"], p["lon"]) for p in w["geometry"]]; h = t["highway"]; c = CLS[h.replace("_link", "")]
        ow = t.get("oneway"); rb = t.get("junction") in ("roundabout", "circular")
        one = ow in ("yes", "true", "1", "-1") or rb
        num = lambda k: (int(re.match(r"\d+", t[k]).group()) if re.match(r"\d+", t.get(k, "")) else 0)
        lf, lb, l = num("lanes:forward"), num("lanes:backward"), num("lanes")
        if one: lf, lb = l or lf or (2 if c >= 4 and "_link" not in h else 1), 0
        else: lf = lf or max(1, l // 2) if l else (lf or 1); lb = lb or max(1, l // 2) if l else (lb or 1)
        if ow == "-1": ns = ns[::-1]; g = g[::-1]
        cut = [0] + [i for i in range(1, len(ns) - 1) if cnt[ns[i]] >= 2] + [len(ns) - 1]
        for i, j in zip(cut, cut[1:]):
            p = g[i:j + 1]
            if not all(B["x0"] + 5 < x < B["x1"] - 5 and B["z0"] + 5 < z < B["z1"] - 5 for x, z in p): continue
            L = sum(math.dist(a, b) for a, b in zip(p, p[1:]))
            if L < 0.5: continue
            a, b = str(ns[i]), str(ns[j]); f, r = lk[(a, b)], (0 if one else lk[(b, a)])
            if t.get("tunnel") not in (None, "no", "building_passage") and not (f or r): st["トンネル（路面なし）"] += 1; continue
            fl = (0 if one else 1) | (2 if "_link" in h else 0) | (4 if t.get("bridge") not in (None, "no") else 0) | (8 if t.get("tunnel") not in (None, "no") else 0) | (16 if rb else 0)
            if not f and not r:
                # 車線の無い道: 走行格子でほとんど車道になっている所だけ入れる
                s = [kind(*q) for q in [(p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u) for p0, p1 in zip(p, p[1:]) for u in np.linspace(0, 1, max(2, int(math.dist(p0, p1) / 2)))]]
                ok = sum(k == 1 for k in s) / len(s)
                if ok < (0.6 if c >= 2 else 0.8): st["車線も車道も無い 種別%d" % c] += 1; st["同 m 種別%d" % c] += round(L); continue
                fl |= 32
            q = simplify(p, 0.6); A = node(ns[i], p[0]); C = node(ns[j], p[-1])
            mid = []; px, pz = round(p[0][0] * 10), round(p[0][1] * 10)
            for x, z in q[1:-1]: X, Z = round(x * 10), round(z * 10); mid += [X - px, Z - pz]; px, pz = X, Z
            ref = t.get("ref", ""); E.append([A, C, c, fl, nm(road_name(t)), nm(ref), max(f, lf) if f else lf, 0 if one else (max(r, lb) if r else lb), round(width(p) * 10), mid])
    nf = [0] * len(nids); jn = {}
    for q, i in nid.items():
        t = tagn.get(q)
        if not t: continue
        if t.get("highway") == "traffic_signals": nf[i] |= 1
        if t.get("barrier") in ("bollard", "gate", "block", "chain", "jersey_barrier", "lift_gate") and t.get("access") not in ("yes", "permissive") and t.get("motor_vehicle") not in ("yes", "designated"): nf[i] |= 2
        if t.get("railway") == "level_crossing": nf[i] |= 4
        if t.get("highway") == "traffic_signals" and (t.get("name:ja") or t.get("name")): jn[i] = nm(t.get("name:ja") or t.get("name"))
    # 交差点の名前は、信号の節点が交差点の手前（停止線）に別に置かれていることがある → 35m 以内の交差点の節点（区間 3 本以上）へ写す
    deg = Counter(x for e in E for x in e[:2]); P = np.array(nxy)
    for q, t in tagn.items():
        s = t.get("name:ja") or t.get("name")
        if t.get("highway") != "traffic_signals" or not s: continue
        e = next((x for x in [nid.get(q)] if x is not None), None)
        if e is not None and deg[e] >= 3: continue
        pos = P[e] if e is not None else None
        if pos is None:
            nd = NODES.get(q)
            if nd is None: continue
            pos = np.array(proj(nd["lat"], nd["lon"]))
        d = np.hypot(*(P - pos).T)
        for i in np.nonzero(d < 35)[0]:
            if deg[int(i)] >= 3 and int(i) not in jn: jn[int(i)] = nm(s)
    # OSM に名前の無い、よく知られた交差点（桃太郎大通りの両端）: x, z, 半径, 名前
    for x, z, r, s in ((984, -22, 48, "城下"), (-46, -8, 34, "岡山駅前")):
        for i in np.nonzero(np.hypot(P[:, 0] - x, P[:, 1] - z) < r)[0]:
            if deg[int(i)] >= 3 and int(i) not in jn: jn[int(i)] = nm(s)
    xy = []; px = pz = 0
    for x, z in nxy: X, Z = round(x * 10), round(z * 10); xy += [X - px, Z - pz]; px, pz = X, Z
    out = dict(v=1, src="OpenStreetMap contributors (ODbL)", id=nids, xy=xy, nf=nf, jn=jn, names=names, e=E, riv=rivers(sys.argv[1]), rail=rails(sys.argv[1]))
    s = json.dumps(out, ensure_ascii=False, separators=(",", ":")).encode(); z = zlib.compress(s, 9)
    open(os.path.join(DATA, "navroad.bin"), "wb").write(z)
    print("節点", len(nids), "区間", len(E), "名前", len(names), "交差点の名前", len(jn), "bytes", len(s), "→", len(z)); print(dict(st))
    print("種別ごとの km", {c: round(sum(math.dist(nxy[e[0]], nxy[e[1]]) for e in E if e[2] == c) / 1000, 1) for c in range(6)})
    print("車線の無い区間", Counter(e[2] for e in E if e[3] & 32)); print("道幅の中央値", {c: np.median([e[8] / 10 for e in E if e[2] == c]) for c in range(6)})
_o = load_osm
def load_osm(d):
    global NODES
    a = _o(d); NODES = {e["id"]: e for e in a if e["type"] == "node"}; return a
if __name__ == "__main__": main()
