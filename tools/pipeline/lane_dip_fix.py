"""v109: 車線の高さの「急に落ちて戻る谷」「急に上がって戻るこぶ」を平らにする。

症状: 国道2号岡山西バイパスの本線（高架 7m）の車線が途中で地面（1.4m）まで落ちてまた上がる、
      高架の下をくぐる地上の道の車線が途中だけ高架の高さまで持ち上がる、などの元データの誤り（v63 から）。
      車がその谷・こぶを走り、路面もそれに合わせて（conform.py）折れ曲がり、くしゃくしゃに見えていた。
見つけ方: 車線を直進方向につないだ列（交差点の中の線も含む）ごとに、地面からの高さ r を 1m ごとに取り、
      幅 W の closing（谷を埋める）/ opening（こぶを削る）との差が 1.0m を超える所を候補にし、
      その中に 5m で 8.5% を超える坂がある所だけを誤りとする（本物の跨線橋・アンダーパスの坂は 7% 以下）。
直し方: その区間の高さを両端の高さを結ぶ直線にする。つながる交差点の中の線は端の差を線形に配る。
使い方: python3 lane_dip_fix.py <data_dir>
"""
import os, sys, json, collections
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import grey_closing, grey_opening, median_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
import rail_clearance as RC

DBG = set(int(v) for v in os.environ.get('LD_DBG', '').split(',') if v)
W = int(os.environ.get("LD_W", 241)); TH = 1.0; GMAX = 9.0


def head(p, end):
    q = p[-min(len(p), 6):] if end else p[:min(len(p), 6)]
    d = q[-1, [0, 2]] - q[0, [0, 2]]; n = np.hypot(*d)
    return d / n if n > 1e-6 else np.zeros(2)


