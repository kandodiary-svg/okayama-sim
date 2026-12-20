# 生活モードの部屋に、買った家具を置ける場所（床 6 か所・壁 2 か所）を決めて room_*.json の "decor" に書く。
# 使い方: python3 tools/blender/decor_slots.py   （部屋を焼き直した後に毎回）
import json, math, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "data", "life")
def areas(r, J):
    if "walls" in J: return [J["walls"][2], J["walls"][3]], [((-0.75, 0.75), "z", J["walls"][2][3]), ((J["walls"][3][3] - 2.0, J["walls"][3][3] - 0.9), "x", J["walls"][2][1])]
    x0, x1, z0 = J["b"][0], J["b"][1], J["zl"]; zh = -3.2
    return [[x0, x1, z0, zh]], [((-0.7, 0.7), "z", zh)]
def slots(r, J):
    A, OPEN = areas(r, J); SM = r in ("k1", "wa"); RAD, AM, SEP, NF = (0.3, 0.35, 0.9, 4) if SM else (0.42, 0.55, 1.3, 6)
    col = [c for c in J["col"]]; acts = [(a["x"], a["z"]) for a in J["acts"]]
    bx = J.get("boxes") or [[0.4, -4.6], [0.95, -4.5], [0.65, -4.65]]
    def free(x, z, rad):
        for c in col:
            if c[0] - rad < x < c[1] + rad and c[2] - rad < z < c[3] + rad: return False
        for ax, az in acts + [tuple(b) for b in bx]:
            if math.hypot(ax - x, az - z) < rad + AM: return False
        for (a, b), ax, v in OPEN:
            if ax == "z" and a - 0.4 < x < b + 0.4 and abs(z - v) < 1.2: return False
            if ax == "x" and a - 0.4 < z < b + 0.4 and abs(x - v) < 1.2: return False
        return True
    floor = []
    for ai, (x0, x1, z0, z1) in enumerate(A):
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; ins = 0.35 if SM else 0.45; pts = []
        x = x0 + ins
        while x <= x1 - ins + 1e-6: pts += [(x, z0 + ins), (x, z1 - ins)]; x += 0.3
        z = z0 + ins
        while z <= z1 - ins + 1e-6: pts += [(x0 + ins, z), (x1 - ins, z)]; z += 0.3
        for x, z in pts:
            if free(x, z, RAD): floor.append((ai, x, z, math.atan2(cx - x, cz - z)))
    pick = []
    for p in sorted(floor, key=lambda p: (p[0], -abs(p[1]) - abs(p[2]))):
        if all(math.hypot(p[1] - q[1], p[2] - q[2]) > SEP for q in pick): pick.append(p)
        if len(pick) >= NF: break
    wall = []
    x0, x1, z0, z1 = A[0]
    for (wx0, wx1, wz, ry, ax) in ((x0 + 0.5, x1 - 0.5, z1 - 0.07, math.pi, "z"), (z0 + 0.5, z1 - 0.5, x0 + 0.07, math.pi / 2, "x"), (z0 + 0.5, z1 - 0.5, x1 - 0.07, -math.pi / 2, "x")):
        t = wx0
        while t <= wx1:
            x, z = (t, wz) if ax == "z" else (wz, t)
            if free(x if ax == "z" else (x + (0.3 if ry > 0 else -0.3)), z if ax == "x" else z - 0.3, 0.25) and all(math.hypot(x - w["x"], z - w["z"]) > 1.6 for w in wall):
                wall.append({ "x":round(x, 2), "z":round(z, 2), "ry":round(ry, 3), "y":1.45, "t":"wall" })
            t += 0.4
    return [{ "x":round(p[1], 2), "z":round(p[2], 2), "ry":round(p[3], 3), "t":"floor" } for p in pick] + wall[:2]
for r in ("k1", "wa", "man", "big", "tower"):
    p = os.path.join(D, "room_%s.json" % r); J = json.load(open(p)); J["decor"] = slots(r, J); json.dump(J, open(p, "w"))
    print(r, len([s for s in J["decor"] if s["t"] == "floor"]), "floor", len([s for s in J["decor"] if s["t"] == "wall"]), "wall", [(s["x"], s["z"]) for s in J["decor"]])
