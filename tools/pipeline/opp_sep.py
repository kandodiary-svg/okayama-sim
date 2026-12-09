"""v138: 向かい合う（逆向きの）車線が近すぎる・入り組んでいる所を、道の向き（車線の組）ごとに横へ滑らかにずらして離す。

上り・下りが OSM の別の線で引かれていてずれている・交差点の前後で車線の位置が飛ぶ、などのため、逆向きの車線の端や胴が 0〜2.5m に並ぶ・
入り組む所がある（例 (-930,1635) 東へ向かう短い車線 12998〜13000 が西へ向かう車線 13024〜13029 の上、(600,-605) 北へ向かう 3 車線の
始めの間に南へ向かう 2 車線の始めが入る、(-574,2633)・(500,2900)）。そこから出る交差点の中の線どうしも重なり、アプリ（Traffic の
pathsConflict）は「正面から重なる」として片方が通り抜けるまでもう片方を停止線で待たせる＝前に何も無いのに止まる車になっていた。

直し方（v138）:
  段 1 並べ直し: 車線の端（始め・終わり）ごとに、端の先 15m の延長も入れた横断面を取り、逆向きの車線が 2.4m より近い・入り組んでいれば、
    帯の中で等間隔（2.75〜3.3m）に並べ直す。左に自分の向き・右に対向（左側通行）と、その逆（右側通行の並び）のうち、動く量の小さい方に
    する（左右を入れ替える大きな動きは途中で止まって重なるので、しない）。逆向きどうしが 2.4m 以上離れていれば、並びが逆でも触らない。
  段 2 離す: 逆向きの車線の点の組（延長を含む）が G=2.9m より近ければ、今の並びのまま半分ずつ離す。ずらす量は車線の組（同じ区間・同じ向き）
    ごとに道に沿った関数にして（max フィルタ＋ガウス σ8m）組の車線を全部同じだけずらす。交わる組・1 車線どうしの組は動かさない。
  つなぎ目: 直進の線でつながる前後の車線のずらす量を、端から 25m の smoothstep でそろえる。15m より短い車線は丸ごと平行にずらす。
  路面: 動かした先に、もとの高さの路面が無い点（橋の外・斜面）はずらす量を減らし、動いた点の高さは 0.4m 以内の路面に合わせる。
  交差点の中の線: 端が動いたものは、両端の車線の向きからの 3 次曲線で作り直す（曲がり方が前よりきつくなるなら端の動きを線形に配るだけ）。
  段 3: 同じ交差点で向かい合う直進の 2 本が 2.9m より近ければ、両方の口で共通の向き（2 本の向きの平均）を使って作り直す。
  上限: 合計でずらす量 3.5m（OS_CAP）。2m にすると効果がほとんど無くなった（試験）。
結果（v138・ghost_stops.js 12 か所×300 秒・乱数 1〜5）: 車どうしの重なり 422→約50、理由なき停止・止まっていた時間は乱数ごとのばらつきが大きいが
  多くの組で減る（乱数 4: 110→61 回/km、1752→490 秒/km）。
使い方: OS_OUT=出力先 python3 opp_sep.py 入力の data   （出力先に traffic.json と traffic_pts.txt を書く）
"""
import os, sys, json, math, time, collections
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
sys.path.insert(0, os.path.dirname(__file__))
from lane_straighten import load, save

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "../../data")
OUT = os.environ.get("OS_OUT", DATA)
G = float(os.environ.get("OS_G", 2.9))       # 逆向きの車線の中心の間（これ以上にする）
EXT = 15.0                                    # 端の先へ延ばして比べる長さ
SIG = float(os.environ.get("OS_SIG", 8.0))    # ずらす量をならす幅（m）
MAXD = float(os.environ.get("OS_MAX", 2.0))   # ずらす量の上限
CAP = float(os.environ.get("OS_CAP", 3.5))   # 合計でずらす量の上限
SWAP = -9.0                                   # （v138: 左にいる相手も今の並びのまま離すので、除くのは交わる組だけ）
ITER = int(os.environ.get("OS_ITER", 6))


