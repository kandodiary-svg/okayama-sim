# 焼いた値 → lmA.jpg / lmB.jpg（R = 地下の照明、G = 空の光）
import numpy as np, sys, os
from PIL import Image, ImageFilter
D, O = sys.argv[1:3]   # D: int/ と sky/ のある所、O: gen.py の出力先
LMS = (2.0, 1.0); GAIN = [1.0, 1.0]; C = np.load(O + "/charts.npy"); SF = np.load(O + "/soft.npy")
def blur(a, r):
    if min(a.shape) <= 2 * r: return a
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * (r / 1.6) ** 2)); k /= k.sum(); p = np.pad(a, r, mode="edge"); p = sum(k[i] * p[:, i:i + a.shape[1]] for i in range(2 * r + 1)); return sum(k[i] * p[i:i + a.shape[0]] for i in range(2 * r + 1))
def med(a):
    p = np.pad(a, 1, mode="edge"); s = np.stack([p[i:i + a.shape[0], j:j + a.shape[1]] for i in range(3) for j in range(3)]); return np.median(s, 0)
_f = np.load(f"{D}/int/int_B.npz")["a"].astype(np.float32) @ np.array([.3, .59, .11], np.float32); _c = max((c for c in C if c[0] == 0), key=lambda c: c[3] * c[4]); _q = _f[_c[2]:_c[2] + _c[4], _c[1]:_c[1] + _c[3]]; GAIN[0] = float(.85 / np.median(_q[_q > .02])); print("gain", GAIN, "floor chart", _c)   # 通路の床の明るさのまん中を 0.85 に
for z, k in enumerate("BA"):
    L = []
    for m, gn in zip(("int", "sky"), GAIN):
        a = np.load(f"{D}/{m}/{m}_{k}.npz")["a"].astype(np.float32) * gn; a = a @ np.array([.3, .59, .11], np.float32)
        if m == "int": a = np.where(a > 1.1, 1.1 + (a - 1.1) * .3, a); a = .15 + a * .88   # 照明のすぐそばの強すぎる光をおさえ、地下のどこも真っ黒にならないよう底上げ（細い面も同じに）
        for (zz, x, y, w, h), soft in zip(C, SF):
            if zz != z: continue
            q = a[y + 1:y + h - 1, x + 1:x + w - 1]
            if m == "sky" and q.max() < .002: continue
            if m == "int" and soft == 2: v = np.minimum(q, .8); q = blur(blur(v, 6), 9); q = .72 + (q - .55) * .55   # 天井
            if m == "int" and soft == 1: q = .95 + (np.clip(q, 0, 1.2) - .6) * .22
            a[y + 1:y + h - 1, x + 1:x + w - 1] = q; a[y, x + 1:x + w - 1] = q[0]; a[y + h - 1, x + 1:x + w - 1] = q[-1]; a[y:y + h, x] = a[y:y + h, x + 1]; a[y:y + h, x + w - 1] = a[y:y + h, x + w - 2]
        if m == "int" and k == "B":   # 古い点字ブロックの下で暗くなった床を、両わきの明るさでならす。裏表に重ねて暗く焼けた献立の板は、店先の明るさにそろえる
            import json; J = json.load(open(O + "/patch.json"))
            for q in J["strips"]:
                q = np.array(q); x0, y0 = np.floor(q.min(0)).astype(int) - 3; x1, y1 = np.ceil(q.max(0)).astype(int) + 4; x0, y0 = max(x0, 1), max(y0, 1); w_, h_ = x1 - x0, y1 - y0; ax = 1 if w_ < h_ else 0; R_ = a[y0:y1, x0:x1]
                if ax: p0, p1 = a[y0:y1, x0 - 3:x0].mean(1), a[y0:y1, x1:x1 + 3].mean(1); t = (np.arange(w_) + .5) / w_; a[y0:y1, x0:x1] = p0[:, None] * (1 - t) + p1[:, None] * t
                else: p0, p1 = a[y0 - 3:y0, x0:x1].mean(0), a[y1:y1 + 3, x0:x1].mean(0); t = (np.arange(h_) + .5)[:, None] / h_; a[y0:y1, x0:x1] = p0 * (1 - t) + p1 * t
            for x, y, w, h in J["boards"]: x, y = int(x), int(y); a[y:y + int(np.ceil(h)) + 2, x:x + int(np.ceil(w)) + 2] = .8
        if m == "sky" and k == "B":   # 外の壁の継ぎ目から漏れた細い光と、地下の光が届かない見えない面を消す
            p = np.pad(a, 2, mode="edge"); mn = p[2:-2, 2:-2].copy()
            for i, j in ((0, 2), (4, 2), (2, 0), (2, 4), (1, 2), (3, 2), (2, 1), (2, 3)): mn = np.minimum(mn, p[i:i + a.shape[0], j:j + a.shape[1]])
            a = mn * np.clip(L[0] / .06, 0, 1)
        L.append(a); print(k, m, "mean", a.mean(), "p50", np.percentile(a[a > 1e-4], 50) if (a > 1e-4).any() else 0, "p99", np.percentile(a, 99))
    e = [np.clip(np.power(np.clip(a / s, 0, 1), 1 / 2.2) * 255 + .5, 0, 255).astype(np.uint8)[::-1] for a, s in zip(L, LMS)]; Image.fromarray(np.stack([e[0], e[1], e[0]], 2)).save(f"{O}/lm{k}.jpg", quality=88, subsampling=0); print(k, os.path.getsize(f"{O}/lm{k}.jpg"))
