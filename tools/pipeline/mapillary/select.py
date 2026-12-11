"""v144: 建物の壁ごとに、よく見える Mapillary の 360° 写真を選ぶ。
使い方: python3 select.py segs.pkl all.json OUT.pkl  → dict(pano_id -> [(bi, si), ...])"""
import sys, json, pickle, time, numpy as np
from scipy.spatial import cKDTree
S = pickle.load(open(sys.argv[1], 'rb')); A = json.load(open(sys.argv[2]))
def xz(lon, lat): return (lon - 133.91968) * 91545, (34.66551 - lat) * 110540
P = [e for e in A if e.get('is_pano')]
pos = np.array([xz(*(e.get('computed_geometry') or e['geometry'])['coordinates']) for e in P])
yr = np.array([time.gmtime(e['captured_at'] / 1000).tm_year for e in P])
inr = ((pos[:, 0] + 181) ** 2 + (pos[:, 1] + 87) ** 2) < 5300 ** 2
print('panos', len(P), 'in range', inr.sum())
KD = cKDTree(pos)
want = {}   # (bi,si) -> candidate list
for bi, b in enumerate(S):
    c = np.array([[s[0], s[1]] for s in b['segs']] + [[s[2], s[3]] for s in b['segs']]).mean(0)
    if (c[0] + 181) ** 2 + (c[1] + 87) ** 2 > 5000 ** 2: continue
    for si, s in enumerate(b['segs']):
        a = np.array(s[:2]); e = np.array(s[2:4]); L = np.linalg.norm(e - a)
        if L < 3 or s[5] - s[4] < 3: continue
        m = (a + e) / 2; u = (e - a) / L; n = np.array([-u[1], u[0]])
        if (m - c) @ n < 0: n = -n
        cand = []
        for k in KD.query_ball_point(m, 38):
            if not inr[k]: continue
            v = pos[k] - m; d = np.linalg.norm(v)
            if d < 6: continue
            cosv = (v @ n) / d
            if cosv < 0.45: continue      # 斜めすぎる・裏側
            sc = cosv * np.exp(-d / 25.0) * (1.0 + 0.12 * max(0, yr[k] - 2019))
            cand.append((sc, k))
        if cand: want[(bi, si)] = sorted(cand, reverse=True)[:6]
print('walls with candidates', len(want), 'buildings', len({k[0] for k in want}))
# 貪欲に: まず各建物の一番いい壁に最良の写真を 2 枚ずつ（多くの壁を見る写真を優先）
votes = {}
for k, cand in want.items():
    for sc, p in cand: votes[p] = votes.get(p, 0) + sc
best = {}
for k, cand in want.items():
    ranked = sorted(cand, key=lambda t: -(t[0] * (1 + 0.05 * votes[t[1]])))
    best[k] = [p for _, p in ranked[:3]]
bybld = {}
for (bi, si), ps in best.items():
    L = np.hypot(S[bi]['segs'][si][2] - S[bi]['segs'][si][0], S[bi]['segs'][si][3] - S[bi]['segs'][si][1])
    bybld.setdefault(bi, []).append((L, si, ps))
out = {}
for bi, L in bybld.items():
    L.sort(reverse=True)
    for _, si, ps in L[:3]:       # 長い壁 3 面まで
        for p in ps: out.setdefault(P[p]['id'], []).append((bi, si))
print('panos to fetch', len(out), 'buildings', len(bybld))
pickle.dump(dict(sel=out, meta={P[i]['id']: dict(pos=pos[i].tolist(), hd=P[i].get('computed_compass_angle', P[i].get('compass_angle', 0)), yr=int(yr[i])) for i in range(len(P))}), open(sys.argv[3], 'wb'))
