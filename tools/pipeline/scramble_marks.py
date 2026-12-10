"""v139b: スクランブル交差点（斜めの横断歩道がある交差点）の横断歩道を描き直す。

症状: 県庁通りの交差点 (916,350)・(700,341) で、OSM の 4 辺と 2 本の斜めの横断歩道に加え、
      信号の点（highway=crossing）から直交に作った横断歩道が重なり、縞が切れ切れ・何重にも重なって見えた。
やること:
  1. OSM の footway=crossing の線のうち、途中で交わる 2 本（斜めの横断歩道）を見つけ、その交差点の横断歩道（中心から 22m 以内）を集める
  2. 交差点の横断歩道の範囲（線の凸包を 2.4m 広げた所）にある白線の三角形を clear.json で消す
  3. 縞（幅 0.45m・間 0.45m・長さ 4m。歩く向きに並ぶ）を data/markadd.json に書く。4 辺はそのまま、
     斜めは 4 辺の横断歩道の内側だけ（辺の縞と重ねない）。2 本の斜めは真ん中で交わる（実際と同じ）
     アプリの MarkAdd が路面の高さに載せて描く
入力: OSM の横断歩道（Overpass の out geom を W.json = [[id, [[x,z],...]], ...] にしたもの。tools/pipeline/scramble_osm.json に保存）
使い方: python3 scramble_marks.py <data_dir>
"""
import os, sys, json, collections
import numpy as np
from shapely.geometry import LineString, Point, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo

HERE = os.path.dirname(os.path.abspath(__file__))
SW, SG, XW = 0.45, 0.45, 4.0   # 縞の幅・間・横断歩道の幅


def stripes(line, clip=None, width=XW):
    """line（歩く向き）に沿って縞を並べる。clip があればその中だけ"""
    (x0, z0), (x1, z1) = line.coords[0], line.coords[-1]
    L = float(np.hypot(x1 - x0, z1 - z0)); ux, uz = (x1 - x0) / L, (z1 - z0) / L; vx, vz = -uz, ux
    n = int((L + SG) // (SW + SG)); s0 = (L - (n * (SW + SG) - SG)) / 2
    out = []
    for k in range(n):
        a = s0 + k * (SW + SG); b = a + SW
        P = Polygon([(x0 + ux * a + vx * width / 2, z0 + uz * a + vz * width / 2), (x0 + ux * b + vx * width / 2, z0 + uz * b + vz * width / 2),
                     (x0 + ux * b - vx * width / 2, z0 + uz * b - vz * width / 2), (x0 + ux * a - vx * width / 2, z0 + uz * a - vz * width / 2)])
        if clip is not None and not P.within(clip.buffer(0.35)): continue   # 斜めは 4 辺の内側に丸ごと入る縞だけ（端で斜めに切れた切れ端は描かない）
        for g in (P.geoms if hasattr(P, "geoms") else [P]):
            if g.geom_type == "Polygon" and g.area > 0.5 * SW * width: out.append([[round(x, 3), round(z, 3)] for x, z in list(g.exterior.coords)[:-1]])
    return out


def main():
    DATA = sys.argv[1]
    W = json.load(open(os.path.join(HERE, "scramble_osm.json")))
    L = [(i, LineString(p)) for i, p in W if len(p) >= 2]
    X = []
    for a in range(len(L)):
        for b in range(a + 1, len(L)):
            A, B = L[a][1], L[b][1]
            if A.distance(B) > 0.01: continue
            ip = A.intersection(B)
            if ip.geom_type != "Point": continue
            if min(Point(A.coords[0]).distance(ip), Point(A.coords[-1]).distance(ip), Point(B.coords[0]).distance(ip), Point(B.coords[-1]).distance(ip)) > 1.0:
                X.append((a, b, ip))
    J = []; G = Geo(DATA); p = os.path.join(DATA, "clear.json"); CJ = json.load(open(p)); CH = CJ["chunks"]; nk = 0
    for a, b, c in X:
        mem = [k for k, (i, l) in enumerate(L) if Point(l.coords[0]).distance(c) < 22 and Point(l.coords[-1]).distance(c) < 22]
        diag = {a, b}; sides = [k for k in mem if k not in diag]
        hull = unary_union([L[k][1] for k in mem]).convex_hull
        zone = hull.buffer(2.4)
        inner = hull.buffer(-XW / 2 - 0.15)   # 4 辺の横断歩道の内側
        S = []
        for k in sides: S += stripes(L[k][1])
        for k in diag:
            if not inner.is_empty: S += stripes(L[k][1], inner)
        J.append(dict(c=[round(c.x, 2), round(c.y, 2)], s=S))
        # 範囲の白線を消す
        zp = zone
        for ch in G.S["chunks"]:
            if ch["layer"] != "mark": continue
            o = ch["origin"]
            V = G.pos(ch); n = len(V) // 3
            if not n: continue
            Tr = V[:n * 3].reshape(-1, 3, 3); C = Tr.mean(1)
            near = np.where(np.hypot(C[:, 0] - c.x, C[:, 2] - c.y) < 30)[0]
            if not len(near): continue
            key = ch["file"] + ":" + str(ch["pos"]); ks = set(CH.get(key, []))
            zin = zone.buffer(-0.3)
            for t in near:   # 重心が範囲内、または頂点のどれかが範囲に 0.3m 以上入る三角形（交差点に伸びた線の端も）
                if zp.contains(Point(C[t, 0], C[t, 2])) or any(zin.contains(Point(Tr[t, v, 0], Tr[t, v, 2])) for v in range(3)): ks.add(int(t)); nk += 1
            CH[key] = sorted(ks)
        print("scramble", round(c.x, 1), round(c.y, 1), "ways", len(mem), "stripes", len(S), flush=True)
    CJ["note"] = CJ.get("note", "") + " / v139b: スクランブル交差点の重なった横断歩道（scramble_marks.py）"
    json.dump(CJ, open(p, "w"), separators=(",", ":"))
    json.dump(dict(note="v139b: スクランブル交差点の横断歩道の縞（tools/pipeline/scramble_marks.py）。[x,z] の多角形、高さはアプリで路面へ", j=J), open(os.path.join(DATA, "markadd.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("killed", nk)


if __name__ == "__main__":
    main()
