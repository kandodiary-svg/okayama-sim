# 岡山駅の地下街（試し・店名は架空）を Blender で作り、光と影を焼き込んで GLB にする。
# 共通の部品（形・絵・材質・光の焼き込みと書き出し）。場所ごとの台本（mall1f.py など）が読み込む
# 使い方（台本）: python3 tools/blender/mall1f.py OUT.glb [preview.png] [samples]
# 座標（ゲーム側と同じ）: x 右、y 上、z は入口から奥へ負。Blender では (x, -z, y) に置く。
# 焼き込む物（床・壁・天井・柱・店の中）は 1 枚の絵（BAKED）にまとめ、看板・ガラスは焼かずに別にする。
import bpy, bmesh, math, os, random, sys, time
from PIL import Image, ImageDraw, ImageFont

args = [a for a in sys.argv[1:] if not a.startswith("-")]
OUT = args[0] if args else "/tmp/bl/chika.glb"
PREV = args[1] if len(args) > 1 else None
SAMPLES = int(args[2]) if len(args) > 2 else 96
TEX = "/tmp/bl/tex"; os.makedirs(TEX, exist_ok=True)
FONT = "/usr/share/fonts/truetype/ipafont-gothic/ipag.ttf" if os.path.exists("/usr/share/fonts/truetype/ipafont-gothic/ipag.ttf") else "/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf"
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.05

BAKE, LOOSE, CASTERS = [], [], []   # 焼き込む物・焼かない物・影を落とすだけで書き出さない物（ゲーム側にある棚など）
COL = []   # ゲーム側の当たり（x0,x1,z0,z1）

# ---------- 絵（PIL で作る） ----------
def font(px): return ImageFont.truetype(FONT, px)
def fit(draw, text, cx, cy, maxw, px, fill, f=None):
    while px > 8:
        ft = font(px); w = draw.textlength(text, font=ft)
        if w <= maxw: break
        px -= 2
    draw.text((cx - w / 2, cy - px * 0.55), text, font=ft, fill=fill)
def tex_floor():
    p = TEX + "/floor.png"; S = 512; im = Image.new("RGB", (S, S)); d = ImageDraw.Draw(im)
    for a in range(2):
        for b in range(2):
            v = 196 + random.randint(-8, 8); d.rectangle([a * 256, b * 256, a * 256 + 255, b * 256 + 255], fill=(v, v - 6, v - 16))
            for i in range(300):
                x, y = a * 256 + random.randint(0, 255), b * 256 + random.randint(0, 255); g = random.randint(150, 230); d.point((x, y), fill=(g, g - 5, g - 12))
    for c in (0, 255, 256, 511): d.line([(c, 0), (c, S)], fill=(120, 112, 100), width=2); d.line([(0, c), (S, c)], fill=(120, 112, 100), width=2)
    im.save(p); return p
def tex_band():
    p = TEX + "/band.png"; im = Image.new("RGB", (256, 64), (92, 70, 54)); d = ImageDraw.Draw(im)
    for i in range(0, 256, 32): d.rectangle([i, 0, i + 15, 63], fill=(122, 96, 72))
    im.save(p); return p
def tex_ceil():
    p = TEX + "/ceil.png"; S = 256; im = Image.new("RGB", (S, S), (236, 234, 228)); d = ImageDraw.Draw(im)
    for i in range(1200): x, y = random.randint(0, S - 1), random.randint(0, S - 1); g = random.randint(200, 225); d.point((x, y), fill=(g, g, g - 4))
    d.line([(0, 0), (S, 0)], fill=(170, 168, 160), width=3); d.line([(0, 0), (0, S)], fill=(170, 168, 160), width=3)
    im.save(p); return p
def tex_sign(key, text, sub, bg, fg, w=1024, h=192):
    p = TEX + "/s_" + key + ".png"; im = Image.new("RGB", (w, h), bg); d = ImageDraw.Draw(im)
    fit(d, text, w / 2, h * (0.42 if sub else 0.52), w * 0.92, int(h * (0.5 if sub else 0.62)), fg)
    if sub: fit(d, sub, w / 2, h * 0.8, w * 0.9, int(h * 0.2), fg)
    im.save(p); return p
