# 「岡山で生活」の家の外観（借りる・買う家の建物）を Blender で作り、建物の陰（AO）を焼いて GLB にする。
# 使い方: python3 tools/blender/home_ext.py apt2|apt5|nagaya|house2 OUT.glb [preview.png] [samples]
#   v315 から CC0 の素材を使う: okayama-sim の assets/freegame3d ブランチを展開して、その場所を CC0DIR に入れる（既定 /tmp/fg3d）
#   apt2   木造・軽量鉄骨 2 階建てアパート（1 階・2 階 各 4 戸、外階段・外廊下）
#   apt5   鉄筋 5 階建てマンション（エレベーターなし・外廊下・階段室）
#   nagaya 古い平屋の長屋（3 戸・瓦屋根・引き戸）
#   house2 新築 2 階建ての一戸建て（車 2 台・庭）
# 座標（ゲーム側と同じ）: x 右、y 上、+z が道路側（正面）。原点は敷地の中心の地面。
# ゲームの光（太陽・夜の街灯）で照らすので、焼くのは陰（AO）だけ。窓のガラスは win（夜はゲームが一部を光らせる）。
import os, sys, math, random, json
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("apt2", "apt5", "nagaya", "house2") else "apt2"
if len(sys.argv) > 1 and sys.argv[1] in ("apt2", "apt5", "nagaya", "house2"): sys.argv.pop(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
import cc0kit as K
from PIL import Image, ImageDraw
random.seed({"apt2": 3, "apt5": 5, "nagaya": 8, "house2": 13}[VAR])

INFO = {"var": VAR, "col": [], "doors": [], "spots": []}
def col(x0, x1, z0, z1, walk=False):   # walk: 車の来ない所の物（歩く当たりだけ。車の当たりの 1 m の升目で通り道をふさがない）
    INFO["col"].append([round(x0, 2), round(x1, 2), round(z0, 2), round(z1, 2)] + ([1] if walk else []))

# ---------- 絵 ----------
def tex_siding(name, base, gap=0.18, line=(0.75, 0.75, 0.75)):
    p = os.path.join(TEX, name + ".png"); S = 512; im = Image.new("RGB", (S, S)); d = ImageDraw.Draw(im)
    n = int(round(1 / gap)); h = S // n
    for i in range(n):
        c = [int(v * 255) + random.randint(-4, 4) for v in base]; d.rectangle([0, i * h, S - 1, i * h + h - 1], fill=tuple(c))
        for k in range(120): x = random.randint(0, S - 1); y = i * h + random.randint(0, h - 1); g = random.randint(-10, 6); d.point((x, y), fill=tuple(max(0, min(255, v + g)) for v in c))
        sh = [int(v * 255 * line[0]) for v in base]; d.line([(0, i * h + h - 1), (S, i * h + h - 1)], fill=tuple(sh), width=3)
        d.line([(0, i * h + h - 4), (S, i * h + h - 4)], fill=tuple(min(255, v + 10) for v in c), width=1)
    for x in (0, 255): d.line([(x, 0), (x, S)], fill=tuple(int(v * 255 * 0.88) for v in base), width=2)
    im.save(p); return p
def tex_noise(name, base, amp=10, lines=0):
    p = os.path.join(TEX, name + ".png"); S = 512; c0 = [int(v * 255) for v in base]; im = Image.new("RGB", (S, S), tuple(c0)); d = ImageDraw.Draw(im)
    for k in range(9000): x, y = random.randint(0, S - 1), random.randint(0, S - 1); g = random.randint(-amp, amp); d.point((x, y), fill=tuple(max(0, min(255, v + g)) for v in c0))
    for k in range(40):   # 雨だれの筋
        x = random.randint(0, S - 1); y0 = random.randint(0, S // 2); d.line([(x, y0), (x + random.randint(-2, 2), y0 + random.randint(40, 200))], fill=tuple(max(0, v - random.randint(6, 18)) for v in c0), width=random.randint(1, 3))
    for i in range(lines): y = i * S // lines; d.line([(0, y), (S, y)], fill=tuple(max(0, v - 30) for v in c0), width=2)
    im.save(p); return p
def tex_roof(name, base, kawara=False):
    p = os.path.join(TEX, name + ".png"); S = 512; im = Image.new("RGB", (S, S)); d = ImageDraw.Draw(im); c0 = [int(v * 255) for v in base]
    if kawara:   # 瓦: 横の段と、丸い山の陰
        for i in range(16):
            for j in range(16):
                c = [max(0, min(255, v + random.randint(-8, 8))) for v in c0]; x, y = j * 32, i * 32
                d.rectangle([x, y, x + 31, y + 31], fill=tuple(c)); d.ellipse([x + 2, y - 8, x + 29, y + 22], fill=tuple(min(255, v + 18) for v in c)); d.line([(x, y + 31), (x + 31, y + 31)], fill=tuple(max(0, v - 45) for v in c), width=3)
    else:        # 金属の屋根（縦はぜ）
        d.rectangle([0, 0, S, S], fill=tuple(c0))
        for j in range(0, S, 32): d.line([(j, 0), (j, S)], fill=tuple(min(255, v + 28) for v in c0), width=3); d.line([(j + 3, 0), (j + 3, S)], fill=tuple(max(0, v - 18) for v in c0), width=2)
    im.save(p); return p
def tex_door(name, base, win=False):
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (128, 256), tuple(int(v * 255) for v in base)); d = ImageDraw.Draw(im)
    d.rectangle([6, 6, 121, 249], outline=tuple(int(v * 200) for v in base), width=3)
    if win: d.rectangle([30, 30, 98, 120], fill=(70, 80, 88))
    d.rectangle([98, 128, 112, 140], fill=(190, 190, 185)); d.rectangle([56, 196, 72, 202], fill=(60, 60, 60))   # 取っ手・新聞受け
    im.save(p); return p
def tex_plate(name, text, sub=""):
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (512, 160), (236, 232, 220)); d = ImageDraw.Draw(im)
    d.rectangle([4, 4, 507, 155], outline=(90, 80, 60), width=6); fit(d, text, 256, 64, 470, 64, (40, 36, 30))
    if sub: fit(d, sub, 256, 124, 460, 30, (90, 80, 60))
    im.save(p); return p
