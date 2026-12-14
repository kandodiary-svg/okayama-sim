"""v214: 屋根（上屋）・ベンチのあるバス停（OpenStreetMap）→ bstop_osm.json（置き場所は bstop_place.js が決めて data/busstopfurn.json に書く）
   python3 bstop_osm.py <overpass の JSON（q_bstop.txt の問い合わせの結果）> <出力>
   highway=bus_stop の点で shelter=yes → 上屋（bench=no でなければ下にベンチ）、shelter≠yes で bench=yes → ベンチだけ。
   座標: x=(lon-133.91968)*91545, z=(34.66551-lat)*110540
   出力 stops: [x, z, 種類 "S"（上屋）/"B"（ベンチ）, 上屋の下のベンチ 1/0, 名前]"""
import json, sys
src, out = sys.argv[1], sys.argv[2]
E = json.load(open(src))["elements"]
X = lambda lon: (lon - 133.91968) * 91545
Z = lambda lat: (34.66551 - lat) * 110540
stops = []
for e in E:
    t = e.get("tags", {})
    if e["type"] != "node" or t.get("highway") != "bus_stop": continue
    sh, be = t.get("shelter") == "yes", t.get("bench") == "yes"
    if not sh and not be: continue
    stops.append([round(X(e["lon"]), 2), round(Z(e["lat"]), 2), "S" if sh else "B", 0 if t.get("bench") == "no" else 1, t.get("name", "")])
stops.sort()
json.dump({"src": "OpenStreetMap contributors (ODbL)", "stops": stops}, open(out, "w"), separators=(",", ":"), ensure_ascii=False)
print("shelter", sum(s[2] == "S" for s in stops), "bench", sum(s[2] == "B" for s in stops))
