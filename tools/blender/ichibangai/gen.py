# 岡山一番街・さんすて北館 地下 1 階の形を作る。plan.py（間取り）→ geo.bin / chika.json / bake.npz / 絵
# 局所座標: X = K*y（東）, Y = 高さ（地下の床 = 0）, Z = -K*x（南が +）。ゲームでは (TX, FY, TZ)、rotation.y = -0.5184 に置く
import sys, os, math, random, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plan import *
random.seed(20261120)
OUTD = sys.argv[1] if len(sys.argv) > 1 else "out"; os.makedirs(OUTD, exist_ok=True)
L2 = lambda p: (K * p[1], -K * p[0])
def hexc(s): return tuple(int(s[i:i + 2], 16) / 255 for i in (1, 3, 5))
def mix(a, b, t): return tuple(a[i] * (1 - t) + b[i] * t for i in range(3))
def lum(c): return .3 * c[0] + .59 * c[1] + .11 * c[2]
import os
HERE = os.path.dirname(os.path.abspath(__file__))
Hmap = np.load(os.path.join(HERE, "ground.npz"))["h"]   # 地面の高さ（ゲームから 0.5m おきに読み取った物）
def ground(x, z): return float(Hmap[int((z + 125) * 2), int((x + 215) * 2)])
def l2w(X, Z): return m2w(-Z / K, X / K)
# ---------- 面をためる ----------
MATS = ["floor", "plaza", "ceil", "slat", "wall", "tile", "wood", "goods", "col", "glow", "sign", "glass"]
ALB = dict(floor=(.62, .60, .56), plaza=(.7, .68, .64), ceil=(.86, .86, .84), slat=(.55, .55, .55), wall=(.86, .85, .82), tile=(.82, .82, .80), wood=(.5, .36, .24), goods=(.6, .56, .52))
ZN = "B"
Q = []   # (mat, 4 点, 4 uv, 色, 光の絵の細かさ, 図の番号 or None, 光る強さ, 区域)
CH = {}  # まとまりの図: key -> [u0, v0, u1, v1, 細かさ]
def quad(mat, a, b, c, d, uv=None, col=(1, 1, 1), dens=9, chart=None, em=0):
    # a,b,c,d: 表から見て左下、右下、右上、左上
    if uv is None:
        w = math.dist(a, b); h = math.dist(a, d); uv = [(0, 0), (w, 0), (w, h), (0, h)]
    Q.append((mat, (a, b, c, d), uv, col, dens, chart, em, ZN))
BOXR = []
def box(mat, x0, x1, y0, y1, z0, z1, col=(1, 1, 1), s=1.0, dens=6, bottom=False, top=True, skip="", front=None, em=0):
    if (x0 > x1) or (z0 > z1): BOXR.append((mat, round(x0, 2), round(z0, 2), y0, y1)); x0, x1, z0, z1 = min(x0, x1), max(x0, x1), min(z0, z1), max(z0, z1)   # 逆向きに書いても裏返らない
    f = {"s": ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), "n": ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)),
         "e": ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), "w": ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0))}
    if top: f["t"] = ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0))
    if bottom: f["b"] = ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))
    for k, p in f.items():
        if k in skip: continue
        w = math.dist(p[0], p[1]) / s; h = math.dist(p[0], p[3]) / s; quad(mat, *p, uv=[(0, 0), (w, 0), (w, h), (0, h)], col=col, dens=dens, em=em)
# 向きのある箱（中心 cx,cz、向き (dx,dz) に長さ l、横に w）
def obox(mat, cx, cz, dx, dz, l, w, y0, y1, col=(1, 1, 1), s=1.0, dens=6, bottom=False, em=0):
    nx, nz = -dz, dx; P = lambda a, b, y: (cx + dx * a + nx * b, y, cz + dz * a + nz * b); L, W = l / 2, w / 2
    # n = 右ねじで (d, n, y): 表の向きに注意。四方の面を外向きに
    for (a0, b0, a1, b1) in ((-L, W, L, W), (L, W, L, -W), (L, -W, -L, -W), (-L, -W, -L, W)):
        p = [P(a0, b0, y0), P(a1, b1, y0), P(a1, b1, y1), P(a0, b0, y1)]; e = (p[1][0] - p[0][0], p[1][2] - p[0][2]); out = ((a0 + a1) / 2 * dx + (b0 + b1) / 2 * nx, (a0 + a1) / 2 * dz + (b0 + b1) / 2 * nz)
        if -e[1] * out[0] + e[0] * out[1] < 0: p = [p[1], p[0], p[3], p[2]]
        w_ = math.dist(p[0], p[1]) / s; h_ = (y1 - y0) / s; quad(mat, *p, uv=[(0, 0), (w_, 0), (w_, h_), (0, h_)], col=col, dens=dens, em=em)
    t = [P(-L, W, y1), P(L, W, y1), P(L, -W, y1), P(-L, -W, y1)]
    if up(t) < 0: t = t[::-1]
    quad(mat, *t, uv=[(0, 0), (l / s, 0), (l / s, w / s), (0, w / s)], col=col, dens=dens, em=em)
    if bottom: b = [(p[0], y0, p[2]) for p in t[::-1]]; quad(mat, *b, col=col, dens=dens, em=em)
def up(p): ax, az, bx, bz = p[1][0] - p[0][0], p[1][2] - p[0][2], p[2][0] - p[0][0], p[2][2] - p[0][2]; return az * bx - ax * bz

def cyl(X, Z, r, y0, y1, col, n=10, r2=None, sq=1.0, dens=5):
    r2 = r if r2 is None else r2; P = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n) * sq) for i in range(n)]
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; V = [(X + b[0] * r, y0, Z + b[1] * r), (X + a[0] * r, y0, Z + a[1] * r), (X + a[0] * r2, y1, Z + a[1] * r2), (X + b[0] * r2, y1, Z + b[1] * r2)]; quad("col", *V, col=col, dens=dens)
    for i in range(1, n - 1, 2): quad("col", (X + P[0][0] * r2, y1, Z + P[0][1] * r2), (X + P[(i + 2) % n][0] * r2, y1, Z + P[(i + 2) % n][1] * r2), (X + P[i + 1][0] * r2, y1, Z + P[i + 1][1] * r2), (X + P[i][0] * r2, y1, Z + P[i][1] * r2), col=col, dens=dens)
def ball(X, Y, Z, r, col, n=7, m=4):
    X, Y, Z = X, Z, Y   # 引数は (x, z, y)
    for j in range(m):
        t0, t1 = -math.pi / 2 + math.pi * j / m, -math.pi / 2 + math.pi * (j + 1) / m
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; f = lambda t, p: (X + r * math.cos(t) * math.cos(p), Y + r * math.sin(t), Z + r * math.cos(t) * math.sin(p))
            quad("col", f(t0, b), f(t0, a), f(t1, a), f(t1, b), col=col, dens=4)
# ---------- 平らな面（床・天井）: 横の帯に切って台形にする ----------
def edges(P): return [(P[i], P[(i + 1) % len(P)]) for i in range(len(P))]
def inside(P, x, y):
    c = False
    for (x0, y0), (x1, y1) in edges(P):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c
def decomp(outs, holes):
    E = [(e, 1) for P in outs for e in edges(P)] + [(e, -1) for P in holes for e in edges(P)]; ys = {p[1] for P in outs + holes for p in P}
    A = [e for e, _ in E]
    for i in range(len(A)):
        (x0, y0), (x1, y1) = A[i]
        for j in range(i):
            (x2, y2), (x3, y3) = A[j]; d = (x1 - x0) * (y3 - y2) - (y1 - y0) * (x3 - x2)
            if abs(d) < 1e-9: continue
            t = ((x2 - x0) * (y3 - y2) - (y2 - y0) * (x3 - x2)) / d; u = ((x2 - x0) * (y1 - y0) - (y2 - y0) * (x1 - x0)) / d
            if 1e-6 < t < 1 - 1e-6 and 1e-6 < u < 1 - 1e-6: ys.add(y0 + (y1 - y0) * t)
    ys = sorted(ys); ys = [y for i, y in enumerate(ys) if i == 0 or y - ys[i - 1] > 1e-4]; T = []
    for a, b in zip(ys, ys[1:]):
        m = (a + b) / 2; X = []
        for (x0, y0), (x1, y1) in A:
            if (y0 > m) != (y1 > m): f = lambda y: x0 + (x1 - x0) * (y - y0) / (y1 - y0); X.append((f(m), f(a), f(b)))
        X.sort()
        for p, q in zip(X, X[1:]):
            if q[0] - p[0] < 1e-3: continue
            c = (p[0] + q[0]) / 2
            if any(inside(P, c, m) for P in outs) and not any(inside(P, c, m) for P in holes):
                if T and abs(T[-1][1] - a) < 1e-9 and False: pass
                T.append((a, b, p[1], q[1], p[2], q[2]))   # y0, y1, 左右(y0), 左右(y1)
    # 同じ左右の線でつながる台形は 1 つに
    T.sort(key=lambda t: (t[0])); used = [False] * len(T); O = []
    for i, t in enumerate(T):
        if used[i]: continue
        t = list(t); ch = True
        while ch:
            ch = False
            for j in range(i + 1, len(T)):
                s = T[j]
                if used[j] or abs(s[0] - t[1]) > 1e-6 or abs(s[2] - t[4]) > 1e-4 or abs(s[3] - t[5]) > 1e-4: continue
                k1 = (t[4] - t[2]) / (t[1] - t[0]); k2 = (s[4] - s[2]) / (s[1] - s[0]); k3 = (t[5] - t[3]) / (t[1] - t[0]); k4 = (s[5] - s[3]) / (s[1] - s[0])
                if abs(k1 - k2) > 1e-4 or abs(k3 - k4) > 1e-4: continue
                used[j] = True; t[1] = s[1]; t[4] = s[4]; t[5] = s[5]; ch = True; break
        O.append(t)
    return O
CEIL = set()   # 天井の面。照明のまわりのにじみを、広くならしてなめらかに見せる
def flat(mat, outs, holes, y, down=False, s=1.0, col=(1, 1, 1), dens=9, key=None, uvf=None):
    T = decomp(outs, holes); key = key or ("f%d" % len(Q)); down and CEIL.add(key); g = CH.setdefault(key, [1e9, 1e9, -1e9, -1e9, dens])
    for (a, b, l0, r0, l1, r1) in T:
        # 図 (x,y) → 局所: X=K*y, Z=-K*x。上から見て左回り = 表が上
        P = [(l0, a), (r0, a), (r1, b), (l1, b)]; V = [(L2(p)[0], y, L2(p)[1]) for p in P]
        if ((V[2][2] - V[0][2]) * (V[3][0] - V[1][0]) - (V[2][0] - V[0][0]) * (V[3][2] - V[1][2]) < 0) != down: V = V[::-1]   # 対角線で見る（1 辺がつぶれた三角でも裏返らない）
        uv = [uvf(v[0], v[2]) if uvf else (v[0] / s, -v[2] / s) for v in V]
        for v in V: g[0] = min(g[0], v[0]); g[1] = min(g[1], v[2]); g[2] = max(g[2], v[0]); g[3] = max(g[3], v[2])
        quad(mat, *V, uv=uv, col=col, dens=dens, chart=key)
# ---------- 階段の深さ ----------
SL_ = .53; RC = 5.8
st = []
for n, a, dr, w, esc, to in STAIR:
    ln = math.hypot(*dr); dr = (dr[0] / ln, dr[1] / ln); X, Z = L2(a); D = (K * dr[1] / K, -dr[0]); D = (dr[1], -dr[0])
    L = 11.0
    for _ in range(6): gx, gz = l2w(X + D[0] * (L + .3), Z + D[1] * (L + .3)); g = ground(gx, gz); rise = g - FY; L = rise / SL_ + (0 if n == '4' else 1.2)
    if n == 'Es': rise -= .09; g -= .09; L = rise / SL_ + 1.2   # 歩道が横に傾いている所: 左右の段差が同じになる高さに
    # 途中の踊り場: 上から 3.6 段分手前（rise の 2/3）に 1.2m
    r1 = round(L, 3) if n == '4' else round(rise * .66 / .53, 2)
    st.append(dict(n=n, x=X, z=Z, dx=D[0], dz=D[1], w=w, esc=esc, to=to, L=L, rise=rise, r1=r1, g=g))
def prof(s, r):
    if r <= 0: return 0
    if r <= s["r1"]: return r * SL_
    if r <= s["r1"] + 1.2: return min(s["rise"], s["r1"] * SL_)
    return min(s["rise"], (r - 1.2) * SL_)
FOOT = []; FOOT2 = []   # FOOT2: 天井裏のふた（もう少し先まで階段が上がってくる）
for s in st:
    def pt(r, o, s=s): return (s["x"] + s["dx"] * r - s["dz"] * o, s["z"] + s["dz"] * r + s["dx"] * o)
    s["pt"] = pt; h = s["w"] / 2; rc = 6.5 if s["n"] in ("43", "N1e") else RC; fp = lambda rc: [(-z / K, x / K) for x, z in [pt(0, -h), pt(rc, -h), pt(rc, h), pt(0, h)]]; s["foot"] = fp(rc); FOOT.append(s["foot"]); FOOT2.append(fp(next(r / 10 for r in range(58, 100) if prof(s, r / 10) > 3.62)))
    s["RO"] = max(3.9, (s["rise"] - 3.0 + 2.15 - (3.0 if False else 0)) / SL_)   # 頭の上 2.15m が空く所から先は、上が開いている
    s["RO"] = round(min(5.2, (s["rise"] - .45 - 2.15) / SL_), 2)
VP = [v for _, v in VOID]; SP = [s[4] for s in SHOPS]
def openAt(x, y): return inside(OUT, x, y) and not any(inside(v, x, y) for v in VP + SP + FOOT)
# ---------- 床・天井 ----------
def oval(sc=1, n=56): ox, oy, rx, ry = OVAL; return [(ox + rx * sc * math.cos(2 * math.pi * i / n), oy + ry * sc * math.sin(2 * math.pi * i / n)) for i in range(n)]
HALL = R(1003.5, 116.5, 1234, 222.5) ; HALL = [(1003.5, 116.5), (1234, 116.5), (1234, 232.7), (1178, 232.7), (1178, 222.5), (1003.5, 222.5)]
flat("floor", [OUT], VP + SP + FOOT + [oval()], 0, s=2.4, dens=9, key="floor")
ox, oz = L2((OVAL[0], OVAL[1])); RX_, RZ_ = K * OVAL[3], K * OVAL[2]
flat("plaza", [oval()], [], 0, dens=12, key="plaza", uvf=lambda X, Z: ((X - ox) / RX_ * .5 + .5, -(Z - oz) / RZ_ * .5 + .5))
flat("ceil", [OUT], VP + SP + FOOT + [oval(), HALL], HC, down=True, s=1.8, dens=7, key="ceil")
flat("slat", [HALL], [v for n, v in VOID if n[0] in "ng"] + FOOT + [SHOPS[-1][4]], HC + .5, down=True, s=1.2, dens=7, key="slat")
# 裏打ち（すき間から光の点が漏れないように、床の下と天井の上に 1 枚ずつ）
for y, dn in ((-.06, False), (HC + .62, True)): flat("col", [OUT], (FOOT2 if dn else FOOT) + ([oval(1.02), HALL] if dn else []), y, down=dn, col=(.45, .44, .42), dens=.6, key="back%d" % dn)
# 北館の天井の段差の縁と、丸い天井
def strip(P, y0, y1, mat, col=(1, 1, 1), closed=True, inward=True, s=1.0, dens=7, em=0):
    n = len(P); m = n if closed else n - 1; ar = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); u = 0
    for i in range(m):
        a, b = P[i], P[(i + 1) % n]; A, B = L2(a), L2(b); w = math.dist(A, B)
        if w < 1e-6: continue
        cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; nx, ny = -(b[1] - a[1]), b[0] - a[0]; ln = math.hypot(nx, ny); q = (cx + nx / ln * .5, cy + ny / ln * .5)
        vis = inside(P, *q) == inward if closed else True
        if not vis: A, B = B, A; 
        # (A→B) の左右: 表は q の側。局所で確かめる
        wallq(mat, A, B, L2(q) if vis else (2 * L2((cx, cy))[0] - L2(q)[0], 2 * L2((cx, cy))[1] - L2(q)[1]), y0, y1, col, s, dens, u, em); u += w