def tex_mailbox():
    p = os.path.join(TEX, "mailbox.png"); im = Image.new("RGB", (512, 256), (200, 200, 196)); d = ImageDraw.Draw(im)
    for r in range(2):
        for c in range(4):
            x, y = 8 + c * 126, 8 + r * 124; d.rectangle([x, y, x + 116, y + 114], fill=(214, 214, 210), outline=(120, 120, 118), width=3)
            d.rectangle([x + 20, y + 20, x + 96, y + 30], fill=(40, 40, 40)); d.text((x + 40, y + 60), str((r + 1) * 100 + c + 1), font=font(26), fill=(60, 60, 60))
    im.save(p); return p

# ---------- 材質 ----------
WIN = mat("win", (0.16, 0.2, 0.23), 0.08, 0.3)             # 窓ガラス（夜はゲームが光らせる）
WINF = mat("winframe", (0.72, 0.72, 0.70), 0.35, 0.6)      # アルミの窓枠
CONC = mat("conc", img=tex_noise("conc", (0.62, 0.61, 0.58), 12), rough=0.9)
STEEL = mat("steel", (0.30, 0.31, 0.30), 0.5, 0.5)
STEEL_L = mat("steel_l", (0.78, 0.77, 0.72), 0.5, 0.4)
GUTTER = mat("gutter", (0.55, 0.55, 0.52), 0.5)
DARK = mat("dk", (0.09, 0.09, 0.09), 0.6)
ACU = mat("acu", (0.86, 0.86, 0.83), 0.5)
GRASS = mat("grass", img=tex_noise("grass", (0.24, 0.33, 0.17), 22), rough=1.0)
ASPH = K.surface("asphalt-weathered-neutral", 4.0, 384, rough=1.0, q=72)   # v315: CC0 の本物の路面・土間の絵
CONCG = K.surface("ground-concrete-broom-finish", 2.0, 512, rough=0.95)   # 地面の土間コンクリート（刷毛引き）
HVAC = "building-hvac-service-kit"
def ac(x, y, z, ry, pipe=True):   # 床置きの室外機（pipe: 壁に沿う配管カバー。窓の前に置く時は付けない）
    K.kit(HVAC, "ACF", x, y, z, ry, drop=("FanGuardWire",) + (() if pipe else ("PipeCover", "PipeCoverCap")), col=lambda p: None, ratio=0.25)
def meters(x, y, z, ry=0.0):   # 電気とガスのメーター
    K.kit(HVAC, "MT", x, y, z, ry, col=lambda p: None, ratio=0.15)
LINE = mat("pline", (0.9, 0.9, 0.86), 0.8)
def fr(o):   # v323: 敷地が建物だけの時にゲームが隠す、建物の前の物（地面・屋根・線）。焼いた後に FRONT_base に分ける
    o["front"] = 1; return o
def lot2(x0, x1, z0, z1, zcut, m, rep, name):   # v323: 地面を、建物だけの敷地に入る所（zcut まで）と前の所に分ける
    floor_plane(x0, x1, z0, zcut, 0.02, m, rep, name); fr(floor_plane(x0, x1, zcut, z1, 0.02, m, rep, name + "_f"))
def decal_img(name, w, crop=False):   # v323: CC0 のデカール（看板・シール）を JPEG にする。透明の余白は白で埋める
    im = Image.open(os.path.join(K.CC0DIR, "decals", name, name + ".png")).convert("RGBA")
    if crop: im = im.crop(im.getbbox())
    bg = Image.new("RGBA", im.size, (246, 246, 242, 255)); bg.alpha_composite(im); im = bg.convert("RGB")
    im = im.resize((w, max(8, int(w * im.size[1] / im.size[0]))), Image.LANCZOS); p = os.path.join(TEX, "dec_" + name[:40] + ".jpg"); im.save(p, quality=88); K.USED.append("decal/" + name); return p, im.size
def gomi_station(x, z, ry=0.0):   # v323: ごみ置き場（月・木の朝だけ、ごみの山にかぶせたカラスよけネット。ルールの看板は常に）
    K.kit("town-garbage-bag-pile", "GBN", x, 0.035, z, ry, loose=("CrowNet",), front=True, ratio=0.35, maxtex=256)
    for (bx, bz, br) in ((-0.62, 1.2, 0.25), (0.05, 1.22, -0.35), (0.62, 1.16, 0.6)):   # ネットからはみ出したごみ袋（ネットと同じ時だけ見える）
        K.kit("town-garbage-bag-pile", "GB", x + bx, 0.035, z + bz, br, loose=("Bag",), front=True, ratio=0.5, maxtex=256)
    p, (w, h) = decal_img("town-sign-garbage-rules-night-20261016-170006", 192)
    fr(box(0.05, 1.45, 0.05, x, 0.725, z - 0.03, STEEL, 1.0, "gsignpost"))   # 看板はネットの奥の柱に（ry=0 で置く）
    fr(panel(0.36, 0.36 * h / w, x, 1.12, z + 0.005, 0.0, mat("gsign", img=p, rough=0.6), "gsign", bake=True))
    col(x - 0.06, x + 0.06, z - 0.09, z + 0.03)   # 当たりは看板の柱だけ（ネットはごみの日しか出ないので）
def bike_rack(x, z, ry=0.0):   # v323: 自転車ラック（3 台ぶん）
    K.kit("japan-bicycle-parking-rack-kit", ("RackLoop", "RackPad", "RackPlate", "RackRearStop"), x, 0.02, z, ry, front=True, ratio=0.3, maxtex=128)
LAMP = mat("doorlamp", (1.0, 0.95, 0.8), 0.4, em=0.0)

def quad(name, pts, m, rep=1.0):
    # 4 点（ゲームの座標・反時計回りが表）の板。UV は大きさに合わせる
    a, b, c, dd = pts; U = [(0, 0), (math.dist(a, b) / rep, 0), (math.dist(a, b) / rep, math.dist(b, c) / rep), (0, math.dist(b, c) / rep)]
    o = addmesh(name, [B(*a), B(*b), B(*c), B(*dd)], [(0, 1, 2, 3)], U, m); o["rep"] = rep; return o
