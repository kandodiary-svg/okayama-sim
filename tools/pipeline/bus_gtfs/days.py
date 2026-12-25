"""日付 → 走る便の組（service_id）。結果は service_id ごとの 124 日ぶんの 0/1 と、日の種類（平日/土曜/日曜・祝日）。
岡電バス: GTFS の祝日・年末年始が「平日」のまま（1/1, 1/11, 12/28 など）なので、公式の「年末年始ダイヤのお知らせ」（2026年12月）と暦に合わせ、
  祝日と 12/28〜30 は土日祝の組に替える。12/31〜1/3 は公式には特別ダイヤ（PDF だけ）なので、土日祝の組を基準として使い、画面に断りを出す"""
import sys, json, datetime
from common import *
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/busw"
D0 = datetime.date(2026, 12, 1); N = 124
HOL = {datetime.date(*d) for d in [(2027, 1, 1), (2027, 1, 11), (2027, 2, 11), (2027, 2, 23), (2027, 3, 21), (2027, 3, 22)]}
NY = {datetime.date(2026, 12, 28), datetime.date(2026, 12, 29), datetime.date(2026, 12, 30), datetime.date(2026, 12, 31), datetime.date(2027, 1, 2), datetime.date(2027, 1, 3)}
mask = {}; kind = []
PAT = json.load(open(OUT + "/pat.json")); BYOP = {op: {t["sv"] for p in PAT if p["op"] == op for t in p["trips"]} for op in OPS}; used = set().union(*BYOP.values())
for i in range(N):
    d = D0 + datetime.timedelta(i); sun = d.weekday() == 6 or d in HOL; kind.append("日祝" if sun else "土曜" if d.weekday() == 5 else "平日")
    for op in OPS:
        a = active(op, d)
        if op == "okaden" and d.weekday() < 5 and (d in HOL or d in NY):
            # 同じ期間の中で一番近い土日の組
            k = min((abs(j), j) for j in range(-6, 7) if (d + datetime.timedelta(j)).weekday() >= 5 and 0 <= i + j < N)[1]; a = active(op, d + datetime.timedelta(k))
        for s in a & used: mask.setdefault(s, ["0"] * N)[i] = "1"
end = {op: str(max(D0 + datetime.timedelta(i) for i in range(N) if any(mask.get(s, "0" * N)[i] == "1" for s in BYOP[op]))) for op in OPS}
json.dump(dict(**{"from": str(D0)}, n=N, kind=kind, end=end, mask={k: "".join(v) for k, v in mask.items()}), open(OUT + "/days.json", "w"), ensure_ascii=False)
print(end, len(mask))
