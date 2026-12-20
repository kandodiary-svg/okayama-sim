# ユーザーから届いた歩く人 10 体（okayama-life-pedestrians-v2-10.zip、CC0 相当・オリジナル生成）を、HumanKit の形式（data/human/h_*.bin・*.webp・humans.json）に入れる。
# - 細かい形 = パックの lod1/（1.1〜1.6 万三角形）、遠くの形 = それを Blender で 3 割ほどに間引いた物
# - 骨 17 本を HumanKit の 53 本の名前（pelvis・hand_r など）の位置に入れる（傘を持つ手・腰の位置がそのまま使える）
# - 動きは パックの Walk（1.1 秒）だけ。立ち止まりは元の姿勢（腕を下ろして立つ）。座る・運転などには使わない（walkOnly）
# - 色だけの材質（目・唇・靴など）は、絵の下の 64 画素に色の四角を描いて、そこを指す
# 使い方: python3 tools/pipeline/human/gpt_peds.py PACK_DIR REPO_DIR
import json, struct, sys, os, subprocess, io, math
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

PACK, REPO = sys.argv[1], sys.argv[2]
OUT = os.path.join(REPO, "data/human")
TMP = "/tmp/gp_lod"; os.makedirs(TMP, exist_ok=True)
CHARS = [   # 名前・性別・タグ（app.js の pickChar・life.js の年代）
    ("adult_man_business", "gp1", "m", ["suit", "middle"]), ("adult_man_casual", "gp2", "m", ["casual"]),
    ("adult_woman_casual", "gp3", "f", ["casual"]), ("adult_woman_coat", "gp4", "f", ["casual", "middle"]),
    ("senior_man", "gp5", "m", ["casual", "old"]), ("senior_woman", "gp6", "f", ["casual", "old"]),
    ("student_boy_uniform", "gp7", "m", ["young", "student"]), ("student_girl_uniform", "gp8", "f", ["young", "student"]),
    ("child_boy_backpack", "gp9", "m", ["child"]), ("child_girl_backpack", "gp10", "f", ["child"])]
