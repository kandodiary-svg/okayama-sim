# 窓の向こうの部屋（インテリアマッピング）の絵を Blender で作る。
# 部屋ごとに、窓の面の真ん中から 5 つの面（奥・左・右・床・天井）を、面の長方形ちょうどに合わせたカメラで撮り、1 枚の絵（8×8 マス、1 マス 256 画素）に並べる。
# ゲーム側（app.js の fRoom）は、窓から見た視線が部屋の箱に当たった面と、その面の上の位置でこの絵を引く。
# 使い方: python3 tools/blender/rooms.py OUT.jpg [samples] [face_px]
# 座標（Blender）: x = 窓に沿って右、y = 窓から奥へ、z = 上。窓の面は y = 0（壁は作らず、そこから昼の光が入る）
import bpy, math, os, random, sys
from mathutils import Vector, Matrix
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("-")]
OUT = args[0] if args else "/tmp/bl/rooms.jpg"
SAMPLES = int(args[1]) if len(args) > 1 else 48
FP = int(args[2]) if len(args) > 2 else 256
ONLY = os.environ.get("ROOM")          # 1 部屋だけ作り直して確かめる時
TMP = "/tmp/bl/rooms"; os.makedirs(TMP, exist_ok=True)

MATS = {}
def reset():
    MATS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3
    sc.render.resolution_x = sc.render.resolution_y = FP; sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0.3   # 明るい照明が白く飛ばないように
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.62, 0.72, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
    return sc

def mat(name, col, rough=0.6, metal=0.0, emit=None, noise=0.0, scale=8.0, tex=None):
    k = (name, col, rough, metal, emit, noise, scale, tex)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit: b.inputs["Emission Color"].default_value = (*emit[0], 1); b.inputs["Emission Strength"].default_value = emit[1]
    if noise > 0 or tex:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        if tex == "wood":   # 木目（板の継ぎ目 = レンガの模様、木目 = x 方向に引き伸ばした雑音）
            mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.5, 30.0, 1.5); nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
            nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.0; nz.inputs["Detail"].default_value = 4.0; nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
            br = nt.nodes.new("ShaderNodeTexBrick"); nt.links.new(tc.outputs["Object"], br.inputs["Vector"]); br.inputs["Scale"].default_value = scale * 0.25
            br.inputs["Mortar Size"].default_value = 0.004; br.inputs["Brick Width"].default_value = 1.2; br.inputs["Row Height"].default_value = 0.15
            br.inputs["Color1"].default_value = (0.8, 0.8, 0.8, 1); br.inputs["Color2"].default_value = (1.0, 1.0, 1.0, 1); br.inputs["Mortar"].default_value = (0.35, 0.35, 0.35, 1)
            mu = nt.nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; nt.links.new(nz.outputs["Fac"], mu.inputs[0]); nt.links.new(br.outputs["Color"], mu.inputs[1])
            src = mu.outputs["Value"]
        else:
            nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 6.0; nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); src = nz.outputs["Fac"]
        mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; nt.links.new(src, mx.inputs["Factor"])
        amp = noise if noise > 0 else 0.25
        mx.inputs["A"].default_value = (*[c * (1 - amp) for c in col], 1); mx.inputs["B"].default_value = (*[min(1, c * (1 + amp)) for c in col], 1)
        nt.links.new(mx.outputs["Result"], b.inputs["Base Color"])
    MATS[k] = m; return m

def box(x0, x1, y0, y1, z0, z1, m, name="b", bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)); bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        md = o.modifiers.new("bv", "BEVEL"); md.width = bevel; md.segments = 2
    o.data.materials.append(m); return o

def cyl(x, y, z0, z1, r, m, verts=24, name="c"):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=z1 - z0, location=(x, y, (z0 + z1) / 2))
    o = bpy.context.object; o.name = name; o.data.materials.append(m); return o

def sphere(x, y, z, r, m, sc=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = sc; o.data.materials.append(m); return o

def area(x, y, z, sx, sy, power, col=(1, 0.97, 0.9), rot=(0, 0, 0)):
    bpy.ops.object.light_add(type="AREA", location=(x, y, z), rotation=rot); L = bpy.context.object.data
    L.shape = "RECTANGLE"; L.size = sx; L.size_y = sy; L.energy = power; L.color = col; return bpy.context.object

def shell(W, D, H, wall, floor, ceil, base=None):
    # 床・天井・奥と左右の壁（窓の面 y = 0 は開けたまま）
    box(-W / 2, W / 2, 0, D, -0.05, 0, floor, "floor"); box(-W / 2, W / 2, 0, D, H, H + 0.05, ceil, "ceil")
    box(-W / 2, W / 2, D, D + 0.05, 0, H, wall, "back"); box(-W / 2 - 0.05, -W / 2, 0, D, 0, H, wall, "left"); box(W / 2, W / 2 + 0.05, 0, D, 0, H, wall, "right")
    if base: box(-W / 2, W / 2, D - 0.012, D, 0, 0.08, base); box(-W / 2, -W / 2 + 0.012, 0, D, 0, 0.08, base); box(W / 2 - 0.012, W / 2, 0, D, 0, 0.08, base)
    # 窓から入る昼の光（空の色・やわらかい）
    L = area(0, 0.01, H * 0.55, W, H * 0.9, 260 * W * H / 10, (0.80, 0.86, 0.96), (math.radians(-90), 0, 0)); L.visible_camera = False

def ceiling_panels(W, D, H, nx, ny, pw=0.6, pd=0.6, power=40):
    em = mat("led", (1, 1, 1), emit=((1, 0.98, 0.94), 2.5))
    for i in range(nx):
        for j in range(ny):
            x = -W / 2 + W * (i + 0.5) / nx; y = D * (j + 0.5) / ny
            box(x - pw / 2, x + pw / 2, y - pd / 2, y + pd / 2, H - 0.01, H, em, "panel")
            area(x, y, H - 0.02, pw, pd, power, (1, 0.97, 0.92))

def round_light(x, y, H, r=0.28, power=70, warm=False):
    # 天井の丸い照明（器具は控えめに光らせ、光は点光源で）
    col = (1, 0.88, 0.7) if warm else (1, 0.97, 0.92)
    cyl(x, y, H - 0.07, H, r, mat("cl", (1, 1, 1), emit=(col, 1.6)), 32)
    bpy.ops.object.light_add(type="POINT", location=(x, y, H - 0.25)); L = bpy.context.object.data; L.energy = power; L.color = col; L.shadow_soft_size = 0.25

def curtain(W, H, side, col, open_=0.35, lace=None):
    # 窓の両側に寄せたカーテン（ひだを波の形で）。lace は真ん中のレース
    m = mat("cur" + str(col), col, 0.9, noise=0.08, scale=30)
    for s in (-1, 1):
        if side not in (0, s): continue
        x0 = s * W / 2; w = W * open_ / 2
        n = 9
        for k in range(n):
            xa = x0 - s * w * k / n; xb = x0 - s * w * (k + 1) / n
            dy = 0.05 + 0.05 * (k % 2)
            box(min(xa, xb), max(xa, xb), 0.03 + dy, 0.06 + dy, 0.05, H - 0.12, m, "cur")
    if lace:
        ml = mat("lace", lace, 0.9); ml.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.7
        box(-W / 2 * (1 - open_), W / 2 * (1 - open_), 0.035, 0.045, 0.05, H - 0.12, ml, "lace")

def chair(x, y, rot, seat, leg, h=0.45):
    o = []
    o.append(box(-0.22, 0.22, -0.22, 0.22, h - 0.04, h, seat)); o.append(box(-0.22, 0.22, 0.18, 0.22, h, h + 0.42, seat))
    for a in (-0.19, 0.19):
        for b in (-0.19, 0.19): o.append(box(a - 0.015, a + 0.015, b - 0.015, b + 0.015, 0, h - 0.04, leg))
    place(o, x, y, rot)

def place(objs, x, y, rot=0.0, z=0.0):
    for o in objs:
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, "Z") @ o.matrix_world

