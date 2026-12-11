"""v144: color.py の写真ごとの集計 → 建物ごとの色（apply_mly.py の入力）。使い方: python3 summ.py views_mly.pkl OUT.pkl"""
import sys, os, pickle
sys.argv += []
V = pickle.load(open(sys.argv[1], 'rb'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
W3 = np.array([0.30, 0.59, 0.11])
def summarize(views):
    def skyish(c): return c[2] > c[0] + 0.06 and c[2] >= c[1] and (np.array(c) @ W3) > 0.6
    views = [v for v in views if v['bad'] < 0.5 and v['n'] >= 100 and not skyish(v['c'])]
    if not views: return None
    C = np.array([v['c'] for v in views]); L = C @ W3; ch = C / np.maximum(L, 0.03)[:, None]
    med = np.median(ch, 0); ok = np.abs(ch - med).max(1) < 0.10
    if len(views) == 1:
        if views[0]['mad'] > 0.08: return None
    elif ok.sum() < 2: return None
    lum = float(np.percentile(L[ok], 75)); chm = np.median(ch[ok], 0)
    return dict(wall=tuple(np.clip(chm * lum, 0, 1)), glass=float(np.median([v['g'] for v, k in zip(views, ok) if k])), nv=int(ok.sum()))
out = []
for b in V:
    r = summarize(b['views'])
    if r: r.update(id=b['id'], bi=b['bi'], segs=b['segs']); out.append(r)
pickle.dump(out, open(sys.argv[2], 'wb')); print('buildings with colour', len(out), 'of', len(V))
