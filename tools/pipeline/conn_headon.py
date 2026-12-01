"""v102: 交差点の中で、向かい合う直進の線（上り・下り）が 2m 以内に重なる所を直す。

国道53号の跨線橋の東の端（x≈133）のように、上り・下りの車線の中心が交差点の前後で横にずれている（中央線が数 m 寄る）所では、
片方の車線の終わりが、もう片方の向きの交差点の中の線の始まりと同じ所（横 0.5m）にあった。車線の終わりで待つ車どうしが
正面からぶつかり、お互いに相手が退くのを待って動かなくなる（交差点の詰まりの元）。

直し方: 向かい合う 2 本の直進の線について、両方の「ずれる区間」を同じ範囲にそろえる。
  - 2 本の線の端（4 点）の前後の範囲 [s0, s1] を求め、線の始まりがその範囲の内側にある向きは、入ってくる車線の終わりを
    範囲の端まで縮める（縮めた分は、その車線から出る他の線の頭に付ける）。
  - 2 本の線を、車線の向きに沿う 3 次の曲線（Hermite）で作り直す。すると 2 本のずれは同じ区間で平行に起こり、横に
    車線 1 本分ほど離れる。
使い方: HO_OUT=出力先 python3 conn_headon.py 入力の data
"""
import os, sys, json, math
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
from lane_straighten import load, save

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "../../data")
OUT = os.environ.get("HO_OUT", DATA)
NEAR = 2.0          # 向かい合う線の点がこれより近いと「重なり」
GOAL = 2.3          # 直したあと、これ以上離れていれば良し
MAXTRIM = 20.0      # 車線の端を縮める長さの上限
MINLANE = 1.0       # 縮めたあとの車線の長さの下限（交差点の間の短い車線も縮める）


def xz(p): return np.asarray(p, float)[:, [0, 2]]


def arclen(p):
    d = np.hypot(*np.diff(xz(p), axis=0).T); return np.r_[0, np.cumsum(d)]


def unit(v):
    n = math.hypot(v[0], v[1]); return v / n if n > 1e-9 else v


def pairs(T, multi=True):
    L = T["lanes"]; C = T["conns"]; pts = []; dirs = []; own = []; ys = []
    for i, c in enumerate(C):
        if c.get("k") != "s": continue
        if multi and (L[c["a"]]["n"] < 2 or L[c["b"]]["n"] < 2): continue
        p = np.asarray(c["p"], float)
        if len(p) < 2: continue
        d = np.gradient(xz(p), axis=0); d /= np.maximum(1e-6, np.hypot(d[:, 0], d[:, 1]))[:, None]
        for k in range(len(p)): pts.append(p[k, [0, 2]]); dirs.append(d[k]); own.append(i); ys.append(p[k, 1])
    if not pts: return []
    pts = np.array(pts); dirs = np.array(dirs); ys = np.array(ys); own = np.array(own)
    pr = cKDTree(pts).query_pairs(NEAR, output_type="ndarray")
    a, b = pr[:, 0], pr[:, 1]
    bad = ((dirs[a] * dirs[b]).sum(1) < -0.8) & (np.abs(ys[a] - ys[b]) < 2) & (own[a] != own[b])
    return sorted(set(tuple(sorted((int(own[x]), int(own[y])))) for x, y in zip(a[bad], b[bad])))


def min_dist(p, q):
    return float(cKDTree(xz(q)).query(xz(p))[0].min())


def hermite(P0, T0, P1, T1):
    """P0→P1 の 3 次曲線（xz は Hermite、y は滑らかに）。0.6m おき"""
    ch = math.hypot(P1[0] - P0[0], P1[2] - P0[2]); n = max(4, int(math.ceil(ch / 0.6)) + 1)
    t = np.linspace(0, 1, n)[:, None]
    h00 = 2 * t ** 3 - 3 * t ** 2 + 1; h10 = t ** 3 - 2 * t ** 2 + t; h01 = -2 * t ** 3 + 3 * t ** 2; h11 = t ** 3 - t ** 2
    m0 = np.array([T0[0], T0[1]]) * ch; m1 = np.array([T1[0], T1[1]]) * ch
    XZ = h00 * np.array([P0[0], P0[2]]) + h10 * m0 + h01 * np.array([P1[0], P1[2]]) + h11 * m1
    s = 3 * t ** 2 - 2 * t ** 3; Y = P0[1] + (P1[1] - P0[1]) * s
    return np.c_[XZ[:, 0], Y[:, 0], XZ[:, 1]]


def end_dir(p, at_end):
    p = np.asarray(p, float); s = arclen(p)
    if at_end:
        k = int(np.searchsorted(s, s[-1] - 4.0)); k = min(k, len(p) - 2); return unit(xz(p)[-1] - xz(p)[k])
    k = int(np.searchsorted(s, 4.0)); k = max(1, min(k, len(p) - 1)); return unit(xz(p)[k] - xz(p)[0])


def trim_end(T, li, trim):
    """車線 li の終わりを trim[m] 縮める。縮めた部分（新しい終わり→元の終わり）を返す"""
    L = T["lanes"]; p = np.asarray(L[li]["p"], float); s = arclen(p); keep = s[-1] - trim
    k = int(np.searchsorted(s, keep))          # s[k-1] < keep <= s[k]
    f = (keep - s[k - 1]) / max(1e-9, s[k] - s[k - 1]); cut = p[k - 1] + (p[k] - p[k - 1]) * f
    L[li]["p"] = np.vstack([p[:k], cut[None]])
    tail = np.vstack([cut[None], p[k:]])
    sig = L[li].get("sig")
    if sig and sig.get("s", 0) > keep - 0.5: sig["s"] = round(max(0.0, keep - 0.5), 2)
    return tail