def wallq(mat, A, B, see, y0, y1, col=(1, 1, 1), s=1.0, dens=7, u0=0, em=0, uv=None):
    # see: 見る側の点（X,Z）。その側が表になるように立てる
    e = (B[0] - A[0], B[1] - A[1]); m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); d = (see[0] - m[0], see[1] - m[1])
    if -e[1] * d[0] + e[0] * d[1] < 0: A, B = B, A
    w = math.dist(A, B); U = uv or [(u0 / s, y0 / s), ((u0 + w) / s, y0 / s), ((u0 + w) / s, y1 / s), (u0 / s, y1 / s)]
    quad(mat, (A[0], y0, A[1]), (B[0], y0, B[1]), (B[0], y1, B[1]), (A[0], y1, A[1]), uv=U, col=col, dens=dens, em=em)
strip([(1003.5, 222.5), (1178, 222.5)], HC, HC + .5, "col", (.9, .9, .88), closed=False)
strip([(1178, 232.7), (1178, 222.5)], HC, HC + .5, "col", (.9, .9, .88), closed=False)
flatc = lambda P, y, col, em=0: None
SOFT = {"dome"}   # 光る天井のまわり。焼いた光の濃淡を弱めて、なめらかに見せる
def ring(sa, sb, y0, y1, mat, col, dens=8, em=0):   # 楕円の輪（内側・下から見える面）
    A, B = oval(sa), oval(sb); n = len(A)
    for i in range(n):
        j = (i + 1) % n; a, b, c, d = L2(A[i]), L2(A[j]), L2(B[j]), L2(B[i]); V = [(a[0], y0, a[1]), (b[0], y0, b[1]), (c[0], y1, c[1]), (d[0], y1, d[1])]
        nrm = np.cross(np.subtract(V[1], V[0]), np.subtract(V[2], V[0])); ctr = (ox - V[0][0], -3 - V[0][1], oz - V[0][2])
        if np.dot(nrm, ctr) < 0: V = V[::-1]
        SOFT.add(len(Q)); quad(mat, *V, col=col, dens=dens, em=em)
HD = HC + .72
ring(1, .985, HC, HC + .16, "col", (.93, .93, .91)); ring(.985, .96, HC + .16, HC + .16, "glow", (1, .97, .9), em=3.0)
for i, (a, b, h0, h1) in enumerate([(.96, .90, .16, .42), (.90, .80, .42, .60), (.80, .62, .60, .70), (.62, .0, .70, .72)]):
    if b: ring(a, b, HC + h0, HC + h1, "col", (.94, .94, .92))
flat("col", [oval(.62)], [], HC + .70, down=True, col=(.94, .94, .92), dens=8, key="dome")
def inoval(X, Z, s=.6): return ((X - ox) / RX_) ** 2 + ((Z - oz) / RZ_) ** 2 < s * s
# 斜めに交わる細い線の照明
for sg in (1, -1):
    for k in range(-3, 4):
        d = (math.cos(math.radians(38 * sg)), math.sin(math.radians(38 * sg))); n = (-d[1], d[0]); c = (ox + n[0] * k * 1.5, oz + n[1] * k * 1.5); a = 0
        ts = [t / 20 for t in range(-160, 161) if inoval(c[0] + d[0] * t / 20, c[1] + d[1] * t / 20, .6)]
        if len(ts) > 8: L = ts[-1] - ts[0]; m = (ts[0] + ts[-1]) / 2; obox("glow", c[0] + d[0] * m, c[1] + d[1] * m, d[0], d[1], L, .06, HC + .66, HC + .70, (1, .98, .93), bottom=True, em=5.0)
# ---------- 壁と店の正面 ----------
def runs(a, b, test, step=.25):
    L = math.dist(a, b) * K; n = max(2, int(L / step)); f = [test(a[0] + (b[0] - a[0]) * (i + .5) / n, a[1] + (b[1] - a[1]) * (i + .5) / n) for i in range(n)]; o = []; i = 0
    while i < n:
        j = i
        while j < n and f[j] == f[i]: j += 1
        o.append((f[i], i / n, j / n)); i = j
    if len(o) > 1:   # とても短い切れ端は隣に合わせる
        o2 = [o[0]]
        for r in o[1:]:
            if (r[2] - r[1]) * L < .3 or r[0] == o2[-1][0]: o2[-1] = (o2[-1][0], o2[-1][1], r[2])
            else: o2.append(r)
        o = o2
    return o
SIGNS = []; WALLS = []; BL = []; FULL = []; LAMPS = []; ZONE = {}
def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def sgn(**k): SIGNS.append(k); return len(SIGNS) - 1
def signq(idx, A, B, see, y0, y1, em=.9):   # 看板の板。uv は 0〜1、番号は色に入れて後で絵の場所に直す
    e = (B[0] - A[0], B[1] - A[1]); m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); d = (see[0] - m[0], see[1] - m[1])
    if -e[1] * d[0] + e[0] * d[1] < 0: A, B = B, A
    Q.append(("sign", ((A[0], y0, A[1]), (B[0], y0, B[1]), (B[0], y1, B[1]), (A[0], y1, A[1])), [(0, 0), (1, 0), (1, 1), (0, 1)], idx, 0, None, em, ZN))
def out_n(P, a, b):   # 外向き（単位、図の座標）
    nx, ny = -(b[1] - a[1]), b[0] - a[0]; l = math.hypot(nx, ny); nx /= l; ny /= l; m = lerp(a, b, .5)
    return (-nx, -ny) if inside(P, m[0] + nx * .5, m[1] + ny * .5) else (nx, ny)
WALLC = (1, 1, 1); posters = []
# 通路に向いた壁（入れない所と、外の壁）
def shift(A, B, see, o):
    e = (B[0] - A[0], B[1] - A[1]); l = math.hypot(*e) or 1; m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); n = (-e[1] / l, e[0] / l); s = 1 if (see[0] - m[0]) * n[0] + (see[1] - m[1]) * n[1] > 0 else -1; k = o / l; return (A[0] + n[0] * o * s - e[0] * k, A[1] + n[1] * o * s - e[1] * k), (B[0] + n[0] * o * s + e[0] * k, B[1] + n[1] * o * s + e[1] * k)   # 角ですき間が出ないよう、両端も同じだけ延ばす
def corridor_wall(a, b, n, tag):   # n: 通路の側
    A, B = L2(a), L2(b); see = L2((lerp(a, b, .5)[0] + n[0], lerp(a, b, .5)[1] + n[1])); L = math.dist(A, B)
    hall = 1003 < lerp(a, b, .5)[0] < 1270 and lerp(a, b, .5)[1] < 233; top = HC + .5 if hall else HC
    A, B = shift(A, B, see, .03)   # 裏どうしの壁と同じ面に重ならないように
    wallq("wall", A, B, see, .12, top, s=1.8, dens=8)
    wallq("col", A, B, see, 0, .12, col=(.32, .31, .30), dens=8)
    WALLS.append((A, B)); 
    if L > 2.6: posters.append((A, B, see, L, tag))
for nm, P in VOID:
    for a, b in edges(P):
        n = out_n(P, a, b)
        for f, t0, t1 in runs(a, b, lambda x, y: openAt(x + n[0] * 1.2, y + n[1] * 1.2)):
            if f: corridor_wall(lerp(a, b, t0), lerp(a, b, t1), n, nm)
for a, b in edges(OUT):
    n0 = out_n(OUT, a, b); n = (-n0[0], -n0[1])
    for f, t0, t1 in runs(a, b, lambda x, y: openAt(x + n[0] * 1.2, y + n[1] * 1.2)):
        if f: corridor_wall(lerp(a, b, t0), lerp(a, b, t1), n, "out")
for s in st:   # 天井の高い改札前にある階段の口: 口の上から天井までの壁
    q = s["pt"](-.6, 0)
    if inside(HALL, -q[1] / K, q[0] / K): A, B = s["pt"](-.02, -s["w"] / 2 - .06), s["pt"](-.02, s["w"] / 2 + .06); wallq("wall", A, B, q, HC, HC + .5, s=1.8, dens=8); print("mouth fascia", s["n"])
for s in st:   # 階段の横の壁のうち、通路に向く所
    P = s["foot"]
    for i, (a, b) in enumerate(edges(P)):
        if i == 3: continue   # 下り口
        n = out_n(P, a, b)
        for f, t0, t1 in runs(a, b, lambda x, y: openAt(x + n[0] * 1.2, y + n[1] * 1.2)):
            if f: corridor_wall(lerp(a, b, t0), lerp(a, b, t1), n, "st")
# 店
KIND = {   # 床の色(材質), 壁, ガラスの正面か
 "fashion": ("wood", (.93, .91, .88), 0), "shoes": ("stone", (.9, .89, .87), 0), "cosme": ("white", (.95, .95, .93), 0), "acc": ("white", (.94, .92, .89), 0), "bag": ("wood", (.93, .93, .92), 0),
 "rest": ("dark", (.72, .6, .48), 1), "cafe": ("wood", (.78, .68, .56), 1), "glasses": ("white", (.95, .95, .95), 0), "goods": ("white", (.95, .94, .92), 0), "drug": ("white", (.97, .97, .97), 0),
 "flower": ("stone", (.86, .88, .82), 0), "relax": ("wood", (.88, .82, .72), 1), "game": ("dark", (.35, .37, .5), 0), "gacha": ("white", (.95, .93, .85), 0), "sweets": ("white", (.96, .94, .9), 0)}
