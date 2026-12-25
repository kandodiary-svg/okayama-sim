#!/usr/bin/env python3
"""街角の案内地図板の絵（素材の絵は架空の地図なので、シミュレーターの道路データから岡山駅周辺の地図を描く）。 python3 mapart.py <リポジトリ> <出力 png>"""
import json, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
R, O = sys.argv[1:3]; S = 3; W, H = 1024 * S, 800 * S; X0, Z0, SC = -760, -780, 2560 / W   # 1 画素 = SC m（東西 2560m）
T = json.load(open(R + '/data/traffic.json')); 
px = lambda x, z: ((x - X0) / SC, (z - Z0) / SC + 88 * S)
im = Image.new('RGB', (W, H), '#eef0e6'); d = ImageDraw.Draw(im)
A = np.load(sys.argv[3]) if len(sys.argv) > 3 else None
for cls, w, c in (('u', 5, '#ffffff'), ('r', 7, '#ffffff'), ('t', 11, '#fff3b0'), ('s', 14, '#ffd98a'), ('p', 16, '#ffc266')):
    for l in T['lanes'] + T['conns']:
        if (T['lanes'][l['a']]['c'] if 'a' in l else l['c']) != cls or l.get('k') in ('l', 'r', 'u') and 'a' in l: continue
        P = A[l['o']:l['o'] + l['m']][:, [0, 2]]; P = np.concatenate([P[:-1:6], P[-1:]])
        if len(P) < 2 or P[:, 0].max() < X0 or P[:, 0].min() > X0 + 2560 or P[:, 1].max() < Z0 or P[:, 1].min() > Z0 + 2000: continue
        d.line([px(*p) for p in P], fill=c, width=int(w / SC * (1.0 if cls in 'ur' else .75)), joint='curve')
RT = json.load(open(R + '/data/routes.json'))
def lines(o, out):
    if isinstance(o, dict):
        if isinstance(o.get('track'), list): out.append(o)
        for v in o.values(): lines(v, out)
    elif isinstance(o, list):
        for v in o[:50]: lines(v, out)
L = []; lines(RT, L)
F = lambda s, b=0: ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', int(s * S))
for r in L: d.line([px(p[0], p[2]) for p in r['track']], fill='#c2438f', width=3 * S)
J = json.load(open(R + '/data/jr.json'))
def lab(x, z, t, s=17, c='#333', bg=None):
    p = px(x, z); f = F(s); w = d.textlength(t, font=f)
    d.rounded_rectangle((p[0] - w / 2 - 5 * S, p[1] - s * S * .62, p[0] + w / 2 + 5 * S, p[1] + s * S * .62), 4 * S, fill=bg or '#ffffff'); d.text(p, t, font=f, fill=c, anchor='mm')
P = {p[0]: (p[2], p[3]) for p in json.load(open(R + '/data/poi.json'))['p']}
for n, t in (('岡山神社', '岡山神社'), ('後楽園', '後楽園'), ('下石井公園', '下石井公園'), ('南方上公園', '南方上公園'), ('弓之町公園', '弓之町公園'), ('岡山中央郵便局', '中央郵便局'), ('烏城公園', '烏城公園')):
    if n in P: lab(*P[n], t, 16, '#1d5b32' if '園' in n else '#6b3a1c')
lab(1498, 34, '岡山城', 18, '#6b3a1c'); lab(-34, -120, '岡山駅', 26, '#ffffff', '#1557b0')
seen = set()
for r in L:
    for s in r.get('stops', []):
        n = s.get('name') if isinstance(s, dict) else None; q = (s.get('x'), s.get('z')) if isinstance(s, dict) else (None, None)
        if n and q[0] is not None and n not in seen: seen.add(n); lab(q[0], q[1], n, 12, '#8d1f63')
d.rectangle((0, 0, W, 84 * S), fill='#1d3f5e'); d.text((28 * S, 42 * S), '岡山駅周辺 案内図', font=F(44), fill='white', anchor='lm', stroke_width=S // 2, stroke_fill='white'); d.text((W - 24 * S, 42 * S), 'Okayama Station Area Map', font=F(22), fill='#cfe0ee', anchor='rm')
x, y = W - 60 * S, 150 * S; d.polygon([(x, y - 34 * S), (x - 14 * S, y + 14 * S), (x, y + 4 * S), (x + 14 * S, y + 14 * S)], fill='#1d3f5e'); d.text((x, y + 32 * S), 'N', font=F(24), fill='#1d3f5e', anchor='mm')
b = 500 / SC; d.line((30 * S, H - 30 * S, 30 * S + b, H - 30 * S), fill='#333', width=4 * S); d.text((30 * S + b / 2, H - 46 * S), '500m', font=F(18), fill='#333', anchor='mm')
im.resize((1024, 800), Image.LANCZOS).save(O)
