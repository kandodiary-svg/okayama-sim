# JR西日本・在来線（広域）

「JR・新幹線」→「JR西日本・在来線（広域）」を選び、路線・出発駅・到着駅を設定します。岡山から広島・神戸・下関へは「山陽本線」で選べます。大阪環状線では一周運転も選べます。区間を逆に選ぶか、終着後に折り返すこともできます。

## 範囲と簡略化
- 2025年版の国交省データが「西日本旅客鉄道・JR在来線」と分類する49路線（本数はデータ上の路線名の数）。駅の選択肢は同一路線のつながった区間に限定しています。異なる路線をまたぐ直通経路、他社線の追加、現在の運行・運休の再現は含みません。
- 実位置の線路中心線と駅位置、地理院の標高を使用。縦断勾配・速度制限・駅のホーム・編成・時刻表は簡易再現です。実在の信号、複線配線、駅舎や街並み、AI列車は広域運転モードの対応外です。広域での徒歩乗降は下記の専用モードに対応します。既存の岡山周辺のメニューおよび新幹線は従来どおり選べます。
- 鉄道データ: 国土交通省 [国土数値情報（鉄道データ）N02-25](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)（CC BY 4.0）を抽出・投影・連結。
- 地形: 国土地理院 [標高タイル](https://maps.gsi.go.jp/development/ichiran.html)（地理院コンテンツ利用規約）を再サンプリング、簡易着色。海上や標高欠測の箇所は近似。

## 確認版の適用
基点: `846879ceceb8bd067c615325046aba9035efc457`。ZIPは差分です。対象リポジトリへ上書きし、HTTPサーバーで `index.html` を開きます。初期メニューは、広域を選ぶまで広域の地形を読み込みません。

再生成: `python tools/pipeline/jr_west_network.py N02-25_GML.zip`（NumPy、SciPy、Pillow、標高タイルにアクセスできる環境）。公開用HTML/JS: `bash tools/work/mkx.sh`。グラフ・駅チェック: `node tools/tests/jr_west_network.test.cjs`。

## 徒歩・広域鉄道の確認版
基点 `6791f1e9aebe8f0786dfb9b1774bd7184d4d53a9` に対する差分。公開版とは別の確認用です。

1. 「徒歩」→ 出発地点「広域鉄道の駅から歩く・乗車する」。
2. 路線と出発駅・到着駅を選択。JR西日本の在来線49路線と山陽新幹線（広島〜新神戸）に対応。
3. 改札からホームへ進み、開いている扉に近づいて歩いて入るか、F または「乗る」を押す。座席・通路を移動でき、停車中に同じ方法でホームへ降りる。終点からは折り返し便に乗車可能。車両の系統が変わる代表区間は乗り換え便になる。

広域は既存の岡山市街の徒歩マップとは別の区間モード。駅・線路周辺を優先して描画し、街全体には歩いて出られません。発車間隔・配線やホームの長さ、駅構内の実寸、駅舎の外観は実測ではありません。主要駅の改札がホームの上下どちらにあるか、方面別のりばは [岡山](https://eki.jr-odekake.net/premises?id=0650608)、[倉敷](https://eki.jr-odekake.net/premises?id=0650612)、[福山](https://eki.jr-odekake.net/premises?id=0650620)、[広島](https://eki.jr-odekake.net/premises?id=0800613)、[神戸](https://eki.jr-odekake.net/premises?id=0610145)、[下関](https://eki.jr-odekake.net/premises?id=0800658) などのJR公式構内図を参照。広域では代表ホームと改札の動線を簡易再現し、実駅の複数ホームや設備をすべて歩き回れるわけではありません。

227系Urara・227系0番台Red Wing・京阪神223系・山口227系Kizashi・大阪環状線323系などを、使われる区間に応じて表示。車体・扉・窓・色帯・座席形式・つり革・行先表示を区別しています。関連車体をベースにした近似で、実車の全寸法・装備・後期車の差異を再現するものではありません。資料不足の区間は車両名の前に「代用車両」と表示し、実在の運用表は再現していません。新幹線は公開版の線形を使用する、700系レールスターによる全駅停車のシミュレーター便です。

主な資料: JR西日本の[普通列車一覧](https://www.westjr.co.jp/fan/paper/local/)、[岡山227系Urara](https://www.westjr.co.jp/press/article/items/250919_00_press_227keiUrara_Akolinekakudai_2.pdf)、[広島227系の運用拡大](https://www.westjr.co.jp/press/article/items/181214_00_hiroshima.pdf)、[京阪神223・225系](https://www.westjr.co.jp/press/article/2020/02/page_15645.html)、[Kizashiの外装と仕様](https://www.westjr.co.jp/press/article/items/251030_00_press_yamaguchiarea_train_2.pdf)と[運行区間](https://www.westjr.co.jp/press/article/2026/04/28/items/260428_00_press_Kizashi.pdf)、[323系の概要](https://www.westjr.co.jp/press/article/items/160229_00_323.pdf)。

新幹線経路の再生成: `python tools/pipeline/build_hs_passenger.py data data/jr_west_hs_walk.json`。ブラウザー検証: ローカルHTTPで配信の上、`EAST=1 node tools/tests/jr_west_walk_smoke.cjs`（神戸→兵庫）、`HS=1 node tools/tests/jr_west_walk_smoke.cjs`（新尾道→三原）。Playwright Core と Chromium が必要。`BASE`・`CHROMIUM` で環境を指定可能。自動検証では歩行と乗降判定を使い、列車の進行時間を短縮します。

### 精度調整版（公開保留）
- 岡山・倉敷・福山・広島・神戸・下関の再現ホームに、段差付き階段、改札階を結ぶエレベーター、出口・方面案内を追加。乗り場の範囲、改札とホームの上下関係、駅の出口・改札名は前掲の構内図と [岡山](https://eki.jr-odekake.net/barrierfree?id=0650608)・[福山](https://eki.jr-odekake.net/barrierfree?id=0650620)・[広島](https://eki.jr-odekake.net/barrierfree?id=0800613)・[神戸](https://eki.jr-odekake.net/barrierfree?id=0610145) のバリアフリー情報に準拠し、階段とエレベーターそれぞれで同じ再現ホームに行けます。構内全体・正確な設備位置は再現していません。エレベーターは代表経路です。同じ駅でも対象外の実ホームがあります（例: 神戸1番のりば）。
- Urara／Kizashiは扉間の転換クロスシートを4列、Red Wingは5列に分け、323系はロングシートと車いす・ベビーカー用スペースを維持し、優先席付近に個別肘掛けを追加。Kizashiは黒・金の前面、オレンジ色の手すり、扉周辺の余裕を近似。Red Wingの赤い転落防止ホロと扉の「出入口」表記は[JR西日本の車両愛称資料](https://www.westjr.co.jp/press/article/2015/03/page_6919.html)と[デザイン担当者の説明](https://www.westjr.co.jp/railroad/project/project_hiroshima/interview/08/)を参照。在来線車内表示は現在駅・次の駅・行先に連動（案内ラベルは日英）。
- ブラウザー確認例: 神戸で階段・エレベーターを別々に試して兵庫まで乗降、岡山の2階改札からエレベーターを降りて北長瀬まで乗降、長府から新下関でKizashiを乗降、323系で大阪から福島へ行き折り返し。全駅、全車種、実車の細寸法を確認したものではありません。
