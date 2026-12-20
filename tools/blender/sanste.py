# 岡山駅の中（中央改札のまわり）と、さんすて岡山の通り（試し・店名は架空）を Blender で作り、光と影を焼き込んで GLB にする。
# 使い方: python3 tools/blender/sanste.py OUT.glb [preview.png] [samples]
# 入口（地下街からの階段）は z = 0 側。奥（−z）へ進むと中央改札。東口へはまん中の広間の右（+x）から出る
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL

W2, SD, HS, HH = 9.0, 6.0, 3.8, 6.5     # 広間の半幅・店の奥行き・店の天井・広間の天井
BL.W2, BL.SD, BL.H = W2, SD, HS
LS, GZ, LE = 30.0, -42.0, 52.0           # 店の並ぶ長さ・改札の位置・奥の壁
stoneM = mat("stone", img=tex_floor(), rough=0.2)
panelM = mat("panel", (0.88, 0.86, 0.82), 0.4); beamM = mat("beam", (0.72, 0.70, 0.66), 0.5)
gateM = mat("gate", (0.30, 0.32, 0.36), 0.35, 0.3); gateTopM = mat("gatetop", (0.12, 0.35, 0.62), 0.3)
dayM = mat("day", (1.0, 0.98, 0.94), em=6.0)

# 床と天井（店の前は 3.8m、広間は 6.5m）
floor_plane(-W2, W2, -LE, 0, 0, stoneM, 1.2, "floor")
floor_plane(-W2, W2, -LE, 0, HH, ceilM, 0.6, "ceil", down=True)
for zc in range(-5, -int(LE), -10): box(2 * W2 - 0.4, 0.004, 0.5, 0, 0.002, zc, bandM, 1.0, "band")
box(0.3, 0.012, LE - 3, -1.2, 0.006, -LE / 2 - 1, mat("tactile", (0.85, 0.65, 0.15), 0.6), 1.0, "tactile")
# 壁: 入口側・奥・店の上の壁
box(2 * W2, HH, 0.2, 0, HH / 2, 0.6, wallM, 1.0, "frontwall"); box(2 * W2, HH, 0.2, 0, HH / 2, -LE - 0.1, panelM, 1.0, "endwall")
for sd in (-1, 1):
    box(0.3, HH - HS, LS, sd * W2, HS + (HH - HS) / 2, -LS / 2, panelM, 1.0, "upper")
    box(0.2, HH, LE - LS, sd * (W2 + 0.1), HH / 2, -LS - (LE - LS) / 2, panelM, 1.0, "sidewall")
# 柱と梁
for z in (-6.0, -15.0, -24.0, -33.0):
    for sd in (-1, 1): box(0.9, HH, 0.9, sd * 6.2, HH / 2, z, pillarM, 1.0, "pillar", col=True)
    box(2 * W2, 0.5, 0.6, 0, HH - 0.25, z, beamM, 1.0, "beam")
# 天井の照明（大きめの丸い照明を 4 列）
for z in [-3.0 - i * 3.0 for i in range(17)]:
    for x in (-6.5, -2.2, 2.2, 6.5): cyl(0.38, 0.04, x, HH - 0.04, z, lampM, 20, "dl")
# 入口: 地下街からの階段の上がり口（手すりと、下り口の暗い面）
for k in range(7): box(4.0, 0.17, 0.3, -4.5, -0.085 - k * 0.17, 0.25 + k * 0.3, mat("stair", (0.6, 0.58, 0.55), 0.6), 1.0, "stair")
for sx in (-6.6, -2.4): box(0.08, 1.0, 2.4, sx, 0.5, 1.2, metalM, 1.0, "rail")
COL.extend([[-6.7, -2.3, -0.1, 3.0]])

# さんすての店（両側、入口から 30m）
SH = [("おみやげ 晴れの国", "きびだんご・白桃・マスカット", (0.62, 0.18, 0.2), "sweets"), ("駅弁 吉備路", "祭ずし・桃太郎の祭ずし", (0.55, 0.35, 0.15), "food"),
      ("ベーカリー 駅前", "焼きたてパン", (0.75, 0.5, 0.2), "bakery"), ("カフェ さんすて", "コーヒー・白桃ラテ", (0.35, 0.22, 0.15), "cafe"),
      ("岡山デニム ストア", "ジーンズ・帆布かばん", (0.12, 0.2, 0.38), "fashion"), ("書店 ホーム", "本・旅のガイド", (0.15, 0.3, 0.55), "books"),
      ("くすりの駅", "くすり・化粧品", (0.1, 0.5, 0.3), "drug"), ("花の駅", "花・ギフト", (0.4, 0.55, 0.2), "flower"),
      ("おみやげ 桃の国", "ゼリー・ジュース", (0.85, 0.45, 0.5), "sweets"), ("雑貨 てくてく", "旅の小物", (0.45, 0.4, 0.35), "goods")]
