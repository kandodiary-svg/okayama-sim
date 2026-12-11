"""v144: Mapillary の写真から取った色（mapillary/color.py の出力）を、まだ実際の色のない外壁に書き込む。
v141 の PLATEAU の外壁写真の色がある三角形（印 100〜200）は、2 枚以上の路上写真で色がそろう建物だけ上書き。
使い方: python3 apply_mly.py colors_mly.pkl [REPO]
（以下 v141 の説明）v141: extract.py の建物ごとの壁の色を、data/geo_bldg_plain@*.txt の外壁（facade_*）の頂点の色に書き込む。
頂点の色の 4 バイト目（今までは全部 255）に印: 100 + ガラスの割合×100（100〜200 = 実際の写真の色）。
app.js の外壁シェーダーは印のある頂点では推定の色（v64 の色の割合）を使わず、頂点の色をそのまま壁の色にする。
使い方: python3 apply.py colors.pkl [REPO]   （元のファイルは data/ のものを上書き。やり直す時は git の元から）
"""
import sys, os, json, zlib, base64, pickle, numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
COL = [b for b in pickle.load(open(sys.argv[1], 'rb')) if b['nv'] >= 2]   # 写真 1 枚だけの色は使わない（ストリートビューとの見比べで外れが多かった）
# 写真（上空からの斜め写真・もや・日陰を含む）の色 → 壁の地の色: 全体の中央値が暖かい白（日本の街の外壁で多いタイル・吹付け）になるよう
# 色ごとの倍率で白を合わせ、もやで薄まった色みを 1.4 倍に戻す。明るさの順（どの建物が明るい/暗いか）は写真のまま
# 色合わせ: v141 と同じ考え方（全体の中央値が暖かい白になるよう色ごとの倍率）。路上写真は青空で白の基準が青に寄るので、これで黄みを戻す。
# PLATEAU の写真の色とは相関がほとんど無く（上空の斜め写真の色が不正確なため）、2 枚以上の路上写真で色みがそろう建物は PLATEAU の色より優先する
_W = np.array([b['wall'] for b in COL]); _med = np.median(_W, 0)
_GAIN = np.array([0.78, 0.765, 0.735]) / _med
print('gain', _GAIN, flush=True)
_WB = _GAIN / (_GAIN @ np.array([0.30, 0.59, 0.11]))   # 色の釣り合いだけ直す（明るさは写真のまま。倍率で明るくすると 1 を超えて色みが消える）
print('wb', _WB, flush=True)
def albedo(w):
    c = np.array(w) * _WB; m = c.max()
    if m > 0.95: c = c * (0.95 / m)   # 白飛びは色みを保ったまま下げる
    return np.clip(c, 0.10, 0.95)
REPO = sys.argv[2] if len(sys.argv) > 2 else os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
D = os.path.join(REPO, 'data')
S = json.load(open(os.path.join(D, 'scene.json')))
segL, segB = [], []
for bi, b in enumerate(COL):
    for x0, z0, x1, z1, y0, y1 in b['segs']:
        segL.append(LineString([(x0, z0), (x1, z1)])); segB.append(bi)
ST = STRtree(segL)
print('buildings', len(COL), 'wall segs', len(segL), flush=True)

def rd(fn):
    return bytearray(zlib.decompress(base64.b64decode(open(os.path.join(D, fn), 'rb').read().strip())))
def wr(fn, buf):
    z = zlib.compress(bytes(buf), 9); s = base64.b64encode(z)
    open(os.path.join(D, fn), 'wb').write(s); return len(s)

byfile = {}
for c in S['chunks']:
    if c['layer'] == 'bldg' and c['mat'].startswith('facade_') and c['mat'] != 'facade_station' and 'col' in c:
        byfile.setdefault(c['file'], []).append(c)
tot = hit = 0; used = set()
for f, CH in sorted(byfile.items()):
    meta = S['files'][f]; buf = rd(meta['file']); changed = 0
    for c in CH:
        n = c['count']; o = np.array(c['origin']); sc = c['scale']
        q = np.frombuffer(buf, np.int16, n * 3, c['pos']).reshape(-1, 3, 3).astype(float) * sc + o
        C = np.frombuffer(buf, np.uint8, n * 4, c['col']).reshape(-1, 3, 4).copy()
        cen = q.mean(1)
        # 遠くは見ない（範囲の外の区画はすぐ飛ばす）
        if cen[:, 0].max() < -5300 or cen[:, 0].min() > 4950 or cen[:, 2].max() < -5200 or cen[:, 2].min() > 5050: continue
        d1 = q[:, 1] - q[:, 0]; d2 = q[:, 2] - q[:, 0]; nr = np.cross(d1, d2); nl = np.linalg.norm(nr, axis=1) + 1e-9
        for t in range(len(q)):
            tot += 1
            if abs(nr[t, 1]) / nl[t] > 0.4: continue
            P = Point(cen[t, 0], cen[t, 2]); best = None
            hx, hz = -nr[t, 2], nr[t, 0]; hn = np.hypot(hx, hz) + 1e-9
            for k in ST.query(P.buffer(0.8)):
                d = segL[k].distance(P)
                if d > 0.8: continue
                (ax, az), (bx, bz) = segL[k].coords; sx, sz = bx - ax, bz - az; sn = np.hypot(sx, sz) + 1e-9
                if abs(sx * hx + sz * hz) / (sn * hn) < 0.9: continue
                if best is None or d < best[0]: best = (d, segB[k])
            if best is None: continue
            b = COL[best[1]]
            if 100 <= C[t, 0, 3] <= 200 and b['nv'] < 2: continue   # 写真 1 枚だけの色では v141 の色を上書きしない; used.add(best[1])
            rgb = np.clip(np.round(albedo(b['wall']) * 255), 0, 255).astype(np.uint8)
            C[t, :, :3] = rgb; C[t, :, 3] = 100 + int(round(min(1.0, b['glass']) * 100)); hit += 1; changed += 1
        buf[c['col']:c['col'] + n * 4] = C.reshape(-1).tobytes()
    if changed:
        meta['size'] = wr(meta['file'], buf); print(f, 'tris coloured', changed, flush=True)
json.dump(S, open(os.path.join(D, 'scene.json'), 'w'), ensure_ascii=False)
print('wall tris', tot, 'coloured', hit, 'buildings used', len(used))