def arcl(p):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]


def tangents(p):
    P = p[:, [0, 2]]
    if len(P) < 2: return np.array([[1.0, 0.0]] * len(P))
    d = np.gradient(P, axis=0); n = np.hypot(d[:, 0], d[:, 1]); return d / np.maximum(n, 1e-9)[:, None]


def sample(p):
    """車線の点（1m おき）＋両端の先の延長（virtual）。返り値: 点(x,y,z)・向き・弧長（延長は負 / 長さ超え）・virtual"""
    s = arcl(p); Lx = s[-1]
    n = max(1, int(math.ceil(Lx / 1.0))); t = np.linspace(0, Lx, n + 1)
    q = np.stack([np.interp(t, s, p[:, k]) for k in range(3)], 1); tq = tangents(q)
    k = np.arange(1, int(EXT) + 1, dtype=float)
    a0 = tq[0]; a1 = tq[-1]
    back = np.stack([q[0, 0] - a0[0] * k, np.full_like(k, q[0, 1]), q[0, 2] - a0[1] * k], 1)[::-1]
    fwd = np.stack([q[-1, 0] + a1[0] * k, np.full_like(k, q[-1, 1]), q[-1, 2] + a1[1] * k], 1)
    Q = np.r_[back, q, fwd]; TQ = np.r_[np.repeat(a0[None], len(k), 0), tq, np.repeat(a1[None], len(k), 0)]
    S = np.r_[-k[::-1], t, Lx + k]; V = np.r_[np.ones(len(k), bool), np.zeros(len(t), bool), np.ones(len(k), bool)]
    return Q, TQ, S, V


W_MIN, W_MAX, CLUSTER, GAP = 2.75, 3.3, 4.5, 2.4
SIG1 = 12.0
CONT_D = 25.0                                  # つなぎ目の食い違いを戻す長さ
RIGID = 15.0                                   # これより短い車線（交差点の中の 2〜10m の短い車線）は丸ごと同じだけずらす（向きを変えない）