BONES = ['Root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'index_01_l', 'index_02_l', 'index_03_l', 'middle_01_l', 'middle_02_l', 'middle_03_l', 'pinky_01_l', 'pinky_02_l', 'pinky_03_l', 'ring_01_l', 'ring_02_l', 'ring_03_l', 'thumb_01_l', 'thumb_02_l', 'thumb_03_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'index_01_r', 'index_02_r', 'index_03_r', 'middle_01_r', 'middle_02_r', 'middle_03_r', 'pinky_01_r', 'pinky_02_r', 'pinky_03_r', 'ring_01_r', 'ring_02_r', 'ring_03_r', 'thumb_01_r', 'thumb_02_r', 'thumb_03_r', 'neck_01', 'head', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
NB = len(BONES)
# パックの _L は +Z を向いた人の右側（-X）にある（HumanKit の hand_l は +X）。体の左右に合わせて入れ替える
MAP = {"Hips": "pelvis", "Spine": "spine_01", "Chest": "spine_03", "Neck": "neck_01", "Head": "head",
       "UpperArm_R": "upperarm_l", "Forearm_R": "lowerarm_l", "Hand_R": "hand_l", "UpperArm_L": "upperarm_r", "Forearm_L": "lowerarm_r", "Hand_L": "hand_r",
       "Thigh_R": "thigh_l", "Shin_R": "calf_l", "Foot_R": "foot_l", "Thigh_L": "thigh_r", "Shin_L": "calf_r", "Foot_L": "foot_r"}
COPY = {"spine_02": "Spine", "middle_01_l": "Hand_R", "middle_01_r": "Hand_L", "ball_l": "Foot_R", "ball_r": "Foot_L", "clavicle_l": "Chest", "clavicle_r": "Chest"}   # 同じ動きを写す枠
FPS = 30

def glb(p):
    b = open(p, "rb").read(); L = struct.unpack("<I", b[12:16])[0]; J = json.loads(b[20:20 + L])
    o = 20 + L; L2 = struct.unpack("<I", b[o:o + 4])[0]; return J, b[o + 8:o + 8 + L2]
CT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
def acc(J, B, i):
    a = J["accessors"][i]; bv = J["bufferViews"][a["bufferView"]]; dt = np.dtype(CT[a["componentType"]]); n = NC[a["type"]]
    off = bv.get("byteOffset", 0) + a.get("byteOffset", 0); st = bv.get("byteStride", 0) or dt.itemsize * n
    raw = np.frombuffer(B, dtype=np.uint8, count=st * (a["count"] - 1) + dt.itemsize * n, offset=off)
    arr = np.lib.stride_tricks.as_strided(raw, shape=(a["count"], dt.itemsize * n), strides=(st, 1)).copy().view(dt).reshape(a["count"], n)
    if a.get("normalized"): arr = arr.astype(np.float32) / np.iinfo(dt).max
    return arr

def qmat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def trs(t, r, s):
    M = np.eye(4); M[:3, :3] = qmat(r) * np.array(s)[None, :]; M[:3, 3] = t; return M
def mquat(R):
    R = R / np.linalg.norm(R, axis=0, keepdims=True); tr = R[0, 0] + R[1, 1] + R[2, 2]
    if tr > 0: s = math.sqrt(tr + 1) * 2; w = s / 4; x = (R[2, 1] - R[1, 2]) / s; y = (R[0, 2] - R[2, 0]) / s; z = (R[1, 0] - R[0, 1]) / s
    elif R[0, 0] > R[1, 1] and R[0, 0] > R[2, 2]: s = math.sqrt(1 + R[0, 0] - R[1, 1] - R[2, 2]) * 2; w = (R[2, 1] - R[1, 2]) / s; x = s / 4; y = (R[0, 1] + R[1, 0]) / s; z = (R[0, 2] + R[2, 0]) / s
    elif R[1, 1] > R[2, 2]: s = math.sqrt(1 + R[1, 1] - R[0, 0] - R[2, 2]) * 2; w = (R[0, 2] - R[2, 0]) / s; x = (R[0, 1] + R[1, 0]) / s; y = s / 4; z = (R[1, 2] + R[2, 1]) / s
    else: s = math.sqrt(1 + R[2, 2] - R[0, 0] - R[1, 1]) * 2; w = (R[1, 0] - R[0, 1]) / s; x = (R[0, 2] + R[2, 0]) / s; y = (R[1, 2] + R[2, 1]) / s; z = s / 4
    q = np.array([x, y, z, w]); return q / np.linalg.norm(q)
def slerp(a, b, f):
    d = np.dot(a, b)
    if d < 0: b = -b; d = -d
    if d > 0.9995: q = a + (b - a) * f; return q / np.linalg.norm(q)
    th = math.acos(d); return (math.sin((1 - f) * th) * a + math.sin(f * th) * b) / math.sin(th)

class Model:
    def __init__(self, path):
        self.J, self.B = J, B = glb(path)
        self.names = [n.get("name", "") for n in J["nodes"]]
        self.parent = {c: i for i, n in enumerate(J["nodes"]) for c in n.get("children", [])}
        self.skin = J["skins"][0]; self.joints = self.skin["joints"]; self.ibm = acc(J, B, self.skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.mesh_node = next(i for i, n in enumerate(J["nodes"]) if "mesh" in n)
    def rest_trs(self, i):
        n = self.J["nodes"][i]; return [np.array(n.get("translation", [0, 0, 0]), float), np.array(n.get("rotation", [0, 0, 0, 1]), float), np.array(n.get("scale", [1, 1, 1]), float)]
    def globals(self, local):
        G = {}
        def g(i):
            if i in G: return G[i]
            L = trs(*local[i]); p = self.parent.get(i); G[i] = (g(p) @ L) if p is not None else L; return G[i]
        for i in range(len(self.names)): g(i)
        return G
    def pose(self, t, anim):
        local = {i: self.rest_trs(i) for i in range(len(self.names))}
        if anim is not None:
            for ch in anim["channels"]:
                sm = anim["samplers"][ch["sampler"]]; ti = acc(self.J, self.B, sm["input"])[:, 0]; vo = acc(self.J, self.B, sm["output"])
                tt = min(max(t, ti[0]), ti[-1]); k = int(np.searchsorted(ti, tt, side="right")) - 1; k = max(0, min(k, len(ti) - 1)); k2 = min(k + 1, len(ti) - 1)
                f = 0.0 if k2 == k or sm.get("interpolation") == "STEP" else (tt - ti[k]) / (ti[k2] - ti[k])
                path = ch["target"]["path"]; node = ch["target"]["node"]
                if sm.get("interpolation") == "CUBICSPLINE": vo = vo.reshape(len(ti), 3, -1)[:, 1]
                a, b = vo[k].astype(float), vo[k2].astype(float)
                v = slerp(a, b, f) if path == "rotation" else a + (b - a) * f
                local[node][{"translation": 0, "rotation": 1, "scale": 2}[path]] = v
        return self.globals(local)
    def skinmats(self, G):
        Mi = np.linalg.inv(G[self.mesh_node]); return [Mi @ G[j] @ self.ibm[k] for k, j in enumerate(self.joints)]
    def geometry(self, swatch_of):
        J, B = self.J, self.B; P = []; N = []; UV = []; JJ = []; W = []; I = []; base = 0
        for pr in J["meshes"][J["nodes"][self.mesh_node]["mesh"]]["primitives"]:
            a = pr["attributes"]; p = acc(J, B, a["POSITION"]); n = acc(J, B, a["NORMAL"]); jt = acc(J, B, a["JOINTS_0"]).astype(int); w = acc(J, B, a["WEIGHTS_0"]).astype(np.float32)
            m = J["materials"][pr["material"]]; pb = m.get("pbrMetallicRoughness", {})
            if "baseColorTexture" in pb and "TEXCOORD_0" in a:
                uv = acc(J, B, a["TEXCOORD_0"]).astype(np.float32); uv = np.stack([np.clip(uv[:, 0], 0, 1), 1.0 - np.clip(uv[:, 1], 0, 1) * (960 / 1024)], 1)
            else:
                sx, sy = swatch_of(tuple(pb.get("baseColorFactor", [1, 1, 1, 1])[:3])); uv = np.tile(np.array([[sx, sy]], np.float32), (len(p), 1))
            idx = acc(J, B, pr["indices"])[:, 0].astype(np.int64) if "indices" in pr else np.arange(len(p))
            P.append(p); N.append(n); UV.append(uv); JJ.append(jt); W.append(w); I.append(idx + base); base += len(p)
        return np.concatenate(P), np.concatenate(N), np.concatenate(UV), np.concatenate(JJ), np.concatenate(W), np.concatenate(I)
    def image(self):
        im = self.J["images"][0]; bv = self.J["bufferViews"][im["bufferView"]]; o = bv.get("byteOffset", 0)
        return Image.open(io.BytesIO(self.B[o:o + bv["byteLength"]])).convert("RGB")

def lin2srgb(c): return tuple(int(round(255 * (12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055))) for x in c)

def decimate(src, dst, ratio):
    code = f"""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath={src!r})
for o in bpy.data.objects:
    if o.type == 'MESH':
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = {ratio}; m.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath={dst!r}, export_format='GLB', export_animations=False, export_skins=True, export_yup=True)
"""
    subprocess.run([sys.executable, "-c", code], check=True, capture_output=True)

def pack_lod(model, swatch_of, slot_of_joint):
    P, N, UV, JJ, W, I = model.geometry(swatch_of)
    W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)
    jslot = np.array([slot_of_joint[model.names[j]] for j in model.joints])
    JS = jslot[JJ]
    n8 = np.clip(np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6) * 127), -127, 127).astype(np.int8)
    nrm = np.concatenate([n8, np.full((len(P), 1), 2, np.int8)], 1)   # 4 つ目 = 部位（2 = 色合いを掛けない）
    uv16 = np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16)
    w8 = np.round(W * 255).astype(np.int32); w8[:, 0] += 255 - w8.sum(1); w8 = np.clip(w8, 0, 255).astype(np.uint8)
    i32 = len(P) > 65535
    return dict(v=len(P), i=len(I), i32=i32, data=[("pos", P.astype(np.float32)), ("nrm", nrm), ("uv", uv16), ("j", JS.astype(np.uint8)), ("w", w8), ("idx", I.astype(np.uint32 if i32 else np.uint16))])

