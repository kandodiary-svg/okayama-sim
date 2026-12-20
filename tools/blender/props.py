# 壁と屋上の設備（室外機・キュービクル・高置水槽と架台・塔屋）を Blender で細かく作り、正面・横・上から真っすぐ（正射影）撮った絵を
# 1 枚（data/props_tex.jpg、1024×1024）に並べる。ゲーム側は今までどおりの箱に、この絵を貼る（三角形は増えない）。
# 光は「どの向きからも同じ白い空の光」だけ（日なた・日陰はゲーム側の光で付く）。絵の値 = 色 × 遮られ具合（すき間・送風口の奥が暗い）。
# 色はゲーム側の頂点の色と同じ値（Raw で書き出す）。
# 使い方: python3 tools/blender/props.py OUT.jpg OUT_rects.js [samples]
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("-")]
OUT = args[0] if args else "/tmp/bl/props_tex.jpg"
OUTJS = args[1] if len(args) > 1 else "/tmp/bl/props_rects.js"
SAMPLES = int(args[2]) if len(args) > 2 else 64
TMP = "/tmp/bl/props"; os.makedirs(TMP, exist_ok=True)
PXM = 300   # 1 m あたりの画素（小さい物）

def reset():
    MATS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4; sc.render.film_transparent = False
    sc.view_settings.view_transform = "Raw"; sc.view_settings.look = "None"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    return sc

MATS = {}
def mat(col, rough=0.6, metal=0.0, noise=0.0, scale=30.0):
    k = (col, rough, metal, noise, scale)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = 0.0   # 金属も拡散で（鏡の映り込みは焼かない）
    if noise > 0:
        tc = nt.nodes.new("ShaderNodeTexCoord"); nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 8.0
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; nt.links.new(nz.outputs["Fac"], mx.inputs["Factor"])
        mx.inputs["A"].default_value = (*[c * (1 - noise) for c in col], 1); mx.inputs["B"].default_value = (*[min(1, c * (1 + noise)) for c in col], 1); nt.links.new(mx.outputs["Result"], b.inputs["Base Color"])
    MATS[k] = m; return m

def box(x0, x1, y0, y1, z0, z1, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)); bpy.ops.object.transform_apply(scale=True)
    if bevel > 0: md = o.modifiers.new("bv", "BEVEL"); md.width = bevel; md.segments = 2
    o.data.materials.append(m); return o
