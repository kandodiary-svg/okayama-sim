# 生活モードの最初の家の中（k1: 木造アパートの 1K）を、本物の部屋に近い細かさで作り直す（v285）。
# 家具・水回りの形は ChatGPT の住宅インテリアの台本（cg_lib.py）を使い、部屋の大きさ・扉・窓・当たり・できること（acts）は
# 今までの room_small.py k1 と同じ所に置く（ゲーム側はそのまま使える）。光と影は bake_lib で焼き込む。
# 和室（wa: 古いマンションの 1DK・長屋の 2K）も同じ台本で作る。畳・障子・押し入れ・ふすま・ちゃぶ台・布団。
# 使い方: python3 tools/blender/room_k1r.py [k1|wa] OUT.glb [preview.png] [samples]
import os, sys, math, random
VAR = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] in ("k1", "wa") else "k1"
if len(sys.argv) > 1 and sys.argv[1] in ("k1", "wa"): sys.argv.pop(1)
WA = VAR == "wa"
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
import bpy
from mathutils import Vector
from PIL import Image, ImageDraw
import cg_lib as C
from cg_lib import box as cbox, cyl as ccyl, line as cline, placed
pi = math.pi
random.seed(5 if not WA else 9)

H = 2.35 if WA else 2.4; HX = 0.95; ZH = -3.2; LW, LD = (1.7, 3.9) if WA else (1.55, 3.9); ZL = ZH - LD
WW = LW - 0.35; WY0, WY1 = 0.05, 1.95
def G(x, z, y=0.0): return (x, -z, y)   # ゲームの (x, z, 高さ y) → Blender

# ---------- 材質（壁紙・天井は細かい凹凸のある白、床は cg_lib の木の板） ----------
def cloth_tex(name, base, amp=7, seed=1):
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); S = 256; im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(5000):
        x, y = rnd.randrange(S), rnd.randrange(S); v = rnd.randint(-amp, amp); d.point((x, y), fill=tuple(max(0, min(255, c + v)) for c in base))
    for i in range(160):
        x, y = rnd.randrange(S), rnd.randrange(S); v = rnd.randint(-amp, 0); d.line([(x, y), (x + rnd.randint(2, 6), y + rnd.randint(-1, 1))], fill=tuple(max(0, c + v) for c in base))
    im.save(p); return p
def board_tex(name, base, n=6, seed=2):   # 板張りの天井（和室）
    p = os.path.join(TEX, name + ".png"); rnd = random.Random(seed); S = 512; im = Image.new("RGB", (S, S), base); d = ImageDraw.Draw(im)
    for i in range(n):
        c = rnd.randint(-14, 14); x0 = i * S // n; d.rectangle([x0, 0, x0 + S // n - 1, S], fill=tuple(max(0, v + c) for v in base))
        for k in range(30): x = x0 + rnd.randint(2, S // n - 3); d.line([(x, 0), (x + rnd.randint(-6, 6), S)], fill=tuple(max(0, v + c - 18) for v in base))
        d.line([(x0, 0), (x0, S)], fill=tuple(max(0, v - 60) for v in base), width=2)
    im.save(p); return p
def grid_tex(name, bg, fg, nx, ny, frame=8):   # 障子・ふすまの格子
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (256, 512), bg); d = ImageDraw.Draw(im)
    for i in range(1, nx): x = i * 256 // nx; d.line([(x, 0), (x, 511)], fill=fg, width=3)
    for j in range(1, ny): y = j * 512 // ny; d.line([(0, y), (255, y)], fill=fg, width=3)
    d.rectangle([0, 0, 255, 511], outline=fg, width=frame); im.save(p); return p
def fusuma_tex():
    p = os.path.join(TEX, "fusuma2.png"); rnd = random.Random(4); im = Image.new("RGB", (256, 512), (226, 214, 186)); d = ImageDraw.Draw(im)
    for k in range(40): x, y = rnd.randint(0, 255), rnd.randint(0, 511); d.ellipse([x, y, x + 30, y + 14], fill=(214, 200, 168))
    for k in range(5): y = 120 + k * 22; d.line([(40, y), (210, y - 30)], fill=(150, 160, 130), width=2)
    d.ellipse([200, 250, 222, 272], outline=(120, 100, 70), width=3); d.rectangle([0, 0, 255, 511], outline=(70, 50, 34), width=10); im.save(p); return p
if WA:
    wallM = mat("wawall", img=cloth_tex("wawall", (206, 190, 158), 12, 6), rough=0.95)   # 聚楽壁（砂のような土色の壁）
    ceilM = mat("waceil", img=board_tex("waceil", (170, 128, 84)), rough=0.8)
    shojiM = mat("shoji2", img=grid_tex("shoji2", (240, 236, 224), (150, 112, 70), 3, 6), rough=0.9); fuM = mat("fusuma2", img=fusuma_tex(), rough=0.8)