i = 0
for sd in (-1, 1):
    z = -0.4
    while z - 5.6 > -LS + 0.2:
        nm, sub, col, kind = SH[i % len(SH)]; shop(i, sd, z, 5.6, nm, sub, col, kind); i += 1; z -= 5.6 + 0.3
    xa, xb = sorted((sd * W2, sd * (W2 + SD + 0.3))); COL.append([xa, xb, -LS, 0.6])
    box(0.2, HH, 1.1, sd * (W2 + 0.1), HH / 2, 0.1, panelM, 1.0, "gapfront")      # v269: 入口わきのすき間（外が見えていた）
    box(0.2, HS, 0.6, sd * (W2 + 0.1), HS / 2, z + 0.05, panelM, 1.0, "gapend")   # 店の列の終わりのすき間

# 中央改札: 改札機の列・駅員の窓口・大きな案内と発車案内
for x in [-6.0 + k * 1.0 for k in range(13)]:
    if abs(x) < 0.01: continue
    box(0.24, 1.0, 1.7, x, 0.5, GZ, gateM, 1.0, "gate"); box(0.26, 0.05, 1.72, x, 1.02, GZ, gateTopM, 1.0, "gatetop")
    box(0.18, 0.06, 0.25, x, 1.06, GZ + 0.6, mat("reader", (0.15, 0.6, 0.85), em=1.5), 1.0, "reader")
COL.append([-6.2, -5.8, GZ - 0.85, GZ + 0.85]); COL.append([5.8, 6.2, GZ - 0.85, GZ + 0.85])
for sd in (-1, 1):
    box(W2 - 6.3, 2.6, 2.0, sd * (6.3 + (W2 - 6.3) / 2), 1.3, GZ, panelM, 1.0, "office", col=True)   # 改札の両わきの駅事務室
    box(W2 - 6.4, 1.0, 0.05, sd * (6.3 + (W2 - 6.4) / 2), 1.6, GZ + 1.02, mat("window", (0.25, 0.32, 0.38), 0.1, 0.4), 1.0, "office_window")
COL.append([-W2, W2, -LE - 0.5, GZ - 0.9])   # 改札の向こうへは入れない
def sign(key, w, h, text, sub, bg, fg, x, y, z, ry=0.0, em=1.2):
    m = mat("sg_" + key, img=tex_sign(key, text, sub, bg, fg, int(1024 * min(1, w / h / 5.3)) if w / h < 5.3 else 1024, 192), em=em, bake=False)
    return panel(w, h, x, y, z, ry, m, "sign_" + key, False)