def resort(cur, L, gkey, gn):
    """段 1: 車線の端（始め・終わり）ごとに、端の先へ延ばした線も入れた横断面を取り、逆向きの車線が自分の向きの車線の間・左に入り組む／
    2.4m 未満なら、帯の中で並べ直す（左に自分の向きのまとまり、右に対向のまとまり、間隔 2.75〜3.3m。まとまりの中の順番は今のまま）。
    返り値: 車線ごとの (弧長, 左へずらす量, 重み) の list"""
    Ps = []; Ts = []; Ss = []; Vs = []; Es = []
    for i, p in enumerate(cur):
        if len(p) < 2: continue
        Q, TQ, S, V = sample(p); Ps.append(Q); Ts.append(TQ); Ss.append(S); Vs.append(V); Es.append(np.full(len(Q), i))
    P = np.concatenate(Ps); TT = np.concatenate(Ts); SS = np.concatenate(Ss); VV = np.concatenate(Vs); EE = np.concatenate(Es)
    tree = cKDTree(P[:, [0, 2]])
    req = collections.defaultdict(list); nfix = 0; seen = set()
    for i, p in enumerate(cur):
        if len(p) < 2: continue
        tq = tangents(p); sl = arcl(p)
        for end in (0, 1):
            x0 = p[-1 if end else 0]; t = tq[-1 if end else 0]; nr = np.array([-t[1], t[0]])   # 右の向き
            idx = np.array(tree.query_ball_point(x0[[0, 2]], 12.0))
            if not len(idx): continue
            v = P[idx][:, [0, 2]] - x0[[0, 2]]; lon = v @ t; lat = v @ nr; dt = TT[idx] @ t
            m = (np.abs(lon) < 1.0) & (np.abs(P[idx, 1] - x0[1]) < 2.0) & (np.abs(dt) > 0.8)
            idx, lat, dt = idx[m], lat[m], dt[m]
            if not len(idx): continue
            # 車線ごとに一番近い点
            best = {}
            for k_, la, d_ in zip(idx, lat, dt):
                e_ = int(EE[k_]); lo = abs((P[k_, [0, 2]] - x0[[0, 2]]) @ t)
                if e_ not in best or lo < best[e_][0]: best[e_] = (lo, la, 1 if d_ > 0 else -1, k_)
            if i not in best: best[i] = (0, 0.0, 1, None)
            items = sorted(best.items(), key=lambda a: a[1][1])
            # 自分を含むかたまり（隣との間 CLUSTER 未満）
            lats = np.array([b[1] for _, b in items]); me = [e_ for e_, _ in items].index(i)
            lo_ = me
            while lo_ > 0 and lats[lo_] - lats[lo_ - 1] < CLUSTER: lo_ -= 1
            hi_ = me
            while hi_ < len(items) - 1 and lats[hi_ + 1] - lats[hi_] < CLUSTER: hi_ += 1
            cl = items[lo_:hi_ + 1]
            same = [(e_, b) for e_, b in cl if b[2] > 0]; opp = [(e_, b) for e_, b in cl if b[2] < 0]
            if not opp or not same: continue
            if all(gn[gkey[e_]] < 2 for e_, _ in cl): continue          # 狭い道
            # 逆向きの車線どうしが横に GAP 以上離れていれば、並びが左右逆（右側通行の並び）でも直さない（入れ替えると途中で重なる）
            dmin = min(abs(bs[1] - bo[1]) for _, bs in same for _, bo in opp)
            if dmin >= GAP: continue
            key = tuple(sorted(e_ for e_, _ in cl)) + (round(x0[0] / 3), round(x0[2] / 3))
            if key in seen: continue
            seen.add(key)
            n = len(cl); span = lats[hi_] - lats[lo_]; c0 = (lats[hi_] + lats[lo_]) / 2
            w = min(W_MAX, max(W_MIN, span / max(n - 1, 1)))
            # 対向が自分の左に大きく入り込む（帯の半分以上が逆さま）のは、並べ直すと動きすぎる: 動く量 3.5m までのものだけ
            # 左に自分の向き・右に対向（左側通行）と、その逆の並びのうち、動く量が小さい方にする（左右を入れ替える大きな動きをしない）
            newl = c0 + (np.arange(n) - (n - 1) / 2) * w
            best = None
            for order in (sorted(same, key=lambda a: a[1][1]) + sorted(opp, key=lambda a: a[1][1]),
                          sorted(opp, key=lambda a: a[1][1]) + sorted(same, key=lambda a: a[1][1])):
                mv_ = [(e_, newl[k] - b[1], b) for k, (e_, b) in enumerate(order)]
                cost = max(abs(d) for _, d, _ in mv_)
                if best is None or cost < best[0] - 0.3: best = (cost, mv_)
            mv = best[1]
            if max(abs(d) for _, d, _ in mv) > CAP: continue
            nfix += 1
            for e_, d, b in mv:
                kk = b[3]; s_ = 0.0 if kk is None else float(np.clip(SS[kk], 0, arcl(cur[e_])[-1]))
                # 横断面の右へ d → その車線の左へ: 同じ向きなら -d、逆向きなら +d
                req[e_].append((s_, -d if b[2] > 0 else d))
    return req, nfix


