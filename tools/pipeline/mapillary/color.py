"""v144: 選んだ Mapillary の 360° 写真（CC BY-SA 4.0）から、建物ごとの壁の色を取る。
使い方: MLY_TOKEN_FILE=... python3 color.py segs.pkl sel.pkl OUT.pkl [N]
写真は保存しない（読み込んで色を取ったら捨てる）。壁の 3m より上（車・人を避ける）、他の建物に隠れる所は除き、
木（緑）・空・窓（暗い所）を除いた画素の中央値。"""
import sys, os, io, json, pickle, subprocess, threading, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy import ndimage
from shapely import STRtree, LineString, linestrings
S = pickle.load(open(sys.argv[1], 'rb')); SEL = pickle.load(open(sys.argv[2], 'rb')); OUT = sys.argv[3] if len(sys.argv) > 3 else None
N = int(sys.argv[4]) if len(sys.argv) > 4 else 0
DBG = os.environ.get('DBG')
TOK = open(os.environ.get('MLY_TOKEN_FILE', '/tmp/mly_token')).read().strip()
CAMH = 2.3
W3 = np.array([0.30, 0.59, 0.11], np.float32)
segA = np.array([s for b in S for s in b['segs']], float); segB = np.array([bi for bi, b in enumerate(S) for s in b['segs']])
OG = np.load(os.environ.get('OCC', '/tmp/mly/occ.npz')); OLO = OG['LO'].astype(np.float32); OHI = OG['HI'].astype(np.float32); OX0 = float(OG['X0']); OZ0 = float(OG['Z0']); ON = OLO.shape[0]
def occ_grid(cam, P, yc):
    """木・高架・橋・アーケードに隠れるか（1m 格子の高さの範囲に光線が入るか）"""
    d = np.hypot(P[:, 0] - cam[0], P[:, 1] - cam[1]); occ = np.zeros(len(P), bool)
    for i in range(len(P)):
        t = np.arange(1.0, d[i] * 0.95 - 0.5, 0.7) / d[i]
        if not len(t): continue
        x = cam[0] + t * (P[i, 0] - cam[0]); z = cam[1] + t * (P[i, 1] - cam[1]); y = yc + t * (P[i, 2] - yc)
        ix = (x - OX0).astype(int); iz = (z - OZ0).astype(int); ok = (ix >= 0) & (ix < ON) & (iz >= 0) & (iz < ON)
        lo = OLO[iz[ok], ix[ok]]; hi = OHI[iz[ok], ix[ok]]
        if ((y[ok] >= lo - 0.3) & (y[ok] <= hi + 0.3)).any(): occ[i] = True
    return occ
TREE = STRtree(linestrings(np.stack([segA[:, 0:2], segA[:, 2:4]], 1)))
def occluded(cam, P, bi, yc):
    """cam=(x,z), P=(k,3) points; True where another building's wall crosses the ray above the ray height"""
    rays = linestrings(np.stack([np.repeat([cam], len(P), 0), P[:, :2]], 1))
    pr, tr = TREE.query(rays, predicate='intersects')
    occ = np.zeros(len(P), bool)
    if len(pr) == 0: return occ
    keep = segB[tr] != bi; pr, tr = pr[keep], tr[keep]
    if len(pr) == 0: return occ
    # 交点の位置 t（カメラ 0 → 点 1）
    p0 = np.array(cam)[None]; d = P[pr, :2] - p0
    a = segA[tr, 0:2]; e = segA[tr, 2:4] - a
    den = d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]; den[np.abs(den) < 1e-9] = 1e-9
    t = ((a[:, 0] - p0[0, 0]) * e[:, 1] - (a[:, 1] - p0[0, 1]) * e[:, 0]) / den
    yr = yc + t * (P[pr, 2] - yc)
    hit = (t < 0.97) & (segA[tr, 5] > yr) & (segA[tr, 4] < yr + 0.5)
    np.logical_or.at(occ, pr[hit], True)
    return occ
def fetch_urls(ids):
    r = subprocess.run(['curl', '-s', '-m', '60', '-H', 'Authorization: OAuth ' + TOK,
                        'https://graph.mapillary.com/images?image_ids=' + ','.join(ids) + '&fields=id,thumb_2048_url'], capture_output=True)
    return {e['id']: e.get('thumb_2048_url') for e in json.loads(r.stdout)['data']}
