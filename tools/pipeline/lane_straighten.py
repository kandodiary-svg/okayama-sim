#!/usr/bin/env python3
"""v101: 車線をまっすぐにそろえ、交差点の中の線をなめらかに作り直す（data/traffic.json と traffic_pts.txt をその場で書き換える）。

利用者の報告（2026-12-01）: 青い案内線と AI の車・バスの走る線が、車線の中でくねくね曲がる・車線をまたぐ・交差点で変な所へ行く。
原因: 車線の点列は OSM の道（節点ごとに区切られた区間）を PLATEAU の車道の面・白線に合わせて横へずらしたもの。
      区間ごとにずらし量がばらばらで、(1) 同じ車線が区間の継ぎ目（交差点）で 1〜4m 横へ跳ぶ（直進の接続 3.4 万本のうち 1m 超が 9,138 本）、
      (2) 区間の中でも白線の検出の揺れで S 字に振れる（40m の窓で 1m 超が 2,839 本の連なり）、(3) 右左折の接続線が、跳んだ車線の端を結ぶので
      折れ曲がる・ふくらむ。
直し方:
  1. 同じ道の同じ向きの車線のまとまり（OSM の区間 fr→to、車線 k=0..n-1。k=0 が中央線の側）を、直進の接続（k→k）でつなげて「通り」にする。
     車線の数が増える・減る所（路肩の側で分かれる・合わさる）も、中央側の車線がそのまま続くならつなげる。向きの変化が 30° を超える所では切る。
  2. 通りごとに、k=0 の車線の線（他の車線は k×幅 だけずらして重ねた平均）を 1m おきに並べ、
     3 階差分（曲がり具合の変化）に罰を与える最小二乗でなめらかにする（波長 ~90m より短い揺れを消す。一定の半径のカーブはそのまま残る）。
     車線は、なめらかな線から車線の幅（通りごとの中央値、2.8〜3.5m）ずつ平行にずらして置き直す。
  3. 交差点の中の接続線（直進・右左折）は、新しい車線の端と端を、両方の向きに接する 3 次ベジェ曲線で作り直す（1m おき）。
  4. 信号の停止線（sig.s）は元の位置を新しい車線へ投影し直す。高さ（y）は元の点列の同じ割合の位置から取る。
  5. 結果を走行格子の「車道」と照らし、車道から外れる点が元より増える車線は、元の線との差を半分ずつ戻して試す（最大 3 回）。

使い方: python3 tools/pipeline/lane_straighten.py [data_dir]   （元のファイルは data_dir/traffic.pre_v101.json などへ一度だけ退避）
"""
import json, os, sys, zlib, base64, math, collections
import numpy as np
from scipy.sparse import diags, csc_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

DATA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "data")
LC = float(os.environ.get("LS_LC", 90))          # 消す揺れの波長（m）
MAX_LINK_DEG = 30.0                             # 通りをつなげる向きの変化の上限
W_MIN, W_MAX, W_DEF = 2.8, 3.5, 3.1
DMAX = float(os.environ.get("LS_DMAX", 3.0))
DMAX_CURVE = float(os.environ.get("LS_DMAXC", 1.0))   # 元の線から離してよい量の目安（これを超える所は重みを上げる）
CAP = float(os.environ.get("LS_CAP", 1.6))   # 1 本の車線を元の線から横へ動かしてよい上限（m）。越える所は元の線へなめらかに戻す


# ---------------------------------------------------------------- 読み書き
def load(data):
    T = json.load(open(os.path.join(data, "traffic.json")))
    raw = zlib.decompress(base64.b64decode(open(os.path.join(data, T["pts"]["file"])).read().strip()))
    b = np.frombuffer(raw, np.uint8); N = T["pts"]["n"]
    A = np.zeros((N, 3), np.int64)
    for c in range(3):
        o = c * 4 * N
        v = (b[o:o + N].astype(np.uint32) | (b[o + N:o + 2 * N].astype(np.uint32) << 8) |
             (b[o + 2 * N:o + 3 * N].astype(np.uint32) << 16) | (b[o + 3 * N:o + 4 * N].astype(np.uint32) << 24)).view(np.int32)
        A[:, c] = v
    for L in (T["lanes"], T["conns"]):
        for e in L:
            o, m = e["o"], e["m"]; A[o:o + m] = np.cumsum(A[o:o + m], axis=0)
    P = A / 100.0
    for L in (T["lanes"], T["conns"]):
        for e in L: e["p"] = P[e["o"]:e["o"] + e["m"]].copy()
    return T


def save(T, data):
    """compact_traffic.py と同じ形式（int32 の cm、点列ごとに先頭は絶対値・以降は差、4 バイトの面、deflate + base64）"""
    chunks = []; off = 0
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = np.round(np.asarray(e.pop("p"), float) * 100).astype(np.int64)
            d = p.copy(); d[1:] -= p[:-1]
            chunks.append(d.astype(np.int32)); e["o"] = off; e["m"] = len(p); off += len(p)
    A = np.concatenate(chunks) if chunks else np.zeros((0, 3), np.int32)
    u = A.astype(np.int32).view(np.uint32)
    raw = b"".join(((u[:, c] >> s) & 255).astype(np.uint8).tobytes() for c in range(3) for s in (0, 8, 16, 24))
    fn = T["pts"]["file"]
    open(os.path.join(data, fn), "w").write(base64.b64encode(zlib.compress(raw, 9)).decode())
    T["pts"] = dict(file=fn, n=int(off), enc="d4")
    json.dump(T, open(os.path.join(data, "traffic.json"), "w"), ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------- 幾何の道具
def arclen(p):
    d = np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2]))
    return np.r_[0, np.cumsum(d)]


