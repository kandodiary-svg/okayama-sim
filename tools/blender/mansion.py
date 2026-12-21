# 生活モードのマンションの共用部（v287）。エントランス（風除室・オートロック・郵便受け・宅配ボックス・ロビー・エレベーター）と、
# 住む階の廊下（外廊下 / 内廊下）を Blender で作り、光と影を焼き込んで GLB にする。エレベーターのかごの中も、扉の奥に作っておく
# （ゲーム側でエレベーターの扉を開け閉めして、かごに乗ったまま場所を入れかえる）。
# 使い方: python3 tools/blender/mansion.py [lobby_s|lobby_l|corr_s|corr_l] OUT.glb [preview.png] [samples]
#   _s: ふつうのマンション（鉄筋 10〜12 階、外廊下）  _l: 新しいマンション・タワー（ホテルのような内廊下・ラウンジ）
# 座標（ゲーム側と同じ）: x 右、y 上、z は入口から奥へ負。エントランスは z = 0 が道路側のガラス。廊下は z = 0 が自分の部屋の扉の面で、+z が廊下
import os, sys, math, random
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("lobby_s", "lobby_l", "corr_s", "corr_l") else "lobby_s"
if len(sys.argv) > 1 and sys.argv[1] == VAR: sys.argv.pop(1)
LUX = VAR.endswith("_l"); LOBBY = VAR.startswith("lobby")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
import bpy
from PIL import Image, ImageDraw
import cg_lib as C
from cg_lib import placed
pi = math.pi
random.seed(11 if LUX else 3)
sc = bpy.context.scene
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.06
C.init(); C.col("cg")
def G(x, z, y=0.0): return (x, -z, y)

# ---------- 絵 ----------
def noise_tex(name, base, amp=8, n=6000, S=256, seed=1):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(n): x, y = rnd.randrange(S), rnd.randrange(S); v = rnd.randint(-amp, amp); d.point((x, y), fill=tuple(max(0, min(255, c + v)) for c in base))
    im.save(p); return p
