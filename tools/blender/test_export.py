"""okasim_export.py が、本物の Blender の中で動くかの試験（画面は開かない）。

    pip install bpy        （Blender を Python の部品にした物。無料）
    python tools/blender/test_export.py

小さな店（壁・屋根・当たり判定・歩ける床・回る看板）を作って書き出し、出来た GLB の中身を確かめる。
"""
import json
import math
import os
import runpy
import struct
import sys
import tempfile

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))


def box(name, size, at, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.name = name
    o.scale = size
    if mat:
        o.data.materials.append(mat)
    return o


def material(name, color, metal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    return m


def read_glb(path):
    with open(path, "rb") as f:
        magic, version, total = struct.unpack("<4sII", f.read(12))
        assert magic == b"glTF" and version == 2 and total == os.path.getsize(path)
        n, kind = struct.unpack("<I4s", f.read(8))
        assert kind == b"JSON"
        return json.loads(f.read(n))


def export(*args):
    sys.argv = ["blender", "--", *args]
    runpy.run_path(os.path.join(HERE, "okasim_export.py"), run_name="__main__")


bpy.ops.wm.read_factory_settings(use_empty=True)
wall = material("Wall", (0.8, 0.7, 0.55), 0.0, 0.8)
steel = material("Steel", (0.6, 0.6, 0.65), 1.0, 0.3)
box("Body", (6, 4, 3), (0, 0, 1.5), wall)
box("Roof", (6.6, 4.6, 0.2), (0, 0, 3.1), steel)
box("Door", (1.2, 0.1, 2.1), (0, -2.05, 1.05), steel)       # 正面は −Y
box("COL_body", (6, 4, 3), (0, 0, 1.5))
box("FLOOR_step", (2, 1, 0.2), (0, -2.6, 0.1))
sign = box("Sign", (1.2, 0.1, 0.6), (0, -2.2, 3.6), steel)
for frame, turn in ((1, 0), (60, math.pi)):
    sign.rotation_euler[2] = turn
    sign.keyframe_insert("rotation_euler", index=2, frame=frame)

root = os.path.join(sys.argv[1], "my-shop") if len(sys.argv) > 1 else os.path.join(tempfile.mkdtemp(), "my-shop")
export("--out", root, "--kind", "shop", "--name", "試験の店", "--lat", "34.6650", "--lon", "133.9195", "--heading", "90")
g = read_glb(os.path.join(root, "my-shop.glb"))
names = {n.get("name") for n in g["nodes"]}
assert {"Body", "Roof", "Door", "Sign", "COL_body", "FLOOR_step"} <= names, names
mats = {m["name"]: m["pbrMetallicRoughness"] for m in g["materials"]}
assert abs(mats["Wall"]["metallicFactor"]) < 1e-6 and abs(mats["Wall"]["roughnessFactor"] - 0.8) < 1e-3
assert abs(mats["Steel"].get("metallicFactor", 1) - 1) < 1e-6 and abs(mats["Steel"]["roughnessFactor"] - 0.3) < 1e-3
assert len(g["animations"]) >= 1
door = next(n for n in g["nodes"] if n["name"] == "Door")
assert door["translation"][2] > 2 and abs(door["translation"][1] - 1.05) < 1e-4, door      # 正面（−Y）が、ゲームの +Z になる。高さは Y
meta = json.load(open(os.path.join(root, "model.json"), encoding="utf-8"))
assert meta["kind"] == "shop" and meta["name"] == "試験の店" and meta["place"] == [{"lat": 34.6650, "lon": 133.9195, "heading": 90.0}]

# 2 回目: 置いた場所などは残り、形だけが新しくなる。縮尺の適用（--fix）
meta["place"][0]["heading"] = 45
json.dump(meta, open(os.path.join(root, "model.json"), "w", encoding="utf-8"), ensure_ascii=False)
export("--out", root, "--kind", "shop", "--fix")
again = json.load(open(os.path.join(root, "model.json"), encoding="utf-8"))
assert again["place"][0]["heading"] == 45 and again["name"] == "試験の店"
body = next(n for n in read_glb(os.path.join(root, "my-shop.glb"))["nodes"] if n["name"] == "Body")
assert all(abs(s - 1) < 1e-4 for s in body.get("scale", [1, 1, 1])), body
print("okasim_export.py: 合格（Blender %s）" % bpy.app.version_string)