def tex_poster(key, a, b, bg, fg):
    p = TEX + "/p_" + key + ".png"; im = Image.new("RGB", (384, 512), bg); d = ImageDraw.Draw(im)
    d.rectangle([16, 16, 367, 495], outline=fg, width=4); fit(d, a, 192, 150, 330, 58, fg); fit(d, b, 192, 300, 320, 30, fg)
    for i in range(4): d.ellipse([60 + i * 70, 380, 110 + i * 70, 430], fill=fg)
    im.save(p); return p
def tex_goods(key, cols):
    p = TEX + "/g_" + key + ".png"; im = Image.new("RGB", (256, 128), (238, 236, 230)); d = ImageDraw.Draw(im)
    for r in range(3):
        for c in range(8):
            col = random.choice(cols); x, y = 4 + c * 31, 6 + r * 40; d.rectangle([x, y, x + 25, y + 32], fill=col); d.rectangle([x, y, x + 25, y + 6], fill=tuple(max(0, v - 50) for v in col))
    im.save(p); return p

# ---------- 材質 ----------
MATS = {}
def mat(name, col=(0.8, 0.8, 0.8), rough=0.6, metal=0.0, img=None, em=0.0, alpha=1.0, bake=True):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if img:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img); t.name = "albedo"; nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if em: nt.links.new(t.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = em
    elif em: b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = em
    if alpha < 1: b.inputs["Alpha"].default_value = alpha; m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    m["bake"] = bake; MATS[name] = m; return m

# ---------- 形 ----------
def addmesh(name, verts, faces, uvs, m, bake=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices): uvl.data[li].uv = uvs[vi]
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    (BAKE if bake and m.get("bake", True) else LOOSE).append(o); return o
def B(x, y, z): return (x, -z, y)   # ゲームの座標 → Blender
def box(w, h, d, x, y, z, m, rep=1.0, name="box", bake=True, col=False):
    if col: COL.append([round(x - w / 2, 3), round(x + w / 2, 3), round(z - d / 2, 3), round(z + d / 2, 3)])
    # 6 面それぞれに、大きさに合わせた UV（rep m ごとに 1 枚）
    x0, x1, y0, y1, z0, z1 = x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2
    V, F, U = [], [], []
    def quad(a, b, c, dd, uw, uh):
        i = len(V); V.extend([B(*a), B(*b), B(*c), B(*dd)]); U.extend([(0, 0), (uw / rep, 0), (uw / rep, uh / rep), (0, uh / rep)]); F.append((i, i + 1, i + 2, i + 3))
    quad((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0), w, d)   # 上
    if y0 > 0.02: quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), w, d)   # 下（床に置いた物は底を作らない）
    quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), w, h)   # +z
    quad((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0), w, h)   # -z
    quad((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), d, h)   # +x
    quad((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), d, h)   # -x
    o = addmesh(name, V, F, U, m, bake); o["rep"] = rep; return o
def caster(w, h, d, x, y, z):
    # 影を落とすだけの箱（書き出さない）。ゲームの方で作る棚・台の代わり
    o = box(w, h, d, x, y, z, MATS.get("_cast") or mat("_cast", (0.7, 0.7, 0.7), 0.8), 1.0, "caster", bake=False)
    LOOSE.remove(o); CASTERS.append(o); return o
def panel(w, h, x, y, z, ry, m, name="panel", bake=False):
    # 立てた板（正面は ry=0 で +z）。UV は 0〜1
    c, s = math.cos(ry), math.sin(ry); pts = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    V = [B(x + px * c, y + py, z - px * s) for px, py in pts]
    return addmesh(name, V, [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], m, bake)
