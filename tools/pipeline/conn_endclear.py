"""v107: 交差点の手前で、隣の車線の終わり（停止位置）の上を通る交差点の中の線（conns）を直す。

症状: 国道53号の跨線橋の東の交差点で、西行きの隣り合う 2 車線の終わりが 7m 前後ずれていて、
      手前で終わる車線（11987）の交差点の中の線が、隣の車線（11988）の終わりのすぐ横（0.6m）を斜めに横切っていた。
      隣の車線の終わりで待つ車が線をふさぎ、その車は交差点の中の車が出るのを待つので、互いに待って動かなくなった（毎回渋滞）。
見つけ方: 同じ交差点（同じ to ノード）に同じ向きで並んで入る 2 本の車線 A・B（横へ 6m 以内）で、A の交差点の中の線が B の終わりから 1.8m 以内
      （高さの差 2.4m 未満）を通り、B の終わりが A の終わりより進行方向の先にある所。
直し方: 先まで延びている B の終わりを A の終わりの位置まで縮め（conn_headon.trim_end）、B から出る交差点の中の線を
      新しい終わりから行き先の車線の始まりまで 3 次曲線（Hermite）で作り直す。作り直した後も同じ向きの車線の終わりの
      1.8m 以内を通る線が残る時は元に戻す。
使い方: python3 conn_endclear.py <data_dir>   （CE_OUT=出力先。既定は同じ所）
"""
import os, sys, math, copy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from conn_headon import xz, arclen, unit, hermite, end_dir, trim_end

NEAR = 1.8; MAXTRIM = 15.0


def seg_dist(P, q):
    """点 q から折れ線 P（xz）までの距離と、その点の高さ"""
    a = P[:-1]; b = P[1:]; v = b[:, [0, 2]] - a[:, [0, 2]]; L2 = np.maximum(1e-9, (v * v).sum(1))
    t = np.clip(((q[[0, 2]] - a[:, [0, 2]]) * v).sum(1) / L2, 0, 1)
    d = np.hypot(*(a[:, [0, 2]] + v * t[:, None] - q[[0, 2]]).T); k = int(np.argmin(d))
    return d[k], a[k, 1] + (b[k, 1] - a[k, 1]) * t[k]


def main():
    DATA = sys.argv[1]; OUT = os.environ.get("CE_OUT", DATA)
    T = load(DATA); L = T["lanes"]; C = T["conns"]
    outc = {}; byto = {}
    for i, c in enumerate(C): outc.setdefault(c["a"], []).append(i)
    for i, e in enumerate(L): byto.setdefault(e["to"], []).append(i)
    fixed = 0; tried = 0
    for node, ls in byto.items():
        if len(ls) < 2: continue
        for A in ls:
            if A not in outc: continue
            for B in ls:
                if B == A: continue
                pa = np.asarray(L[A]["p"], float); pb = np.asarray(L[B]["p"], float)
                eA = pa[-1]; eB = pb[-1]; dA = end_dir(pa, True)
                dB = end_dir(pb, True)
                if float(np.dot(dA, dB)) < 0.8: continue          # 同じ向きに並ぶ車線だけ（横の道の停止位置は対象外）
                rel = xz(eB[None])[0] - xz(eA[None])[0]
                ahead = float(np.dot(rel, dA)); side = abs(float(rel[0] * dA[1] - rel[1] * dA[0]))
                if ahead < 0.5 or side > 6.0: continue
                hit = False
                for ci in outc[A]:
                    if C[ci]["a"] == C[ci]["b"]: continue
                    d, y = seg_dist(np.asarray(C[ci]["p"], float), eB)
                    if d < NEAR and abs(y - eB[1]) < 2.4: hit = True; break
                if not hit: continue
                tried += 1
                # B（先まで延びている方）の終わりを A の終わりの位置まで縮め、B から出る線を作り直す
                if B not in outc: continue
                trim = ahead
                if trim > MAXTRIM or trim > arclen(pb)[-1] * 0.5: continue
                save_l = copy.deepcopy(L[B]); save_c = {ci: copy.deepcopy(C[ci]) for ci in outc[B]}
                trim_end(T, B, trim)
                pb2 = np.asarray(L[B]["p"], float); e2 = pb2[-1]; t0 = end_dir(pb2, True)
                for ci in outc[B]:
                    if C[ci]["a"] == C[ci]["b"]: continue
                    pbn = np.asarray(L[C[ci]["b"]]["p"], float); C[ci]["p"] = hermite(e2, t0, pbn[0], end_dir(pbn, False))
                # 確かめる: 同じ向きの車線の終わりの上を通る線が残っていないか（A・B の両方）
                ok = True
                for X in (A, B):
                    for ci in outc.get(X, []):
                        q = np.asarray(C[ci]["p"], float)
                        for B2 in ls:
                            if B2 == X: continue
                            p2 = np.asarray(L[B2]["p"], float)
                            if float(np.dot(end_dir(p2, True), end_dir(np.asarray(L[X]["p"], float), True))) < 0.8: continue
                            d, y = seg_dist(q, p2[-1])
                            if d < NEAR and abs(y - p2[-1][1]) < 2.4: ok = False
                if ok: fixed += 1
                else:
                    L[B] = save_l
                    for ci, c in save_c.items(): C[ci] = c
    print("lane ends on a neighbour's junction path:", tried, "fixed", fixed)
    save(T, OUT)


if __name__ == "__main__":
    main()
