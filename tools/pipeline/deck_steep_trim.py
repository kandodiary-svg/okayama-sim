"""v109: 急すぎる坂（5m で 9% 超、平地）に沿って作った舗装の帯・床版（lift.json の decks の t / g）を外す。

症状: 高架の本線と地上の交差点を結ぶ交差点の中の線（高さ 6m を 40m で上り下りする、元データの誤り）や、
      交差点の手前で地面へ急に落ちる車線の端に沿って帯・床版を作ったため、宙に斜めの板の切れ端が浮いて見えた（R2×岡山児島線など）。
やり方: 各床版の点ごとに前後 2.5m の勾配を出し、9% を超え、かつ下の地面が平ら（起伏 1m 未満）な点を外して、残りを 3 点以上の区間に分ける。
使い方: python3 deck_steep_trim.py <data_dir>   （orphan_road.py・deck_add.py の後）
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rail_clearance as RC
from lane_straighten import load
from scipy.spatial import cKDTree

GMAX = 0.09


def main():
    DATA = sys.argv[1]; RC.DATA = DATA; D = RC.load_drive()
    # 高架と地上を直接つなぐ急な交差点の中の線（conn_steep_drop.py で外せず残したもの）の上の帯・床版も外す
    T = load(DATA); X = []
    for c in T["conns"]:
        q = np.asarray(c["p"], float); sl = np.hypot(*np.diff(q[:, [0, 2]], axis=0).T).sum(); dy = abs(q[-1, 1] - q[0, 1])
        if dy > 2.5 and dy / max(sl, 1.0) > 0.09: X.append(q)
    XP = np.vstack(X) if X else np.zeros((1, 3)) + 1e9; xt = cKDTree(XP[:, [0, 2]])
    p = os.path.join(DATA, "lift.json"); J = json.load(open(p)); out = []; cut = 0; drop = 0
    for d in J["decks"]:
        if not (d.get("t") or "g" in d) or d.get("z"): out.append(d); continue
        q = np.array(d["p"]).reshape(-1, 3); n = len(q)
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, [0, 2]], axis=0).T))]
        ya = np.interp(s - 2.5, s, q[:, 1]); yb = np.interp(s + 2.5, s, q[:, 1]); sp = np.minimum(s + 2.5, s[-1]) - np.maximum(s - 2.5, 0)
        gr = np.abs(yb - ya) / np.maximum(sp, 0.5)
        g = RC.ground_at(D, q[:, 0], q[:, 2]); ga = np.interp(s - 10, s, g); gb = np.interp(s + 10, s, g)
        bad = (gr > GMAX) & (np.abs(gb - ga) < 1.0)
        dd, ii = xt.query(q[:, [0, 2]]); bad |= (dd < 1.5) & (np.abs(XP[ii, 1] - q[:, 1]) < 1.0)
        if not bad.any(): out.append(d); continue
        cut += int(bad.sum())
        idx = np.where(~bad)[0]
        for r in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            if len(r) < 3: drop += 1; continue
            e = dict(d); e["p"] = [round(float(v), 2) for v in q[r].ravel()]
            for k in ("w", "g", "rl", "rr"):
                if k in d and isinstance(d[k], list): e[k] = [d[k][i] for i in r]
            out.append(e)
    print("decks", len(J["decks"]), "->", len(out), "steep pts cut", cut, "short pieces dropped", drop)
    J["decks"] = out
    J["note"] = J.get("note", "") + " / v109: 急な坂（9% 超）に沿った帯・床版は外した（deck_steep_trim.py）"
    json.dump(J, open(p, "w"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