def books(x0, x1, y0, y1, z0, h, rng):
    x = x0
    pal = [(0.55, 0.12, 0.10), (0.12, 0.22, 0.45), (0.85, 0.82, 0.72), (0.18, 0.35, 0.20), (0.75, 0.55, 0.15), (0.3, 0.3, 0.32), (0.9, 0.9, 0.88)]
    while x < x1 - 0.03:
        w = rng.uniform(0.02, 0.05); hh = h * rng.uniform(0.7, 1.0)
        box(x, min(x1, x + w), y0, y0 + (y1 - y0) * rng.uniform(0.7, 1.0), z0, z0 + hh, mat("bk", rng.choice(pal), 0.7)); x += w + 0.002

def shelf_unit(x0, x1, y0, y1, z1, nlev, body, rng, fill=True):
    box(x0, x1, y0, y1, 0, 0.02, body); box(x0, x0 + 0.02, y0, y1, 0, z1, body); box(x1 - 0.02, x1, y0, y1, 0, z1, body); box(x0, x1, y1 - 0.01, y1, 0, z1, body)
    for i in range(nlev + 1):
        z = z1 * i / nlev; box(x0, x1, y0, y1, z, z + 0.02, body)
        if fill and i < nlev: books(x0 + 0.03, x1 - 0.03, y0 + 0.02, y1 - 0.02, z + 0.02, z1 / nlev * 0.8, rng)

def plant(x, y, h=1.1, pot=(0.85, 0.85, 0.82)):
    cyl(x, y, 0, 0.32, 0.15, mat("pot", pot, 0.5)); lf = mat("leaf", (0.12, 0.30, 0.10), 0.6, noise=0.3, scale=40)
    for k in range(9):
        a = k * 2.4; r = 0.12 + 0.05 * (k % 3)
        sphere(x + r * math.cos(a), y + r * math.sin(a), 0.4 + h * (0.3 + 0.07 * k), 0.17, lf, (1, 1, 0.7))

def monitor(x, y, z, rot=0.0):
    blk = mat("blk", (0.03, 0.03, 0.035), 0.4); scr = mat("scr", (0.2, 0.3, 0.4), 0.2, emit=((0.55, 0.70, 0.95), 1.6))
    o = [box(-0.27, 0.27, -0.02, 0.02, 0.10, 0.44, blk), box(-0.25, 0.25, -0.025, -0.02, 0.12, 0.42, scr), box(-0.03, 0.03, 0.0, 0.03, 0, 0.12, blk), box(-0.1, 0.1, -0.08, 0.08, 0, 0.01, blk)]
    place(o, x, y, rot, z)

# ---------------- 部屋 ----------------
# 1 つの部屋 = (名前, 幅, 奥行き, 高さ, 作る関数)。カメラは部屋の真ん中
ROOMS = []
def room(name, W, D, H):
    def deco(f): ROOMS.append((name, W, D, H, f)); return f
    return deco