GCELL = {}   # 品物の絵の升: 名前 -> 番号（tex.py と同じ順）
GN = ["hang1", "hang2", "hang3", "hang4", "fold1", "fold2", "shoe1", "shoe2", "bag1", "cos1", "cos2", "cos3", "zak1", "zak2", "drug1", "drug2", "gls1", "acc1", "food1", "food2", "menu1", "menu2", "flw1", "gacha", "game", "cake", "cup", "book", "shelfw", "sake", "blank1", "blank2"]
def gq(name, A, B, see, y0, y1, w_m=1.6, dens=10):   # 品物の絵を、約 w_m ごとに並べて貼る
    L = math.dist(A, B); n = max(1, round(L / w_m)); i = GN.index(name); c, r = i % 4, i // 4; e = .004
    for k in range(n):
        a, b = lerp(A, B, k / n), lerp(A, B, (k + 1) / n); u0, u1 = c / 4 + e, (c + 1) / 4 - e; v1, v0 = 1 - r / 8 - e, 1 - (r + 1) / 8 + e
        wallq("goods", a, b, see, y0, y1, dens=dens, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
def topq(name, x0, x1, z0, z1, y, dens=10):
    i = GN.index(name); c, r = i % 4, i // 4; e = .004; u0, u1 = c / 4 + e, (c + 1) / 4 - e; v1, v0 = 1 - r / 8 - e, 1 - (r + 1) / 8 + e
    quad("goods", (x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], dens=dens)
WARE = {"fashion": (["hang1", "hang2", "hang3", "hang4"], ["fold1", "fold2"]), "shoes": (["shoe1", "shoe2"], ["shoe1"]), "cosme": (["cos1", "cos2", "cos3"], ["cos1"]), "acc": (["acc1", "zak2"], ["acc1"]), "bag": (["bag1", "zak1"], ["bag1"]),
        "glasses": (["gls1"], ["gls1"]), "goods": (["zak1", "zak2", "book"], ["zak1"]), "drug": (["drug1", "drug2", "cos2"], ["drug1"]), "flower": (["flw1"], ["flw1"]), "game": (["game"], ["game"]), "gacha": (["gacha"], ["gacha"]), "sweets": (["food1", "cake"], ["cake"]),
        "rest": (["sake", "shelfw"], ["menu1"]), "cafe": (["cup", "shelfw"], ["cake"]), "relax": (["shelfw"], ["shelfw"])}
def lamp(X, Z, y, wx=.6, wz=.6, em=6.0, col=(1, .97, .9)): quad("glow", (X - wx / 2, y, Z - wz / 2), (X + wx / 2, y, Z - wz / 2), (X + wx / 2, y, Z + wz / 2), (X - wx / 2, y, Z + wz / 2), col=col, em=em)
def polyL(P): return [L2(p) for p in P]
FRONTS = {}
for num, nm, kind, colh, P in SHOPS:
    rnd = random.Random(num * 97 + 5); col = hexc(colh); fl, wc, glassy = KIND[kind]; key = "s%d" % num
    fcol = {"wood": ("wood", (1, 1, 1), 1.6), "stone": ("floor", (.95, .93, .9), 2.4), "white": ("col", (.86, .85, .82), 1), "dark": ("wood", (.8, .74, .7), 1.6)}[fl]
    flat(fcol[0], [P], [], .012, s=fcol[2], col=fcol[1], dens=9, key=key + "f")
    dark = lum(col) < .3
    flat("col", [P], [], HS, down=True, col=(.93, .93, .91) if not (kind in ("rest", "game")) else (.46, .42, .38), dens=6, key=key + "c")
    fr = []; pw = []
    for a, b in edges(P):
        n = out_n(P, a, b)
        for f, t0, t1 in runs(a, b, lambda x, y: openAt(x + n[0] * 1.2, y + n[1] * 1.2)):
            q0, q1 = lerp(a, b, t0), lerp(a, b, t1); (fr if f and math.dist(q0, q1) * K > .8 else pw).append((q0, q1, n))
    # 店の中の壁
    PL = polyL(P)
    for a, b, n in pw:
        A, B = L2(a), L2(b); m = lerp(a, b, .5); see = L2((m[0] - n[0], m[1] - n[1])); wallq("col", *shift(A, B, see, .04), see, 0, HS, col=wc if kind != "game" else (.2, .22, .4), dens=7); WALLS.append((A, B))
    # 正面
    fr.sort(key=lambda r: -math.dist(r[0], r[1]))
    for i, (a, b, n) in enumerate(fr):
        A, B = L2(a), L2(b); L = math.dist(A, B); d = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); nn = (n[1], -n[0]); m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)   # nn: 通路の向き（局所）
        fc = col if num not in (17, 68) else (.12, .3, .23)
        at = lambda t, o=0: (A[0] + d[0] * t + nn[0] * o, A[1] + d[1] * t + nn[1] * o)
        mp = lerp(a, b, .5); fh = HC + (.5 if inside(HALL, mp[0] + n[0] * 3, mp[1] + n[1] * 3) else 0)   # 天井の高い改札前では、看板の上も天井まで
        obox("col", *at(L / 2, -.11), *d, L, .30, 2.36, fh, fc, dens=9, bottom=True)
        # 看板
        sw = min(L - .5, 4.4 if len(nm) > 9 else 3.4)
        fg = "#ffffff" if lum(fc) < .62 else "#2a2624"; bgc = "#%02x%02x%02x" % tuple(int(c * 255) for c in fc)
        if i < 2 and sw > 1.2:
            si = sgn(k="shop", t=nm, bg=bgc, fg=fg, f=(num * 7) % 5 if nm.isascii() else 5 + num % 2, w=sw, h=.34)
            for t in ([L / 2] if L < 11 else [L * .27, L * .73]): signq(si, at(t - sw / 2, .055), at(t + sw / 2, .055), at(t, 2), 2.42, 2.76)
        # 両端の柱
        for t in (.1, L - .1): obox("col", *at(t, -.12), *d, .2, .30, 0, 2.36, fc if dark else (.9, .89, .86), dens=8); BL.append((at(t, -.12), d, .2, .3)); FULL.append(BL[-1])
        if glassy or kind in ("game",):   # ガラスの正面。まん中に入口
            door = min(2.2, L - 1.0) if L > 3 else L - .4; c = L / 2 if i == 0 else L / 2
            for t0, t1 in ((.2, c - door / 2), (c + door / 2, L - .2)):
                if t1 - t0 < .3: continue
                obox("col", *at((t0 + t1) / 2, -.12), *d, t1 - t0, .12, 0, .32, mix(fc, (.2, .18, .16), .4), dens=8)
                for o, see in ((-.06, 1), (-.18, -1)): wallq("glass", at(t0, -.12), at(t1, -.12), at((t0 + t1) / 2, 3 * see), .32, 2.36, col=(.8, .88, .9)) if see > 0 else None
                k = max(1, round((t1 - t0) / 1.2))
                for q in range(k + 1): obox("col", *at(t0 + (t1 - t0) * q / k, -.12), *d, .05, .07, .32, 2.36, (.25, .23, .22), dens=5)
                BL.append((at((t0 + t1) / 2, -.12), d, t1 - t0, .16))
                if kind in ("rest", "cafe") and t1 - t0 > 1.0:   # 品書きの板
                    gq("menu1" if num % 2 else "menu2", at(t0 + .15, -.05), at(min(t1 - .1, t0 + 1.15), -.05), at((t0 + t1) / 2, 2), .75, 1.75, 1.0, 12)
            if kind == "rest":   # のれん
                w = door - .1; k = 5
                for q in range(k): x = c - w / 2 + w * (q + .5) / k; a0, b0 = at(x - w / k * .47, .0), at(x + w / k * .47, .0); wallq("col", at(x - w / k * .47, .012), at(x + w / k * .47, .012), at(x, 2), 1.78, 2.34, col=mix(fc, (.1, .1, .25), .3), dens=8); wallq("col", a0, b0, at(x, -2), 1.78, 2.34, col=mix(fc, (.1, .1, .25), .3), dens=8)
        FRONTS.setdefault(num, []).append((A, B, nn))
    # 中の物
    ware, tbl = WARE[kind]; xs = [p[0] for p in PL]; zs = [p[1] for p in PL]
    def ins(X, Z): return inside(PL, X, Z)
    segs = [(L2(a), L2(b)) for a, b, n in pw]; fseg = [(L2(a), L2(b)) for a, b, n in fr]
    def sd(p, s): (ax, az), (bx, bz) = s; dx, dz = bx - ax, bz - az; t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz))); return math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t)
    def clear(X, Z, hw, hd, mw, mf):
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                p = (X + a * hw, Z + b * hd)
                if not ins(*p) or any(sd(p, s) < mw for s in segs) or any(sd(p, s) < mf for s in fseg): return False
        return True
    # 壁の棚
    for j, (a, b, n) in enumerate(pw):
        A, B = L2(a), L2(b); L = math.dist(A, B); nn = (-n[1], n[0])   # 店の内側（局所）
        if L < 1.5: continue
        d = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); e0 = .15 if min(sd(A, s) for s in fseg) > .8 else 1.0; e1 = .15 if min(sd(B, s) for s in fseg) > .8 else 1.0
        if L - e0 - e1 < 1.0: continue
        # 隣の壁の棚と角で重ならないよう、角は 0.4 あける
        e0, e1 = max(e0, .42), max(e1, .42); at = lambda t, o: (A[0] + d[0] * t + nn[0] * o, A[1] + d[1] * t + nn[1] * o); c = (e0 + L - e1) / 2; l = L - e0 - e1
        if l < .8 or not ins(*at(c, .3)): continue
        dp = .36; w = ware[j % len(ware)]; hh = 2.05
        if kind == "relax": continue
        shc = {"cosme": (.96, .96, .95), "drug": (.95, .95, .95), "cafe": (.4, .3, .22), "rest": (.32, .24, .18), "game": (.1, .1, .14)}.get(kind, mix((.9, .88, .85), col, .12))
        obox("col", *at(c, dp / 2), *d, l, dp, 0, .3, shc, dens=7); obox("col", *at(c, dp / 2), *d, l, dp, hh, hh + .06, shc, dens=7, bottom=True)
        for t in (e0, L - e1): obox("col", *at(t, dp / 2), *d, .04, dp, .3, hh, shc, dens=6)
        if kind in ("fashion",):
            gq(w, at(e0 + .02, .1), at(L - e1 - .02, .1), at(c, 3), .3, hh, 1.75); obox("col", *at(c, .24), *d, l, .03, 1.72, 1.75, (.5, .5, .5), dens=4)
            # 掛けた服（立体）
            k = 0
            for q in range(k):
                if rnd.random() < .22: continue
                g = rnd.choice([(.12, .13, .17), (.85, .82, .76), (.55, .42, .32), (.4, .44, .5), (.78, .74, .7), (.22, .27, .24), (.65, .3, .28), (.93, .92, .9)]); ln = rnd.uniform(.62, 1.05); obox("col", *at(e0 + .08 + q * .11, .22), *nn, .3, .045, 1.70 - ln, 1.70, g, dens=5)
        else:
            gq(w, at(e0 + .02, dp - .06), at(L - e1 - .02, dp - .06), at(c, 3), .3, hh, 1.75)
        BL.append((at(c, dp / 2), d, l, dp)); lamp(*at(c, .8), HS - .01, .12, .12, 14) if l < 1.6 else [lamp(*at(e0 + l * (q + .5) / max(1, int(l / 1.8)), .85), HS - .01, .13, .13, 14) for q in range(max(1, int(l / 1.8)))]
    # レジ・厨房
    X0, X1, Z0, Z1 = min(xs), max(xs), min(zs), max(zs); placed = []
    def put(X, Z, hw, hd, mw=.75, mf=1.0, gap=.85):
        if not clear(X, Z, hw, hd, mw, mf): return False
        for (x, z, w, h) in placed:
            if abs(X - x) < hw + w + gap and abs(Z - z) < hd + h + gap: return False
        placed.append((X, Z, hw, hd)); return True
    def grid(hw, hd, gap, fn, mw=1.05, mf=.9, mx=99):
        nx = max(1, int((X1 - X0 - 1.6 + gap) / (2 * hw + gap))); nz = max(1, int((Z1 - Z0 - 1.6 + gap) / (2 * hd + gap))); c = 0
        for i in range(nx):
            for j in range(nz):
                X = (X0 + X1) / 2 + (i - (nx - 1) / 2) * (2 * hw + gap); Z = (Z0 + Z1) / 2 + (j - (nz - 1) / 2) * (2 * hd + gap)
                if c < mx and put(X, Z, hw, hd, mw, mf, gap * .7): fn(X, Z); c += 1
        return c
    def counter():   # 正面から一番遠い壁ぎわに 1 つ
        best = None
        for X in np.arange(X0 + .7, X1 - .6, .3):
            for Z in np.arange(Z0 + .7, Z1 - .6, .3):
                for hw, hd in ((.9, .3), (.3, .9)):
                    if clear(X, Z, hw, hd, .75 if kind not in ("rest",) else .9, 1.2):
                        s_ = min(sd((X, Z), s) for s in fseg)
                        if best is None or s_ > best[0] + .05: best = (s_, X, Z, hw, hd)
        if best:
            _, X, Z, hw, hd = best; placed.append((X, Z, hw, hd)); box("col", X - hw, X + hw, 0, 1.0, Z - hd, Z + hd, mix((.9, .88, .84), col, .25), dens=9); box("col", X - hw - .03, X + hw + .03, 1.0, 1.05, Z - hd - .03, Z + hd + .03, (.8, .76, .7), dens=8, bottom=True)
            box("col", X - .16, X + .16, 1.05, 1.32, Z - .12, Z + .12, (.12, .12, .13), dens=6); BL.append(((X, Z), (1, 0), 2 * hw, 2 * hd)); FRONTS[num][0] = FRONTS[num][0] + ((X, Z),)
    counter()
    def b_(X, Z, hw, hd): BL.append(((X, Z), (1, 0), 2 * hw, 2 * hd))
    if kind in ("rest", "cafe"):
        tcol = (.42, .28, .18) if kind == "rest" else (.55, .4, .27)
        def tb(X, Z):
            box("col", X - .35, X + .35, .69, .73, Z - .35, Z + .35, tcol, dens=9, bottom=True); box("col", X - .04, X + .04, 0, .69, Z - .04, Z + .04, (.15, .14, .14), dens=5, top=False)
            for q in (-1, 1): box("col", X - .21, X + .21, .06, .44, Z + q * .62 - .2, Z + q * .62 + .2, (.28, .2, .15) if kind == "rest" else (.34, .4, .36), dens=7); box("col", X - .21, X + .21, .44, .84, Z + q * .8 - .025, Z + q * .8 + .025, (.3, .22, .17), dens=6)
            box("col", X - .1, X + .1, .73, .75, Z - .1, Z + .1, (.92, .9, .86), dens=6); b_(X, Z, .38, .84)
            obox("col", X, Z, 1, 0, .02, .02, 1.75, HS, (.1, .1, .1), dens=2); box("glow", X - .13, X + .13, 1.6, 1.76, Z - .13, Z + .13, (1, .88, .66), em=9, bottom=True)
        grid(.38, .84, .8, tb, 1.0, .8)
    elif kind == "fashion":
        def rk(X, Z):
            if rnd.random() < .62:   # 島のハンガーの列
                box("col", X - .02, X + .02, 0, 1.42, Z - .78, Z - .74, (.2, .2, .21), dens=4); box("col", X - .02, X + .02, 0, 1.42, Z + .74, Z + .78, (.2, .2, .21), dens=4); box("col", X - .015, X + .015, 1.42, 1.45, Z - .78, Z + .78, (.2, .2, .21), dens=4, bottom=True); box("col", X - .22, X + .22, 0, .04, Z - .8, Z + .8, (.24, .24, .25), dens=5)
                pal = rnd.sample([(.12, .13, .17), (.86, .83, .77), (.55, .42, .32), (.4, .44, .5), (.78, .74, .7), (.22, .27, .24), (.62, .3, .28), (.93, .92, .9), (.72, .66, .5), (.5, .54, .6)], 4)
                for q in range(9):
                    ln = rnd.uniform(.6, .95); g = pal[(q // 2) % 4]; z = Z - .66 + q * .165; box("col", X - .21, X + .21, 1.38 - ln, 1.38, z - .045, z + .045, tuple(c * rnd.uniform(.88, 1.05) for c in g), dens=6)
            else:   # 台とたたんだ服
                box("col", X - .36, X + .36, .7, .75, Z - .75, Z + .75, (.74, .62, .48), dens=9, bottom=True)
                for a in (-1, 1):
                    for b in (-1, 1): box("col", X + a * .31 - .025, X + a * .31 + .025, 0, .7, Z + b * .7 - .025, Z + b * .7 + .025, (.3, .27, .24), dens=4, top=False)
                for q in range(6):
                    zz = Z - .6 + (q % 3) * .6 - .0; xx = X - .17 + (q // 3) * .34; h = rnd.uniform(.05, .16); box("col", xx - .14, xx + .14, .75, .75 + h, zz - .19, zz + .19, rnd.choice([(.9, .88, .84), (.32, .36, .44), (.6, .5, .4), (.8, .72, .66), (.2, .2, .22), (.66, .34, .3)]), dens=7)
            b_(X, Z, .38, .8)
        grid(.38, .8, 1.0, rk, 1.2, .55)
        # マネキン（正面の近く）
        for A, B, nn, *_ in FRONTS[num][:2]:
            L = math.dist(A, B); d = ((B[0] - A[0]) / L, (B[1] - A[1]) / L)
            for t in ([.9, L - .9] if L > 4 else []):
                X, Z = A[0] + d[0] * t - nn[0] * .75, A[1] + d[1] * t - nn[1] * .75
                if not put(X, Z, .25, .25, .55, .3, .25): continue
                c1 = rnd.choice([(.2, .22, .3), (.75, .7, .62), (.5, .3, .26), (.88, .86, .82), (.34, .4, .36)]); c2 = rnd.choice([(.16, .16, .18), (.5, .46, .4), (.3, .34, .44), (.8, .78, .74)]); sk = (.9, .88, .85)
                cyl(X, Z, .24, 0, .05, (.85, .84, .82)); cyl(X - .07, Z, .062, .05, .84, c2, 7, .075); cyl(X + .07, Z, .062, .05, .84, c2, 7, .075); cyl(X, Z, .15, .8, 1.02, c2, 9, .13); cyl(X, Z, .13, 1.02, 1.42, c1, 9, .19, .62); cyl(X - .21, Z, .04, .92, 1.38, c1, 6, .05); cyl(X + .21, Z, .04, .92, 1.38, c1, 6, .05); cyl(X, Z, .05, 1.42, 1.52, sk, 7); ball(X, Z, 1.64, .1, sk); b_(X, Z, .24, .24)
    elif kind == "relax":
        def bd(X, Z): box("col", X - .33, X + .33, 0, .55, Z - .9, Z + .9, (.88, .84, .76), dens=8); box("col", X - .25, X + .25, .55, .62, Z - .8, Z - .5, (.95, .95, .93), dens=7); b_(X, Z, .35, .92)
        grid(.35, .92, .8, bd, .6, 1.4)
    elif kind in ("game", "gacha"):
        w = "game" if kind == "game" else "gacha"
        def gm(X, Z):
            h = 1.85 if kind == "game" else 1.35; box("col", X - .35, X + .35, 0, h, Z - .8, Z + .8, (.9, .9, .92) if kind == "gacha" else (.14, .15, .3), dens=7)
            for s_ in (-1, 1): gq(w, (X + s_ * .356, Z - .78), (X + s_ * .356, Z + .78), (X + s_ * 3, Z), .05, h - .05, 1.6)
            b_(X, Z, .37, .82)
        grid(.37, .82, 1.0, gm, 1.1, .7)
    elif kind == "flower":
        def fw(X, Z):
            for q in range(3): z = Z - .5 + q * .5; cyl(X, z, .15, 0, .42, (.3, .32, .34), 10); [ball(X + rnd.uniform(-.13, .13), z + rnd.uniform(-.13, .13), .5 + rnd.uniform(0, .16), .07, rnd.choice([(.9, .3, .45), (.97, .85, .3), (.96, .95, .93), (.72, .4, .75), (.95, .55, .3)]), 5, 3) for _ in range(5)]
            b_(X, Z, .2, .68)
        grid(.2, .68, .6, fw, .7, .3)
    else:   # 平台・島の棚
        low = kind in ("cosme", "acc", "glasses", "sweets"); hh = 1.0 if low else 1.35
        def isl(X, Z):
            box("col", X - .4, X + .4, 0, hh, Z - .8, Z + .8, mix((.94, .93, .9), col, .1), dens=8)
            if low:
                topq(tbl[0], X - .38, X + .38, Z - .78, Z + .78, hh + .006); 
                if kind in ("acc", "glasses", "sweets"):
                    for s_ in (-1, 1): wallq("glass", (X + s_ * .4, Z - .8), (X + s_ * .4, Z + .8), (X + s_ * 3, Z), hh, hh + .28, col=(.85, .92, .94))
                else:
                    for q in range(6): zz = Z - .65 + q * .26; xx = X + rnd.uniform(-.25, .25); cyl(xx, zz, .028, hh, hh + rnd.uniform(.08, .2), rnd.choice([(.95, .93, .88), (.9, .7, .7), (.5, .62, .5), (.2, .2, .22), (.85, .72, .45)]), 6)
            for s_ in (-1, 1): gq(ware[(int(X * 7) + (s_ > 0)) % len(ware)], (X + s_ * .406, Z - .78), (X + s_ * .406, Z + .78), (X + s_ * 3, Z), .08, hh - .04, 1.6)
            b_(X, Z, .42, .82)
        grid(.42, .82, 1.1, isl, 1.15, .75)
    # 店の照明
    n = 0
    for X in np.arange(X0 + 1.1, X1 - .5, 2.2):
        for Z in np.arange(Z0 + 1.1, Z1 - .5, 2.2):
            if clear(X, Z, .3, .3, .2, .3):
                if kind == "rest": lamp(X, Z, HS - .01, .34, .34, 13, (1, .87, .68))
                elif kind == "game": lamp(X, Z, HS - .01, 1.1, .08, 5, (.6, .7, 1))
                else: lamp(X, Z, HS - .01, .55, .55, 4.2 if kind != "cafe" else 3.6, (1, .97, .9) if kind != "cafe" else (1, .87, .68))
# ---------- 通路の照明 ----------
free = lambda x, y, m: all(openAt(x + a * m, y + b * m) for a in (-1, 0, 1) for b in (-1, 0, 1))
inhall = lambda x, y: inside(HALL, x, y)
for i in range(0, 100):
    for j in range(0, 80):
        x, y = 312 + i * 10.2, 122 + j * 9.4
        if not openAt(x, y) or (inoval(*L2((x, y)), 1.12)) or not free(x, y, 3.2): continue
        ex = sum(openAt(x + d * 4, y) for d in range(-9, 10)); ey = sum(openAt(x, y + d * 4) for d in range(-9, 10)); X, Z = L2((x, y))
        if inhall(x, y):
            if (i + j) % 2 == 0: lamp(X, Z, HC + .49, .13, 1.75, 11)
        elif ex >= ey: lamp(X, Z, HC - .01, .11, 1.3, 7.5)
        else: lamp(X, Z, HC - .01, 1.3, .11, 7.5)
# 東への通路（図では斜め）
for wx in np.arange(-53, -20, 2.4): lamp(*L2(w2m(wx, -12.0 + (wx + 55) * .134)), HC - .01, .9, .16, 8)
for wz in np.arange(-23, 20, 2.4): lamp(*L2(w2m(-19.5, wz)), HC - .01, .5, .5, 6)
# 北館の入口の並び（門のような幅広い開口）: 間の柱の上の下がり壁
LOWC = []   # 天井が低い所（後ろからの視点が中に入らないように）
for x0, x1 in ((1070, 1096), (1101, 1127), (1132, 1158)):
    (Xa, Za), (Xb, Zb) = L2((x0, 222.5)), L2((x1, 230.5)); box("col", Xa, Xb, 2.45, HC + .5, Zb, Za, (.95, .95, .94), dens=8, bottom=True, top=False); LOWC.append([min(Xa, Xb), min(Za, Zb), max(Xa, Xb), max(Za, Zb), 2.45])
    m = (x0 + x1) / 2
    for yy, see in ((230.7, 240), (222.3, 210)):
        A, B, S_ = L2((m - 3, yy)), L2((m + 3, yy)), L2((m, see)); 
        k = 14; R0 = 1.1   # 上の丸い飾り（浅いアーチ）
    si = sgn(k="num", t={1070: "1", 1101: "2", 1132: "3"}[x0], bg="#1c5fae", fg="#ffffff", w=.26, h=.26); signq(si, L2((x0 + 1.4, 230.75)), L2((x0 + 2.75, 230.75)), L2((x0, 240)), 2.52, 2.78); signq(si, L2((x0 + 1.4, 222.25)), L2((x0 + 2.75, 222.25)), L2((x0, 210)), 2.52, 2.78)
# 柱
for x, y, w in COLS:
    X, Z = L2((x, y)); h = HC + .5 if inhall(x, y) else HC; box("floor", X - w / 2, X + w / 2, 0, h, Z - w / 2, Z + w / 2, (1.12, 1.1, 1.06), s=2.4, dens=9, top=False); BL.append(((X, Z), (1, 0), w, w)); FULL.append(BL[-1])
    si = sgn(k="poster", t=str(len(SIGNS) % 8), w=.56, h=1.5)
    for dx in (-1, 1): signq(si, (X + dx * (w / 2 + .03), Z - .28), (X + dx * (w / 2 + .03), Z + .28), (X + dx * 3, Z), .7, 2.2, 1.6); box("col", *((X + dx * w / 2, X + dx * (w / 2 + .025)) if dx > 0 else (X - w / 2 - .025, X - w / 2)), .64, 2.26, Z - .33, Z + .33, (.1, .1, .11), dens=5)
# 壁の広告
PI = [sgn(k="poster", t=str(i), w=1.1, h=1.6) for i in range(8)]; pc = 0
for A, B, see, L, tag in posters:
    if tag in ("n1", "g1", "g2", "g3", "n2") and L < 6: continue
    d = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); nv = (see[0] - (A[0] + B[0]) / 2, see[1] - (A[1] + B[1]) / 2); ln = math.hypot(*nv); nv = (nv[0] / ln, nv[1] / ln); n = max(1, int((L - 1.0) / 3.4))
    if tag in ("wc1", "wc2", "wc3", "evN", "evS"): continue
    for q in range(n):
        t = L * (q + .5) / n; c = (A[0] + d[0] * t + nv[0] * .03, A[1] + d[1] * t + nv[1] * .03); a, b = (c[0] - d[0] * .55, c[1] - d[1] * .55), (c[0] + d[0] * .55, c[1] + d[1] * .55)
        obox("col", c[0] - nv[0] * .015, c[1] - nv[1] * .015, *d, 1.22, .03, .72, 2.44, (.16, .16, .17), dens=6); signq(PI[pc % 8], (a[0] + nv[0] * .01, a[1] + nv[1] * .01), (b[0] + nv[0] * .01, b[1] + nv[1] * .01), see, .78, 2.38, 1.2); pc += 1
# トイレ・エレベーター・ロッカー・きっぷ売り場・改札・通路の先の戸
def door(p0, p1, see, col=(.72, .74, .76), h=2.1, dens=7):
    A, B, S_ = L2(p0), L2(p1), L2(see); wallq("col", A, B, S_, 0, h, col=col, dens=dens)
def wsign(p0, p1, see, y0, y1, **k): si = sgn(w=math.dist(p0, p1) * K, h=y1 - y0, **k); signq(si, L2(p0), L2(p1), L2(see), y0, y1)
for a, b, see, t in (((371.8, 213), (371.8, 219), (390, 216), "男性"), ((371.8, 226), (371.8, 232), (390, 229), "女性"), ((684.8, 512), (684.8, 518), (700, 515), "女性"), ((436, 553.2), (442, 553.2), (439, 540), "男性"), ((458, 553.2), (464, 553.2), (461, 540), "女性")):
    door(a, b, see, (.24, .26, .29)); c = lerp(a, b, .5); dv = ((b[0] - a[0]) / 2, (b[1] - a[1]) / 2)
    wsign((c[0] - dv[0], c[1] - dv[1]), (c[0] + dv[0], c[1] + dv[1]), see, 2.2, 2.62, k="guide", t="お手洗い " + t, s="Restrooms", bg="#2f3a46", fg="#ffffff", ic="wc" + ("m" if t == "男性" else "f"))
def bigdoor(p0, p1, see, t, sub):
    n = 4; L = math.dist(p0, p1) * K
    for q in range(n): a, b = lerp(p0, p1, .16 + q * .17 + .006), lerp(p0, p1, .16 + (q + 1) * .17 - .006); s2 = (see[0], see[1]); e = (.0, .0); A, B = L2(a), L2(b); wallq("col", A, B, L2(see), .02, 2.25, col=(.30, .37, .40), dens=7)
    wsign(lerp(p0, p1, .16), lerp(p0, p1, .84), see, 2.32, 2.72, k="guide", t=t, s=sub, bg="#2f3a46", fg="#ffffff")
bigdoor((349, 904.7), (404, 904.7), (376, 880), "イオンモール岡山 方面", "To AEON MALL Okayama"); bigdoor((684.5, 829.7), (726, 829.7), (705, 800), "岡山高島屋 方面", "To Okayama Takashimaya"); bigdoor((1118, 84.3), (1134, 84.3), (1126, 100), "在来線のりば", "JR Lines")
ACTS = []
def staff(p0, p1, see, k):   # 関係者用の扉（岡山で生活の勤め先）
    door(p0, p1, see, (.58, .62, .65)); c = lerp(p0, p1, .5); dv = ((p1[0] - p0[0]) * .32, (p1[1] - p0[1]) * .32); nl = math.dist(see, c); nv = ((see[0] - c[0]) / nl, (see[1] - c[1]) / nl); e = (nv[0] * .25, nv[1] * .25)
    wsign((c[0] - dv[0] + e[0], c[1] - dv[1] + e[1]), (c[0] + dv[0] + e[0], c[1] + dv[1] + e[1]), see, 1.28, 1.62, k="guide", t="関係者以外立入禁止", s="STAFF ONLY", bg="#f4f1e8", fg="#a3211b"); X, Z = L2((c[0] + nv[0] * 5, c[1] + nv[1] * 5)); ACTS.append(dict(k=k, x=round(X, 2), z=round(Z, 2), r=1.5))
staff((539, 561.8), (544.5, 561.8), (542, 540), "chika"); staff((1026, 153.7), (1031.5, 153.7), (1029, 175), "sanste"); X, Z = L2((376, 898)); ACTS.append(dict(k="aeon", x=round(X, 2), z=round(Z, 2), r=2.6))
def furn(x0, y0, x1, y1, h, col, name=None, face=None, **k):
    (Xa, Za), (Xb, Zb) = L2((x0, y0)), L2((x1, y1)); Xa, Xb = sorted((Xa, Xb)); Za, Zb = sorted((Za, Zb)); box("col", Xa, Xb, 0, h, Za, Zb, col, dens=7); BL.append((((Xa + Xb) / 2, (Za + Zb) / 2), (1, 0), Xb - Xa, Zb - Za))
    if name:
        if face == "+y": gq(name, (Xb + .012, Za), (Xb + .012, Zb), (Xb + 3, (Za + Zb) / 2), .06, h - .04, k.get("w", 1.6))
        if face == "+x": gq(name, (Xa, Za - .012), (Xb, Za - .012), ((Xa + Xb) / 2, Za - 3), .06, h - .04, k.get("w", 1.6))
        if face == "-x": gq(name, (Xa, Zb + .012), (Xb, Zb + .012), ((Xa + Xb) / 2, Zb + 3), .06, h - .04, k.get("w", 1.6))
        if face == "-y": gq(name, (Xa - .012, Za), (Xa - .012, Zb), (Xa - 3, (Za + Zb) / 2), .06, h - .04, k.get("w", 1.6))
furn(372, 200.2, 402, 203, 2.0, (.75, .77, .78), "blank1", "+y"); furn(1183, 440, 1185.8, 416, 2.0, (.75, .77, .78), "blank1", "-x")
furn(1062, 153.7, 1100, 157, 2.0, (.86, .87, .88), "blank2", "+y", w=1.5); furn(1130, 414.2, 1156, 418, 2.0, (.8, .82, .84), "blank2", "+y", w=1.5)
wsign((1062, 153.8), (1100, 153.8), (1080, 170), 2.3, 2.7, k="guide", t="きっぷうりば", s="Tickets", bg="#24282d", fg="#ffffff", ic="ticket")
# 改札: 3 つの通り道。きっぷが無いので扉は閉まっている
for i in range(4):
    x = 1118.9 + i * 4.73; (Xa, Za), (Xb, Zb) = L2((x - .75, 160)), L2((x + .75, 169)); box("col", Xa, Xb, 0, 1.02, Zb, Za, (.80, .82, .84), dens=9); box("col", Xa + .02, Xb - .02, 1.02, 1.05, Zb + .01, Za - .01, (.12, .13, .15), dens=6); box("glow", Xb - .34, Xb - .16, 1.05, 1.062, (Za + Zb) / 2 - .09, (Za + Zb) / 2 + .09, (.25, .5, 1), em=2)
    if i < 3: (Xc, Zc), (Xd, Zd) = L2((x + .8, 164)), L2((x + 3.93, 164.5)); box("col", Xc, Xd, .45, .92, Zd, Zc, (.86, .36, .25), dens=7); box("glow", Xb - .05, Xb + .004, .75, .9, *sorted((Zc - .55, Zc - .7)), (.95, .25, .2), em=1.5)
(Xa, Za), (Xb, Zb) = L2((1118, 160)), L2((1134, 169)); BL.append((((Xa + Xb) / 2, (Za + Zb) / 2), (1, 0), Xb - Xa, abs(Za - Zb)))
wsign((1118.3, 171.9), (1133.7, 171.9), (1126, 200), 2.42, 2.95, k="guide", t="地下改札口", s="Underground Ticket Gate", bg="#24282d", fg="#ffffff", ic="train"); (Xa, Za), (Xb, Zb) = L2((1118, 171.8)), L2((1134, 170.6)); box("col", Xa - .1, Xb - .1, 2.4, HC + .5, Zb, Za, (.93, .93, .92), dens=8, bottom=True)
# つり下げ案内（両面）
def hang(p, d, w, a, b, h=.42):   # p: 図の点, d: 看板の横の向き（図）
    X, Z = L2(p); D_ = L2(d); l = math.hypot(*D_); D_ = (D_[0] / l, D_[1] / l); n = (-D_[1], D_[0]); y1 = HC - .16; y0 = y1 - h; obox("col", X, Z, *D_, w + .06, .07, y0 - .03, y1 + .03, (.12, .13, .15), dens=6, bottom=True)
    for t in (-.4, .4): obox("col", X + D_[0] * w * t, Z + D_[1] * w * t, *D_, .02, .02, y1, HC, (.6, .6, .6), dens=2)
    for s_, tx in ((1, a), (-1, b)):
        si = sgn(k="guide", w=w, h=h, bg="#263240", fg="#ffffff", **tx); o = .04 * s_; A, B = (X - D_[0] * w / 2 + n[0] * o, Z - D_[1] * w / 2 + n[1] * o), (X + D_[0] * w / 2 + n[0] * o, Z + D_[1] * w / 2 + n[1] * o); signq(si, A, B, (X + n[0] * 3 * s_, Z + n[1] * 3 * s_), y0, y1)
T = lambda t, s, **k: dict(t=t, s=s, **k)
# 見る向き: 看板の横の向きが x なら、正面は ±y
hang((705, 285), (1, 0), 3.4, T("JR 岡山駅・新幹線", "JR Okayama Sta.", ar="U", ic="train"), T("ハレチカ広場・高島屋", "HARECHIKA Plaza", ar="U"))
hang((705, 552), (1, 0), 3.4, T("ハレチカ広場・岡山駅", "HARECHIKA Plaza / Sta.", ar="U"), T("岡山高島屋 方面", "Takashimaya", ar="U"))
hang((640, 264), (0, 1), 3.4, T("さんすて岡山・地下改札口", "Sun Station / Gate", ar="U", ic="train"), T("イオンモール岡山 方面", "AEON MALL", ar="U"))
hang((800, 264), (0, 1), 3.4, T("さんすて岡山・地下改札口", "Sun Station / Gate", ar="U", ic="train"), T("岡山駅 東口・広場", "East Exit", ar="U"))
hang((470, 439), (0, 1), 3.4, T("ハレチカ広場・岡山駅", "HARECHIKA Plaza", ar="U"), T("イオンモール岡山 方面", "AEON MALL", ar="U"))
hang((960, 439), (0, 1), 3.4, T("桃太郎大通り・市役所筋", "Momotaro-odori Ave.", ar="U"), T("ハレチカ広場・バスのりば", "HARECHIKA Plaza / Bus", ar="U", ic="bus"))
hang((1006, 300), (1, 0), 3.4, T("地下改札口・さんすて岡山", "Gate / Sun Station", ar="U", ic="train"), T("桃太郎大通り 方面", "Momotaro-odori Ave.", ar="U"))
hang((388, 300), (1, 0), 3.2, T("岡山駅・エスカレーター", "Okayama Sta.", ar="U", ic="train"), T("イオンモール岡山 方面", "AEON MALL", ar="U"))
hang((388, 640), (1, 0), 3.2, T("岡山駅・ハレチカ広場", "Okayama Sta.", ar="U", ic="train"), T("イオンモール岡山 方面", "AEON MALL", ar="U"))
# 改札前の天井の段差のうち、北館の階段の手前だけ抜けていた垂れ壁（光は床の絵を借りる）
wallq("col", L2((1177.5, 232.7)), L2((1187.5, 232.7)), L2((1182, 226)), HC, HC + .5, col=(.9, .9, .88)); q = Q.pop(); Q.append(q[:5] + ("floor",) + q[6:])
# 点字ブロック
def tact(p0, p1):
    A, B = L2(p0), L2(p1); L = math.dist(A, B); d = ((B[0] - A[0]) / L, (B[1] - A[1]) / L); n = (-d[1] * .15, d[0] * .15); V = [(A[0] + n[0], .016, A[1] + n[1]), (B[0] + n[0], .016, B[1] + n[1]), (B[0] - n[0], .016, B[1] - n[1]), (A[0] - n[0], .016, A[1] - n[1])]
    if up(V) < 0: V = V[::-1]
    quad("col", *V, col=(.86, .68, .16), dens=7)
for a, b in (((388, 264), (1130, 264)), ((388, 208), (388, 262)), ((705, 210), (705, 262.5)), ((705, 265.5), (705, 424)), ((1147, 176), (1147, 262)), ((1126, 176), (1145.5, 176))): tact(a, b)
DROPQ = {id(q) for q in Q[-6:]}   # 上の 6 本は光の絵の割り付けのためだけに残し、描くのは下の線（床の光の絵を使う。柱をよけ、途中で切れない）
def tact2(p0, p1):
    tact(p0, p1); q = Q.pop(); Q.append(q[:5] + ("floor",) + q[6:])
for a, b in (((388, 264), (1142.8, 264)), ((388, 208), (388, 263.2)), ((705, 210), (705, 263.2)), ((705, 264.8), (705, 424)), ((1142, 176.8), (1142, 263.2)), ((1126, 176), (1142.8, 176))): tact2(a, b)
# ---------- 階段（A: 光を焼く内側、X: 地上に見える外側） ----------
TILE = (1, 1, 1); STONE = (.56, .55, .53)
EXT = []
def sbox(s, r0, r1, o0, o1, y0, y1, mat, col, dens=7, bottom=False, sc=1.0):
    a = s["pt"]((r0 + r1) / 2, (o0 + o1) / 2); obox(mat, a[0], a[1], s["dx"], s["dz"], abs(r1 - r0), abs(o1 - o0), y0, y1, col, dens=dens, bottom=bottom, s=sc)
def swall(s, r0, r1, o, face, y00, y01, y1, mat="tile", col=(1, 1, 1), dens=9, sc=.6):   # 横の壁（下の辺は斜めでもよい）
    A, B = s["pt"](r0, o), s["pt"](r1, o); see = s["pt"]((r0 + r1) / 2, o + face); e = (B[0] - A[0], B[1] - A[1]); m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); d = (see[0] - m[0], see[1] - m[1]); V = [(A[0], y00, A[1]), (B[0], y01, B[1]), (B[0], y1, B[1]), (A[0], y1, A[1])]; U_ = [(r0 / sc, y00 / sc), (r1 / sc, y01 / sc), (r1 / sc, y1 / sc), (r0 / sc, y1 / sc)]
    if -e[1] * d[0] + e[0] * d[1] < 0: V = [V[1], V[0], V[3], V[2]]; U_ = [U_[1], U_[0], U_[3], U_[2]]
    quad(mat, *V, uv=U_, col=col, dens=dens)
def scross(s, r, o0, o1, face, y0, y1, mat="tile", col=(1, 1, 1), dens=9, sc=.6): wallq(mat, s["pt"](r, o0), s["pt"](r, o1), s["pt"](r + face, (o0 + o1) / 2), y0, y1, col=col, dens=dens, s=sc)
def sflat(s, r0, r1, o0, o1, y, down, mat, col, dens=7, sc=1.0):
    P = [s["pt"](r0, o0), s["pt"](r1, o0), s["pt"](r1, o1), s["pt"](r0, o1)]; V = [(p[0], y, p[1]) for p in P]
    if (up(V) < 0) != down: V = V[::-1]
    quad(mat, *V, uv=[(v[0] / sc, -v[2] / sc) for v in V], col=col, dens=dens)
ESCS = []
for s in st:
    h = s["w"] / 2; L, RO, rise = s["L"], s["RO"], s["rise"]; ZN = "A"
    side = 0 if not s["esc"] else (1 if s["n"] == "40e" else -1)   # 階段のある側
    so = (-h, h) if not side else ((-h, -h + 2.2) if side < 0 else (h - 2.2, h)); s["so"] = so
    # 段
    r = 0.0; y = 0.0; nst = max(1, round(s["r1"] * SL_ / .159)); 
    def flight(ra, rb, ya, yb):
        n = max(1, round((yb - ya) / .16)); tr = (rb - ra) / n
        for i in range(n):
            y0, y1 = ya + (yb - ya) * i / n, ya + (yb - ya) * (i + 1) / n; q = ra + tr * i; scross(s, q, so[0], so[1], -1, y0, y1, "col", STONE, 10); sflat(s, q, q + tr, so[0], so[1], y1, False, "col", STONE, 10); sflat(s, q + .005, q + .05, so[0] + .02, so[1] - .02, y1 + .008, False, "col", (.86, .7, .22) if i in (0, n - 1) else (.32, .31, .30), 5)
    ym = s["r1"] * SL_; flight(0, s["r1"], 0, ym); 
    if s["r1"] + 1.2 < L: sflat(s, s["r1"], s["r1"] + 1.2, so[0], so[1], ym, False, "col", STONE, 10); flight(s["r1"] + 1.2, L, ym, rise)
    # 横の壁
    slab = rise - .42
    brk = sorted({0, 1.0, RO, L, *[q for q in np.arange(1.8, L - .5, 1.6)]})
    for a, b in zip(brk, brk[1:]):
        top = HC if b <= 1.0 + 1e-6 else (slab if b <= RO + 1e-6 else rise + 1.05); y0, y1 = (prof(s, a) - .25, prof(s, b) - .25) if not s["esc"] else (max(-.1, (a - 1.4) * .577 - .4), max(-.1, (b - 1.4) * .577 - .4))
        for o, f in ((-h, 1), (h, -1)): swall(s, a, b, o, f, max(0, y0) if a == 0 else y0, y1, top)
    sflat(s, 0, 1.0, -h, h, HC, True, "col", (.9, .9, .88)); scross(s, 1.0, -h, h, 1, HC, slab, "col", (.9, .9, .88)); sflat(s, 1.0, RO, -h, h, slab, True, "col", (.88, .88, .86)); scross(s, RO, -h, h, 1, slab, rise + 1.05)
    for q in np.arange(1.7, RO - .2, 1.3): c = s["pt"](q, 0); obox("glow", *c, s["dx"], s["dz"], .12, min(1.4, s["w"] * .6), slab - .012, slab - .002, (1, .97, .9), bottom=True, em=8)
    # 手すり
    for o in ((so[0] + .07, so[1] - .07) if so[1] - so[0] < 3.5 else (so[0] + .07, (so[0] + so[1]) / 2, so[1] - .07)):
        for (ra, rb) in ((-.0, s["r1"]), (s["r1"], s["r1"] + 1.2), (s["r1"] + 1.2, L)):
            if rb > L + .01 or rb - ra < .1: continue
            ya, yb = prof(s, ra) + .84, prof(s, rb) + .84
            for (dy, do) in ((0, .02), (0, -.02)):
                A, B = s["pt"](ra, o + do), s["pt"](rb, o + do); V = [(A[0], ya, A[1]), (B[0], yb, B[1]), (B[0], yb + .045, B[1]), (A[0], ya + .045, A[1])]; sg = 1 if do > 0 else -1; e = (B[0] - A[0], B[1] - A[1]); d = (s["pt"](0, sg)[0] - s["x"], s["pt"](0, sg)[1] - s["z"])
                if -e[1] * d[0] + e[0] * d[1] < 0: V = [V[1], V[0], V[3], V[2]]
                quad("col", *V, col=(.62, .64, .66), dens=5)
            P = [s["pt"](ra, o - .02), s["pt"](rb, o - .02), s["pt"](rb, o + .02), s["pt"](ra, o + .02)]; V = [(P[0][0], ya + .045, P[0][1]), (P[1][0], yb + .045, P[1][1]), (P[2][0], yb + .045, P[2][1]), (P[3][0], ya + .045, P[3][1])]; V = V if up(V) > 0 else V[::-1]; quad("col", *V, col=(.7, .72, .74), dens=5)
        for q in np.arange(.3, L, 1.7): c = s["pt"](q, o); obox("col", *c, s["dx"], s["dz"], .03, .03, prof(s, q) - .02, prof(s, q) + .85, (.6, .62, .64), dens=3)
    # エスカレーター 2 台（上り・下り）
    if s["esc"]:
        c0 = (so[1] if side < 0 else so[0]) ; sg = 1 if side < 0 else -1; Le = 1.4 + rise / .577 + .55; s["Le"] = Le
        for k, up_ in ((0, 1), (1, -1)):
            c = c0 + sg * (.16 + .67 + k * 1.34); ESCS.append(dict(st=s["n"], o=round(c, 3), hw=.5, dir=up_, r0=1.4, r1=round(1.4 + rise / .577, 3), Le=round(Le, 3)))
            for q in (-.6, .6):
                yb = lambda r: max(0, min(rise, (r - 1.4) * .577)); R_ = [0.35, 1.4, 1.4 + rise / .577, Le - .35]
                for a, b in zip(R_, R_[1:]):
                    for f in (-1, 1): 
                        A, B = s["pt"](a, c + q + f * .05), s["pt"](b, c + q + f * .05); V = [(A[0], yb(a) - (.35 if a > .5 else 0.02), A[1]), (B[0], yb(b) - .35 if a < R_[2] - .1 else yb(b) - .02, B[1]), (B[0], yb(b) + .92, B[1]), (A[0], yb(a) + .92, A[1])]; e = (B[0] - A[0], B[1] - A[1]); d = (s["pt"](0, f)[0] - s["x"], s["pt"](0, f)[1] - s["z"])
                        if -e[1] * d[0] + e[0] * d[1] < 0: V = [V[1], V[0], V[3], V[2]]
                        quad("col", *V, col=(.70, .72, .74), dens=7)
                    P = [s["pt"](a, c + q - .06), s["pt"](b, c + q - .06), s["pt"](b, c + q + .06), s["pt"](a, c + q + .06)]; V = [(P[0][0], yb(a) + .95, P[0][1]), (P[1][0], yb(b) + .95, P[1][1]), (P[2][0], yb(b) + .95, P[2][1]), (P[3][0], yb(a) + .95, P[3][1])]; V = V if up(V) > 0 else V[::-1]; quad("col", *V, col=(.08, .08, .09), dens=6)
                    for f in (-1, 1):   # 手すりのゴムと板の間のすき間
                        A, B = s["pt"](a, c + q + f * .056), s["pt"](b, c + q + f * .056); V = [(A[0], yb(a) + .90, A[1]), (B[0], yb(b) + .90, B[1]), (B[0], yb(b) + .952, B[1]), (A[0], yb(a) + .952, A[1])]
                        for V_ in (V, [V[1], V[0], V[3], V[2]]): quad("glow", *V_, col=(.05, .05, .055))
                for r_, f in ((R_[0], -1), (R_[3], 1)): scross(s, r_, c + q - .06, c + q + .06, f, yb(r_) - .02, yb(r_) + .95, "col", (.6, .62, .64), 5)
            sflat(s, 0, 1.0, c - .55, c + .55, .012, False, "col", (.45, .47, .49), 7); sflat(s, Le - .7, L + .0, c - .55, c + .55, rise + .004, False, "col", (.45, .47, .49), 7)
        # 上の床（エスカレーターの上り口から階段の端まで）と、階段との間のふさぎ
        if L > Le: pass
        lo, hi = sorted((c0, c0 + sg * (h * 2 - 2.2)))
        sflat(s, Le - .02, L, lo, hi, rise, False, "col", STONE, 8); sflat(s, 0, 1.42, lo, hi, .004, False, "col", STONE, 8)
        ZN = "X"; sflat(s, Le - .37, Le - .01, lo, hi, rise - .003, False, "col", STONE, 8); ZN = "A"   # 手すりの端の先で、床が切れて穴に見えないように
        for q in (c0 + sg * .1,):   # 階段とエスカレーターの間の壁（低い）
            R_ = np.arange(0.0, L - .3, 1.2); R_ = list(R_) + [L - .3]
            for a, b in zip(R_, R_[1:]):
                t0, t1 = max(prof(s, a), yb(a)) + (.9 if a > 0 else .3), max(prof(s, b), yb(b)) + .9; b0, b1 = min(prof(s, a), yb(a)) - .3, min(prof(s, b), yb(b)) - .3
                A, B = s["pt"](a, q), s["pt"](b, q)
                for f in (-1, 1):
                    A, B = s["pt"](a, q + f * .06), s["pt"](b, q + f * .06); V = [(A[0], b0, A[1]), (B[0], b1, B[1]), (B[0], t1, B[1]), (A[0], t0, A[1])]; e = (B[0] - A[0], B[1] - A[1]); d = (s["pt"](0, f)[0] - s["x"], s["pt"](0, f)[1] - s["z"])
                    if -e[1] * d[0] + e[0] * d[1] < 0: V = [V[1], V[0], V[3], V[2]]
                    quad("col", *V, col=(.78, .78, .76), dens=6)
                P = [s["pt"](a, q - .06), s["pt"](b, q - .06), s["pt"](b, q + .06), s["pt"](a, q + .06)]; V = [(P[0][0], t0, P[0][1]), (P[1][0], t1, P[1][1]), (P[2][0], t1, P[2][1]), (P[3][0], t0, P[3][1])]; V = V if up(V) > 0 else V[::-1]; quad("col", *V, col=(.7, .72, .73), dens=5)
            for r_, f in ((0, -1), (L - .3, 1)): t_ = max(prof(s, r_), yb(r_)) + (.9 if r_ else .3); scross(s, r_, q - .06, q + .06, f, min(prof(s, r_), yb(r_)) - .3, t_, "glow", (.40, .40, .39))   # 低い壁の端のふた
        # 段の下の見えない底
        for a, b in zip([1.4, 1.4 + rise / .577], [1.4 + rise / .577, Le]):
            P = [s["pt"](a, lo), s["pt"](b, lo), s["pt"](b, hi), s["pt"](a, hi)]; V = [(P[0][0], yb(a) - .3, P[0][1]), (P[1][0], yb(b) - .3, P[1][1]), (P[2][0], yb(b) - .3, P[2][1]), (P[3][0], yb(a) - .3, P[3][1])]; V = V if up(V) > 0 else V[::-1]; quad("col", *V, col=(.16, .16, .17), dens=4)
    # 出口の案内（下から見る: 段の手前の上。上から見る: 段の途中の垂れ壁）
    ZN = "B" if False else "A"
    w_ = min(s["w"] - .3, 3.2); si = sgn(k="guide", t="出口  " + s["to"], s="Exit to street", bg="#f2c200", fg="#111111", ar="U", ic="exit", w=w_, h=.36); sbox(s, .02, .10, -w_ / 2 - .03, w_ / 2 + .03, HC - .43, HC - .01, "col", (.12, .12, .13), 5, True)
    signq(si, s["pt"](.01, -w_ / 2), s["pt"](.01, w_ / 2), s["pt"](-3, 0), HC - .40, HC - .04)
    nm_ = "さんすて岡山・地下改札口" if s["n"] in ("N1e", "43") else "岡山一番街"; si = sgn(k="guide", t=nm_, s="ICHIBANGAI" if nm_ == "岡山一番街" else "Sun Station Okayama", bg="#263240", fg="#ffffff", w=min(s["w"] - .3, 2.6), h=.42); w2 = min(s["w"] - .3, 2.6) / 2; yy = (HC + slab) / 2 + .25; signq(si, s["pt"](1.02, -w2), s["pt"](1.02, w2), s["pt"](5, 0), yy - .21, yy + .21)
    scross(s, RO + .004, -h, h, 1, rise - .52, rise - .40, "glow", (.44, .43, .41)); sflat(s, RO - .21, RO + .004, -h, h, rise - .515, True, "glow", (.36, .355, .34))   # 垂れ壁の下の縁: 地上の腰壁の裏が見えていた
    # ---- 地上 ----
    ZN = "X"; t = .2; WH = (.86, .86, .84); G = rise
    ZN = "A"   # 横の壁の継ぎ目の細いすき間から外が点々と光らないように、壁の中に下地を 1 枚
    for sg in (-1, 1): A, B = s["pt"](RO - .1, sg * (h + .06)), s["pt"](L - .02, sg * (h + .06)); wallq("glow", A, B, s["pt"]((RO + L) / 2, 0), rise - 1.3, rise + 1.03, col=(.56, .55, .53))
    A, B = s["pt"](RO - .06, -h), s["pt"](RO - .06, h); wallq("glow", A, B, s["pt"](L, 0), rise - .40, rise + 1.03, col=(.56, .55, .53)); ZN = "X"
    scross(s, L, -h, h, 1, rise - .6, rise, "col", tuple(v * .86 for v in STONE), 6)   # 上がりきった所の段の正面。地面が横に傾いて低い側で、段の下から中が見えないように
    for o0, o1 in ((-h - t, -h), (h, h + t)): 
        o = o0 if o0 < 0 else o1; f = -1 if o0 < 0 else 1; swall(s, RO - t, L, o, f, G - .5, G - .5, G + 1.05, "col", WH); scross(s, L, o0, o1, 1, G - .5, G + 1.05, "col", WH); sflat(s, RO - t, L, o0, o1, G + 1.05, False, "col", (.7, .71, .72))
    scross(s, RO - t, -h - t, h + t, -1, G - .5, G + 1.05, "col", WH); sflat(s, RO - t, RO, -h, h, G + 1.05, False, "col", (.7, .71, .72))
    # 屋根と柱・ガラス
    cano = {"4": (2.62, .04), "29": (2.45, .2), "33": (2.45, .2), "45": (2.45, .2), "50": (2.4, .2), "18": (2.45, .2)}.get(s["n"], (2.75, .34)); H_ = G + cano[0]; n = max(2, round((L - RO) / 2.4)); r0, r1 = RO - t / 2, L - .1
    for i in range(n + 1):
        r = r0 + (r1 - r0) * i / n
        for o in (-h - t / 2, h + t / 2): sbox(s, r - .05, r + .05, o - .05, o + .05, G + 1.05, H_, "col", (.78, .80, .82), 4)
    for o in (-h - t / 2, h + t / 2):
        sbox(s, r0, r1, o - .04, o + .04, min(G + 2.32, H_ - .1), min(G + 2.38, H_ - .04), "col", (.78, .80, .82), 4, True)
        for f in (-1, 1): swall(s, r0, r1, o + f * .012, f, G + 1.05, G + 1.05, min(G + 2.32, H_ - .1), "glass", (.75, .85, .88))
    for f in (-1, 1): scross(s, r0 + f * .012, -h - t / 2, h + t / 2, f, G + 1.05, min(G + 2.32, H_ - .1), "glass", (.75, .85, .88))
    m = 5; ov = .35   # ゆるい丸みの屋根
    pr = [(-h - t - ov + (s["w"] + 2 * t + 2 * ov) * i / (2 * m), H_ + .02 + cano[1] * (1 - ((i - m) / m) ** 2)) for i in range(2 * m + 1)]
    for (o0, y0), (o1, y1) in zip(pr, pr[1:]):
        for dn, dy in ((False, .07), (True, 0)):
            A, B, C, D_ = s["pt"](r0 - ov, o0), s["pt"](r1 + ov + .15, o0), s["pt"](r1 + ov + .15, o1), s["pt"](r0 - ov, o1); V = [(A[0], y0 + dy, A[1]), (B[0], y0 + dy, B[1]), (C[0], y1 + dy, C[1]), (D_[0], y1 + dy, D_[1])]
            if (up(V) < 0) != dn: V = V[::-1]
            quad("col", *V, col=(.93, .94, .94) if not dn else (.82, .83, .83))
        for r_, f in ((r0 - ov, -1), (r1 + ov + .15, 1)):
            A, B = s["pt"](r_, o0), s["pt"](r_, o1); V = [(A[0], y0, A[1]), (B[0], y1, B[1]), (B[0], y1 + .07, B[1]), (A[0], y0 + .07, A[1])]; e = (B[0] - A[0], B[1] - A[1]); d = (s["dx"] * f, s["dz"] * f)
            if -e[1] * d[0] + e[0] * d[1] < 0: V = [V[1], V[0], V[3], V[2]]
            quad("col", *V, col=(.8, .81, .82))
    for f, o in (((-1, pr[0][0]), (1, pr[-1][0])) if pr else ()): swall(s, r0 - ov, r1 + ov + .15, o, f, H_ + .02, H_ + .02, H_ + .09, "col", (.8, .81, .82))
    # 看板: 入口の正面の帯と、反対側
    sbox(s, r1 + .12, r1 + .2, -h - t, h + t, H_ - .42, H_ + .04, "col", (.16, .22, .3), 4, True); w3 = min(s["w"] + .2, 3.4); nm2 = "さんすて岡山・地下改札口" if s["n"] == "N1e" else "岡山一番街"
    si = sgn(k="guide", t=nm2, s="地下街入口  Underground Mall", bg="#263a4e", fg="#ffffff", ar="D", w=w3, h=.4); signq(si, s["pt"](r1 + .205, -w3 / 2), s["pt"](r1 + .205, w3 / 2), s["pt"](r1 + 4, 0), H_ - .39, H_ + .01)
    s["H"] = H_
# エレベーターの地上の建屋
evs = []
for n, p, d, to in EV:
    X, Z = L2(p); D_ = (d[1], -d[0]); g = ground(*l2w(X + D_[0] * 1.6, Z + D_[1] * 1.6)); rise = g - FY; e = dict(n=n, x=X, z=Z, dx=D_[0], dz=D_[1], rise=rise, to=to); evs.append(e); ZN = "X"
    e["pt"] = lambda r, o, e=e: (e["x"] + e["dx"] * r - e["dz"] * o, e["z"] + e["dz"] * r + e["dx"] * o); hw, t = 1.0, .12
    for o0, o1 in ((-hw - t, -hw), (hw, hw + t)): sbox(e, -hw - t, hw + t, o0, o1, rise - .3, rise + 2.7, "col", (.8, .82, .83), 5)
    sbox(e, -hw - t, -hw, -hw, hw, rise - .3, rise + 2.7, "col", (.8, .82, .83), 5); sbox(e, hw, hw + t, -hw, -.55, rise - .3, rise + 2.7, "col", (.8, .82, .83), 5); sbox(e, hw, hw + t, .55, hw, rise - .3, rise + 2.7, "col", (.8, .82, .83), 5); sbox(e, hw, hw + t, -.55, .55, rise + 2.12, rise + 2.7, "col", (.8, .82, .83), 5, True)
    sbox(e, -hw - .3, hw + .75, -hw - .3, hw + .3, rise + 2.7, rise + 2.84, "col", (.92, .93, .93), 5, True); si = sgn(k="guide", t="エレベーター", s="地下街・Elevator", bg="#263a4e", fg="#ffffff", ic="ev", w=1.7, h=.36); signq(si, e["pt"](hw + t + .02, -.85), e["pt"](hw + t + .02, .85), e["pt"](5, 0), rise + 2.24, rise + 2.6)
    ZN = "B"   # 地下の側の戸のまわり
    sbox(e, hw - .02, hw + .06, -hw, -.55, 0, HC, "col", (.72, .74, .76), 7); sbox(e, hw - .02, hw + .06, .55, hw, 0, HC, "col", (.72, .74, .76), 7); sbox(e, hw - .02, hw + .06, -.55, .55, 2.12, HC, "col", (.72, .74, .76), 7, True)
    si = sgn(k="guide", t="エレベーター  " + to, s="Elevator to street", bg="#f2c200", fg="#111111", ic="ev", w=1.8, h=.34); signq(si, e["pt"](hw + .08, -.9), e["pt"](hw + .08, .9), e["pt"](5, 0), 2.24, 2.58)
from collections import Counter
if os.environ.get('CNT'): print(Counter((q[7],q[0]) for q in Q))
# ---------- 壁の裏の下地 ----------
# 壁どうしの継ぎ目や角の細いすき間から、外の街や空が見えないように、床のまわりをひと回り外で囲む（光の絵は使わない）
from PIL import Image as _I, ImageDraw as _D
_S = 10; _x0, _z0 = min(min(p[0] for p in q[1]) for q in Q if q[7] == "B") - 2, min(min(p[2] for p in q[1]) for q in Q if q[7] == "B") - 2; _x1, _z1 = max(max(p[0] for p in q[1]) for q in Q if q[7] == "B") + 2, max(max(p[2] for p in q[1]) for q in Q if q[7] == "B") + 2
for s in st: _x0 = min(_x0, s["pt"](s["L"], 0)[0] - 3); _x1 = max(_x1, s["pt"](s["L"], 0)[0] + 3); _z0 = min(_z0, s["pt"](s["L"], 0)[1] - 3); _z1 = max(_z1, s["pt"](s["L"], 0)[1] + 3)
_W, _H = int((_x1 - _x0) * _S), int((_z1 - _z0) * _S); _a = _I.new("L", (_W, _H), 0); _b = _I.new("L", (_W, _H), 0); _da, _db = _D.Draw(_a), _D.Draw(_b); _px = lambda P: [((x - _x0) * _S, (z - _z0) * _S) for x, z in P]
for q in Q:
    if q[7] == "B" and all(-.02 < p[1] < .05 for p in q[1]): _da.polygon(_px([(p[0], p[2]) for p in q[1]]), fill=255)
HT = {}
for i, s in enumerate(st): h = s["w"] / 2; _db.polygon(_px([s["pt"](r, o) for r, o in ((-.3, -h), (s["L"], -h), (s["L"], h), (-.3, h))]), fill=i + 1); HT[i + 1] = s["rise"] - .5
for i, e in enumerate(evs): _db.polygon(_px([e["pt"](r, o) for r, o in ((-1.05, -1.05), (1.05, -1.05), (1.05, 1.05), (-1.05, 1.05))]), fill=100 + i); HT[100 + i] = e["rise"] - .5
_a = np.array(_a) > 0; _b = np.array(_b)
def _dl(m, n):
    for _ in range(n):
        o = m.copy()
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): o = np.maximum(o, np.roll(m, d, ax))
        m = o
    return m