def trim_start(T, li, trim):
    """車線 li の始まりを trim[m] 縮める。縮めた部分（元の始まり→新しい始まり）を返す。信号の位置（始まりからの距離）もずらす"""
    L = T["lanes"]; p = np.asarray(L[li]["p"], float); s = arclen(p)
    k = int(np.searchsorted(s, trim))          # s[k-1] < trim <= s[k]
    f = (trim - s[k - 1]) / max(1e-9, s[k] - s[k - 1]); cut = p[k - 1] + (p[k] - p[k - 1]) * f
    L[li]["p"] = np.vstack([cut[None], p[k:]])
    head = np.vstack([p[:k], cut[None]])
    sig = L[li].get("sig")
    if sig: sig["s"] = round(max(0.3, sig.get("s", 0) - trim), 2)
    return head


def main():
    T = load(DATA); L = T["lanes"]; C = T["conns"]
    for e in L + C: e["p"] = np.asarray(e["p"], float)
    out_of = {}; in_of = {}
    for i, c in enumerate(C): out_of.setdefault(c["a"], []).append(i); in_of.setdefault(c["b"], []).append(i)
    P0 = pairs(T)
    print("head-on straight conn pairs (multi-lane):", len(P0))
    fixed = skipped = trims = 0; log = []
    for ia, ib in P0:
        ca, cb = C[ia], C[ib]
        if min_dist(ca["p"], cb["p"]) >= GOAL: continue          # 前の組で直った
        o = xz(ca["p"])[0]; t = unit(xz(ca["p"])[-1] - o)
        al = lambda q: float((np.asarray(q)[[0, 2]] - o) @ t)
        a0, a1 = 0.0, al(ca["p"][-1]); b0, b1 = al(cb["p"][0]), al(cb["p"][-1])
        if a1 < 1.0 or b0 < b1 + 1.0: skipped += 1; continue      # 向きが変（U ターンに近い）
        s0, s1 = min(a0, b1), max(a1, b0)
        # 縮める車線: 入ってくる車線の終わり（"e"）・出ていく車線の始まり（"s"）
        need = []
        if a0 - s0 > 0.3: need.append((ca["a"], "e", a0 - s0))
        if b0 < s1 - 0.3: need.append((cb["a"], "e", s1 - b0))
        if a1 < s1 - 0.3: need.append((ca["b"], "s", s1 - a1))
        if b1 > s0 + 0.3: need.append((cb["b"], "s", b1 - s0))
        lis = [li for li, _, _ in need]
        ok = len(set(lis)) == len(lis) and all(tr <= MAXTRIM and arclen(L[li]["p"])[-1] - tr >= MINLANE for li, _, tr in need)
        if not ok: skipped += 1; log.append(dict(a=ia, b=ib, why="trim", need=[round(x[2], 1) for x in need])); continue
        save_state = {li: (L[li]["p"].copy(), json.dumps(L[li].get("sig"))) for li, _, _ in need}; save_c = {}
        for li, end, tr in need:
            trims += 1
            if end == "e":
                tail = trim_end(T, li, tr)
                for ci in out_of.get(li, []):
                    if ci in (ia, ib): continue
                    save_c.setdefault(ci, C[ci]["p"].copy())
                    C[ci]["p"] = np.vstack([tail[:-1], C[ci]["p"]]) if np.hypot(*(tail[-1, [0, 2]] - C[ci]["p"][0, [0, 2]])) < 0.3 else np.vstack([tail, C[ci]["p"]])
            else:
                head = trim_start(T, li, tr)
                for ci in in_of.get(li, []):
                    if ci in (ia, ib): continue
                    save_c.setdefault(ci, C[ci]["p"].copy())
                    C[ci]["p"] = np.vstack([C[ci]["p"], head[1:]]) if np.hypot(*(head[0, [0, 2]] - C[ci]["p"][-1, [0, 2]])) < 0.3 else np.vstack([C[ci]["p"], head])
        old = (ca["p"].copy(), cb["p"].copy())
        for c in (ca, cb):
            la, lb = L[c["a"]]["p"], L[c["b"]]["p"]
            c["p"] = hermite(la[-1], end_dir(la, True), lb[0], end_dir(lb, False))
        d = min_dist(ca["p"], cb["p"])
        if d < GOAL - 0.4:      # 直らない: 元に戻す
            for li, (p, sg) in save_state.items(): L[li]["p"] = p; L[li]["sig"] = json.loads(sg)
            for ci, p in save_c.items(): C[ci]["p"] = p
            ca["p"], cb["p"] = old; skipped += 1; log.append(dict(a=ia, b=ib, why="dist", d=round(d, 2), at=[round(v) for v in o])); continue
        fixed += 1
    P1 = pairs(T)
    print("fixed", fixed, "skipped", skipped, "lane ends trimmed", trims, "remaining pairs", len(P1))
    save(T, OUT)
    json.dump(log[:400], open(os.path.join(OUT, "headon_log.json"), "w"))
    print("written", OUT)


if __name__ == "__main__":
    main()
