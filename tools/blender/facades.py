# 外壁の絵（窓割りの外壁、data/facades.jpg）を Blender で作る。窓枠・窓台・サイディングの羽目板・タイル・ベランダの手すり壁・扉を形で作り、
# 正面から真っすぐ（正射影）撮る。光は「どの向きからも同じ白い空の光」だけ（日なた・日陰はゲーム側の光で付く）。絵の値 = 色 × 遮られ具合。
# 窓ガラスの所はゲーム側で前と同じ形に透明にする（ここでは何を描いても使われない）。窓・扉の位置は app.js の facadeTex と同じ画素。
# 1 種類 = 幅 512 × 高さ 1024（上 512 = 2 階より上の 1 階分、下 512 = 1 階）。左右・上の階とつながるよう、周りにも同じ物を置いて撮る。
# 使い方: python3 tools/blender/facades.py OUT.jpg [samples]
import bpy, math, os, sys, random
from PIL import Image

args = [a for a in sys.argv[1:] if not a.startswith("-")]
OUT = args[0] if args else "/tmp/bl/facades.jpg"
SAMPLES = int(args[1]) if len(args) > 1 else 64
TMP = "/tmp/bl/facades"; os.makedirs(TMP, exist_ok=True)
P = 190.0   # 1 m あたりの画素（512 画素 = 2.7 m）
KINDS = ["house", "apt", "office", "shop", "other"]   # 絵の並び順（app.js の FacadeBake.CELLS と同じ）
# 壁の材質の別案（v279: 建物ごとに 4 通りから選ぶ。0 = data/facades.jpg、1〜3 = data/facades_var.jpg の行）。色は建物の色（ゲーム側）を掛けるので、ここでは白に近い灰色で模様だけ
# 模様の絵（tex）はユーザーが ChatGPT で作って渡した建物パック（okayama-city-building-variants-32、自由に使ってよい）の source/*.jpg を灰色にして使う。TEXSRC にそのフォルダ
TEXSRC = os.environ.get("TEXSRC", "")
VARIANTS = {
    "house": [None, ("rib",), ("tex", "stone", 1), ("board",)],
    "apt": [None, ("tex", "brick", 4), ("tex", "concrete", 1, "form"), ("tex", "granite", 1)],
    "office": [None, ("tex", "granite", 1), ("tex", "whitepanel", 1), ("tex", "brick", 4)],
    "shop": [None, ("tex", "brick", 3), ("board",), ("tex", "concrete", 1, "form")],
    "other": [None, ("tex", "concrete", 1, "form"), ("tex", "stone", 1), ("tex", "brick", 4)]}
VAR = 0
L_TILE = 512 / 190.0   # 絵 1 枚の幅（m）。模様は L_TILE ごとに繰り返す（左右・上下につながる）

MATS = {}
def reset():
    MATS.clear(); bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4; sc.view_settings.view_transform = "Raw"; sc.view_settings.look = "None"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    return sc