WALLW = (0.86, 0.85, 0.81)
@room("apt_living", 3.6, 4.5, 2.45)
def _(W, D, H, rng):
    shell(W, D, H, mat("wl", WALLW, 0.85, noise=0.03, scale=60), mat("fl", (0.50, 0.33, 0.20), 0.35, tex="wood", scale=3), mat("ce", (0.93, 0.93, 0.91), 0.9), mat("bs", (0.35, 0.25, 0.18), 0.5))
    curtain(W, H, 0, (0.70, 0.62, 0.48), 0.3, None)
    # ソファ（左の壁）・ローテーブル・テレビ台（右）・棚（奥）
    sof = mat("sofa", (0.36, 0.42, 0.40), 0.9, noise=0.05, scale=50)
    box(-W / 2 + 0.05, -W / 2 + 0.9, 1.2, 3.1, 0, 0.42, sof, bevel=0.04); box(-W / 2 + 0.05, -W / 2 + 0.25, 1.2, 3.1, 0.42, 0.85, sof, bevel=0.04)
    for k in range(3): box(-W / 2 + 0.25, -W / 2 + 0.38, 1.35 + k * 0.6, 1.85 + k * 0.6, 0.42, 0.72, mat("cush", [(0.8, 0.7, 0.5), (0.6, 0.3, 0.25), (0.85, 0.85, 0.8)][k], 0.9), bevel=0.05)
    tb = mat("tbl", (0.55, 0.38, 0.22), 0.4, tex="wood", scale=4); box(-0.6, 0.3, 1.6, 2.6, 0.33, 0.37, tb, bevel=0.01)
    for a in (-0.55, 0.25):
        for b in (1.65, 2.55): box(a, a + 0.04, b, b + 0.04, 0, 0.33, tb)
    rug = mat("rug", (0.62, 0.55, 0.45), 1.0, noise=0.12, scale=80); box(-1.0, 0.8, 1.1, 3.2, 0, 0.012, rug)
    tv = mat("tvb", (0.18, 0.15, 0.13), 0.5); box(W / 2 - 0.45, W / 2 - 0.02, 1.3, 3.0, 0, 0.45, tv)
    o = [box(-0.02, 0.02, -0.6, 0.6, 0, 0.7, mat("blk", (0.03, 0.03, 0.035), 0.4)), box(-0.025, -0.02, -0.57, 0.57, 0.03, 0.67, mat("tvs", (0.04, 0.05, 0.07), 0.15, emit=((0.25, 0.35, 0.5), 0.4)))]
    place(o, W / 2 - 0.25, 2.15, math.pi, 0.5)
    shelf_unit(-1.2, 0.3, D - 0.4, D - 0.02, 1.8, 5, mat("sh", (0.85, 0.82, 0.76), 0.6), rng)
    plant(1.2, D - 0.35); round_light(0, D * 0.5, H, warm=True)
    box(0.5, 1.5, D - 0.03, D - 0.02, 1.0, 1.7, mat("pic", (0.3, 0.45, 0.55), 0.6, noise=0.4, scale=6))   # 絵
    box(-W / 2 + 0.3, -W / 2 + 0.8, D - 0.45, D - 0.05, 0, 1.2, mat("dr", (0.92, 0.90, 0.86), 0.5))   # 冷蔵庫の代わりの棚

@room("apt_bed", 3.0, 4.2, 2.4)
def _(W, D, H, rng):
    shell(W, D, H, mat("wl2", (0.88, 0.86, 0.80), 0.85, noise=0.03, scale=60), mat("fl2", (0.62, 0.45, 0.28), 0.4, tex="wood", scale=3), mat("ce", (0.93, 0.93, 0.91), 0.9), mat("bs", (0.35, 0.25, 0.18), 0.5))
    curtain(W, H, 0, (0.35, 0.40, 0.55), 0.35, None)
    bd = mat("bed", (0.45, 0.33, 0.22), 0.5, tex="wood", scale=4); box(-W / 2 + 0.05, -W / 2 + 1.05, 1.6, D - 0.05, 0, 0.35, bd)
    box(-W / 2 + 0.1, -W / 2 + 1.0, 1.65, D - 0.1, 0.35, 0.52, mat("duv", (0.90, 0.88, 0.84), 0.95, noise=0.08, scale=20), bevel=0.06)
    box(-W / 2 + 0.2, -W / 2 + 0.9, D - 0.6, D - 0.15, 0.52, 0.64, mat("pil", (0.95, 0.95, 0.93), 0.9), bevel=0.05)
    box(-W / 2 + 0.05, -W / 2 + 1.05, D - 0.08, D - 0.02, 0.35, 1.0, bd)
    box(W / 2 - 0.6, W / 2 - 0.02, 1.4, 3.2, 0, 2.0, mat("wd", (0.93, 0.92, 0.89), 0.5))   # 物入れ
    box(W / 2 - 0.62, W / 2 - 0.6, 2.29, 2.31, 0.2, 1.8, mat("gap", (0.4, 0.4, 0.4), 0.5))
    box(-0.1, 0.6, D - 0.45, D - 0.02, 0, 0.75, mat("dsk", (0.75, 0.68, 0.55), 0.5, tex="wood", scale=3)); chair(0.25, D - 0.85, math.pi, mat("chs", (0.2, 0.2, 0.22), 0.6), mat("blk", (0.03, 0.03, 0.035), 0.4))
    plant(0.95, 0.6, 0.6); round_light(0, D * 0.5, H, r=0.25, power=55, warm=True)
    for k in range(3): box(-0.6 + k * 0.4, -0.3 + k * 0.4, D - 0.02, D - 0.01, 1.5, 1.85, mat("frm" + str(k), [(0.7, 0.5, 0.4), (0.4, 0.5, 0.6), (0.5, 0.6, 0.45)][k], 0.6))

@room("apt_kitchen", 3.6, 4.5, 2.45)
def _(W, D, H, rng):
    shell(W, D, H, mat("wl3", (0.90, 0.89, 0.86), 0.8), mat("fl3", (0.82, 0.80, 0.74), 0.5, noise=0.06, scale=12), mat("ce", (0.93, 0.93, 0.91), 0.9), mat("bs", (0.35, 0.25, 0.18), 0.5))
    curtain(W, H, 0, (0.85, 0.80, 0.60), 0.25, None)
    # 奥にシステムキッチン・吊り戸棚、右に冷蔵庫、真ん中に食卓
    cab = mat("kc", (0.92, 0.91, 0.88), 0.35); top = mat("kt", (0.70, 0.70, 0.70), 0.25, 0.6)
    box(-W / 2 + 0.02, W / 2 - 0.9, D - 0.65, D - 0.02, 0, 0.85, cab); box(-W / 2 + 0.02, W / 2 - 0.9, D - 0.67, D - 0.02, 0.85, 0.88, top)
    box(-W / 2 + 0.02, W / 2 - 0.9, D - 0.35, D - 0.02, 1.5, 2.2, cab); box(-W / 2 + 0.02, W / 2 - 0.9, D - 0.02, D - 0.01, 0.88, 1.5, mat("tile", (0.85, 0.86, 0.84), 0.2, noise=0.05, scale=40))
    box(W / 2 - 0.75, W / 2 - 0.05, D - 0.75, D - 0.05, 0, 1.8, mat("fr", (0.78, 0.79, 0.80), 0.3, 0.4))
    box(-0.4, -0.0, D - 0.4, D - 0.1, 0.88, 0.95, mat("blk", (0.03, 0.03, 0.035), 0.4))
    tb = mat("tbl2", (0.62, 0.44, 0.26), 0.4, tex="wood", scale=4); box(-0.6, 0.6, 1.4, 2.3, 0.70, 0.73, tb)
    for a in (-0.55, 0.52):
        for b in (1.45, 2.22): box(a, a + 0.04, b, b + 0.04, 0, 0.70, tb)
    ch = mat("ch3", (0.55, 0.40, 0.25), 0.5, tex="wood", scale=4)
    for (cx, cy, r) in ((-0.3, 1.1, 0), (0.3, 1.1, 0), (-0.3, 2.6, math.pi), (0.3, 2.6, math.pi)): chair(cx, cy, r, ch, ch)
    cyl(0, 1.85, H - 0.9, H, 0.008, mat("blk", (0.03, 0.03, 0.035), 0.4)); cyl(0, 1.85, H - 1.0, H - 0.88, 0.2, mat("sh2", (0.95, 0.92, 0.85), 0.6, emit=((1, 0.85, 0.6), 2.0)))
    bpy.ops.object.light_add(type="POINT", location=(0, 1.85, H - 1.05)); bpy.context.object.data.energy = 60; bpy.context.object.data.color = (1, 0.86, 0.65)
    round_light(0, D - 1.0, H, r=0.22, power=40)

