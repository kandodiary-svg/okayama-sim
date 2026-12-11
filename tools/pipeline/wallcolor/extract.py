"""v141: PLATEAU 岡山市 2025 の LOD2 建物の外壁写真から、建物ごとの壁の色・ガラスの割合を取り出す。
使い方: python3 extract.py RAW_DIR OUT.pkl
  RAW_DIR = CityGML zip から取り出した udx/bldg/<mesh>_bldg_6697_op.gml と <mesh>_bldg_6697_appearance/ のある所
出力: [dict(id, segs=[(x0,z0,x1,z1,y0,y1)...], wall=(r,g,b) 0-1, glass=0-1, dark=(r,g,b), n=画素数)]
  壁の色 = 窓（暗い・空を映す画素）を除いた画素の中央値、ガラスの割合 = 暗い画素の割合
座標: x=(lon-133.91968)*91545, z=(34.66551-lat)*110540
"""
import sys, os, glob, pickle, re, numpy as np
from lxml import etree
from PIL import Image, ImageDraw
NS = {'gml': 'http://www.opengis.net/gml', 'app': 'http://www.opengis.net/citygml/appearance/2.0',
      'bldg': 'http://www.opengis.net/citygml/building/2.0', 'core': 'http://www.opengis.net/citygml/2.0'}
G = '{http://www.opengis.net/gml}'; A = '{http://www.opengis.net/citygml/appearance/2.0}'; B = '{http://www.opengis.net/citygml/building/2.0}'
RAW, OUT = sys.argv[1], sys.argv[2]

def xz(lat, lon): return (lon - 133.91968) * 91545, (34.66551 - lat) * 110540

def parse_app(fn):
    T = {}
    for ev, el in etree.iterparse(fn, tag=A + 'ParameterizedTexture'):
        img = el.findtext(A + 'imageURI')
        for tg in el.iter(A + 'target'):
            pid = tg.get('uri').lstrip('#')
            tc = tg.find('.//' + A + 'textureCoordinates')
            if tc is None or not tc.text: continue
            uv = np.array(tc.text.split(), float).reshape(-1, 2)
            T[pid] = (img, uv)
        el.clear()
    return T

_imc = {}
def img(path):
    if path not in _imc:
        if len(_imc) > 40: _imc.clear()
        try: _imc[path] = np.asarray(Image.open(path).convert('RGB'))
        except Exception: _imc[path] = None
    return _imc[path]

def pixels(path, uv):
    a = img(path)
    if a is None: return None
    h, w = a.shape[:2]
    P = [(float(u * w), float((1 - v) * h)) for u, v in uv]
    xs = [p[0] for p in P]; ys = [p[1] for p in P]
    x0, x1 = max(0, int(min(xs))), min(w, int(max(xs)) + 1); y0, y1 = max(0, int(min(ys))), min(h, int(max(ys)) + 1)
    if x1 - x0 < 2 or y1 - y0 < 2: return None
    m = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(m).polygon([(x - x0, y - y0) for x, y in P], fill=1)
    mk = np.asarray(m, bool)
    return a[y0:y1, x0:x1][mk]

out = []
for fn in sorted(glob.glob(os.path.join(RAW, 'udx/bldg/*_op.gml'))):
    T = parse_app(fn); base = os.path.dirname(fn)
    print(os.path.basename(fn), 'textured polys', len(T), flush=True)
    if not T: continue
    nb = 0
    for ev, el in etree.iterparse(fn, tag=B + 'Building'):
        bid = el.get(G + 'id')
        segs = []; px = []
        for ws in el.iter(B + 'WallSurface'):
            for pol in ws.iter(G + 'Polygon'):
                pid = pol.get(G + 'id')
                pl = pol.find('.//' + G + 'exterior//' + G + 'posList')
                if pl is None: continue
                c = np.array(pl.text.split(), float).reshape(-1, 3)
                X, Z = xz(c[:, 0], c[:, 1]); Y = c[:, 2]
                # 壁の水平な広がり（いちばん離れた 2 点）
                P2 = np.stack([X, Z], 1); d = ((P2[:, None] - P2[None]) ** 2).sum(-1); i, j = np.unravel_index(d.argmax(), d.shape)
                if d[i, j] > 0.25: segs.append((P2[i, 0], P2[i, 1], P2[j, 0], P2[j, 1], float(Y.min()), float(Y.max())))
                if pid in T:
                    im, uv = T[pid]
                    pp = pixels(os.path.join(base, im), uv)
                    if pp is not None and len(pp): px.append(pp)
        el.clear()
        while el.getprevious() is not None: del el.getparent()[0]
        if not segs or not px: continue
        p = np.concatenate(px).astype(float) / 255.0
        if len(p) < 30: continue
        L = p @ np.array([0.30, 0.59, 0.11]); sat = p.max(1) - p.min(1)
        # 窓: 暗い画素・空を映す青い画素
        dark = (L < np.median(L) * 0.62) | ((p[:, 2] > p[:, 0] + 0.06) & (L < np.median(L) * 0.85))
        wallp = p[~dark] if (~dark).sum() > 20 else p
        out.append(dict(id=bid, segs=segs, wall=tuple(np.median(wallp, 0)), glass=float(dark.mean()),
                        dark=tuple(np.median(p[dark], 0)) if dark.sum() > 5 else (0.1, 0.11, 0.12), n=int(len(p))))
        nb += 1
    print('  buildings with colour', nb, flush=True)
pickle.dump(out, open(OUT, 'wb'))
print('total', len(out))
