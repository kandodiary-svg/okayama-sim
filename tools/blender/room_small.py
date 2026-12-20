# 生活モードの最初の家の中: 1K の洋室（k1、アパート・ワンルーム）と、和室（wa、古いマンションの 1DK・長屋の 2K）を Blender で作り、光と影を焼き込む。
# 使い方: python3 tools/blender/room_small.py k1|wa OUT.glb [preview.png] [samples]
# 座標は room.py と同じ: 玄関の扉が z = 0、奥（−z）が部屋。窓の外の景色はゲームの方で時刻に合わせて描く（ここでは窓の穴だけ）
import os, sys, math, random
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("k1", "wa") else "k1"
if len(sys.argv) > 1 and sys.argv[1] in ("k1", "wa"): sys.argv.pop(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
from PIL import Image, ImageDraw
random.seed(7 if VAR == "k1" else 11)
WA = VAR == "wa"
H = 2.35 if WA else 2.4
HX = 0.95                                   # 廊下（台所つき）の半幅
ZH = -3.2                                   # 廊下の終わり（部屋の始まり）
LW, LD = (1.7, 3.9) if WA else (1.55, 3.9)  # 部屋の半幅・奥行き
ZL = ZH - LD                                # 窓の壁

def wood_tex(name, base, n=8):
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (512, 512)); d = ImageDraw.Draw(im)
    for i in range(n):
        c = base + random.randint(-12, 12); h = 512 // n
        d.rectangle([0, i * h, 511, i * h + h - 1], fill=(c + 25, c - 12, c - 60))
        for k in range(50): y = i * h + random.randint(2, h - 3); d.line([(random.randint(0, 400), y), (random.randint(100, 511), y)], fill=(c, c - 30, c - 75))
        d.line([(0, i * h), (511, i * h)], fill=(90, 62, 36), width=2)
    im.save(p); return p
def tatami_tex():   # 畳 2 枚（1.8m × 1.8m）。い草の目と、黒い縁
    p = os.path.join(TEX, "tatami.png"); im = Image.new("RGB", (512, 512), (178, 170, 104)); d = ImageDraw.Draw(im)
    for y in range(0, 512, 3): c = 168 + random.randint(-8, 8); d.line([(0, y), (511, y)], fill=(c, c - 6, 96 + random.randint(-6, 6)))
    for x0 in (0, 256):
        d.rectangle([x0, 0, x0 + 9, 511], fill=(40, 42, 38)); d.rectangle([x0 + 246, 0, x0 + 255, 511], fill=(40, 42, 38))
    d.line([(0, 0), (511, 0)], fill=(120, 112, 70), width=2); d.line([(0, 511), (511, 511)], fill=(120, 112, 70), width=2)
    im.save(p); return p
def grid_tex(name, bg, fg, nx, ny, frame=8):   # 障子・ふすまの格子
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (256, 512), bg); d = ImageDraw.Draw(im)
    for i in range(1, nx): x = i * 256 // nx; d.line([(x, 0), (x, 511)], fill=fg, width=3)
    for j in range(1, ny): y = j * 512 // ny; d.line([(0, y), (255, y)], fill=fg, width=3)
    d.rectangle([0, 0, 255, 511], outline=fg, width=frame); im.save(p); return p
def fusuma_tex():
    p = os.path.join(TEX, "fusuma.png"); im = Image.new("RGB", (256, 512), (226, 214, 186)); d = ImageDraw.Draw(im)
    for k in range(40): x, y = random.randint(0, 255), random.randint(0, 511); d.ellipse([x, y, x + 30, y + 14], fill=(214, 200, 168))
    for k in range(5): y = 120 + k * 22; d.line([(40, y), (210, y - 30)], fill=(150, 160, 130), width=2)   # 薄い山の線
    d.ellipse([200, 250, 222, 272], outline=(120, 100, 70), width=3); d.rectangle([0, 0, 255, 511], outline=(70, 50, 34), width=10); im.save(p); return p