def cyl(x, y, z, r, d, m, axis="Y", verts=32):
    rot = {"Y": (math.pi / 2, 0, 0), "X": (0, math.pi / 2, 0), "Z": (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=(x, y, z), rotation=rot); o = bpy.context.object; o.data.materials.append(m); return o
def torus(x, y, z, R, r, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=8, location=(x, y, z), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.data.materials.append(m); return o

# ---------- 形（原点 = 底面の真ん中、正面は -Y、上は +Z）----------
def m_ac(W=0.80, H=0.60, D=0.29):
    body = mat((0.86, 0.86, 0.83), 0.5, noise=0.04, scale=60); dark = mat((0.10, 0.10, 0.11), 0.8); grille = mat((0.55, 0.56, 0.56), 0.4); blade = mat((0.32, 0.33, 0.34), 0.6)
    box(-W / 2, W / 2, -D / 2, D / 2, 0.02, H, body, bevel=0.012)
    # 送風口（左寄り）: 奥のくぼみ・羽根・前の格子（輪と放射）
    cx, cz, R = -W / 2 + 0.29, H / 2 + 0.01, 0.225
    cyl(cx, -D / 2 + 0.03, cz, R, 0.06, dark, "Y", 48)
    for k in range(3):
        a = k * 2 * math.pi / 3; o = box(-0.03, 0.03, -0.01, 0.01, 0, R * 0.85, blade); o.location = (cx, -D / 2 + 0.035, cz); o.rotation_euler = (0, a + 0.3, 0)
    for rr in (0.06, 0.11, 0.16, 0.21): torus(cx, -D / 2 - 0.004, cz, rr, 0.004, grille)
    for k in range(8):
        a = k * math.pi / 8; o = box(-R, R, -0.003, 0.003, -0.003, 0.003, grille); o.location = (cx, -D / 2 - 0.004, cz); o.rotation_euler = (0, a, 0)
    torus(cx, -D / 2 - 0.003, cz, R, 0.008, body)
    # 右側: 銘板・点検口・横の吸い込み口の羽板
    box(W / 2 - 0.20, W / 2 - 0.06, -D / 2 - 0.002, -D / 2, H - 0.16, H - 0.10, mat((0.62, 0.64, 0.66), 0.4))
    box(W / 2 - 0.22, W / 2 - 0.04, -D / 2 - 0.004, -D / 2 + 0.01, 0.06, 0.30, mat((0.80, 0.80, 0.77), 0.5), bevel=0.004)
    for k in range(12): z = 0.07 + k * 0.042; box(W / 2 - 0.001, W / 2 + 0.006, -D / 2 + 0.03, D / 2 - 0.03, z, z + 0.014, mat((0.72, 0.72, 0.70), 0.5))
    # 脚
    for x in (-W / 2 + 0.06, W / 2 - 0.10): box(x, x + 0.04, -D / 2 - 0.01, D / 2 + 0.01, 0, 0.025, mat((0.30, 0.30, 0.31), 0.6))
    return W, H, D

def m_cubicle(W=2.6, H=1.9, D=1.2):
    body = mat((0.74, 0.76, 0.72), 0.45, noise=0.05, scale=12); dark = mat((0.16, 0.17, 0.17), 0.8); lv = mat((0.66, 0.68, 0.64), 0.5)
    box(-W / 2, W / 2, -D / 2, D / 2, 0.10, H - 0.08, body, bevel=0.01)
    box(-W / 2 - 0.04, W / 2 + 0.04, -D / 2 - 0.04, D / 2 + 0.04, H - 0.08, H, body, bevel=0.01)   # 屋根
    box(-W / 2 + 0.05, W / 2 - 0.05, -D / 2 + 0.05, D / 2 - 0.05, 0, 0.10, mat((0.35, 0.35, 0.35), 0.7))   # 基礎
    n = 4; dw = (W - 0.16) / n
    for i in range(n):   # 正面の扉（4 枚）: 縁・取っ手・上下の換気の羽板
        x0 = -W / 2 + 0.08 + i * dw
        box(x0 + 0.005, x0 + dw - 0.005, -D / 2 - 0.004, -D / 2, 0.16, H - 0.14, body)
        box(x0 + dw - 0.003, x0 + dw + 0.003, -D / 2 - 0.006, -D / 2, 0.16, H - 0.14, dark)
        box(x0 + dw - 0.12, x0 + dw - 0.09, -D / 2 - 0.03, -D / 2, 0.85, 1.05, mat((0.25, 0.25, 0.26), 0.4))
        for k in range(5):
            for zb in (0.25, H - 0.55):
                z = zb + k * 0.05; box(x0 + 0.08, x0 + dw - 0.08, -D / 2 - 0.02, -D / 2 - 0.004, z, z + 0.02, lv); box(x0 + 0.08, x0 + dw - 0.08, -D / 2 - 0.005, -D / 2, z - 0.02, z, dark)
    box(-0.35, 0.35, -D / 2 - 0.006, -D / 2, H - 0.32, H - 0.20, mat((0.95, 0.85, 0.12), 0.5))   # 「高圧危険」の黄色い札（文字なし）
    for k in range(10):   # 横の羽板
        z = 0.35 + k * 0.12; box(W / 2, W / 2 + 0.02, -D / 2 + 0.15, D / 2 - 0.15, z, z + 0.03, lv)
    return W, H, D

def m_tank(W=1.8, H=1.5, D=1.4):
    frp = mat((0.86, 0.88, 0.90), 0.6, noise=0.05, scale=8); rib = mat((0.78, 0.80, 0.82), 0.5)
    box(-W / 2, W / 2, -D / 2, D / 2, 0, H, frp)
    # 1m 角の FRP の板（ふくらんだ板と継ぎ目の帯）
    nx, nz, ny = 2, 2, 2
    for i in range(nx):
        for j in range(nz):
            x = -W / 2 + W * (i + 0.5) / nx; z = H * (j + 0.5) / nz
            box(x - W / nx / 2 + 0.03, x + W / nx / 2 - 0.03, -D / 2 - 0.025, -D / 2, z - H / nz / 2 + 0.03, z + H / nz / 2 - 0.03, frp, bevel=0.02)
            box(x - W / nx / 2 + 0.03, x + W / nx / 2 - 0.03, D / 2, D / 2 + 0.025, z - H / nz / 2 + 0.03, z + H / nz / 2 - 0.03, frp, bevel=0.02)
    for j in range(nz):
        for i in range(ny):
            y = -D / 2 + D * (i + 0.5) / ny; z = H * (j + 0.5) / nz
            box(W / 2, W / 2 + 0.025, y - D / ny / 2 + 0.03, y + D / ny / 2 - 0.03, z - H / nz / 2 + 0.03, z + H / nz / 2 - 0.03, frp, bevel=0.02)
            box(-W / 2 - 0.025, -W / 2, y - D / ny / 2 + 0.03, y + D / ny / 2 - 0.03, z - H / nz / 2 + 0.03, z + H / nz / 2 - 0.03, frp, bevel=0.02)
    for z in (0.02, H / 2, H - 0.02): box(-W / 2 - 0.04, W / 2 + 0.04, -D / 2 - 0.04, D / 2 + 0.04, z - 0.025, z + 0.025, rib)
    cyl(0.3, 0.0, H + 0.03, 0.30, 0.06, rib, "Z", 32)   # 点検口
    # はしご（右の面）
    st = mat((0.55, 0.57, 0.58), 0.4)
    for y in (-0.2, 0.2): box(W / 2 + 0.06, W / 2 + 0.09, y - 0.015, y + 0.015, 0.0, H + 0.3, st)
    for k in range(6): z = 0.15 + k * 0.25; box(W / 2 + 0.06, W / 2 + 0.09, -0.2, 0.2, z, z + 0.025, st)
    # 配管
    cyl(-W / 2 + 0.3, -D / 2 - 0.08, 0.1, 0.04, 0.0, st, "Z")
    return W, H, D

def m_stand(W=2.0, H=0.8, D=1.6):
    st = mat((0.40, 0.42, 0.44), 0.5, noise=0.08, scale=20); dark = mat((0.12, 0.12, 0.13), 0.9)
    box(-W / 2 + 0.1, W / 2 - 0.1, -D / 2 + 0.1, D / 2 - 0.1, 0.0, 0.02, dark)   # 下の陰（床）
    for x in (-W / 2 + 0.05, W / 2 - 0.05):
        for y in (-D / 2 + 0.05, D / 2 - 0.05): box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, 0, H, st)   # 柱（H 形鋼のかわり）
    for z in (0.05, H - 0.06):
        box(-W / 2, W / 2, -D / 2, -D / 2 + 0.1, z, z + 0.1, st); box(-W / 2, W / 2, D / 2 - 0.1, D / 2, z, z + 0.1, st)
        box(-W / 2, -W / 2 + 0.1, -D / 2, D / 2, z, z + 0.1, st); box(W / 2 - 0.1, W / 2, -D / 2, D / 2, z, z + 0.1, st)
    for s in (-1, 1):   # 筋かい
        o = box(-0.02, 0.02, -0.02, 0.02, -0.5, 0.5, st); o.location = (0, -D / 2 + 0.05, H / 2); o.rotation_euler = (0, s * math.atan2(W, H) , 0); o.scale = (1, 1, math.hypot(W, H) * 0.95)
    box(-W / 2 + 0.1, W / 2 - 0.1, -D / 2 + 0.1, D / 2 - 0.1, 0.02, H - 0.06, mat((0.07, 0.07, 0.08), 0.9))   # 奥の暗がり（向こうが透けて見えないので暗く）
    return W, H, D

def m_pent(W=4.2, H=3.0, D=3.4):
    wall = mat((0.84, 0.83, 0.80), 0.8, noise=0.06, scale=6); dark = mat((0.18, 0.18, 0.19), 0.7)
    box(-W / 2, W / 2, -D / 2, D / 2, 0, H, wall)
    box(-W / 2 + 0.6, -W / 2 + 1.5, -D / 2 - 0.03, -D / 2, 0.15, 2.15, mat((0.55, 0.57, 0.58), 0.4))   # 鉄の扉
    box(-W / 2 + 0.55, -W / 2 + 1.55, -D / 2 - 0.04, -D / 2, 2.15, 2.22, dark)
    box(-W / 2 + 1.35, -W / 2 + 1.42, -D / 2 - 0.06, -D / 2, 1.0, 1.1, dark)
    box(-W / 2 + 0.5, -W / 2 + 1.6, -D / 2 - 0.25, -D / 2, 2.3, 2.36, wall)   # 扉の庇
    box(-W / 2 + 0.6, -W / 2 + 1.5, -D / 2 - 0.02, -D / 2, 0.0, 0.15, mat((0.5, 0.5, 0.5), 0.6))   # 沓摺
    for k in range(7): z = 1.9 + k * 0.08; box(W / 2 - 1.4, W / 2 - 0.5, -D / 2 - 0.04, -D / 2, z, z + 0.04, mat((0.62, 0.63, 0.63), 0.5))   # 換気の羽板
    box(W / 2 - 1.42, W / 2 - 0.48, -D / 2 - 0.01, -D / 2, 1.88, 2.48, dark)
    for k in range(5): z = 0.4 + k * 0.6; box(W / 2, W / 2 + 0.01, -D / 2 + 0.4, D / 2 - 0.4, z, z + 0.01, mat((0.70, 0.69, 0.66), 0.8))   # 横の目地
    cyl(W / 2 + 0.08, D / 2 - 0.3, H / 2, 0.05, H, mat((0.80, 0.80, 0.78), 0.5), "Z")   # 竪樋
    box(-W / 2 - 0.1, W / 2 + 0.1, -D / 2 - 0.1, D / 2 + 0.1, H - 0.12, H, wall)   # 笠木
    return W, H, D

# 撮る面: キー, 形, 向き（front/side/top）, 1m の画素
SHOTS = [
    ("ac", m_ac, ["front", "side", "top"], 340),
    ("cub", m_cubicle, ["front", "side", "top"], 130),
    ("tank", m_tank, ["front", "side", "top"], 145),
    ("stand", m_stand, ["front", "side"], 130),
    ("pent", m_pent, ["front", "side"], 78),
]
VIEWS = {   # カメラの前の向き、絵の上の向き
    "front": ((0, 1, 0), (0, 0, 1)), "side": ((-1, 0, 0), (0, 0, 1)), "top": ((0, 0, -1), (0, 1, 0)),
}
def render(key, f, views, ppm):
    sc = reset(); W, H, D = f()
    bpy.ops.object.camera_add(); cam = bpy.context.object; sc.camera = cam; cam.data.type = "ORTHO"
    out = {}
    for v in views:
        fw, up = (Vector(t) for t in VIEWS[v]); right = fw.cross(up)
        w, h = {"front": (W, H), "side": (D, H), "top": (W, D)}[v]
        ctr = Vector((0, 0, H / 2)) if v != "top" else Vector((0, 0, H))
        cam.matrix_world = Matrix.Translation(ctr - fw * 10) @ Matrix((right, up, -fw)).transposed().to_4x4()
        cam.data.ortho_scale = max(w, h); cam.data.clip_end = 30
        sc.render.resolution_x = max(8, round(w * ppm)); sc.render.resolution_y = max(8, round(h * ppm))
        p = f"{TMP}/{key}_{v}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True); out[v] = p
    return out

if __name__ == "__main__":
    imgs = {}
    for key, f, views, ppm in SHOTS:
        for v, p in render(key, f, views, ppm).items(): imgs[key + "_" + v] = Image.open(p).convert("RGB")
        print("prop", key, flush=True)
    # 棚に詰める（高い順）。各絵の周りに 2 画素の余白（縁の色を広げる）
    S = 1024; atlas = Image.new("RGB", (S, S), (255, 255, 255)); rects = {}
    order = sorted(imgs, key=lambda k: -imgs[k].size[1]); x = y = 0; rowh = 0; P = 3
    for k in order:
        im = imgs[k]; w, h = im.size
        if x + w + 2 * P > S: x = 0; y += rowh; rowh = 0
        ext = im.resize((w + 2 * P, h + 2 * P)); ext.paste(im, (P, P)); atlas.paste(ext, (x, y))
        rects[k] = [(x + P) / S, 1 - (y + P + h) / S, (x + P + w) / S, 1 - (y + P) / S]   # u0, v0, u1, v1（v は下から）
        x += w + 2 * P; rowh = max(rowh, h + 2 * P)
    assert y + rowh <= S - 16, "絵が 1024 に収まらない"
    atlas.paste(Image.new("RGB", (12, 12), (255, 255, 255)), (S - 12, S - 12)); rects["white"] = [(S - 9) / S, 3 / S, (S - 4) / S, 8 / S]
    atlas.save(OUT, quality=88)
    with open(OUTJS, "w") as fo: fo.write("const PROP_UV = " + json.dumps({k: [round(v, 5) for v in r] for k, r in rects.items()}) + ";\n")
    print("atlas", OUT, "used height", y + rowh)