def hexc(h):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def mat(col, noise=0.0, scale=40.0, tiles=None, wood=False):
    if isinstance(col, str): col = hexc(col)
    col = tuple(col)
    k = (col, noise, scale, tiles, wood)
    if k in MATS: return MATS[k]
    m = bpy.data.materials.new("m"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = 0.8
    tc = nt.nodes.new("ShaderNodeTexCoord"); src = None
    if tiles:   # タイル（二丁掛など）: 幅・高さ（m）・目地の幅
        tw, th, mort = tiles
        bt = nt.nodes.new("ShaderNodeTexBrick"); bt.offset = 0.5; bt.inputs["Scale"].default_value = 1.0
        bt.inputs["Brick Width"].default_value = tw; bt.inputs["Row Height"].default_value = th; bt.inputs["Mortar Size"].default_value = mort; bt.inputs["Bias"].default_value = 0.0
        bt.inputs["Color1"].default_value = (*[c * 0.94 for c in col], 1); bt.inputs["Color2"].default_value = (*[min(1, c * 1.05) for c in col], 1)
        bt.inputs["Mortar"].default_value = (*[c * 0.84 for c in col], 1)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (math.pi / 2, 0, 0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], bt.inputs["Vector"]); src = bt.outputs["Color"]
    elif wood:
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 3.0; wv.inputs["Distortion"].default_value = 6.0; wv.inputs["Detail"].default_value = 3.0
        nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; nt.links.new(wv.outputs["Fac"], mx.inputs["Factor"])
        mx.inputs["A"].default_value = (*[c * 0.8 for c in col], 1); mx.inputs["B"].default_value = (*[min(1, c * 1.1) for c in col], 1); src = mx.outputs["Result"]
    if noise > 0:
        nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 10.0; nz.inputs["Roughness"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"
        mx.inputs["Factor"].default_value = 1.0; rmp = nt.nodes.new("ShaderNodeMapRange"); rmp.inputs["To Min"].default_value = 1 - noise; rmp.inputs["To Max"].default_value = 1 + noise * 0.5
        nt.links.new(nz.outputs["Fac"], rmp.inputs["Value"]); cmb = nt.nodes.new("ShaderNodeCombineColor")
        for i in range(3): nt.links.new(rmp.outputs["Result"], cmb.inputs[i])
        if src is not None: nt.links.new(src, mx.inputs["A"])
        else: mx.inputs["A"].default_value = (*col, 1)
        nt.links.new(cmb.outputs["Color"], mx.inputs["B"]); src = mx.outputs["Result"]
    if src is not None: nt.links.new(src, b.inputs["Base Color"])
    MATS[k] = m; return m

def cube(x0, x1, y0, y1, z0, z1, m, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.scale = (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)); bpy.ops.object.transform_apply(scale=True)
    if rot: o.rotation_euler = rot
    o.data.materials.append(m); return o

# 注意: 同じ面に重なる箱を作らない（重なった箱の表は Cycles で真っ黒になる）。横に長い物は真ん中の写しにだけ置く。
class Tile:
    """絵の画素（x 右、y 下）で物を置く。d0..d1 = 壁から手前へ出る量（m、正が手前）。ox, oy = 周りに置く写しのずらし（画素）"""
    def __init__(self): self.ox = 0; self.oy = 0
    def r(self, x, y, w, h, d0, d1, m):
        if x < -100 and self.ox != 0: return None   # 横に長い物（壁・帯）は真ん中の写しにだけ
        X0 = (x + self.ox) / P; X1 = (x + w + self.ox) / P; Z1 = (512 - y - self.oy) / P; Z0 = (512 - y - h - self.oy) / P
        return cube(X0, X1, -d1, -d0, Z0, Z1, m)

# ---------- 種類ごとの形（app.js の facadeTex の窓・扉と同じ画素）----------
def siding(t, y0, y1, col="#f2f1ee"):   # 窯業系サイディング（横張り・羽目板 512/24 画素ごとに影の筋）と縦の目地
    sd = mat(col, noise=0.05, scale=60); ln = mat([c * 0.74 for c in hexc(col)]); jt = mat("#9a9893")
    t.r(-600, y0, 1712, y1 - y0, 0.0, 0.012, sd)
    bh = 512 / 24; k = 0
    while y0 + (k + 1) * bh <= y1 + 0.01:
        t.r(-600, y0 + (k + 1) * bh - 1.6, 1712, 1.6, 0.0, 0.013, ln); k += 1
    t.r(40, y0, 3, y1 - y0, 0.0, 0.014, jt)

def win(t, x, y, w, h, fc, frame=8, sill=None, mull=True, depth=0.05):
    fm = mat(fc, noise=0.03, scale=80); gl = mat((0.02, 0.02, 0.025))
    t.r(x, y, w, h, 0.0, 0.016, gl)   # ガラス（ゲーム側で透明にする）
    t.r(x - frame, y - frame, w + 2 * frame, frame, 0.0, depth, fm); t.r(x - frame, y + h, w + 2 * frame, frame, 0.0, depth, fm)
    t.r(x - frame, y, frame, h, 0.0, depth, fm); t.r(x + w, y, frame, h, 0.0, depth, fm)
    if mull: t.r(x + w / 2 - 4, y, 8, h, 0.0, depth * 0.8, fm); t.r(x + w / 2 - 1, y, 2, h, 0.0, depth * 1.05, mat((0.12, 0.12, 0.13)))
    for xx in (x + 3, x + w - 5): t.r(xx, y + h * 0.45, 2, 18, depth * 0.8, depth * 1.2, mat((0.75, 0.75, 0.74)))   # クレセント錠
    if sill: sx, sw, sc = sill; t.r(sx, y + h + frame, sw, 10, 0.0, 0.07, mat(sc, noise=0.04)); t.r(sx, y + h + frame + 10, sw, 3, 0.0, 0.05, mat(sc))

def door(t, x, y, w, h, col, wood=True, top="#3b3027"):
    dm = mat(col, wood=wood) if wood else mat(col, noise=0.04, scale=50)
    t.r(x, y, w, h, 0.0, 0.03, dm)
    fr = mat(top); t.r(x - 6, y - 6, w + 12, 6, 0.0, 0.06, fr); t.r(x - 6, y, 6, h, 0.0, 0.06, fr); t.r(x + w, y, 6, h, 0.0, 0.06, fr)
    t.r(x + w - 22, y + h * 0.5, 6, 40, 0.03, 0.07, mat((0.78, 0.78, 0.76)))   # 取っ手
    for k in range(1, 4): t.r(x + 10, y + h * k / 4, w - 20, 2, 0.03, 0.034, mat([c * 0.8 for c in hexc(col)]))

def gtex(name, lum):   # 模様の絵を灰色にして、平均の明るさを lum にそろえる
    from PIL import ImageOps
    out = f"/tmp/bl/ftex/{name}.png"; os.makedirs("/tmp/bl/ftex", exist_ok=True)
    g = ImageOps.grayscale(Image.open(os.path.join(TEXSRC, name + ".jpg")).convert("RGB")); import numpy as np
    a = np.asarray(g, np.float32) / 255; a = lum + (a - a.mean()) * 0.9; Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).save(out); return out

