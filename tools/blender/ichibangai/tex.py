# 地下の材質の絵（全部、計算で描いた自作の絵）
import random, math, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
O = sys.argv[1] if len(sys.argv) > 1 else "out"; random.seed(5); rng = np.random.default_rng(5)
FONT = "/usr/share/fonts/opentype/ipafont-gothic/ipagp.ttf"; F = lambda s: ImageFont.truetype(FONT, s)
def noise(im, amt, soft=0):
    a = np.asarray(im, np.float32); n = rng.normal(0, amt, a.shape[:2]); 
    if soft: n = np.asarray(Image.fromarray(((n / amt * 32) + 128).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(soft)), np.float32) - 128; n *= amt / 6
    return Image.fromarray((a + n[..., None]).clip(0, 255).astype(np.uint8))
def save(im, n, q=86): im.save(f"{O}/{n}.jpg", quality=q); print(n, im.size, os.path.getsize(f"{O}/{n}.jpg"))
# 床: 60cm 角の石目（2.4m で 1 枚）
im = Image.new("RGB", (512, 512)); d = ImageDraw.Draw(im)
for i in range(4):
    for j in range(4): v = random.randint(-7, 7); d.rectangle([i * 128, j * 128, i * 128 + 127, j * 128 + 127], fill=(178 + v, 172 + v, 162 + v))
im = noise(noise(im, 7), 9, 6); d = ImageDraw.Draw(im)
for i in range(4): d.line([(i * 128, 0), (i * 128, 512)], fill=(138, 133, 125), width=2); d.line([(0, i * 128), (512, i * 128)], fill=(138, 133, 125), width=2)
save(im, "floor")
# 広場: 白と黒の市松の輪、うすい石に茶の斜めの帯
S = 1024; y, x = np.mgrid[0:S, 0:S]; u = (x + .5) / S * 2 - 1; v = (y + .5) / S * 2 - 1; r = np.hypot(u, v); X, Y = u * 8.4, v * 8.6; a = np.zeros((S, S, 3), np.float32); a[:] = (212, 206, 196)
g = (np.floor(X / .6) + np.floor(Y / .6)) % 2; a += (g * 6 - 3)[..., None]
for ang in (38, -38):
    t = X * math.cos(math.radians(ang)) + Y * math.sin(math.radians(ang)); b = np.abs(((t + 2.1) % 4.2) - 2.1) < .3; a[b] = (150, 122, 98)
ring = (r > .84) & (r < .955); th = np.arctan2(v, u); ck = (np.floor(th / (2 * math.pi) * 96) + np.floor((r - .84) / .0383)) % 2; a[ring & (ck > 0)] = (44, 42, 42); a[ring & (ck < 1)] = (232, 229, 222)
for q in (.84, .955): a[np.abs(r - q) < .003] = (120, 112, 104)
line = ((np.abs((X / .6) % 1) < .02) | (np.abs((Y / .6) % 1) < .02)) & ~ring; a[line] *= .88
save(noise(Image.fromarray(a.clip(0, 255).astype(np.uint8)), 4), "plaza")
# 天井の板（1.8m で 1 枚、0.9m 角）
im = Image.new("RGB", (256, 256), (240, 239, 235)); im = noise(im, 2.5); d = ImageDraw.Draw(im)
for i in (0, 128): d.line([(i, 0), (i, 256)], fill=(196, 195, 190), width=2); d.line([(0, i), (256, i)], fill=(196, 195, 190), width=2)
save(im, "ceil")
# 細い板のルーバー天井（1.2m）
im = Image.new("RGB", (256, 256), (70, 71, 73)); d = ImageDraw.Draw(im)
for i in range(12): x0 = int(i * 256 / 12); v = random.randint(-6, 6); d.rectangle([x0, 0, x0 + 14, 255], fill=(168 + v, 169 + v, 170 + v)); d.line([(x0, 0), (x0, 255)], fill=(200, 200, 201), width=2)
save(noise(im, 3), "slat")
# 壁の大きな白い板（1.8m）
im = Image.new("RGB", (512, 512), (231, 229, 223)); im = noise(im, 3); im = noise(im, 4, 10); d = ImageDraw.Draw(im); d.line([(0, 0), (0, 512)], fill=(170, 168, 162), width=3); d.line([(256, 0), (256, 512)], fill=(182, 180, 174), width=2); d.line([(0, 1), (512, 1)], fill=(182, 180, 174), width=2); save(im, "wall")
# 階段の壁のタイル（0.6m に 6 × 6）
im = Image.new("RGB", (256, 256), (168, 166, 160)); d = ImageDraw.Draw(im)
for i in range(3):
    for j in range(6): v = random.randint(-6, 6); o = 43 if j % 2 else 0; [d.rectangle([k + 1, j * 42.67 + 1, k + 83, j * 42.67 + 40], fill=(226 + v, 224 + v, 217 + v)) for k in (i * 85.33 + o - 256, i * 85.33 + o)]
