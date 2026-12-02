"""v104: 車線境界線（破線）を、車の走る線（data/traffic.json の車線）に合わせて引き直す。

markings.py は OSM の道 1 本ごとに、その道の車線数と「中心線を含む車道の幅」から破線を引いていた。
- 上下線が別々の一方通行の道として描かれ、間に分離帯が無い所では、どちらの道も上下線を合わせた幅を自分の車道とみなし、
  2 組の破線が少しずれて重なっていた（間 0.5〜1.5m の二重の破線）
- 車の走る線は別の作り方（OSM の車線・交差点のつなぎ）なので、車線の数や位置が破線と合わない所が多かった
そのため車列が破線の上を走ったり、破線の間の真ん中からずれて見えた。

ここでは
1. 破線（前後 10m で塗られている割合が 8 割未満の、道に沿った細い三角形）のうち、
   (a) 車線の中心から横に 0.75m 以内にあるもの（車の下）
   (b) 同じ向きの 2 本の車線に挟まれているもの（左右とも 0.75〜2.6m 以内に同じ向きの車線）
   (c) 片側にだけ車線があり、その中心から 1.3m 未満のもの（車のすぐ横）
   当たった三角形が 3 割以上の破線は 1 本丸ごと消す（切れ端を残さない）。
   を、頂点を 1 点に集めて消す。実線（外側線・中央線）は、同じ向きの車線に挟まれた所と、車線の真上（0.45m 以内）だけ消す。
   横断歩道・停止線は消さない。
2. 同じ向きで隣り合う車線（間 2.3〜4.8m）の真ん中に、幅 0.15m・5m おきの破線を引く。
   高さは車道（road/asphalt）の三角形から取り、横断歩道・停止線などの 1.2m 以内と車道の外には引かない。
3. v105: 消した線があった所で、反対向きの 2 本の車線（間 2.3〜5.5m）の真ん中に中央線（実線）を引き直す。
   反対向きの車線の間の線でも、片方の車線に 1.15m より近く真ん中から 0.8m 以上ずれたものは消して引き直す。
   2 本の車線の間隔が急に変わる所（傾き 0.15 より急）には破線を引かない。消した後に残った小さなかけらも消す。
新しい線は各 geo_road@*.txt の後ろに足し、scene.json に mark チャンクを加える。

使い方: python3 tools/pipeline/paint_fix.py <data_dir>
  入力は markings.py が作った元の標示（v101 以前の geo_road@*.txt）。2 回かけないこと（足した破線も消す対象になる）。
  v104 の順番（いつも元のデータから）:
    lane_straighten.py（v101 以前の traffic）→ lane_oppfix.py → conn_headon.py → paint_fix.py（元の標示＋その traffic）
    → rail_clearance.py（持ち上げる前の geo_drive.txt・jr.json、bd861d73 のもの）
"""
import os, sys, json, zlib, base64, math, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(__file__))
import lane_straighten as LS

LAT = float(os.environ.get("PF_LAT", "0.75"))
DRY = bool(os.environ.get("PF_DRY"))
WHITE = (234, 234, 229, 255)
DASH, GAP, WID, LIFT = 5.0, 5.0, 0.15, 0.015


def tris_of(s, buf, pred):
    TR = []; REF = []
    for ci, c in enumerate(s["chunks"]):
        if not pred(c): continue
        q = np.frombuffer(bytes(buf(c["file"])), np.int16, c["count"] * 3, c["pos"]).reshape(-1, 3).astype(float) * c["scale"] + np.array(c["origin"])
        n = len(q) // 3
        TR.append(q[:n * 3].reshape(-1, 3, 3)); REF.append(np.stack([np.full(n, ci), np.arange(n)], 1))
    return np.concatenate(TR), np.concatenate(REF)