_b = _dl(_b, 3); _m = _dl(_a, 3) | (_b > 0); ZN = "B"; _n0 = len(Q); SHC = (.60, .59, .565)
def _shell(ax):
    M = _m if ax == 0 else _m.T; B = _b if ax == 0 else _b.T; n = 0
    for j in range(M.shape[0] - 1):
        d = M[j].astype(int) - M[j + 1].astype(int); nz = np.nonzero(d)[0]
        if not len(nz): continue
        t = np.maximum(B[j], B[j + 1]).astype(int) * 4 + d + 1; i = 0; xs = np.nonzero(np.diff(np.concatenate([[99999], t, [99999]])))[0]
        for u, v in zip(xs[:-1], xs[1:]):
            if d[u] == 0: continue
            b = int(max(B[j][u], B[j + 1][u])); y1 = HT[b] if b else HC + .74; c = (j + 1) / _S; u_, v_ = u / _S, v / _S
            P, R = ((_x0 + u_, _z0 + c), (_x0 + v_, _z0 + c)) if ax == 0 else ((_x0 + c, _z0 + u_), (_x0 + c, _z0 + v_))
            V = [(P[0], -.13, P[1]), (R[0], -.13, R[1]), (R[0], y1, R[1]), (P[0], y1, P[1])]; nn = np.cross(np.subtract(V[1], V[0]), np.subtract(V[2], V[0])); k = -d[u]   # 表は床のある側
            if (nn[2] if ax == 0 else nn[0]) * k < 0: V = [V[1], V[0], V[3], V[2]]
            quad("glow", *V, col=SHC); n += 1
    return n
