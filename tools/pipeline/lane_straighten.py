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


# ---------------------------------------------------------------- 白線に合わせる（v101 の続き）
def load_paint(data):
    """画面に描く路面標示（scene.json の mat=paint のチャンク）から、道に沿った細い線（車線境界・中央線・外側線）の点と向きを取り出す。
    横断歩道・停止線は向きが道に直交するので、使う側で向きを見て除く"""
    s = json.load(open(os.path.join(data, "scene.json")))
    bufs = {}; P = []; Dd = []
    for c in s["chunks"]:
        if c.get("mat") != "paint": continue
        f = c["file"]
        if f not in bufs:
            fn = s["files"][f]["file"]; raw = open(os.path.join(data, fn), "rb").read()
            bufs[f] = zlib.decompress(base64.b64decode(raw.strip())) if fn.endswith(".txt") else zlib.decompress(raw)
        q = np.frombuffer(bufs[f], np.int16, c["count"] * 3, c["pos"]).reshape(-1, 3).astype(float) * c["scale"] + np.array(c["origin"])
        n = len(q) // 3 * 3; T_ = q[:n].reshape(-1, 3, 3)
        a = T_[:, 1] - T_[:, 0]; b = T_[:, 2] - T_[:, 0]; cc = T_[:, 2] - T_[:, 1]
        E = np.stack([a, b, cc], 1)[:, :, [0, 2]]; L = np.linalg.norm(E, axis=2)
        area = 0.5 * np.abs(a[:, 0] * b[:, 2] - a[:, 2] * b[:, 0])
        k = L.argmax(1); Lm = L[np.arange(len(T_)), k]; h = 2 * area / np.maximum(Lm, 1e-6)
        for i in np.where((h < 0.3) & (Lm > 0.8))[0]:
            e = E[i, k[i]]; p0 = T_[i, 1 if k[i] == 2 else 0][[0, 2]]; m = max(1, int(Lm[i] / 0.5)); d = e / Lm[i]
            for t in np.linspace(0, 1, m + 1): P.append(p0 + e * t); Dd.append(d)
    return np.array(P), np.array(Dd)


DBG = [float(v) for v in os.environ["LS_DBG"].split(",")] if os.environ.get("LS_DBG") else None

