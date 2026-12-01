"""v102: 再現範囲の外の在来線（線路の中心線・複線/単線・高さ・橋/トンネル・駅）。
入力: OSM（Overpass: railway=rail の JR 各線・駅の点）/tmp/ext/rail.json・/tmp/ext/st.json、国土地理院 標高タイル dem_png z14（demz.py）
出力: data/jr_ext.json
  branches[]: key・名前・親の枝（共通の区間はその枝と同じ点）・10m ごとの中心線（x,z 0.1m の差分）・レール面の高さ（0.1m）・
              複線の半分の間隔（0.1m、単線 0）・トンネル/橋の区間 [s0,s1]・駅 [{name, s}]（s = 岡山からの距離 m）・描く始まり rs
岡山の近く（データの範囲）は従来の線路（jr.json）を使い、範囲の外だけをこのデータで足す（つなぎは app.js 側）"""
import json, math, sys, os, heapq, collections, re
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d, median_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import proj
import demz

SRC = os.environ.get("EXT_SRC", "/tmp/ext"); OUT = os.environ.get("OUT_DIR", os.path.join(os.path.dirname(__file__), "../../data"))
D = json.load(open(f"{SRC}/rail.json")); ST = json.load(open(f"{SRC}/st.json"))
OK_NAMES = ("山陽本線", "JR山陽本線", "JR山陽線", "JR伯備線", "JR津山線", "JR赤穂線", "JR吉備線", "JR予讃線", "予讃線", "JR宇野線", "JR本四備讃線", "本四備讃線", "JR宇野線 島田高架橋")

# ---- 線路のグラフ（OSM の節点） ----
ways = []
for e in D["elements"]:
    if e["type"] != "way" or "geometry" not in e: continue
    t = e["tags"]; nm = t.get("name", "")
    if t.get("service") in ("yard", "siding", "crossover", "spur"): continue
    if not re.search("山陽本線|山陽線|伯備|津山線|赤穂線|吉備線|予讃|宇野線|本四備讃|瀬戸大橋線", nm) or "新幹線" in nm or "電気鉄道" in nm: continue
    xy = np.array([proj(g["lat"], g["lon"]) for g in e["geometry"]])
    ways.append(dict(id=e["id"], tags=t, xy=xy, nodes=e["nodes"]))
print("ways", len(ways))
coord = {}; adj = collections.defaultdict(list)
for wi, w in enumerate(ways):
    for k, nid in enumerate(w["nodes"]): coord[nid] = w["xy"][k]
    for k in range(len(w["nodes"]) - 1):
        a, b = w["nodes"][k], w["nodes"][k + 1]; L = float(np.hypot(*(w["xy"][k + 1] - w["xy"][k])))
        adj[a].append((b, L, wi)); adj[b].append((a, L, wi))
nids = list(coord.keys()); NP = np.array([coord[n] for n in nids]); ntree = cKDTree(NP)
allpts = np.concatenate([w["xy"] for w in ways]); allway = np.concatenate([[wi] * len(w["xy"]) for wi, w in enumerate(ways)])
# 線路の点を 1m ごとに（複線の相手を探す用）
dense = []; dway = []
for wi, w in enumerate(ways):
    for k in range(len(w["xy"]) - 1):
        a, b = w["xy"][k], w["xy"][k + 1]; n = max(1, int(np.hypot(*(b - a)) / 1.0))
        for t in np.arange(n) / n: dense.append(a + (b - a) * t); dway.append(wi)
dense = np.array(dense); dway = np.array(dway); dtree = cKDTree(dense)

stations = collections.defaultdict(list)
for e in ST["elements"]:
    t = e.get("tags", {}); nm = t.get("name")
    if nm: stations[nm].append(np.array(proj(e["lat"], e["lon"])))
def st_xy(name):
    P = stations.get(name) or stations.get(name + "駅")
    if not P: raise SystemExit("station not found: " + name)
    return np.mean(P, axis=0)

def shortest(src, dst):
    dist = {src: 0.0}; prev = {}; pq = [(0.0, src)]; tx, tz = coord[dst]
    while pq:
        dd, u = heapq.heappop(pq)
        if u == dst: break
        if dd > dist.get(u, 1e18): continue
        for v, L, wi in adj[u]:
            nd = dd + L
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = u; heapq.heappush(pq, (nd, v))
    if dst not in prev: return None
    seq = [dst]
    while seq[-1] != src: seq.append(prev[seq[-1]])
    return seq[::-1]
def anchor(name, near_prev=None):
    p = st_xy(name); idx = ntree.query_ball_point(p, 120)
    if not idx: idx = [ntree.query(p)[1]]
    # 駅の点に一番近い節点（グラフにつながっているもの）
    idx.sort(key=lambda i: np.hypot(*(NP[i] - p)))
    return nids[idx[0]]
