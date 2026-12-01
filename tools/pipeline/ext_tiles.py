"""v102: 再現範囲の外の在来線（data/jr_ext.json）の沿線の地形タイルを、外側の地形（data/outer.json）に足す。
  ・地図の外（遠景の 20km 四方の外）: 線路から 1.5km 以内の 2km 四方（W）。101×101 点（20m）・512px（シームレス空中写真 z15）
  ・遠景の中: 線路から 700m 以内のブロック（FF、遠景の格子にそろえた 2km 四方）。201×201 点（10m）・1024px（z16）
  ・標高は国土地理院 dem_png z14。線路の近く（トンネル・橋の外）は、レール面 − 1.0m を上限に 1:1.5 の切土で下げる（盛土はアプリの線路の土手で描く）
  ・高さは タイルごとのファイル data/outer/<key>.h（Int16, 0.1m）。目録の tiles に hf=1 で足す（既存のタイル・outer_h.bin はそのまま。縁だけ合わせる）
すでにあるタイルは作らない。何度実行しても同じ結果（v102 で足したタイルは作り直す）"""
import json, math, os, sys, numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import demz
from demz import ll, tile_xy
import outer_tiles as OT
OUT = OT.OUT; CELL = 2000.0
man = json.load(open(f"{OUT}/outer.json")); FAR = man["far"]; HOLE = man["hole"]
base = [t for t in man["tiles"] if not t.get("hf")]
A = np.fromfile(f"{OUT}/outer_h.bin", np.int16)
EX = json.load(open(f"{OUT}/jr_ext.json"))
BUF, BUF_FF, NH_W, NH_FF = 1500.0, 700.0, 101, 201

# 線路の点（2m）: x, z, y（レール面）, トンネル, 橋
P = []
for b in EX["branches"]:
    s = np.cumsum(b["s"]) / 10; x = np.cumsum(b["x"]) / 10; z = np.cumsum(b["z"]) / 10; y = np.cumsum(b["y"]) / 10
    ss = np.arange(b["rs"], s[-1], 2.0)
    X = np.interp(ss, s, x); Z = np.interp(ss, s, z); Y = np.interp(ss, s, y)
    tn = np.zeros(len(ss), bool); br = np.zeros(len(ss), bool)
    for a, c in b["tun"]: tn |= (ss >= a) & (ss <= c)
    for a, c in b["brg"]: br |= (ss >= a) & (ss <= c)
    H = np.interp(ss, s, np.array(b["half"]) / 10)
    P.append(np.c_[X, Z, Y, tn, br, H])
P = np.concatenate(P); tr_all = cKDTree(P[:, :2])
opn = P[(P[:, 3] == 0) & (P[:, 4] == 0)]; tr_open = cKDTree(opn[:, :2])
tun = P[P[:, 3] == 1]; tr_tun = cKDTree(tun[:, :2]) if len(tun) else None

def dist_box(x0, z0, x1, z1, tr, k=5):
    g = np.array([[x, z] for x in np.linspace(x0, x1, k) for z in np.linspace(z0, z1, k)]); return tr.query(g)[0].min()
inside = lambda x0, z0, x1, z1, R: x0 >= R[0] and x1 <= R[2] and z0 >= R[1] and z1 <= R[3]
have = {(t["i"], t["j"]) for t in base if t["kind"] != "FF"}; haveF = {(t["i"], t["j"]) for t in base if t["kind"] == "FF"}
tiles = []
lo = np.floor(P[:, :2].min(0) / CELL).astype(int) - 1; hi = np.floor(P[:, :2].max(0) / CELL).astype(int) + 1
for j in range(lo[1], hi[1] + 1):
    for i in range(lo[0], hi[0] + 1):
        x0, z0 = i * CELL, j * CELL
        if inside(x0, z0, x0 + CELL, z0 + CELL, FAR) or (i, j) in have: continue
        if tr_all.query([x0 + CELL / 2, z0 + CELL / 2])[0] > BUF + CELL: continue
        if dist_box(x0, z0, x0 + CELL, z0 + CELL, tr_all) < BUF: tiles.append(dict(kind="W", i=i, j=j, x0=x0, z0=z0, s=CELL, nh=NH_W, px=512, key=f"t_{i}_{j}", hf=1))
for b in range(10):
    for a in range(10):
        x0, z0 = FAR[0] + a * CELL, FAR[1] + b * CELL
        if (a, b) in haveF or inside(x0, z0, x0 + CELL, z0 + CELL, HOLE): continue
        g = np.array([[x, z] for x in np.linspace(x0, x0 + CELL, 9) for z in np.linspace(z0, z0 + CELL, 9)])
        g = g[~((g[:, 0] > HOLE[0]) & (g[:, 0] < HOLE[2]) & (g[:, 1] > HOLE[1]) & (g[:, 1] < HOLE[3]))]
        if len(g) and tr_all.query(g)[0].min() < BUF_FF: tiles.append(dict(kind="FF", i=a, j=b, x0=x0, z0=z0, s=CELL, nh=NH_FF, px=1024, key=f"f_{a}_{b}", hf=1))
print("tiles", len(tiles), {k: sum(1 for t in tiles if t["kind"] == k) for k in ("W", "FF")}, flush=True)

need = set()
for t in tiles:
    g = np.array([[t["x0"] - 100, t["z0"] - 100], [t["x0"] + t["s"] + 100, t["z0"] + t["s"] + 100]])
    la, lo_ = ll(g[:, 0], g[:, 1]); ta, tb = tile_xy(la, lo_)
    for a in range(int(ta.min()), int(ta.max()) + 1):
        for b in range(int(tb.min()), int(tb.max()) + 1): need.add((a, b))
