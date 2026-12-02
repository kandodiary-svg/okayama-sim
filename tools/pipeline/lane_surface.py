"""v107: 車線（AI の車が走る線）の高さを、画面に描く路面（PLATEAU の道路・橋の面＋lift.json の持ち上げ）に合わせる。

症状: 高架・橋の上で車が路面に沈み込む／浮き上がる。橋の下をくぐる道の車が橋の上の高さを走る（または逆）。
原因: 車線の高さは走行格子（2m 升・上の段が 1 つ）や、交わる道の高さから取っていたため、橋と下の道が重なる所で
      違う段の高さを拾っていた（国道2号バイパスの立体交差で 3〜5m 沈む、橋の下の道が橋の高さを走る など）。
やり方: 車線・交差点の中の線（conns）の点ごとに、その場所の路面の段（1 点に複数あり得る。橋の床版の下面は除く）を求め、
      ビタビ法で「段を選ぶ」: 前の点との高さの差が勾配 12%（+5cm）を超えると大きな罰、今の高さからのずれは小さな罰、
      OSM の階層（橋・layer≥1 の道は上の段、地上・トンネルの道は下の段）に合わない段は罰。路面の無い所は今の高さのまま。
      ずれ（どの段からも 15cm 以上離れた点）を含む線だけを解き直す。conns は両端を前後の車線の新しい端の高さに固定する。
使い方: python3 lane_surface.py <data_dir> [osm_ways.json]   （LS2_OUT=出力先。既定は同じ所）
"""
import json, os, sys, collections, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Surf, Waymap

DATA = sys.argv[1]
OSMW = sys.argv[2] if len(sys.argv) > 2 else None
OUT = os.environ.get("LS2_OUT", DATA)
TOL = 0.15          # これより路面から離れた点を含む線を解き直す
GRADE = 0.12        # 隣の点との勾配（これを超えると罰）
KEEP_COST = 3.0     # 路面が無い点で今の高さを使う罰（点ごと）
PRIOR = 4.0         # 階層に合わない段の罰
DEV = 0.3           # 今の高さからのずれ 1m あたりの罰
NEAR = 40.0         # 階層の違う道の交差からこの距離の内だけ、階層に合う段を優先する


def clean_levels(lv):
    """床版の下面（すぐ上 0.4〜1.8m に別の面がある面）を除く"""
    if len(lv) < 2: return lv
    keep = [y for i, y in enumerate(lv) if not any(0.4 < (z - y) <= 1.8 for z in lv[i + 1:])]
    return np.array(keep)


def viterbi(p, levels, pref, fix0=None, fix1=None, near=None):
    n = len(p)
    d = np.r_[0, np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2]))]
    states = []; emit = []
    for k in range(n):
        lv = list(levels[k]); st = lv + [p[k, 1]]
        e = [DEV * abs(y - p[k, 1]) for y in lv] + [KEEP_COST if lv else 0.0]
        if len(lv) >= 2 and pref != 0 and (near is None or near[k]):
            order = np.argsort(lv)
            want = order[-1] if pref > 0 else order[0]
            for i in range(len(lv)):
                if i != want: e[i] += PRIOR
        for fx, kk in ((fix0, 0), (fix1, n - 1)):
            if fx is not None and k == kk: e = [ee + 20.0 * abs(y - fx) for ee, y in zip(e, st)]
        states.append(np.array(st)); emit.append(np.array(e))
    cost = emit[0].copy(); back = []
    for k in range(1, n):
        allow = GRADE * d[k] + 0.05
        dy = np.abs(states[k][:, None] - states[k - 1][None, :])
        tr = np.maximum(0, dy - allow) * 30.0
        tot = cost[None, :] + tr
        bi = tot.argmin(1); back.append(bi)
        cost = tot[np.arange(len(bi)), bi] + emit[k]
    i = int(cost.argmin()); ys = [states[-1][i]]
    for k in range(n - 2, -1, -1):
        i = int(back[k][i]); ys.append(states[k][i])
    return np.array(ys[::-1])


def main():
    T = load(DATA)
    S = Surf(DATA)
    W = Waymap(OSMW)
    import grade_sep as GS
    X = [x for x in GS.crossings(T, W) if max(W.layer(w) for w in x[6]) != max(W.layer(w) for w in x[7])]
    from scipy.spatial import cKDTree
    xtr = cKDTree(np.array([[x[0], x[1]] for x in X])) if X else None
    print("layer crossings", len(X))
    def nearx(p):
        if xtr is None: return np.zeros(len(p), bool)
        d, _ = xtr.query(p[:, [0, 2]], distance_upper_bound=NEAR); return np.isfinite(d)
    L = T["lanes"]; C = T["conns"]
    def pref_lane(e):
        ls = [W.layer(w) for w in W.lane_ways(e)]
        if not ls: return 0
        l = max(ls)
        return 1 if l > 0 else (-1 if min(ls) <= 0 else 0)
    stats = collections.Counter()
    def levels_of(p):
        return [clean_levels(S.levels(x, z)) for x, z in p[:, [0, 2]]]
    def bad(p, lv):
        for k in range(len(p)):
            if len(lv[k]) and np.abs(lv[k] - p[k, 1]).min() > TOL: return True
        return False
    newend = {}
    for i, e in enumerate(L):
        p = e["p"]; lv = levels_of(p)
        if not bad(p, lv): continue
        ys = viterbi(p, lv, pref_lane(e), near=nearx(p))
        stats["lanes"] += 1; stats["lane_pts_moved"] += int((np.abs(ys - p[:, 1]) > 0.02).sum())
        e["p"] = p.copy(); e["p"][:, 1] = ys
    for i, c in enumerate(C):
        p = c["p"]; lv = levels_of(p)
        a = L[c["a"]]["p"][-1, 1]; b = L[c["b"]]["p"][0, 1]
        endbad = abs(p[0, 1] - a) > 0.02 or abs(p[-1, 1] - b) > 0.02
        if not bad(p, lv) and not endbad: continue
        pl = [pref_lane(L[c["a"]]), pref_lane(L[c["b"]])]
        ys = viterbi(p, lv, max(pl) if min(pl) >= 0 else min(pl), a, b, near=nearx(p))
        ys[0] = a; ys[-1] = b
        stats["conns"] += 1; stats["conn_pts_moved"] += int((np.abs(ys - p[:, 1]) > 0.02).sum())
        c["p"] = p.copy(); c["p"][:, 1] = ys
    print(dict(stats))
    save(T, OUT)


if __name__ == "__main__":
    main()