print("shell", _shell(0), _shell(1), len(Q) - _n0)
quad("glow", (_x0, -.12, _z1), (_x1, -.12, _z1), (_x1, -.12, _z0), (_x0, -.12, _z0), col=SHC)   # 床の下
for s in st:   # 階段の口の両わき: 壁の裏に細い板を立てて、継ぎ目のすき間をふさぐ
    h = s["w"] / 2; q = s["pt"](-.6, 0); y1 = HC + (.5 if inside(HALL, -q[1] / K, q[0] / K) else 0)
    for sg in (-1, 1):
        A, B = s["pt"](-.012, sg * (h + .002)), s["pt"](-.012, sg * (h + .075))
        for P_, R_ in ((A, B), (B, A)): quad("glow", (P_[0], -.05, P_[1]), (R_[0], -.05, R_[1]), (R_[0], y1, R_[1]), (P_[0], y1, P_[1]), col=tuple(min(.95, c * 1.15) for c in SHC))
# 出口 64 の右: 通路の壁の端で光の絵がぎざぎざになる所に、細い柱を立てて隠す
_s = next(s for s in st if s["n"] == "64"); _h = _s["w"] / 2
def _post(r0, r1, o0, o1, y1, a, b):
    P_ = [_s["pt"](r0, o0), _s["pt"](r0, o1), _s["pt"](r1, o1), _s["pt"](r1, o0)]
    for i_, c_ in ((0, a), (3, b)):   # 通路側の面、階段側の面
        A, B = P_[i_], P_[(i_ + 1) % 4]
        for F_, G_ in ((A, B), (B, A)): quad("glow", (F_[0], 0, F_[1]), (G_[0], 0, G_[1]), (G_[0], y1, G_[1]), (F_[0], y1, F_[1]), col=c_)