else:
    wallM = mat("k1wall", img=cloth_tex("k1wall", (236, 234, 228), 6, 3), rough=0.92)
    ceilM = mat("k1ceil", img=cloth_tex("k1ceil", (242, 241, 237), 4, 4), rough=0.95)
genkanM = mat("k1genkan", img=cloth_tex("k1genkan", (118, 114, 108), 14, 5), rough=0.8)
skyEm = mat("k1sky", (0.75, 0.82, 0.92), em=1.4)
lampW = mat("k1lamp", (1.0, 0.95, 0.86), em=10.0)

C.col("k1room"); C.init()
for k, c, r, me in [("steel", (0.30, 0.31, 0.32), 0.45, 0.6), ("alu", (0.70, 0.71, 0.72), 0.3, 0.8), ("kpanel", (0.90, 0.89, 0.86), 0.3, 0.0),
                    ("frost", (0.82, 0.86, 0.88), 0.2, 0.0), ("pan", (0.86, 0.87, 0.88), 0.4, 0.0), ("switch", (0.93, 0.93, 0.91), 0.4, 0.0),
                    ("fridge2", (0.80, 0.81, 0.80), 0.35, 0.15), ("bedding", (0.42, 0.53, 0.62), 0.85, 0.0), ("cushion", (0.70, 0.52, 0.36), 0.85, 0.0)]:
    C.mat(k, c, r, me)

# ---------- 床・天井・壁（壁と天井は bake_lib の箱、床は 1 枚ずつの板） ----------
C.floor("genkan", -HX, HX, 0.0, 0.9, "tile")                        # 玄関（Blender の y は 0〜0.9 = ゲームの z 0〜−0.9）
for o in list(C.group.objects):
    if o.name.startswith(("tile base", "porcelain tile")): o.location.z -= 0.12   # 玄関は 12 cm 低い
C.floor("hall", -HX, HX, 0.9, -ZH, "wood")
if WA:   # 8 畳（1.7 m × 0.975 m を 2 列 × 4 段）。い草の畳と黒い縁、敷居
    tw, td = LW, LD / 4
    for i in range(2):
        for j in range(4):
            cx, cy = -LW + (i + 0.5) * tw, -ZH + (j + 0.5) * td
            cbox("tatami mat", (cx, cy, 0.03), (tw - 0.01, td - 0.01, 0.06), "tatami", 0.006)
            for sgn in (-1, 1): cbox("tatami border", (cx, cy + sgn * (td / 2 - 0.022), 0.061), (tw - 0.012, 0.04, 0.004), "black", 0.001)
    cbox("shikii", G(0, ZH - 0.02, 0.03), (2 * LW, 0.05, 0.06), "oak", 0.003)
else: C.floor("room", -LW, LW, -ZH, -ZL, "wood")
cbox("agarikamachi", G(0, -0.9, -0.06), (2 * HX, 0.09, 0.12), "darkwood", 0.01)    # 上がり框
for x0, x1, z0, z1 in ((-HX, HX, ZH, 0), (-LW, LW, ZL, ZH)): floor_plane(x0, x1, z0, z1, H, ceilM, 1.0, "ceil", down=True)
def wall(x0, z0, x1, z1, h=H, y0=0.0, base=True, side=1):
    L = math.hypot(x1 - x0, z1 - z0)
    if L < 0.02: return
    if abs(z1 - z0) < 1e-6:
        box(L, h, 0.12, (x0 + x1) / 2, y0 + h / 2, z0, wallM, 1.0, "wall")
        if base and y0 == 0: cbox("baseboard", G((x0 + x1) / 2, z0 + side * 0.069, 0.04), (L, 0.016, 0.08), "trim", 0.003)
    else:
        box(0.12, h, L, x0, y0 + h / 2, (z0 + z1) / 2, wallM, 1.0, "wall")
        if base and y0 == 0: cbox("baseboard", G(x0 + side * 0.069, (z0 + z1) / 2, 0.04), (0.016, L, 0.08), "trim", 0.003)
    cbox("mawaribuchi", G((x0 + x1) / 2 + (side * 0.066 if abs(z1 - z0) > 1e-6 else 0), (z0 + z1) / 2 + (side * 0.066 if abs(z1 - z0) < 1e-6 else 0), y0 + h - 0.015),
         (0.02 if abs(z1 - z0) > 1e-6 else L, L if abs(z1 - z0) > 1e-6 else 0.02, 0.03), "trim", 0.002) if y0 + h >= H - 0.01 else None