sign("gate", 7.0, 0.8, "中央改札  Central Gate", "在来線のりば・新幹線のりかえ", (31, 47, 74), (255, 255, 255), 0, 3.2, GZ + 0.95)
box(7.2, 0.9, 0.1, 0, 3.2, GZ + 0.88, darkM, 1.0, "gatesignbox")
def tex_board(key, title, rows):
    p = TEX + "/b_" + key + ".png"; im = Image.new("RGB", (1024, 320), (12, 12, 14)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 1023, 54], fill=(30, 40, 70)); d.text((20, 10), title, font=font(34), fill=(255, 255, 255))
    for j, (a, b, c2) in enumerate(rows):
        y = 72 + j * 62; fa = 36
        while d.textlength(a, font=font(fa)) > 430 and fa > 20: fa -= 2
        d.text((20, y + (36 - fa) // 2), a, font=font(fa), fill=(255, 150, 40)); d.text((480, y), b, font=font(36), fill=(120, 230, 120)); w = d.textlength(c2, font=font(36)); d.text((1000 - w, y), c2, font=font(36), fill=(240, 240, 240))
    im.save(p); return p
for sd, title, rows in ((-1, "在来線 のりば案内", [("快速 マリンライナー", "高松", "5・6 番"), ("特急 やくも", "出雲市", "1・2 番"), ("普通", "福山", "1・2 番"), ("普通", "津山", "9 番")]),
                        (1, "在来線 のりば案内", [("普通", "宇野", "3・4 番"), ("普通", "総社", "9 番"), ("特急 南風", "高知", "5・6 番"), ("新幹線", "東京・博多", "21〜26 番")])):
    bm = mat("board" + str(sd), img=tex_board(str(sd), title, rows), em=1.5, bake=False)
    panel(5.2, 1.62, sd * 3.4, 4.6, GZ + 0.9, 0, bm, "board", False); box(5.4, 1.8, 0.12, sd * 3.4, 4.6, GZ + 0.8, darkM, 1.0, "boardbox")
# 改札の向こう: のりばへの通路（明るい壁と案内）
box(2 * W2, 0.3, 0.3, 0, HS, GZ - 4, beamM, 1.0, "beam2")
sign("track", 5.5, 0.6, "1〜9 番のりば →", "在来線", (31, 47, 74), (255, 255, 255), -3.5, 3.0, -LE + 0.05)
sign("shink", 5.5, 0.6, "新幹線のりかえ ←", "21〜26 番のりば", (0, 90, 160), (255, 255, 255), 3.5, 3.0, -LE + 0.05)
# 東口へ（右の壁の明るい出口）と、西口の案内
box(0.1, 3.0, 5.0, W2 + 0.05, 1.5, -37.0, dayM, 1.0, "eastday")
for zz in (-39.6, -34.4): box(0.3, 3.2, 0.3, W2 - 0.1, 1.6, zz, darkM, 1.0, "doorframe")
sign("east", 4.0, 0.5, "東口  →", "バス・タクシー・路面電車", (31, 47, 74), (255, 255, 255), W2 - 1.0, 3.3, -37.0, -math.pi / 2)
box(0.1, 3.0, 5.0, -W2 - 0.05, 1.5, -37.0, dayM, 1.0, "westday")
sign("west", 4.0, 0.5, "←  西口", "運動公園口", (31, 47, 74), (255, 255, 255), -W2 + 1.0, 3.3, -37.0, math.pi / 2)
sign("ent", 4.2, 0.55, "地下街（一番街）へ ↓", "東口の地下", (124, 42, 40), (255, 255, 255), -4.5, 2.6, 0.45, math.pi)
# つるした案内
for z, a, b in ((-8.0, "中央改札 ↑   東口 →", "地下街（一番街）↓"), (-20.0, "中央改札 ↑   新幹線のりかえ ↑", "さんすて岡山  地下街 ↓")):
    sign("h%da" % -z, 3.4, 0.4, a, None, (31, 47, 74), (255, 255, 255), 0, 3.6, z + 0.04); sign("h%db" % -z, 3.4, 0.4, b, None, (31, 47, 74), (255, 255, 255), 0, 3.6, z - 0.04, math.pi)
    box(3.5, 0.44, 0.06, 0, 3.6, z, darkM, 1.0, "hangbox")
    for x in (-1.5, 1.5): box(0.015, HH - 3.85, 0.015, x, (HH + 3.85) / 2, z, metalM, 1.0, "hangrod")
# 広間の家具: ベンチ・コインロッカー・切符売り場の券売機
for x in (-4.5, 4.5):
    box(2.2, 0.08, 0.55, x, 0.45, -36.0, woodM, 1.0, "bench", col=True)
for k in range(4): box(0.9, 1.9, 0.6, -8.4, 0.95, -31.5 - k * 0.92, mat("locker", (0.75, 0.78, 0.8), 0.3, 0.3), 1.0, "locker")
COL.append([-W2, -8.0, -35.4, -31.0])
for k in range(3): box(0.8, 1.7, 0.6, 8.4, 0.85, -31.5 - k * 0.9, mat("tvm", (0.2, 0.45, 0.7), 0.4), 1.0, "tvm")
COL.append([8.0, W2, -34.0, -31.0])
sign("tvm", 2.6, 0.4, "きっぷうりば", "IC カードのチャージ", (0, 90, 160), (255, 255, 255), 8.65, 2.2, -32.4, -math.pi / 2)
print("objects bake", len(BAKE), "loose", len(LOOSE))

BL.finish({ "b":[-W2, W2, -LE, 0.5], "col":COL, "start":[-4.5, -1.6, 0], "out":[W2 - 0.9, -37.0],
            "acts":[{ "k":"out", "lab":"東口へ出る", "x":W2 - 0.9, "z":-37.0, "r":1.8 },
                    { "k":"go", "lab":"階段で地下街（一番街）へ", "to":"chika", "x":-4.5, "z":-0.9, "r":1.6, "at":[-21.0, -36.0, -math.pi / 2], "say":"階段で地下街へ…" },
                    { "k":"info", "lab":"中央改札", "msg":"中央改札です。この先ののりばは、まだ作っていません。電車に乗るときは、地上の駅から入ります。", "x":0, "z":GZ + 1.6, "r":2.5 },
                    { "k":"info", "lab":"西口（運動公園口）", "msg":"西口へは、まだ出られません。", "x":-W2 + 0.9, "z":-37.0, "r":1.8 }],
            "lanes":[[x, -3.0, x, GZ + 2.5] for x in (-3.2, -1.5, 1.5, 3.2)] + [[-7.5, -37.5, 7.5, -37.5], [-7.5, -36.5, 7.5, -36.5]], "nWalk":16 },
          [((0.0, 1.6, -3.0), (88, 0, 0)), ((3.5, 1.6, -30.0), (86, 0, 10)), ((-6.0, 1.6, -20.0), (87, 0, -40))])
