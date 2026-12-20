# v282: イオンモール岡山（試し）1 階の食品売り場（イオンスタイル）。
# もとの形は、ユーザーが ChatGPT で作って渡してくれた食品売り場の単体モデル
#   okayama-commercial-v5-food-market-02-standalone.zip の models/modules/aeon_food_market_standalone.glb
#   （同梱の LICENSE.txt: 使用・改変・ゲームへの組み込み・再配布を許可、クレジット表記不要。出所は data/life/SOURCES.md）
# これを Blender で読み、Web で動くように軽くして（三角形 133 万 → 約 19 万、絵は 1024 px まで）、
# モールの通路とつなぐ前の壁と通路の一部を足し、床・壁・天井・棚に光と影を焼き込む。
# 使い方: python3 tools/blender/foodmkt.py 元の.glb OUT.glb [確かめ用.png] [samples] [lmres]
# 座標: Blender の (x, y, z) = ゲームの (x, -z, y)。売り場の口（モールの通路側）は y = 0、奥が y = 25。
import bpy, math, os, sys, json, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont

args = [a for a in sys.argv[1:] if not a.startswith("-")]
SRC, OUT = args[0], args[1]
PREV = args[2] if len(args) > 2 and args[2] != "-" else None
SAMPLES = int(args[3]) if len(args) > 3 else 96
LMRES = int(args[4]) if len(args) > 4 else 2048
TEX = "/tmp/bl/fm"; os.makedirs(TEX, exist_ok=True)
FONT = "/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf"
LMS, GK = 2.0, 0.6

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.03
M = bpy.data.materials

# ---------- 1. 軽くする（材質ごとに 1 つの形になっているので、形ごとに三角形の数の目標を決める） ----------
TGT = { "gamber":13000, "gwhite":26000, "gpack":16000, "gclear":8000, "gcharcoal":12000, "gmetal":10000, "ggrape":7000, "gbottle":6000,
        "gleaf":10000, "gcarrot":6000, "gsalmon":4000, "glemon":4000, "paper":4000, "gpotato":4000, "gpeach":4000, "gstem":2500, "gapple":4000,
        "gfat":3000, "grice":3000, "gmeat":3000 }
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def only(o):
    for s in sc.objects: s.select_set(s == o)
    bpy.context.view_layer.objects.active = o