def resample(p, step):
    """xz の弧長で等間隔に（端は必ず含む）。y も同じ割合で"""
    s = arclen(p); L = s[-1]
    if L < 1e-6: return p[[0, -1]].copy(), np.array([0.0, 0.0])
    n = max(1, int(math.ceil(L / step))); ss = np.linspace(0, L, n + 1)
    keep = np.r_[True, np.diff(s) > 1e-9]; s2 = s[keep]; p2 = p[keep]
    return np.c_[np.interp(ss, s2, p2[:, 0]), np.interp(ss, s2, p2[:, 1]), np.interp(ss, s2, p2[:, 2])], ss


def tangent_end(p, back=6.0):
    s = arclen(p); L = s[-1]
    if L < 1e-6: return None
    i = int(np.searchsorted(s, max(0, L - back)))
    i = min(i, len(p) - 2); d = p[-1, [0, 2]] - p[i, [0, 2]]; n = np.hypot(*d)
    return d / n if n > 1e-6 else None


def tangent_start(p, fwd=6.0):
    s = arclen(p); L = s[-1]
    if L < 1e-6: return None
    i = int(np.searchsorted(s, min(L, fwd))); i = max(1, min(i, len(p) - 1))
    d = p[i, [0, 2]] - p[0, [0, 2]]; n = np.hypot(*d)
    return d / n if n > 1e-6 else None


_SM = {}
def smoother(n, lam):
    """(W + lam D3ᵀD3) の分解の代わりに、毎回 spsolve（n は通りの点の数）"""
    key = (n, lam)
    if key in _SM: return _SM[key]
    if n < 5:
        _SM[key] = None; return None
    D = diags([-1, 3, -3, 1], [0, 1, 2, 3], shape=(n - 3, n))
    M = csc_matrix(lam * (D.T @ D))
    _SM[key] = M; return M


def smooth_line(x, w, lam):
    n = len(x); M = smoother(n, lam)
    if M is None: return x.copy()
    A = M + diags(w, 0, shape=(n, n), format="csc")
    return np.c_[spsolve(A, w * x[:, 0]), spsolve(A, w * x[:, 1])]


def normals(q):
    """q: (n,2) の xz。進む向き d に対し、k が増える側（d×v<0 の側）の単位ベクトル u=(dz,-dx)"""
    d = np.gradient(q, axis=0); n = np.hypot(d[:, 0], d[:, 1]); n[n < 1e-9] = 1
    d = d / n[:, None]
    return np.c_[d[:, 1], -d[:, 0]], d


def bezier_conn(A, ta, B, tb, yA, yB, yprof=None, hf=0.55):
    """A（向き ta）から B（向き tb）へ。両方の向きに接する 3 次ベジェ。1m おき。
       接線の交点 X が両側の前にあれば、制御点を A→X・X→B の 0.55 に（2 次の角を丸めた形）。無ければ弦の 0.4 の S 字"""
    ch = math.hypot(B[0] - A[0], B[1] - A[1])
    if ch < 0.05:
        return np.array([[A[0], yA, A[1]], [B[0], yB, B[1]]])
    det = ta[0] * (-tb[1]) - ta[1] * (-tb[0])
    h1 = h2 = None
    cosang = ta[0] * tb[0] + ta[1] * tb[1]
    if abs(det) > 1e-3 and cosang < 0.985:
        dx, dz = B[0] - A[0], B[1] - A[1]
        t = (dx * (-tb[1]) - dz * (-tb[0])) / det
        u = -(ta[0] * dz - ta[1] * dx) / det
        if t > 0.05 * ch and u > 0.05 * ch and t < 3 * ch and u < 3 * ch:
            h1, h2 = hf * t, hf * u
    if h1 is None:
        h1 = h2 = 0.4 * ch
        if cosang < -0.3:     # U ターンに近い向き: 弦の向きと関係なく前へふくらませる
            h1 = h2 = max(0.6 * ch, 3.0)
    c1 = (A[0] + ta[0] * h1, A[1] + ta[1] * h1); c2 = (B[0] - tb[0] * h2, B[1] - tb[1] * h2)
    # 長さの見当で点の数
    L = ch + 0.5 * (h1 + h2); n = max(3, int(math.ceil(L / 1.0)))
    tt = np.linspace(0, 1, n + 1); f = 1 - tt
    x = f ** 3 * A[0] + 3 * f * f * tt * c1[0] + 3 * f * tt * tt * c2[0] + tt ** 3 * B[0]
    z = f ** 3 * A[1] + 3 * f * f * tt * c1[1] + 3 * f * tt * tt * c2[1] + tt ** 3 * B[1]
    if yprof is not None and len(yprof) >= 2:
        y = np.interp(tt, np.linspace(0, 1, len(yprof)), yprof)
        y = y + (yA - y[0]) * (1 - tt) + (yB - y[-1]) * tt
    else:
        y = yA + (yB - yA) * tt
    return np.c_[x, y, z]


def k_score(p, K):
    """走行格子で車道（1・2）から外れる点の数（建物 9 は 4 倍）。1m おきの点列で"""
    if K is None or len(p) < 2: return 0
    r, _ = resample(np.asarray(p, float), 1.0)
    ix = np.floor((r[:, 0] - K["x0"]) / K["step"]).astype(int); iz = np.floor((r[:, 2] - K["z0"]) / K["step"]).astype(int)
    ok = (ix >= 0) & (iz >= 0) & (ix < K["nx"]) & (iz < K["nz"])
    kk = np.zeros(len(r), np.uint8); kk[ok] = K["K"][iz[ok], ix[ok]]
    return int(((kk != 1) & (kk != 2)).sum()) + 4 * int((kk == 9).sum())


