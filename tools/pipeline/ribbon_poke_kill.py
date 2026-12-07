"""v125: 車線に沿った舗装の帯（lift.json t=1）の上へ突き出た PLATEAU の路面の三角形を消す（帯がその所の路面になる）。

症状: 百間川の堤防の坂道 (6503,53) で、帯（車線の高さ 4.1m）の範囲の中に元の路面の 1.5m 角が 0.4〜0.5m 高く残り、
      縁の壁つきの箱のように見えた。なめらかな面（路面 DEM）の無い所では app が寄せないので残る。
直し方: 帯の中心線から帯の幅以内に重心がある道路の層の三角形で、画面の高さ（持ち上げ・合わせ込みの後）の一番低い頂点が
      帯の高さ +0.15m より上、一番高い頂点が +1.5m より下の物を clear.json に足す（橋・高架の床は 1.5m より上なので残る）。
使い方: python3 ribbon_poke_kill.py <data_dir>   （ribbon_sync.py の後）
"""
import os, sys, json
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo, Lift, Conform
from orphan_road import screen_y

UP = 0.15; TOP = 1.5


def main():
    DATA = sys.argv[1]; sc = json.load(open(os.path.join(DATA, "scene.json"))); G = Geo(DATA)
    LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    CL = json.load(open(os.path.join(DATA, "clear.json"))); LJ = json.load(open(os.path.join(DATA, "lift.json")))
    S = []   # 帯の中心線の 0.5m おきの点 (x, y, z, 半幅)
    for d in LJ["decks"]:
        if not d.get("t"): continue
        q = np.array(d["p"], float).reshape(-1, 3); w = np.array(d.get("w") or [d.get("hw", 2.0)] * len(q), float)
        for k in range(len(q) - 1):
            L = np.hypot(q[k + 1, 0] - q[k, 0], q[k + 1, 2] - q[k, 2]); n = max(1, int(L / 0.5))
            for t in np.arange(n) / n: S.append(list(q[k] + (q[k + 1] - q[k]) * t) + [w[k] + (w[k + 1] - w[k]) * t])
        S.append(list(q[-1]) + [w[-1]])
    S = np.array(S); tr = cKDTree(S[:, [0, 2]]); print("ribbon samples", len(S))
    bb = (S[:, 0].min() - 3, S[:, 0].max() + 3, S[:, 2].min() - 3, S[:, 2].max() + 3); nk = 0; sites = []
    for c in sc["chunks"]:
        if c["layer"] != "road": continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        Tr = V[:n * 3].reshape(-1, 3, 3); cen = Tr.mean(1)
        dd, jj = tr.query(cen[:, [0, 2]], distance_upper_bound=3.0)
        cand = np.where(np.isfinite(dd))[0]
        if not len(cand): continue
        jj = np.minimum(jj, len(S) - 1); cand = cand[dd[cand] < S[jj[cand], 3]]
        if not len(cand): continue
        key = c["file"] + ":" + str(c["pos"]); kl = set(CL["chunks"].get(key, []))
        cand = np.array([k for k in cand if k not in kl])
        if not len(cand): continue
        Y = screen_y(LF, CF, Tr[cand].reshape(-1, 3), False).reshape(-1, 3)
        ry = S[jj[cand], 1] - 0.07
        hit = (Y.min(1) > ry + UP) & (Y.max(1) < ry + TOP)
        if hit.any():
            ks = [int(k) for k in cand[hit]]; CL["chunks"][key] = sorted(kl | set(ks)); nk += len(ks)
            sites += [(round(float(cen[k, 0])), round(float(cen[k, 2]))) for k in ks[:1]]
    CL["note"] = CL.get("note", "") + " / v125: 舗装の帯の上へ突き出た路面（ribbon_poke_kill.py）"
    json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    print("poking road triangles removed", nk, "e.g.", sites[:20])


if __name__ == "__main__":
    main()
