#!/usr/bin/env python3
"""集めた CC0 の 3D モデル（3d.freegameui.net）を、街に置く物（アプリの TownKit）用に焼く。切り出す表は spec.py。
   python3 -I bake.py <素材のフォルダ> <出力先 data/tk> <simp の実行ファイル>
   出力（組 a・b ごと）: <組>.json（目録）・<組>.bin・<組>_o.jpg（不透明）・<組>_c.webp（抜き）・<組>_t.jpg（くり返す絵）・<組>_u.webp（くり返す抜きの絵）。_s は半分（スマホ用）
   部品 = 物の名前 + 材質の種類（o 不透明・c 抜き・g 透ける・t くり返し・u くり返しの抜き）× 近く用 / 遠く用。向き: 前 = +Z、足元の中心 = 原点（壁の物は奥 z = 0）
   頂点: 位置 u16×3（× s + o）+ 升の番号 u16、法線 i8×3 + 光る印 i8、絵の座標 u16×2（t・u は × us）、索引 u16"""
import sys, os, re, json, struct, subprocess, tempfile, hashlib, multiprocessing as mp
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from glb import Glb
import spec
SRC, OUT, SIMP = sys.argv[1:4]; ONLY = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None; os.makedirs(OUT, exist_ok=True)
FONT = '/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf'
SKIP = re.compile(r'Acrylic|RWL_Glass')                         # 掲示板の前の透明な板・灯の外のガラスは省く
DARK = re.compile(r'Glass|Glaz|Window|glass|Windscreen')         # 窓ガラスは暗い色の不透明に
CLEAR = re.compile(r'PhoneBooth|Drum|DisplayGlass')
FINE = re.compile(r'Wire|Coil|Valve|CellFloor|Nuts|Keys|Saddle|Handle|Hinge|DropRod|Soil|Hook|Pad\d|Flange|Bolt|Anchor|Screw|Lock|Latch')
def comps(P, I):
    """つながった三角形のまとまり（位置で溶接）: 三角形ごとの番号"""
    k = np.round(P * 5000).astype(np.int64); _, w = np.unique(k, axis=0, return_inverse=True); w = w.ravel(); T = w[I].reshape(-1, 3); par = list(range(w.max() + 1))
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for a, b, c in T.tolist():
        a, b, c = f(a), f(b), f(c); par[b] = a; par[f(c)] = a
    return np.unique([f(a) for a in T[:, 0].tolist()], return_inverse=True)[1].ravel()
