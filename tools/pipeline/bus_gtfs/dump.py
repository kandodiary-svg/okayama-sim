"""1. GTFS → 全便を、街の地図の範囲で切り出す（/tmp/busw/pat.json, lanes.json）"""
import sys, json, os, collections
from common import *
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/busw"; os.makedirs(OUT, exist_ok=True)
pats = {}; orphan = collections.Counter(); lone = collections.Counter()
for op in OPS:
    stops = {s["stop_id"]: s for s in rd(op, "stops")}; routes = {r["route_id"]: r for r in rd(op, "routes")}; trips = {t["trip_id"]: t for t in rd(op, "trips")}
    st = collections.defaultdict(list)
    for r in rd(op, "stop_times"): st[r["trip_id"]].append(r)
    shp = collections.defaultdict(list)
    for r in rd(op, "shapes"): shp[r["shape_id"]].append((int(r["shape_pt_sequence"]), *xz(r["shape_pt_lat"], r["shape_pt_lon"])))
    for k in shp: shp[k] = [(round(x, 1), round(z, 1)) for _, x, z in sorted(shp[k])]
    for tid, L in st.items():
        if tid not in trips: orphan[op] += 1; continue          # 便の一覧に無い時刻（元データの食い違い）は使わない
        L.sort(key=lambda r: int(r["stop_sequence"]))
        P = [xz(stops[r["stop_id"]]["stop_lat"], stops[r["stop_id"]]["stop_lon"]) for r in L]
        # 地図の中を走る区間を全部（途中で一度地図の外へ出て戻る便は、中の区間ごとに 1 本ずつ）
        seg = []; k = 0
        while k < len(L):
            if not inbox(*P[k], 40): k += 1; continue
            j = k
            while j + 1 < len(L) and inbox(*P[j + 1], 40): j += 1
            if j > k: seg.append((k, j))
            elif L[k]["stop_id"] in STAND: lone[op] += 1
            k = j + 1
        T = trips[tid]; r = routes[T["route_id"]]
        for n, (a, b) in enumerate(seg):
            ids = [q["stop_id"] for q in L[a:b + 1]]; key = (op, T.get("shape_id", ""), n, tuple(ids))
            if key not in pats:
                pats[key] = dict(op=op, shape=T.get("shape_id", ""), ids=ids, names=[stops[s]["stop_name"] for s in ids], xz=[(round(x, 1), round(z, 1)) for x, z in P[a:b + 1]],
                                 pre=[(round(x, 1), round(z, 1)) for x, z in P[:a]] if n else [],   # 2 つ目以降の区間: 形の上の位置を、便の始めから順にたどって決める
                                 cut=[a > 0, b < len(L) - 1], first=stops[L[0]["stop_id"]]["stop_name"], last=stops[L[-1]["stop_id"]]["stop_name"], pts=shp.get(T.get("shape_id", ""), []), trips=[])
            pats[key]["trips"].append(dict(id=tid, sv=T["service_id"], hs=L[0].get("stop_headsign") or T.get("trip_headsign", ""), hsi=[q.get("stop_headsign", "") for q in L[a:b + 1]], no=r["route_short_name"], ln=r["route_long_name"], rid=T["route_id"],
                                           t=[(sec(q["arrival_time"]), sec(q["departure_time"])) for q in L[a:b + 1]], pu=[(q.get("pickup_type") or "0") + (q.get("drop_off_type") or "0") for q in L[a:b + 1]]))
json.dump(list(pats.values()), open(OUT + "/pat.json", "w"), ensure_ascii=False)
if "nolanes" in sys.argv: print(len(pats)); sys.exit()
t, A = traffic()
json.dump(dict(lanes=[[l["c"], l["v"], l["n"], l["k"], l["fr"], l["to"], l["sig"], np.round(A[l["o"]:l["o"] + l["m"]], 2).ravel().tolist()] for l in t["lanes"]],
               conns=[[c["a"], c["b"], c["k"], np.round(A[c["o"]:c["o"] + c["m"]], 2).ravel().tolist()] for c in t["conns"]]), open(OUT + "/lanes.json", "w"))
print("便の一覧に無い便", dict(orphan), "のりば 1 か所だけの区間", dict(lone)); print(len(pats), "経路", sum(len(p["trips"]) for p in pats.values()), "便", collections.Counter(p["op"] for p in pats.values()))
