"""v107: lane_surface.py の後で、車線・交差点の中の線の高さの段差（急な勾配）をなくす。

症状: 路面の段を選ぶ時、立体交差の取り付け部（地上の道と橋の道がつながる所）で、途中から別の段（地上⇔橋）へ
      飛び移った線があった（勾配 30% 超の段差が車線 1,500 本・交差点の中の線 2,600 本）。車が段差で大きく傾き、
      路面に沈み込んだり宙に浮いたりした（国道2号バイパスの岡山児島線との立体交差など）。
直し方: 段差のある線（勾配が MAXG を超え、元の高さより悪くなった線）は、元の高さ o と新しい高さ n の差 δ = n − o を
      なめらかにして（5 点の中央値のあと、傾き G 以下の上下の包絡線の平均）、y = o + δ' にする。
      交差点の中の線は、つながる車線の端に両端を合わせる（差を線形に配る）。それでも段差が残る線は元の形の高さに戻す。
使い方: python3 lane_grade_fix.py <data_dir> <元の traffic のある dir>
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save

MAXG = 0.25; G = float(os.environ.get('LG_G', '0.12'))


def arcl(p): return np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]


def maxgrade(p):
    if len(p) < 2: return 0.0
    d = np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])); return float((np.abs(np.diff(p[:, 1])) / np.maximum(d, 0.3)).max())


def g25(p, w=2.5):
    """車の前後の車輪の間（2.5m）で見た勾配の最大"""
    if len(p) < 2: return 0.0
    s = arcl(p)
    if s[-1] < w: return abs(p[-1, 1] - p[0, 1]) / max(s[-1], 1.0)
    t = np.arange(0, s[-1] - w + 1e-9, 0.5)
    return float(np.abs(np.interp(t + w, s, p[:, 1]) - np.interp(t, s, p[:, 1])).max() / w)


def steep(p, q):
    """新しい線 p が段差を持ち、元の線 q より悪い"""
    return (maxgrade(p) > MAXG and maxgrade(p) > maxgrade(q) + 0.05) or (g25(p) > 0.2 and g25(p) > g25(q) + 0.05)


def orig_on(p, q):
    """元の線 q の高さを、今の線 p の点（弧長の割合）で取る"""
    if len(q) == len(p): return q[:, 1].copy()
    s = arcl(p); s = s / max(1e-9, s[-1]); t = arcl(q); t = t / max(1e-9, t[-1])
    return np.interp(s, t, q[:, 1])


def lip(s, d, G=G):
    """傾き G 以下になめらかにした δ"""
    n = len(d)
    if n >= 5:
        pad = np.r_[d[:1], d[:1], d, d[-1:], d[-1:]]
        d = np.median(np.c_[pad[:-4], pad[1:-3], pad[2:-2], pad[3:-1], pad[4:]], 1)
    S = np.abs(s[:, None] - s[None, :]) * G
    U = (d[None, :] + S).min(1); L = (d[None, :] - S).max(1)
    return (U + L) / 2


def main():
    DATA, ORIG = sys.argv[1], sys.argv[2]
    T = load(DATA); O = load(ORIG); L = T["lanes"]; C = T["conns"]
    nl = nc = nrev = nrevl = 0; changed = set()
    for i, e in enumerate(L):
        p = np.asarray(e["p"], float); q = np.asarray(O["lanes"][i]["p"], float)
        if not steep(p, q): continue
        o = orig_on(p, q); s = arcl(p); p2 = p.copy()
        for g in (G, 0.08, 0.05, 0.03):
            p2[:, 1] = o + lip(s, p[:, 1] - o, g)
            if not steep(p2, q): break
        else: p2[:, 1] = o; nrevl += 1
        e["p"] = p2; nl += 1; changed.add(i)
    # 車線どうしのつなぎ目の段差: 交差点の中の線の両端の車線の高さの差が、線の長さに対して急すぎる（元はそうでない）所は、
    # 両方の車線のつなぎ目の側で、元の高さから 0.3m 以上離れている区間を元の高さに戻す（10m かけて今の高さへ）
    def revert_end(li, at_end):
        p = np.asarray(L[li]["p"], float); q = orig_on(p, np.asarray(O["lanes"][li]["p"], float))
        dev = np.abs(p[:, 1] - q) > 0.3; s = arcl(p)
        if not (dev[-1] if at_end else dev[0]): return False
        idx = range(len(p) - 1, -1, -1) if at_end else range(len(p))
        k_last = None
        for k in idx:
            if not dev[k]: break
            k_last = k
        d = (s[-1] - s) if at_end else s; lim = d[k_last]
        w = np.clip(1 - (d - lim) / 10.0, 0, 1); w[d <= lim] = 1
        p2 = p.copy(); p2[:, 1] = p[:, 1] * (1 - w) + q * w; L[li]["p"] = p2; changed.add(li); return True
    njr = 0
    for it in range(5):
        nchg = 0
        for i, c in enumerate(C):
            if c["a"] == c["b"]: continue
            p = np.asarray(c["p"], float); ln = max(arcl(p)[-1], 1.0)
            ya = float(L[c["a"]]["p"][-1][1]); yb = float(L[c["b"]]["p"][0][1])
            qo = np.asarray(O["conns"][i]["p"], float)
            if abs(yb - ya) / ln > 0.25 and abs(yb - ya) / ln > g25(qo) + 0.1:
                r1 = revert_end(c["a"], True); r2 = revert_end(c["b"], False)
                if r1 or r2: nchg += 1
        njr += nchg
        if not nchg: break
    print("lane joints with a step:", njr)
    for i, c in enumerate(C):
        p = np.asarray(c["p"], float)
        ya = float(L[c["a"]]["p"][-1][1]); yb = float(L[c["b"]]["p"][0][1])
        qo = np.asarray(O["conns"][i]["p"], float); bad = steep(p, qo)
        endbad = abs(p[0, 1] - ya) > 0.02 or abs(p[-1, 1] - yb) > 0.02
        if not bad and not endbad: continue
        s = arcl(p); f = s / max(1e-9, s[-1])
        p2 = p.copy(); o = orig_on(p, qo)
        for g in ((G, 0.08, 0.05, 0.03, None) if bad else (None,)):
            base = p[:, 1].copy() if not bad else (o if g is None else o + lip(s, p[:, 1] - o, g))
            p2[:, 1] = base + (ya - base[0]) * (1 - f) + (yb - base[-1]) * f
            if not steep(p2, qo): break
        if steep(p2, qo):
            # 元の形でも段差が残る（両端の高さの差が大きい短い線）: なめらかな S 字
            sm = 3 * f ** 2 - 2 * f ** 3; p2[:, 1] = ya + (yb - ya) * sm; nrev += 1
        c["p"] = p2; nc += 1
    # 残った段差（元のデータからある橋の取り付け部の高さの食い違いなど）: 前後の車線の端と交差点の中の線を 1 本の線として、
    # 勾配 GJ 以下になめらかにする（段差を前後 W m の坂にする）
    GJ = 0.12; nj = 0; touched = set()
    for i, c in enumerate(C):
        if c["a"] == c["b"]: continue
        p = np.asarray(c["p"], float)
        if g25(p) <= 0.25: continue
        A = np.asarray(L[c["a"]]["p"], float); B = np.asarray(L[c["b"]]["p"], float)
        dy = abs(p[-1, 1] - p[0, 1]); W = min(60.0, dy / GJ / 2 + 8)
        sa = arcl(A); sb = arcl(B)
        ka = np.where(sa[-1] - sa <= W)[0]; kb = np.where(sb <= W)[0]
        ch = np.vstack([A[ka], p[1:-1], B[kb]]); sc = arcl(ch); y0 = lip(sc, ch[:, 1], GJ)
        # 線の端（W m 先）では元の高さに戻るよう、なめらかに混ぜる（前後の普通の坂を平らにして、端に折れ目を作らないため）
        jc = 0.5 * (sc[len(ka) - 1] + sc[min(len(sc) - 1, len(ka) + len(p) - 2)])
        u = np.clip(np.abs(sc - jc) / W, 0, 1); w = 0.5 * (1 + np.cos(np.pi * u))
        y = ch[:, 1] * (1 - w) + y0 * w
        na, nm = len(ka), len(p) - 2
        A2 = A.copy(); A2[ka, 1] = y[:na]; B2 = B.copy(); B2[kb, 1] = y[na + nm:]
        p2 = p.copy(); p2[0, 1] = y[na - 1]; p2[1:-1, 1] = y[na:na + nm]; p2[-1, 1] = y[na + nm]
        L[c["a"]]["p"] = A2; L[c["b"]]["p"] = B2; c["p"] = p2; nj += 1; touched |= {c["a"], c["b"]}
    # 端を合わせ直す
    for c in C:
        if c["a"] in touched or c["b"] in touched:
            p = np.asarray(c["p"], float); ya = float(L[c["a"]]["p"][-1][1]); yb = float(L[c["b"]]["p"][0][1])
            if abs(p[0, 1] - ya) > 0.02 or abs(p[-1, 1] - yb) > 0.02:
                f = arcl(p); f = f / max(1e-9, f[-1]); p = p.copy(); p[:, 1] += (ya - p[0, 1]) * (1 - f) + (yb - p[-1, 1]) * f; c["p"] = p
    print("steps spread over the lanes before/after:", nj)
    def cnt(T_, k): return sum(g25(np.asarray(e["p"], float)) > 0.25 for e in T_[k])
    print("lanes smoothed", nl, "(back to original", nrevl, ")", "conns fixed", nc, "(S-curve", nrev, ")")
    print("grade(2.5m)>0.25 lanes", cnt(T, "lanes"), "conns", cnt(T, "conns"), "| orig", cnt(O, "lanes"), cnt(O, "conns"))
    save(T, DATA)


if __name__ == "__main__":
    main()