import bmesh
for o in list(sc.objects):
    if o.type != "MESH": continue
    # 読み込んだ形は面ごとに頂点が分かれているので、先に同じ位置の頂点をつなぐ（つながっていないと、減らす時に穴があく）
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004); bm.to_mesh(o.data); bm.free()
    k = o.name.split(".")[0]
    # 棚の奥の列の品物（手前の列に隠れて見えない）を消す。小さな塊だけを対象にする
    if k in ("gamber", "gclear", "gbottle", "gwhite", "gpack", "paper", "gmetal", "gcharcoal"):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); seen = set(); kill = []
        for f in bm.faces:
            if f.index in seen: continue
            comp = []; st = [f]; seen.add(f.index)
            while st:
                g = st.pop(); comp.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen: seen.add(h.index); st.append(h)
            vs = { v for g in comp for v in g.verts }; xs = [v.co.x for v in vs]; ys = [v.co.y for v in vs]; zs = [v.co.z for v in vs]
            if max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)) > 0.45: continue
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            back = any(abs(cx - a) < 0.215 and abs(cy - b) < 2.25 for a in (-8, -2.7, 2.7, 8.1, 13.5, 19, 24.5, 30) for b in (10, 16)) or \
                   any(abs(cx - a) < 3.9 and 23.93 < cy < 24.35 for a in (12, 21, 30))
            if back: kill += comp
        t0 = len(bm.faces); bmesh.ops.delete(bm, geom=list(set(kill)), context="FACES"); bm.to_mesh(o.data); bm.free(); print("hide", k, t0, "->", len(o.data.polygons))
    # 下を向いた小さな面（品物の底など。置いてあるので見えない）を消す
    if k not in ("limestone", "ceiling", "graywhite", "oak", "charcoal", "signs", "display", "gled", "gsign", "gfilm"):
        bm = bmesh.new(); bm.from_mesh(o.data); dn = [f for f in bm.faces if f.normal.z < -0.95 and f.calc_area() < 0.05]
        bmesh.ops.delete(bm, geom=dn, context="FACES"); bm.to_mesh(o.data); bm.free()
    t = tris(o)
    if k in TGT and t > TGT[k]:
        only(o)
        # 箱（12 面まで。ラベルは 26 面まで）は減らさない（減らすと三角のかけらになる）。いったん別の形に分けて、減らした後でまたまとめる
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); seen = set(); keepf = set()
        for f in bm.faces:
            if f.index in seen: continue
            comp = []; st = [f]; seen.add(f.index)
            while st:
                g = st.pop(); comp.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen: seen.add(h.index); st.append(h)
            if sum(len(g.verts) - 2 for g in comp) <= (26 if k == "gpack" else 12): keepf |= { g.index for g in comp }
        nbox = len(keepf); keepo = None
        if keepf:
            keepo = o.copy(); keepo.data = o.data.copy(); sc.collection.objects.link(keepo)
            bm2 = bmesh.new(); bm2.from_mesh(keepo.data); bm2.faces.ensure_lookup_table(); bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if f.index not in keepf], context="FACES"); bm2.to_mesh(keepo.data); bm2.free()
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index in keepf], context="FACES"); bm.to_mesh(o.data)
        bm.free(); only(o)
        TK = max(500, TGT[k] - (tris(keepo) if keepo else 0))
        for it in range(5):   # 筒の形（びん）は 1 回では目標まで減らないので、何回か繰り返す
            t2 = tris(o)
            if t2 <= TK * 1.1 or t2 == 0: break
            md = o.modifiers.new("dec", "DECIMATE"); md.ratio = max(0.05, TK / t2); md.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier="dec")
        if keepo:
            for q in sc.objects: q.select_set(q in (o, keepo))
            bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
        print("dec", k, t, "->", tris(o), "box faces kept", nbox)
print("tris after", sum(tris(o) for o in sc.objects if o.type == "MESH"))

# 絵: 1024 px まで（床・天井・木などは 512）。石の凹凸と粗さの絵は使わない（光は焼くので）
for im in bpy.data.images:
    w, h = im.size; cap = 1024 if im.name in ("grocery_atlas", "grocery_prices", "grocery_signs", "signs", "polished_limestone") else 512
    if max(w, h) > cap: im.scale(int(w * cap / max(w, h)), int(h * cap / max(w, h)))
