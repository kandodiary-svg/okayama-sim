"""Okayama sim v175 HumanKit bake: MakeHuman (MPFB2, CC0) character + Quaternius UAL (CC0) animations
-> retargeted, LOD meshes, bone frames. Run with bpy (Blender as a Python module).
usage (through run.sh): bake.py '{"name":..., "macro":{...}, "skin":..., "clothes":[...], "hair":..., "brow":..., "out":dir}'
Writes <out>/<name>/meta.json, geo_lod*.bin, anim.bin, part textures list."""
import bpy, sys, os, json, math, addon_utils
import numpy as np
from mathutils import Matrix, Vector, Quaternion

spec = json.loads(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
D = "/root/.config/blender/5.3/extensions/.user/user_default/mpfb/data"
OUT = os.path.join(spec["out"], spec["name"]); os.makedirs(OUT, exist_ok=True)

# ---------------- character ----------------
macro = TargetService.get_default_macro_info_dict()
macro.update(spec.get("macro", {})); macro["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
bm = HumanService.create_human(macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(bm, "game_engine")
HumanService.set_character_skin(f"{D}/skins/{spec['skin']}/{spec['skin']}.mhmat", bm, skin_type="MAKESKIN")
parts = [("body", bm)]
SRC = {}
def mhmat_of(path):
    d = os.path.dirname(path); mat = None
    if path.endswith(".mhmat"): mat = path
    else:
        for l in open(path, errors="ignore"):
            if l.strip().startswith("material "): mat = os.path.join(d, l.split(None, 1)[1].strip()); break
    if not mat or not os.path.exists(mat): return None, [1, 1, 1]
    tex = None; col = [1, 1, 1]; md = os.path.dirname(mat)
    for l in open(mat, errors="ignore"):
        w = l.split()
        if len(w) >= 2 and w[0] == "diffuseTexture": tex = os.path.join(md, w[1])
        if len(w) >= 4 and w[0] == "diffuseColor": col = [float(x) for x in w[1:4]]
    return tex, col
def add(path, typ, part):
    o = HumanService.add_mhclo_asset(path, bm, asset_type=typ, subdiv_levels=0)
    parts.append((part, o)); SRC[o.name] = mhmat_of(path)
import glob
def find(n):
    f = glob.glob(f"{D}/*/{n}/{n}.mhclo"); assert f, n; return f[0]
for c in spec.get("clothes", []): add(find(c), "Clothes", "cloth")
for c in spec.get("bottom", []): add(find(c), "Clothes", "bottom")
for c in spec.get("shoes", []): add(find(c), "Clothes", "shoes")
for c in spec.get("glasses", []): add(find(c), "Clothes", "glasses")
if spec.get("hair"): add(find(spec["hair"]), "Hair", "hair")
if spec.get("brow"): add(f"{D}/eyebrows/{spec['brow']}/{spec['brow']}.mhclo", "Eyebrows", "brow")
add(f"{D}/eyes/low-poly/low-poly.mhclo", "Eyes", "eyes")
bpy.context.view_layer.update()

# ---------------- 服の下に隠れる体の面を消す（体が服を突き抜けて見えないように） ----------------
from mathutils.bvhtree import BVHTree
import bmesh as _bm
def covered(target, covers, maxd=0.09, sink=0.0):
    dg = bpy.context.evaluated_depsgraph_get()
    trees = []
    for part, o in parts:
        if part not in covers: continue
        oe = o.evaluated_get(dg); me = oe.to_mesh()
        b = _bm.new(); b.from_mesh(me); b.transform(o.matrix_world); trees.append(BVHTree.FromBMesh(b)); b.free(); oe.to_mesh_clear()
    if not trees: return
    masks = [m for m in target.modifiers if m.type == "MASK"]
    for m in masks: m.show_viewport = False
    for m in target.modifiers:
        if m.type == "ARMATURE": m.show_viewport = False
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    be = target.evaluated_get(dg); me = be.to_mesh(); Mw = target.matrix_world
    n = len(me.vertices); cov = [False] * n
    for i, v in enumerate(me.vertices):
        p = Mw @ v.co; nn = (Mw.to_3x3() @ v.normal).normalized()
        for t in trees:
            h = t.ray_cast(p - nn * 0.003, nn, maxd)
            if h[0] is not None: cov[i] = True; break
            q = t.find_nearest(p, 0.006)
            if q[0] is not None: cov[i] = True; break
    nb = [[] for _ in range(n)]
    for e in me.edges: a, b2 = e.vertices; nb[a].append(b2); nb[b2].append(a)
    hide = [c and all(cov[j] for j in nb[i]) for i, c in enumerate(cov)]   # 1 輪ぶん内側だけ消す（袖口・裾にすき間を作らない）
    be.to_mesh_clear()
    if sink > 0 and len(target.data.vertices) == n:   # 残した縁の 1 輪は少し内側へ（上着の裾からズボンの腰が突き出ないように）
        moved = 0
        for i in range(n):
            if cov[i] and not hide[i]:
                v = target.data.vertices[i]; v.co = v.co - v.normal * sink; moved += 1
        print("sink", target.name, moved)
    for m in masks: m.show_viewport = True
    if not any(hide): return
    vg = target.vertex_groups.new(name="hk_hide"); vg.add([i for i, h in enumerate(hide) if h], 1.0, "REPLACE")
    mk = target.modifiers.new("hk_hide", "MASK"); mk.vertex_group = "hk_hide"; mk.invert_vertex_group = True
    print("covered", target.name, sum(hide), "of", n)
covered(bm, ("cloth", "bottom", "shoes"), sink=0.004)
for part, o in list(parts):
    if part == "bottom": covered(o, ("cloth",), 0.05, sink=0.012)

# ---------------- source animations ----------------
UAL1 = "/tmp/dl/ual1/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb"
UAL2 = "/tmp/dl/ual2/Universal Animation Library 2 [Standard]/Unreal-Godot/UAL2_Standard.glb"
def imp(f):
    before = set(bpy.data.objects); acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in bpy.data.objects if o not in before]
    arm = [o for o in new if o.type == "ARMATURE"][0]
    for o in new:
        if o.type == "MESH": o.hide_render = True; o.hide_viewport = True
    return arm, [a for a in bpy.data.actions if a not in acts]
src1, acts1 = imp(UAL1)
src2, acts2 = imp(UAL2)

# target bone -> (ual1 name, ual2 name)
MAP = {"pelvis": ("DEF-hips", "pelvis"), "spine_01": ("DEF-spine.001", "spine_01"), "spine_02": ("DEF-spine.002", "spine_02"),
       "spine_03": ("DEF-spine.003", "spine_03"), "neck_01": ("DEF-neck", "neck_01"), "head": ("DEF-head", "Head")}
for s, S1, S2 in (("l", "L", "l"), ("r", "R", "r")):
    MAP.update({f"clavicle_{s}": (f"DEF-shoulder.{S1}", f"clavicle_{s}"), f"upperarm_{s}": (f"DEF-upper_arm.{S1}", f"upperarm_{s}"),
                f"lowerarm_{s}": (f"DEF-forearm.{S1}", f"lowerarm_{s}"), f"hand_{s}": (f"DEF-hand.{S1}", f"hand_{s}"),
                f"thigh_{s}": (f"DEF-thigh.{S1}", f"thigh_{s}"), f"calf_{s}": (f"DEF-shin.{S1}", f"calf_{s}"),
                f"foot_{s}": (f"DEF-foot.{S1}", f"foot_{s}"), f"ball_{s}": (f"DEF-toe.{S1}", f"ball_{s}")})
    for f in ("index", "middle", "ring", "pinky"):
        for k in (1, 2, 3): MAP[f"{f}_0{k}_{s}"] = (f"DEF-f_{f}.0{k}.{S1}", f"{f}_0{k}_{s}")
    for k in (1, 2, 3): MAP[f"thumb_0{k}_{s}"] = (f"DEF-thumb.0{k}.{S1}", f"thumb_0{k}_{s}")
# main child (for the rest direction) of each target bone
CHILD = {"pelvis": "spine_01", "spine_01": "spine_02", "spine_02": "spine_03", "spine_03": "neck_01", "neck_01": "head"}
for s in "lr":
    CHILD.update({f"clavicle_{s}": f"upperarm_{s}", f"upperarm_{s}": f"lowerarm_{s}", f"lowerarm_{s}": f"hand_{s}", f"hand_{s}": f"middle_01_{s}",
                  f"thigh_{s}": f"calf_{s}", f"calf_{s}": f"foot_{s}", f"foot_{s}": f"ball_{s}"})
    for f in ("index", "middle", "ring", "pinky", "thumb"):
        CHILD[f"{f}_01_{s}"] = f"{f}_02_{s}"; CHILD[f"{f}_02_{s}"] = f"{f}_03_{s}"

TB = [b.name for b in rig.data.bones]            # target bone order (= skin index)
TI = {n: i for i, n in enumerate(TB)}
RW = rig.matrix_world
trest = {b.name: RW @ b.matrix_local for b in rig.data.bones}
def tdir(n, M):
    c = CHILD.get(n)
    if c: return (M[c].translation - M[n].translation).normalized() if isinstance(M[c], Matrix) else None
    return (M[n].to_3x3() @ Vector((0, 1, 0))).normalized()

def src_world(arm):
    return {pb.name: arm.matrix_world @ pb.matrix for pb in arm.pose.bones}
def src_rest(arm):
    return {b.name: arm.matrix_world @ b.matrix_local for b in arm.data.bones}

def rest_dir(M, n, child):
    if child and child in M: return (M[child].translation - M[n].translation).normalized()
    return (M[n].to_3x3() @ Vector((0, 1, 0))).normalized()

def prep(arm, which):
    R = src_rest(arm); al = {}
    for t, names in MAP.items():
        sn = names[which]
        if sn not in R or t not in trest: continue
        tc = CHILD.get(t); sc = MAP[tc][which] if tc else None
        dt = rest_dir(trest, t, tc); ds = rest_dir(R, sn, sc)
        A = dt.rotation_difference(ds).to_matrix()           # takes target rest dir onto source rest dir
        al[t] = (sn, A, R[sn].to_3x3().normalized())
    return R, al
R1, AL1 = prep(src1, 0); R2, AL2 = prep(src2, 1)
src_hip_h = {0: R1["DEF-hips"].translation.z, 1: R2["pelvis"].translation.z}
tgt_hip_h = trest["pelvis"].translation.z
parent = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}

NARROW = {"leg": 1.0, "arm": 1.0}
RELAX = 0.0      # v175: 指の握りをゆるめる割合（元の人形はこぶしを握りがち。0 = 元のまま、1 = 開いた手）
FING = ("index", "middle", "pinky", "ring", "thumb")
def _lat(d): return math.atan2(d.x, -d.z)
def pose_frame(arm, which, R, al, override=None):
    """target armature-space(world) matrices for the current frame of arm"""
    W = src_world(arm)
    if override:
        for k, v in override.items(): W[k] = v
    out = {}; extra = {}
    for n in TB:                                   # parents come before children in rig.data.bones
        Tr = trest[n]
        if n in al:
            sn, A, Srest = al[n]
            Dm = W[sn].to_3x3().normalized() @ Srest.inverted()
            rot = Dm @ A @ Tr.to_3x3().normalized()
            # v175: 元の人形は腰と肩が広いので、脚・腕の開きを少し狭める（脚は股から膝まで、腕は肩から手首まで一緒に回す。足首・手は元の向き）
            side = n[-1] if n[-2:] in ("_l", "_r") else None
            if side and (n.startswith("thigh") or n.startswith("upperarm")):
                kind = "leg" if n.startswith("thigh") else "arm"; k = NARROW[kind]
                d = rot @ Vector((0, 1, 0)) if not CHILD.get(n) else (rot @ (Tr.to_3x3().inverted() @ (trest[CHILD[n]].translation - Tr.translation))).normalized()
                th = _lat(d)
                ok = k < 0.999 and d.z < -0.3 and abs(th) < 0.8
                extra[(kind, side)] = Matrix.Rotation((1 - k) * th, 3, "Y") if ok else None
            if side:
                key = ("leg", side) if (n.startswith("thigh") or n.startswith("calf")) else ("arm", side) if (n.startswith("upperarm") or n.startswith("lowerarm")) else None
                if key and extra.get(key) is not None: rot = extra[key] @ rot
            if RELAX > 0 and n.startswith(FING):
                pp = parent[n]; P3 = out[pp].to_3x3().normalized()
                L = (P3.inverted() @ rot).to_quaternion(); L0 = (trest[pp].to_3x3().normalized().inverted() @ Tr.to_3x3().normalized()).to_quaternion()
                rot = P3 @ L.slerp(L0, RELAX).to_matrix()
        else:
            p = parent[n]
            rot = (out[p].to_3x3() @ trest[p].to_3x3().inverted() @ Tr.to_3x3()) if p else Tr.to_3x3()
        p = parent[n]
        if n == "pelvis":
            sn = al[n][0]
            d = W[sn].translation - R[sn].translation
            k = tgt_hip_h / src_hip_h[which]
            head = Tr.translation + d * k
        elif p:
            head = out[p] @ (trest[p].inverted() @ Tr.translation)
        else:
            head = Tr.translation.copy()
        M = rot.to_4x4(); M.translation = head
        out[n] = M
    return out

def act_of(name):
    for a in acts1:
        if a.name == name: return src1, 0, R1, AL1, a
    for a in acts2:
        if a.name == name: return src2, 1, R2, AL2, a
    raise KeyError(name)

def set_action(arm, a):
    if not arm.animation_data: arm.animation_data_create()
    arm.animation_data.action = a
    # Blender 4.4+ slotted actions
    try:
        if a.slots: arm.animation_data.action_slot = a.slots[0]
    except Exception: pass

FPS = 30
sc = bpy.context.scene; sc.render.fps = FPS
def bake_clip(name, frames=None, arm_from=None, loop=True):
    arm, which, R, al, a = act_of(name)
    set_action(arm, a)
    f0, f1 = int(round(a.frame_range[0])), int(round(a.frame_range[1]))
    n = (f1 - f0) if loop else (f1 - f0 + 1)
    ov_seq = None
    if arm_from:   # take the right-arm bones from another clip (umbrella / phone hold)
        arm2, which2, R2_, al2, a2 = act_of(arm_from)
    seq = []
    for i in range(n):
        sc.frame_set(f0 + i)
        ov = None
        if arm_from:
            set_action(arm2, a2); g0 = int(a2.frame_range[0]); sc.frame_set(g0 + (i % max(1, int(a2.frame_range[1] - g0))))
            W2 = src_world(arm2)
            set_action(arm, a); sc.frame_set(f0 + i)
            W = src_world(arm)
            # express the held arm relative to the chest so it follows the walk
            ch1 = W[MAP["spine_03"][which]]; ch2 = W2[MAP["spine_03"][which2]]
            ov = {}
            for t in ("clavicle_r", "upperarm_r", "lowerarm_r", "hand_r") + tuple(f"{f}_0{k}_r" for f in ("index", "middle", "ring", "pinky", "thumb") for k in (1, 2, 3)):
                ov[MAP[t][which]] = ch1 @ ch2.inverted() @ W2[MAP[t][which2]]
        seq.append(pose_frame(arm, which, R, al, ov))
    return seq

CLIPS = [("idle", "Idle_Loop"), ("walk", "Walk_Loop"), ("jog", "Jog_Fwd_Loop"), ("sit", "Sitting_Idle_Loop"),
         ("phone", "Idle_TalkingPhone_Loop"), ("fold", "Idle_FoldArms_Loop"), ("drive", "Driving_Loop")]
baked = {}
for key, nm in CLIPS:
    NARROW["leg"] = 1.0 if key in ("sit", "drive") else 0.35 if key in ("idle", "phone", "fold") else 0.55
    NARROW["arm"] = 0.65 if key == "idle" else 0.8 if key in ("walk", "jog") else 1.0
    RELAX = 0.6 if key in ("idle", "walk", "jog", "sit") else 0.0
    baked[key] = bake_clip(nm)
NARROW["leg"] = 0.55; NARROW["arm"] = 1.0; RELAX = 0.0
# hail: idle with the right arm raised (procedural, from rest A-pose)
def hail_seq(base):
    out = []
    for fr in base:
        f = dict(fr)
        ch = f["spine_03"]
        # upper arm straight up-forward, forearm slightly bent
        up = Vector((-0.25, -0.25, 1.0)).normalized()
        for n, dirv in (("upperarm_r", up), ("lowerarm_r", Vector((-0.15, -0.35, 1.0)).normalized())):
            Tr = trest[n]; tc = CHILD[n]
            rd = (trest[tc].translation - Tr.translation).normalized()
            rot = rd.rotation_difference(dirv).to_matrix() @ Tr.to_3x3()
            p = parent[n]; head = f[p] @ (trest[p].inverted() @ Tr.translation)
            M = rot.to_4x4(); M.translation = head; f[n] = M
        # children of lowerarm_r follow
        for n in TB:
            p = parent[n]
            if p and n not in ("upperarm_r", "lowerarm_r") and (p in ("lowerarm_r",) or (p.endswith("_r") and any(p.startswith(x) for x in ("hand", "index", "middle", "ring", "pinky", "thumb")))):
                M = f[p] @ trest[p].inverted() @ trest[n]; f[n] = M
        out.append(f)
    return out
baked["hail"] = hail_seq(baked["idle"])

# v175: ride = 自転車（ママチャリ）をこぐ。立ち姿から: 腰をサドルへ、少し前傾、脚はペダルの円を 2 本の骨で追う（IK）、手はハンドルへ
KIDS = {}
for _n in TB:
    if parent[_n]: KIDS.setdefault(parent[_n], []).append(_n)
def subtree(n):
    out = [n]; i = 0
    while i < len(out): out += KIDS.get(out[i], []); i += 1
    return out
def apply_sub(f, n, D):
    for b in subtree(n): f[b] = D @ f[b]
def rot_about(p, R3):
    M = R3.to_4x4(); T1 = Matrix.Translation(p); T0 = Matrix.Translation(-p); return T1 @ M @ T0
def aim(f, n, child_pos, want):   # 骨 n を、子の位置（child_pos）が want の向きになるよう根元まわりに回す
    h = f[n].translation.copy(); cur = (child_pos - h).normalized()
    apply_sub(f, n, rot_about(h, cur.rotation_difference(want.normalized()).to_matrix()))
def two_bone(f, a, b, c, target, pole):
    H = f[a].translation.copy(); L1 = (f[b].translation - H).length; L2 = (f[c].translation - f[b].translation).length
    v = target - H; d = max(abs(L1 - L2) + 1e-3, min(L1 + L2 - 1e-3, v.length)); u = v.normalized()
    a1 = (L1 * L1 - L2 * L2 + d * d) / (2 * d); hh = math.sqrt(max(0.0, L1 * L1 - a1 * a1))
    pv = pole - u * pole.dot(u); pv = pv.normalized() if pv.length > 1e-6 else Vector((0, -1, 0))
    K = H + u * a1 + pv * hh
    aim(f, a, f[b].translation, K - H)
    aim(f, b, f[c].translation, (H + u * d) - f[b].translation)
RIDE = {"crank": Vector((0, 0.10, 0.28)), "r": 0.17, "hip": Vector((0, 0.26, 0.895)), "grip": Vector((0.25, -0.17, 1.03)), "lean": 0.2, "n": 36}
def ride_seq(base):
    out = []; N = RIDE["n"]; C = RIDE["crank"]; r = RIDE["r"]
    for i in range(N):
        f = {k: v.copy() for k, v in base[i % len(base)].items()}
        hc = (f["thigh_l"].translation + f["thigh_r"].translation) * 0.5
        D = Matrix.Translation(RIDE["hip"] - hc)
        for k in f: f[k] = D @ f[k]
        sp = f["spine_01"].translation.copy(); apply_sub(f, "spine_01", rot_about(sp, Matrix.Rotation(RIDE["lean"], 3, "X")))
        nk = f["neck_01"].translation.copy(); apply_sub(f, "neck_01", rot_about(nk, Matrix.Rotation(-RIDE["lean"] * 0.8, 3, "X")))
        for side, ph in (("l", 0.0), ("r", math.pi)):
            a = 2 * math.pi * i / N + ph
            H = f["thigh_" + side].translation
            P = Vector((H.x * 0.85, C.y + r * math.cos(a), C.z + r * math.sin(a)))
            A = P + Vector((0, 0.07, 0.075))
            two_bone(f, "thigh_" + side, "calf_" + side, "foot_" + side, A, Vector((0, -1, 0.25)))
            fa = f["foot_" + side].translation
            tilt = 0.25 + 0.2 * math.sin(a)      # つま先は少し下向き（踏み込むところで少し上がる）
            aim(f, "foot_" + side, f["ball_" + side].translation, Vector((0, -math.cos(tilt), -math.sin(tilt))))
        for side, sx in (("l", 1.0), ("r", -1.0)):
            G = RIDE["grip"].copy(); G.x *= sx if f["upperarm_l"].translation.x > 0 else -sx
            if (f["upperarm_" + side].translation.x > 0) != (G.x > 0): G.x = -G.x
            Wt = G + Vector((0, 0.07, 0.025))
            two_bone(f, "upperarm_" + side, "lowerarm_" + side, "hand_" + side, Wt, Vector((1.0 if G.x > 0 else -1.0, 0.6, -0.8)))
            aim(f, "hand_" + side, f["middle_01_" + side].translation, Vector((0.25 if G.x > 0 else -0.25, -1, -0.35)))
        out.append(f)
    return out
# 傘: 右手を胸の前（肩から内へ 7cm・前へ 27cm・下へ 25cm）に。胸の動きについていく。肘は下・外・後ろへ
def umb_seq(base):
    out = []
    S0 = trest["upperarm_r"].translation; off = Vector((0.07 if S0.x < 0 else -0.07, -0.27, -0.25))
    for fr in base:
        f = {k: v.copy() for k, v in fr.items()}
        Pw = f["spine_03"] @ (trest["spine_03"].inverted() @ (S0 + off))
        two_bone(f, "upperarm_r", "lowerarm_r", "hand_r", Pw, Vector((-1.0 if S0.x < 0 else 1.0, 0.5, -1.0)))
        aim(f, "hand_r", f["middle_01_r"].translation, Vector((0.25 if S0.x < 0 else -0.25, -1.0, 0.15)))
        out.append(f)
    return out
baked["umb"] = umb_seq(baked["walk"])
baked["umbidle"] = umb_seq(baked["idle"])
NARROW["leg"] = 1.0; NARROW["arm"] = 1.0; RELAX = 0.25
baked["ride"] = ride_seq(bake_clip("Idle_Loop"))
RELAX = 0.0

# gait analysis: phase 0 = left heel strike (left foot furthest forward = most -Y); natural speed from stance foot
meta_clips = {}
def gait(seq):
    yl = [fr["foot_l"].translation.y for fr in seq]; n = len(seq)
    i0 = int(np.argmin(yl))
    yr = [fr["foot_r"].translation.y for fr in seq]
    # stance speed: foot y increases (moves back) while on ground; average over middle half of stance
    spans = []
    for L in (yl, yr):
        d = [L[(i + 1) % n] - L[i] for i in range(n)]
        pos = sorted([v for v in d if v > 0])
        if pos: spans.append(np.median(pos[len(pos) // 3:]) * FPS)
    v = float(np.mean(spans)) if spans else 1.3
    return i0, v
for key in ("walk", "jog", "umb"):
    i0, v = gait(baked[key]); seq = baked[key]
    baked[key] = seq[i0:] + seq[:i0]
    meta_clips[key] = {"speed": round(v, 3), "cycle": round(v * len(seq) / FPS, 3)}

# ---------------- pack frames: per bone quaternion (xyzw) + translation, three.js axes ----------------
def b2t(v): return (v[0], v[2], -v[1])
order = ["idle", "walk", "jog", "sit", "hail", "umb", "umbidle", "phone", "fold", "drive", "ride"]
rows = []; clipinfo = {}
for key in order:
    seq = baked[key]; clipinfo[key] = {"row": len(rows), "n": len(seq), **meta_clips.get(key, {})}
    for fr in seq:
        row = []
        for n in TB:
            M = fr[n] @ trest[n].inverted()
            q = M.to_quaternion().normalized(); t = M.translation
            row += [q.x, q.z, -q.y, q.w, *b2t(t), 0.0]
        rows.append(row)
anim = np.array(rows, dtype=np.float32)
anim.astype(np.float16).tofile(os.path.join(OUT, "anim.bin"))

# ---------------- geometry (rest pose), LODs ----------------
for o in bpy.data.objects:
    if o.type == "MESH":
        for m in o.modifiers:
            if m.type == "ARMATURE": m.show_viewport = False; m.show_render = False

def img_of(o):
    if not o.material_slots or not o.material_slots[0].material: return None
    nt = o.material_slots[0].material.node_tree; best = None
    for nd in nt.nodes:
        if nd.type == "TEX_IMAGE" and nd.image:
            p = bpy.path.abspath(nd.image.filepath); low = os.path.basename(p).lower()
            if any(k in low for k in ("normal", "_ao", "bump", "spec", "rough", "disp", "trans")): continue
            if best is None or "diffuse" in low: best = p
    return best

LODS = spec.get("lods", [7000, 1600])   # target triangle counts
PART_ID = {"body": 0, "cloth": 1, "shoes": 2, "hair": 3, "brow": 4, "eyes": 5}
def mesh_tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); oe = o.evaluated_get(dg); me = oe.to_mesh()
    me.calc_loop_triangles(); return oe, me

texmap = {}
total = {}
for part, o in parts: total[part] = 0
base_tris = {}
for part, o in parts:
    oe, me = mesh_tris(o); base_tris[part] = len(me.loop_triangles); oe.to_mesh_clear()
alltris = sum(base_tris.values())
meta = {"hairCol": spec.get("hairCol", "dark"), "sex": spec.get("sex"), "tags": spec.get("tags", []), "bones": TB, "parents": [TI[parent[n]] if parent[n] else -1 for n in TB], "fps": FPS, "clips": clipinfo,
        "rows": len(rows), "lods": [], "rest": [[round(c, 4) for c in b2t(trest[n].translation)] for n in TB], "height": round(max(v.co.z for v in bm.data.vertices) * bm.matrix_world.to_scale().z, 3)}
SRC[bm.name] = mhmat_of(f"{D}/skins/{spec['skin']}/{spec['skin']}.mhmat")
meta["parts"] = [{"part": part, "img": (SRC.get(o.name, (None,))[0] if SRC.get(o.name, (None,))[0] and os.path.exists(SRC[o.name][0]) else img_of(o)), "dcol": SRC.get(o.name, (None, [1, 1, 1]))[1], "obj": o.name} for part, o in parts]
for li, target in enumerate(LODS):
    ratio = min(1.0, target / alltris)
    P = []; N = []; UV = []; J = []; Wt = []; PT = []; IDX = []; base = 0
    for oi, (part, o) in enumerate(parts):
        dec = None
        r = ratio
        if part in ("eyes", "brow") and li > 0: continue     # tiny parts: drop on far LODs
        if part == "eyes": r = 1.0
        if r < 0.999:
            dec = o.modifiers.new("dec", "DECIMATE"); dec.ratio = r; dec.use_collapse_triangulate = True
        oe, me = mesh_tris(o)
        gi = {g.index: g.name for g in o.vertex_groups}
        uvl = me.uv_layers.active.data if me.uv_layers.active else None
        cn = me.corner_normals if hasattr(me, "corner_normals") else None
        Mw = o.matrix_world; Mn = Mw.to_3x3().inverted().transposed()
        vw = []
        for v in me.vertices:
            ws = [(g.weight, TI[gi[g.group]]) for g in v.groups if g.group in gi and gi[g.group] in TI and g.weight > 0.001]
            ws.sort(reverse=True); ws = ws[:4]
            s = sum(w for w, _ in ws) or 1.0
            ws = [(w / s, j) for w, j in ws] + [(0.0, 0)] * (4 - len(ws))
            vw.append(ws)
        key = {}
        for tri in me.loop_triangles:
            ids = []
            for li2, vi in zip(tri.loops, tri.vertices):
                uv = tuple(round(c, 5) for c in uvl[li2].uv) if uvl else (0.0, 0.0)
                nn = cn[li2].vector if cn else me.vertices[vi].normal
                nk = tuple(round(c, 2) for c in nn)
                k = (vi, uv, nk)
                if k not in key:
                    key[k] = base + len(key)
                    co = Mw @ me.vertices[vi].co; nw = (Mn @ nn).normalized()
                    P.append(b2t(co)); N.append(b2t(nw)); UV.append(uv)
                    J.append([j for _, j in vw[vi]]); Wt.append([w for w, _ in vw[vi]]); PT.append(oi)
                ids.append(key[k])
            IDX.append(ids)
        base += len(key)
        oe.to_mesh_clear()
        if dec: o.modifiers.remove(dec)
    P = np.array(P, np.float32); N = np.array(N, np.float32); UV = np.array(UV, np.float32)
    J = np.array(J, np.uint8); Wt = np.array(Wt, np.float32); PT = np.array(PT, np.uint8); IDX = np.array(IDX, np.uint32).ravel()
    np.savez(os.path.join(OUT, f"lod{li}.npz"), P=P, N=N, UV=UV, J=J, W=Wt, PT=PT, I=IDX)
    meta["lods"].append({"verts": int(len(P)), "tris": int(len(IDX) // 3)})
    print("LOD", li, len(P), len(IDX) // 3)
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=1)
print("DONE", spec["name"], meta["lods"], {k: v.get("speed") for k, v in clipinfo.items()})
