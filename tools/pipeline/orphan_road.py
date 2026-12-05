"""v108: 車線の通らない、急な傾きの路面の三角形（PLATEAU の立体交差の坂の取り残し）を消す（data/clear.json に足す）。

症状: 岡山西バイパス・国道53号の立体交差などで、橋の下や脇に、くしゃくしゃに折れた灰色の路面の板（とげ状の塊）が残っていた。
      車線は通っていない（取り付けの坂の面の切れ端）。車がその中に入って見えることもあった。
見つけ方: 道路・標示・橋の層の三角形で、画面の高さ（lift.json の持ち上げ＋conform.bin の合わせ込み後）で
      面の傾きが 0.36 より急（法線の上向き成分 0.15〜0.94。垂直の壁・桁の側面は除く）で高さの差が 0.6m 以上（縁石は残す）、かつ、
      中心の 3.5m 以内に、高さの差 2.5m 未満の車線・交差点の中の線の点が無いもの。
      v108: 車線がある時も、車線の高さより 0.4m 以上突き出ているものと、車線の外（中心から 2m 超）にあるもの（坂の面の折れた切れ端）。
使い方: python3 orphan_road.py <data_dir>   （road_clear.py の後。clear.json に追記する）
"""
import json, os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Geo, Lift, Conform


def lane_points(T, step=1.0):
    P = []
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = np.asarray(e["p"], float)
            for j in range(len(p) - 1):
                a, b = p[j], p[j + 1]; m = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / step))
                P.append(a + (b - a) * (np.arange(m)[:, None] / m))
            P.append(p[-1:])
    return np.vstack(P)

NYLO, NYHI = 0.15, 0.97; RL = 3.5; DY = 2.5


_LAT = {}
def lattice(m):
    """Lift.tess と同じ分け方: 重心座標の格子点 B（点, 3）と小さな三角形 S（三角形, 3 の点番号）"""
    if m in _LAT: return _LAT[m]
    pts = {}; B = []
    def P(i, j):
        if (i, j) not in pts: pts[(i, j)] = len(B); B.append([1 - (i + j) / m, i / m, j / m])
        return pts[(i, j)]
    S = []
    for i in range(m):
        for j in range(m - i):
            S.append([P(i, j), P(i + 1, j), P(i, j + 1)])
            if j < m - i - 1: S.append([P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)])
    _LAT[m] = (np.array(B), np.array(S)); return _LAT[m]


def screen_y(LF, CF, V, deep1):
    """画面の高さ（lift.json の持ち上げ → conform.bin の合わせ込み）。くぐる道の帯の近くは頂点ごと"""
    V = np.asarray(V, float); y = V[:, 1].copy()
    if not len(V): return y
    deep = np.full(len(V), deep1)
    if LF.R:
        nearU = False
        if LF.U is not None:
            U = LF.U; bb = (V[:, 0].min(), V[:, 0].max(), V[:, 2].min(), V[:, 2].max())
            nearU = ((np.minimum(U[:, 0], U[:, 3]) - 10 < bb[1]) & (np.maximum(U[:, 0], U[:, 3]) + 10 > bb[0]) &
                     (np.minimum(U[:, 2], U[:, 5]) - 10 < bb[3]) & (np.maximum(U[:, 2], U[:, 5]) + 10 > bb[2])).any()
        if nearU: dy = np.array([LF.dy(V[v:v + 1, 0], V[v:v + 1, 1], V[v:v + 1, 2], deep[v:v + 1])[0] for v in range(len(V))])
        else:
            saveU = LF.U; LF.U = None; dy = LF.dy(V[:, 0], V[:, 1], V[:, 2], deep); LF.U = saveU
        y = y + dy
    if CF.M: y = CF.adj_many(V[:, 0], V[:, 2], y, True)
    if CF.DR.H is not None and not deep1: y = CF.DR.adj_many(V[:, 0], V[:, 2], y)   # v114: 地上の路面をなめらかな面へ
    return y


