"""v231: 路線バスの経路が路面電車の線路の上を（同じ向きに）長く走る所を、線路の横（車の右折車線の位置）へずらす。

柳川の手前で、新岡山港・宇野方面の系統が右折のために線路の上へ寄り、電車の前を 40m ほど走っていた。
徒歩モードで乗る電車の前にバスが入ってきて、電車がつかえる原因になっていた（動画の 3:59・4:42 の場面）。

やり方: 経路を 1m ごとに見て、線路から 2.4m より近く（電車とバスの車体が重なる）、線路と同じ（または逆の）向きに 15m 以上続く所を探す。
そこは、入ってくる前にいた側へ、線路の中心から 3.4m（柳川の手前の車の右折車線と同じ）離した位置に置き直す。
線路を横切るだけの所（向きが斜め）は変えない。停留所と信号の位置（経路上の距離）は、経路が伸び縮みしたぶんだけ直す。

使い方: python3 tools/work/bus/keep_off_track_v231.py data/bus_routes.json data/routes.json
"""
import json, sys
import numpy as np

KEEP = 3.4      # 線路の中心から離す距離（m）
NEAR = 2.4      # これより近ければ「線路の上」とみなす（電車の半幅 1.2m ＋ バスの半幅 1.25m）
RUN = 15.0      # これより長く線路の上を走る所だけ直す
DIRK = 0.8      # 線路と同じ向きとみなす cos

def cum(P):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]

class Track:
    def __init__(self, pts):
        self.P = np.array(pts)[:, [0, 2]]; self.s = cum(self.P)
        a = self.P[:-1]; b = self.P[1:]; self.a = a; self.ab = b - a; self.L2 = (self.ab ** 2).sum(1) + 1e-12
    def proj(self, q):
        t = np.clip(((q - self.a) * self.ab).sum(1) / self.L2, 0, 1); pr = self.a + self.ab * t[:, None]
        d = np.hypot(*(pr - q).T); i = d.argmin(); u = self.ab[i] / np.sqrt(self.L2[i]); v = q - pr[i]
        arc = self.s[i] + t[i] * np.sqrt(self.L2[i])
        return pr[i], u, u[0] * v[1] - u[1] * v[0], arc

def fix_route(r, tracks, log):
    P3 = np.array(r['path'], float); P = P3[:, [0, 2]]; s = cum(P); total = s[-1]
    S = np.arange(0, total, 1.0)
    X = np.interp(S, s, P[:, 0]); Z = np.interp(S, s, P[:, 1]); Y = np.interp(S, s, P3[:, 1])
    Q = np.c_[X, Z]
    changed = False
    for tk, T in tracks.items():
        pr = []; us = []; lat = []; inside = []
        for q in Q:
            a, u, l, arc = T.proj(q); pr.append(a); us.append(u); lat.append(l); inside.append(1.0 < arc < T.s[-1] - 1.0)
        pr = np.array(pr); us = np.array(us); lat = np.array(lat); inside = np.array(inside)   # 線路の端より先は数えない
        d = np.gradient(Q, axis=0); d /= (np.hypot(*d.T)[:, None] + 1e-9)
        cosd = (d * us).sum(1)
        on = (np.abs(lat) < NEAR) & (np.abs(cosd) > DIRK) & inside
        i = 0
        while i < len(S):
            if not on[i]: i += 1; continue
            j = i
            while j + 1 < len(S) and on[j + 1]: j += 1
            if S[j] - S[i] >= RUN:
                k = i
                while k > 0 and abs(lat[k]) < NEAR + 2 and abs(cosd[k]) > DIRK: k -= 1   # 寄ってくる前
                sg = np.sign(lat[k]) or -1.0
                # 前後に、向きが線路と同じで、より近い所を含めて置き直す
                a0 = i
                while a0 > 0 and i - a0 < 40 and abs(cosd[a0 - 1]) > DIRK and sg * lat[a0 - 1] < KEEP: a0 -= 1   # 寄り始めから（40m まで）
                b0 = j
                while b0 + 1 < len(S) and b0 - j < 40 and abs(cosd[b0 + 1]) > DIRK and sg * lat[b0 + 1] < KEEP: b0 += 1
                for m in range(a0, b0 + 1):
                    nl = np.array([-us[m][1], us[m][0]])   # lat が正の向き（進む向きの右。この地図は +x が左）
                    Q[m] = pr[m] + nl * (sg * KEEP)
                log.append('%s: 経路 %.0f〜%.0fm（%s の線路の上 %.0fm）を、線路の%s %.1fm へ' % (
                    r['key'], S[a0], S[b0], tk, S[j] - S[i], '左' if sg < 0 else '右', KEEP))
                changed = True
            i = j + 1
    if not changed: return False
    # 置き直した所だけ 1m の点で入れ、ほかは元の点を残す
    moved = np.hypot(*(Q - np.c_[X, Z]).T) > 0.01
    keep = []
    for idx, ss in enumerate(s):
        m = int(round(min(ss, S[-1])))
        lo, hi = max(0, m - 2), min(len(S) - 1, m + 2)
        if not moved[lo:hi + 1].any(): keep.append(('o', ss, P3[idx].tolist()))
    for m in np.where(moved)[0]:
        keep.append(('n', S[m], [round(float(Q[m, 0]), 2), round(float(Y[m]), 2), round(float(Q[m, 1]), 2)]))
    keep.sort(key=lambda x: x[1])
    newP = np.array([k[2] for k in keep]); oldS = np.array([k[1] for k in keep]); newS = cum(newP[:, [0, 2]])
    remap = lambda a: float(np.interp(a, oldS, newS))
    r['path'] = [[round(v, 2) for v in p] for p in newP.tolist()]
    for st in r['stops']: st['arc'] = round(remap(st['arc']), 1)
    for sg_ in r.get('signals') or []:
        for key in ('s', 'stop'):
            if key in sg_ and sg_[key] is not None: sg_[key] = round(remap(sg_[key]), 1)
    log.append('  長さ %.1f → %.1fm' % (total, newS[-1]))
    return True

def main(bus_path, routes_path):
    d = json.load(open(bus_path)); rt = json.load(open(routes_path))
    tracks = {k: Track(rt[k]['track']) for k in ('higashi', 'higashi_r', 'seiki', 'seiki_r')}
    log = []
    for r in d['routes']: fix_route(r, tracks, log)
    print('\n'.join(log) or '直す所はなかった')
    json.dump(d, open(bus_path, 'w'), ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