def main():
    DATA = sys.argv[1]; RC.DATA = DATA; D = RC.load_drive(); T = load(DATA)
    L, C = T["lanes"], T["conns"]
    JR = json.load(open(os.path.join(DATA, "jr.json"))); RP, _ = RC.rails(JR); rtree = cKDTree(RP[:, [0, 2]])
    LJ = json.load(open(os.path.join(DATA, "lift.json")))
    UP = np.vstack([np.array(u["p"]).reshape(-1, 3) for u in LJ.get("under", [])] or [np.zeros((0, 3))]); utree = cKDTree(UP[:, [0, 2]]) if len(UP) else None
    outc = collections.defaultdict(list); inc = collections.defaultdict(list)
    for ci, c in enumerate(C): outc[c["a"]].append(ci); inc[c["b"]].append(ci)
    def straight(ci):
        c = C[ci]; a, b = L[c["a"]]["p"], L[c["b"]]["p"]
        if len(a) < 2 or len(b) < 2: return -2
        return float(np.dot(head(np.asarray(a), True), head(np.asarray(b), False)))
    succ = {}; pred = {}
    for a in range(len(L)):
        if outc[a]:
            ci = max(outc[a], key=straight)
            if straight(ci) > 0.5: succ[a] = ci
    for b in range(len(L)):
        if inc[b]:
            ci = max(inc[b], key=straight)
            if straight(ci) > 0.5: pred[b] = ci
    # 互いに一番まっすぐな相手を優先し、残りは一方だけでもつなぐ（合流・分岐の所で列が切れないように）
    nxt = {a: ci for a, ci in succ.items() if pred.get(C[ci]["b"]) == ci}
    taken = {C[ci]["b"] for ci in nxt.values()}
    for a, ci in succ.items():
        if a not in nxt and C[ci]["b"] not in taken: nxt[a] = ci; taken.add(C[ci]["b"])
    has_prev = {C[ci]["b"] for ci in nxt.values()}
    AP = []; AH = []; AF = []
    for e in list(L) + list(C):
        p = np.asarray(e["p"], float)
        if len(p) < 2: continue
        d = np.gradient(p[:, [0, 2]], axis=0); d /= np.maximum(1e-9, np.linalg.norm(d, axis=1))[:, None]
        ss = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
        ya = np.interp(ss - 6, ss, p[:, 1]); yb = np.interp(ss + 6, ss, p[:, 1]); span = np.minimum(ss + 6, ss[-1]) - np.maximum(ss - 6, 0)
        fl = (np.abs(yb - ya) / np.maximum(span, 1.0) < 0.03) & (span > 6)
        AP.append(p); AH.append(d); AF.append(fl)
    AP = np.vstack(AP); AH = np.vstack(AH); AF = np.concatenate(AF); atree = cKDTree(AP[:, [0, 2]])
    def parallel_at(xx, zz, hx, hz, lv, up):
        ii = np.array(atree.query_ball_point([xx, zz], 7.0), int)
        if not len(ii): return False
        dy = (AP[ii, 1] - lv) * (1 if up else -1)
        return bool(((dy > -0.7) & (dy < 2.0) & (np.abs(AH[ii, 0] * hx + AH[ii, 1] * hz) > 0.8) & AF[ii]).any())   # 平らな（本物の高さの）並ぶ車線
    seen = set(); chains = []
    starts = [a for a in range(len(L)) if a not in has_prev] + list(range(len(L)))
    for a in starts:
        if a in seen: continue
        ch = []; x = a
        while x is not None and x not in seen:
            seen.add(x); ch.append(("lanes", x))
            ci = nxt.get(x)
            if ci is None: break
            ch.append(("conns", ci)); x = C[ci]["b"]
        chains.append(ch)
    print("chains", len(chains))
    old_end = {}
    nfix = 0; nreg = 0; regs = []; used_conn = set()
    for ch in chains:
        segs = []; P = []
        for kind, i in ch:
            p = np.asarray(T[kind][i]["p"], float)
            st = 1 if P else 0
            for j in range(st, len(p)): P.append(p[j]); segs.append((kind, i, j))
            if kind == "conns": used_conn.add(i)
        P = np.array(P)
        if len(P) < 3: continue
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, [0, 2]], axis=0).T))]
        if s[-1] < 30: continue
        t = np.arange(0, s[-1] + 1e-6, 1.0)
        x = np.interp(t, s, P[:, 0]); z = np.interp(t, s, P[:, 2]); y = np.interp(t, s, P[:, 1])
        g = median_filter(RC.ground_at(D, x, z), size=31, mode="nearest"); r = y - g
        n = len(t); fixed = False; ynew = P[:, 1].copy(); dbg = any(k == "lanes" and i in DBG for k, i in ch)
        g10 = np.zeros(n)
        if n > 11: g10[5:-5] = np.abs(y[10:] - y[:-10]) / 10 * 100
        R = 120
        Lm = np.array([y[max(0, i - R):i + 1].max() for i in range(n)]); Rm = np.array([y[i:i + R + 1].max() for i in range(n)])
        Ln = np.array([y[max(0, i - R):i + 1].min() for i in range(n)]); Rn = np.array([y[i:i + R + 1].min() for i in range(n)])
        dip = np.minimum(Lm, Rm) - y; hump = y - np.maximum(Ln, Rn)
        done = np.zeros(n, bool)
        for kind_, dev in (("dip", dip), ("hump", hump)):
            order = np.argsort(-dev); skip = np.zeros(n, bool)
            for i in order:
                if dev[i] <= TH: break
                if done[i]: continue
                lv = (min(Lm[i], Rm[i]) - 0.2) if kind_ == "dip" else (max(Ln[i], Rn[i]) + 0.2)
                ok = (y >= lv) if kind_ == "dip" else (y <= lv)
                a0 = i
                while a0 > 0 and not ok[a0]: a0 -= 1
                a1 = i
                while a1 < n - 1 and not ok[a1]: a1 += 1
                if done[a0:a1 + 1].any() or skip[i]: continue
                ext = y[a0:a1 + 1]; flat = ((np.abs(ext - (ext.min() if kind_ == 'dip' else ext.max())) < 0.3).sum()); skip[a0:a1 + 1] = True   # 谷底・こぶの頂の平らな長さ (m)
                hx, hz = x[min(n - 1, i + 2)] - x[max(0, i - 2)], z[min(n - 1, i + 2)] - z[max(0, i - 2)]; hl = np.hypot(hx, hz) or 1
                if dbg: print("DBG", kind_, round(x[i]), round(z[i]), a0, a1, flat, lv, parallel_at(x[i], z[i], hx / hl, hz / hl, lv + (0.2 if kind_ == "dip" else -0.2), kind_ == "dip"))
                steepflat = False
                if flat >= 15 and not parallel_at(x[i], z[i], hx / hl, hz / hl, lv + (0.2 if kind_ == "dip" else -0.2), kind_ == "dip"):   # 平らな地上区間・高架区間は本物
                    # ただし谷底が平らでも、両側が 10% を超える急な坂で、外側 25m が元の高さのまま続く谷は誤り
                    #（高架の本線の両方向の車線が同じ所で地面まで落ちていた R2×岡山児島線。こぶの間の地上区間はこの条件に入らない）
                    if kind_ != "dip" or g10[a0:a1 + 1].max() <= 12.0: continue
                    ext = y[a0:a1 + 1]; ex = ext.min(); on = np.where(np.abs(ext - ex) < 0.3)[0]
                    fl = abs(y[a0] - ex) / max(1.0, on[0]); fr = abs(y[a1] - ex) / max(1.0, (a1 - a0) - on[-1])
                    def plat(k, d):
                        j = k + d * 25
                        if not (0 <= j < n): return True
                        seg = y[min(k, j):max(k, j) + 1]; return np.abs(seg - y[k]).max() < 1.0
                    if not (min(fl, fr) > 0.10 and plat(a0, -1) and plat(a1, 1)): continue
                    steepflat = True
                if g10[a0:a1 + 1].max() <= GMAX: continue
                rd = (min(r[a0], r[a1]) - r[i]) if kind_ == "dip" else (r[i] - max(r[a0], r[a1]))
                if rd < TH: continue
                if np.ptp(g[a0:a1 + 1]) > 2.0: continue                          # 起伏のある所（山道）は地形に従っているので触らない                                             # 地面に沿った山道の谷・峠
                if kind_ == "hump" and rtree.query(np.c_[x[a0:a1 + 1], z[a0:a1 + 1]])[0].min() < 12: continue   # 線路をまたぐ本物の跨線橋
                if utree is not None:   # v107 のアンダーパスの車線そのもの（下の道の帯に沿って同じ高さ）は触らない
                    dq, iq = utree.query(np.c_[x[a0:a1 + 1], z[a0:a1 + 1]])
                    if ((dq < 3) & (np.abs(UP[iq, 1] - y[a0:a1 + 1]) < 1.5)).mean() > 0.6: continue
                s0, s1 = t[a0], t[a1]; y0, y1 = y[a0], y[a1]
                m = (s > s0) & (s < s1)
                ynew[m] = y0 + (y1 - y0) * (s[m] - s0) / max(1e-6, s1 - s0)
                done[a0:a1 + 1] = True; fixed = True; nreg += 1; regs.append((kind_, round(float(x[i])), round(float(z[i])), round(float(dev[i]), 1), round(float(g10[a0:a1 + 1].max()), 1), round(float(s1 - s0)), ' '.join(f'{v:.1f}' for v in y[max(0, a0 - 30):a1 + 30:6]), ' '.join(f'{v:.1f}' for v in g[max(0, a0 - 30):a1 + 30:6])))
        if not fixed: continue
        nfix += 1
        for (kind, i, j), yy in zip(segs, ynew):
            e = T[kind][i]
            if kind == "lanes" and i not in old_end: old_end[i] = (float(e["p"][0][1]), float(e["p"][-1][1]))
            e["p"][j][1] = yy
        # 列の中のつなぎ目（同じ点を 2 本が持つ）も合わせる
        for k in range(len(ch) - 1):
            k1, i1 = ch[k]; k2, i2 = ch[k + 1]
            T[k2][i2]["p"][0][1] = T[k1][i1]["p"][-1][1]
    # 列に入らない交差点の中の線: 端の差を線形に配る
    nc = 0
    for ci, c in enumerate(C):
        if ci in used_conn: continue
        da = db = 0.0
        if c["a"] in old_end: da = float(L[c["a"]]["p"][-1][1]) - old_end[c["a"]][1]
        if c["b"] in old_end: db = float(L[c["b"]]["p"][0][1]) - old_end[c["b"]][0]
        if abs(da) < 0.005 and abs(db) < 0.005: continue
        p = np.asarray(c["p"], float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]; u = s / max(1e-6, s[-1])
        p[:, 1] += da * (1 - u) + db * u; c["p"] = p; nc += 1
    print("chains fixed", nfix, "regions", nreg, "side conns shifted", nc)
    json.dump(regs, open("/tmp/w/dip_regions.json", "w"))
    save(T, DATA)


if __name__ == "__main__":
    main()