def continuity(total_shift, nxt, prv, Llen, Sarr, it=30):
    """直進の線（conns の k=s）でつながる前後の車線どうしで、つなぎ目のずらす量をそろえる（平均へ）。
    直すのは端から CONT_D（短い車線は長さの 9 割）の間で、端で傾き 0 の smoothstep で配る＝つなぎ目もなめらか"""
    nz = set(i for i in range(len(total_shift)) if len(total_shift[i]) and np.abs(total_shift[i]).max() > 1e-4)
    for _ in range(it):
        keys = set(nz)
        for i in nz: keys.update(nxt.get(i, ())); keys.update(prv.get(i, ()))
        mx = 0.0; new = {}
        for i in keys:
            ts = total_shift[i]
            if not len(ts): continue
            corr = np.zeros(len(ts)); s = Sarr[i]; Lx = Llen[i]; D = max(1e-3, min(CONT_D, 0.9 * Lx))
            if nxt.get(i):
                tgt = np.mean([ts[-1]] + [total_shift[j][0] for j in nxt[i]]); de = tgt - ts[-1]
                if abs(de) > 1e-3:
                    x = np.clip(1 - (Lx - s) / D, 0, 1); corr += de * x * x * (3 - 2 * x); mx = max(mx, abs(de))
            if prv.get(i):
                tgt = np.mean([ts[0]] + [total_shift[j][-1] for j in prv[i]]); de = tgt - ts[0]
                if abs(de) > 1e-3:
                    x = np.clip(1 - s / D, 0, 1); corr += de * x * x * (3 - 2 * x); mx = max(mx, abs(de))
            if np.any(corr): new[i] = ts + corr
        for i, v in new.items():
            total_shift[i] = np.full(len(v), v.mean()) if Llen[i] < RIGID else v; nz.add(i)
        if mx < 0.02: break
    for i in nz: total_shift[i] = np.clip(total_shift[i], -CAP, CAP)
    return nz


def turning(p):
    """曲がり方: (全体で曲がる角の合計[度], 3m の間で曲がる角の最大[度])"""
    s = arcl(p)
    if s[-1] < 0.5 or len(p) < 3: return 0.0, 0.0
    n = max(3, int(s[-1] / 0.5) + 1); t = np.linspace(0, s[-1], n)
    x = np.interp(t, s, p[:, 0]); z = np.interp(t, s, p[:, 2])
    h = np.unwrap(np.arctan2(np.diff(x), np.diff(z))); dh = np.abs(np.diff(h))
    tot = float(np.degrees(dh.sum()))
    w = min(len(dh), 6); m3 = float(np.degrees(np.convolve(dh, np.ones(w), "valid").max())) if len(dh) else 0.0
    return tot, m3


def worse(new, old):
    a, b = turning(new); c, d = turning(old)
    return a > c + 40 or b > max(d + 25, 45)