flM = mat("k1floor", img=wood_tex("k1oak", 160), rough=0.35) if not WA else mat("tatami", img=tatami_tex(), rough=0.9)
hallM = mat("hallfloor", img=wood_tex("hallwood", 130 if WA else 155, 10), rough=0.4)
wallW = mat("roomwall", (0.80, 0.74, 0.62) if WA else (0.93, 0.92, 0.89), 0.9); ceilW = mat("roomceil", (0.72, 0.58, 0.40) if WA else (0.96, 0.96, 0.95), 0.8)
tileM = mat("genkan", (0.42, 0.40, 0.38), 0.6); doorM = mat("door", (0.55, 0.42, 0.30) if WA else (0.82, 0.78, 0.72), 0.5)
kitM = mat("kitchen", (0.92, 0.90, 0.86) if WA else (0.96, 0.96, 0.95), 0.3); topM = mat("worktop", (0.62, 0.62, 0.64), 0.2, 0.7)
bedM = mat("bed", (0.95, 0.95, 0.94), 0.9); blankM = mat("blanket", (0.62, 0.42, 0.40) if WA else (0.40, 0.52, 0.62), 0.9)
tvM = mat("tv", (0.03, 0.03, 0.04), 0.15, 0.2); curM = mat("curtain", (0.62, 0.70, 0.66), 1.0); leafM = mat("leaf2", (0.18, 0.38, 0.16), 0.8); potM = mat("pot", (0.85, 0.83, 0.79), 0.5)
lampW = mat("lampw", (1.0, 0.94, 0.82), em=12.0); woodM2 = mat("furn", (0.48, 0.34, 0.22), 0.5); whiteF = mat("whitefurn", (0.92, 0.91, 0.88), 0.5)
skyEm = mat("skyglow", (0.75, 0.82, 0.9), em=1.2)

# 床・天井
floor_plane(-HX, HX, -0.9, 0, -0.12, tileM, 0.3, "genkan")
floor_plane(-HX, HX, ZH, -0.9, 0, hallM, 1.0, "hall"); floor_plane(-LW, LW, ZL, ZH, 0.0 if not WA else 0.03, flM, 1.8 if WA else 1.0, "room")
for x0, x1, z0, z1 in ((-HX, HX, ZH, 0), (-LW, LW, ZL, ZH)): floor_plane(x0, x1, z0, z1, H, ceilW, 1.0, "ceil", down=True)
box(2 * HX, 0.12, 0.08, 0, -0.06, -0.9, hallM, 1.0, "step")
if WA: box(2 * LW, 0.03, 0.06, 0, 0.015, ZH - 0.03, woodM2, 1.0, "shikii")   # 敷居
def wall(x0, z0, x1, z1, h=H, m=wallW, y0=0.0):
    L = math.hypot(x1 - x0, z1 - z0)
    if abs(z1 - z0) < 1e-6: box(L, h, 0.12, (x0 + x1) / 2, y0 + h / 2, z0, m, 1.0, "wall")
    else: box(0.12, h, L, x0, y0 + h / 2, (z0 + z1) / 2, m, 1.0, "wall")