_post(-.24, -.02, _h + .002, _h + .13, HC, (.80, .785, .75), (.72, .705, .675))
# エスカレーターの下の店と通路: 段の裏が天井から出る所を、下がり天井の箱で囲う（光は、そこの天井の光の絵を借りる）
ZN = "B"
for n_, r_w, top_, key_ in (("37e", 5.90, 2.735, "s37c"), ("40e", 5.82, 2.735, "s40c"), ("N1e", 6.51, 3.32, "slat")):
    s = next(s for s in st if s["n"] == n_); y0 = (r_w - 1.4) * .577 - .35 - .05; r1 = 1.4 + (top_ + .37) / .577 + .1; hw = s["w"] / 2 + .12; print("soffit", n_, round(y0, 2), round(r1, 2))
    P_ = [s["pt"](r_w, -hw), s["pt"](r1, -hw), s["pt"](r1, hw), s["pt"](r_w, hw)]; g_ = CH[key_]; cl = lambda p: (min(max(p[0], g_[0] + .05), g_[2] - .05), min(max(p[1], g_[1] + .05), g_[3] - .05)); print([(round(a, 2), round(b, 2)) for a, b in P_], [round(v, 2) for v in g_[:4]])
    V = [(p[0], y0, p[1]) for p in P_]; V = V if up(V) < 0 else V[::-1]; quad("col", *V, uv=[(v[0], v[2]) for v in V], col=(.90, .90, .885), chart=key_)
    cx_, cz_ = sum(p[0] for p in P_) / 4, sum(p[1] for p in P_) / 4
    for A, B in ((P_[0], P_[1]), (P_[1], P_[2]), (P_[2], P_[3])):
        d = ((A[0] + B[0]) / 2 - cx_, (A[1] + B[1]) / 2 - cz_)
        if -(B[1] - A[1]) * d[0] + (B[0] - A[0]) * d[1] < 0: A, B = B, A
        quad("col", (A[0], y0, A[1]), (B[0], y0, B[1]), (B[0], top_, B[1]), (A[0], top_, A[1]), col=(.86, .86, .845), chart=key_)
    LOWC.append([min(p[0] for p in P_), min(p[1] for p in P_), max(p[0] for p in P_), max(p[1] for p in P_), y0])
