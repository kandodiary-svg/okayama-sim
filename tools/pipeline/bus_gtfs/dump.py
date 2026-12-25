"""1. GTFS → 全便を、街の地図の範囲で切り出す（/tmp/busw/pat.json, lanes.json）"""
import sys, json, os, collections
from common import *
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/busw"; os.makedirs(OUT, exist_ok=True)
pats = {}; orphan = collections.Counter()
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
        P = [xz(stops[r["stop_id"]]["stop_lat"], stops[r["stop_id"]]["stop_lon"]) for r in L]; i = next((i for i, r in enumerate(L) if r["stop_id"] in STAND), None)
        if i is None:                                                # 岡山駅東口を通らない便: 地図の中で一番長く続く区間
            best = (0, 0); k = 0
            while k < len(L):
                if not inbox(*P[k], 40): k += 1; continue
                j = k
                while j + 1 < len(L) and inbox(*P[j + 1], 40): j += 1
                if j - k > best[1] - best[0]: best = (k, j)
                k = j + 1
            if best[1] - best[0] < 1: continue
            i = best[0]
        a = b = i
        while a > 0 and inbox(*P[a - 1], 40): a -= 1
        while b < len(L) - 1 and inbox(*P[b + 1], 40): b += 1
        T = trips[tid]; r = routes[T["route_id"]]; ids = [q["stop_id"] for q in L[a:b + 1]]
        key = (op, T.get("shape_id", ""), tuple(ids))
        if key not in pats:
            pats[key] = dict(op=op, shape=T.get("shape_id", ""), ids=ids, names=[stops[s]["stop_name"] for s in ids], xz=[(round(x, 1), round(z, 1)) for x, z in P[a:b + 1]],
                             cut=[a > 0, b < len(L) - 1], first=stops[L[0]["stop_id"]]["stop_name"], last=stops[L[-1]["stop_id"]]["stop_name"], pts=shp.get(T.get("shape_id", ""), []), trips=[])
        pats[key]["trips"].append(dict(id=tid, sv=T["service_id"], hs=L[0].get("stop_headsign") or T.get("trip_headsign", ""), hsi=[q.get("stop_headsign", "") for q in L[a:b + 1]], no=r["route_short_name"], ln=r["route_long_name"], rid=T["route_id"],
                                       t=[(sec(q["arrival_time"]), sec(q["departure_time"])) for q in L[a:b + 1]], pu=[(q.get("pickup_type") or "0") + (q.get("drop_off_type") or "0") for q in L[a:b + 1]]))
json.dump(list(pats.values()), open(OUT + "/pat.json", "w"), ensure_ascii=False)
if "nolanes" in sys.argv: print(len(pats)); sys.exit()
t, A = traffic()
json.dump(dict(lanes=[[l["c"], l["v"], l["n"], l["k"], l["fr"], l["to"], l["sig"], np.round(A[l["o"]:l["o"] + l["m"]], 2).ravel().tolist()] for l in t["lanes"]],
               conns=[[c["a"], c["b"], c["k"], np.round(A[c["o"]:c["o"] + c["m"]], 2).ravel().tolist()] for c in t["conns"]]), open(OUT + "/lanes.json", "w"))
print("便の一覧に無い便", dict(orphan)); print(len(pats), "経路", sum(len(p["trips"]) for p in pats.values()), "便", collections.Counter(p["op"] for p in pats.values()))
