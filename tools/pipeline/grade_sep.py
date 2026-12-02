"""v107: 橋の下をくぐる道が、v103 の持ち上げ（rail_clearance.py）で橋と一緒に持ち上がった所を直す（立体交差に戻す）。

例: 岡山駅北の国道53号の跨線橋の東端。南北の道（新幹線高架の東側）は本来、地上のまま国道53号の橋の下をくぐる
    （ストリートビューで確認）。v103 で国道53号を線路の上 6.6m に上げた時、同じ高さで交わっていた南北の道まで
    ランプで橋の高さへ持ち上げてしまい、8 車線の国道を平面で横切る形になって毎回渋滞していた。
見つけ方: OSM の階層（layer・橋）が違う道どうしの車線が、真上から見て交わり、高さの差が 4.6m 未満の所のうち、
    下の階層の道が v103 で 0.5m 以上持ち上がっている所（v101 の車線と比べる）。
直し方:
  1. 下の道の車線（同じ OSM の道、交差から 220m 以内で持ち上がった所）を v103 の前の高さに戻す。つながる conns も。
  2. lift.json に「くぐる道」（under: 車線の中心線と半幅）を書く。画面側の Lift は、その帯の中で道の高さ ±1.2m の頂点を
     持ち上げない（下の道の路面・標示・街灯はそのまま）。帯の中だけで橋の上の道に掛かる升（D）は残し、帯だけの升の D は 0。
     帯の中では擁壁・見えない壁を立てない。
  3. 橋の上の道の車線が帯の上を通る所に床版（decks: 車線の中心線と高さ。厚さ 1.3m の板）を書く（画面側で作る）。
  4. 走行格子: 帯の升の高さを v103 の前に戻し、橋の上の道が通る升には上の段（橋の高さ）を足す。
使い方: python3 grade_sep.py <data_dir> <v101 の traffic のある dir> <v103 の前の geo_drive.txt>
"""
import json, os, sys, collections, math, zlib, base64
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Waymap

HW_UNDER = 2.6      # くぐる道の帯の半幅（車線の中心から。隣の車線・路肩まで）
DECK_MARGIN = 2.0   # 床版を帯の外へ延ばす長さ
REACH = 220.0


def segs_of(T):
    out = []
    for k, LL in ((0, T["lanes"]), (1, T["conns"])):
        for i, e in enumerate(LL): out.append((k, i, e["p"]))
    return out


def crossings(T, W):
    """真上から見て交わる線の組（同じ OSM の道・同じ交差点どうしは除く）: [(x,z,ya,yb,(k,i),(k,i))]"""
    A = []; B = []; key = []
    for k, i, p in segs_of(T):
        if len(p) < 2: continue
        q = [p[0]]
        for j in range(len(p) - 1):
            n = max(1, int(math.ceil(math.hypot(p[j + 1, 0] - p[j, 0], p[j + 1, 2] - p[j, 2]) / 2.0)))
            for t in range(1, n + 1): q.append(p[j] + (p[j + 1] - p[j]) * t / n)
        q = np.array(q); A.append(q[:-1]); B.append(q[1:]); key += [(k, i)] * (len(q) - 1)
    A = np.vstack(A); B = np.vstack(B)
    mid = (A + B) / 2
    pr = cKDTree(mid[:, [0, 2]]).query_pairs(2.05, output_type="ndarray")
    a, b = pr[:, 0], pr[:, 1]
    def cr(o, p, q): return (p[:, 0] - o[:, 0]) * (q[:, 1] - o[:, 1]) - (p[:, 1] - o[:, 1]) * (q[:, 0] - o[:, 0])
    p1 = A[a][:, [0, 2]]; p2 = B[a][:, [0, 2]]; q1 = A[b][:, [0, 2]]; q2 = B[b][:, [0, 2]]
    d1 = cr(q1, q2, p1); d2 = cr(q1, q2, p2); d3 = cr(p1, p2, q1); d4 = cr(p1, p2, q2)
    X = (d1 * d2 < 0) & (d3 * d4 < 0); a = a[X]; b = b[X]; d1 = d1[X]; d2 = d2[X]
    t = d1 / (d1 - d2); pt = A[a] + (B[a] - A[a]) * t[:, None]
    qb = B[b] - A[b]; s = ((pt[:, [0, 2]] - A[b][:, [0, 2]]) * qb[:, [0, 2]]).sum(1) / np.maximum(1e-9, (qb[:, [0, 2]] ** 2).sum(1))
    yb = A[b, 1] + qb[:, 1] * s
    L = T["lanes"]; C = T["conns"]
    def ways(k, i):
        if k == 0: return W.lane_ways(L[i])
        c = C[i]; return W.lane_ways(L[c["a"]]) | W.lane_ways(L[c["b"]])
    out = []
    for j in range(len(a)):
        ka = key[a[j]]; kb = key[b[j]]
        if ka == kb: continue
        wa = ways(*ka); wb = ways(*kb)
        if not wa or not wb or (wa & wb): continue
        out.append((float(pt[j, 0]), float(pt[j, 2]), float(pt[j, 1]), float(yb[j]), ka, kb, wa, wb))
    return out