def gable(x0, x1, z0, z1, y0, rise, m, over=0.45, along_x=True, th=0.12):
    # 切妻屋根（棟は x 方向）。両面と、軒先の厚み
    if along_x:
        zc = (z0 + z1) / 2; xa, xb = x0 - over, x1 + over; za, zb = z0 - over, z1 + over; yt = y0 + rise
        quad("roof_f", [(xa, y0, zb), (xb, y0, zb), (xb, yt, zc), (xa, yt, zc)], m, 1.0)
        quad("roof_b", [(xb, y0, za), (xa, y0, za), (xa, yt, zc), (xb, yt, zc)], m, 1.0)
        quad("roof_fu", [(xa, y0 - th, zb), (xa, yt - th, zc), (xb, yt - th, zc), (xb, y0 - th, zb)], DARK)   # 軒裏
        quad("roof_bu", [(xb, y0 - th, za), (xb, yt - th, zc), (xa, yt - th, zc), (xa, y0 - th, za)], DARK)
        box(xb - xa, th, 0.04, (xa + xb) / 2, y0 - th / 2, zb, GUTTER, 1.0, "fascia"); box(xb - xa, th, 0.04, (xa + xb) / 2, y0 - th / 2, za, GUTTER, 1.0, "fascia")
        cyl(0.06, 0.1, xa + 0.1, y0 - 0.2, zb + 0.06, GUTTER, 8, "gutter")
        return yt
def gable_wall(x, z0, z1, y0, rise, m, side):
    # 妻壁の三角（x の位置、side=+1 は +x 向き）
    zc = (z0 + z1) / 2; V = [B(x, y0, z1), B(x, y0, z0), B(x, y0 + rise, zc)] if side > 0 else [B(x, y0, z0), B(x, y0, z1), B(x, y0 + rise, zc)]
    addmesh("gablewall", V, [(0, 1, 2)], [(0, 0), (z1 - z0, 0), ((z1 - z0) / 2, rise)], m)
def window(x, y, z, w, h, face=1, frame=WINF, grille=False, axis="z"):
    # 壁の面（axis="z" なら z = 一定の面、face=+1 は +z 向き）に窓
    if axis == "z":
        box(w + 0.08, h + 0.08, 0.06, x, y, z + face * 0.02, frame, 1.0, "wframe"); panel(w, h, x, y, z + face * 0.055, 0 if face > 0 else math.pi, WIN, "glass", bake=True)
        box(0.03, h, 0.04, x, y, z + face * 0.06, frame, 1.0, "wmull")
        if grille:
            for k in range(-3, 4): box(0.025, h + 0.1, 0.03, x + k * w / 7, y, z + face * 0.13, frame, 1.0, "grille")
        box(w + 0.16, 0.04, 0.12, x, y - h / 2 - 0.06, z + face * 0.06, frame, 1.0, "sill")
    else:
        box(0.06, h + 0.08, w + 0.08, x + face * 0.02, y, z, frame, 1.0, "wframe"); panel(w, h, x + face * 0.055, y, z, math.pi / 2 if face > 0 else -math.pi / 2, WIN, "glass", bake=True)
def door(x, y, z, m, face=1, w=0.82, h=2.0):
    box(w + 0.1, h + 0.06, 0.08, x, y + h / 2 + 0.02, z + face * 0.02, WINF, 1.0, "dframe"); panel(w, h, x, y + h / 2, z + face * 0.065, 0 if face > 0 else math.pi, m, "door", bake=True)
def railing(x0, x1, z, y, h=1.05, face=1, bars=True):
    box(x1 - x0, 0.05, 0.06, (x0 + x1) / 2, y + h, z, STEEL_L, 1.0, "rtop")
    box(x1 - x0, 0.04, 0.04, (x0 + x1) / 2, y + 0.12, z, STEEL_L, 1.0, "rbot")
    n = int((x1 - x0) / 0.12)
    if bars:
        for k in range(n + 1): box(0.022, h - 0.12, 0.022, x0 + k * (x1 - x0) / n, y + 0.06 + (h - 0.12) / 2 + 0.06, z, STEEL_L, 1.0, "rbar")
def ac_unit(x, y, z, ry=0):
    box(0.78, 0.55, 0.28, x, y + 0.275, z, ACU, 1.0, "ac"); panel(0.42, 0.42, x - 0.12, y + 0.28, z + 0.15, ry, DARK, "acfan", bake=True)
def meter(x, y, z):
    box(0.3, 0.42, 0.12, x, y, z, mat("meter", (0.82, 0.82, 0.8), 0.4), 1.0, "meter")

