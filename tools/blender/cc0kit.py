# 3d.freegameui.net の CC0 素材（okayama-sim の assets/freegame3d ブランチ）を、家の外観などの台本で使うための部品。
#   CC0DIR: そのブランチを展開した場所（models/ と materials/ がある所）。既定は /tmp/fg3d
#   surface(name, tsize, px): 外壁・瓦・土間の絵（basecolor に AO を掛け、px にして JPEG）を材質にする。tsize は絵 1 枚の大きさ（m）
#   kit(file, group, x, y, z, ry): 模型の 1 まとまり（例 "ACF" = 床置きの室外機）を置く。
#     x, z は背面（壁に付く面）の中央、y は底。ry=0 で正面が +z（道路側）を向く。絵は小さくして、法線などの絵は捨てる
#   fix_uv(): tsize を持つ材質の UV を、形ごとの rep に合わせて直す（書き出しの前に呼ぶ）
#   to_jpeg(): 透明の無い絵を JPEG にして、書き出しを小さくする（書き出しの前に呼ぶ）
import bpy, os, math
from mathutils import Vector, Matrix
from PIL import Image, ImageChops
import bake_lib as BL

CC0DIR = os.environ.get("CC0DIR", "/tmp/fg3d")
TEX = BL.TEX
USED = []   # 使った素材（SOURCES.md に書く）

def surface(name, tsize, px=512, tint=None, mname=None, rough=0.85, q=84, relief=0.0):
    key = mname or ("cc0_" + name)
    if key in BL.MATS: return BL.MATS[key]
    src = os.path.join(CC0DIR, "materials", name, name + "_basecolor.png"); im = Image.open(src).convert("RGB")
    a = os.path.join(CC0DIR, "materials", name, name + "_ao.png")
    if os.path.exists(a):
        ao = Image.open(a).convert("L").resize(im.size); im = ImageChops.multiply(im, Image.merge("RGB", (ao, ao, ao)))
    nm = os.path.join(CC0DIR, "materials", name, name + "_normal.png")
    if relief and os.path.exists(nm):   # 凹凸の絵から陰を作って色に掛ける（瓦の丸い山。光は上（棟の方）から）
        import numpy as np
        N = np.asarray(Image.open(nm).convert("RGB").resize(im.size), dtype=np.float32) / 127.5 - 1.0
        L = np.array([0.0, 0.55, 0.835]); L /= np.linalg.norm(L)
        d = np.clip((N * L).sum(2), 0, 1); sh = (1 - relief) + relief * d / max(1e-3, d.mean())
        A = np.asarray(im, dtype=np.float32) * sh[..., None]; im = Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
    im = im.resize((px, px), Image.LANCZOS)
    if tint:   # 色を少し寄せる（掛け算）
        r, g, b = [int(v * 255) for v in tint]; im = ImageChops.multiply(im, Image.new("RGB", im.size, (r, g, b)))
    p = os.path.join(TEX, key + ".jpg"); im.save(p, quality=q)
    m = BL.mat(key, (1, 1, 1), rough, img=p); m["tsize"] = float(tsize)
    if name not in USED: USED.append(name)
    return m

_tmpl = {}
def _load(fname):
    if fname in _tmpl: return _tmpl[fname]
    path = os.path.join(CC0DIR, "models", fname, fname + ".glb")
    before = set(bpy.data.objects); bimg = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before]
    for im in bpy.data.images:
        if im not in bimg: im.use_fake_user = True   # 絵を消されないように（小さくする時に読む）
    for o in objs:   # 見本はシーンから外す（置く時に写しを作る）
        for c in list(o.users_collection): c.objects.unlink(o)
    if fname not in USED: USED.append(fname)
    _tmpl[fname] = objs; return objs

