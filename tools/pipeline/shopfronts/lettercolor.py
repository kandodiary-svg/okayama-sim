# v142: unblock.py の後に実行。切り文字（k='l'）の色を、PLATEAU の写真から取った壁の色（wallcolor/）に対して読める色にする。
# 使い方: SFW=... python3 lettercolor.py /tmp/pl/colors.pkl   （写真の無い壁はそのまま）
import os, sys, json, pickle, numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
SFD = os.environ.get('SFW', '/tmp/sf')
COL = pickle.load(open(sys.argv[1], 'rb'))
W = np.array([b['wall'] for b in COL]); G = np.array([0.78, 0.765, 0.735]) / np.median(W, 0)   # wallcolor/apply.py の albedo と同じ
def lum(w):
    c = np.array(w) * G; return float(np.clip(c, 0.1, 0.95) @ np.array([0.30, 0.59, 0.11]))
L = []; Bi = []
for i, b in enumerate(COL):
    for x0, z0, x1, z1, y0, y1 in b['segs']: L.append(LineString([(x0, z0), (x1, z1)])); Bi.append(i)
ST = STRtree(L)
P = os.path.join(SFD, 'shopfronts.json'); J = json.load(open(P)); n = 0
for it in J['items']:
    if it['k'] != 'l': continue
    q = Point(it['x'], it['z']); best = None
    for k in ST.query(q.buffer(1.0)):
        d = L[k].distance(q)
        if d < 1.0 and (best is None or d < best[0]): best = (d, Bi[k])
    if best is None: continue
    it['fg'] = '#2b2b2b' if lum(COL[best[1]]['wall']) > 0.5 else '#ece9e2'; n += 1
json.dump(J, open(P, 'w'), ensure_ascii=False, separators=(',', ':'))
print('letters coloured to wall', n)