def build_apt2():
    W, D, FH = 12.8, 5.8, 2.75; X0, X1 = -W / 2, W / 2; ZB, ZF = -3.6, -3.6 + D   # 建物: z −3.6〜2.2、外廊下 2.2〜3.4
    ZC = ZF + 1.2
    sid = K.surface("wall-siding-tile-pattern", 0.91, 512)
    found = CONC
    box(W, 0.4, D, 0, 0.2, (ZB + ZF) / 2, found, 1.0, "found")
    box(W, FH * 2 - 0.4, D, 0, 0.4 + (FH * 2 - 0.4) / 2, (ZB + ZF) / 2, sid, 1.0, "walls")
    box(W + 0.02, 0.12, D + 0.02, 0, FH, (ZB + ZF) / 2, mat("band", (0.62, 0.6, 0.55), 0.7), 1.0, "band")   # 1 階と 2 階の境の帯
    col(X0, X1, ZB, ZF)
    # 外廊下（2 階）と柱、手すり
    box(W + 1.6, 0.16, 1.2, 0.8, FH - 0.08, ZF + 0.6, CONC, 1.0, "corridor")
    for x in (X0 + 0.15, -2.1, 2.1, X1 + 1.45):
        box(0.12, FH - 0.16, 0.12, x, (FH - 0.16) / 2, ZC - 0.1, STEEL, 1.0, "post"); col(x - 0.1, x + 0.1, ZC - 0.2, ZC)
    railing(X0, X1 + 1.6, ZC - 0.05, FH)
    box(W + 1.6, 0.1, 1.3, 0.8, FH * 2 + 0.05, ZF + 0.6, CONC, 1.0, "corrroof")   # 廊下の上のひさし
    # 外階段（右端、裏から表へ上がる）
    sx = X1 + 0.8; n = 15; zs0, zs1 = -2.2, ZF + 0.1
    for k in range(n):
        y = (k + 1) * FH / n; z = zs0 + (zs1 - zs0) * k / n
        box(1.0, 0.04, 0.3, sx, y - 0.02, z + 0.15, STEEL, 1.0, "step")
    for sxx in (sx - 0.52, sx + 0.52):   # 側桁（斜めの板）。両面
        a, b, c, d = (sxx, -0.1, zs0), (sxx, FH - 0.1, zs1), (sxx, FH + 0.18, zs1), (sxx, 0.18, zs0)
        quad("stringer", [a, b, c, d], STEEL); quad("stringer", [d, c, b, a], STEEL)
    for t in range(0, 11):
        z = zs0 + (zs1 - zs0) * t / 10; y = FH * t / 10; box(0.03, 1.0, 0.03, sx + 0.52, y + 0.5, z, STEEL_L, 1.0, "srail")
    box(1.6, 0.16, 1.4, sx, FH - 0.08, ZF + 0.6, CONC, 1.0, "landing")
    col(sx - 0.55, sx + 0.55, zs0 + 0.8, zs1)
    INFO["spots"].append({"k": "stair", "x": sx, "z": zs0 - 0.6, "yaw": 0.0})
    # 戸: 1 階（z=ZF）と 2 階（廊下）各 4 戸。扉の横に台所の格子窓・メーター・照明
    for fl in (0, 1):
        y = 0.4 if fl == 0 else FH
        for i, x in enumerate((-4.8, -1.6, 1.6, 4.8)):
            door(x - 0.55, y, ZF, mat("door_apt", img=tex_door("door_apt", (0.62, 0.55, 0.45)), rough=0.5), 1)
            window(x + 0.65, y + 1.35, ZF, 0.7, 0.55, 1, grille=True)
            meters(x + 1.3, 0.0 if fl == 0 else y, ZF)   # 1 階は配管を地面から
            box(0.12, 0.12, 0.1, x - 0.05, y + 2.25, ZF + 0.06, LAMP, 1.0, "dlamp")
            INFO["doors"].append({"fl": fl, "x": x - 0.55, "y": y, "z": ZF + 0.9 if fl == 0 else ZF + 0.6, "fz": ZF, "yaw": math.pi, "unit": (fl + 1) * 100 + i + 1})
    # 裏（ベランダ側）: 掃き出し窓とベランダ、室外機
    for fl in (0, 1):
        y = 0.4 if fl == 0 else FH
        for x in (-4.8, -1.6, 1.6, 4.8):
            window(x, y + 1.05, ZB, 1.6, 1.8, -1)
            if fl == 1:
                box(3.0, 0.12, 0.9, x, FH - 0.02, ZB - 0.45, CONC, 1.0, "balc"); railing(x - 1.5, x + 1.5, ZB - 0.88, FH, 1.0, -1)
                ac(x + 0.9, FH + 0.04, ZB, math.pi, pipe=False)   # 窓の右下、ベランダの床の上
            elif x < 4.0:
                ac(x + 1.45, 0.0, ZB, math.pi)   # 窓と窓の間（配管カバーは窓の水切りに当たらない位置）
            else:
                ac(X1, 0.0, ZB + 0.65, math.pi / 2)   # 右端の住戸は妻側の壁（窓の右は狭いので）
    # 横の窓・屋根・妻壁
    for sd, xx in ((1, X1), (-1, X0)):
        window(xx, 1.75, (ZB + ZF) / 2, 0.6, 0.9, sd, axis="x"); window(xx, FH + 1.35, (ZB + ZF) / 2, 0.6, 0.9, sd, axis="x")
    roofM = mat("roof_apt", img=tex_roof("roof_apt", (0.25, 0.28, 0.32)), rough=0.6, metal=0.3)
    gable(X0, X1, ZB, ZF, FH * 2, 0.9, roofM)
    gable_wall(X1, ZB, ZF, FH * 2, 0.9, sid, 1); gable_wall(X0, ZB, ZF, FH * 2, 0.9, sid, -1)
    # 集合郵便受けと、建物の名前の板
    K.kit("town-mailbox-delivery-locker-kit", "MBX", sx - 0.2, 0.05, ZC + 0.35, 0.0, ratio=0.25); K.kit("town-mailbox-delivery-locker-kit", "DLKA", sx + 0.65, 0.05, ZC + 0.35, 0.0)
    col(sx - 0.72, sx + 0.92, ZC + 0.33, ZC + 1.0)
    panel(1.4, 0.44, X0 - 0.02, FH * 2 - 0.6, ZF - 0.9, -math.pi / 2, mat("plate", img=tex_plate("plate_apt", "ハイツ桃園", "Heights MOMOZONO"), rough=0.6), "plate", bake=True)
    # 前の土間と駐車場（2 台ぶん + 自転車置き場）
    box(W + 2.6, 0.05, 1.4, 0.8, 0.025, ZC + 0.6, CONCG, 2.0, "apron")
    fr(floor_plane(X0 - 0.4, X1 + 2.2, ZC + 1.3, ZC + 6.6, 0.02, ASPH, 4.0, "lot"))   # v323: 前の物は敷地が狭い時に隠す
    for x in (-5.5, -3.0, -0.5, 2.0): fr(box(0.1, 0.01, 4.6, x, 0.035, ZC + 3.9, LINE, 1.0, "pline"))
    fr(box(3.2, 0.06, 1.8, 4.6, 2.2, ZC + 2.3, mat("cycleroof", (0.75, 0.78, 0.8), 0.4, 0.3), 1.0, "cycleroof"))
    for x in (3.1, 6.1): fr(box(0.07, 2.2, 0.07, x, 1.1, ZC + 1.5, STEEL, 1.0, "cpost"))
    for x in (3.85, 5.35): bike_rack(x, ZC + 1.6)   # v323: 屋根の下の自転車ラック（後ろの止めを建物の側に）
    col(3.1, 6.1, ZC + 1.6, ZC + 2.25)
    gomi_station(0.75, ZC + 5.0)   # v323: 使わない 3 台目の駐車枠の道路側のごみ置き場（収集の車の側）
    INFO["park"] = [{"x": -4.25, "z": ZC + 3.9, "yaw": math.pi}, {"x": -1.75, "z": ZC + 3.9, "yaw": math.pi}]
    INFO["size"] = [round(W + 3.2, 2), round(ZC + 6.8 - ZB + 1.2, 2)]; INFO["zfront"] = round(ZC + 6.6, 2); INFO["zfront0"] = round(ZC + 1.4, 2); INFO["zback"] = round(ZB - 1.1, 2); INFO["xmin"] = round(X0 - 0.6, 2); INFO["xmax"] = round(X1 + 2.4, 2)
    INFO["cams"] = [((0, 4, ZC + 14), (-8, 0)), ((14, 6, ZC + 9), (-12, 50)), ((-6, 3, ZB - 8), (-6, 210))]