def cyl(r, h, x, y, z, m, n=24, name="cyl"):
    V, F, U = [], [], []
    for i in range(n + 1):
        a = i / n * 2 * math.pi; V.extend([B(x + r * math.cos(a), y, z + r * math.sin(a)), B(x + r * math.cos(a), y + h, z + r * math.sin(a))]); U.extend([(i / n * 2 * math.pi * r, 0), (i / n * 2 * math.pi * r, h)])
    for i in range(n): F.append((i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2))   # B() で左右が入れ替わるので、この順で外向き
    c = len(V); V.append(B(x, y + h, z)); U.append((0, 0))   # 上のふた
    for i in range(n): F.append((c, i * 2 + 3, i * 2 + 1))
    return addmesh(name, V, F, U, m)

def blob(r, x, y, z, m, name="blob"):
    # 丸い植木（凸凹のある球）
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in bm.verts: v.co *= 1 + random.uniform(-0.12, 0.12)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices: co = me.vertices[me.loops[li].vertex_index].co; uvl.data[li].uv = (co.x * 2, co.z * 2)
    o = bpy.data.objects.new(name, me); o.location = B(x, y, z); bpy.context.collection.objects.link(o); o.data.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True); o.select_set(False)
    BAKE.append(o); return o


def floor_plane(x0, x1, z0, z1, y, m, rep, name, down=False):
    V = [B(x0, y, z1), B(x1, y, z1), B(x1, y, z0), B(x0, y, z0)]
    U = [(x0 / rep, z1 / rep), (x1 / rep, z1 / rep), (x1 / rep, z0 / rep), (x0 / rep, z0 / rep)]
    o = addmesh(name, V, [(3, 2, 1, 0)] if down else [(0, 1, 2, 3)], U, m); o["rep"] = rep; return o

def tex_books():
    p = TEX + "/books.png"; im = Image.new("RGB", (512, 256), (60, 45, 35)); d = ImageDraw.Draw(im)
    for r in range(4):
        x = 2
        while x < 510:
            w = random.randint(6, 16); h = random.randint(44, 60); c = random.choice([(150, 40, 40), (40, 70, 140), (230, 220, 200), (40, 110, 70), (220, 170, 50), (90, 60, 120), (30, 30, 30), (200, 200, 210)])
            d.rectangle([x, r * 64 + 62 - h, x + w - 1, r * 64 + 61], fill=c); d.line([(x + 2, r * 64 + 62 - h + 6), (x + w - 3, r * 64 + 62 - h + 6)], fill=(255, 255, 255)); x += w + 1
        d.rectangle([0, r * 64 + 61, 511, r * 64 + 63], fill=(120, 95, 70))
    im.save(p); return p
def tex_menu(key, title, items, bg, fg):
    p = TEX + "/m_" + key + ".png"; im = Image.new("RGB", (512, 256), bg); d = ImageDraw.Draw(im)
    fit(d, title, 256, 30, 480, 34, fg)
    for i, (a, b) in enumerate(items[:4]):
        y = 76 + i * 44; d.text((26, y), a, font=font(24), fill=fg); w = d.textlength(b, font=font(24)); d.text((486 - w, y), b, font=font(24), fill=fg)
    im.save(p); return p
def tex_hang(key, cols):
    p = TEX + "/c_" + key + ".png"; im = Image.new("RGB", (256, 128), (230, 228, 222)); d = ImageDraw.Draw(im)
    for i in range(12):
        c = random.choice(cols); x = 4 + i * 21; d.rectangle([x, 10, x + 17, 120], fill=c); d.polygon([(x, 10), (x + 17, 10), (x + 8, 2)], fill=c)
    im.save(p); return p
MENU = {"cafe": ("おすすめ", [("ブレンド", "¥420"), ("白桃パフェ", "¥980"), ("抹茶ラテ", "¥520"), ("ケーキセット", "¥880")]),
        "food": ("おしながき", [("中華そば", "¥750"), ("おでん 3 品", "¥450"), ("たいやき", "¥160"), ("唐揚げ弁当", "¥590")]),
        "bakery": ("本日のパン", [("クロワッサン", "¥180"), ("白桃デニッシュ", "¥260"), ("カレーパン", "¥220"), ("食パン 1 斤", "¥350")]),
        "sweets": ("岡山みやげ", [("きびだんご", "¥648"), ("白桃ゼリー", "¥1,296"), ("大手まんぢゅう", "¥1,080"), ("マスカット", "¥2,160")])}

