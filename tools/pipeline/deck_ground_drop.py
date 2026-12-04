"""v111: 地上の高さで、下に路面（PLATEAU の道・穴埋めの三角形）がある所の帯・床版（lift.json の decks の t / g）を外す。

症状: 青江（R2×岡山児島線）の高架下などの地上の交差点で、路面・穴埋めの三角形・車線に沿った舗装の帯・床版が
      数 cm〜数十 cm ずつ違う高さで何枚も重なり、まだら（黒と灰色の切れ端が交互）に見えた。
見つけ方: 床版の各点で、車線の高さが地面から 1.2m 以内で、床版を除いた画面の路面に車線の高さから 0.4m 以内の段がある点。
直し方: その点を外し、残りを 3 点以上の区間に分ける（地上の道は下の路面がそのまま見える）。
使い方: python3 deck_ground_drop.py <data_dir>   （deck_steep_trim.py の後）
"""
import os, sys, json, collections
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from surface_lib import Surf
import rail_clearance as RC

GH = 1.2; TOL = 0.4


def main():
    DATA = sys.argv[1]; RC.DATA = DATA; D = RC.load_drive()
    S = Surf(DATA); S.LF.decks = []; S.LF.DG = collections.defaultdict(list)   # 床版そのものは数えない
    p = os.path.join(DATA, "lift.json"); J = json.load(open(p)); out = []; cut = 0; drop = 0
    dk = sorted(range(len(J["decks"])), key=lambda k: (int(J["decks"][k]["p"][0] // 800), int(J["decks"][k]["p"][2] // 800)))
    keep = {}
    for k in dk:
        d = J["decks"][k]
        if not (d.get("t") or "g" in d) or d.get("z"): keep[k] = [d]; continue
        q = np.array(d["p"]).reshape(-1, 3); n = len(q)
        g = RC.ground_at(D, q[:, 0], q[:, 2]); bad = np.zeros(n, bool)
        for i in np.where(q[:, 1] - g < GH)[0]:
            lv = S.levels(q[i, 0], q[i, 2])
            if len(lv) and np.abs(lv - q[i, 1]).min() < TOL: bad[i] = True
        if not bad.any(): keep[k] = [d]; continue
        cut += int(bad.sum()); keep[k] = []
        idx = np.where(~bad)[0]
        if not len(idx): continue
        for r in np.split(idx, np.where(np.diff(idx) > 1)[0] + 1):
            if len(r) < 3: drop += 1; continue
            e = dict(d); e["p"] = [round(float(v), 2) for v in q[r].ravel()]
            for kk in ("w", "g", "rl", "rr"):
                if kk in d and isinstance(d[kk], list): e[kk] = [d[kk][i] for i in r]
            keep[k].append(e)
    for k in range(len(J["decks"])): out += keep[k]
    print("decks", len(J["decks"]), "->", len(out), "ground pts cut", cut, "short pieces dropped", drop)
    J["decks"] = out
    J["note"] = J.get("note", "") + " / v111: 地上で下に路面がある所の帯・床版は外した（deck_ground_drop.py）"
    json.dump(J, open(p, "w"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