def conn_best(A, ta, B, tb, yA, yB, K):
    """制御点の長さを変えて、車道から外れる所が最も少ない接続線を選ぶ（同じなら丸い方）"""
    best = None
    for hf in ((0.55, 0.7, 0.85, 1.0) if K is not None else (0.55,)):
        p = bezier_conn(A, ta, B, tb, yA, yB, None, hf)
        sc = k_score(p, K)
        if best is None or sc < best[0]: best = (sc, p)
        if sc == 0: break
    return best


def bezier_quality(A, ta, B, tb):
    """作った線の「余計な曲がり」（向きの変化の絶対値の合計 − 正味の変化、度）・最小の半径・弦の長さ"""
    p = bezier_conn(A, ta, B, tb, 0.0, 0.0)
    ch = math.hypot(B[0] - A[0], B[1] - A[1])
    if len(p) < 3: return 0.0, 1e9, ch
    d = np.diff(p[:, [0, 2]], axis=0); sl = np.hypot(d[:, 0], d[:, 1]); ok = sl > 1e-6
    d = d[ok]; sl = sl[ok]
    if len(d) < 2: return 0.0, 1e9, ch
    h = np.unwrap(np.r_[math.atan2(ta[1], ta[0]), np.arctan2(d[:, 1], d[:, 0]), math.atan2(tb[1], tb[0])])
    dh = np.diff(h)
    ex = math.degrees(np.abs(dh).sum() - abs(h[-1] - h[0]))
    k = np.abs(dh[1:-1]) / np.maximum(1e-6, 0.5 * (sl[:-1] + sl[1:]))
    minR = 1.0 / k.max() if len(k) and k.max() > 1e-9 else 1e9
    return ex, minR, ch


# ---------------------------------------------------------------- 交差点のつながりを作り直す
def lane_len(e):
    p = e["p"]
    return float(arclen(p)[-1]) if len(p) > 1 else 0.0