def imat(name, k, lum=0.90):
    key = ("img", name, k, lum)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new("i"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.8
    im = nt.nodes.new("ShaderNodeTexImage"); im.image = bpy.data.images.load(gtex(name, lum)); im.image.colorspace_settings.name = "Non-Color"
    geo = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); cb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(geo.outputs["Position"], sp.inputs[0]); mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MULTIPLY"; mx.inputs[1].default_value = k / L_TILE
    mz = nt.nodes.new("ShaderNodeMath"); mz.operation = "MULTIPLY"; mz.inputs[1].default_value = k / L_TILE
    nt.links.new(sp.outputs["X"], mx.inputs[0]); nt.links.new(sp.outputs["Z"], mz.inputs[0]); nt.links.new(mx.outputs[0], cb.inputs["X"]); nt.links.new(mz.outputs[0], cb.inputs["Y"])
    nt.links.new(cb.outputs[0], im.inputs["Vector"]); nt.links.new(im.outputs["Color"], b.inputs["Base Color"])
    MATS[key] = m; return m

def wall(t, kind, y0, y1, col):
    v = VARIANTS[kind][VAR]
    if v is None:
        if kind == "house": siding(t, y0, y1)
        else: t.r(-600, y0, 1712, y1 - y0, -0.01, 0.0, mat(col, noise=0.07, scale=7))
        return
    if v[0] == "tex":
        t.r(-600, y0, 1712, y1 - y0, -0.01, 0.0, imat(v[1], v[2]))
        if len(v) > 3 and v[3] == "form":   # 打ち放しの型枠の目地と、セパ穴
            jm = mat((0.70, 0.70, 0.69)); hm = mat((0.45, 0.45, 0.45))
            for yy in (0, 256):
                if y0 <= yy < y1: t.r(-600, yy, 1712, 2, 0.0, 0.002, jm)
            for xx in (0, 171, 342):
                t.r(xx, y0, 2, y1 - y0, 0.0, 0.002, jm)
                for yy in (64, 192, 320, 448):
                    if y0 <= yy < y1 - 6:
                        for dx in (43, 128): t.r(xx + dx, yy, 5, 5, -0.004, 0.0, hm)
    elif v[0] == "rib":   # ガルバリウムの縦はぜ（17cm ごと）
        t.r(-600, y0, 1712, y1 - y0, -0.01, 0.0, mat((0.86, 0.87, 0.87), noise=0.03, scale=40))
        rm = mat((0.92, 0.93, 0.93))
        for xx in range(0, 512, 32): t.r(xx, y0, 6, y1 - y0, 0.0, 0.018, rm)
    elif v[0] == "board":   # 縦張りの板（町家・木の外壁）
        t.r(-600, y0, 1712, y1 - y0, -0.01, 0.0, imat("wood", 2, 0.86))
        gm = mat((0.55, 0.53, 0.50))
        for xx in range(0, 512, 24): t.r(xx, y0, 2, y1 - y0, 0.0, 0.003, gm)

