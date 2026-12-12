"""v148: 屋根（航空写真の区画: 傾いた屋根 roof=1 と平らな屋根）に建物ごとの屋根の色を頂点の色（col）として書く。画面側は航空写真ではなく、この色に瓦・スレートの筋（傾いた面）・防水の面のむら（平らな面）を描く。
使い方: python3 tools/pipeline/roofcolor_sample.py /tmp/rc/samples.pkl && python3 tools/pipeline/roofcolor.py /tmp/rc/samples.pkl
（roofs.py の後に 1 回。col が既にある区画は書き直す）"""
import os, sys, json, zlib, base64, collections, pickle, numpy as np
import shapely
from shapely import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from roofcolor_est import estimate
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); D = os.path.join(REPO, 'data')
S = json.load(open(os.path.join(D, 'scene.json')))
def rd(fn): return bytearray(zlib.decompress(base64.b64decode(open(os.path.join(D, fn), 'rb').read().strip())))
def wr(fn, buf):
    s = base64.b64encode(zlib.compress(bytes(buf), 9)); open(os.path.join(D, fn), 'wb').write(s); return len(s)
R = pickle.load(open(sys.argv[1] if len(sys.argv) > 1 else '/tmp/rc/samples.pkl', 'rb'))
by = collections.defaultdict(list)
for k, (i, ts, pix, wkb, p, cen) in enumerate(R):
    c, ok = estimate(pix, k, S['chunks'][i].get('roof') != 1); by[i].append((ts, c, shapely.from_wkb(wkb)))
DEF = np.array([72, 74, 78.0])   # 色の取れない屋根（いぶし瓦の灰色）
files = collections.defaultdict(list)
for i, c in enumerate(S['chunks']):
    if c['layer'] == 'bldg' and c['mat'] == 'ortho': files[c['file']].append(i)
nb = 0
for f, idx in sorted(files.items()):
    meta = S['files'][f]; buf = rd(meta['file'])
    for i in idx:
        c = S['chunks'][i]
        q = np.frombuffer(buf, np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(float) * c['scale'] + np.array(c['origin'])
        col = np.tile(DEF, (len(q), 1))
        B = by.get(i, [])
        for ts, cc, poly in B: col[ts] = cc
        if B and c.get('roof'):
            polys = [b[2].buffer(0.7) for b in B]; tree = STRtree(polys)
            cen = q.mean(1)[:, [0, 2]]
            pi, ti = tree.query(shapely.points(cen), predicate='within')
            col[pi] = np.array([B[t][1] for t in ti])
        nb += len(B)
        C = np.zeros((len(q), 3, 4), np.uint8); C[:, :, :3] = np.round(col)[:, None, :]; C[:, :, 3] = 255
        while len(buf) % 4: buf.append(0)
        c['col'] = len(buf); buf += C.tobytes()
    meta['raw'] = len(buf); meta['size'] = wr(meta['file'], buf)
json.dump(S, open(os.path.join(D, 'scene.json'), 'w'), ensure_ascii=False)
print('roof colours', nb)