@room("apt_washitsu", 3.6, 4.5, 2.4)
def _(W, D, H, rng):
    # 和室: 畳・ふすま・障子・押し入れ・座卓
    shell(W, D, H, mat("jw", (0.86, 0.80, 0.66), 0.9, noise=0.05, scale=40), mat("tat", (0.62, 0.60, 0.38), 0.8), mat("jc", (0.70, 0.55, 0.38), 0.6, tex="wood", scale=2), None)
    tat = mat("tat", (0.62, 0.60, 0.38), 0.8); hem = mat("heri", (0.12, 0.14, 0.12), 0.7)
    for i in range(2):
        for j in range(3):
            x0 = -W / 2 + i * W / 2; y0 = j * D / 3
            box(x0 + 0.01, x0 + W / 2 - 0.01, y0 + 0.01, y0 + D / 3 - 0.01, 0, 0.012, mat("t" + str((i + j) % 2), (0.64 - 0.04 * ((i + j) % 2), 0.62, 0.40), 0.8, noise=0.1, scale=120))
            box(x0, x0 + 0.03, y0, y0 + D / 3, 0, 0.014, hem); box(x0 + W / 2 - 0.03, x0 + W / 2, y0, y0 + D / 3, 0, 0.014, hem)
    fus = mat("fus", (0.90, 0.86, 0.74), 0.9, noise=0.1, scale=25); frame = mat("jfr", (0.30, 0.20, 0.12), 0.5)
    for k in range(4):
        x0 = -W / 2 + k * W / 4; box(x0 + 0.01, x0 + W / 4 - 0.01, D - 0.03, D - 0.01, 0, 1.8, fus); box(x0 + W / 4 - 0.02, x0 + W / 4 + 0.0, D - 0.035, D - 0.005, 0, 1.8, frame)
    box(-W / 2, W / 2, D - 0.04, D, 1.8, 1.86, frame)
    sh = mat("shoji", (0.97, 0.96, 0.92), 0.9); sh.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 0.5
    box(-W / 2 + 0.02, -W / 2 + 0.6, 0.15, 0.2, 0, 1.8, sh)
    for k in range(7): box(-W / 2 + 0.02, -W / 2 + 0.6, 0.14, 0.21, k * 0.3, k * 0.3 + 0.015, frame)
    tb = mat("zt", (0.38, 0.22, 0.12), 0.25, tex="wood", scale=5); box(-0.5, 0.5, 1.7, 2.6, 0.30, 0.35, tb, bevel=0.01); box(-0.45, 0.45, 1.75, 2.55, 0, 0.30, mat("zt2", (0.30, 0.18, 0.10), 0.4))
    for (cx, cy) in ((-0.8, 2.15), (0.8, 2.15)): box(cx - 0.28, cx + 0.28, cy - 0.28, cy + 0.28, 0, 0.07, mat("zab", (0.55, 0.18, 0.15), 0.9), bevel=0.03)
    box(W / 2 - 0.5, W / 2 - 0.02, 2.8, D - 0.1, 0, 0.9, mat("tans", (0.48, 0.30, 0.16), 0.4, tex="wood", scale=4))
    box(-W / 2 + 0.3, W / 2 - 0.3, 1.45, 2.85, H - 0.06, H - 0.04, frame)
    round_light(0, 2.15, H, r=0.3, power=60, warm=True)

@room("off_desks", 3.6, 4.5, 2.7)
def _(W, D, H, rng):
    shell(W, D, H, mat("ow", (0.86, 0.86, 0.84), 0.8), mat("carp", (0.33, 0.35, 0.38), 0.95, noise=0.15, scale=200), mat("oc", (0.88, 0.88, 0.86), 0.9, noise=0.04, scale=8), mat("obs", (0.2, 0.2, 0.22), 0.5))
    ceiling_panels(W, D, H, 2, 3, 0.6, 0.6, 14)
    dk = mat("odk", (0.82, 0.80, 0.76), 0.4); leg = mat("oleg", (0.6, 0.6, 0.62), 0.4, 0.6); ch = mat("och", (0.12, 0.13, 0.15), 0.6)
    for (y, r) in ((1.3, 0), (2.4, math.pi), (3.3, 0)):
        for x in (-0.9, 0.5):
            box(x - 0.6, x + 0.6, y - 0.35, y + 0.35, 0.70, 0.73, dk); box(x - 0.58, x - 0.55, y - 0.33, y + 0.33, 0, 0.70, leg); box(x + 0.55, x + 0.58, y - 0.33, y + 0.33, 0, 0.70, leg)
            monitor(x, y + (0.15 if r == 0 else -0.15), 0.73, r)
            chair(x, y + (-0.6 if r == 0 else 0.6), r + math.pi, ch, leg)
            if rng.random() < 0.6: box(x + 0.25, x + 0.5, y - 0.25, y - 0.05, 0.73, 0.80, mat("pap", (0.95, 0.95, 0.92), 0.8))
    box(-W / 2 + 0.02, -W / 2 + 0.45, 0.5, D - 0.2, 0, 1.1, mat("cabi", (0.80, 0.80, 0.78), 0.4, 0.3))
    for k in range(6): box(-W / 2 + 0.44, -W / 2 + 0.45, 0.6 + k * 0.6, 1.1 + k * 0.6, 0.1, 1.0, mat("cabh", (0.6, 0.6, 0.6), 0.4))
    box(-1.0, 0.8, D - 0.02, D - 0.01, 0.9, 2.0, mat("wb", (0.96, 0.96, 0.96), 0.2))   # ホワイトボード
    plant(W / 2 - 0.3, D - 0.3)