# ---------- 看板の絵の場所割り ----------
AT = 4096; PXM = 150; cx = cy = rh = 0; uniq = {}
order = sorted(range(len(SIGNS)), key=lambda i: -SIGNS[i]["h"] if SIGNS[i]["k"] == "poster" else 0); rects = [None] * len(SIGNS)
for i in sorted(range(len(SIGNS)), key=lambda i: (-(SIGNS[i]["h"] > 1), -SIGNS[i]["h"], -SIGNS[i]["w"])):
    q = SIGNS[i]; key = json.dumps(q, sort_keys=True, ensure_ascii=False)
    if key in uniq: rects[i] = rects[uniq[key]]; continue
    uniq[key] = i; ph = 64 if q["h"] < .6 else 384; pw = min(AT - 4, int(ph * q["w"] / q["h"]))
    if cx + pw + 2 > AT: cx = 0; cy += rh + 2; rh = 0
    rects[i] = (cx, cy, pw, ph); cx += pw + 2; rh = max(rh, ph)
ATH = cy + rh; print("signs", len(SIGNS), "uniq", len(uniq), "atlas", ATH); assert ATH <= 2048
# ---------- 光の絵の場所割り ----------
def pack(items, W):
    items = sorted(items, key=lambda t: (-t[1], -t[0])); x = y = rh = 0; pos = {}
    for w, h, k in items:
        if x + w > W: x = 0; y += rh; rh = 0
        pos[k] = (x, y); x += w; rh = max(rh, h)
    return pos, y + rh
