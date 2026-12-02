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

MAXG = 0.25; G = 0.06


def arcl(p): return np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]


def maxgrade(p):
    if len(p) < 2: return 0.0
    d = np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])); return float((np.abs(np.diff(p[:, 1])) / np.maximum(d, 0.3)).max())


def orig_on(p, q):
    """元の線 q の高さを、今の線 p の点（弧長の割合）で取る"""
    if len(q) == len(p): return q[:, 1].copy()
    s = arcl(p); s = s / max(1e-9, s[-1]); t = arcl(q); t = t / max(1e-9, t[-1])
    return np.interp(s, t, q[:, 1])


def lip(s, d):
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
    nl = nc = nrev = 0; changed = set()
    for i, e in enumerate(L):
        p = np.asarray(e["p"], float); q = np.asarray(O["lanes"][i]["p"], float)
        g = maxgrade(p)
        if g <= MAXG or g <= maxgrade(q) + 0.05: continue
        o = orig_on(p, q); s = arcl(p)
        y = o + lip(s, p[:, 1] - o)
        p2 = p.copy(); p2[:, 1] = y; e["p"] = p2; nl += 1; changed.add(i)
    for i, c in enumerate(C):
        p = np.asarray(c["p"], float)
        ya = float(L[c["a"]]["p"][-1][1]); yb = float(L[c["b"]]["p"][0][1])
        bad = maxgrade(p) > MAXG and maxgrade(p) > maxgrade(np.asarray(O["conns"][i]["p"], float)) + 0.05
        endbad = abs(p[0, 1] - ya) > 0.02 or abs(p[-1, 1] - yb) > 0.02
        if not bad and not endbad: continue
        s = arcl(p); f = s / max(1e-9, s[-1])
        if bad:
            o = orig_on(p, np.asarray(O["conns"][i]["p"], float)); base = o
        else: base = p[:, 1].copy()
        y = base + (ya - base[0]) * (1 - f) + (yb - base[-1]) * f
        p2 = p.copy(); p2[:, 1] = y
        if maxgrade(p2) > max(MAXG, maxgrade(np.asarray(O["conns"][i]["p"], float)) + 0.05):
            # 元の形でも段差が残る（両端の高さの差が大きい短い線）: なめらかな S 字
            sm = 3 * f ** 2 - 2 * f ** 3; p2[:, 1] = ya + (yb - ya) * sm; nrev += 1
        c["p"] = p2; nc += 1
    def cnt(T_, k): return sum(maxgrade(np.asarray(e["p"], float)) > 0.3 for e in T_[k])
    print("lanes smoothed", nl, "conns fixed", nc, "(S-curve", nrev, ")")
    print("grade>0.3 lanes", cnt(T, "lanes"), "conns", cnt(T, "conns"), "| orig", cnt(O, "lanes"), cnt(O, "conns"))
    save(T, DATA)


if __name__ == "__main__":
    main()
