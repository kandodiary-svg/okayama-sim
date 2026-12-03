"""v108: 画面の路面が無い所で宙に浮いている車線（バイパスの坂・橋の端など）に床版を足す（lift.json の decks に追記）。

症状: PLATEAU に坂・橋の路面が無い（または途中で切れている）所で、車線だけが地面より 1〜6m 高く、車が宙を走って見えた。
見つけ方: 車線・交差点の中の線を 1m おきに調べ、画面の路面（持ち上げ・conform の後）のどの段とも 0.3m 以上離れていて、
      車線より下の一番高い段から 1m 以上浮いている点（それより近い段は conform.py が車線に寄せる）（路面の三角形が下に無い点は、地面から 1m 以上浮いている時）。
直し方: その区間（前後 1 点を足す）を、車線の中心線と半幅 1.9m の床版（Lift.buildDecks: 上面の舗装・下面・両側面、厚さ 1.2m）にする。
使い方: python3 deck_add.py <data_dir>   （conn_level.py → conform.py → orphan_road.py の後）
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lane_straighten import load
from surface_lib import Surf

STEP = 1.0; TOL = 0.3; HW = 1.9; GAP = 1.0   # 下の段が GAP 以内なら conform.py（路面を車線に寄せる）で直るので床版は足さない


def main():
    DATA = sys.argv[1]
    T = load(DATA); S = Surf(DATA)
    sys.argv = [sys.argv[0], DATA]
    import rail_clearance as RC
    RC.DATA = DATA; Dg = RC.load_drive()
    only = None
    if os.environ.get("DA_ONLY"):   # surface_check.py の bad_pts の近くの線だけ調べる（速い）
        from scipy.spatial import cKDTree
        B = np.array(json.load(open(os.environ["DA_ONLY"]))["bad_pts"]); only = cKDTree(B[:, [0, 2]])
    J = json.load(open(os.path.join(DATA, "lift.json"))); decks = J.get("decks", [])
    # 高速道路（画面では MW の道として別に描く）の車線は除く
    from surface_lib import Waymap
    W = Waymap()
    def mw(e): return any(str(W.T[w].get("highway", "")).startswith("motorway") for w in W.lane_ways(e))
    mwl = {i for i, e in enumerate(T["lanes"]) if mw(e)}
    segs = [e["p"] for i, e in enumerate(T["lanes"]) if i not in mwl] + [c["p"] for c in T["conns"] if c["a"] != c["b"] and c["a"] not in mwl and c["b"] not in mwl]
    print("motorway lanes skipped", len(mwl))
    # タイルの順に調べる（タイルの読み直しを避ける）
    order = sorted(range(len(segs)), key=lambda i: (int(np.asarray(segs[i])[0, 0] // 800), int(np.asarray(segs[i])[0, 2] // 800)))
    added = 0; npts = 0; sink = 0
    for i in order:
        p = np.asarray(segs[i], float); s = np.r_[0, np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])))]
        if s[-1] < 2: continue
        if only is not None and not np.isfinite(only.query(p[:, [0, 2]], distance_upper_bound=20)[0]).any(): continue
        t = np.arange(0, s[-1] + 1e-6, STEP); q = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]), np.interp(t, s, p[:, 2])]
        fl = np.zeros(len(q), bool); gb = q[:, 1] - 1.2
        for k, (x, y, z) in enumerate(q):
            lv = S.levels(x, z)
            if len(lv) and np.abs(lv - y).min() <= TOL: continue
            below = lv[lv < y]
            if len(below) == 0:
                # 路面の三角形が無い所（郊外の道・穴を埋めた帯など）は、地面から 1m 以上浮いている時だけ
                g = float(RC.ground_at(Dg, x, z))
                if y - g > 1.0: fl[k] = True; gb[k] = min(y - 1.2, g - 0.3)   # v109: 下に道の無い所は地面まで（盛土・擁壁に見える）
            elif y - below.max() > GAP: fl[k] = True
            else: sink += 1
        if not fl.any(): continue
        idx = np.where(fl)[0]
        for r in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            # v108: 短い所（1 点）も床版に（前後 1 点を足すので 2m 以上になる）
            a = max(0, r[0] - 1); b = min(len(q) - 1, r[-1] + 1)
            decks.append(dict(p=[round(float(v), 2) for v in q[a:b + 1].ravel()], hw=HW, g=[round(float(v), 2) for v in gb[a:b + 1]])); added += 1; npts += len(r)
    J["decks"] = decks
    J["note"] = J.get("note", "") + " / v108: decks に宙に浮いた車線の床版を追加（deck_add.py）"
    json.dump(J, open(os.path.join(DATA, "lift.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print("deck strips added", added, "floating pts", npts, "| other mismatched pts (surface above lane)", sink)


if __name__ == "__main__":
    main()
