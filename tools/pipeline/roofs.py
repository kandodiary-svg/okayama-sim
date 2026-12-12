"""v147: 平らな箱の屋根の住宅に、傾いた屋根（寄棟）をのせる。
PLATEAU の LOD1（箱形）の建物は屋根が平ら。壁の種類が住宅（facade_house / facade_house_old）で軒の高さ 13m 以下、または店・事務所・マンションで 2 階建てまで（軒 7.5m・200m² まで）、広さ 15〜400m² の建物の
平らな屋根の上に寄棟の屋根（軒の出 0.45m・軒裏つき）を足す。元の平らな屋根は新しい区画へ移し（roof=1。画面側で屋上の縁＝パラペットや室外機を付けない）、その上にかぶせる。
足もとの形が四角でない（L 字など）は、中に入る長方形をいくつか取り、それぞれに寄棟をのせて重ねる（入母屋のような交わり。同じ面が重ならないよう勾配を少しずつ変える）。
屋根の写真（航空写真のページと UV）は、その建物の元の屋根の UV を xz から当てはめて同じ写真を貼る。
使い方: python3 tools/pipeline/roofs.py   （data/ を上書き。やり直す時は git の元から: このスクリプトは元の data に 1 回だけ）
"""
import os, sys, json, zlib, base64, collections, numpy as np
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
from shapely import affinity
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); D = os.path.join(REPO, 'data')
S = json.load(open(os.path.join(D, 'scene.json')))
HOUSE = {'facade_house', 'facade_house_old'}
OTHER = {'facade_shop', 'facade_office', 'facade_apt'}
CELL = 0.25
EAVE = 0.45

def rd(fn): return bytearray(zlib.decompress(base64.b64decode(open(os.path.join(D, fn), 'rb').read().strip())))
def wr(fn, buf):
    s = base64.b64encode(zlib.compress(bytes(buf), 9)); open(os.path.join(D, fn), 'wb').write(s); return len(s)

def max_rect(M):
    """2 値の格子で、1 だけの一番大きな長方形 (r0, c0, r1, c1)（ヒストグラム法）"""
    R, C = M.shape; h = np.zeros(C, int); best = (0, None)
    for r in range(R):
        h = np.where(M[r], h + 1, 0); st = []
        for c in range(C + 1):
            cur = h[c] if c < C else 0; start = c
            while st and st[-1][1] >= cur:
                s0, hh = st.pop(); a = hh * (c - s0)
                if a > best[0]: best = (a, (r - hh + 1, s0, r + 1, c))
                start = s0
            st.append((start, cur))
    return best[1]

def hip(L, W, p):
    """局所座標 (u: 0..L, v: 0..W) の寄棟。三角形の頂点 (u, v, 高さ)"""
    if L < W:   # 長い方を u に
        T = hip(W, L, p); return [[(b, a, c) for a, b, c in t] for t in T]
    h = W / 2 * p; a = (W / 2, W / 2, h); b = (L - W / 2, W / 2, h)
    P00, P10, P11, P01 = (0, 0, 0), (L, 0, 0), (L, W, 0), (0, W, 0)
    T = [(P00, P10, b), (P00, b, a), (P11, P01, a), (P11, a, b), (P01, P00, a), (P10, P11, b)]
    return [t for t in T if not (t[0] == t[1] or t[1] == t[2] or t[0] == t[2])]