# 床の石の絵は、タイルごとの淡い色むらが光で強く出るので、色を 8 割抜く
im = bpy.data.images.get("polished_limestone")
if im:
    a = np.array(im.pixels[:], dtype=np.float32).reshape(-1, 4); y = a[:, :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    a[:, :3] = a[:, :3] * 0.2 + y[:, None] * 0.8; im.pixels.foreach_set(a.reshape(-1)); im.update()
for m in M:
    if not m.use_nodes: continue
    for n in list(m.node_tree.nodes):
        if n.type == "TEX_IMAGE" and n.image and ("normal" in n.image.name or "roughness" in n.image.name): m.node_tree.nodes.remove(n)
        elif n.type == "NORMAL_MAP": m.node_tree.nodes.remove(n)

# ---------- 2. 足す物: モールの通路側の壁（口を 1 つ開ける）・通路の一部・日用品の棚 ----------
def mesh(name, verts, faces, mat, uvs=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices):
            v = verts[vi]; n = p.normal
            uv.data[li].uv = (v[0] / 2.0, v[2] / 2.0) if abs(n.y) > 0.5 else ((v[1] / 2.0, v[2] / 2.0) if abs(n.x) > 0.5 else (v[0] / 2.0, v[1] / 2.0))
    if uvs:
        for p, q in zip(me.polygons, uvs):
            for li, t in zip(p.loop_indices, q): uv.data[li].uv = t
    me.materials.append(mat); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def cube(name, x0, x1, y0, y1, z0, z1, mat):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    return mesh(name, v, f, mat)
def plainmat(name, col, rough=0.7, img=None, emit=0.0):
    m = M.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    if img:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img); nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if emit: nt.links.new(t.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = emit
    return m
def font(px): return ImageFont.truetype(FONT, px)
def sign_img(key, w, h, lines, bg, fg):
    im = Image.new("RGB", (w, h), bg); d = ImageDraw.Draw(im)
    for (txt, px, cy) in lines:
        f = font(px); tw = d.textlength(txt, font=f)
        while tw > w * 0.92 and px > 10: px -= 2; f = font(px); tw = d.textlength(txt, font=f)
        d.text(((w - tw) / 2, cy - px / 2), txt, font=f, fill=fg)
    p = os.path.join(TEX, key + ".png"); im.save(p); return p

WALL, FLOOR, CEIL = M["graywhite"], M["limestone"], M["ceiling"]
X0, X1, H = -35.5, 35.5, 5.1
EA, EB = -6.0, 2.0          # 口（モールの通路へ）の左右の端
DEPTH = 7.0                  # 通路の一部の奥行き
cube("front_l", X0, EA, -0.18, -0.06, 0, H, WALL); cube("front_r", EB, X1, -0.18, -0.06, 0, H, WALL); cube("front_top", EA, EB, -0.18, -0.06, 3.4, H, WALL)
mallFloor = plainmat("mallfloor", (0.80, 0.78, 0.74), 0.4)
cube("cor_floor", EA, EB, -DEPTH, -0.06, -0.05, 0.08, mallFloor); cube("cor_ceil", EA, EB, -DEPTH, -0.06, H, H + 0.1, CEIL)
cube("cor_wl", EA - 0.12, EA, -DEPTH, -0.06, 0, H, WALL); cube("cor_wr", EB, EB + 0.12, -DEPTH, -0.06, 0, H, WALL)
endImg = sign_img("cor_end", 1024, 640, [("← 専門店街（1 階）", 84, 250), ("エスカレーター・4F フードコート", 54, 380), ("イオンモール岡山（試し）", 40, 500)], (58, 66, 80), (255, 255, 255))
endM = plainmat("cor_endsign", (1, 1, 1), 0.6, endImg, emit=0.6)
mesh("cor_end", [(EA, -DEPTH + 0.02, 0.9), (EB, -DEPTH + 0.02, 0.9), (EB, -DEPTH + 0.02, 4.0), (EA, -DEPTH + 0.02, 4.0)], [(0, 1, 2, 3)], endM, [[(0, 0), (1, 0), (1, 1), (0, 1)]])
cube("cor_endwall", EA, EB, -DEPTH - 0.12, -DEPTH, 0, H, WALL)
# 日用品の棚（レジの右の壁ぞい）
GW = M["gwhite"]; cube("goods_body", 34.7, 35.38, 2.2, 6.8, 0.0, 1.9, GW)
for j in range(4): cube("goods_sh%d" % j, 34.2, 35.38, 2.25, 6.75, 0.25 + j * 0.45, 0.29 + j * 0.45, M["gmetal"])
gImg = sign_img("goods", 1024, 256, [("日用品", 120, 92), ("トイレットペーパー・洗剤・ゴミ袋", 48, 200)], (245, 245, 240), (40, 40, 40))
gM = plainmat("goods_sign", (1, 1, 1), 0.6, gImg)
mesh("goods_signp", [(34.68, 6.7, 2.0), (34.68, 2.3, 2.0), (34.68, 2.3, 2.9), (34.68, 6.7, 2.9)], [(0, 1, 2, 3)], gM, [[(0, 0), (1, 0), (1, 1), (0, 1)]])
import random; rr = random.Random(5)
for j in range(4):
    for k in range(11):
        c = [(0.95, 0.95, 0.93), (0.35, 0.55, 0.85), (0.85, 0.4, 0.35), (0.4, 0.7, 0.45), (0.9, 0.85, 0.5)][rr.randrange(5)]
        mm = M.get("goods_c%d" % (int(c[0] * 10) * 100 + int(c[1] * 10) * 10 + int(c[2] * 10))) or plainmat("goods_c%d" % (int(c[0] * 10) * 100 + int(c[1] * 10) * 10 + int(c[2] * 10)), c, 0.6)
        h = 0.2 + rr.random() * 0.15; y0 = 2.3 + k * 0.4
        cube("goods_%d_%d" % (j, k), 34.35, 34.75, y0, y0 + 0.34, 0.29 + j * 0.45, 0.29 + j * 0.45 + h, mm)

# ---------- 3. 光（天井の線の照明の位置に面の光） ----------
LIGHTS = []
def area(x, y, z, sx, sy, e):
    L = bpy.data.lights.new("a", "AREA"); L.shape = "RECTANGLE"; L.size, L.size_y = sx, sy; L.energy = e
    o = bpy.data.objects.new("a", L); o.location = (x, y, z); sc.collection.objects.link(o); LIGHTS.append(o)
for a in range(-33, 34, 4):
    for b in range(2, 24, 4): area(a, b, 4.5, 3.1, 0.3, float(os.environ.get("FM_E", "70")))
for b in (-1.5, -4.5): area((EA + EB) / 2, b, H - 0.1, 2.0, 0.6, 70)

# ---------- 4. 焼き込み: 床・壁・天井・棚・台・レジ（材質ごとの形をまとめて 1 つに）。品物（ラベル・果物・びん）は焼かない ----------
ARCH = { "limestone", "graywhite", "oak", "charcoal", "ceiling", "gcharcoal", "gwhite", "gmetal", "gcrate", "gblacktray", "mallfloor" }
bake = [o for o in sc.objects if o.type == "MESH" and o.material_slots and o.material_slots[0].material and (o.material_slots[0].material.name in ARCH or o.name.startswith(("goods_body", "goods_sh", "cor_w", "cor_endwall", "front")))]
for o in sc.objects: o.select_set(o in bake)
bpy.context.view_layer.objects.active = bake[0]; bpy.ops.object.join(); big = bpy.context.object; big.name = "BAKED"
print("baked tris", tris(big))
uvn = big.data.uv_layers[0].name
lm = big.data.uv_layers.new(name="LM"); big.data.uv_layers.active = lm
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
t = time.time(); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002, scale_to_bounds=True); print("unwrap s", round(time.time() - t, 1))
bpy.ops.object.mode_set(mode="OBJECT")
luv = np.zeros(len(big.data.loops) * 2, dtype=np.float32); big.data.uv_layers["LM"].uv.foreach_get("vector", luv); luv = luv.reshape(-1, 2)
print("LM uv range", luv.min(0), luv.max(0), "unique", len(np.unique(np.round(luv * 4096).astype(np.int32), axis=0)), "loops", len(luv))
big.data.uv_layers.active = big.data.uv_layers[uvn]; big.data.uv_layers[uvn].active_render = True
img = bpy.data.images.new("fm_lm", LMRES, LMRES, float_buffer=True)
saved = []
for m in big.data.materials:
    nt = m.node_tree; n = nt.nodes.new("ShaderNodeTexImage"); n.image = img; n.name = "BAKETARGET"; nt.nodes.active = n
    u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "LM"; nt.links.new(u.outputs["UV"], n.inputs["Vector"])
    bs = nt.nodes["Principled BSDF"]; lk = [l for l in nt.links if l.to_socket == bs.inputs["Base Color"]]
    saved.append((m, [(l.from_socket, l.to_socket) for l in lk], bs.inputs["Base Color"].default_value[:], bs.inputs["Roughness"].default_value, bs.inputs["Metallic"].default_value))
    for l in lk: nt.links.remove(l)
    bs.inputs["Base Color"].default_value = (GK, GK, GK, 1); bs.inputs["Roughness"].default_value = 1.0; bs.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bs.inputs: bs.inputs["Specular IOR Level"].default_value = 0.0