class Height:
    """車道の三角形から、点 (x, z) の路面の高さを取る（立体交差では基準の高さにいちばん近い面）"""
    def __init__(self, TR, cell=8.0):
        self.T = TR; self.cell = cell
        mn = np.floor(TR[:, :, [0, 2]].min(1) / cell).astype(int); mx = np.floor(TR[:, :, [0, 2]].max(1) / cell).astype(int)
        span = (mx - mn + 1); keep = (span[:, 0] * span[:, 1] <= 4000)
        self.idx = collections.defaultdict(list)
        for t in np.where(keep)[0]:
            for i in range(mn[t, 0], mx[t, 0] + 1):
                for j in range(mn[t, 1], mx[t, 1] + 1): self.idx[(i, j)].append(t)
        self.idx = {k: np.array(v) for k, v in self.idx.items()}

    def __call__(self, P, yref):
        """P: (n,2) x,z  yref: (n,)  → (n,) 高さ（無ければ nan）"""
        out = np.full(len(P), np.nan)
        cells = np.floor(P / self.cell).astype(int)
        groups = collections.defaultdict(list)
        for n, c in enumerate(map(tuple, cells)): groups[c].append(n)
        for c, ns in groups.items():
            ts = self.idx.get(c)
            if ts is None: continue
            ns = np.array(ns); A = self.T[ts]; p = P[ns]
            a = A[:, 0, [0, 2]]; b = A[:, 1, [0, 2]]; cc = A[:, 2, [0, 2]]
            v0 = b - a; v1 = cc - a
            den = v0[:, 0] * v1[:, 1] - v0[:, 1] * v1[:, 0]
            ok = np.abs(den) > 1e-9
            w = p[:, None, :] - a[None]
            u = (w[..., 0] * v1[None, :, 1] - w[..., 1] * v1[None, :, 0]) / np.where(ok, den, 1)[None]
            v = (v0[None, :, 0] * w[..., 1] - v0[None, :, 1] * w[..., 0]) / np.where(ok, den, 1)[None]
            ins = ok[None] & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
            y = A[None, :, 0, 1] * (1 - u - v) + A[None, :, 1, 1] * u + A[None, :, 2, 1] * v
            dy = np.where(ins, np.abs(y - yref[ns, None]), np.inf)
            k = dy.argmin(1); best = dy[np.arange(len(ns)), k]
            out[ns[best < 1.5]] = y[np.arange(len(ns)), k][best < 1.5]
        return out