@room("off_meeting", 3.6, 4.5, 2.7)
def _(W, D, H, rng):
    shell(W, D, H, mat("ow2", (0.80, 0.78, 0.74), 0.8), mat("carp2", (0.42, 0.38, 0.34), 0.95, noise=0.15, scale=200), mat("oc", (0.88, 0.88, 0.86), 0.9, noise=0.04, scale=8), mat("obs", (0.2, 0.2, 0.22), 0.5))
    ceiling_panels(W, D, H, 1, 3, 1.2, 0.3, 20)
    tb = mat("mt", (0.40, 0.28, 0.18), 0.3, tex="wood", scale=3); box(-0.6, 0.6, 0.9, D - 0.7, 0.70, 0.74, tb, bevel=0.01); box(-0.1, 0.1, 1.2, D - 1.0, 0, 0.70, mat("blk", (0.03, 0.03, 0.035), 0.4))
    ch = mat("mch", (0.15, 0.16, 0.18), 0.6); leg = mat("oleg", (0.6, 0.6, 0.62), 0.4, 0.6)
    for k in range(4):
        y = 1.2 + k * 0.75; chair(-0.95, y, -math.pi / 2, ch, leg); chair(0.95, y, math.pi / 2, ch, leg)
    o = [box(-0.02, 0.02, -0.75, 0.75, 0, 0.85, mat("blk", (0.03, 0.03, 0.035), 0.4)), box(-0.025, -0.02, -0.72, 0.72, 0.03, 0.82, mat("tvm", (0.1, 0.12, 0.16), 0.15, emit=((0.35, 0.5, 0.75), 1.2)))]
    place(o, 0, D - 0.05, math.pi / 2, 1.0)
    plant(W / 2 - 0.3, 0.6); plant(-W / 2 + 0.3, D - 0.3)

@room("off_storage", 3.6, 4.5, 2.7)
def _(W, D, H, rng):
    # 書庫・倉庫のような事務所（棚・段ボール）
    shell(W, D, H, mat("ow3", (0.82, 0.82, 0.80), 0.8), mat("vin", (0.62, 0.62, 0.58), 0.6, noise=0.1, scale=30), mat("oc", (0.88, 0.88, 0.86), 0.9, noise=0.04, scale=8), mat("obs", (0.2, 0.2, 0.22), 0.5))
    ceiling_panels(W, D, H, 1, 2, 1.2, 0.15, 30)
    steel = mat("st", (0.70, 0.72, 0.74), 0.4, 0.5); cb = mat("cbx", (0.66, 0.50, 0.32), 0.9, noise=0.1, scale=10)
    for x in (-W / 2 + 0.25, W / 2 - 0.25):
        for lv in range(5):
            z = lv * 0.45; box(x - 0.22, x + 0.22, 0.6, D - 0.1, z, z + 0.02, steel)
            yy = 0.65
            while yy < D - 0.4:
                L = rng.uniform(0.3, 0.55)
                if rng.random() < 0.8: box(x - 0.2, x + 0.2, yy, yy + L - 0.03, z + 0.02, z + rng.uniform(0.2, 0.4), cb)
                yy += L
        for yy in (0.6, D / 2, D - 0.1): box(x - 0.22, x + 0.22, yy - 0.02, yy, 0, 2.25, steel)
    box(-0.5, 0.5, 1.5, 2.2, 0.70, 0.73, mat("odk", (0.82, 0.80, 0.76), 0.4)); monitor(0, 1.75, 0.73, 0)

@room("off_empty", 3.6, 4.5, 2.7)
def _(W, D, H, rng):
    # 空き室（テナント募集）: がらんとした床・カーテンなし・照明は消えている
    shell(W, D, H, mat("ow4", (0.88, 0.88, 0.86), 0.8), mat("oaf", (0.55, 0.55, 0.53), 0.7, noise=0.08, scale=20), mat("oc", (0.88, 0.88, 0.86), 0.9, noise=0.04, scale=8), mat("obs", (0.2, 0.2, 0.22), 0.5))
    pm = mat("pnl", (0.80, 0.80, 0.78), 0.6)
    for i in range(2):
        for j in range(3): x = -W / 2 + W * (i + 0.5) / 2; y = D * (j + 0.5) / 3; box(x - 0.3, x + 0.3, y - 0.3, y + 0.3, H - 0.01, H, pm)
    box(-0.3, 0.3, D - 0.4, D - 0.02, 0, 0.6, mat("cbx", (0.66, 0.50, 0.32), 0.9, noise=0.1, scale=10))