# ---------- よく使う材質と、店 1 つ分（台本が W2・SD・H を決めてから呼ぶ） ----------
W2, SD, H = 3.6, 6.0, 3.2
floorM = mat("floor", img=tex_floor(), rough=0.25); bandM = mat("band", img=tex_band(), rough=0.35)
ceilM = mat("ceil", img=tex_ceil(), rough=0.9); wallM = mat("wall", (0.78, 0.75, 0.70), 0.7)
pillarM = mat("pillar", (0.86, 0.84, 0.80), 0.3); darkM = mat("dark", (0.10, 0.10, 0.11), 0.5); metalM = mat("metal", (0.7, 0.7, 0.7), 0.3, 0.6)
lampM = mat("lamp", (1.0, 0.96, 0.88), em=9.0); woodM = mat("wood", (0.45, 0.30, 0.18), 0.6); whiteM = mat("white", (0.92, 0.92, 0.90), 0.5)
glassM = mat("glass", (0.85, 0.92, 0.95), 0.05, alpha=0.18, bake=False)
GOODS = {"sweets": [(200, 60, 50), (240, 210, 160), (180, 120, 60), (240, 240, 230)], "cafe": [(240, 200, 200), (120, 70, 40), (250, 240, 220)], "books": [(60, 90, 160), (200, 60, 60), (240, 220, 80), (40, 120, 80), (230, 230, 230)],
         "fashion": [(40, 60, 110), (180, 180, 190), (90, 60, 40), (220, 220, 220)], "drug": [(240, 240, 240), (60, 160, 200), (230, 120, 160), (250, 210, 60)], "bakery": [(200, 140, 70), (230, 190, 120), (160, 100, 50)],
         "goods": [(200, 200, 200), (120, 160, 190), (220, 170, 120)], "flower": [(230, 80, 120), (250, 220, 60), (80, 160, 70), (240, 240, 240)], "food": [(200, 80, 40), (240, 220, 180), (90, 60, 30)]}