def build_apt5():
    W, D, FH, NF = 15.0, 8.4, 2.9, 5; X0, X1 = -W / 2, W / 2; ZB, ZF = -4.6, -4.6 + D; ZC = ZF + 1.3
    rc = K.surface("rough-plaster-warm-gray", 4.0, 512, rough=0.9, q=80)
    box(W, FH * NF + 0.4, D, 0, (FH * NF + 0.4) / 2, (ZB + ZF) / 2, rc, 1.0, "walls"); col(X0, X1, ZB, ZF)
    for f in range(1, NF + 1): box(W + 0.04, 0.14, D + 0.04, 0, f * FH + 0.02, (ZB + ZF) / 2, mat("band5", (0.70, 0.68, 0.62), 0.8), 1.0, "band")
    # 外廊下（2〜5 階）: 腰壁（コンクリート）
    for f in range(1, NF):
        y = f * FH; box(W, 0.2, 1.3, 0, y - 0.1, ZF + 0.65, CONC, 1.0, "corr"); box(W, 1.05, 0.14, 0, y + 0.52, ZC - 0.07, rc, 1.0, "parapet")
    for x in (X0 + 0.2, 0, X1 - 0.2): box(0.35, FH, 0.35, x, FH / 2, ZC - 0.18, rc, 1.0, "pil"); col(x - 0.2, x + 0.2, ZC - 0.35, ZC)
    # 階段室（右端の外）
    box(2.6, FH * NF + 1.0, 3.6, X1 + 1.3, (FH * NF + 1.0) / 2, ZF - 0.8, rc, 1.0, "stairhall"); col(X1, X1 + 2.6, ZF - 2.6, ZF + 1.0)
    for f in range(NF): window(X1 + 2.6, f * FH + 1.9, ZF - 0.8, 0.9, 0.9, 1, axis="x", grille=False)
    door(X1 + 1.3, 0, ZF + 1.0, mat("door_ent", img=tex_door("door_ent", (0.35, 0.35, 0.36), True), rough=0.4), 1, 1.1, 2.1)
    INFO["spots"].append({"k": "entry", "x": X1 + 1.3, "z": ZF + 1.9, "yaw": math.pi})
    for f in range(NF):
        y = f * FH + (0 if f else 0.2)
        for i, x in enumerate((-5.6, -1.9, 1.9, 5.6)):
            door(x - 0.6, y, ZF, mat("door_rc", img=tex_door("door_rc", (0.48, 0.42, 0.36)), rough=0.5), 1)
            window(x + 0.7, y + 1.4, ZF, 0.8, 0.6, 1, grille=True); meter(x + 1.35, y + 1.55, ZF + 0.07)
            INFO["doors"].append({"fl": f, "x": x - 0.6, "y": y, "z": ZF + 0.8, "fz": ZF, "yaw": math.pi, "unit": (f + 1) * 100 + i + 1})
            window(x, y + 1.1, ZB, 2.0, 1.9, -1)
            if f: box(3.6, 0.15, 1.1, x, y - 0.05, ZB - 0.55, CONC, 1.0, "balc"); box(3.6, 1.0, 0.1, x, y + 0.5, ZB - 1.08, rc, 1.0, "bwall"); ac_unit(x + 1.2, y + 0.05, ZB - 0.3, math.pi)   # 腰壁にほぼ隠れるので軽い箱のまま
    box(W + 0.6, 0.5, D + 0.6, 0, FH * NF + 0.65, (ZB + ZF) / 2, rc, 1.0, "parapet_top")
    panel(2.0, 0.5, X1 + 2.62, 3.2, ZF + 0.2, math.pi / 2, mat("plate5", img=tex_plate("plate_rc", "第二清輝マンション", "SEIKI MANSION No.2"), rough=0.6), "plate", bake=True)
    lot2(X0 - 0.4, X1 + 3.0, ZC, ZC + 6.0, ZC + 1.0, ASPH, 4.0, "lot")   # v323: 前の所は敷地が狭い時に隠す
    for x in (-5.0, -2.5, 0.0, 2.5, 5.0): fr(box(0.1, 0.01, 4.6, x, 0.035, ZC + 3.2, LINE, 1.0, "pline"))
    for x in (5.85, 7.33): bike_rack(x, ZC + 1.1)   # v323: 階段室の入口の左に自転車ラック（扉の枠から離す）
    col(5.11, 8.07, ZC + 1.1, ZC + 1.75)
    gomi_station(-6.4, ZC + 4.4)   # v323: 左の端の道路側のごみ置き場
    INFO["park"] = [{"x": -3.75, "z": ZC + 3.2, "yaw": math.pi}]
    INFO["size"] = [round(W + 4.2, 2), round(ZC + 6.2 - ZB + 1.6, 2)]; INFO["zfront"] = round(ZC + 6.0, 2); INFO["zfront0"] = round(ZC + 1.0, 2); INFO["zback"] = round(ZB - 1.4, 2); INFO["xmin"] = round(X0 - 0.6, 2); INFO["xmax"] = round(X1 + 3.2, 2)
    INFO["cams"] = [((0, 6, ZC + 22), (-10, 0)), ((18, 8, ZC + 14), (-12, 50)), ((0, 6, ZB - 16), (-10, 180))]

