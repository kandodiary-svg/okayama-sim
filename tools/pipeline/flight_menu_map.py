#!/usr/bin/env python3
"""フライトのメニューに出す日本地図（SVG の線）を作る。
入力: Natural Earth 1:50m Admin 0 countries（パブリックドメイン）
  https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
出力: flight/js/japanmap.js（window.JPMAP = {w,h,main:{...},inset:{...},land:"M…"} ）
使い方: python3 tools/pipeline/flight_menu_map.py <geojson> flight/js/japanmap.js
本土は左上を空けた枠、沖縄・先島は左上の小窓（日本地図でよくある配置）。
"""
import json, math, sys

SRC, OUT = sys.argv[1], sys.argv[2]
K = 30.0                       # 1 度 = 30 px（緯度方向）
CS = math.cos(math.radians(36))
MAIN = dict(lon0=128.2, lon1=146.2, lat0=30.6, lat1=45.8)      # 本土
INSET = dict(lon0=122.6, lon1=129.4, lat0=23.9, lat1=28.0)    # 沖縄・先島（左上の日本海に置く）
W = round((MAIN['lon1'] - MAIN['lon0']) * K * CS)
H = round((MAIN['lat1'] - MAIN['lat0']) * K)
IS = 0.95                                  # 小窓の縮尺（本土と同じくらい）
IW = round((INSET['lon1'] - INSET['lon0']) * K * CS * IS)
IH = round((INSET['lat1'] - INSET['lat0']) * K * IS)
IX, IY = 6, 6                             # 小窓の左上（左上の日本海に置く）

def pm(lon, lat):
    return ((lon - MAIN['lon0']) * K * CS, (MAIN['lat1'] - lat) * K)

def pi(lon, lat):
    return (IX + (lon - INSET['lon0']) * K * CS * IS, IY + (INSET['lat1'] - lat) * K * IS)

def inside(b, lon, lat):
    return b['lon0'] <= lon <= b['lon1'] and b['lat0'] <= lat <= b['lat1']

d = json.load(open(SRC))
polys = []
for f in d['features']:
    if f['properties'].get('ADMIN') == 'Japan':
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]

parts = []
for poly in polys:
    ring = poly[0]
    lons = [p[0] for p in ring]; lats = [p[1] for p in ring]
    clon, clat = sum(lons) / len(lons), sum(lats) / len(lats)
    if inside(INSET, clon, clat) and clat < 28.0:
        proj = pi
    elif inside(MAIN, clon, clat):
        proj = pm
    else:
        continue
    pts = [proj(lon, lat) for lon, lat in ring]
    s = "M" + " ".join("%.1f %.1f" % p for p in pts) + "Z"
    parts.append(s)

out = {"w": W, "h": H, "k": K, "cs": CS,
       "main": MAIN, "inset": dict(INSET, x=IX, y=IY, w=IW, h=IH, s=IS),
       "land": "".join(parts)}
with open(OUT, "w") as fo:
    fo.write("/* フライトのメニューの日本地図。tools/pipeline/flight_menu_map.py が作る（Natural Earth 1:50m、パブリックドメイン）。手で直さない。 */\n")
    fo.write("window.JPMAP=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print("w", W, "h", H, "inset", IX, IY, IW, IH, "bytes", sum(map(len, parts)))
