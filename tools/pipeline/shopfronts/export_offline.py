"""v142: 建物の面を data/ のファイルから直接取り出す（ヘリで区画ごとに読み込む export_walls.js の代わり。広い範囲向け）。
画面側でだけ作る形（駅前の個別の建物 LANDMARKS など）は入らないので、export_walls.js で取った範囲（OLD の bexp・export_cells.txt）は
そちらを使い、その外だけをここで足す。
使い方: SFW=/tmp/sf3 python3 export_offline.py OLD_BEXP  → SFW/bexp.txt（load.py と同じ形: int32 ×10 の三角形（先頭 i32:） | int32 の id、id>0 建物）
"""
import os, sys, json, zlib, base64, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pois import inreg
SFD = os.environ.get('SFW', '/tmp/sf'); REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
D = os.path.join(REPO, 'data'); S = json.load(open(os.path.join(D, 'scene.json')))
cells = [list(map(float, l.split(','))) for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'export_cells.txt')) if l.strip()]
def in_old(x, z):
    m = np.zeros(len(x), bool)
    for hx, hz, X0, X1, Z0, Z1 in cells: m |= (x >= X0) & (x <= X1) & (z >= Z0) & (z <= Z1)
    return m
bufs = {}
T = []; I = []
for ci, c in enumerate(S['chunks']):
    if c['layer'] != 'bldg' or not c['file'].startswith('bldg'): continue
    f = c['file']
    if f not in bufs:
        bufs.clear(); bufs[f] = zlib.decompress(base64.b64decode(open(os.path.join(D, S['files'][f]['file']), 'rb').read().strip()))
    q = np.frombuffer(bufs[f], np.int16, c['count'] * 3, c['pos']).reshape(-1, 3, 3).astype(float) * c['scale'] + np.array(c['origin'])
    cen = q.mean(1); x, z = cen[:, 0], cen[:, 2]
    keep = np.array([inreg(a, b) for a, b in zip(x, z)]) & ~in_old(x, z)
    if keep.any(): T.append(q[keep]); I.append(np.full(keep.sum(), ci + 1, np.int32))
T = np.concatenate(T); I = np.concatenate(I)
print('offline tris', len(T))
o = open(sys.argv[1]).read().strip().split('|')
A0 = np.frombuffer(base64.b64decode(o[0]), np.int16).reshape(-1, 3, 3); I0 = np.frombuffer(base64.b64decode(o[1]), np.int32)
print('browser-export tris', len(A0))
A = np.concatenate([A0.astype(np.int32), np.round(T * 10).astype(np.int32)]); II = np.concatenate([I0, I + 1000000])
open(os.path.join(SFD, 'bexp.txt'), 'w').write('i32:' + base64.b64encode(A.tobytes()).decode() + '|' + base64.b64encode(II.astype(np.int32).tobytes()).decode())
print('total', len(A))