# 玄関の壁（扉の口）・廊下の左右・部屋との境・部屋の左右・窓の壁
wall(-HX, 0.06, -0.45, 0.06, side=-1); wall(0.45, 0.06, HX, 0.06, side=-1); box(0.9, H - 2.0, 0.12, 0, 2.0 + (H - 2.0) / 2, 0.06, wallM, 1.0, "lintel")
wall(-HX - 0.06, 0, -HX - 0.06, ZH + 0.12, side=1); wall(HX + 0.06, 0, HX + 0.06, ZH + 0.12, side=-1)   # 端は隣の壁の中で止める（面が重なると黒くなる）
wall(-LW, ZH + 0.06, -0.7, ZH + 0.06, side=-1); wall(0.7, ZH + 0.06, LW, ZH + 0.06, side=-1)
for a, b in ((-HX, -0.72), (0.72, HX)): cbox("baseboard", G((a + b) / 2, ZH + 0.129, 0.04), (b - a, 0.016, 0.08), "trim", 0.003)
box(1.4, H - 2.0, 0.12, 0, 2.0 + (H - 2.0) / 2, ZH + 0.06, wallM, 1.0, "lintel")
wall(-LW - 0.06, ZH + 0.12, -LW - 0.06, ZL - 0.12, side=1); wall(LW + 0.06, ZH + 0.12, LW + 0.06, ZL - 0.12, side=-1)
wall(-LW, ZL - 0.06, -WW, ZL - 0.06, side=1); wall(WW, ZL - 0.06, LW, ZL - 0.06, side=1)
box(2 * WW, WY0, 0.12, 0, WY0 / 2, ZL - 0.06, wallM, 1.0, "sill"); box(2 * WW, H - WY1, 0.12, 0, WY1 + (H - WY1) / 2, ZL - 0.06, wallM, 1.0, "head")
box(2 * WW, WY1 - WY0, 0.02, 0, (WY0 + WY1) / 2, ZL - 0.9, skyEm, 1.0, "skyglow"); CASTERS.append(BAKE.pop())

# ---------- 玄関: 鉄の扉・のぞき穴・ドアクローザー・郵便受け・靴箱・インターホン・分電盤 ----------
cbox("steel door", G(0, 0.0, 1.0), (0.86, 0.045, 2.0), "steel", 0.006)
for q in (-0.45, 0.45): cbox("door frame", G(q, 0.0, 1.0), (0.04, 0.10, 2.02), "steel", 0.004)
cbox("door frame top", G(0, 0.0, 2.02), (0.94, 0.10, 0.04), "steel", 0.004)
cline("lever handle", G(0.33, -0.04, 1.0), G(0.21, -0.04, 1.0), 0.011, "chrome"); ccyl("lock rosette", G(0.33, -0.03, 1.0), 0.03, 0.012, "chrome", 20, rot=(pi / 2, 0, 0))
ccyl("door chain plate", G(-0.38, -0.03, 1.35), 0.02, 0.01, "chrome", 12, rot=(pi / 2, 0, 0)); ccyl("peephole", G(0, -0.03, 1.5), 0.012, 0.02, "black", 12, rot=(pi / 2, 0, 0))
cbox("door closer", G(0.2, -0.05, 1.93), (0.28, 0.06, 0.06), "steel", 0.01); cline("closer arm", G(0.08, -0.06, 1.93), G(0.08, -0.25, 2.0), 0.008, "steel")
cbox("mail slot", G(0, -0.03, 0.85), (0.3, 0.03, 0.06), "steel", 0.004)
placed(C.genkan, -HX + 0.52, 0.45, 0.0)
for o in list(C.group.objects):
    if o.name.startswith(("slippers", "entrance mat", "shoe storage", "shoe cabinet pulls")) and o.location.y < 0.95: o.location.z -= 0.12
cbox("intercom", G(HX - 0.01, -1.15, 1.4), (0.02, 0.12, 0.17), "switch", 0.006); cbox("intercom screen", G(HX - 0.025, -1.15, 1.43), (0.006, 0.07, 0.05), "screen", 0.002)
cbox("breaker box", G(HX - 0.03, -0.35, 2.05), (0.06, 0.36, 0.26), "switch", 0.006)
cbox("light switch", G(-HX + 0.01, -1.05, 1.2), (0.012, 0.07, 0.12), "switch", 0.003)

