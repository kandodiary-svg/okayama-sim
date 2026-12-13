"""v152: 郵便ポスト・駐輪場・一時停止の標識の位置（OpenStreetMap）→ data/streetprops.json
   python3 street_osm.py <overpass の JSON（q.txt の問い合わせの結果）> <出力>
   座標: x=(lon-133.91968)*91545, z=(34.66551-lat)*110540"""
import json, sys, math, random
from shapely.geometry import Polygon, Point
from shapely import affinity
src, out = sys.argv[1], sys.argv[2]
E = json.load(open(src))["elements"]
X = lambda lon: (lon - 133.91968) * 91545
Z = lambda lat: (34.66551 - lat) * 110540
rnd = random.Random(152)
post, stop, bikes, racks = [], [], [], []
ways = [e for e in E if e["type"] == "way" and "highway" in e.get("tags", {})]
for e in E:
    t = e.get("tags", {})
    if e["type"] == "node" and t.get("amenity") == "post_box":
        post.append([round(X(e["lon"]), 2), round(Z(e["lat"]), 2)])
    elif e["type"] == "node" and t.get("highway") == "stop":
        # 向き: 標識のある道（この点を通る道）の線に沿う。direction=forward なら線の向き、backward なら逆。無ければ近い方の端（交差点）へ
        best = None
        for w in ways:
            g = w["geometry"]; n = len(g)   # 「out geom tags」は点の番号を返さないので、座標で探す
            i = next((k for k, q in enumerate(g) if abs(q["lat"] - e["lat"]) < 1e-7 and abs(q["lon"] - e["lon"]) < 1e-7), None)
            if i is None: continue
            d = t.get("direction")
            if d not in ("forward", "backward"): d = "forward" if (n - 1 - i) <= i else "backward"
            j = min(n - 1, i + 1) if d == "forward" else max(0, i - 1)
            k = i if j != i else (i - 1 if d == "forward" else i + 1)
            if j == i: a, b = g[k], g[i]
            else: a, b = g[i], g[j]
            dx, dz = X(b["lon"]) - X(a["lon"]), Z(b["lat"]) - Z(a["lat"]); L = math.hypot(dx, dz)
            if L > 0.5: best = (dx / L, dz / L); break
        if best: stop.append([round(X(e["lon"]), 2), round(Z(e["lat"]), 2), round(best[0], 3), round(best[1], 3)])
    elif t.get("amenity") == "bicycle_parking":
        if t.get("bicycle_parking") in ("building", "shed", "lockers") or t.get("indoor") == "yes" or t.get("location") == "underground" or t.get("level", "0") not in ("0",): continue
        if e["type"] == "node":
            racks.append([round(X(e["lon"]), 2), round(Z(e["lat"]), 2)])   # 向きはアプリ側（近い道に沿わせる）
            continue
        if e["type"] != "way" or len(e.get("geometry", [])) < 4: continue
        P = Polygon([(X(p["lon"]), Z(p["lat"])) for p in e["geometry"]])
        if not P.is_valid: P = P.buffer(0)
        if P.is_empty or P.area < 3: continue
        # いちばん小さい長方形の長い辺に沿って列を並べる。列の間 2.6m（自転車 1.8m＋通路）、1 台 0.55m、6 割に駐輪、1 か所 70 台まで
        R = P.minimum_rotated_rectangle; c = list(R.exterior.coords)
        e0 = (c[1][0] - c[0][0], c[1][1] - c[0][1]); e1 = (c[2][0] - c[1][0], c[2][1] - c[1][1])
        if math.hypot(*e0) < math.hypot(*e1): e0, e1 = e1, e0
        L0, L1 = math.hypot(*e0), math.hypot(*e1); ux, uz = e0[0] / L0, e0[1] / L0; vx, vz = -uz, ux
        cx, cz = R.centroid.x, R.centroid.y; inner = P.buffer(-0.5)
        nrow = max(1, int((L1 - 1.0) // 2.6) + 1); got = []
        for r in range(nrow):
            ov = (r - (nrow - 1) / 2) * 2.6
            head = 1 if r % 2 == 0 else -1
            s = -L0 / 2 + 0.6
            while s < L0 / 2 - 0.5:
                x, z = cx + ux * s + vx * ov, cz + uz * s + vz * ov
                if (inner.contains(Point(x, z)) or (P.area < 12 and P.contains(Point(x, z)))) and rnd.random() < 0.6:
                    # 向き a: 前輪の方 = 列に直角（head）。少しばらつかせる
                    fx, fz = vx * head, vz * head
                    got.append([round(x + rnd.uniform(-0.04, 0.04), 2), round(z + rnd.uniform(-0.04, 0.04), 2), round(math.atan2(-fx, -fz) + rnd.uniform(-0.09, 0.09), 3), rnd.choice("BBBKRRB")])
                s += 0.55
        rnd.shuffle(got); bikes += sorted(got[:70])
json.dump({"src": "OpenStreetMap contributors (ODbL)", "post": post, "stop": stop, "bikes": bikes, "racks": racks}, open(out, "w"), separators=(",", ":"), ensure_ascii=False)
print("post", len(post), "stop", len(stop), "bikes", len(bikes), "rack nodes", len(racks))
