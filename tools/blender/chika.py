# 岡山駅の地下街（試し・店名は架空）を Blender で作り、光と影を焼き込んで GLB にする。
# 使い方: python3 tools/blender/chika.py OUT.glb [preview.png] [samples]
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL
# ---------- 寸法 ----------
W2, L, H, SD = 3.6, 72.0, 3.2, 6.0    # 通路の半幅・長さ・天井・店の奥行き
BL.W2, BL.SD, BL.H = W2, SD, H
PZ, PW = -36.0, 7.0                    # 広場の位置と半幅（交差する通路）


# 床（通路と広場）・天井

floor_plane(-W2, W2, -L, 0, 0, floorM, 1.2, "floor")
floor_plane(-W2 - 22, -W2, PZ - PW, PZ + PW, 0, floorM, 1.2, "floor2")
floor_plane(W2, W2 + 22, PZ - PW, PZ + PW, 0, floorM, 1.2, "floor3")
for zc in range(-6, -int(L), -12): box(2 * W2 - 0.4, 0.004, 0.4, 0, 0.002, zc, bandM, 1.0, "band")
floor_plane(-W2, W2, -L, 0, H, ceilM, 0.6, "ceil", down=True)
floor_plane(-W2 - 22, -W2, PZ - PW, PZ + PW, H + 0.6, ceilM, 0.6, "ceil2", down=True); floor_plane(W2, W2 + 22, PZ - PW, PZ + PW, H + 0.6, ceilM, 0.6, "ceil3", down=True)
box(2 * W2, 0.2, 0.2, 0, H + 0.1, 0.1, wallM); box(2 * W2, 0.2, 0.2, 0, H + 0.1, -L - 0.1, wallM)
box(2 * W2 + 0.4, H + 0.4, 0.2, 0, H / 2, -L - 0.1, wallM, 1.0, "endwall"); box(2 * W2 + 0.4, H + 0.4, 0.2, 0, H / 2, 0.1, wallM, 1.0, "frontwall")
for sd in (-1, 1):
    box(22, 0.6, 0.2, sd * (W2 + 11), H + 0.3, PZ - PW, wallM); box(22, 0.6, 0.2, sd * (W2 + 11), H + 0.3, PZ + PW, wallM)
    box(0.2, H + 0.6, 2 * PW, sd * (W2 + 22.1), (H + 0.6) / 2, PZ, wallM, 1.0, "sidewall")

# 天井の照明: 埋め込みの四角い照明（通路の 2 列）と、広場の丸い照明
for z in [-2.0 - i * 3.0 for i in range(int((L - 4) / 3) + 1)]:
    if abs(z - PZ) < PW: continue
    for x in (-1.6, 1.6): box(0.6, 0.03, 0.6, x, H - 0.015, z, lampM, 1.0, "lamp")
for x in range(-24, 25, 3):
    for z in (PZ - 5, PZ - 2.5, PZ, PZ + 2.5, PZ + 5):
        if abs(x) < W2: continue
        cyl(0.32, 0.03, x, H + 0.57, z, lampM, 16, "dl")

# 店（両側）。正面はガラスと、上に店の看板（光る箱）。中に棚・台・レジ
SHOPS = [("きびだんご本舗", "岡山の銘菓・おみやげ", (0.55, 0.16, 0.12), "sweets"), ("ももカフェ", "白桃ジュース・パフェ", (0.85, 0.45, 0.5), "cafe"), ("ブックス一番", "本・雑誌・文具", (0.15, 0.3, 0.55), "books"),
         ("岡山デニム工房", "ジーンズ・小物", (0.12, 0.2, 0.38), "fashion"), ("ドラッグ一番街", "くすり・化粧品", (0.1, 0.5, 0.3), "drug"), ("パン工房 こむぎ", "焼きたてパン", (0.75, 0.5, 0.2), "bakery"),
         ("吉備路 茶寮", "抹茶・和菓子", (0.2, 0.35, 0.2), "cafe"), ("めがねの光", "めがね・補聴器", (0.3, 0.3, 0.32), "goods"), ("花の店 はれ", "花・観葉植物", (0.4, 0.55, 0.2), "flower"),
         ("ベーカリーカフェ 駅前", "モーニング 7:30〜", (0.5, 0.3, 0.15), "bakery"), ("靴のさくら", "くつ・かばん", (0.35, 0.18, 0.2), "fashion"), ("倉敷帆布 店", "かばん・小物", (0.55, 0.45, 0.3), "fashion"),
         ("スイーツ はれの国", "ケーキ・焼き菓子", (0.7, 0.3, 0.4), "sweets"), ("雑貨 まちなか", "暮らしの道具", (0.45, 0.4, 0.35), "goods"), ("たいやき 吉備", "たいやき・おでん", (0.6, 0.25, 0.1), "food"),
         ("携帯ショップ", "スマホの相談", (0.2, 0.35, 0.6), "goods"), ("岡山ラーメン", "中華そば", (0.65, 0.15, 0.1), "food"), ("手づくり弁当 桃", "弁当・お惣菜", (0.55, 0.35, 0.15), "food")]


