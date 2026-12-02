"""v102: 上り・下りの車線が同じ場所に重なっている（逆向きの車線が左右入れ替わって交互に並ぶ・1 本の上に重なる）所を、
左側通行の正しい並び（進む向きの左側に自分の向きの車線、右側に対向車線）に並べ直す。

原因: OSM で上下線が別々の道（2 本の橋・中央分離帯のある道）になっている所で、2 本の線がほぼ同じ位置に引かれていると、
それぞれの道の中心から車線を左右に並べた結果、上り 3 車線と下り 4 車線が同じ帯の中に交互に入る（国道53号の岡山駅北の跨線橋など）。
AI の車が正面から向かい合って止まる・対向車線を走る（逆走に見える）原因。

やり方（区間ごとに 1 本ずつではなく、横断面ごとに全部の車線を見る）:
  1. 逆向きの車線が重なる点（横 2.2m 未満、または対向車線が左側にある）を見つける（どちらも 2 車線以上の道）。
  2. その点ごとに、車線に直角な横断面を取り、そこを通る全部の車線（同じ高さ ±2m・向きが平行）の横位置を測る。
  3. 並びが壊れていれば（対向車線が自分の左にある・隣どうしが 2.4m 未満）、今の帯の端から端の中に N 本を等間隔
     （2.75〜3.3m）で並べ直す。右側に対向車線のまとまり、左側に自分の向きのまとまり（それぞれの中の順番は今のまま）。
  4. 車線の各点の移動量は、近くの横断面で求めた量をなめらかに混ぜる（区間の外へは約 20m で 0 に戻す）。
     道の区切り（OSM の点）をまたいで続く車線も同じ横断面に入るので、つなぎ目で食い違わない。
  5. 交差点の中の線（conns）は両端の車線の移動量を弧長で混ぜて動かす。
v106: 並べ直すのは重なっている点を含む車線のかたまり（隣との間 4.5m 未満で続く範囲）だけ。分離帯の向こうの車線や側道は動かさない。
使い方: python3 lane_oppfix.py <data_dir>   （LO_OUT=出力先。既定は同じ所）
"""
import json, os, sys, collections, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
sys.path.insert(0, os.path.dirname(__file__))
from lane_straighten import load, save

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "../../data")
W_MIN, W_MAX, GAP = 2.75, 3.3, 2.4
CLUSTER = float(os.environ.get("LO_CLUSTER", 4.5))      # v106: これ以上離れた車線は別のかたまり
OK_GAP = float(os.environ.get("LO_OKGAP", 2.4))
MAX_MOVE = float(os.environ.get("LO_MAXMOVE", 0.0))


def lane_dirs(p):
    d = np.gradient(p[:, [0, 2]], axis=0) if len(p) > 1 else np.zeros((len(p), 2))
    n = np.maximum(1e-6, np.hypot(d[:, 0], d[:, 1]))
    return d / n[:, None]


def flatten(T):
    L = T["lanes"]; P = []; D = []; LI = []; PI = []
    for i, e in enumerate(L):
        p = e["p"]
        if len(p) < 3: continue
        P.append(p); D.append(lane_dirs(p)); LI += [i] * len(p); PI += list(range(len(p)))
    return np.vstack(P), np.vstack(D), np.array(LI), np.array(PI)


def conflicts(T, P, D, LI):
    L = T["lanes"]
    pr = cKDTree(P[:, [0, 2]]).query_pairs(2.6, output_type="ndarray"); a, b = pr[:, 0], pr[:, 1]
    m = ((D[a] * D[b]).sum(1) < -0.9) & (np.abs(P[a, 1] - P[b, 1]) < 2.0) & (LI[a] != LI[b]); a, b = a[m], b[m]
    v = P[b][:, [0, 2]] - P[a][:, [0, 2]]
    nl = np.c_[D[a][:, 1], -D[a][:, 0]]
    off = (v * nl).sum(1); along = np.abs((v * D[a]).sum(1))
    big = np.array([L[l]["n"] >= 2 for l in LI])
    # v102: 片側が 1 車線（2 車線 + 1 車線の道・側道との合流）も、相手が 2 車線以上なら対象
    bad = (along < 1.2) & ((off > 0.3) | (np.abs(off) < 2.2)) & (big[a] | big[b])
    return np.unique(np.concatenate([a[bad], b[bad]]))


