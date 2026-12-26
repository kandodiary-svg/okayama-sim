"""できた data/bus_tt.json を元の GTFS と突き合わせる: 地図の中の停留所に着く・出る時刻が 1 件も抜けていないか（平日・土曜・日曜の 3 日）。
地図の中に停留所が 1 つしかない区間（中鉄の免許センター直行 7:30/7:35 発など）は、走る区間を作れないので別に数える"""
import json, collections, datetime
from common import *
D = json.load(open(os.path.join(DATA, "bus_tt.json"))); sid = [s[0] for s in D["stops"]]; bad = 0
G = {}
for op in OPS:
    stops = {s["stop_id"]: s for s in rd(op, "stops")}; trips = {t["trip_id"]: t for t in rd(op, "trips")}; st = collections.defaultdict(list)
    for r in rd(op, "stop_times"): st[r["trip_id"]].append(r)
    for L in st.values(): L.sort(key=lambda r: int(r["stop_sequence"]))
    IN = {k: inbox(*xz(s["stop_lat"], s["stop_lon"]), 40) for k, s in stops.items()}; G[op] = (trips, st, IN)
for day in ("2026-12-25", "2026-12-26", "2026-12-27"):
    d = datetime.date.fromisoformat(day); i = (d - datetime.date.fromisoformat(D["from"])).days; have = collections.Counter()
    for t in D["trips"]:
        if D["masks"][t[4]][i] != "1": continue
        op = OPS[D["lines"][t[1]][0]]; o = D["prof"][t[3]]; T = t[2]; p = D["pats"][t[0]]["s"]; have[(op, sid[p[0]], T)] += 1
        for k in range(1, len(p)): have[(op, sid[p[k]], t[2] + o[k * 2 - 1] + o[k * 2])] += 1
    want = collections.Counter(); lone = []
    for op in OPS:
        trips, st, IN = G[op]; A = active(op, d)
        for tid, L in st.items():
            if tid not in trips or trips[tid]["service_id"] not in A: continue
            f = [IN[r["stop_id"]] for r in L]
            for k, r in enumerate(L):
                if not f[k]: continue
                if not (k and f[k - 1]) and not (k + 1 < len(L) and f[k + 1]):
                    if r["stop_id"] in STAND: lone.append((op, r["stop_id"], r["departure_time"]))
                    continue
                want[(op, r["stop_id"], sec(r["departure_time"]))] += 1
    miss = want - have; extra = have - want; ms = [q for q in miss if q[1] in STAND]; bad += sum(miss.values()) + sum(extra.values())
    print(day, "停留所の発着", sum(want.values()), "抜け", sum(miss.values()), "余分", sum(extra.values()), "東口ののりばの抜け", len(ms), "1 か所だけの区間", lone); print("  ", list(miss)[:6], list(extra)[:4])
raise SystemExit(1 if bad else 0)
