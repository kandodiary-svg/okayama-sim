#!/usr/bin/env python3
"""神社の建物（ShrineKit）の絵を作る。 python3 tex.py <CC0 の素材の絵のフォルダ> <出力 data/>
   木目・漆喰・瓦の下地は 3d.freegameui.net の CC0 素材（wall-siding-woodgrain-pattern-muted-brown・rough-plaster-warm-gray・building-roof-tile-kawara-ibushi）。
   格子戸・板壁・窓・垂木・瓦の筋・銅板の継ぎ目は、ここで描いた物（実在の建物の写真ではない）。色は頂点の色と掛けるので、木の所は明るめの灰茶"""
import sys, numpy as np
from PIL import Image, ImageFilter
S, O = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(7)
L = lambda n, s: np.asarray(Image.open(f'{S}/{n}_basecolor.png').convert('RGB').resize(s, Image.LANCZOS)).astype(float) / 255
WOOD = L('wall-siding-woodgrain-pattern-muted-brown', (1024, 1024)); WOOD = WOOD / WOOD.mean((0, 1)) ; PL = L('rough-plaster-warm-gray', (512, 512)); PL = PL / PL.mean()
A = np.ones((1024, 1024, 3)); B0 = np.array([0.62, 0.46, 0.33])
def wood(h, w, vert, k=1.0, con=1.0):   # 木目。色は「頂点の色 = 木の色」と掛ける白っぽい物
    x, y = rng.integers(0, 1024 - max(h, w)), rng.integers(0, 1024 - max(h, w)); p = WOOD[y:y + (w if vert else h), x:x + (h if vert else w)]; p = p.transpose(1, 0, 2)[:h, :w] if vert else p[:h, :w]; g = p.mean(2, keepdims=True); return np.clip(0.86 + (g - 1) * 1.5 * con, 0.2, 1.1) * k * np.ones(3)
def col(h, w, c, vert=False, k=1.0, con=1.0): return wood(h, w, vert, k, con) * np.array(c)
def put(x, y, a): A[y:y + a.shape[0], x:x + a.shape[1]] = a
def shade(a, y0, y1, k): a[y0:y1] *= k
WC = [0.63, 0.50, 0.385]; DK = [0.20, 0.155, 0.12]
def frame(a, t=14, c=WC, k=0.92):
    h, w = a.shape[:2]; a[:t] = col(t, w, c, False, k); a[-t:] = col(t, w, c, False, k * .9); a[:, :t] = col(h, t, c, True, k); a[:, -t:] = col(h, t, c, True, k); a[t:t + 5, t:-t] *= .55; a[t:-t, t:t + 3] *= .7
def door():     # 格子戸 2 枚（上 2/3 は格子、下は腰板）と欄間
    h, w = 512, 256; a = np.zeros((h, w, 3)); a[:] = np.array([0.075, 0.06, 0.05]); yy = np.linspace(0, 1, h)[:, None, None]; a += 0.05 * (1 - yy) * np.array([1, .8, .55])
    y0 = 96
    for x in range(16, w, 12): a[18:y0 - 10, x:x + 4] = col(y0 - 28, 4, WC, True, .8)
    for d in range(2):
        X = 12 + d * 118; W = 114; p = np.zeros((h - y0 - 12, W, 3)); p[:] = a[y0:y0 + p.shape[0], X:X + W]; H2 = p.shape[0]; ks = int(H2 * .70)
        for x in range(8, W - 6, 11): p[:ks, x:x + 5] = col(ks, 5, WC, True, .95); p[:ks, x + 5:x + 7] *= .5
        for y in range(8, ks, 22): p[y:y + 5] = col(5, W, WC, False, 1.0); p[y + 5:y + 8] *= .55
        p[ks:] = col(H2 - ks, W, WC, True, .74); p[ks + 8:ks + 11, 12:-12] *= .55; p[ks + 11:-22, 12:15] *= .6
        for t in (slice(0, 9), slice(ks - 4, ks + 7), slice(H2 - 12, H2)): p[t] = col(p[t].shape[0], W, WC, False, 1.02)
        p[:, :8] = col(H2, 8, WC, True, 1.03); p[:, -8:] = col(H2, 8, WC, True, .95); a[y0:y0 + H2, X:X + W] = p
        a[y0 + int(H2 * .55):y0 + int(H2 * .55) + 10, X + (W - 9 if d == 0 else 3):X + (W - 3 if d == 0 else 9)] = [.55, .42, .2]
    a[y0 - 12:y0] = col(12, w, WC, False, 1.0); frame(a, 12); return a
