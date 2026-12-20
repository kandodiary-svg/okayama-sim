# 試し: Blender で通路を作り、光と影を 1 枚の絵に焼き込んで GLB に書き出す（bpy、画面なし）
import bpy, bmesh, math, sys, time
out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/bl/proto.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = 64
def mat(name, col, em=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = 0.6
    if em: b.inputs["Emission Color"].default_value = (1, 0.97, 0.9, 1); b.inputs["Emission Strength"].default_value = em
    return m
def box(w, h, d, x, y, z, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -z, y)); o = bpy.context.object; o.scale = (w, d, h); bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); return o
L, W, H = 40, 6, 3
floor = mat("floor", (0.55, 0.52, 0.48)); wall = mat("wall", (0.8, 0.78, 0.74)); ceil = mat("ceil", (0.85, 0.85, 0.83)); lamp = mat("lamp", (1, 1, 1), 6.0); shop = mat("shop", (0.3, 0.35, 0.4))
objs = [box(W, 0.1, L, 0, -0.05, -L/2, floor), box(W, 0.1, L, 0, H + 0.05, -L/2, ceil), box(0.2, H, L, -W/2 - 0.1, H/2, -L/2, wall), box(0.2, H, L, W/2 + 0.1, H/2, -L/2, wall)]
for i in range(6):
    for sd in (-1, 1): objs.append(box(0.1, 2.4, 5, sd * (W/2 - 0.05), 1.2, -4 - i * 6.5, shop))
lamps = [box(0.4, 0.04, 2.0, x, H - 0.03, -2 - i * 3, lamp) for i in range(13) for x in (-1.5, 1.5)]
# 1 つにまとめ、焼き込み用の UV を作る
for o in bpy.context.scene.objects: o.select_set(o in objs)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); big = bpy.context.object
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(island_margin=0.004); bpy.ops.object.mode_set(mode="OBJECT")
img = bpy.data.images.new("bake", 2048, 2048)
for m in big.data.materials:
    n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
for o in sc.objects: o.select_set(o == big)
t = time.time(); sc.cycles.bake_type = "COMBINED"; sc.render.bake.margin = 4
bpy.ops.object.bake(type="COMBINED"); print("bake s", round(time.time() - t, 1))
img.filepath_raw = "/tmp/bl/proto_bake.png"; img.file_format = "PNG"; img.save()