def simp(P, N, U, I, n, err):
    if len(I) // 3 <= n: return I
    with tempfile.TemporaryDirectory() as td:
        u, inv = np.unique(I, return_inverse=True)
        open(td + '/a', 'wb').write(struct.pack('<ii', len(u), len(I) // 3) + P[u].astype('<f4').tobytes() + N[u].astype('<f4').tobytes() + U[u].astype('<f4').tobytes() + inv.astype('<u4').tobytes())
        subprocess.run([SIMP, td + '/a', td + '/b', str(n), str(err)], check=True); return u[np.frombuffer(open(td + '/b', 'rb').read()[4:], '<u4').astype(int)]
def boxes(P, I, C):
    n = (C.max() if len(C) else 0) + 1; lo = np.full((n, 3), 1e9); hi = np.full((n, 3), -1e9); V = P[I].reshape(-1, 3, 3); np.minimum.at(lo, C, V.min(1)); np.maximum.at(hi, C, V.max(1)); return lo, hi
def msize(lo, hi):   # まとまりの見た目の大きさ（いちばん長い 2 辺の相乗平均。細い棒は小さく数える）
    e = np.sort(np.maximum(hi - lo, .004), 1); return np.sqrt(e[:, 2] * e[:, 1])
def cluster(P, N, U, I, cell, dense=30):
    """細かいまとまり（dense 三角形より多い）の頂点を、cell m の升ごと・面の向きごと・絵の島ごとに 1 つへ寄せて減らす"""
    if not len(I): return I
    C = comps(P, I); T = I.reshape(-1, 3); big = np.bincount(C)[C] > dense
    if not big.any(): return I
    K = T[big]; u, inv = np.unique(K, return_inverse=True); inv = inv.reshape(-1, 3); par = np.arange(len(u))
    while True:   # 絵の島（索引でつながった所）
        m = par[inv].min(1); q = par.copy()
        for k in range(3): np.minimum.at(q, inv[:, k], m)
        q = q[q]
        if (q == par).all(): break
        par = q
    ax = np.abs(N[u]).argmax(1); key = np.c_[np.floor(P[u] / cell), ax * 2 + (N[u][np.arange(len(u)), ax] > 0), par]; _, g = np.unique(key, axis=0, return_inverse=True); g = g.ravel(); n = g.max() + 1; c = np.zeros((n, 3)); np.add.at(c, g, P[u]); c /= np.bincount(g)[:, None]
    d = ((P[u] - c[g]) ** 2).sum(1); o = np.lexsort((d, g)); rep = np.zeros(n, int); rep[g[o][::-1]] = u[o][::-1]; R = rep[g][inv]; pp = np.round(P[R] * 1e4)
    ok = (pp[:, 0] != pp[:, 1]).any(1) & (pp[:, 1] != pp[:, 2]).any(1) & (pp[:, 0] != pp[:, 2]).any(1); R = R[ok]; R = R[np.unique(np.sort(R, 1), axis=0, return_index=True)[1]] if len(R) else R
    return np.concatenate([T[~big], R]).ravel()
def boxify(P, N, U, I, full):
    """角を丸めた箱のような細かいまとまり（12 面より多い）を、同じ大きさの箱 12 面に置きかえる"""
    C = comps(P, I); lo, hi = boxes(P, I, C); T = I.reshape(-1, 3); e = hi - lo; A = 2 * (e[:, 0] * e[:, 1] + e[:, 1] * e[:, 2] + e[:, 0] * e[:, 2]); X = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); a = np.linalg.norm(X, axis=1) / 2; S = np.bincount(C, a); cnt = np.bincount(C)
    ax_ = np.stack([e[:, 1] * e[:, 2], e[:, 0] * e[:, 2], e[:, 0] * e[:, 1]], 1); big_ = ax_.argmax(1); face = np.bincount(C, np.abs(X[np.arange(len(T)), big_[C]]) / 2) / np.maximum(2 * ax_.max(1), 1e-9)   # いちばん広い面が埋まっている割合。窓の穴がある壁は箱にしない
    ok = (cnt > 16) & (S > .72 * A) & (S < 1.35 * A) & (face > full); d1, d2 = U[T[:, 1]] - U[T[:, 0]], U[T[:, 2]] - U[T[:, 0]]; ua = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2; den = np.sqrt(np.bincount(C, ua) / np.maximum(S, 1e-9)); PP, NN, UU, II = [P], [N], [U], [T[~ok[C]].ravel()]; n = len(P)
    for c in np.where(ok)[0]:
        l, h, d = lo[c], hi[c], den[c]
        for ax in range(3):
            i, j = (ax + 1) % 3, (ax + 2) % 3
            for sg in (0, 1):
                q = np.zeros((4, 3)); q[:, ax] = h[ax] if sg else l[ax]; q[:, i] = [l[i], h[i], h[i], l[i]]; q[:, j] = [l[j], l[j], h[j], h[j]]; nn = np.zeros(3); nn[ax] = 1 if sg else -1; ha, va = (j, i) if ax == 0 else (i, j) if ax == 2 else (j, i); ha, va = (2, 1) if ax == 0 else (0, 1) if ax == 2 else (0, 2)
                PP.append(q); NN.append(np.tile(nn, (4, 1))); UU.append(np.c_[(q[:, ha] - l[ha]) * d, (q[:, va] - l[va]) * d]); II.append(np.array([0, 1, 2, 0, 2, 3] if sg else [0, 2, 1, 0, 3, 2]) + n); n += 4
    return np.concatenate(PP), np.concatenate(NN), np.concatenate(UU), np.concatenate(II)
def bleed(im):
    a = np.asarray(im).copy(); al = a[..., 3] > 100; rgb = a[..., :3].astype(float); w = al.astype(float)
    for _ in range(20):
        f = np.zeros_like(rgb); ww = np.zeros_like(w)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): f += np.roll(rgb * w[..., None], (dy, dx), (0, 1)); ww += np.roll(w, (dy, dx), (0, 1))
        n = (w == 0) & (ww > 0); rgb[n] = f[n] / ww[n][:, None]; w[n] = 1
    a[..., :3] = rgb.round(); return Image.fromarray(a)
def material(g, mi, size, tiled):
    m = g.j['materials'][mi]; nm = m['name']; pb = m.get('pbrMetallicRoughness', {}); bt = pb.get('baseColorTexture'); et = m.get('emissiveTexture'); ef = m.get('emissiveFactor', [0, 0, 0]); am = m.get('alphaMode')
    fac = np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]) ** (1 / 2.2); st = m.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1); glow = max(ef) * st > .15
    if am == 'BLEND' and DARK.search(nm) and not CLEAR.search(nm): return {'kind': 'o', 'im': Image.new('RGB', (16, 16), (52, 62, 69)), 'glow': 0, 'pane': 1}
    cut = am == 'MASK' or (am == 'BLEND' and bt is not None and re.search(r'Baluster|Net|noren|holo|Sign', nm)); clear = am == 'BLEND' and CLEAR.search(nm) is not None
    if bt is None and et is None: im = Image.new('RGB', (16, 16), tuple(int(255 * v) for v in (fac if max(fac) > .02 or not glow else np.array(ef) ** (1 / 2.2))))
    else:
        im = g.img((bt or et)['index']).convert('RGBA' if cut else 'RGB'); s = min(1, size / max(im.size)); im = im.resize((max(8, round(im.width * s)), max(8, round(im.height * s))), Image.LANCZOS); a = np.asarray(im).astype(float)
        if bt is not None and min(fac) < .995: a[..., :3] *= fac
        if bt is None: a[..., :3] *= np.array(ef) ** (1 / 2.2)
        elif et is not None and glow: a[..., :3] = np.maximum(a[..., :3], np.asarray(g.img(et['index']).convert('RGB').resize(im.size, Image.LANCZOS)) * np.array(ef) ** (1 / 2.2))
        ot = m.get('occlusionTexture')
        if ot is not None and ot.get('texCoord', 0) == 0: a[..., :3] *= .45 + .55 * np.asarray(g.img(ot['index']).convert('RGB').resize(im.size, Image.LANCZOS))[..., 0:1] / 255.
        im = Image.fromarray(a.clip(0, 255).round().astype(np.uint8), im.mode)
        if cut: im = bleed(im)
    k = 'g' if clear else ('u' if tiled else 'c') if cut else ('t' if tiled else 'o'); return {'kind': k, 'im': im, 'glow': 1 if glow else 0}