def board():    # 横板の壁（下見板）・縦の押縁
    h, w = 512, 256; a = np.zeros((h, w, 3)); n = 12
    for i in range(n):
        y0, y1 = h * i // n, h * (i + 1) // n; a[y0:y1] = col(y1 - y0, w, WC, False, .80 + .14 * rng.random()); a[y1 - 4:y1] *= .55; a[y0:y0 + 2] *= 1.08
    for x in (84, 168): a[:, x:x + 9] = col(h, 9, WC, True, .95); a[:, x + 9:x + 12] *= .6
    frame(a, 13); return a
def plas():     # 漆喰の壁に腰板
    h, w = 512, 256; a = np.ones((h, w, 3)) * np.array([.93, .91, .86]) * (0.96 + (PL[:h, :w].mean(2, keepdims=True) - 1) * .35); y = np.linspace(0, 1, h)[:, None, None]; a *= 1 - .10 * y ** 3
    s = 356; a[s:] = 0
    for i in range(8): x0, x1 = w * i // 8, w * (i + 1) // 8; a[s:, x0:x1] = col(h - s, x1 - x0, WC, True, .66 + .12 * rng.random()); a[s:, x1 - 3:x1] *= .55
    a[s - 10:s] = col(10, w, WC, False, .9); a[s:s + 5] *= .6; frame(a, 11, k=.8); return a