sub = lambda a, b: (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def crs(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def dot3(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def unit(a): l = math.sqrt(dot3(a, a)) or 1; return (a[0] / l, a[1] / l, a[2] / l)
def frame2(V):
    a, b, c, d = V; ex = sub(b, a)
    if dot3(ex, ex) < 1e-12: ex = sub(c, d)
    ex = unit(ex); e2 = sub(d, a); e2 = e2 if dot3(e2, e2) > 1e-12 else sub(c, b); n = unit(crs(ex, e2)); return a, ex, crs(n, ex)
SCALE = dict(B=1.0, A=1.0); out = {}; PAD = 1
for zn, W in (("B", 3072), ("A", 1024)):
    items = []; info = {}; ch = {}
    for i, q in enumerate(Q):
        if q[7] != zn or q[0] in ("glow", "sign", "glass"): continue
        if q[5]:
            g = CH[q[5]]; 
            if q[5] not in ch: w, h = int(math.ceil((g[2] - g[0]) * g[4] * SCALE[zn])) + 2 * PAD, int(math.ceil((g[3] - g[1]) * g[4] * SCALE[zn])) + 2 * PAD; ch[q[5]] = 1; items.append((w, h, q[5])); info[q[5]] = (w, h)
            continue
        a, ex, ey = frame2(q[1]); P = [(dot3(sub(p, a), ex), dot3(sub(p, a), ey)) for p in q[1]]; u0 = min(p[0] for p in P); v0 = min(p[1] for p in P); u1 = max(p[0] for p in P); v1 = max(p[1] for p in P); dn = q[4] * SCALE[zn]
        w = max(1, int(math.ceil((u1 - u0) * dn))); h = max(1, int(math.ceil((v1 - v0) * dn))); info[i] = (P, u0, v0, w / max(u1 - u0, 1e-6), h / max(v1 - v0, 1e-6)); items.append((w + 2 * PAD, h + 2 * PAD, i))
    pos, H = pack(items, W); H = int(math.ceil(H / 256) * 256); print("lm", zn, W, H, "charts", len(items)); out[zn] = (W, H, pos, info)
CL = []; SF = []
for zn in out:
    W, H, pos, info = out[zn]
    for k_, (x, y) in pos.items():
        v = info[k_]; w, h = v if isinstance(k_, str) else (0, 0)
        if not isinstance(k_, str): P_, u0, v0, sx, sy = v; w = int(round(sx * (max(p[0] for p in P_) - u0))) + 2 * PAD; h = int(round(sy * (max(p[1] for p in P_) - v0))) + 2 * PAD
        if w >= 8 and h >= 8: CL.append(("BA".index(zn), x, y, w, h)); SF.append(1 if k_ in SOFT else 2 if k_ in CEIL else 0)
np.save(OUTD + "/charts.npy", np.array(CL, np.int32)); np.save(OUTD + "/soft.npy", np.array(SF))
def lmuv(i, q, zn):
    W, H, pos, info = out[zn]
    if q[5]:
        g = CH[q[5]]; x, y = pos[q[5]]; w, h = info[q[5]]; sx = (w - 2 * PAD) / (g[2] - g[0]); sy = (h - 2 * PAD) / (g[3] - g[1]); return [((x + PAD + (p[0] - g[0]) * sx) / W, (y + PAD + (p[2] - g[1]) * sy) / H) for p in q[1]]
    P, u0, v0, sx, sy = info[i]; x, y = pos[i]; return [((x + PAD + (p[0] - u0) * sx) / W, (y + PAD + (p[1] - v0) * sy) / H) for p in P]
# 光の絵の直し（compose.py が使う）: 古い点字ブロックの下で暗くなった床と、裏表に重ねたので暗く焼けた献立の板
_W, _H, _pos, _info = out["B"]; _g = CH["floor"]; _x, _y = _pos["floor"]; _w, _h = _info["floor"]; _sx = (_w - 2 * PAD) / (_g[2] - _g[0]); _sy = (_h - 2 * PAD) / (_g[3] - _g[1])
_px = lambda p: (_x + PAD + (p[0] - _g[0]) * _sx, _y + PAD + (p[2] - _g[1]) * _sy)
json.dump(dict(strips=[[_px(p) for p in q[1]] for q in Q if id(q) in DROPQ], boards=[[*_pos[i], math.dist(q[1][0], q[1][1]) * q[4], math.dist(q[1][1], q[1][2]) * q[4]] for i, q in enumerate(Q) if q[7] == "B" and q[0] == "goods" and abs(q[1][0][1] - .75) < .01 and abs(q[1][2][1] - 1.75) < .01]), open(OUTD + "/patch.json", "w"))
# ---------- 書き出し ----------
# 階段の下り口をふさぐ通路の壁を切り抜く（図の外の壁がそのまま下り口になる東の出口など）。広告が重なる所は広告ごと外す。
# 面の割り付け（charts）は変えないので、焼き直しは要らない
def ro(s, p): dx, dz = p[0] - s["x"], p[2] - s["z"]; return dx * s["dx"] + dz * s["dz"], -dx * s["dz"] + dz * s["dx"]
def mouth_drop():
    o = []
    for q in Q:
        if q[0] != "sign" or q[7] != "B": continue
        for s in st:
            R = [ro(s, p) for p in q[1]]
            if max(abs(r) for r, _ in R) < .25 and max(abs(v) for _, v in R) < s["w"] / 2 + 3 and min(p[1] for p in q[1]) < 2 and max(v for _, v in R) > -s["w"] / 2 and min(v for _, v in R) < s["w"] / 2: o.append((s, min(v for _, v in R) - .1, max(v for _, v in R) + .1))
    return o
MDROP = mouth_drop(); mcut = [0, 0]
def snap(P):   # 階段の幅の中へ数ミリ出ている棚や柱を、階段の壁の裏へ引っこめる
    o = []
    for p in P:
        for s in st:
            r, v = ro(s, p); h = s["w"] / 2
            if .02 < r < 6.6 and h - .06 < abs(v) < h + .012: v2 = math.copysign(h + .012, v); x, z = s["pt"](r, v2); p = (x, p[1], z); break
        o.append(p)
    return o
def back(P, dy, e=.012):
    cx, cz = sum(p[0] for p in P) / len(P), sum(p[2] for p in P) / len(P); o = []
    for x, y, z in P: l = math.hypot(x - cx, z - cz) or 1; o.append((x + (x - cx) / l * e * 1.5, y + dy, z + (z - cz) / l * e * 1.5))
    return o
ESCUT = [(s, max(-s["w"] / 2 - .005, min(e["o"] for e in ESCS if e["st"] == s["n"]) - .69), min(s["w"] / 2 + .005, max(e["o"] for e in ESCS if e["st"] == s["n"]) + .69)) for s in st if any(e["st"] == s["n"] for e in ESCS)]
def halfcut(P, f):   # 多角形 P（(点, uv, lm) の列）の f >= 0 の側と、残り
    A, B = [], []
    for i, a in enumerate(P):
        b = P[(i + 1) % len(P)]; fa, fb = f(a[0]), f(b[0]); (A if fa >= 0 else B).append(a)
        if (fa >= 0) != (fb >= 0): t = fa / (fa - fb); m = tuple(tuple(x + (y - x) * t for x, y in zip(u, v)) for u, v in zip(a, b)); A.append(m); B.append(m)
    return A, B
def esccut(ps):   # エスカレーターの段の途中に突き出る天井の板を、段の下へ隠れる所まで切り取る
    for s, o0, o1 in ESCUT:
        out_ = []
        for V, uv, lm in ps:
            h = max(p[1] for p in V); r1 = 1.4 + (h + .31) / .577; R_ = [ro(s, p) for p in V]
            if min(r for r, _ in R_) > r1 or max(r for r, _ in R_) < 1 or min(v for _, v in R_) > o1 - .01 or max(v for _, v in R_) < o0 + .01: out_.append((V, uv, lm)); continue
            P = []
            for t in zip(V, uv, lm):
                if not P or math.dist(P[-1][0], t[0]) > 1e-6: P.append(t)
            if math.dist(P[0][0], P[-1][0]) < 1e-6: P.pop()
            for f in (lambda p: p[1] - (ro(s, p)[0] - 1.4) * .577 + .31, lambda p: ro(s, p)[0] - 1, lambda p: ro(s, p)[1] - o0, lambda p: o1 - ro(s, p)[1]):
                P, rest = halfcut(P, f)
                if len(rest) > 2:
                    for i in range(1, len(rest) - 1, 2): c = [rest[0], rest[i], rest[i + 1], rest[min(i + 2, len(rest) - 1)]]; out_.append(([t[0] for t in c], [t[1] for t in c], [t[2] for t in c]))
                if len(P) < 3: break
        ps = out_
    return ps
def pieces(q, uv, lm):
    if q[7] == "B" and q[0] in ("ceil", "slat", "col") and 2.6 < q[1][0][1] < 3.6 and max(p[1] for p in q[1]) - min(p[1] for p in q[1]) < .001: return esccut(pieces0(q, uv, lm))
    if q[7] == "B" and q[0] in ("wall", "col") and max(p[1] for p in q[1]) > 2.5:   # 段を横切る縦の板
        for s, o0, o1 in ESCUT:
            R_ = [ro(s, p) for p in q[1]]; a, b = min(r for r, _ in R_), max(r for r, _ in R_)
            if b - a < .05 and 1 < a < 9 and min(v for _, v in R_) < o1 - .1 and max(v for _, v in R_) > o0 + .1: print("vcut", s["n"], q[0], round(a, 2), [round(p[1], 2) for p in q[1]]); return esccut(pieces0(q, uv, lm))
    if q[7] == "B" and q[0] in ("wall", "col", "goods") and max(p[1] for p in q[1]) > 1.8:   # 口の角で、階段の側から見える壁の裏
        for s in st:
            R_ = [ro(s, p) for p in q[1]]; h = s["w"] / 2
            if max(abs(r) for r, _ in R_) < .25 and h - .08 < min(abs(v) for _, v in R_) < h - .001 and max(abs(v) for _, v in R_) - min(abs(v) for _, v in R_) > .02:
                ps = pieces0(q, uv, lm); return ps + [([V[i] for i in (1, 0, 3, 2)], [u[i] for i in (1, 0, 3, 2)], [l[i] for i in (1, 0, 3, 2)]) for V, u, l in ps]
    return pieces0(q, uv, lm)
def pieces0(q, uv, lm):
    if id(q) in DROPQ: return []
    if q[7] == "B" and q[0] in ("wall", "col", "goods", "wood", "floor") and max(p[1] for p in q[1]) > .1: q = q[:1] + (snap(q[1]),) + q[2:]
    if q[0] == "col" and q[7] in "AB" and not q[5] and max(p[1] for p in q[1]) - min(p[1] for p in q[1]) > 1.5 and math.dist(q[1][0], q[1][1]) < .35:   # 細い柱の面: 光の絵が 2 画素しか無く、影の縁がぎざぎざになるので、横の平均を使う
        m0, m1 = [tuple((a + b) / 2 for a, b in zip(lm[i], lm[j])) for i, j in ((0, 1), (3, 2))]; lm = [m0, m0, m1, m1]
    whole = [(q[1], uv, lm)]
    if q[7] == "B" and q[0] in ("ceil", "slat", "floor", "plaza", "wood") and max(p[1] for p in q[1]) - min(p[1] for p in q[1]) < .001: return whole + [(back(q[1], -.01 if q[1][0][1] < 1 else .01), uv, lm)]   # 天井と床の裏: 継ぎ目に黒い点が出ないように、少し大きい同じ面を重ねる
    if q[7] == "B" and q[0] == "goods" and abs(q[1][0][1] - .75) < .01 and abs(q[1][2][1] - 1.75) < .01: o = [1, 0, 3, 2]; return whole + [([q[1][i] for i in o], [uv[0]] * 4, [lm[i] for i in o])]   # 店先の献立の板: 店の中から見た裏
    if q[7] != "B" or q[0] not in ("wall", "col", "sign"): return whole
    for s in st:
        R = [ro(s, p) for p in q[1]]; h = s["w"] / 2
        if max(abs(r) for r, _ in R) > .25: continue
        a, b = min(v for _, v in R), max(v for _, v in R)
        if min(p[1] for p in q[1]) > HC - .01: continue   # 口の上
        if any(t is s and a >= o0 and b <= o1 and min(p[1] for p in q[1]) > .5 for t, o0, o1 in MDROP): mcut[1] += 1; return []
        if min(b, h) - max(a, -h) < .3 or b - a < .05 or max(r for r, _ in R) - min(r for r, _ in R) > .02: continue
        v0, v1 = R[0][1], R[1][1]   # 0-1 と 3-2 が横の辺
        if abs(v1 - v0) < .05: continue
        o = []; mcut[0] += 1
        for lo, hi in ((a, -h), (h, b)):
            if hi - lo < .01: continue
            t0, t1 = sorted(((lo - v0) / (v1 - v0), (hi - v0) / (v1 - v0))); mix = lambda A, B, t: tuple(x + (y - x) * t for x, y in zip(A, B))
            o.append(tuple([mix(L_[0], L_[1], t0), mix(L_[0], L_[1], t1), mix(L_[3], L_[2], t1), mix(L_[3], L_[2], t0)] for L_ in (q[1], uv, lm)))
        return o
    return whole
HX = "_"; meta = dict(top=[], mall=[], signs=[], lm={}); BLOBS = {"top": bytearray(), "mall": bytearray()}; bake = []
seen = set()
for i, q in enumerate(SIGNS):
    if rects[i] in seen: continue
    seen.add(rects[i]); meta["signs"].append({**{k: v for k, v in q.items() if k not in ("w", "h")}, "r": rects[i]})
cnt = 0
for zn in "BAX":
    blob = BLOBS["mall" if zn == "B" else "top"]
    for mi, m in enumerate(MATS):
        idx = [i for i, q in enumerate(Q) if q[7] == zn and q[0] == m]
        if not idx: continue
        VX_ = []; IX = []; vm = {}
        for i in idx:
            q = Q[i]; col = q[3]; uv = q[2]
            if m == "sign": x, y, w, h = rects[col]; uv = [((x + u * w) / AT, 1 - (y + h - v * h) / ATH) for u, v in uv]; col = (1, 1, 1)
            lm = lmuv(i, q, zn) if zn != "X" and m not in ("glow", "sign", "glass") else [(0, 0)] * 4
            if zn == "X": a, b, c, d = q[1]; n = unit(crs(sub(b, a), sub(c, a))); lm = [(n[0], n[2])] * 4; ny = n[1]
            c8 = tuple(max(0, min(255, int(round(c * 200)))) for c in col)   # 200 = 1.0（1.27 倍まで明るくできる）
            for qp, uv_, lm_ in pieces(q, uv, lm):
                ii = []
                for p, u, l in zip(qp, uv_, lm_):
                    k = (round(p[0], 4), round(p[1], 4), round(p[2], 4), round(u[0], 4), round(u[1], 4), round(l[0], 6), round(l[1], 6), c8)
                    if k not in vm: vm[k] = len(VX_); VX_.append((p, u, l, c8, (ny if zn == "X" else 0)))
                    ii.append(vm[k])
                for t in ((0, 1, 2), (0, 2, 3)):
                    a, b, c = (qp[j] for j in t); n_ = crs(sub(b, a), sub(c, a))
                    if dot3(n_, n_) > 1e-14: IX += [ii[j] for j in t]
        n = len(VX_); P = np.array([v[0] for v in VX_], np.float32); U = np.array([v[1] for v in VX_], np.float32); LM = np.array([v[2] for v in VX_], np.float32); C = np.array([v[3] for v in VX_], np.uint8)
        g = dict(z=zn, m=m, n=n, i=len(IX), o=len(blob)); lo, hi = P.min(0), P.max(0); st_ = float(max((hi - lo).max() / 65530, 1e-5)); g["p0"] = [round(float(v), 4) for v in lo]; g["ps"] = st_
        blob += np.round((P - lo) / st_).astype("<u2").tobytes(); blob += b"\0" * (-len(blob) % 4); blob += U.astype("<f4").tobytes()
        if zn == "X": NN = np.stack([LM[:, 0], np.array([v[4] for v in VX_]), LM[:, 1]], 1); blob += np.round(NN * 127).astype("i1").tobytes()
        else: blob += np.round(np.clip(LM, 0, 1) * 65535).astype("<u2").tobytes()
        blob += b"\0" * (-len(blob) % 4); blob += C.tobytes(); blob += b"\0" * (-len(blob) % 4)
        IA = np.array(IX); g["w"] = 4 if n > 65535 else 2; blob += IA.astype("<u4" if g["w"] == 4 else "<u2").tobytes(); blob += b"\0" * (-len(blob) % 4); meta["mall" if zn == "B" else "top"].append(g); cnt += len(IX) // 3
        if m not in ("glass",):   # 焼き込み用
            em = np.array([Q[i][6] for i in idx], np.float32); alb = ALB.get(m)
            bake.append((zn, m, idx))
print("BOXR", BOXR); print("tris", cnt, "mouth", mcut)
# 焼き込み用の元データ（面ごと）
bv, buv, bcol, bem, bzn, bmt = [], [], [], [], [], []
for zn, m, idx in bake:
    for i in idx:
        q = Q[i]
        for qp, _u, lm_ in pieces(q, [(0, 0)] * 4, lmuv(i, q, zn) if zn != "X" and m not in ("glow", "sign") else [(0, 0)] * 4):
            bv.append(qp); buv.append(lm_); bmt.append(m); a = ALB.get(m, (1, 1, 1)); c = q[3] if m != "sign" else (.6, .6, .6); bcol.append([min(.92, a[j] * c[j]) ** (2.2) for j in range(3)]); bem.append(q[6] if m in ("glow", "sign") else 0); bzn.append({"B": 0, "A": 1, "X": 2}[zn] + (10 if m in ("glow", "sign") else 0))
np.save(OUTD + "/mt.npy", np.array(bmt)); np.savez_compressed(OUTD + "/bake.npz", v=np.array(bv, np.float32), uv=np.array(buv, np.float32), col=np.array(bcol, np.float32), em=np.array(bem, np.float32), zn=np.array(bzn, np.int32))
meta["atlas"] = [AT, ATH]; meta["lm"] = {z: out[z][:2] for z in "BA"}
# ---------- 当たり: 0.12m の升 ----------
CS = .12; pts = [L2(p) for p in OUT]; gx0 = min(p[0] for p in pts) - .3; gz0 = min(p[1] for p in pts) - .3; gw = int((max(p[0] for p in pts) + .3 - gx0) / CS) + 1; gh = int((max(p[1] for p in pts) + .3 - gz0) / CS) + 1; GR = np.zeros((gh, gw), np.uint8)
XX, ZZ = np.meshgrid(gx0 + (np.arange(gw) + .5) * CS, gz0 + (np.arange(gh) + .5) * CS)
def pmask(P):
    M = np.zeros(XX.shape, bool); L = [L2(p) for p in P]; i0 = max(0, int((min(p[0] for p in L) - gx0) / CS) - 1); i1 = int((max(p[0] for p in L) - gx0) / CS) + 2; j0 = max(0, int((min(p[1] for p in L) - gz0) / CS) - 1); j1 = int((max(p[1] for p in L) - gz0) / CS) + 2
    yy, xx = XX[j0:j1, i0:i1] / K, -ZZ[j0:j1, i0:i1] / K; m = np.zeros(xx.shape, bool)
    for (x0, y0), (x1, y1) in edges(P): m ^= ((y0 > yy) != (y1 > yy)) & (xx < (x1 - x0) * (yy - y0) / ((y1 - y0) or 1e-9) + x0)
    M[j0:j1, i0:i1] = m; return M
base = pmask(OUT)
for v in VP + FOOT: base &= ~pmask(v)
GR[base] = 1
def clr(c, d, l, w, val=0):
    R_ = math.hypot(l, w) / 2 + .2; i0 = max(0, int((c[0] - R_ - gx0) / CS)); i1 = int((c[0] + R_ - gx0) / CS) + 1; j0 = max(0, int((c[1] - R_ - gz0) / CS)); j1 = int((c[1] + R_ - gz0) / CS) + 1
    X_, Z_ = XX[j0:j1, i0:i1] - c[0], ZZ[j0:j1, i0:i1] - c[1]; GR[j0:j1, i0:i1][(abs(X_ * d[0] + Z_ * d[1]) <= l / 2) & (abs(-X_ * d[1] + Z_ * d[0]) <= w / 2)] = val
for c, d, l, w in BL: clr(c, d, l + .02, w + .02, 2)
for c, d, l, w in FULL: clr(c, d, l + .02, w + .02, 0)   # 天井まである柱
GR[~base] = 0
for A, B in WALLS: L_ = math.dist(A, B); clr(((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), ((B[0] - A[0]) / L_, (B[1] - A[1]) / L_), L_, .13)
for e in evs: clr(e["pt"](0, 0), (e["dx"], e["dz"]), 2.2, 2.2)
# 階段の口から入れるか、店に入れるかを確かめる
from collections import deque
er = 2; ok = GR == 1
E_ = ok.copy()
for a in range(-er, er + 1):
    for b in range(-er, er + 1): E_ &= np.roll(np.roll(ok, a, 0), b, 1)
def cell(X, Z): return int((Z - gz0) / CS), int((X - gx0) / CS)
s0 = cell(*L2((900, 264))); seenm = np.zeros_like(E_); dq = deque([s0]); seenm[s0] = True
while dq:
    r, c = dq.popleft()
    for dr_, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        q = (r + dr_, c + dc)
        if 0 <= q[0] < gh and 0 <= q[1] < gw and E_[q] and not seenm[q]: seenm[q] = True; dq.append(q)
for s in st:
    c = cell(*s["pt"](-.5, (s["so"][0] + s["so"][1]) / 2)); print("stair", s["n"], "L", round(s["L"], 2), "RO", s["RO"], "rise", round(s["rise"], 2), "reach", bool(seenm[max(0, c[0] - 2):c[0] + 3, max(0, c[1] - 2):c[1] + 3].any()))
bad = []
for num, nm, kind, colh, P in SHOPS:
    M = pmask(P); a = (E_ & M).sum(); b = (seenm & M).sum()
    if b < .35 * max(1, M.sum()) * .5 or b < .8 * a: bad.append((num, int(M.sum()), int(a), int(b)))
print("shops not well reachable", bad)
rl = bytearray(); flatg = GR.reshape(-1); b_e = np.concatenate([[0], np.flatnonzero(np.diff(flatg.astype(np.int16))) + 1, [len(flatg)]])   # (値, 長さ) の並び
for i0, i1 in zip(b_e, b_e[1:]):
    rl.append(int(flatg[i0])); v = int(i1 - i0)
    while v >= 128: rl.append(128 | (v & 127)); v >>= 7
    rl.append(v)
blob = BLOBS["mall"]; meta["grid"] = dict(x0=round(gx0, 3), z0=round(gz0, 3), cs=CS, w=gw, h=gh, o=len(blob), n=len(rl)); blob += rl
D_st = [dict(n=s["n"], x=round(s["x"], 3), z=round(s["z"], 3), dx=round(s["dx"], 5), dz=round(s["dz"], 5), w=s["w"], L=round(s["L"], 3), RO=s["RO"], rise=round(s["rise"], 3), r1=s["r1"], so=[round(v, 3) for v in s["so"]], esc=[{k: v for k, v in e.items() if k != "st"} for e in ESCS if e["st"] == s["n"]], to=s["to"]) for s in st]
D_ev = [dict(n=e["n"], x=round(e["x"], 3), z=round(e["z"], 3), dx=e["dx"], dz=e["dz"], rise=round(e["rise"], 3), to=e["to"]) for e in evs]
D_hall = [[round(v, 2) for v in L2(p)] for p in HALL]
meta["lanes"] = [[round(v, 2) for p in l for v in L2(p)] for l in LANES]
meta["fr"] = [[round(v, 2) for v in (*f[0], *f[1])] for F_ in FRONTS.values() for f in F_]   # 店先の帯（後ろからの視点が中に入らないように）
meta["lo"] = [[round(v, 2) for v in q] for q in LOWC]
meta["shops"] = [dict(n=num, t=nm, k=kind, c=[round(v, 2) for v in L2((sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)))], f=[[round(v, 2) for v in ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, nn[0], nn[1])] for A, B, nn, *_ in FRONTS.get(num, [])], r=[round(v, 2) for v in FRONTS[num][0][3]] if num in FRONTS and len(FRONTS[num][0]) > 3 else None) for num, nm, kind, colh, P in SHOPS]
D_ov = [round(ox, 2), round(oz, 2), round(RX_, 2), round(RZ_, 2)]
import zlib
pts += [p for q in st for p in (q["pt"](q["L"] + 1, 2.8), q["pt"](q["L"] + 1, -2.8))]
D_ = dict(T=[TX, FY, TZ], V=[VX, VZ], HC=HC, bb=[round(min(p[0] for p in pts) - 1, 2), round(min(p[1] for p in pts) - 1, 2), round(max(p[0] for p in pts) + 1, 2), round(max(p[1] for p in pts) + 1, 2)], ov=D_ov, hall=D_hall, st=D_st, ev=D_ev, acts=ACTS)
for k, b in BLOBS.items(): z = zlib.compress(bytes(b), 9); open(OUTD + "/" + k + ".bin", "wb").write(z); print(k, len(b), "->", len(z))
meta["lms"] = [2.0, 1.0]; json.dump(meta, open(OUTD + "/chika.json", "w"), ensure_ascii=False, separators=(",", ":")); json.dump(D_, open(OUTD + "/D.json", "w"), ensure_ascii=False, separators=(",", ":")); np.save(OUTD + "/grid.npy", GR); print("json", os.path.getsize(OUTD + "/chika.json"), "D", os.path.getsize(OUTD + "/D.json"))
