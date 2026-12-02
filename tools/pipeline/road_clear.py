"""v107: 車道の上に立つ木・電柱・柵などを除く。

症状: 車線の真ん中に街路樹・植え込みの木・謎の電柱が立っている所が無数にあった（車が突き抜ける）。
見つけ方: 車線・交差点の中の線（traffic）の中心から R 以内で、車の高さ（路面 +0.25〜+3.0m）に掛かる物。
  ・木（trees.json。PLATEAU の街路樹と航空写真から推定した木）: 幹が車線の中心から 2.1m 以内（車線の間の白線の上も。幹が歩道・水路の上なら 1.0m 以内）か、
    幹が画面の車道（アスファルト）の縁から 1m 以上内側（車線のモデルが無い広い道の端の車線など）で、
    根元が路面 +2.5m より下、木の頂が路面 −0.3m より上（高架の床版を突き抜ける木も）。→ trees.json から除く
  ・PLATEAU の街の小物（frn: 電柱・標識・柵・自販機）、路面電車の架線柱（cat）、植え込み（veg の cover）:
    三角形を頂点のつながりで物ごとにまとめ、どれかの頂点が車線の中心から 1.2m 以内・車の高さにある物。
    小さな物（6m 未満）は物ごと、長い物（柵など）は車線の帯（±1.7m）に掛かる三角形だけ消す。→ data/clear.json
    （チャンク "file:pos" ごとに消す三角形の番号。画面側の Clear が読み込み時に潰す）
使い方: python3 road_clear.py <data_dir>
"""
import json, os, sys, collections
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Geo

DATA = sys.argv[1]
R_TREE = 2.1; R_TREE_SIDE = 1.0; R_OBJ = 1.2; R_BAND = 1.7


def lane_points(T, step=0.5):
    P = []
    for L in (T["lanes"], T["conns"]):
        for e in L:
            p = e["p"]
            for j in range(len(p) - 1):
                a, b = p[j], p[j + 1]; n = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / step))
                t = np.arange(n)[:, None] / n; P.append(a + (b - a) * t)
            P.append(p[-1:])
    return np.vstack(P)


