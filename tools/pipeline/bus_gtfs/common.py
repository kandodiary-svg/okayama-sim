"""GTFS（両備バス・岡電バス・中鉄バス、CC BY 4.0）と車線網（data/traffic.json）を読む共通部分。
GTFS は展開したフォルダを環境変数 GTFS で指す（GTFS/ryobi/stops.txt …）。元のデータはリポジトリに入れない。"""
import csv, os, json, math, zlib, base64, collections, datetime
import numpy as np
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
GT = os.environ.get("GTFS", "/tmp/busdata/g"); DATA = os.path.join(REPO, "data")
OPS = ["ryobi", "okaden", "chutetsu"]
LAT0, LON0 = 34.66551000032155, 133.91967999999633
KX = math.cos(math.radians(LAT0)) * 111320.0; KZ = 110540.0
BOX = (-4030.0, -4670.0, 7290.0, 4415.0)          # 街の地図の範囲（少し内側）
def inbox(x, z, m=0): return BOX[0] + m < x < BOX[2] - m and BOX[1] + m < z < BOX[3] - m
def xz(lat, lon): return (float(lon) - LON0) * KX, (LAT0 - float(lat)) * KZ
def rd(op, f):
    with open(os.path.join(GT, op, f + ".txt"), encoding="utf-8-sig") as h: return list(csv.DictReader(h))
def sec(t): h, m, s = t.split(":"); return int(h) * 3600 + int(m) * 60 + int(s)
def active(op, day, _c={}):
    if op not in _c: _c[op] = (rd(op, "calendar"), rd(op, "calendar_dates"))
    wd = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"][day.weekday()]; k = day.strftime("%Y%m%d")
    s = {r["service_id"] for r in _c[op][0] if r["start_date"] <= k <= r["end_date"] and r[wd] == "1"}
    for r in _c[op][1]:
        if r["date"] == k: (s.add if r["exception_type"] == "1" else s.discard)(r["service_id"])
    return s
# 岡山駅東口（stop_id 18_N）→ のりばの番号。岡電の公式のりば表（2026-06-29）と中鉄 GTFS の説明欄で確かめた
STAND = {"18_2": 1, "18_3": 2, "18_4": 3, "18_5": 4, "18_6": 5, "18_7": 6, "18_8": 7, "18_11": 8, "18_1": 9, "18_9": 10, "18_10": 13}
def traffic():
    t = json.load(open(os.path.join(DATA, "traffic.json")))
    b = np.frombuffer(zlib.decompress(base64.b64decode(open(os.path.join(DATA, "traffic_pts.txt")).read())), np.uint8); N = t["pts"]["n"]
    A = np.zeros((N, 3), np.int64)
    for c in range(3):
        o = c * 4 * N; v = sum(b[o + k * N:o + (k + 1) * N].astype(np.uint32) << (8 * k) for k in range(4)); A[:, c] = v.view(np.int32)
    for L in (t["lanes"], t["conns"]):
        for e in L: A[e["o"]:e["o"] + e["m"]] = np.cumsum(A[e["o"]:e["o"] + e["m"]], 0)
    return t, A / 100.0
def arcs(P): return np.concatenate([[0], np.cumsum(np.hypot(np.diff(P[:, 0]), np.diff(P[:, -1])))])
def at(P, S, s): return np.stack([np.interp(s, S, P[:, i]) for i in range(P.shape[1])], -1)