# ---------- 廊下の台所（左の壁）: 流し・1 口のコンロ・つり戸棚・換気扇・キッチンパネル ----------
KX = -HX; KZ0, KZ1 = -1.05, -2.85; KL = KZ0 - KZ1   # 1.8 m
def kitchen1k(x, y):
    w = KL
    C.cabinet(x, y, w, 0.6, 0.78, "white")
    for o in list(C.group.objects):
        if o.name.startswith("cabinet top"): bpy.data.objects.remove(o, do_unlink=True)
    cbox("stainless worktop", (x, y, 0.86), (w + 0.02, 0.62, 0.035), "chrome", 0.006)
    cbox("sink bowl", (x - 0.42, y + 0.02, 0.85), (0.6, 0.42, 0.02), "metal", 0.02); cbox("sink drain", (x - 0.42, y + 0.02, 0.862), (0.5, 0.34, 0.006), "black", 0.02)
    cline("faucet riser", (x - 0.42, y + 0.24, 0.87), (x - 0.42, y + 0.24, 1.12), 0.014, "chrome"); cline("faucet spout", (x - 0.42, y + 0.24, 1.12), (x - 0.42, y + 0.06, 1.1), 0.012, "chrome")
    cline("faucet lever", (x - 0.42, y + 0.26, 1.13), (x - 0.42, y + 0.33, 1.17), 0.008, "chrome")
    cbox("gas hob", (x + 0.48, y, 0.885), (0.56, 0.48, 0.04), "black", 0.01)
    for a in (-0.12, 0.13):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.08, minor_radius=0.006, major_segments=28, minor_segments=6, location=(x + 0.48 + a, y - 0.02, 0.91)); C.put(bpy.context.object, "burner trivet", "metal")
        ccyl("burner", (x + 0.48 + a, y - 0.02, 0.905), 0.04, 0.012, "steel", 18)
    cbox("kitchen panel", (x, y + 0.305, 1.32), (w, 0.012, 0.88), "kpanel", 0.004)
    cbox("upper cabinet", (x - 0.3, y + 0.14, 1.95), (w - 0.6, 0.34, 0.6), "white", 0.008)
    for i in range(2): cbox("upper door seam", (x - 0.3 + (i - 0.5) * (w - 0.6) / 2, y - 0.03, 1.95), ((w - 0.6) / 2 - 0.012, 0.006, 0.58), "white", 0.004)
    cbox("range hood", (x + 0.6, y + 0.1, 1.98), (0.6, 0.42, 0.28), "metal", 0.012); cbox("hood duct", (x + 0.6, y + 0.22, 2.24), (0.22, 0.18, 0.3), "metal", 0.006)
    cbox("dish rack tray", (x - 0.02, y - 0.05, 0.882), (0.36, 0.28, 0.012), "chrome", 0.004)
    for q in (-0.13, 0.13): cline("dish rack wire", (x - 0.02 - 0.17, y - 0.05 + q, 0.95), (x - 0.02 + 0.17, y - 0.05 + q, 0.95), 0.003, "chrome")
    for q in (-0.17, 0.17):
        for r in (-0.13, 0.13): cline("dish rack post", (x - 0.02 + q, y - 0.05 + r, 0.885), (x - 0.02 + q, y - 0.05 + r, 0.95), 0.003, "chrome")
    for i in range(3): ccyl("rack plate", (x - 0.1 + i * 0.07, y - 0.05, 0.97), 0.09, 0.012, "ceramic", 20, rot=(0, pi / 2.4, 0))
    C.mug(x + 0.1, y + 0.18, 0.88, "white"); ccyl("dish soap", (x - 0.75, y + 0.2, 0.93), 0.03, 0.15, "sage", 16)
    ccyl("kettle", (x + 0.35, y - 0.02, 0.95), 0.085, 0.11, "steel", 24, r2=0.06); cline("kettle handle", (x + 0.27, y - 0.02, 1.05), (x + 0.43, y - 0.02, 1.05), 0.008, "black")
placed(kitchen1k, KX + 0.31, -(KZ0 + KZ1) / 2, pi / 2)   # 背中は左の壁（−x）。正面は +x
# 右の壁: 洗濯機（防水パンの上）・浴室の扉・冷蔵庫と電子レンジ
cbox("washer pan", G(HX - 0.32, -1.15, 0.04), (0.64, 0.64, 0.08), "pan", 0.02)
placed(C.washer, HX - 0.32, 1.15, -pi / 2)       # 正面を −x（廊下）に
cline("water tap", G(HX - 0.02, -1.0, 1.15), G(HX - 0.1, -1.0, 1.15), 0.012, "chrome")
cbox("bath door frame", G(HX + 0.01, -1.95, 1.0), (0.05, 0.78, 2.02), "white", 0.004)
cbox("bath folding door", G(HX - 0.01, -1.95, 0.98), (0.03, 0.7, 1.9), "frost", 0.006)
for q in (-0.17, 0.17): cbox("folding door seam", G(HX - 0.03, -1.95 + q, 0.98), (0.012, 0.015, 1.88), "white", 0.002)
cbox("bath door pull", G(HX - 0.04, -2.22, 1.0), (0.02, 0.03, 0.14), "white", 0.003); cbox("bath step", G(HX - 0.02, -1.95, 0.03), (0.06, 0.74, 0.06), "white", 0.004)
def fridge_small(x, y):
    cbox("fridge body", (x, y, 0.62), (0.5, 0.56, 1.22), "fridge2", 0.03)
    cbox("fridge door upper", (x, y - 0.29, 0.86), (0.48, 0.03, 0.7), "fridge2", 0.02); cbox("fridge door lower", (x, y - 0.29, 0.25), (0.48, 0.03, 0.46), "fridge2", 0.02)
    cbox("fridge handle", (x + 0.2, y - 0.315, 0.74), (0.025, 0.025, 0.26), "metal", 0.006)
    cbox("microwave", (x, y + 0.01, 1.38), (0.46, 0.36, 0.28), "white", 0.02); cbox("microwave window", (x - 0.06, y - 0.17, 1.38), (0.28, 0.008, 0.18), "screen", 0.004)
    cbox("microwave panel", (x + 0.16, y - 0.17, 1.38), (0.09, 0.008, 0.2), "black", 0.003)
    cbox("fridge magnet", (x - 0.1, y - 0.31, 1.0), (0.08, 0.006, 0.1), "yellow", 0.002)
