# 人（HumanKit）の作り方 — v175

`data/human/` の人（19 人、スマホは 14 人）をここのスクリプトで作る。すべて CC0 の素材だけを使う。

## 素材（すべて CC0）
- MakeHuman: Blender 拡張 **MPFB2**（2.0.x）と `makehuman_system_assets`、MakeHuman コミュニティの素材集（files2.makehumancommunity.org）
  `shirts01 pants01 skirts01 dress01 suits01 hair01 shoes01 glasses01`。どれも MPFB のデータフォルダ
  （`~/.config/blender/<ver>/extensions/.user/user_default/mpfb/data/`、`bake.py` の `D`）へ展開する。
- 動き: Quaternius **Universal Animation Library** 1・2（Standard、opengameart.org）。`bake.py` の `UAL1`/`UAL2` に GLB の場所を書く。

## 手順
1. Blender を Python モジュールで（`pip install bpy`、venv の python を `run.sh` に書く）。MPFB は `bpy.ops.extensions.package_install_files` で入れる。
2. `bash bake_all.sh /tmp/hk/out` … `specs.json` の 1 人ずつ:
   - 体（アジア系の体つき・年齢・身長）＋服・ズボン/スカート・靴・眼鏡・髪・眉・目
   - 服に隠れる体（とズボンの上の方）は光線で調べて消し、縁の 1 輪だけ残して少し内側へ（突き抜け防止）
   - UE 形式 53 本の骨（MPFB の game_engine）へ、UAL の動きを「骨の向き」で移し替える（腰の上下は腰の高さの比で）
     - 立つ・歩く・走るは脚と腕の開きを狭め（`NARROW`）、指の握りをゆるめる（`RELAX`）
     - 傘（歩く/立つの右腕だけ懐中電灯を持つ動きから）、手を上げる（タクシー）、自転車をこぐ（`RIDE`: ペダルの円を脚の IK で追う。自転車は data/fgp の駐輪自転車と同じ寸法）
   - 細かさ 2 段（約 7,000 / 1,600 三角形）、1 コマごとの骨（回転＋移動、半精度）
3. `python pack.py /tmp/hk/out data/human m1 m2 … f9` … 絵（体 1024、ほかは 512 のます）を 1 枚に詰め、`humans.json` と `h_<名前>.bin`・`.webp`（`_s` は半分の大きさ。街の人はこちら）を書く。

アプリ側は `tools/app/app.js` の `HumanKit`（GPU で骨を動かす）。`?hk=0` で以前の人の形。
