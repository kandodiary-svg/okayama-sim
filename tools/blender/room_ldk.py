# 生活モードの家の中: マンション（man = 1LDK 約 40m²）・広い家（big = 2LDK〜 約 70m²）・タワーマンション（tower）を、
# 本物の部屋に近い細かさで作り直す（v285）。部屋の大きさ・扉・窓・当たり・できること（acts）は今までの room.py と同じ所。
# 家具・台所・水回りの形は ChatGPT の住宅インテリアの台本（cg_lib.py）を使う。光と影は bake_lib で焼き込む。
# 使い方: python3 tools/blender/room_ldk.py man|big|tower OUT.glb [preview.png] [samples]
import os, sys, math, random
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("man", "big", "tower") else "man"
if len(sys.argv) > 1 and sys.argv[1] in ("man", "big", "tower"): sys.argv.pop(1)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
import bpy
from PIL import Image, ImageDraw
import cg_lib as C
from cg_lib import box as cbox, cyl as ccyl, line as cline, placed
pi = math.pi
TOWER = VAR == "tower"; BIG = VAR in ("big", "tower")
random.seed({"man": 21, "big": 22, "tower": 23}[VAR])
H = 2.7 if TOWER else 2.5 if BIG else 2.4
HX = 0.75; ZH = -4.0
LW, LD = (4.6, 7.0) if BIG else (3.2, 5.4)
ZL = ZH - LD
BX = (LW, LW + 3.4); BZ = (ZH - 0.2, ZH - 4.2)
WW = LW - 0.15 if TOWER else LW - 0.4 if BIG else 1.8
WY0, WY1 = (0.02, H - 0.06) if TOWER else (0.05, H - 0.1) if BIG else (0.35, 2.2)
def G(x, z, y=0.0): return (x, -z, y)

def cloth_tex(name, base, amp=7, seed=1):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); S = 256; im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(5000):
        x, y = rnd.randrange(S), rnd.randrange(S); v = rnd.randint(-amp, amp); d.point((x, y), fill=tuple(max(0, min(255, c + v)) for c in base))
    im.save(p); return p
wallM = mat("ldkwall", img=cloth_tex("ldkwall_" + VAR, (232, 229, 222) if not TOWER else (226, 224, 220), 6, 3), rough=0.92)
ceilM = mat("ldkceil", img=cloth_tex("ldkceil", (243, 242, 238), 4, 4), rough=0.95)
skyEm = mat("ldksky", (0.75, 0.82, 0.92), em=1.4)

C.col("ldk"); C.init()
for k, c, r, me in [("steel", (0.30, 0.31, 0.32), 0.45, 0.6), ("alu", (0.70, 0.71, 0.72), 0.3, 0.8), ("switch", (0.93, 0.93, 0.91), 0.4, 0.0),
                    ("bedding", (0.45, 0.56, 0.66), 0.85, 0.0), ("doorwood", (0.62, 0.50, 0.38) if not TOWER else (0.20, 0.16, 0.13), 0.5, 0.0)]:
    C.mat(k, c, r, me)
if TOWER:   # 濃い色の床・黒いソファ・石の天板
    for i, c in enumerate([(.22, .14, .08), (.25, .16, .09), (.20, .13, .075)]): C.texmat("floor%d" % (i + 1), c, .45, "wood", 90 + i)
    C.texmat("sofa", (.12, .12, .13), .8, "cloth", 95); C.texmat("stone", (.16, .16, .17), .35, "stone", 96)
elif BIG:
    C.texmat("sofa", (.62, .58, .52), .8, "cloth", 97)

# ---------- 床・天井・壁 ----------
C.floor("genkan", -HX, HX, 0.0, 0.9, "tile")
for o in list(C.group.objects):
    if o.name.startswith(("tile base", "porcelain tile")): o.location.z -= 0.12