def align_to_paint(T, PL, log=print, K=None):
    """車の走る線（車線の中心）を、画面の白線で挟まれた車線の真ん中へ寄せる。
    v101 で車線をなめらかにした時、白線（markings.py が OSM の車線数と車道幅から別に作ったもの）を見ていなかったので、
    車列が破線の上を走る所が多かった（車の半幅 0.9m 以内に白線がある所: 元 5.4% → v101 10.2%）。
    2m おきに、左右 4.6m・前後 0.6m にある道に沿った白線を集め、隣り合う 2 本（間 1.6〜4.6m）の真ん中のうち今の位置に近いものへ寄せる。
    片側しか無く近すぎる（1.5m 未満）時は 1.65m 離す。ずらし量はなめらかにし（中央値 5 点・ガウス 8m）、2.2m までにする"""
    from scipy.ndimage import median_filter, gaussian_filter1d, maximum_filter1d
    lanes, conns = T["lanes"], T["conns"]
    P, Dd = PL; kd = cKDTree(P); prof = {}
    live = set()
    for c in conns: live.add(c["a"]); live.add(c["b"])
    nmv = 0; dsum = []
    OP = []; OD = []
    for i in live:
        p = lanes[i]["p"]
        if len(p) < 2: continue
        r_, _ = resample(p, 2.0); q_ = r_[:, [0, 2]]
        if len(q_) < 2: continue
        t_ = np.gradient(q_, axis=0); t_ /= np.maximum(np.linalg.norm(t_, axis=1), 1e-9)[:, None]; OP.append(q_); OD.append(t_)
    OP = np.concatenate(OP); OD = np.concatenate(OD); kdo = cKDTree(OP)
    LNS = {}
    for i in live:
        p = lanes[i]["p"]
        if len(p) < 2: continue
        r, rs = resample(p, 1.0)
        if len(r) < 3: continue
        q = r[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        un = np.c_[tg[:, 1], -tg[:, 0]]
        idx = np.arange(0, len(q), 2); tgt = np.full(len(idx), np.nan)
        # 反対向きの車線がどちら側（un の +/-）にあるか（5m 以内）
        oppside = {}; oppoff = {}
        for j in idx:
            js_ = kdo.query_ball_point(q[j], 5.0)
            if not js_: continue
            js_ = np.array(js_); m_o = (OD[js_] @ tg[j]) < -0.9
            if m_o.any():
                lo_ = (OP[js_[m_o]] - q[j]) @ un[j]; oppside[j] = float(np.sign(np.median(lo_)))
                lo_ = lo_[np.sign(lo_) == oppside[j]]
                if len(lo_): oppoff[j] = float(lo_[np.argmin(np.abs(lo_))])
        for kk, j in enumerate(idx):
            js = kd.query_ball_point(q[j], 4.6)
            if not js: continue
            v = P[js] - q[j]; al = np.abs(Dd[js] @ tg[j]) > 0.94; lon = np.abs(v @ tg[j]) <= 0.6
            o = np.sort((v @ un[j])[al & lon])
            if not len(o): continue
            # 0.4m 以内の点を 1 本の線にまとめる
            grp = [[o[0]]]
            for x in o[1:]:
                if x - grp[-1][-1] < 0.4: grp[-1].append(x)
                else: grp.append([x])
            ln = [float(np.mean(g_)) for g_ in grp]
            LNS.setdefault(i, {})[j] = ln
            best = None
            oo = oppoff.get(j)
            if oo is not None and abs(oo) > 1.0:
                # v104: 中央線の反対側（反対向きの車線と同じ側）に入り込んだ車線。反対向きの車線との間に線が無く、
                #   すぐ外（1.5m 以内）に線があり、その先にも線がある（=中央線で、向こうにも車線がある）時は、中央線の向こうの車線の真ん中へ移す
                so = math.copysign(1.0, oo)
                between_ = [x for x in ln if x * so > 0.3 and x * so < abs(oo) - 0.3]
                far = [x for x in ln if x * so < 0 and abs(x) < 1.5]
                if not between_ and far:
                    x = max(far, key=lambda v_: v_ * so)
                    bey = [y for y in ln if (x - y) * so >= 2.6 and (x - y) * so <= 7.5]
                    if bey:
                        y = max(bey, key=lambda v_: v_ * so)
                        m_ = (x + y) / 2 if (x - y) * so <= 4.6 else x - so * 1.65
                        if abs(m_) < 3.3: tgt[kk] = m_; continue
            for a_, b_ in zip(ln[:-1], ln[1:]):
                if oo is not None and a_ + 0.3 < oo < b_ - 0.3: continue   # 反対向きの車線が入っている区間は自分の車線ではない
                if 1.6 <= b_ - a_ <= 4.6:   # 細い道（片側 1.6〜2.5m）は中央線と外側線の真ん中
                    m_ = (a_ + b_) / 2
                    if abs(m_) < 2.0 and (best is None or abs(m_) < abs(best)): best = m_
            if best is None:
                near = [x for x in ln if abs(x) < 1.5]
                if near:
                    x = min(near, key=abs)
                    sg = math.copysign(1.0, x)
                    if abs(x) < 0.5 and j in oppside: sg = oppside[j]   # 線の真上: 反対向きの車線との間の線（中央線）とみて、反対向きの車線から離れる側へ（v104: 符号が逆で中央線の向こうへ寄せていた）
                    m_ = x - sg * 1.65
                    if abs(m_) < 1.8:
                        # v105: 片側の線だけを見て離す時は、行き先が車道（走行マップ）の上の時だけ（細い道で車線が路肩・草地へ出た）
                        if K is None or kinds_K(K, np.array([[q[j, 0] + un[j, 0] * m_, 0.0, q[j, 1] + un[j, 1] * m_]]))[0] == 1: best = m_
            if best is not None: tgt[kk] = best
            if DBG is not None and abs(q[j, 0] - DBG[0]) < 6 and abs(q[j, 1] - DBG[1]) < 6:
                log("DBG lane", i, "pt", q[j].round(1), "lines", np.round(ln, 2), "opp", oppoff.get(j), "tgt", tgt[kk])
        ok = np.isfinite(tgt)
        if ok.sum() < 2: prof[i] = (r, un, None); continue
        # 白線の無い所（交差点の近く）は、いちばん近い有効な値をそのまま使う（端の位置が接続線とそろう）
        f = np.interp(np.arange(len(idx)), np.where(ok)[0], tgt[ok])
        f = median_filter(f, 7, mode="nearest"); f = gaussian_filter1d(f, 5.0, mode="nearest")
        f = rate_limit(f, 2.0 / 12)   # v105: 2m で 1/6m（傾き 1/12）より急に横へ動かさない
        f = np.clip(f, -3.3, 3.3)
        prof[i] = (r, un, np.interp(np.arange(len(q)), idx, f))
    # 白線の無い車線は、直進でつながる前後の車線の端のずらし量を引き継ぐ（そのままだと、つなぎ目で横に跳ぶ）
    nxt = collections.defaultdict(list); prv = collections.defaultdict(list)
    for c in conns:
        if c["k"] == "s": nxt[c["a"]].append(c["b"]); prv[c["b"]].append(c["a"])
    for it in range(6):
        ch = 0
        for i, (r, un, d) in list(prof.items()):
            if d is not None: continue
            a = [prof[j][2][-1] for j in prv[i] if j in prof and prof[j][2] is not None]
            b = [prof[j][2][0] for j in nxt[i] if j in prof and prof[j][2] is not None]
            if not a and not b: continue
            va = float(np.mean(a)) if a else float(np.mean(b)); vb = float(np.mean(b)) if b else va
            prof[i] = (r, un, np.linspace(va, vb, len(r)) * 1.0); ch += 1
        if not ch: break
    # v105: まっすぐ 1 本でつながる前後の車線は、つなぎ目のずらし量をそろえる（そろえないと、つなぎ目で横に跳んで S 字になった）
    nj = 0
    for a_, bs in list(nxt.items()):
        if len(bs) != 1: continue
        b_ = bs[0]
        if len(prv.get(b_, [])) != 1 or a_ not in prof or b_ not in prof: continue
        ra, ua, da = prof[a_]; rb, ub, db = prof[b_]
        if da is None or db is None or len(da) < 2 or len(db) < 2: continue
        if np.dot(ua[-1], ub[0]) < 0.94: continue
        m_ = (da[-1] + db[0]) / 2
        na = min(len(da), 20); nb_ = min(len(db), 20)
        da = da.copy(); db = db.copy()
        da[-na:] += (m_ - da[-1]) * np.linspace(0, 1, na)
        db[:nb_] += (m_ - db[0]) * np.linspace(1, 0, nb_)
        prof[a_] = (ra, ua, da); prof[b_] = (rb, ub, db); nj += 1
    log("straight joints matched", nj)
    # v105: 前後の車線から引き継いだずらし・つなぎ目合わせで、白線の 1.0m 以内へ寄った所（元はもっと離れていた）は寄せない
    #   （v105 レビュー p20: 白線の無い短い車線が隣の車線のずらし量を受け継いで中央線の 0.6m 横を走った）
    npl = 0
    for i, (r, un, d) in list(prof.items()):
        if d is None or i not in LNS: continue
        bad = np.zeros(len(d))
        for j, ln in LNS[i].items():
            if j >= len(d) or not ln: continue
            a0 = np.abs(np.array(ln)); a1 = np.abs(np.array(ln) - d[j])
            if a1.min() < 1.0 and a1.min() < a0.min() - 0.2: bad[j] = 1
        if bad.any():
            w = np.clip(gaussian_filter1d(maximum_filter1d(bad, 9), 3.0) * 2.0 + bad, 0, 1)
            prof[i] = (r, un, d * (1 - w)); npl += 1
    log("shifts held back where they would bring a lane within 1 m of a painted line", npl)
    # 建物に入る所・隣の車線に近づきすぎる所は寄せない（元の位置へなだらかに戻す）
    #   同じ向きの隣の車線とは min(元の間隔, 2.9m)、反対向きとは min(元の間隔, 2.5m) より近づけない（v102: 二重の破線に合わせて 1.5m まで寄った所があった）
    nb = 0; ns = 0
    W = {i: np.zeros(len(r)) for i, (r, un, d) in prof.items() if d is not None and np.abs(d).max() >= 0.05}
    def cur(i):
        r, un, d = prof[i]; dd = d * (1 - W[i]) if i in W else (d if d is not None else np.zeros(len(r)))
        new = r.copy(); new[:, 0] += un[:, 0] * dd; new[:, 2] += un[:, 1] * dd
        return new
    if K is not None:
        for i in W:
            r, un, d = prof[i]; new = cur(i)
            ko = kinds_K(K, r); kn = kinds_K(K, new); bad = (kn == 9) & (ko != 9)
            if bad.any():
                W[i] = np.maximum(W[i], np.clip(gaussian_filter1d(maximum_filter1d(bad.astype(float), 15), 6.0) * 1.6, 0, 1)); nb += 1
    allp = [i for i, v in prof.items()]
    for it in range(4):
        NP = []; OP = []; DD = []; II = []; KK = []
        for i in allp:
            r, un, d = prof[i]; new = cur(i)
            NP.append(new[:, [0, 2]]); OP.append(r[:, [0, 2]]); DD.append(np.c_[-un[:, 1], un[:, 0]]); II.append(np.full(len(r), i)); KK.append(np.arange(len(r)))
        NP = np.concatenate(NP); OP = np.concatenate(OP); DD = np.concatenate(DD); II = np.concatenate(II); KK = np.concatenate(KK)
        kd2 = cKDTree(NP); pr = kd2.query_pairs(2.95, output_type="ndarray")
        if not len(pr): break
        a, b = pr[:, 0], pr[:, 1]; m = II[a] != II[b]; a, b = a[m], b[m]
        dot = (DD[a] * DD[b]).sum(1); same = dot > 0.94; opp = dot < -0.94
        def lat(X, ia, ib):
            v = X[ib] - X[ia]; return np.abs(v[:, 0] * DD[ia, 1] - v[:, 1] * DD[ia, 0]), np.abs((v * DD[ia]).sum(1))
        ln, lo = lat(NP, a, b); lo_old, _ = lat(OP, a, b)
        lim = np.where(same, np.minimum(lo_old, 2.2), np.minimum(lo_old, 2.5))   # 同じ向きは後で separate_opposing(same=True) が 2.8m まで離す
        viol = (same | opp) & (lo < 1.0) & (ln < lim - 0.05)
        if not viol.any(): break
        hitk = collections.defaultdict(set)
        for x in np.r_[a[viol], b[viol]]: hitk[int(II[x])].add(int(KK[x]))
        for i, ks in hitk.items():
            if i not in W: continue
            bad = np.zeros(len(W[i])); bad[list(ks)] = 1
            W[i] = np.maximum(W[i], np.clip(gaussian_filter1d(maximum_filter1d(bad, 15), 6.0) * 1.6 + bad, 0, 1)); ns += 1
    for i in W:
        r, un, d = prof[i]
        if DBG is not None and np.hypot(r[:, 0] - DBG[0], r[:, 2] - DBG[1]).min() < 6:
            k_ = int(np.argmin(np.hypot(r[:, 0] - DBG[0], r[:, 2] - DBG[1]))); log("DBG W lane", i, "d", round(float(d[k_]), 2), "W", round(float(W[i][k_]), 2))
        lanes[i]["p"] = cur(i); nmv += 1; dsum.append(float(np.abs(d * (1 - W[i])).mean()))
    # 白線が無く、前後から引き継ぐものも無い車線はそのまま
    log("aligned to painted lane lines", nmv, "lanes; mean shift", round(float(np.mean(dsum)) if dsum else 0, 2), "held back at buildings", nb, "spacing", ns)
    return T


def separate_opposing(T, K=None, log=print, MIN=2.4, same=False, PL=None):
    """反対向きの車線が横に MIN より近い所は、両方を外へずらす（最大 0.7m ずつ）。
    v104: 岡山駅の東の道などで上り下りの車線が 1.6m まで近づき、すれ違う車どうしが互いを「前の車」とみて動けなくなった"""
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d
    lanes, conns = T["lanes"], T["conns"]
    live = sorted(set(c["a"] for c in conns) | set(c["b"] for c in conns))
    R = {}
    for i in live:
        p = lanes[i]["p"]
        if len(p) < 2: continue
        r, _ = resample(p, 1.0)
        if len(r) < 3: continue
        q = r[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        R[i] = [r, np.c_[tg[:, 1], -tg[:, 0]], tg]
    R0 = {i: (v[0].copy(), v[1].copy()) for i, v in R.items()}
    PKD = cKDTree(PL[0]) if PL is not None else None
    nmv = 0
    for it in range(4):
        ids = list(R); NP = np.concatenate([R[i][0][:, [0, 2]] for i in ids]); TG = np.concatenate([R[i][2] for i in ids])
        Y = np.concatenate([R[i][0][:, 1] for i in ids])
        II = np.concatenate([np.full(len(R[i][0]), i) for i in ids]); KK = np.concatenate([np.arange(len(R[i][0])) for i in ids])
        kd_ = cKDTree(NP); pr = kd_.query_pairs(MIN, output_type="ndarray")
        if not len(pr): break
        a, b = pr[:, 0], pr[:, 1]
        if same:
            NL = np.array([len(R[i][0]) for i in ids]); NLL = np.concatenate([np.full(n, n) for n in NL])
            m = (II[a] != II[b]) & ((TG[a] * TG[b]).sum(1) > 0.94) & (np.abs(Y[a] - Y[b]) < 2.0)
            m &= (KK[a] > 10) & (KK[b] > 10) & (NLL[a] - KK[a] > 10) & (NLL[b] - KK[b] > 10)   # 合流・分岐する車線の端は除く
        else:
            m = (II[a] != II[b]) & ((TG[a] * TG[b]).sum(1) < -0.94) & (np.abs(Y[a] - Y[b]) < 2.0)
        a, b = a[m], b[m]
        v = NP[b] - NP[a]; lon = np.abs((v * TG[a]).sum(1)); lat = v[:, 0] * TG[a, 1] - v[:, 1] * TG[a, 0]   # + は a の un 側
        m = (lon < 1.0) & (np.abs(lat) < MIN - 0.05) & (np.abs(lat) > (0.0 if same else 0.3))
        a, b, lat = a[m], b[m], lat[m]
        if not len(a): break
        need = (MIN - np.abs(lat)) / 2
        push = {}
        if same:
            # 重なった同じ向きの車線: 区間全体の中央値で左右を決め、途中で入れ替わる（交差する）所もそろえる。
            #   反対向きの車線が片側にある時は、そちら側（中央線側）の車線は動かさず、もう 1 本を外側（路肩側）へ MIN 離す
            #   （両方を外へ広げると、2+2 車線で上り下りが互い違いになった: v104 レビュー p04）
            lo_, hi_ = np.minimum(II[a], II[b]), np.maximum(II[a], II[b])
            alo = II[a] == lo_
            sl_ = np.where(alo, lat, -lat)            # lo 車線から見た hi 車線の横位置（lo の un 側が +）
            plo = np.where(alo, a, b)
            TGl = TG[plo]; unl = np.c_[TGl[:, 1], -TGl[:, 0]]
            so_ = np.zeros(len(a)); oo_ = np.full(len(a), 9.0)
            for n, (pp, nb) in enumerate(zip(plo, kd_.query_ball_point(NP[plo], 6.0))):
                if not nb: continue
                nb = np.array(nb); mo = (TG[nb] @ TG[pp]) < -0.9
                if mo.any():
                    off_ = (NP[nb[mo]] - NP[pp]) @ unl[n]; so_[n] = np.sign(np.median(off_))
                    off_ = np.abs(off_[np.sign(off_) == so_[n]])
                    if len(off_): oo_[n] = float(off_.min())
            keys = lo_.astype(np.int64) * 10000000 + hi_
            for kv in np.unique(keys):
                mm = np.where(keys == kv)[0]; md = float(np.median(sl_[mm]))
                so = float(np.sign(np.median(so_[mm]))) if (so_[mm] != 0).any() else 0.0
                if so != 0:
                    outer = -so
                    hi_moves = md * outer > -0.3
                    for n in mm:
                        # 内側（反対向きの車線の側）の車線も、反対向きの車線まで 2.5m（2 回目からは 2.0m）残る分だけは内へ寄せてよい
                        tot = MIN - outer * sl_[n] if hi_moves else MIN + outer * sl_[n]   # 動く車線と動かない車線の、合わせた移動量
                        d_in = oo_[n] - (sl_[n] * so if not hi_moves else 0.0)
                        inner = float(np.clip(d_in - (2.5 if it == 0 else 2.0), 0.0, tot / 2))
                        if hi_moves:   # hi を外へ、lo を内へ
                            xo = b[n] if alo[n] else a[n]; xi = a[n] if alo[n] else b[n]
                        else:
                            xo = a[n] if alo[n] else b[n]; xi = b[n] if alo[n] else a[n]
                        for x, val in ((xo, outer * (tot - inner)), (xi, -outer * inner)):
                            ii, kk = int(II[x]), int(KK[x])
                            arr = push.setdefault(ii, np.zeros(len(R[ii][0])))
                            if abs(val) > abs(arr[kk]): arr[kk] = val
                else:
                    sgp = math.copysign(1.0, md) if abs(md) >= 0.3 else 1.0
                    for n in mm:
                        for x, sg_ in ((a[n], -1.0), (b[n], 1.0)):
                            s2 = sgp * (1.0 if alo[n] else -1.0) * sg_
                            arr = push.setdefault(int(II[x]), np.zeros(len(R[int(II[x])][0])))
                            val = s2 * need[n]
                            if abs(val) > abs(arr[KK[x]]): arr[KK[x]] = val
        for x, sgn in (() if same else ((a, -np.sign(lat)), (b, -np.sign(lat)))):   # a は un の逆へ、b は（反対向きなので b の un は a と逆）同じ式で外へ
            for n, (ii, kk) in enumerate(zip(II[x], KK[x])):
                arr = push.setdefault(int(ii), np.zeros(len(R[int(ii)][0])))
                val = sgn[n] * need[n]
                if abs(val) > abs(arr[kk]): arr[kk] = val
        for i, arr in push.items():
            r, un, tg = R[i]
            if same:
                # 端の 12m 以内まで離した所は、端まで同じだけ離す（端で急に戻すと段差になる。交差点の線は後で作り直す）
                nz = np.nonzero(arr)[0]
                if len(nz):
                    if nz[0] <= 12: arr[:nz[0]] = arr[nz[0]]
                    if len(arr) - 1 - nz[-1] <= 12: arr[nz[-1] + 1:] = arr[nz[-1]]
            cl = 3.0 if same else 0.7
            # v105: ずらしは前後へ傾き 1/12 でなだらかに広げてから丸める（短い区間でずらすと折れ曲がり・S 字に見えた）
            d = np.clip(gaussian_filter1d(taper(np.clip(arr, -cl, cl), 1.0 / 12), 2.0, mode="nearest"), -cl, cl)
            new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            if K is not None:
                kn_, ko_ = kinds_K(K, new), kinds_K(K, r)
                bad = ((kn_ == 9) & (ko_ != 9)) | ((kn_ != 1) & (ko_ == 1))   # 建物・車道の外へ出る所は動かさない
                if same: bad = ((kn_ == 9) & (ko_ != 9)) | ((kn_ == 2) & (ko_ != 2))   # 同じ向きの重なり: 車道マップは OSM の線の周りだけなので、建物と歩道だけ避ける
                if PL is not None:   # v105: 白線（外側線など）の 0.9m 以内へ押し出さない（2+2 車線のカーブで外側の車線が外側線の上・外へ出た: v105 レビュー p04）
                    lim_ = 0.9
                    dd_, jj_ = PKD.query(new[:, [0, 2]], k=6, distance_upper_bound=max(lim_, 1.0) + abs(cl))
                    okk = np.isfinite(dd_); jj_ = np.where(okk, jj_, 0)
                    okk &= np.abs((PL[1][jj_] * tg[:, None, :]).sum(2)) > 0.94
                    Pj = PL[0][jj_]
                    lon_ = np.abs(((Pj - new[:, None, [0, 2]]) * tg[:, None, :]).sum(2)) < 0.6
                    s_new = ((Pj - new[:, None, [0, 2]]) * un[:, None, :]).sum(2); s_old = ((Pj - r[:, None, [0, 2]]) * un[:, None, :]).sum(2)
                    hitp = okk & lon_ & ((np.abs(s_new) < lim_) & (np.abs(s_old) >= lim_) | (np.sign(s_new) != np.sign(s_old)) & (np.abs(s_old) > 0.3))
                    bad = bad | hitp.any(1)
                if bad.any():
                    d = d * (1 - np.clip(gaussian_filter1d(maximum_filter1d(bad.astype(float), 15), 6.0) * 1.6 + bad, 0, 1))
                    new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            R[i].append(new)
        # 同じ向きの隣の車線に min(元の間隔, 2.9m) より近づく所は動かさない（v104 レビュー: 2.5m → 1.7m になった所があった）
        ids2 = list(R)
        OLDP = np.concatenate([R[i][0][:, [0, 2]] for i in ids2]); NEWP = np.concatenate([(R[i][3] if len(R[i]) > 3 else R[i][0])[:, [0, 2]] for i in ids2])
        TG2 = np.concatenate([R[i][2] for i in ids2]); II2 = np.concatenate([np.full(len(R[i][0]), i) for i in ids2]); KK2 = np.concatenate([np.arange(len(R[i][0])) for i in ids2])
        pr2 = cKDTree(NEWP).query_pairs(2.95, output_type="ndarray")
        if len(pr2):
            a2, b2 = pr2[:, 0], pr2[:, 1]
            m2 = (II2[a2] != II2[b2]) & ((TG2[a2] * TG2[b2]).sum(1) > 0.94)
            a2, b2 = a2[m2], b2[m2]
            def lat2(X):
                v = X[b2] - X[a2]; return np.abs(v[:, 0] * TG2[a2, 1] - v[:, 1] * TG2[a2, 0]), np.abs((v * TG2[a2]).sum(1))
            ln2, lo2 = lat2(NEWP); lold, _ = lat2(OLDP)
            viol = (lo2 < 1.0) & (ln2 < np.minimum(lold, 2.9) - 0.05)
            if same: viol &= lold > MIN - 0.1   # 離そうとしている組そのものは除く
            hit = collections.defaultdict(set)
            for x in np.r_[a2[viol], b2[viol]]: hit[int(II2[x])].add(int(KK2[x]))
            for i, ks in hit.items():
                if len(R[i]) < 4: continue
                r, un, tg, new = R[i]
                bad = np.zeros(len(r)); bad[list(ks)] = 1
                w = np.clip(gaussian_filter1d(maximum_filter1d(bad, 15), 6.0) * 1.6 + bad, 0, 1)
                R[i][3] = r + (new - r) * (1 - w)[:, None]
        for i in list(R):
            if len(R[i]) > 3: R[i] = [R[i][3], R[i][1], R[i][2]]
        nmv += len(push)
    # v105: 4 回くり返したずらし（建物・隣の車線で止めた所を含む）の合計を、横方向に傾き 0.08 までのなだらかな形にする
    #   （止めた所の前後で 1m 以上の S 字・折れが残った: v105 レビュー p39/p02/p18）
    nsm = 0
    for i, (r, un, tg) in R.items():
        r0, un0 = R0[i]
        if len(r) != len(r0): lanes[i]["p"] = r; continue
        dl = ((r - r0)[:, [0, 2]] * un0).sum(1)
        if np.abs(dl).max() < 0.05: lanes[i]["p"] = r; continue
        d2 = rate_limit(gaussian_filter1d(dl, 2.0, mode="nearest"), 0.08)
        new = r0.copy(); new[:, 0] += un0[:, 0] * d2; new[:, 2] += un0[:, 1] * d2
        if K is not None:
            bad = (kinds_K(K, new) == 9) & (kinds_K(K, r) != 9)
            if bad.any():
                w = np.clip(maximum_filter1d(bad.astype(float), 5), 0, 1)[:, None]; new = new * (1 - w) + r * w
        if np.abs(d2 - dl).max() > 0.05: nsm += 1
        lanes[i]["p"] = new
    log("same-direction" if same else "opposing", "lanes pushed apart to", MIN, "m:", nmv, "lane updates; shift ramps eased on", nsm, "lanes")
    return T


def fix_sides(T, K=None, log=print, MIN=2.4, it_n=2, A=None):
    """v106: 1+1 車線の道で、上り下りの車線が左右逆（右側通行の向き）になっていたり、MIN より近い所は、
    2 本の真ん中の線から左側通行の側へ MIN/2 ずつに置き直す（元の OSM で 2 本が重なり、途中で左右が入れ替わって交差していた。
    separate_opposing は今の左右のまま離すので、逆のままだと逆のまま広げた）。
    すぐ横（4.5m 以内）に同じ向きの別の車線がある所（2 車線以上の道）は触らない。建物には入れない"""
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d
    lanes, conns = T["lanes"], T["conns"]
    live = sorted(set(c["a"] for c in conns) | set(c["b"] for c in conns))
    R = {}
    for i in live:
        p = lanes[i]["p"]
        if len(p) < 2: continue
        r, _ = resample(p, 1.0)
        if len(r) < 4: continue
        q = r[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        R[i] = [r, np.c_[tg[:, 1], -tg[:, 0]], tg]
    sstar = None; nfix = 0
    for it in range(it_n):
        ids = list(R); NP = np.concatenate([R[i][0][:, [0, 2]] for i in ids]); TG = np.concatenate([R[i][2] for i in ids])
        Y = np.concatenate([R[i][0][:, 1] for i in ids]); II = np.concatenate([np.full(len(R[i][0]), i) for i in ids])
        KK = np.concatenate([np.arange(len(R[i][0])) for i in ids])
        kd_ = cKDTree(NP)
        pr = kd_.query_pairs(6.0, output_type="ndarray")
        a, b = pr[:, 0], pr[:, 1]
        dt = (TG[a] * TG[b]).sum(1)
        m = (II[a] != II[b]) & (np.abs(dt) > 0.94) & (np.abs(Y[a] - Y[b]) < 2.0)
        a, b, dt = a[m], b[m], dt[m]
        v = NP[b] - NP[a]; lon = np.abs((v * TG[a]).sum(1)); lat = v[:, 0] * TG[a, 1] - v[:, 1] * TG[a, 0]
        m = lon < 1.0; a, b, dt, lat = a[m], b[m], dt[m], lat[m]
        opp = dt < 0
        if sstar is None:
            w = opp & (np.abs(lat) > 2.6) & (np.abs(lat) < 6.0)
            sstar = float(np.sign(np.median(np.sign(lat[w]))))
            log("left-hand traffic: opposing lane is on side", sstar, "of un (from", int(w.sum()), "pairs)")
        # 4.5m 以内に同じ向きの別の車線がある点（2 車線以上）
        multi = np.zeros(len(NP), bool)
        sm = (~opp) & (np.abs(lat) < 4.5); multi[a[sm]] = True; multi[b[sm]] = True
        # 反対向きで 3m 以内のいちばん近い相手
        la = lat[opp]; aa = a[opp]; bb = b[opp]
        # b から見た a の横位置: 反対向きなので un_b = -un_a、v は逆 → lat_b = lat_a
        X = np.r_[aa, bb]; L_ = np.r_[la, la]; Yo = np.r_[bb, aa]
        o = np.argsort(np.abs(L_)); X, L_, Yo = X[o], L_[o], Yo[o]
        seen = np.zeros(len(NP), bool); push = {}
        for x, l, y in zip(X, L_, Yo):
            if seen[x] or abs(l) > 3.0: continue
            seen[x] = True
            if multi[x] or multi[y]: continue
            if l * sstar >= MIN - 0.05: continue
            sh = (l - sstar * MIN) / 2   # un 方向へのずらし（相手も同じだけ反対へ）
            ii = int(II[x]); arr = push.setdefault(ii, np.full(len(R[ii][0]), np.nan)); arr[KK[x]] = sh
        if not push: break
        for i, arr in push.items():
            r, un, tg = R[i]
            ok = np.isfinite(arr)
            if ok.sum() < 3: continue
            # 相手のある区間の中の切れ目は前後から補う（0 にするとそこでこぶになった: v106 レビュー p30）
            iv = np.where(ok)[0]; d = np.zeros(len(arr)); d[iv[0]:iv[-1] + 1] = np.interp(np.arange(iv[0], iv[-1] + 1), iv, arr[iv])
            d = np.clip(gaussian_filter1d(taper(np.clip(d, -2.5, 2.5), 0.06), 4.0, mode="nearest"), -2.5, 2.5)
            d = rate_limit(d, 0.06)
            new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            if K is not None:
                kn_, ko_ = kinds_K(K, new), kinds_K(K, r)
                bad = (kn_ == 9) & (ko_ != 9)   # 建物へは入れない
                if A is not None:   # 画面の車道（アスファルト）の外へは出さない
                    an_, ao_ = kinds_K(A, new), kinds_K(A, r); bad |= (an_ == 0) & (ao_ == 1)
                if bad.any():
                    w = np.clip(gaussian_filter1d(maximum_filter1d(bad.astype(float), 9), 3.0) * 2 + bad, 0, 1)
                    d = d * (1 - w); new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            R[i][0] = new; nfix += 1
    for i, (r, un, tg) in R.items(): lanes[i]["p"] = r
    log("1+1 roads: opposing lanes put on the correct (left-hand) side", MIN, "m apart:", nfix, "lane updates")
    return T


def fix_order(T, K=None, log=print, MIN=2.8, it_n=2, A=None):
    """v106: 同じ OSM の道の 2 車線（n=2・同じ向き）が途中で左右入れ替わって交差している所・MIN より近い所は、
    2 本の真ん中の線から、車線番号の順（道全体で多い向き）に MIN/2 ずつ置き直す。建物・道の外へは出さない"""
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d
    lanes, conns = T["lanes"], T["conns"]
    live = sorted(set(c["a"] for c in conns) | set(c["b"] for c in conns))
    R = {}
    for i in live:
        e = lanes[i]; p = e["p"]
        if e.get("n") != 2 or len(p) < 2: continue
        r, _ = resample(p, 1.0)
        if len(r) < 6: continue
        q = r[:, [0, 2]]; tg = np.gradient(q, axis=0); tg /= np.maximum(np.linalg.norm(tg, axis=1), 1e-9)[:, None]
        R[i] = [r, np.c_[tg[:, 1], -tg[:, 0]], tg]
    if not R: return T
    way = {i: (lanes[i].get("fr"), lanes[i].get("to")) for i in R}
    sk = None; nfix = 0
    for it in range(it_n):
        ids = list(R); NP = np.concatenate([R[i][0][:, [0, 2]] for i in ids]); TG = np.concatenate([R[i][2] for i in ids])
        II = np.concatenate([np.full(len(R[i][0]), i) for i in ids]); KK = np.concatenate([np.arange(len(R[i][0])) for i in ids])
        pr = cKDTree(NP).query_pairs(6.0, output_type="ndarray"); a, b = pr[:, 0], pr[:, 1]
        m = np.array([II[x] != II[y] and way[II[x]] == way[II[y]] and lanes[II[x]].get("k") != lanes[II[y]].get("k") for x, y in zip(a, b)], bool) if len(a) else np.zeros(0, bool)
        a, b = a[m], b[m]
        if not len(a): break
        m = (TG[a] * TG[b]).sum(1) > 0.94; a, b = a[m], b[m]
        v = NP[b] - NP[a]; lon = np.abs((v * TG[a]).sum(1)); lat = v[:, 0] * TG[a, 1] - v[:, 1] * TG[a, 0]
        m = lon < 1.0; a, b, lat = a[m], b[m], lat[m]
        dk = np.array([np.sign(lanes[II[y]]["k"] - lanes[II[x]]["k"]) for x, y in zip(a, b)])
        if sk is None:
            w = (np.abs(lat) > 2.6) & (np.abs(lat) < 5.0)
            sk = float(np.sign(np.median(np.sign(lat[w] * dk[w]))))
            log("lane order: higher lane index is on side", sk, "of un (from", int(w.sum()), "pairs)")
        tgt = sk * dk * MIN
        need = (lat * sk * dk < MIN - 0.05) & (np.abs(lat) < 3.0)
        push = {}
        for x, y, l, t_ in zip(a[need], b[need], lat[need], tgt[need]):
            sh = (l - t_) / 2      # x を un_x へ sh、y を反対へ（同じ向きなので y の un は x と同じ → y は -sh）
            for z_, val in ((x, sh), (y, -sh)):
                ii = int(II[z_]); arr = push.setdefault(ii, np.full(len(R[ii][0]), np.nan))
                if not np.isfinite(arr[KK[z_]]) or abs(val) > abs(arr[KK[z_]]): arr[KK[z_]] = val
        if not push: break
        for i, arr in push.items():
            r, un, tg = R[i]
            ok = np.isfinite(arr)
            if ok.sum() < 3: continue
            iv = np.where(ok)[0]; d = np.zeros(len(arr)); d[iv[0]:iv[-1] + 1] = np.interp(np.arange(iv[0], iv[-1] + 1), iv, arr[iv])
            d = rate_limit(np.clip(gaussian_filter1d(taper(np.clip(d, -3.0, 3.0), 0.06), 4.0, mode="nearest"), -3.0, 3.0), 0.06)
            new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            if K is not None:
                kn_, ko_ = kinds_K(K, new), kinds_K(K, r)
                bad = ((kn_ == 9) & (ko_ != 9)) | ((kn_ == 2) & (ko_ != 2))
                if A is not None:
                    an_, ao_ = kinds_K(A, new), kinds_K(A, r); bad |= (an_ == 0) & (ao_ == 1)
                if bad.any():
                    w = np.clip(gaussian_filter1d(maximum_filter1d(bad.astype(float), 9), 3.0) * 2 + bad, 0, 1)
                    d = d * (1 - w); new = r.copy(); new[:, 0] += un[:, 0] * d; new[:, 2] += un[:, 1] * d
            R[i][0] = new; nfix += 1
    for i, (r, un, tg) in R.items(): lanes[i]["p"] = r
    log("2-lane roads: same-direction lanes put in lane order", MIN, "m apart:", nfix, "lane updates")
    return T


def taper(a, s):
    """正・負それぞれ、値を前後へ 1 点あたり s ずつ減らしながら広げる（ずらしの両端をなだらかにする）"""
    out = np.zeros(len(a))
    for sg in (1.0, -1.0):
        v = np.maximum(a * sg, 0.0)
        for k in range(1, len(v)): v[k] = max(v[k], v[k - 1] - s)
        for k in range(len(v) - 2, -1, -1): v[k] = max(v[k], v[k + 1] - s)
        out = np.where(v > np.abs(out), sg * v, out)
    return out


def rate_limit(f, s):
    """隣の点との差を s までにする（前から・後ろからの平均）"""
    g = f.copy(); h = f.copy()
    for k in range(1, len(g)): g[k] = np.clip(g[k], g[k - 1] - s, g[k - 1] + s)
    for k in range(len(h) - 2, -1, -1): h[k] = np.clip(h[k], h[k + 1] - s, h[k + 1] + s)
    return (g + h) / 2


def kinds_K(K, p):
    ix = np.floor((p[:, 0] - K["x0"]) / K["step"]).astype(int); iz = np.floor((p[:, 2] - K["z0"]) / K["step"]).astype(int)
    ok = (ix >= 0) & (iz >= 0) & (ix < K["nx"]) & (iz < K["nz"])
    kk = np.zeros(len(p), np.uint8); kk[ok] = K["K"][iz[ok], ix[ok]]
    return kk

def dewiggle(T, K=None, log=print, SIG=4.0, MAXM=0.5):
    """v105: 車線の 10m 以下の小さなこぶ・S 字（白線合わせ・離しで残ったもの）だけをならす。
    2 回がけの平滑（2g - g∘g）はカーブの形を保つので、カーブの内側へ寄ることはほとんどない。両端 6m は動かさない"""
    from scipy.ndimage import gaussian_filter1d as gf
    live = set(c["a"] for c in T["conns"]) | set(c["b"] for c in T["conns"])
    nmv = 0
    for i in live:
        p = T["lanes"][i]["p"]
        if len(p) < 2: continue
        r, _ = resample(p, 1.0)
        if len(r) < 16: continue
        q = r[:, [0, 2]]
        g1 = gf(q, SIG, axis=0, mode="nearest"); g2 = gf(g1, SIG, axis=0, mode="nearest")
        d = (2 * g1 - g2) - q
        w = np.ones(len(q)); w[:6] = np.linspace(0, 1, 6); w[-6:] = np.linspace(1, 0, 6)
        d *= w[:, None]
        m = np.linalg.norm(d, axis=1); d *= (np.minimum(m, MAXM) / np.maximum(m, 1e-9))[:, None]
        if m.max() < 0.1: continue
        new = r.copy(); new[:, 0] += d[:, 0]; new[:, 2] += d[:, 1]
        if K is not None:
            bad = (kinds_K(K, new) == 9) & (kinds_K(K, r) != 9)
            if bad.any():
                ww = np.clip(np.convolve(bad.astype(float), np.ones(7), "same"), 0, 1)[:, None]; new = new * (1 - ww) + r * ww
        T["lanes"][i]["p"] = new; nmv += 1
    log("small lane bumps / S-shapes eased on", nmv, "lanes")


def straighten(T, K=None, log=print, PL=None, A=None):
    rebuild_topology(T, log)
    newp = smooth_corridors(T, K, log, commit=False)
    push = {} if os.environ.get('LS_NOSEP') else separation(T, newp, log, K)
    smooth_corridors(T, K, log, push=push)
    if PL is not None: align_to_paint(T, PL, log, K)
    if DBG is not None and os.environ.get("LS_DBG_STOP"): sys.exit(0)
    if not os.environ.get('LS_NOSAME'): separate_opposing(T, K, log, MIN=2.8, same=True)   # （白線で止めると重なった車線が残る: v105 で試して戻した）v104: 同じ向きの2車線が重なっている所（2+2車線のカーブなど）
    if not os.environ.get('LS_NOSIDE'): fix_sides(T, K, log, A=A)
    if not os.environ.get('LS_NOORDER'): fix_order(T, K, log, A=A)
    if not os.environ.get('LS_NOOPP'): separate_opposing(T, K, log, PL=PL)
    if not os.environ.get('LS_NODW'): dewiggle(T, K, log)
    fix_movements(T, log, K)
    conn_geometry(T, log, K)
    merge_conflict_nodes(T, log)
    for k in ("_internal", "_mvs", "_old", "_cl", "_dbg"): T.pop(k, None)
    return T


def load_asphalt(data, step=1.0):
    """v106: 画面の車道（road/asphalt の三角形）を 1m 格子に塗る。走行マップ K は OSM の線の周りしか車道にしていないので、
    狭い道で車線を離す時の「道の外」の判定にはこちらを使う"""
    from PIL import Image, ImageDraw
    s = json.load(open(os.path.join(data, "scene.json"))); dr = s["drive"]
    x0, z0 = dr["x0"], dr["z0"]; nx = int(dr["nx"] * dr["step"] / step); nz = int(dr["nz"] * dr["step"] / step)
    img = Image.new("L", (nx, nz), 0); dw = ImageDraw.Draw(img); bufs = {}
    for c in s["chunks"]:
        if c.get("layer") != "road" or c.get("mat") != "asphalt": continue
        f = c["file"]
        if f not in bufs:
            fn = s["files"][f]["file"]; raw = open(os.path.join(data, fn), "rb").read()
            bufs[f] = zlib.decompress(base64.b64decode(raw.strip())) if fn.endswith(".txt") else zlib.decompress(raw)
        q = np.frombuffer(bufs[f], np.int16, c["count"] * 3, c["pos"]).reshape(-1, 3).astype(float) * c["scale"] + np.array(c["origin"])
        n = len(q) // 3 * 3; T_ = q[:n].reshape(-1, 3, 3)[:, :, [0, 2]]
        T_ = (T_ - [x0, z0]) / step
        for t in T_: dw.polygon([tuple(t[0]), tuple(t[1]), tuple(t[2])], fill=1)
    return dict(K=np.asarray(img, np.uint8), x0=x0, z0=z0, step=step, nx=nx, nz=nz)


def load_K(data):
    s = json.load(open(os.path.join(data, "scene.json")))["drive"]
    raw = zlib.decompress(base64.b64decode(open(os.path.join(data, "geo_drive.txt")).read().strip()))
    n = s["nx"] * s["nz"]
    return dict(K=np.frombuffer(raw[2 * n:3 * n], np.uint8).reshape(s["nz"], s["nx"]), x0=s["x0"], z0=s["z0"], step=s["step"], nx=s["nx"], nz=s["nz"])


if __name__ == "__main__":
    OUT = os.environ.get("LS_OUT", DATA)
    T = load(DATA)
    K = load_K(DATA)
    ASPH = None if os.environ.get('LS_NOASPH') else load_asphalt(DATA)
    PL = None if os.environ.get('LS_NOPAINT') else load_paint(DATA)
    straighten(T, K, PL=PL, A=ASPH)
    save(T, OUT)
    print("written", OUT)
