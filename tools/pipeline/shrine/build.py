#!/usr/bin/env python3
"""神社・寺の建物の一覧 data/shrine.json を作る（extract.py の後に）。 python3 build.py <リポジトリ> <作業フォルダ>
   1 棟ずつ、平面形（PLATEAU の軒先の線）を長方形に分け、拝殿・幣殿・本殿・向拝・翼・下屋に割り当てる。正面の向き・屋根の色は航空写真と周りの空き地・道から推定し、
   写真で確かめた物は下の FRONT・KIND に手で書いた。屋根の形・材が資料で分かるもの（岡山市の指定文化財一覧）は FACT に。ほかの形・高さの割り振りは推定。
   出力: { s: [神社の正面 名前, x, z, 向き(度), 幅, 高さ, 種類], b: [1 部分ずつ], kill: { "file:pos": 1（全部）| 番号の差の列 } }"""
import sys, json, math, pickle, zlib, re, collections, numpy as np
from PIL import Image
import re
sys.argv = [sys.argv[0]] + sys.argv[1:]; REPO, WORK = sys.argv[1], sys.argv[2]
_src = open(__file__.replace('build.py', 'extract.py')).read(); exec(_src.split('# 用途は宗教施設')[0].split('"""', 2)[2])   # buf・pos・grid・rastri・cover
BL, SI = pickle.load(open(WORK + '/bl.pkl', 'rb')), pickle.load(open(WORK + '/sites.pkl', 'rb'))
# ---- 地面・道・建物の升 ----
g, d = SC['ground'], SC['drive']; nx, nz = g['nx'], g['nz']; raw = buf('ground'); n = nx * nz
e = (np.frombuffer(raw, np.uint8, n).astype(np.int32) | (np.frombuffer(raw, np.uint8, n, n).astype(np.int32) << 8)).astype(np.uint16).view(np.int16).reshape(nz, nx).astype(np.int64); H = (np.cumsum(np.cumsum(e, 0), 1) + 32768) % 65536 - 32768; H = H / 100 - .12
r = buf('drive'); N = d['nx'] * d['nz']; K = np.frombuffer(r, np.uint8, N, 2 * N).reshape(d['nz'], d['nx']); BB = np.unpackbits(np.frombuffer(r, np.uint8, d['bnz'] * d['brow'], 3 * N).reshape(d['bnz'], d['brow']), axis=1, bitorder='big'); X0, Z0 = d['x0'], d['z0']
def ht(x, z): a, b = (x - X0) / 4, (z - Z0) / 4; i, j = int(max(0, min(nx - 2, a))), int(max(0, min(nz - 2, b))); a, b = min(1, max(0, a - i)), min(1, max(0, b - j)); return float((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b)
def kd(x, z): i, j = int((x - X0) / 2), int((z - Z0) / 2); return int(K[j, i]) if 0 <= i < K.shape[1] and 0 <= j < K.shape[0] else 9
def bk(x, z): i, j = int(x - X0), int(z - Z0); return int(BB[j, i]) if 0 <= i < BB.shape[1] and 0 <= j < BB.shape[0] else 1
_im = {}
def photo(pts):    # 航空写真の色（中央値）
    o = [];
    for x, z in pts:
        for t in SC['ortho']:
            if t['x0'] <= x < t['x0'] + t['size'] and t['z0'] <= z < t['z0'] + t['size']:
                if t['file'] not in _im: _im[t['file']] = np.asarray(Image.open(R + t['file']).convert('RGB'))
                a = _im[t['file']]; k = a.shape[0] / t['size']; o.append(a[min(a.shape[0] - 1, int((z - t['z0']) * k)), min(a.shape[1] - 1, int((x - t['x0']) * k))]); break
    return np.median(np.array(o), 0) if o else np.array([110, 110, 110])
h01 = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
# ---- 手で決めた物（航空写真を 1 か所ずつ見て） ----
# 神社（名前は OpenStreetMap。名前の無い所は、林・拝殿と本殿の並び・小さい社の列から神社と見た推定）
JN = {32:'北向神社',62:'妙見神社',89:'木野山神社 笹ヶ瀬分社',95:'國神社',101:'野田八幡宮',109:'尾針神社',123:'石門別神社',126:'天神社',154:'子守神社',193:'伊勢神社',203:'春日神社',230:'宿本町の六社宮',252:'若宮八幡宮',265:'正一位玉満稲荷神社',266:'玉井宮東照宮',267:'倉稲魂社',282:'備前八幡宮',304:'素盞鳴神社',306:'木野山神社',308:'',332:'岡山県護国神社',339:'三郎稲荷神社',387:'石高神社',388:'',409:'春日神社',410:'',434:'吉備津岡辛木神社',435:'',439:'沖田神社',477:'道通神社',489:'榎本神社',490:'甚九郎稲荷神社',491:'',492:'岡山神社',65:'今村宮'}
JU = [5,11,13,18,21,25,35,45,47,49,54,56,61,66,74,86,88,94,97,117,118,122,124,128,139,143,182,184,191,201,202,207,211,225,226,228,232,233,238,254,259,274,285,287,292,301,302,314,315,322,326,336,341,342,345,352,379,404,405,406,408,419,420,422,423,425,426,430,433,441,442,448,452,453,456,457,460]
# 大きいビル・陸屋根の新しい建物（航空写真で平らな屋根）: 箱のまま
MOD = [1,37,70,73,78,84,91,112,132,133,135,146,153,155,156,157,165,181,185,189,212,217,245,263,264,278,284,309,327,328,330,337,338,344,378,401,461,470,471,473,478,493,494]
MODB = {1410,1409,436,439,1319,1320,1323}
# 正面の向き（棟の番号 → 方角）
FRONT = {65:'N',125:'S',217:'S',219:'S',235:'S',234:'S',259:'S',293:'S',300:'S',297:'S',577:'E',573:'E',720:'S',764:'S',767:'S',761:'S',806:'S',808:'S',865:'S',866:'S',869:'E',868:'E',871:'E',925:'W',1026:'S',1028:'S',1027:'S',1073:'S',1072:'S',1113:'E',1116:'E',1121:'E',1129:'S',138:'E',141:'E',148:'E',1405:'S',1221:'E',666:'S',544:'S',1438:'S',1439:'E',1446:'E',574:'E',804:'S'}
KIND = {605:'house',620:'house',148:'gate',761:'gate',866:'gate',871:'gate',1027:'gate',1072:'gate',1121:'gate',299:'gate',1408:'gate',769:'house',765:'house',804:'house',1130:'house',1132:'house',142:'house',140:'house',545:'house',763:'house',719:'house',923:'house',924:'house',1025:'house',1117:'house',1118:'house',1071:'house',1450:'house',1443:'house',1442:'house',1444:'house',1448:'house',1453:'gate',1440:'house',1441:'house',1445:'house',1449:'house',1407:'house',1404:'house',138:'honden',217:'honden',234:'honden',300:'honden',573:'honden',767:'honden',808:'honden',868:'honden',1026:'honden',1113:'honden',1439:'honden'}
MAIN = {32:65,65:141,95:219,101:235,109:259,123:293,193:544,203:577,252:720,266:764,282:806,304:865,306:869,332:925,387:1028,409:1073,434:1116,439:1129}
# 資料で分かる形: ty 屋根の形・m 材（k 瓦 c 銅板 h 檜皮）
FACT = {138:dict(ty='n',m='h'),767:dict(ty='i',m='c'),1408:dict(ty='k',m='k'),761:dict(ty='k')}
CHIGI = {138:0,234:1,1026:1}
JS = set(JN) | set(JU); J2 = {i for i, s in enumerate(SI) if any(BL[k]['more'] for k in s['b'])}; JS |= J2
SKIP = {1446}
FRONT.update({k: v for k, v in {26: -7, 95: -9, 99: -6, 202: 0, 284: 1, 332: 17, 645: 75, 659: -7, 738: -9, 780: -159, 948: 43, 961: 8, 1112: 97, 1160: 6, 1172: 0}.items() if k not in FRONT})   # 本殿まで一直線に並ぶ形から決めた向き（度）
DV = {'N':(0,-1),'S':(0,1),'E':(1,0),'W':(-1,0)}
# ---- 1 棟を部分に分ける ----
P, KILL, SF, used = [], [], [], set()
def loc(b, f):    # 升を、正面 f を +z とする座標へ。返り値 (r, f, 升の配列 M[z][x], x0, z0)
    C, S = math.cos(b['th']), math.sin(b['th']); U, V = (C, S), (-S, C); q = max(((s, a) for s in (1, -1) for a in (0, 1)), key=lambda q: q[0] * (f[0] * (U, V)[q[1]][0] + f[1] * (U, V)[q[1]][1])); s, a = q; F = tuple(s * c for c in (U, V)[a]); Rr = (F[1], -F[0])   # 右 = (cos yw, -sin yw)、yw = atan2(fx, fz)
    m = b['m']; nv, nu = m.shape
    if a == 1:    # 前 = ±v、右 = ±u
        su = 1 if Rr[0] * U[0] + Rr[1] * U[1] > 0 else -1; M = m[::s, ::su]; x0 = b['u0'] if su > 0 else -(b['u0'] + nu * CS); z0 = b['v0'] if s > 0 else -(b['v0'] + nv * CS)
    else: sv = 1 if Rr[0] * V[0] + Rr[1] * V[1] > 0 else -1; M = m.T[::s, ::sv]; x0 = b['v0'] if sv > 0 else -(b['v0'] + nv * CS); z0 = b['u0'] if s > 0 else -(b['u0'] + nu * CS)
    return Rr, F, M, x0, z0
def roofing(b, pts, big):
    c = photo(pts); L = c.mean(); g_ = c[1] - (c[0] + c[2]) / 2; b_ = c[2] - c[0]
    if c[0] > c[2] + 26 and c[0] > c[1] + 14 and L > 80: return 'k', [.50, .30, .23]     # 赤い瓦
    if g_ >= 7.5 and c[1] - c[0] >= 14 and L > 108: return 'c', [.35, .43, .405]                               # 緑青の銅板
    if L > 178: return 'c', [.52, .55, .56]                                            # 明るい金属の屋根
    if b_ > 45 and L > 90: return 'c', [.30, .42, .58]                                 # 青い屋根
    k = .40 + .10 * h01('t', round(float(b['lo'][0]))); return 'k', [k * .97, k, k * 1.04]
def add(b, k, cx, cz, F, w, dd, he, rise, fl, ty, m, c, s, **x):    # 世界座標の中心
    yw = math.atan2(F[0], F[1]); fx, fz = cx + F[0] * (dd / 2 + .8), cz + F[1] * (dd / 2 + .8); y = ht(fx, fz); Rr = (F[1], -F[0]); lo = min(ht(cx + Rr[0] * i * w / 2 + F[0] * j * dd / 2, cz + Rr[1] * i * w / 2 + F[1] * j * dd / 2) for i in (-1, 0, 1) for j in (-1, 0, 1))
    if 'y' in b:
        y = b['y']; x['fix'] = 1
        if b.get('tr') and k == b['gk'] and k in ('hall', 'honden', 'hokora') and not b.get('trd'):     # 石垣の上の前庭と石段。段の下の端の地面まで
            b['trd'] = 1; e = 1.3 + (x.get('ko') or [0, 0, 0])[2]; g_ = 1.
            for _ in range(6): g_ = max(.2, y - ht(cx + F[0] * (dd / 2 + e + g_ * 1.35), cz + F[1] * (dd / 2 + e + g_ * 1.35)))
            x['tr'] = [round(e, 2), round(min(6., g_), 2)]
    elif 'gp' in b and k != b['gk'] and (k != 'honden' or y < b['gy']): y = b['gy']; x['r'] = b['gp']     # つながった部分。本殿だけは、後ろの地面が高ければその上に
    elif 'gp' in b and k == b['gk'] and math.hypot(fx - b['gp'][0], fz - b['gp'][1]) > .5: y = b['gy']; x['r'] = b['gp']
    hx = ''.join('%02x' % max(0, min(255, round(v * 255))) for v in c); P.append([k, round(cx, 2), round(cz, 2), round(y, 2), round(max(0, min(9, y - lo)), 2), round(math.degrees(yw), 1), round(w, 2), round(dd, 2), round(he, 2), round(rise, 2), round(fl, 2), ty, m, hx, s] + ([x] if x else [])); return P[-1]
def comp2(M):     # 升のつながり
    M = M.copy(); O = []
    while M.any():
        j, i = np.argwhere(M)[0]; st = [(j, i)]; M[j, i] = False; q = []
        while st:
            j, i = st.pop(); q.append((j, i))
            for a, c in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= a < M.shape[0] and 0 <= c < M.shape[1] and M[a, c]: M[a, c] = False; st.append((a, c))
        O.append(np.array(q))
    return O
def free(cx, cz, F, w, a, c):    # 前 a〜c m が空いているか（道・建物でない）
    Rr = (F[1], -F[0]); return all(kd(cx + F[0] * t + Rr[0] * s, cz + F[1] * t + Rr[1] * s) == 0 and not bk(cx + F[0] * t + Rr[0] * s, cz + F[1] * t + Rr[1] * s) for t in np.arange(a, c, .5) for s in (-w / 2, 0, w / 2))
def dims(k, w, dd, hb):     # 軒の高さ・屋根の立ち上がり
    D, W_ = min(w, dd) if k != 'hall' else dd, w
    if k == 'house': rise = .30 * min(w, dd) + .25; fl = 0; he = max(2.7, min(9.5, hb - rise * .45))
    elif k == 'gate': rise = .42 * dd; fl = 0; he = max(2.5, min(4.6, hb - rise * .4))
    elif k == 'hokora': a = min(w, dd); rise = .40 * dd + .06; fl = .28 + .16 * a; he = max(.75 + .50 * a, min(1.2 + .62 * a, hb - rise * .5))
    elif k == 'honden': rise = .44 * dd + .15; fl = max(.6, min(1.5, .16 * dd + .35)); he = max(2.2 + .22 * min(w, dd), min(3.0 + .28 * min(w, dd), hb - rise * .4))
    else: rise = .335 * min(dd, w * 1.15) + .3; fl = .45 if dd < 5.5 else .62 if dd < 9 else .85; he = max(2.35 + .10 * min(w, dd), min(3.1 + .13 * min(w, dd), hb - rise * .4))
    return he, rise, fl
def emit(i, k, F, s, sep=False):
    """棟 i を、種類 k・正面 F・神社か s で部分にして P へ"""
    b = BL[i]; Rr, F, M, x0, z0 = loc(b, F); hb = float(b['hi'][1] - b['lo'][1]); nz_, nx_ = M.shape; W2 = lambda x, z: (Rr[0] * x + F[0] * z, Rr[1] * x + F[1] * z); fc = FACT.get(i, {})
    RS = cover((0, x0, z0, M)); 
    if not RS: return None
    key = lambda q: (q[2] - q[0]) * (q[3] - q[1]) * (1.6 if k in ('hall', 'honden') and q[2] - q[0] >= .95 * (q[3] - q[1]) else 1)
    A = max(RS, key=key); ax0, az0, ax1, az1 = A; w, dd = ax1 - ax0, az1 - az0; red = 1 if '稲荷' in b.get('nm', '') else 0
    pts = [W2(x, z) for x in np.linspace(ax0 + .2 * w, ax1 - .2 * w, 6) for z in np.linspace(az0 + .2 * dd, az1 - .2 * dd, 6)]; m, c = roofing(b, pts, w * dd > 40)
    if fc.get('m') == 'h': m, c = 'c', [.33, .25, .19]
    elif fc.get('m') == 'k': m, c = 'k', [.44, .45, .47]
    elif fc.get('m') == 'c': m, c = 'c', [.35, .43, .405]
    _g = W2((ax0 + ax1) / 2, az1 + .8); b['gp'] = [round(float(_g[0]), 1), round(float(_g[1]), 1)]; b['gy'] = ht(*_g); b['gk'] = k; _c = ht(*W2((ax0 + ax1) / 2, (az0 + az1) / 2))
    if _c - b['gy'] > 1.2 and 'y' not in b: b['y'] = _c - .3; b['tr'] = 1     # 斜面に埋もれないように、建物の真ん中の地面に置く（下は石垣）
    a = min(w, dd); xs = dict(red=1) if red else {}; pl = 1 if h01('pl', i) < (.35 if s == 'j' else .7) else 0; o0 = len(P)
    if k in ('hall', 'honden') and a < 3.0 and w * dd < 11: k = 'hokora'
    if k == 'hall' and dd > w * 1.22 and w >= 3:      # 奥に長い建物: 前を拝殿、後ろを幣殿に
        nd = min(dd, max(w * .82, 3.2)); az0 = az1 - nd; dd = nd
    back = []
    if k in ('hall', 'honden'):
        he, rise, fl = dims(k, w, dd, hb); ty = fc.get('ty') or (('n' if k == 'honden' else 'i' if a > 4.6 else 'k') if s == 'j' else 'h' if .84 < w / dd < 1.2 and a > 5 else 'i' if a > 4.2 else 'k'); x = dict(xs); 
        if pl: x['pl'] = 1
        if k == 'honden' and (i in CHIGI and CHIGI[i] or i not in CHIGI and s == 'j' and h01('cg', i) < .35 and w > 3): x['chigi'] = round(min(1, w / 6), 2)
        # 残りの升: 前・後ろ・横に分ける
        Q = M.copy(); ii = lambda v, o: int(round((v - o) / CS)); jz0, jz1, ix0, ix1 = max(0, ii(az0, z0)), ii(az1, z0), max(0, ii(ax0, x0)), ii(ax1, x0); Q[jz0:jz1, ix0:ix1] = False; ko = None
        FQ, BQ = Q.copy(), Q.copy(); FQ[:jz1] = False; BQ[jz0:] = False; SQ = Q.copy(); SQ[:jz0] = False; SQ[jz1:] = False
        for q in comp2(FQ):
            if len(q) * CS * CS < .7: continue
            qx0, qx1, dp = x0 + q[:, 1].min() * CS, x0 + (q[:, 1].max() + 1) * CS, (q[:, 0].max() + 1 - jz1) * CS
            if ko is None or qx1 - qx0 > ko[1]: ko = [round((qx0 + qx1) / 2 - (ax0 + ax1) / 2, 2), round(max(1.6, qx1 - qx0), 2), round(min(3.4, max(.7, dp)), 2)]
        fcx, fcz = W2((ax0 + ax1) / 2, az1)
        if ko and w > 7: ko[1] = round(min(ko[1], max(3.4, .5 * w)), 2)
        if ko and ko[1] > .8 * w: ko[1] = round(.8 * w, 2)
        if k == 'hall' and not ko and w >= 5 and dd >= 3.6 and free(fcx, fcz, F, 3, .4, 2.4): ko = [0, round(min(4.6, max(2.2, .34 * w)), 2), 1.15]
        if ko and k == 'hall': x['ko'] = ko
        elif ko and k == 'honden': pass
        if x.get('ko'): q = max(0, w / 2 - x['ko'][1] / 2); x['ko'][0] = round(max(-q, min(q, x['ko'][0])), 2)     # 向拝は拝殿の幅の中に
        if k == 'hall' and w > 2.7 * dd and w > 11:
            wc = max(1.75 * dd, .40 * w); mx = (ax0 + ax1) / 2; ww = (w - wc) / 2
            for sg in (1, -1): px, pz = W2(mx + sg * (wc / 2 + ww / 2 - .5), (az0 + az1) / 2); add(b, 'neck', px, pz, tuple(sg * v for v in Rr), dd * .86, ww + 1, he - .5, rise * .74, fl, 'k', m, c, s, **xs)
            w = wc; he += .35; rise *= 1.12
            if x.get('ko'): x['ko'][1] = round(min(x['ko'][1], .5 * wc), 2); q = wc / 2 - x['ko'][1] / 2; x['ko'][0] = round(max(-q, min(q, x['ko'][0])), 2)
        cx, cz = W2((ax0 + ax1) / 2, (az0 + az1) / 2); add(b, k, cx, cz, F, w, dd, he, rise, fl, ty, m, c, s, **x)
        # 後ろ: 幣殿（細い）と、奥の広い所か端 = 本殿
        for q in comp2(BQ):
            if len(q) * CS * CS < 2: continue
            lines = {j: (q[q[:, 0] == j][:, 1].min(), q[q[:, 0] == j][:, 1].max() + 1) for j in np.unique(q[:, 0])}; js = sorted(lines); wid = np.array([lines[j][1] - lines[j][0] for j in js]) * CS; zb0, zb1 = z0 + js[0] * CS, z0 + (js[-1] + 1) * CS; dp = zb1 - zb0; cut = None
            if s == 'j' and k == 'hall' and not sep and dp > 3.0:
                nw = np.median(wid[-max(3, len(js) // 4):]); fw = wid[:len(js) * 2 // 3 + 1]; big = np.nonzero(wid > max(nw * 1.22, nw + .9))[0]
                if len(big) and big[0] < 6 and big[-1] * CS > 1.6: cut = zb0 + (big[-1] + 1) * CS
                elif dp > 4.4: cut = zb0 + min(5.5, max(2.6, .52 * dp))
            seg = lambda a_, b_: (x0 + np.median([lines[j][0] for j in js if a_ <= z0 + (j + .5) * CS < b_]) * CS, x0 + np.median([lines[j][1] for j in js if a_ <= z0 + (j + .5) * CS < b_]) * CS)
            if cut:
                hx0, hx1 = seg(zb0, cut); hw, hd = hx1 - hx0, cut - zb0; hh, hr, hf = dims('honden', hw, hd, hb); xo = dict(xs); ch = CHIGI.get(i, 1 if h01('cg', i) < .4 else 0)
                if ch and hw > 2.6: xo['chigi'] = round(min(1, hw / 6), 2)
                px, pz = W2((hx0 + hx1) / 2, (zb0 + cut) / 2); hp = [W2(x_, z_) for x_ in np.linspace(hx0 + .3, hx1 - .3, 5) for z_ in np.linspace(zb0 + .3, cut - .3, 5)]; mm, cc = roofing(b, hp, False); add(b, 'honden' if min(hw, hd) > 2.2 else 'hokora', px, pz, F, hw, hd, hh if min(hw, hd) > 2.2 else dims('hokora', hw, hd, hb)[0], hr, hf, 'n', mm, cc, s, **xo); zb0 = cut
            if zb1 - zb0 > .9:
                nx0, nx1 = seg(zb0, zb1); nw = nx1 - nx0
                if nw < 1.2: continue
                ov = min(1.6, dd * .22); nd = zb1 - zb0 + ov; nr = .27 * nw + .25; nh = min(he + .1, max(2.2, he - .12)); nr = min(nr, he + rise - nh - .35); px, pz = W2((nx0 + nx1) / 2, zb0 + nd / 2); add(b, 'neck', px, pz, F, nw, nd, nh, nr, fl, 'k', m, c, s, **xs)
        for q in comp2(SQ):
            if len(q) * CS * CS < 1.6: continue
            qz0, qz1 = z0 + q[:, 0].min() * CS, z0 + (q[:, 0].max() + 1) * CS; qx0, qx1 = x0 + q[:, 1].min() * CS, x0 + (q[:, 1].max() + 1) * CS; right = qx0 > (ax0 + ax1) / 2; sd, L = qx1 - qx0, qz1 - qz0; sF = tuple((1 if right else -1) * v for v in Rr)
            if L < 1.2 or sd < .7: continue
            if k == 'hall' and s == 'j' and sd < 1.8: continue   # 拝殿の横の浅い出っ張りは軒の一部とみなす
            if sd < 2.6 or L > 2.4 * sd: cxl = (qx0 + qx1) / 2; px, pz = W2(cxl, (qz0 + qz1) / 2); add(b, 'lean', px, pz, sF, L, sd, max(2.0, he - .55 - .12 * sd), min(.5 + .12 * sd, .28 * sd + .15), 0, 'k', m, c, s)
            else: ov = min(1.8, w * .2); px, pz = W2((qx0 + qx1) / 2 + (-ov / 2 if right else ov / 2), (qz0 + qz1) / 2); add(b, 'neck', px, pz, sF, L, sd + ov, max(2.3, he - .25), min(.27 * L + .25, rise * .85), fl, 'k', m, c, s, **xs)
    elif k in ('hokora', 'gate'):
        he, rise, fl = dims(k, w, dd, hb); ty = fc.get('ty') or ('k' if k == 'gate' and (dd < 5.4 or h01('g', i) < .5) else 'i' if k == 'gate' else 'n' if s == 'j' and dd > .7 * w else 'h' if s != 'j' and .85 < w / dd < 1.18 and a > 2.2 else 'k'); x = dict(xs)
        if k == 'hokora' and pl and s != 'j': x['pl'] = 1
        if k == 'gate' and pl: x['pl'] = 1
        cx, cz = W2((ax0 + ax1) / 2, (az0 + az1) / 2); add(b, k, cx, cz, F, w, dd, he, rise, fl, ty, m, c, s, **x)
    else:     # house: 長方形ごとに棟を架ける
        he, rise, fl = dims('house', w, dd, hb); L = [A] + [q for q in RS if q is not A]; cov = np.zeros_like(M); done = 0
        for q in L:
            j0, j1, i0, i1 = [int(round(v)) for v in ((q[1] - z0) / CS, (q[3] - z0) / CS, (q[0] - x0) / CS, (q[2] - x0) / CS)]; new = (M[j0:j1, i0:i1] & ~cov[j0:j1, i0:i1]).sum() * CS * CS; qw, qd = q[2] - q[0], q[3] - q[1]
            if done and (new < 3 or min(qw, qd) < 2.2):     # 細い残りは下屋
                if new > 1.5 and done < 9:
                    nn = np.argwhere(M[j0:j1, i0:i1] & ~cov[j0:j1, i0:i1]); a0, b0 = nn.min(0); a1, b1 = nn.max(0) + 1; lx0, lx1, lz0, lz1 = q[0] + b0 * CS, q[0] + b1 * CS, q[1] + a0 * CS, q[1] + a1 * CS; ddx = {'E': lx0 - (ax0 + ax1) / 2, 'W': (ax0 + ax1) / 2 - lx1, 'S': lz0 - (az0 + az1) / 2, 'N': (az0 + az1) / 2 - lz1}; sd_ = max(ddx, key=lambda t: ddx[t] / (w if t in 'EW' else dd)); sF = {'E': Rr, 'W': (-Rr[0], -Rr[1]), 'S': F, 'N': (-F[0], -F[1])}[sd_]; lw, ld = (lz1 - lz0, lx1 - lx0) if sd_ in 'EW' else (lx1 - lx0, lz1 - lz0)
                    if min(lw, ld) > .7 and ld < 4.2: px, pz = W2((lx0 + lx1) / 2, (lz0 + lz1) / 2); add(b, 'lean', px, pz, sF, lw, ld, max(2.1, min(he - .5, 2.9)), .22 * ld + .12, 0, 'k', m, c, s); done += 1
                cov[j0:j1, i0:i1] = True; continue
            cov[j0:j1, i0:i1] = True
            if done >= 9: continue
            px, pz = W2((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); big = max(qw, qd) >= 1.05 * min(qw, qd); fF = F if qw >= qd * .95 else Rr; hw, hd = (qw, qd) if fF is F else (qd, qw); hr = .30 * hd + .25; hh = he - (.0 if not done else .18 * (done % 3 + 1) * .6)
            hh = min(hh, he + rise - hr - .1) if done else hh; hh = max(2.4, hh); ty = 'i' if hd > 5 and h01('ht', i, done) < .6 else 'k'; add(b, 'house', px, pz, fF, hw, hd, hh, hr, 0, ty, m, c, s); done += 1
    KILL.append(i); return dict(A=A, F=F, c=W2((ax0 + ax1) / 2, az1), w=w, h=P[o0][8] + P[o0][9], k=P[o0][0], cc=W2((ax0 + ax1) / 2, (az0 + az1) / 2))
def dirs(b): C, S = math.cos(b['th']), math.sin(b['th']); return [(C, S), (-C, -S), (-S, C), (S, -C)]
def ctr(b): return (b['lo'][[0, 2]] + b['hi'][[0, 2]]) / 2
def auto(i, s, near):     # 正面の向きの推定
    b = BL[i]
    if i in FRONT: v = DV[FRONT[i]] if isinstance(FRONT[i], str) else (math.sin(math.radians(FRONT[i])), math.cos(math.radians(FRONT[i]))); return max(dirs(b), key=lambda f: f[0] * v[0] + f[1] * v[1])
    B, bs = None, -9; c = ctr(b); sz = max(b['hi'][0] - b['lo'][0], b['hi'][2] - b['lo'][2]) / 2
    for f in dirs(b):
        Rr, F, M, x0, z0 = loc(b, f); nz_, nx_ = M.shape; w, dd = nx_ * CS, nz_ * CS; col_ = M.sum(1) * CS; full = np.nonzero(col_ > .72 * w)[0]; sc = 1.1 * f[1] + .25 * f[0]
        if len(full) and min(w, dd) > 4: bl, fl = full[0] * CS, (nz_ - 1 - full[-1]) * CS; sc += min(3, bl) * .9 - (max(0, fl - 2.6) * 1.0) + (1.0 if .6 <= fl <= 2.6 else 0)
        if min(w, dd) > 3: sc += .8 if w > 1.12 * dd else -.5 if dd > 1.35 * w else 0
        for j in near:     # 後ろに小さい棟（本殿）が並ぶ
            if j == i: continue
            o = ctr(BL[j]) - c; al, la = o[0] * f[0] + o[1] * f[1], o[0] * Rr[0] + o[1] * Rr[1]; jw = min(BL[j]['hi'][0] - BL[j]['lo'][0], BL[j]['hi'][2] - BL[j]['lo'][2])
            if abs(la) < 2 and jw > 1.8 and jw < 2 * sz: sc += 2.2 if -dd / 2 - jw - 7 < al < 0 else 0
        run = 0
        for t in np.arange(dd / 2 + .8, dd / 2 + 16, .8):
            if bk(c[0] + f[0] * t, c[1] + f[1] * t): break
            run = t - dd / 2
            if kd(c[0] + f[0] * t, c[1] + f[1] * t) == 1: run += 3; break
        sc += min(16, run) / 16 * 2.2
        if s != 'j' and run < 2.5: sc -= 1.6
        if sc > bs: B, bs = f, sc
    return B
_sg = [q for q in json.load(open(REPO + '/data/shopfronts.json'))['items'] if q['k'] in 'ft' or re.search('教会|保育|幼稚|会館|ホール|学校|売店|こども園', q.get('tx') or '')]
for i, b in enumerate(BL):
    if b['m'] is None: continue
    C, S = math.cos(b['th']), math.sin(b['th'])
    for q in _sg:
        if not (b['lo'][0] - 1 < q['x'] < b['hi'][0] + 1 and b['lo'][2] - 1 < q['z'] < b['hi'][2] + 1): continue
        u, v = q['x'] * C + q['z'] * S, -q['x'] * S + q['z'] * C; iu, iv = int((u - b['u0']) // CS), int((v - b['v0']) // CS); w_ = int(.7 / CS) + 1
        if b['m'][max(0, iv - w_):max(0, iv + w_ + 1), max(0, iu - w_):max(0, iu + w_ + 1)].any(): MODB.add(i); print('箱のまま（店・会館の看板）', i, q.get('tx'), q['x'], q['z']); break
STAT = collections.Counter(); ROLE = {}
for si, S in enumerate(SI):
    ids = [i for i in S['b'] if BL[i]['m'] is not None and i not in MODB and i not in SKIP]; j = si in JS
    if si in MOD or not ids: STAT['箱のまま'] += len(S['b']); continue
    if not j: ids = [i for i in ids if not BL[i]['proc'] and float(BL[i]['hi'][1] - BL[i]['lo'][1]) < 13]    # LOD2 の寺は、屋根の形が元からある
    else: ids = [i for i in ids if not BL[i]['proc']]
    # LOD2 の建物のかけら（壁の一部だけ）は触らない
    if not ids: continue
    area = {i: BL[i]['m'].sum() * CS * CS for i in ids}; s = 'j' if j else 't'; nm = JN.get(si, '')
    for i in ids: BL[i]['nm'] = nm
    ms = MAIN.get(si); cand = [i for i in ids if KIND.get(i) not in ('house', 'gate', 'honden')]; ms = ms if ms in ids else max(cand, key=lambda i: area[i]) if cand else None
    if ms is not None and area[ms] < 1: ms = None
    F = auto(ms, s, ids) if ms is not None else None; order = ([ms] if ms is not None else []) + sorted((i for i in ids if i != ms), key=lambda i: -area[i]); mr = None
    for i in order:
        if area[i] < .8: continue
        b = BL[i]; w0 = min(b['m'].shape) * CS; k = KIND.get(i); f = None; ext = max(b['m'].shape) * CS
        if i == ms:
            f = F; sep = False
            if j: k = k or 'hall'
            else: k = 'hokora' if area[i] < 16 else 'hall' if area[i] < 420 and (len(ids) > 1 or area[i] < 190) and float(b['hi'][1] - b['lo'][1]) < 11 else 'house'
            for q in ids:     # 本殿が別の棟か
                if q == i or KIND.get(q) in ('house', 'gate'): continue
                o = ctr(BL[q]) - ctr(b); al, la = o[0] * F[0] + o[1] * F[1], o[0] * F[1] - o[1] * F[0]
                if j and abs(la) < 2.2 and -max(b['m'].shape) * CS / 2 - 12 < al < -2 and area[q] > 4: sep = True; KIND.setdefault(q, 'honden'); FRONT.setdefault(q, None)
            mr = emit(i, k, F, s, sep)
        else:
            if mr and j:
                o = ctr(b) - np.array(mr['cc']); al, la = o[0] * mr['F'][0] + o[1] * mr['F'][1], o[0] * mr['F'][1] - o[1] * mr['F'][0]
                if not k and al > 6 and abs(la) < 3 and 12 < area[i] < 62: k = 'gate'
                if k in ('gate', 'honden'): f = mr['F']; f = max(dirs(b), key=lambda q: q[0] * f[0] + q[1] * f[1])
                elif not k and area[i] < 9 and i not in FRONT: f = max(dirs(b), key=lambda q: q[0] * mr['F'][0] + q[1] * mr['F'][1])
            k = k or ('hokora' if area[i] < (16 if not j else 13) else 'house')
            if f is None: f = auto(i, s, ids)
            emit(i, k, f, s)
        ROLE[i] = k; STAT[s + ':' + k] += 1
    if j and mr:
        SF.append([nm, round(mr['c'][0], 1), round(mr['c'][1], 1), round(math.degrees(math.atan2(mr['F'][0], mr['F'][1])), 1), round(mr['w'], 1), round(mr['h'], 1), mr['k']])
# ---- 中心部の神社（LOD2。屋根の三角形から平面形）と、つながった 1 棟（宗忠神社） ----
RT = [(c, pos(c).reshape(-1, 3, 3)) for c in SC['chunks'] if c['layer'] == 'bldg' and c['file'].split('@')[0] in ('bldg_plain', 'bldg_proc')]
def lod2(name, ids, box, k, face, hb, y=None, **kw):
    x0, z0, x1, z1 = box; T = []
    for c, t in RT:
        o = c['origin']
        if abs(o[0] - x0) > 900 or abs(o[2] - z0) > 900 or c['mat'] != 'ortho': continue
        m = t.mean(1); T.append(t[(m[:, 0] > x0) & (m[:, 0] < x1) & (m[:, 2] > z0) & (m[:, 2] < z1)])
    T = np.concatenate(T); th, u0, v0, m = rastri(T); p = T.reshape(-1, 3); b = dict(th=th, u0=u0, v0=v0, m=m, lo=p.min(0) * 1.0, hi=p.max(0), V=T, nm=name, proc=True, box=box); b['lo'][1] = b['hi'][1] - hb; BL.append(b); i = len(BL) - 1; v = DV[face] if isinstance(face, str) else face; f = max(dirs(b), key=lambda q: q[0] * v[0] + q[1] * v[1]); r_ = emit(i, k, f, 'j', kw.get('sep', False)); ROLE[i] = k; STAT['j:' + k + '（LOD2）'] += 1; return r_
def rect(name, r, k, face, hb, s='j', **kw):     # 長方形を直接
    x0, z0, x1, z1 = r; m = np.ones((int((z1 - z0) / CS), int((x1 - x0) / CS)), bool); b = dict(th=0., u0=x0, v0=z0, m=m, lo=np.array([x0, 0, z0]), hi=np.array([x1, hb, z1]), nm=name, proc=False); BL.append(b); i = len(BL) - 1; FACT[i] = kw; r_ = emit(i, k, DV[face], s, kw.get('sep', False)); KILL.pop(); ROLE[i] = k; STAT[s + ':' + k] += 1; return r_
def sf(nm, r): SF.append([nm, round(r['c'][0], 1), round(r['c'][1], 1), round(math.degrees(math.atan2(r['F'][0], r['F'][1])), 1), round(r['w'], 1), round(r['h'], 1), r['k']])
if __name__ == '__main__' and len(sys.argv) > 3 and sys.argv[3] == 'dry': pass
exec(open(__file__.replace('build.py', 'center.py')).read())
# ---- 消す三角形 ----
ck = collections.defaultdict(list); IDX = {}
for i, (c, t) in enumerate(RT): IDX[(c['file'], c['pos'])] = i
kw = collections.Counter()
def inside(b, T, pad=1):
    C, S = math.cos(b['th']), math.sin(b['th']); P_ = pad + 1; m = np.pad(b['m'], P_); mm = m.copy()
    for _ in range(pad): mm = mm | np.roll(mm, 1, 0) | np.roll(mm, -1, 0); mm = mm | np.roll(mm, 1, 1) | np.roll(mm, -1, 1)
    p = T[..., [0, 2]]; u = ((p[..., 0] * C + p[..., 1] * S - b['u0']) / CS).astype(int) + P_; v = ((-p[..., 0] * S + p[..., 1] * C - b['v0']) / CS).astype(int) + P_; ok = (u >= 0) & (v >= 0) & (u < mm.shape[1]) & (v < mm.shape[0]); o = np.zeros(ok.shape, bool); o[ok] = mm[v[ok], u[ok]]; return o.all(1)
ALL = RT + [(c, pos(c).reshape(-1, 3, 3)) for c in SC['chunks'] if c['file'].split('@')[0] in ('bldg_tex', 'bldghi') and any(abs(c['origin'][0] - (BL[i]['lo'][0])) < 900 and abs(c['origin'][2] - BL[i]['lo'][2]) < 900 for i in KILL if BL[i]['proc'])]
CB = [(t.reshape(-1, 3).min(0), t.reshape(-1, 3).max(0)) for c, t in ALL]
for i in KILL:
    b = BL[i]; lo, hi = b['lo'], b['hi']
    for f, p, tr in b.get('parts', []): ck[(f, p)] += tr
    for (c, t), (a, z) in zip(ALL, CB):
        if a[0] > hi[0] or z[0] < lo[0] or a[2] > hi[2] or z[2] < lo[2] or not b['proc'] and (c['mat'] != 'ortho' or 'plain' not in c['file']): continue
        m = t.mean(1); q = np.nonzero((m[:, 0] > lo[0] - .5) & (m[:, 0] < hi[0] + .5) & (m[:, 2] > lo[2] - .5) & (m[:, 2] < hi[2] + .5) & (t[..., 1].min(1) > lo[1] - 4) & (t[..., 1].max(1) < hi[1] + (6 if b.get('more') or c.get('roof') else 3 if b['proc'] else .6)))[0]
        if len(q): q = q[inside(b, t[q], int(1.2 / CS) + 1 if b.get('more') or c.get('roof') else 2 if b['proc'] else 1)]
        if len(q): ck[(c['file'], c['pos'])] += q.tolist(); kw[c['file'].split('@')[0] + ':' + c['mat']] += len(q)
# 宗教施設の印は無いが、社殿の入口の前に付いた小さな箱（向拝と思われる）と、斜面で宙に浮く箱: 消す
XB = [(5774, -571.5, 5778, -570), (-454, 2271, -451.4, 2274.3), (2991.4, 3358.2, 2992.9, 3361.1), (1968.2, 306.5, 1972.7, 310.5), (-2444.9, -4245, -2440.9, -4241)]
# 社殿の 20 m 以内で、底がまるごと地面から浮いている小さな箱（物置など。もとの地図の物）
XB += [(-3184.9, 173.4, -3181.6, 177.9), (-949.8, 3384.8, -946.6, 3387.3), (4577.8, 1005.3, 4582.0, 1008.2), (5883.7, 656.5, 5885.9, 658.3), (-1853.6, -463.2, -1849.7, -460.2), (-1542.5, -2347.9, -1539.6, -2344.8), (2155.1, 819.6, 2157.8, 822.2), (-3857.9, 3975.8, -3855.1, 3979.4), (-3321.9, 166.0, -3316.2, 171.7), (-3281.2, 162.7, -3277.6, 165.8), (-3156.6, 162.4, -3151.6, 168.5), (-2134.2, -2247.0, -2127.8, -2241.9), (-1860.1, -4394.1, -1855.5, -4389.4), (1130.1, 1790.9, 1133.2, 1794.2), (1366.2, 1396.6, 1369.0, 1400.0), (1593.5, 2215.7, 1598.7, 2219.5), (1200.0, 2754.0, 1203.9, 2758.8), (1978.7, 2426.9, 1984.6, 2430.4), (3030.6, 2450.6, 3035.5, 2454.1), (3042.6, 2439.3, 3046.5, 2443.6), (3204.0, -3227.1, 3207.4, -3224.0), (3584.3, -1863.1, 3586.7, -1855.4), (4064.8, -1268.8, 4071.1, -1265.7), (5632.9, -521.8, 5640.2, -518.4), (5890.0, 663.3, 5893.1, 667.9), (6053.6, 101.3, 6058.4, 105.8)]
for c in SC['chunks']:
    if c['file'].split('@')[0] != 'bldg_plain': continue
    for q in XB:
        if abs(c['origin'][0] - q[0]) > 900 or abs(c['origin'][2] - q[1]) > 900: continue
        t = pos(c).reshape(-1, 3, 3); v = np.nonzero((t[..., 0].min(1) > q[0]) & (t[..., 0].max(1) < q[2]) & (t[..., 2].min(1) > q[1]) & (t[..., 2].max(1) < q[3]))[0]
        if len(v): ck[(c['file'], c['pos'])] += v.tolist(); kw['入口の箱'] += len(v)
cnt = {(c['file'], c['pos']): c['count'] // 3 for c in SC['chunks']}; kill = {}
for k, v in sorted(ck.items()): v = sorted(set(v)); kill['%s:%d' % k] = 1 if len(v) == cnt[k] else [b - a for a, b in zip([0] + v, v)]
P.sort(key=lambda p: (round(p[1] // 800), round(p[2] // 800)))
# 歩けない升（建物の 1m の升）のうち、作り直した建物の外になる所を開ける: 向拝の下・門の真ん中・縁の前。[升の行, 始まりの列, 長さ, …]
_d = SC['drive']; _n = _d['nx'] * _d['nz']; BB = np.unpackbits(np.frombuffer(buf('drive'), np.uint8, _d['bnz'] * _d['brow'], 3 * _n).reshape(_d['bnz'], _d['brow']), axis=1, bitorder='big')
DBG = 0; OPEN = set()
def shut(j, k): return BB[j, k] or K[j // 2, k // 2] == 9     # 歩けない: 1m の升か、2m の区分が建物
def solid(x, z):
    for p in P:
        dx, dz = x - p[1], z - p[2]
        if abs(dx) > 40 or abs(dz) > 40: continue
        t = math.radians(p[5]); lx, lz = dx * math.cos(t) - dz * math.sin(t), dx * math.sin(t) + dz * math.cos(t); w, d = p[6] / 2, p[7] / 2
        if p[0] == 'gate':
            if abs(lx) < w - .3 and abs(lz) < d - .3 and abs(lx) > min(1.45, max(1.0, (w - .8) * .36)): return True
        elif abs(lx) < w - .1 and -d + .1 < lz < d - (.35 if p[0] == 'hall' else .1): return True
    return False
for i in KILL:
    b = BL[i]; C, S = math.cos(b['th']), math.sin(b['th']); m = b['m']; nv, nu = m.shape; cu, cv = b['u0'] + nu * CS / 2, b['v0'] + nv * CS / 2; cx, cz = cu * C - cv * S, cu * S + cv * C; r = math.hypot(nu, nv) * CS / 2 + 1.5
    for j in range(int(cz - r - _d['z0']), int(cz + r - _d['z0']) + 1):
        for k in range(int(cx - r - _d['x0']), int(cx + r - _d['x0']) + 1):
            if not (0 <= j < _d['bnz'] and 0 <= k < _d['bnx']) or not shut(j, k): continue
            x, z = _d['x0'] + k + .5, _d['z0'] + j + .5; u, v = x * C + z * S, -x * S + z * C; iu, iv = int((u - b['u0']) // CS), int((v - b['v0']) // CS); q = int(1.1 / CS) + 1
            if m[max(0, iv - q):max(0, iv + q + 1), max(0, iu - q):max(0, iu + q + 1)].any() and not solid(x, z): OPEN.add((j, k))
for q in XB:
    for x in np.arange(q[0] - .5, q[2] + 1, .5):
        for z in np.arange(q[1] - .5, q[3] + 1, .5):
            j, k = int(z - _d['z0']), int(x - _d['x0'])
            if shut(j, k) and not solid(x, z): OPEN.add((j, k))
for p in P:
    if p[0] not in ('gate', 'hall'): continue
    t = math.radians(p[5]); w, d = p[6] / 2, p[7] / 2; ko = (p[15].get('ko') if len(p) > 15 else None) or [0, 0, 0]
    g_ = min(1.45, max(1.0, (w - .8) * .36)) if p[0] == 'gate' else 1.6; lo_, hi_, cx_ = (-d - 3, d + 3, 0) if p[0] == 'gate' else (d - .3, d + ko[2] + 3, ko[0])
    for lz in np.arange(lo_, hi_, .4):
        for lx in np.arange(-g_, g_ + .01, .35):
            x, z = p[1] + (lx + cx_) * math.cos(t) + lz * math.sin(t), p[2] - (lx + cx_) * math.sin(t) + lz * math.cos(t); j, k = int(z - _d['z0']), int(x - _d['x0'])
            if 0 <= j < _d['bnz'] and 0 <= k < _d['bnx'] and shut(j, k) and not solid(_d['x0'] + k + .5, _d['z0'] + j + .5): OPEN.add((j, k))
_o = np.array(sorted(OPEN)); _ox, _oz = _d['x0'] + _o[:, 1] + .5, _d['z0'] + _o[:, 0] + .5; _in = np.zeros(len(_o), bool)
for c, t in RT:
    if c['mat'] not in ('ortho', 'kawara', 'wafu'): continue
    a, z = t.reshape(-1, 3).min(0), t.reshape(-1, 3).max(0); q = np.nonzero((_ox > a[0]) & (_ox < z[0]) & (_oz > a[2]) & (_oz < z[2]) & ~_in)[0]
    if not len(q): continue
    dead = set(ck.get((c['file'], c['pos']), [])); live = t[[n_ for n_ in range(len(t)) if n_ not in dead]]; live = live[live[..., 1].max(1) > ht(float(c['origin'][0]), float(c['origin'][2])) - 40]; _u, _v = live[:, 1] - live[:, 0], live[:, 2] - live[:, 0]; live = live[np.abs(_u[:, 0] * _v[:, 2] - _u[:, 2] * _v[:, 0]) > .1]
    for n_ in q:
        x, z_ = _ox[n_], _oz[n_]; A, B_, C_ = live[:, 0], live[:, 1], live[:, 2]; e = lambda p, r_: (r_[:, 0] - p[:, 0]) * (z_ - p[:, 2]) - (r_[:, 2] - p[:, 2]) * (x - p[:, 0]); d1, d2, d3 = e(A, B_), e(B_, C_), e(C_, A)
        h_ = (((d1 >= 0) & (d2 >= 0) & (d3 >= 0)) | ((d1 <= 0) & (d2 <= 0) & (d3 <= 0))) if len(live) else np.zeros(1, bool)
        if h_.any() and live[h_][..., 1].max() > ht(x, z_) + 1.2: _in[n_] = True
        if DBG and h_.any() and abs(x - 1066) < 4 and abs(z_ + 236) < 4: print('dbg', x, z_, c['file'], c['pos'], c['mat'], live[h_][..., 1].max(), ht(x, z_))
print('ほかの建物の中なので開けない', int(_in.sum())); OPEN = {tuple(v) for v in _o[~_in].tolist()}
OP = []
for j, k in sorted(OPEN):
    if OP and OP[-1][0] == j and OP[-1][1] + OP[-1][2] == k: OP[-1][2] += 1
    else: OP.append([j, k, 1])
print('開ける升', len(OPEN), len(OP))
# 消した屋根のうち、新しい建物が無い所（確かめ用）
_G = set()
for c, t in RT:
    d_ = ck.get((c['file'], c['pos']))
    if not d_ or c['mat'] not in ('ortho', 'kawara', 'wafu'): continue
    for v in t[sorted(set(d_))]:
        n_ = 1 + int(np.ptp(v[:, [0, 2]], axis=0).max())
        for i_ in range(n_ + 1):
            for j_ in range(n_ + 1 - i_): q = v[0] + (v[1] - v[0]) * i_ / n_ + (v[2] - v[0]) * j_ / n_; _G.add((int(q[0] // 1), int(q[2] // 1)))
def cov(x, z):
    for p in _Q.get((int(x // 40), int(z // 40)), []):
        dx, dz = x - p[1], z - p[2]; t = math.radians(p[5])
        if abs(dx * math.cos(t) - dz * math.sin(t)) < p[6] / 2 + 1 and abs(dx * math.sin(t) + dz * math.cos(t)) < p[7] / 2 + 1 + (p[15].get('ko', [0, 0, 0])[2] if len(p) > 15 else 0): return True
    return False
_Q = collections.defaultdict(list)
for p in P:
    for a_ in (-1, 0, 1):
        for b_ in (-1, 0, 1): _Q[(int(p[1] // 40) + a_, int(p[2] // 40) + b_)].append(p)
_L = [(x, z) for x, z in _G if not cov(x + .5, z + .5)]; _K = collections.Counter((x // 12 * 12, z // 12 * 12) for x, z in _L); print('建物が無くなった所 m2', len(_L), [(k_, v_) for k_, v_ in _K.most_common(14)])
# 石垣の前庭と石段が、道・ほかの建物・線路にかからないようにする。かかるなら石段を急にし、それでもだめなら石段をやめて前庭を縮める
_own = {(o[0], o[1] + i) for o in OP for i in range(o[2])}; _cnt = collections.Counter()
def _hit(p, a, c, w, off=0):
    t = math.radians(p[5]); sn, cs = math.sin(t), math.cos(t)
    for d in np.arange(p[7] / 2 + a, p[7] / 2 + c + .01, .4):
        for v in np.linspace(-w / 2, w / 2, max(3, int(w / .5) + 1)):
            x, z = p[1] + sn * d + cs * (v + off), p[2] + cs * d - sn * (v + off)
            if kd(x, z) in (1, 2) or (bk(x, z) and (int(z + 4692), int(x + 4048)) not in _own): return True
    return False
for p in P:     # 横に傾いた所: 前庭の隅が宙に浮くなら、ここも石垣の前庭にする
    if p[0] not in ('hall', 'honden') or len(p) > 15 and ('tr' in p[15] or 'r' in p[15]): continue
    t = math.radians(p[5]); sn, cs = math.sin(t), math.cos(t); e = 1.3 + ((p[15].get('ko') if len(p) > 15 else None) or [0, 0, 0])[2]
    if p[3] - min(ht(p[1] + sn * (p[7] / 2 + e) + cs * v, p[2] + cs * (p[7] / 2 + e) - sn * v) for v in (-p[6] / 2, 0, p[6] / 2)) > .5:
        if len(p) < 16: p.append({})
        p[15]['tr'] = [round(e, 2), 0]; _cnt['横の斜面'] += 1
for p in P:
    if len(p) < 16 or 'tr' not in p[15]: continue
    e = p[15]['tr'][0]; t = math.radians(p[5]); sn, cs = math.sin(t), math.cos(t); off = (p[15].get('ko') or [0])[0]; sw = min(2.6, p[6] * .6) + .5; ok = None
    if not _hit(p, .8, e, p[6] + .6):
        for r in (1.35, 1.15, 1.):
            g_ = 1.
            for _ in range(14): d = p[7] / 2 + e + g_ * r; g_ = max(.2, .5 * g_ + .5 * (p[3] - ht(p[1] + sn * d + cs * off, p[2] + cs * d - sn * off)))
            d = p[7] / 2 + e + g_ * r
            if g_ < (3 if p[0] == 'hokora' else 9) and abs(p[3] - g_ - ht(p[1] + sn * d + cs * off, p[2] + cs * d - sn * off)) < .25 and not _hit(p, e, e + g_ * r + .4, sw, off): ok = [e, round(g_, 2), r]; break
    if not ok:
        while e > .7 and _hit(p, .5, e, p[6] + .6): e -= .2
        if e > .7: ok = [round(e, 2), 0, 1]
    _cnt['石段' if ok and ok[1] else '前庭だけ' if ok else 'なし'] += 1
    if ok and ok[1] < .45: ok = [ok[0], 0, 1]
    if ok:     # 4 つ目: 前庭の石垣の深さ（四隅と前の端の地面まで）
        p[15]['tr'] = ok + [round(max(.3, p[3] - min(ht(p[1] + sn * d + cs * v, p[2] + cs * d - sn * v) for d in (0, p[7] / 2, p[7] / 2 + ok[0]) for v in (-p[6] / 2 - .3, 0, p[6] / 2 + .3))) + .4, 2)]
    else:     # 前がすぐ道など: 石段も前庭も置けない。前の地面が低い時は、柱で張り出した縁だけにする（木の階段と向拝は付けない）
        del p[15]['tr']; d = p[7] / 2 + 1.3
        if p[3] - min(ht(p[1] + sn * d + cs * v, p[2] + cs * d - sn * v) for v in (-1.5, 0, 1.5)) > .6: p[15].pop('ko', None); p[15]['ns'] = 1; _cnt['階段なし'] += 1; print('  階段なし', p[:4], p[14])
print('斜面の社', dict(_cnt))
# 正面の点を、参拝する所（向拝か階段の前の端の真ん中）に合わせる
for q in SF:
    best = None
    for p in P:
        if p[0] not in ('hall', 'honden', 'hokora') or abs((p[5] - q[3] + 180) % 360 - 180) > 12: continue
        t = math.radians(p[5]); sn, cs = math.sin(t), math.cos(t); ko = (p[15].get('ko') if len(p) > 15 else None) or [0, 0, 0]
        ex, ez = p[1] + ko[0] * cs + (p[7] / 2 + ko[2]) * sn, p[2] - ko[0] * sn + (p[7] / 2 + ko[2]) * cs; d = math.hypot(ex - q[1], ez - q[2]) + (0 if p[0] == 'hall' else 1.5)
        if d < 9 and (best is None or d < best[0]): best = (d, ex, ez, p)
    if best: q[1], q[2], q[3], q[4], q[6] = round(best[1], 1), round(best[2], 1), best[3][5], best[3][6], best[3][0]
print('正面を合わせた残り', [q for q in SF if q[6] not in ('hall', 'honden', 'hokora')])
# 水面の升（もとの地図の 4 m の升）のうち、社殿の下・まわり 2 m と、正面の前の参道（水が 4 m 以内から始まる時だけ、幅は社殿、長さ 14 m）を陸にする
_W = np.frombuffer(raw[n * 5:n * 7], np.int16).reshape(nz, nx); _dry = set()
def _wet(x, z): i, j = int((x - g['x0']) // g['step']), int((z - g['z0']) // g['step']); return (j, i) if 0 <= j < nz and 0 <= i < nx and _W[j, i] != -32768 else None
for p in P:
    t = math.radians(p[5]); sn, cs = math.sin(t), math.cos(t); w, d_ = p[6] / 2 + 2, p[7] / 2 + 2; x2 = p[15] if len(p) > 15 else {}
    A_ = [(u, v) for u in np.linspace(-w, w, max(3, int(w) + 1)) for v in np.linspace(-d_, d_, max(3, int(d_) + 1))]
    if p[0] in ('hall', 'gate') and any(_wet(p[1] + sn * v, p[2] + cs * v) for v in np.arange(p[7] / 2, p[7] / 2 + 4.1, .5)): A_ += [(u, v) for u in np.linspace(-w, w, int(w) + 3) for v in np.arange(d_, d_ + 12.1, 1)]
    for u, v in A_:
        c = _wet(p[1] + cs * u + sn * v, p[2] - sn * u + cs * v)
        if c: _dry.add(c[0] * nx + c[1])
_dry = sorted(_dry); print('陸にする水の升', len(_dry))
json.dump({'dry': [int(b - a) for a, b in zip([0] + _dry, _dry)], 'note': '神社・寺の建物の形（推定を含む）。平面形・高さ: PLATEAU 岡山市（CC BY 4.0）、名前: © OpenStreetMap contributors（ODbL）。tools/pipeline/shrine', 's': SF, 'b': P, 'open': sum(OP, []), 'kill': kill}, open(REPO + '/data/shrine.json', 'w'), ensure_ascii=False, separators=(',', ':'))
pickle.dump((ROLE, KILL, SF), open(WORK + '/role.pkl', 'wb'))
print(dict(STAT)); print('部分', len(P), collections.Counter(p[0] for p in P)); print('正面', len(SF), '消す', sum(len(set(v)) for v in ck.values()), '丸ごと', sum(v == 1 for v in kill.values()), '屋根ほか', dict(kw))
