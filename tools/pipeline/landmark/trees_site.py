"""特徴的な建物の敷地（公園・大学・病院・役所など）の木を、航空写真の樹冠から数えて data/trees.json に足す。何度流してもよい（前に足した分 = 区分 8 を消してから足す）
   python3 trees_site.py [--png 図の置き場所]
   写真は場所と大きさを読むだけで、絵としては使わない。1 本 = trees_rt.py と同じ並び。樹種 99 = イチョウ（岡大の並木）"""
import sys, json, os; from city import *; from PIL import ImageDraw
s = SC['drive']; _n = s['nx'] * s['nz']; _f = open(R + 'geo_drive.txt', 'rb').read(); K = np.frombuffer(zlib.decompress(base64.b64decode(_f)), np.uint8)[2 * _n:3 * _n].reshape(s['nz'], s['nx'])   # 走行格子の種類（1 車道・9 建物）
HOLES = [q for t in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sites.json'))) for q in t['kill']] + [[[-516,-1708],[-492,-1708],[-492,-1672],[-516,-1672]],[[-226,-1420],[-215,-1500],[-175,-1530],[-132,-1500],[-150,-1420],[-190,-1404]]]   # 新しい建物の中と池（木を置かない）
AREAS = {   # 名前: [外形, 間隔 m, 最大の本数]
  'sogo': [[[-622,-1788],[96,-1788],[116,-1560],[124,-1300],[60,-1290],[-60,-1225],[-130,-1160],[-325,-1160],[-325,-1308],[-622,-1308]], 9.0, 950],
  'okaS': [[[-480,-2436],[330,-2436],[330,-2178],[-4,-2178],[-4,-2090],[-480,-2090]], 8.0, 420],
  'okaN': [[[-240,-2790],[620,-2790],[620,-2448],[-240,-2448]], 8.0, 420],
  'hos':  [[[-140,1440],[330,1440],[330,1900],[-140,1900]], 7.5, 260],
  'jrc':  [[[150,3230],[420,3230],[420,3480],[150,3480]], 7.5, 120],
  'shu':  [[[1330,-1345],[1560,-1345],[1660,-1335],[1660,-1180],[1330,-1180]], 7.5, 140],
  'kencho': [[[1305,330],[1420,330],[1420,485],[1340,532],[1305,532]], 8.0, 160],
  'nd':   [[[-430,-880],[-190,-880],[-190,-680],[-430,-680]], 7.5, 80],
}
ARG = sys.argv; png = ARG[ARG.index('--png') + 1] if '--png' in ARG else None
S = 2.0   # 1 m = 2 画素
def boxf(M, r):   # 一辺 2r+1 の平均
    P = np.pad(M.astype(np.float32), r + 1, mode='constant').cumsum(0).cumsum(1); n = 2 * r + 1
    return ((P[n:, n:] - P[:-n, n:] - P[n:, :-n] + P[:-n, :-n]) / (n * n))[:M.shape[0], :M.shape[1]]
P0 = os.path.join(R, 'trees.json'); J = json.load(open(P0))
for k in J['tiles']: J['tiles'][k] = [t for t in J['tiles'][k] if t[7] != 8]
OLD = np.array([(t[0] / 10, t[1] / 10) for L in J['tiles'].values() for t in L]); T_ = SC['tiles']
def tile(x, z):
    for k, t in T_.items():
        if t['x0'] <= x < t['x0'] + t['size'] and t['z0'] <= z < t['z0'] + t['size']: return k
STOP = np.array([(q[3], q[4]) for q in json.load(open(os.path.join(R, 'bus_stops.json')))['stops']])
tot = 0
for name, (poly, gap, cap) in AREAS.items():
    A = np.array(poly, float); x0, z0 = A.min(0); x1, z1 = A.max(0); im = ortho(x0, z0, x1, z1, S); I = np.asarray(im).astype(np.float32); r, g, b = I[..., 0], I[..., 1], I[..., 2]; H, W = r.shape
    lum = (r + g + b) / 3; ZZ, XX = np.mgrid[0:H, 0:W]; X = x0 + (XX + .5) / S; Z = z0 + (ZZ + .5) / S
    gray = lum; sd = np.sqrt(np.maximum(0, boxf(gray * gray, 3) - boxf(gray, 3) ** 2))
    M = ((g > r * 1.04) & (g > b * 1.10) & (lum < 92) & (sd > 5)) | ((r > b * 1.32) & (g > b * 1.18) & (lum < 112) & (sd > 13))   # 夏の緑 / 冬に撮った所のくすんだ緑
    M &= inpoly(poly, X, Z)
    ho = np.zeros((H, W), bool)
    for q in HOLES: ho |= inpoly(q, X, Z)
    M &= ~ho
    road = np.zeros((H, W), bool); ii = ((X - s["x0"]) // s["step"]).astype(int); jj = ((Z - s["z0"]) // s["step"]).astype(int); ok = (ii >= 0) & (jj >= 0) & (ii < s["nx"]) & (jj < s["nz"]); road[ok] = np.isin(K[jj[ok], ii[ok]], (1, 9)); near = road
    F = {rr: boxf(M, int(rr * S * 0.8)) for rr in (1.6, 2.4, 3.2, 4.2, 5.2)}; rad = np.zeros((H, W), np.float32)
    for rr, f in F.items(): rad[(f > 0.80)] = rr
    rad[near | ho | ~inpoly(poly, X, Z)] = 0; sm = F[2.4] + rad; yy, xx = np.nonzero(rad > 0); o = np.argsort(-sm[yy, xx], kind='stable'); used = np.zeros((H, W), bool); out = []
    for i in o:
        y, x = yy[i], xx[i]
        if used[y, x]: continue
        rr = float(rad[y, x]); wx, wz = x0 + (x + .5) / S, z0 + (y + .5) / S
        if len(OLD) and np.min(np.hypot(OLD[:, 0] - wx, OLD[:, 1] - wz)) < 5: used[y, x] = 1; continue
        d = int(max(gap * 0.62, min(gap, rr * 1.7)) * S); ya, yb, xa, xb = max(0, y - d), min(H, y + d + 1), max(0, x - d), min(W, x + d + 1); q = (np.mgrid[ya:yb, xa:xb]); used[ya:yb, xa:xb] |= (q[0] - y) ** 2 + (q[1] - x) ** 2 < d * d
        if len(STOP) and np.min(np.hypot(STOP[:, 0] - wx, STOP[:, 1] - wz)) < 2.4: used[y, x] = 1; continue   # バス停の標柱のそば
        out.append((wx, wz, rr)); 
        if len(out) >= cap: break
    if name == 'okaS':   # イチョウ並木（南北の通りの西、東西の道の両側。2 列、約 8 m おき）
        zn, zs = (lambda x: -2216.5 - (x + 330) * 0.0278), (lambda x: -2208.5 - (x + 330) * 0.0148)
        out = [t for t in out if not (-470 < t[0] < -44 and zn(t[0]) - 6 < t[1] < zs(t[0]) + 6)]
        for f in (zn, zs):
            for x in np.arange(-464, -48, 7.6):
                i, j = int((x - s["x0"]) // s["step"]), int((f(x) - s["z0"]) // s["step"])
                if K[j, i] not in (1, 9): out.append((float(x), float(f(x)), -2.7))
    n = 0; h_ = lambda a, c: (np.sin(a * 12.9 + c * 78.2) * 43758.5) % 1
    for wx, wz, rr in out:
        k = tile(wx, wz)
        if k is None: continue
        g99 = rr < 0; rr = abs(rr); h = (13 if g99 else 4.2 + rr * 1.75) * (0.88 + 0.24 * h_(wx, wz)); J['tiles'].setdefault(k, []).append([round(wx * 10), round(wz * 10), -99999, round(h * 10), round(rr * 2 * 1.12 * 10), 0, 99 if g99 else 0, 8]); n += 1
    tot += n; print(name, n, 'その区域の樹冠 %.1f%%' % (100 * M.mean()))
    if png:
        d = ImageDraw.Draw(im)
        for wx, wz, rr in out: a = abs(rr) * S; c = ((wx - x0) * S, (wz - z0) * S); d.ellipse([c[0] - a, c[1] - a, c[0] + a, c[1] + a], outline=(255, 220, 0) if rr < 0 else (255, 0, 0))
        im.thumbnail((1500, 1500)); im.save(f'{png}/tr_{name}.png')
json.dump(J, open(P0, 'w'), separators=(',', ':')); print('足した木', tot, os.path.getsize(P0))