C.floor("hall", -HX, HX, 0.9, -ZH, "wood"); C.floor("ldk", -LW, LW, -ZH, -ZL, "wood"); C.floor("bedroom", BX[0], BX[1], -BZ[0], -BZ[1], "wood")
cbox("agarikamachi", G(0, -0.9, -0.06), (2 * HX, 0.09, 0.12), "darkwood", 0.01)
for x0, x1, z0, z1 in ((-HX, HX, ZH, 0), (-LW, LW, ZL, ZH), (BX[0], BX[1], BZ[1], BZ[0])): floor_plane(x0, x1, z0, z1, H, ceilM, 1.0, "ceil", down=True)
def wall(x0, z0, x1, z1, h=H, y0=0.0, side=1, base=True):
    L = math.hypot(x1 - x0, z1 - z0)
    if L < 0.02: return
    horiz = abs(z1 - z0) < 1e-6
    if horiz: box(L, h, 0.12, (x0 + x1) / 2, y0 + h / 2, z0, wallM, 1.0, "wall")
    else: box(0.12, h, L, x0, y0 + h / 2, (z0 + z1) / 2, wallM, 1.0, "wall")
    if base and y0 == 0:
        if horiz: cbox("baseboard", G((x0 + x1) / 2, z0 + side * 0.069, 0.04), (L, 0.016, 0.08), "trim", 0.003)
        else: cbox("baseboard", G(x0 + side * 0.069, (z0 + z1) / 2, 0.04), (0.016, L, 0.08), "trim", 0.003)
    if y0 + h >= H - 0.01:
        if horiz: cbox("mawaribuchi", G((x0 + x1) / 2, z0 + side * 0.066, H - 0.015), (L, 0.02, 0.03), "trim", 0.002)
        else: cbox("mawaribuchi", G(x0 + side * 0.066, (z0 + z1) / 2, H - 0.015), (0.02, L, 0.03), "trim", 0.002)