def main():
    DATA = sys.argv[1]
    T = load(DATA); P = lane_points(T, 1.0); tr = cKDTree(P[:, [0, 2]])
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin"))
    J = json.load(open(os.path.join(DATA, "clear.json"))); CH = J["chunks"]
    st = collections.Counter(); log = []; NEAR = []
    for c in G.S["chunks"]:
        lay = c["layer"]
        if lay not in ("road", "mark", "bridge"): continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        V = V[:n * 3].copy()
        V0 = V.copy(); deep1 = lay == "bridge"
        V[:, 1] = screen_y(LF, CF, V0, deep1)
        Tr = V.reshape(-1, 3, 3)
        nrm = np.cross(Tr[:, 1] - Tr[:, 0], Tr[:, 2] - Tr[:, 0]); L = np.linalg.norm(nrm, axis=1)
        ok = L > 1e-6; ny = np.zeros(n); ny[ok] = np.abs(nrm[ok, 1]) / L[ok]
        steep = ok & (ny > NYLO) & (ny < NYHI) & (np.ptp(Tr[:, :, 1], axis=1) >= 0.6)   # 縁石（0.2m 前後）は残す
        cen = Tr.mean(1).copy(); top = Tr[:, :, 1].max(1).copy(); bot = Tr[:, :, 1].min(1).copy()
        # v109: 画面では持ち上げ・合わせ込みの所の三角形を 2.5m 以下に分けてから高さを変える（Lift.tess）。分けた後の小さな三角形が急なら、その三角形も折れ目
        T0 = V0.reshape(-1, 3, 3); e = np.max([np.hypot(*(T0[:, a] - T0[:, b])[:, [0, 2]].T) for a, b in ((0, 1), (1, 2), (2, 0))], axis=0)
        msub = np.minimum(48, np.maximum(1, np.ceil(e / 2.5))).astype(int)
        moved = np.abs(V[:, 1] - V0[:, 1]).reshape(-1, 3).max(1) > 0.01; sub = np.zeros(n, bool)
        for m in np.unique(msub[(msub > 1) & ~steep]):
            ts = np.where((msub == m) & ~steep)[0]
            if not len(ts): continue
            cm = T0[ts].mean(1); probe = screen_y(LF, CF, cm, deep1) - cm[:, 1]
            ts = ts[moved[ts] | (np.abs(probe) > 0.01)]
            if not len(ts): continue
            B, S = lattice(m)
            P3 = np.einsum("pk,tkd->tpd", B, T0[ts])
            Y = screen_y(LF, CF, P3.reshape(-1, 3), deep1).reshape(len(ts), -1); P3[:, :, 1] = Y
            St = P3[:, S]   # (t, nsub, 3, 3)
            nn = np.cross(St[:, :, 1] - St[:, :, 0], St[:, :, 2] - St[:, :, 0]); ll = np.linalg.norm(nn, axis=2)
            nys = np.where(ll > 1e-6, np.abs(nn[:, :, 1]) / np.maximum(ll, 1e-9), 1.0)
            bad = (nys > NYLO) & (nys < NYHI) & (np.ptp(St[:, :, :, 1], axis=2) >= 0.4)
            hit = bad.any(1)
            for t, row, Sb in zip(ts[hit], bad[hit], St[hit]):
                k = int(np.argmax(row)); steep[t] = True; sub[t] = True; cen[t] = Sb[k].mean(0); top[t] = Sb[row][:, :, 1].max(); bot[t] = Sb[row][:, :, 1].min()
        if not steep.any(): continue
        idx = np.where(steep)[0]
        nb = tr.query_ball_point(cen[idx][:, [0, 2]], RL)
        kill = []
        for t, ii in zip(idx, nb):
            if not ii:
                if not sub[t]: kill.append(int(t))
                continue
            ii = np.array(ii); near = ii[np.abs(P[ii, 1] - cen[t, 1]) < DY]
            if not len(near):
                if not sub[t]: kill.append(int(t))
                continue
            # v108: 車線の高さより 0.4m 以上突き出た急な面は、坂の面の折れた切れ端（本物の坂は 0.36 より急にならない。車線の高さ近くの折れ目は Conform が平らにする）
            dh = np.hypot(P[near, 0] - cen[t, 0], P[near, 2] - cen[t, 2]); ly = P[near[np.argmin(dh)], 1]
            if sub[t] and dh.min() > 2.0: continue   # 分けた後だけ急な三角形は、帯で覆える車線の上だけ消す（他は消すと大きな穴になる）
            if sub[t]: kill.append(int(t)); NEAR.append((cen[t, 0], ly, cen[t, 2])); continue
            if top[t] > ly + 0.4 or dh.min() > 2.0: kill.append(int(t))   # 突き出た面と、車線の外（中心から 2m 超）の急な面
            elif lay != "bridge" or bot[t] > ly - 0.6:
                # v109: 車線の上の急な面も折れ目（本物の坂は 14° より急にならない）。消して、その車線に沿って舗装の帯を敷く（橋は路面の高さの面だけ。桁は残す）
                kill.append(int(t)); NEAR.append((cen[t, 0], ly, cen[t, 2]))
        if not kill: continue
        key = c["file"] + ":" + str(c["pos"])
        CH[key] = sorted(set(CH.get(key, [])) | set(kill)); st[lay] += len(kill)
        for t in kill[:3]: log.append([round(float(cen[t, 0]), 1), round(float(cen[t, 2]), 1), lay])
    ribbons(DATA, T, NEAR)
    J["note"] = J.get("note", "") + " / v108: 車線の通らない急な路面の三角形（orphan_road.py）"
    json.dump(J, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    json.dump(log, open("/tmp/orphan_road_log.json", "w"))
    print("steep orphan road triangles removed", dict(st))


def ribbons(DATA, T, NEAR, R=3.0, HW=2.0):
    """v109: 車線の上の折れた面を消した所に、車線に沿った舗装の帯（lift.json の decks、t=1: 上面だけ、車線より 5cm 下）を敷く"""
    if not NEAR: return
    N = np.array(NEAR); kt = cKDTree(N[:, [0, 2]]); LP = lane_points(T, 0.5); lt = cKDTree(LP[:, [0, 2]])
    LJ = json.load(open(os.path.join(DATA, "lift.json"))); decks = [d for d in LJ.get("decks", []) if not d.get("t")]; add = 0
    for e in list(T["lanes"]) + list(T["conns"]):
        p = np.asarray(e["p"], float); s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
        if s[-1] < 0.5: continue
        t = np.r_[np.arange(0, s[-1], 1.0), s[-1]]; q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]
        hit = np.zeros(len(q), bool)
        for k, ii in enumerate(kt.query_ball_point(q[:, [0, 2]], R)):
            if ii and (np.abs(N[ii, 1] - q[k, 1]) < 1.0).any(): hit[k] = True
        if not hit.any(): continue
        idx = np.where(hit)[0]
        for r in np.split(idx, np.where(np.diff(idx) > 3)[0] + 1):
            a = max(0, r[0] - 3); b = min(len(q) - 1, r[-1] + 3)
            if b <= a: continue
            Q = q[a:b + 1]; w = np.full(len(Q), HW)
            # 帯より 0.25m 以上低い隣の車線は覆わない（帯の端を、その車線の中心から 1m 手前までにする）
            for k, ii in enumerate(lt.query_ball_point(Q[:, [0, 2]], HW + 1.0)):
                if not ii: continue
                ii = np.array(ii); lo = ii[LP[ii, 1] < Q[k, 1] - 0.25]
                if len(lo): w[k] = min(w[k], max(0.5, float(np.hypot(LP[lo, 0] - Q[k, 0], LP[lo, 2] - Q[k, 2]).min()) - 1.0))
            decks.append(dict(p=[round(float(v), 2) for v in Q.ravel()], hw=HW, w=[round(float(v), 2) for v in w], t=1)); add += 1
    LJ["decks"] = decks
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("road ribbons along lanes", add)


if __name__ == "__main__":
    main()
