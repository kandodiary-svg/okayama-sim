#!/usr/bin/env python3
"""宗教施設の建物を地図のデータから取り出す（build.py の前に）。 python3 extract.py <リポジトリ> <作業フォルダ>
   PLATEAU の詳細用途 4227（宗教施設）の外壁は材質 facade_temple。つながる壁を 1 棟にまとめ、平面形（軒先の線）を 20cm の升で塗り、長方形で覆う。
   出力 work/bl.pkl: 1 棟ごとの { proc（LOD2 か）, V（壁の三角形）, lo, hi, parts, th（向き）, R（長方形）, m（升） }、work/sites.pkl: 10m 以内の建物をまとめた敷地と、近くの寺社の名前"""
import sys, os, json, zlib, base64, math, pickle, lzma, collections, multiprocessing as mp, numpy as np
REPO, WORK = sys.argv[1], sys.argv[2]; R = REPO + '/data/'; SC = json.load(open(R + 'scene.json')); _b = {}; CS = .2
def buf(fk):
    if fk not in _b: d = open(R + SC['files'][fk]['file'], 'rb').read(); _b[fk] = zlib.decompress(d if SC['files'][fk]['file'].endswith('.bin') else base64.b64decode(d))
    return _b[fk]
def pos(c): return np.frombuffer(buf(c['file']), np.int16, c['count'] * 3, c['pos']).reshape(-1, 3) * c['scale'] + np.array(c['origin'])
def col(c): return np.frombuffer(buf(c['file']), np.uint8, c['count'] * 4, c['col']).reshape(-1, 4)
class UF(dict):
    def f(s, a):
        while s.setdefault(a, a) != a: s[a] = s[s[a]]; a = s[a]
        return a
def comps(P):
    _, v = np.unique(np.round(P * 20).astype(np.int64), axis=0, return_inverse=True); T = v.reshape(-1, 3); u = list(range(v.max() + 1))
    def f(a):
        while u[a] != a: u[a] = u[u[a]]; a = u[a]
        return a
    for a, b, c in T: u[f(b)] = f(a); u[f(c)] = f(a)
    return np.unique([f(a) for a in T[:, 0]], return_inverse=True)[1]
def segs(V):
    out = {}
    for T in V:
        p = T[:, [0, 2]]; d, a, b = max((float(np.hypot(*(p[a] - p[b]))), a, b) for a, b in ((0, 1), (1, 2), (0, 2)))
        if d >= .05: ka, kb = (tuple(np.round(p[i] * 20).astype(int)) for i in (a, b)); out[tuple(sorted((ka, kb)))] = (p[a], p[b])
    return list(out.values())
def orient(sg): s = sum(np.hypot(*(b - a)) * np.exp(4j * math.atan2(b[1] - a[1], b[0] - a[0])) for a, b in sg); return float(np.angle(s) / 4)
def grid(V):    # 平面形の内側の升 (th, u0, v0, mask)。u = (cos, sin), v = (-sin, cos)
    sg = segs(V)
    if not sg: return None
    th = orient(sg); C, S = math.cos(th), math.sin(th); L = [((a[0] * C + a[1] * S, -a[0] * S + a[1] * C), (q[0] * C + q[1] * S, -q[0] * S + q[1] * C)) for a, q in sg]; A = np.array(L).reshape(-1, 2); (u0, v0), (u1, v1) = A.min(0), A.max(0)
    U, W = u0 + (np.arange(max(1, math.ceil((u1 - u0) / CS))) + .5) * CS, v0 + (np.arange(max(1, math.ceil((v1 - v0) / CS))) + .5) * CS; m = np.zeros((len(W), len(U)), bool)
    for (au, av), (bu, bv) in L:
        if abs(av - bv) > 1e-9: m ^= ((av > W) != (bv > W))[:, None] & (U[None, :] < ((bu - au) * (W - av) / (bv - av) + au)[:, None])
    return (th, float(u0), float(v0), m) if m.any() else None
def rastri(T, th=None):    # 三角形（屋根）の集まりから升（LOD2 の建物）
    if th is None:
        e = [(t[a], t[b]) for t in T[:, :, [0, 2]] for a, b in ((0, 1), (1, 2), (0, 2))]; th = orient(e)
    C, S = math.cos(th), math.sin(th); P = np.stack([T[..., 0] * C + T[..., 2] * S, -T[..., 0] * S + T[..., 2] * C], -1); (u0, v0), (u1, v1) = P.reshape(-1, 2).min(0), P.reshape(-1, 2).max(0)
    X, Y = np.meshgrid(u0 + (np.arange(math.ceil((u1 - u0) / CS)) + .5) * CS, v0 + (np.arange(math.ceil((v1 - v0) / CS)) + .5) * CS); m = np.zeros(X.shape, bool)
    for a, b, c in P:
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-6: continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; m |= (w1 >= -1e-6) & (w2 >= -1e-6) & (w1 + w2 <= 1 + 1e-6)
    return th, float(u0), float(v0), m
def best(m, un):    # m の中の長方形のうち、まだ覆っていない升 un を一番多く含むもの
    nv, nu = m.shape; I = np.zeros((nv + 1, nu + 1), int); I[1:, 1:] = un.cumsum(0).cumsum(1); h = np.zeros(nu, int); b = (0, 0)
    for j in range(nv):
        h = np.where(m[j], h + 1, 0); st = []
        for i in range(nu + 1):
            x = h[i] if i < nu else 0; s = i
            while st and st[-1][1] >= x:
                s0, hh = st.pop()
                if hh and hh * (i - s0) >= b[0]: k = (I[j + 1, i] - I[j + 1 - hh, i] - I[j + 1, s0] + I[j + 1 - hh, s0], -hh * (i - s0)); b = (*k, s0, j - hh + 1, i, j + 1) if k > b[:2] else b
                s = s0
            st.append((s, x))
    return b