save(noise(im, 2), "tile")
# 木の床（1.6m）
im = Image.new("RGB", (512, 512)); d = ImageDraw.Draw(im)
for i in range(12):
    x0 = i * 42.67; off = random.randint(0, 511); 
    for k in range(-1, 2): v = random.randint(-16, 16); d.rectangle([x0, off + k * 512 - 256, x0 + 42, off + k * 512], fill=(170 + v, 132 + v, 96 + v)); v = random.randint(-16, 16); d.rectangle([x0, off + k * 512, x0 + 42, off + k * 512 + 256], fill=(170 + v, 132 + v, 96 + v))
a = np.asarray(im, np.float32); g = np.asarray(Image.fromarray((rng.normal(128, 40, (16, 512))).clip(0, 255).astype(np.uint8)).resize((512, 512), 2), np.float32) - 128; im = Image.fromarray((a + (g * .28)[..., None]).clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
for i in range(12): d.line([(i * 42.67, 0), (i * 42.67, 512)], fill=(112, 84, 58), width=1)
save(im, "wood")
# ---------- 品物の絵（4 列 × 8 段、1 升 512 × 256 → 正面の幅約 1.7m・高さ約 1.7m） ----------
W, H = 512, 256; A = Image.new("RGB", (W * 4, H * 8), (200, 196, 190)); D0 = ImageDraw.Draw(A)
PAL = dict(mono=[(34, 34, 38), (90, 90, 94), (228, 226, 220), (150, 146, 140), (52, 60, 80)], soft=[(226, 208, 200), (236, 230, 220), (190, 176, 160), (160, 170, 180), (206, 188, 190)], earth=[(120, 92, 66), (72, 82, 62), (204, 188, 160), (54, 48, 44), (166, 126, 86)], vivid=[(206, 52, 60), (246, 204, 70), (54, 120, 190), (70, 160, 110), (240, 240, 236)],
           white=[(248, 248, 246), (230, 232, 234), (214, 222, 226), (238, 226, 216), (206, 190, 150)], leather=[(98, 60, 38), (40, 34, 32), (170, 120, 80), (206, 180, 150), (120, 34, 40)])
def bg(d, c, shelves=0, sc=None):
    d.rectangle([0, 0, W, H], fill=c); hs = H / max(1, shelves)
    for k in range(shelves): y1 = int((k + 1) * hs); d.rectangle([0, y1 - 26, W, y1 - 7], fill=tuple(int(v * .86) for v in c)); d.rectangle([0, y1 - 7, W, y1], fill=sc or tuple(int(v * .7) for v in c)); d.rectangle([0, int(k * hs), W, int(k * hs) + 9], fill=tuple(int(v * .72) for v in c))
    return hs
def cell(i, fn):
    im = Image.new("RGB", (W, H)); d = ImageDraw.Draw(im); fn(d, im); im = im.filter(ImageFilter.GaussianBlur(.6)); A.paste(im, ((i % 4) * W, (i // 4) * H))
def hang(p):
    def f(d, im):
        bg(d, (214, 210, 202)); d.rectangle([0, 18, W, 22], fill=(96, 96, 98)); x = 4
        while x < W - 6:
            w = random.randint(13, 24); c = random.choice(PAL[p]); h = random.randint(120, 205); d.polygon([(x + w * .3, 24), (x + w * .7, 24), (x + w, 40), (x + w, 24 + h), (x, 24 + h), (x, 40)], fill=c); s = tuple(int(v * .78) for v in c); d.rectangle([x + w - 5, 40, x + w, 24 + h], fill=s); d.line([(x + w * .4, 44), (x + w * .4, 20 + h)], fill=tuple(int(v * .9) for v in c), width=2); d.arc([x + w * .3, 14, x + w * .7, 26], 180, 360, fill=(90, 90, 90)); x += w + random.randint(0, 3)
        d.rectangle([0, 236, W, H], fill=(188, 182, 172))
    return f
def fold(p):
    def f(d, im):
        hs = bg(d, (222, 216, 206), 3)
        for k in range(3):
            x = 8
            while x < W - 50:
                w = random.randint(44, 56); n = random.randint(3, 6)
                for q in range(n): c = random.choice(PAL[p]); y = (k + 1) * hs - 8 - q * 9; d.rounded_rectangle([x, y - 8, x + w, y], 3, fill=c, outline=tuple(int(v * .8) for v in c))
                x += w + 10
    return f
def shoes(p):
    def f(d, im):
        hs = bg(d, (228, 224, 216), 4)
        for k in range(4):
            x = 10
            while x < W - 44:
                c = random.choice(PAL[p]); y = (k + 1) * hs - 8
                for o in (0, 9): d.polygon([(x + o, y - 24), (x + o + 9, y - 26), (x + o + 15, y - 13), (x + o + 31, y - 9), (x + o + 33, y - 3), (x + o, y - 3)], fill=c); d.rectangle([x + o, y - 3, x + o + 33, y], fill=(238, 236, 230) if random.random() < .5 else (44, 38, 34))
                x += 54
    return f
def bags(d, im):
    hs = bg(d, (232, 230, 224), 2)
    for k in range(2):
        x = 14
        while x < W - 60: c = random.choice(PAL["leather"] + PAL["soft"]); y = (k + 1) * hs - 8; w = random.randint(46, 66); h = random.randint(38, 56); d.arc([x + w * .2, y - h - 28, x + w * .8, y - h + 24], 180, 360, fill=tuple(int(v * .7) for v in c), width=4); d.rounded_rectangle([x, y - h, x + w, y], 6, fill=c); d.rectangle([x, y - h, x + w, y - h + 10], fill=tuple(int(v * .85) for v in c)); d.rectangle([x + w / 2 - 4, y - h + 6, x + w / 2 + 4, y - h + 15], fill=(214, 184, 110)); x += w + 16
def cos(p, n):
    def f(d, im):
        hs = bg(d, (246, 246, 244), n, (214, 214, 212))
        for k in range(n):
            x = 5
            while x < W - 16:
                c = random.choice(PAL[p]); w = random.randint(9, 19); h = random.randint(int(hs * .35), int(hs * .7)); y = (k + 1) * hs - 8; r = random.random()
                d.rectangle([x, y - h, x + w, y], fill=c); d.rectangle([x + w - 3, y - h, x + w, y], fill=tuple(int(v * .84) for v in c)); d.rectangle([x + w * .28, y - h - 7, x + w * .72, y - h], fill=(60, 58, 56) if r < .4 else (218, 192, 130) if r < .7 else (250, 250, 250)); d.rectangle([x + 2, y - h * .62, x + w - 4, y - h * .36], fill=(250, 250, 248) if sum(c) < 560 else (150, 140, 134)); x += w + random.randint(2, 6)
    return f
def boxes(p, n, wmin, wmax):
    def f(d, im):
        hs = bg(d, (240, 238, 232), n)
        for k in range(n):
            x = 4
            while x < W - wmin:
                c = random.choice(PAL[p]); w = random.randint(wmin, wmax); h = random.randint(int(hs * .5), int(hs * .8)); y = (k + 1) * hs - 8; d.rectangle([x, y - h, x + w, y], fill=c, outline=tuple(int(v * .75) for v in c)); d.rectangle([x + 3, y - h + 4, x + w - 3, y - h + 4 + h * .28], fill=random.choice(PAL["vivid"] + PAL["white"])); d.line([(x + 4, y - h * .3), (x + w - 5, y - h * .3)], fill=(80, 80, 84), width=2); x += w + 2
    return f
def glasses(d, im):
    n = 6; hs = bg(d, (248, 248, 247), n, (206, 210, 214))
    for k in range(n):
        for i in range(9): x = 8 + i * 56; y = (k + 1) * hs - 19; c = random.choice([(30, 30, 32), (92, 56, 34), (150, 120, 80), (70, 80, 96), (180, 150, 70)]); d.ellipse([x, y - 7, x + 18, y + 8], outline=c, width=3); d.ellipse([x + 24, y - 7, x + 42, y + 8], outline=c, width=3); d.line([(x + 18, y), (x + 24, y)], fill=c, width=3)
def acc(d, im):
    d.rectangle([0, 0, W, H], fill=(236, 230, 222))
    for i in range(8):
        for j in range(5): x, y = 32 + i * 64, 26 + j * 51; d.rounded_rectangle([x - 26, y - 21, x + 26, y + 21], 4, fill=(250, 247, 242), outline=(206, 198, 188)); c = random.choice([(212, 178, 92), (190, 192, 198), (222, 160, 140)]); (d.ellipse([x - 10, y - 10, x + 10, y + 10], outline=c, width=3) if random.random() < .5 else d.arc([x - 16, y - 24, x + 16, y + 10], 10, 170, fill=c, width=3)); d.ellipse([x - 3, y + 5, x + 3, y + 11], fill=random.choice([(236, 240, 246), (120, 170, 200), (214, 110, 120)]))
def dishes(d, im, dark):
    d.rectangle([0, 0, W, H], fill=(34, 28, 24) if dark else (250, 246, 236)); fg = (246, 236, 214) if dark else (60, 44, 34); d.text((16, 10), "おしながき" if dark else "本日のおすすめ", font=F(30), fill=fg)
    N = ["日替わり定食", "からあげ", "うどん", "季節のサラダ", "ごはんセット", "あんみつ"] if dark else ["ブレンド", "カフェラテ", "モンブラン", "サンドイッチ", "いちごのケーキ", "ミルクティー"]
    for i in range(6): x, y = 14 + (i % 3) * 166, 56 + (i // 3) * 98; d.rounded_rectangle([x, y, x + 152, y + 64], 6, fill=(86, 66, 50) if dark else (228, 218, 200)); d.ellipse([x + 38, y + 6, x + 114, y + 58], fill=(244, 242, 236)); d.ellipse([x + 50, y + 14, x + 102, y + 50], fill=random.choice([(196, 120, 60), (120, 150, 70), (226, 190, 120), (180, 60, 46), (110, 70, 44)])); d.text((x + 4, y + 67), N[i], font=F(19), fill=fg)
def flowers(d, im):
    d.rectangle([0, 0, W, H], fill=(70, 92, 62))
    for _ in range(900): x, y = random.randint(0, W), random.randint(0, H); r = random.randint(4, 11); d.ellipse([x - r, y - r, x + r, y + r], fill=random.choice([(96, 132, 78), (58, 88, 52), (214, 84, 110), (242, 206, 84), (246, 242, 236), (176, 120, 190), (236, 140, 90), (120, 156, 90)]))
def gacha(d, im):
    d.rectangle([0, 0, W, H], fill=(236, 236, 234))
    for i in range(6):
        for j in range(3):
            x, y = 4 + i * 85, 3 + j * 85; c = random.choice([(232, 70, 70), (250, 200, 50), (70, 150, 220), (90, 190, 130), (240, 130, 180)]); d.rounded_rectangle([x, y, x + 78, y + 80], 5, fill=(250, 250, 250), outline=(150, 150, 150)); d.rectangle([x + 5, y + 5, x + 73, y + 42], fill=c); d.ellipse([x + 24, y + 9, x + 54, y + 39], fill=(252, 246, 230)); d.rectangle([x + 5, y + 46, x + 73, y + 74], fill=(214, 224, 232)); d.ellipse([x + 30, y + 50, x + 48, y + 68], fill=(120, 122, 126)); [d.ellipse([x + 6 + q * 12, y + 62, x + 16 + q * 12, y + 72], fill=random.choice(PAL["vivid"])) for q in range(2)]
def game(d, im):
    d.rectangle([0, 0, W, H], fill=(26, 28, 58))
    for i in range(3): x = 6 + i * 169; c = random.choice([(236, 70, 120), (60, 190, 230), (250, 200, 60)]); d.rectangle([x, 4, x + 160, 34], fill=c); d.rectangle([x, 38, x + 160, 170], fill=(196, 214, 232)); [d.ellipse([x + random.randint(4, 130), random.randint(118, 142), 0 + x + random.randint(4, 130) + 28, 168], fill=random.choice(PAL["vivid"])) if False else d.ellipse([x + 6 + q * 21, 126 + (q % 3) * 9, x + 32 + q * 21, 152 + (q % 3) * 9], fill=random.choice(PAL["vivid"] + PAL["soft"])) for q in range(7)]; d.line([(x + 80, 40), (x + 80, 78)], fill=(120, 120, 126), width=5); d.rectangle([x, 174, x + 160, 250], fill=(236, 238, 242)); d.ellipse([x + 60, 186, x + 78, 204], fill=(230, 60, 60)); d.ellipse([x + 90, 186, x + 108, 204], fill=(60, 120, 220)); d.rectangle([x + 20, 214, x + 140, 246], fill=(50, 52, 60))
def cake(d, im):
    d.rectangle([0, 0, W, H], fill=(246, 240, 230))
    for j in range(4):
        for i in range(8): x, y = 34 + i * 63, 34 + j * 62; d.ellipse([x - 25, y - 21, x + 25, y + 21], fill=(255, 255, 253), outline=(214, 208, 198)); c = random.choice([(248, 238, 214), (120, 72, 48), (238, 160, 170), (240, 200, 110), (170, 190, 120)]); d.rounded_rectangle([x - 14, y - 11, x + 14, y + 11], 4, fill=c); d.ellipse([x - 5, y - 6, x + 5, y + 4], fill=(210, 50, 56))
def cup(d, im):
    hs = bg(d, (92, 70, 54), 3, (60, 44, 34))
    for k in range(3):
        x = 10
        while x < W - 24: y = (k + 1) * hs - 8; c = random.choice([(244, 240, 232), (62, 88, 74), (196, 150, 100), (40, 34, 32), (180, 60, 50)]); w = random.randint(18, 28); h = random.randint(20, 48); d.rectangle([x, y - h, x + w, y], fill=c); d.rectangle([x + w - 4, y - h, x + w, y], fill=tuple(int(v * .8) for v in c)); x += w + random.randint(4, 10)
def sake(d, im):
    hs = bg(d, (66, 46, 32), 3, (40, 28, 20))
    for k in range(3):
        x = 8
        while x < W - 22: y = (k + 1) * hs - 8; c = random.choice([(60, 90, 56), (96, 56, 30), (230, 228, 220), (30, 34, 50), (170, 120, 60)]); d.rectangle([x, y - 40, x + 18, y], fill=c); d.rectangle([x + 5, y - 58, x + 13, y - 40], fill=c); d.rectangle([x + 2, y - 30, x + 16, y - 10], fill=(244, 238, 222)); x += random.randint(22, 28)
def shelfw(d, im):
    hs = bg(d, (202, 180, 150), 3)
    for k in range(3):
        for i in range(4): x = 20 + i * 126 + random.randint(-8, 8); y = (k + 1) * hs - 8; r = random.random(); (d.rounded_rectangle([x, y - 34, x + 46, y], 4, fill=(230, 220, 200)), d.ellipse([x + 4, y - 60, x + 42, y - 26], fill=(90, 126, 76))) if r < .4 else [d.rectangle([x + q * 11, y - 44, x + q * 11 + 9, y], fill=random.choice(PAL["earth"] + PAL["soft"])) for q in range(5)] if r < .75 else d.ellipse([x, y - 40, x + 40, y], fill=(238, 232, 222))
def locker(d, im):
    d.rectangle([0, 0, W, H], fill=(190, 194, 198))
    for i in range(6):
        for j in range(4): x, y = 3 + i * 85, 3 + j * 63; d.rectangle([x, y, x + 80, y + 58], fill=(222, 225, 228), outline=(140, 144, 150)); d.rectangle([x + 62, y + 18, x + 74, y + 40], fill=(70, 74, 82)); d.ellipse([x + 65, y + 9, x + 71, y + 15], fill=(80, 200, 110) if random.random() < .5 else (220, 70, 60)); d.text((x + 6, y + 6), str(i * 4 + j + 1), font=F(17), fill=(60, 64, 70))
def machine(d, im):
    d.rectangle([0, 0, W, H], fill=(214, 218, 222))
    for i in range(3): x = 6 + i * 169; d.rounded_rectangle([x, 4, x + 160, 252], 6, fill=(236, 238, 240), outline=(150, 154, 160)); d.rectangle([x + 8, 10, x + 152, 40], fill=(28, 96, 176)); d.text((x + 30, 13), "きっぷ", font=F(24), fill=(255, 255, 255)); d.rectangle([x + 16, 52, x + 144, 132], fill=(26, 40, 66)); [d.rectangle([x + 22 + q * 30, 60 + r * 23, x + 46 + q * 30, 78 + r * 23], fill=(96, 170, 226)) for q in range(4) for r in range(3)]; d.rectangle([x + 20, 146, x + 76, 160], fill=(60, 64, 70)); d.rectangle([x + 96, 144, x + 140, 176], fill=(80, 84, 90)); d.rectangle([x + 34, 196, x + 126, 226], fill=(46, 50, 56))
fns = [hang("mono"), hang("soft"), hang("earth"), hang("vivid"), fold("soft"), fold("earth"), shoes("leather"), shoes("vivid"), bags, cos("white", 4), cos("soft", 4), cos("vivid", 4), boxes("soft", 4, 24, 46), boxes("earth", 3, 30, 60), boxes("vivid", 5, 20, 40), boxes("white", 5, 18, 36), glasses, acc, boxes("earth", 3, 40, 70), boxes("vivid", 4, 34, 60), lambda d, i: dishes(d, i, True), lambda d, i: dishes(d, i, False), flowers, gacha, game, cake, cup, boxes("vivid", 4, 8, 18), shelfw, sake, locker, machine]
for i, f in enumerate(fns): cell(i, f)
save(A, "goods", 84)