def roof_tris(poly, y0):
    """足もとの形 → 屋根の三角形（世界座標）。形が合わなければ []"""
    mr = poly.minimum_rotated_rectangle; cs = np.array(mr.exterior.coords)[:4]
    e1 = cs[1] - cs[0]; e2 = cs[3] - cs[0]
    if np.linalg.norm(e1) < np.linalg.norm(e2): e1, e2 = e2, e1
    ux = e1 / np.linalg.norm(e1); vx = np.array([-ux[1], ux[0]])
    P = np.array(poly.exterior.coords); o = P.min(0) * 0
    # 局所座標へ
    loc = lambda q: np.stack([(q - cs[0]) @ ux, (q - cs[0]) @ vx], -1)
    lp = Polygon(loc(P));
    if not lp.is_valid: lp = lp.buffer(0)
    mnx, mny, mxx, mxy = lp.bounds
    nx = int(np.ceil((mxx - mnx) / CELL)); ny = int(np.ceil((mxy - mny) / CELL))
    if nx < 8 or ny < 8 or nx * ny > 250000: return []
    xs = mnx + (np.arange(nx) + 0.5) * CELL; ys = mny + (np.arange(ny) + 0.5) * CELL
    import shapely
    G = shapely.contains_xy(lp.buffer(-0.05), *np.meshgrid(xs, ys))   # 行 = v, 列 = u
    area = lp.area; covered = np.zeros_like(G); rects = []
    M = G.copy()
    for k in range(4):
        r = max_rect(M)
        if r is None: break
        r0, c0, r1, c1 = r; a = (r1 - r0) * (c1 - c0) * CELL * CELL
        if a < (0.55 * area if k == 0 else max(6.0, 0.08 * area)): break
        if min(r1 - r0, c1 - c0) * CELL < 2.4: break
        rects.append((mnx + c0 * CELL, mny + r0 * CELL, mnx + c1 * CELL, mny + r1 * CELL))
        covered[r0:r1, c0:c1] = True; M[r0:r1, c0:c1] = False
        if covered[G].mean() > 0.96: break
    if not rects or covered[G].mean() < 0.80: return []
    out = []
    W = lambda u, v, y: (lambda w: (w[0], y, w[1]))(cs[0] + u * ux + v * vx)
    for i, (u0, v0, u1, v1) in enumerate(rects):
        p = 0.5 + 0.025 * i
        # 軒の出 EAVE（外へ張り出し、勾配のぶん下がる）
        u0 -= EAVE; v0 -= EAVE; u1 += EAVE; v1 += EAVE; yb = y0 - EAVE * p
        for t in hip(u1 - u0, v1 - v0, p):
            tri = np.array([W(u0 + u, v0 + v, yb + h) for (u, v, h) in t])
            n = np.cross(tri[1] - tri[0], tri[2] - tri[0])
            if n[1] < 0: tri = tri[[0, 2, 1]]
            out.append(tri)
        # 軒裏（下向きの平らな面。下から見て屋根が透けないように）
        a, b, c2, d = W(u0, v0, yb), W(u1, v0, yb), W(u1, v1, yb), W(u0, v1, yb)
        for tri in (np.array([a, b, c2]), np.array([a, c2, d])):
            n = np.cross(tri[1] - tri[0], tri[2] - tri[0])
            if n[1] > 0: tri = tri[[0, 2, 1]]
            out.append(tri)
    return out

files = collections.defaultdict(list)
for i, c in enumerate(S['chunks']):
    if c['layer'] == 'bldg': files[c['file']].append(i)