def build_nagaya():
    W, D, H = 14.4, 6.2, 2.7; X0, X1 = -W / 2, W / 2; ZB, ZF = -3.1, 3.1
    wall = K.surface("rough-plaster-warm-gray", 4.0, 512, rough=0.95, q=80)
    board = K.surface("wood-yakisugi-board", 1.8, 512, rough=0.9)   # v323: 腰の板壁を CC0 の焼杉に
    HISA = K.surface("metal-corrugated-sheet-painted", 1.02, 256, rough=0.55, relief=0.5)   # v323: 玄関のひさしを波板トタンに
    box(W, 0.35, D, 0, 0.175, 0, CONC, 1.0, "found")
    box(W, 1.0, D, 0, 0.85, 0, board, 1.8, "lowwall"); box(W, H - 1.35, D, 0, 1.35 + (H - 1.35) / 2, 0, wall, 1.0, "wall"); col(X0, X1, ZB, ZF)
    for i, x in enumerate((-4.8, 0.0, 4.8)):
        # 玄関の引き戸（格子のガラス戸）・小さいひさし・表札
        box(1.7, 2.0, 0.08, x - 0.7, 0.35 + 1.0, ZF + 0.02, WINF, 1.0, "hikido"); panel(1.6, 1.9, x - 0.7, 1.32, ZF + 0.07, 0, WIN, "glass", bake=True)
        for k in range(-3, 4): box(0.03, 1.9, 0.03, x - 0.7 + k * 0.23, 1.32, ZF + 0.1, WINF, 1.0, "koshi")
        box(2.3, 0.06, 0.7, x - 0.7, 2.5, ZF + 0.35, HISA, 1.02, "hisashi")
        window(x + 1.2, 1.6, ZF, 1.4, 0.9, 1, grille=True)
        box(0.12, 0.12, 0.1, x - 1.75, 2.15, ZF + 0.06, LAMP, 1.0, "dlamp")
        INFO["doors"].append({"fl": 0, "x": x - 0.7, "y": 0.35, "z": ZF + 0.9, "fz": ZF, "yaw": math.pi, "unit": i + 1})
        window(x, 1.4, ZB, 2.4, 1.5, -1)
        K.kit("town-alley-potted-plant-cluster", "PMS", x + 0.85, 0.02, ZF + 0.02, 0.0, ratio=0.2, maxtex=128); K.kit("town-alley-potted-plant-cluster", "PSG", x + 1.45, 0.02, ZF + 0.02, 0.0, ratio=0.2, maxtex=128)
        meters(x + 2.15, 0.02, ZF); ac(x + 1.85, 0.0, ZB, math.pi)
        K.kit("town-house-service-yard-kit", "LPG", x - 1.88, 0.0, ZB, math.pi, drop=("Chains", "FootRings", "Handwheels", "OutletStub", "ValveNecks", "Valves", "Pad", "StandPlates", "StandPosts", "StandRails"), ratio=0.22, maxtex=256)   # 台は外して壁ぎわに。室外機と同じく当たりは付けない（裏の端は空き地を調べる点の外）   # v323: 裏のプロパンボンベ（2 本）
    kw = K.surface("building-roof-tile-kawara-ibushi", 2.12, 512, rough=0.7, relief=0.6)   # 丸い山の陰を焼き込む
    gable(X0, X1, ZB, ZF, H, 1.4, kw, 0.6); gable_wall(X1, ZB, ZF, H, 1.4, wall, 1); gable_wall(X0, ZB, ZF, H, 1.4, wall, -1)
    box(W + 1.4, 0.22, 0.26, 0, H + 1.45, 0, mat("ridge", (0.28, 0.29, 0.3), 0.6), 1.0, "ridge")
    lot2(X0 - 0.5, X1 + 0.5, ZF, ZF + 5.4, ZF + 1.2, CONCG, 2.0, "lot")   # v323: 前の所は敷地が狭い時に隠す
    for x in (X0 + 0.3, X1 + 0.15): box(0.6, 0.9, 0.5, x, 0.45, ZF + 0.6, mat("bin", (0.25, 0.4, 0.55), 0.6), 1.0, "bin")   # v315: 右はメーターの前をふさがないよう端へ
    INFO["park"] = [{"x": 0.0, "z": ZF + 3.0, "yaw": math.pi / 2}]
    INFO["size"] = [round(W + 1.2, 2), round(ZF + 5.6 - ZB + 1.2, 2)]; INFO["zfront"] = round(ZF + 5.4, 2); INFO["zfront0"] = round(ZF + 1.2, 2); INFO["zback"] = round(ZB - 1.0, 2); INFO["xmin"] = round(X0 - 0.7, 2); INFO["xmax"] = round(X1 + 0.7, 2)
    INFO["cams"] = [((0, 3, ZF + 13), (-6, 0)), ((12, 5, ZF + 8), (-12, 50)), ((0, 3, ZB - 10), (-6, 180))]

