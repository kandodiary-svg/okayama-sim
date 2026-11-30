#!/usr/bin/env python3
"""v92: 岡山駅を出る JR の全列車の時刻表（data/jr_dia.json）を作る。
元: tools/pipeline/dia_src/*.txt（JR西日本 timetable.jr-odekake.net・jr-group.jp の時刻表を書き写したもの。出典は各ファイルの 1 行目）。
1 行 = "HH:MM[◆]|種別|列車名|行先|のりば"。到着の表は "HH:MM|種別|列車名|始発" または "HH:MM"。

出力: { note, dep: [[秒, 線, 種別, 列車名, 行先, のりば, 車両, 系統, 注意]], arr: [[秒, 線, 種別, 列車名, 始発, 系統]] }
  線: hs_w / hs_e（新幹線 下り・上り）, sanyo_w / sanyo_e（山陽本線 倉敷方面・姫路方面。伯備線・赤穂線の列車も同じ線路）, uno, kibi, tsuyama
  系統: 運転メニュー・停車駅の決め方に使う（sanyo, hakubi, yakumo, ako, inaba, sunrise, ml, uno, nanpu, shiokaze, kibi, tsuyama, kotobuki, nozomi ...）
"""
import json, os, re

SRC = os.path.join(os.path.dirname(__file__), "dia_src")
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "data", "jr_dia.json")


def rows(name):
    out = []
    for ln in open(os.path.join(SRC, name), encoding="utf-8"):
        ln = ln.strip()
        if not ln or ln.startswith("#"):
            continue
        f = ln.split("|")
        t = f[0]
        flag = "◆" in t
        t = t.replace("◆", "")
        h, m = t.split(":")
        out.append([int(h) * 3600 + int(m) * 60, flag] + f[1:])
    return out


def peak(t):
    return 7 * 3600 <= t < 9 * 3600 + 1800 or 17 * 3600 <= t < 19 * 3600 + 1800


dep, arr = [], []

def D(t, line, kind, name, dest, plat, veh, sub, flag):
    dep.append([t, line, kind, name, dest, plat, veh, sub, 1 if flag else 0])

# 新幹線
for fn, line in (("hs_down.txt", "hs_w"), ("hs_up.txt", "hs_e")):
    for t, fl, kind, no, dest, plat in rows(fn):
        no = re.sub(r"（.*?）", "", no)
        if kind == "のぞみ":
            veh, sub = "jr_n700", "nozomi"
        elif kind == "ひかり":
            veh, sub = ("jr_n700" if dest in ("東京", "新大阪") and line == "hs_e" and no.startswith("7") else "jr_n700k"), "hikari"
        elif kind in ("さくら", "みずほ"):
            veh, sub = "jr_n700k", kind == "さくら" and "sakura" or "mizuho"
        else:
            veh, sub = "jr_rs700", "kodama"
        D(t, line, kind, kind + " " + no, dest, plat, veh, sub, fl)

# 山陽本線 倉敷方面（普通）
for t, fl, kind, name, dest, plat in rows("sanyo_down.txt"):
    D(t, "sanyo_w", kind, "", dest, plat, "jr_u227_6" if peak(t) else "jr_u227_3", "sanyo", fl)
# 伯備線（やくも・普通・サンライズ出雲）
k = 0
for t, fl, kind, name, dest, plat in rows("hakubi.txt"):
    if "やくも" in name:
        D(t, "sanyo_w", kind, name, dest, plat, "jr_k273_4", "yakumo", fl)
    elif "サンライズ" in name:
        D(t, "sanyo_w", kind, name, dest, plat, "jr_k285_7", "sunrise", fl)
    else:
        D(t, "sanyo_w", kind, "", dest, plat, "jr_y115_4" if k % 3 else "jr_k213_2", "hakubi", fl); k += 1
# 山陽本線 姫路方面（普通・スーパーいなば・サンライズ）
for t, fl, kind, name, dest, plat in rows("sanyo_up.txt"):
    if "いなば" in name:
        D(t, "sanyo_e", kind, name.replace("（全車指定席）", ""), dest, plat, "jr_kiha187_2", "inaba", fl)
    elif "サンライズ" in name:
        D(t, "sanyo_e", kind, name, dest, plat, "jr_k285_7", "sunrise", fl)
    else:
        D(t, "sanyo_e", kind, "", dest, plat, "jr_u227_6" if peak(t) else "jr_u227_3", "sanyo", fl)
# 赤穂線
k = 0
for t, fl, kind, no, dest, plat in rows("ako.txt"):
    D(t, "sanyo_e", kind, "", dest, plat, "jr_y115_4" if k % 2 else "jr_k213_2", "ako", fl); k += 1
# 瀬戸大橋線・宇野みなと線
for t, fl, kind, name, dest, plat in rows("uno.txt"):
    if "マリンライナー" in name:
        veh, sub = ("jr_ml223_7" if peak(t) else "jr_ml223"), "ml"
    elif "南風" in name:
        veh, sub = "jr_s2700_3", "nanpu"
    elif "しおかぜ" in name:
        veh, sub = "jr_s8000_5", "shiokaze"
    elif "サンライズ" in name:
        veh, sub = "jr_k285_7", "sunrise"
    else:
        veh, sub = "jr_u227_2", "uno"
    D(t, "uno", kind, name, dest, plat, veh, sub, fl)
# 吉備線・津山線
for t, fl, kind, name, dest, plat in rows("kibi.txt"):
    D(t, "kibi", kind, "", dest, plat, "jr_kiha47", "kibi", fl)
for t, fl, kind, name, dest, plat in rows("tsuyama.txt"):
    D(t, "tsuyama", kind, name, dest, plat, "jr_kiha47", "kotobuki" if name else "tsuyama", fl)

# 到着（岡山で終わる列車。分かっている分だけ）
for t, fl, kind, name, org in rows("tsuyama_arr.txt"):
    arr.append([t, "tsuyama", kind, name, org, "kotobuki" if name else "tsuyama"])
for t, fl, kind, name, org in rows("yakumo_arr.txt"):
    arr.append([t, "sanyo_e", kind, name, org, "yakumo"])
for r in rows("sanyo_down_arr.txt"):
    arr.append([r[0], "sanyo_w", "普通", "", "", "sanyo"])

dep.sort(key=lambda r: (r[0], r[1]))
arr.sort(key=lambda r: (r[0], r[1]))
src = []
for fn in sorted(os.listdir(SRC)):
    first = open(os.path.join(SRC, fn), encoding="utf-8").readline().strip().lstrip("# ")
    src.append(first)
note = ("岡山駅の発車時刻は JR西日本の駅・線区時刻表（2026年10〜11月の平日）を書き写したもの。"
        "伯備線の普通・赤穂線の行先とのりば、到着の一部は推定。車両の割り当ては実際の運用に近い形式を仮定")
json.dump({"note": note, "src": src, "dep": dep, "arr": arr}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(dep), "departures", len(arr), "arrivals", os.path.getsize(OUT), "bytes")
from collections import Counter
print(Counter(r[1] for r in dep))
print(Counter(r[6] for r in dep))