def tile_tex(name, base, joint, nx, ny, S=512, amp=10, vein=0, seed=2):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(nx):
        for j in range(ny):
            c = rnd.randint(-amp, amp); d.rectangle([i * S // nx, j * S // ny, (i + 1) * S // nx - 1, (j + 1) * S // ny - 1], fill=tuple(max(0, min(255, v + c)) for v in base))
    for k in range(vein):
        x, y = rnd.randrange(S), rnd.randrange(S); pts = [(x, y)]
        for q in range(8): x += rnd.randint(-30, 30); y += rnd.randint(4, 40); pts.append((x, y))
        d.line(pts, fill=tuple(max(0, v - 30) for v in base), width=1)
    for i in range(nx + 1): d.line([(i * S // nx, 0), (i * S // nx, S)], fill=joint, width=2)
    for j in range(ny + 1): d.line([(0, j * S // ny), (S, j * S // ny)], fill=joint, width=2)
    im.save(p); return p
def wood_tex(name, base, seed=3, S=512):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(8):
        c = rnd.randint(-12, 12); x0 = i * S // 8; d.rectangle([x0, 0, x0 + S // 8 - 1, S], fill=tuple(max(0, v + c) for v in base))
        for k in range(26): x = x0 + rnd.randint(1, S // 8 - 2); d.line([(x, 0), (x + rnd.randint(-3, 3), S)], fill=tuple(max(0, v + c - 16) for v in base))
        d.line([(x0, 0), (x0, S)], fill=tuple(max(0, v - 45) for v in base), width=2)
    im.save(p); return p
def carpet_tex(name, base, seed=4, S=256):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(14000): x, y = rnd.randrange(S), rnd.randrange(S); v = rnd.randint(-14, 14); d.point((x, y), fill=tuple(max(0, min(255, c + v)) for c in base))
    for k in range(0, S, 32): d.rectangle([k + 2, 2, k + 28, S - 3], outline=tuple(max(0, c - 10) for c in base))
    im.save(p); return p
def text_tex(key, w, h, lines, bg, fg, px=40, frame=None):
    p = os.path.join(TEX, "t_" + key + ".png"); im = Image.new("RGB", (w, h), bg); d = ImageDraw.Draw(im)
    if frame: d.rectangle([4, 4, w - 5, h - 5], outline=frame, width=6)
    tot = sum(int(px * (s or 1)) + 10 for _, s in lines); y = (h - tot) // 2
    for t, s in lines:
        f = font(int(px * (s or 1))); tw = d.textlength(t, font=f); d.text(((w - tw) / 2, y), t, font=f, fill=fg); y += int(px * (s or 1)) + 10
    im.save(p); return p
def mailbox_tex(key, cols, rows, base, start):
    S = 128; p = os.path.join(TEX, "mb_" + key + ".png"); im = Image.new("RGB", (S * cols, S * rows), base); d = ImageDraw.Draw(im)
    for i in range(cols):
        for j in range(rows):
            x, y = i * S, j * S; d.rectangle([x + 3, y + 3, x + S - 4, y + S - 4], outline=(70, 70, 72), width=3)
            d.rectangle([x + 18, y + 18, x + S - 18, y + 30], fill=(40, 40, 42))   # 投入口
            d.rectangle([x + 40, y + 56, x + 88, y + 74], fill=(245, 245, 240), outline=(90, 90, 90))   # 名札
            d.text((x + 46, y + 56), str((start + j) * 100 + i + 1), font=font(16), fill=(30, 30, 30))
            d.ellipse([x + 54, y + 86, x + 74, y + 106], fill=(60, 60, 62), outline=(150, 150, 150), width=2)   # ダイヤル錠
    im.save(p); return p
def dbox_tex(key):
    p = os.path.join(TEX, "db_" + key + ".png"); W, H = 512, 768; im = Image.new("RGB", (W, H), (200, 202, 204)); d = ImageDraw.Draw(im)
    rows = [(0, 150, 2), (150, 330, 2), (330, 560, 1), (560, 768, 2)]
    for y0, y1, n in rows:
        for i in range(n):
            x0 = i * W // n; d.rectangle([x0 + 4, y0 + 4, x0 + W // n - 5, y1 - 5], outline=(110, 112, 115), width=4)
            d.rectangle([x0 + W // n - 46, (y0 + y1) // 2 - 22, x0 + W // n - 22, (y0 + y1) // 2 + 22], fill=(60, 62, 66))
            d.ellipse([x0 + 18, y0 + 16, x0 + 34, y0 + 32], fill=(80, 200, 90))
    im.save(p); return p
def lockpanel_tex():
    p = os.path.join(TEX, "lockpanel.png"); W, H = 256, 512; im = Image.new("RGB", (W, H), (190, 192, 195)); d = ImageDraw.Draw(im)
    d.rectangle([28, 30, 228, 160], fill=(20, 40, 60)); d.text((46, 62), "部屋番号を", font=font(26), fill=(200, 230, 255)); d.text((46, 98), "押してください", font=font(24), fill=(200, 230, 255))
    keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"]
    for k, t in enumerate(keys):
        x, y = 44 + (k % 3) * 60, 190 + (k // 3) * 56; d.rounded_rectangle([x, y, x + 48, y + 44], 8, fill=(235, 235, 232), outline=(120, 120, 120)); d.text((x + 17, y + 8), t, font=font(26), fill=(30, 30, 30))
    d.rounded_rectangle([44, 420, 212, 470], 10, fill=(60, 62, 66)); d.text((70, 430), "鍵をかざす", font=font(22), fill=(240, 240, 240))
    d.ellipse([110, 476, 146, 500], fill=(90, 90, 95))   # 呼び出しのマイク
    im.save(p); return p
def evpanel_tex(key, top):
    p = os.path.join(TEX, "evp_" + key + ".png"); W, H = 192, 640; im = Image.new("RGB", (W, H), (176, 178, 181)); d = ImageDraw.Draw(im)
    fl = list(range(1, top + 1)); cols = 2 if top <= 14 else 3; n = len(fl); rows = (n + cols - 1) // cols; bh = min(42, (H - 150) // rows)
    for i, f in enumerate(fl):
        c, r = i % cols, rows - 1 - i // cols; x = 22 + c * (W - 30) // cols; y = 30 + r * bh
        d.ellipse([x, y, x + bh - 8, y + bh - 8], fill=(235, 235, 230), outline=(110, 110, 110), width=2); f2 = font(max(12, bh // 2 - 2)); t = str(f); tw = d.textlength(t, font=f2); d.text((x + (bh - 8 - tw) / 2, y + bh // 6), t, font=f2, fill=(30, 30, 30))
    y = H - 110; d.rounded_rectangle([24, y, 92, y + 40], 6, fill=(235, 235, 230)); d.text((34, y + 6), "◀▶", font=font(24), fill=(20, 20, 20))
    d.rounded_rectangle([100, y, 168, y + 40], 6, fill=(235, 235, 230)); d.text((110, y + 6), "▶◀", font=font(24), fill=(20, 20, 20))
    d.rounded_rectangle([24, y + 52, 168, y + 92], 6, fill=(240, 200, 40)); d.text((50, y + 58), "非常呼出", font=font(24), fill=(20, 20, 20))
    im.save(p); return p
def board_tex(key):
    p = os.path.join(TEX, "board_" + key + ".png"); W, H = 768, 512; im = Image.new("RGB", (W, H), (190, 160, 120)); d = ImageDraw.Draw(im)
    for k in range(4000): x, y = random.randrange(W), random.randrange(H); d.point((x, y), fill=(170 + random.randint(-12, 12), 140 + random.randint(-12, 12), 100))
    d.rectangle([0, 0, W - 1, H - 1], outline=(120, 120, 124), width=14)
    posts = [("ごみの出し方", "燃やせるごみ 月・木 8:30 まで", (255, 255, 255)), ("消防設備点検のお知らせ", "1 月 18 日（月）10:00〜", (255, 248, 220)),
             ("管理事務室より", "自転車は駐輪場へ", (235, 245, 255)), ("共用部の清掃", "毎週 火・金", (240, 255, 240)), ("騒音にご注意ください", "夜 10 時以降はお静かに", (255, 235, 235))]
    pos = [(30, 30, 330, 230), (360, 26, 740, 200), (30, 260, 280, 480), (300, 230, 520, 470), (540, 220, 740, 480)]
    for (t, s, bg), (x0, y0, x1, y1) in zip(posts, pos):
        d.rectangle([x0, y0, x1, y1], fill=bg, outline=(150, 150, 150)); d.text((x0 + 14, y0 + 16), t, font=font(26), fill=(30, 30, 30))
        d.text((x0 + 14, y0 + 60), s, font=font(18), fill=(70, 70, 70))
        for q in range(4): d.line([(x0 + 14, y0 + 100 + q * 22), (x1 - 20, y0 + 100 + q * 22)], fill=(180, 180, 180), width=2)
        d.ellipse([(x0 + x1) // 2 - 6, y0 - 4, (x0 + x1) // 2 + 6, y0 + 8], fill=(200, 40, 40))
    im.save(p); return p

# ---------- 材質 ----------
stone = mat("stone", img=tile_tex("stone", (196, 190, 180), (150, 146, 138), 4, 4, vein=10), rough=0.18)
granite = mat("granite", img=tile_tex("granite", (64, 62, 60), (40, 40, 40), 4, 4, amp=6, vein=3, seed=5), rough=0.15)
wallt = mat("wallt", img=tile_tex("wallt", (214, 208, 196), (180, 174, 162), 3, 6, amp=6), rough=0.5)
wallp = mat("wallp", img=noise_tex("wallp", (226, 222, 214), 6), rough=0.8)
woodw = mat("woodw", img=wood_tex("woodw", (128, 88, 56)), rough=0.5)
woodd = mat("woodd", img=wood_tex("woodd", (82, 58, 40), seed=8), rough=0.45)
ceil = mat("ceil2", img=noise_tex("ceil2", (232, 230, 224), 5), rough=0.9)
alu = mat("alu", (0.72, 0.73, 0.74), 0.3, 0.8)
stain = mat("stain", img=noise_tex("stain", (150, 152, 155), 10, 12000, seed=6), rough=0.35, metal=0.0)
mirror = mat("mirror", (0.50, 0.55, 0.58), 0.15, 0.0)
carlamp = mat("carlamp", (1.0, 0.97, 0.92), em=2.2)
steel = mat("steel", (0.55, 0.56, 0.57), 0.45, 0.5)
doorg = mat("doorg", (0.36, 0.38, 0.40), 0.4, 0.3)
conc = mat("conc", img=noise_tex("conc", (176, 174, 168), 12, 9000, seed=7), rough=0.85)
corrfl = mat("corrfl", img=tile_tex("corrfl", (138, 130, 120), (110, 104, 96), 2, 2, amp=4, seed=9), rough=0.7)
carpet = mat("carpet", img=carpet_tex("carpet", (96, 84, 72)), rough=0.95)
vinyl = mat("vinyl", img=noise_tex("vinyl", (150, 146, 138), 10, seed=10), rough=0.6)
glass = glassM
lamp = lampM
cove = mat("cove", (1.0, 0.86, 0.62), em=4.0)
greenM = mat("green", (0.1, 0.7, 0.3), em=2.5)

def frame_box(x0, x1, y0, y1, z, t, d, m, name="frame"):
    box(x1 - x0 + 2 * t, t, d, (x0 + x1) / 2, y1 + t / 2, z, m, 1.0, name); box(t, y1 - y0, d, x0 - t / 2, (y0 + y1) / 2, z, m, 1.0, name); box(t, y1 - y0, d, x1 + t / 2, (y0 + y1) / 2, z, m, 1.0, name)

def wall_with_holes(z, x0, x1, H, holes, m, t=0.16, name="wall", rep=1.0):
    """z の面に、x0〜x1 の壁を作る。holes: [(xa, xb, ya, yb)] の穴（扉・窓）"""
    xs = sorted([x0, x1] + [h[0] for h in holes] + [h[1] for h in holes]); hs = sorted(holes)
    cur = x0
    for xa, xb, ya, yb in hs:
        if xa > cur: box(xa - cur, H, t, (cur + xa) / 2, H / 2, z, m, rep, name)
        if ya > 0.01: box(xb - xa, ya, t, (xa + xb) / 2, ya / 2, z, m, rep, name)
        if yb < H: box(xb - xa, H - yb, t, (xa + xb) / 2, (yb + H) / 2, z, m, rep, name)
        cur = xb
    if x1 > cur: box(x1 - cur, H, t, (cur + x1) / 2, H / 2, z, m, rep, name)

# ---------- エレベーター（扉の面 z = ZD、かごは扉の奥 -z、幅 CW・奥行き CD）。face: 扉が向く向き（+1 なら +z の側が乗り場） ----------
def elevator(x, ZD, face, top, H, wallm, with_car=True, key="a"):
    CW, CD, CH = (1.7, 1.55, 2.4) if LUX else (1.45, 1.35, 2.3)
    DW, DH = 0.9 if not LUX else 1.0, 2.1
    f = face
    # 乗り場側の枠（ステンレス）と、扉の上の表示窓（ゲーム側で数字を書く）
    frame_box(x - DW / 2, x + DW / 2, 0, DH, ZD + f * 0.09, 0.09, 0.05, stain, "evframe")
    box(DW + 0.5, 0.012, 0.18, x, 0.006, ZD + f * 0.09, stain, 1.0, "evsill")
    box(0.5, 0.18, 0.03, x, DH + 0.32, ZD + f * 0.1, darkM, 1.0, "evind")   # 表示窓の黒い板
    # 呼びボタン（扉の横）
    bx = x + DW / 2 + 0.28
    box(0.12, 0.26, 0.02, bx, 1.1, ZD + f * 0.09, stain, 1.0, "evcall"); cyl(0.022, 0.012, bx, 1.16, ZD + f * 0.1, lamp, 12, "evbtn") if False else None
    box(0.04, 0.04, 0.012, bx, 1.15, ZD + f * 0.105, mat("evup", (0.95, 0.95, 0.9), em=0.8), 1.0, "evbtn"); box(0.04, 0.04, 0.012, bx, 1.05, ZD + f * 0.105, mat("evup", (0.95, 0.95, 0.9), em=0.8), 1.0, "evbtn")
    if not with_car:
        box(DW, DH, 0.04, x, DH / 2, ZD + f * 0.02, stain, 1.0, "evdoorfix")   # 乗らない方のエレベーターは扉を閉めたまま
        return None
    # かご（扉の奥）。床・壁・天井・鏡・手すり・操作盤・天井の照明
    z0 = ZD - f * 0.02; z1 = ZD - f * (CD + 0.02); zc = (z0 + z1) / 2
    floor_plane(x - CW / 2, x + CW / 2, min(z0, z1), max(z0, z1), 0.0, vinyl if not LUX else granite, 0.6, "carfloor")
    floor_plane(x - CW / 2, x + CW / 2, min(z0, z1), max(z0, z1), CH, ceil, 0.6, "carceil", down=True)
    cm = woodd if LUX else stain
    box(0.04, CH, CD, x - CW / 2 - 0.02, CH / 2, zc, cm, 0.6, "carwall"); box(0.04, CH, CD, x + CW / 2 + 0.02, CH / 2, zc, cm, 0.6, "carwall")
    box(CW, CH, 0.04, x, CH / 2, z1 - f * 0.02, cm, 0.6, "carback")
    box(CW * 0.7, 1.3, 0.01, x, 1.45, z1 + f * 0.005, mirror, 1.0, "carmirror")   # 奥の鏡
    for sx in (-1, 1): box(0.03, 0.03, CD - 0.25, x + sx * (CW / 2 - 0.05), 0.85, zc, alu, 1.0, "carrail")
    box(CW - 0.25, 0.03, 0.03, x, 0.85, z1 + f * 0.05, alu, 1.0, "carrail")
    # 扉の両わき（かごの前の壁）と操作盤
    sw = (CW - DW) / 2
    for sx in (-1, 1): box(sw, CH, 0.04, x + sx * (DW / 2 + sw / 2), CH / 2, z0 - f * 0.02, stain, 1.0, "carfront")
    box(DW, CH - DH, 0.04, x, DH + (CH - DH) / 2, z0 - f * 0.02, stain, 1.0, "carfront")
    pm = mat("evp" + key, img=evpanel_tex(key, top), rough=0.3, bake=True)
    px = x + f * (DW / 2 + sw / 2)   # 乗って右側（扉を背に）
    panel(0.2, 0.66, px, 1.15, z0 - f * 0.045, 0 if f > 0 else pi, pm, "evpanel", True) if False else None
    box(0.2, 0.66, 0.012, px, 1.15, z0 - f * 0.047, pm, 1.0, "evpanel")
    box(0.36, 0.12, 0.01, x, DH + 0.12, z0 - f * 0.045, darkM, 1.0, "carind")
    for k in range(3): box(CW * 0.8, 0.01, 0.16, x, CH - 0.01, zc - f * (k - 1) * 0.45, carlamp, 1.0, "carlamp")
    # 当たり（かごの壁）。扉はゲーム側（閉まっている間は当たり）
    COL.append([round(x - CW / 2 - 0.1, 3), round(x - CW / 2, 3), round(min(z0, z1), 3), round(max(z0, z1), 3)])
    COL.append([round(x + CW / 2, 3), round(x + CW / 2 + 0.1, 3), round(min(z0, z1), 3), round(max(z0, z1), 3)])
    COL.append([round(x - CW / 2, 3), round(x + CW / 2, 3), round(min(z1, z1 - f * 0.1), 3), round(max(z1, z1 - f * 0.1), 3)])
    COL.append([round(x - CW / 2, 3), round(x - DW / 2, 3), round(min(z0, z0 + f * 0.1), 3), round(max(z0, z0 + f * 0.1), 3)])
    COL.append([round(x + DW / 2, 3), round(x + CW / 2, 3), round(min(z0, z0 + f * 0.1), 3), round(max(z0, z0 + f * 0.1), 3)])
    return { "x":x, "z":ZD, "f":f, "dw":DW, "dh":DH, "in":[x, round(zc, 3)], "ind":[x, DH + 0.32, round(ZD + f * 0.12, 3)], "cind":[x, DH + 0.12, round(z0 - f * 0.05, 3)] }

ACTS, INFO = [], {}
if LOBBY:
    TOP = 28 if LUX else 12
    W2 = 5.0 if LUX else 3.2; H = 3.8 if LUX else 2.8; VZ = -3.0 if LUX else -2.6; ZE = -16.0 if LUX else -11.0
    # 床・天井
    floor_plane(-W2, W2, VZ, 0.0, 0.0, granite, 0.8, "vfloor")
    floor_plane(-W2, W2, ZE, VZ, 0.0, stone, 1.2, "lfloor")
    floor_plane(-W2, W2, ZE, 0.0, H, ceil, 0.8, "ceil", down=True)
    box(2 * W2 + 2.4, 0.02, 2.2, 0, 0.01, 1.1, conc, 1.0, "apron")   # 入口の外のたたき
    box(2 * W2 + 2.4, 0.25, 2.4, 0, H + 0.12, 1.2, conc, 1.0, "canopy")   # ひさし
    for x in [-W2 + 0.5 + i * 1.5 for i in range(int(2 * W2 / 1.5) + 1)]: cyl(0.06, 0.02, x, H - 0.02, 1.2, lamp, 16, "canlamp") if False else box(0.14, 0.02, 0.14, x, H - 0.01, 1.2, lamp, 1.0, "canlamp")
    # 正面のガラス（まん中が入口。外の扉は開いたまま）
    DO = 0.9 if LUX else 0.8
    for sx in (-1, 1):
        xa, xb = sorted((sx * DO, sx * W2)); box(xb - xa, H - 0.1, 0.02, (xa + xb) / 2, (H - 0.1) / 2, 0.0, glass, 1.0, "frontglass", bake=False)
        for x in [xa + k * (xb - xa) / 3 for k in range(4)]: box(0.06, H, 0.1, x, H / 2, 0.0, alu, 1.0, "mullion")
    box(2 * W2, 0.12, 0.1, 0, H - 0.06, 0.0, alu, 1.0, "transom"); box(2 * DO, 0.02, 0.12, 0, 0.01, 0.0, alu, 1.0, "rail")
    for sx in (-1, 1): box(0.1, 0.02, 0.1, sx * (DO - 0.05), H - 0.2, -0.1, darkM, 1.0, "sensor")
    COL.append([-W2 - 0.3, -DO, -0.08, 0.08]); COL.append([DO, W2 + 0.3, -0.08, 0.08])
    # 建物の名前の板（外の左）
    nm = mat("bname", img=text_tex("bname" + VAR, 1024, 256, [("グランフォルム岡山" if LUX else "ハイツ 晴れの国", 1.0), ("GRAN FORM OKAYAMA" if LUX else "HEITS HARENOKUNI", 0.5)], (40, 40, 42) if LUX else (232, 228, 220), (230, 210, 160) if LUX else (60, 60, 60), 80), em=0.6 if LUX else 0.0, bake=not LUX)
    for sx in (-1, 1): box(1.4, H + 0.25, 0.3, sx * (W2 + 0.7), (H + 0.25) / 2, 0.05, conc, 1.0, "facade", col=True)   # 入口の両わきの外壁
    box(1.1, 0.6, 0.03, -W2 - 0.7, 1.7, 0.215, nm, 1.0, "bname")
    # 風除室: 左にオートロックの操作盤（台の上）、右の壁に郵便受け
    box(0.2, H, -VZ, -W2 - 0.1, H / 2, VZ / 2, wallt, 1.0, "vwall", col=True); box(0.2, H, -VZ, W2 + 0.1, H / 2, VZ / 2, wallt, 1.0, "vwall", col=True)
    lp = mat("lockpanel", img=lockpanel_tex(), rough=0.3)
    LX = -1.5 if not LUX else -1.9
    box(0.34, 1.05, 0.26, LX, 0.525, VZ + 0.45, stain, 1.0, "lockstand", col=True); box(0.26, 0.5, 0.012, LX, 1.3, VZ + 0.585, lp, 1.0, "lockface")
    box(0.32, 0.56, 0.12, LX, 1.3, VZ + 0.52, stain, 1.0, "lockhead")
    mcols, mrows = (6, 6) if not LUX else (8, 7)
    mb = mat("mailbox", img=mailbox_tex(VAR, mcols, mrows, (205, 200, 190) if not LUX else (150, 120, 80), 2), rough=0.4, metal=0.3)
    MW, MH = mcols * 0.3, mrows * 0.26; mz = VZ / 2
    box(0.36, MH, MW, W2 - 0.18, 0.35 + MH / 2, mz, stain, 1.0, "mbbody"); box(0.012, MH - 0.02, MW - 0.02, W2 - 0.365, 0.35 + MH / 2, mz, mb, 1.0, "mbface")
    COL.append([W2 - 0.4, W2, mz - MW / 2, mz + MW / 2])
    ACTS.append({ "k":"mail", "lab":"郵便受けを見る", "x":round(W2 - 1.0, 2), "z":round(mz, 2), "r":1.3 })
    ACTS.append({ "k":"lock", "lab":"オートロックを開ける（鍵をかざす）", "x":LX + 0.1, "z":round(VZ + 1.05, 2), "r":1.2 })
    # 風除室の奥の自動ドア（扉そのものはゲーム側。ここは両わきのガラスと枠）
    AD = 0.85
    for sx in (-1, 1):
        xa, xb = sorted((sx * (AD + 0.02), sx * W2)); box(xb - xa, H - 0.1, 0.02, (xa + xb) / 2, (H - 0.1) / 2, VZ, glass, 1.0, "innerglass", bake=False)
        box(0.06, H, 0.1, sx * (AD + 0.05), H / 2, VZ, alu, 1.0, "mullion")
        COL.append([round(min(sx * AD, sx * W2), 3), round(max(sx * AD, sx * W2), 3), VZ - 0.08, VZ + 0.08])
    box(2 * W2, 0.15, 0.1, 0, H - 0.08, VZ, alu, 1.0, "transom"); box(2 * AD, 0.02, 0.12, 0, 0.01, VZ, alu, 1.0, "rail")
    # ロビーの壁（左は木、右は石。奥はエレベーターの壁）
    wall_with_holes(0, 0, 0, 0, [], wallt)  # noop
    LZ = ZE - VZ
    box(0.2, H, -LZ, -W2 - 0.1, H / 2, (VZ + ZE) / 2, woodw, 0.9, "lwallL", col=True)
    box(0.2, H, -LZ, W2 + 0.1, H / 2, (VZ + ZE) / 2, wallt, 1.0, "lwallR", col=True)
    for zc in [VZ - 0.6 - k * 1.8 for k in range(int(-LZ / 1.8))]:
        box(0.04, H - 0.2, 0.02, -W2 + 0.01, (H - 0.2) / 2 + 0.1, zc, woodd, 1.0, "slat")
    box(0.02, 0.08, -LZ, -W2 + 0.01, 0.04, (VZ + ZE) / 2, darkM, 1.0, "skirt"); box(0.02, 0.08, -LZ, W2 - 0.01, 0.04, (VZ + ZE) / 2, darkM, 1.0, "skirt")
    # 天井の照明（ダウンライトの列と、ラウンジの間接照明）
    for z in [VZ - 1.0 - k * 1.8 for k in range(int((-LZ - 1.0) / 1.8) + 1)]:
        for x in ((-W2 * 0.55, 0, W2 * 0.55) if LUX else (-1.6, 1.6)): cyl(0.09, 0.01, x, H - 0.012, z, lamp, 16, "dl")
    for x in ((-W2 * 0.5, W2 * 0.5) if LUX else (0,)): cyl(0.09, 0.01, x, H - 0.012, VZ / 2, lamp, 16, "dl")
    if LUX:
        box(0.12, 0.03, -LZ - 0.4, -W2 + 0.25, H - 0.25, (VZ + ZE) / 2, cove, 1.0, "cove"); box(0.25, 0.25, -LZ - 0.4, -W2 + 0.12, H - 0.15, (VZ + ZE) / 2, ceil, 1.0, "coveb")
    for z in (VZ - 2.0, ZE + 3.0) if LUX else (VZ - 2.5,):
        for x in (-W2 * 0.4, W2 * 0.4) if LUX else (0,):
            C.light("ll", G(x, z, H - 0.4), 60 if LUX else 45, 0.8)
    C.light("lv", G(0, VZ / 2, H - 0.4), 35, 0.8)
    # 掲示板・管理事務室の窓・ベンチ（ふつう）／ラウンジのソファ・コンシェルジュ（新しい）
    bm = mat("board" + VAR, img=board_tex(VAR), rough=0.8)
    BZ = VZ - 2.4
    box(0.03, 0.85, 1.3, W2 - 0.02, 1.45, BZ, bm, 1.0, "board") if False else box(0.03, 0.85, 1.3, -W2 + 0.03, 1.45, BZ if not LUX else ZE + 5.5, bm, 1.0, "board")
    ACTS.append({ "k":"board", "lab":"掲示板を見る", "x":round(-W2 + 0.9, 2), "z":round(BZ if not LUX else ZE + 5.5, 2), "r":1.2 })
    # 宅配ボックス（右の壁）
    dbm = mat("dbox", img=dbox_tex(VAR), rough=0.35, metal=0.4)
    DZ = VZ - 1.4
    box(0.5, 1.9, 1.2, W2 - 0.25, 0.95, DZ, steel, 1.0, "dboxbody"); box(0.012, 1.88, 1.18, W2 - 0.505, 0.95, DZ, dbm, 1.0, "dboxface")
    box(0.4, 0.5, 0.012, W2 - 0.25, 1.35, DZ - 0.8, mat("dbpanel", img=text_tex("dbpanel", 256, 320, [("宅配ボックス", 0.8), ("操作パネル", 0.6), ("お部屋番号を", 0.5), ("押してください", 0.5)], (30, 34, 40), (220, 230, 240), 40), em=0.5, bake=False), 1.0, "dbpanel")
    COL.append([W2 - 0.55, W2, DZ - 0.65, DZ + 0.65])
    ACTS.append({ "k":"dbox", "lab":"宅配ボックスを見る", "x":round(W2 - 1.1, 2), "z":round(DZ, 2), "r":1.2 })
    if not LUX:
        # 管理事務室（左、受付の小窓）
        OZ = VZ - 4.6
        box(0.03, 0.7, 1.2, -W2 + 0.02, 1.2, OZ, mat("officewin", (0.28, 0.33, 0.36), 0.1, 0.3), 1.0, "officewin")
        frame_box(-0.6, 0.6, 0.85, 1.55, 0, 0.05, 0.05, alu, "ofr") if False else None
        box(0.25, 0.04, 1.3, -W2 + 0.12, 0.84, OZ, woodw, 1.0, "officeshelf")
        box(0.02, 0.22, 0.9, -W2 + 0.03, 1.75, OZ, mat("officesign", img=text_tex("officesign", 512, 128, [("管理事務室", 1.0), ("平日 9:00〜17:00", 0.45)], (240, 238, 232), (40, 40, 40), 52), rough=0.6), 1.0, "officesign")
        ACTS.append({ "k":"office", "lab":"管理事務室", "x":round(-W2 + 0.8, 2), "z":round(OZ, 2), "r":1.1 })
        placed(C.chair, -W2 + 0.6, -(VZ - 6.2), -pi / 2) if False else None
        box(1.4, 0.06, 0.45, -W2 + 0.35, 0.44, VZ - 6.4, woodw, 1.0, "bench") if False else None
        placed(C.plant, W2 - 0.45, -(ZE + 1.2), 0.0, 1.0)
    else:
        # ラウンジ: ソファ 2 つと低いテーブル、ラグ、絵、植物。右手にコンシェルジュのカウンター
        placed(C.rug, -1.6, -(ZE + 9.0), 0.0, 3.2, 2.4)
        placed(C.sofa, -1.6, -(ZE + 10.3), 0.0, 2.25)
        placed(C.sofa, -1.6, -(ZE + 7.7), pi, 2.25)
        placed(lambda x, y: C.table(x, y, 1.1, 0.6, 0.38, "darkwood"), -1.6, -(ZE + 9.0))
        placed(lambda x, y: C.art(x, y, 1.7, 1.4, 0.9), -W2 + 0.04, -(ZE + 9.0), -pi / 2 + pi)
        COL.append([-3.0, -0.2, ZE + 7.2, ZE + 10.8])
        for z in (ZE + 1.2, VZ - 0.9): placed(C.plant, -W2 + 0.55, -z, 0.0, 1.3)
        placed(C.plant, W2 - 0.55, -(ZE + 1.2), 0.0, 1.3)
        CZ = ZE + 9.5
        box(0.7, 1.05, 3.0, W2 - 1.4, 0.525, CZ, woodd, 1.0, "concierge", col=True); box(0.75, 0.04, 3.05, W2 - 1.4, 1.07, CZ, stone, 1.0, "conciergetop")
        box(0.02, 0.5, 2.6, W2 - 0.02, 2.0, CZ, mat("csign", img=text_tex("csign", 1024, 192, [("CONCIERGE  コンシェルジュ", 0.8), ("9:00〜19:00", 0.5)], (40, 36, 32), (230, 210, 160), 60), em=0.6, bake=False), 1.0, "csign")
        ACTS.append({ "k":"concierge", "lab":"コンシェルジュに話す", "x":round(W2 - 2.4, 2), "z":round(CZ, 2), "r":1.3 })
        INFO["staff"] = [[round(W2 - 0.75, 2), round(CZ, 2), -pi / 2]]
    # 奥の壁: エレベーター（ふつうは 1 基、新しいのは 2 基）と非常階段の扉
    EX = 1.1 if not LUX else 1.2
    holes = [(EX - 0.55, EX + 0.55, 0, 2.2)] + ([(-EX - 0.55, -EX + 0.55, 0, 2.2)] if LUX else []) + [(-W2 + 0.4, -W2 + 1.35, 0, 2.05)]
    wall_with_holes(ZE, -W2 - 0.2, W2 + 0.2, H, holes, stain if False else wallt, 0.2, "endwall")
    COL.append([-W2 - 0.2, W2 + 0.2, ZE - 0.1, ZE + 0.1]) if False else None
    for xa, xb in sorted([(-W2 - 0.2, h[0]) for h in holes[:1]]) : pass
    # 当たり: 奥の壁（穴の所は扉の当たりをゲーム側で）
    xs = sorted([h[:2] for h in holes]); cur = -W2 - 0.2
    for xa, xb in xs:
        if xa > cur: COL.append([round(cur, 3), round(xa, 3), round(ZE - 0.1, 3), round(ZE + 0.1, 3)])
        cur = xb
    COL.append([round(cur, 3), W2 + 0.2, round(ZE - 0.1, 3), round(ZE + 0.1, 3)])
    sx0, sx1 = -W2 + 0.4, -W2 + 1.35
    box(sx1 - sx0, 2.05, 0.05, (sx0 + sx1) / 2, 1.025, ZE + 0.02, doorg, 1.0, "stairdoor"); COL.append([sx0, sx1, ZE - 0.1, ZE + 0.1])
    box(0.03, 0.12, 0.03, sx1 - 0.12, 1.0, ZE + 0.06, alu, 1.0, "stairknob")
    box(0.36, 0.14, 0.02, (sx0 + sx1) / 2, 2.25, ZE + 0.11, mat("exit", img=text_tex("exit", 256, 96, [("非常口", 1.0)], (20, 150, 70), (255, 255, 255), 44), em=2.0, bake=False), 1.0, "exitsign")
    ACTS.append({ "k":"stairs", "lab":"非常階段", "x":round((sx0 + sx1) / 2, 2), "z":round(ZE + 0.8, 2), "r":0.9 })
    E = elevator(EX, ZE, 1, TOP, H, wallt, True, VAR)
    if LUX: elevator(-EX, ZE, 1, TOP, H, wallt, False)
    # 乗り場の床の案内
    box(1.2, 0.006, 0.6, EX, 0.003, ZE + 0.6, mat("evmat", img=noise_tex("evmat", (70, 66, 62), 10, seed=12), rough=0.9), 1.0, "evmat")
    ACTS.append({ "k":"call", "lab":"エレベーターを呼ぶ", "x":EX, "z":round(ZE + 0.9, 2), "r":1.0 })
    ACTS.append({ "k":"out", "lab":"外に出る", "x":0, "z":-0.5, "r":1.1 })
    INFO.update({ "ev":E, "autodoor":{ "z":VZ, "w":AD, "h":H - 0.15 }, "floor":1 })
    J = { "b":[-W2, W2, ZE - 1.6, 0.6], "col":COL, "start":[0.0, -0.5, 0.0], "acts":ACTS, **INFO }
    cams = [((0.0, 1.55, 1.5), (90, 0, 0)), ((0.0, 1.55, VZ - 1.0), (88, 0, 0)), ((W2 - 0.8, 1.55, ZE + 2.0), (88, 160, 0)), ((EX, 1.55, ZE - 0.6), (86, 180, 0))]
else:
    # ---------- 廊下 ----------
    TOP = 28 if LUX else 12
    H = 2.5 if LUX else 2.45; X0, X1 = -7.0, 16.4; EXX = 14.0
    if not LUX:
        CWD = 1.35
        floor_plane(X0, X1, 0.0, CWD, 0.0, corrfl, 1.0, "cfloor")
        box(X1 - X0, 0.05, 0.12, (X0 + X1) / 2, 0.025, 0.06, mat("gutter", (0.45, 0.45, 0.44), 0.7), 1.0, "gutter")
        box(X1 - X0, 0.35, CWD + 0.4, (X0 + X1) / 2, H + 0.175, CWD / 2, mat("cceil", img=noise_tex("cceil", (214, 212, 206), 6, seed=14), rough=0.9), 1.0, "slab")
        sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.45   # 外廊下は空の光が入る
        # 外側の腰壁（コンクリート）と手すり。外は本物の町
        box(X1 - X0, 1.0, 0.16, (X0 + X1) / 2, 0.5, CWD + 0.08, conc, 1.0, "parapet")
        box(X1 - X0, 0.06, 0.24, (X0 + X1) / 2, 1.03, CWD + 0.08, alu, 1.0, "cap")
        for x in [X0 + 0.4 + k * 1.6 for k in range(int((X1 - X0) / 1.6))]: box(0.03, 0.12, 0.03, x, 1.12, CWD + 0.08, alu, 1.0, "post")
        box(X1 - X0, 0.04, 0.05, (X0 + X1) / 2, 1.18, CWD + 0.08, alu, 1.0, "toprail")
        COL.append([X0, X1, CWD, CWD + 0.3])
        for x in [X0 + 1.0 + k * 2.4 for k in range(int((X1 - X0) / 2.4))]: cyl(0.11, 0.05, x, H - 0.05, CWD * 0.45, mat("bulk", (1.0, 0.97, 0.9), em=5.0), 18, "bulk")
        C.light("cl", G(4.0, 0.7, H - 0.3), 25, 1.5); C.light("cl2", G(12.0, 0.7, H - 0.3), 25, 1.5)
        sky = mat("skyb", (0.75, 0.82, 0.9), em=0.0)
        wm = wallt
    else:
        CWD = 1.8
        floor_plane(X0, X1, 0.0, CWD, 0.0, carpet, 1.2, "cfloor")
        floor_plane(X0, X1, 0.0, CWD, H, ceil, 1.0, "cceil", down=True)
        wm = mat("wallp2", img=noise_tex("wallp2", (214, 204, 188), 6, seed=13), rough=0.8)
        # 向かいの部屋の壁（扉つき）
        opp = [(X0 + 1.2 + k * 4.6, ) for k in range(5)]
        holes = [(ox - 0.47, ox + 0.47, 0, 2.15) for (ox,) in opp]
        wall_with_holes(CWD + 0.08, X0, X1, H, holes, wm, 0.16, "oppwall")
        for (ox,) in opp:
            box(0.92, 2.13, 0.05, ox, 1.065, CWD + 0.02, woodd, 0.8, "oppdoor"); box(0.03, 0.22, 0.04, ox + 0.33, 1.0, CWD - 0.01, alu, 1.0, "lever")
            box(0.2, 0.08, 0.01, ox + 0.65, 1.45, CWD - 0.005, mat("np", (0.8, 0.72, 0.5), 0.3, 0.6), 1.0, "nameplate")
            cyl(0.07, 0.01, ox, H - 0.012, CWD - 0.25, lamp, 14, "doordl")
        COL.append([X0, X1, CWD, CWD + 0.3])
        box(X1 - X0, 0.12, 0.02, (X0 + X1) / 2, 0.06, CWD - 0.0, woodd, 1.0, "skirt")
        box(X1 - X0, 0.04, 0.1, (X0 + X1) / 2, H - 0.22, 0.06, cove, 1.0, "cove"); box(X1 - X0, 0.18, 0.18, (X0 + X1) / 2, H - 0.09, 0.09, ceil, 1.0, "coveb")
        box(X1 - X0, 0.04, 0.1, (X0 + X1) / 2, H - 0.22, CWD - 0.06, cove, 1.0, "cove"); box(X1 - X0, 0.18, 0.18, (X0 + X1) / 2, H - 0.09, CWD - 0.09, ceil, 1.0, "coveb")
        for x in [X0 + 1.0 + k * 2.3 for k in range(int((X1 - X0) / 2.3))]: cyl(0.07, 0.01, x, H - 0.012, CWD / 2, lamp, 14, "dl")
        C.light("cl", G(3.0, 0.9, H - 0.3), 30, 1.5); C.light("cl2", G(11.0, 0.9, H - 0.3), 30, 1.5)
        for x in (X0 + 3.5, X0 + 12.8): placed(lambda a, b: C.art(a, b, 1.5, 0.7, 0.5), x, -(CWD + 0.0), 0.0) if False else None
    # 自分の側の壁（z = 0）: 扉（自分 x=0 と、となり）・メーターボックス・面格子の窓。エレベーターは x = EXX
    units = [-4.6, 0.0, 4.6, 9.2] if not LUX else [-4.6, 0.0, 4.6, 9.2]
    holes = []
    for ux in units: holes.append((ux - 0.47, ux + 0.47, 0, 2.05 if not LUX else 2.15))
    holes.append((EXX - 0.55, EXX + 0.55, 0, 2.2))
    if LUX: holes.append((EXX + 1.6 - 0.55, EXX + 1.6 + 0.55, 0, 2.2))
    wall_with_holes(-0.08, X0, X1, H, holes, wm, 0.16, "unitwall")
    for xa, xb in [(X0, units[0] - 0.47)] + [(units[i] + 0.47, units[i + 1] - 0.47) for i in range(len(units) - 1)] + [(units[-1] + 0.47, EXX - 0.55), (EXX + 0.55, X1)]:
        COL.append([round(xa, 3), round(xb, 3), -0.2, 0.0])
    PL = []
    for k, ux in enumerate(units):
        dh = 2.03 if not LUX else 2.13
        dm = doorg if not LUX else woodd
        if abs(ux) > 0.01:
            box(0.92, dh, 0.05, ux, dh / 2, -0.03, dm, 0.8, "udoor"); COL.append([ux - 0.47, ux + 0.47, -0.2, 0.0])
        else:
            # 自分の扉: 開いた扉の代わりに、扉の奥は部屋（ゲーム側で入る）。ここでは扉の板を置き、部屋に入る時に扉を開けた絵にする
            box(0.92, dh, 0.05, ux, dh / 2, -0.03, dm, 0.8, "mydoor"); COL.append([ux - 0.47, ux + 0.47, -0.2, 0.0])
        frame_box(ux - 0.47, ux + 0.47, 0, dh, -0.01, 0.05, 0.08, alu if not LUX else woodd, "dframe")
        box(0.03, 0.22, 0.05, ux + 0.33, 1.0, 0.02, alu, 1.0, "lever"); box(0.012, 0.012, 0.012, ux, 1.5, 0.0, darkM, 1.0, "scope")
        box(0.13, 0.18, 0.02, ux + 0.68, 1.35, 0.0, mat("bell", (0.9, 0.9, 0.88), 0.4), 1.0, "bell"); box(0.03, 0.03, 0.01, ux + 0.68, 1.3, 0.012, darkM, 1.0, "bellbtn")
        PL.append([round(ux + 0.68, 3), 1.6, 0.012, k - 1])   # 部屋番号の札（ゲーム側で書く）。k - 1: 自分の部屋からの番号のずれ
        if not LUX:
            mx = ux + 1.4
            box(0.62, 1.85, 0.03, mx, 0.925, -0.01, mat("mbox", img=text_tex("mbox", 128, 384, [("", 1)], (150, 152, 152), (0, 0, 0), 20), rough=0.5, metal=0.2), 1.0, "meterbox")
            for q in range(6): box(0.4, 0.012, 0.012, mx, 1.6 + q * 0.03, 0.006, darkM, 1.0, "vent")
            box(0.65, 0.5, 0.02, ux - 1.25, 1.55, -0.02, mat("kwin", (0.55, 0.6, 0.62), 0.1, 0.2), 1.0, "kwin")
            for q in range(9): box(0.015, 0.56, 0.03, ux - 1.25 - 0.3 + q * 0.075, 1.55, 0.03, alu, 1.0, "grille")
            box(0.2, 0.15, 0.12, ux - 1.25, 2.1, 0.06, mat("gasm", (0.75, 0.76, 0.74), 0.5), 1.0, "gasmeter") if False else None
        else:
            cyl(0.07, 0.01, ux, H - 0.012, 0.3, lamp, 14, "doordl")
            box(0.92, 0.01, 0.3, ux, 0.005, 0.15, granite, 1.0, "doormat")
    E = elevator(EXX, -0.08, 1, TOP, H, wm, True, VAR)
    if LUX: elevator(EXX + 1.6, -0.08, 1, TOP, H, wm, False)
    # 端の壁と非常階段
    box(0.2, H, CWD + 0.4, X0 - 0.1, H / 2, CWD / 2, wm, 1.0, "endw", col=True); box(0.2, H, CWD + 0.4, X1 + 0.1, H / 2, CWD / 2, wm, 1.0, "endw", col=True)
    box(0.05, 2.0, 0.85, X0 + 0.03, 1.0, CWD / 2, doorg, 1.0, "stairdoor")
    box(0.02, 0.14, 0.36, X0 + 0.07, 2.2, CWD / 2, mat("exit", img=text_tex("exit", 256, 96, [("非常口", 1.0)], (20, 150, 70), (255, 255, 255), 44), em=2.0, bake=False), 1.0, "exitsign")
    ACTS.extend([{ "k":"enter", "lab":"部屋に入る（鍵を開ける）", "x":0.0, "z":0.6, "r":0.85 },
                 { "k":"call", "lab":"エレベーターを呼ぶ", "x":EXX, "z":round(CWD / 2 + 0.2, 2), "r":1.0 },
                 { "k":"stairs", "lab":"非常階段", "x":X0 + 0.7, "z":round(CWD / 2, 2), "r":0.9 }])
    for ux in units:
        if abs(ux) > 0.01: ACTS.append({ "k":"neighbor", "lab":"となりの部屋", "x":ux, "z":0.55, "r":0.6 })
    if not LUX: ACTS.append({ "k":"view", "lab":"外を見る", "x":-2.3, "z":round(CWD - 0.35, 2), "r":0.8 })
    J = { "b":[X0, X1, -1.8, CWD], "col":COL, "start":[EXX, round(CWD / 2, 2), pi / 2], "acts":ACTS, "ev":E, "plates":PL, "floor":0, "corr":True }
    cams = [((EXX - 0.6, 1.55, CWD / 2), (88, 90, 0)), ((2.2, 1.55, CWD * 0.75), (86, 125, 0)), ((EXX, 1.55, -0.7), (88, 180, 0)), ((-3.0, 1.55, 0.5), (85, -60, 0))]
print("objects bake", len(BAKE), "loose", len(LOOSE))
# cg_lib の物（家具・植物）を焼く方へ入れる
import bpy as _b
for o in list(sc.objects):
    if o.type == "MESH" and o not in BAKE and o not in LOOSE and o not in CASTERS: BAKE.append(o)
BL.finish(J, cams)