_mats = {}
def _simple(m, maxtex):
    # 材質を「色の絵 1 枚（小さく）＋粗さ・金属の値」にする。透明の絵は PNG のまま
    if (m.name, maxtex) in _mats: return _mats[(m.name, maxtex)]
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    keep = None
    if b and b.inputs["Base Color"].is_linked:
        n = b.inputs["Base Color"].links[0].from_node
        while n and n.type != "TEX_IMAGE" and n.inputs and any(i.is_linked for i in n.inputs):
            n = next(i.links[0].from_node for i in n.inputs if i.is_linked)
        if n and n.type == "TEX_IMAGE" and n.image: keep = n
    alpha = False
    if keep and b and b.inputs["Alpha"].is_linked:   # 絵に本当に透明な所がある時だけ切り抜き（葉）
        import numpy as np
        a = np.array(keep.image.pixels[:], dtype=np.float32)
        alpha = keep.image.channels == 4 and float(a[3::4].min()) < 0.9
    if b and b.inputs["Alpha"].is_linked and not alpha:
        for l in list(b.inputs["Alpha"].links): nt.links.remove(l)
    if b and "RoofPanel" in m.name: b.inputs["Alpha"].default_value = 0.45   # カーポートの屋根は半透明のポリカ板
    rough = b.inputs["Roughness"].default_value if b else 0.6; metal = b.inputs["Metallic"].default_value if b else 0.0
    if b:
        for i in ("Roughness", "Metallic", "Normal"):
            for l in list(b.inputs[i].links): nt.links.remove(l)
        b.inputs["Roughness"].default_value = max(0.35, min(0.9, rough if rough > 0.01 else 0.6)); b.inputs["Metallic"].default_value = min(0.4, metal)
        if any(k in m.name.lower() for k in ("leaf", "pot", "soil", "planter", "gatepost")): b.inputs["Roughness"].default_value = 0.85   # 素焼きの鉢・葉・門柱は照り返さない
    for n in list(nt.nodes):
        if n.type in ("TEX_IMAGE", "NORMAL_MAP", "SEPARATE_COLOR", "SEPRGB") and (keep is None or n.name != keep.name): nt.nodes.remove(n)
    if keep:
        img = keep.image; w, h = img.size; s = min(1.0, maxtex / max(w, h))
        ext = ".png" if alpha else ".jpg"; import hashlib
        p = os.path.join(TEX, "k_" + hashlib.sha1(img.name.encode()).hexdigest()[:12] + "_%d" % maxtex + ext)   # 名前が長くても重ならないように
        if True:   # 毎回作り直す（素材を差し替えた時に古い絵を使わないように）
            import numpy as np
            px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, img.channels)[::-1]
            if img.channels == 3: px = np.concatenate([px, np.ones((h, w, 1), np.float32)], 2)
            im = Image.fromarray((np.clip(px, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
            if alpha:   # 透明な所の色を葉の平均の色にする（縮めた時に縁が黒くならないように）
                A = np.array(im).astype(np.float32); m0 = A[..., 3] > 128
                if m0.any(): A[~m0, :3] = A[m0, :3].mean(0)
                im = Image.fromarray(A.astype(np.uint8), "RGBA")
            im = im.convert("RGBA" if alpha else "RGB").resize((max(4, int(w * s)), max(4, int(h * s))), Image.LANCZOS)
            im.save(p, quality=84) if not alpha else im.save(p, optimize=True)
        keep.image = bpy.data.images.load(p, check_existing=True); keep.name = "albedo"
        if alpha and b:   # 葉: 半透明でなく、くっきり切り抜く
            for l in list(b.inputs["Alpha"].links): nt.links.remove(l)
            r = nt.nodes.new("ShaderNodeMath"); r.operation = "ROUND"; nt.links.new(keep.outputs["Alpha"], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Alpha"])
    m["bake"] = True; m["alpha_mask"] = alpha
    _mats[(m.name, maxtex)] = m; return m

def _rot_y(ry): return Matrix.Rotation(ry, 4, "Z")

_dec = {}
def _decimated(o, ratio):
    # 見本の形を一度だけ減らす（角の丸みの細かい面を減らす）。同じ見本の写しは、この減らした形を使う
    key = (o.name, ratio)
    if key in _dec: return _dec[key]
    me = o.data.copy(); t = sum(len(p.vertices) - 2 for p in me.polygons)
    if ratio < 1 and t > 60:
        tmp = bpy.data.objects.new("_dec", me); bpy.context.collection.objects.link(tmp)
        md = tmp.modifiers.new("d", "DECIMATE"); md.ratio = ratio; md.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = tmp
        for o2 in bpy.context.scene.objects: o2.select_set(o2 == tmp)
        bpy.ops.object.modifier_apply(modifier="d"); bpy.context.collection.objects.unlink(tmp)
    _dec[key] = me; return me

NOSHADOW = []   # 陰を焼く時に外す物（半透明の屋根）
PROPS = []   # 小物（陰の絵を持たない。書き出す前に 1 つにまとめる。建物には陰を落とす）
FRONT = []   # 駐車場の側の物（敷地が狭い時にゲームが隠す。名前を FRONT で始める）
def kit(fname, group, x, y, z, ry=0.0, drop=(), maxtex=256, colparts=(), only=None, scale=1.0, col=None, ratio=0.45, loose=(), front=False):
    base = lambda o: o.name.split(".")[0]
    objs = [o for o in _load(fname) if o.type == "MESH" and o.name.split("_")[0] in (group if isinstance(group, tuple) else (group,)) and not any(base(o).endswith(d) for d in drop) and (only is None or any(base(o).endswith(k) for k in only))]
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box: w = o.matrix_world @ Vector(c); mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    anchor = Vector(((mn.x + mx.x) / 2, mx.y, mn.z))   # 背面の中央の底（Blender では背面が +y）
    M = Matrix.Translation(Vector(BL.B(x, y, z))) @ _rot_y(ry) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-anchor)
    out = []
    for o in objs:
        n = o.copy(); n.data = _decimated(o, ratio).copy(); n.parent = None; n.matrix_world = M @ o.matrix_world
        bpy.context.collection.objects.link(n)
        me = n.data
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
        if len(me.uv_layers) == 0: me.uv_layers.new(name="UVMap")
        me.uv_layers[0].name = "UVMap"
        for i, m in enumerate(me.materials):
            if m: me.materials[i] = _simple(m, maxtex)
        bpy.context.view_layer.objects.active = n
        for o2 in bpy.context.scene.objects: o2.select_set(o2 == n)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); n.select_set(False)
        n["rep"] = 1.0; out.append(n)
        if any(n.name.split(".")[0].endswith(k) for k in loose): BL.LOOSE.append(n); NOSHADOW.append(n); n.name = ("FRONT_" if front else "") + n.name
        elif front: FRONT.append(n)
        else: PROPS.append(n)
        if any(n.name.split(".")[0].endswith(k) for k in colparts):   # 柱などの当たり（離れた部分ごと）
            for part in _islands(n): (col or BL.COL.append)(part)
    return out

def _islands(o, pad=0.05):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen = set(); res = []
    for v in bm.verts:
        if v.index in seen: continue
        st = [v]; seen.add(v.index); xs, zs = [], []
        while st:
            a = st.pop(); w = o.matrix_world @ a.co; xs.append(w.x); zs.append(-w.y)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen: seen.add(b.index); st.append(b)
        res.append([round(min(xs) - pad, 2), round(max(xs) + pad, 2), round(min(zs) - pad, 2), round(max(zs) + pad, 2)])
    bm.free()
    # 重なる・接する箱はまとめる（柱 1 本 = 1 つの当たり）
    changed = True
    while changed:
        changed = False
        for i in range(len(res)):
            for j in range(i + 1, len(res)):
                a, b = res[i], res[j]
                if a[0] <= b[1] + 0.02 and b[0] <= a[1] + 0.02 and a[2] <= b[3] + 0.02 and b[2] <= a[3] + 0.02:
                    res[i] = [min(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), max(a[3], b[3])]; del res[j]; changed = True; break
            if changed: break
    return res

def join_props():
    # 小物を 1 つの形にまとめる（描く回数を減らす）。陰の絵（LM）は付けず、建物の陰の絵を細かいまま使う
    out = []
    for lst, nm in ((PROPS, "PROPS"), (FRONT, "FRONT_props")):
        objs = [o for o in lst if o.name in bpy.data.objects]
        if not objs: continue
        for o in bpy.context.scene.objects: o.select_set(o in objs)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = nm
        BL.LOOSE.append(o); out.append(o)
        if nm.startswith("FRONT"): NOSHADOW.append(o)   # 敷地が狭い時に隠すので、建物の陰の絵には陰を残さない
    return out

def fix_uv():
    for o in BL.BAKE + BL.LOOSE:
        if o.type != "MESH" or not o.data.uv_layers: continue
        ts = [m.get("tsize") for m in o.data.materials if m]
        if not ts or not ts[0]: continue
        k = float(o.get("rep", 1.0)) / ts[0]
        if abs(k - 1) < 1e-4: continue
        for d in o.data.uv_layers["UVMap"].data: d.uv = (d.uv[0] * k, d.uv[1] * k)

def to_jpeg():
    # 台本の絵（PNG）を JPEG にする。葉など透明のある絵は PNG のまま
    alpha = set()
    for m in bpy.data.materials:
        if m.get("alpha_mask") and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image: alpha.add(n.image.name)
    for img in list(bpy.data.images):
        fp = bpy.path.abspath(img.filepath or "")
        if img.name in alpha or not fp.lower().endswith(".png") or not os.path.exists(fp): continue
        j = fp[:-4] + ".jpg"; Image.open(fp).convert("RGB").save(j, quality=86); img.filepath = j; img.reload()