tot_b = tot_t = 0; new_chunks = []
for f, idx in sorted(files.items()):
    CH = [S['chunks'][i] for i in idx]
    if not any(c['mat'] == 'ortho' for c in CH): continue
    meta = S['files'][f]; buf = rd(meta['file'])
    # 壁（種類・上端・下端）
    wl = []
    for c in CH:
        if not c['mat'].startswith('facade_'): continue
        q = np.frombuffer(buf, np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(float) * c['scale'] + np.array(c['origin'])
        wl.append((c['mat'], q))
    WX = np.concatenate([q.mean(1)[:, [0, 2]] for _, q in wl]) if wl else np.zeros((0, 2))
    WT = np.concatenate([q[:, :, 1].max(1) for _, q in wl]) if wl else np.zeros(0)
    WB = np.concatenate([q[:, :, 1].min(1) for _, q in wl]) if wl else np.zeros(0)
    WK = np.concatenate([np.full(len(q), m) for m, q in wl]) if wl else np.zeros(0, object)
    from scipy.spatial import cKDTree
    KD = cKDTree(WX) if len(WX) else None
    add = collections.defaultdict(lambda: [[], []])   # page -> (tris, uvs)
    for c in CH:
        if c['mat'] != 'ortho': continue
        q = np.frombuffer(buf, np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(float) * c['scale'] + np.array(c['origin'])
        uv = np.frombuffer(buf, np.uint16, c['count'] * 2, c['uv']).reshape(-1, 3, 2).astype(float)
        # つながった平らな三角形 = 1 棟の屋根（頂点を 1cm に丸めて共有で結ぶ）
        key = {}; par = list(range(len(q)))
        def fd(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for t in range(len(q)):
            for v in q[t]:
                k = (round(v[0] * 100), round(v[1] * 100), round(v[2] * 100))
                if k in key: par[fd(t)] = fd(key[k])
                else: key[k] = t
        comp = collections.defaultdict(list)
        for t in range(len(q)): comp[fd(t)].append(t)
        for ts in comp.values():
            Q = q[ts]; y0 = Q[:, :, 1].mean()
            if Q[:, :, 1].max() - Q[:, :, 1].min() > 0.05: continue
            poly = unary_union([Polygon(t[:, [0, 2]]) for t in Q if Polygon(t[:, [0, 2]]).area > 1e-4])
            if poly.geom_type != 'Polygon' or not (15 <= poly.area <= 400) or len(poly.interiors): continue
            if KD is None: continue
            # 周りの壁: 上端が屋根の高さ ±0.3m、足もとの縁から 0.6m 以内
            cand = KD.query_ball_point(np.array(poly.centroid.coords[0]), np.sqrt(poly.area) + 15)
            bd = poly.boundary
            ks = [k for k in cand if abs(WT[k] - y0) < 0.3 and bd.distance(Point(WX[k])) < 0.6]
            if len(ks) < 4: continue
            kinds = collections.Counter(WK[k] for k in ks)
            kd = kinds.most_common(1)[0][0]; eave = y0 - min(WB[k] for k in ks)
            # 住宅は軒 13m まで。店・事務所・マンションも 2 階建てまで（軒 7.5m・200m² まで）の小さな建物は木造の傾いた屋根が多い
            if kd in HOUSE:
                if eave > 13.0: continue
            elif kd in OTHER:
                if eave > 7.5 or poly.area > 200: continue
            else: continue
            T = roof_tris(poly, y0)
            if not T: continue
            # 屋根の写真の UV: 元の屋根の頂点から xz → uv を当てはめる
            X = Q.reshape(-1, 3)[:, [0, 2]]; U = uv[ts].reshape(-1, 2)
            A = np.c_[X, np.ones(len(X))]; co, *_ = np.linalg.lstsq(A, U, rcond=None)
            T = np.array(T); UV = np.c_[T[:, :, [0, 2]].reshape(-1, 2), np.ones(len(T) * 3)] @ co
            add[c['page']][0].append(T); add[c['page']][1].append(np.clip(UV, 0, 65535).reshape(-1, 3, 2))
            # 元の平らな屋根は新しい区画へ移す（3cm 下げる。屋上の縁・設備を付けないため）。元の区画では潰す
            F = Q.copy(); F[:, :, 1] -= 0.03
            add[c['page']][0].append(F); add[c['page']][1].append(uv[ts])
            W16 = np.frombuffer(buf, np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3)
            for t in ts: W16[t, 1] = W16[t, 0]; W16[t, 2] = W16[t, 0]
            del W16
            tot_b += 1; tot_t += len(T)
    if not add: continue
    for page, (Ts, UVs) in add.items():
        T = np.concatenate(Ts).reshape(-1, 3); UV = np.concatenate(UVs).reshape(-1, 2)
        o = T.min(0); sc = float(max((T.max(0) - o).max(), 1e-3) / 32000.0)
        P16 = np.round((T - o) / sc).astype(np.int16)
        while len(buf) % 4: buf.append(0)
        pos = len(buf); buf += P16.tobytes()
        while len(buf) % 4: buf.append(0)
        uvo = len(buf); buf += np.round(UV).astype(np.uint16).tobytes()
        new_chunks.append(dict(layer='bldg', mat='ortho', file=f, count=int(len(T)), origin=[round(float(x), 3) for x in o], scale=sc, pos=pos, uv=uvo, page=page, roof=1))
    meta['raw'] = len(buf); meta['size'] = wr(meta['file'], buf)
    print(f, 'roofs', sum(len(a[0]) for a in add.values()), flush=True)
# 新しい区画は同じファイルの最後の区画の後ろへ
for nc in new_chunks:
    last = max(i for i, c in enumerate(S['chunks']) if c['file'] == nc['file'])
    S['chunks'].insert(last + 1, nc)
json.dump(S, open(os.path.join(D, 'scene.json'), 'w'), ensure_ascii=False)
print('buildings with pitched roofs', tot_b, 'tris', tot_t)
