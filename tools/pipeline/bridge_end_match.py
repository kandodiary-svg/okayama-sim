"""v113d: 橋の端の高さを、つながる道路の走る高さ（走行格子 drive）へ合わせる（端から 16m でなめらかに）。

症状: 国道53号の JR 越え陸橋の東端（B ids 69562733 の終点 (136,-629)、ids 238433088 の始点 (131,-615)）で、床版の上面が
      9.3m なのに、その先の道路（走行格子の高さ・道路側の持ち上げた路面）は 8.6〜9.2m で、床版の端が 0.3〜0.6m の段になっていた
      （道路の粗さのスレッドからの連絡）。
使い方: python3 tools/pipeline/bridge_end_match.py data   （bridge_kit.py の後。何度かけても同じ: 合っていれば動かさない）
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rail_clearance as RC

D = sys.argv[1] if len(sys.argv) > 1 else "data"
RC.DATA = D
TARGETS = [("69562733", "e"), ("238433088", "s")]   # (OSM の way id, 端)
DR = RC.load_drive(); s = DR["s"]; H = DR["H"]; U = {int(k): i for i, k in enumerate(DR["ui"])}
def drive(x, z, yref):
    i = int((x - s["x0"]) // s["step"]); j = int((z - s["z0"]) // s["step"]); k = j * s["nx"] + i
    c = [H[j, i] / 100.0] + ([DR["uh"][U[k]] / 100.0] if k in U else [])
    return min(c, key=lambda v: abs(v - yref))
BJ = json.load(open(os.path.join(D, "bridges.json"))); n = 0
for b in BJ["b"]:
    ids = [str(v) for v in b["ids"]]
    for wid, end in TARGETS:
        if wid not in ids: continue
        P = np.array(b["p"], float).reshape(-1, 3); m = len(P)
        e = m - 1 if end == "e" else 0
        dy = drive(P[e, 0], P[e, 2], P[e, 1]) - P[e, 1]
        if abs(dy) < 0.03 or abs(dy) > 1.2: continue
        dist = np.hypot(*(P[:, [0, 2]] - P[e, [0, 2]]).T); u = np.clip(1 - dist / 16.0, 0, 1); w = u * u * (3 - 2 * u)
        P[:, 1] += dy * w; b["p"] = [round(float(v), 2) for v in P.ravel()]; n += 1
        print("  ", b["n"], wid, end, "end", round(float(dy), 2))
json.dump(BJ, open(os.path.join(D, "bridges.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("bridge ends matched", n)