def build(pack_name, name, sex, tags, height):
    src = os.path.join(PACK, "lod1", pack_name + ".glb"); low = os.path.join(TMP, pack_name + "_low.glb")
    decimate(src, low, 0.3)
    M0 = Model(src); M1 = Model(low)
    # 色だけの材質の四角（絵の下 64 画素）
    sw = {}
    def swatch_of(c):
        if c not in sw: sw[c] = len(sw)
        k = sw[c]; return ((k % 32) * 32 + 16) / 1024, 1.0 - (960 + (k // 32) * 32 + 16) / 1024
    slot_of = {nm: BONES.index(MAP[nm]) for nm in MAP}
    for m in (M0, M1):
        for j in m.joints: assert m.names[j] in slot_of, m.names[j]
    L0 = pack_lod(M0, swatch_of, slot_of); L1 = pack_lod(M1, swatch_of, slot_of)
    # 絵: 元の 1024×1024 を 1024×960 に縮めて上に、下 64 画素に色の四角
    img = Image.new("RGB", (1024, 1024), (128, 128, 128)); img.paste(M0.image().resize((1024, 960), Image.LANCZOS), (0, 0)); d = ImageDraw.Draw(img)
    for c, k in sw.items(): x, y = (k % 32) * 32, 960 + (k // 32) * 32; d.rectangle([x, y, x + 31, y + 31], fill=lin2srgb(c))
    # ゲームの光（暖かい日差し・Lambert）では肌が橙に、服が黒く沈んで見えた（パックの見本は Blender の色の変換で明るく淡い）。色の濃さを 2 割落とし、少し明るく
    from PIL import ImageEnhance
    img = ImageEnhance.Brightness(ImageEnhance.Color(img).enhance(0.78)).enhance(1.10)
    img.save(os.path.join(OUT, f"h_{name}.webp"), quality=86); img.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, f"h_{name}_s.webp"), quality=86)
    # 動き: 0 行 = 立つ（元の姿勢）、1.. = 歩く
    anim = next(a for a in M0.J["animations"] if a["name"].lower().startswith("walk"))
    dur = max(acc(M0.J, M0.B, s["input"])[-1, 0] for s in anim["samplers"]); nW = int(round(dur * FPS))
    def row(G):
        S = M0.skinmats(G); slots = {M0.names[j]: S[k] for k, j in enumerate(M0.joints)}
        r = np.zeros((NB, 8), np.float32); r[:, 3] = 1
        for b, nm in enumerate(BONES):
            src_nm = next((k for k, v in MAP.items() if v == nm), None) or COPY.get(nm)
            if src_nm and src_nm in slots: Mx = slots[src_nm]; r[b, :4] = mquat(Mx[:3, :3]); r[b, 4:7] = Mx[:3, 3]
        return r
    Grest = M0.pose(0, None); rows = [row(Grest)]
    feet = []
    for f in range(nW):
        G = M0.pose(f * dur / nW, anim); rows.append(row(G))
        fl = [(np.linalg.inv(G[M0.mesh_node]) @ G[M0.names.index(n)])[:3, 3] for n in ("Foot_L", "Foot_R")]; feet.append(fl)
    # 歩く速さ: 地面に着いている足（低い方）が後ろへ動く速さ
    feet = np.array(feet); vz = []
    for f in range(nW):
        f2 = (f + 1) % nW; lo = 0 if feet[f, 0, 1] < feet[f, 1, 1] else 1
        if feet[f, lo, 1] < feet[:, :, 1].min() + 0.005 and feet[f2, lo, 1] < feet[:, :, 1].min() + 0.005: vz.append((feet[f2, lo, 2] - feet[f, lo, 2]) / (dur / nW))
    vz = [v for v in vz if v < 0]; speed = float(-np.median(vz)) if vz else 1.2
    speed = float(min(max(speed, 0.4), 1.6)); cycle = float(speed * dur)
    anim_raw = np.stack(rows).astype(np.float16).view(np.uint16)
    # 休みの姿勢の骨の頭の位置（傘を持つ手・腰）
    rest = [[0.0, 0.0, 0.0] for _ in BONES]; Gm = np.linalg.inv(Grest[M0.mesh_node])
    for nm, bn in MAP.items(): rest[BONES.index(bn)] = [round(float(v), 4) for v in (Gm @ Grest[M0.names.index(nm)])[:3, 3]]
    for b, nm in COPY.items():
        p = np.array(rest[BONES.index(MAP[nm])])
        if b.startswith("middle_01"): fa = np.array(rest[BONES.index("lowerarm_" + b[-1])]); p = p + (p - fa) / max(np.linalg.norm(p - fa), 1e-6) * 0.08
        elif b.startswith("ball"): p = p + np.array([0, -0.06, 0.12])
        rest[BONES.index(b)] = [round(float(v), 4) for v in p]
    # bin に並べる（4 バイトごとにそろえる）
    buf = bytearray(); lods = []
    def put(a):
        nonlocal buf
        while len(buf) % 4: buf += b"\0"
        o = len(buf); buf += a.tobytes(); return o
    for L in (L0, L1):
        e = {"v": L["v"], "i": L["i"], "i32": bool(L["i32"])}
        for k, a in L["data"]: e[k] = put(a)
        lods.append(e)
    ao = put(anim_raw)
    open(os.path.join(OUT, f"h_{name}.bin"), "wb").write(bytes(buf))
    clipW = {"row": 1, "n": nW, "speed": round(speed, 3), "cycle": round(cycle, 3)}; idle = {"row": 0, "n": 1}
    clips = {"idle": idle, "walk": clipW, "jog": clipW, "sit": idle, "hail": idle, "umb": clipW, "umbidle": idle, "phone": idle, "fold": idle, "drive": idle, "ride": idle}
    P0 = L0["data"][0][1]; h = float(P0[:, 1].max())
    print(name, pack_name, "lod", L0["v"], L0["i"] // 3, L1["v"], L1["i"] // 3, "speed", round(speed, 2), "h", round(h, 2), "bin", len(buf))
    return {"tintable": False, "name": name, "height": round(h, 3), "aw": NB * 2, "anim": ao, "rows": len(rows), "bytes": len(buf), "clips": clips, "rest": rest, "sex": sex, "tags": tags,
            "walkOnly": True, "child": "child" in tags, "src": "gpt-peds-v2:" + pack_name, "lods": lods}

if __name__ == "__main__":
    man = json.load(open(os.path.join(PACK, "manifest.json")))
    hp = {os.path.basename(a["file"])[:-4]: a.get("nominal_height_m") for a in man["assets"]}
    Jp = os.path.join(OUT, "humans.json"); H = json.load(open(Jp))
    H["chars"] = [c for c in H["chars"] if not c.get("walkOnly")]
    for pn, nm, sx, tg in CHARS: H["chars"].append(build(pn, nm, sx, tg, hp.get(pn)))
    json.dump(H, open(Jp, "w"), ensure_ascii=False, separators=(",", ":"))
    print("chars", len(H["chars"]))
