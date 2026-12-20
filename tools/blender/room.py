# 生活モードの家の中: マンション（man = 1LDK 約 40m²）・広い家（big = 2LDK〜 約 70m²、大きな窓）を Blender で作り、光と影を焼き込む。
# 使い方: python3 tools/blender/room.py man|big OUT.glb [preview.png] [samples]
# 座標: 玄関の扉が z = 0、奥（−z）が居間。窓の外の景色はゲームの方で時刻に合わせて描く（ここでは窓の穴だけ）
import os, sys, math, random
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("man", "big", "tower") else "man"
if len(sys.argv) > 1 and sys.argv[1] in ("man", "big", "tower"): sys.argv.pop(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
TOWER = VAR == "tower"   # v269: タワーマンション（天井が高く、床から天井までの窓）
BIG = VAR in ("big", "tower")
H = 2.7 if TOWER else 2.5 if BIG else 2.4
HX = 0.75                                   # 廊下の半幅
ZH = -4.0                                   # 廊下の終わり（居間の始まり）
LW, LD = (4.6, 7.0) if BIG else (3.2, 5.4)  # 居間の半幅・奥行き
ZL = ZH - LD                                # 窓の壁
BX = (LW, LW + 3.4)                         # 寝室の x の範囲（居間の右）
BZ = (ZH - 0.2, ZH - 4.2)                   # 寝室の z の範囲
oakT = os.path.join(TEX, "oak.png")
from PIL import Image, ImageDraw
im = Image.new("RGB", (512, 512)); d = ImageDraw.Draw(im)
for i in range(8):
    c = (118 if TOWER else 150) + random.randint(-12, 12)
    d.rectangle([0, i * 64, 511, i * 64 + 63], fill=(c + 25, c - 12, c - 60))
    for k in range(60): y = i * 64 + random.randint(2, 61); d.line([(random.randint(0, 400), y), (random.randint(100, 511), y)], fill=(c, c - 30, c - 75))
    d.line([(0, i * 64), (511, i * 64)], fill=(90, 62, 36), width=2); x0 = random.randint(0, 511); d.line([(x0, i * 64), (x0, i * 64 + 63)], fill=(100, 70, 42), width=2)
im.save(oakT)
oakM = mat("oak", img=oakT, rough=0.35); wallW = mat("roomwall", (0.93, 0.91, 0.87), 0.85); ceilW = mat("roomceil", (0.96, 0.96, 0.95), 0.9)
tileM = mat("genkan", (0.42, 0.40, 0.38), 0.6); doorM = mat("door", (0.55, 0.42, 0.30), 0.5); kitM = mat("kitchen", (0.96, 0.96, 0.95), 0.3); topM = mat("worktop", (0.22, 0.22, 0.24), 0.2, 0.3)
sofaM = mat("sofa", (0.22, 0.22, 0.24) if TOWER else (0.38, 0.42, 0.46) if not BIG else (0.66, 0.62, 0.56), 0.9); rugM = mat("rug", (0.74, 0.70, 0.62), 1.0); bedM = mat("bed", (0.95, 0.95, 0.94), 0.9); blankM = mat("blanket", (0.45, 0.56, 0.66), 0.9)
tvM = mat("tv", (0.03, 0.03, 0.04), 0.15, 0.2); curM = mat("curtain", (0.86, 0.82, 0.74), 1.0); leafM = mat("leaf2", (0.18, 0.38, 0.16), 0.8); potM = mat("pot", (0.85, 0.83, 0.79), 0.5)
lampW = mat("lampw", (1.0, 0.94, 0.82), em=12.0)
skyEm = mat("skyglow", (0.75, 0.82, 0.9), em=1.2)   # 窓から入る外の明るさ（焼くためだけ。ゲームでは窓の外を時刻で描く）
# 床・天井
floor_plane(-HX, HX, -0.9, 0, -0.12, tileM, 0.3, "genkan")
floor_plane(-HX, HX, ZH, -0.9, 0, oakM, 1.0, "hall"); floor_plane(-LW, LW, ZL, ZH, 0, oakM, 1.0, "ldk"); floor_plane(BX[0], BX[1], BZ[1], BZ[0], 0, oakM, 1.0, "bed_fl")
for x0, x1, z0, z1 in ((-HX, HX, ZH, 0), (-LW, LW, ZL, ZH), (BX[0], BX[1], BZ[1], BZ[0])): floor_plane(x0, x1, z0, z1, H, ceilW, 1.0, "ceil", down=True)
box(2 * HX, 0.12, 0.08, 0, -0.06, -0.9, oakM, 1.0, "step")
# 壁
def wall(x0, z0, x1, z1, h=H, m=wallW, y0=0.0):
    L = math.hypot(x1 - x0, z1 - z0)
    if abs(z1 - z0) < 1e-6: box(L, h, 0.12, (x0 + x1) / 2, y0 + h / 2, z0, m, 1.0, "wall")
    else: box(0.12, h, L, x0, y0 + h / 2, (z0 + z1) / 2, m, 1.0, "wall")
wall(-HX, 0.06, HX, 0.06); box(0.9, 2.0, 0.05, 0, 1.0, 0.0, doorM, 1.0, "frontdoor")
wall(-HX - 0.06, 0, -HX - 0.06, ZH); wall(HX + 0.06, 0, HX + 0.06, ZH)
for x0, x1 in ((-LW, -HX), (HX, LW)): wall(x0, ZH + 0.06, x1, ZH + 0.06)
wall(-LW - 0.06, ZH, -LW - 0.06, ZL)
# 右の壁（寝室への引き戸の口を開ける）と寝室
wall(LW + 0.06, ZH, LW + 0.06, BZ[0] - 0.9); wall(LW + 0.06, BZ[0] - 2.0, LW + 0.06, ZL)
box(0.12, H - 2.1, 1.1, LW + 0.06, 2.1 + (H - 2.1) / 2, BZ[0] - 1.45, wallW, 1.0, "lintel")
wall(BX[0], BZ[0] + 0.06, BX[1], BZ[0] + 0.06); wall(BX[0], BZ[1] - 0.06, BX[1], BZ[1] - 0.06); wall(BX[1] + 0.06, BZ[0], BX[1] + 0.06, BZ[1])
# 窓の壁（窓の穴をあけて、外の明るさの面を置く）
WW = LW - 0.15 if TOWER else LW - 0.4 if BIG else 1.8; WY0, WY1 = (0.02, H - 0.06) if TOWER else (0.05, H - 0.1) if BIG else (0.35, 2.2)
wall(-LW, ZL - 0.06, -WW, ZL - 0.06); wall(WW, ZL - 0.06, LW, ZL - 0.06)
box(2 * WW, WY0, 0.12, 0, WY0 / 2, ZL - 0.06, wallW, 1.0, "sill"); box(2 * WW, H - WY1, 0.12, 0, WY1 + (H - WY1) / 2, ZL - 0.06, wallW, 1.0, "head")
box(2 * WW, WY1 - WY0, 0.02, 0, (WY0 + WY1) / 2, ZL - 0.6, skyEm, 1.0, "skyglow"); CASTERS.append(BAKE.pop())   # 焼くための光の面（書き出さない）
for k in range(-2, 3): box(0.05, WY1 - WY0, 0.06, k * WW / 2, (WY0 + WY1) / 2, ZL - 0.05, mat("sash", (0.75, 0.76, 0.78), 0.3, 0.6), 1.0, "sash")
for sd in (-1, 1): box(0.5, WY1 + 0.1, 0.12, sd * (WW + 0.15), (WY1 + 0.1) / 2, ZL + 0.12, curM, 1.0, "curtain")
# 天井の照明
for x, z in ((0, -1.2), (0, -3.0), (0, ZH - LD * 0.3), (0, ZH - LD * 0.75), ((BX[0] + BX[1]) / 2, (BZ[0] + BZ[1]) / 2)) + (((-LW * 0.6, ZH - LD * 0.5), (LW * 0.6, ZH - LD * 0.5)) if BIG else ()):
    cyl(0.28 if abs(z) > 3.5 else 0.12, 0.04, x, H - 0.045, z, lampW, 20, "ceilinglamp")
# 台所（左の壁ぞい）: 流し台・コンロ・冷蔵庫・つり戸棚
KZ0, KZ1 = ZH - 0.3, ZH - (3.2 if BIG else 2.6)
box(0.62, 0.86, KZ0 - KZ1, -LW + 0.31, 0.43, (KZ0 + KZ1) / 2, kitM, 1.0, "kcab"); box(0.66, 0.04, KZ0 - KZ1, -LW + 0.33, 0.88, (KZ0 + KZ1) / 2, topM, 1.0, "ktop")
box(0.42, 0.02, 0.6, -LW + 0.33, 0.9, KZ0 - 0.7, mat("sink", (0.7, 0.72, 0.74), 0.2, 0.8), 1.0, "sink"); box(0.42, 0.02, 0.55, -LW + 0.33, 0.9, KZ1 + 0.5, darkM, 1.0, "hob")
box(0.35, 0.7, KZ0 - KZ1, -LW + 0.17, 1.85, (KZ0 + KZ1) / 2, kitM, 1.0, "upper")
box(0.65, 1.8, 0.65, -LW + 0.33, 0.9, KZ1 - 0.4, mat("fridge2", (0.85, 0.86, 0.86), 0.3, 0.2), 1.0, "fridge")
# 食卓といす
TX, TZ = -LW * 0.35, ZH - LD * 0.42
box(1.2, 0.04, 0.75, TX, 0.72, TZ, oakM, 1.0, "table"); [box(0.06, 0.7, 0.06, TX + dx, 0.35, TZ + dz, darkM, 1.0, "tleg") for dx in (-0.55, 0.55) for dz in (-0.32, 0.32)]
for dz in (-0.6, 0.6):
    for dx in (-0.3, 0.3): box(0.42, 0.45, 0.42, TX + dx, 0.225, TZ + dz, mat("chair2", (0.3, 0.24, 0.18), 0.6), 1.0, "chair"); box(0.42, 0.45, 0.05, TX + dx, 0.67, TZ + dz * 1.33, mat("chair2", (0.3, 0.24, 0.18), 0.6), 1.0, "chairback")
# くつろぐ所: ラグ・ソファ・テレビ台とテレビ・観葉植物
SX, SZ = LW * 0.35, ZH - LD * 0.68
box(2.2, 0.01, 1.7, SX, 0.006, SZ + 0.2, rugM, 1.0, "rug")
box(2.0, 0.42, 0.85, SX, 0.21, SZ + 0.85, sofaM, 1.0, "sofa"); box(2.0, 0.45, 0.2, SX, 0.6, SZ + 1.2, sofaM, 1.0, "sofaback")
for dx in (-1.0, 1.0): box(0.18, 0.58, 0.85, SX + dx, 0.29, SZ + 0.85, sofaM, 1.0, "arm")
box(1.6, 0.42, 0.4, SX, 0.21, SZ - 0.9, oakM, 1.0, "tvboard"); box(1.25, 0.72, 0.05, SX, 0.82, SZ - 0.95, tvM, 1.0, "tv")
box(0.8, 0.36, 0.5, SX, 0.18, SZ + 0.1, oakM, 1.0, "lowtable")
cyl(0.18, 0.32, LW - 0.4, 0, ZL + 0.45, potM, 14, "pot"); blob(0.32, LW - 0.4, 0.75, ZL + 0.45, leafM, "plant"); blob(0.24, LW - 0.35, 1.05, ZL + 0.5, leafM, "plant")
# 寝室: ベッド・まくら・クローゼット
BCX = (BX[0] + BX[1]) / 2 + 0.3
box(1.5, 0.45, 2.05, BCX, 0.225, BZ[1] + 1.1, bedM, 1.0, "bed"); box(1.52, 0.1, 1.5, BCX, 0.5, BZ[1] + 1.35, blankM, 1.0, "blanket")
for dx in (-0.35, 0.35): box(0.55, 0.12, 0.35, BCX + dx, 0.52, BZ[1] + 0.35, bedM, 1.0, "pillow")
box(1.2, 0.9, 0.06, BCX, 0.9, BZ[1] + 0.03, oakM, 1.0, "headboard")
box(0.6, 2.2, 1.6, BX[1] - 0.3, 1.1, BZ[0] - 1.0, doorM, 1.0, "closet")
# 廊下: 浴室・トイレの扉、くつ箱
box(0.05, 2.0, 0.8, -HX - 0.02, 1.0, -2.0, doorM, 1.0, "bathdoor"); box(0.05, 2.0, 0.7, HX + 0.02, 1.0, -2.4, doorM, 1.0, "toiletdoor")
box(0.36, 0.9, 0.8, HX - 0.18, 0.45, -1.4, oakM, 1.0, "shoebox")
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))
COL.extend([[-LW, -LW + 0.7, KZ1 - 0.75, KZ0], [TX - 0.65, TX + 0.65, TZ - 0.85, TZ + 0.85], [SX - 1.1, SX + 1.1, SZ + 0.4, SZ + 1.3], [SX - 0.8, SX + 0.8, SZ - 1.1, SZ - 0.7],
            [BCX - 0.75, BCX + 0.75, BZ[1], BZ[1] + 2.15], [BX[1] - 0.6, BX[1], BZ[0] - 1.8, BZ[0] - 0.2], [HX - 0.36, HX, -1.8, -1.0]])
