"""python3 left.py : 消す範囲に一部だけ掛かって残る棟を挙げる（消し残り・となりの棟への食い込みの確認）"""
from city import *
S = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sites.json')))
for s in S:
    for p in s['kill']:
        A = np.array(p); x0, z0 = A.min(0) - 40; x1, z1 = A.max(0) + 40
        for c, k, T in tris(x0, z0, x1, z1):
            if not c['mat'].startswith('facade_'): continue
            v = T.reshape(-1, 3); a = np.any([inpoly(q, v[:, 0], v[:, 2]) for q in s['kill']], 0).reshape(-1, 3); cid = comps(T)
            for i in range(cid.max() + 1):
                m = cid == i; f = a[m].mean()
                if .15 < f <= .8:
                    q = T[m].reshape(-1, 3); print(s['id'], c['file'], '掛かる割合 %.2f' % f, 'x %.0f..%.0f z %.0f..%.0f 高さ %.1f..%.1f' % (q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max(), q[:, 1].min(), q[:, 1].max()))