def rebuild_topology(T, log=print, TH=float(os.environ.get('LS_TH', 6.0)), SPAN=float(os.environ.get('LS_SPAN', 18.0))):
    """交差点（近くの節点のまとまり）ごとに、入る車線→出る車線の動き（直進・左折・右折）を元のつながりから求め、
       車線の対応を決まりどおりに作り直す（直進は同じ番号、左折は路肩の側から、右折は中央の側から）。
       2 本の道が分離帯で分かれている交差点の中の短い車線（12m 未満・両端が交差点の節点）は通らない（まとまりの中の動きは 1 本の線になる）"""
    lanes, conns = T["lanes"], T["conns"]
    NL = len(lanes)
    ln = [lane_len(l) for l in lanes]
    nb = collections.defaultdict(set)
    for l in lanes: nb[l["fr"]].add(l["to"]); nb[l["to"]].add(l["fr"])
    deg = {k: len(v) for k, v in nb.items()}
    par = {}; box = {}
    def f(x):
        r = x
        while par.get(r, r) != r: r = par[r]
        while par.get(x, x) != x: nx = par[x]; par[x] = r; x = nx
        return r
    def bb(i):
        p = lanes[i]["p"]; return [p[:, 0].min(), p[:, 2].min(), p[:, 0].max(), p[:, 2].max()]
    order = sorted(range(NL), key=lambda i: ln[i])
    for i in order:
        l = lanes[i]
        if ln[i] >= TH or l["fr"] == l["to"] or deg[l["fr"]] < 3 or deg[l["to"]] < 3 or len(l["p"]) < 1: continue
        a, b = f(l["fr"]), f(l["to"])
        B = bb(i)
        for r in (a, b):
            if r in box: q = box[r]; B = [min(B[0], q[0]), min(B[1], q[1]), max(B[2], q[2]), max(B[3], q[3])]
        if math.hypot(B[2] - B[0], B[3] - B[1]) > SPAN: continue
        if a != b: par[a] = b
        box[b] = B
    cl = {n: f(n) for n in nb}
    internal = [cl[l["fr"]] == cl[l["to"]] and ln[i] < TH and deg[l["fr"]] >= 3 and deg[l["to"]] >= 3 and l["fr"] != l["to"] for i, l in enumerate(lanes)]
    gi_ = collections.defaultdict(list)
    for i, l in enumerate(lanes): gi_[(l["fr"], l["to"])].append(i)
    for ids in gi_.values():
        if any(internal[i] for i in ids):
            for i in ids: internal[i] = True
    log("junction clusters with >1 node:", len(set(v for k, v in cl.items() if k != v)), "internal lanes:", sum(internal))
    outc = collections.defaultdict(list)
    for ci, c in enumerate(conns): outc[c["a"]].append(ci)
    G = collections.defaultdict(list)
    for i, l in enumerate(lanes): G[(l["fr"], l["to"])].append(i)
    grp = {}
    for key, ids in G.items():
        ids = sorted(ids, key=lambda i: lanes[i]["k"])
        for i in ids: grp[i] = key
    def head_end(key):
        ids = G[key]; return tangent_end(lanes[min(ids, key=lambda i: lanes[i]["k"])]["p"])
    def head_start(key):
        ids = G[key]; return tangent_start(lanes[min(ids, key=lambda i: lanes[i]["k"])]["p"])
    # 動き: (入るまとまり, 出るまとまり) → 入る車線の集合・元の種類
    mv = collections.defaultdict(lambda: dict(S=set(), kinds=collections.Counter(), v=[], paths=[], direct=False))
    for i in range(NL):
        if internal[i] or not outc.get(i): continue
        C = cl[lanes[i]["to"]]
        st = [(ci, ()) for ci in outc[i]]; seen = set()
        while st:
            ci, path = st.pop(); c = conns[ci]; b = c["b"]
            if ci in seen: continue
            seen.add(ci); path = path + (ci,)
            if internal[b]:
                if cl[lanes[b]["fr"]] == C and len(path) < 6:
                    for cj in outc.get(b, []): st.append((cj, path))
                continue
            m = mv[(grp[i], grp[b])]; m["S"].add(i); m["kinds"][c["k"] if len(path) == 1 else "x"] += 1; m["v"].append(c["v"])
            m["paths"].append(path); m["direct"] |= len(path) == 1
    new = []; mvs = []
    nU = 0; nDropU = 0
    by_in = collections.defaultdict(list)
    for (gi, go), m in mv.items(): by_in[gi].append(go)
    for (gi, go), m in mv.items():
        ins = G[gi]; outs = G[go]; ni, no = len(ins), len(outs)
        ta, tb = head_end(gi), head_start(go)
        if ta is None or tb is None: continue
        cr = ta[0] * tb[1] - ta[1] * tb[0]; dt = float(np.clip(ta @ tb, -1, 1)); ang = math.degrees(math.acos(dt))
        if gi[0] == go[1] and gi[1] == go[0] or ang > 150:
            kind = "u"
            others = [g for g in by_in[gi] if g != go]
            if others: nDropU += 1; continue
        elif ang < 35: kind = "s"
        else: kind = "r" if cr > 0 else "l"
        ks = sorted(ins.index(i) for i in m["S"])

        pairs = []
        if kind == "s":
            if ni == no and len(ks) == ni:
                pairs = [(k, k) for k in range(ni)]
            elif 0 in ks:
                # 中央側をそろえる。余る路肩側は端の車線へ
                for k in ks: pairs.append((k, min(k, no - 1)))
                if no > ni and ks[-1] == ni - 1:
                    for k2 in range(ni, no): pairs.append((ni - 1, k2))
            else:
                # 路肩側をそろえる
                for k in ks: pairs.append((k, max(0, no - 1 - (ni - 1 - k))))
        elif kind == "l":
            for j, k in enumerate(sorted(ks, reverse=True)): pairs.append((k, max(0, no - 1 - j)))
        elif kind == "r":
            for j, k in enumerate(ks): pairs.append((k, min(no - 1, j)))
        else:
            pairs = [(ks[0], 0)]; nU += 1
        kc = m["kinds"]; v0 = 60 if kind == "s" else (14 if kind == "l" else 20)
        if kind == "u": v0 = 12
        seenp = set()
        for ka, kb in pairs:
            if (ka, kb) in seenp: continue
            seenp.add((ka, kb))
            a = ins[min(ka, ni - 1)]; b = outs[min(max(kb, 0), no - 1)]
            new.append(dict(a=a, b=b, k=("r" if kind == "u" else kind), v=v0, node=cl[lanes[a]["to"]], p=None, _mv=len(mvs)))
        mvs.append(dict(paths=m["paths"], direct=m["direct"], kind=kind))
    log("movements", len(mv), "new conns", len(new), "(old", len(conns), ") u-turns kept", nU, "dropped", nDropU)
    T["conns"] = new; T["_mvs"] = mvs; T["_old"] = [dict(a=c["a"], b=c["b"], k=c["k"], v=c["v"], node=c["node"]) for c in conns]; T["_cl"] = cl
    T["_internal"] = internal
    return T


