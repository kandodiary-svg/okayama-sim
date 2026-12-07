"""v127: 車線の無い行き止まりの道の切れ端（宙に浮いた板とその縁の壁）を消す。

症状: s7 (2860,380) の山の折り返しで、車線の無い 38.6〜40.1m の道の切れ端が、すぐ横の下の道（33m）より 5m 高い所で行き止まり、
      縁から地面までの壁（EdgeWall）が脚のように立って、宙に浮いた箱に見えていた。
直し方: 箱の中の道路・標示の三角形のうち、中心が YMIN より高く、どの車線・交差点の線からも DMIN m 以上離れたものを clear.json で消す。
使い方: python3 stub_kill.py <data_dir> x0 z0 x1 z1 YMIN [DMIN=3]
"""
import os, sys, json
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from lane_to_surface import raw_tris


def main():
    DATA = sys.argv[1]; x0, z0, x1, z1, ymin = map(float, sys.argv[2:7]); dmin = float(sys.argv[7]) if len(sys.argv) > 7 else 3.0
    T = load(DATA)
    AP = np.vstack([e["p"] for LL in (T["lanes"], T["conns"]) for e in LL
                    if e["p"][:, 0].max() > x0 - 50 and e["p"][:, 0].min() < x1 + 50 and e["p"][:, 2].max() > z0 - 50 and e["p"][:, 2].min() < z1 + 50])
    kd = cKDTree(AP[:, [0, 2]])
    RT, CL = raw_tris(DATA, (x0, z0, x1, z1), layers=("road", "mark", "skirt", "cutface"))
    n = 0
    for lay, key, k, killed, P in RT:
        c = P.mean(0)
        top = c[1] if lay in ("road", "mark") else P[:, 1].max()   # 縁の幕・切土の面は上の縁で見る
        if killed or not (x0 < c[0] < x1 and z0 < c[2] < z1) or top <= ymin: continue
        if kd.query(c[[0, 2]])[0] < dmin: continue
        CL["chunks"].setdefault(key, []).append(int(k)); n += 1
    json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    print("killed", n)
    # 走行格子: 車線から離れた、YMIN より高い道の升は地面の高さの「道でない升」に（画面は平らな路面の三角形を、走行格子に同じ高さの道があると消さずに残す）
    import rail_clearance as RC
    RC.DATA = DATA; RC.OUT = DATA; D = RC.load_drive(); s_ = D["s"]; H = D["H"]; K = np.frombuffer(D["raw"][2 * D["n"]:3 * D["n"]], np.uint8).reshape(s_["nz"], s_["nx"]).copy(); nc = 0
    for j in range(int((z0 - s_["z0"]) / s_["step"]), int((z1 - s_["z0"]) / s_["step"]) + 1):
        for i in range(int((x0 - s_["x0"]) / s_["step"]), int((x1 - s_["x0"]) / s_["step"]) + 1):
            x = s_["x0"] + (i + 0.5) * s_["step"]; z = s_["z0"] + (j + 0.5) * s_["step"]
            if K[j, i] not in (1, 2) or H[j, i] / 100 <= ymin or kd.query([x, z])[0] < dmin: continue
            H[j, i] = int(round(float(RC.ground_at(D, x, z)) * 100)); K[j, i] = 0; nc += 1
    raw = bytearray(D["raw"]); raw[2 * D["n"]:3 * D["n"]] = K.tobytes(); D["raw"] = bytes(raw); RC.save_drive(D)
    sc = json.load(open(os.path.join(DATA, "scene.json"))); sf = sc["files"].get("drive")
    if sf: sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt")); json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)
    print("drive cells cleared", nc)


if __name__ == "__main__":
    main()
