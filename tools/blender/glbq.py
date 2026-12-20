# v280: GLB を小さくする（位置を 16 bit の整数に、0〜1 の UV を 16 bit に、添字を 16 bit にできる所は 16 bit に）。
# 位置の戻し方（拡大と移動）は節の行列に入れる（KHR_mesh_quantization）。読むのは life.js の glb()（詰めて並べた形を読む）。
# 使い方: python3 tools/blender/glbq.py IN.glb OUT.glb
import json, struct, sys
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
b = open(src, "rb").read()
jl = struct.unpack("<I", b[12:16])[0]; J = json.loads(b[20:20 + jl]); BIN = b[20 + jl + 8:]
CT = { 5120:np.int8, 5121:np.uint8, 5122:np.int16, 5123:np.uint16, 5125:np.uint32, 5126:np.float32 }
NC = { "SCALAR":1, "VEC2":2, "VEC3":3, "VEC4":4 }
def read(ai):
    a = J["accessors"][ai]; v = J["bufferViews"][a["bufferView"]]; n = NC[a["type"]]; dt = CT[a["componentType"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 0)
    if st and st != n * np.dtype(dt).itemsize:
        raw = np.frombuffer(BIN, np.uint8, count=st * a["count"], offset=off).reshape(a["count"], st)[:, :n * np.dtype(dt).itemsize]
        return np.ascontiguousarray(raw).view(dt).reshape(a["count"], n)
    return np.frombuffer(BIN, dt, count=a["count"] * n, offset=off).reshape(a["count"], n)
out = bytearray(); views = []; accs = []
def put(arr, ctype, typ, normalized=False, target=None, mn=None, mx=None):
    while len(out) % 4: out.append(0)
    data = np.ascontiguousarray(arr).tobytes(); views.append({ "buffer":0, "byteOffset":len(out), "byteLength":len(data), **({ "target":target } if target else {}) }); out.extend(data)
    a = { "bufferView":len(views) - 1, "componentType":ctype, "count":int(arr.shape[0]), "type":typ }
    if normalized: a["normalized"] = True
    if mn is not None: a["min"], a["max"] = [float(x) for x in mn], [float(x) for x in mx]
    accs.append(a); return len(accs) - 1
# 絵は先に移す
for im in J.get("images", []):
    v = J["bufferViews"][im["bufferView"]]; data = BIN[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]
    while len(out) % 4: out.append(0)
    views.append({ "buffer":0, "byteOffset":len(out), "byteLength":len(data) }); out.extend(data); im["bufferView"] = len(views) - 1
deq = {}
for mi, me in enumerate(J["meshes"]):
    P = [read(p["attributes"]["POSITION"]).astype(np.float64) for p in me["primitives"]]
    lo = np.min([p.min(0) for p in P], 0); hi = np.max([p.max(0) for p in P], 0); sc = np.maximum(hi - lo, 1e-6) / 65535.0; deq[mi] = (lo, sc)
    for pr, pos in zip(me["primitives"], P):
        q = np.clip(np.round((pos - lo) / sc), 0, 65535).astype(np.uint16)
        na = { "POSITION":put(q, 5123, "VEC3", target=34962, mn=q.min(0), mx=q.max(0)) }
        for k, ai in pr["attributes"].items():
            if k == "POSITION": continue
            arr = read(ai)
            if k.startswith("TEXCOORD") and arr.dtype == np.float32 and arr.min() >= 0 and arr.max() <= 1: na[k] = put(np.round(arr * 65535).astype(np.uint16), 5123, "VEC2", normalized=True, target=34962)
            else: na[k] = put(arr, J["accessors"][ai]["componentType"], J["accessors"][ai]["type"], J["accessors"][ai].get("normalized", False), target=34962)
        pr["attributes"] = na
        if "indices" in pr:
            ix = read(pr["indices"]).reshape(-1)
            pr["indices"] = put(ix.astype(np.uint16) if ix.max() < 65536 else ix.astype(np.uint32), 5123 if ix.max() < 65536 else 5125, "SCALAR", target=34963)
def trs(n):
    if "matrix" in n: return np.array(n["matrix"], dtype=np.float64).reshape(4, 4).T
    t = np.array(n.get("translation", [0, 0, 0])); r = n.get("rotation", [0, 0, 0, 1]); s = np.array(n.get("scale", [1, 1, 1]))
    x, y, z, w = r; R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
for n in J["nodes"]:
    if "mesh" not in n: continue
    lo, sc = deq[n["mesh"]]; D = np.eye(4); D[:3, :3] = np.diag(sc); D[:3, 3] = lo
    M = trs(n) @ D
    for k in ("translation", "rotation", "scale"): n.pop(k, None)
    n["matrix"] = [float(x) for x in M.T.reshape(-1)]
J["bufferViews"] = views; J["accessors"] = accs; J["buffers"] = [{ "byteLength":len(out) }]
for k in ("extensionsUsed", "extensionsRequired"): J[k] = sorted(set(J.get(k, [])) | { "KHR_mesh_quantization" })
js = json.dumps(J, separators=(",", ":"), ensure_ascii=False).encode(); js += b" " * ((4 - len(js) % 4) % 4)
while len(out) % 4: out.append(0)
body = struct.pack("<I", len(js)) + b"JSON" + js + struct.pack("<I", len(out)) + b"BIN\x00" + bytes(out)
open(dst, "wb").write(b"glTF" + struct.pack("<II", 2, 12 + len(body)) + body)
print("glb", len(b), "->", 12 + len(body))
