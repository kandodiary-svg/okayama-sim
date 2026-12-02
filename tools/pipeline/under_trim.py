"""v107: grade_sep.py の「くぐる道」（lift.json の under）が、橋に上る道の車線と横に重なる所を直す。

症状: 国道53号の跨線橋の東の上り坂で、坂と並んで走る脇道（OSM の位置が坂の車線に重なっている）を「くぐる道」にしたため、
      その帯の中の坂の路面が地上に下がり、上り 4 車線のうち 2 車線が地上（坂の路面より 2.4m 下）に落ちて段差ができた。
見つけ方: くぐる道の点から 3m 以内に、元の（v106 の）高さでくぐる道より 0.5〜3.5m 高い別の車線がある（＝上を越えるのでも同じ高さでもなく、
      横に並んで坂を上る車線）。
直し方: その点をくぐる道の帯から外し（帯を分け、5m 未満の切れ端は捨てる）、重なる車線の点の 4m 以内の持ち上げ（lift の D）と
      走行格子の高さを v106 に戻し、重なる車線と脇道の車線の高さもその範囲で v106 に戻す（端はなめらかにつなぐ）。
使い方: python3 under_trim.py <data_dir> <v106 の data dir>   （このあと lane_grade_fix.py → drive_fit.py を流す）
"""
import json, os, sys
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load, save

NEAR = 3.0; R = 4.0


def dens(p, st=0.5):
    out = [p[:1]]
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.hypot(b[0] - a[0], b[2] - a[2]) / st)); t = (np.arange(1, n + 1) / n)[:, None]; out.append(a + (b - a) * t)
    return np.vstack(out)


def main():
    DATA, OLD = sys.argv[1], sys.argv[2]
    J = json.load(open(os.path.join(DATA, "lift.json"))); Jo = json.load(open(os.path.join(OLD, "lift.json")))
    T = load(DATA); To = load(OLD)
    U = [np.array(u["p"]).reshape(-1, 3) for u in J["under"]]
    ut = cKDTree(np.vstack([dens(u) for u in U])[:, [0, 2]])
    # くぐる道以外の車線（v106 の高さ）
    P = []; ID = []
    for i, (e, h) in enumerate(zip(T["lanes"], To["lanes"])):
        p = np.asarray(e["p"], float); q = np.asarray(h["p"], float)
        if len(p) != len(q): continue
        if np.median(ut.query(p[:, [0, 2]])[0]) < 0.3: continue
        pp = p.copy(); pp[:, 1] = q[:, 1]; d = dens(pp); P.append(d); ID += [i] * len(d)
    P = np.vstack(P); ID = np.array(ID); pt = cKDTree(P[:, [0, 2]])
    newU = []; hitpts = []; lanes = set()
    for u, uj in zip(U, J["under"]):
        nb = pt.query_ball_point(u[:, [0, 2]], NEAR); bad = np.zeros(len(u), bool)
        for k, ix in enumerate(nb):
            if not ix: continue
            ix = np.array(ix); dy = P[ix, 1] - u[k, 1]; m = (dy > 0.5) & (dy < 3.5)
            if m.any(): bad[k] = True; hitpts.append(P[ix[m]]); lanes |= set(ID[ix[m]].tolist())
        if not bad.any(): newU.append(uj); continue
        idx = np.where(~bad)[0]
        for r in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            if len(r) < 2: continue
            q = u[r]
            if np.hypot(*np.diff(q[:, [0, 2]], axis=0).T).sum() >= 5.0:
                newU.append(dict(uj, p=[round(float(v), 2) for v in q.ravel()]))
    if not hitpts: print("under_trim: nothing to do"); return
    H = np.vstack(hitpts); ht = cKDTree(H[:, [0, 2]])
    print("under strips", len(U), "->", len(newU), "overlapping lanes", sorted(lanes))
    J["under"] = newU
    # 持ち上げ（D）を v106 に戻す
    nd = 0
    for r, ro in zip(J["rasters"], Jo["rasters"]):
        assert r["x0"] == ro["x0"] and r["z0"] == ro["z0"]
        old = {row[0]: row for row in ro["rows"]}
        for row in r["rows"]:
            jj, i0, dd = row[0], row[1], row[2]; o = old.get(jj)
            if o is None or o[1] != i0 or len(o[2]) != len(dd): continue
            xs = r["x0"] + i0 + np.arange(len(dd)) + 0.5; zs = np.full(len(dd), r["z0"] + jj + 0.5)
            d, _ = ht.query(np.c_[xs, zs], distance_upper_bound=R)
            for k in np.where(np.isfinite(d))[0]:
                if dd[k] != o[2][k]: dd[k] = o[2][k]; nd += 1
    json.dump(J, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    # 車線の高さを v106 に戻す（重なる範囲。端は 10m でなめらかに）
    nl = 0
    for i, (e, h) in enumerate(zip(T["lanes"], To["lanes"])):
        p = np.asarray(e["p"], float); q = np.asarray(h["p"], float)
        if len(p) != len(q): continue
        d, _ = ht.query(p[:, [0, 2]])
        if d.min() > R: continue
        s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
        ins = d <= R
        if not ins.any(): continue
        # 範囲の外は 10m かけて今の高さへ
        si = s[ins]; dist = np.min(np.abs(s[:, None] - si[None, :]), 1)
        w = np.clip(1 - dist / 10.0, 0, 1)
        y = p[:, 1] * (1 - w) + q[:, 1] * w
        if np.abs(y - p[:, 1]).max() > 0.05: p = p.copy(); p[:, 1] = y; e["p"] = p; nl += 1
    save(T, DATA)
    # 走行格子
    sys.argv = [sys.argv[0], DATA]
    import rail_clearance as RC
    RC.DATA = OLD; Do = RC.load_drive()
    RC.DATA = DATA; RC.OUT = DATA; Dn = RC.load_drive(); s = Dn["s"]; nx, nz, st = s["nx"], s["nz"], s["step"]
    lo, hi = H[:, [0, 2]].min(0) - R, H[:, [0, 2]].max(0) + R
    i0, i1 = int((lo[0] - s["x0"]) // st), int((hi[0] - s["x0"]) // st) + 1
    j0, j1 = int((lo[1] - s["z0"]) // st), int((hi[1] - s["z0"]) // st) + 1
    ng = 0
    for j in range(max(0, j0), min(nz, j1 + 1)):
        for i in range(max(0, i0), min(nx, i1 + 1)):
            x = s["x0"] + (i + 0.5) * st; z = s["z0"] + (j + 0.5) * st
            if ht.query([x, z])[0] <= R and Dn["H"][j, i] != Do["H"][j, i]: Dn["H"][j, i] = Do["H"][j, i]; ng += 1
    RC.save_drive(Dn)
    print("lift cells restored", nd, "lanes restored", nl, "drive cells restored", ng)


if __name__ == "__main__":
    main()