def interior(sd, z0, fw, kind, col, nm):
    zc = z0 - fw / 2; X = lambda f: sd * (W2 + SD * f); xb = sd * (W2 + SD)
    light = tuple(min(1, c * 0.5 + 0.45) for c in col); tm = mat("table" + kind, light, 0.4)
    gm = mat("goods" + kind, img=tex_goods(kind, GOODS[kind]), rough=0.6)
    # 奥の壁の棚（3 段、品物の絵）と左右の壁の棚
    box(0.45, 2.1, fw - 0.6, xb - sd * 0.3, 1.05, zc, mat("shelf", (0.9, 0.88, 0.84), 0.5), 1.0, "wallshelf")
    for k in range(3): box(0.02, 0.5, fw - 0.8, xb - sd * 0.53, 0.45 + k * 0.62, zc, gm if kind != "books" else mat("books", img=tex_books(), rough=0.7), 1.0, "goodsface")
    for zz in (z0 - 0.35, z0 - fw + 0.35):
        box(SD * 0.55, 1.7, 0.4, X(0.62), 0.85, zz, mat("shelf", (0.9, 0.88, 0.84), 0.5), 1.0, "sideshelf")
        box(SD * 0.5, 1.3, 0.02, X(0.62), 0.9, zz + (0.21 if zz < zc else -0.21), gm, 1.0, "goodsface2")
    if kind in ("cafe", "food", "bakery", "sweets"):
        # 品書きの板（奥の壁の上）とショーケース
        title, items = MENU[kind]; mm = mat("menu" + kind + str(round(z0)), img=tex_menu(kind + str(round(z0)), title, items, (35, 30, 28), (250, 240, 220)), em=0.6, bake=False)
        panel(min(2.4, fw - 1.2), 1.2, xb - sd * 0.56, 2.45, zc, -sd * math.pi / 2, mm, "menu", False)
        box(0.7, 1.0, fw * 0.5, X(0.35), 0.5, zc - fw * 0.15, mat("case", (0.92, 0.9, 0.86), 0.3), 1.0, "case", col=False)
        box(0.66, 0.02, fw * 0.48, X(0.35), 0.75, zc - fw * 0.15, gm, 1.0, "casegoods")
        if kind in ("cafe", "food"):
            for zz in (zc + fw * 0.2, zc + fw * 0.4 - 0.4):
                box(0.7, 0.04, 0.7, X(0.62), 0.72, zz, woodM, 1.0, "ctable"); box(0.08, 0.7, 0.08, X(0.62), 0.35, zz, metalM, 1.0, "cleg")
                for dx in (-0.55, 0.55): box(0.4, 0.45, 0.4, X(0.62) + dx, 0.225, zz, mat("chair", (0.3, 0.22, 0.16), 0.6), 1.0, "chair")
    elif kind == "fashion":
        hm = mat("hang" + kind, img=tex_hang(kind, GOODS[kind]), rough=0.8)
        for zz in (zc - fw * 0.22, zc + fw * 0.22):
            box(0.04, 1.4, 1.6, X(0.45), 0.7, zz, metalM, 1.0, "rack"); box(0.36, 0.9, 1.5, X(0.45), 1.0, zz, hm, 1.0, "clothes")
        for zz in (zc,):
            cyl(0.16, 1.0, X(0.25), 0, zz, mat("mq", (0.85, 0.84, 0.8), 0.4), 12, "mannequin"); box(0.4, 0.55, 0.22, X(0.25), 1.25, zz, mat("mqshirt", tuple(c * 0.9 for c in col), 0.8), 1.0, "mqshirt"); cyl(0.11, 0.25, X(0.25), 1.55, zz, mat("mq", (0.85, 0.84, 0.8), 0.4), 12, "mqhead")
    elif kind == "flower":
        for k in range(7):
            zz = z0 - 0.5 - k * (fw - 1.0) / 6; cyl(0.18, 0.45, X(0.2), 0, zz, mat("bucket", (0.25, 0.25, 0.27), 0.4), 12, "bucket")
            for q in range(5): cyl(0.07, 0.25, X(0.2) + random.uniform(-0.1, 0.1), 0.45 + random.uniform(0, 0.25), zz + random.uniform(-0.1, 0.1), mat("bloom" + str(q), [(0.9, 0.3, 0.45), (0.98, 0.85, 0.2), (0.95, 0.95, 0.95), (0.7, 0.3, 0.7), (0.95, 0.5, 0.2)][q], 0.8), 8, "bloom")
    else:
        # 平台（品物を載せる）を 2 つ
        for zz in (zc - fw * 0.2, zc + fw * 0.2):
            box(1.0, 0.8, 1.3, X(0.42), 0.4, zz, tm, 1.0, "table"); box(0.9, 0.12, 1.2, X(0.42), 0.86, zz, gm, 1.0, "tablegoods")
    # レジ
    box(0.55, 1.0, 1.4, X(0.78), 0.5, zc - fw * 0.32, whiteM, 1.0, "counter"); box(0.32, 0.25, 0.36, X(0.78), 1.12, zc - fw * 0.32, darkM, 1.0, "register")
    # 正面の足元の飾り台（ガラスのすぐ内側）
    box(0.5, 0.35, fw - 1.2, X(0.06), 0.175, zc, tm, 1.0, "window")