wall(-HX, 0.06, -0.45, 0.06, side=-1); wall(0.45, 0.06, HX, 0.06, side=-1); box(0.9, H - 2.0, 0.12, 0, 2.0 + (H - 2.0) / 2, 0.06, wallM, 1.0, "lintel")
wall(-HX - 0.06, 0, -HX - 0.06, ZH + 0.12, side=1); wall(HX + 0.06, 0, HX + 0.06, ZH + 0.12, side=-1)   # 端は隣の壁の中で止める（面が重なると黒くなる）
wall(-LW, ZH + 0.06, -HX, ZH + 0.06, side=-1); wall(HX, ZH + 0.06, LW, ZH + 0.06, side=-1)
wall(-LW - 0.06, ZH + 0.12, -LW - 0.06, ZL - 0.12, side=1)
wall(LW + 0.06, ZH + 0.12, LW + 0.06, BZ[0] - 0.9, side=-1); wall(LW + 0.06, BZ[0] - 2.0, LW + 0.06, ZL - 0.12, side=-1)
box(0.12, H - 2.1, 1.1, LW + 0.06, 2.1 + (H - 2.1) / 2, BZ[0] - 1.45, wallM, 1.0, "lintel")
cbox("bedroom door", G(LW - 0.02, BZ[0] - 0.5, 1.04), (0.04, 0.82, 2.06), "doorwood", 0.006)   # 引き戸（開けて壁ぞいに寄せてある）
for q in (BZ[0] - 0.9, BZ[0] - 2.0): cbox("bedroom jamb", G(LW + 0.06, q, 1.05), (0.15, 0.04, 2.1), "doorwood", 0.003)
wall(BX[0] + 0.06, BZ[0] + 0.06, BX[1] + 0.06, BZ[0] + 0.06, side=-1); wall(BX[0] + 0.06, BZ[1] - 0.06, BX[1] + 0.06, BZ[1] - 0.06, side=1); wall(BX[1] + 0.06, BZ[0] + 0.12, BX[1] + 0.06, BZ[1] - 0.12, side=-1)
# 窓の壁
wall(-LW, ZL - 0.06, -WW, ZL - 0.06, side=1); wall(WW, ZL - 0.06, LW, ZL - 0.06, side=1)
box(2 * WW, WY0, 0.12, 0, WY0 / 2, ZL - 0.06, wallM, 1.0, "sill"); box(2 * WW, H - WY1, 0.12, 0, WY1 + (H - WY1) / 2, ZL - 0.06, wallM, 1.0, "head")
box(2 * WW, WY1 - WY0, 0.02, 0, (WY0 + WY1) / 2, ZL - 0.9, skyEm, 1.0, "skyglow"); CASTERS.append(BAKE.pop())
NS = 4 if BIG else 2
for k in range(NS + 1): cbox("sash vertical", G(-WW + k * 2 * WW / NS, ZL - 0.05, (WY0 + WY1) / 2), (0.05 if not TOWER else 0.06, 0.08, WY1 - WY0), "alu" if not TOWER else "black", 0.004)
for q in (WY0 + 0.02, WY1 - 0.02): cbox("sash horizontal", G(0, ZL - 0.05, q), (2 * WW, 0.09, 0.045), "alu" if not TOWER else "black", 0.004)
if not TOWER:
    for k in range(NS // 2): cbox("crescent lock", G(-WW + (2 * k + 1) * 2 * WW / NS - 0.04, ZL - 0.01, (WY0 + WY1) / 2), (0.04, 0.03, 0.08), "alu", 0.004)
if H - 0.13 > WY1:
    for side in (-1, 1): placed(lambda x, y: C.curtain(x, y, 0.4), side * (WW + 0.05), -ZL, pi)
    for o in list(C.group.objects):
        if o.name.startswith(("curtain track", "pleated curtain")): o.location.z -= (2.62 - H)
    cbox("curtain rail", G(0, ZL + 0.1, H - 0.12), (2 * WW + 0.6, 0.03, 0.03), "white", 0.004)
else:   # タワー: 天井までの窓。ロールスクリーンのケースだけ
    cbox("roll screen box", G(0, ZL + 0.08, H - 0.05), (2 * WW, 0.1, 0.08), "white", 0.01)

# ---------- 玄関・廊下: 鉄の扉・靴箱・浴室とトイレの扉・照明 ----------
cbox("steel door", G(0, 0.0, 1.0), (0.86, 0.045, 2.0), "steel", 0.006)
for q in (-0.45, 0.45): cbox("door frame", G(q, 0.0, 1.0), (0.04, 0.10, 2.02), "steel", 0.004)
cbox("door frame top", G(0, 0.0, 2.02), (0.94, 0.10, 0.04), "steel", 0.004)
cline("lever handle", G(0.33, -0.04, 1.0), G(0.21, -0.04, 1.0), 0.011, "chrome"); ccyl("peephole", G(0, -0.03, 1.5), 0.012, 0.02, "black", 12, rot=(pi / 2, 0, 0))
cbox("door closer", G(0.2, -0.05, 1.93), (0.28, 0.06, 0.06), "steel", 0.01)
def shoebox(x, y):
    cbox("shoe cabinet", (x, y, 0.45), (0.8, 0.36, 0.9), "oak", 0.008)
    for i in range(2): cbox("shoe cabinet door", (x + (i - 0.5) * 0.4, y - 0.185, 0.47), (0.39, 0.012, 0.82), "oak", 0.004); cbox("shoe pull", (x + (i - 0.5) * 0.12, y - 0.195, 0.75), (0.02, 0.01, 0.1), "metal", 0.003)
    C.plant(x + 0.25, y, 0.25) if False else ccyl("key tray", (x - 0.2, y, 0.91), 0.08, 0.015, "ceramic", 20)
placed(shoebox, HX - 0.18, 1.4, -pi / 2)
def door_panel(x, z, w, side):   # 廊下の壁の扉（閉じている）。side は廊下に向く側（+1 = +x）
    cbox("door leaf", G(x + side * 0.03, z, 1.0), (0.04, w - 0.06, 2.0), "doorwood", 0.006)
    for q in (-1, 1): cbox("door casing", G(x + side * 0.04, z + q * w / 2, 1.02), (0.02, 0.05, 2.06), "trim", 0.003)
    cbox("door casing top", G(x + side * 0.04, z, 2.05), (0.02, w + 0.05, 0.05), "trim", 0.003)
    cline("door lever", G(x + side * 0.07, z - side * 0 + w / 2 - 0.1, 1.0), G(x + side * 0.07, z + w / 2 - 0.22, 1.0), 0.01, "chrome")
door_panel(-HX - 0.02, -2.0, 0.8, 1); door_panel(HX + 0.02, -2.4, 0.7, -1)
cbox("toilet sign", G(HX + 0.0, -2.4, 1.55), (0.01, 0.1, 0.1), "white", 0.01)
cbox("intercom", G(-HX - 0.0, -1.2, 1.4), (0.02, 0.12, 0.17), "switch", 0.006); cbox("intercom screen", G(-HX + 0.015, -1.2, 1.43), (0.006, 0.07, 0.05), "screen", 0.002)
for z in (-1.0, -2.8): C.downlight(0, -z)
for o in list(C.group.objects):
    if o.name.startswith(("recessed light", "lit diffuser", "downlight")) and abs(o.location.z - 2.55) < 0.1: o.location.z -= (2.62 - H)

# ---------- LDK: 台所・冷蔵庫・食卓・ソファとテレビ・ラグ・観葉植物・エアコン ----------
KZ0, KZ1 = ZH - 0.3, ZH - (3.2 if BIG else 2.6); KL = KZ0 - KZ1
placed(lambda x, y: C.kitchen(x, y, KL), -LW + 0.35, -(KZ0 + KZ1) / 2, pi / 2)
placed(C.fridge, -LW + 0.38, -(KZ1 - 0.42), pi / 2)
TX, TZ = -LW * 0.35, ZH - LD * 0.42
C.dining(TX, -TZ)
SX, SZ = LW * 0.35, ZH - LD * 0.68
C.living(SX, -SZ)
for o in list(C.group.objects):
    if o.name.startswith(("pendant", "diffuser", "recessed light", "lit diffuser")) and o.location.z > 2.0: o.location.z -= (2.62 - H)
placed(C.aircon, -LW + 0.14, -(ZL + 1.4), pi / 2)
for o in list(C.group.objects):
    if o.name.startswith(("split AC", "air outlet")): o.location.z -= (2.62 - H) + 0.05
placed(lambda x, y: C.art(x, y, 1.55, 0.8, 0.55), -LW + 0.02, -(TZ - 1.6), -pi / 2 + pi)
if BIG:   # 窓ぎわの読書いすとスタンド
    C.chair(-LW + 1.1, -(ZL + 0.9), pi * 0.8); C.table(-LW + 1.7, -(ZL + 0.7), 0.45, 0.45, 0.5, "oak"); C.book(-LW + 1.7, -(ZL + 0.7), 0.525, 0.16, 0.22, 0.03, "rust")
for x, z in ((0, ZH - LD * 0.2), (0, ZH - LD * 0.85), (-LW * 0.6, ZH - LD * 0.42)): C.downlight(x, -z)
for o in list(C.group.objects):
    if o.name.startswith(("recessed light", "lit diffuser")) and o.location.z > 2.5: o.location.z -= (2.62 - H)

# ---------- 寝室: ベッド・ナイトテーブル・クローゼット・机 ----------
BCX = (BX[0] + BX[1]) / 2 + 0.3; BW = 1.4
C.bed(BCX, -(BZ[1] + 1.1), BW)
for o in list(C.group.objects):
    if o.name.startswith("duvet"): o.data.materials[0] = C.M["bedding"]
C.table(BX[1] - 0.25, -(BZ[1] + 0.3), 0.4, 0.38, 0.5, "oak"); C.mug(BX[1] - 0.25, -(BZ[1] + 0.3), 0.525, "white")
ccyl("bedside lamp base", G(BX[1] - 0.3, BZ[1] + 0.25, 0.53), 0.05, 0.06, "ceramic", 16); ccyl("bedside lamp shade", G(BX[1] - 0.3, BZ[1] + 0.25, 0.68), 0.1, 0.16, "lamp", 24, r2=0.07)
placed(lambda x, y: C.closet(x, y, 1.6), BX[1] - 0.3, -(BZ[0] - 1.0), -pi / 2)
for o in list(C.group.objects):
    if o.name.startswith(("wardrobe",)) and o.location.z > 1.0 and H < 2.62: o.scale.z = 1.0
C.downlight((BX[0] + BX[1]) / 2, -((BZ[0] + BZ[1]) / 2))
for o in list(C.group.objects):
    if o.name.startswith(("recessed light", "lit diffuser")) and o.location.z > 2.5: o.location.z -= (2.62 - H)
placed(C.aircon, BX[0] + 1.4, -(BZ[1] - 0.0) - 0.12, 0.0)
for o in list(C.group.objects):
    if o.name.startswith(("split AC", "air outlet")) and o.location.z > 2.2: o.location.z -= (2.62 - H) + 0.05

for L in C.lights:   # cg_lib の光は天井 2.62 m 用。天井より下にする
    if L.location.z > H - 0.06: L.location.z = H - 0.1
# 当たり（ゲーム側）
COL = BL.COL
COL.extend([[-LW, -LW + 0.72, KZ1 - 0.8, KZ0], [TX - 0.8, TX + 0.8, TZ - 0.95, TZ + 0.95], [SX - 1.2, SX + 1.2, SZ + 0.15, SZ + 1.1], [SX - 0.95, SX + 0.95, SZ - 1.4, SZ - 0.95],
            [BCX - 0.78, BCX + 0.78, BZ[1], BZ[1] + 2.15], [BX[1] - 0.62, BX[1], BZ[0] - 1.8, BZ[0] - 0.2], [HX - 0.38, HX, -1.8, -1.0], [SX + 1.15, SX + 1.7, SZ - 1.35, SZ - 0.7]])
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))

