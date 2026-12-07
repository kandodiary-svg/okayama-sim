"""v128: 坂の頂上で、PLATEAU の路面が高さの違う何枚もの板（0.3〜0.5m の段・縁の壁・すき間）に分かれた道を、車線の高さの 1 枚の面にそろえる。

症状: s9 (-2655,-3770) 山陽道の脇の坂道（2 車線、40→42.4→37m）。頂上の路面が、北の板（42.5m）・南の丸い板（42.0m）・東の低い板に分かれ、
      その間に段・縦の壁・すき間（地面が見える）があった。道路のなめらかな面（road_dem.bin、4m 格子）も 2 枚の板を拾って横に傾き、
      置き直しても段が残っていた。車線の高さと元の地形は合っている（坂は本物）。
直し方: 1. 指定した車線（0.5m おき）から、各地点の高さ T(x,z) = 近い車線の点の距離の重み付き平均（横はほぼ水平）を作る。
        2. road_dem.bin の地上の段（段 0）で、車線から W m 以内かつ今の高さが T から 1.5m 以内の点を T に置き直す（使える点にする）。
           ほかの段で同じ点が T から 2.5m 以内なら使えない点にする（別の板へ引かれないように）。
        3. 車線から FW m 以内で、T から 1.2m 以内の路面（消していない元の路面・穴埋め）が無く、まわりを路面に囲まれた（閉じ演算 CK 升）0.25m 升を、T − 0.02m の穴埋め（roadfix）でふさぐ。
使い方: python3 slope_road_fix.py <data_dir> x0 z0 x1 z1 車線番号... [W=5] [FW=2.6]（W・FW は環境変数 SR_W・SR_FW）
        SR_NOCLOSE=1: 囲まれていない切れ目も（車線から FW m 以内なら）埋める。
"""
import os, sys, json, zlib, struct
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
import lane_to_surface as LT
import rfpack


def dens(p, st=0.5):
    out = [p[0]]
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.ceil(np.hypot(b[0] - a[0], b[2] - a[2]) / st)))
        for k in range(1, n + 1): out.append(a + (b - a) * k / n)
    return np.array(out)