placed(fridge_small, HX - 0.3, 2.75, -pi / 2)
cbox("hall light", G(0, -1.9, H - 0.02), (0.22, 0.22, 0.03), "lamp", 0.01); cbox("hall light2", G(0, -0.5, H - 0.02), (0.18, 0.18, 0.03), "lamp", 0.01)

# ---------- 部屋の入口: 開いた引き戸（すりガラス） ----------
for q in (-0.72, 0.72): cbox("room door jamb", G(q, ZH + 0.06, 1.0), (0.04, 0.14, 2.0), "oak", 0.004)
cbox("room door header", G(0, ZH + 0.06, 2.0), (1.48, 0.14, 0.04), "oak", 0.004)
if WA:
    box(0.7, 1.82, 0.03, -0.55, 0.92, ZH + 0.14, fuM, 1.0, "fusuma door"); cbox("fusuma pull", G(-0.3, ZH + 0.12, 0.92), (0.05, 0.05, 0.05), "black", 0.02)
    cbox("kamoi", G(0, ZH + 0.06, 1.85), (2 * HX, 0.16, 0.05), "oak", 0.003); cbox("nageshi", G(0, ZH - 0.01, 1.9), (2 * LW, 0.04, 0.09), "oak", 0.003)
    cbox("ranma", G(0, ZH - 0.005, 2.12), (1.4, 0.03, 0.3), "darkwood", 0.004)
    for q in range(-6, 7): cbox("ranma slat", G(q * 0.1, ZH - 0.025, 2.12), (0.015, 0.012, 0.28), "oak", 0.001)
else:
    cbox("sliding door", G(-0.55, ZH + 0.14, 0.99), (0.7, 0.035, 1.96), "oak", 0.006); cbox("sliding door glass", G(-0.55, ZH + 0.14, 1.2), (0.44, 0.045, 1.2), "frost", 0.004)
cbox("door rail", G(0, ZH + 0.06, 0.005), (1.44, 0.06, 0.01), "alu", 0.002)

# ---------- 窓: アルミの引き違い窓・網戸・クレセント錠・カーテン・エアコン ----------
for q in (-WW, 0.0, WW): cbox("sash vertical", G(q, ZL - 0.05, (WY0 + WY1) / 2), (0.045, 0.07, WY1 - WY0), "alu", 0.004)
for q in (WY0 + 0.02, WY1 - 0.02): cbox("sash horizontal", G(0, ZL - 0.05, q), (2 * WW, 0.08, 0.045), "alu", 0.004)
cbox("crescent lock", G(-0.04, ZL - 0.01, 0.95), (0.04, 0.03, 0.08), "alu", 0.004)
for q in (0.02, WW - 0.02): cbox("screen door stile", G(q, ZL - 0.11, (WY0 + WY1) / 2), (0.025, 0.02, WY1 - WY0 - 0.02), "alu", 0.003)
for q in (WY0 + 0.03, WY1 - 0.03): cbox("screen door rail", G(WW * 0.5, ZL - 0.11, q), (WW, 0.02, 0.025), "alu", 0.003)
cbox("window sill", G(0, ZL + 0.01, WY0), (2 * WW + 0.06, 0.06, 0.02), "trim", 0.003)
if WA:
    for sd in (-1, 1): box(0.9, WY1 - WY0, 0.03, sd * (WW - 0.35), (WY0 + WY1) / 2, ZL + 0.08, shojiM, 1.0, "shoji")
    cbox("window kamoi", G(0, ZL + 0.06, WY1 + 0.03), (2 * LW, 0.12, 0.05), "oak", 0.003); cbox("window shikii", G(0, ZL + 0.06, WY0 - 0.01), (2 * WW, 0.12, 0.03), "oak", 0.003)
else: placed(lambda x, y: C.curtain(x, y, 2 * WW + 0.2), 0, -ZL, pi)
placed(C.aircon, 0.55 if not WA else -0.6, -ZL - 0.14, 0.0)
for o in list(C.group.objects):
    if o.name.startswith(("split AC", "air outlet", "curtain track", "pleated curtain")): o.location.z -= 0.12
cline("aircon pipe cover", G(1.05, ZL + 0.02, 2.2), G(1.4, ZL + 0.02, 2.2), 0.04, "white")
if WA:   # 四角い和紙の照明（ひもつき）
    for q in (-1, 1):
        cbox("washi frame", G(q * 0.24, ZH - LD * 0.5, H - 0.5), (0.03, 0.5, 0.24), "darkwood", 0.003); cbox("washi frame", G(0, ZH - LD * 0.5 + q * 0.24, H - 0.5), (0.5, 0.03, 0.24), "darkwood", 0.003)
    cbox("washi shade", G(0, ZH - LD * 0.5, H - 0.5), (0.46, 0.46, 0.22), "lamp", 0.01); cline("lamp cord", G(0, ZH - LD * 0.5, H - 0.38), G(0, ZH - LD * 0.5, H), 0.006, "black")
    cline("pull string", G(0.1, ZH - LD * 0.5, H - 0.62), G(0.1, ZH - LD * 0.5, H - 0.95), 0.003, "paper")