def anchors(name, r=300):
    p = st_xy(name); idx = ntree.query_ball_point(p, r)
    if not idx: idx = [ntree.query(p)[1]]
    idx.sort(key=lambda i: np.hypot(*(NP[i] - p))); return [nids[i] for i in idx]
def dij(src, targets):
    T = set(targets); dist = {src: 0.0}; prev = {}; pq = [(0.0, src)]
    while pq:
        dd, u = heapq.heappop(pq)
        if u in T and u != src: break
        if dd > dist.get(u, 1e18): continue
        if dd > 120000: return None
        for v, L, wi in adj[u]:
            nd = dd + L
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = u; heapq.heappush(pq, (nd, v))
    else: return None
    seq = [u]
    while seq[-1] != src: seq.append(prev[seq[-1]])
    return seq[::-1]
def chain(names, start=None):
    best = None
    for s0 in ([start] if start else anchors(names[0], 200)[:30]):
        cur = s0; pts = [coord[s0]]; ok = True
        for b in names[1:]:
            s = dij(cur, anchors(b, 200))
            if not s: ok = False; break
            pts += [coord[n] for n in s[1:]]; cur = s[-1]
        if ok:
            P = np.array(pts); L = np.hypot(*np.diff(P, axis=0).T).sum()
            if best is None or L < best[1]: best = (P, L, s0)
            break
    if best is None: raise SystemExit("no chain " + "→".join(names))
    return best[0]
def resample(P, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    keep = np.r_[True, np.diff(d) > 1e-6]; P = P[keep]; d = d[keep]
    s = np.arange(0, d[-1], step); return np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], s

# ---- 枝（岡山から。親の枝と同じ駅までは親と同じ点） ----
B = {
 "sw": dict(name="山陽本線（倉敷・福山方面）", parent=None, st=["岡山", "北長瀬", "庭瀬", "中庄", "倉敷", "西阿知", "新倉敷", "金光", "鴨方", "里庄", "笠岡", "大門", "東福山", "福山"]),
 "hb": dict(name="伯備線（総社・新見方面）", parent="sw", st=["倉敷", "清音", "総社", "豪渓", "日羽", "美袋", "備中広瀬", "備中高梁", "木野山", "備中川面", "方谷", "井倉", "石蟹", "新見"]),
 "se": dict(name="山陽本線（和気・姫路方面）", parent=None, st=["岡山", "西川原", "高島", "東岡山", "上道", "瀬戸", "万富", "熊山", "和気", "吉永", "三石", "上郡", "有年", "相生", "竜野", "網干", "はりま勝原", "英賀保", "姫路"]),
 "ak": dict(name="赤穂線（西大寺・播州赤穂方面）", parent="se", st=["東岡山", "大多羅", "西大寺", "大富", "邑久", "長船", "香登", "伊部", "備前片上", "西片上", "伊里", "日生", "寒河", "天和", "備前福河", "播州赤穂"]),
 "un": dict(name="宇野線（茶屋町・宇野方面）", parent=None, st=["岡山", "大元", "備前西市", "妹尾", "備中箕島", "早島", "久々原", "茶屋町", "彦崎", "備前片岡", "迫川", "常山", "八浜", "備前田井", "宇野"]),
 "sb": dict(name="瀬戸大橋線（児島・坂出・高松方面）", parent="un", st=["茶屋町", "植松", "木見", "上の町", "児島", "坂出", "八十場", "鴨川", "讃岐府中", "国分", "端岡", "鬼無", "香西", "高松"]),
 "ut": dict(name="瀬戸大橋線（宇多津方面）", parent="sb", st=["児島", "宇多津"]),
 "kb": dict(name="桃太郎線（吉備線）", parent=None, st=["岡山", "備前三門", "大安寺", "備前一宮", "吉備津", "備中高松", "足守", "服部", "東総社", "総社"]),
 "ts": dict(name="津山線", parent=None, st=["岡山", "法界院", "備前原", "玉柏", "牧山", "野々口", "金川", "建部", "福渡", "神目", "弓削", "誕生寺", "小原", "亀甲", "佐良山", "津山口", "津山"]),
}
STEP = 10.0
raw = {}
for k, b in B.items():
    if b["parent"] is None: raw[k] = chain(b["st"]); continue
    par = raw[b["parent"]]; j = b["st"][0]; pj = st_xy(j)
    i = int(np.argmin(np.hypot(*(par - pj).T)))
    own = chain(b["st"]); raw[k] = np.r_[par[:i + 1], own[np.argmin(np.hypot(*(own - par[i]).T)) + 1:]]