wall(-HX, 0.06, HX, 0.06); box(0.85, 2.0, 0.05, 0, 1.0, 0.0, doorM, 1.0, "frontdoor")
wall(-HX - 0.06, 0, -HX - 0.06, ZH); wall(HX + 0.06, 0, HX + 0.06, ZH)
for x0, x1 in ((-LW, -HX + 0.25), (HX - 0.25, LW)): wall(x0, ZH + 0.06, x1, ZH + 0.06)   # 部屋の入口（扉の口 1.4m）
box(2 * HX - 0.5, H - 2.0, 0.12, 0, 2.0 + (H - 2.0) / 2, ZH + 0.06, wallW, 1.0, "lintel")
wall(-LW - 0.06, ZH, -LW - 0.06, ZL); wall(LW + 0.06, ZH, LW + 0.06, ZL)
# 窓の壁（ベランダに出る掃き出し窓）
WW = LW - 0.35; WY0, WY1 = 0.05, 1.95
wall(-LW, ZL - 0.06, -WW, ZL - 0.06); wall(WW, ZL - 0.06, LW, ZL - 0.06)
box(2 * WW, WY0, 0.12, 0, WY0 / 2, ZL - 0.06, wallW, 1.0, "sill"); box(2 * WW, H - WY1, 0.12, 0, WY1 + (H - WY1) / 2, ZL - 0.06, wallW, 1.0, "head")
box(2 * WW, WY1 - WY0, 0.02, 0, (WY0 + WY1) / 2, ZL - 0.6, skyEm, 1.0, "skyglow"); CASTERS.append(BAKE.pop())
for k in (-1, 0, 1): box(0.05, WY1 - WY0, 0.06, k * WW, (WY0 + WY1) / 2, ZL - 0.05, mat("sash", (0.75, 0.76, 0.78), 0.3, 0.6), 1.0, "sash")
if WA:   # 障子（窓の内側、左右に寄せてある）
    shojiM = mat("shoji", img=grid_tex("shoji", (240, 236, 224), (150, 112, 70), 3, 6), rough=0.9)
    for sd in (-1, 1): box(0.9, WY1 - WY0, 0.03, sd * (WW - 0.35), (WY0 + WY1) / 2, ZL + 0.08, shojiM, 1.0, "shoji")
    box(2 * LW, 0.05, 0.06, 0, WY1 + 0.03, ZL + 0.06, woodM2, 1.0, "kamoi")
    box(2 * LW, 0.08, 0.04, 0, 1.85, ZH - 0.02, woodM2, 1.0, "nageshi")
else:
    for sd in (-1, 1): box(0.45, WY1 + 0.1, 0.12, sd * (WW + 0.1), (WY1 + 0.1) / 2, ZL + 0.12, curM, 1.0, "curtain")
# 天井の照明（和室は四角い和紙の照明）
cyl(0.12, 0.04, 0, H - 0.045, -1.4, lampW, 20, "ceilinglamp")
if WA:
    box(0.5, 0.2, 0.5, 0, H - 0.45, ZH - LD * 0.5, mat("washi", (1.0, 0.92, 0.75), em=6.0), 1.0, "washilamp"); box(0.01, 0.35, 0.01, 0, H - 0.17, ZH - LD * 0.5, darkM, 1.0, "cord")
