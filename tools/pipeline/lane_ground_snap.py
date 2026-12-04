"""v111: 高架の下をくぐる地上の道の車線が、高架の高さまで持ち上がっている所を地上へ戻す。

症状: 国道30号×国道2号バイパス（-374,3945）などで、地上の道（橋でも layer≥1 でもない道）の車線が、
      真上を通る高架の車線と同じ高さ（7.6m）にあり、そこへ上り下りする交差点の中の線・舗装の帯が斜めの板に見えた。
見つけ方: 地上の道（OSM で bridge・embankment・tunnel が無く layer≤0、取り付けの坂 *_link でない）の車線・交差点の中の線の点で、
      地面より 2.5m 以上高く、12m 以内に高さの差 1.5m 未満の高架の道（bridge か layer≥1）の車線があるもの
      （その車線と 6 本以内でつながる橋と、同じ名前・番号の道の橋は、取り付けの続きなので除く。線路をまたぐ車線と 6 本以内でつながる車線も除く）。
直し方: その点を地上の高さ（その場所の PLATEAU の元の路面のうち地面から 1.5m 以内の段、無ければ地面＋0.1m）にし、
      区間の両側は 15m かけてなめらかにつなぐ。つながる交差点の中の線は端の差を線形に配る。
使い方: python3 lane_ground_snap.py <data_dir>   （lane_sib_fix.py の後、lane_dip_fix.py の前）
"""
import os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Waymap, Surf
import rail_clearance as RC

RH = 2.5; RB = 12.0; DYB = 1.5; BLEND = 15.0