def cover(g, nmax=7):
    th, u0, v0, m = g; un = m.copy(); O = []
    while len(O) < nmax and un.sum() > max(.04 * m.sum(), 1 / CS / CS):
        b = best(m, un)
        if b[0] * CS * CS < 1: break
        _, _, i0, j0, i1, j1 = b; un[j0:j1, i0:i1] = False; O.append([u0 + i0 * CS, v0 + j0 * CS, u0 + i1 * CS, v0 + j1 * CS])
    return O
def one(b):
    g = grid(b['V'])
    if g: b.update(th=g[0], u0=g[1], v0=g[2], m=g[3], R=cover(g))
    else: b.update(th=None, m=None, R=[])
    return b
# 用途は宗教施設になっていないが、神社の敷地にある建物（宗忠神社・青陵神社）: 場所の範囲と材質
MORE = [('facade_office', -1682, 2130, -1604, 2256), ('facade_office', -2088, -1357, -2070, -1338)]
def main():
    B = []
    for c in SC['chunks']:
        if c['file'].split('@')[0] not in ('bldg_plain', 'bldg_proc') or not c['mat'].startswith('facade_'): continue
        tm = c['mat'] == 'facade_temple'; mo = [q for q in MORE if q[0] == c['mat'] and abs(c['origin'][0] - q[1]) < 900 and abs(c['origin'][2] - q[2]) < 900]
        if not tm and not mo: continue
        P = pos(c); T = P.reshape(-1, 3, 3)
        if not tm:
            M = T.mean(1); k = np.zeros(len(T), bool)
            for q in mo: k |= (M[:, 0] > q[1]) & (M[:, 0] < q[3]) & (M[:, 2] > q[2]) & (M[:, 2] < q[4])
            if not k.any(): continue
        cid = comps(P); C = col(c)[::3]
        for i in range(cid.max() + 1):
            ti = np.nonzero(cid == i)[0]
            if tm or k[ti].all(): B.append(dict(file=c['file'], pos=c['pos'], tris=ti, V=T[ti], col=tuple(C[ti[0]].tolist()), more=not tm))
    n = len(B); bb = np.array([[*b['V'][..., 0::2].reshape(-1, 2).min(0), *b['V'][..., 0::2].reshape(-1, 2).max(0)] for b in B]); S = [set(map(tuple, np.round(b['V'].reshape(-1, 3)[:, [0, 2]] * 10).astype(int))) for b in B]; u = UF()
    for i in range(n):
        k = np.nonzero((bb[:, 0] < bb[i, 2] + .3) & (bb[:, 2] > bb[i, 0] - .3) & (bb[:, 1] < bb[i, 3] + .3) & (bb[:, 3] > bb[i, 1] - .3))[0]
        for j in k:
            if j > i and B[i]['col'] == B[j]['col'] and ('proc' in B[i]['file']) == ('proc' in B[j]['file']) and S[i] & S[j]: u[u.f(j)] = u.f(i)
    G = collections.defaultdict(list)
    for i in range(n): G[u.f(i)].append(i)
    BL = []
    for g in sorted(G.values(), key=lambda g: (B[g[0]]['more'], 'proc' in B[g[0]]['file'], g[0])):
        V = np.concatenate([B[i]['V'] for i in g]); p = V.reshape(-1, 3); BL.append(dict(proc='proc' in B[g[0]]['file'], more=B[g[0]]['more'], V=V, lo=p.min(0), hi=p.max(0), parts=[(B[i]['file'], B[i]['pos'], B[i]['tris'].tolist()) for i in g]))
    with mp.Pool(4) as p: BL = p.map(one, BL, chunksize=20)
    KX, KZ = math.cos(math.radians(34.66551000032155)) * 111320, 110540; O = []
    for e in json.load(lzma.open(REPO + '/tools/osm/osm_v41_10_poi.json.xz'))['elements']:
        t = e.get('tags', {})
        if t.get('amenity') == 'place_of_worship': q = e if 'lat' in e else e['center']; O.append(((q['lon'] - 133.91967999999633) * KX, -(q['lat'] - 34.66551000032155) * KZ, t.get('name', '?'), t.get('religion', '?')))
    n = len(BL); lo, hi = np.array([b['lo'] for b in BL]), np.array([b['hi'] for b in BL]); u = UF()
    for i in range(n):
        d = np.hypot(np.maximum(0, np.maximum(lo[i, 0] - hi[:, 0], lo[:, 0] - hi[i, 0])), np.maximum(0, np.maximum(lo[i, 2] - hi[:, 2], lo[:, 2] - hi[i, 2])))
        for j in np.nonzero(d < 10)[0]:
            if j > i: u[u.f(j)] = u.f(i)
    G = collections.defaultdict(list)
    for i in range(n): G[u.f(i)].append(i)
    SI = []
    for g in G.values(): a, b = lo[g].min(0), hi[g].max(0); SI.append(dict(b=g, lo=a, hi=b, nm=sorted((round(d), o[2], o[3]) for o in O for d in [math.hypot(max(0, a[0] - o[0], o[0] - b[0]), max(0, a[2] - o[1], o[1] - b[2]))] if d < 25)))
    pickle.dump(BL, open(WORK + '/bl.pkl', 'wb')); pickle.dump(SI, open(WORK + '/sites.pkl', 'wb')); print('棟', len(BL), '敷地', len(SI), 'LOD1', sum(not b['proc'] for b in BL))
if __name__ == '__main__': main()
