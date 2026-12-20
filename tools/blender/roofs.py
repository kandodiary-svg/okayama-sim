# 傾いた屋根の細かな凹凸（瓦・スレート・金属の縦はぜ）を Blender で作り、真上から撮った明暗の絵（1.2m 四方で繰り返す）を 1 枚に入れる。
# 赤 = 和瓦（J 形の波・段）、緑 = スレート（ずらした板・重なりの影）、青 = 金属の縦はぜ。光はどの向きからも同じ空の光だけ（くぼみ・重なりが暗い）。
# ゲーム側（app.js の RoofTile）は、建物ごとの屋根の色にこの明暗を掛ける（平均 = 1 になるよう割る）。
# 使い方: python3 tools/blender/roofs.py OUT.jpg [samples]
import bpy, bmesh, math, os, sys
from PIL import Image, ImageOps
args = [a for a in sys.argv[1:] if not a.startswith("-")]
OUT = args[0] if args else "/tmp/bl/roof_tex.jpg"
SAMPLES = int(args[1]) if len(args) > 1 else 64
TMP = "/tmp/bl/roofs"; os.makedirs(TMP, exist_ok=True)
P = 1.2; RES = 512   # 繰り返しの長さ m・画素

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "Raw"; sc.render.resolution_x = sc.render.resolution_y = RES
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35   # 白飛びしないように弱く
    m = bpy.data.materials.new("g"); m.use_nodes = True; m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.8, 0.8, 0.8, 1); m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
    return sc, m

def surface(name, fz, nx, ny, m, x0=-P, x1=2 * P, y0=-P, y1=2 * P):
    # z = fz(x, y) の格子の面（v: 屋根の下り方向 = +y、u: 軒と平行 = x）。周りに 1 周期ずつ余分に作る（縁の影が切れないように）
    bm = bmesh.new(); vs = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx; y = y0 + (y1 - y0) * j / ny; row.append(bm.verts.new((x, y, fz(x, y))))
        vs.append(row)
    for j in range(ny):
        for i in range(nx): bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    me.materials.append(m); me.shade_smooth() if hasattr(me, "shade_smooth") else None
    return o

def kawara(x, y):
    # J 形の瓦: 横 0.30m の波（谷と山）、段 0.30m。段の下の端が 3cm 持ち上がって次の段に重なる
    w = 0.30; r = 0.30
    fy = (y % r) / r
    wave = 0.032 * (0.5 - 0.5 * math.cos(2 * math.pi * (x % w) / w))
    lift = 0.03 * fy ** 2.2
    edge = -0.012 if fy < 0.04 else 0.0
    return wave + lift + edge

def slate(x, y):
    # スレート: 段 0.30m、板の幅 0.40m（段ごとに半分ずらす）。板の下端が 1cm 高く、板の間に 6mm の溝
    r = 0.30; w = 0.40; row = math.floor(y / r); fy = (y % r) / r
    xs = (x + (0.2 if row % 2 else 0.0)) % w
    z = 0.010 * fy
    if xs < 0.006 or fy < 0.03: z -= 0.006
    return z

def metal(x, y):
    # 金属の縦はぜ: 0.40m ごとに高さ 3cm・幅 2cm のはぜ、間はわずかにたわむ
    w = 0.40; xs = x % w
    if xs < 0.02: return 0.03
    return 0.002 * math.sin(math.pi * (xs - 0.02) / (w - 0.02))

def shot(name, fz, nx, ny):
    sc, m = reset(); surface(name, fz, nx, ny, m)
    # やわらかい上からの光（太陽の高さ 55 度）も少し: 空の光だけだと浅い凹凸の明暗が弱すぎる
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(35), math.radians(10), 0)); L = bpy.context.object.data; L.energy = 0.9; L.angle = math.radians(8)
    bpy.ops.object.camera_add(location=(P / 2, P / 2, 5)); cam = bpy.context.object; sc.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = P; cam.rotation_euler = (0, 0, 0)
    p = f"{TMP}/{name}.png"; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    return Image.open(p).convert("L")

if __name__ == "__main__":
    chans = [shot("kawara", kawara, 3 * 4 * 24, 3 * 4 * 24), shot("slate", slate, 3 * 6 * 40, 3 * 4 * 40), shot("metal", metal, 3 * 3 * 60, 12)]
    # 平均の明るさを 0.5 にそろえる（ゲーム側で 2 倍して掛ける）。明暗の幅は広げる。絵の上 = Blender の +y = 下り方向（ゲーム側の v も下り方向に増える）
    out = []
    for c in chans:
        mean = sum(c.getdata()) / (RES * RES)   # 平均を 128 に、明暗の幅は 2.5 倍に広げる
        out.append(c.point(lambda v, m=mean: max(0, min(255, round(128 + (v - m) * 2.5 * 128.0 / max(m, 1))))))
    Image.merge("RGB", out).save(OUT, quality=90); print("roof", OUT)