BL.finish({ "b":[-LW, BX[1], ZL, -0.25], "col":COL, "start":[-0.2, -0.55, 0], "wake":[BCX - 0.9, BZ[1] + 1.4, -1.2], "H":H, "zl":ZL, "ww":WW, "wy":[WY0, WY1], "hi":TOWER,
            "walls":[[-HX, HX, -0.9, 0], [-HX, HX, ZH, -0.9], [-LW, LW, ZL, ZH], [BX[0], BX[1], BZ[1], BZ[0]]],
            "acts":[{ "k":"out", "lab":"外に出る", "x":0, "z":-0.5, "r":0.9 }, { "k":"water", "lab":"水を飲む（台所）", "x":-LW + 0.95, "z":KZ0 - 0.7, "r":0.9 },
                    { "k":"bath", "lab":"お風呂（シャワー）", "x":-HX + 0.35, "z":-2.0, "r":0.8 }, { "k":"sleep", "lab":"ベッドで寝る（保存してから寝る）", "x":BCX - 0.95, "z":BZ[1] + 1.1, "r":1.0 },
                    { "k":"closet", "lab":"クローゼットを開ける", "x":BX[1] - 0.95, "z":BZ[0] - 1.0, "r":0.9 }, { "k":"curtain", "lab":"窓の外を見る", "x":0, "z":ZL + 0.8, "r":1.1 }] },
          [((0.0, 1.5, -0.8), (82, 0, 0)), ((LW - 0.6, 1.5, ZH - 0.4), (80, 0, 35)), ((BX[0] + 0.4, 1.4, BZ[0] - 0.5), (80, 0, -120))])