def upper(kind, t):
    if kind == "house":
        wall(t, "house", 0, 512, None); win(t, 170, 170, 176, 156, "#4c5257", sill=(160, 196, "#d6d3cc"))
        t.r(150, 140, 216, 10, 0.0, 0.10, mat("#8b8984"))   # 窓の上の小さな庇
    elif kind == "apt":
        wall(t, "apt", 0, 512, "#f6f5f2")
        win(t, 130, 122, 252, 254, "#555b60", frame=8)
        for x0 in (0, 496): t.r(x0, 0, 16, 512, 0.0, 0.18, mat("#dcdcd7", noise=0.06, scale=8))   # 柱
        pn = mat("#f4f4f2", noise=0.05, scale=20); rb = mat("#e2e2df")
        t.r(16, 300, 480, 170, 0.0, 0.30, pn)   # ベランダの手すり壁
        for x in range(28, 496, 24): t.r(x, 302, 3, 166, 0.30, 0.31, rb)
        t.r(16, 296, 480, 6, 0.0, 0.34, mat("#c8c8c4"))   # 笠木
        t.r(16, 470, 480, 42, 0.0, 0.36, mat("#e3e3df", noise=0.06, scale=10))   # 床の縁
        t.r(16, 506, 480, 6, 0.30, 0.37, mat("#c9c9c5"))   # 水切り
    elif kind == "office":
        wall(t, "office", 0, 512, "#f2f1ed")
        win(t, 66, 164, 380, 180, "#40464d", frame=6, sill=(60, 392, "#e8e7e3"), mull=True, depth=0.06)
        t.r(56, 150, 400, 8, 0.0, 0.09, mat("#d8d6d0"))   # 窓の上の水切り
    elif kind == "shop":
        wall(t, "shop", 0, 512, "#f3f1ec")
        for x0 in (86, 306): win(t, x0, 160, 120, 180, "#50565c", frame=8, sill=(x0 - 8, 136, "#b9b7b0"))
    else:
        wall(t, "other", 0, 512, "#f3f2ee")
        win(t, 136, 160, 240, 190, "#4a5057", frame=6, sill=(130, 252, "#c8c6c0"))

