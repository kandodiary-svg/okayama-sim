# 岡山シミュレーター（OKADEN 運転席）

岡山市の中心部とその周り（東西 約11.4km × 南北 約9.1km、約104km²。北は津高台・宿〔岡山大学の北〕、南は泉田・洲崎、西は北長瀬・西長瀬、東は百間川を越えて米田・中川町まで）を 3D で再現したブラウザのシミュレーターです。
中心部（岡山駅〜表町〜岡山城の周り）は建物の外壁写真と車道・歩道の詳しいデータ（PLATEAU）があり、その外の建物は箱形（高さは実測・外壁は推定）です。
路面電車（東山線・清輝橋線）・両備バス 西大寺線・車・ヘリコプター・JR（山陽新幹線は福山〜相生）で街を動けます。車は山陽自動車道（県内の約 100km）も走れます。歩行者・自転車・周りの車・JR の列車も走ります。

- 動かし方: `index.html` をブラウザで開く（同じ場所に `data/`・`audio/`・`sfx/` が必要）。GitHub Pages / Cloudflare Pages でそのまま公開できます
- 基準時点・出典・推定している所の一覧は、画面のメニューの「このシミュレーターの基準時点・出典・推定している所」

## 出典とライセンス（重要）
このリポジトリの `LICENSE`（Unlicense）は、このシミュレーター独自のプログラム（`index.html` の中のコード）にだけ適用されます。
データは次のそれぞれのライセンスに従います。

- 建物・道路・植生・地形（`data/` の建物・道路などの形と外壁写真）: 国土交通省 Project PLATEAU 岡山市（2025年度）— CC BY 4.0
- 中心部の外の通りに面した建物の外壁の色（一部）: Mapillary の路上写真（CC BY-SA 4.0、© Mapillary と各撮影者）から推定。この色のデータ（`data/` の外壁の頂点の色のうち該当分）は CC BY-SA 4.0（`tools/pipeline/mapillary/`）
- 線路・電停・道路網・信号・横断歩道・歩道・バス停・JR の線路: © OpenStreetMap contributors — ODbL（中心部は 2026年9月26日時点、v29 で広げた所は 9月28日時点、v30 で広げた所は 9月29日時点、山陽自動車道と山陽新幹線の福山〜相生は 10月1日時点のデータ）
- 山陽自動車道の路面の高さ・山陽新幹線の縦断: 国土地理院の標高から推定した値（実際の設計値ではありません）。道路・線路の線形は上の OpenStreetMap
- 岡山駅から半径 5km の店の看板・店構え（`data/shopfronts.json`）: 店名・位置は © OpenStreetMap contributors（ODbL、2026年12月11日取得）と Overture Maps Foundation Places（CDLA Permissive 2.0、2026-11-18 リリース）。色・書体・店構えは推定
- 航空写真・遠景・山陽道沿いの地形: 国土地理院（シームレス空中写真・標高タイル）— 国土地理院コンテンツ利用規約
- 自動販売機・電柱の 3D モデル（`data/fgp/`）: Free Game 3D Assets（https://3d.freegameui.net/ ）の `model/town-vending-machine`・`model/japan-town-utility-pole-kit-astra-v001`（CC0 1.0）を `tools/pipeline/fgprops/bake.mjs` で軽量化
- 効果音（`sfx/`）: Freesound の CC0 素材
- 3D 表示: three.js r128（MIT License。`vendor/three.r128.min.js` に同梱して読み込む。同梱ファイルが読めない時だけ cdnjs から読む）