def main():
    DATA = sys.argv[1]; T = load(DATA); W = Waymap(); RC.DATA = DATA; D = RC.load_drive(); S = Surf(DATA, lift=False, conform=False)
    L, C = T["lanes"], T["conns"]
    kind = {}
    for i, e in enumerate(L):
        ws = W.lane_ways(e)
        if not ws: kind[i] = "?"; continue
        tg = [W.T[w] for w in ws]
        if any(t.get("bridge") for t in tg) or any(W.layer(w) >= 1 for w in ws): kind[i] = "bridge"
        elif any(t.get("embankment") or t.get("tunnel") for t in tg) or any("link" in str(t.get("highway", "")) for t in tg) or any(W.layer(w) < 0 for w in ws): kind[i] = "other"
        else: kind[i] = "ground"
    bl = [i for i in kind if kind[i] == "bridge"]
    def names(i): return {v for w in W.lane_ways(L[i]) for v in (W.T[w].get("name"), W.T[w].get("ref")) if v}
    NM = {i: names(i) for i in kind}
    BP = np.vstack([np.asarray(L[i]["p"], float) for i in bl]); BI = np.concatenate([[i] * len(L[i]["p"]) for i in bl]); bt = cKDTree(BP[:, [0, 2]])
    adj = collections.defaultdict(set)
    for c in C: adj[c["a"]].add(c["b"]); adj[c["b"]].add(c["a"])
    # 線路をまたぐ車線（跨線橋）。そこから 6 本以内でつながる車線は、跨線橋の取り付けの坂なので触らない
    import json
    JR = json.load(open(os.path.join(DATA, "jr.json"))); RP, _ = RC.rails(JR); rt = cKDTree(RP[:, [0, 2]])
    overrail = set()
    for i, e in enumerate(L):
        p = np.asarray(e["p"], float); d, j = rt.query(p[:, [0, 2]])
        if ((d < 8) & (p[:, 1] > RP[j, 1] + 3)).any(): overrail.add(i)
    def near_set(starts, depth=4):
        seen = set(starts); fr = set(starts)
        for _ in range(depth):
            fr = {b for a in fr for b in adj[a]} - seen; seen |= fr
        return seen
    def ckind(c): return "ground" if kind.get(c["a"]) == "ground" and kind.get(c["b"]) == "ground" else "x"
    items = [("L", i, L[i]) for i in kind if kind[i] == "ground"] + [("C", j, c) for j, c in enumerate(C) if ckind(c) == "ground"]
    old_end = {}; st = collections.Counter(); done_c = set(); logs = []
    for k, i, e in items:
        p = np.asarray(e["p"], float); n = len(p)
        if n < 2: continue
        g = RC.ground_at(D, p[:, 0], p[:, 2]); r = p[:, 1] - g
        cand = np.where(r > RH)[0]
        if not len(cand): continue
        bad = np.zeros(n, bool); ns = near_set([i] if k == "L" else [e["a"], e["b"]], 6)   # つながった橋（取り付けの続き）は除く
        mynm = NM.get(i, set()) if k == "L" else NM.get(e["a"], set()) | NM.get(e["b"], set())
        if near_set(list(ns), 2) & overrail: st["skip_rail"] += 1; continue
        for q in cand:
            ii = np.array(bt.query_ball_point(p[q, [0, 2]], RB), int)
            if not len(ii): continue
            ii = ii[np.abs(BP[ii, 1] - p[q, 1]) < DYB]
            if len(ii) and any(int(b) not in ns and not (NM.get(int(b), set()) & mynm) for b in BI[ii]): bad[q] = True
        if bad.sum() < 1: continue
        # 誤りの点と点の間（同じ区間の地面より高い点）も含める
        idx = np.where(bad)[0]; hi = r > RH
        a0, a1 = idx[0], idx[-1]
        while a0 > 0 and hi[a0 - 1]: a0 -= 1
        while a1 < n - 1 and hi[a1 + 1]: a1 += 1
        tgt = p[:, 1].copy()
        for q in range(a0, a1 + 1):
            lv = S.levels(p[q, 0], p[q, 2]); lo = lv[(lv < g[q] + 1.5) & (lv > g[q] - 1.0)] if len(lv) else lv
            tgt[q] = float(lo.max()) if len(lo) else float(g[q] + 0.1)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
        new = p[:, 1].copy(); new[a0:a1 + 1] = tgt[a0:a1 + 1]
        # 両側をなめらかに（区間の外の点を、端の差を BLEND m かけて 0 に）
        for edge, side in ((a0, -1), (a1, 1)):
            d0 = tgt[edge] - p[edge, 1]
            for q in (range(edge - 1, -1, -1) if side < 0 else range(edge + 1, n)):
                dd = abs(s[q] - s[edge])
                if dd >= BLEND: break
                new[q] = p[q, 1] + d0 * 0.5 * (1 + np.cos(np.pi * dd / BLEND))
        if k == "L": old_end[i] = (float(p[0, 1]), float(p[-1, 1]))
        else: done_c.add(i)
        for q in range(n): e["p"][q][1] = float(new[q])
        st[k] += 1; st[k + "pts"] += int(a1 - a0 + 1); logs.append((k, i, round(float(p[a0, 0])), round(float(p[a0, 2])), round(float(r.max()), 1)))
    nc = 0
    for j, c in enumerate(C):
        da = db = 0.0
        if c["a"] in old_end: da = float(L[c["a"]]["p"][-1][1]) - old_end[c["a"]][1]
        if c["b"] in old_end: db = float(L[c["b"]]["p"][0][1]) - old_end[c["b"]][0]
        if abs(da) < 0.005 and abs(db) < 0.005: continue
        q = np.asarray(c["p"], float)
        if j in done_c:   # 直した線は端だけ合わせる
            q[0, 1] = L[c["a"]]["p"][-1][1]; q[-1, 1] = L[c["b"]]["p"][0][1]; c["p"] = q; continue
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]; u = s / max(1e-6, s[-1])
        q[:, 1] += da * (1 - u) + db * u; c["p"] = q; nc += 1
    print("ground lanes snapped", dict(st), "conns shifted", nc)
    import json; json.dump(logs, open("/tmp/w/ground_snap.json", "w"))
    save(T, DATA)


if __name__ == "__main__":
    main()
