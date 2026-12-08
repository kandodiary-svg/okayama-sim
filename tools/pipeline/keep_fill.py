"""v135: 2 本の道（上下線など）の間に開いた細い穴（地面が見える）を、両側の「見えている路面」の高さにぴったり合わせた板でふさぐ。

症状: 首部大橋の西の端 (-2001,-1908)。上下線の間の 1〜2m の切れ目が、道の真ん中の四角い穴（下の地面とコンクリートの壁）に見えた。
      slope_road_fix.py で車線の高さの埋め物を置くと、アプリがなめらかな面（4m 格子）へ寄せるため、橋の縦断に合わせた片側の路面
      （9.37m で一定）とは 0.12〜0.29m ずれ、縁に細い壁・段が残った。
直し方: 1. アプリ（REPL）で、上から見た一番上の面の名前と高さを 0.25m 升で取る（/tmp/w/scan.js の出力 JSON）。
        2. 一番上が地面で、4 方向（縦・横・斜め 2 本）のうち 2 つ以上で両側 R m 以内に路面があり、その路面より 0.3m 以上低い升を「穴」とする。
        3. 穴の高さは、まわりの路面の高さを境界にしたラプラス方程式の解（両側の縁の高さをなめらかにつなぐ）。
        2b. 穴から 2 升以内の地面の升も穴に入れる（3 回くり返す）（縁で判定に漏れて小さな穴が残った）。
        4. 穴と、その 1 升外側（縁の下に隠れる）に、升の角の高さ − 0.015m の板を置く。roadfix.json の "keep"（ファイルごとの x,y,z の並び）。
           アプリは keep を持ち上げ・橋・なめらかな面のどれにも寄せず、そのままの高さで描く（RoadFix.tris、?norfkeepfill=1 で無効）。
使い方: python3 keep_fill.py <data_dir> <scan.json> x0 z0 x1 z1 step [R=3]（scan は同じ x0 z0 x1 z1 step で取ったもの。
        穴を探す範囲は KF_BOX=x0,z0,x1,z1 で狭められる。KF_BOX は ; で複数。KF_UNK=範囲 では名前の無い面（床版の中央帯）も低ければ穴にする。KF_PIT=範囲 では路面に囲まれた 0.3m（KF_DEPTH）以上のくぼみを穴にする。
        KF_ROADN=名前,... で路面として扱う名前を足す（scan.js は名前の無い面を p:親の名前 と書く））
"""
import os, sys, json
import numpy as np
from scipy.ndimage import binary_dilation
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rfpack

ROAD = {"road": 0.0, "mark": -0.03, "roadcap": 0.0, "roadhole": 0.0, "roadfix": 0.0}


