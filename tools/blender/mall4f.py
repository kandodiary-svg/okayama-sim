# イオンモール岡山（試し）4 階フードコートの「建物の殻」: 床・天井・壁・照明を Blender で作り、光と影を焼き込む。
# 店のカウンター・テーブル・いす・看板・人はゲーム（lifestore.js の mall4F）が作る。その代わりの箱（caster）で影だけ落とす。
# 寸法は lifestore.js と同じ（W2 = 5, FW = 16, H = 5.2, L = 88, FC = 26。天井は H + 1.2）
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_lib import *
import bake_lib as BL

W2, FW, H, L, FC = 5.0, 16.0, 5.2, 88.0, 26.0
HC = H + 1.2; z0, z1 = -L, -L - FC
fcFloorM = mat("fcfloor", img=tex_floor(), rough=0.2); fcWallM = mat("fcwall", (0.93, 0.91, 0.87), 0.8)
woodP = mat("woodpanel", img=tex_band(), rough=0.5); dlM = mat("dlamp", (1.0, 0.95, 0.86), em=30.0)
floor_plane(-FW, FW, z1, z0, 0, fcFloorM, 1.2, "floor")
floor_plane(-FW, FW, z1, z0, HC, ceilM, 0.6, "ceil", down=True)
for sd in (-1, 1):
    box(0.2, HC, FC, sd * (FW + 0.1), HC / 2, (z0 + z1) / 2, fcWallM, 1.0, "side")
    box(0.04, 1.1, FC - 0.4, sd * (FW - 0.02), 0.55, (z0 + z1) / 2, woodP, 1.0, "wainscot")
    box(FW - W2, HC, 0.2, sd * (W2 + (FW - W2) / 2), HC / 2, z0 - 0.1, fcWallM, 1.0, "front")
box(2 * W2, HC - H, 0.2, 0, H + (HC - H) / 2, z0 - 0.1, fcWallM, 1.0, "header")
box(2 * FW, HC, 0.2, 0, HC / 2, z1 - 0.1, fcWallM, 1.0, "back")
# 天井の照明（ゲームの丸い照明と同じ所）と、カウンターの上の明るい帯
z = z0 - 2
while z > z1 + 4:
    x = -FW + 3
    while x <= FW - 3 + 1e-6: cyl(0.14, 0.01, x, HC - 0.006, z, dlM, 16, "dl"); x += 3.6
    z -= 3
cw = (2 * FW - 2) / 5; zb = z1 + 0.1
for i in range(5):
    x = -FW + 1 + cw * (i + 0.5)
    caster(cw - 0.3, H, 2.6, x, H / 2, zb + 1.25); caster(cw - 0.6, 1.0, 0.5, x, 0.5, zb + 3.0)
    box(cw - 0.8, 0.03, 0.4, x, H - 0.02, zb + 3.6, dlM, 1.0, "counterlight")
for r in range(4):
    for c in range(6):
        x = -FW + 3 + c * ((2 * FW - 6) / 5); zz = z0 - 3.5 - r * 3.6
        caster(1.1, 0.04, 0.8, x, 0.72, zz); caster(0.08, 0.7, 0.08, x, 0.35, zz)
        for s in (-0.7, 0.7): caster(0.42, 0.9, 0.42, x, 0.45, zz + s)
print("objects bake", len(BAKE), "loose", len(LOOSE), "casters", len(CASTERS))
BL.finish({ "b":[-FW, FW, z1, z0], "col":[], "start":[1.1, z0 - 1.0, 0], "out":[0, z0 - 1] },
          [((1.1, 1.6, z0 - 1.5), (86, 0, 0)), ((-10.0, 1.6, z0 - 8.0), (86, 0, -50))])