def leaves(P, N, U, I, C, n):
    """遠く用の葉: 束を間引き、その分大きくする"""
    m = C.max() + 1; tris = np.bincount(C); keep = max(1, int(np.ceil(m * min(1, n / max(1, len(C)))))); step = max(1, m // keep); sel = np.arange(0, m, step); sc = min(2.2, step ** .5); Q = P.copy(); T = I.reshape(-1, 3)
    for r in sel: v = np.unique(T[C == r]); c = P[v].mean(0); Q[v] = c + (P[v] - c) * sc
    return T[np.isin(C, sel)].ravel(), Q
def wind(P, N, I):
    """三角形の回る向きを法線に合わせる（three.js の両面の材質は、裏向きの面を反対の明るさで塗るため）"""
    T = I.reshape(-1, 3).copy(); b = (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) * N[T].sum(1)).sum(1) < 0; T[b] = T[b][:, [0, 2, 1]]; return T.ravel()
def flower(sel, sh):
    """花（nature-flower-kit）: 近く用は茎・葉・しべだけ粗く、花びらはそのまま。遠く用は花 1 輪（ラベンダーは穂 1 本）を 8 面、茎 1 本を 2 面、葉を間引いて、色の見え方を残す"""
    H, L = [], []; T = lambda I: I.reshape(-1, 3)
    for nm, P, N, U, I, mi in sel:
        P = P + sh; k = nm.split('_')[1]; C = comps(P, I); petal = k in ('Pink', 'White', 'Red', 'Violet') or nm == 'FlowerSunflower_Yellow'; core = k in ('Cone', 'Yellow', 'Seed', 'Dark')
        H.append((P, N, U, I if petal else simp(P, N, U, I, max(C.max() * 2 + 2, len(I) // 3 * 2 // 5), .02)))
        if petal or core:
            n = C.max() + 1; V = [np.unique(T(I)[C == c]) for c in range(n)]; ct = np.array([P[v].mean(0) for v in V]); big = max(np.ptp(P[v], 0).max() for v in V); g = np.arange(n); lim = .02 if k == 'Violet' else .03 if k == 'White' else max(.04, .62 * big)
            for a in range(n):
                for b in range(a): 
                    if np.linalg.norm(ct[a] - ct[b]) < lim: g[g == g[a]] = g[b]
            for q in np.unique(g):
                v = np.concatenate([V[c] for c in np.where(g == q)[0]]); X = P[v]; c = (X.min(0) + X.max(0)) / 2; _, _, A = np.linalg.svd(X - X.mean(0)); Y = (X - c) @ A.T; lo, hi = Y.min(0), Y.max(0); c = c + ((lo + hi) / 2) @ A; e = (hi - lo) / 2 * [1, 1, 1.7 if core else 1]
                if e[0] < .012: continue
                O = np.array([c + s_ * e[i] * A[i] for i in range(3) for s_ in (1, -1)]); M = np.array([s_ * A[i] for i in range(3) for s_ in (1, -1)]); J = wind(O, M, np.array([[a, b, d] for a in (0, 1) for b in (2, 3) for d in (4, 5)]).ravel()); M = M * .5 + [0, .8, 0]; L.append((O, M / np.linalg.norm(M, axis=1)[:, None], np.tile(U[v].mean(0), (6, 1)), J))
        elif k == 'Stem':
            for c in range(C.max() + 1):
                v = np.unique(T(I)[C == c]); X = P[v]
                if np.ptp(X, 0).max() < .05: continue
                a, b = X[X[:, 1] <= X[:, 1].min() + .01].mean(0), X[X[:, 1] >= X[:, 1].max() - .01].mean(0); w = np.array([.006 + .004 * np.ptp(X[:, 1]), 0, .003]); L.append((np.array([a - w, a + w, b + w, b - w]), np.tile([0, .5, .87], (4, 1)), np.tile(U[v].mean(0), (4, 1)), np.array([0, 1, 2, 0, 2, 3])))
        else:
            if nm == 'FlowerPoppy_Leaf': I = T(I)[np.array([P[np.unique(T(I)[C == c])][:, 1].mean() for c in range(C.max() + 1)])[C] < .15].ravel(); C = comps(P, I)   # 下を向いたつぼみは省く
            J, Q = leaves(P, N, U, I, C, 40 if k == "Grey" else 16); L.append((Q, N, U, simp(Q, N, U, J, 30, .04)))
    def cat(X):
        o = np.cumsum([0] + [len(x[0]) for x in X]); return [np.concatenate([x[i] for x in X]) for i in range(3)] + [np.concatenate([x[3] + o[i] for i, x in enumerate(X)])]
    return cat(H), cat(L)
def bins(X, a, b, n=16):
    """箱 a〜b の中の三角形を、高さ n 段の線で切った時の、段ごとの横幅（無い段は 0）"""
    W = np.zeros(n); X = X[((X.max(1) >= a - .03) & (X.min(1) <= b + .03)).all(1)]
    if not len(X): return W
    for i, y in enumerate(a[1] + (b[1] - a[1]) * (np.arange(n) + .5) / n):
        pts = []
        for u, v in ((0, 1), (1, 2), (2, 0)):
            p, r = X[:, u], X[:, v]; m = (p[:, 1] - y) * (r[:, 1] - y) < 0; t = ((y - p[m, 1]) / (r[m, 1] - p[m, 1]))[:, None]; pts.append((p[m] + (r[m] - p[m]) * t)[:, [0, 2]])
        pts = np.concatenate(pts); pts = pts[((pts >= a[[0, 2]] - .03) & (pts <= b[[0, 2]] + .03)).all(1)]
        if len(pts): W[i] = np.hypot(*np.ptp(pts, 0)) + 1e-4
    return W
def standing(L, a, b, N, k=.8):
    """遠く用の三角形 L に、近く用のまとまり N（箱 a〜b）の柱が残っているか: 8 割の高さで、幅が半分以上"""
    w = bins(N, a, b); m = w > 0
    if not m.any(): return True
    v = bins(L, a, b)[m] / w[m]; return (v >= .5).mean() >= k and (v[:2] > .1).any()   # いちばん下が抜けていたら、割合に関係なく不合格（浮いて見える）
def post(r, T):
    """細い柱 1 本を、上下の端を結ぶ四角い筒（8 面）に置きかえる。頂点は r の後ろに足す"""
    v = np.unique(T); X = r[1][v]; y0, y1 = X[:, 1].min(), X[:, 1].max(); h = y1 - y0; B, U = X[X[:, 1] < y0 + .12 * h], X[X[:, 1] > y1 - .12 * h]; w = bins(r[1][T], X.min(0), X.max(0)); w = np.median(w[w > 0]) if (w > 0).any() else .05; d = max(.0015, w * .36)
    c = [((Q.min(0) + Q.max(0)) / 2)[[0, 2]] for Q in (B, U)]; K = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; P = np.array([[c[k][0] + i * d, (y0, y1)[k], c[k][1] + j * d] for k in (0, 1) for i, j in K]); N = np.array([[i, 0, j] for _ in (0, 1) for i, j in K]) / 2 ** .5; o = len(r[1])
    I = np.array([[i, (i + 1) % 4, 4 + (i + 1) % 4, i, 4 + (i + 1) % 4, 4 + i] for i in range(4)]).ravel(); I = wind(P, N, I)
    r[1], r[2], r[3] = np.concatenate([r[1], P]), np.concatenate([r[2], N]), np.concatenate([r[3], np.tile(r[3][T[np.linalg.norm(np.cross(r[1][T[:, 1]] - r[1][T[:, 0]], r[1][T[:, 2]] - r[1][T[:, 0]]), axis=1).argmax()]].mean(0), (8, 1))]); return I + o   # 絵の色は、いちばん大きい面の真ん中から
def kit(job):
    slug, pack, items = job; g = Glb(f'{SRC}/models/{slug}/{slug}.glb'); pr = [p for p in g.prims() if p[6] is not None]; out = []; mats = {}; rng = {}
    for nm, pa, P, N, U, I, mi in pr:
        C = None; r = np.ptp(U, 0).max() if len(U) else 0; o = max(-U.min(), U.max() - 1); rng[mi] = max(rng.get(mi, 0), o)
    for name, rx, o in items:
        R = re.compile(rx); sel = []
        for nm, pa, P, N, U, I, mi in pr:
            if not R.match(nm) or SKIP.search(g.j['materials'][mi]['name']): continue
            c = (P.min(0) + P.max(0)) / 2
            if not all((c['xyz'.index(a)] < v) if op == 'lt' else (c['xyz'.index(a)] >= v) for a, op, v in o['f']): continue
            sel.append((nm, P, N, U, I, mi))
        if not sel: raise Exception(f'{slug} {name}: 部品が無い')
        lo = np.min([s[1].min(0) for s in sel], 0); hi = np.max([s[1].max(0) for s in sel], 0); ext = hi - lo; big = ext.max()
        sh = {'c': [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2], 'w': [-(lo[0] + hi[0]) / 2, 0, -lo[2]], 'k': [0, 0, 0]}[o['mode']]; sh = np.array(sh) + [0, o['dy'], 0]
        if slug == 'nature-flower-kit':
            size = o['size'] or 256; key = (sel[0][5], size); m = mats.setdefault(key, None) or material(g, sel[0][5], size, False); mats[key] = m; h, l = flower(sel, sh); out.append((name, [(m, 'hi', *h), (m, 'lo', *l)], ext, (sum(len(s[4]) // 3 for s in sel), len(h[3]) // 3, len(l[3]) // 3))); continue
        G = {}; tot = 0
        for nm, P, N, U, I, mi in sel:
            tiled = rng[mi] > .02; size = o['size'] or (256 if big > 1.6 else 160 if big > .5 else 96)
            if tiled: size = 128
            key = (mi, size)
            if key not in mats: mats[key] = material(g, mi, size, tiled)
            m = mats[key]; r = G.setdefault(key, [m, [], [], [], [], 0, []]); fine = bool(FINE.search(nm)); tot += len(I) // 3
            r[1].append(P + sh); r[2].append(N); r[3].append(U); r[4].append(I + r[5]); r[6].append(np.full(len(I) // 3, fine)); r[5] += len(P)
        parts = []; S1 = []; th, tl = o['hi'] or 8, o['lo']; nh = nl = 0
        for m, P, N, U, I, _, F in G.values():
            P, N, U, I, F = np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I), np.concatenate(F); n0 = len(I) // 3; C = comps(P, I); a, b = boxes(P, I, C); s = (b - a).max(1)
            if m['kind'] in 'tu':   # くり返しの絵: まとまりごとに整数だけずらして、0 の近くへ
                T = I.reshape(-1, 3); u, inv = np.unique(np.c_[I, np.repeat(C, 3)], axis=0, return_inverse=True); P, N, U = P[u[:, 0]], N[u[:, 0]], U[u[:, 0]].copy(); I = inv.ravel(); mn = np.full((C.max() + 1, 2), 1e9); np.minimum.at(mn, u[:, 1], U); U -= np.floor(mn)[u[:, 1]]
            leaf = m['kind'] in 'cu' and C.max() > 30; If = None
            if leaf: Ih = I
            else:
                Ih = I.reshape(-1, 3)[s[C] > min(.02, .012 * big)].ravel(); Ih = Ih if len(Ih) else I; Ih = simp(P, N, U, Ih, 8, .0012 if big < 8 else .004)
                cap = max(8, int(th * n0 / tot)) if o['hi'] else 1000 * n0 / tot if big < 6 else 1e9
                if len(Ih) // 3 > cap: Ih = simp(P, N, U, Ih, int(max(12, cap)), max(.012, .004 * big) if big < 12 else .15)
                if o['hi'] and big > 12 and m['kind'] == 't' and len(Ih) // 3 > 1.25 * cap: P, N, U, If = boxify(P, N, U, Ih, 0); P, N, U, Ih = boxify(P, N, U, Ih, .93)   # 遠く用は壁の穴も埋めた箱（粗くすると、穴のある壁は裂けて見える）
            S1.append([m, P, N, U, I, C, Ih, leaf, If])
        def budget(L, n):   # 全部の材質のまとまりを大きい順に、合わせて n 三角形まで残す（同じ大きさの組は、残すか省くかをそろえる）
            Z = []
            for q, (P, I) in enumerate(L):
                if len(I): C = comps(P, I); Z.append(np.c_[np.round(np.log(msize(*boxes(P, I, C))) * 12), np.full(C.max() + 1, q), np.bincount(C), np.arange(C.max() + 1)])
            if not Z: return [I for _, I in L]
            Z = np.concatenate(Z); G = {}
            for z in Z: G.setdefault((z[0], z[1]), []).append(z)
            keep = [set() for _ in L]; used = 0; first = True
            for k in sorted(G, reverse=True):
                c = sum(z[2] for z in G[k])
                if used and used + c > 1.25 * n and c > .03 * n: continue
                keep[int(k[1])].update(int(z[3]) for z in G[k]); used += c
            return [I.reshape(-1, 3)[np.isin(comps(P, I), list(K))].ravel() if len(I) else I for (P, I), K in zip(L, keep)]
        sol = [r for r in S1 if not r[7]]; T1 = sum(len(r[6]) // 3 for r in sol); T0 = sum(len(r[4]) // 3 for r in S1)
        if o['hi'] and T1 > 1.2 * o['hi']:
            for f in (260, 170, 110, 75):
                for r in sol: r[6] = cluster(r[1], r[2], r[3], r[6], big / f, 60)
                if sum(len(r[6]) // 3 for r in sol) < 1.2 * o['hi']: break
            for r, I in zip(sol, budget([(r[1], r[6]) for r in sol], 1.2 * o['hi'])): r[6] = I
        goal = tl or max(24, min(400, int(min(T0, o['hi'] or 1000) * .2))); T1 = max(1, sum(len(r[6]) // 3 for r in sol)); lows = []
        for m, P, N, U, I, C, Ih, leaf, If in sol:
            if If is not None: Ih = If
            lows.append(simp(P, N, U, Ih, max(2, int(goal * len(Ih) / 3 / T1)), .02 * big + .01) if len(Ih) else Ih)
        for f in (60, 40, 28, 20, 14, 10):
            if sum(len(I) // 3 for I in lows) < 1.3 * goal: break
            lows = [cluster(r[1], r[2], r[3], I, big / f, 16) for r, I in zip(sol, lows)]
        lows = budget([(r[1], I) for r, I in zip(sol, lows)], goal * 1.5)
        # 脚・柱: 遠く用で消えて物が宙に浮かないよう、縦に長いまとまり・地面に着くまとまりが抜けていたら、粗くして戻す
        Hh = ext[1]; y0 = sh[1] + lo[1]; LT = [r[1][I].reshape(-1, 3, 3) for r, I in zip(sol, lows) if len(I)]; LT = np.concatenate(LT) if LT else np.zeros((0, 3, 3))
        for q, r in enumerate(sol if big < 40 and Hh > .3 and '-tree' not in slug else []):
            if not len(r[6]) or r[0]['kind'] not in 'ot': continue
            C = comps(r[1], r[6]); a, b = boxes(r[1], r[6], C); T = r[6].reshape(-1, 3); add = []
            h_ = (b - a)[:, 1]; thin = np.maximum((b - a)[:, 0], (b - a)[:, 2]) < np.minimum(max(.3, .12 * Hh), .22 * h_)
            wide = np.maximum((b - a)[:, 0], (b - a)[:, 2]) > 4 * h_   # 横に長い物（ガードレールの板など）は脚ではない
            for c in np.where(((h_ > .4 * Hh) & ~wide) | ((a[:, 1] < y0 + .06 * Hh) & (h_ > max(.05, .06 * Hh))))[0]:
                near = T[C == c]; slim = thin[c]
                if standing(LT, a[c], b[c], r[1][near], .95 if slim else .8): continue
                if slim: x = post(r, near)
                else:
                    for g_, e_ in ((10, .05), (24, .015), (60, .004), (0, 0)):   # 柱が残る、いちばん粗い形
                        x = simp(r[1], r[2], r[3], near.ravel(), g_, e_) if g_ else near.ravel()
                        if len(x) and standing(r[1][x].reshape(-1, 3, 3), a[c], b[c], r[1][near], .95): break
                    if len(x) > 1200 and h_[c] < .5 * Hh: continue
                add.append(x)
            if add and len(add) <= (24 if big < 6 else 60): lows[q] = np.concatenate([lows[q], *add]).astype(int)
        lows = {id(r): I for r, I in zip(sol, lows)}
        for r in S1:
            m, P, N, U, I, C, Ih, leaf, _ = r; Pl = P
            if leaf: Il, Pl = leaves(P, N, U, I, C, max(int(goal * len(I) / 3 / T0), 60 if big < 3 else 220))
            else:
                Il = lows[id(r)]
                if m.get('pane') and big > 12 and 'escalator' not in slug:   # 遠く用は壁が箱なので、窓ガラスを壁の前に出す。小さい窓も省かない
                    Pl = P + N * .3; F_ = Ih.reshape(-1, 3); nv = N[F_].mean(1); F_ = F_[np.abs(nv[:, 1]) < .5]; ar = np.linalg.norm(np.cross(P[F_[:, 1]] - P[F_[:, 0]], P[F_[:, 2]] - P[F_[:, 0]]), axis=1); F_ = F_[ar > .15]
                    if len(F_) <= 1600: Il = F_.ravel()
            for lod, ix, Q in (('hi', Ih, P), ('lo', Il, Pl)):
                if len(ix): parts.append((m, lod, Q, N, U, ix))
            nh += len(Ih) // 3; nl += len(Il) // 3
        out.append((name, parts, ext, (tot, nh, nl)))
    return slug, pack, out
def cached(job):   # 作り直しを早くする（TK_CACHE = 覚えておくフォルダ）
    d = os.environ.get('TK_CACHE')
    if not d: return kit(job)
    import pickle; src = open(os.path.abspath(__file__)).read(); k = hashlib.md5((repr(job) + src[:src.index('def cached')]).encode()).hexdigest(); f = f'{d}/{job[0]}.{k}'
    if not os.path.exists(f): r = kit(job); pickle.dump(r, open(f + '.tmp', 'wb')); os.replace(f + '.tmp', f)
    return pickle.load(open(f, 'rb'))
def quad(name, im, x0, x1, y0, y1, z):
    m = {'kind': 'o', 'im': im, 'glow': 0}; P = np.array([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], float); a = (m, None, P, np.tile([0., 0, 1], (4, 1)), np.array([[0, 1], [1, 1], [1, 0], [0, 0]], float), np.array([0, 1, 2, 0, 2, 3])); return [(a[0], l) + a[2:] for l in ('hi', 'lo')]
def text(w, h, bg, rows, frame=None):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    if frame: d.rectangle((0, 0, w - 1, h - 1), outline=frame, width=max(3, h // 40))
    for x, y, s, t, c in rows: d.text((x * w, y * h), t, font=ImageFont.truetype(FONT, s), fill=c, anchor='mm', stroke_width=max(1, s // 30), stroke_fill=c, spacing=2, align='center')
    return im
def vtext(t): return '\n'.join(t)
def art():
    A = {'map': quad('map', Image.open(HERE + '/src_map.png').convert('RGB'), -.58, .58, .89, 1.79, .078)}; F = lambda s: ImageFont.truetype(FONT, s)
    im = Image.new('RGB', (384, 205), '#f4f4f0'); d = ImageDraw.Draw(im); d.rounded_rectangle((12, 14, 118, 120), 14, fill='#1557b0'); d.text((65, 68), 'P', font=F(100), fill='white', anchor='mm', stroke_width=3, stroke_fill='white')
    d.text((250, 45), '有料駐車場', font=F(44), fill='#1c2a3a', anchor='mm', stroke_width=1); d.text((250, 98), '入庫24時間', font=F(34), fill='#b01c1c', anchor='mm', stroke_width=1)
    d.rectangle((12, 134, 372, 192), fill='#ffd43a'); d.text((192, 163), '前向き駐車をお願いします', font=F(27), fill='#222', anchor='mm'); A['sign'] = quad('sign', im, -.75, .75, 1.35, 2.15, .125)
    A['slb'] = quad('slb', text(384, 124, '#ffffff', [(.5, .36, 58, 'テナント募集中', '#c01818'), (.5, .8, 26, '貸店舗・事務所', '#223')], '#c01818'), -.86, .86, 2.65, 3.15, .165)
    A['slf'] = quad('slf', text(256, 190, '#fbf7ea', [(.5, .27, 40, '入居者募集', '#0c5a34'), (.5, .58, 26, '空室あります', '#222'), (.5, .84, 18, '1K・2DK・駐車場あり', '#444')], '#0c5a34'), -.53, .53, 1.07, 1.83, .064)
    A['mbs'] = quad('mbs', text(96, 200, '#fffdf2', [(.5, .5, 56, vtext('営業中'), '#b01c1c')], '#b01c1c'), -.19, .19, .2, 1.03, .152)
    A['nbs'] = quad('nbs', text(120, 384, '#c62020', [(.5, .5, 84, vtext('営業中'), '#ffffff')]), -.17, .42, .72, 2.42, .03)
    A['mba'] = quad('mba', text(150, 220, '#1d3328', [(.5, .16, 26, '本日の', '#f3f0dc'), (.5, .34, 30, 'おすすめ', '#ffe27a'), (.5, .58, 20, '日替わり定食', '#f3f0dc'), (.5, .76, 20, 'コーヒー付き', '#f3f0dc')]), -.24, .24, .16, .82, .23); return A
def pack(L, W, pad):
    L.sort(key=lambda t: (-t['im'].height, -t['im'].width)); x = y = h = 0
    for t in L:
        w, hh = t['im'].width + 2 * pad, t['im'].height + 2 * pad
        if x + w > W: x, y, h = 0, y + h, 0
        t['xy'] = (x + pad, y + pad); x += w; h = max(h, hh)
    return max(64, -(-(y + h) // 64) * 64)
def bedding():
    """花壇（自作）: 石の縁 3.2 × 1.5m・幅 0.13・高さ 0.17（傾いた地面のために 0.2m 下まで）と、土の面。縁の絵は素材の stone-granite-flamed-slab（CC0）の 1 段分"""
    K = Image.open(HERE + '/src_kerb.png').convert('RGB'); L, D, w, h, g = 1.6, .75, .13, .17, .2; st = Image.new('RGB', (640, 74)); [st.paste(K.resize((160, 74)), (x, 0)) for x in range(0, 640, 160)]
    R = np.random.RandomState(7); a = sum(np.kron(R.rand(140 // k + 1, 300 // k + 1), np.ones((k, k)))[:140, :300] * v for k, v in ((1, .3), (2, .3), (4, .25), (10, .15))); so = Image.fromarray(np.clip(np.array([72, 62, 51]) * (.55 + .9 * a[..., None]), 0, 255).astype(np.uint8))
    ms, mg = [{'kind': 'o', 'im': i, 'glow': 0} for i in (st, so)]; out = []
    def face(m, q, n, uv): out.extend([(m, l, np.array(q, float), np.tile(np.array(n, float), (4, 1)), np.array(uv, float), wind(np.array(q, float), np.tile(np.array(n, float), (4, 1)), np.array([0, 1, 2, 0, 2, 3]))) for l in ('hi', 'lo')])
    for ax, s, A, B in ((0, 1, L, D), (0, -1, L, D), (1, 1, D, L), (1, -1, D, L)):   # A: 辺の半分の長さ、B: 真ん中から外の面まで
        p = lambda u, y, d: [u, y, d * s] if ax == 0 else [d * s, y, u]; nn = lambda v: [0, 0, v * s] if ax == 0 else [v * s, 0, 0]; e = A / L; t = h / (h + g)
        face(ms, [p(-A, -g, B), p(A, -g, B), p(A, h, B), p(-A, h, B)], nn(1), [[0, 1], [e, 1], [e, 0], [0, 0]]); face(ms, [p(-A, h, B), p(A, h, B), p(A - w, h, B - w), p(-A + w, h, B - w)], [0, 1, 0], [[0, 0], [e, 0], [e, .35], [0, .35]]); face(ms, [p(-A + w, .1, B - w), p(A - w, .1, B - w), p(A - w, h, B - w), p(-A + w, h, B - w)], nn(-1), [[0, .2], [e, .2], [e, 0], [0, 0]])
    x, z = L - w + .01, D - w + .01; face(mg, [[-x, .12, z], [x, .12, z], [x, .12, -z], [-x, .12, -z]], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]); return ('（自作の花壇）', 'A', [('bdf', out, np.array([3.2, .17, 1.5]), (26, 26, 26))])
def main():
    jobs = [r for r in spec.rows() if r[2] and (not ONLY or r[0] in ONLY)]; jobs.sort(key=lambda r: -os.path.getsize(f'{SRC}/models/{r[0]}/{r[0]}.glb'))
    with mp.Pool(4) as P: res = P.map(cached, jobs, 1)
    ART = art(); res.append(bedding())
    for pk in 'ABC':
        K = sorted([r for r in res if r[1] == pk]); tiles = {}; parts = []; B = bytearray(); items = {}
        def tid(m):
            h = hashlib.md5(m['im'].tobytes() + bytes(str(m['im'].size) + ('o' if m['kind'] == 'g' else m['kind']), 'ascii')).hexdigest(); t = tiles.get(h)
            if t is None: t = tiles[h] = {'im': m['im'], 'k': 'o' if m['kind'] == 'g' else m['kind']}
            return t
        for slug, _, out in K:
            for name, pr, ext, n in out:
                if name in ART: pr = pr + ART[name]
                for m, *_ in pr: m['t'] = tid(m)
        size = {}
        for k, W, ext in (('o', 4096, 'jpg'), ('c', 2048, 'webp'), ('t', 4096, 'jpg'), ('u', 1024, 'webp')):
            L = [t for t in tiles.values() if t['k'] == k]
            if not L: continue
            pad = 5 if k in 'oc' else 16
            if sum(t['im'].width * t['im'].height for t in L) < W * W / 5: W //= 2
            H = pack(L, W, pad); A = Image.new('RGB' if ext == 'jpg' else 'RGBA', (W, H), (128, 128, 128) if ext == 'jpg' else (70, 95, 50, 0)); size[k] = (W, H)
            for i, t in enumerate(L):
                a = np.asarray(t['im']); a = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), 'edge' if k in 'oc' else 'wrap'); A.paste(Image.fromarray(a), (t['xy'][0] - pad, t['xy'][1] - pad)); t['i'] = i
            for s, suf in (({'A': 4 / 3, 'B': 2}.get(pk, 1), ''), (2, '_s')):   # PC でも GPU のメモリを食わないよう、A は 3/4・B は半分
                f = f'{OUT}/{pk.lower()}_{k}{suf}.{ext}'; X = A if s == 1 else A.resize((round(W / s), round(H / s)), Image.LANCZOS); X.save(f, quality=84) if ext == 'jpg' else X.save(f, quality=84, alpha_quality=90, method=5); print(f, X.size, len(L), '枚', os.path.getsize(f) // 1024, 'KB')
        rect = {k: [[t['xy'][0] / size[k][0], t['xy'][1] / size[k][1], t['im'].width / size[k][0], t['im'].height / size[k][1]] for t in sorted([t for t in tiles.values() if t['k'] == k], key=lambda t: t['i'])] for k in 'tu' if k in size}
        for slug, _, out in K:
            for name, pr, ext, n in out:
                if name in ART: pr = pr + ART[name]
                J = {}; items[name] = {'e': [round(float(v), 2) for v in ext]}
                for m, lod, P, N, U, I in pr:
                    t = m['t']; u, inv = np.unique(I, return_inverse=True); P, N, U = P[u], N[u], U[u]; k = m['kind']
                    if k in 'ocg': W, H = size[t['k']]; U = (np.clip(U, 0, 1) * [t['im'].width, t['im'].height] + t['xy']) / [W, H]
                    r = J.setdefault((k, lod), [[], [], [], [], [], 0]); r[0].append(P); r[1].append(np.c_[np.clip(np.round(N * 127), -127, 127), np.full(len(P), 127 * m['glow'])]); r[2].append(U); r[3].append(np.full(len(P), t['i'])); r[4].append(inv.ravel() + r[5]); r[5] += len(P)
                for (k, lod), r in J.items():
                    P, N, U, T, I = [np.concatenate(v) for v in r[:5]]; Q = np.c_[np.round(P * 2000), N, np.round(U * (65535 if k in 'ocg' else 2048)), T].astype(np.int64); _, ix, inv = np.unique(Q, axis=0, return_index=True, return_inverse=True); P, N, U, T, I = P[ix], N[ix], U[ix], T[ix], inv.ravel()[I]; lo = P.min(0); sc = max(1e-6, np.ptp(P, 0).max() / 65535); us = 1 if k in 'ocg' else max(1 / 1024, U.max() / 65535); rec = {'n': len(P), 'ni': len(I), 'o': [round(float(v), 5) for v in lo], 's': float('%.6g' % sc), **({} if k in 'ocg' else {'us': float('%.6g' % us)})}
                    F = [('p', np.c_[np.round((P - lo) / sc), T].astype('<u2')), ('q', N.astype(np.int8)), ('u', np.round(U * 65535 if k in 'ocg' else U.clip(0) / us).astype('<u2')), ('i', I.astype('<u2'))]
                    for key, a in F: rec[key] = len(B); B.extend(a.tobytes()); B.extend(b'\0' * (-len(B) % 4))
                    items[name].setdefault(k, {})[lod] = rec
        import zlib, glob; [os.remove(f) for f in glob.glob(f'{OUT}/{pk.lower()}_[ocgtu]*') if os.path.basename(f)[2] not in size]; open(f'{OUT}/{pk.lower()}.bin', 'wb').write(B); open(f'{OUT}/{pk.lower()}.bin.z', 'wb').write(zlib.compress(bytes(B), 9));   # 公開するのは .z（ブラウザーの DecompressionStream で開く）。.bin は確かめ用
        json.dump({'license': 'CC0-1.0 (3d.freegameui.net)', 'src': [r[0] for r in K if r[0][0] != '（'], 'rect': rect, 'items': items}, open(f'{OUT}/{pk.lower()}.json', 'w'), separators=(',', ':'))
        SZ = sorted(((sum(r['n'] * 16 + r['ni'] * 2 for k in 'ocgtu' for r in v.get(k, {}).values()) // 1024, n) for n, v in items.items()), reverse=True); print('重い順 KB', SZ[:40])
        print(pk, 'bin', len(B) // 1024, 'KB', len(items), '物')
        for slug, _, out in K:
            for name, pr, ext, n in out: print(f"  {slug[:34]:34} {name:5} {n[0]:6} → {n[1]:5} {n[2]:4}  {'x'.join('%.1f' % v for v in ext)}")
if __name__ == '__main__': main()
