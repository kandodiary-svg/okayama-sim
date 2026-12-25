"""Blender で作った物を、岡山シミュレーターに入れる形（GLB と model.json）で書き出す。

    blender my-shop.blend --background --python tools/blender/okasim_export.py -- --out my-shop --kind building --name "わたしの店"

--out     書き出すフォルダー（無ければ作る。フォルダーの名前がモデルの名前になる）
--kind    building / station / shop / vehicle / furniture / prop
--name    画面に出す名前
--lat --lon --heading   置く場所と、正面が向く方角（北 0・東 90・南 180）。省くと model.json に岡山駅前の仮の場所が入る
--collection            この名前のコレクションの中だけを書き出す
--fix     縮尺・回転が適用されていない物を、書き出す前に適用する（元の .blend は変えない）

決まり（docs/MODELS.md）: 1 = 1 m、正面は −Y（テンキー 1）、原点は床の真ん中。COL_ で始まる形は当たり判定、FLOOR_ は歩ける面。
"""
import argparse
import json
import os
import re
import sys

import bpy
from mathutils import Vector


def parse():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="okasim_export.py")
    p.add_argument("--out", required=True)
    p.add_argument("--kind", default="building", choices=["building", "station", "shop", "vehicle", "furniture", "prop"])
    p.add_argument("--name", default="")
    p.add_argument("--lat", type=float, default=34.66532)
    p.add_argument("--lon", type=float, default=133.92)
    p.add_argument("--heading", type=float, default=180)
    p.add_argument("--collection", default="")
    p.add_argument("--fix", action="store_true")
    return p.parse_args(argv)


def is_helper(o):
    while o:
        if re.match(r"(COL|FLOOR)_", o.name, re.I):
            return True
        o = o.parent
    return False


def main():
    a = parse()
    pid = os.path.basename(os.path.abspath(a.out))
    if not re.fullmatch(r"[\w\-.]{1,60}", pid, re.A):
        sys.exit("フォルダーの名前は、英数字・-・_ だけにしてください: " + pid)
    if a.collection and a.collection not in bpy.data.collections:
        sys.exit("コレクションがありません: " + a.collection)
    pool = bpy.data.collections[a.collection].all_objects if a.collection else bpy.context.scene.objects
    objs = [o for o in pool if o.type in {"MESH", "ARMATURE", "EMPTY", "CURVE", "SURFACE", "FONT"} and not o.hide_render]
    if not any(o.type != "EMPTY" and not is_helper(o) for o in objs):
        sys.exit("書き出す形がありません")

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    notes = []
    loose = [o.name for o in objs if o.type == "MESH" and o.parent is None and any(abs(s - 1) > 1e-4 for s in o.scale)]
    if loose and a.fix:
        bpy.ops.object.make_single_user(object=True, obdata=True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    elif loose:
        notes.append("縮尺が適用されていない物があります（Ctrl+A、または --fix）: " + "、".join(loose[:5]))

    deps = bpy.context.evaluated_depsgraph_get()
    lo, hi, tris = Vector((1e9,) * 3), Vector((-1e9,) * 3), 0
    for o in objs:
        if o.type not in {"MESH", "CURVE", "SURFACE", "FONT"} or is_helper(o):
            continue
        e = o.evaluated_get(deps)
        m = e.to_mesh()
        m.calc_loop_triangles()
        tris += len(m.loop_triangles)
        for v in m.vertices:
            w = e.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
        e.to_mesh_clear()
    size = hi - lo
    if max(size) > 600 or max(size) < 0.03:
        notes.append("大きさが %.2f m です。単位（1 = 1 m）を確かめてください" % max(size))
    if tris > 300000:
        notes.append("三角形が %d 個あります。デシメートで減らすか、遠くの形（lod）を付けてください" % tris)
    if a.kind != "vehicle" and (abs(lo.x + hi.x) > size.x * 0.5 or abs(lo.y + hi.y) > size.y * 0.5):
        notes.append("原点が形の真ん中から離れています。model.json の origin を center にするか、原点を直してください")

    os.makedirs(a.out, exist_ok=True)
    glb = os.path.join(a.out, pid + ".glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_animations=True, export_cameras=False, export_lights=False)

    meta = os.path.join(a.out, "model.json")
    if os.path.exists(meta):
        with open(meta, encoding="utf-8-sig") as f:
            d = json.load(f)
        d["file"] = pid + ".glb"      # 置く場所などは、前に書いた物を残す
    else:
        d = {"file": pid + ".glb", "name": a.name or pid, "kind": a.kind, "unit": "m", "front": "+z", "origin": "asis" if a.kind == "vehicle" else "floor"}
        if a.kind != "vehicle":
            d["place"] = [{"lat": a.lat, "lon": a.lon, "heading": a.heading}]
    with open(meta, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("書き出しました: %s（幅 %.2f × 奥行 %.2f × 高さ %.2f m、三角形 %d、%.1f MB）" % (glb, size.x, size.y, size.z, tris, os.path.getsize(glb) / 1e6))
    for n in notes:
        print("注意: " + n)


main()