def lane_samples(T, step):
    live = set()
    for c in T["conns"]: live.add(c["a"]); live.add(c["b"])
    LP = []; LD = []; LI = []; LS_ = []
    for i in sorted(live):
        p = T["lanes"][i]["p"]
        if len(p) < 2: continue
        r, _ = LS.resample(p, step)
        if len(r) < 2: continue
        q = r[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        LP.append(r); LD.append(tg); LI.append(np.full(len(r), i)); LS_.append(np.arange(len(r)))
    return np.concatenate(LP), np.concatenate(LD), np.concatenate(LI), np.concatenate(LS_)


def main(data):
    s = json.load(open(os.path.join(data, "scene.json")))
    bufs = {}
    def buf(f):
        if f not in bufs:
            fn = s["files"][f]["file"]; raw = open(os.path.join(data, fn), "rb").read()
            bufs[f] = bytearray(zlib.decompress(base64.b64decode(raw.strip())) if fn.endswith(".txt") else zlib.decompress(raw))
        return bufs[f]
    TR, REF = tris_of(s, buf, lambda c: c.get("mat") == "paint")
    a = TR[:, 1] - TR[:, 0]; b = TR[:, 2] - TR[:, 0]; cc = TR[:, 2] - TR[:, 1]
    E = np.stack([a, b, cc], 1)[:, :, [0, 2]]; L = np.linalg.norm(E, axis=2)
    area = 0.5 * np.abs(a[:, 0] * b[:, 2] - a[:, 2] * b[:, 0])
    k = L.argmax(1); Lm = L[np.arange(len(TR)), k]; h = 2 * area / np.maximum(Lm, 1e-6)
    isthin = (h < 0.3) & (Lm > 0.8)
    thin = np.where(isthin)[0]
    D = E[thin, k[thin]] / Lm[thin, None]
    cen = TR[thin].mean(1)
    print("paint triangles", len(TR), "thin (lines)", len(thin), flush=True)
    P = []
    for j, i in enumerate(thin):
        p0 = TR[i, 1 if k[i] == 2 else 0][[0, 2]]; e = E[i, k[i]]; m = max(1, int(Lm[i] / 0.5))
        for t in np.linspace(0, 1, m + 1): P.append(p0 + e * t)
    P = np.array(P); kp = cKDTree(P)
    own = np.concatenate([np.full(max(1, int(Lm[i] / 0.5)) + 1, j) for j, i in enumerate(thin)])
    ss = np.arange(-10, 10.01, 0.5)
    Q = cen[:, None, [0, 2]] + ss[None, :, None] * D[:, None, :]
    dq, _ = kp.query(Q.reshape(-1, 2), distance_upper_bound=0.25)
    dashed = (dq.reshape(len(thin), -1) < 0.25).mean(1) < 0.8
    del Q, dq
    print("dashed line triangles", int(dashed.sum()), "solid", int((~dashed).sum()), flush=True)

    T = LS.load(data)
    LP, LD, LI, LK = lane_samples(T, 0.5)
    kl = cKDTree(LP[:, [0, 2]])
    under = np.zeros(len(thin), bool); under_t = np.zeros(len(thin), bool); between = np.zeros(len(thin), bool); stray = np.zeros(len(thin), bool); offc = np.zeros(len(thin), bool)
    for j, nb in enumerate(kl.query_ball_point(cen[:, [0, 2]], 3.0)):
        if not nb: continue
        nb = np.array(nb)
        ok = (np.abs(LD[nb] @ D[j]) > 0.94) & (np.abs(LP[nb, 1] - cen[j, 1]) < 2.5)
        if not ok.any(): continue
        nb = nb[ok]; v = LP[nb][:, [0, 2]] - cen[j, [0, 2]]
        lat = v[:, 0] * D[j, 1] - v[:, 1] * D[j, 0]; lon = np.abs(v @ D[j])
        near = lon < 1.0
        if not near.any(): continue
        if (np.abs(lat[near]) < LAT).any(): under[j] = True; continue
        L_ = nb[near & (lat < -0.75) & (lat > -3.0)]; R_ = nb[near & (lat > 0.75) & (lat < 3.0)]
        if len(L_) and len(R_):
            sl = np.sign(LD[L_] @ D[j]); sr = np.sign(LD[R_] @ D[j])
            if (np.isin(sl, sr)).any(): between[j] = True      # 同じ向きの車線の間 → 引き直す（二重の破線が重なって実線に見える所も）
            else:
                # 反対向きの車線の間は中央線なので残す。ただし片側の車線に 1.15m より近く、反対側より 0.8m 以上近い（真ん中から外れた）時は
                #   消して、後で 2 本の真ん中に引き直す（v105 レビュー p27: 4 車線の真ん中の破線が片方の車線の 1.0m 横に残った）
                dl_ = float(np.abs(lat[near & (lat < -0.75) & (lat > -3.0)]).min()); dr_ = float(lat[near & (lat > 0.75) & (lat < 3.0)].min())
                if min(dl_, dr_) < 1.15 and abs(dl_ - dr_) > 0.8: offc[j] = True
        elif dashed[j] and (np.abs(lat[near]) < 1.3).any():
            stray[j] = True                                    # 片側にだけ車線があり、車のすぐ横（1.3m 未満）を通る破線
    # 長い三角形（実線の長い一片）は重心だけでなく 0.5m おきの点で「車の下」を調べる
    yc = cen[:, 1]
    for a0 in range(0, len(P), 2_000_000):
        Pp = P[a0:a0 + 2_000_000]; ow = own[a0:a0 + 2_000_000]
        dd_, jj_ = kl.query(Pp, k=4, distance_upper_bound=0.9)
        for c_ in range(4):
            ok_ = np.isfinite(dd_[:, c_]); j_ = np.where(ok_, jj_[:, c_], 0)
            v_ = LP[j_][:, [0, 2]] - Pp
            lat_ = np.abs(v_[:, 0] * D[ow, 1] - v_[:, 1] * D[ow, 0])
            hit_ = ok_ & (np.abs((LD[j_] * D[ow]).sum(1)) > 0.94) & (lat_ < LAT) & (np.abs(LP[j_, 1] - yc[ow]) < 2.5)
            under[np.unique(ow[hit_])] = True
            under_t[np.unique(ow[hit_ & (lat_ < 0.45)])] = True
    flag = (under & dashed) | between | stray | (under_t & ~dashed) | offc   # v104: 車線の真上（0.45m 以内）の実線も消す（車線をどちらへも動かせない所。車が線の上を走って見える）   # 実線（外側線・中央線）は、同じ向きの車線の間にある時だけ消す
    # 1 本の破線（つながった三角形のかたまり）ごとに、3 割以上が当たれば丸ごと消す（切れ端を残さない）
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    # 細い三角形の長い辺の両端と中点が 0.2m 以内で、向きがそろうものを同じ 1 本とする
    e0 = np.array([TR[i, 1 if k[i] == 2 else 0][[0, 2]] for i in thin]); e1 = e0 + E[thin, k[thin]]
    SP = np.concatenate([e0, e1, (e0 + e1) / 2]); so = np.tile(np.arange(len(thin)), 3)
    pr = cKDTree(SP).query_pairs(0.2, output_type="ndarray")
    pr = pr[(so[pr[:, 0]] != so[pr[:, 1]]) & (np.abs((D[so[pr[:, 0]]] * D[so[pr[:, 1]]]).sum(1)) > 0.9)]
    G = coo_matrix((np.ones(len(pr)), (so[pr[:, 0]], so[pr[:, 1]])), shape=(len(thin), len(thin)))
    _, comp = connected_components(G, directed=False)
    csz = np.bincount(comp)
    fr = np.bincount(comp, weights=flag.astype(float)) / np.maximum(csz, 1)
    rm = np.where(csz[comp] <= 16, fr[comp] >= 0.3, flag)   # 短いかたまり（破線 1 本）は丸ごと、長い線は当たった所だけ
    # v106: 長い線でも 3 割以上が車線の下・片寄りに当たるものは、線そのものが道からずれて描かれている。丸ごと消す
    #   （残りが切れ切れの線・カーブを斜めに横切る線になった: v105 レビュー (5895,1922)）。中央線は後で真ん中に引き直す
    rm |= (csz[comp] > 16) & (fr[comp] >= 0.3)
    # 消した後に残った切れ端（元は 4m 以上の破線だったのに、残りが 2.5m 未満）も消す
    keepP = P
    for it in range(2):
        alive = ~rm[own]
        kpa = cKDTree(keepP[alive])
        ss2 = np.arange(-4, 4.01, 0.25)
        cand = np.where(~rm)[0]
        Q2 = cen[cand][:, None, [0, 2]] + ss2[None, :, None] * D[cand][:, None, :]
        d2, _ = kpa.query(Q2.reshape(-1, 2), distance_upper_bound=0.2)
        d0, _ = kp.query(Q2.reshape(-1, 2), distance_upper_bound=0.2)
        now = (d2.reshape(len(cand), -1) < 0.2).sum(1) * 0.25; was = (d0.reshape(len(cand), -1) < 0.2).sum(1) * 0.25
        frag = cand[(now < 2.5) & (was >= 4.0)]
        if not len(frag): break
        rm[frag] = True
        print("fragments removed", len(frag), flush=True)
    # 車線の近く（2.6m 以内）に残った、斜めの破線（車線と 10〜60° ずれる）と 2m 未満の短い切れ端も消す
    cand = np.where(dashed & ~rm)[0]
    dl, jl = kl.query(cen[cand][:, [0, 2]], distance_upper_bound=2.6)
    okc = np.isfinite(dl); cand = cand[okc]; jl = jl[okc]
    dot_ = np.abs((LD[jl] * D[cand]).sum(1))
    kpa = cKDTree(P[~rm[own]])
    Q2 = cen[cand][:, None, [0, 2]] + np.arange(-4, 4.01, 0.25)[None, :, None] * D[cand][:, None, :]
    d2, _ = kpa.query(Q2.reshape(-1, 2), distance_upper_bound=0.2)
    now = (d2.reshape(len(cand), -1) < 0.2).sum(1) * 0.25
    ang = (dot_ > 0.5) & (dot_ < 0.985); short = now < 2.0
    rm[cand[ang | short]] = True
    print("angled dashes near lanes", int(ang.sum()), "short leftovers near lanes", int((short & ~ang).sum()), flush=True)
    # 消した破線にくっついていた小さな三角形（細い三角形に数えなかった端のかけら）も消す
    small = np.where(~isthin & (Lm < 0.9) & (area < 0.15))[0]
    krm = cKDTree(P[rm[own]])
    ds_, _ = krm.query(TR[small].mean(1)[:, [0, 2]], distance_upper_bound=0.2)
    rm_small = small[np.isfinite(ds_)]
    print("small pieces of removed dashes", len(rm_small), flush=True)
    print("lines flagged: under a car lane", int(under.sum()), "(solid", int((under & ~dashed).sum()), ") between same-direction lanes", int(between.sum()),
          "(solid", int((between & ~dashed).sum()), ") dashed beside a lane", int(stray.sum()), "-> removed", int(rm.sum()), "triangles", flush=True)

    # 同じ向きで隣り合う車線の真ん中の線
    LP1, LD1, LI1, LK1 = lane_samples(T, 1.0)
    un = np.c_[LD1[:, 1], -LD1[:, 0]]
    kl1 = cKDTree(LP1[:, [0, 2]])
    probe = LP1[:, [0, 2]] + un * 3.2
    dd, jj = kl1.query(probe, k=6, distance_upper_bound=1.7)
    mid = np.full((len(LP1), 3), np.nan); gap = np.full(len(LP1), np.nan)
    for c in range(6):
        j = jj[:, c]; okj = np.isfinite(dd[:, c]); j = np.where(okj, j, 0)
        v = LP1[j][:, [0, 2]] - LP1[:, [0, 2]]
        lat = (v * un).sum(1); lon = np.abs((v * LD1).sum(1))
        good = okj & (LI1[j] != LI1) & ((LD1[j] * LD1).sum(1) > 0.985) & (lat > 2.3) & (lat < 4.8) & (lon < 0.6) & (np.abs(LP1[j, 1] - LP1[:, 1]) < 1.0) & np.isnan(mid[:, 0])
        mid[good] = (LP1[good] + LP1[j[good]]) / 2; gap[good] = lat[good]
    # 走る線ごとに続いている所を 1 本の線にする
    nonthin = np.where(~isthin & (h >= 0.3) & (area >= 0.2))[0]   # 横断歩道・停止線・矢印など（破線のかけらは除く）
    kn = cKDTree(TR[nonthin].mean(1)[:, [0, 2]])
    runs = []
    for i in np.unique(LI1):
        ix = np.where(LI1 == i)[0]; ix = ix[np.argsort(LK1[ix])]
        # v105: 2 本の車線の間隔が 1m あたり 0.15m（約 8.5°）より速く変わる所（合流・分かれで斜めに寄る所）には引かない（破線が斜めに並んだ）
        g_ = gap[ix]; ok_ = np.isfinite(g_)
        if ok_.sum() >= 3:
            gi = np.interp(np.arange(len(g_)), np.where(ok_)[0], g_[ok_])
            from scipy.ndimage import uniform_filter1d as _u
            sl_ = np.abs(np.gradient(_u(gi, 5, mode="nearest")))
            bad_ = sl_ > 0.15
            mid[ix[bad_]] = np.nan
        cur = []
        for n in ix:
            if np.isnan(mid[n, 0]): (runs.append(cur) if len(cur) >= 3 else None); cur = []; continue
            cur.append(mid[n])
        if len(cur) >= 3: runs.append(cur)
    print("divider runs", len(runs), "length", round(sum(len(r) for r in runs)), "m", flush=True)
    # v105: 車線の真上にあって消した実線（ずれた中央線）は、反対向きの 2 本の車線（間 2.3〜5.5m）の真ん中に実線で引き直す
    #   （消しただけで中央線の無い道が残った: v105 レビュー p11/p16/p19）
    nsolid = len(runs)
    rms = rm.copy()   # 消した線（実線・破線とも）があった所。反対向きの車線の間なので中央線
    if rms.any():
        krs = cKDTree(P[rms[own]])
        midc = np.full((len(LP1), 3), np.nan)
        for side in (1.0, -1.0):
            probe = LP1[:, [0, 2]] + un * 3.5 * side
            dd, jj = kl1.query(probe, k=6, distance_upper_bound=2.2)
            for c in range(6):
                j = jj[:, c]; okj = np.isfinite(dd[:, c]); j = np.where(okj, j, 0)
                v = LP1[j][:, [0, 2]] - LP1[:, [0, 2]]
                lat = (v * un).sum(1) * side; lon = np.abs((v * LD1).sum(1))
                good = okj & (LI1[j] > LI1) & ((LD1[j] * LD1).sum(1) < -0.985) & (lat > 2.3) & (lat < 5.5) & (lon < 0.6) & (np.abs(LP1[j, 1] - LP1[:, 1]) < 1.0) & np.isnan(midc[:, 0])
                midc[good] = (LP1[good] + LP1[j[good]]) / 2
        okm = np.isfinite(midc[:, 0])
        dr, _ = krs.query(midc[okm][:, [0, 2]], distance_upper_bound=2.0)
        t_ = np.where(okm)[0][~np.isfinite(dr)]; midc[t_] = np.nan
        for i in np.unique(LI1):
            ix = np.where(LI1 == i)[0]; ix = ix[np.argsort(LK1[ix])]
            cur = []
            for n in ix:
                if np.isnan(midc[n, 0]): (runs.append(cur) if len(cur) >= 4 else None); cur = []; continue
                cur.append(midc[n])
            if len(cur) >= 4: runs.append(cur)
    print("centre-line runs redrawn", len(runs) - nsolid, "length", round(sum(len(r) for r in runs[nsolid:])), "m", flush=True)
    HT, _ = tris_of(s, buf, lambda c: c.get("layer") == "road" and c.get("mat") == "asphalt")
    H = Height(HT)
    K = LS.load_K(data)
    quads = []; qrun_l = []
    for ri, r in enumerate(runs):
        r = np.array(r)
        rr, s_ = LS.resample(r, 0.5)
        if len(rr) < 2: continue
        if len(rr) > 8:   # 2 本の車線の小さなゆれを拾って破線が斜めに並ばないよう、真ん中の線をなめらかにする（v104 レビュー）
            from scipy.ndimage import gaussian_filter1d as _g
            rr = rr.copy(); rr[:, 0] = _g(rr[:, 0], 5.0, mode="nearest"); rr[:, 2] = _g(rr[:, 2], 5.0, mode="nearest")
        q = rr[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        nv = np.c_[tg[:, 1], -tg[:, 0]]
        on = (s_ % (DASH + GAP)) < DASH
        if ri >= nsolid: on[:] = True   # 中央線は実線
        # 標示（横断歩道など）の近く・車道の外は引かない
        dn, _ = kn.query(q, distance_upper_bound=1.2); on &= ~np.isfinite(dn)
        on &= LS.kinds_K(K, rr) == 1
        A = q - nv * WID / 2; B = q + nv * WID / 2
        yA = H(A, rr[:, 1]); yB = H(B, rr[:, 1])
        on &= np.isfinite(yA) & np.isfinite(yB)
        for n in range(len(rr) - 1):
            if not (on[n] and on[n + 1]): continue
            if ri < nsolid and (s_[n + 1] % (DASH + GAP)) < (s_[n] % (DASH + GAP)): continue
            p0 = [A[n, 0], yA[n] + LIFT, A[n, 1]]; p1 = [B[n, 0], yB[n] + LIFT, B[n, 1]]
            p2 = [A[n + 1, 0], yA[n + 1] + LIFT, A[n + 1, 1]]; p3 = [B[n + 1, 0], yB[n + 1] + LIFT, B[n + 1, 1]]
            quads.append((p0, p1, p2, p3)); qrun_l.append(ri)
    quads = np.array(quads); qrun = np.array(qrun_l)
    # 3 本目の車線（合流・分かれ）の真下に来た所は引かない
    qc = quads.mean(1); keep = np.ones(len(quads), bool)
    qd = quads[:, 2, [0, 2]] - quads[:, 0, [0, 2]]; qd /= np.maximum(np.linalg.norm(qd, axis=1), 1e-9)[:, None]
    dd_, jj_ = kl.query(qc[:, [0, 2]], k=4, distance_upper_bound=1.0)
    for c_ in range(4):
        ok_ = np.isfinite(dd_[:, c_]); j_ = np.where(ok_, jj_[:, c_], 0)
        v_ = LP[j_][:, [0, 2]] - qc[:, [0, 2]]
        lat_ = np.abs(v_[:, 0] * qd[:, 1] - v_[:, 1] * qd[:, 0])
        keep &= ~(ok_ & (np.abs((LD[j_] * qd).sum(1)) > 0.94) & (lat_ < 0.9) & (np.abs(LP[j_, 1] - qc[:, 1]) < 2.5))
    print("new quads dropped under a third lane", int((~keep).sum()), flush=True)
    quads = quads[keep]; qrun = qrun[keep]
    # 残した元の線（0.9m 以内・同じ向き）と重なる所、ほかの走る線から引いた新しい破線と 1.2m 以内で並ぶ所は引かない（二重の破線を作らない）
    kept_line = cKDTree(P[~rm[own]]); Dk = D[own[~rm[own]]]
    qc = quads.mean(1)[:, [0, 2]]; qd = quads[:, 2, [0, 2]] - quads[:, 0, [0, 2]]; qd /= np.maximum(np.linalg.norm(qd, axis=1), 1e-9)[:, None]
    keep = np.ones(len(quads), bool)
    KP_ = P[~rm[own]]
    for n, nb in enumerate(kept_line.query_ball_point(qc, 5.5)):
        if not nb: continue
        nb = np.array(nb); al = np.abs(Dk[nb] @ qd[n]) > 0.94
        if not al.any(): continue
        v = KP_[nb[al]] - qc[n]
        if (np.abs(v[:, 0] * qd[n, 1] - v[:, 1] * qd[n, 0]) < 0.9).any(): keep[n] = False   # 前後 5.5m に同じ向きの線が横 0.9m 以内にある
    nold = int((~keep).sum())
    acc = {}; cell = 2.0
    for n in np.where(keep)[0]:
        cx, cz = int(qc[n, 0] // cell), int(qc[n, 1] // cell); bad = False
        for ii in (cx - 1, cx, cx + 1):
            for jj2 in (cz - 1, cz, cz + 1):
                for m in acc.get((ii, jj2), ()):
                    if qrun[m] != qrun[n] and np.hypot(*(qc[m] - qc[n])) < 1.2 and abs(qd[m] @ qd[n]) > 0.9 and abs((qc[m] - qc[n]) @ np.array([qd[n, 1], -qd[n, 0]])) > 0.25: bad = True; break
                if bad: break
            if bad: break
        if bad: keep[n] = False; continue
        acc.setdefault((cx, cz), []).append(n)
    print("new quads dropped: on a kept old line", nold, "beside another new dash", int((~keep).sum()) - nold, flush=True)
    quads = list(quads[keep])
    quads = np.array(quads)
    print("new divider quads", len(quads), "(", round(len(quads) * 0.5), "m of paint )", flush=True)
    # v105: 消した後に残った小さなかけら（つながった三角形のかたまりで、面積 0.12m² 未満・長さ 1.2m 未満、車線から 3m 以内）も消す
    gone = np.zeros(len(TR), bool); gone[thin[rm]] = True; gone[rm_small] = True
    alive = np.where(~gone)[0]
    V = TR[alive][:, :, [0, 2]].reshape(-1, 2); vo = np.repeat(np.arange(len(alive)), 3)
    prv_ = cKDTree(V).query_pairs(0.05, output_type="ndarray")
    from scipy.sparse import coo_matrix as _coo
    from scipy.sparse.csgraph import connected_components as _cc
    G2 = _coo((np.ones(len(prv_)), (vo[prv_[:, 0]], vo[prv_[:, 1]])), shape=(len(alive), len(alive)))
    _, cmp2 = _cc(G2, directed=False)
    car = np.bincount(cmp2, weights=area[alive])
    mn = np.full((cmp2.max() + 1, 2), np.inf); mx = np.full((cmp2.max() + 1, 2), -np.inf)
    np.minimum.at(mn, cmp2, TR[alive][:, :, [0, 2]].min(1)); np.maximum.at(mx, cmp2, TR[alive][:, :, [0, 2]].max(1))
    ext = np.hypot(*(mx - mn).T)
    tiny = (car < 0.12) & (ext < 1.2)
    cand = alive[tiny[cmp2]]
    dl_, _ = kl.query(TR[cand].mean(1)[:, [0, 2]], distance_upper_bound=3.0)
    rm_tiny = cand[np.isfinite(dl_)]
    # v106: 一部を消した長い線（中央線など）の残りの短い切れ端（長さ 5m 未満）も消す。真ん中の線は引き直すので、
    # 残すと引き直した線の脇に 1.5〜4m の線が浮いて見える（レビュー R13/R14）
    compT = np.full(len(TR), -1); compT[thin] = comp
    hadrm = np.bincount(comp, weights=rm.astype(float), minlength=comp.max() + 1) > 0
    ca = compT[alive]; hit = np.zeros(cmp2.max() + 1, bool)
    np.logical_or.at(hit, cmp2[ca >= 0], hadrm[ca[ca >= 0]])
    left_ = alive[(hit & (ext < 5.0))[cmp2]]
    dl2, _ = kl.query(TR[left_].mean(1)[:, [0, 2]], distance_upper_bound=4.0)
    rm_left = left_[np.isfinite(dl2)]
    print("short leftovers of partly removed lines", len(rm_left), flush=True)
    rm_small = np.unique(np.r_[rm_small, rm_tiny, rm_left]).astype(int)
    print("tiny leftover pieces near lanes", len(rm_tiny), flush=True)
    if DRY: return dict(TR=TR, rm=thin[rm], quads=quads)

    for i in np.r_[thin[rm], rm_small]:
        ci, ti = REF[i]; c = s["chunks"][ci]; B_ = buf(c["file"])
        o = c["pos"] + ti * 18; v0 = bytes(B_[o:o + 6]); B_[o + 6:o + 12] = v0; B_[o + 12:o + 18] = v0
    touched = set(s["chunks"][REF[i][0]]["file"] for i in np.r_[thin[rm], rm_small])
    # 新しい破線: 正しい向き（上から見て反時計回り＝法線が上）の三角形 2 枚ずつ
    tri = np.concatenate([quads[:, [0, 2, 1]], quads[:, [1, 2, 3]]], 0)
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); flip = nrm[:, 1] < 0
    tri[flip] = tri[flip][:, [0, 2, 1]]
    cen2 = tri.mean(1)
    tkey = np.floor(cen2[:, [0, 2]] / 800).astype(int)
    newch = collections.defaultdict(list)
    for (tx, tz) in np.unique(tkey, axis=0):
        f = "road@%d_%d" % (tx, tz)
        m = (tkey[:, 0] == tx) & (tkey[:, 1] == tz)
        if f not in s["files"]: print("no file for", f, int(m.sum()), "triangles skipped"); continue
        V = tri[m].reshape(-1, 3); org = V.min(0); sc = float(max((V.max(0) - org).max() / 32000, 1e-4))
        qv = np.round((V - org) / sc).astype(np.int16)
        B_ = buf(f)
        while len(B_) % 4: B_.append(0)
        pos = len(B_); B_ += qv.tobytes()
        while len(B_) % 4: B_.append(0)
        col = len(B_); B_ += np.tile(np.array(WHITE, np.uint8), (len(V), 1)).tobytes()
        nr = len(B_); B_ += np.tile(np.array([0, 127, 0, 0], np.int8), (len(V), 1)).tobytes()
        newch[f].append({"layer": "mark", "mat": "paint", "file": f, "count": int(len(V)), "origin": [round(float(x), 3) for x in org],
                         "scale": sc, "pos": pos, "col": col, "nrm": nr})
        # origin を丸めた分を位置に戻す
        o2 = np.array(newch[f][-1]["origin"]); qv = np.round((V - o2) / sc).astype(np.int16); B_[pos:pos + qv.nbytes] = qv.tobytes()
        touched.add(f)
    # チャンク表: 同じファイルの最後の mark チャンクの後ろに入れる
    out = []; last = {}
    for n, c in enumerate(s["chunks"]):
        if c.get("layer") == "mark": last[c["file"]] = n
    lastmark = max(last.values())
    added = 0
    for n, c in enumerate(s["chunks"]):
        out.append(c)
        if c.get("layer") == "mark" and last.get(c["file"]) == n and c["file"] in newch:
            out += newch.pop(c["file"]); added += 1
        if n == lastmark:
            for f in list(newch): out += newch.pop(f); added += 1
    s["chunks"] = out
    for f in touched:
        fn = s["files"][f]["file"]; z = zlib.compress(bytes(bufs[f]), 9)
        if fn.endswith(".txt"):
            t = base64.b64encode(z).decode(); open(os.path.join(data, fn), "w").write(t); s["files"][f]["size"] = len(t)
        else: open(os.path.join(data, fn), "wb").write(z); s["files"][f]["size"] = len(z)
        s["files"][f]["raw"] = len(bufs[f])
    open(os.path.join(data, "scene.json"), "w").write(json.dumps(s, ensure_ascii=False))
    print("rewrote", len(touched), "files; new mark chunks", added, flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
