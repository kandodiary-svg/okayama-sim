# イオンモール岡山（試し）1 階の「建物の殻」: 床・天井・壁・柱・吹き抜け・エスカレーターの広間を Blender で作り、光と影を焼き込む。
# 店の中の棚や看板・ガラス・人は今まで通りゲーム（lifestore.js の buildMall）が作る。その棚の代わりの箱（caster）で影だけ落とす。
# 寸法は lifestore.js の buildMall と同じ（W2 = 5, SD = 7, FW = 16, H = 5.2, L = 88, EH = 12）
# 使い方: python3 tools/blender/mall1f.py OUT.glb [preview.png] [samples]
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL

W2, SD, FW, H, L, EH = 5.0, 7.0, 16.0, 5.2, 88.0, 12.0
ZA, RA = -44.0, 6.5                      # 吹き抜けの位置と半径
TYPES = ["fashion", "shoes", "cafe", "drug", "books", "hundred", "phone", "glasses", "fashion", "kids", "sports", "sweets"]
BG = {"fashion":(0.96, 0.95, 0.92), "shoes":(0.12, 0.31, 0.47), "cafe":(0.23, 0.16, 0.13), "drug":(0.04, 0.5, 0.43), "books":(0.48, 0.12, 0.12), "hundred":(0.91, 0.36, 0.1),
      "phone":(1, 1, 1), "glasses":(0.94, 0.94, 0.94), "kids":(0.96, 0.77, 0.27), "sports":(0.06, 0.23, 0.54), "sweets":(1.0, 0.6, 0.65)}
mallFloorM = mat("mallfloor", img=tex_floor(), rough=0.18)
cWallM = mat("cwall", (0.90, 0.88, 0.85), 0.8); pilM = mat("mpillar", (0.95, 0.94, 0.92), 0.35)
skyM = mat("sky", (0.85, 0.9, 0.97), em=5.0); dlM = mat("dlamp", (1.0, 0.96, 0.9), em=30.0); outM = mat("outside", (1.0, 0.97, 0.9), em=4.0)

# 床（通路とエスカレーターの広間）
floor_plane(-FW, FW, -L - EH, 0, 0, mallFloorM, 1.2, "floor")
# 天井（吹き抜けの穴を開ける: 穴の前・後ろ・左右の 4 枚）
CW = W2 + SD
floor_plane(-CW, CW, ZA + RA, 0, H, ceilM, 0.6, "ceil_a", down=True); floor_plane(-CW, CW, -L, ZA - RA, H, ceilM, 0.6, "ceil_b", down=True)
for sd in (-1, 1): floor_plane(min(sd * RA, sd * CW), max(sd * RA, sd * CW), ZA - RA, ZA + RA, H, ceilM, 0.6, "ceil_s", down=True)
# 吹き抜け: 四角い穴のまわりの壁（上へ 3m）と天窓
for sd in (-1, 1):
    box(2 * RA, 3.0, 0.15, 0, H + 1.5, ZA + sd * RA, cWallM, 1.0, "atr_w"); box(0.15, 3.0, 2 * RA, sd * RA, H + 1.5, ZA, cWallM, 1.0, "atr_w")