def shop(i, sd, z0, fw, nm, sub, col, kind):
    """通路の片側の店 1 つ（W2: 通路の半幅、SD: 店の奥行き、H: 天井）。正面は x = sd*W2"""
    zc = z0 - fw / 2; xf = sd * W2; xb = sd * (W2 + SD)
    # 店の床・奥の壁・天井・仕切り
    floor_plane(min(xf, xb), max(xf, xb), z0 - fw, z0, 0.0, mat("sf" + kind, tuple(min(1, c * 0.6 + 0.35) for c in col), 0.5), 1.0, "shopfloor")
    box(0.15, H, fw, xb + sd * 0.075, H / 2, zc, mat("sw" + kind, tuple(min(1, c * 0.35 + 0.55) for c in col), 0.8), 1.0, "shopwall")
    box(SD, 0.1, fw, sd * (W2 + SD / 2), H - 0.2, zc, whiteM, 1.0, "shopceil")
    for zz in (z0, z0 - fw): box(SD, H, 0.2, sd * (W2 + SD / 2), H / 2, zz, wallM, 1.0, "part")
    for xx in (0.3, 0.7):
        for zz in (zc - fw * 0.25, zc + fw * 0.25): box(0.5, 0.03, 0.5, sd * (W2 + SD * xx), H - 0.27, zz, lampM, 1.0, "slamp")
    # 正面: 柱・ガラス・看板の箱
    for zz in (z0 - 0.15, z0 - fw + 0.15): box(0.3, H, 0.3, xf, H / 2, zz, pillarM, 1.0, "fpillar")
    box(0.35, 0.7, fw, xf, H - 0.35, zc, darkM, 1.0, "fascia")
    sg = mat("sign" + str(i), img=tex_sign(str(i), nm, sub, tuple(int(c * 255) for c in col), (255, 255, 255)), em=1.2, bake=False)
    panel(fw - 0.6, 0.62, xf - sd * 0.19, H - 0.35, zc, -sd * math.pi / 2, sg, "sign", False)
    panel(fw - 0.6, 2.4, xf + sd * 0.02, 1.2, zc, -sd * math.pi / 2, glassM, "glassfront", False)
    interior(sd, z0, fw, kind, col, nm)

