#!/usr/bin/env python3
"""v211: 路面電車の便の途中の電停の時刻を、走る時間で振り分け直す（data/driving_times.json の "tram"）。

元のデータは始発・終発・本数・各便の始発の発車と終点の到着は岡電の時刻表どおりだが、途中の電停は
・停車時間がすべて 0 分
・電停の間の時間に大きな偏り（小橋→中納言 0 分、柳川→城下 6 分（約 360 m）、田町→郵便局前 5 分、
  終点の手前（門田屋敷→東山・西川緑道公園→岡山駅前・東中央町→清輝橋）に 7〜13 分がまとまっている）
だった。そのため、時刻表どおりに走ると、ある区間は間に合わず、ある区間は何分も早着になった。

ここでは各便の「始発の発車」と「終点の到着」だけを残し、途中は
  区間の走る時間の目安 = 距離 ÷（制限速度の 9 割）＋ 加減速 12 秒 ＋ 信号 1 か所あたり 14 秒（赤の待ちの期待値）
の比で振り分け、途中の電停には 25 秒の停車を入れる（時刻は 5 秒単位）。
便の時間が目安と違う分（昼の東山線は 24 分で目安の約 1.5 倍、早朝・深夜は少し短い）は、全区間に同じ割合で配る
（昼は道が混む前提）。終点の手前にまとめると、AI の電車も自分も終点に何分も早く着き、終点の手前で詰まった。

使い方: python3 tools/pipeline/tram_times_fix.py   （もう直してあれば何もしない）
"""
import json, math, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
TIMES = os.path.join(ROOT, "data", "driving_times.json")
ROUTES = os.path.join(ROOT, "data", "routes.json")
MARK = "v211"
DWELL = 25          # 途中の電停の停車（秒）
ACCEL = 12          # 加速・減速で余分にかかる時間（秒）
RED_WAIT = (120 - 62) ** 2 / (2 * 120)   # 信号 1 か所の赤の待ちの期待値（app.js の CYCLE・MAIN_G）
STEP = 5            # 時刻の刻み（秒）


def ideal_times(route):
    """電停の間ごとの走る時間の目安（秒）"""
    tr, sp = route["track"], route["speed"]
    arc = [0.0]
    for a, b in zip(tr, tr[1:]):
        arc.append(arc[-1] + math.hypot(b[0] - a[0], b[2] - a[2]))
    stops = [s["arc"] for s in route["stops"]]
    out = []
    for a, b in zip(stops, stops[1:]):
        t = 0.0
        for i in range(len(arc) - 1):
            lo, hi = max(a, arc[i]), min(b, arc[i + 1])
            if hi > lo:
                t += (hi - lo) / (max(10, sp[i]) * 0.9 / 3.6)
        nsig = sum(1 for g in route["signals"] if a <= g["stop"] < b and g.get("g") is not None)
        out.append(t + ACCEL + nsig * RED_WAIT)
    return out


def fix_trip(trip, ideal):
    n = len(trip)
    d0, aN = trip[0][1], trip[-1][0]
    run = (aN - d0) - DWELL * (n - 2)
    s = sum(ideal)
    k = run / s
    seg = [x * k for x in ideal]
    out, t = [[None, d0]], d0
    for i in range(1, n):
        t += seg[i - 1]
        arr = d0 + round((t - d0) / STEP) * STEP
        if i == n - 1:
            out.append([aN, None])
        else:
            out.append([arr, arr + DWELL])
            t += DWELL
    return out, k


def main():
    times = json.load(open(TIMES))
    if times.get("tram_fix") == MARK:
        print("already fixed"); return
    routes = json.load(open(ROUTES))
    for key, trips in times["tram"].items():
        names = times["stops"][key][1]
        r = routes[key]
        if [s["name"] for s in r["stops"]] != names:
            sys.exit("stop names differ: " + key)
        ideal = ideal_times(r)
        ks = []
        for j, trip in enumerate(trips):
            if len(trip) != len(names) or trip[0] is None or trip[-1] is None:
                continue
            trips[j], k = fix_trip(trip, ideal)
            ks.append(k)
        print(key, "ideal", [round(x) for x in ideal], "sum", round(sum(ideal)), "k min/max", round(min(ks), 2), round(max(ks), 2))
    times["tram_fix"] = MARK
    with open(TIMES, "w") as f:
        json.dump(times, f, ensure_ascii=False, separators=(",", ":"))
    print("wrote", TIMES)


if __name__ == "__main__":
    main()
