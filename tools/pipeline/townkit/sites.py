#!/usr/bin/env python3
"""街の小物（TownKit）の置き場所の表 data/tk/sites.json を作る。 python3 sites.py <リポジトリ>
   post: 郵便ポストの追加（推定。OpenStreetMap の 56 本に無い所へ、郵便局の前・コンビニや店の前に、間を 230m 以上あけて）
   lots: コインパーキングの設備（推定。data/missions.json の「駐車場らしい場所」のうち、ミッションに使わない小さい区画の一部）[x, z, 向き（出入口の方・度）, 半径]
   parks: 公園（data/poi.json = OpenStreetMap の公園・緑地）[x, z, 名前] / schools: 小中高 [x, z] / shrines: 神社 j・寺 t [x, z, 名前, 種類, 社の正面…（下の AX の行）]（どちらも poi.json。教会や他の宗教の施設は入れない）
   works: 工事現場（推定。「駐車場らしい場所」のうち、lots に使わなかった所の一部。実在の工事ではない）/ maps: 案内地図板 [x, z]（岡山駅・電停・中心部の公園と城のそば。推定）"""
import json, math, sys, zlib
R = sys.argv[1]; L = lambda f: json.load(open(f'{R}/data/{f}')); h = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
S = [s for s in L('shopfronts.json')['items'] if s.get('k') == 'f' and 'nx' in s]; ex = [tuple(p) for p in L('streetprops.json')['post']]; post = []
def run(sel, d):
    for s in sel:
        x, z = s['x'] + s['nx'] * 1.2, s['z'] + s['nz'] * 1.2
        if all(math.hypot(x - a, z - b) >= d for a, b in ex): ex.append((x, z)); post.append([round(x, 1), round(z, 1)] + ([1] if h('old', x) < .04 else []))
run([s for s in S if '〒' in (s.get('tx') or '')], 40)
for sv, d in (('conv', 230), ('retail', 260), ('food', 260), (None, 280)): run([s for s in S if sv is None or s.get('sv') == sv], d)
lots = []
for a in L('missions.json')['park']:
    x, z, yaw, r = a[0], a[1], a[2], a[6]
    if 5 <= r < 6.5 and h('lot', x, z) < .8 and all(math.hypot(x - b[0], z - b[1]) > 45 for b in lots): lots.append([x, z, yaw, r, 1 if r < 5.6 and h('lift', x, z) < .16 else 0])
works = []
for a in L('missions.json')['park']:
    x, z, yaw, r = a[0], a[1], a[2], a[6]
    if 6.2 <= r < 11 and h('work', x, z) < .5 and all(math.hypot(x - b[0], z - b[1]) > 60 for b in lots) and all(math.hypot(x - b[0], z - b[1]) > 600 for b in works): works.append([x, z, yaw, r])
