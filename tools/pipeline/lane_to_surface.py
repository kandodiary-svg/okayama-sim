"""v125: 車線の高さを、車線の下の PLATEAU の路面（消した三角形も含めた元の面）へ戻す。消した路面の三角形は戻し、
車線に沿った舗装の帯（lift.json t=1）と走行格子（道の升）も同じだけ動かす。

症状: 百間川の堤防の上の道 (6510,72) で、2 本の車線が 70m にわたり 6.89m の平らなこぶになっていた（PLATEAU の路面は 5.9→5.2→4.9m と
      なだらかに下る）。こぶの所の路面の三角形は「車線より低い」として消され（orphan_road）、代わりに車線の高さ 6.84m の舗装の帯が
      敷かれていたが、両端と縁に元の路面（5.2m）・白線・縦の板が残り、帯の縁の壁と一緒にぎざぎざに見えた。
直し方: 車線の 1m おきの点で、真下の元の路面の高さ（なければ前後から補う）を出し、差が DMIN（0.4m）を超える区間（両端は 10m かけて
      元へつなぐ）だけ高さを置き換える。新しい高さの 0.35m 以内に入る消した三角形（道路・標示）は clear.json から外す。
      その車線に沿った帯・穴埋めの三角形（roadfix）・路面の合わせ込み（conform.bin）は、点ごとに車線の高さの変化だけ動かす。走行格子の道の升（車線の 3m 以内で、古い車線の高さ ±0.3m）も動かす。
使い方: python3 lane_to_surface.py <data_dir> <車線番号...>
"""
import os, sys, json, zlib, base64
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save
from surface_lib import Geo
import rail_clearance as RC

DMIN = 0.4; BLEND = 10.0


def raw_tris(DATA, box, layers=("road", "mark")):
    sc = json.load(open(os.path.join(DATA, "scene.json"))); G = Geo(DATA); CL = json.load(open(os.path.join(DATA, "clear.json")))
    x0, z0, x1, z1 = box; out = []
    for c in sc["chunks"]:
        if c["layer"] not in layers: continue
        V = G.pos(c); n = len(V) // 3
        if not n: continue
        Tr = V[:n * 3].reshape(-1, 3, 3); cx = Tr[:, :, 0].mean(1); cz = Tr[:, :, 2].mean(1)
        m = np.where((cx > x0) & (cx < x1) & (cz > z0) & (cz < z1))[0]
        if not len(m): continue
        key = c["file"] + ":" + str(c["pos"]); kl = set(CL["chunks"].get(key, []))
        for k in m: out.append((c["layer"], key, int(k), k in kl, Tr[k]))
    return out, CL


def surf_at(T, x, z):
    best = []
    for t in T:
        P = t[4]; a, b, c = P
        d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if abs(d) < 1e-9: continue
        l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d; l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; l3 = 1 - l1 - l2
        if min(l1, l2, l3) >= -1e-6: best.append(l1 * a[1] + l2 * b[1] + l3 * c[1])
    return best


