"""v148: 屋根（航空写真の区画）の建物ごとに、航空写真の屋根の画素を集める → /tmp/rc/samples.pkl"""
import os, sys, json, zlib, base64, collections, pickle, numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely.ops import unary_union
import shapely
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); D = os.path.join(REPO, 'data')
S = json.load(open(os.path.join(D, 'scene.json')))
def rd(fn): return bytearray(zlib.decompress(base64.b64decode(open(os.path.join(D, fn), 'rb').read().strip())))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rc/samples.pkl'
imgs = {}
def page(p):
    if p not in imgs:
        imgs.clear(); imgs[p] = np.asarray(Image.open(os.path.join(D, S['ortho'][p]['file'])).convert('RGB')).astype(np.float32)
    return imgs[p]
res = []   # (chunk index, list of tri idx (flat), pixels Nx3, polygon wkb)
idx = sorted([i for i, c in enumerate(S['chunks']) if c['layer'] == 'bldg' and c['mat'] == 'ortho'], key=lambda i: S['chunks'][i]['page'])   # 傾いた屋根（roof）と、平らな屋根など残りの航空写真の屋根
bufs = {}
for n, i in enumerate(idx):
    c = S['chunks'][i]; f = S['files'][c['file']]['file']
    if f not in bufs: bufs.clear(); bufs[f] = rd(f)
    buf = bufs[f]
    q = np.frombuffer(buf, np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(float) * c['scale'] + np.array(c['origin'])
    uv = np.frombuffer(buf, np.uint16, c['count'] * 2, c['uv']).reshape(-1, 3, 2).astype(float) / 65535.0
    nrm = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); L = np.linalg.norm(nrm, axis=1) + 1e-12; ny = nrm[:, 1] / L
    flat = np.where(ny > 0.9995)[0] if c.get('roof') else np.where(L > 1e-6)[0]   # roof: 平らな面＝足もと（1 棟）。他: 全部の三角形をつながりで 1 棟ずつ
    key = {}; par = {t: t for t in flat}
    def fd(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in flat:
        for v in q[t]:
            k = (round(v[0] * 100), round(v[1] * 100), round(v[2] * 100))
            if k in key: par[fd(t)] = fd(key[k])
            else: key[k] = t
    comp = collections.defaultdict(list)
    for t in flat: comp[fd(t)].append(t)
    img = page(c['page']); H, W = img.shape[:2]
    for ts in comp.values():
        Q = q[ts]; poly = unary_union([Polygon(t[:, [0, 2]]) for t in Q if Polygon(t[:, [0, 2]]).area > 1e-4])
        if poly.is_empty: continue
        X = Q.reshape(-1, 3)[:, [0, 2]]; U = uv[ts].reshape(-1, 2)
        co, *_ = np.linalg.lstsq(np.c_[X, np.ones(len(X))], U, rcond=None)
        inner = poly.buffer(-0.8)
        if inner.is_empty or inner.area < 4: inner = poly.buffer(-0.3)
        if inner.is_empty: continue
        mnx, mnz, mxx, mxz = inner.bounds
        gx, gz = np.meshgrid(np.arange(mnx, mxx, 0.4), np.arange(mnz, mxz, 0.4))
        m = shapely.contains_xy(inner, gx, gz); P = np.c_[gx[m], gz[m]]
        if len(P) < 6: continue
        UV = np.c_[P, np.ones(len(P))] @ co
        px = np.clip((UV[:, 0] * W).astype(int), 0, W - 1); py = np.clip(((1 - UV[:, 1]) * H).astype(int), 0, H - 1)
        res.append((i, ts, img[py, px].astype(np.uint8), shapely.to_wkb(poly), c['page'], np.array(poly.centroid.coords[0])))
    if n % 50 == 0: print(n, len(idx), len(res), flush=True)
pickle.dump(res, open(OUT, 'wb'))
print('buildings', len(res))