def build_house2():
    W, D, FH = 9.1, 7.3, 2.9; X0, X1 = -W / 2 - 1.2, W / 2 - 1.2; ZB, ZF = -4.4, -4.4 + D
    sid = K.surface("building-fiber-cement", 1.0, 512, rough=0.7)
    acc = K.surface("wall-siding-woodgrain-pattern-muted-brown", 1.82, 512, rough=0.7)
    xc = (X0 + X1) / 2; zc = (ZB + ZF) / 2
    box(W, 0.45, D, xc, 0.225, zc, CONC, 1.0, "found")
    box(W, FH * 2 - 0.45 + 0.1, D, xc, 0.45 + (FH * 2 - 0.35) / 2, zc, sid, 1.0, "walls"); col(X0, X1, ZB, ZF)
    box(3.2, FH * 2 - 0.4, 0.06, X0 + 1.8, 0.45 + (FH * 2 - 0.4) / 2, ZF + 0.03, acc, 1.0, "accent")
    # 玄関（ひさし・照明・表札の台）、窓、2 階のバルコニー
    door(X0 + 1.8, 0.45, ZF + 0.05, mat("door_h", img=tex_door("door_h", (0.33, 0.24, 0.16)), rough=0.5), 1, 1.0, 2.2)
    box(1.8, 0.08, 1.0, X0 + 1.8, 2.85, ZF + 0.5, mat("canopy", (0.25, 0.25, 0.26), 0.5, 0.3), 1.0, "canopy")
    box(0.12, 0.12, 0.1, X0 + 0.9, 2.3, ZF + 0.1, LAMP, 1.0, "dlamp")
    INFO["doors"].append({"fl": 0, "x": X0 + 1.8, "y": 0.45, "z": ZF + 1.0, "fz": ZF + 0.05, "yaw": math.pi, "unit": 1})
    for (x, y, w, h) in ((X0 + 5.0, 1.55, 2.6, 2.0), (X0 + 4.2, FH + 1.6, 1.6, 1.2), (X0 + 7.3, FH + 1.6, 1.2, 1.2), (X0 + 1.8, FH + 1.7, 0.8, 0.9)):
        window(x, y, ZF + 0.03, w, h, 1)
    box(3.6, 0.15, 1.0, X0 + 5.6, FH + 0.05, ZF + 0.5, CONC, 1.0, "balc"); box(3.6, 1.0, 0.08, X0 + 5.6, FH + 0.6, ZF + 1.0, mat("balcw", (0.9, 0.9, 0.88), 0.5), 1.0, "balcw")
    for (x, y) in ((xc - 2.0, 1.6), (xc + 1.8, 1.6), (xc - 2.0, FH + 1.6), (xc + 1.8, FH + 1.6)): window(x, y, ZB - 0.03, 1.6, 1.3, -1)
    for sd, xx in ((1, X1), (-1, X0)): window(xx, 1.6, zc, 0.8, 1.0, sd, axis="x"); window(xx, FH + 1.6, zc, 0.8, 1.0, sd, axis="x")
    ac(X1, 0.03, zc - 0.6, math.pi / 2); meters(X1, 0.0, zc + 1.6, math.pi / 2)
    roofM = mat("roof_h", img=tex_roof("roof_h", (0.18, 0.19, 0.21)), rough=0.6, metal=0.3)
    gable(X0, X1, ZB, ZF, FH * 2 + 0.1, 1.4, roofM, 0.5); gable_wall(X1, ZB, ZF, FH * 2 + 0.1, 1.4, sid, 1); gable_wall(X0, ZB, ZF, FH * 2 + 0.1, 1.4, sid, -1)
    # 車 2 台の駐車場（土間コンクリート）・庭・門柱
    floor_plane(X0 - 0.5, X1 + 2.3, ZF, ZF + 1.4, 0.03, CONCG, 2.0, "drive"); fr(floor_plane(X0 - 0.5, X1 + 2.3, ZF + 1.4, ZF + 6.0, 0.03, CONCG, 2.0, "drive_f"))   # 右は横の塀まで   # v323: 前の所は敷地が狭い時に隠す
    K.kit("town-house-carport-gatepost-kit", "CP2", X0 + 5.55, 0.03, ZF + 1.1, 0.0, colparts=("Posts",), col=lambda p: col(*p), scale=0.96, loose=("RoofPanels",), front=True)   # 屋根の高さ 2.7 m（バルコニーとひさしの下）
    K.kit("town-alley-potted-plant-cluster", "PLB", X0 + 0.55, 0.03, ZF + 0.08, 0.0, ratio=0.2, maxtex=128); K.kit("town-alley-potted-plant-cluster", "PSG", X0 + 3.05, 0.03, ZF + 0.08, 0.0, ratio=0.2, maxtex=128)
    floor_plane(X1 + 0.2, X1 + 2.2, ZB - 0.2, ZF, 0.03, GRASS, 3.0, "garden")
    # v323: 横の壁の前のエコキュート、庭の物置、庭の境のブロック塀、玄関の訪問販売お断りのシール
    # 背の高い物は、空き地を探す時に調べる範囲（x ≤ X1+2.3、z ≥ ZB−0.2）の内側に置く
    K.kit("town-house-service-yard-kit", "HPW", X1, 0.03, ZB + 1.7, math.pi / 2, drop=("HPW_Base", "StubCaps"), ratio=0.35, maxtex=256); col(X1, X1 + 0.82, ZB + 0.85, ZB + 2.55)   # 横の壁の前の奥（物置と室外機の間。庭の入口は広く空ける）
    K.kit("town-residential-outdoor-storage-shed", "SH", X1 + 1.05, 0.03, ZB, 0.0, drop=("InteriorShelf0", "InteriorShelf1"), ratio=0.6, maxtex=256); col(X1 + 0.27, X1 + 1.83, ZB, ZB + 0.8)
    for k in range(5): K.kit("town-concrete-block-wall-kit", "BW6L", X1 + 2.12, 0.0, ZB + 0.6 + 1.6 * k, math.pi / 2, ratio=1.0, maxtex=256)
    K.kit("town-concrete-block-wall-kit", "BW6S", X1 + 2.12, 0.0, ZB + 8.2, math.pi / 2, ratio=1.0, maxtex=256)
    col(X1 + 2.11, X1 + 2.31, ZB - 0.2, ZF, walk=True); col(X1 + 2.11, X1 + 2.31, ZF, ZB + 8.6)   # 車が来るのは土間の横の所だけ
    K.kit("town-concrete-block-wall-kit", "BW6L", X1 + 0.545, 0.0, ZB - 0.2, 0.0, ratio=1.0, maxtex=256); K.kit("town-concrete-block-wall-kit", "BW6S", X1 + 1.745, 0.0, ZB - 0.2, 0.0, ratio=1.0, maxtex=256)   # 横の塀のブロックの面までつなぐ
    col(X1 - 0.255, X1 + 2.15, ZB - 0.2, ZB - 0.02, walk=True)
    # 車の当たりは塀の外側 0.55 m と給湯器の駐車場側に点で置く（1 m の升目が庭の通り道に入らないように）
    # [x, z, 内側の x, 内側の z]: 外側の点が車道の升に当たる時は、ゲームが塀の線の上（内側）に置く
    INFO["carpts"] = [[round(X1 + 2.86, 2), round(z, 2), round(X1 + 2.21, 2), round(z, 2)] for z in [ZB - 0.6 + 0.9 * k for k in range(9)] if z <= ZF] + [[round(x, 2), round(ZB - 0.75, 2), round(x, 2), round(ZB - 0.11, 2)] for x in (X1 - 0.1, X1 + 0.8, X1 + 1.7, X1 + 2.6)]
    p, (w, h) = decal_img("signboard-no-solicitation-sales-refused", 256, crop=True)
    panel(0.2, 0.2 * h / w, X0 + 2.55, 1.45, ZF + 0.07, 0.0, mat("nosol", img=p, rough=0.5), "nosol", bake=True)
    K.kit("town-house-nameplate-intercom-panel", "GP", X0 + 0.2, 0.03, ZF + 5.4, 0.0, front=True, drop=("Nameplate_Artwork",)); col(X0 - 0.05, X0 + 0.45, ZF + 5.35, ZF + 5.85)
    INFO["gpname"] = {"x": round(X0 + 0.2, 3), "y": round(0.03 + 1.52, 3), "z": round(ZF + 5.4 + 0.27 + 0.004, 3), "w": 0.29, "h": 0.097}   # v323: 門柱の表札（名前はゲームが書く）
    INFO["park"] = [{"x": X0 + 4.4, "z": ZF + 3.4, "yaw": math.pi}, {"x": X0 + 6.7, "z": ZF + 3.4, "yaw": math.pi}]   # v315: カーポートの屋根の下
    INFO["size"] = [round(W + 4.2, 2), round(ZF + 6.2 - ZB + 1.0, 2)]; INFO["zfront"] = round(ZF + 6.0, 2); INFO["zfront0"] = round(ZF + 1.4, 2); INFO["zback"] = round(ZB - 0.9, 2); INFO["xmin"] = round(X0 - 0.6, 2); INFO["xmax"] = round(X1 + 3.2, 2)
    INFO["cams"] = [((0, 3, ZF + 13), (-6, 0)), ((10, 6, ZF + 9), (-12, 45)), ((xc, 3, ZB - 10), (-6, 180)), ((X1 + 8, 3, ZB - 5), (-8, 125))]

