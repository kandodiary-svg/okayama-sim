"""v174: 橋（BridgeKit の車道の橋）の床版の縁の外 0.5〜4m の、地上の路面が、路面の合わせ込み（conform.bin）の古い段で床版の高さへ
持ち上げられ、縁から地面までの壁（EdgeWall）と合わせて箱・板に見えていた（b78 南端 (-3664,1298)、b22・b92 の橋の下）。

対象: 床版の縁の外 0.5〜4m の 1m 升の conform の段のうち、高さが床版の縦断 ±1.2m で、2m 以内にその高さ（±1m）の車線・交差点の線が無く、
      その升に、段より 0.8〜3.2m 低い（持ち上げられる）生の道路・標示の頂点がある物。段の高さ ±0.8m の頂点もある升（混在）は残す。
直し方: その段の重み W を 0 にする（頂点は元の PLATEAU の高さのまま）。
使い方: python3 conform_bkside.py <data_dir> [apply]   （apply なしは数えるだけ。2 回目は 0 件）
"""
import sys, os, json, zlib, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from scipy.spatial import cKDTree
DATA = sys.argv[1]
B = json.load(open(DATA + '/bridges.json'))['b']
cp = DATA + '/conform.bin'; raw = zlib.decompress(open(cp, 'rb').read()); n, m = struct.unpack('<ii', raw[:8]); o = 8
keys = np.frombuffer(raw, '<i4', n, o).copy(); o += 4*n
lv = np.frombuffer(raw, '<i2', m, o).copy(); o += 2*m
dl = np.frombuffer(raw, '<i2', m, o).copy(); o += 2*m
cnt = np.frombuffer(raw, 'u1', n, o).copy(); o += n
wv = np.frombuffer(raw, 'u1', m, o).copy(); off = np.r_[0, np.cumsum(cnt.astype(np.int64))]
kz = keys.astype(np.int64)//32768 - 16384; kx = keys.astype(np.int64) % 32768 - 16384
cx = kx + 0.5; cz = kz + 0.5
T = load(DATA)
AP = np.vstack([e['p'] for LL in (T['lanes'], T['conns']) for e in LL])
kd = cKDTree(AP[:, [0, 2]])
ckd = cKDTree(np.c_[cx, cz])
hits = []
for bi, b in enumerate(B):
    if not isinstance(b, dict) or not b.get('p') or b.get('kind') != 'road': continue
    P = np.asarray(b['p'], float).reshape(-1, 3); WL = np.asarray(b['wl'])/100; WR = np.asarray(b['wr'])/100
    for i in range(len(P)-1):
        a, c = P[i], P[i+1]; v = c[[0, 2]] - a[[0, 2]]; L = np.hypot(*v)
        if L < 1e-6: continue
        mid = (a[[0, 2]] + c[[0, 2]])/2; w = max(WL[i], WR[i], WL[i+1], WR[i+1]) + 4
        for k in ckd.query_ball_point(mid, L/2 + w):
            px, pz = cx[k]-a[0], cz[k]-a[2]; t = (px*v[0]+pz*v[1])/L**2
            if t < 0 or t > 1: continue
            d = (px*(-v[1]) + pz*v[0])/L; wl = WL[i]+(WL[i+1]-WL[i])*t; wr = WR[i]+(WR[i+1]-WR[i])*t; y = a[1]+(c[1]-a[1])*t
            out = d - wl if d > 0 else -d - wr
            if out < 0.5 or out > 4: continue
            for e in range(off[k], off[k+1]):
                if wv[e] == 0: continue
                L_ = lv[e]/100
                if abs(L_ - y) > 1.2: continue
                # any lane near at this height?
                near = kd.query_ball_point([cx[k], cz[k]], 2.0)
                if any(abs(AP[j, 1] - L_) < 1.0 for j in near): continue
                hits.append((bi, k, e, round(cx[k], 1), round(cz[k], 1), L_, round(y, 2), round(out, 1)))
hs = {}
for h in hits: hs.setdefault(h[2], h)
print(len(hs))
from collections import Counter
print(Counter(h[0] for h in hs.values()).most_common(40))
if False:
    for e in hs: wv[e] = 0
    open(cp, 'wb').write(zlib.compress(struct.pack('<ii', n, m) + keys.astype('<i4').tobytes() + lv.astype('<i2').tobytes() + dl.astype('<i2').tobytes() + cnt.astype('u1').tobytes() + wv.astype('u1').tobytes(), 9))
    print('applied')
# --- stage 2: keep only entries that lift a raw at-grade road vertex by > 0.8 m
from lane_to_surface import raw_tris
from collections import defaultdict
byb = defaultdict(list)
for e, h in hs.items(): byb[h[0]].append((e, h))
sel = {}
for bi, L in byb.items():
    xs = [h[3] for _, h in L]; zs = [h[4] for _, h in L]
    RT, _ = raw_tris(DATA, (min(xs)-2, min(zs)-2, max(xs)+2, max(zs)+2), layers=('road', 'mark'))
    cell = defaultdict(list)
    for lay, key, k, killed, Pt in RT:
        if killed: continue
        for p in Pt: cell[(int(np.floor(p[0])), int(np.floor(p[2])))].append(p[1])
    for e, h in L:
        ys = cell.get((int(np.floor(h[3])), int(np.floor(h[4]))), [])
        L_ = h[5]
        lo = [y for y in ys if L_ - 3.2 <= y <= L_ - 0.8]
        hi_ = [y for y in ys if abs(y - L_) < 0.8]
        if lo: sel[e] = h + (len(hi_),)
print('stage2', len(sel), 'mixed', sum(1 for h in sel.values() if h[-1] > 0)); print(Counter(h[0] for h in sel.values()).most_common(40))
if len(sys.argv) > 2 and sys.argv[2] == 'apply':
    for e in sel:
        if sel[e][-1] == 0: wv[e] = 0
    open(cp, 'wb').write(zlib.compress(struct.pack('<ii', n, m) + keys.astype('<i4').tobytes() + lv.astype('<i2').tobytes() + dl.astype('<i2').tobytes() + cnt.astype('u1').tobytes() + wv.astype('u1').tobytes(), 9))
    print('applied2')
