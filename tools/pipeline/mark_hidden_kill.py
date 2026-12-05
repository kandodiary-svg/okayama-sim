"""v114: 路面の下に隠れていた白線の切れ端を消す（clear.json に追記）。

なめらかな面（road_dem.bin / app.js の GroundDrape）へ路面と白線をのせると、元は路面の下に隠れていた白線の切れ端
（ずれた高さの複製・別の段の標示）が面の上に出て、白い棒が散らばって見えた（橋のたもと・合流部など）。
消すもの: 白線の三角形のうち、重心が面のある所にあり、同じ所（0.5m 升）の道路の面（画面の高さ、面へのせる前）が
          白線より 0.02〜1.0m 上にある（= 元の画面で路面の下に隠れていた）もの。
使い方: python3 mark_hidden_kill.py <data_dir>   （conform.py・dem_pack.py の後）
"""
import os, sys, json, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Geo, Lift, Conform
from orphan_road import screen_y, lattice

CELL = 0.5


def main():
    DATA = sys.argv[1]
    G = Geo(DATA); LF = Lift(os.path.join(DATA, "lift.json")); CF = Conform(os.path.join(DATA, "conform.bin")); DR = CF.DR
    if DR.H is None: print("no road_dem.bin"); return
    p = os.path.join(DATA, "clear.json"); J = json.load(open(p)); CH = J["chunks"]; st = collections.Counter()
    byfile = collections.defaultdict(list)
    for c in G.S["chunks"]:
        if c["layer"] in ("road", "mark"): byfile[c["file"]].append(c)
    h = DR.H
    for f, cs in byfile.items():
        DR.H = None   # 面へのせる前の画面の高さ
        KS = []; YS = []; marks = []
        for c in cs:
            V = G.pos(c); n = len(V) // 3
            if not n: continue
            key = c["file"] + ":" + str(c["pos"]); kl = CH.get(key, [])
            keep = np.ones(n, bool)
            if kl: kk = np.array(kl); keep[kk[kk < n]] = False
            Tr = V[:n * 3].reshape(-1, 3, 3)
            if c["layer"] == "mark": marks.append((c, key, np.where(keep)[0], Tr[keep])); continue
            Tr = Tr[keep]
            if not len(Tr): continue
            e = np.max([np.hypot(*(Tr[:, a] - Tr[:, b])[:, [0, 2]].T) for a, b in ((0, 1), (1, 2), (2, 0))], axis=0)
            mm = np.minimum(30, np.maximum(1, np.ceil(e / CELL))).astype(int)
            for m in np.unique(mm):
                B, _ = lattice(int(m)); Q = np.einsum("pk,tkd->tpd", B, Tr[mm == m]).reshape(-1, 3)
                Q[:, 1] = screen_y(LF, CF, Q, False)
                KS.append((np.floor(Q[:, 2] / CELL).astype(np.int64) << 32) + np.floor(Q[:, 0] / CELL).astype(np.int64)); YS.append(Q[:, 1])
        DR.H = h
        if not marks or not KS: continue
        KS = np.concatenate(KS); YS = np.concatenate(YS); o = np.argsort(KS, kind="stable"); KS = KS[o]; YS = YS[o]
        for c, key, idx, Tr in marks:
            if not len(Tr): continue
            cen = Tr.mean(1).copy(); DR.H = None; cy = screen_y(LF, CF, cen, False); DR.H = h
            D = DR.at(cen[:, 0], cen[:, 2], cy); val = np.isfinite(D)
            k = (np.floor(cen[:, 2] / CELL).astype(np.int64) << 32) + np.floor(cen[:, 0] / CELL).astype(np.int64)
            lo = np.searchsorted(KS, k, "left"); hi = np.searchsorted(KS, k, "right")
            hid = np.zeros(len(Tr), bool)
            for t in np.where(val & (hi > lo))[0]:
                d = YS[lo[t]:hi[t]] - cy[t]
                if ((d > 0.02) & (d < 1.0)).any() and not ((d > -0.15) & (d <= 0.02)).any(): hid[t] = True   # 上に路面があり、すぐ下に自分の路面が無い
            if hid.any():
                CH[key] = sorted(set(CH.get(key, [])) | set(idx[hid].tolist())); st["mark"] += int(hid.sum())
    J["note"] = J.get("note", "") + " / v114: 路面の下に隠れていた白線の切れ端（mark_hidden_kill.py）"
    json.dump(J, open(p, "w"), separators=(",", ":"))
    print("hidden marks removed", dict(st))


if __name__ == "__main__":
    main()
