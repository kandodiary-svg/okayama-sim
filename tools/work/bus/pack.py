"""v93: fill_y.js の出力を間引いて data/bus_routes.json と、メニュー用の小さい data/bus_menu.json を書く"""
import json, sys, numpy as np
src, out_dir = sys.argv[1], sys.argv[2]
d = json.load(open(src))
def dp(P, tol):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b <= a + 1: continue
        A, B = P[a], P[b]; ab = B - A; L = np.linalg.norm(ab[[0, 2]])
        seg = P[a + 1:b] - A
        if L < 1e-9: dist = np.linalg.norm(seg[:, [0, 2]], axis=1)
        else: dist = np.abs(seg[:, 0] * ab[2] - seg[:, 2] * ab[0]) / L
        t = np.clip((seg[:, 0] * ab[0] + seg[:, 2] * ab[2]) / max(L * L, 1e-9), 0, 1)
        dy = np.abs(seg[:, 1] - t * ab[1])
        err = np.maximum(dist, dy * 0.5); k = int(np.argmax(err))
        if err[k] > tol or b - a > 40: keep[a + 1 + k] = True; st += [(a, a + 1 + k), (a + 1 + k, b)]
    return P[keep]
menu = []
for r in d["routes"]:
    P = np.array(r["path"], float); Q = dp(P, 0.04)
    s0 = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, [0, 2]], axis=0).T))]); s1 = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q[:, [0, 2]], axis=0).T))])
    k = s1[-1] / s0[-1]
    for q in r["stops"]: q["arc"] = round(q["arc"] * k, 1)
    for q in r["signals"]: q["s"] = round(q["s"] * k, 1)
    r["path"] = [[round(x, 2), round(y, 2), round(z, 2)] for x, y, z in Q]
    menu.append(dict(key=r["key"], op=r["op"], no=r["no"], name=r["name"], short=r["short"], dest=r["dest"], via=r["via"], dir=r["dir"], len=round(r["stops"][-1]["arc"]), stops=[q["name"] for q in r["stops"]]))
json.dump(d, open(out_dir + "/bus_routes.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(dict(routes=menu), open(out_dir + "/bus_menu.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(sum(len(r["path"]) for r in d["routes"]), "points")