else: cyl(0.25, 0.05, 0, H - 0.05, ZH - LD * 0.5, lampW, 20, "ceilinglamp")
# 廊下の台所（左の壁ぞい）: 流し・コンロ 1 口・つり戸棚。右に冷蔵庫と洗濯機、浴室の扉
KZ0, KZ1 = -1.05, -2.85
box(0.6, 0.85, KZ0 - KZ1, -HX + 0.3, 0.425, (KZ0 + KZ1) / 2, kitM, 1.0, "kcab"); box(0.62, 0.04, KZ0 - KZ1, -HX + 0.31, 0.87, (KZ0 + KZ1) / 2, topM, 1.0, "ktop")
box(0.42, 0.02, 0.5, -HX + 0.32, 0.89, KZ0 - 0.5, mat("sink", (0.7, 0.72, 0.74), 0.2, 0.8), 1.0, "sink"); box(0.36, 0.03, 0.36, -HX + 0.32, 0.9, KZ1 + 0.35, darkM, 1.0, "hob")
box(0.33, 0.6, KZ0 - KZ1, -HX + 0.17, 1.85, (KZ0 + KZ1) / 2, kitM, 1.0, "upper")
box(0.55, 1.25, 0.55, HX - 0.28, 0.625, -2.75, mat("fridge2", (0.85, 0.86, 0.86), 0.3, 0.2), 1.0, "fridge")
box(0.6, 0.85, 0.55, HX - 0.3, 0.425, -1.15, whiteF, 1.0, "washer"); cyl(0.18, 0.02, HX - 0.3, 0.86, -1.15, mat("lid", (0.6, 0.65, 0.7), 0.2), 18, "washerlid")
box(0.05, 2.0, 0.75, HX + 0.02, 1.0, -1.95, doorM, 1.0, "bathdoor")
box(0.3, 0.9, 0.6, -HX + 0.15, 0.45, -0.55, hallM, 1.0, "shoebox")
COL = BL.COL
COL.extend([[-HX, -HX + 0.62, KZ1, KZ0], [HX - 0.58, HX, -3.05, -2.45], [HX - 0.62, HX, -1.45, -0.85], [-HX, -HX + 0.32, -0.88, -0.25]])
if WA:
    # 押し入れ（ふすま 2 枚）・ちゃぶ台・ざぶとん・布団・小さなテレビ
    fuM = mat("fusuma", img=fusuma_tex(), rough=0.8)
    box(0.8, H - 0.05, 1.8, -LW + 0.4, (H - 0.05) / 2, ZH - 1.05, wallW, 1.0, "oshiire")
    for k in (0, 1): box(0.03, 1.8, 0.9, -LW + 0.81, 0.92, ZH - 0.6 - k * 0.9, fuM, 1.0, "fusuma")
    box(0.06, 0.06, 1.8, -LW + 0.81, 1.84, ZH - 1.05, woodM2, 1.0, "oshiire_top")
    CX, CZ = -0.25, ZH - 2.6
    cyl(0.45, 0.03, CX, 0.31, CZ, woodM2, 28, "chabudai"); [box(0.05, 0.3, 0.05, CX + dx, 0.18, CZ + dz, woodM2, 1.0, "cleg") for dx, dz in ((-0.25, -0.25), (0.25, -0.25), (-0.25, 0.25), (0.25, 0.25))]
    for dx, dz in ((0, 0.75), (0.75, 0)): box(0.5, 0.06, 0.5, CX + dx, 0.06, CZ + dz, mat("zabuton", (0.55, 0.20, 0.22), 0.9), 1.0, "zabuton")
    FX, FZ = LW - 0.6, ZH - 1.35
    box(1.0, 0.1, 2.0, FX, 0.08, FZ, bedM, 1.0, "futon"); box(1.0, 0.08, 1.45, FX, 0.17, FZ - 0.25, blankM, 1.0, "kakebuton"); box(0.5, 0.1, 0.3, FX, 0.19, FZ + 0.78, bedM, 1.0, "makura")
    box(0.75, 0.38, 0.35, LW - 0.3, 0.19, ZL + 0.75, woodM2, 1.0, "tvdai"); box(0.62, 0.4, 0.05, LW - 0.3, 0.58, ZL + 0.75, tvM, 1.0, "tv")
    box(0.4, 0.85, 0.3, -LW + 0.25, 0.425, ZL + 0.4, woodM2, 1.0, "tansu")
    COL.extend([[-LW, -LW + 0.85, ZH - 1.95, ZH], [CX - 0.5, CX + 0.5, CZ - 0.5, CZ + 0.5], [LW - 0.7, LW, ZL + 0.5, ZL + 1.0], [-LW, -LW + 0.45, ZL, ZL + 0.6]])
    ACT_SLEEP = (FX - 0.75, FZ, "布団で寝る（保存してから寝る）"); ACT_CLOSET = (-LW + 1.25, ZH - 1.05, "押し入れを開ける"); WAKE = (FX - 0.8, FZ + 0.4, -2.2)
    BOXES = [[0.35, ZH - 0.5], [0.85, ZH - 0.45], [0.6, ZH - 0.55]]
