"""v144: PLATEAU の建物（LOD2 の壁、なければ LOD1 の立体の側面）から壁の線分を取り出す。
使い方: python3 segs.py RAWDIR OUT.pkl  → [dict(id, segs=[(x0,z0,x1,z1,y0,y1)...])]（apply.py の colors.pkl と同じ形）"""
import sys, os, glob, pickle, numpy as np
from lxml import etree
from multiprocessing import Pool
B = '{http://www.opengis.net/citygml/building/2.0}'; G = '{http://www.opengis.net/gml}'
def xz(lat, lon): return (lon - 133.91968) * 91545, (34.66551 - lat) * 110540
def segof(pl):
    c = np.array(pl.text.split(), float).reshape(-1, 3)
    X, Z = xz(c[:, 0], c[:, 1]); Y = c[:, 2]
    if Y.max() - Y.min() < 1.0: return None
    P2 = np.stack([X, Z], 1); d = ((P2[:, None] - P2[None]) ** 2).sum(-1); i, j = np.unravel_index(d.argmax(), d.shape)
    if d[i, j] < 0.25: return None
    # 垂直な面だけ（水平の広がりに比べ、線からの外れが小さい）
    a, b = P2[i], P2[j]; u = (b - a) / np.sqrt(d[i, j]); off = np.abs((P2 - a) @ np.array([-u[1], u[0]]))
    if off.max() > 0.3: return None
    return (a[0], a[1], b[0], b[1], float(Y.min()), float(Y.max()))
def work(fn):
    out = []
    for ev, el in etree.iterparse(fn, tag=B + 'Building'):
        bid = el.get(G + 'id'); segs = []
        for ws in el.iter(B + 'WallSurface'):
            for pl in ws.iter(G + 'posList'):
                s = segof(pl)
                if s: segs.append(s)
        if not segs:
            for so in el.iter(B + 'lod1Solid'):
                for pl in so.iter(G + 'posList'):
                    s = segof(pl)
                    if s: segs.append(s)
        el.clear()
        while el.getprevious() is not None: del el.getparent()[0]
        if segs: out.append(dict(id=bid, segs=segs))
    return out
if __name__ == '__main__':
    fs = sorted(glob.glob(os.path.join(sys.argv[1], 'udx/bldg/*_op.gml')))
    with Pool(4) as p: R = p.map(work, fs)
    A = [b for r in R for b in r]
    pickle.dump(A, open(sys.argv[2], 'wb')); print('buildings', len(A), 'segs', sum(len(b['segs']) for b in A))