# ---------------------------------------------------------------- 通りをなめらかに
def smooth_corridors(T, K=None, log=print, push=None, commit=True):
    lanes, conns = T["lanes"], T["conns"]
    NL = len(lanes)
    internal = T.get("_internal") or [False] * NL
    out_s = collections.defaultdict(list); in_s = collections.defaultdict(list)
    for ci, c in enumerate(conns):
        if c["k"] == "s": out_s[c["a"]].append(ci); in_s[c["b"]].append(ci)
    G = collections.defaultdict(list)
    for i, l in enumerate(lanes):
        if not internal[i]: G[(l["fr"], l["to"])].append(i)
    groups = []; gid = {}
    for key, ids in G.items():
        ids = sorted(ids, key=lambda i: lanes[i]["k"]); n = lanes[ids[0]]["n"]
        if [lanes[i]["k"] for i in ids] != list(range(len(ids))):
            for i in ids: gid[i] = len(groups); groups.append([i])
            continue
        for i in ids: gid[i] = len(groups)
        groups.append(ids)
    WHYL = collections.Counter()
    def link(g):
        ids = groups[g]; tgt = collections.Counter()
        for i in ids:
            for ci in out_s.get(i, []):
                if conns[ci]["b"] in gid: tgt[gid[conns[ci]["b"]]] += 1
        if not tgt: WHYL["none"] += 1; return None
        # 直進の行き先が複数（Y 字の分かれなど）は、いちばん多くの車線が向かう先。ただし向きの差が小さい方
        cands = sorted(tgt, key=lambda h: -tgt[h])
        if len(cands) > 1:
            ta = tangent_end(lanes[ids[0]]["p"])
            def dang(h):
                tb = tangent_start(lanes[groups[h][0]]["p"]); return -1 if ta is None or tb is None else float(ta @ tb)
            cands = sorted(cands, key=lambda h: (-tgt[h], -dang(h)))
            if tgt[cands[0]] == tgt[cands[1]] and abs(dang(cands[0]) - dang(cands[1])) < 0.02: WHYL["tie"] += 1; return None
        h = cands[0]
        if h == g: WHYL["self"] += 1; return None
        hid = groups[h]; n1, n2 = len(ids), len(hid)
        for k in range(min(n1, n2)):
            if not any(conns[ci]["b"] == hid[k] for ci in out_s.get(ids[k], [])): WHYL["kmap"] += 1; return None
        srcs = collections.Counter()
        for j in hid:
            for ci in in_s.get(j, []):
                if conns[ci]["a"] in gid: srcs[gid[conns[ci]["a"]]] += 1
        if len(srcs) > 1:
            # 合流: g がいちばん多くの車線を渡しているなら g とつなぐ
            best = max(srcs, key=lambda x: srcs[x])
            if best != g or sorted(srcs.values())[-1] == sorted(srcs.values())[-2]: WHYL["merge"] += 1; return None
        ta = tangent_end(lanes[ids[0]]["p"]); tb = tangent_start(lanes[hid[0]]["p"])
        if ta is None or tb is None or ta @ tb < math.cos(math.radians(MAX_LINK_DEG)): WHYL["angle"] += 1; return None
        return h
    nxt = {}; prv = {}
    for g in range(len(groups)):
        h = link(g)
        if h is not None and h not in prv: nxt[g] = h; prv[h] = g
    corridors = []; seen = set()
    for pas in (0, 1):
        for g in range(len(groups)):
            if g in seen or (pas == 0 and g in prv): continue
            ch = [g]; seen.add(g)
            while ch[-1] in nxt and nxt[ch[-1]] not in seen: ch.append(nxt[ch[-1]]); seen.add(ch[-1])
            corridors.append(ch)
    log("groups", len(groups), "corridors", len(corridors), "longest", max(len(c) for c in corridors), "no-link", dict(WHYL))
    lam = 1.0 / (2 * math.sin(math.pi / LC)) ** 6
    newp = {}
    DBG = T.setdefault("_dbg", {}); DBG["corr"] = {}; DBG["rev"] = set()
    for ci_, ch in enumerate(corridors):
        for g in ch:
            for i in groups[g]: DBG["corr"][i] = ci_
    for ch in corridors:
        parts = []
        for gi, g in enumerate(ch):
            l0 = groups[g][0]; parts.append(("l", l0))
            if gi + 1 < len(ch):
                h0 = groups[ch[gi + 1]][0]
                cs = [ci for ci in out_s.get(l0, []) if conns[ci]["b"] == h0]
                parts.append(("c", cs[0] if cs else None))
        segs = []
        for typ, i in parts:
            if typ == "l": p = lanes[i]["p"]
            else:
                a = segs[-1][-1]; b = lanes[parts[len(segs) + 1][1]]["p"][0]
                p = np.array([a, b])
            if segs and len(p): p = p.copy(); p[0] = segs[-1][-1]
            segs.append(p)
        pts = np.vstack([s if k == 0 else s[1:] for k, s in enumerate(segs)])
        ref, ss = resample(pts, 1.0)
        if len(ref) < 2: continue
        bounds = []; acc = 0.0
        for s_ in segs:
            Lq = arclen(s_)[-1]; bounds.append((acc, acc + Lq)); acc += Lq
        q = ref[:, [0, 2]]
        u0, _ = normals(q)
        off_sum = np.zeros(len(q)); off_n = np.zeros(len(q)); wsamp = []; per_k = []
        for gi, g in enumerate(ch):
            ids = groups[g]
            if len(ids) < 2: continue
            a0, a1 = bounds[2 * gi]
            sel = np.where((ss >= a0) & (ss <= a1))[0]
            if len(sel) == 0: continue
            for k in range(1, len(ids)):
                lp, _ = resample(lanes[ids[k]]["p"], 0.5)
                d, j = cKDTree(lp[:, [0, 2]]).query(q[sel])
                o = ((lp[j][:, [0, 2]] - q[sel]) * u0[sel]).sum(1)
                good = (d < 6 + 3.5 * k) & (o > 0.5 * k)
                if not good.any(): continue
                per_k.append((sel[good], k, o[good])); wsamp.extend((o[good] / k).tolist())
        w = float(np.median(wsamp)) if wsamp else W_DEF
        w = min(W_MAX, max(W_MIN, w)) if np.isfinite(w) else W_DEF
        for sel, k, o in per_k:
            off_sum[sel] += o - k * w; off_n[sel] += 1
        x0 = q + u0 * (off_sum / (off_n + 1))[:, None]
        if push:
            for pi, (typ, i) in enumerate(parts):
                if typ != "l" or i not in push: continue
                a0, a1 = bounds[pi]; sel = (ss >= a0) & (ss <= a1)
                if a1 - a0 < 1e-3 or not sel.any(): continue
                pf, pv = push[i]
                x0[sel] += u0[sel] * np.interp((ss[sel] - a0) / (a1 - a0), pf, pv)[:, None]
        wt = np.ones(len(q))
        for pi, (typ, i) in enumerate(parts):
            if typ == "c":
                a0, a1 = bounds[pi]; wt[(ss > a0 + 0.5) & (ss < a1 - 0.5)] = 0.02
        # 本当のカーブを削りすぎないよう、元から DMAX を超えて離れた所の重みを上げて解き直す
        # 許す離れ: 本当のカーブ（前後 30m で向きが 20° 以上変わる所）は DMAX_CURVE、まっすぐな所は DMAX（S 字の揺れはこの範囲で消す）
        dmax = np.full(len(q), DMAX)
        if len(q) > 8:
            hv = np.gradient(x0, axis=0); hh = np.unwrap(np.arctan2(hv[:, 1], hv[:, 0]))
            W_ = 30; idx = np.arange(len(q)); lo = np.clip(idx - W_, 0, len(q) - 1); hi = np.clip(idx + W_, 0, len(q) - 1)
            net = np.abs(hh[hi] - hh[lo])
            dmax[net > math.radians(20)] = DMAX_CURVE
        sm = smooth_line(x0, wt, lam)
        for it in range(5):
            dsp = np.hypot(*(sm - x0).T); over = (dsp > dmax) & (wt > 0.1)
            if not over.any(): break
            wt = wt.copy(); wt[over] *= (dsp[over] / dmax[over]) ** 2 * 4
            sm = smooth_line(x0, wt, lam)
        un, _ = normals(sm)
        n_all = max(len(groups[g]) for g in ch)
        for k in range(n_all):
            line = sm + un * (k * w)
            for pi, (typ, i) in enumerate(parts):
                if typ != "l": continue
                ids = groups[ch[pi // 2]]
                if k >= len(ids): continue
                a0, a1 = bounds[pi]
                if a1 - a0 < 0.05: continue
                sa = np.r_[a0, ss[(ss > a0 + 0.3) & (ss < a1 - 0.3)], a1]
                seg = np.c_[np.interp(sa, ss, line[:, 0]), np.interp(sa, ss, line[:, 1])]
                old = lanes[ids[k]]["p"]
                yv = np.interp(np.linspace(0, 1, len(seg)), np.linspace(0, 1, len(old)), old[:, 1]) if len(old) >= 2 else np.full(len(seg), old[0, 1])
                newp[ids[k]] = np.c_[seg[:, 0], yv, seg[:, 1]]
    log("lanes rebuilt", len(newp), "of", NL)
    if not commit: return newp
    def kinds(p):
        ix = np.floor((p[:, 0] - K["x0"]) / K["step"]).astype(int); iz = np.floor((p[:, 2] - K["z0"]) / K["step"]).astype(int)
        ok = (ix >= 0) & (iz >= 0) & (ix < K["nx"]) & (iz < K["nz"])
        kk = np.zeros(len(p), np.uint8); kk[ok] = K["K"][iz[ok], ix[ok]]
        return kk
    from scipy.ndimage import maximum_filter1d, gaussian_filter1d, binary_opening
    reverted = 0; maxmv = 0.0; moved = 0
    for i, p in list(newp.items()):
        old = lanes[i]["p"]
        if len(old) < 2: del newp[i]; continue
        ro, _ = resample(old, 0.5); tr = cKDTree(ro[:, [0, 2]])
        if K is not None:
            # 車道（走行格子の 1・2）から外れる所だけ、元の線へなめらかに寄せる（元も外れている所はそのまま）。
            # 全体を戻すと直した段差まで戻るので、外れた所の前後 ~10m だけを、なだらかな重みで戻す
            pp, _ = resample(p, 1.0)
            # 元の線の上でいちばん近い点（弧長の割合で対応させると、車線の切り方が変わった所で前後にずれて横へふくらむ）
            dv, jn = tr.query(pp[:, [0, 2]])
            oo = np.c_[ro[jn, 0], pp[:, 1], ro[jn, 2]]
            ko = kinds(oo); okold = (ko == 1) | (ko == 2)
            a = np.zeros(len(pp)); tries = 0
            for it in range(6):
                q_ = pp + a[:, None] * (oo - pp)
                kn = kinds(q_); bad = ~((kn == 1) | (kn == 2)) & okold
                bad = (binary_opening(bad, structure=np.ones(2, bool)) | ((kn == 9) & okold))   # 格子の境目で 1 点だけ歩道へ出るのは数えない（建物は 1 点でも）
                bad |= np.hypot(*(q_ - oo)[:, [0, 2]].T) > CAP   # 元の線から CAP を超えて離れる所（隣の車線へはみ出す・車線どうしが交わる）も戻す
                if not bad.any(): break
                b_ = maximum_filter1d(bad.astype(float), 9)
                a = np.clip(np.maximum(a, gaussian_filter1d(b_, 3.0) * 1.6), 0, 1); tries += 1
            if tries:
                reverted += 1; DBG["rev"].add(i)
                newp[i] = pp + a[:, None] * (oo - pp)
        d, _ = tr.query(newp[i][:, [0, 2]]); mv_ = float(d.max()); maxmv = max(maxmv, mv_); moved += mv_ > 0.3
    log("lanes moved >0.3m", moved, "max move", round(maxmv, 2), "partly reverted (off-road)", reverted)
    for i, p in newp.items():
        l = lanes[i]; old = l["p"]
        if l.get("sig") and "s" in l["sig"]:
            so = arclen(old); s0 = l["sig"]["s"]
            sp = np.array([np.interp(s0, so, old[:, 0]), np.interp(s0, so, old[:, 2])])
            r, rs = resample(p, 0.25)
            j = int(np.argmin(((r[:, [0, 2]] - sp) ** 2).sum(1)))
            l["sig"]["s"] = round(float(rs[j]), 2)
        l["p"] = p
    return T


def separation(T, newp, log=print, K=None):
    """上り・下りの車線（同じ OSM の区間の逆向き）の、中央側の車線どうしが近すぎる・入れ替わっている所で、両側へ半分ずつ押し広げる量を求める。
       戻り値: k=0 の車線 → (弧長の割合, 路肩の側へずらす量)。2 回目のなめらかにする時に目標へ足す（通り全体でなめらかになる）"""
    lanes = T["lanes"]
    G = collections.defaultdict(dict)
    for i, l in enumerate(lanes): G[(l["fr"], l["to"])][l["k"]] = i
    push = {}; npair = 0; nfix = 0
    for (fr, to), d in G.items():
        if 0 not in d or (to, fr) not in G or 0 not in G[(to, fr)]: continue
        a, b = d[0], G[(to, fr)][0]
        if a not in newp or b not in newp: continue
        pa = newp[a]; pb = newp[b]
        if len(pa) < 2 or len(pb) < 2: continue
        cls = lanes[a]["c"]
        g0 = 3.0 if cls in ("p", "s", "t") else 2.6
        ra, sa = resample(pa, 1.0); rb, _ = resample(pb, 0.5)
        if len(ra) < 3: continue
        qa = ra[:, [0, 2]]; ua, da = normals(qa)
        dist, j = cKDTree(rb[:, [0, 2]]).query(qa)
        v = rb[j][:, [0, 2]] - qa
        lon = (v * da).sum(1); o = (v * ua).sum(1)    # B は -u の側にあるはず
        beside = (np.abs(lon) < 1.5) & (dist < 8)
        gap = np.where(beside, -o, np.inf)
        need = np.clip((g0 - gap) / 2, 0, 2.5)
        if K is not None and (need > 0.05).any():
            # 路肩の側に車道（走行格子の種類 1）がどれだけ残っているか。車の半幅＋余裕 1.1m を残して、それ以上は押さない
            kc = max(d); pc = newp[d[kc]]
            rc, _ = resample(pc, 1.0) if len(pc) >= 2 else (pc, None)
            dc, jc = cKDTree(rc[:, [0, 2]]).query(qa)
            base = rc[jc][:, [0, 2]]
            room = np.zeros(len(qa))
            for st in np.arange(0.5, 3.01, 0.5):
                pt = base + ua * st
                ix = np.floor((pt[:, 0] - K["x0"]) / K["step"]).astype(int); iz = np.floor((pt[:, 1] - K["z0"]) / K["step"]).astype(int)
                ok = (ix >= 0) & (iz >= 0) & (ix < K["nx"]) & (iz < K["nz"])
                kk = np.zeros(len(pt), np.uint8); kk[ok] = K["K"][iz[ok], ix[ok]]
                room = np.where((room == st - 0.5) & (kk == 1), st, room)
            need = np.minimum(need, np.maximum(0, room - 1.1))
        npair += 1
        if not (need > 0.05).any(): continue
        nfix += 1
        # なめらかに広げる（最大値を保つ）
        from scipy.ndimage import maximum_filter1d, gaussian_filter1d, binary_opening
        sm = gaussian_filter1d(maximum_filter1d(need, 9), 4, mode="nearest")
        L = sa[-1] if sa[-1] > 0 else 1
        push[a] = (sa / L, sm)
    log("opposite pairs", npair, "pushed apart", nfix)
    return push


def fix_movements(T, log=print, K=None):
    """まとまりの中を通る動きを 1 本の線にした結果が不自然（S 字の余計な曲がり 30° 超・直進で半径 12m 未満・右左折で 3m 未満・弦 60m 超）なら、
       元の道筋（中の短い車線を通る）に戻す。判定は、なめらかにした後の車線の端で行う"""
    lanes, conns = T["lanes"], T["conns"]; mvs = T["_mvs"]; old = T["_old"]; cl = T["_cl"]; internal = T["_internal"]
    bad = set(); WHY = collections.Counter()
    for c in conns:
        m = mvs[c["_mv"]]
        if m["direct"] or c["_mv"] in bad: continue
        pa, pb = lanes[c["a"]]["p"], lanes[c["b"]]["p"]
        if len(pa) < 2 or len(pb) < 2: continue
        ta, tb = tangent_end(pa), tangent_start(pb)
        if ta is None or tb is None: continue
        ex, minR, ch = bezier_quality((pa[-1, 0], pa[-1, 2]), ta, (pb[0, 0], pb[0, 2]), tb)
        k = m["kind"]
        dx, dz = pb[0, 0] - pa[-1, 0], pb[0, 2] - pa[-1, 2]; lat = abs(dx * ta[1] - dz * ta[0])
        why = "ch" if ch > 45 else "ex" if ex > 45 else "lat" if (k == "s" and lat > 6) else "tR" if (k in ("l", "r") and minR < 1.5) else None
        if not why and K is not None:
            # 1 本にした線が、元の道筋（中の短い車線）より車道から大きく外れる（建物・歩道を横切る）なら元に戻す
            sc, _ = conn_best((pa[-1, 0], pa[-1, 2]), ta, (pb[0, 0], pb[0, 2]), tb, 0.0, 0.0, K)
            if sc > 4:
                ref = min(sum(k_score(lanes[e]["p"], K) for cj in path for e in {old[cj]["b"]} if e != c["b"]) for path in m["paths"]) if m["paths"] else 0
                if sc > ref + 4: why = "K"
        if why: bad.add(c["_mv"]); WHY[why + k] += 1
    keep = [c for c in conns if c["_mv"] not in bad]; seen = set(); n_add = 0
    for mi in bad:
        for path in mvs[mi]["paths"]:
            for cj in path:
                if cj in seen: continue
                seen.add(cj); c0 = old[cj]
                keep.append(dict(a=c0["a"], b=c0["b"], k=c0["k"], v=c0["v"], node=cl.get(lanes[c0["a"]]["to"], c0["node"]), p=None, _mv=-1, _fb=1)); n_add += 1
                for e in (c0["a"], c0["b"]): internal[e] = False
    T["conns"] = keep
    log("movements back to original path", len(bad), "conns added", n_add, dict(WHY))
    return T


def conn_geometry(T, log=print, K=None):
    lanes, conns = T["lanes"], T["conns"]; nc = 0; keep = []; nstr = [0]
    for c in conns:
        pa, pb = lanes[c["a"]]["p"], lanes[c["b"]]["p"]
        if len(pa) < 2 or len(pb) < 2 or c["a"] == c["b"]: continue
        ta = tangent_end(pa); tb = tangent_start(pb)
        if ta is None or tb is None: continue
        A, B = pa[-1], pb[0]
        best = conn_best((A[0], A[2]), ta, (B[0], B[2]), tb, A[1], B[1], K)
        p = best[1]
        if c["k"] == "s":
            # 直進なのに次の車線の始まりが前に無い（車線の端が重なっている）・線が輪になる所は、端と端をまっすぐ結ぶ（ベジェだと鉤形・輪になる）
            fwd = (B[0] - A[0]) * ta[0] + (B[2] - A[2]) * ta[1]
            ex, _, _ = bezier_quality((A[0], A[2]), ta, (B[0], B[2]), tb)
            if fwd < 1.0 or ex > 90: p = np.array([A, B]); nstr[0] += 1
        c["p"] = p; nc += 1
        c.pop("_mv", None); keep.append(c)
    if os.environ.get("LS_DBG"):
        import pickle
        T["_dbg"]["fb"] = [bool(c.pop("_fb", 0)) for c in keep]
        pickle.dump(T["_dbg"], open(os.environ["LS_DBG"], "wb"))
    else:
        for c in keep: c.pop("_fb", None)
    T["conns"] = keep
    log("conn geometry", nc, "straight joins (overlapping ends / loops)", nstr[0])
    return T


def merge_conflict_nodes(T, log=print, TH=1.3, SPAN=90.0):
    """接続線（交差点の中の線）が、別の交差点に属する車線の上を通る所では、2 つの交差点を 1 つの「1 台ずつ通す」まとまりにする。
    幅の広い交差点が 2 つの節点に分かれていると、片方の接続線の上で止まった車と、もう片方から出たばかりの車が互いを待って動けなくなる（v101 の確認で見つけた）。"""
    lanes, conns = T["lanes"], T["conns"]
    def dens(p, step=0.5):
        q = np.asarray(p, float)[:, [0, 2]]; out = [q[0]]
        for a, b in zip(q[:-1], q[1:]):
            n = max(1, int(np.hypot(*(b - a)) / step))
            out.extend(a + (b - a) * i / n for i in range(1, n + 1))
        return np.array(out)
    into = collections.defaultdict(set); outof = collections.defaultdict(set)
    for c in conns: outof[c["a"]].add(c["node"]); into[c["b"]].add(c["node"])
    live = sorted(set(into) | set(outof))
    pts = []; own = []; frac = []
    for i in live:
        q = dens(lanes[i]["p"]); pts.append(q); own.append(np.full(len(q), i)); frac.append(np.linspace(0, 1, len(q)))
    pts = np.concatenate(pts); own = np.concatenate(own); frac = np.concatenate(frac); kd = cKDTree(pts)
    par = {}
    def f(x):
        par.setdefault(x, x)
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    box = {}
    mid = collections.defaultdict(list)
    for c in conns: mid[c["node"]].append(np.asarray(c["p"])[len(c["p"]) // 2, [0, 2]])
    for n, v in mid.items(): v = np.array(v); box[n] = (v.min(0), v.max(0))
    nm = 0
    for c in conns:
        q = dens(c["p"])
        if len(q) < 3: continue
        for js in kd.query_ball_point(q[1:-1], TH):
            for j in js:
                L = int(own[j])
                if L == c["a"] or L == c["b"] or c["node"] in into[L] or c["node"] in outof[L]: continue
                tgt = (into[L] if frac[j] < 0.5 else outof[L]) or (into[L] | outof[L])
                for n in tgt:
                    a, b = f(c["node"]), f(n)
                    if a == b: continue
                    lo = np.minimum(box[a][0], box[b][0]); hi = np.maximum(box[a][1], box[b][1])
                    if (hi - lo).max() > SPAN: continue
                    par[b] = a; box[a] = (lo, hi); nm += 1
    for c in conns: c["node"] = f(c["node"])
    log("junctions merged where a turn path crosses another junction's lane", nm)
    return T


def straighten(T, K=None, log=print):
    rebuild_topology(T, log)
    newp = smooth_corridors(T, K, log, commit=False)
    push = {} if os.environ.get('LS_NOSEP') else separation(T, newp, log, K)
    smooth_corridors(T, K, log, push=push)
    fix_movements(T, log, K)
    conn_geometry(T, log, K)
    merge_conflict_nodes(T, log)
    for k in ("_internal", "_mvs", "_old", "_cl", "_dbg"): T.pop(k, None)
    return T


def load_K(data):
    s = json.load(open(os.path.join(data, "scene.json")))["drive"]
    raw = zlib.decompress(base64.b64decode(open(os.path.join(data, "geo_drive.txt")).read().strip()))
    n = s["nx"] * s["nz"]
    return dict(K=np.frombuffer(raw[2 * n:3 * n], np.uint8).reshape(s["nz"], s["nx"]), x0=s["x0"], z0=s["z0"], step=s["step"], nx=s["nx"], nz=s["nz"])


if __name__ == "__main__":
    OUT = os.environ.get("LS_OUT", DATA)
    T = load(DATA)
    K = load_K(DATA)
    straighten(T, K)
    save(T, OUT)
    print("written", OUT)
