"""v121: 作り直した橋（data/bridges.json）の床版が、橋の上の高い道（走行格子の車道の升で地面より 2m 以上高い所）より狭い所を広げる（wl / wr）。

利用者の報告: 「粗さがひとつも残らずに全てが完璧に綺麗になるまで」。首部大橋（-1932,-1816）など、橋のたもとで車線が増える・導流帯の
ある所で床版の幅（bridge_kit の見積り・bridge_width_fix の車線の幅）が道より狭く、床版の外に残った PLATEAU の路面が 0.5〜1.3m 食い違って、
車道の真ん中に縁の壁の板・のこぎり歯の導流帯が立っていた。
直し方: 床版の外 8m 以内で、地面より 2m 以上高い車道の升（縦断の高さとの差 TOL 以内）を、その横の位置まで床版に含める（升の外の縁 +1.0m。升の中心が床版の縁から 1m 以上外の時だけ）。
      前後 2 点でならす（最大をとってから平均）。広げるのは最大 8m、全体の半幅は 16m まで。欄干の無い側（ol/or）も同じ。
使い方: python3 tools/pipeline/bk_widen.py data   （bridge_width_fix.py の後）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rail_clearance as RC

DATA = sys.argv[1] if len(sys.argv) > 1 else "data"
TOL = float(os.environ.get("BKW_TOL", "1.0")); EXT = 8.0; WMAX = 16.0; MARG = 1.0
RC.DATA = DATA
D = RC.load_drive(); s = D["s"]; H = D["H"] / 100.; K = D["K"]; G = D["pred"] / 100.
J = json.load(open(os.path.join(DATA, "bridges.json"))); B = J["b"]
el = (K == 1) & (H > G + 2.0)
j, i = np.nonzero(el); X = s["x0"] + i * s["step"] + s["step"] / 2; Z = s["z0"] + j * s["step"] + s["step"] / 2; Hh = H[j, i]
ct = cKDTree(np.c_[X, Z])
PRE = []; tot = 0; nb = 0
for b in B:
    p = np.array(b["p"], float).reshape(-1, 3); n = len(p)
    if n < 2: continue
    t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    PRE.append((b, p, t))
# 全部の床版の今の範囲（ほかの橋が既に覆う升は広げない）
def covered(px, pz, ph):
    c = np.zeros(len(px), bool)
    for b, p, t in PRE:
        wl = np.array(b["wl"]) / 100; wr = np.array(b["wr"]) / 100
        bt = cKDTree(p[:, [0, 2]]); d, k = bt.query(np.c_[px, pz], distance_upper_bound=WMAX + 4)
        ok = np.isfinite(d); kk = np.minimum(k, len(p) - 1)
        vx = px - p[kk, 0]; vz = pz - p[kk, 2]; lat = -vx * t[kk, 1] + vz * t[kk, 0]; lon = vx * t[kk, 0] + vz * t[kk, 1]
        c |= ok & (np.abs(lon) < 2.5) & (lat <= wl[kk] + 0.3) & (-lat <= wr[kk] + 0.3) & (np.abs(ph - p[kk, 1]) < 2.5)
    return c
COV = covered(X, Z, Hh)
for b, p, t in PRE:
    n = len(p); wl = np.array(b["wl"], float) / 100; wr = np.array(b["wr"], float) / 100
    nl = wl.copy(); nr = wr.copy()
    for k in range(n):
        idx = ct.query_ball_point([p[k, 0], p[k, 2]], WMAX + 2)
        if not idx: continue
        idx = np.array(idx); idx = idx[~COV[idx]]
        if not len(idx): continue
        vx = X[idx] - p[k, 0]; vz = Z[idx] - p[k, 2]; lat = -vx * t[k, 1] + vz * t[k, 0]; lon = vx * t[k, 0] + vz * t[k, 1]
        m = (np.abs(lon) < 1.5) & (np.abs(Hh[idx] - p[k, 1]) < TOL)
        L = lat[m & (lat > wl[k] + 1.0)]; R = -lat[m & (-lat > wr[k] + 1.0)]
        # 床版の縁から途切れずに続く升だけ（2.9m 以上の隙間があれば止める）
        def reach(v, w0):
            v = np.sort(v); r = w0 + 1.0
            for a in v:
                if a - r > 2.9: break
                r = max(r, a)
            return r
        if len(L): nl[k] = min(wl[k] + EXT, WMAX, max(nl[k], reach(L, wl[k]) + MARG)) if reach(L, wl[k]) > wl[k] else nl[k]
        if len(R): nr[k] = min(wr[k] + EXT, WMAX, max(nr[k], reach(R, wr[k]) + MARG)) if reach(R, wr[k]) > wr[k] else nr[k]
    if np.any(nl > wl + 0.05) or np.any(nr > wr + 0.05):
        nl = wl + np.maximum(0, ndimage.uniform_filter1d(ndimage.maximum_filter1d(nl - wl, 5), 3)); nr = wr + np.maximum(0, ndimage.uniform_filter1d(ndimage.maximum_filter1d(nr - wr, 5), 3))   # 広げた分をならす
        ch = int(np.sum(nl > wl + 0.05) + np.sum(nr > wr + 0.05)); tot += ch; nb += 1
        b["wl"] = [int(round(v * 100)) for v in nl]; b["wr"] = [int(round(v * 100)) for v in nr]
        print(b.get("n"), b.get("kind"), "samples widened", ch, "max +%.1f" % max(np.max(nl - wl), np.max(nr - wr)))
json.dump(J, open(os.path.join(DATA, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("bridges", nb, "samples", tot)