P = L('poi.json')['p']; parks = [[p[2], p[3], p[0]] for p in P if p[1] == 12 and any(k in p[0] for k in ('公園', '遊園地', '広場', '緑地')) and '相撲' not in p[0]]
schools = [[p[2], p[3]] for p in P if p[1] == 4 and any(k in p[0] for k in ('小学校', '中学校', '高等学校', '支援学校', '盲学校', '中等教育')) and '通信' not in p[0]]
shrines = [[p[2], p[3], p[0], 'j' if any(k in p[0] for k in ('神社', '宮', '社')) else 't'] for p in P if p[1] == 13 and any(p[0].endswith(k) or k + ' ' in p[0] for k in ('神社', '宮', '社', '寺', '不動明王', '慈眼堂', '藥師院', '分社', '拝殿'))  and not any(k in p[0] for k in ('教会', '教団', '天理', '顕正', '本殿'))]
# 神社と寺: 建物の表（1m の升）から、社の外形と正面（道へ出られる側）を求める
def shrine_axis(R):
    import sys, numpy as np
    sys.path.insert(0, R + '/tools/pipeline'); import geo_io; geo_io.OUT = R + '/data'
    m = L('scene.json')['drive']; raw = geo_io.read_legacy('drive'); n = m['nx'] * m['nz']
    K = np.frombuffer(raw[n * 2:n * 3], np.uint8).reshape(m['nz'], m['nx']); B = np.unpackbits(np.frombuffer(raw[n * 3:n * 3 + m['brow'] * m['bnz']], np.uint8).reshape(m['bnz'], m['brow']), axis=1)[:, :m['bnx']]
    X0, Z0 = m['x0'], m['z0']; b = lambda x, z: B[int(z - Z0), int(x - X0)] == 1; k = lambda x, z: K[int((z - Z0) // 2), int((x - X0) // 2)]
    lane = np.frombuffer(zlib.decompress(open(R + '/data/tk/lane.bin.z', 'rb').read()), np.uint8).reshape(9128, 1420); lane = np.unpackbits(np.bitwise_xor.accumulate(lane, axis=0), axis=1); ln = lambda x, z: lane[int(z + 4692), int(x + 4048)] == 1
    def comp(i, j):   # つながった建物の升
        S, Q = {(i, j)}, [(i, j)]
        while Q and len(S) < 900:
            a, c = Q.pop()
            for d, e in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (a + d, c + e)
                if q not in S and B[q[1], q[0]]: S.add(q); Q.append(q)
        return S
    def one(x, z):
        i0, j0 = int(x - X0), int(z - Z0); best = None; seen = set()
        for i in range(i0 - 22, i0 + 23):
            for j in range(j0 - 22, j0 + 23):
                if B[j, i] and (i, j) not in seen:
                    S = comp(i, j); seen |= S
                    if not 4 <= len(S) < 900: continue
                    P = np.array([(a + .5 + X0, c + .5 + Z0) for a, c in S]); d = np.hypot(P[:, 0] - x, P[:, 1] - z).min(); s = d - min(len(S), 120) * .06   # 近くて、小さすぎない棟
                    if best is None or s < best[0]: best = (s, d, P)
        if not best or best[1] > 20: return None
        P = best[2]; r = None
        for t in range(0, 90, 2):   # いちばん小さい四角
            a = math.radians(t); u = P @ [math.cos(a), math.sin(a)]; v = P @ [-math.sin(a), math.cos(a)]; A = (np.ptp(u) + 1) * (np.ptp(v) + 1)
            if r is None or A < r[0] - .5: r = (A, a, u.min() - .5, u.max() + .5, v.min() - .5, v.max() + .5)
        A, a, u0, u1, v0, v1 = r; e = ((math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))); c = [(u0 + u1) / 2 * e[0][q] + (v0 + v1) / 2 * e[1][q] for q in (0, 1)]; H = ((u1 - u0) / 2, (v1 - v0) / 2); o = []
        for w in (0, 1):
            for s in (1, -1):
                f = (e[w][0] * s, e[w][1] * s); fx, fz = c[0] + f[0] * (H[w] + .3), c[1] + f[1] * (H[w] + .3); d = 0; road = False
                while d < 60:
                    q = (fx + f[0] * (d + .8), fz + f[1] * (d + .8)); p = (-f[1], f[0])
                    if any(b(q[0] + p[0] * g, q[1] + p[1] * g) for g in (-1, 0, 1)): break
                    if k(*q) == 1 or ln(*q): road = True; break
                    d += .5
                wide = H[1 - w] > H[w] * .8   # 社の正面は長い方の面が多い
                o.append(((0 if d < 4 else 30) + (25 if road else 0) + (8 if wide else 0) - max(0, d - 30) + min(d, 14) * .4 + (4 if f[1] > .7 else 0), fx, fz, math.degrees(math.atan2(*f)), d, H[1 - w] * 2, H[w] * 2, road))
        b0 = max(o); return None if b0[4] < 3.5 else [round(float(q), 1) for q in b0[1:7]] + [1 if b0[7] else 0]
    return one
AX = shrine_axis(R); shrines = [s + (AX(s[0], s[1]) or []) for s in shrines]; shrines = [s for i, s in enumerate(shrines) if len(s) < 5 or not any(len(q) > 4 and math.hypot(s[4] - q[4], s[5] - q[5]) < 6 for q in shrines[:i])]   # [x, z, 名前, 種類, 正面の真ん中 x, z, 向き（度）, 道か建物までの奥行き, 正面の幅, 社の奥行き, 道に出るか]
print('神社と寺', len(shrines), '正面が決まった', sum(len(s) > 4 for s in shrines)); [print(s) for s in shrines]
rt = L('routes.json'); maps = [[-52, -40], [-60, 22], [1440, 60], [1500, -60]]
for k in ('higashi', 'seiki'):
    T = rt[k]['track']; arc = [0]
    for i in range(1, len(T)): arc.append(arc[-1] + math.hypot(T[i][0] - T[i-1][0], T[i][2] - T[i-1][2]))
    for s in rt[k]['stops'][1:]: i = min(range(len(arc)), key=lambda i: abs(arc[i] - s['arc'])); maps.append([T[i][0], T[i][2]])
maps += [p[:2] for p in parks if math.hypot(p[0] - 500, p[1] - 100) < 1100]; M = []
for p in maps:
    if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 60 for q in M): M.append([round(p[0], 1), round(p[1], 1)])
