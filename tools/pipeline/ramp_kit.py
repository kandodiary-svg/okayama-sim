#!/usr/bin/env python3
"""v118: 橋へ上る坂（取り付け道路）のうち、すぐ横を低い道が並んで走る所を作り直す（data/ramps.json）。

利用者の報告: 「粗さがひとつも残らずに全てが完璧に綺麗になるまで」。画面で見た原因（b8 中島竹田橋の東・b12・b15・b17）:
  PLATEAU の道路の面は高い坂と低い側道を一枚の三角形の網で覆っていて、境目の三角形が高い段と低い段にまたがる。
  段ごとのなめらかな面（GroundDrape）へ寄せると、境目がギザギザの斜めの板・のこぎり歯の壁になる。
直し方（この道具はデータだけ。画面は app.js の BridgeKit が橋と同じ形式で読む。kind = "ramp"）:
  1. 橋でない車道の OSM の道を、向きの近い道ごとに 1 本にまとめ（bridge_kit.chains）、2m おきの中心線と車線の高さの縦断を作る。
  2. 中心線の横 4〜16m に、ほぼ平行（向きの差 35° 以内）で 1m 以上低い別の車線がある点を「横に低い道がある」とする。
     8m 以上続く所（2 点までの切れ目は越える）を、前後 6m 伸ばして 1 本の「坂」にする。既に橋（bridges.json）の床版がある所は除く。
  3. 幅は bridge_kit と同じく、画面の路面（Surf）が縦断の高さ −0.8〜+0.8m で続く所まで。
  4. 低い側の道の高さ（ll / lr、cm、0 = 無し）。画面は坂の縁の外 2.5m に、低い道の高さで舗装の帯を敷く（境目の三角形を消した穴埋め）。
出力: data/ramps.json {"v": 118, "b": [bridges.json と同じ形 + kind "ramp", "ll", "lr"]}
使い方: python3 tools/pipeline/ramp_kit.py <data_dir>
"""
import json, os, sys, math, collections
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from surface_lib import Surf, Waymap
from lane_straighten import load
import bridge_kit as BKP

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "../../data")
STEP = 2.0; DLOW = 1.0; DMIN = 4.0; DMAX = 16.0; COSP = math.cos(math.radians(35)); MINRUN = 8.0; EXT = 6.0
ONLY = os.environ.get("RK_ONLY")   # "x,z,r": その範囲だけ（確認用）


def xy(lat, lon): return BKP.xy(lat, lon)


