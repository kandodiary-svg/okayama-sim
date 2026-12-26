"""python3 foot.py x0 z0 x1 z1 番号[,番号…] [yaw] : site.py の番号の棟の外形を、原点（まとめた外形の中心）と向き yaw の局所座標で出す"""
import sys, math, os; from city import *
def ring(b):
    E = {}
    for a, e, y in b['seg']:
        k, l = tuple(np.round(a, 1)), tuple(np.round(e, 1)); E.setdefault(k, set()).add(l); E.setdefault(l, set()).add(k)
    out = []; used = set()
    for s in E:
        if s in used: continue
        r = [s]; used.add(s); c = s
        while True:
            n = [q for q in E[c] if q not in used]
            if not n: break
            c = min(n, key=lambda q: math.dist(q, c)); used.add(c); r.append(c)
        if len(r) > 2: out.append(simp(r))
    return sorted(out, key=lambda r: -abs(ar(r)))
def ar(r): return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2
def simp(r):
    ch = True
    while ch and len(r) > 3:
        ch = False
        for i in range(len(r)):
            a, b, c = r[i - 1], r[i], r[(i + 1) % len(r)]; L = math.dist(a, c)
            if L < .01 or abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < .15: r = r[:i] + r[i + 1:]; ch = True; break
    return r
def yaw_of(b):
    s = 0
    for a, e, y in b['seg']: d = e - a; s += np.hypot(*d) * np.exp(4j * math.atan2(d[1], d[0]))
    return -math.degrees(np.angle(s) / 4)     # 局所 x 軸 = 世界 (cos yaw, -sin yaw)
if __name__ == '__main__':
    box = list(map(float, sys.argv[1:5])); ids = list(map(int, sys.argv[5].split(','))); B, RT = buildings(*box); S = [B[i] for i in ids]
    yaw = float(sys.argv[6]) if len(sys.argv) > 6 else yaw_of(S[0]); p = np.concatenate([b['T'].reshape(-1, 3) for b in S]); c = (p.min(0) + p.max(0)) / 2
    if os.environ.get('ORG'): c[0], c[2] = map(float, os.environ['ORG'].split(','))
    r = math.radians(yaw); C, N = math.cos(r), math.sin(r)
    print('原点 %.1f, %.1f  yaw %.1f' % (c[0], c[2], yaw)); M = RT.mean(1)
    for i, b in zip(ids, S):
        print('#%d %s 高さ %.1f〜%.1f' % (i, b['mat'], b['lo'][1], b['hi'][1]))
        for q in ring(b)[:3]:
            print('  外形', ' '.join('%.1f,%.1f' % ((x - c[0]) * C - (z - c[2]) * N, (x - c[0]) * N + (z - c[2]) * C) for x, z in q))
            k = inpoly(q, M[:, 0], M[:, 2]); h = RT[k]; ys = {}
            for t in h: a = abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2])) / 2; ys[round(float(t[:, 1].mean()) - b['lo'][1])] = ys.get(round(float(t[:, 1].mean()) - b['lo'][1]), 0) + a
            print('  屋根の高さ（地面から m: 広さ m2）', {k: round(v) for k, v in sorted(ys.items(), key=lambda q: -q[1])[:8]})