slots = []
for sd in (-1, 1):
    z = -2.0
    while z - 6 > -L + 1:
        if z - 6 < PZ + PW and z > PZ - PW: z = PZ - PW - 0.2; continue
        slots.append((sd, z, 6.0)); z -= 6.0 + 0.4
for i, (sd, z0, fw) in enumerate(slots):
    nm, sub, col, kind = SHOPS[i % len(SHOPS)]; shop(i, sd, z0, fw, nm, sub, col, kind)

# 通路の柱（店の間）と、広場のまわり
for zz in [-1.9 - i * 6.4 for i in range(12)]:
    if abs(zz - PZ) < PW + 0.5: continue
    for sd in (-1, 1): box(0.5, H, 0.5, sd * (W2 - 0.1), H / 2, zz, pillarM, 1.0, "pillar", col=True)
for x in (-12, -6, 6, 12):
    for z in (PZ - 4, PZ + 4): cyl(0.35, H + 0.6, x, 0, z, pillarM, 24, "rpillar"); COL.append([x - 0.35, x + 0.35, z - 0.35, z + 0.35])
# 広場: まん中の丸い植え込みとベンチ
cyl(1.6, 0.5, 0, 0, PZ, mat("planter", (0.5, 0.45, 0.4), 0.7), 32, "planter"); COL.append([-1.5, 1.5, PZ - 1.5, PZ + 1.5])
cyl(1.45, 0.05, 0, 0.5, PZ, mat("soil", (0.18, 0.12, 0.08), 0.9), 32, "soil")
for i in range(9):
    a = i / 9 * 2 * math.pi; blob(0.35 + random.random() * 0.2, math.cos(a) * 0.85, 0.75 + random.random() * 0.35, PZ + math.sin(a) * 0.85, mat("leaf", (0.15, 0.35, 0.12), 0.8), "bush")
blob(0.55, 0, 1.25, PZ, mat("leaf", (0.15, 0.35, 0.12), 0.8), "bush")
for x, z, ry in ((-8, PZ, 0), (8, PZ, 0), (-16, PZ + 4.5, 0), (16, PZ - 4.5, 0)):
    box(1.8, 0.08, 0.5, x, 0.45, z, woodM, 1.0, "bench", col=True); [box(0.08, 0.45, 0.45, x + dx, 0.22, z, metalM, 1.0, "benchleg") for dx in (-0.8, 0.8)]
# 広場の両側の店（大きめ）
for sd in (-1, 1):
    for k in range(3):
        x0 = sd * (W2 + 1 + k * 7); zf = PZ - PW if k % 2 == 0 else PZ + PW
        nm, sub, col, kind = SHOPS[(len(slots) + k + (0 if sd < 0 else 3)) % len(SHOPS)]
        sg = mat("psign" + str(sd) + str(k), img=tex_sign("p" + str(sd) + str(k), nm, sub, tuple(int(c * 255) for c in col), (255, 255, 255)), em=1.2, bake=False)
        xc = x0 + sd * 3.0; zs = zf + (0.21 if zf > PZ else -0.21) * -1
        ry = 0 if zf < PZ else math.pi
        panel(5.2, 0.6, xc, H + 0.25, zf + (0.12 if zf < PZ else -0.12), ry, sg, "psign", False)
        panel(5.2, 2.4, xc, 1.2, zf + (0.02 if zf < PZ else -0.02), ry, glassM, "pglass", False)
        box(5.6, 3.0, 4.0, xc, 1.5, zf - (2.1 if zf < PZ else -2.1), mat("pshop" + kind, tuple(min(1, c * 0.4 + 0.5) for c in col), 0.7), 1.0, "pshop", col=True)
        dz = 0.35 if zf < PZ else -0.35
        box(5.0, 2.0, 0.02, xc, 1.1, zf - (0.1 if zf < PZ else -0.1), mat("goods" + kind, img=tex_goods(kind, GOODS[kind]), rough=0.6), 1.0, "pgoods")
        for q in (-1.6, 0, 1.6): box(0.9, 0.04, 0.25, xc + q, H - 0.05, zf + dz * 0.5, lampM, 1.0, "plamp")
# つるした案内表示（紺に白）
def hang(z, a, b):
    m1 = mat("hang" + str(z), img=tex_sign("h" + str(z) + "a", a, None, (31, 47, 74), (255, 255, 255), 1024, 128), em=1.0, bake=False)
    m2 = mat("hangb" + str(z), img=tex_sign("h" + str(z) + "b", b, None, (31, 47, 74), (255, 255, 255), 1024, 128), em=1.0, bake=False)
    panel(3.0, 0.38, 0, H - 0.65, z + 0.035, 0, m1, "hang", False); panel(3.0, 0.38, 0, H - 0.65, z - 0.035, math.pi, m2, "hang", False)
    box(3.1, 0.42, 0.06, 0, H - 0.65, z, darkM, 1.0, "hangbox")
    for x in (-1.3, 1.3): box(0.015, 0.45, 0.015, x, H - 0.22, z, metalM, 1.0, "hangrod")