def main():
    DATA = sys.argv[1]; box = tuple(map(float, sys.argv[2:6])); ids = [int(v) for v in sys.argv[6:]]
    W = float(os.environ.get("SR_W", 5)); FW = float(os.environ.get("SR_FW", 2.6)); CK = int(os.environ.get("SR_CK", 13))
    T = load(DATA); P = np.vstack([dens(np.asarray(T["lanes"][i]["p"], float)) for i in ids])
    P = P[(P[:, 0] > box[0] - 10) & (P[:, 0] < box[2] + 10) & (P[:, 2] > box[1] - 10) & (P[:, 2] < box[3] + 10)]
    tr = cKDTree(P[:, [0, 2]])

    def tgt(x, z):
        d, j = tr.query(np.c_[np.ravel(x), np.ravel(z)], k=8); w = 1 / np.maximum(d, 0.3) ** 2
        return (P[j, 1] * w).sum(1) / w.sum(1), d[:, 0]

    def inbox(x, z): return box[0] <= x <= box[2] and box[1] <= z <= box[3]

    # 2. road_dem
    dp = os.path.join(DATA, "road_dem.bin"); raw = zlib.decompress(open(dp, "rb").read()); nl = struct.unpack("<i", raw[:4])[0]; o = 4; L = []
    for l in range(nl):
        x0, z0, nx, nz, st = struct.unpack("<5i", raw[o:o + 20]); o += 20; nn = nx * nz
        H = np.cumsum(np.frombuffer(raw, "<i2", nn, o).reshape(nz, nx).astype(np.int32), 1); o += 2 * nn
        V = np.unpackbits(np.frombuffer(raw, np.uint8, (nn + 7) // 8, o))[:nn].reshape(nz, nx).astype(bool); o += (nn + 7) // 8
        L.append([x0, z0, nx, nz, st, H, V])
    ns = no = 0
    x0, z0, nx, nz, st, H, V = L[0]
    for j in range(max(0, int((box[1] - z0) // st)), min(nz, int((box[3] - z0) // st) + 2)):
        for i in range(max(0, int((box[0] - x0) // st)), min(nx, int((box[2] - x0) // st) + 2)):
            x = x0 + i * st; z = z0 + j * st
            if not inbox(x, z): continue
            t, d = tgt(x, z); t = float(t[0])
            if d[0] > W: continue
            if V[j, i] and abs(H[j, i] / 100 - t) > 1.5: continue
            H[j, i] = int(round(t * 100)); V[j, i] = True; ns += 1
            for l2 in L[1:]:
                a0, b0, anx, anz, ast, H2, V2 = l2; ii = (x - a0) // ast; jj = (z - b0) // ast
                if 0 <= ii < anx and 0 <= jj < anz and (x - a0) % ast == 0 and (z - b0) % ast == 0 and V2[jj, ii] and abs(H2[jj, ii] / 100 - t) < 2.5: V2[jj, ii] = False; no += 1
    out = [struct.pack("<i", nl)]
    for x0, z0, nx, nz, st, H, V in L:
        fill = H.copy()
        for r in range(nz):
            mm = V[r]
            if not mm.any(): continue
            idx = np.where(mm, np.arange(nx), -1); np.maximum.accumulate(idx, out=idx); idx[idx < 0] = np.argmax(mm); fill[r] = fill[r][idx]
        out.append(struct.pack("<5i", x0, z0, nx, nz, st) + np.diff(fill, axis=1, prepend=0).astype("<i2").tobytes() + np.packbits(V.ravel()).tobytes())
    open(dp, "wb").write(zlib.compress(b"".join(out), 9)); print("road_dem set", ns, "other levels off", no)

    # 2b. SR_UNKILL=1: 車線から FW m 以内で、T から 1.5m 以内（なめらかな面へ置ける）の消した路面・標示の三角形を戻す
    #     （枝道の路面が車線より 1m 高く、交差点の中の三角形が「車線より高い」として消され穴になっていた s1）
    if os.environ.get("SR_UNKILL"):
        RK, CL0 = LT.raw_tris(DATA, box, layers=("road", "mark")); nu = 0
        for lay, key, k, killed, Pt in RK:
            if not killed: continue
            c = Pt.mean(0); t, d = tgt(c[0], c[2])
            if d[0] > FW or np.abs(Pt[:, 1] - t[0]).max() > 1.5 or np.ptp(Pt[:, 1]) > 0.4: continue
            CL0["chunks"][key] = [v for v in CL0["chunks"][key] if v != k]; nu += 1
        json.dump(CL0, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":")); print("unkilled", nu)
    # 3. すき間
    RT, CL = LT.raw_tris(DATA, (box[0] - 3, box[1] - 3, box[2] + 3, box[3] + 3), layers=("road",))
    RF = rfpack.load(DATA); tris = [t[4] for t in RT if not t[3]]
    for f, arr in RF["tri"].items():
        q = np.asarray(arr, float).reshape(-1, 3, 3)
        if not len(q): continue
        cx = q[:, :, 0].mean(1); cz = q[:, :, 2].mean(1); m = (cx > box[0] - 3) & (cx < box[2] + 3) & (cz > box[1] - 3) & (cz < box[3] + 3)
        tris += list(q[m])
    Sg = 0.25; gx = int((box[2] - box[0]) / Sg); gz = int((box[3] - box[1]) / Sg)
    Xc = box[0] + (np.arange(gx) + 0.5) * Sg; Zc = box[1] + (np.arange(gz) + 0.5) * Sg
    XX, ZZ = np.meshgrid(Xc, Zc); Tg, Dg = tgt(XX, ZZ); Tg = Tg.reshape(gz, gx); Dg = Dg.reshape(gz, gx)
    cov = np.zeros((gz, gx), bool)
    for Pt in tris:
        a_, b_, c_ = Pt
        i0 = int((Pt[:, 0].min() - box[0]) / Sg); i1 = int((Pt[:, 0].max() - box[0]) / Sg) + 1; j0 = int((Pt[:, 2].min() - box[1]) / Sg); j1 = int((Pt[:, 2].max() - box[1]) / Sg) + 1
        i0, j0 = max(i0, 0), max(j0, 0); i1, j1 = min(i1 + 1, gx), min(j1 + 1, gz)
        if i0 >= i1 or j0 >= j1: continue
        I, J = np.meshgrid(np.arange(i0, i1), np.arange(j0, j1)); X = Xc[I]; Z = Zc[J]
        d = (b_[2] - c_[2]) * (a_[0] - c_[0]) + (c_[0] - b_[0]) * (a_[2] - c_[2])
        if abs(d) < 1e-9: continue
        l1 = ((b_[2] - c_[2]) * (X - c_[0]) + (c_[0] - b_[0]) * (Z - c_[2])) / d; l2 = ((c_[2] - a_[2]) * (X - c_[0]) + (a_[0] - c_[0]) * (Z - c_[2])) / d; l3 = 1 - l1 - l2
        y = l1 * a_[1] + l2 * b_[1] + l3 * c_[1]
        m = (l1 >= -0.01) & (l2 >= -0.01) & (l3 >= -0.01) & (np.abs(y - Tg[J, I]) < 1.2); cov[J[m], I[m]] = True
    from scipy.ndimage import binary_closing
    need = (binary_closing(cov, np.ones((CK, CK))) if not os.environ.get("SR_NOCLOSE") else True) & (Dg <= FW) & ~cov; add = {}; e = Sg / 2 + 0.03   # 道の外側の縁は伸ばさない（升の段々になる）。v134 SR_NOCLOSE=1: 車線の FW m 以内なら囲まれていなくても埋める（路面と持ち上げた床の間の切れ目 e1 南）
    for j, i in zip(*np.where(need)):
        x = Xc[i]; z = Zc[j]; f = "road@" + f"{int(np.floor(x / 800))}_{int(np.floor(z / 800))}"
        ys = [float(tgt(x + dx, z + dz)[0][0]) - 0.02 for dx, dz in ((-e, -e), (e, -e), (e, e), (-e, e))]
        A, B, C, D = [(x + dx, y, z + dz) for (dx, dz), y in zip(((-e, -e), (e, -e), (e, e), (-e, e)), ys)]
        add.setdefault(f, [])
        for v in (A, B, C, A, C, D): add[f] += [round(v[0], 3), round(v[1], 3), round(v[2], 3)]
    for f, v in add.items(): RF["tri"][f] = list(RF["tri"].get(f, [])) + v
    rfpack.save(DATA, RF); print("gap cells filled", int(need.sum()))


if __name__ == "__main__":
    main()