r = demz.ensure(need, 12); print("dem tiles", len(need), "ok", sum(r.values()), flush=True)
fm, FA = OT.far_heights()

def carve(X, Z, H, step):
    """線路の近く: レール面 − 1.0m を底に、平らな幅 = 複線の半分 + 4m + 格子の間隔、外へ 1:1.5"""
    Q = np.stack([X.ravel(), Z.ravel()], 1); Hf = H.ravel().copy()
    d0, _ = tr_open.query(Q, k=1, distance_upper_bound=100.0); near = np.flatnonzero(np.isfinite(d0))
    if not len(near): return H, 0
    d, ids = tr_open.query(Q[near], k=12, distance_upper_bound=100.0); ok = np.isfinite(d); ids = np.where(ok, ids, 0)
    ceil = np.where(ok, opn[ids, 2] - 1.0 + (1 / 1.5) * np.maximum(0, d - (opn[ids, 5] + 4.0 + step)), np.inf).min(1)
    if tr_tun is not None:   # トンネルの上の山は削らない
        dt, _ = tr_tun.query(Q[near], k=1, distance_upper_bound=100.0); prot = np.isfinite(dt) & (dt < d[:, 0] - 6.0)
        ceil = np.where(prot, np.inf, ceil)
    old = Hf[near].copy(); Hf[near] = np.minimum(old, ceil)
    return Hf.reshape(H.shape), int((Hf[near] < old - 0.05).sum())

for t in tiles:
    n = t["nh"]; st = t["s"] / (n - 1)
    X, Z = np.meshgrid(t["x0"] + np.arange(n) * st, t["z0"] + np.arange(n) * st)
    h = demz.sample(X, Z); h = np.maximum(np.where(np.isnan(h), 0.0, h), -1.0)
    h, c = carve(X, Z, h, st); t["H"] = h; t["X"] = X; t["Z"] = Z
    on = (np.abs(X - FAR[0]) < 1e-6) | (np.abs(X - FAR[2]) < 1e-6) | (np.abs(Z - FAR[1]) < 1e-6) | (np.abs(Z - FAR[3]) < 1e-6)
    if t["kind"] == "FF": on = on | (np.abs(X - t["x0"]) < 1e-6) | (np.abs(X - t["x0"] - t["s"]) < 1e-6) | (np.abs(Z - t["z0"]) < 1e-6) | (np.abs(Z - t["z0"] - t["s"]) < 1e-6)
    inr = (X >= FAR[0] - 1e-6) & (X <= FAR[2] + 1e-6) & (Z >= FAR[1] - 1e-6) & (Z <= FAR[3] + 1e-6); m = on & inr
    if m.any(): t["H"] = np.where(m, OT.far_interp(fm, FA, X, Z), t["H"])

# 縁: 既存のタイル（粗い方）に合わせる・既存の細かいタイル（F, nh201）の縁は新しい方に合わせて書き換える
def baseH(t): n = t["nh"]; return A[t["k"]:t["k"] + n * n].reshape(n, n).astype(float) / 10
edge = lambda n, side: {"W": (slice(None), 0), "E": (slice(None), n - 1), "N": (0, slice(None)), "S": (n - 1, slice(None))}[side]
adjs = [("W", -1, 0, "E"), ("E", 1, 0, "W"), ("N", 0, -1, "S"), ("S", 0, 1, "N")]
allW = {(t["i"], t["j"]): t for t in base if t["kind"] in ("W", "F")}; allF = {(t["i"], t["j"]): t for t in base if t["kind"] == "FF"}
newW = {(t["i"], t["j"]): t for t in tiles if t["kind"] == "W"}; newF = {(t["i"], t["j"]): t for t in tiles if t["kind"] == "FF"}
fix = 0; Achg = False
for new, old in ((newW, allW), (newF, allF)):
    for (i, j), t in new.items():
        for side, di, dj, opp in adjs:
            u = old.get((i + di, j + dj))
            if u is None: continue
            uh = baseH(u); n = t["nh"]
            if u["nh"] <= n:   # 既存が粗い（同じ）: 新しい方を合わせる
                ev = uh[edge(u["nh"], opp)]; t["H"][edge(n, side)] = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, u["nh"]), ev); fix += 1
            else:              # 既存が細かい: 既存の縁を新しい方の補間にする
                ev = t["H"][edge(n, side)]; uh[edge(u["nh"], opp)] = np.interp(np.linspace(0, 1, u["nh"]), np.linspace(0, 1, n), ev)
                A[u["k"]:u["k"] + u["nh"] ** 2] = np.round(uh * 10).astype(np.int16).ravel(); Achg = True; fix += 1
print("edge fixes", fix, flush=True)
if Achg: A.tofile(f"{OUT}/outer_h.bin")
for t in tiles: np.round(t["H"] * 10).astype(np.int16).tofile(f"{OUT}/outer/{t['key']}.h")
OT.PX_C = 512
OT.photos(tiles)
man["tiles"] = base + [dict(k=-1, key=t["key"], kind=t["kind"], i=t["i"], j=t["j"], x0=t["x0"], z0=t["z0"], s=t["s"], nh=t["nh"], px=t["px"], hf=1) for t in tiles]
man["drop"] = [d for d in man["drop"] if not any(abs(d[0] - t["x0"]) < 1 and abs(d[1] - t["z0"]) < 1 for t in tiles)] + [[t["x0"], t["z0"], t["x0"] + t["s"], t["z0"] + t["s"]] for t in tiles if t["kind"] == "FF"]
man["note2"] = "v102: 在来線の沿線（再現範囲の外）のタイルは hf=1（高さは data/outer/<key>.h）。線路の近くは切土を推定"
json.dump(man, open(f"{OUT}/outer.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("done", len(tiles))