def main():
    t0 = time.time()
    T = load(DATA); L = T["lanes"]; C = T["conns"]; nL = len(L)
    orig = [np.asarray(e["p"], float).copy() for e in L]
    cur = [o.copy() for o in orig]
    # 車線の組（同じ区間・同じ向き）
    gkey = {}; groups = collections.defaultdict(list)
    for i, e in enumerate(L):
        k = (e.get("fr"), e.get("to")); groups[k].append(i); gkey[i] = k
    gn = {k: max(L[i].get("n", 1) for i in v) for k, v in groups.items()}
    total_shift = [np.zeros(len(o)) for o in orig]           # 左への量（もとの点ごと）
    N0 = []
    for o in orig: tq = tangents(o); N0.append(np.c_[tq[:, 1], -tq[:, 0]])
    # 直進でつながる前後の車線
    nxt = collections.defaultdict(list); prv = collections.defaultdict(list)
    for c in C:
        if c.get("k") == "s": nxt[c["a"]].append(c["b"]); prv[c["b"]].append(c["a"])
    Sarr = [arcl(o) if len(o) >= 2 else np.zeros(len(o)) for o in orig]; Llen = [s_[-1] if len(s_) else 0.0 for s_ in Sarr]
    touched = set()
    def refresh():
        for i in range(nL):
            if len(total_shift[i]) and (i in touched or np.abs(total_shift[i]).max() > 1e-4):
                if Llen[i] < RIGID: total_shift[i] = np.full(len(total_shift[i]), total_shift[i].mean())
                touched.add(i); q = orig[i].copy(); q[:, 0] += N0[i][:, 0] * total_shift[i]; q[:, 2] += N0[i][:, 1] * total_shift[i]; cur[i] = q
    # 段 1: 端の横断面で並べ直す
    for it1 in range(2):
        req, nfix = resort(cur, L, gkey, gn)
        print(f"resort pass {it1}: {nfix:,} broken cross-sections, {len(req):,} lanes")
        if not nfix: break
        for i, rq in req.items():
            p = cur[i]; s = arcl(p); arr = np.array(rq)
            wsum = np.zeros(len(s)); vsum = np.zeros(len(s))
            for s_, v_ in arr:
                w_ = np.exp(-((s - s_) / SIG1) ** 2); wsum += w_; vsum += w_ * v_
            add = vsum / np.maximum(wsum, 1.0)
            total_shift[i] = np.clip(total_shift[i] + add, -CAP, CAP)
            q = orig[i].copy(); q[:, 0] += N0[i][:, 0] * total_shift[i]; q[:, 2] += N0[i][:, 1] * total_shift[i]; cur[i] = q
        continuity(total_shift, nxt, prv, Llen, Sarr); refresh()
    for it in range(ITER):
        Ps = []; Ts = []; Ss = []; Vs = []; Es = []
        for i, p in enumerate(cur):
            if len(p) < 2: continue
            Q, TQ, S, V = sample(p); Ps.append(Q); Ts.append(TQ); Ss.append(S); Vs.append(V); Es.append(np.full(len(Q), i))
        P = np.concatenate(Ps); TT = np.concatenate(Ts); SS = np.concatenate(Ss); VV = np.concatenate(Vs); EE = np.concatenate(Es)
        tree = cKDTree(P[:, [0, 2]])
        pr = tree.query_pairs(G, output_type="ndarray"); a, b = pr[:, 0], pr[:, 1]
        m = (EE[a] != EE[b]) & ~(VV[a] & VV[b]) & (np.abs(P[a, 1] - P[b, 1]) < 2.0) & ((TT[a] * TT[b]).sum(1) < -0.8)
        a, b = a[m], b[m]
        # 両方 1 車線の組は除く・同じ組は除く
        ga = [gkey[int(x)] for x in EE[a]]; gb = [gkey[int(x)] for x in EE[b]]
        keep = np.array([(gn[x] >= 2 or gn[y] >= 2) and x != y for x, y in zip(ga, gb)], bool) if len(a) else np.zeros(0, bool)
        a, b = a[keep], b[keep]
        v = P[b][:, [0, 2]] - P[a][:, [0, 2]]
        Na = np.c_[TT[a, 1], -TT[a, 0]]
        r = (v * -Na).sum(1)                                 # 相手が自分の右にいる量
        lon = np.abs((v * TT[a]).sum(1))
        ok = (lon < 1.0) & (r > SWAP)
        # 交わる組（ある所では右 1m 以上・別の所では左 1m 以上）は組ごと除く
        pk = EE[a].astype(np.int64) * nL + EE[b]
        rmin = collections.defaultdict(lambda: 9.0); rmax = collections.defaultdict(lambda: -9.0)
        for k_, r_ in zip(pk[lon < 1.0], r[lon < 1.0]):
            if r_ < rmin[k_]: rmin[k_] = r_
            if r_ > rmax[k_]: rmax[k_] = r_
        bad = set(k_ for k_ in rmin if rmin[k_] < -1.0 and rmax[k_] > 1.0)
        if bad: ok &= ~np.isin(pk, np.array(sorted(bad), np.int64))
        a, b, r = a[ok], b[ok], r[ok]
        # 相手が右（r ≥ 0）なら自分は左へ、相手が少し左（r < 0）なら自分は右へ: どちらも今の並びのまま G まで離す
        need = np.where(r >= 0, np.maximum(0, G - r), -np.maximum(0, G + r)) / 2
        print(f"it {it}: opposing lane point pairs < {G}: {len(a):,} (<2.0: {int((r<2.0).sum()):,}) max need {need.max() if len(need) else 0:.2f}  crossing pairs skipped {len(bad)}")
        if not len(a): break
        # 点ごとの必要量 → 車線の弧長へ（延長は端へ）
        req = collections.defaultdict(list)
        for x, nd in ((a, need), (b, need)):
            for e_, s_, n_ in zip(EE[x], SS[x], nd): req[int(e_)].append((s_, n_))
        # 組ごとに: 組の車線ごとの必要量を、その組の基準の車線（k が一番小さい＝内側）の弧長にのせる
        gprof = {}
        for gk_, lanes in groups.items():
            if not any(i in req for i in lanes): continue
            ref = min(lanes, key=lambda i: L[i].get("k", 0)); pr_ = cur[ref]; sr = arcl(pr_); Lr = sr[-1]
            nst = max(2, int(math.ceil(Lr)) + 1); st = np.linspace(0, Lr, nst); prof = np.zeros(nst); profn = np.zeros(nst)
            rt = cKDTree(np.stack([np.interp(st, sr, pr_[:, 0]), np.interp(st, sr, pr_[:, 2])], 1))
            for i in lanes:
                if i not in req: continue
                pi = cur[i]; si = arcl(pi); Li = si[-1]
                arr = np.array(req[i]); s_ = np.clip(arr[:, 0], 0, Li)
                xs = np.interp(s_, si, pi[:, 0]); zs = np.interp(s_, si, pi[:, 2])
                _, idx = rt.query(np.c_[xs, zs]); np.maximum.at(prof, idx, np.maximum(arr[:, 1], 0)); np.maximum.at(profn, idx, np.maximum(-arr[:, 1], 0))
            ds = max(Lr / (nst - 1), 0.05)
            w = max(1, min(4 * nst, int(round(4 * SIG / ds))))
            sm = gaussian_filter1d(maximum_filter1d(prof, size=w, mode="nearest"), SIG / ds, mode="nearest") - gaussian_filter1d(maximum_filter1d(profn, size=w, mode="nearest"), SIG / ds, mode="nearest")
            gprof[gk_] = (ref, st, sm, rt)
        # ずらす
        for gk_, (ref, st, sm, rt) in gprof.items():
            for i in groups[gk_]:
                p = cur[i]; _, idx = rt.query(p[:, [0, 2]])
                add = sm[idx]
                newt = np.clip(total_shift[i] + add, -CAP, CAP)
                total_shift[i] = newt
                q = orig[i].copy(); q[:, 0] += N0[i][:, 0] * newt; q[:, 2] += N0[i][:, 1] * newt
                cur[i] = q
        continuity(total_shift, nxt, prv, Llen, Sarr); refresh()
    # 段 2b: 動かした先に、もとの高さの路面が無い所（橋の端の外・土手の斜面など）は、ずらす量を減らす（3/4・1/2・1/4・0 と試す）。
    # 減らした量は前後 10m の最小を取ってならし、車線どうしのつなぎ目も合わせ直す。最後に、動いた点の高さを 0.4m 以内の路面の高さに合わせる
    from surface_lib import Surf
    SF = Surf(DATA)
    def resid(x, y, z):
        lv = SF.levels(x, z)
        if not len(lv): return None, None
        k = int(np.argmin(np.abs(lv - y))); return float(abs(lv[k] - y)), float(lv[k])
    pts = [(i, k) for i in range(nL) if len(total_shift[i]) for k in np.where(np.abs(total_shift[i]) > 0.05)[0]]
    pts.sort(key=lambda a: (int(orig[a[0]][a[1], 0] // 800), int(orig[a[0]][a[1], 2] // 800)))
    allow = {}; nred = 0
    for i, k in pts:
        x0, y0, z0 = orig[i][k]; r0, _ = resid(x0, y0, z0); sh = total_shift[i][k]
        best = 0.0
        for f in (1.0, 0.75, 0.5, 0.25):
            x = x0 + N0[i][k, 0] * sh * f; z = z0 + N0[i][k, 1] * sh * f; r, _ = resid(x, y0, z)
            if r is None or r0 is None or r <= max(r0 + 0.25, 0.3): best = f; break
        if best < 1.0: nred += 1
        allow.setdefault(i, np.ones(len(total_shift[i])))[k] = best
    for i, a in allow.items():
        if a.min() >= 1.0: continue
        s_ = Sarr[i]; ds = max(Llen[i] / max(len(s_) - 1, 1), 0.2)
        from scipy.ndimage import minimum_filter1d
        a2 = gaussian_filter1d(minimum_filter1d(a, size=max(1, int(20 / ds)), mode="nearest"), 6 / ds, mode="nearest")
        total_shift[i] = total_shift[i] * np.minimum(a, a2) if False else total_shift[i] * np.clip(np.minimum(a2, 1.0), 0, 1)
    continuity(total_shift, nxt, prv, Llen, Sarr); refresh()
    # 高さを路面へ（動いた点だけ・0.4m 以内）
    nsnap = 0
    for i in range(nL):
        if not len(total_shift[i]) or np.abs(total_shift[i]).max() <= 0.05: continue
        for k in np.where(np.abs(total_shift[i]) > 0.05)[0]:
            x, y, z = cur[i][k]; r, yl = resid(x, y, z)
            if r is not None and 0.02 < r < 0.4: cur[i][k, 1] = yl; nsnap += 1
    print(f"surface: reduced shift at {nred:,} lane points (no road at the lane height there); snapped {nsnap:,} heights")
    # 交差点の中の線: 端が動いたものは、もとの形が両端の車線の向きからの 3 次曲線（Hermite）に近ければ（1m 以内・ほとんどがそう）
    # 新しい端から作り直す（もとの形のまま端だけずらすと、入り組んでいた時の X 字の交わりが中に残る）。そうでない形（ほかの段で
    # 手を入れた線）は端の動きを線形に配る。高さはもとの線の高さを弧長の割合で写す
    from conn_headon import hermite, end_dir
    moved_c = 0; reb = 0; nbad = 0; nbad2 = 0
    for c in C:
        p = np.asarray(c["p"], float)
        da = cur[c["a"]][-1] - orig[c["a"]][-1]; db = cur[c["b"]][0] - orig[c["b"]][0]
        if not (np.abs(da).max() > 1e-3 or np.abs(db).max() > 1e-3): continue
        s = arcl(p); t = s / max(s[-1], 1e-6); moved_c += 1
        if len(p) >= 3 and len(orig[c["a"]]) >= 2 and len(orig[c["b"]]) >= 2:
            h0 = hermite(p[0], end_dir(orig[c["a"]], True), p[-1], end_dir(orig[c["b"]], False))
            dev = cKDTree(h0[:, [0, 2]]).query(p[:, [0, 2]])[0].max()
            if dev < 1.0:
                P0 = cur[c["a"]][-1]; P1 = cur[c["b"]][0]
                h = hermite(P0, end_dir(cur[c["a"]], True), P1, end_dir(cur[c["b"]], False))
                sh = arcl(h); th = sh / max(sh[-1], 1e-6)
                h[:, 1] = np.interp(th, t, p[:, 1]); h[0] = P0; h[-1] = P1
                if not worse(h, p): c["p"] = h; reb += 1; continue
                nbad += 1
        q = p + (1 - t)[:, None] * da[None] + t[:, None] * db[None]; q[:, 1] = p[:, 1]
        if worse(q, p): nbad2 += 1
        c["p"] = q
    print(f"conns moved {moved_c:,} (rebuilt as Hermite {reb:,}; Hermite rejected as loopier {nbad:,}; blended but still loopier than before {nbad2:,})")
    # 段 3: 同じ交差点で向かい合う直進の 2 本（A: 下→上、B: 上→下）が中で近づく所（端の並びは正しいのに、両端の車線の向きが食い違うので
    # 3 次曲線が別々の所で横へずれ、中で交わる・2.9m 未満になる）。両方の口でそれぞれ共通の向き（2 本の向きの平均）を使って作り直すと、
    # 2 本の間は両方の口の間を混ぜた値になり、口の間より近づかない
    from conn_headon import hermite, end_dir
    bynode = collections.defaultdict(list)
    for ci, c in enumerate(C):
        if c.get("k") == "s" and (L[c["a"]].get("n", 1) >= 2 or L[c["b"]].get("n", 1) >= 2) and len(c["p"]) >= 2: bynode[c["node"]].append(ci)
    tan = collections.defaultdict(lambda: [[], []]); npair = 0; nskip = 0
    def rgt(t): return np.array([-t[1], t[0]])
    for node, cs in bynode.items():
        for x in range(len(cs)):
            for y in range(len(cs)):
                if x == y: continue
                A = C[cs[x]]; B = C[cs[y]]; pa = np.asarray(A["p"], float); pb = np.asarray(B["p"], float)
                if np.hypot(*(pa[0, [0, 2]] - pb[-1, [0, 2]])) > 10 or np.hypot(*(pa[-1, [0, 2]] - pb[0, [0, 2]])) > 10: continue
                if abs(pa[0, 1] - pb[-1, 1]) > 2 or abs(pa[-1, 1] - pb[0, 1]) > 2: continue
                d = cKDTree(pb[:, [0, 2]]).query(pa[:, [0, 2]])[0]
                if d.min() >= G - 0.05: continue
                ta0 = end_dir(cur[A["a"]], True); ta1 = end_dir(cur[A["b"]], False); tb0 = end_dir(cur[B["a"]], True); tb1 = end_dir(cur[B["b"]], False)
                if ta0 @ tb1 > -0.8 or ta1 @ tb0 > -0.8: continue
                sb = (pb[-1, [0, 2]] - pa[0, [0, 2]]) @ rgt(ta0); st = (pb[0, [0, 2]] - pa[-1, [0, 2]]) @ rgt(ta1)
                if sb < 2.0 or st < 2.0: nskip += 1; continue
                Tb = ta0 - tb1; Tb /= np.linalg.norm(Tb); Tt = ta1 - tb0; Tt /= np.linalg.norm(Tt)
                tan[cs[x]][0].append(Tb); tan[cs[x]][1].append(Tt); npair += 1
    nreb = 0
    for ci, (t0s, t1s) in tan.items():
        c = C[ci]; p = np.asarray(c["p"], float)
        T0 = np.mean(t0s, 0); T0 /= np.linalg.norm(T0); T1 = np.mean(t1s, 0); T1 /= np.linalg.norm(T1)
        # 自分の車線の向きと 25° 以上違うなら作り直さない（つなぎ目の折れが大きい）
        if T0 @ end_dir(cur[c["a"]], True) < 0.9 or T1 @ end_dir(cur[c["b"]], False) < 0.9: continue
        h = hermite(p[0], T0, p[-1], T1); sh = arcl(h); s_ = arcl(p)
        h[:, 1] = np.interp(sh / max(sh[-1], 1e-6), s_ / max(s_[-1], 1e-6), p[:, 1]); h[0] = p[0]; h[-1] = p[-1]
        if worse(h, p): continue
        c["p"] = h; nreb += 1
    print(f"opposing straight pairs closer than {G}: {npair:,} (mouth order bad, skipped {nskip:,}); rebuilt {nreb:,} straights with shared mouth tangents")
    nm = 0
    for i, e in enumerate(L):
        if np.abs(total_shift[i]).max() > 1e-3: e["p"] = cur[i]; nm += 1
    print(f"moved lanes {nm:,}  max shift {max(np.abs(x).max() for x in total_shift if len(x)):.2f}  ({time.time()-t0:.0f}s)")
    os.makedirs(OUT, exist_ok=True); save(T, OUT)


if __name__ == "__main__":
    main()