def main():
    DATA, scan = sys.argv[1], sys.argv[2]; x0, z0, x1, z1, st = map(float, sys.argv[3:8]); R = float(sys.argv[8]) if len(sys.argv) > 8 else 3.0
    s = open(scan).read().strip().splitlines()[-1]; J = json.loads(s)
    if isinstance(J, str): J = json.loads(J)
    g = J["g"]; xs = np.arange(x0, x1 + 1e-6, st); zs = np.arange(z0, z1 + 1e-6, st); nx, nz = len(xs), len(zs); assert len(g) == nx * nz, (len(g), nx, nz)
    N = np.array([t[0] for t in g]).reshape(nz, nx); Y = np.array([t[1] for t in g], float).reshape(nz, nx)
    for n in os.environ.get("KF_ROADN", "").split(","):
        if n: ROAD[n] = 0.0   # KF_ROADN=p:liftdeck,p:bridgekit: 名前の無い面（親の名前）も路面として扱う
    road = np.isin(N, list(ROAD)); Yr = np.where(road, Y + np.vectorize(lambda n: ROAD.get(n, 0.0))(N), np.nan)
    ground = N == "ground"
    XX, ZZ = np.meshgrid(xs, zs)

    def boxes(v, dflt):   # "x0,z0,x1,z1;x0,z0,x1,z1" → 升の範囲
        m = np.zeros_like(XX, bool)
        for b in (v.split(";") if v else ([] if dflt is None else [dflt])):
            b = [float(t) for t in b.split(",")] if isinstance(b, str) else b; m |= (XX >= b[0]) & (XX <= b[2]) & (ZZ >= b[1]) & (ZZ <= b[3])
        return m
    inb = boxes(os.environ.get("KF_BOX", ""), [x0, z0, x1, z1])
    # KF_UNK=x0,z0,x1,z1[;...]: その範囲では名前の無い面（床版の中央帯など）も、高い側の路面より 0.15m 以上低ければ穴に入れる
    unk = boxes(os.environ.get("KF_UNK", ""), None); ground = ground | ((N == "?") & unk); inb = inb | unk
    # KF_PIT=範囲: その中のどの升も、縦・横・斜めの 2 方向以上で両側 R m 以内に 0.3m 以上高い路面があれば穴（路面のくぼみに見えた橋の端の箱 R53 (134,-631)）
    pit = boxes(os.environ.get("KF_PIT", ""), None)
    DEP = float(os.environ.get("KF_DEPTH", 0.3))   # くぼみの深さの下限（b71 は 0.27m）
    k = int(round(R / st)); hole = np.zeros_like(road)
    for j, i in zip(*np.where(pit)):
        pairs = 0
        for di, dj in ((1, 0), (0, 1), (1, 1), (1, -1)):
            nh = 0
            for sgn in (1, -1):
                for t in range(1, k + 1):
                    ii, jj = i + sgn * di * t, j + sgn * dj * t
                    if not (0 <= ii < nx and 0 <= jj < nz): break
                    if road[jj, ii] and Yr[jj, ii] > Y[j, i] + DEP: nh += 1; break
            pairs += nh == 2
        if pairs >= 2: hole[j, i] = True
    from scipy.ndimage import maximum_filter
    hmax = maximum_filter(np.where(road, Yr, -1e9), size=5)
    for _ in range(4): hole |= binary_dilation(hole, np.ones((3, 3))) & pit & (Y < hmax - DEP)   # くぼみの縁の升（判定に漏れた低い升が境界になり、板が下へ引かれた）
    for j, i in zip(*np.where(ground & inb & ~pit)):
        pairs = 0; ys = []
        for di, dj in ((1, 0), (0, 1), (1, 1), (1, -1)):
            hit = []
            for sgn in (1, -1):
                for t in range(1, k + 1):
                    ii, jj = i + sgn * di * t, j + sgn * dj * t
                    if not (0 <= ii < nx and 0 <= jj < nz): break
                    if road[jj, ii]: hit.append(Yr[jj, ii]); break
            if len(hit) == 2: pairs += 1; ys += hit
        if pairs >= 2 and (Y[j, i] < max(ys) - 0.15 if N[j, i] == "?" else Y[j, i] < min(ys) - 0.3): hole[j, i] = True   # 名前の無い面は、高い側の路面より低ければ（低い側の路面との間は板が上に乗る）
    for _ in range(3): hole |= binary_dilation(hole, np.ones((5, 5))) & ground & inb & ((N == "ground") | unk)   # 穴の縁で 2 方向の判定に漏れた地面の升（小さな残り穴になった）
    road = road & ~hole
    print("hole cells", int(hole.sum()))
    if not hole.any(): return
    # ラプラス（境界 = 路面の升の高さ、ほかの升は使わない）
    F = np.where(road, Yr, np.nan); H = hole.copy(); F[H] = np.nanmean(Yr[binary_dilation(H, np.ones((3, 3))) & road])
    for _ in range(3000):
        acc = np.zeros_like(F); cnt = np.zeros_like(F)
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            S = np.roll(np.roll(F, dj, 0), di, 1); ok = ~np.isnan(S); acc[ok] += S[ok]; cnt[ok] += 1
        new = np.where(H & (cnt > 0), acc / np.maximum(cnt, 1), F)
        if np.nanmax(np.abs(new - F)) < 1e-4: F = new; break
        F = new
    fill = binary_dilation(H, np.ones((3, 3))) & (H | road)

    def corner(i, j):   # 升 (i,j) の左下の角 = まわり 4 升の中心の平均（使える升だけ）
        v = [F[jj, ii] for ii in (i - 1, i) for jj in (j - 1, j) if 0 <= ii < nx and 0 <= jj < nz and not np.isnan(F[jj, ii]) and (H[jj, ii] or road[jj, ii])]
        return float(np.mean(v)) if v else None
    RF = rfpack.load(DATA); KP = RF.setdefault("keep", {}); n = 0; h = st / 2
    for j, i in zip(*np.where(fill)):
        x, z = xs[i], zs[j]; c = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]
        if any(v is None for v in c): continue
        A, B, C, D = [(x + dx, y - 0.015, z + dz) for (dx, dz), y in zip(((-h, -h), (h, -h), (h, h), (-h, h)), c)]
        f = "road@" + f"{int(np.floor(x / 800))}_{int(np.floor(z / 800))}"; KP.setdefault(f, [])
        for v in (A, B, C, A, C, D): KP[f] += [round(v[0], 3), round(v[1], 3), round(v[2], 3)]
        n += 1
    rfpack.save(DATA, RF); print("keep cells", n, "files", {f: len(v) // 9 for f, v in KP.items()})


if __name__ == "__main__":
    main()