floor_plane(-RA, RA, ZA - RA, ZA + RA, H + 3.0, skyM, 1.0, "skylight", down=True)
for k in range(-2, 3): box(0.1, 0.1, 2 * RA, k * RA / 2.5, H + 2.95, ZA, darkM, 1.0, "skyframe"); box(2 * RA, 0.1, 0.1, 0, H + 2.95, ZA + k * RA / 2.5, darkM, 1.0, "skyframe")
# 入口: 外の明るさ（光る面）と両わきの壁
box(2 * W2, H, 0.05, 0, H / 2, 0.08, outM, 1.0, "outside")
for sd in (-1, 1): box(FW - W2, H, 0.2, sd * (W2 + (FW - W2) / 2), H / 2, 0.1, cWallM, 1.0, "entwall")
# 店（両側 10 軒ずつ、間口 8m）: 奥の壁・仕切り・床・天井の照明。中の棚は caster で影だけ
nPer = int((L - 6) // 8); ti = 0
for side in (-1, 1):
    for k in range(nPer):
        zc = -6 - k * 8; tp = TYPES[ti % len(TYPES)]; ti += 1; fx = side * W2
        if abs(zc - ZA) < 5:
            box(0.2, H, 8, fx + side * 0.1, H / 2, zc, cWallM, 1.0, "atr_side"); continue
        box(0.2, H, 8, side * (W2 + SD), H / 2, zc, cWallM, 1.0, "shopback")
        box(SD, H, 0.2, side * (W2 + SD / 2), H / 2, zc - 4, cWallM, 1.0, "part")
        bg = BG[tp]; back = tuple(c * 0.45 + 0.55 for c in bg)
        box(0.02, H - 0.8, 8, side * (W2 + SD - 0.12), (H - 0.8) / 2, zc, mat("back_" + tp, back, 0.8), 1.0, "backface")
        sf = (0.54, 0.42, 0.29) if tp == "cafe" else (0.84, 0.82, 0.78)
        floor_plane(min(fx, side * (W2 + SD)), max(fx, side * (W2 + SD)), zc - 4, zc + 4, 0.005, mat("sfloor_" + ("wood" if tp == "cafe" else "lino"), sf, 0.35), 1.0, "shopfloor")
        for dz in (-2.6, 0, 2.6):
            for dd in (2.0, 5.0): box(0.6, 0.03, 0.6, side * (W2 + dd), H - 0.016, zc + dz, lampM, 1.0, "slamp")
        # 影だけ: 奥の壁の棚・まん中の台・レジ（ゲームの棚と大体同じ場所）
        caster(0.45, 2.0, 7.2, side * (W2 + SD - 0.35), 1.0, zc)
        caster(0.7, 1.0, 1.8, side * (W2 + SD - 1.3), 0.5, zc + 2.6)
        caster(1.2, 1.3, 2.4, side * (W2 + 2.4), 0.65, zc - 1.5)
# 通路の天井の照明（2 列の丸い埋め込み）と柱
for z in [-3.0 - i * 3.0 for i in range(int((L - 2) // 3))]:
    if abs(z - ZA) < RA + 1: continue
    for x in (-2.4, 2.4): cyl(0.16, 0.02, x, H - 0.02, z, dlM, 16, "dl")
for z in [-12.0 - i * 16 for i in range(6)]:
    if abs(z - ZA) < 8 or z < -L + 4: continue
    for x in (-W2 + 0.35, W2 - 0.35): cyl(0.35, H, x, 0, z, pilM, 20, "pillar")
# 吹き抜けの真ん中の円いベンチ（影）とベンチ（影）
caster(4.4, 0.45, 4.4, 0, 0.225, ZA); caster(3.0, 1.0, 3.0, 0, 0.9, ZA)
for z in [-20.0 - i * 16 for i in range(5)]:
    if abs(z - ZA) < 9 or z < -L + 6: continue
    for sd in (-1, 1): caster(0.5, 0.48, 1.8, sd * (W2 - 0.75), 0.24, z)
# エスカレーターの広間（奥）: 壁・天井（上り口の暗い穴）・照明
z0, z1 = -L, -L - EH
for sd in (-1, 1):
    box(0.2, H, EH, sd * (FW + 0.1), H / 2, (z0 + z1) / 2, cWallM, 1.0, "eschall")
    box(FW - W2, H, 0.2, sd * (W2 + (FW - W2) / 2 + 0.5), H / 2, z0, cWallM, 1.0, "eschdr")
box(2 * FW, H, 0.2, 0, H / 2, z1 - 0.1, cWallM, 1.0, "escback")
floor_plane(-FW, FW, z1, z0, H, ceilM, 0.6, "ceil_e", down=True)
for x in (-12, -8, -4.5, 4.5, 8, 12):
    for z in (z0 - 2, z0 - 5, z0 - 8, z0 - 11): cyl(0.2, 0.02, x, H - 0.02, z, dlM, 16, "edl")
caster(1.2, 1.2, 9.0, -1.1, 0.6, z0 - 5.0); caster(1.2, 1.2, 9.0, 1.1, 0.6, z0 - 5.0)   # エスカレーターの影
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))

BL.finish({ "b":[-FW, FW, -L - EH, 0.5], "col":[], "start":[0, -1.8, 0], "out":[0, -0.8] },
          [((0.5, 1.6, -3.0), (88, 0, 0)), ((3.0, 1.6, -36.0), (84, 0, 10)), ((-3.0, 1.6, -80.0), (86, 0, 0))])