def main():
    T = load(DATA); WM = Waymap(); S = Surf(DATA)
    W = json.load(open("/tmp/osm_ways_v107.json")); ways = []
    for w in W:
        t = w["tags"]
        if t.get("highway") not in BKP.CARW or t.get("bridge") not in (None, "no") or t.get("tunnel") not in (None, "no"): continue
        if not w.get("geometry") or len(w["geometry"]) < 2: continue
        ways.append(dict(id=w["id"], nodes=w["nodes"], tags=t, P=np.array([xy(g["lat"], g["lon"]) for g in w["geometry"]])))
    BND = json.load(open(os.path.join(HERE, "bounds.json")))
    if ONLY:
        ox, oz, orr = map(float, ONLY.split(","))
        ways = [w for w in ways if (np.hypot(w["P"][:, 0] - ox, w["P"][:, 1] - oz) < orr + 200).any()]
    CH = [c for c in BKP.chains(ways) if c["L"] >= 16]
    print("chains", len(CH), flush=True)
    w2l = collections.defaultdict(list)
    for li, e in enumerate(T["lanes"]):
        for w in WM.lane_ways(e): w2l[w].append(li)
    # 車線の点・向き・どの車線か
    LP = []; LT = []; LI = []
    for li, e in enumerate(T["lanes"]):
        p = np.asarray(e["p"], float)
        if len(p) < 2: continue
        tg = np.gradient(p[:, [0, 2]], axis=0); tg /= np.maximum(1e-9, np.linalg.norm(tg, axis=1))[:, None]
        LP.append(p); LT.append(tg); LI += [li] * len(p)
    LP = np.vstack(LP); LT = np.vstack(LT); LI = np.array(LI); LKD = cKDTree(LP[:, [0, 2]])
    # 既にある橋の床版
    BJ = json.load(open(os.path.join(DATA, "bridges.json")))["b"]; BP = []; BW = []; BY = []
    for b in BJ:
        p = np.array(b["p"]).reshape(-1, 3); w = np.maximum(np.array(b["wl"]), np.array(b["wr"])) / 100
        BP.append(p[:, [0, 2]]); BW.append(w); BY.append(p[:, 1])
    BP = np.vstack(BP); BW = np.concatenate(BW); BY = np.concatenate(BY); BKD = cKDTree(BP)
    def on_bridge(x, z, y):
        for h in BKD.query_ball_point([x, z], 14.0):
            if math.hypot(BP[h, 0] - x, BP[h, 1] - z) < BW[h] + 1.0 and abs(BY[h] - y) < 2.5: return True
        return False
    # となりの道の中心線（幅の打ち切り）
    NB = []; NBi = []
    for ci, c in enumerate(CH):
        Q, _ = BKP.resample(c["P"], STEP); NB.append(Q); NBi += [ci] * len(Q)
    NB = np.vstack(NB); NBi = np.array(NBi); NKD = cKDTree(NB)
    gnd = BKP.ground_fn(DATA)
    out = []; nrun = 0
    for ci, c in enumerate(CH):
        Q, t = BKP.resample(c["P"], STEP); n = len(Q)
        if ONLY and not (np.hypot(Q[:, 0] - ox, Q[:, 1] - oz) < orr).any(): continue
        if Q[:, 0].min() < BND["x0"] + 20 or Q[:, 0].max() > BND["x1"] - 20 or Q[:, 1].min() < BND["z0"] + 20 or Q[:, 1].max() > BND["z1"] - 20: continue
        lanes = sorted({li for wid in c["ids"] for li in w2l.get(wid, [])})
        if not lanes: continue
        own = set(lanes)
        X = np.vstack([T["lanes"][li]["p"] for li in lanes]); s_, d_, e_ = BKP.project(Q, t, X[:, [0, 2]])
        ok = (s_ > -1) & (s_ < t[-1] + 1) & (e_ < 10); X = X[ok]; s_ = s_[ok]
        if len(X) < 3: continue
        dat = np.full(n, np.nan)
        for k in range(n):
            m = np.abs(s_ - t[k]) <= 2.0
            if m.any(): dat[k] = np.max(X[m, 1]) if m.sum() < 3 else np.percentile(X[m, 1], 70)
        good = np.isfinite(dat)
        if good.sum() < max(3, n // 2): continue
        dat = np.interp(t, t[good], dat[good])
        Tg = BKP.tangents(Q); Nm = np.c_[-Tg[:, 1], Tg[:, 0]]
        side = np.zeros((n, 2)); low = np.full((n, 2), np.nan)   # [左, 右]
        for k in range(n):
            hs = LKD.query_ball_point(Q[k], DMAX)
            if not hs: continue
            hs = np.array(hs); hs = hs[[LI[h] not in own for h in hs]]
            if not len(hs): continue
            v = LP[hs][:, [0, 2]] - Q[k]; dl = v @ Nm[k]; du = v @ Tg[k]
            par = np.abs(LT[hs] @ Tg[k]) > COSP
            lowr = (LP[hs, 1] < dat[k] - DLOW) & (LP[hs, 1] > dat[k] - 12)
            sel = par & (np.abs(dl) >= DMIN) & (np.abs(du) < 3.0) & lowr
            for sg, j in ((1, 0), (-1, 1)):
                m = sel & (np.sign(dl) == sg)
                if m.any(): side[k, j] = 1; low[k, j] = float(np.median(LP[hs[m], 1]))
            # 向きを問わず（交差してくぐる道も）、4m 以上離れた低い車線があれば坂の候補
            if (lowr & (np.hypot(dl, du) >= DMIN)).any(): side[k, 0] = max(side[k, 0], 0.5)
        flag = side.any(1)
        # 既に橋のある点は除く
        for k in range(n):
            if flag[k] and on_bridge(Q[k, 0], Q[k, 1], dat[k]): flag[k] = False
        # 続く所（2 点までの切れ目は越える）
        runs = []; k = 0
        while k < n:
            if not flag[k]: k += 1; continue
            a = k; b = k; gap = 0; k += 1
            while k < n:
                if flag[k]: b = k; gap = 0
                else:
                    gap += 1
                    if gap > 2: break
                k += 1
            if t[b] - t[a] >= MINRUN: runs.append((a, b))
        for a, b in runs:
            e = int(EXT / STEP); a = max(0, a - e); b = min(n - 1, b + e)
            while a < b and on_bridge(Q[a, 0], Q[a, 1], dat[a]): a += 1
            while b > a and on_bridge(Q[b, 0], Q[b, 1], dat[b]): b -= 1
            if t[b] - t[a] < MINRUN: continue
            q = Q[a:b + 1]; tt = t[a:b + 1] - t[a]; m = len(q); d = dat[a:b + 1]
            med = np.array([np.median(d[max(0, i - 5):i + 6]) for i in range(m)])
            w = np.where(np.abs(d - med) > 0.5, 0.05, 1.0)
            prof = BKP.smooth_profile(tt, d, w, None, 60.0)
            Tq = BKP.tangents(q); Nq = np.c_[-Tq[:, 1], Tq[:, 0]]
            WL = np.zeros(m); WR = np.zeros(m); JL = np.zeros(m, bool); JR_ = np.zeros(m, bool); tol = 0.8
            for i in range(m):
                for sg, Wa, Ja in ((1, WL, JL), (-1, WR, JR_)):
                    lim = 14.0
                    for dist in np.arange(2.0, 28.0, 1.0):
                        px, pz = q[i] + Nq[i] * sg * dist
                        if any(NBi[h] != ci for h in NKD.query_ball_point([px, pz], 1.6)): lim = dist / 2; break
                    last = 0.0; miss = 0.0; d0 = 0.0
                    while d0 < lim:
                        d0 += 0.5; px, pz = q[i] + Nq[i] * sg * d0
                        lv = S.levels(px, pz)
                        if len(lv) and ((lv > prof[i] - tol) & (lv < prof[i] + tol)).any(): last = d0; miss = 0.0
                        else:
                            miss += 0.5
                            if miss > 1.5: break
                    Ja[i] = lim < 14.0 and last >= lim - 1.5
                    Wa[i] = lim + 0.15 if Ja[i] else last
            def robust(Wv):
                m_ = float(np.median(Wv)); Wv = np.minimum(np.minimum(Wv, m_ * 1.25 + 1.0), 10.0); Wv = np.maximum(Wv, min(m_, 2.5))
                Wv = np.array([np.median(Wv[max(0, i - 3):i + 4]) for i in range(m)])
                for _ in range(4): Wv[1:-1] = 0.25 * Wv[:-2] + 0.5 * Wv[1:-1] + 0.25 * Wv[2:]
                return Wv
            rl = int(JL.mean() < 0.5); rr = int(JR_.mean() < 0.5)
            WL = robust(WL) if rl else np.where(JL, WL, robust(WL)); WR = robust(WR) if rr else np.where(JR_, WR, robust(WR))
            if np.median(WL + WR) < 3.0: continue
            G = np.array([gnd(*q[i]) for i in range(m)])
            lw = low[a:b + 1].copy()
            # 低い道の帯は、坂の縁の外 1.5m に本当に低い路面がある点だけ（堤防の法面などには敷かない）
            for i in range(m):
                for j, sg, Wv in ((0, 1, WL), (1, -1, WR)):
                    if not np.isfinite(lw[i, j]): continue
                    px, pz = q[i] + Nq[i] * sg * (Wv[i] + 1.5); lv = S.levels(px, pz)
                    if not (len(lv) and (np.abs(lv - lw[i, j]) < 0.8).any()): lw[i, j] = np.nan
            LL = np.where(np.isfinite(lw[:, 0]), np.round(lw[:, 0] * 100), 0).astype(int); LR = np.where(np.isfinite(lw[:, 1]), np.round(lw[:, 1] * 100), 0).astype(int)
            out.append(dict(n=c["name"], ids=c["ids"][:6], kind="ramp", d=0.0, rl=rl, rr=rr, tol=tol,
                            p=[round(float(v), 2) for i in range(m) for v in (q[i, 0], prof[i], q[i, 1])],
                            wl=[int(round(v * 100)) for v in WL], wr=[int(round(v * 100)) for v in WR],
                            g=[int(round(v * 100)) for v in G], pier=[], ll=LL.tolist(), lr=LR.tolist()))
            nrun += 1
            print(f"  ramp {c['name'] or '-'} at ({q[m // 2, 0]:.0f},{q[m // 2, 1]:.0f}) L={tt[-1]:.0f} y={prof.min():.1f}-{prof.max():.1f} wl={np.median(WL):.1f} wr={np.median(WR):.1f} low L/R={(LL > 0).mean():.2f}/{(LR > 0).mean():.2f}", flush=True)
    json.dump({"v": 118, "b": out}, open(os.environ.get("RK_OUT") or os.path.join(DATA, "ramps.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("wrote", len(out), "ramps", flush=True)


if __name__ == "__main__":
    main()