only(big); sc.render.bake.margin = 3
t = time.time(); bpy.ops.object.bake(type="COMBINED", uv_layer="LM"); print("bake s", round(time.time() - t, 1))
for m, lk, col, ro, me in saved:
    bs = m.node_tree.nodes["Principled BSDF"]; bs.inputs["Base Color"].default_value = col; bs.inputs["Roughness"].default_value = ro; bs.inputs["Metallic"].default_value = me
    for fs, ts in lk: m.node_tree.links.new(fs, ts)
    for n in list(m.node_tree.nodes):
        if n.name == "BAKETARGET": m.node_tree.nodes.remove(n)
px = np.array(img.pixels[:], dtype=np.float32).reshape(LMRES, LMRES, 4)[::-1, :, :3] / GK / LMS
print("lm mean (0-1 of LMS)", float(px[px.sum(axis=2) > 0.003].mean()))
px = np.repeat((px @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[..., None], 3, axis=2)   # 明るさだけにする（少ない試行での色のちらつきを消す）
px = np.clip(px, 0, 1); srgb = np.where(px <= 0.0031308, px * 12.92, 1.055 * np.power(px, 1 / 2.4) - 0.055)
LMP = os.path.splitext(OUT)[0] + "_lm.jpg"; Image.fromarray((srgb * 255 + 0.5).astype(np.uint8)).save(LMP, quality=80); print("lm bytes", os.path.getsize(LMP))
for o in LIGHTS: bpy.data.objects.remove(o)

# ---------- 5. ゲームに渡す情報（当たり・品物の棚・レジ・人の歩く線）。ゲームの座標（x, z = -y） ----------
col = []
for a in (-30, -24.5, -19, -13.5):
    for b in (5.3, 10.4): col.append([a - 1.95, a + 1.95, -(b + 0.75), -(b - 0.75)])
for a in (-8, -2.7, 2.7, 8.1, 13.5, 19, 24.5, 30):
    for b in (10, 16): col.append([a - 0.5, a + 0.5, -(b + 2.25), -(b - 2.25)])
for a in (-30, -23, -16, -9, -2, 5): col.append([a - 3.1, a + 3.1, -25.0, -20.75])
for a in (12, 21, 30): col.append([a - 3.9, a + 3.9, -25.0, -23.45])
for j in range(6): x = 9 + j * 3.7; col.append([x - 0.36, x + 0.36, -5.6, -3.4])
col.append([-33.4, -31.4, -2.65, -1.35]); col.append([34.15, 35.4, -6.85, -2.15])
acts = [{ "k":"go", "to":"mall1", "lab":"モールの通路（専門店街）へ戻る", "x":(EA + EB) / 2, "z":-0.7, "r":2.4 }]
def shelf(cat, lab, x, z, r): acts.append({ "k":"shelf", "cat":cat, "lab":lab, "x":x, "z":z, "r":r })
for b in (5.3, 10.4):
    for a in (-30, -24.5): shelf("veg", "青果（野菜・果物）を見る", a, -b, 2.4)
    for a in (-19, -13.5): shelf("fruit", "カットフルーツ・果物を見る", a, -b, 2.4)
for b in (10, 16):
    for a in (-8, -2.7): shelf("snack", "お菓子を見る", a, -b, 2.6)
    for a in (2.7, 8.1): shelf("drink", "飲み物を見る", a, -b, 2.6)
    for a in (13.5, 19): shelf("pantry", "加工食品（パン・麺・お米）を見る", a, -b, 2.6)
    shelf("coffee", "コーヒー・輸入食品を見る", 24.5, -b, 2.6)
    acts.append({ "k":"info", "lab":"岡山の地酒の棚（見るだけ）", "msg":"岡山の地酒の棚です。このシミュレーターでは、お酒は見るだけにしています。", "x":30, "z":-b, "r":2.6 })
for a in (-30, -23): shelf("fish", "鮮魚（お魚）を見る", a, -20.2, 3.3)
for a in (-16, -9): shelf("meat", "精肉（お肉）を見る", a, -20.2, 3.3)
for a in (-2, 5): shelf("deli", "惣菜・お弁当を見る", a, -20.2, 3.3)
for a in (12, 21): shelf("frozen", "冷凍食品を見る", a, -22.9, 4.0)
shelf("daily", "乳製品・卵・豆腐を見る", 30, -22.9, 4.0)
shelf("goods", "日用品（トイレットペーパー・洗剤など）を見る", 33.6, -4.5, 2.2)
for j in range(6): acts.append({ "k":"register", "lab":"レジでお会計", "x":9 + j * 3.7 - 0.95, "z":-4.5, "r":1.4 })
lanes = [[-30, -3.0, 7.5, -3.0], [7.5, -3.0, 7.5, -7.0],   # 入口の前（始まる位置 z = -1.5）を人が横切らないように 1.5 m 奥を通す
          [-33, -19.4, 33, -19.4], [-11, -13.0, 33, -13.0], [-33, -7.85, -11.5, -7.85]]
for x in (-5.35, 0, 5.4, 10.8, 16.25, 21.75, 27.25): lanes.append([x, -7.0, x, -19.0])
info = { "b":[-35.1, 35.1, -24.9, -0.25], "col":col, "start":[(EA + EB) / 2, -1.5, 0], "out":[(EA + EB) / 2, -0.7], "acts":acts, "lanes":lanes, "nWalk":16,
         "outLab":"モールの外へ出る", "lms":LMS, "nolm":float(os.environ.get("FM_NOLM", "0.82")) }
json.dump(info, open(os.path.splitext(OUT)[0] + ".json", "w"), ensure_ascii=False)

# ---------- 6. 確かめ用の絵（焼いた光 × 色。品物は色そのまま × nolm） ----------
if PREV:
    lmimg = bpy.data.images.load(LMP); keep = []
    for o in sc.objects:
        if o.type != "MESH": continue
        for s in o.material_slots:
            m = s.material
            if not m or m in [k[0] for k in keep]: continue
            nt = m.node_tree; b = nt.nodes.get("Principled BSDF"); out = [n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"][0]
            if not b: continue
            em = nt.nodes.new("ShaderNodeEmission"); keep.append((m, b, out)); lnk = [l for l in nt.links if l.to_socket == b.inputs["Base Color"]]
            mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1.0
            if lnk: nt.links.new(lnk[0].from_socket, mul.inputs[6])
            else: mul.inputs[6].default_value = b.inputs["Base Color"].default_value[:]
            if o == big:
                t2 = nt.nodes.new("ShaderNodeTexImage"); t2.image = lmimg; u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "LM"; nt.links.new(u.outputs["UV"], t2.inputs["Vector"]); nt.links.new(t2.outputs["Color"], mul.inputs[7]); em.inputs["Strength"].default_value = LMS
            else:
                mul.inputs[7].default_value = (1, 1, 1, 1); em.inputs["Strength"].default_value = info["nolm"] * (3.0 if b.inputs["Emission Strength"].default_value > 0 else 1.0)
            nt.links.new(mul.outputs[2], em.inputs["Color"]); nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    sc.view_settings.view_transform = "Standard"; sc.cycles.samples = 8
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 20
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    for k, (loc, rot) in enumerate([((-2, -1.5, 1.6), (88, 0, 0)), ((-12, 6, 1.6), (88, 0, -20)), ((-25, 3, 1.6), (85, 0, 25)), ((3, 18.5, 1.6), (86, 0, 200)), ((20, 1.0, 1.6), (86, 0, 10))]):
        co.location = loc; co.rotation_euler = [math.radians(r) for r in rot]; sc.render.filepath = PREV.replace(".png", "_%d.png" % k); bpy.ops.render.render(write_still=True)
    for m, b, out in keep: m.node_tree.links.new(b.outputs["BSDF"], out.inputs["Surface"])
    bpy.data.objects.remove(co)

# 絵を使わない材質の形からは UV を消す（ファイルを小さくする）
for o in sc.objects:
    if o.type != "MESH" or o == big: continue
    m = o.material_slots[0].material if o.material_slots else None
    if m and not any(n.type == "TEX_IMAGE" for n in m.node_tree.nodes):
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
# ---------- 7. 書き出し（法線は書かない: 光は焼いてあり、ゲームは光を受けない材質で描く） ----------
for o in sc.objects: o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="JPEG", export_jpeg_quality=85, export_apply=True,
                          export_texcoords=True, export_normals=False, export_yup=True, export_materials="EXPORT")
print("glb bytes", os.path.getsize(OUT))
