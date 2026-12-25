# 岡山シミュレーター（OKADEN 運転席）

岡山市の中心部とその周り（東西 約11.4km × 南北 約9.1km、約104km²。北は津高台・宿〔岡山大学の北〕、南は泉田・洲崎、西は北長瀬・西長瀬、東は百間川を越えて米田・中川町まで）を 3D で再現したブラウザのシミュレーターです。
中心部（岡山駅〜表町〜岡山城の周り）は建物の外壁写真と車道・歩道の詳しいデータ（PLATEAU）があり、その外の建物は箱形（高さは実測・外壁は推定）です。
路面電車（東山線・清輝橋線）・両備バス 西大寺線・車・ヘリコプター・JR（山陽新幹線は広島〜新神戸、在来線の広域モードあり）で街を動けます。車は山陽自動車道（県内の約 100km）も走れます。歩行者・自転車・周りの車・JR の列車も走ります。

- **Windows 版**: [ダウンロード](https://github.com/kandodiary-svg/okayama-sim/releases/latest)・[遊び方の手引き](docs/WINDOWS.md)（インターネットにつながっていなくても遊べます。無料）
- 自分で作った 3D モデル（Blender の GLB）を街に入れる: [3D モデルの手引き](docs/MODELS.md)。Windows 版の作り方と公開のしかた: [docs/RELEASE.md](docs/RELEASE.md)
- 動かし方: `index.html` をブラウザで開く（同じ場所に `data/`・`audio/`・`sfx/` が必要）。GitHub Pages / Cloudflare Pages でそのまま公開できます
- 基準時点・出典・推定している所の一覧は、画面のメニューの「このシミュレーターの基準時点・出典・推定している所」

## JR の郊外区間

運転モードの「区間運転」から、岡山を出る次の区間を両方向で選べます。終着後は反対方向の発車線へ移り、運転台を交換します。

- 山陽本線 福山・姫路、伯備線 新見、赤穂線 播州赤穂
- 宇野みなと線 宇野、瀬戸大橋線 高松・宇多津、桃太郎線（吉備線）総社、津山線 津山
- 山陽新幹線 岡山↔広島・岡山↔新神戸（[延伸ガイド](SHINKANSEN_EXTENSION.md)）
- JR西日本・在来線（広域）: 線路データ上の49路線で駅を指定して運転（[広域運転ガイド](JR_WEST.md)）

徒歩モードは走行中の列車のホーム側の扉から乗降します。範囲外のホームには、対応する列車が停まる反対側のホームに移る操作があります。途中駅の時刻と、通過列車が再現区間を出る場所での降車はシミュレーター用の設定を含みます。

予讃線の坂出〜高松では普通列車を運行します。途中7駅へは坂出でマリンライナーから乗り継げます。普通列車の運行間隔と車両外観はシミュレーター用の近似です。

相生〜姫路の線形・構造物区分・ホーム輪郭は OpenStreetMap（ODbL）、沿線地形・空中写真は国土地理院、在来線の駅中心と停車場区間長は国土交通省「国土数値情報（鉄道データ）N02-25」（CC BY 4.0）を使用しました。多くの在来線駅のホーム幅・有効長・高さと線路の縦断、延長区間の一部の複線位置は推定値です。

## 出典とライセンス（重要）
このリポジトリの `LICENSE`（Unlicense）は、このシミュレーター独自のプログラム（`index.html` の中のコード）にだけ適用されます。
データは次のそれぞれのライセンスに従います。

- 路線バスの時刻・停留所・経路（`data/bus_tt.json`・`data/bus_net.bin`）: 両備バス・岡電バス・中鉄バスの GTFS-JP（Bus-Vision 岡山のオープンデータ、2026-12-25 取得）を `tools/pipeline/bus_gtfs` で加工 — CC BY 4.0。道の線は OpenStreetMap（ODbL）から作った車線に合わせています
- 建物・道路・植生・地形（`data/` の建物・道路などの形と外壁写真）: 国土交通省 Project PLATEAU 岡山市（2025年度）— CC BY 4.0
- 中心部の外の通りに面した建物の外壁の色（一部）: Mapillary の路上写真（CC BY-SA 4.0、© Mapillary と各撮影者）から推定。この色のデータ（`data/` の外壁の頂点の色のうち該当分）は CC BY-SA 4.0（`tools/pipeline/mapillary/`）
- 線路・電停・道路網・信号・横断歩道・歩道・バス停・JR の線路: © OpenStreetMap contributors — ODbL（中心部は 2026年9月26日時点、v29 で広げた所は 9月28日時点、v30 で広げた所は 9月29日時点、山陽自動車道と山陽新幹線の福山〜相生は 10月1日時点のデータ）
- 山陽自動車道の路面の高さ・山陽新幹線の縦断: 国土地理院の標高から推定した値（実際の設計値ではありません）。道路・線路の線形は上の OpenStreetMap
- 岡山駅から半径 5km の店の看板・店構え（`data/shopfronts.json`）: 店名・位置は © OpenStreetMap contributors（ODbL、2026年12月11日取得）と Overture Maps Foundation Places（CDLA Permissive 2.0、2026-11-18 リリース）。色・書体・店構えは推定
- 航空写真・遠景・山陽道沿いの地形: 国土地理院（シームレス空中写真・標高タイル）— 国土地理院コンテンツ利用規約
- 自動販売機・電柱の 3D モデル（`data/fgp/`）: Free Game 3D Assets（https://3d.freegameui.net/ ）の `model/town-vending-machine`・`model/japan-town-utility-pole-kit-astra-v001`（CC0 1.0）を `tools/pipeline/fgprops/bake.mjs` で軽量化
- 信号機・歩行者信号・「止まれ」標識・郵便ポスト・駐輪中の自転車・駐輪ラックの 3D モデル（`data/fgp/street.*`・`st_*.jpg`）: Free Game 3D Assets の `tokyo-vehicle-signal-kit`・`japan-pedestrian-signal-kit`・`japan-road-sign-kit`・`town-street-post-box-kit`・`town-parked-bicycle-kit`・`japan-bicycle-parking-rack-kit`（CC0 1.0）を `tools/pipeline/fgprops/bake2.mjs` で軽量化。郵便ポスト・一時停止・駐輪場の場所（`data/streetprops.json`）は © OpenStreetMap contributors（ODbL）から `tools/pipeline/fgprops/street_osm.py` で作成
- バス停の屋根（上屋）・ベンチの 3D モデル（`data/fgp/bstop.*`・`st_shelter*.jpg`・`st_bench*.jpg`・`st_bw*.jpg`）: Free Game 3D Assets の `town-bus-stop-kit`・`town-sidewalk-standalone-bench`（CC0 1.0）を `tools/pipeline/fgprops/bake3.mjs` で軽量化。屋根・ベンチのあるバス停（`tools/pipeline/fgprops/bstop_osm.json`）は © OpenStreetMap contributors（ODbL、2026年12月14日取得）から `bstop_osm.py` で作成し、置き場所（`data/busstopfurn.json`）は `bstop_place.js` で街を読み込んで推定
- 街の置き物・小さな建物・駅の設備など（`data/tk/`、v325）: Free Game 3D Assets（https://3d.freegameui.net/ ）の 3D モデル 189 点（CC0 1.0）を `tools/pipeline/townkit/`（元の素材の一覧は `spec.py`）で軽量化
- 人の 3D モデルと動き（`data/human/`）: 体・服・髪は MakeHuman（MPFB2 2.0、makehuman_system_assets と MakeHuman コミュニティの素材集 shirts01/pants01/skirts01/dress01/suits01/hair01/shoes01/glasses01、すべて CC0）、動きは Quaternius「Universal Animation Library」1・2（CC0）。`tools/pipeline/human/` で Blender（bpy）を使って作る（動きの移し替え・服の下の体を消す・2 段階の細かさ・絵の詰め合わせ）
- 効果音（`sfx/`）: Freesound の CC0 素材
- 「岡山で生活」（`tools/app/life.js`、v253〜）: 家の候補の町の位置は `data/poi.json`（町丁の代表点、© OpenStreetMap contributors, ODbL）。物件は架空で、家賃・築年はアットホームの岡山市北区の家賃相場（1K 平均 4.28 万円、2026年12月に確認）より安い古い部屋として決めた値。部屋の中と玄関はコードで作った形。店のレジの機械（`data/life/till.glb`）は 3DAssets.dev の CC0 素材（AI で作られたモデル。一覧は `data/life/SOURCES.md`）。コンビニの位置は `data/shopfronts.json`、スーパーの位置は `data/poi.json`。品物の値段・営業時間・ATM の手数料はシミュレーター用の目安。店の中（`tools/app/lifestore.js`）の品物と什器はすべてコードで作った形で、品物の名前は架空。並べ方と置く物（特売台・マルチ端末・中華まんのケースなど）は [Sakuragaoka Station](https://github.com/Kenton-GMI/sakuragaoka-station)（MIT License, © 2026 Sakuragaoka Station contributors）のコンビニを手本にした（コードは写していない）
- 駅の部品キット（`tools/app/stakit.js`）: 作り方・寸法の多くと、成形ベンチの座面・自動販売機・広告板・上屋の骨組み・床の目地と面取りの描き方は tokyo-platform（https://github.com/norio/tokyo-platform ）を書き換えて使用。MIT License, Copyright (c) 2026 norio。全文は `textures/pbr/NOTICE.md`
- 駅の床・屋根の質感写真（`textures/pbr/`）: Poly Haven（https://polyhaven.com/ ）の `concrete_floor`・`concrete_floor_worn_001`・`corrugated_iron`（CC0）
- 窓の向こうの部屋の絵（`data/rooms.jpg`、v271）: `tools/blender/rooms.py` で Blender（Cycles）で部屋 12 種を作り、光を焼き込んだもの（外部の素材は使っていない）
- 壁と屋上の設備の絵（`data/props_tex.jpg`）・屋根の瓦・スレート・金属の凹凸（`data/roof_tex.jpg`、v279）: `tools/blender/props.py`・`tools/blender/roofs.py` で Blender（Cycles）で作ったもの（外部の素材は使っていない）
- 外壁の絵（`data/facades.jpg`・材質の別案 `data/facades_var.jpg`、v279）: `tools/blender/facades.py` で Blender（Cycles）で窓枠・窓台・サイディング・扉などを形で作り、正面から撮ったもの。別案の石・煉瓦・板・御影石・パネル・打ち放しの模様は、ユーザーが ChatGPT で作って渡した建物パック（okayama-city-building-variants-32、使用・改変・再配布自由、クレジット不要）の `source/*.jpg` を灰色にして使った
- 窓の向こうの住まいの部屋 4 種（`data/rooms.jpg` の居間・寝室・台所・和室、v279）と、歩く人 10 人（`data/human/h_gp1`〜`h_gp10`、v279）: ユーザーが ChatGPT で作って渡したオリジナル生成の Blender データ（住まい 2 棟・歩く人パック v2。どちらも同梱の説明で CC0 相当、実在の人のスキャン・写真・有料素材なし）。部屋は `tools/blender/rooms.py`（RES_DIR）で焼き直し、人は `tools/pipeline/human/gpt_peds.py` で HumanKit の形式に変換（遠くの形は Blender で間引き）
- 3D モデル（GLB）の読み込み: three.js r128 の `GLTFLoader`（MIT License。`vendor/GLTFLoader.r128.js`）。`vendor/three.r128.oka.js` は、three.js r128 に `tools/work/mkthree.js` で手を入れた版（同じ MIT License）
- 3D 表示: three.js r128（MIT License。`vendor/three.r128.min.js` に同梱して読み込む。同梱ファイルが読めない時だけ cdnjs から読む）
