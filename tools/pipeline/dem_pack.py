"""v114: 道路のなめらかな高さの面（road_dem.py の段ごとの H）を、画面が使う data/road_dem.bin へ詰める（4m 格子）。

画面（app.js の GroundDrape）は、道路の面・白線・舗装の帯・穴埋めの頂点のうち、いずれかの段の面から 1.2m 以内のものを
いちばん近い段の面の高さへ置く（0.5m 以内はそのまま面へ、0.5〜1.2m は少しずつ）。PLATEAU の路面の小さな折れ・段・浮き沈みした白線が消える。
段ごとに使える格子点: H がある・その段の車線の点から NEAR m 以内・ほかの段の車線の点で
  格子点の高さから 2.5m 以内のものが 6m 以内に無い（高さの違う段どうしをつなぐ坂のあたりは置かない。真上の高架・真下の道は関係ない）
形式（deflate）: int32 段の数 → 段ごとに int32 x0, z0, nx, nz, step(m)・int16 の高さ（cm。行ごとに x 方向の差。使えない点は差 0）・使える点のビット列（packbits）
使い方: python3 dem_pack.py <data_dir>   （road_dem.py の後。ROAD_DEM= で H の場所）
"""
import os, sys, zlib, struct
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from road_dem import level_ctx, lane_points

STEP = 4; NEARS = {"G": 9.0, "A": 7.0, "B": 7.0}; BAD = 6.0; BADH = 2.5


def main():
    DATA = sys.argv[1]; d = np.load(os.environ.get("ROAD_DEM", "/tmp/w/road_dem.npz"))
    x0 = int(d["x0"]); z0 = int(d["z0"]); nx = int(d["nx"]); nz = int(d["nz"])
    T, cls = level_ctx(DATA)
    PA = lane_points(T, cls)               # 自分の段の点（交差点の中の線も）
    PL = lane_points(T, cls, conns=False)  # ほかの段の点（車線だけ。高さの違う道を結ぶ交差点の中の線は宙を通ることがある）
    gx0 = int(np.floor(x0 / STEP)) * STEP; gz0 = int(np.floor(z0 / STEP)) * STEP
    gnx = (x0 + nx - gx0) // STEP + 1; gnz = (z0 + nz - gz0) // STEP + 1
    X, Z = np.meshgrid(gx0 + STEP * np.arange(gnx), gz0 + STEP * np.arange(gnz))
    i = X.ravel() - x0; j = Z.ravel() - z0; inn = (i >= 0) & (j >= 0) & (i < nx) & (j < nz)
    layers = []
    for s in "GAB":
        if "H_" + s not in d.files: continue
        H = d["H_" + s]; hv = np.full(X.size, np.nan)
        v = H[j[inn], i[inn]].astype(float); v[v == -32768] = np.nan; hv[inn] = v / 100
        ok = np.isfinite(hv); P = np.c_[X.ravel(), Z.ravel()][ok]
        dg, _ = cKDTree(PA[s][:, [0, 2]]).query(P, distance_upper_bound=NEARS[s])
        OT = np.vstack([PL[t] for t in "GAB" if t != s])   # 橋の床版の上（S）は画面側で BridgeKit.covers を見て避ける
        db, ib = cKDTree(OT[:, [0, 2]]).query(P, k=24, distance_upper_bound=BAD)
        hb = np.where(np.isfinite(db), OT[np.minimum(ib, len(OT) - 1), 1], np.inf)
        bad = (np.abs(hb - hv[ok][:, None]) < BADH).any(1)
        V = np.zeros(X.size, bool); V[np.where(ok)[0][np.isfinite(dg) & ~bad]] = True
        print(s, "valid pts", int(V.sum()), "(H present", int(ok.sum()), ")", flush=True)
        Vg = V.reshape(gnz, gnx); fill = np.where(V, np.round(np.nan_to_num(hv) * 100), 0).astype(np.int32).reshape(gnz, gnx)
        if not Vg.any(): continue
        rj = np.where(Vg.any(1))[0]; ri = np.where(Vg.any(0))[0]   # 使える点の範囲だけ
        Vg = Vg[rj[0]:rj[-1] + 1, ri[0]:ri[-1] + 1]; fill = fill[rj[0]:rj[-1] + 1, ri[0]:ri[-1] + 1]
        lx0 = gx0 + STEP * int(ri[0]); lz0 = gz0 + STEP * int(rj[0]); lnz, lnx = Vg.shape
        for r in range(lnz):   # 使えない点は前の値のまま（差 0）
            m = Vg[r]
            if not m.any(): continue
            idx = np.where(m, np.arange(lnx), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(m)
            fill[r] = fill[r][idx]
        dd = np.diff(fill, axis=1, prepend=0).astype(np.int16)
        layers.append(struct.pack("<5i", lx0, lz0, lnx, lnz, STEP) + dd.tobytes() + np.packbits(Vg.ravel()).tobytes())
    raw = struct.pack("<i", len(layers)) + b"".join(layers)
    out = os.path.join(DATA, "road_dem.bin"); open(out, "wb").write(zlib.compress(raw, 9))
    print("wrote", out, os.path.getsize(out))


if __name__ == "__main__":
    main()