def lift_estimate(T, To, W):
    """今の車線の点ごとの v103 の持ち上げ量（v101 の車線の同じ OSM の道の一番近い点との高さの差。無ければ nan）"""
    def pts(T):
        P = []; Wd = []
        for e in T["lanes"]:
            ws = W.lane_ways(e); w = min(ws) if ws else -1
            P.append(e["p"]); Wd += [w] * len(e["p"])
        return np.vstack(P), np.array(Wd)
    Po, Wo = pts(To); tr = cKDTree(Po[:, [0, 2]])
    def est(p, w):
        d, ix = tr.query(p[:, [0, 2]], k=8, distance_upper_bound=4.0)
        out = np.full(len(p), np.nan)
        for j in range(len(p)):
            for dd, ii in zip(d[j], ix[j]):
                if not np.isfinite(dd): break
                if w >= 0 and Wo[ii] != w: continue
                out[j] = p[j, 1] - Po[ii, 1]; break
        return out
    return est


def fill_nan(v):
    v = v.copy(); ok = np.isfinite(v)
    if not ok.any(): return np.zeros_like(v)
    idx = np.arange(len(v)); v[~ok] = np.interp(idx[~ok], idx[ok], v[ok]); return v


def main():
    global DATA, OLD, OLDDRIVE
    DATA, OLD, OLDDRIVE = sys.argv[1], sys.argv[2], sys.argv[3]
    T = load(DATA); To = load(OLD); W = Waymap()
    L = T["lanes"]; C = T["conns"]
    est = lift_estimate(T, To, W)
    X = crossings(T, W)
    def layer(ws): return max(W.layer(w) for w in ws)
    sites = []
    for x, z, ya, yb, ka, kb, wa, wb in X:
        la, lb = layer(wa), layer(wb)
        if la == lb or abs(ya - yb) >= 4.6: continue
        lo, wlo = (ka, wa) if la < lb else (kb, wb)
        if lo[0] != 0: continue
        e = L[lo[1]]; p = e["p"]; j = int(np.argmin(np.hypot(p[:, 0] - x, p[:, 2] - z)))
        ws = W.lane_ways(e); w = min(ws) if ws else -1
        lf = est(p[j:j + 1], w)[0]
        yhi = yb if lo == ka else ya
        # 本当にくぐる所だけ: 戻した後の下の道と橋の上の道の差が 4m 以上（橋の始まりの水路の橋などは平面交差のまま）
        if np.isfinite(lf) and lf > 0.5 and yhi - (p[j, 1] - lf) >= 4.0: sites.append((x, z, wlo))
    if not sites: print("no lifted under-roads"); return
    # 交差の場所ごとに下の道（OSM の道）をまとめる
    groups = []
    for x, z, ws in sites:
        for g in groups:
            if math.hypot(g["x"] - x, g["z"] - z) < 80: g["ws"] |= ws; break
        else: groups.append(dict(x=x, z=z, ws=set(ws)))
    print("under-road sites", [(round(g["x"]), round(g["z"]), sorted(g["ws"])) for g in groups])
    # 1. 下の道の車線を戻す（同じ OSM の道の車線、交差から REACH 以内で持ち上がった所。下の道につながる layer 0 の道も、持ち上がっていれば）
    restored = {}
    for g in groups:
        # 下の道と、それに直接つながる layer<=0 の道（v103 で一緒に上がった枝道）
        wset = set(g["ws"])
        for e in L:
            ws = W.lane_ways(e)
            if not ws or layer(ws) > 0: continue
            p = e["p"]
            if np.hypot(p[:, 0] - g["x"], p[:, 2] - g["z"]).min() > REACH: continue
            if ws & wset: pass
            else:
                nm = {W.T[w].get("name") for w in ws}
                if any(W.T[w].get("highway") in ("trunk", "primary") for w in ws): continue   # 橋の上の道の続き（地上の区間）は戻さない
            wset |= ws
        g["wset"] = wset
        for i, e in enumerate(L):
            ws = W.lane_ways(e)
            if not ws or not (ws & wset): continue
            p = e["p"]; d = np.hypot(p[:, 0] - g["x"], p[:, 2] - g["z"])
            if d.min() > REACH: continue
            w = min(ws); lf = fill_nan(est(p, w))
            lf = np.where(d < REACH, np.maximum(lf, 0), 0)
            if lf.max() < 0.3: continue
            # 端の小さな値は 0 に（隣の持ち上がっていない線と合わせる）
            lf[lf < 0.05] = 0
            k = np.ones(5) / 5; lf2 = np.convolve(np.pad(lf, 2, mode="edge"), k, mode="valid")
            restored[i] = lf2
    for i, lf in restored.items():
        e = L[i]; e["p"] = e["p"].copy(); e["p"][:, 1] -= lf
    nc = 0
    for c in C:
        if c["a"] in restored or c["b"] in restored:
            ya = L[c["a"]]["p"][-1, 1]; yb = L[c["b"]]["p"][0, 1]; p = c["p"].copy()
            s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]; s /= max(1e-9, s[-1])
            p[:, 1] = ya + (yb - ya) * s; c["p"] = p; nc += 1
    print("restored lanes", len(restored), "conns", nc, "max drop %.2f" % max(v.max() for v in restored.values()))
    # 2. くぐる道の帯・床版
    under = []; upts = []
    for i in restored:
        p = L[i]["p"]; under.append(dict(p=[round(float(v), 2) for v in p.ravel()], hw=HW_UNDER)); upts.append(p)
    for c in C:
        if c["a"] in restored and c["b"] in restored:
            under.append(dict(p=[round(float(v), 2) for v in c["p"].ravel()], hw=HW_UNDER)); upts.append(c["p"])
    U = np.vstack(upts); utr = cKDTree(U[:, [0, 2]])
    decks = []; upper_pts = []
    for k, i, p in segs_of(T):
        if k == 0 and i in restored: continue
        if k == 1 and (C[i]["a"] in restored or C[i]["b"] in restored): continue
        d, ix = utr.query(p[:, [0, 2]], distance_upper_bound=HW_UNDER + DECK_MARGIN + 2.0)
        near = np.isfinite(d)
        if not near.any(): continue
        above = near.copy(); above[near] = p[near, 1] > U[ix[near], 1] + 3.0
        if not above.any(): continue
        # 帯の上を通る区間（前後 1 点ずつ広げる）
        idx = np.where(above)[0]; runs = np.split(idx, np.where(np.diff(idx) > 1)[0] + 1)
        for r in runs:
            a0 = max(0, r[0] - 1); a1 = min(len(p) - 1, r[-1] + 1)
            q = p[a0:a1 + 1]
            if len(q) >= 2: decks.append(dict(p=[round(float(v), 2) for v in q.ravel()], hw=1.9)); upper_pts.append(q)
    print("under strips", len(under), "deck strips", len(decks))
    # 3. lift.json: 帯だけの升（橋の上の道が通らない升）の D を 0 に
    J = json.load(open(os.path.join(DATA, "lift.json")))
    UP = np.vstack(upper_pts) if upper_pts else np.zeros((0, 3)); uptr = cKDTree(UP[:, [0, 2]]) if len(UP) else None
    nz0 = 0
    for r in J["rasters"]:
        rows = []
        for jj, i0, dd, yy, gg, aa in r["rows"]:
            dd = list(dd)
            xs = r["x0"] + i0 + np.arange(len(dd)) + 0.5; zs = np.full(len(dd), r["z0"] + jj + 0.5)
            d1, _ = utr.query(np.c_[xs, zs], distance_upper_bound=HW_UNDER + 0.8)
            inu = np.isfinite(d1)
            if inu.any():
                if uptr is not None:
                    d2, _ = uptr.query(np.c_[xs, zs], distance_upper_bound=2.6); onup = np.isfinite(d2)
                else: onup = np.zeros(len(dd), bool)
                for k_ in np.where(inu & ~onup)[0]:
                    if dd[k_]: dd[k_] = 0; nz0 += 1
            rows.append([jj, i0, dd, yy, gg, aa])
        r["rows"] = rows
    J["under"] = under; J["decks"] = decks
    J["note"] = J.get("note", "") + " / v107: under = 橋の下をくぐる道の帯（持ち上げない）, decks = その上の床版（grade_sep.py）"
    json.dump(J, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("raster cells zeroed", nz0)
    # 4. 走行格子
    sys.argv = [sys.argv[0], DATA]
    import rail_clearance as RC
    RC.DATA = DATA; RC.OUT = DATA
    Dn = RC.load_drive()
    RC.DATA = os.path.dirname(OLDDRIVE)
    oldname = os.path.basename(OLDDRIVE)
    raw = zlib.decompress(base64.b64decode(open(OLDDRIVE).read().strip()))
    s = Dn["s"]; n = s["nx"] * s["nz"]
    lo = np.frombuffer(raw[:n], np.uint8).astype(np.uint16); hi = np.frombuffer(raw[n:2 * n], np.uint8).astype(np.uint16)
    Eo = (lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(s["nz"], s["nx"])
    Ho = Eo + Dn["pred"]      # 地面の格子（geo_ground）は v103 で変えていない
    # 帯の升
    step = s["step"]; cells = {}
    for p in upts:
        for x, y, z in p:
            for dx in np.arange(-HW_UNDER, HW_UNDER + 0.01, 1.0):
                for dz in np.arange(-HW_UNDER, HW_UNDER + 0.01, 1.0):
                    i = int((x + dx - s["x0"]) // step); j = int((z + dz - s["z0"]) // step)
                    if 0 <= i < s["nx"] and 0 <= j < s["nz"]: cells[(j, i)] = y
    H = Dn["H"]; nres = 0; add = []
    UM = {int(u): k for k, u in enumerate(Dn["ui"])}
    for (j, i), yl in cells.items():
        cur = H[j, i]; old = Ho[j, i]
        if cur - old < 30: continue
        q = j * s["nx"] + i
        onup = uptr is not None and np.isfinite(uptr.query([[s["x0"] + (i + 0.5) * step, s["z0"] + (j + 0.5) * step]], distance_upper_bound=2.4)[0][0])
        H[j, i] = old; nres += 1
        if onup and cur - old > 300:
            if q in UM: Dn["uh"][UM[q]] = cur
            else: add.append((q, cur, int(Dn["K"][j, i])))
    print("drive cells restored", nres, "upper levels added", len(add))
    Dn["H"] = H
    RC.DATA = DATA
    RC.save_drive(Dn)
    if add:
        raw = bytearray(zlib.decompress(base64.b64decode(open(os.path.join(DATA, "geo_drive.txt")).read().strip())))
        o = Dn["o"]; c = s["up"]
        ui = np.concatenate([np.frombuffer(bytes(raw[o:o + 4 * c]), np.int32), np.array([a[0] for a in add], np.int32)])
        uh = np.concatenate([np.frombuffer(bytes(raw[o + 4 * c:o + 6 * c]), np.int16), np.array([a[1] for a in add], np.int16)])
        uk = np.concatenate([np.frombuffer(bytes(raw[o + 6 * c:o + 7 * c]), np.uint8), np.array([1 for a in add], np.uint8)])
        tail = bytes(raw[o + 7 * c:])
        raw = bytes(raw[:o]) + ui.tobytes() + uh.tobytes() + uk.tobytes() + tail
        open(os.path.join(DATA, "geo_drive.txt"), "w").write(base64.b64encode(zlib.compress(raw, 9)).decode())
        sc = json.load(open(os.path.join(DATA, "scene.json"))); sc["drive"]["up"] = int(len(ui))
        sf = sc["files"].get("drive")
        if sf: sf["raw"] = len(raw); sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt"))
        json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    save(T, DATA)


FLANK_R = 14.0      # くぐる道の両脇（歩道・路肩）の持ち上げを消す範囲


def flank(DATA, OLDDRIVE):
    """5. くぐる道の両脇: v103 で下の道と一緒に持ち上がった歩道・路肩の升（くぐる道の方が、上の段の車線より近い升）の D を 0 にし、
    走行格子の高さも v103 の前に戻す（以前は帯の中だけ戻していて、道の両脇に斜めの路面の壁が残った）。"""
    J = json.load(open(os.path.join(DATA, "lift.json")))
    if not J.get("under"): print("flank: no under"); return
    T = load(DATA)
    U = np.vstack([np.array(u["p"]).reshape(-1, 3) for u in J["under"]])
    # 線を 0.5m 毎に
    def dens(p):
        out = [p[:1]]
        for a, b in zip(p[:-1], p[1:]):
            n = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / 0.5)); t = (np.arange(1, n + 1) / n)[:, None]; out.append(a + (b - a) * t)
        return np.vstack(out)
    U = np.vstack([dens(np.array(u["p"]).reshape(-1, 3)) for u in J["under"]])
    utr = cKDTree(U[:, [0, 2]])
    # 上の段の車線: くぐる道から FLANK_R+30m 以内で、v103 で持ち上がっている（地面より 0.3m 以上高い）くぐる道以外の車線
    sys.argv = [sys.argv[0], DATA]
    import rail_clearance as RC
    RC.DATA = DATA; Dg = RC.load_drive()
    up = []
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = e["p"]; d, ix = utr.query(p[:, [0, 2]], distance_upper_bound=FLANK_R + 30)
            if not np.isfinite(d).any(): continue
            q = dens(p); g = RC.ground_at(Dg, q[:, 0], q[:, 2]); du, ix = utr.query(q[:, [0, 2]])
            keep = (q[:, 1] - g > 0.3) & ((q[:, 1] > U[ix, 1] + 1.5) | (du > 1.0))
            if keep.any(): up.append(q[keep])
    UP = np.vstack(up) if up else np.zeros((0, 3))
    uptr = cKDTree(UP[:, [0, 2]]) if len(UP) else None
    zeroed = set(); n0 = 0
    for r in J["rasters"]:
        for row in r["rows"]:
            jj, i0, dd = row[0], row[1], row[2]
            xs = r["x0"] + i0 + np.arange(len(dd)) + 0.5; zs = np.full(len(dd), r["z0"] + jj + 0.5)
            nz = np.array([v != 0 for v in dd])
            if not nz.any(): continue
            du, _ = utr.query(np.c_[xs, zs], distance_upper_bound=FLANK_R)
            cand = nz & np.isfinite(du)
            if not cand.any(): continue
            dup = uptr.query(np.c_[xs, zs])[0] if uptr is not None else np.full(len(dd), 1e9)
            kill = cand & (du + 1.0 < dup)
            for k_ in np.where(kill)[0]:
                dd[k_] = 0; n0 += 1; zeroed.add((int(np.floor(xs[k_])), int(np.floor(zs[k_]))))
    json.dump(J, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    # 走行格子
    RC.OUT = DATA
    Dn = RC.load_drive(); s = Dn["s"]; n = s["nx"] * s["nz"]
    raw = zlib.decompress(base64.b64decode(open(OLDDRIVE).read().strip()))
    lo = np.frombuffer(raw[:n], np.uint8).astype(np.uint16); hi = np.frombuffer(raw[n:2 * n], np.uint8).astype(np.uint16)
    Ho = (lo | (hi << 8)).view(np.int16).astype(np.int64).reshape(s["nz"], s["nx"]) + Dn["pred"]
    H = Dn["H"]; step = s["step"]; nres = 0
    for (x, z) in zeroed:
        i = int((x + 0.5 - s["x0"]) // step); j = int((z + 0.5 - s["z0"]) // step)
        if 0 <= i < s["nx"] and 0 <= j < s["nz"] and H[j, i] - Ho[j, i] >= 30: H[j, i] = Ho[j, i]; nres += 1
    Dn["H"] = H; RC.save_drive(Dn)
    print("flank: raster cells zeroed", n0, "drive cells restored", nres)


if __name__ == "__main__":
    if sys.argv[1] == "--flank": flank(sys.argv[2], sys.argv[3])
    else:
        main(); flank(DATA, OLDDRIVE)
