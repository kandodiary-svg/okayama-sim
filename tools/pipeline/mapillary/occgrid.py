"""v144: 建物以外で壁を隠すもの（木・高架・橋・アーケード・線路の高架）を 1m の格子に: 各マスの高さの下端・上端。
使い方: python3 occgrid.py OUT.npz   （data/ から読む。範囲は岡山駅から 5.4km の正方形）"""
import os, sys, json, zlib, base64, numpy as np
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); D = os.path.join(REPO, 'data')
S = json.load(open(os.path.join(D, 'scene.json')))
X0, Z0, N = -181 - 5400, -87 - 5400, 10800
LO = np.full((N, N), 32000, np.float16); HI = np.full((N, N), -32000, np.float16)
LAY = {'bridge', 'skirt', 'arcade', 'veg', 'track', 'tunnel'}
bufs = {}; nt = 0
for c in sorted(S['chunks'], key=lambda c: c['file']):
    if c['layer'] not in LAY: continue
    f = c['file']
    if f not in bufs:
        bufs.clear(); bufs[f] = zlib.decompress(base64.b64decode(open(os.path.join(D, S['files'][f]['file']), 'rb').read().strip()))
    q = np.frombuffer(bufs[f], np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(np.float32) * c['scale'] + np.array(c['origin'], np.float32)
    cen = q.mean(1)
    k = (np.abs(cen[:, 0] + 181) < 5400) & (np.abs(cen[:, 2] + 87) < 5400)
    if c['layer'] == 'skirt' or c['layer'] == 'track':   # 地面の近くのもの（低い縁・線路そのもの）は除く: 高さ 2.5m 以上の広がりのあるものだけ
        k &= (q[:, :, 1].max(1) - q[:, :, 1].min(1) > 1.5) | (c['layer'] == 'track')
    q = q[k]
    if not len(q): continue
    nt += len(q)
    # 三角形の中を 0.6m おきに点で埋める
    e1 = q[:, 1] - q[:, 0]; e2 = q[:, 2] - q[:, 0]
    L = np.maximum(np.linalg.norm(e1[:, [0, 2]], axis=1), np.linalg.norm(e2[:, [0, 2]], axis=1))
    m = np.clip(np.ceil(L / 0.6).astype(int), 1, 200)
    for mm in np.unique(m):
        sel = m == mm; a = np.arange(mm + 1) / mm
        A, B = np.meshgrid(a, a); ok = A + B <= 1.0001; A = A[ok]; B = B[ok]
        P = q[sel, 0][:, None] + A[None, :, None] * e1[sel][:, None] + B[None, :, None] * e2[sel][:, None]
        P = P.reshape(-1, 3)
        ix = (P[:, 0] - X0).astype(int); iz = (P[:, 2] - Z0).astype(int)
        ok = (ix >= 0) & (ix < N) & (iz >= 0) & (iz < N)
        ix, iz, y = ix[ok], iz[ok], P[ok, 1].astype(np.float16)
        np.minimum.at(LO, (iz, ix), y); np.maximum.at(HI, (iz, ix), y)
print('tris', nt)
np.savez_compressed(sys.argv[1], LO=LO, HI=HI, X0=X0, Z0=Z0)
