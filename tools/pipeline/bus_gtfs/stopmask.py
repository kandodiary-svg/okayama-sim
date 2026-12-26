"""バス停のまわりの、実際に描いている路面と歩道の 0.2m 升を作る（stopfit.js が読む）。
python3 -I stopmask.py [リポジトリ] [作業場]   出力: 作業場/stopmask.bin（停留所ごとに N×N バイト。1 車道 2 歩道・島。足もと 0.25〜2.2m に物（電柱・信号・木の幹・柵など）がある升は +4）, stopmask.json
元: data/geo_road@*（asphalt / paving / island）と data/roadfix（路面の欠けを埋める帯・三角形）。高さが停留所から 2.6m より離れた面（高架・下の道）は除く"""
import sys, os, json, zlib, base64
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw
R = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/okayama-sim"; W = sys.argv[2] if len(sys.argv) > 2 else "/tmp/busw"
sys.path.insert(0, R + "/tools/pipeline"); import rfpack
D = R + "/data"; HALF, ST = 60.0, 0.2; N = int(HALF * 2 / ST)
sc = json.load(open(D + "/scene.json")); P = json.load(open(W + "/stoppos.json"))   # [[x, z, y], …]（stopfit.js の 1 段目が書く）
BIG = 5; BAS = {"asphalt": 1, "paving": 2, "island": 2}
want = {(int((x + a) // 800), int((z + b) // 800)) for x, z, _ in P for a in (-HALF, HALF) for b in (-HALF, HALF)}
T = defaultdict(list); buf = {}
OBS = lambda c: c["layer"] == "signal" or c["layer"] == "frn" and not c["file"].startswith("cat@") or c["layer"] == "veg" and c["mat"] == "color"
for c in sc["chunks"]:
    ob = OBS(c)
    if not ob and (c["layer"] != "road" or c["mat"] not in BAS): continue
    f = c["file"]
    if f not in buf: buf[f] = zlib.decompress(base64.b64decode(open(D + "/" + sc["files"][f]["file"]).read()))
    q = np.frombuffer(buf[f], np.int16, c["count"] * 3, c["pos"]).reshape(-1, 3) * c["scale"] + c["origin"]; T[4 if ob else BAS[c["mat"]]].append(q.reshape(-1, 3, 3).astype(np.float32))
J = rfpack.load(D); hw = J.get("hw", 1.6)
NOSTOP = "nostop" in sys.argv   # stoproad.js の前は、前に足した停留所の帯を数えない
for f, L in [*J["files"].items(), *([] if NOSTOP else J.get("stop", {}).items())]:
    h = 2.0 if f == "lcband" else hw
    for a in L:
        p = np.array(a, np.float64).reshape(-1, 3)
        if len(p) < 2: continue
        t = np.gradient(p[:, [0, 2]], axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; l = p.copy(); r = p.copy(); l[:, 0] -= t[:, 1] * h; l[:, 2] += t[:, 0] * h; r[:, 0] += t[:, 1] * h; r[:, 2] -= t[:, 0] * h
        T[1].append(np.concatenate([np.stack([l[:-1], r[:-1], r[1:]], 1), np.stack([l[:-1], r[1:], l[1:]], 1)]).astype(np.float32))
for f, a in J.get("tri", {}).items(): T[1].append(np.array(a, np.float32).reshape(-1, 3, 3))
grid = {}
for k in (1, 2, 4):
    A = np.concatenate(T[k]); lo = A.min(1); hi = A.max(1); ok = (hi[:, 0] - lo[:, 0] + hi[:, 2] - lo[:, 2]) > 1e-4; A, lo, hi = A[ok], lo[ok], hi[ok]; o = np.argsort(lo[:, 0]); grid[k] = (A[o], lo[o], hi[o], float((hi[:, 0] - lo[:, 0]).max()))
# 木の幹（data/trees.json。[x, z を 0.1m で, …, 種類（2 = 低い植え込み）]）
TR = np.array([[t[0] / 10, t[1] / 10, 0.45 if t[7] == 2 else 0.22] for L in json.load(open(D + "/trees.json"))["tiles"].values() for t in L])
out = open(W + "/stopmask.bin", "wb")
# 柳川筋の歩道は起動の時に作り直している（app.js AvenueFix）: 西 581〜586、東 614〜621
SEG = [(42, 55.5, 1, 1), (65, 133, 1, 0), (87, 133, 0, 1), (138.5, 177, 1, 1), (187.5, 327, 1, 1)]
for x, z, y in P:
    im = Image.new("L", (N, N), 0); d = ImageDraw.Draw(im); x0, z0 = x - HALF, z - HALF
    for k in (1, 2):
        A, lo, hi, w = grid[k]; a = np.searchsorted(lo[:, 0], x0 - w); b = np.searchsorted(lo[:, 0], x + HALF)
        s = np.nonzero((hi[a:b, 0] > x0) & (hi[a:b, 2] > z0) & (lo[a:b, 2] < z + HALF) & (hi[a:b, 1] > y - 2.6) & (lo[a:b, 1] < y + 2.6))[0] + a
        for t in A[s]: d.polygon([((q[0] - x0) / ST - 0.5, (q[2] - z0) / ST - 0.5) for q in t], fill=k)
    if 500 < x < 700 and -20 < z < 390:
        f = lambda a, b, c, e: [(a - x0) / ST, (b - z0) / ST, (c - x0) / ST, (e - z0) / ST]
        for a, b, w_, e_ in SEG:
            if a > z + HALF or b < z0: continue
            if w_: d.rectangle(f(581, a, 586, b), fill=2); d.rectangle(f(586, a, 590, b), fill=1)
            if e_: d.rectangle(f(614, a, 621, b), fill=2); d.rectangle(f(610, a, 614, b), fill=1)
    # 物: 足もとから 0.25〜2.2m の高さにかかる面と、木の幹
    A, lo, hi, w = grid[4]; ob = Image.new("L", (N, N), 0); d = ImageDraw.Draw(ob); a = np.searchsorted(lo[:, 0], x0 - w); b = np.searchsorted(lo[:, 0], x + HALF)
    s = np.nonzero((hi[a:b, 0] > x0) & (hi[a:b, 2] > z0) & (lo[a:b, 2] < z + HALF) & (hi[a:b, 1] > y + 0.35) & (lo[a:b, 1] < y + 2.2) & ((hi[a:b, 1] - lo[a:b, 1] > 0.3) | (hi[a:b, 1] < y + 1.6)))[0] + a
    for t in A[s]: d.line([((q[0] - x0) / ST - 0.5, (q[2] - z0) / ST - 0.5) for q in (*t, t[0])], fill=4); d.polygon([((q[0] - x0) / ST - 0.5, (q[2] - z0) / ST - 0.5) for q in t], fill=4)
    for q in TR[(abs(TR[:, 0] - x) < HALF) & (abs(TR[:, 1] - z) < HALF)]: u, v, r = (q[0] - x0) / ST - 0.5, (q[1] - z0) / ST - 0.5, q[2] / ST; d.ellipse((u - r, v - r, u + r, v + r), fill=4)
    out.write((np.asarray(im) + np.asarray(ob)).tobytes())
json.dump({"half": HALF, "st": ST, "n": N, "count": len(P)}, open(W + "/stopmask.json", "w")); print("stops", len(P))
