"""v109: 高架の車線と地上の車線を交差点の中で直接つなぐ急な線（高さ 2.5m 以上を 9% 超の勾配で上り下りする交差点の中の線）を外す。

症状: 元データで高架の本線と下の交差点が同じ点でつながっていて、交差点の中の線が 40m で 6m 上り下りしていた
      （R2×岡山児島線など）。車がその線で宙を走り、路面もそれに合わせて折れ、くしゃくしゃに見えた。
やり方: そういう線を外す。ただし外すとその車線の出口・入口が無くなる時は残す（行き止まりを作らない）。
使い方: python3 conn_steep_drop.py <data_dir>   （lane_dip_fix.py の後、drive_fit.py の前）
"""
import os, sys, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save


def main():
    DATA = sys.argv[1]; T = load(DATA); C = T["conns"]
    bad = []
    for i, c in enumerate(C):
        p = np.asarray(c["p"], float); s = np.hypot(*np.diff(p[:, [0, 2]], axis=0).T).sum(); dy = abs(p[-1, 1] - p[0, 1])
        if dy > 2.5 and dy / max(s, 1.0) > 0.09: bad.append(i)
    outc = collections.Counter(c["a"] for c in C); inc = collections.Counter(c["b"] for c in C)
    drop = set()
    for i in sorted(bad, key=lambda i: -abs(C[i]["p"][-1][1] - C[i]["p"][0][1])):
        a, b = C[i]["a"], C[i]["b"]
        if outc[a] > 1 and inc[b] > 1: drop.add(i); outc[a] -= 1; inc[b] -= 1
    T["conns"] = [c for i, c in enumerate(C) if i not in drop]
    print("steep cross-level conns", len(bad), "dropped", len(drop), "kept (would dead-end)", len(bad) - len(drop))
    save(T, DATA)


if __name__ == "__main__":
    main()