def win():      # 漆喰の壁に引き違いの窓（障子の見えるガラス戸）と腰板
    a = plas(); a[96:350, 20:236] = col(254, 216, WC, False, .82); p = a[108:338, 32:224]; hh, ww = p.shape[:2]; p[:] = np.array([.60, .60, .55]) * (.85 + .25 * np.linspace(0, 1, hh)[:, None, None]); p[:70] *= .62
    for x in range(0, ww, 24): p[:, x:x + 2] = [.33, .25, .19]
    for y in range(0, hh, 38): p[y:y + 3] = [.33, .25, .19]
    p[:, ww // 2 - 5:ww // 2 + 5] = col(hh, 10, WC, True, .85); p[:, :6] = col(hh, 6, WC, True, .9); p[:, -6:] = col(hh, 6, WC, True, .9); p[:8] = [.22, .17, .13]; a[338:350, 20:236] *= 1.15; a[350:356, 20:236] *= .5; return a
def raft():     # 軒裏: 垂木（縦）と野地板。上 = 壁の側
    a = col(256, 256, WC, False, .42, .6)
    for i in range(4): x = 10 + i * 64; a[:, x:x + 26] = col(256, 26, WC, True, .92); a[:, x + 26:x + 34] *= .45; a[:, x:x + 2] *= .8
    return a
def stone(step=False):
    h = 128 if step else 256; g = rng.random((h // 2, 128)); g = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((256, h), Image.BICUBIC)).astype(float) / 255; b = rng.random((8, 8)); b = np.asarray(Image.fromarray((b * 255).astype(np.uint8)).resize((256, h), Image.BICUBIC)).astype(float) / 255
    a = (0.84 + .16 * g + .14 * (b - .5))[:, :, None] * np.array([1, .985, .95])
    if step: a[:6] *= 1.1; a[-10:] *= .62; return a
    for y in (0, 128): a[y:y + 4] *= .55
    for y, x in ((0, 40), (0, 168), (128, 100), (128, 230)): a[y:y + 128, x:x + 4] *= .55
    return a
def grille():   # 連子窓のある板壁
    a = col(256, 256, WC, True, .74); a[26:150, 24:232] = [.09, .07, .06]
    for x in range(28, 230, 15): a[26:150, x:x + 7] = col(124, 7, WC, True, .95)
    for y in (18, 84, 150): a[y:y + 9, 16:240] = col(9, 224, WC, False, 1.0)
    a[159:164] *= .55
    for y in range(176, 250, 26): a[y:y + 3] *= .6
    frame(a, 11); return a
def gable():    # 妻壁: 木連格子
    a = np.ones((256, 256, 3)) * np.array([.12, .09, .07])
    for x in range(0, 256, 16): a[:, x:x + 8] = col(256, 8, WC, True, .86)
    for y in range(4, 256, 16): a[y:y + 8] = col(8, 256, WC, False, .95); a[y + 8:y + 10] *= .6
    return a
def slat():     # 賽銭箱の上の桟
    a = np.ones((128, 256, 3)) * np.array([.05, .04, .035])
    for y in range(4, 128, 18): a[y:y + 11] = col(11, 256, WC, False, 1.05); a[y + 11:y + 13] *= .6
    return a
def deck():
    a = np.zeros((256, 256, 3))
    for i in range(8): a[:, i * 32:i * 32 + 32] = col(256, 32, WC, True, .88 + .16 * rng.random()); a[:, i * 32 + 30:i * 32 + 32] *= .5
    return a
white = np.array([1 / B0[0], 1 / B0[1], 1 / B0[2]])
put(0, 0, door()); put(256, 0, board()); put(512, 0, plas()); put(768, 0, win()); put(256, 512, stone()); put(512, 512, grille()); 
# 木の色を頂点の色で掛ける絵（柱・梁・垂木・縁・階段・妻・桟）は、木の色で割って白くする
norm = lambda a: np.clip(a / np.array(WC) * .92, 0, 1)
put(0, 512, norm(raft())); put(768, 512, norm(gable())); put(0, 768, norm(col(64, 512, WC, False, 1.0))); put(0, 832, norm(col(64, 512, WC, False, .7))); put(0, 896, np.ones((128, 512, 3))); put(512, 768, norm(slat())); put(768, 768, norm(deck())); put(512, 896, stone(True))
Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8)).save(f'{O}/shrine_tex.jpg', quality=88)
# 瓦: 2.4m 四方、丸瓦の筋 8 列 × 9 段（本瓦の並びに近い見え方）
n = 512; u = (np.arange(n) + .5) / n; X, Y = np.meshgrid(u, u); c = X * 8 % 1; r = Y * 9 % 1; ci, ri = np.floor(X * 8).astype(int), np.floor(Y * 9).astype(int)
roll = np.abs(c - .5) < .27; q = (c - .5) / .27; zr = np.sqrt(np.clip(1 - q * q, 0, 1)); f = np.where(roll, .60 + .42 * zr + .10 * -q * roll, .52 + .22 * np.abs(((c + .5) % 1) - .5) / .23 * .8)
edge = np.where(roll, r > .90, r > .93); f = np.where(edge, f * .55, f); f = np.where((r < .10), f * 1.10, f); T = rng.random((9, 8)) * .22 + .89; T2 = rng.random((9, 8)) * .16 + .92
K = L('building-roof-tile-kawara-ibushi', (n, n)).mean(2); K = K / np.asarray(Image.fromarray((K * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(24))).astype(float) * 255
a = f * np.where(roll, T[ri, ci], T2[ri, ci]) * (1 + (np.clip(K, .6, 1.4) - 1) * .45); a = np.clip(a, 0, 1)[:, :, None] * np.array([.98, 1, 1.03]); Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f'{O}/shrine_kawara.jpg', quality=88)
# 銅板・檜皮: 2.7m 四方、一文字葺き 12 段（継ぎ目は段ごとに半分ずらす）
r = Y * 12 % 1; ri = np.floor(Y * 12).astype(int); c = (X * 5 + .5 * (ri % 2)) % 1; ci = np.floor(X * 5 + .5 * (ri % 2)).astype(int) % 5; T = rng.random((12, 5)) * .10 + .90; f = .92 * T[ri, ci]; f *= np.where(r > .88, .66, 1) * np.where(r < .08, 1.07, 1) * np.where(c < .018, .78, 1)
g = np.asarray(Image.fromarray((rng.random((32, 128)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)).astype(float) / 255; a = f * (.92 + .16 * g); Image.fromarray((np.clip(a[:, :, None] * np.ones(3), 0, 1) * 255).astype(np.uint8)).save(f'{O}/shrine_copper.jpg', quality=88)
print('ok')