@room("shop_konbini", 4.0, 7.0, 2.9)
def _(W, D, H, rng):
    # コンビニ・小さな店: 白い床・棚の列・奥の冷蔵ケース・明るい照明
    shell(W, D, H, mat("sw", (0.94, 0.94, 0.92), 0.7), mat("sf", (0.88, 0.88, 0.85), 0.25, noise=0.04, scale=10), mat("sc", (0.95, 0.95, 0.94), 0.9), mat("obs", (0.4, 0.4, 0.42), 0.5))
    for j in range(4): box(-W / 2 + 0.3, W / 2 - 0.3, 0.8 + j * 1.6, 0.9 + j * 1.6, H - 0.02, H, mat("led", (1, 1, 1), emit=((1, 0.98, 0.94), 2.5))); area(0, 0.85 + j * 1.6, H - 0.03, W - 0.6, 0.15, 55)
    pal = [(0.85, 0.2, 0.15), (0.95, 0.75, 0.2), (0.2, 0.45, 0.75), (0.95, 0.95, 0.92), (0.3, 0.6, 0.3), (0.9, 0.5, 0.2), (0.6, 0.3, 0.6)]
    sh = mat("gsh", (0.90, 0.90, 0.88), 0.4)
    for x in (-0.9, 0.9):
        box(x - 0.35, x + 0.35, 1.8, 5.2, 0, 0.12, sh); box(x - 0.03, x + 0.03, 1.8, 5.2, 0, 1.35, sh)
        for lv in range(4):
            z = 0.15 + lv * 0.3
            for s in (-1, 1):
                box(x + (0.03 if s > 0 else -0.33), x + (0.33 if s > 0 else -0.03), 1.8, 5.2, z, z + 0.02, sh)
                yy = 1.82
                while yy < 5.15:
                    w = rng.uniform(0.06, 0.14); c = rng.choice(pal)
                    box(x + (0.05 if s > 0 else -0.30), x + (0.30 if s > 0 else -0.05), yy, yy + w - 0.01, z + 0.02, z + 0.02 + rng.uniform(0.12, 0.24), mat("g" + str(c), c, 0.5)); yy += w
    # 奥の冷蔵ケース（ガラス扉・中に飲み物）
    case = mat("case", (0.25, 0.27, 0.30), 0.4, 0.4); box(-W / 2 + 0.05, W / 2 - 0.05, D - 0.7, D - 0.02, 0, 2.1, case)
    for k in range(7):
        x0 = -W / 2 + 0.1 + k * (W - 0.2) / 7
        for lv in range(5):
            z = 0.2 + lv * 0.36; yy = x0 + 0.03
            while yy < x0 + (W - 0.2) / 7 - 0.06:
                c = rng.choice(pal); box(yy, yy + 0.06, D - 0.75, D - 0.69, z, z + 0.22, mat("g" + str(c), c, 0.5)); yy += 0.075
        box(x0, x0 + 0.02, D - 0.72, D - 0.70, 0, 2.1, mat("cfr", (0.7, 0.7, 0.72), 0.3, 0.7))
    area(0, D - 0.8, 2.0, W - 0.2, 0.1, 60, (0.9, 0.95, 1.0), (math.radians(180), 0, 0))
    # レジ（右の壁ぎわ）。窓ぎわの雑誌の棚は置かない（窓のすぐ奥の物は、奥の壁に描いたように大きく見えてしまう）
    box(W / 2 - 0.7, W / 2 - 0.05, 1.5, 4.0, 0, 1.0, mat("reg", (0.55, 0.40, 0.28), 0.4, tex="wood", scale=4))
    box(W / 2 - 0.5, W / 2 - 0.2, 2.2, 2.6, 1.0, 1.3, mat("blk", (0.03, 0.03, 0.035), 0.4))

@room("shop_cafe", 4.0, 7.0, 2.9)
def _(W, D, H, rng):
    shell(W, D, H, mat("cw", (0.80, 0.70, 0.56), 0.8, noise=0.06, scale=20), mat("cfl", (0.42, 0.28, 0.16), 0.35, tex="wood", scale=3), mat("cce", (0.25, 0.22, 0.20), 0.8), mat("bs", (0.35, 0.25, 0.18), 0.5))
    for (x, y) in ((-1.0, 1.5), (1.0, 1.5), (-1.0, 3.5), (1.0, 3.5), (0.0, 2.5)):
        cyl(x, y, H - 0.9, H, 0.006, mat("blk", (0.03, 0.03, 0.035), 0.4)); cyl(x, y, H - 1.05, H - 0.9, 0.14, mat("pend", (0.15, 0.12, 0.10), 0.5, emit=((1, 0.75, 0.45), 3.0)))
        bpy.ops.object.light_add(type="POINT", location=(x, y, H - 1.1)); bpy.context.object.data.energy = 45; bpy.context.object.data.color = (1, 0.78, 0.5)
    tb = mat("ctb", (0.50, 0.33, 0.18), 0.3, tex="wood", scale=4); leg = mat("blk", (0.03, 0.03, 0.035), 0.4); ch = mat("cch", (0.45, 0.30, 0.18), 0.5, tex="wood", scale=4)
    for (x, y) in ((-1.0, 1.5), (1.0, 1.5), (-1.0, 3.5), (1.0, 3.5)):
        cyl(x, y, 0.72, 0.75, 0.38, tb); cyl(x, y, 0, 0.72, 0.035, leg)
        chair(x - 0.55, y, math.pi / 2, ch, ch); chair(x + 0.55, y, -math.pi / 2, ch, ch)
        cyl(x + 0.1, y, 0.75, 0.84, 0.04, mat("cup", (0.95, 0.95, 0.93), 0.3))
    # 奥のカウンターと棚
    box(-W / 2 + 0.1, W / 2 - 0.1, D - 1.4, D - 0.9, 0, 1.05, mat("cnt", (0.30, 0.20, 0.12), 0.4, tex="wood", scale=5)); box(-W / 2 + 0.1, W / 2 - 0.1, D - 1.45, D - 0.85, 1.05, 1.1, mat("cnt2", (0.85, 0.83, 0.78), 0.3))
    box(-0.8, -0.2, D - 1.3, D - 1.0, 1.1, 1.5, mat("mach", (0.7, 0.7, 0.72), 0.25, 0.8))
    for lv in range(3):
        box(-W / 2 + 0.1, W / 2 - 0.1, D - 0.35, D - 0.02, 1.3 + lv * 0.4, 1.33 + lv * 0.4, mat("csh", (0.35, 0.24, 0.14), 0.4))
        x = -W / 2 + 0.2
        while x < W / 2 - 0.3: c = rng.choice([(0.9, 0.9, 0.88), (0.3, 0.25, 0.2), (0.6, 0.4, 0.2), (0.4, 0.55, 0.45)]); cyl(x, D - 0.18, 1.33 + lv * 0.4, 1.33 + lv * 0.4 + rng.uniform(0.12, 0.25), 0.05, mat("j" + str(c), c, 0.3)); x += 0.16
    box(-1.2, 1.2, D - 0.03, D - 0.02, 2.0, 2.6, mat("menu", (0.12, 0.12, 0.12), 0.7, noise=0.3, scale=30))
    plant(W / 2 - 0.35, 0.5, 1.3)