# 建物などを建てる空き地（buildings.txt: 名前 → [x, z, 向き]。地面・建物の表で、広さが足りて道・建物に掛からないことを画面の中で確かめた所。実在しない推定の建物）
import re, os
bld = [[k] + v for k, L in json.loads(re.sub(r'([a-z]\w*):', r'"\1":', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'buildings.txt')).read())).items() for v in L]
# 配送の倉庫・荷さばき場・配達先・ヘリの着陸場所（missions.json）に掛かる所は使わない
MS = L('missions.json'); PT = [(a[0], a[1], 9) for a in MS['depot']] + [(a[4], a[5], 9) for a in MS['depot']] + [(a[6], a[7], 5) for a in MS['depot']] + [(a[0], a[1], 7) for a in MS['heli']] + [(a[0], a[1], 1.5) for a in MS['drop']]
SZ = json.loads('{' + re.sub(r'([a-z]\w*):', r'"\1":', re.search(r'const BS = \{(.*?)\};', open(f'{R}/tools/app/townkit.js').read()).group(1)) + '}')
def clear(x, z, yw, w, d):
    a = math.radians(yw); f = (math.sin(a), math.cos(a)); p = (f[1], -f[0])
    for q in PT:
        dx, dz = q[0] - x, q[1] - z; u = max(0, abs(dx * p[0] + dz * p[1]) - w / 2); v = max(0, abs(dx * f[0] + dz * f[1]) - d / 2)
        if math.hypot(u, v) < q[2]: return False
    return True
bad = [b for b in bld if not clear(b[1], b[2], b[3], *SZ.get(b[0], [5, 9]))]; print('重なりで外した建物', len(bad), bad); bld = [b for b in bld if b not in bad]
n0 = len(works), len(lots); works = [w for w in works if clear(w[0], w[1], w[2], 12, 12)]; lots = [w for w in lots if clear(w[0], w[1], w[2], 9, 9)]; print('工事・駐車場', n0, len(works), len(lots))
stops = {(round(q[0], 1), round(q[1], 1)) for r in [L('bus.json')] + L('bus_routes.json')['routes'] for s in r['stops'] for q in (s.get('pole'), s.get('pole_osm')) if q} | {(round(i[1], 1), round(i[2], 1)) for i in L('busstopfurn.json')['items']}
json.dump({'note': '推定の場所を含む（tools/pipeline/townkit/sites.py）。© OpenStreetMap contributors (ODbL)', 'post': post, 'lots': lots, 'parks': parks, 'schools': schools, 'shrines': shrines, 'works': works, 'maps': M, 'bld': bld, 'stops': sorted(stops), 'cross': [e[8] for e in L('peds.json')['edges'] if e[2] == 1]}, open(f'{R}/data/tk/sites.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print({'post': len(post), 'lots': len(lots), 'parks': len(parks), 'schools': len(schools), 'shrines': len(shrines), 'works': len(works), 'maps': len(M)})
