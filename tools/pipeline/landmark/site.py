"""python3 site.py 出力.png x0 z0 x1 z1 [最小の広さ m2] : 航空写真に棟の外形・高さを重ねた図と、棟の一覧"""
import sys; from city import *; from PIL import ImageDraw, ImageFont
out, x0, z0, x1, z1 = sys.argv[1], *map(float, sys.argv[2:6]); mn = float(sys.argv[6]) if len(sys.argv) > 6 else 60
S = min(6, 1400 / max(x1 - x0, z1 - z0)); im = ortho(x0, z0, x1, z1, S); d = ImageDraw.Draw(im); B, RT = buildings(x0, z0, x1, z1)
q = lambda p: ((p[0] - x0) * S, (p[1] - z0) * S)
for i, b in enumerate(B):
    A = (b['hi'][0] - b['lo'][0]) * (b['hi'][2] - b['lo'][2]); big = A >= mn
    for a, e, y in b['seg']: d.line([q(a), q(e)], fill=(255, 60, 60) if big else (90, 160, 255), width=2 if big else 1)
    if big:
        c = q((b['lo'] + b['hi'])[[0, 2]] / 2); d.text(c, f"{i}:{b['hi'][1]-b['lo'][1]:.0f}", fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0)); print(i, b['mat'], b['file'], 'x %.1f..%.1f z %.1f..%.1f y %.1f..%.1f' % (b['lo'][0], b['hi'][0], b['lo'][2], b['hi'][2], b['lo'][1], b['hi'][1]), 'tri', len(b['T']), 'col', b['col'])
g = 50 if x1 - x0 > 300 else 20
for x in range(int(x0 // g + 1) * g, int(x1), g): d.line([q((x, z0)), q((x, z0 + 8 / S * 2))], fill=(0, 255, 0)); d.text(q((x, z0 + 8 / S * 2)), str(x), fill=(0, 255, 0))
for z in range(int(z0 // g + 1) * g, int(z1), g): d.line([q((x0, z)), q((x0 + 8 / S * 2, z))], fill=(0, 255, 0)); d.text(q((x0 + 8 / S * 2, z)), str(z), fill=(0, 255, 0))
im.save(out)