hang(-8, "← JR 岡山駅  さんすて岡山   ↑ 広場", "出口 1  駅前広場（東口） ↑")
hang(-28, "↑ 一番街広場   出口 3  桃太郎大通り →", "← 出口 1  駅前・バス乗り場")
hang(-48, "出口 5  ビックカメラ方面 ↑", "↑ 一番街広場  ← JR 岡山駅")
hang(-64, "出口 7  市役所筋方面 ↑", "↑ 広場  出口 1  駅前")
# 床の案内（点字ブロック）と、柱の広告
box(0.3, 0.012, L - 2, 0, 0.006, -L / 2 - 1, mat("tactile", (0.85, 0.65, 0.15), 0.6), 1.0, "tactile")
for i, (a, b, bg, fg) in enumerate([("冬の岡山フェア", "白桃・マスカット・デミカツ", (244, 227, 194), (138, 59, 18)), ("晴れの国 おかやま", "一番街で、ただいま。", (217, 236, 245), (29, 95, 184)),
                                    ("岡山デニム", "倉敷・児島の職人の手しごと", (40, 60, 110), (240, 240, 240)), ("路面電車で行こう", "岡山駅前 〜 東山・清輝橋", (250, 245, 230), (180, 40, 40))]):
    pm = mat("poster" + str(i), img=tex_poster(str(i), a, b, bg, fg), em=0.8, bake=False)
    for sd in (-1, 1): panel(0.6, 0.8, sd * (W2 - 0.36), 1.5, -1.9 - (i * 2 + (sd > 0)) * 6.4 + (0.26 if True else 0), 0, pm, "poster", False)

# 入口（地上からの階段の下り口）: 奥へ下りてくる階段の最後の段と壁
for k in range(6): box(2 * W2 - 0.6, 0.17, 0.3, 0, 0.085 + k * 0.17, 0.5 + k * 0.3, mat("stair", (0.6, 0.58, 0.55), 0.6), 1.0, "stair")
box(2 * W2, 0.5, 0.3, 0, H - 0.25, 0.05, darkM)
ent = mat("entsign", img=tex_sign("ent", "岡山駅地下街  一番街（試し）", "地上へ  東口・駅前広場", (124, 42, 40), (255, 255, 255)), em=1.2, bake=False)
panel(4.0, 0.6, 0, H - 0.3, -0.12, math.pi, ent, "entsign", False)

# 店の並び（ガラスの正面から奥）は通れない。広場の所だけ開ける
for sd in (-1, 1):
    xa, xb = sorted((sd * W2, sd * (W2 + SD + 0.3)))
    COL.append([xa, xb, PZ + PW, 0.5]); COL.append([xa, xb, -L - 0.5, PZ - PW])
# 広場の西の端: JR 岡山駅・さんすてへ上がる階段（上の明るい口）
stM = mat("stair", (0.6, 0.58, 0.55), 0.6)
for k in range(9): box(0.32, 0.17 * (k + 1), 4.0, -W2 - 18.6 - k * 0.32, 0.085 * (k + 1), PZ, stM, 1.0, "upstair")
for zz in (PZ - 2.1, PZ + 2.1): box(3.0, 1.0, 0.08, -W2 - 20.0, 1.3, zz, metalM, 1.0, "uprail")
box(0.1, 2.2, 4.0, -W2 - 21.95, H - 0.5, PZ, mat("day", (1.0, 0.98, 0.94), em=5.0), 1.0, "updaylight")
COL.append([-W2 - 22.2, -W2 - 18.4, PZ - 2.3, PZ + 2.3])
upm = mat("upsign", img=tex_sign("up", "JR 岡山駅・さんすて岡山 ↑", "中央改札・新幹線のりかえ", (31, 47, 74), (255, 255, 255)), em=1.2, bake=False)
panel(4.0, 0.62, -W2 - 18.2, H + 0.1, PZ, -math.pi / 2, upm, "upsign", False)
print("objects bake", len(BAKE), "loose", len(LOOSE))

BL.finish({ "b":[-W2 - 22, W2 + 22, -L, 0.5], "col":COL, "start":[0, -1.2, 0], "out":[0, -0.6],
            "acts":[{ "k":"out", "lab":"階段で地上（東口）へ", "x":0, "z":-0.6, "r":1.8 },
                    { "k":"go", "lab":"階段で JR 岡山駅・さんすてへ", "to":"sanste", "x":-W2 - 17.4, "z":PZ, "r":2.0, "at":[-4.5, -1.6, 0], "say":"階段で駅の中へ…" }],
            "lanes":[[x, -2.5, x, -L + 2] for x in (-2.8, -2.0, 2.0, 2.8)] + [[-24, PZ + dz, 24, PZ + dz] for dz in (-2.3, 2.3)] },
          [((1.2, 1.6, -4.5), (88, 0, 8)), ((-2.0, 1.6, -30.0), (86, 0, -60)), ((3.0, 1.6, -37.0), (87, 0, 100))])