def main():
    DATA = sys.argv[1]; ids = sys.argv[2:]
    T = load(DATA); LJ = json.load(open(os.path.join(DATA, "lift.json")))
    # v130: "c123" は交差点の中の線（conns）。LT_MAXD=m: 今の高さから m を超えて離れた面は使わない（高架の下の道の面へ落とさない）
    MAXD = float(os.environ.get("LT_MAXD", 1e9))
    def L(i): return T["conns"][int(i[1:])] if str(i).startswith("c") else T["lanes"][int(i)]
    allp = np.vstack([L(i)["p"] for i in ids]); box = (allp[:, 0].min() - 5, allp[:, 2].min() - 5, allp[:, 0].max() + 5, allp[:, 2].max() + 5)
    RT, CL = raw_tris(DATA, box)
    RTr = [t for t in RT if t[0] == "road" and abs(np.cross(t[4][1] - t[4][0], t[4][2] - t[4][0])[1]) > 0.7 * np.linalg.norm(np.cross(t[4][1] - t[4][0], t[4][2] - t[4][0])) + 1e-9]
    old_new = []
    for i in ids:
        p = L(i)["p"]; y0 = p[:, 1].copy(); ys = np.full(len(p), np.nan)
        for k in range(len(p)):
            c = [v for v in surf_at(RTr, p[k, 0], p[k, 2]) if abs(v - y0[k]) <= MAXD]
            if c: ys[k] = min(c, key=lambda v: abs(v - y0[k]) if abs(v - y0[k]) < 0.3 else 100 + abs(v - y0[k]))
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]
        ok = np.isfinite(ys)
        if ok.sum() < 3: print("lane", i, "no surface"); continue
        ys = np.interp(s, s[ok], ys[ok]); ys = np.convolve(np.pad(ys, 3, mode="edge"), np.ones(7) / 7, "valid")
        bad = np.abs(ys - y0) > DMIN
        if not bad.any(): print("lane", i, "already on surface"); continue
        idx = np.where(bad)[0]; sa, sb = s[idx[0]], s[idx[-1]]
        w = np.clip(np.minimum(s - (sa - BLEND), (sb + BLEND) - s) / BLEND, 0, 1)
        w = np.where((s >= sa) & (s <= sb), 1.0, w)
        ny = y0 + (ys - y0) * w
        print("lane %s: %d pts changed, max drop %.2f (s %.0f..%.0f)" % (i, int((w > 0).sum()), float(np.max(np.abs(ny - y0))), sa, sb))
        L(i)["p"][:, 1] = ny; old_new.append(np.c_[p[:, 0], y0, p[:, 2], ny])
    if not old_new: return
    ON = np.vstack(old_new); ON = ON[np.abs(ON[:, 3] - ON[:, 1]) > 0.02]; tr = cKDTree(ON[:, [0, 2]])
    # 消した三角形を戻す
    un = 0
    for lay, key, k, killed, P in RT:
        if not killed: continue
        d, j = tr.query(P.mean(0)[[0, 2]])
        if d < 3.5 and np.all(np.abs(P[:, 1] - ON[j, 3]) < 0.35 + 0.1 * d):
            CL["chunks"][key] = [v for v in CL["chunks"][key] if v != k]; un += 1
    print("unkilled", un)
    # 帯
    nd = 0
    for d in LJ["decks"]:
        if not d.get("t"): continue
        q = np.array(d["p"]).reshape(-1, 3); dd, jj = tr.query(q[:, [0, 2]])
        if (dd < 1.0).mean() < 0.5: continue
        q[:, 1] += np.where(dd < 2.5, ON[jj, 3] - ON[jj, 1], 0); d["p"] = [round(float(v), 2) for v in q.ravel()]; nd += 1
    print("ribbons moved", nd)
    # 穴埋めの三角形（roadfix）も、古い車線の高さにある頂点は同じだけ動かす
    import rfpack
    RF = rfpack.load(DATA); nv = 0
    if RF:
        for f, arr in RF["tri"].items():
            q = np.asarray(arr, float).reshape(-1, 3)
            if not len(q) or q[:, 0].max() < box[0] or q[:, 0].min() > box[2] or q[:, 2].max() < box[1] or q[:, 2].min() > box[3]: continue
            dd, jj = tr.query(q[:, [0, 2]]); m = (dd < 3.0) & (np.abs(q[:, 1] - ON[jj, 1]) < 0.35)
            if m.any(): q[m, 1] += ON[jj[m], 3] - ON[jj[m], 1]; RF["tri"][f] = np.round(q, 3).reshape(-1).tolist(); nv += int(m.sum())
        rfpack.save(DATA, RF)
    print("roadfix vertices moved", nv)
    # 路面の合わせ込み（conform.bin: 1m 升ごとの (段の高さ lv, 動かす量 dl, 重み w)）で古い車線の高さへ持ち上げていた所も動かす
    import struct
    cp = os.path.join(DATA, "conform.bin"); raw = zlib.decompress(open(cp, "rb").read()); n, m = struct.unpack("<ii", raw[:8]); o = 8
    keys = np.frombuffer(raw, "<i4", n, o).copy(); o += 4 * n
    lv = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    dl = np.frombuffer(raw, "<i2", m, o).copy(); o += 2 * m
    cnt = np.frombuffer(raw, "u1", n, o).copy(); o += n
    wv = np.frombuffer(raw, "u1", m, o).copy(); off = np.r_[0, np.cumsum(cnt.astype(np.int64))]
    kz = keys.astype(np.int64) // 32768 - 16384; kx = keys.astype(np.int64) % 32768 - 16384
    cand = np.where((kx >= box[0]) & (kx <= box[2]) & (kz >= box[1]) & (kz <= box[3]))[0]; nce = 0
    for k in cand:
        d, j = tr.query([kx[k] + 0.5, kz[k] + 0.5])
        if d > 3.0: continue
        for e in range(off[k], off[k + 1]):
            tgt = (lv[e] + dl[e]) / 100
            if abs(tgt - ON[j, 1]) < 0.4: dl[e] = int(round(dl[e] + (ON[j, 3] - ON[j, 1]) * 100)); nce += 1
    open(cp, "wb").write(zlib.compress(struct.pack("<ii", n, m) + keys.astype("<i4").tobytes() + lv.astype("<i2").tobytes() + dl.astype("<i2").tobytes() + cnt.astype("u1").tobytes() + wv.astype("u1").tobytes(), 9))
    print("conform entries moved", nce)
    # 走行格子
    RC.DATA = DATA; RC.OUT = DATA; D = RC.load_drive(); s_ = D["s"]
    i0 = int((box[0] - s_["x0"]) / s_["step"]); i1 = int((box[2] - s_["x0"]) / s_["step"]) + 1; j0 = int((box[1] - s_["z0"]) / s_["step"]); j1 = int((box[3] - s_["z0"]) / s_["step"]) + 1
    H = D["H"]; K = D["K"]; nc = 0
    for j in range(j0, j1 + 1):
        for ii in range(i0, i1 + 1):
            if K[j, ii] not in (1, 2): continue
            x = s_["x0"] + (ii + 0.5) * s_["step"]; z = s_["z0"] + (j + 0.5) * s_["step"]
            d, m = tr.query([x, z])
            if d < 3.0 and abs(H[j, ii] / 100 - ON[m, 1]) < 0.3:
                H[j, ii] = int(round((H[j, ii] / 100 + ON[m, 3] - ON[m, 1]) * 100)); nc += 1
    print("drive cells moved", nc)
    RC.save_drive(D)
    json.dump(CL, open(os.path.join(DATA, "clear.json"), "w"), separators=(",", ":"))
    json.dump(LJ, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    save(T, DATA)
    sc = json.load(open(os.path.join(DATA, "scene.json")))
    sf = sc["files"].get("drive")
    if sf: sf["size"] = os.path.getsize(os.path.join(DATA, "geo_drive.txt")); json.dump(sc, open(os.path.join(DATA, "scene.json"), "w"), ensure_ascii=False)


if __name__ == "__main__":
    main()
