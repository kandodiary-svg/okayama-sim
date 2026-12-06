"""v120: data/roadfix.json の "tri"（穴埋めの三角形）を data/roadfix_tri.bin へ詰める・読み出す。
roadfix.json には "trib": {ファイル: [バイト位置, 頂点数]} だけを残す（"tri" が 150 万頂点の数字の列になり、30MB の JSON を
スマホで読むのが重かった）。bin は Int16 の (x, y, z) の並び: x・z は 800m 区画の真ん中から 2.5cm 単位、y は cm。
使い方: J = load(DATA) で "tri" のそろった辞書（今まで通り）、save(DATA, J) で詰めて書く。"""
import os, json
import numpy as np

RES = 0.025


def _org(f):
    try:
        a, b = f.split("@", 1)[1].split("_"); return int(a) * 800 + 400, int(b) * 800 + 400
    except Exception:
        return 0, 0


def load(DATA):
    p = os.path.join(DATA, "roadfix.json")
    if not os.path.exists(p): return None
    J = json.load(open(p))
    if "trib" in J:
        bp = os.path.join(DATA, "roadfix_tri.bin"); B = np.fromfile(bp, "<i2") if os.path.exists(bp) else np.zeros(0, "<i2")
        tri = {}
        for f, (off, n) in J.pop("trib").items():
            q = B[off // 2: off // 2 + n * 3].astype(np.float64).reshape(-1, 3); ox, oz = _org(f)
            q[:, 0] = q[:, 0] * RES + ox; q[:, 1] = q[:, 1] / 100; q[:, 2] = q[:, 2] * RES + oz
            tri[f] = np.round(q, 3).reshape(-1).tolist()
        J["tri"] = {**J.get("tri", {}), **tri} if J.get("tri") else tri
    return J


def save(DATA, J):
    J = dict(J); tri = J.pop("tri", {}) or {}; parts = []; idx = {}; off = 0
    for f in sorted(tri):
        q = np.asarray(tri[f], np.float64).reshape(-1, 3)
        if not len(q): continue
        ox, oz = _org(f)
        a = np.stack([np.round((q[:, 0] - ox) / RES), np.round(q[:, 1] * 100), np.round((q[:, 2] - oz) / RES)], 1)
        if np.abs(a).max() > 32767: raise ValueError("roadfix tri out of range in " + f)
        a = a.astype("<i2").reshape(-1); parts.append(a); idx[f] = [off, len(q)]; off += a.nbytes
    (np.concatenate(parts) if parts else np.zeros(0, "<i2")).tofile(os.path.join(DATA, "roadfix_tri.bin"))
    J["trib"] = idx
    json.dump(J, open(os.path.join(DATA, "roadfix.json"), "w"), ensure_ascii=False, separators=(",", ":"))