def ground(kind, t):
    if kind == "house":
        wall(t, "house", 0, 470, None); t.r(-600, 470, 1712, 50, 0.0, 0.02, mat("#8e8c86", noise=0.1, scale=12))   # 基礎
        win(t, 80, 150, 180, 190, "#4c5257", sill=(70, 200, "#d6d3cc")); door(t, 330, 120, 110, 392, "#6a5846")
        t.r(316, 96, 138, 14, 0.0, 0.5, mat("#8b8984"))   # 玄関の庇
    elif kind == "apt":
        wall(t, "apt", 0, 512, "#e9e8e4")
        win(t, 110, 200, 150, 190, "#1f2226", frame=6, mull=False); door(t, 320, 190, 110, 322, "#5c6064", wood=False, top="#2c3034")
        for x0 in (0, 496): t.r(x0, 0, 16, 512, 0.0, 0.18, mat("#dcdcd7", noise=0.06, scale=8))
        t.r(-600, 490, 1712, 30, 0.0, 0.03, mat("#9a9893", noise=0.1, scale=12))
    elif kind == "office":
        wall(t, "office", 0, 512, "#f2f1ed")
        t.r(-600, 0, 1712, 70, 0.0, 0.12, mat("#ffffff", noise=0.04, scale=10))   # 1 階の上の帯
        win(t, 86, 190, 340, 230, "#30363c", frame=6, sill=(80, 352, "#6c6f72"))
        t.r(-600, 470, 1712, 50, 0.0, 0.02, mat("#7c7e80", noise=0.12, scale=14))
    elif kind == "shop":
        wall(t, "shop", 0, 512, "#f3f1ec")
        t.r(-600, 0, 1712, 88, 0.0, 0.16, mat("#ffffff", noise=0.03, scale=12))   # 看板の帯
        t.r(20, 18, 472, 54, 0.16, 0.19, mat("#e6e6e4"))
        t.r(-600, 88, 1712, 10, 0.0, 0.18, mat("#3a3f44"))
        gl = mat((0.02, 0.02, 0.025)); fm = mat("#3a3f44", noise=0.03, scale=80)
        t.r(-600, 98, 1712, 340, 0.0, 0.016, gl)
        if t.ox == 0:   # 写しと重ねない（重なった箱は Cycles で黒くなる）
            for x in (-256, 0, 256, 512, 768): t.r(x - 6, 98, 12, 340, 0.0, 0.06, fm)
        t.r(-600, 438, 1712, 74, 0.0, 0.04, mat("#7b7e80", noise=0.12, scale=14)); t.r(-600, 438, 1712, 6, 0.0, 0.06, fm)
    else:
        wall(t, "other", 0, 512, "#efeee9")
        win(t, 136, 190, 240, 210, "#3a3f44", frame=6, sill=(130, 252, "#c8c6c0"))
        t.r(-600, 470, 1712, 50, 0.0, 0.02, mat("#8e8c86", noise=0.1, scale=12))

def build(kind, part):
    reset(); t = Tile()
    if part == "upper":
        for oy in (-512, 0, 512):
            for ox in (-512, 0, 512):
                t.ox, t.oy = ox, oy; upper(kind, t)
    else:
        for ox in (-512, 0, 512):
            t.ox, t.oy = ox, 0; ground(kind, t); t.oy = -512; upper(kind, t)
        pass   # 地面は置かない（1 階だけ暗くなり、上の階との境に段が出る）
    sc = bpy.context.scene; cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 512 / P
    co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
    co.location = (256 / P, -10, 256 / P); co.rotation_euler = (math.pi / 2, 0, 0)
    sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.resolution_percentage = 100
    out = f"{TMP}/{kind}_{part}_v{VAR}.png"; sc.render.filepath = out; sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True); return out

if __name__ == "__main__":
    # 使い方: TEXSRC=パックの source フォルダ python3 facades.py OUT.jpg [samples]  → OUT.jpg（別案 0）と OUT の _var.jpg（別案 1〜3、5 列 × 3 行）
    only = os.environ.get("FKIND"); onlyv = os.environ.get("FVAR")
    for VAR in range(4):
        if onlyv is not None and int(onlyv) != VAR: continue
        for k in KINDS:
            if only and only != k: continue
            for part in ("upper", "ground"): build(k, part); print("facade", k, part, VAR, flush=True)
    base = Image.new("RGB", (512 * len(KINDS), 1024)); var = Image.new("RGB", (512 * len(KINDS), 1024 * 3))
    for i, k in enumerate(KINDS):
        for v in range(4):
            for j, part in enumerate(("upper", "ground")):
                p = f"{TMP}/{k}_{part}_v{v}.png"
                if not os.path.exists(p): continue
                im = Image.open(p).convert("RGB")
                if v == 0: base.paste(im, (512 * i, 512 * j))
                else: var.paste(im, (512 * i, 1024 * (v - 1) + 512 * j))
    base.save(OUT, quality=84); vo = OUT.replace(".jpg", "_var.jpg"); var.save(vo, quality=80); print("atlas", OUT, os.path.getsize(OUT), vo, os.path.getsize(vo))