@room("shop_clothes", 4.0, 7.0, 2.9)
def _(W, D, H, rng):
    shell(W, D, H, mat("clw", (0.95, 0.94, 0.92), 0.7), mat("clf", (0.70, 0.68, 0.64), 0.3, noise=0.05, scale=6), mat("sc", (0.95, 0.95, 0.94), 0.9), mat("obs", (0.4, 0.4, 0.42), 0.5))
    for j in range(3):
        for x in (-1.0, 1.0):
            y = 1.3 + j * 2.0; cyl(x, y, H - 0.04, H, 0.09, mat("spot", (1, 1, 1), emit=((1, 0.95, 0.85), 8.0)))
            bpy.ops.object.light_add(type="SPOT", location=(x, y, H - 0.05)); L = bpy.context.object.data; L.energy = 120; L.spot_size = math.radians(70); L.color = (1, 0.95, 0.86)
    rail = mat("rail", (0.75, 0.75, 0.77), 0.2, 0.9)
    pal = [(0.15, 0.18, 0.30), (0.85, 0.82, 0.75), (0.55, 0.12, 0.12), (0.25, 0.25, 0.25), (0.80, 0.65, 0.45), (0.35, 0.45, 0.35), (0.92, 0.92, 0.92)]
    for side in (-1, 1):   # 左右の壁の掛け棚
        x = side * (W / 2 - 0.3); box(x - 0.01, x + 0.01, 1.0, D - 0.6, 1.6, 1.62, rail)
        y = 1.05
        while y < D - 0.65:
            c = rng.choice(pal); box(x - 0.25, x + 0.25, y, y + 0.03, 0.75, 1.6, mat("cl" + str(c), c, 0.9)); y += rng.uniform(0.04, 0.07)
    for (x, y) in ((0, 2.2), (0, 4.4)):   # 真ん中の台（たたんだ服）
        box(x - 0.6, x + 0.6, y - 0.5, y + 0.5, 0, 0.75, mat("tbw", (0.85, 0.82, 0.76), 0.4, tex="wood", scale=3))
        for k in range(6):
            c = rng.choice(pal); xx = x - 0.5 + (k % 3) * 0.35; yy = y - 0.3 + (k // 3) * 0.5; box(xx, xx + 0.3, yy, yy + 0.35, 0.75, 0.75 + rng.uniform(0.06, 0.15), mat("cl" + str(c), c, 0.9))
    for (x, y) in ((-0.5, 1.5), (0.6, 1.6)):   # 窓から少し奥のマネキン（窓のすぐ奥だと横の壁に大きく写る）
        m = mat("mnq", (0.92, 0.90, 0.87), 0.4); cyl(x, y, 0, 0.03, 0.18, m); cyl(x, y, 0.03, 0.8, 0.015, m)
        c = rng.choice(pal); box(x - 0.2, x + 0.2, y - 0.12, y + 0.12, 0.85, 1.45, mat("cl" + str(c), c, 0.9), bevel=0.05); sphere(x, y, 1.6, 0.11, m)
    box(-1.4, 1.4, D - 0.03, D - 0.02, 0.4, 2.4, mat("mir", (0.8, 0.82, 0.84), 0.05, 1.0))

@room("lobby", 4.0, 7.0, 2.9)
def _(W, D, H, rng):
    # ビルの入口のロビー（石の床・郵便受け・エレベーター）
    shell(W, D, H, mat("lw", (0.78, 0.74, 0.68), 0.4, noise=0.08, scale=6), mat("lf", (0.55, 0.53, 0.50), 0.15, noise=0.15, scale=5), mat("lc", (0.90, 0.90, 0.88), 0.9), mat("obs", (0.2, 0.2, 0.22), 0.5))
    for j in range(3): round_light(0, 1.5 + j * 2.0, H, r=0.12, power=50)
    box(-0.9, 0.9, D - 0.04, D - 0.02, 0, 2.2, mat("evd", (0.70, 0.72, 0.74), 0.25, 0.8)); box(-0.02, 0.02, D - 0.05, D - 0.03, 0, 2.2, mat("blk", (0.03, 0.03, 0.035), 0.4))
    box(-1.3, -0.9, D - 0.05, D - 0.02, 1.0, 1.3, mat("evb", (0.3, 0.3, 0.32), 0.4))
    mb = mat("mbox", (0.68, 0.68, 0.66), 0.4, 0.5)
    box(-W / 2 + 0.02, -W / 2 + 0.4, 1.5, 4.0, 0.4, 1.8, mb)
    for i in range(6):
        for j in range(4): box(-W / 2 + 0.4, -W / 2 + 0.41, 1.55 + i * 0.41, 1.9 + i * 0.41, 0.45 + j * 0.34, 0.72 + j * 0.34, mat("mbf", (0.6, 0.6, 0.58), 0.3, 0.6))
    box(W / 2 - 0.5, W / 2 - 0.02, 1.0, 2.6, 0, 0.45, mat("bench", (0.25, 0.22, 0.2), 0.5)); plant(W / 2 - 0.35, D - 0.8, 1.2)
    box(-W / 2 + 0.3, W / 2 - 0.3, 0.5, 2.0, 0, 0.01, mat("mat", (0.15, 0.15, 0.17), 0.9))

# ---------------- 撮る ----------------
# 面ごとに、窓の面の真ん中 C から、その面に向けたカメラで面の長方形ちょうどを撮る（像の面を壁と平行にするので、絵の位置 = 壁の上の位置）。
# ゲーム側は、視線が当たった面と面の上の位置 hp で絵を引くだけでよい（部屋の大きさに関係なく合う）。
#   奥: u = 窓に沿う x、v = 高さ。左・右の壁: u = 奥行き、v = 高さ。床・天井: u = x、v = 奥行き（右の壁と天井は左右を反転して並べる）
def faces(W, D, H, c0):
    return [   # 名前, 前, 上, (u0, u1, v0, v1)（カメラの右・上の向きの範囲）, 距離, 左右反転
        ("back", (0, 1, 0), (0, 0, 1), (-W / 2, W / 2, -H / 2, H / 2), D - c0, False),
        ("left", (-1, 0, 0), (0, 0, 1), (-c0, D - c0, -H / 2, H / 2), W / 2, False),
        ("right", (1, 0, 0), (0, 0, 1), (-(D - c0), c0, -H / 2, H / 2), W / 2, True),
        ("floor", (0, 0, -1), (0, 1, 0), (-W / 2, W / 2, -c0, D - c0), H / 2, False),
        ("ceil", (0, 0, 1), (0, 1, 0), (-W / 2, W / 2, -c0, D - c0), H / 2, True),
    ]
FN = ["back", "left", "right", "floor", "ceil"]
# v274: ユーザーが用意した住まいの Blender データ（ChatGPT 製、README で「真似して使っていい」）の部屋を、同じやり方で撮って住まいの 4 部屋の代わりにする。
#  RES_DIR = apartment.blend・house.blend のある所。名前: (ファイル, 窓の真ん中の x, 窓の面の y（部屋の内側の面）, 部屋の向き +1 = +y へ / -1 = -y へ, 幅, 奥行き, 高さ)
RES_DIR = os.environ.get("RES_DIR")
EXT = {
    "apt_living": ("apartment.blend", -2.2, -3.63, 1, 3.6, 3.9, 2.62),     # マンションの居間（ソファ・テレビ）
    "apt_bed": ("apartment.blend", -2.99, 3.63, -1, 2.88, 3.22, 2.62),     # マンションの西の寝室
    "apt_kitchen": ("apartment.blend", 2.5, -3.63, 1, 3.6, 3.9, 2.62),     # マンションの食堂・台所
    "apt_washitsu": ("house.blend", -3.8, 4.23, -1, 3.1, 3.2, 2.62),       # 平屋の和室
}
def open_ext(name):
    fn, cx, wy, sgn, W, D, H = EXT[name]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(RES_DIR, fn)); MATS.clear()
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0.3; sc.render.film_transparent = False
    # 窓の壁（窓の面から 0.25m の板の中で、この窓の幅に掛かる物: 窓枠・ガラス・腰壁・カーテン）を隠す
    for o in list(bpy.data.objects):
        if o.type != "MESH": continue
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        y0, y1 = min(v.y for v in bb), max(v.y for v in bb); x0, x1 = min(v.x for v in bb), max(v.x for v in bb)
        if y1 > wy - 0.25 and y0 < wy + 0.25 and x1 > cx - W / 2 - 0.3 and x0 < cx + W / 2 + 0.3 and (y1 - y0) < 0.6:
            o.hide_render = True
        # 窓から 1.1m 以内の背の高い家具（ソファなど）も隠す: 窓のすぐ奥の物は、奥の壁・横の壁に大きく描いたように見えてしまう（床に置いた敷物などは床の面なのでそのまま）
        near = (y0 < wy + 1.1) if sgn > 0 else (y1 > wy - 1.1); z1 = max(v.z for v in bb)
        if near and z1 > 0.15 and max(x1 - x0, y1 - y0) < 2.6 and x1 > cx - W / 2 and x0 < cx + W / 2 and max(v.z for v in bb) < H - 0.2:
            o.hide_render = True
    return sc, Matrix.Translation((cx, wy, 0)) @ Matrix.Rotation(0 if sgn > 0 else math.pi, 4, "Z")