else:
    cbox("room light", G(0, ZH - LD * 0.5, H - 0.035), (0.5, 0.5, 0.06), "white", 0.03); ccyl("room light lens", G(0, ZH - LD * 0.5, H - 0.07), 0.23, 0.02, "lamp", 40)
for x, z in ((-LW + 0.01, ZH - 0.4), (LW - 0.01, ZL + 0.6)): cbox("outlet", G(x, z, 0.25), (0.012, 0.07, 0.12), "switch", 0.003)
cbox("room switch", G(0.78, ZH - 0.01, 1.2), (0.07, 0.012, 0.12), "switch", 0.003)

if not WA:
    # ---------- 家具: ベッド・クローゼット・テレビ台・ローテーブル・ラグ・本棚・観葉植物 ----------
    BCX, BCZ = LW - 0.5, ZH - 1.35
    placed(lambda x, y: C.bed(x, y, 0.97), BCX, -BCZ, pi)
    for o in list(C.group.objects):
        if o.name.startswith("duvet"): o.data.materials[0] = C.M["bedding"]
    def closet_built(x, y):
        w = 1.3
        cbox("closet body", (x, y, 1.16), (w, 0.62, 2.32), "white", 0.006)
        for i in range(4): cbox("folding door", (x - w / 2 + (i + 0.5) * w / 4, y - 0.315, 1.13), (w / 4 - 0.01, 0.025, 2.18), "white", 0.004)
        for q in (-0.17, 0.17): cbox("closet knob", (x + q, y - 0.335, 1.05), (0.02, 0.02, 0.1), "metal", 0.003)
        cbox("closet frame top", (x, y - 0.32, 2.25), (w + 0.04, 0.04, 0.05), "oak", 0.003)
    placed(closet_built, -LW + 0.31, -(ZH - 0.8), pi / 2)
    def tvset(x, y):
        C.cabinet(x, y, 1.0, 0.38, 0.36, "oak")
        cbox("TV", (x, y + 0.04, 0.72), (0.78, 0.045, 0.46), "black", 0.008); cbox("TV screen", (x, y + 0.016, 0.72), (0.74, 0.006, 0.42), "screen", 0.003)
        cbox("TV stand", (x, y + 0.04, 0.47), (0.2, 0.14, 0.03), "black", 0.004)
        cbox("game console", (x + 0.3, y - 0.05, 0.47), (0.17, 0.12, 0.04), "white", 0.006); cbox("router", (x - 0.35, y + 0.05, 0.48), (0.12, 0.1, 0.05), "black", 0.005)
    placed(tvset, -LW + 0.21, -(ZL + 1.6), -pi / 2 + pi)
    C.rug(-0.3, -(ZL + 1.75), 1.4, 1.2)
    C.table(-0.3, -(ZL + 1.75), 0.75, 0.5, 0.33, "oak")
    C.mug(-0.45, -(ZL + 1.68), 0.355, "sage"); C.book(-0.15, -(ZL + 1.82), 0.355, 0.15, 0.21, 0.02, "navy", 0.2)
    cbox("remote", G(-0.12, ZL + 1.62, 0.36), (0.05, 0.16, 0.02), "black", 0.006)
    for dx, dz in ((0.35, 0.0), (-0.3, 0.55)): cbox("floor cushion", G(-0.3 + dx, ZL + 1.75 + dz, 0.07), (0.42, 0.42, 0.1), "cushion", 0.05)
    def colorbox(x, y):
        cbox("color box", (x, y, 0.45), (0.42, 0.3, 0.88), "white", 0.006)
        for z in (0.32, 0.6): cbox("color box shelf", (x, y, z), (0.4, 0.28, 0.015), "white", 0.002)
        for i in range(7): cbox("book spine", (x - 0.16 + i * 0.05, y - 0.02, 0.15 + (i // 4) * 0.29), (0.035, 0.18, 0.21 - (i % 3) * 0.02), random.choice(["navy", "rust", "sage", "tan", "red"]), 0.002)
        cbox("storage basket", (x, y - 0.01, 0.73), (0.34, 0.24, 0.2), "tan", 0.02)
    placed(colorbox, -LW + 0.17, -(ZL + 0.45), -pi / 2 + pi)
    C.plant(LW - 0.3, -(ZL + 0.35), 0.7)
    placed(lambda x, y: C.art(x, y, 1.45, 0.5, 0.36), LW - 0.03, -(ZH - 2.6), -pi / 2)
    cbox("wall clock", G(-LW + 0.02, ZH - 2.2, 1.9), (0.03, 0.28, 0.28), "white", 0.12); cbox("clock face", G(-LW + 0.04, ZH - 2.2, 1.9), (0.006, 0.24, 0.24), "paper", 0.1)
    cbox("hanger rail", G(-0.6, ZL + 0.45, 2.05), (0.9, 0.03, 0.02), "alu", 0.004)
else:
    # ---------- 和室の家具: 押し入れ（ふすま 2 枚）・ちゃぶ台・座布団・布団・小さなテレビ・たんす・掛け軸 ----------
    box(0.8, H - 0.05, 1.8, -LW + 0.4, (H - 0.05) / 2, ZH - 1.05, wallM, 1.0, "oshiire")
    for k in (0, 1): box(0.03, 1.78, 0.9, -LW + 0.81, 0.91, ZH - 0.6 - k * 0.9, fuM, 1.0, "fusuma")
    cbox("oshiire kamoi", G(-LW + 0.82, ZH - 1.05, 1.83), (0.06, 1.8, 0.06), "oak", 0.003); cbox("oshiire shikii", G(-LW + 0.82, ZH - 1.05, 0.065), (0.06, 1.8, 0.02), "oak", 0.003)
    for k in (0, 1): cbox("fusuma pull", G(-LW + 0.84, ZH - 0.6 - k * 0.9 + (0.3 if k == 0 else -0.3), 0.92), (0.01, 0.05, 0.05), "black", 0.02)
    CX, CZ = -0.25, ZH - 2.6
    ccyl("chabudai top", G(CX, CZ, 0.31), 0.45, 0.03, "darkwood", 40)
    for dx, dz in ((-0.25, -0.25), (0.25, -0.25), (-0.25, 0.25), (0.25, 0.25)): cbox("chabudai leg", G(CX + dx, CZ + dz, 0.15), (0.045, 0.045, 0.3), "darkwood", 0.006)
    ccyl("teapot", G(CX + 0.12, CZ - 0.05, 0.38), 0.07, 0.1, "sage", 20, r2=0.05); ccyl("yunomi", G(CX - 0.12, CZ + 0.06, 0.36), 0.035, 0.08, "ceramic", 16)
    ccyl("mikan bowl", G(CX - 0.05, CZ - 0.18, 0.34), 0.12, 0.04, "darkwood", 24, r2=0.08)
    for q in range(4): C.ball("mikan", G(CX - 0.05 + 0.05 * math.cos(q * 1.6), CZ - 0.18 + 0.05 * math.sin(q * 1.6), 0.39), (0.035, 0.035, 0.03), "yellow")
    for dx, dz in ((0, 0.75), (0.75, 0)): cbox("zabuton", G(CX + dx, CZ + dz, 0.05), (0.52, 0.52, 0.09), "red", 0.04)
    FX, FZ = LW - 0.6, ZH - 1.35
    cbox("shikibuton", G(FX, FZ, 0.05), (1.0, 2.0, 0.09), "white", 0.04); cbox("kakebuton", G(FX, FZ - 0.2, 0.13), (1.05, 1.5, 0.09), "rust", 0.05)
    cbox("makura", G(FX, FZ + 0.78, 0.13), (0.5, 0.3, 0.1), "linen", 0.04)
    def tvset_wa(x, y):
        cbox("tv dai", (x, y, 0.19), (0.75, 0.35, 0.38), "darkwood", 0.006); cbox("tv dai door", (x, y - 0.178, 0.19), (0.7, 0.01, 0.3), "oak", 0.004)
        cbox("small TV", (x, y + 0.04, 0.6), (0.62, 0.05, 0.4), "black", 0.008); cbox("small TV screen", (x, y + 0.012, 0.6), (0.58, 0.006, 0.36), "screen", 0.003)
    placed(tvset_wa, LW - 0.3, -(ZL + 0.75), -pi / 2)
    def tansu(x, y):
        cbox("tansu", (x, y, 0.43), (0.6, 0.4, 0.86), "darkwood", 0.006)
        for i in range(4): cbox("tansu drawer", (x, y - 0.205, 0.12 + i * 0.2), (0.56, 0.012, 0.18), "oak", 0.003); cbox("tansu pull", (x, y - 0.215, 0.12 + i * 0.2), (0.1, 0.01, 0.02), "black", 0.003)
    placed(tansu, -LW + 0.22, -(ZL + 0.4), pi / 2)
    cbox("kakejiku", G(LW - 0.015, ZH - 2.5, 1.35), (0.01, 0.4, 1.0), "paper", 0.002); cbox("kakejiku rod", G(LW - 0.02, ZH - 2.5, 0.84), (0.02, 0.46, 0.02), "darkwood", 0.004)
    cbox("wall calendar", G(-LW + 0.02, ZH - 2.3, 1.45), (0.01, 0.35, 0.5), "paper", 0.002)

# 当たり（ゲーム側）。台所・洗濯機・冷蔵庫・靴箱・ベッド・クローゼット・テレビ台・ローテーブル・本棚・植木
COL = BL.COL
COL.extend([[-HX, -HX + 0.62, KZ1, KZ0], [HX - 0.6, HX, -1.48, -0.82], [HX - 0.6, HX, -3.05, -2.45], [-HX, -HX + 0.38, -0.88, -0.25]])
if WA:
    COL.extend([[-LW, -LW + 0.85, ZH - 1.95, ZH], [CX - 0.5, CX + 0.5, CZ - 0.5, CZ + 0.5], [LW - 0.7, LW, ZL + 0.5, ZL + 1.0], [-LW, -LW + 0.45, ZL, ZL + 0.6]])
    ACT_SLEEP = (FX - 0.75, FZ, "布団で寝る（保存してから寝る）"); ACT_CLOSET = (-LW + 1.25, ZH - 1.05, "押し入れを開ける"); WAKE = (FX - 0.8, FZ + 0.4, -2.2)
    BOXES = [[0.35, ZH - 0.5], [0.85, ZH - 0.45], [0.6, ZH - 0.55]]
else:
    COL.extend([[-LW, -LW + 0.66, ZH - 1.5, ZH], [BCX - 0.55, BCX + 0.55, BCZ - 1.05, BCZ + 1.1], [-0.68, 0.08, ZL + 1.5, ZL + 2.0],
                [-LW, -LW + 0.42, ZL + 1.1, ZL + 2.1], [-LW, -LW + 0.34, ZL + 0.2, ZL + 0.7], [LW - 0.5, LW, ZL, ZL + 0.6]])
    ACT_SLEEP = (BCX - 0.75, BCZ, "ベッドで寝る（保存してから寝る）"); ACT_CLOSET = (-LW + 0.95, ZH - 0.8, "クローゼットを開ける"); WAKE = (BCX - 0.8, BCZ + 0.3, -2.0)
    BOXES = [[0.15, ZH - 2.6], [0.65, ZH - 2.55], [0.4, ZH - 2.65]]

# ---------- 焼き込みの光: 窓の外の昼の光（空）・天井の照明・廊下の照明 ----------
C.light("window daylight", G(0, ZL - 1.2, 1.2), 380, 2.4, (0.80, 0.88, 1.0), G(0, ZL + 2.0, 0.6))
C.light("room ceiling", G(0, ZH - LD * 0.5, H - 0.12), 60, 0.5, (1.0, 0.93, 0.82))
C.light("hall ceiling", G(0, -1.9, H - 0.08), 30, 0.3, (1.0, 0.9, 0.78)); C.light("genkan ceiling", G(0, -0.5, H - 0.08), 18, 0.25, (1.0, 0.9, 0.78))
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.08

# ---------- cg_lib の物を焼き込みの束に入れる（ガラス以外）。曲げ・面取りを形にする ----------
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
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))
if os.environ.get("DBG"):
    cam = bpy.data.cameras.new("dc"); co = bpy.data.objects.new("dc", cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 18
    sc.render.resolution_x, sc.render.resolution_y = 640, 400; sc.cycles.samples = 16
    for k, (pos, rot) in enumerate([((0.0, 1.5, -0.6), (82, 0)), ((0.0, 1.4, -1.6), (115, 0))]):
        co.location = B(*pos); co.rotation_euler = (math.radians(rot[0]), 0, math.radians(rot[1])); sc.render.filepath = "/tmp/bl/dbg_%s_%d.png" % (VAR, k); bpy.ops.render.render(write_still=True)
    sys.exit(0)
BL.finish({ "b":[-LW, LW, ZL, -0.25], "col":COL, "start":[-0.2, -0.55, 0], "wake":list(WAKE), "H":H, "zl":ZL, "ww":WW, "wy":[WY0, WY1], "boxes":BOXES,
            "boxact":[sum(b[0] for b in BOXES) / 3, BOXES[0][1] + 0.6],
            "acts":[{ "k":"out", "lab":"外に出る", "x":0, "z":-0.5, "r":0.9 }, { "k":"water", "lab":"台所（料理する・水を飲む）", "x":-HX + 0.85, "z":KZ0 - 0.5, "r":0.8 },
                    { "k":"bath", "lab":"お風呂（シャワーを浴びる）", "x":HX - 0.4, "z":-1.95, "r":0.6 }, { "k":"sleep", "lab":ACT_SLEEP[2], "x":ACT_SLEEP[0], "z":ACT_SLEEP[1], "r":1.0 },
                    { "k":"closet", "lab":ACT_CLOSET[2], "x":ACT_CLOSET[0], "z":ACT_CLOSET[1], "r":0.9 }, { "k":"curtain", "lab":"窓の外を見る", "x":0, "z":ZL + 0.8, "r":1.1 }] },
          [((0.0, 1.5, -0.6), (82, 0, 0)), ((LW - 0.45, 1.5, ZH - 0.35), (78, 28, 0)), ((0.2, 1.45, ZL + 0.5), (78, 180, 0)), ((0.55, 1.5, -1.0), (75, 75, 0))])
