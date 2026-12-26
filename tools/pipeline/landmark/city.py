"""街の建物（PLATEAU から作った三角形）を読み、つながりごとに棟へ分ける。"""
import json, zlib, base64, numpy as np, os, sys, pickle, collections, functools
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../data/')
SC = json.load(open(R + 'scene.json'))
@functools.lru_cache(maxsize=64)
def buf(fk):
    f = SC['files'][fk]['file']; d = open(R + f, 'rb').read()
    return zlib.decompress(d if f.endswith('.bin') else base64.b64decode(d))
def pos(c): return (np.frombuffer(buf(c['file']), np.int16, c['count'] * 3, c['pos']).reshape(-1, 3) * c['scale'] + np.array(c['origin'])).astype(np.float64)
def col(c): return np.frombuffer(buf(c['file']), np.uint8, c['count'] * 4, c['col']).reshape(-1, 4) if 'col' in c else None
def tris(x0, z0, x1, z1, kinds=('bldg_plain', 'bldg_proc', 'bldg_tex', 'bldghi')):
    """範囲に中心が入る建物の三角形 [(chunk, index 列, T)]"""
    out = []
    for c in SC['chunks']:
        if c['layer'] != 'bldg' or c['file'].split('@')[0] not in kinds: continue
        o = c['origin']; s = 32768 * c['scale']
        if o[0] - s > x1 or o[0] + s < x0 or o[2] - s > z1 or o[2] + s < z0: continue
        T = pos(c).reshape(-1, 3, 3); M = T.mean(1); k = np.nonzero((M[:, 0] > x0) & (M[:, 0] < x1) & (M[:, 2] > z0) & (M[:, 2] < z1))[0]
        if len(k): out.append((c, k, T[k]))
    return out
def inpoly(P, x, z):
    P = np.asarray(P, float); c = np.zeros(np.shape(x), bool); j = len(P) - 1
    for i in range(len(P)):
        xi, zi = P[i]; xj, zj = P[j]
        with np.errstate(divide='ignore', invalid='ignore'):
            c ^= ((zi > z) != (zj > z)) & (x < (xj - xi) * (z - zi) / ((zj - zi) or 1e-12) + xi)
        j = i
    return c
def comps(T):
    """頂点を共有する三角形のまとまり（5cm）"""
    v = np.unique(np.round(T.reshape(-1, 3) * 20).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1, 3); u = np.arange(v.max() + 1)
    def f(a):
        while u[a] != a: u[a] = u[u[a]]; a = u[a]
        return a
    for a, b, c in v:
        r = f(a); u[f(b)] = r; u[f(c)] = r
    return np.unique([f(a) for a in v[:, 0]], return_inverse=True)[1]
def buildings(x0, z0, x1, z1, pad=60):
    """範囲に掛かる棟 [{id, file, mat, col, T(壁), lo, hi, roof(その上の屋根の三角形), ring(平面の線分)}]。plain と proc だけ"""
    W = []; RF = []
    for c, k, T in tris(x0 - pad, z0 - pad, x1 + pad, z1 + pad, ('bldg_plain', 'bldg_proc')):
        if c['mat'].startswith('facade_') or c['mat'] in ('wafu', 'color'):
            C = col(c); W.append((c, k, T, C[k * 3] if C is not None else np.zeros((len(k), 4))))
        else: RF.append(T)
    A = np.concatenate([w[2] for w in W]); C = np.concatenate([w[3] for w in W]); src = [(w[0]['file'], w[0]['mat'], w[0]['pos'], int(i)) for w in W for i in w[1]]
    cid = comps(A); RT = np.concatenate(RF) if RF else np.zeros((0, 3, 3)); M = RT.mean(1); out = []
    for i in range(cid.max() + 1):
        ti = np.nonzero(cid == i)[0]; P = A[ti].reshape(-1, 3); lo, hi = P.min(0), P.max(0)
        if hi[0] < x0 or lo[0] > x1 or hi[2] < z0 or lo[2] > z1: continue
        seg = {}
        for t in A[ti]:
            for a, b in ((0, 1), (1, 2), (0, 2)):
                p, q = t[a], t[b]
                if np.hypot(p[0] - q[0], p[2] - q[2]) < .05: continue
                key = tuple(sorted((tuple(np.round(p[[0, 2]] * 10).astype(int)), tuple(np.round(q[[0, 2]] * 10).astype(int))))); y = seg.get(key, (None, None, -1e9))[2]; seg[key] = (p[[0, 2]], q[[0, 2]], max(y, p[1], q[1]))
        out.append(dict(file=src[ti[0]][0], mat=src[ti[0]][1], col=C[ti[0]].tolist(), src=[src[j] for j in ti], T=A[ti], lo=lo, hi=hi, seg=list(seg.values())))
    out.sort(key=lambda b: -(b['hi'][0] - b['lo'][0]) * (b['hi'][2] - b['lo'][2])); return out, RT
def ortho(x0, z0, x1, z1, S):
    from PIL import Image
    im = Image.new('RGB', (int((x1 - x0) * S), int((z1 - z0) * S)))
    for o in SC['ortho']:
        if o['x0'] > x1 or o['x0'] + o['size'] < x0 or o['z0'] > z1 or o['z0'] + o['size'] < z0: continue
        t = Image.open(R + o['file']).convert('RGB'); k = t.width / o['size']; a = [max(x0, o['x0']), max(z0, o['z0']), min(x1, o['x0'] + o['size']), min(z1, o['z0'] + o['size'])]
        cr = t.crop([int((a[0] - o['x0']) * k), int((a[1] - o['z0']) * k), int((a[2] - o['x0']) * k), int((a[3] - o['z0']) * k)]).resize((max(1, int((a[2] - a[0]) * S)), max(1, int((a[3] - a[1]) * S)))); im.paste(cr, (int((a[0] - x0) * S), int((a[1] - z0) * S)))
    return im