else:
    # 1K の洋室: シングルベッド・ローテーブル・テレビ・クローゼット・ラグ・小さな本棚
    box(0.65, H - 0.05, 1.3, -LW + 0.33, (H - 0.05) / 2, ZH - 0.8, doorM, 1.0, "closet")
    BCX, BCZ = LW - 0.5, ZH - 1.35
    box(0.98, 0.42, 2.0, BCX, 0.21, BCZ, bedM, 1.0, "bed"); box(1.0, 0.09, 1.45, BCX, 0.46, BCZ - 0.25, blankM, 1.0, "blanket")
    box(0.5, 0.1, 0.32, BCX, 0.47, BCZ + 0.78, bedM, 1.0, "pillow"); box(0.98, 0.75, 0.06, BCX, 0.5, BCZ + 1.03, woodM2, 1.0, "headboard")
    box(1.4, 0.01, 1.2, -0.3, 0.006, ZL + 1.75, mat("rug", (0.74, 0.70, 0.62), 1.0), 1.0, "rug")
    box(0.75, 0.33, 0.5, -0.3, 0.165, ZL + 1.75, mat("lowtable", (0.85, 0.80, 0.70), 0.5), 1.0, "lowtable")
    box(0.4, 0.42, 1.0, -LW + 0.2, 0.21, ZL + 1.6, whiteF, 1.0, "tvboard"); box(0.05, 0.45, 0.8, -LW + 0.25, 0.65, ZL + 1.6, tvM, 1.0, "tv")
    box(0.3, 1.0, 0.6, -LW + 0.15, 0.5, ZL + 0.45, woodM2, 1.0, "shelf")
    cyl(0.14, 0.28, LW - 0.3, 0, ZL + 0.35, potM, 14, "pot"); blob(0.24, LW - 0.3, 0.62, ZL + 0.35, leafM, "plant")
    COL.extend([[-LW, -LW + 0.7, ZH - 1.5, ZH], [BCX - 0.5, BCX + 0.5, BCZ - 1.0, BCZ + 1.05], [-0.7, 0.1, ZL + 1.5, ZL + 2.0], [-LW, -LW + 0.4, ZL + 1.1, ZL + 2.1],
                [-LW, -LW + 0.3, ZL, ZL + 0.8], [LW - 0.48, LW, ZL, ZL + 0.6]])
    ACT_SLEEP = (BCX - 0.75, BCZ, "ベッドで寝る（保存してから寝る）"); ACT_CLOSET = (-LW + 0.95, ZH - 0.8, "クローゼットを開ける"); WAKE = (BCX - 0.8, BCZ + 0.3, -2.0)
    BOXES = [[0.15, ZH - 2.6], [0.65, ZH - 2.55], [0.4, ZH - 2.65]]
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))
BL.finish({ "b":[-LW, LW, ZL, -0.25], "col":COL, "start":[-0.2, -0.55, 0], "wake":list(WAKE), "H":H, "zl":ZL, "ww":WW, "wy":[WY0, WY1], "boxes":BOXES,
            "boxact":[sum(b[0] for b in BOXES) / 3, BOXES[0][1] + 0.6],
            "acts":[{ "k":"out", "lab":"外に出る", "x":0, "z":-0.5, "r":0.9 }, { "k":"water", "lab":"水を飲む（台所）", "x":-HX + 0.85, "z":KZ0 - 0.5, "r":0.8 },
                    { "k":"bath", "lab":"お風呂（ユニットバス）", "x":HX - 0.4, "z":-1.95, "r":0.6 }, { "k":"sleep", "lab":ACT_SLEEP[2], "x":ACT_SLEEP[0], "z":ACT_SLEEP[1], "r":1.0 },
                    { "k":"closet", "lab":ACT_CLOSET[2], "x":ACT_CLOSET[0], "z":ACT_CLOSET[1], "r":0.9 }, { "k":"curtain", "lab":"窓の外を見る", "x":0, "z":ZL + 0.8, "r":1.1 }] },
          [((0.0, 1.5, -0.6), (82, 0, 0)), ((LW - 0.4, 1.5, ZH - 0.3), (78, 0, 25)), ((0.0, 1.45, ZL + 0.35), (78, 0, 180))])
