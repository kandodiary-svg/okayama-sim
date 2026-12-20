# v267: 徒歩の「駅から出発」の駅の一覧 data/walk_stations.json を作る（リポジトリの一番上で python3 tools/pipeline/walk_stations.py）。
#   linked: 普通の街（再現範囲と、そこにつながる在来線・新幹線の延長区間）の駅。名前 → {p: 位置 [x, z]（km）, city: 再現範囲の中, hs: 新幹線だけ}
#     ここの駅は街を読み込む普通の徒歩でそのホームから始める。広域の列車でここの駅（同じ所にある駅）に着いたら普通の街へ移る
#   lines: 広域鉄道（data/jr_west）の路線 id → 駅名 → 位置 [x, z]（km）。同じ名前の別の駅（境線の上道など）を見分け、行き先の既定（近い、普通の街の駅）を決める
#   入力: data/jr.json、data/jr_ext.json・jr_himeji.json・jr_shinkansen_extension.json、data/jr_west/*.json
import json
D = 'data/'
r1 = lambda v: round(v, 2)
jr = json.load(open(D + 'jr.json'))
linked = {'岡山': {'p': [0.0, 0.0], 'city': 1}}
for pf in jr['platforms']:
    x = sum(p[0] for p in pf['xy']) / len(pf['xy']); z = sum(p[1] for p in pf['xy']) / len(pf['xy'])
    linked.setdefault(pf['st'], {'p': [r1(x / 1000), r1(z / 1000)], 'city': 1})
def dec(a):
    out, v = [], 0
    for d in a: v += d; out.append(v * 0.1)
    return out
for f in ['jr_ext.json', 'jr_himeji.json', 'jr_shinkansen_extension.json']:
    for b in json.load(open(D + f))['branches']:
        s, x, z = dec(b['s']), dec(b['x']), dec(b['z'])
        hs = 1 if b.get('hs') or 'shinkansen' in f or f == 'jr_himeji.json' else 0
        for q in b['stations']:
            k = 0
            while k < len(s) - 2 and s[k + 1] < q['s']: k += 1
            t = max(0, min(1, (q['s'] - s[k]) / ((s[k + 1] - s[k]) or 1)))
            p = [r1((x[k] + (x[k + 1] - x[k]) * t) / 1000), r1((z[k] + (z[k + 1] - z[k]) * t) / 1000)]
            e = linked.get(q['name'])
            if e is None: linked[q['name']] = {'p': p, 'hs': hs} if hs else {'p': p}
            elif not hs and e.get('hs'): del e['hs']; e['p'] = p   # 在来線の駅もある（福山・相生・姫路など）
lines = {}
for L in json.load(open(D + 'jr_west/index.json'))['lines']:
    g = json.load(open(D + 'jr_west/%d.json' % L['id']))
    lines[L['id']] = {st[0]: [r1(g['nodes'][st[1][0]][0] / 10000), r1(g['nodes'][st[1][0]][1] / 10000)] for st in g['stations']}   # nodes は 0.1m 単位の x, z, y
out = {'note': 'v267: 徒歩の駅から出発（tools/pipeline/walk_stations.py で作る）', 'linked': linked, 'lines': lines}
json.dump(out, open(D + 'walk_stations.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(linked), 'linked', sum(1 for e in linked.values() if e.get('hs')), 'hs only', sum(len(v) for v in lines.values()), 'line stations')
# 確かめ: 広域の同じ名前の駅との距離
far = [(n, lid, round(((v[n][0] - e['p'][0]) ** 2 + (v[n][1] - e['p'][1]) ** 2) ** .5, 1)) for n, e in linked.items() for lid, v in lines.items() if n in v]
print('far (>3km):', [t for t in far if t[2] > 3])
print('max near:', max(t[2] for t in far if t[2] <= 3))