def mate_half(Q, own_ways_xy):
    """中心線 Q（2m ごと）の各点で、左右 2.6〜6m に別の線路があるか。戻り値: 右に相手がいれば + 間隔、左なら −（m）"""
    n = len(Q); tg = np.gradient(Q, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-9; rt = np.c_[-tg[:, 1], tg[:, 0]]   # 右（x=東, z=南 の右手系で進行方向の右）
    out = np.zeros(n)
    for i in range(n):
        best = 0.0
        for j in dtree.query_ball_point(Q[i], 6.2):
            v = dense[j] - Q[i]; along = abs(v @ tg[i]); lat = v @ rt[i]
            if along < 1.5 and 2.4 < abs(lat) < 6.2 and (best == 0 or abs(lat) < abs(best)): best = lat
        out[i] = best
    return out

res = {}
for k, b in B.items():
    P = raw[k]
    Q, s = resample(P, 2.0)
    Q = np.c_[gaussian_filter1d(Q[:, 0], 4, mode="nearest"), gaussian_filter1d(Q[:, 1], 4, mode="nearest")]
    mh = mate_half(Q, None)
    side = median_filter(np.sign(mh), 61, mode="nearest"); sp = median_filter(np.abs(mh), 61, mode="nearest")
    off = side * sp / 2                                  # 中心線を 2 本の真ん中へ
    off = gaussian_filter1d(off, 25, mode="nearest")
    tg = np.gradient(Q, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-9; rt = np.c_[-tg[:, 1], tg[:, 0]]
    M = Q + rt * off[:, None]
    half = gaussian_filter1d(np.where(np.abs(side) > 0, np.clip(sp / 2, 1.8, 2.3), 0.0), 20, mode="nearest")
    half = np.where(half > 0.9, np.clip(half, 1.8, 2.3), 0.0)
    M, s = resample(M, 2.0); half = np.interp(s, np.arange(len(half)) * 2.0, half)[:len(s)]
    # 橋・トンネル: 中心線の各点に一番近い OSM の線路の tags
    _, ii = dtree.query(M); wt = [ways[w]["tags"] for w in dway[ii]]
    tun = np.array([1 if t.get("tunnel") not in (None, "no") else 0 for t in wt]); brg = np.array([1 if t.get("bridge") not in (None, "no") else 0 for t in wt])
    tun = median_filter(tun, 5); brg = median_filter(brg, 5)
    el = np.array([0 if t.get("electrified") in ("no",) else 1 for t in wt])
    res[k] = dict(M=M, s=s, half=half, tun=tun, brg=brg, el=el)
    print(k, "len", round(s[-1]), "double %", round(100 * float((half > 0).mean())), "tun", int(tun.sum()) * 2, "m bridge", int(brg.sum()) * 2, "m")

# ---- 高さ ----
need = set()
for k, r in res.items(): need |= demz.need_tiles(r["M"][:, 0], r["M"][:, 1])
print("dem tiles", len(need)); ok = demz.ensure(need, 12); print("dem ok", sum(ok.values()))
def runs(f):
    out = []; i = 0; n = len(f)
    while i < n:
        if f[i]:
            j = i
            while j + 1 < n and f[j + 1]: j += 1
            out.append([i, j]); i = j + 1
        else: i += 1
    return out
for k, r in res.items():
    M = r["M"]; g = demz.sample(M[:, 0], M[:, 1])
    g = np.where(np.isnan(g), np.nanmedian(g), g)
    # 線路の横 ±12m の低い方（土手の上の線路は DEM の中心の値が高め・切通しは低め。中心の値と横の最低の中間）
    tg = np.gradient(M, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-9; rt = np.c_[-tg[:, 1], tg[:, 0]]
    y = g.copy() + 0.8
    for a, b2 in runs(r["tun"]):                             # トンネル: 坑口の間を直線
        a0, b0 = max(0, a - 3), min(len(y) - 1, b2 + 3); y[a0:b0 + 1] = np.linspace(y[a0], y[b0], b0 - a0 + 1)
    for a, b2 in runs(r["brg"]):                             # 橋: 両端の間を直線（下の川・谷に沈まない）
        a0, b0 = max(0, a - 4), min(len(y) - 1, b2 + 4); lin = np.linspace(y[a0], y[b0], b0 - a0 + 1); y[a0:b0 + 1] = np.maximum(lin, y[a0:b0 + 1] * 0 + lin)
    y = gaussian_filter1d(y, 40, mode="nearest")             # 勾配をならす（標準偏差 80m）
    # 勾配の上限 25‰
    for it in range(3):
        for i in range(1, len(y)): y[i] = min(max(y[i], y[i - 1] - 0.05), y[i - 1] + 0.05)
        for i in range(len(y) - 2, -1, -1): y[i] = min(max(y[i], y[i + 1] - 0.05), y[i + 1] + 0.05)
    r["y"] = y; r["g"] = g
    print(k, "y", round(float(y.min()), 1), round(float(y.max()), 1), "max |y-g| (open)", round(float(np.max(np.abs((y - g)[(r["tun"] == 0) & (r["brg"] == 0)]))), 1))

# ---- 駅 ----
for k, r in res.items():
    M = r["M"]; sts = []
    for nm in B[k]["st"]:
        p = st_xy(nm); i = int(np.argmin(np.hypot(*(M - p).T)))
        sts.append(dict(name=nm, s=round(float(r["s"][i]), 1)))
    r["sts"] = sts
# ホームの長さ・単線の駅の行き違いの線路・ホームの所は線路を平らに
BIG = {"倉敷", "福山", "姫路", "高松", "新見", "備中高梁", "相生", "播州赤穂", "宇野", "児島", "坂出", "総社", "津山", "宇多津", "茶屋町", "和気", "笠岡", "西大寺", "日生", "網干", "上郡", "金川", "福渡"}
def plat_len(k, nm):
    if nm in BIG: return 220.0 if k in ("sw", "se", "hb", "sb", "ut") else 140.0
    return 170.0 if k in ("sw", "se", "hb", "sb", "ut") else 100.0
for k, r in res.items():
    s = r["s"]; half = r["half"].copy(); y = r["y"].copy(); ext = np.zeros(len(s))
    for q in r["sts"]:
        if q["name"] == "岡山": continue
        L = plat_len(k, q["name"]); q["plat"] = L; c = q["s"]
        w = np.clip(1 - (np.abs(s - c) - (L / 2 + 40)) / 80, 0, 1); w = w * w * (3 - 2 * w)
        half = np.maximum(half, 1.95 * w)                                   # 単線でも駅は 2 本（行き違い）
        m = np.abs(s - c) <= L / 2 + 10; ym = float(np.mean(y[m])) if m.any() else float(np.interp(c, s, y))
        wy = np.clip(1 - (np.abs(s - c) - (L / 2 + 10)) / 120, 0, 1); wy = wy * wy * (3 - 2 * wy)
        y = y + (ym - y) * wy
    r["half"] = half; r["y"] = y
# 描く始まり: 親の枝から 3m 以上離れた所の 40m 手前
for k, b in B.items():
    r = res[k]; r["rs"] = 0.0
    if b["parent"]:
        P = res[b["parent"]]["M"]; tr = cKDTree(P); d, _ = tr.query(r["M"]); i = int(np.argmax(d > 3.0)); r["rs"] = float(max(0, r["s"][i] - 40))
        r["ps"] = float(r["s"][i])

# 駅の一覧: 親の枝の駅（分かれる所より前）＋ 自分の駅（own = この枝がホームを作る）
for k, b in B.items():
    r = res[k]
    if not b["parent"]:
        for q in r["sts"]: q["own"] = 1
        continue
    pr = res[b["parent"]]; ps = r["ps"]
    mine = [dict(q, own=1) for q in r["sts"] if q["s"] >= ps - 20]
    names = {q["name"] for q in mine}
    r["sts"] = [dict(q, own=0) for q in pr["sts"] if q["s"] < ps - 20 and q["name"] not in names] + mine
def enc(v, q):   # 0.1m 単位の差分
    a = np.round(np.asarray(v) / q).astype(int); return np.r_[a[:1], np.diff(a)].tolist()
out = dict(note="v102: 再現範囲の外の在来線。線形・駅: OpenStreetMap (ODbL)、高さ: 国土地理院 標高タイル（線路の高さは推定・ならし）。複線の間隔・駅のホームは簡略", step=STEP, branches=[])
for k, b in B.items():
    r = res[k]; idx = np.arange(0, len(r["s"]), int(STEP / 2))
    if idx[-1] != len(r["s"]) - 1: idx = np.r_[idx, len(r["s"]) - 1]
    M = r["M"][idx]; s = r["s"][idx]
    out["branches"].append(dict(key=k, name=b["name"], parent=b["parent"], rs=round(r["rs"], 1), ps=round(r.get("ps", 0.0), 1), L=round(float(s[-1]), 1),
        s=enc(s, 0.1), x=enc(M[:, 0], 0.1), z=enc(M[:, 1], 0.1), y=enc(r["y"][idx], 0.1), g=enc(r["g"][idx], 0.1), half=[int(round(v * 10)) for v in r["half"][idx]],
        tun=[[float(r["s"][a]), float(r["s"][c])] for a, c in runs(r["tun"])], brg=[[float(r["s"][a]), float(r["s"][c])] for a, c in runs(r["brg"])],
        el=int(r["el"].mean() > 0.5), stations=r["sts"]))
json.dump(out, open(f"{OUT}/jr_ext.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("wrote", os.path.getsize(f"{OUT}/jr_ext.json"))
import pickle; pickle.dump(res, open(f"{SRC}/ext_res.pkl", "wb"))