# ---------- 焼き込みの光 ----------
for k in range(-1, 2) if BIG else range(0, 1):
    C.light("window daylight", G(k * WW * 0.6, ZL - 1.3, 1.3), 600 if BIG else 420, 2.6, (0.80, 0.88, 1.0), G(k * WW * 0.6, ZL + 3.0, 0.5))
C.light("ldk fill", G(0, ZH - LD * 0.5, H - 0.15), 90 if BIG else 60, 1.6, (1.0, 0.92, 0.8))
C.light("bedroom fill", G((BX[0] + BX[1]) / 2, (BZ[0] + BZ[1]) / 2, H - 0.15), 45, 1.0, (1.0, 0.9, 0.78))
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.08

for o in list(C.group.objects):   # 床の下に隠れる板（光の絵の場所の無駄）は消す
    if o.name.startswith(("structural floor", "tile base")): bpy.data.objects.remove(o, do_unlink=True)
cg = [o for o in C.group.objects if o.type == "MESH"]
for o in bpy.context.scene.objects: o.select_set(o in cg)
bpy.context.view_layer.objects.active = cg[0]; bpy.ops.object.convert(target="MESH")
import bmesh
for o in cg:   # 床に置いた物の底の面（見えない）を消して、光の絵を大きく使う
    bm = bmesh.new(); bm.from_mesh(o.data); mw = o.matrix_world; r3 = mw.to_3x3()
    kill = [f for f in bm.faces if (r3 @ f.normal).normalized().z < -0.9 and (mw @ f.calc_center_median()).z < 0.06]
    if kill: bmesh.ops.delete(bm, geom=kill, context="FACES"); bm.to_mesh(o.data)
    bm.free()
