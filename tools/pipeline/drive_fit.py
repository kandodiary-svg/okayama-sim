"""v107: 走行格子（geo_drive.txt。自分の車・歩く人・木や柱を立てる高さ）を、車線の高さ（= 画面の路面。lane_surface.py で合わせた）に合わせる。

症状: 高架・橋の上で自分の車が路面に沈み込む／浮き上がる。走行格子（2m 升・上の段 1 つ）の高さが、画面の路面と
      0.3m 以上違う点が車線沿いに 2.5 万点あった（車線を路面に合わせた後）。
やり方: 各升の中心から 3m 以内の車線・交差点の中の線の点（1m おき）を、升の段（下の段 H・上の段 up）のうち近い方
      （差 2m 未満）に振り分け、距離の重み付きの平均の高さをその段の高さにする。
      上の段が無い升で、車線が下の段より 2.0m 以上高い所を通る時は上の段を足す（橋の上の道）。
      下の段より低い所を通る車線（地下・切り通し）は扱わない（段は 2 つまで）。
使い方: python3 drive_fit.py <data_dir>
"""
import json, os, sys, zlib, base64
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load

R = 3.0; LEV = 2.0; UPMIN = 2.0


def dens(p, step=1.0):
    out = [p[:1]]
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / step)); t = (np.arange(1, n + 1) / n)[:, None]; out.append(a + (b - a) * t)
    return np.vstack(out)


def main():
    DATA = sys.argv[1]
    T = load(DATA)
    P = np.vstack([dens(np.asarray(e["p"], float)) for L in (T["lanes"], T["conns"]) for e in L if len(e["p"]) >= 2])
    tr = cKDTree(P[:, [0, 2]])
    sys.argv = [sys.argv[0], DATA]
    import rail_clearance as RC
    RC.DATA = DATA; RC.OUT = DATA
    D = RC.load_drive(); s = D["s"]; nx, nz, st = s["nx"], s["nz"], s["step"]
    H = D["H"]; UM = {int(u): k for k, u in enumerate(D["ui"])}; uh = D["uh"].copy()
    # 車線の近くの升
    I = np.floor((P[:, 0] - s["x0"]) / st).astype(int); J = np.floor((P[:, 2] - s["z0"]) / st).astype(int)
    cells = set()
    rr = int(np.ceil(R / st))
    for di in range(-rr, rr + 1):
        for dj in range(-rr, rr + 1):
            ii = I + di; jj = J + dj; ok = (ii >= 0) & (jj >= 0) & (ii < nx) & (jj < nz)
            cells.update((jj[ok] * nx + ii[ok]).tolist())
    cells = np.array(sorted(cells))
    cx = s["x0"] + (cells % nx + 0.5) * st; cz = s["z0"] + (cells // nx + 0.5) * st
    nb = tr.query_ball_point(np.c_[cx, cz], R)
    nlo = nup = nadd = 0; dlo = []; add = []
    for q, x, z, idx in zip(cells, cx, cz, nb):
        if not idx: continue
        idx = np.array(idx); y = P[idx, 1]; w = 1.0 / (np.hypot(P[idx, 0] - x, P[idx, 2] - z) ** 3 + 0.05)   # 近い車線の点ほど強く（平均で隣の車線の高さが混ざらないよう）
        j, i = divmod(int(q), nx)
        h = H[j, i] / 100.0; u = UM.get(int(q)); hu = uh[u] / 100.0 if u is not None else None
        to_lo = np.abs(y - h) < LEV
        if hu is not None:
            to_up = (np.abs(y - hu) < np.abs(y - h)) & (np.abs(y - hu) < LEV); to_lo &= ~to_up
            if to_up.any():
                v = float((y[to_up] * w[to_up]).sum() / w[to_up].sum())
                if abs(v - hu) > 0.02: uh[u] = int(round(v * 100)); nup += 1
        else:
            hi = y > h + UPMIN
            if hi.any():
                v = float((y[hi] * w[hi]).sum() / w[hi].sum()); add.append((int(q), int(round(v * 100)))); nadd += 1
        if to_lo.any():
            v = float((y[to_lo] * w[to_lo]).sum() / w[to_lo].sum())
            if abs(v - h) > 0.02: dlo.append(v - h); H[j, i] = int(round(v * 100)); nlo += 1
    print("cells", len(cells), "lower level changed", nlo, "upper changed", nup, "upper added", nadd,
          "lower |change| >0.3:", int((np.abs(np.array(dlo)) > 0.3).sum()) if dlo else 0)
    D["H"] = H; D["uh"] = uh
    RC.save_drive(D)
    if add:
        raw = bytearray(zlib.decompress(base64.b64decode(open(os.path.join(DATA, "geo_drive.txt")).read().strip())))
        o = D["o"]; c = s["up"]
        ui = np.concatenate([np.frombuffer(bytes(raw[o:o + 4 * c]), np.int32), np.array([a[0] for a in add], np.int32)])
        uhh = np.concatenate([np.frombuffer(bytes(raw[o + 4 * c:o + 6 * c]), np.int16), np.array([a[1] for a in add], np.int16)])
        uk = np.concatenate([np.frombuffer(bytes(raw[o + 6 * c:o + 7 * c]), np.uint8), np.ones(len(add), np.uint8)])
        raw = bytes(raw[:o]) + ui.tobytes() + uhh.tobytes() + uk.tobytes() + bytes(raw[o + 7 * c:])
        open(os.path.join(DATA, "geo_drive.txt"), "w").write(base64.b64encode(zlib.compress(raw, 9)).decode())
        sc = json.load(open(os.path.join(DATA, "scene.json"))); sc["drive"]["up"] = int(len(ui))
        sf = sc["files"].get("drive")
        if sf: sf["raw"] = len(raw); sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt"))
        json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