def run(T, log=print):
    for e in T["lanes"] + T["conns"]: e["p"] = np.asarray(e["p"], float)
    L = T["lanes"]
    P, D, LI, PI = flatten(T)
    cp = conflicts(T, P, D, LI)
    log("conflict points", len(cp))
    tree = cKDTree(P[:, [0, 2]])
    acc = collections.defaultdict(lambda: [0.0, 0.0, 0.0])    # (lane, idx) -> [dx, dz, n]
    nsec = nfix = nskip = 0
    # 横断面は重なる点から 2m おき（同じ所を何度も測らない）
    seen = set()
    for i in cp:
        key = (int(P[i, 0] // 2), int(P[i, 2] // 2))
        if key in seen: continue
        seen.add(key); nsec += 1
        q = P[i, [0, 2]]; d = D[i]; u = np.array([d[1], -d[0]])   # u: 進む向きの左
        near = tree.query_ball_point(q, 26)
        best = {}
        for j in near:
            if abs(P[j, 1] - P[i, 1]) > 2.0: continue
            dt = float((D[j] * d).sum())
            if abs(dt) < 0.85: continue
            v = P[j, [0, 2]] - q; lon = float((v * d).sum())
            if abs(lon) > 0.8: continue
            o = float((v * u).sum())
            if L[LI[j]]["n"] < 2 and LI[j] != LI[i] and abs(o) > 4.0: continue      # 離れた細い道（1 車線）は対象外
            l = LI[j]
            if l not in best or abs(lon) < best[l][0]: best[l] = (abs(lon), o, dt > 0, j)
        if len(best) < 3: continue
        items = sorted(best.items(), key=lambda kv: kv[1][1])
        # v106: 重なっている点を含む「ひとかたまり」（隣との間が CLUSTER 未満で続く車線）だけを並べ直す。
        # 中央分離帯・植え込みの向こうの車線や側道まで横断面に入れて等間隔に並べ直すと、交差点の出口などで
        # きれいに並んでいた車線が大きく動いてジグザグ・交差になる（岡山市南西の大きな交差点など）。
        if CLUSTER:
            o_ = np.array([it[1][1] for it in items]); k0 = [it[0] for it in items].index(LI[i])
            a_ = k0; b_ = k0
            while a_ > 0 and o_[a_] - o_[a_ - 1] < CLUSTER: a_ -= 1
            while b_ < len(items) - 1 and o_[b_ + 1] - o_[b_] < CLUSTER: b_ += 1
            items = items[a_:b_ + 1]
            if len(items) < 2: continue
        offs = np.array([it[1][1] for it in items]); same = np.array([it[1][2] for it in items])
        if same.all() or (~same).all(): continue
        ok = (not any(same[k] and not same[k + 1] for k in range(len(same) - 1))) and np.all(np.diff(offs) >= OK_GAP)
        if ok: continue
        N = len(items); lo, hi = offs.min(), offs.max()
        w = float(np.clip((hi - lo) / max(1, N - 1), W_MIN, W_MAX)); c = (lo + hi) / 2
        opp = [it for it in items if not it[1][2]]; own = [it for it in items if it[1][2]]
        tgt = {}
        for r_, it in enumerate(opp + own): tgt[it[0]] = c + w * (r_ - (N - 1) / 2)
        # v106: 1 本でも MAX_MOVE を超えて動かす必要がある横断面は並べ直さない（別の道の車線を拾っている）
        if MAX_MOVE and max(abs(tgt[it[0]] - it[1][1]) for it in items) > MAX_MOVE: nskip += 1; continue
        nfix += 1
        for l, (_, o, _, j) in items:
            dl = tgt[l] - o; a = acc[(l, int(PI[j]))]; a[0] += u[0] * dl; a[1] += u[1] * dl; a[2] += 1
    log("sections", nsec, "rearranged", nfix, "skipped (too far to move)", nskip)
    # 車線ごとに、測った点の移動量をなめらかに広げる（正規化した畳み込み）
    per = collections.defaultdict(list)
    for (l, k), a in acc.items(): per[l].append((k, a[0] / a[2], a[1] / a[2]))
    disp = {}
    for l, lst in per.items():
        p = L[l]["p"]; m = len(p)
        vx = np.zeros(m); vz = np.zeros(m); wt = np.zeros(m)
        for k, dx, dz in lst: vx[k] += dx; vz[k] += dz; wt[k] += 1
        sx = gaussian_filter1d(vx, 3, mode="constant"); sz = gaussian_filter1d(vz, 3, mode="constant"); sw = gaussian_filter1d(wt, 3, mode="constant")
        # 測った点の間（2m おき）は埋める。外側は 0 へ（約 20m）
        from scipy.ndimage import maximum_filter1d
        have = maximum_filter1d((wt > 0).astype(float), 5)
        f = np.clip(gaussian_filter1d(have, 6, mode="nearest") * 2.0, 0, 1)
        # 測った区間から車線の端までが 60m 未満なら、端まで同じ量を保つ（端でつながる交差点の中の線が移動量を受け渡す。
        # 途中で元の位置へ戻すと、交差点の中で対向の線を横切る）
        hw = np.where(have > 0)[0]
        if len(hw):
            if hw[0] < 60: f[:hw[0]] = 1.0
            if m - 1 - hw[-1] < 60: f[hw[-1]:] = 1.0
            for a_, b_ in zip(hw[:-1], hw[1:]):
                if 1 < b_ - a_ < 60: f[a_:b_ + 1] = 1.0
        with np.errstate(invalid="ignore", divide="ignore"):
            mx = np.where(sw > 1e-4, sx / sw, 0); mz = np.where(sw > 1e-4, sz / sw, 0)
        # sw の小さい所（測った点から遠い）は最寄りの値で埋めてから f で戻す
        idx = np.arange(m); g = sw > 0.02
        if g.sum() == 0: continue
        mx = np.interp(idx, idx[g], mx[g]); mz = np.interp(idx, idx[g], mz[g])
        mx = gaussian_filter1d(mx, 2, mode="nearest") * f; mz = gaussian_filter1d(mz, 2, mode="nearest") * f
        mv = np.zeros_like(p); mv[:, 0] = mx; mv[:, 2] = mz
        disp[l] = mv
    for l, mv in disp.items(): L[l]["p"] = L[l]["p"] + mv
    nc = 0
    for c in T["conns"]:
        ea = disp.get(c["a"]); eb = disp.get(c["b"])
        if ea is None and eb is None: continue
        p = c["p"]; m = len(p)
        if m < 2: continue
        va = ea[-1] if ea is not None else np.zeros(3); vb = eb[0] if eb is not None else np.zeros(3)
        seg = np.hypot(*(p[1:, [0, 2]] - p[:-1, [0, 2]]).T); s = np.r_[0, np.cumsum(seg)]; t = s / max(s[-1], 1e-6)
        t = t * t * (3 - 2 * t)
        c["p"] = p + (1 - t)[:, None] * va[None, :] + t[:, None] * vb[None, :]; nc += 1
    log("moved lanes", len(disp), "conns", nc, "max move %.2fm" % max([float(np.hypot(v[:, 0], v[:, 2]).max()) for v in disp.values()] or [0]))
    return T


if __name__ == "__main__":
    OUT = os.environ.get("LO_OUT", DATA)
    T = load(DATA)
    run(T)
    save(T, OUT)
    print("written", OUT)