def ground_fn(data):
    sys.argv = [sys.argv[0], data]
    import rail_clearance as RC
    RC.DATA = data; Dd = RC.load_drive(); s = Dd["s"]
    def kind(x, z):
        i = int((x - s["x0"]) // s["step"]); j = int((z - s["z0"]) // s["step"])
        return int(Dd["K"][j, i]) if 0 <= i < s["nx"] and 0 <= j < s["nz"] else 0
    return (lambda x, z: RC.ground_at(Dd, x, z)), kind


def main():
    T = load(DATA); P = lane_points(T); tr = cKDTree(P[:, [0, 2]])
    print("lane pts", len(P))
    # ---- 木
    J = json.load(open(os.path.join(DATA, "trees.json"))); gnd, kind = ground_fn(DATA)
    removed = collections.Counter(); kept = 0; log = []
    # 画面の車道（アスファルト）の内側（縁から 1m 以上）: 車線が通らない広い道の端の車線・右左折の車線などの上の木も除く
    from lane_straighten import load_asphalt
    from scipy.ndimage import binary_erosion
    AS = load_asphalt(DATA); AK = binary_erosion(AS["K"] > 0, np.ones((3, 3), bool))
    def on_asphalt(x, z):
        i = int((x - AS["x0"]) // AS["step"]); j = int((z - AS["z0"]) // AS["step"])
        return 0 <= i < AS["nx"] and 0 <= j < AS["nz"] and bool(AK[j, i])
    for tk, arr in J["tiles"].items():
        out = []
        for t in arr:
            x, z = t[0] / 10, t[1] / 10
            # 幹が車道の升（走行格子の種類 1）なら 1.7m、歩道・水路などの上なら 1.0m 以内（歩道の街路樹・水路の木は、車線の位置の誤差で消さない）
            idx = tr.query_ball_point([x, z], R_TREE if kind(x, z) == 1 else R_TREE_SIDE)
            if not idx and on_asphalt(x, z): idx = tr.query_ball_point([x, z], 15.0)
            hit = False
            if idx:
                yb = t[2] / 100 if t[2] > -99999 else float(gnd(x, z))
                h = t[3] / 10 if t[3] > 0 else (2.0 if t[7] == 2 else 7.0 if t[7] == 1 else 3.0)
                ly = P[idx, 1]
                hit = bool(((yb <= ly + 2.5) & (yb + h >= ly - 0.3)).any())
            if hit: removed[t[7]] += 1; log.append([round(x, 1), round(z, 1), t[7]])
            else: out.append(t)
        J["tiles"][tk] = out; kept += len(out)
    json.dump(J, open(os.path.join(DATA, "trees.json"), "w"), separators=(",", ":"))
    print("trees removed", dict(removed), "kept", kept)
    # ---- 画面の小物
    G = Geo(DATA); S = G.S
    clear = {}; stats = collections.Counter(); objlog = []
    for c in S["chunks"]:
        lay = c["layer"]
        if lay not in ("frn", "cat", "veg"): continue   # 電停・バス停（stop）は残す（ホームが車線に近いだけで、消すとホームが欠ける）
        if lay == "veg" and (c.get("nrm") is not None or c.get("mat") == "color"): continue   # 画面では使わない（木は Trees が作る）
        if c.get("mat") == "signs": continue
        V = G.pos(c); n = len(V) // 3
        if n == 0: continue
        V = V[:n * 3]
        d, ix = tr.query(V[:, [0, 2]], distance_upper_bound=R_BAND)
        if not np.isfinite(d).any(): continue
        ly = np.where(np.isfinite(d), P[np.minimum(ix, len(P) - 1), 1], np.nan)
        inh = (V[:, 1] > ly + 0.25) & (V[:, 1] < ly + 3.0)
        core = np.isfinite(d) & (d < R_OBJ) & inh
        band = np.isfinite(d) & (d < R_BAND) & (V[:, 1] > ly - 0.5) & (V[:, 1] < ly + 3.5)
        if not core.any(): continue
        # 物ごと（頂点の位置を共有する三角形）
        key = np.round(V * 200).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel()
        parent = np.arange(n)
        def find(a):
            while parent[a] != a: parent[a] = parent[parent[a]]; a = parent[a]
            return a
        first = {}
        for v in range(n * 3):
            t = v // 3; k = inv[v]
            if k in first:
                ra, rb = find(t), find(first[k])
                if ra != rb: parent[ra] = rb
            else: first[k] = t
        roots = np.array([find(t) for t in range(n)])
        tri_core = core.reshape(-1, 3).any(1); tri_band = band.reshape(-1, 3).any(1)
        kill = np.zeros(n, bool)
        for r in np.unique(roots[tri_core]):
            m = roots == r; pts = V.reshape(-1, 3, 3)[m].reshape(-1, 3)
            ext = max(np.ptp(pts[:, 0]), np.ptp(pts[:, 2]))
            if ext < 6.0: kill |= m; stats[lay + ":obj"] += 1
            else: kill |= m & tri_band; stats[lay + ":part"] += 1
            if len(objlog) < 20000: objlog.append([lay, c.get("mat"), round(float(pts[:, 0].mean()), 1), round(float(pts[:, 2].mean()), 1), round(float(ext), 1), round(float(np.ptp(pts[:, 1])), 1)])
        if kill.any():
            clear[f"{c['file']}:{c['pos']}"] = np.where(kill)[0].tolist(); stats[lay + ":tris"] += int(kill.sum())
    json.dump({"v": 1, "note": "v107: 車道の上の小物（電柱・標識・柵・架線柱・植え込み）。チャンク file:pos ごとに潰す三角形の番号（road_clear.py）", "chunks": clear},
              open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    json.dump({"trees": log, "objs": objlog}, open("/tmp/road_clear_log.json", "w"))
    print("objects", dict(stats))


if __name__ == "__main__":
    main()
