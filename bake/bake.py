# 地下の光を焼く。python bake.py int|sky|prev  （bake.npz は gen.py が書いた物）
import bpy, sys, time, math, json, os
import numpy as np
mode = sys.argv[1]; D = np.load("bake/bake.npz"); meta = json.load(open("bake/chika.json")); os.makedirs("out", exist_ok=True); T0 = time.time(); P = lambda *a: print(round(time.time() - T0, 1), *a, flush=True)
v, uv, col, em, zn = D["v"], D["uv"], D["col"], D["em"], D["zn"]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
sc.world = bpy.data.worlds.new("w"); sc.world.use_nodes = True; bgn = sc.world.node_tree.nodes["Background"]; bgn.inputs[0].default_value = (1, 1, 1, 1); bgn.inputs[1].default_value = 1.0 if mode == "sky" else (.8 if mode == "prev" else 0.0)
def mat(name, img=None, emis=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new("ShaderNodeOutputMaterial"); a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = "col"
    if emis:
        e = nt.nodes.new("ShaderNodeEmission"); s = nt.nodes.new("ShaderNodeAttribute"); s.attribute_name = "ems"; nt.links.new(a.outputs["Color"], e.inputs[0]); nt.links.new(s.outputs["Fac"], e.inputs[1]); sh = e
    else: d = nt.nodes.new("ShaderNodeBsdfDiffuse"); nt.links.new(a.outputs["Color"], d.inputs[0]); sh = d
    nt.links.new(sh.outputs[0], o.inputs["Surface"])
    if img is not None: t = nt.nodes.new("ShaderNodeTexImage"); t.image = img; t.interpolation = "Closest"; nt.nodes.active = t
    return m
def obj(name, idx, m, withuv):
    n = len(idx); V = v[idx].reshape(-1, 3); V = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); me = bpy.data.meshes.new(name); me.vertices.add(n * 4); me.vertices.foreach_set("co", V.ravel()); me.loops.add(n * 4); me.loops.foreach_set("vertex_index", np.arange(n * 4, dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n * 4, 4, dtype=np.int32)); me.polygons.foreach_set("loop_total", np.full(n, 4, np.int32))
    if withuv: u = me.uv_layers.new(name="LM"); U = uv[idx].reshape(-1, 2); u.data.foreach_set("uv", U.astype(np.float32).ravel())
    me.update(calc_edges=True); c = me.attributes.new("col", "FLOAT_COLOR", "FACE"); c.data.foreach_set("color", np.concatenate([col[idx], np.ones((n, 1), np.float32)], 1).ravel()); e = me.attributes.new("ems", "FLOAT", "FACE"); e.data.foreach_set("value", em[idx] if mode != "sky" else np.zeros(n, np.float32)); me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
imgs = {}; T = {}
for z, k in ((0, "B"), (1, "A")):
    W, H = meta["lm"][k]; im = bpy.data.images.new("lm" + k, W, H, float_buffer=True, alpha=True); im.pixels.foreach_set(np.zeros(W * H * 4, np.float32)); imgs[k] = im; T[k] = obj("T" + k, np.where(zn == z)[0], mat("m" + k, im), True)
obj("X", np.where(zn == 2)[0], mat("mX"), False); E_ = obj("E", np.where(zn >= 10)[0], mat("mE", None, True), False); P("built")
sc.cycles.max_bounces = 7; sc.cycles.diffuse_bounces = 6; sc.cycles.use_light_tree = True; sc.cycles.sample_clamp_indirect = 6
if mode == "prev":
    CAMS = json.load(open("bake/cams.json")); cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co; cam.lens_unit = "FOV"; cam.angle = math.radians(88); cam.clip_start = .05; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.cycles.samples = 40; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"; sc.view_settings.exposure = .8; sc.render.image_settings.file_format = "JPEG"
    from mathutils import Vector
    for n, a, b in CAMS:
        p = Vector((a[0], -a[2], a[1])); q = Vector((b[0], -b[2], b[1])); co.location = p; co.rotation_euler = (q - p).to_track_quat("-Z", "Y").to_euler(); sc.render.filepath = os.path.abspath("out/prev_%s.jpg" % n); bpy.ops.render.render(write_still=True); P(n)
    sys.exit()
bk = sc.render.bake; bk.margin = 2; bk.margin_type = "EXTEND"; bk.use_pass_direct = True; bk.use_pass_indirect = True; bk.use_pass_color = False
for k in (("A",) if mode == "sky" else ("A", "B")):
    sc.cycles.samples = int(os.environ.get("SPP", "160")) * (2 if k == "A" else 1); o = T[k]
    for q in sc.objects: q.select_set(q == o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=2, use_clear=True); im = imgs[k]; W, H = im.size; a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[:, :, :3]; np.savez_compressed("out/%s_%s.npz" % (mode, k), a=a.astype(np.float16)); P("bake", mode, k, float(a.mean()), float(np.percentile(a, 99)))
if mode == "sky":   # 地下の側は、階段の口の近くだけ空の光が届く。細かさは要らないので少ない回数で
    sc.cycles.samples = 48; o = T["B"]
    for q in sc.objects: q.select_set(q == o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=2, use_clear=True); im = imgs["B"]; W, H = im.size; a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(H, W, 4)[:, :, :3]; np.savez_compressed("out/sky_B.npz", a=a.astype(np.float16)); P("bake sky B", float(a.mean()))
