# build.py から読む。中心部（LOD2 = 屋根の形のある建物）の神社と、つながった 1 棟になっている宗忠神社。
# 多角形は航空写真の上で 1 棟ずつ囲んだ範囲 [(x, z)…]。平面形はその中の屋根の三角形から取る
SW = (-.5, .866)
def poly_in(Q, x, z):
    c = np.zeros(x.shape, bool); j = len(Q) - 1
    for i in range(len(Q)):
        (ax, az), (bx, bz) = Q[i], Q[j]
        if az != bz: c ^= ((az > z) != (bz > z)) & (x < (bx - ax) * (z - az) / (bz - az) + ax)
        j = i
    return c
bx = lambda x0, z0, x1, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def c2(name, Q, k, face, fact=None, sep=False, grow=0):
    T = []
    for c, t in RT:
        if c['mat'] not in ('ortho', 'kawara', 'wafu') or abs(c['origin'][0] - Q[0][0]) > 900 or abs(c['origin'][2] - Q[0][1]) > 900: continue
        m = t.mean(1); e = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); k_ = poly_in(Q, m[:, 0], m[:, 2]) & (np.abs(e[:, 1]) > 1e-3); T.append(t[k_])
    T = np.concatenate(T); th, u0, v0, m = rastri(T); p = T.reshape(-1, 3); c = (p.min(0) + p.max(0)) / 2; y = ht(c[0], c[2]); b = dict(th=th, u0=u0, v0=v0, m=m, lo=p.min(0), hi=p.max(0), nm=name, proc=True); top = float(p[:, 1].max()); b['lo'][1] = y; b['hi'][1] = max(y + 2.2, top - 1.0); BL.append(b); i = len(BL) - 1
    if fact: FACT[i] = fact
    CHIGI.setdefault(i, 0); v = DV[face] if isinstance(face, str) else face; f = max(dirs(b), key=lambda q: q[0] * v[0] + q[1] * v[1]); r_ = emit(i, k, f, 'j', sep); ROLE[i] = k; STAT['j:' + k + '(LOD2)'] += 1; print(name, k, [round(float(v), 1) for v in (c[0], c[2], y, top)], 'th', round(math.degrees(th)), m.shape, r_ and (r_['k'], round(r_['w'], 1), round(r_['h'], 1))); b['hi'][1] = top; return r_
r_ = c2('岡山神社', [(1073.1, -259.3), (1085.6, -252.6), (1084.4, -245.1), (1076.3, -232), (1071.9, -232), (1062.5, -236.4), (1060.4, -241.4), (1069.4, -256.4)], 'hall', SW, sep=True); sf('岡山神社', r_)
c2('岡山神社', [(1080.6, -271.6), (1092.4, -264.8), (1085.2, -252.6), (1073.1, -259.3)], 'honden', SW)
c2('岡山神社', [(1050.6, -215), (1059.2, -210.3), (1056.2, -204.4), (1047.4, -209.8)], 'gate', SW)
for q in (bx(1070, -280, 1076, -273.6), bx(1080.6, -288, 1088.4, -279.4), bx(1088.4, -284.7, 1094.2, -279), bx(1091.2, -289.4, 1095, -284.7)): c2('岡山神社', q, 'hokora', SW)
sf('甚九郎稲荷神社', c2('甚九郎稲荷神社', bx(932.6, -128, 940.4, -118.8), 'hall', 'S')); c2('甚九郎稲荷神社', bx(941.4, -121.8, 945, -117.6), 'hokora', 'S')
sf('榎本神社', c2('榎本神社', bx(1020.9, -575.4, 1029, -567.2), 'hall', 'E', sep=True)); c2('榎本神社', bx(1016.4, -575, 1020.9, -569), 'honden', 'E')
sf('子守神社', c2('子守神社', bx(467.6, -151.6, 476.4, -141.4), 'hall', 'S', dict(ty='i'), sep=True))
sf('道通神社', c2('道通神社', bx(58.8, -373.6, 65, -368.4), 'hall', 'S', sep=True)); c2('', bx(270.4, 1168.2, 273.8, 1171.6), 'hokora', 'E')
# 宗忠神社（大元）: PLATEAU では参集殿から拝殿まで 1 つの多角形。航空写真で棟ごとに分けた。棟の高さは推定
KILL.append(1446); cu = dict(m='c'); r_ = rect('宗忠神社', (-1654.9, 2214.9, -1630.6, 2237.1), 'hall', 'E', 6.6, ty='i', m='c', sep=True); sf('宗忠神社', r_)
for q in ((-1677, 2150, -1646, 2165.6, 3.6), (-1676, 2166, -1638, 2180, 5.4), (-1676, 2180, -1646, 2189.4, 3.4), (-1657, 2190, -1644, 2203, 3.2), (-1637.3, 2200.2, -1626.1, 2209.4, 3.6), (-1641, 2243, -1626.6, 2252, 3.6)): rect('宗忠神社', q[:4], 'house', 'E', q[4], m='c' if q[0] > -1650 else 'k')