RES = {}; LK = threading.Lock(); cnt = [0, 0]
def work(item):
    pid, url = item
    if not url: return
    for t in range(3):
        r = subprocess.run(['curl', '-s', '-m', '60', url], capture_output=True)
        try: im = np.asarray(Image.open(io.BytesIO(r.stdout)).convert('RGB'), np.float32) / 255.0; break
        except Exception: im = None
    if im is None: cnt[1] += 1; return
    H, W, _ = im.shape; m = SEL['meta'][pid]
    # 空: 上の端につながる、明るく色の薄い（または青い）なめらかな所（電線は越えてつながる）
    top = im[:H // 2:2, ::2]; Lm = top @ W3; sat = top.max(2) - top.min(2)
    like = ((Lm > 0.72) & (sat < 0.12)) | ((top[..., 2] > top[..., 0] + 0.08) & (top[..., 2] > top[..., 1]) & (Lm > 0.35))
    gy = np.zeros_like(Lm); gy[1:-1] = np.abs(Lm[2:] - Lm[:-2]); gx = np.abs(np.roll(Lm, -1, 1) - np.roll(Lm, 1, 1))
    lab, _ = ndimage.label(ndimage.binary_closing(like & (np.maximum(gx, gy) < 0.025), iterations=2))
    ids = np.unique(lab[:max(2, lab.shape[0] // 6)]); ids = ids[ids > 0]
    sk = ndimage.binary_dilation(np.isin(lab, ids), iterations=1)
    sky = np.zeros((H, W), bool); sky[:H // 2] = np.repeat(np.repeat(sk, 2, 0), 2, 1)[:H // 2, :W]; cx, cz = m['pos']; hd = m['hd']
    for bi, si in SEL['sel'][pid]:
        s = S[bi]['segs'][si]; y0, y1 = s[4], s[5]
        top = min(y1 - 0.8, y0 + 30.0)
        if top < y0 + 3.0: continue
        ts = np.linspace(0.12, 0.88, 9); hs = np.linspace(y0 + 3.0, top, max(2, min(8, int((top - y0 - 3) / 1.5) + 1)))
        TT, HH = np.meshgrid(ts, hs)
        P = np.stack([s[0] + (s[2] - s[0]) * TT.ravel(), s[1] + (s[3] - s[1]) * TT.ravel(), HH.ravel()], 1)
        yc = y0 + CAMH
        occ = occluded((cx, cz), P, bi, yc)
        occ[~occ] = occ_grid((cx, cz), P[~occ], yc)
        P = P[~occ]
        if len(P) < 4: continue
        dx = P[:, 0] - cx; dz = P[:, 1] - cz; dy = P[:, 2] - yc
        az = np.degrees(np.arctan2(dx, -dz)); el = np.degrees(np.arctan2(dy, np.hypot(dx, dz)))
        u = (((az - hd) / 360.0 + 0.5) % 1.0) * W; v = (0.5 - el / 180.0) * H
        px = []; kk = []
        for uu, vv in zip(u.astype(int), v.astype(int)):
            if 2 <= vv < H - 2 and not sky[vv - 2:vv + 3, uu % W].any(): px.append(im[vv - 1:vv + 2, np.arange(uu - 1, uu + 2) % W].reshape(-1, 3)); kk.append((uu, vv))
        if not px: continue
        p = np.concatenate(px)
        if DBG: RES.setdefault('dbg', []).append((pid, bi, si, [a for a, b in kk], [b for a, b in kk], im))
        with LK: RES.setdefault(bi, []).append((pid, p, len(P) / max(1, len(TT.ravel()))))
    cnt[0] += 1
def clean(p):
    L_ = p @ W3
    veg = (p[:, 1] > p[:, 0] + 0.03) & (p[:, 1] > p[:, 2] + 0.02)
    sky = (p[:, 2] > p[:, 0] + 0.10) & (L_ > 0.55)
    return p[~veg & ~sky], (veg | sky).mean()
def view_color(p):
    L_ = p @ W3
    dark = (L_ < np.median(L_) * 0.62) | ((p[:, 2] > p[:, 0] + 0.06) & (L_ < np.median(L_) * 0.85))
    wallp = p[~dark] if (~dark).sum() > 20 else p
    return np.median(wallp, 0), float(dark.mean()), float(np.median(np.abs(wallp @ W3 - np.median(wallp @ W3))))
def view_stats(L):
    """写真ごとの集計（あとで summarize でまとめ直せるよう保存する）"""
    V = {}
    for pid, p, vis in L: V.setdefault(pid, []).append(p)
    out = []
    for pid, ps in V.items():
        p0 = np.concatenate(ps); p, bad = clean(p0)
        if len(p) < 30: continue
        c, g, mad = view_color(p); out.append(dict(pid=pid, c=tuple(map(float, c)), g=g, mad=mad, n=len(p), bad=float(bad)))
    return out
def summarize(views, yr=None):
    """色み（明るさで割った色）は写真どうしの中央値、明るさは写真の 75% 点（日陰・逆光で暗く写るのは明るさを下げる方向だけなので）。
    色みが他と食い違う写真は外す。写真 1 枚だけのときは、ばらつきが小さく木や空の少ない時だけ"""
    views = [v for v in views if v['bad'] < 0.5 and v['n'] >= 40]
    if not views: return None
    C = np.array([v['c'] for v in views]); L = C @ W3; ch = C / np.maximum(L, 0.03)[:, None]
    med = np.median(ch, 0); ok = np.abs(ch - med).max(1) < 0.10
    if len(views) == 1:
        if views[0]['mad'] > 0.08: return None
    elif ok.sum() < 2: return None
    lum = float(np.percentile(L[ok], 75)); chm = np.median(ch[ok], 0)
    return dict(wall=tuple(np.clip(chm * lum, 0, 1)), glass=float(np.median([v['g'] for v, k in zip(views, ok) if k])), nv=int(ok.sum()))
def main():
    ids = list(SEL['sel'].keys())
    if N: ids = ids[:N]
    pairs = []
    with ThreadPoolExecutor(8) as ex:
        for d in ex.map(fetch_urls, [ids[i:i + 50] for i in range(0, len(ids), 50)]): pairs += list(d.items())
    print('urls', len(pairs), flush=True)
    with ThreadPoolExecutor(12) as ex:
        for i, _ in enumerate(ex.map(work, pairs)):
            if i % 1000 == 0: print(i, 'ok', cnt[0], 'fail', cnt[1], 'bld', len(RES), flush=True)
    out = []
    for bi, L in RES.items():
        if bi == 'dbg': continue
        out.append(dict(id=S[bi]['id'], bi=bi, segs=S[bi]['segs'], views=view_stats(L)))
    pickle.dump(out, open(OUT, 'wb')); print('buildings with views', len(out))
if __name__ == '__main__' and OUT: main()
