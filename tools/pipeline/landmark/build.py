"""tools/pipeline/landmark/sites.json → data/lm.json。python3 build.py
   sites.json: [{ id, n 名前, x, z, yaw, rad, r [入口の前 x, z], kill [[世界座標の多角形 か 円 [x, z, r]]…], poly（省けば kill） }]"""
import json, math; from city import *
S = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sites.json'))); kill = {}; out = []; OLD = []
BW = np.array([[a, q, 1 - a - q] for a in np.linspace(.05, .9, 8) for q in np.linspace(.05, .9, 8) if a + q < 1])
NEW = next(i for i, s in enumerate(S) if s['id'] == 'dai1')
def grow(P, d):
    P = np.array(P, float); c = P.mean(0); a = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))); s = 1 if a > 0 else -1; O = []
    for i in range(len(P)):
        u = P[i] - P[i - 1]; v = P[(i + 1) % len(P)] - P[i]; u /= np.hypot(*u) or 1; v /= np.hypot(*v) or 1; n = np.array([u[1] + v[1], -u[0] - v[0]]) * s; q = 1 + u @ v; O.append(P[i] + n * d / max(q, .4))
    return O
for s in S:
    if not s['kill']: out.append({k: v for k, v in s.items() if k != 'kill'}); continue
    P = [p for p in s['kill'] if len(p)]; A = np.concatenate([np.array(p) for p in P]); x0, z0 = A.min(0) - 90; x1, z1 = A.max(0) + 90; G = [grow(p, .7) for p in P]; low = []
    ins = lambda x, z: np.any([inpoly(g, x, z) for g in G], 0)
    for c in SC['chunks']:
        if c['layer'] != 'bldg' or c['file'].split('@')[0] not in ('bldg_plain', 'bldg_proc', 'bldg_tex', 'bldghi'): continue
        if c['mat'] in (s.get('keep') or []): continue      # keep: 残す材質（城の石垣など）
        o = c['origin']; h = 32768 * c['scale']
        if o[0] - h > x1 or o[0] + h < x0 or o[2] - h > z1 or o[2] + h < z0: continue
        T = pos(c).reshape(-1, 3, 3); M = T.mean(1); k = np.nonzero((M[:, 0] > x0) & (M[:, 0] < x1) & (M[:, 2] > z0) & (M[:, 2] < z1))[0]
        if not len(k): continue
        v = T[k].reshape(-1, 3); f = ins(v[:, 0], v[:, 2]).reshape(-1, 3)
        if c['mat'].startswith('facade_'):
            cid = comps(T[k]); also = s.get('comp', [])      # comp: 範囲に一部だけ掛かる棟を、広がり [x0, x1, z0, z1] を指して消す（left.py の出力から）
            def gone(i):
                q = T[k][cid == i].reshape(-1, 3); b = [q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max()]; return f[cid == i].mean() > .8 or any(max(abs(u - w) for u, w in zip(a, b)) < 1.1 for a in also)
            ok = np.array([gone(i) for i in range(cid.max() + 1)])[cid]
        else: Q = np.einsum('wk,tkc->twc', BW, T[k]); ok = f.all(1) | ins(M[k, 0], M[k, 2]) & (f.mean(1) > .6) | (ins(Q[:, :, 0], Q[:, :, 2]).mean(1) > .38)   # 大きな屋根の三角形は、頂点が外でも中がほとんど範囲に入る
        if s.get('gr') and c['mat'] in ('wafu', 'kawara', 'color'):     # 和風の棟（軒が外へ出る瓦屋根）: つながりごとに、真ん中が範囲に入る物と、box の中に収まる物を丸ごと消す
            cid = comps(T[k]); w = ok | np.any([inpoly(grow(p, s['gr']), M[k, 0], M[k, 2]) for p in P], 0); ok = np.zeros(len(k), bool)
            for i in range(cid.max() + 1):
                m = cid == i; q = T[k][m].reshape(-1, 3); a = (q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max())
                ok[m] = (ins(np.array([(a[0] + a[1]) / 2]), np.array([(a[2] + a[3]) / 2]))[0] and w[m].mean() > .3) or w[m].mean() > .7 or any(a[0] > b[0] and a[1] < b[1] and a[2] > b[2] and a[3] < b[3] for b in s.get('box') or [])
        if s.get('kp') and ok.any():      # kp: 範囲に入るが、別の建物なので残す棟の広がり [x0, x1, z0, z1]
            cid = comps(T[k])
            for i in range(cid.max() + 1):
                m = cid == i; q = T[k][m].reshape(-1, 3); b = [q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max()]
                if ok[m].any() and any((max(abs(u - w) for u, w in zip(a, b)) < 1.1) if c['mat'].startswith('facade_') else (b[0] > a[0] - .4 and b[1] < a[1] + .4 and b[2] > a[2] - .4 and b[3] < a[3] + .4) for a in s['kp']): ok[m] = False
        ti = k[ok]
        if len(ti): low.append(T[ti][:, :, 1].min()); kill.setdefault((c['file'], c['pos'], len(T)), set()).update(map(int, ti))
    # 屋根は、下の壁に合わせる: 壁が残る棟の屋根は残し、壁が消える棟の屋根は全部消す（範囲の端で、となりの棟の屋根だけが欠けて、くずれて見えていた）
    WL = []; RF = []; chg = [0, 0]
    for c, k, T in tris(x0, z0, x1, z1):
        kk = kill.get((c['file'], c['pos'], c['count'] // 3), set())
        if c['mat'].startswith('facade_'):
            cid = comps(T)
            for i in range(cid.max() + 1):
                m = cid == i; q = T[m]; sg = {}
                for u in q:
                    for i0, j0 in ((0, 1), (1, 2), (0, 2)):
                        if np.hypot(u[i0][0] - u[j0][0], u[i0][2] - u[j0][2]) > .05: sg[tuple(sorted((tuple(np.round(u[i0][[0, 2]] * 10).astype(int)), tuple(np.round(u[j0][[0, 2]] * 10).astype(int)))))] = 1
                WL.append((q.reshape(-1, 3).min(0), q.reshape(-1, 3).max(0), np.array(list(sg), float).reshape(-1, 4) / 10, sum(int(e) in kk for e in k[m]) > m.sum() / 2))
        elif c['mat'] in ('ortho', 'roof') or c['mat'].startswith('ortho'): RF.append((c, k, T))
    for c, k, T in RF:
        key = (c['file'], c['pos'], c['count'] // 3); M = T.mean(1); best = np.full(len(k), 1e9); fate = np.full(len(k), -1)
        for lo, hi, sg, g in WL:
            m = np.nonzero((M[:, 0] > lo[0]) & (M[:, 0] < hi[0]) & (M[:, 2] > lo[2]) & (M[:, 2] < hi[2]) & (abs(M[:, 1] - hi[1]) < 2.6))[0]
            if not len(m) or not len(sg): continue
            X, Z = M[m, 0][:, None], M[m, 2][:, None]; x_0, z_0, x_1, z_1 = sg.T
            with np.errstate(divide='ignore', invalid='ignore'): h = ((z_0 > Z) != (z_1 > Z)) & (X < (x_1 - x_0) * (Z - z_0) / np.where(z_1 == z_0, 1e-9, z_1 - z_0) + x_0)
            n = m[h.sum(1) % 2 == 1]; d = np.round(abs(M[n, 1] - hi[1]), 1) + (hi[0] - lo[0]) * (hi[2] - lo[2]) * 1e-6; b = d < best[n]; best[n[b]] = d[b]; fate[n[b]] = int(g)
        if S.index(s) >= NEW:             # 8 回目から: 屋根のひとつながりを、丸ごと残すか丸ごと消す（下の壁に従う。壁が分からない時は、消える割合で）
            kk = kill.setdefault(key, set()); cid = comps(T); g0 = np.array([int(e) in kk for e in k])
            for i in range(cid.max() + 1):
                m = cid == i; a, b = (fate[m] == 1).sum(), (fate[m] == 0).sum(); w = a > b if a != b else g0[m].mean() > .5
                if g0[m].all() and w or not g0[m].any() and not w: continue
                (kk.update if w else kk.difference_update)(map(int, k[m])); chg[0 if w else 1] += int((g0[m] != w).sum())
            if not kk: del kill[key]
            continue
        nb = np.zeros(len(k), bool)       # 新しい建物の足元に掛かる古い屋根は、残さない（突き抜けて見える）
        for q in s.get('bk') or []:
            aa = math.radians(s.get('yaw', 0)); cc, nn = math.cos(aa), math.sin(aa); nb |= inpoly(grow([[s['x'] + u * cc + v * nn, s['z'] - u * nn + v * cc] for u, v in q[0]], .5), M[:, 0], M[:, 2])
        kk = kill.setdefault(key, set())
        for e, w in zip(k, np.where(nb & (fate == 0), -1, fate)):
            e = int(e)
            if w == 1 and e not in kk: kk.add(e); chg[0] += 1
            elif w == 0 and e in kk: kk.discard(e); chg[1] += 1
        if not kk: del kill[key]
    if any(chg): print('屋根を壁に合わせた', s['id'], '消す +%d 残す +%d' % tuple(chg))
    OLD.append((s, P, float(min(low)) if low else 0))
    y = s.get('y', float(min(low)) if low else 0); r = s.get('rad') or float(np.hypot(A[:, 0] - s['x'], A[:, 1] - s['z']).max())
    out.append({k: v for k, v in dict(id=s['id'], n=s.get('n'), x=s['x'], z=s['z'], y=round(y, 2), yaw=s.get('yaw', 0), rad=round(r, 1), r=s.get('r'), fix=s.get('fix'), sg=s.get('sg'), op=s.get('op'), bk=s.get('bk'), no=s.get('no'), lv=s.get('lv'), lvf=s.get('lvf'), cap=s.get('cap'), sh=s.get('sh'), sp=s.get('sp'), poly=s.get('poly') or [[[round(a, 1), round(b, 1)] for a, b in p] for p in P]).items() if v is not None}); print(s['id'], 'y %.1f rad %.0f' % (y, r), '消す', len(low), 'チャンク')
# 消した棟の壁に付いていた突き出し看板（街の小物の層。2〜4 三角形の板）も消す。残ると、新しい壁の前に柱のように浮く
def near(P, x, z):
    d = 1e9
    for i in range(len(P)):
        a, b = np.array(P[i - 1], float), np.array(P[i], float); u = b - a; t = min(1, max(0, float(np.dot([x - a[0], z - a[1]], u) / (u @ u or 1)))); d = min(d, float(np.hypot(*(a + u * t - [x, z]))))
    return d
nf = 0
for c in SC['chunks']:
    if c['layer'] != 'frn': continue
    T = pos(c).reshape(-1, 3, 3); M = T.mean(1)
    for s, P, y in OLD:
        k = np.nonzero((abs(M[:, 0] - s['x']) < 130) & (abs(M[:, 2] - s['z']) < 130))[0]
        if not len(k): continue
        cid = comps(T[k])
        for i in range(cid.max() + 1):
            m = cid == i
            if m.sum() > 4: continue
            v = T[k][m].reshape(-1, 3); lo, hi = v.min(0), v.max(0); x, z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
            if max(hi[0] - lo[0], hi[2] - lo[2]) > 1.3 or lo[1] < y + 1.5 or not (any(inpoly(p, np.array(x), np.array(z)) for p in P) or min(near(p, x, z) for p in P) < 1.4): continue
            kill.setdefault((c['file'], c['pos'], len(T)), set()).update(map(int, k[m])); nf += 1
print('古い突き出し看板', nf)
# ak: 作り直した商店街の、もとのアーケード（屋根と骨）を消す範囲
AK = [q for s in S for q in s.get('ak') or []]; AKC = [q for s in S for q in s.get('akc') or s.get('ak') or []]   # akc = 柱と骨だけ別の範囲で消す時
for c in SC['chunks']:
    if c['layer'] != 'arcade' or not AK: continue
    T = pos(c).reshape(-1, 3, 3); M = T.mean(1); g = np.zeros(len(T), bool)
    for q in AKC if c['mat'] == 'color' else AK: g |= inpoly(q, M[:, 0], M[:, 2])
    if g.any(): kill.setdefault((c['file'], c['pos'], len(T)), set()).update(map(int, np.nonzero(g)[0])); print('アーケード', c['pos'], int(g.sum()))
# 店先と看板（shopfronts.json・signs.json）のうち、付いていた壁が消えて、まわりに残る壁も無い物 → off（画面側で出さない）
def segd(T, x, z):
    if not len(T): return 99
    A = T[:, :, [0, 2]]; d = 1e9
    for i, j in ((0, 1), (1, 2), (2, 0)):
        a = A[:, i]; u = A[:, j] - a; t = np.clip(((x - a[:, 0]) * u[:, 0] + (z - a[:, 1]) * u[:, 1]) / np.maximum((u ** 2).sum(1), 1e-9), 0, 1); q = a + u * t[:, None]; d = min(d, float(np.hypot(q[:, 0] - x, q[:, 1] - z).min()))
    return d
its = [(i['x'], i['z']) for i in json.load(open(R + 'shopfronts.json'))['items']]; sg = json.load(open(R + 'signs.json')); its += [(q['c'][0], q['c'][2]) for q in (sg if isinstance(sg, list) else sg.get('items') or sg.get('signs')) if 'c' in q]
off = set()
for s, P, y in OLD:
    if s.get('sg'): continue
    A = np.concatenate([np.array(p) for p in P]); x0, z0 = A.min(0) - 60; x1, z1 = A.max(0) + 60; G, N = [], []
    for c, k, T in tris(x0, z0, x1, z1, ('bldg_plain', 'bldg_proc')):
        if not (c['mat'].startswith('facade_') or c['mat'] == 'wafu'): continue
        g = np.zeros(c['count'] // 3, bool); g[list(kill.get((c['file'], c['pos'], c['count'] // 3), ()))] = True; g = g[k]; G.append(T[g]); N.append(T[~g])
    G = np.concatenate(G); N = np.concatenate(N)
    for x, z in its:
        if x0 + 20 < x < x1 - 20 and z0 + 20 < z < z1 - 20 and segd(G, x, z) < 0.6 and segd(N, x, z) > 1.2: off.add((round(x, 1), round(z, 1)))
print('壁の消えた店先と看板', len(off))
K = {}
for (f, p, n), t in kill.items():
    if len(t) >= n: K[f'{f}:{p}'] = 1; continue
    t = sorted(t); K[f'{f}:{p}'] = [t[0]] + [b - a for a, b in zip(t, t[1:])]
json.dump(dict(b=out, kill=K, off=[v for q in sorted(off) for v in q]), open(R + 'lm.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('棟', len(out), '三角形', sum(len(t) for t in kill.values()), os.path.getsize(R + 'lm.json'), 'B')
# sk: 作り直した寺や神社の敷地では、神社・寺の一般の形（data/shrine.json の b）を外す（二重に建つのを防ぐ）
SKP = [grow(p, 1.0) for s in S if s.get('sk') for p in s['kill'] if len(p)]
if SKP:
    sp = os.path.join(R, 'shrine.json'); J = json.load(open(sp, encoding='utf8')); n0 = len(J['b'])
    J['b'] = [b for b in J['b'] if not any(inpoly(p, np.array([b[1]]), np.array([b[2]]))[0] for p in SKP)]
    if len(J['b']) != n0: json.dump(J, open(sp, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print('神社・寺の一般の形を外した', n0 - len(J['b']))