for o in cg:
    if not o.data.uv_layers: o.data.uv_layers.new(name="UVMap")
    else: o.data.uv_layers[0].name = "UVMap"
    mn = o.data.materials[0].name if o.data.materials else ""
    (LOOSE if mn.startswith(("glass",)) else BAKE).append(o)
BL.finish({ "b":[-LW, BX[1], ZL, -0.25], "col":COL, "start":[-0.2, -0.55, 0], "wake":[BCX - 0.9, BZ[1] + 1.4, -1.2], "H":H, "zl":ZL, "ww":WW, "wy":[WY0, WY1], "hi":TOWER,
            "walls":[[-HX, HX, -0.9, 0], [-HX, HX, ZH, -0.9], [-LW, LW, ZL, ZH], [BX[0], BX[1], BZ[1], BZ[0]]],
            "acts":[{ "k":"out", "lab":"外に出る", "x":0, "z":-0.5, "r":0.9 }, { "k":"water", "lab":"台所（料理する・水を飲む）", "x":-LW + 0.95, "z":KZ0 - 0.7, "r":0.9 },
                    { "k":"bath", "lab":"お風呂（シャワーを浴びる）", "x":-HX + 0.35, "z":-2.0, "r":0.8 }, { "k":"sleep", "lab":"ベッドで寝る（保存してから寝る）", "x":BCX - 0.95, "z":BZ[1] + 1.1, "r":1.0 },
                    { "k":"closet", "lab":"クローゼットを開ける", "x":BX[1] - 0.95, "z":BZ[0] - 1.0, "r":0.9 }, { "k":"curtain", "lab":"窓の外を見る", "x":0, "z":ZL + 0.8, "r":1.1 }] },
          [((0.0, 1.5, -0.8), (82, 0, 0)), ((LW - 0.6, 1.5, ZH - 0.4), (80, 35, 0)), ((-LW + 0.6, 1.5, ZL + 0.8), (78, 150, 0)), ((BX[0] + 0.4, 1.4, BZ[0] - 0.5), (80, -120, 0))])