def render_room(i, name, W, D, H, f):
    M = Matrix.Identity(4)
    if RES_DIR and name in EXT: sc, M = open_ext(name); W, D, H = EXT[name][4:7]
    else: sc = reset(); rng = random.Random(1000 + i); f(W, D, H, rng)
    c0 = 0.02; C = M @ Vector((0, c0, H / 2))
    bpy.ops.object.camera_add(location=C); cam = bpy.context.object; sc.camera = cam
    cam.data.type = "PERSP"; cam.data.clip_start = 0.002; cam.data.sensor_width = cam.data.sensor_height = 36.0
    out = []
    for (fn, fw, up, (u0, u1, v0, v1), dist, flip) in faces(W, D, H, c0):
        R3 = M.to_3x3(); fw = R3 @ Vector(fw); up = R3 @ Vector(up); right = fw.cross(up)
        cam.matrix_world = Matrix.Translation(C) @ Matrix((right, up, -fw)).transposed().to_4x4()
        wu, wv = u1 - u0, v1 - v0; big = max(wu, wv)
        cam.data.sensor_fit = "HORIZONTAL" if wu >= wv else "VERTICAL"; cam.data.lens = 36.0 * dist / big
        cam.data.shift_x = (u0 + u1) / 2 / big; cam.data.shift_y = (v0 + v1) / 2 / big
        R = 2 * FP; sc.render.resolution_x = max(8, round(R * wu / big)); sc.render.resolution_y = max(8, round(R * wv / big))
        p = f"{TMP}/{name}_{fn}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
        im = Image.open(p).convert("RGB").resize((FP, FP), Image.LANCZOS)
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        im.save(p); out.append(p)
    return out

if __name__ == "__main__":
    import time
    t0 = time.time(); allp = []
    for i, (name, W, D, H, f) in enumerate(ROOMS):
        if ONLY and name != ONLY: allp.append([f"{TMP}/{name}_{fn}.png" for fn in FN]); continue
        allp.append(render_room(i, name, W, D, H, f)); print("room", name, round(time.time() - t0), "s", flush=True)
    # 絵に並べる: 1 部屋 = 横に 5 マス。8 マス × 8 段 → 1 段に 1 部屋（残り 3 マスは空き）… 部屋が 12 までは 2 列に分ける
    G = 8; img = Image.new("RGB", (G * FP, G * FP), (40, 40, 40))
    for i, ps in enumerate(allp):
        for k, p in enumerate(ps):
            if not os.path.exists(p): continue
            cell = i * 5 + k; cx, cy = cell % G, cell // G
            img.paste(Image.open(p).convert("RGB").resize((FP, FP)), (cx * FP, cy * FP))
    img.save(OUT, quality=88); print("atlas", OUT, len(allp), "rooms", round(time.time() - t0), "s")