{"apt2": build_apt2, "apt5": build_apt5, "nagaya": build_nagaya, "house2": build_house2}[VAR]()

# ---------- 陰（AO）を焼いて書き出す ----------
def finish_ao():
    import numpy as np
    K.fix_uv(); K.to_jpeg(); K.join_props()
    for o in BAKE:   # v323: 前の物に印（焼いた後に分ける）
        if o.get("front"): vg = o.vertex_groups.new(name="FRONTV"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in bpy.context.scene.objects: o.select_set(o in BAKE)
    bpy.context.view_layer.objects.active = BAKE[0]; bpy.ops.object.join(); big = bpy.context.object; big.name = "HOME"
    uv2 = big.data.uv_layers.new(name="LM"); big.data.uv_layers.active = uv2
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, scale_to_bounds=True); bpy.ops.object.mode_set(mode="OBJECT")
    big.data.uv_layers.active = big.data.uv_layers["UVMap"]; big.data.uv_layers["UVMap"].active_render = True
    RES = int(os.environ.get("AORES", "1024")); img = bpy.data.images.new("ao", RES, RES, float_buffer=True)
    # 地面（光は遮らないが陰を受ける）
    gp = box(80, 0.02, 80, 0, -0.012, 0, mat("_ground", (0.5, 0.5, 0.5), 1.0), 1.0, "ground", bake=False); LOOSE.remove(gp)
    for m in big.data.materials:
        nt = m.node_tree; n = nt.nodes.new("ShaderNodeTexImage"); n.image = img; n.name = "BAKETARGET"; nt.nodes.active = n
        uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "LM"; nt.links.new(uvn.outputs["UV"], n.inputs["Vector"])
        uva = nt.nodes.new("ShaderNodeUVMap"); uva.uv_map = "UVMap"; a = nt.nodes.get("albedo")
        if a: nt.links.new(uva.outputs["UV"], a.inputs["Vector"])
    for o in sc.objects: o.select_set(o == big)
    bpy.context.view_layer.objects.active = big; sc.cycles.samples = SAMPLES; sc.render.bake.margin = 4
    sc.world.light_settings.distance = 3.0
    for o in K.NOSHADOW: o.hide_render = True   # 半透明の屋根は陰を落とさない
    bpy.ops.object.bake(type="AO", uv_layer="LM")
    for o in K.NOSHADOW: o.hide_render = False
    px = np.array(img.pixels[:], dtype=np.float32).reshape(RES, RES, 4)[::-1, :, :3]
    px = np.clip(0.35 + 0.65 * px, 0, 1)   # 陰は強すぎないように（太陽と空の光はゲーム側）
    AOP = os.path.splitext(OUT)[0] + "_ao.jpg"; Image.fromarray((px * 255 + 0.5).astype(np.uint8)).save(AOP, quality=88)
    for m in big.data.materials:
        for n in list(m.node_tree.nodes):
            if n.name == "BAKETARGET": m.node_tree.nodes.remove(n)
    bpy.data.objects.remove(gp)
    if big.vertex_groups.get("FRONTV"):   # v323: 前の物を FRONT_base に分ける（同じ陰の絵と UV のまま）
        for o in sc.objects: o.select_set(o == big)
        bpy.context.view_layer.objects.active = big; big.vertex_groups.active_index = big.vertex_groups["FRONTV"].index
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.vertex_group_select(); bpy.ops.mesh.separate(type="SELECTED"); bpy.ops.object.mode_set(mode="OBJECT")
        for o in sc.objects:
            if o.type == "MESH" and o != big and o.name.startswith("HOME"): o.name = "FRONT_base"
        for o in sc.objects:
            if o.type == "MESH" and o.vertex_groups.get("FRONTV"): o.vertex_groups.remove(o.vertex_groups["FRONTV"])
    cams = INFO.pop("cams", [])
    if PREV:   # 確かめ用の絵（昼の光）
        sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 4.0; so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(30))
        sc.world.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.7, 0.85, 1); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
        gp2 = box(60, 0.02, 60, 0, -0.012, 0, mat("_ground2", (0.35, 0.35, 0.34), 1.0), 1.0, "ground2", bake=False)
        cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 24
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.cycles.samples = 24; sc.view_settings.view_transform = "Standard"
        for k, (pos, rot) in enumerate(cams):
            co.location = B(*pos); co.rotation_euler = (math.radians(90 + rot[0]), 0, math.radians(rot[1])); sc.render.filepath = PREV.replace(".png", "_%d.png" % k); bpy.ops.render.render(write_still=True)
        for o in (co, so, gp2): bpy.data.objects.remove(o)
    json.dump(INFO, open(os.path.splitext(OUT)[0] + ".json", "w"))
    for o in sc.objects: o.select_set(o.type == "MESH")
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="AUTO", export_jpeg_quality=85, export_apply=True, export_texcoords=True, export_yup=True)
    print("glb bytes", os.path.getsize(OUT), "ao", os.path.getsize(AOP), "cc0", K.USED, "tris", sum(len(p.vertices) - 2 for o in sc.objects if o.type == "MESH" for p in o.data.polygons))
finish_ao()