def finish(info, cams):
    """BAKE を 1 つにまとめて光を焼き、確かめ用の絵を描いて、GLB・光の絵・当たりの JSON を書き出す"""
    global GK, LMS, LMRES
    # ---------- 焼き込み（光と影だけを 2 つ目の UV の絵に焼く。色の絵は元のまま繰り返す） ----------
    # ゲーム側: 色（map, 1 つ目の UV）× 光の絵（lightMap, 2 つ目の UV）× LMS。光は焼いてあるので、ゲームの光は当てない
    LMS = 2.0          # 光の絵は 0〜LMS を 0〜1 にしまう（明るい所が白く飛ばないように）
    LMRES = int(os.environ.get("LMRES", "2048"))
    for o in bpy.context.scene.objects: o.select_set(o in BAKE)
    bpy.context.view_layer.objects.active = BAKE[0]; bpy.ops.object.join(); big = bpy.context.object; big.name = "BAKED"
    uv2 = big.data.uv_layers.new(name="LM"); big.data.uv_layers.active = uv2
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003, scale_to_bounds=True); bpy.ops.object.mode_set(mode="OBJECT")
    big.data.uv_layers.active = big.data.uv_layers["UVMap"]; big.data.uv_layers["UVMap"].active_render = True
    img = bpy.data.images.new("chika_lm", LMRES, LMRES, float_buffer=True)
    for m in big.data.materials:
        nt = m.node_tree; n = nt.nodes.new("ShaderNodeTexImage"); n.image = img; n.name = "BAKETARGET"; nt.nodes.active = n
        uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "LM"; nt.links.new(uvn.outputs["UV"], n.inputs["Vector"])
        uva = nt.nodes.new("ShaderNodeUVMap"); uva.uv_map = "UVMap"; a = nt.nodes.get("albedo")
        if a: nt.links.new(uva.outputs["UV"], a.inputs["Vector"])
    for o in sc.objects: o.select_set(o == big)
    bpy.context.view_layer.objects.active = big
    # 光だけを焼くため、焼く間は色を一律の灰色 GK にする（COMBINED で焼くと、ノイズが少なかった）。焼いた値を GK で割る
    GK = 0.6; saved = []
    for m in big.data.materials:
        nt = m.node_tree; bs = nt.nodes["Principled BSDF"]; lk = [l for l in nt.links if l.to_socket == bs.inputs["Base Color"]]
        saved.append((m, [(l.from_socket, l.to_socket) for l in lk], bs.inputs["Base Color"].default_value[:], bs.inputs["Roughness"].default_value, bs.inputs["Metallic"].default_value))
        for l in lk: nt.links.remove(l)
        bs.inputs["Base Color"].default_value = (GK, GK, GK, 1); bs.inputs["Roughness"].default_value = 1.0; bs.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in bs.inputs: bs.inputs["Specular IOR Level"].default_value = 0.0
    t = time.time(); bk = sc.render.bake; bk.margin = 4
    bpy.ops.object.bake(type="COMBINED", uv_layer="LM"); print("bake s", round(time.time() - t, 1))
    for m, lk, col, ro, me in saved:
        bs = m.node_tree.nodes["Principled BSDF"]; bs.inputs["Base Color"].default_value = col; bs.inputs["Roughness"].default_value = ro; bs.inputs["Metallic"].default_value = me
        for fs, ts in lk: m.node_tree.links.new(fs, ts)
    import numpy as np, json
    px = np.array(img.pixels[:], dtype=np.float32).reshape(LMRES, LMRES, 4)[::-1, :, :3] / GK / LMS
    px = np.clip(px, 0, 1); srgb = np.where(px <= 0.0031308, px * 12.92, 1.055 * np.power(px, 1 / 2.4) - 0.055)
    LMP = os.path.splitext(OUT)[0] + "_lm.jpg"; Image.fromarray((srgb * 255 + 0.5).astype(np.uint8)).save(LMP, quality=90)
    print("lm", LMP, os.path.getsize(LMP))
    # 当たりと入口の情報をゲームに渡す
    d = dict(info); d["lms"] = LMS; json.dump(d, open(os.path.splitext(OUT)[0] + ".json", "w"))
    for m in big.data.materials:
        for n in list(m.node_tree.nodes):
            if n.name == "BAKETARGET": m.node_tree.nodes.remove(n)
    # 確かめ用: 焼いた光 × 色 を光る材質にして描く（ゲームの見え方に近い）。書き出しの前に元に戻す
    if PREV:
        lmimg = bpy.data.images.load(LMP); lmimg.colorspace_settings.name = "sRGB"; keep = []
        for m in big.data.materials:
            nt = m.node_tree; b = nt.nodes.get("Principled BSDF"); out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
            em = nt.nodes.new("ShaderNodeEmission"); keep.append((m, b, out))
            if b.inputs["Emission Strength"].default_value > 0 and not nt.nodes.get("albedo"):
                em.inputs["Color"].default_value = b.inputs["Emission Color"].default_value[:]; em.inputs["Strength"].default_value = 1.0
            else:
                lm = nt.nodes.new("ShaderNodeTexImage"); lm.image = lmimg; uvn = nt.nodes.new("ShaderNodeUVMap"); uvn.uv_map = "LM"; nt.links.new(uvn.outputs["UV"], lm.inputs["Vector"])
                mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
                a = nt.nodes.get("albedo")
                if a: nt.links.new(a.outputs["Color"], mul.inputs[6])
                else: mul.inputs[6].default_value = b.inputs["Base Color"].default_value[:]
                nt.links.new(lm.outputs["Color"], mul.inputs[7]); nt.links.new(mul.outputs[2], em.inputs["Color"]); em.inputs["Strength"].default_value = LMS
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        sc.view_settings.view_transform = "Standard"
        cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 22
        sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.cycles.samples = 8
        for k, (pos, rot) in enumerate(cams):
            co.location = B(*pos); co.rotation_euler = (math.radians(rot[0]), 0, math.radians(rot[1])); sc.render.filepath = PREV.replace(".png", "_%d.png" % k); bpy.ops.render.render(write_still=True)
        for m, b, out in keep: m.node_tree.links.new(b.outputs["BSDF"], out.inputs["Surface"])
        bpy.data.objects.remove(co)

    for o in CASTERS: bpy.data.objects.remove(o)
    # ---------- 書き出し ----------
    for o in sc.objects: o.select_set(o.type == "MESH")
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="JPEG", export_jpeg_quality=88, export_apply=True, export_texcoords=True, export_yup=True, export_normals=os.environ.get("NONORM") != "1")
    print("glb bytes", os.path.getsize(OUT))

