# 岡山シミュレーター用 3D 素材

- 配布元: Free Game 3D Assets（https://3d.freegameui.net/ ）
- ライセンス: 全 242 点とも CC0-1.0（クレジット表記不要）
- 取得: 2026-12-24（UTC）、公式 CLI `freegame3d@1`（1.1.0）
- 生成 AI で作られた素材が含まれることがあります。販売・公開の時は、各ストアの規約に従って申告してください（配布元の注意書き）。
- 材質の PNG は 2048×2048。法線は OpenGL（+Y）向き。`_basecolor` と他のマップを組で使います。
- 保存先は `<kind>s/<slug>/`。「ZIP」列は最初に渡した 30 点の ZIP の番号です。後から足した 212 点は「—」です。
- モデルのキットは部品を横に並べて 1 つの GLB に入れてあります。寸法は並べた全体の大きさです。
- 後から足したモデル 180 点は軽くした版です。絵だけを長い辺 1024px までに縮め（透明なしは JPEG、透明ありは PNG）、形・材質の分け方・部品の名前・向き・寸法は元のままです。最初の 30 点のモデル 9 点は元の大きさのままです。
- マンホール蓋の標準の大きさ 2 m は実物より大きいので、約 0.6 m に縮めてください。看板・標識の地名や店名は架空です。

## 材質（PNG）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 古びたアスファルト（無彩色） | `material/asphalt-weathered-neutral` | https://3d.freegameui.net/materials/asphalt-weathered-neutral | 20.9 MB（4 枚）、1 枚 4×4 m | 車道・駐車場の基本の路面（乾いた灰色）。AO なし | 2 |
| 排水性アスファルト舗装 | `material/ground-porous-asphalt-drainage` | https://3d.freegameui.net/materials/ground-porous-asphalt-drainage | 12.0 MB（5 枚）、1 枚 1×1 m | 幹線道路の排水性舗装。目の粗い路面 | 3 |
| 御影石の小舗石 | `material/ground-granite-setts` | https://3d.freegameui.net/materials/ground-granite-setts | 6.1 MB（5 枚）、1 枚 0.9×0.9 m | 歩道・広場の御影石の小舗石 | 2 |
| バーナー仕上げの花崗岩 | `material/stone-granite-flamed-slab` | https://3d.freegameui.net/materials/stone-granite-flamed-slab | 9.9 MB（5 枚）、1 枚 1.2×1.2 m | 歩道・駅前広場・階段の御影石の板石 | 4 |
| コンクリート平板舗装 | `material/ground-concrete-flag-slab` | https://3d.freegameui.net/materials/ground-concrete-flag-slab | 5.6 MB（5 枚）、1 枚 1.2×1.2 m | 歩道のコンクリート平板 | 4 |
| 刷毛引き仕上げコンクリート | `material/ground-concrete-broom-finish` | https://3d.freegameui.net/materials/ground-concrete-broom-finish | 6.7 MB（5 枚）、1 枚 2×2 m | 車の乗り入れ部・スロープ・駐車場の土間 | 1 |
| タイル柄サイディングの壁 | `material/wall-siding-tile-pattern` | https://3d.freegameui.net/materials/wall-siding-tile-pattern | 2.2 MB（5 枚）、1 枚 0.91×0.91 m | 住宅の外壁（タイル柄サイディング） | 2 |
| 落ち着いた茶色の木目サイディング | `material/wall-siding-woodgrain-pattern-muted-brown` | https://3d.freegameui.net/materials/wall-siding-woodgrain-pattern-muted-brown | 9.5 MB（5 枚）、1 枚 1.82×1.82 m | 住宅の外壁（木目サイディング、張り分け用） | 5 |
| 繊維セメント外壁 | `material/building-fiber-cement` | https://3d.freegameui.net/materials/building-fiber-cement | 1.6 MB（3 枚）、1 枚 1×1 m | 住宅の外壁（無地の窯業系）。法線・AO なし | 1 |
| 粗いウォームグレーの漆喰 | `material/rough-plaster-warm-gray` | https://3d.freegameui.net/materials/rough-plaster-warm-gray | 21.4 MB（4 枚）、1 枚 4×4 m | モルタル壁・塀の代用（名前は漆喰。モルタルの材質は無かった）。AO なし | 1 |
| いぶし瓦 | `material/building-roof-tile-kawara-ibushi` | https://3d.freegameui.net/materials/building-roof-tile-kawara-ibushi | 9.6 MB（5 枚）、1 枚 2.12×2.12 m | 和風住宅のいぶし瓦の屋根 | 5 |
| 銀黒釉の日本瓦 | `material/roof-kawara-glazed-j-ginkuro` | https://3d.freegameui.net/materials/roof-kawara-glazed-j-ginkuro | 0.6 MB（5 枚）、1 枚 2.12×2.12 m | 住宅の銀黒の釉薬瓦の屋根 | 6 |

## デカール（透過 PNG）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| アスファルトの亀甲状ひび割れ | `decal/road-asphalt-crack-network-alligator-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-asphalt-crack-network-alligator-pigment-015110-20261008 | 0.2 MB、1024×1024 px、標準 2×2 m | 古い車道の亀甲状のひび | 4 |
| アスファルトの長い一本ひび | `decal/road-asphalt-crack-single-long-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-asphalt-crack-single-long-pigment-015110-20261008 | 26 KB、1024×512 px、標準 2×1 m | 車道の一本の長いひび | 2 |
| 舗装ひび補修のシール材 | `decal/asphalt-crack-sealant-patch` | https://3d.freegameui.net/decals/asphalt-crack-sealant-patch | 0.1 MB、1024×1024 px、標準 2×2 m | ひびを埋めたシール材の補修跡 | 4 |
| 補修パッチの境界 | `decal/road-patched-asphalt-edge-sealant-outline-decal` | https://3d.freegameui.net/decals/road-patched-asphalt-edge-sealant-outline-decal | 3 KB、816×616 px、標準 2.04×1.54 m | 四角い補修跡の縁取り（中は透明。濃い路面と重ねる） | 2 |
| マンホール蓋上面(「雨水」刻印・鋳鉄・風化)decal | `decal/manhole-cover-storm-drain-kanji-weathered-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-storm-drain-kanji-weathered-night-20261012-235134 | 1.8 MB、1024×1024 px、標準 2×2 m | 車道・歩道の「雨水」マンホール。標準 2m は大きいので約 0.6m に縮める | 6 |
| マンホール蓋上面(亀甲模様・鋳鉄・使用感)decal | `decal/manhole-cover-tortoise-shell-cast-iron-worn-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-tortoise-shell-cast-iron-worn-night-20261012-235134 | 1.7 MB、1024×1024 px、標準 2×2 m | 無地（亀甲模様）のマンホール。約 0.6m に縮める | 6 |
| 外壁の雨だれ | `decal/exterior-rain-streaks` | https://3d.freegameui.net/decals/exterior-rain-streaks | 0.4 MB、1024×1024 px、標準 2×2 m | 外壁の雨だれ（茶色、広め） | 2 |
| 雨だれの縦筋汚れ | `decal/wall-rain-streak-vertical-grime` | https://3d.freegameui.net/decals/wall-rain-streak-vertical-grime | 0.3 MB、1024×1024 px、標準 2×2 m | 窓下・庇下の雨だれの縦筋 | 3 |
| エアコンのドレン水の垂れ跡 | `decal/wall-air-conditioner-drip-stain-overlay-20261008` | https://3d.freegameui.net/decals/wall-air-conditioner-drip-stain-overlay-20261008 | 0.2 MB、1024×1024 px、標準 2×2 m | エアコン室外機・ドレン管の下の垂れ跡 | 3 |

## モデル（GLB）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の路地・軒先の鉢植えと発泡スチロールプランター群 | `model/town-alley-potted-plant-cluster` | https://3d.freegameui.net/models/town-alley-potted-plant-cluster | 13.8 MB、23,756 三角形、4.01×0.98×2 m | 軒先の植木鉢・プランター・発泡スチロール箱の鉢。重めなので必要な部品だけ使うとよい | 3 |
| 観葉植物キット | `model/room-houseplant-kit` | https://3d.freegameui.net/models/room-houseplant-kit | 0.9 MB、2,970 三角形、1.83×1.32×0.79 m | 軽い植木鉢 3 種（室内向けの植物）。玄関先に | 6 |
| Tokyo building HVAC and service kit | `model/building-hvac-service-kit` | https://3d.freegameui.net/models/building-hvac-service-kit | 11.1 MB、11,828 三角形、14.31×3.36×1.55 m | エアコン室外機（床置き・壁付け）、電気メーター、配管、ダクト。ガスメーターの近い代わり | 4 |
| 日本の集合住宅向け集合郵便受け・宅配ボックスキット | `model/town-mailbox-delivery-locker-kit` | https://3d.freegameui.net/models/town-mailbox-delivery-locker-kit | 3.4 MB、2,556 三角形、3.32×1.83×0.64 m | アパート・マンションの集合郵便受けと宅配ボックス | 3 |
| 日本の住宅・表札とインターホンパネル（単体・候補） | `model/town-house-nameplate-intercom-panel` | https://3d.freegameui.net/models/town-house-nameplate-intercom-panel | 1.0 MB、132 三角形、0.38×1.61×0.45 m | 戸建ての門柱（郵便受け・インターホン・表札。表札は無地） | 6 |
| 日本の住宅街・戸建て用カーポートと機能門柱キット | `model/town-house-carport-gatepost-kit` | https://3d.freegameui.net/models/town-house-carport-gatepost-kit | 5.5 MB、1,364 三角形、14.56×2.88×5 m | カーポート（1 台・2 台用）、門扉、機能門柱 | 5 |
| 日本の街路・車止めポールキット | `model/town-bollard-car-stop-kit` | https://3d.freegameui.net/models/town-bollard-car-stop-kit | 1.0 MB、4,016 三角形、5.26×0.85×0.2 m | 歩道の車止めポール・ボラード・U 字型の柵 | 6 |
| 日本のコインパーキング・月極駐車場設備キット | `model/town-parking-lot-equipment-kit` | https://3d.freegameui.net/models/town-parking-lot-equipment-kit | 2.8 MB、492 三角形、9.13×2.2×1 m | コインパーキングのロック板・精算機・遮断機・無地の看板 | 4 |
| 駅前・住宅街の周辺案内地図板（単体・自立式） | `model/town-area-wayfinding-map-board` | https://3d.freegameui.net/models/town-area-wayfinding-map-board | 4.9 MB、132 三角形、1.36×1.94×0.4 m | 駅前の案内板。地図は架空で題字は文字化け（□□□）のため、絵の差し替えを勧める | 5 |

## 後から足した物（192 点）

### 材質（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 焼杉板 | `material/wood-yakisugi-board` | https://3d.freegameui.net/materials/wood-yakisugi-board | 10.0 MB（5 枚）、2048×2048 px、1 枚 1.8×1.8 m | 現代的な和風住宅や伝統的な日本家屋、塀、小屋、建築表現のシーンなど、黒っぽく質感のある木肌が欲しい場面に向いています。 | — |
| 塗装した波板トタン | `material/metal-corrugated-sheet-painted` | https://3d.freegameui.net/materials/metal-corrugated-sheet-painted | 3.8 MB（5 枚）、2048×2048 px、1 枚 1.02×1.02 m | 小屋やフェンス、倉庫、屋根、壁などに使えます。 | — |
| 割肌コンクリートブロック | `material/masonry-split-face-block` | https://3d.freegameui.net/materials/masonry-split-face-block | 11.2 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 壁や塀、擁壁、基礎、設備棟などに使えます。 | — |

### デカール（9 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| マンホール蓋上面(「汚水」刻印・鋳鉄・泥汚れ)decal | `decal/manhole-cover-sewage-kanji-muddy-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-sewage-kanji-muddy-night-20261012-235134 | 1.8 MB、1024×1024 px、1 枚 2×2 m | 道路や舗装に投影して、街のディテールを加えられます。 | — |
| マンホール蓋上面(「上水」刻印・鋳鉄・新品)decal | `decal/manhole-cover-water-supply-kanji-fresh-night-20261012-235134` | https://3d.freegameui.net/decals/manhole-cover-water-supply-kanji-fresh-night-20261012-235134 | 1.4 MB、1024×1024 px、1 枚 2×2 m | 道路や舗装に投影して、くっきりとした設備のディテールを加えられます。 | — |
| マンホール縁の砂まじり汚れ | `decal/manhole-rim-grit-stain-localized` | https://3d.freegameui.net/decals/manhole-rim-grit-stain-localized | 0.2 MB、1024×1024 px、1 枚 2×2 m | 縁が透明になじむので、道路上のマンホールや排水口の周囲に自然に貼れます。 | — |
| 植木鉢の水跡リング | `decal/planter-mineral-ring` | https://3d.freegameui.net/decals/planter-mineral-ring | 0.3 MB、1024×1024 px、1 枚 2×2 m | 植木鉢の下にできる、ミネラル分を含んだ水跡のリングのデカールです。 | — |
| ブロック塀の白華 | `decal/block-wall-efflorescence` | https://3d.freegameui.net/decals/block-wall-efflorescence | 0.8 MB、1024×1024 px、1 枚 2×2 m | コンクリートブロック塀に出た白華（エフロレッセンス）を表す、繰り返しのない投影デカールです。 | — |
| 町看板小型(ゴミ出しのルール 緑×白・丸ゴシック・曜日表付き) | `decal/town-sign-garbage-rules-night-20261016-170006` | https://3d.freegameui.net/decals/town-sign-garbage-rules-night-20261016-170006 | 0.4 MB、512×768 px、1 枚 1×1.5 m | ゴミ集積所の近くや壁、看板に貼れます。 | — |
| 注意看板（宅配ボックスをご利用ください） | `decal/signboard-delivery-box-please-use` | https://3d.freegameui.net/decals/signboard-delivery-box-please-use | 0.3 MB、1024×512 px、1 枚 2×1 m | 住宅やマンションの門、ドア、壁、郵便受けまわりに投影して使えます。 | — |
| 注意看板（訪問販売・勧誘お断り） | `decal/signboard-no-solicitation-sales-refused` | https://3d.freegameui.net/decals/signboard-no-solicitation-sales-refused | 0.3 MB、1024×512 px、1 枚 2×1 m | 玄関ドアや門、郵便受け、住宅の壁に投影して使えます。 | — |
| 駐車場看板（「P 月極駐車場」・青地に白文字） | `decal/signboard-parking-monthly-blue-p-push-20261031` | https://3d.freegameui.net/decals/signboard-parking-monthly-blue-p-push-20261031 | 16 KB、512×1024 px、1 枚 1×2 m | 看板プレートやフェンス、壁に貼って小さな駐車場を演出できます。 | — |

### モデル: 建物・人工物 / 建物・外観（48 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 屋台キット | `model/cyber-street-food-stall-kit` | https://3d.freegameui.net/models/cyber-street-food-stall-kit | 1.4 MB、8,528 三角形、11.26×2.66×1.94 m | 麺・ラーメンの屋台、串焼きの屋台、キッチンカーに加え、丸椅子、提灯、暖簾といった小物も含みます。 | — |
| 下町の長屋（外装＋内装） | `model/house-shitamachi-rowhouse-kit` | https://3d.freegameui.net/models/house-shitamachi-rowhouse-kit | 13.9 MB（）、54,852 三角形、17.27×7.73×8.72 m | 昭和レトロの町並みや路地裏のシーン、現代日本の住宅街のレベルに向いています。 | — |
| 戸建Aの家（外装＋内装） | `model/house-suburban-a-kit` | https://3d.freegameui.net/models/house-suburban-a-kit | 7.7 MB（）、15,338 三角形、8.06×7.7×10.27 m | 現代日本の郊外の住宅街に合い、ライフシミュレーションや街づくりゲームなど、典型的な日本の家庭の家が欲しい場面に使えます。 | — |
| 箱型Bの家（外装＋内装、6×8 m・2階） | `model/house-tokyo-box-b-kit` | https://3d.freegameui.net/models/house-tokyo-box-b-kit | 7.0 MB（）、15,334 三角形、6.38×6.7×8.34 m | 現代の東京の住宅街や都市の住まいのシーンに合い、ライフシミュレーションや街のシーン、現代日本の家が必要なゲームに向いています。 | — |
| 低層アパート（外装＋内装） | `model/house-tokyo-low-rise-apartment-kit` | https://3d.freegameui.net/models/house-tokyo-low-rise-apartment-kit | 10.1 MB（）、38,250 三角形、19.06×6.79×8.65 m | 外廊下と外階段を備え、現代日本の住宅街や一人暮らしの部屋の舞台づくりに向いています。 | — |
| 狭小Cの家（外装＋内装、4×9 m・3階） | `model/house-tokyo-narrow-c-kit` | https://3d.freegameui.net/models/house-tokyo-narrow-c-kit | 9.3 MB（）、19,554 三角形、5.18×9.98×10.8 m | 現代日本の住宅街、生活シミュレーション、街づくりゲームに適しています。 | — |
| Kabukicho nightlife facade kit | `model/kabukicho-night-facade-kit` | https://3d.freegameui.net/models/kabukicho-night-facade-kit | 6.0 MB（）、11,364 三角形、10.64×20.69×11.2 m | 雑居ビル、ネオン看板や電飾看板、シャッターを備えた、歌舞伎町風の夜の繁華街ファサードを再現するリアルな3Dモデルキットです。 | — |
| ホームの待合室 | `model/railway-platform-waiting-room-kit` | https://3d.freegameui.net/models/railway-platform-waiting-room-kit | 1.3 MB、8,958 三角形、9.37×2.77×3.25 m | ベンチのある待合所として、駅構内や線路沿い、田舎のローカル駅や無人駅の風景に向いています。 | — |
| 構内の売店（キオスク型・無銘） | `model/railway-station-kiosk-kit` | https://3d.freegameui.net/models/railway-station-kiosk-kit | 0.7 MB、4,216 三角形、3.79×2.6×3.07 m | 駅の構内やホーム、通勤圏の街並みを作るキットとして使えます。 | — |
| 鉄筋コンクリート校舎キット（教室棟・階段室・昇降口） | `model/school-classroom-building-kit` | https://3d.freegameui.net/models/school-classroom-building-kit | 20.9 MB（）、136,106 三角形、28.86×14.69×14.77 m | 学校の敷地や日本の町並み、日常系・アドベンチャー系ゲームの舞台づくりに向いています。 | — |
| 体育館の建物キット（大屋根・アーチ屋根） | `model/school-gymnasium-building-kit` | https://3d.freegameui.net/models/school-gymnasium-building-kit | 32.8 MB（）、263,492 三角形、107.66×12.68×27.76 m | 学園もの、日常系、シミュレーション、アドベンチャーなどのゲームの背景に向いています。 | — |
| Shibuya stacked commercial facade kit | `model/shibuya-commercial-facade-kit` | https://3d.freegameui.net/models/shibuya-commercial-facade-kit | 4.6 MB（）、5,016 三角形、9.04×26.49×13.4 m | 日本の繁華街やネオンの映える夜景に向いており、現代の都市を舞台にしたゲームやシーンで歓楽街のにぎわいを演出できます。 | — |
| 東京の町・1階のコインランドリー店舗モジュール（無銘） | `model/tokyo-coin-laundry-shopfront` | https://3d.freegameui.net/models/tokyo-coin-laundry-shopfront | 8.0 MB（）、4,424 三角形、8.7×3.6×7 m | 現代の東京の住宅街や商店街に合い、シティビルダー、ドライブ、探索ゲームで身近な店舗を並べるのに便利です。 | — |
| Tokyo commercial corner-building kit | `model/tokyo-commercial-corner-kit` | https://3d.freegameui.net/models/tokyo-commercial-corner-kit | 7.0 MB（）、18,668 三角形、33.13×17.46×11.13 m | 店舗の入口や看板などのパーツを組み合わせて使えます。 | — |
| 日本の町のコンビニエンスストア（無銘） | `model/tokyo-convenience-store-kit` | https://3d.freegameui.net/models/tokyo-convenience-store-kit | 2.4 MB、4,284 三角形、31.72×6×28.4 m | 住宅街や駅前、幹線沿いの敷地などに置けます。 | — |
| 駅前の百貨店・大型商業ビル | `model/tokyo-department-store-building-kit` | https://3d.freegameui.net/models/tokyo-department-store-building-kit | 6.5 MB（）、27,816 三角形、48.64×46.3×39.38 m | 繁華街や駅前広場にぴったりで、現代でも昭和レトロな街でも使えます。 | — |
| 角地の曲面ファッションビル | `model/tokyo-fashion-building-rounded-corner-kit` | https://3d.freegameui.net/models/tokyo-fashion-building-rounded-corner-kit | 36.9 MB（）、248,932 三角形、37.41×45.69×29.42 m | 繁華街の交差点や駅前エリアなど、現代の日本の都市に似合います。 | — |
| 超高層ガラスオフィスタワー（40階前後） | `model/tokyo-highrise-glass-office-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-glass-office-tower-kit | 2.9 MB、8,820 三角形、48.36×170×45.68 m | オフィス街や繁華街のスカイラインに向いています。 | — |
| 超高層の格子外壁タワー（1970〜90年代型） | `model/tokyo-highrise-grid-facade-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-grid-facade-tower-kit | 2.7 MB、8,664 三角形、58×160.35×47.98 m | 新宿のようなオフィス街や繁華街に合い、現代にも昭和レトロにも対応します。 | — |
| 高層ホテルタワー（25〜35階） | `model/tokyo-highrise-hotel-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-hotel-tower-kit | 6.0 MB（）、5,816 三角形、48.2×106.2×32.6 m | 現代の東京風の駅前や繁華街に向いています。 | — |
| マンハッタン風セットバック複合タワー（低層商業＋高層オフィス） | `model/tokyo-highrise-mixeduse-podium-tower-kit` | https://3d.freegameui.net/models/tokyo-highrise-mixeduse-podium-tower-kit | 2.1 MB、18,112 三角形、43.3×148.4×39.05 m | マンハッタンやアールデコを思わせる石張りの外観で、現代日本の繁華街や駅前、オフィス街の背景に適しています。 | — |
| 東京下町・看板建築の2〜3階建て商店 | `model/tokyo-kanban-kenchiku-shophouse-kit` | https://3d.freegameui.net/models/tokyo-kanban-kenchiku-shophouse-kit | 6.2 MB（）、9,556 三角形、13.66×8.91×10.21 m | 下町や商店街、現代から昭和レトロまでの街並みに向いており、懐かしい日本の通りづくりに役立ちます。 | — |
| 東京下町の町工場（波板の小工場） | `model/tokyo-machi-koba-workshop-kit` | https://3d.freegameui.net/models/tokyo-machi-koba-workshop-kit | 5.3 MB（）、10,372 三角形、16.35×7.02×9.87 m | 下町の路地裏を舞台にした日本の町並みシーンで、工業的で昭和の雰囲気のある通りを作るのに向いています。 | — |
| Tokyo five-storey apartment facade kit | `model/tokyo-midrise-apartment-kit` | https://3d.freegameui.net/models/tokyo-midrise-apartment-kit | 4.8 MB（）、6,900 三角形、27.06×15.09×12.15 m | 現代の東京の住宅街や駅周辺のシーンに合います。 | — |
| Tokyo aging office facade kit | `model/tokyo-office-facade-kit` | https://3d.freegameui.net/models/tokyo-office-facade-kit | 4.6 MB（）、8,424 三角形、19.98×33.86×16.67 m | 現代の日本の都市にあるオフィス街や駅前の通りに向いています。 | — |
| 日本の商店街アーケード（全蓋型・片側型）モジュール | `model/tokyo-shotengai-arcade-kit` | https://3d.freegameui.net/models/tokyo-shotengai-arcade-kit | 2.6 MB、8,832 三角形、36.15×9.34×7 m | 現代の日本の町にある屋根付きの商店街づくりに向いており、パーツを組み合わせて、都市や探索系のシーンに屋根付きの商業通りを作れます。 | — |
| ターミナル駅の駅ビル | `model/tokyo-station-building-kit` | https://3d.freegameui.net/models/tokyo-station-building-kit | 4.5 MB、13,360 三角形、84.24×32×40.4 m | 現代の日本の駅前広場や繁華街のシーンに向いています。 | — |
| タワーマンション（30〜45階） | `model/tokyo-tower-condominium-kit` | https://3d.freegameui.net/models/tokyo-tower-condominium-kit | 1.4 MB、17,182 三角形、38.4×117.6×43.7 m | 現代の住宅街や駅前に合うほか、未来的なサイバーパンクのスカイラインにも使えます。 | — |
| Tokyo narrow mixed-use building kit | `model/tokyo-zakkyo-building-kit` | https://3d.freegameui.net/models/tokyo-zakkyo-building-kit | 5.5 MB（）、10,964 三角形、12.04×20.54×15.01 m | 現代の東京の繁華街や駅前の通りに合います。 | — |
| 町のパン屋・洋菓子店ファサード（候補） | `model/town-bakery-pastry-shopfront` | https://3d.freegameui.net/models/town-bakery-pastry-shopfront | 4.2 MB（）、716 三角形、3.6×3.66×6.92 m | 商店街や住宅街など、現代の日本の町並みに合います。 | — |
| 町の理容店ファサード（候補） | `model/town-barbershop-storefront` | https://3d.freegameui.net/models/town-barbershop-storefront | 4.0 MB（）、832 三角形、3.6×3.5×6.69 m | 2パーツのキットで、商店街や下町、住宅街に向いています。 | — |
| ビジネスホテル（細長い10階建て、小窓の格子） | `model/town-business-hotel-building` | https://3d.freegameui.net/models/town-business-hotel-building | 2.9 MB、6,524 三角形、10.36×33.98×22.78 m | 現代の日本の都市シーンの背景ビルやスカイラインの埋め草として、ドライブゲームやオープンワールドのマップにも使えます。 | — |
| 団地の住棟（5階建て・階段室型） | `model/town-danchi-apartment-block` | https://3d.freegameui.net/models/town-danchi-apartment-block | 2.8 MB、21,000 三角形、48.16×14.69×10.85 m | 昭和レトロや現代の日本の住宅街、郊外マップ、懐かしさのある物語の舞台に使えます。 | — |
| 地域の中規模病院 | `model/town-hospital-building-kit` | https://3d.freegameui.net/models/town-hospital-building-kit | 3.1 MB、13,976 三角形、61.08×31×35.08 m | 救急入口や病棟を備えた外観で、繁華街や郊外の街並みのランドマークや背景建物として使えます。 | — |
| 日本の町の交番（小型の独立建物） | `model/town-koban-police-box` | https://3d.freegameui.net/models/town-koban-police-box | 2.0 MB、2,648 三角形、11.39×6.35×7.41 m | 駅前や交差点、住宅街に置くと、現代日本の町並みにわかりやすい目印を加えられます。 | — |
| 軽量鉄骨プレハブの2階建て仮設事務所（長屋型・外廊下） | `model/town-lightweight-steel-prefab-two-storey-office` | https://3d.freegameui.net/models/town-lightweight-steel-prefab-two-storey-office | 3.2 MB、18,752 三角形、19.4×6.93×7.34 m | 工事現場や資材置き場、駐車場、仮設校舎など、現代日本の町並みやオフィス周辺のシーンに向いています。 | — |
| 中層オフィス・テナントビル（10階前後、側面に鉄骨の外階段） | `model/town-midrise-office-external-stair-building` | https://3d.freegameui.net/models/town-midrise-office-external-stair-building | 4.1 MB、36,504 三角形、14.67×37.22×15.27 m | 10階前後の中層オフィス・テナントビルに、側面の鉄骨の外階段を備えた写実的な3Dモデルです。 | — |
| 町の診療所・歯科医院ファサード（候補） | `model/town-neighborhood-clinic-shopfront` | https://3d.freegameui.net/models/town-neighborhood-clinic-shopfront | 1.7 MB、1,264 三角形、3.64×6.74×8.42 m | 住宅街や商店街の一角に建つ小さな医療施設で、現代日本の町並みに説得力のある商業・公共の建物を加えられます。 | — |
| 日本の郊外・幹線道路沿いの小規模ガソリンスタンドキット（給油キャノピーとポンプ島、小さな管理棟） | `model/town-neighborhood-gas-station-kit` | https://3d.freegameui.net/models/town-neighborhood-gas-station-kit | 4.4 MB（）、7,652 三角形、20.65×5.39×11.9 m | ドライブゲームやオープンワールド、現代日本の郊外の町並みに向いています。 | — |
| 日本の住宅街・小さな郵便局支店の建物（候補） | `model/town-neighborhood-post-office-branch` | https://3d.freegameui.net/models/town-neighborhood-post-office-branch | 4.1 MB（）、2,932 三角形、10.08×3.69×9.45 m | 住宅街や郊外によく見られる公共施設で、静かな通りからオープンワールドのマップまで、現代日本の町並みに生活感のある建物を加えられます。 | — |
| 町の薬局・ドラッグストアファサード（候補） | `model/town-pharmacy-drugstore-storefront` | https://3d.freegameui.net/models/town-pharmacy-drugstore-storefront | 2.9 MB、2,732 三角形、7.44×3.74×7.8 m | 日本の薬局・ドラッグストアのファサードを写実的に表現した3Dモデルです。 | — |
| 町の青果店・花屋ファサード（候補） | `model/town-produce-flower-shopfront` | https://3d.freegameui.net/models/town-produce-flower-shopfront | 7.3 MB（）、2,608 三角形、3.66×3.66×7.58 m | 地元の商店街や下町によく見られる店構えで、現代日本の町並みに活気ある店先を加えられます。 | — |
| 東京下町の銭湯（宮造りの入口と煙突） | `model/town-sento-bathhouse-kit` | https://3d.freegameui.net/models/town-sento-bathhouse-kit | 8.8 MB（）、9,944 三角形、17.57×23.63×25.9 m | 昭和レトロな下町の街並みや、ノスタルジックなアドベンチャー、写実的な都市シーンに適しています。 | — |
| 下町の定食屋・喫茶店1階ショップフロントモジュール（候補） | `model/town-shitamachi-diner-shopfront` | https://3d.freegameui.net/models/town-shitamachi-diner-shopfront | 7.0 MB（）、1,004 三角形、4.64×7.06×7.11 m | 暖簾やメニュースタンドで飾り付けでき、商店街や東京の下町、昭和の雰囲気を持つ写実的な街並みシーンに向いています。 | — |
| 郊外の小さな駅舎と駅前（橋上でない地上駅） | `model/town-suburban-station-building-kit` | https://3d.freegameui.net/models/town-suburban-station-building-kit | 9.7 MB（）、42,832 三角形、20.62×4.36×12.82 m | 写実的な現代の町並みで、郊外の駅前やアプローチのシーン作りに適しています。 | — |
| タイル張りの分譲マンション（12階前後、連続バルコニー） | `model/town-tiled-condominium-tower` | https://3d.freegameui.net/models/town-tiled-condominium-tower | 4.7 MB（）、149,376 三角形、30.07×39.15×17.04 m | 住宅街や駅前、都市のスカイラインなどに配置でき、現代日本のシティ系・街づくり系ゲームの背景建物として活躍します。 | — |
| 昭和の町角・たばこ屋の小窓店舗 | `model/town-tobacco-kiosk-shop` | https://3d.freegameui.net/models/town-tobacco-kiosk-shop | 10.4 MB（）、5,904 三角形、3.64×2.9×8.4 m | 単体の店舗として使え、下町や商店街の角に置くだけで、レトロでノスタルジックな日本の街並みを演出できます。 | — |
| ユニットハウス（工事現場事務所・平屋の単棟） | `model/town-unit-house-site-office` | https://3d.freegameui.net/models/town-unit-house-site-office | 5.0 MB、3,712 三角形、5.96×2.89×2.82 m | 背景の小道具としても、建物キットの一部としても使えます。 | — |

### モデル: 建物・人工物 / 街路の設備（26 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 発電機キット（開放フレーム・防音インバーター・トレーラー型ディーゼル） | `model/cyber-generator-kit` | https://3d.freegameui.net/models/cyber-generator-kit | 2.2 MB、22,500 三角形、4×2.19×3.98 m | 路地裏や工事現場、屋台、夜景のシーンで、臨時の電源や停電の演出に使えます。 | — |
| 街灯・監視カメラ・ボラードキット | `model/cyber-street-fixture-kit` | https://3d.freegameui.net/models/cyber-street-fixture-kit | 1.3 MB、4,880 三角形、10.15×5.59×3.51 m | 繁華街の夜景やSF都市の環境づくりに向いています。 | — |
| 日本の路側・駅前向け自転車駐輪ラックキット | `model/japan-bicycle-parking-rack-kit` | https://3d.freegameui.net/models/japan-bicycle-parking-rack-kit | 0.4 MB、4,356 三角形、1.48×0.41×0.65 m | 現代日本の町並みステージ、都市シミュレーション、街の背景づくりに便利です。 | — |
| 百葉箱キット | `model/school-instrument-shelter-kit` | https://3d.freegameui.net/models/school-instrument-shelter-kit | 0.6 MB、4,080 三角形、0.9×1.97×0.9 m | 温度計などの気象観測機器を収める小さな観測小屋で、学校の敷地や理科の授業シーン、昭和レトロな雰囲気の場面に合います。 | — |
| 日本の住宅街・古い家や神社の竹垣（建仁寺垣・四つ目垣）モジュールキット | `model/town-bamboo-garden-fence-kit` | https://3d.freegameui.net/models/town-bamboo-garden-fence-kit | 2.8 MB、7,236 三角形、7.12×1.95×0.21 m | パーツをつなげて、伝統的な雰囲気の境界の垣根や目隠しを作れます。 | — |
| 日本の路線バス停留所キット | `model/town-bus-stop-kit` | https://3d.freegameui.net/models/town-bus-stop-kit | 1.3 MB、1,372 三角形、9.87×2.78×1.81 m | 現代の日本の道端や駅前の景観づくりに向いており、街並み、通勤シーン、ドライブゲーム、都市型オープンワールドの背景にも使えます。 | — |
| 日本の町・空き地や月極駐車場を囲むチェーンリンクフェンスのモジュールキット | `model/town-chain-link-fence-kit` | https://3d.freegameui.net/models/town-chain-link-fence-kit | 5.8 MB、4,824 三角形、5.46×1.83×2.4 m | 空き地や月極駐車場を囲む用途に加え、資材置き場、学校、公園にも合います。 | — |
| 日本の住宅街・町内会掲示板キット | `model/town-community-notice-board` | https://3d.freegameui.net/models/town-community-notice-board | 0.9 MB、1,056 三角形、8.66×2.17×0.41 m | 日常の地域らしさを加える小さな街路小物です。 | — |
| 日本の駅前・集合住宅向け屋根付き大型駐輪場シェルターキット | `model/town-covered-bicycle-shelter-kit` | https://3d.freegameui.net/models/town-covered-bicycle-shelter-kit | 1.5 MB、1,456 三角形、12.55×2.74×4.78 m | パーツを組み合わせて、屋根付きの駐輪エリアを作れます。 | — |
| 日本の住宅街・街区表示板と町名地番プレート | `model/town-district-nameplate-sign-kit` | https://3d.freegameui.net/models/town-district-nameplate-sign-kit | 0.5 MB、4,232 三角形、6×10×0.41 m | 電柱に取り付けるタイプも含む、日本の住宅街の街区表示板や町名地番プレートの3Dモデルのキットです。 | — |
| 日本の住宅街・選挙ポスター掲示場（無地の区画板） | `model/town-election-poster-board` | https://3d.freegameui.net/models/town-election-poster-board | 1.1 MB、3,180 三角形、19.7×2.31×1.22 m | ポスターを貼るための無地の区画を備えた、日本の選挙ポスター掲示場の3Dモデルです。 | — |
| Japanese neighborhood garbage collection cage | `model/town-garbage-collection-cage` | https://3d.freegameui.net/models/town-garbage-collection-cage | 0.8 MB、2,686 三角形、1.26×1.07×0.95 m | 単体で置ける街路小物です。 | — |
| 日本の下町・路地の手押しポンプ井戸（井戸枠型・防災井戸の流し台型） | `model/town-hand-pump-well` | https://3d.freegameui.net/models/town-hand-pump-well | 0.6 MB、2,600 三角形、5.27×1.25×0.93 m | 写実的な日本の町並みや昭和の趣のある裏通り、防災をテーマにした舞台に使えます。 | — |
| 和風の街路灯（行灯型・灯籠型、古い町並みの路地） | `model/town-japanese-style-andon-streetlight` | https://3d.freegameui.net/models/town-japanese-style-andon-streetlight | 1.4 MB、9,832 三角形、3.17×3.5×0.78 m | 古い町並みの路地や庭園、寺社の参道などにぴったりで、現代の街並みから昭和レトロ、時代劇風のステージまで幅広く使えます。 | — |
| 日本の駅前・屋外喫煙所パーティションと灰皿スタンドキット | `model/town-outdoor-smoking-area-kit` | https://3d.freegameui.net/models/town-outdoor-smoking-area-kit | 1.0 MB、3,772 三角形、6.83×2.3×2.31 m | 駅前広場やオフィス街など、現代日本の都市の街路シーンに向いています。 | — |
| 公園灯・ポールトップ灯と足元灯 | `model/town-park-post-top-light` | https://3d.freegameui.net/models/town-park-post-top-light | 1.2 MB、10,090 三角形、3.95×4.01×0.58 m | 日本の公園や遊歩道に置かれる、ポールトップ型の街灯と足元を照らす低い灯りをまとめた写実調の3Dモデルのキットです。 | — |
| 日本の街路・駅前の無銘公衆電話ボックスキット | `model/town-public-phone-booth-kit` | https://3d.freegameui.net/models/town-public-phone-booth-kit | 2.6 MB、25,232 三角形、4.67×2.2×0.92 m | 駅前や歩道に置けます。 | — |
| 日本の街路・自販機横リサイクルボックスキット | `model/town-recycling-bin-kit` | https://3d.freegameui.net/models/town-recycling-bin-kit | 0.6 MB、3,524 三角形、3.28×1.24×0.64 m | 写実的な造形で、駅前や公園、歩道に置けば、現代日本の町並みに生活感のある小物を加えられます。 | — |
| 商店街の装飾街路灯（すずらん灯・フラッグアーム付き） | `model/town-shotengai-decorative-streetlight` | https://3d.freegameui.net/models/town-shotengai-decorative-streetlight | 1.0 MB、22,602 三角形、6.54×4.89×1.49 m | すずらん灯とフラッグアームを備えた、日本の商店街向け装飾街路灯の3Dモデルキットです。 | — |
| 日本の商店街・住宅街の単独歩道ベンチ | `model/town-sidewalk-standalone-bench` | https://3d.freegameui.net/models/town-sidewalk-standalone-bench | 0.6 MB、728 三角形、6.2×0.84×0.57 m | 商店街、住宅街、駅前、公園などに置け、現代日本の街並みやシティ系ゲームのストリートファニチャーとして使いやすい素材です。 | — |
| 路上設置型ATMボックス（独立筐体、単体） | `model/town-standalone-atm-kiosk` | https://3d.freegameui.net/models/town-standalone-atm-kiosk | 0.5 MB、2,370 三角形、0.74×1.8×0.82 m | 駅前や商店街、歩道など、現代日本の街並みや都市系ゲーム、シティシミュレーションのシーンに向いています。 | — |
| 日本の商店街・駅前の独立防犯カメラポール | `model/town-standalone-security-camera-pole` | https://3d.freegameui.net/models/town-standalone-security-camera-pole | 0.6 MB、1,444 三角形、1.8×2.7×0.62 m | 住宅街、路地裏、広場などに置けば、防犯設備のある現代の街並みや都市シーンを自然に演出できます。 | — |
| 駅の自動改札機（通常・端・仕切り柵） | `model/town-station-ticket-gate-kit` | https://3d.freegameui.net/models/town-station-ticket-gate-kit | 1.6 MB、14,918 三角形、4.28×1.01×1.62 m | ICカード式の改札をイメージしており、駅構内や通路、駅前など、現代日本の都市・電車系ゲームのシーンに適しています。 | — |
| 駅の券売機（タッチパネル式） | `model/town-station-ticket-machine-kit` | https://3d.freegameui.net/models/town-station-ticket-machine-kit | 0.6 MB、4,498 三角形、0.82×1.75×0.6 m | 駅構内や駅前のシーンに向いており、自動改札機と組み合わせれば、現代日本の鉄道シーンをよりリアルに作れます。 | — |
| 日本の街路・無銘の郵便差出箱（丸型・角型）キット | `model/town-street-post-box-kit` | https://3d.freegameui.net/models/town-street-post-box-kit | 0.6 MB、5,216 三角形、1.77×1.4×0.63 m | 街角の赤い郵便ポスト（角型・丸型の 2 種。〒マーク入り） | — |
| 屋外飲料自動販売機（白・赤・青） | `model/town-vending-machine` | https://3d.freegameui.net/models/town-vending-machine | 1.3 MB、13,512 三角形、3.7×1.83×0.77 m | 道路沿いや駅前、住宅街の小物として使え、現代日本の街並みや都市探索系ゲームに、身近なディテールを加えられます。 | — |

### モデル: 建物・人工物 / 道路・交通設備（15 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| Japanese pedestrian-signal and crossing kit | `model/japan-pedestrian-signal-kit` | https://3d.freegameui.net/models/japan-pedestrian-signal-kit | 0.5 MB、4,308 三角形、3.32×3.73×0.86 m | 現代日本の交差点や道路の再現に向いています。 | — |
| Japanese urban road-sign and pole kit | `model/japan-road-sign-kit` | https://3d.freegameui.net/models/japan-road-sign-kit | 1.4 MB、6,104 三角形、7.95×2.78×0.18 m | 現代日本の町や都市の道路・交差点に合います。 | — |
| ホームの床・縁石・点字ブロックのモジュール | `model/railway-platform-slab-kit` | https://3d.freegameui.net/models/railway-platform-slab-kit | 5.5 MB（）、1,392 三角形、36.61×1.5×15.5 m | ホームの床、縁石、点字ブロック、スロープ、階段を扱え、駅前や線路沿いのシーンづくりに使えます。 | — |
| 線路（レール・枕木・バラスト）のモジュール | `model/railway-track-module-kit` | https://3d.freegameui.net/models/railway-track-module-kit | 4.2 MB（）、31,512 三角形、36.12×0.59×4.9 m | PC枕木と木枕木の両方の雰囲気を備え、狭軌の路線づくりに向いています。 | — |
| 分岐器（ポイント） | `model/railway-turnout-kit` | https://3d.freegameui.net/models/railway-turnout-kit | 1.8 MB、24,316 三角形、30.08×1.39×8.26 m | トングレールやクロッシング、護輪軌条を備えた狭軌の線路キットで、駅構内や駅前、車両基地、昭和レトロから現代までの鉄道シーンに向いています。 | — |
| 鉄道の高架とガードのモジュール | `model/tokyo-elevated-railway-kit` | https://3d.freegameui.net/models/tokyo-elevated-railway-kit | 12.5 MB（）、120,184 三角形、101.3×12.04×52.03 m | 現代の街並みにも昭和レトロな街並みにも合い、駅前や線路沿い、ガード下の道路シーンづくりに向いています。 | — |
| Tokyo streetlight and utility-light kit | `model/tokyo-streetlight-kit` | https://3d.freegameui.net/models/tokyo-streetlight-kit | 0.5 MB、4,588 三角形、8.6×8.15×3.84 m | 道路や住宅街、商店街、特に夜景のシーンに向いています。 | — |
| Tokyo vehicle traffic-signal kit | `model/tokyo-vehicle-signal-kit` | https://3d.freegameui.net/models/tokyo-vehicle-signal-kit | 0.9 MB、5,730 三角形、4.76×7.05×0.52 m | 現代の日本の街並みの交差点や道路に向いています。 | — |
| 日本の道路工事・仮設保安用品キット | `model/town-construction-barrier-kit` | https://3d.freegameui.net/models/town-construction-barrier-kit | 0.8 MB、3,704 三角形、7.67×1.45×0.91 m | 道路や歩道に置くだけで、工事現場や迂回路、道路補修のシーンを作れます。 | — |
| Japanese convex traffic mirror with weathered orange pole | `model/town-convex-traffic-mirror` | https://3d.freegameui.net/models/town-convex-traffic-mirror | 0.5 MB、5,522 三角形、0.63×3.12×0.35 m | 現代の日本の住宅地、道路シーン、オープンワールドのマップに配置して使えます。 | — |
| 日本のガードレール用反射板・視線誘導標（デリニエータ）キット | `model/town-guardrail-reflector-delineator-kit` | https://3d.freegameui.net/models/town-guardrail-reflector-delineator-kit | 0.9 MB、2,728 三角形、3.87×0.9×0.14 m | 道路や郊外の道に向いています。 | — |
| 日本の歩道・横断防止柵とガードパイプ／ガードレールのモジュールキット | `model/town-pedestrian-guard-fence-kit` | https://3d.freegameui.net/models/town-pedestrian-guard-fence-kit | 2.0 MB、12,768 三角形、13.06×0.87×10.31 m | 歩道、道路、交差点など、現代日本の町並みシーンに向いています。 | — |
| 日本の横断歩道橋（階段・桁・目隠し板）モジュール | `model/town-pedestrian-overpass-kit` | https://3d.freegameui.net/models/town-pedestrian-overpass-kit | 2.3 MB、3,980 三角形、21.94×6.96×35.52 m | モジュール式のパーツを組み合わせて、道路をまたぐ歩道橋を作れます。 | — |
| 日本の郊外駅前・踏切の警報機と遮断機キット | `model/town-railway-level-crossing-kit` | https://3d.freegameui.net/models/town-railway-level-crossing-kit | 1.1 MB、5,740 三角形、9.5×5.96×0.75 m | 踏切警報機、遮断機、踏切標識をそろえた日本の踏切の3Dモデルキットで、点滅灯に使える発光パーツも含みます。 | — |
| 日本の通学路・横断旗立てスタンドと通学路注意看板キット | `model/town-school-route-flag-stand-sign-kit` | https://3d.freegameui.net/models/town-school-route-flag-stand-sign-kit | 1.5 MB、764 三角形、2.42×1.4×0.34 m | 住宅街や交差点、学校周辺のシーンに使え、ドライブや探索、街づくり系のゲームで現代日本の街並みをリアルに演出できます。 | — |

### モデル: 建物・人工物 / 建物パーツ（12 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| Tokyo external balcony and stair kit | `model/building-balcony-stair-kit` | https://3d.freegameui.net/models/building-balcony-stair-kit | 1.5 MB、5,660 三角形、2.18×4.3×4.42 m | 東京をイメージした現代の街並みで、住宅街や繁華街の建物にディテールを加えるモジュール式の建物パーツとして使えます。 | — |
| 東京の中低層ビル屋上・高置水槽と塔屋設備キット | `model/building-rooftop-water-tank-kit` | https://3d.freegameui.net/models/building-rooftop-water-tank-kit | 1.8 MB、6,086 三角形、17.73×4.95×6.05 m | 屋上はもちろん、住宅街や繁華街など、現代の東京風の街並みづくりに向いています。 | — |
| Generic urban signage frame kit | `model/building-signage-frame-kit` | https://3d.freegameui.net/models/building-signage-frame-kit | 1.3 MB、5,244 三角形、9.67×4.5×1.89 m | 店舗の看板、袖看板、電飾看板、メニューボード、テント庇などをそろえた写実的な3Dモデルのキットです。 | — |
| Tokyo building window and door module kit | `model/building-window-door-kit` | https://3d.freegameui.net/models/building-window-door-kit | 4.2 MB、12,972 三角形、27.19×3.06×0.45 m | 住宅街や商店街など、現代日本の街並みを組み立てる際に幅広く使えます。 | — |
| 伸縮門扉キット（鉄閘の蛇腹格子・たたんだ鉄閘・横引きアコーディオン門扉・格子の開き戸） | `model/cyber-collapsible-gate-kit` | https://3d.freegameui.net/models/cyber-collapsible-gate-kit | 2.7 MB、22,352 三角形、9.54×2.25×0.45 m | 路地裏、店先、繁華街、駐車場など、サイバーパンク、現代、昭和レトロな街並みに合います。 | — |
| 外階段・非常階段キット | `model/cyber-fire-escape-stair-kit` | https://3d.freegameui.net/models/cyber-fire-escape-stair-kit | 3.9 MB（）、2,976 三角形、8.99×4.05×8.29 m | 集合住宅や路地裏の壁に取り付けて縦方向のディテールを加えられ、夜の繁華街や密集した住宅街、SFのレベルデザインに向いています。 | — |
| 屋上設備キット | `model/cyber-rooftop-equipment-kit` | https://3d.freegameui.net/models/cyber-rooftop-equipment-kit | 2.2 MB（）、7,796 三角形、9.93×5.8×6.26 m | ビルの屋上に散りばめて説得力のある屋上空間を作れ、未来都市のスカイラインやアクション向けの屋上ステージ、夜景に向いています。 | — |
| 壁面配管・ダクトキット | `model/cyber-wall-pipe-duct-kit` | https://3d.freegameui.net/models/cyber-wall-pipe-duct-kit | 1.9 MB、7,196 三角形、5.63×1.02×0.37 m | 建物の壁を覆うように配置して、ざらついた路地裏、集合住宅、町工場の街並みを作れます。 | — |
| 東京の集合住宅・2段式機械式駐車装置（昇降式） | `model/tokyo-two-level-lift-parking` | https://3d.freegameui.net/models/tokyo-two-level-lift-parking | 1.2 MB、1,932 三角形、5.3×3.58×4.84 m | 現代の東京のマンション敷地や月極駐車場に向いており、都市の環境に日常的な住宅まわりのディテールを加えられます。 | — |
| 戸建て庭先の屋外収納庫（樹脂/金属製の小型物置、単体） | `model/town-residential-outdoor-storage-shed` | https://3d.freegameui.net/models/town-residential-outdoor-storage-shed | 2.6 MB（）、656 三角形、1.54×2×0.79 m | 単体で配置しやすく、住宅街や裏庭、郊外の街並みなど、現代日本の町や生活シミュレーション系のゲームに適しています。 | — |
| エスカレーター（商業施設のガラス欄干型・駅のステンレス欄干型） | `model/vehicle-escalator-kit` | https://3d.freegameui.net/models/vehicle-escalator-kit | 3.5 MB、33,128 三角形、4.38×5.45×12.6 m | 現代の商業施設や駅構内、売り場など、シティ系やシミュレーション、ウォークスルー系のゲームに適しています。 | — |
| 乗用エレベーター（かごと乗り場） | `model/vehicle-passenger-elevator-kit` | https://3d.freegameui.net/models/vehicle-passenger-elevator-kit | 1.7 MB、25,360 三角形、2.4×3.04×1.61 m | オフィス、商業施設、マンション、駅構内など、現代の都市系やシミュレーション、探索系のゲームに使えます。 | — |

### モデル: 建物・人工物 / インフラ（11 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 電線束・配電箱キット | `model/cyber-cable-junction-kit` | https://3d.freegameui.net/models/cyber-cable-junction-kit | 1.6 MB、13,764 三角形、7.04×4.53×1.14 m | 路地裏、繁華街、集合住宅の壁面ディテールに最適で、サイバーパンクや現代の街並みに使えます。 | — |
| 電柱・腕金キット | `model/cyber-utility-pole-kit` | https://3d.freegameui.net/models/cyber-utility-pole-kit | 1.1 MB、16,536 三角形、4.72×8×0.56 m | 夜景のシーンや近未来の街並みのレベルで、頭上のインフラとして雰囲気を高めたいときに向いています。 | — |
| Japan Town Utility Pole Kit Astra V001 | `model/japan-town-utility-pole-kit-astra-v001` | https://3d.freegameui.net/models/japan-town-utility-pole-kit-astra-v001 | 0.3 MB、1,216 三角形、2.5×10.32×1 m | 町並みシーン、都市シミュレーション、オープンワールドに、リアルなインフラを加えたいときにおすすめです。 | — |
| 駅のエレベーター塔（ガラス張り） | `model/railway-elevator-tower-kit` | https://3d.freegameui.net/models/railway-elevator-tower-kit | 1.4 MB、16,072 三角形、2.8×10.42×2.7 m | 線路脇や駅構内、駅前広場に置けるバリアフリー設備として使えます。 | — |
| 跨線橋（屋根付き階段・通路） | `model/railway-footbridge-kit` | https://3d.freegameui.net/models/railway-footbridge-kit | 8.5 MB、59,396 三角形、119.78×9.27×3.24 m | 屋根付きの階段と通路、橋脚のパーツを組み合わせて、線路上の橋を作れます。 | — |
| ホーム上屋（屋根と柱） | `model/railway-platform-canopy-kit` | https://3d.freegameui.net/models/railway-platform-canopy-kit | 6.3 MB、15,520 三角形、30.77×4.5×12.43 m | 電車シミュレーターや駅構内、日本の街並みを舞台にしたゲームのレベル制作に向いています。 | — |
| ホームドア・可動柵（腰高） | `model/railway-platform-door-kit` | https://3d.freegameui.net/models/railway-platform-door-kit | 2.5 MB、16,652 三角形、17.38×1.4×0.39 m | 線路への転落を防ぐ設備として、日本の駅構内やプラットホームの背景に使えます。 | — |
| 日本の町・防災行政無線の屋外拡声子局（スピーカー柱） | `model/town-disaster-radio-speaker-pole` | https://3d.freegameui.net/models/town-disaster-radio-speaker-pole | 0.7 MB、6,552 三角形、6.34×14.3×1.75 m | 現代の日本の町、田舎のマップ、防災をテーマにしたゲームに、リアルなインフラの細部を加えられます。 | — |
| 日本の街路・消防設備キット（地上式消火栓・消火器格納箱） | `model/town-fire-safety-street-kit` | https://3d.freegameui.net/models/town-fire-safety-street-kit | 0.9 MB、4,738 三角形、4.61×3.58×0.34 m | 写実的な現代の日本の町並みや都市型ゲームで、インフラの細部表現に使えます。 | — |
| 東京の歩道・地上設置型の電力・通信キャビネットキット | `model/town-ground-utility-cabinet-kit` | https://3d.freegameui.net/models/town-ground-utility-cabinet-kit | 0.7 MB、1,596 三角形、3.85×1.3×1.13 m | 現代の日本の都市シーンやオープンワールドのマップに、リアルな設備の細部を加えられます。 | — |
| 日本のコンクリート電柱・支線（支持線）とアンカーブロック | `model/town-utility-pole-guy-wire-anchor` | https://3d.freegameui.net/models/town-utility-pole-guy-wire-anchor | 0.5 MB、1,728 三角形、2.75×10.02×0.41 m | 住宅街や路地裏、郊外の道路に置けば、電線まわりのインフラが加わり、現代日本の街並みにリアリティが出ます。 | — |

### モデル: 自然・環境 / 植物（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 竹キット | `model/nature-bamboo-kit` | https://3d.freegameui.net/models/nature-bamboo-kit | 0.9 MB、4,003 三角形、18.25×11.4×5.48 m | 竹林や竹藪、竹の群生を作れる写実系の竹の3Dモデルキットです。 | — |
| シダ・木性シダキット | `model/nature-fern-kit` | https://3d.freegameui.net/models/nature-fern-kit | 1.2 MB、1,376 三角形、2.9×0.9×1.45 m | 森の下草を埋めて、林や熱帯エリアに緑の密度を加えるのに向いています。 | — |
| 草花キット（野の花・花畑） | `model/nature-flower-kit` | https://3d.freegameui.net/models/nature-flower-kit | 2.1 MB、2,606 三角形、3.97×1.83×0.7 m | 1本ずつ置いても花畑として敷き詰めても使え、開けた地面に彩りを添えます。 | — |
| 草・葦キット | `model/nature-grass-reed-kit` | https://3d.freegameui.net/models/nature-grass-reed-kit | 2.2 MB、6,493 三角形、7.57×2.5×1.2 m | 水辺や開けた土地に草むらを加えるのに使えます。 | — |
| 地面の雑草キット（Terrain のディテール用） | `model/nature-terrain-grass-detail-kit` | https://3d.freegameui.net/models/nature-terrain-grass-detail-kit | 1.7 MB、1,990 三角形、4.59×0.52×0.32 m | エノコログサ、オオバコ、タンポポ、芝草の株など、地面の雑草を集めた写実系の3Dモデルキットで、Terrainのディテール用に使えます。 | — |
| 盆栽キット | `model/room-bonsai-kit` | https://3d.freegameui.net/models/room-bonsai-kit | 2.6 MB、11,826 三角形、1.02×0.44×0.34 m | 松やもみじの盆栽、苔玉など、小さな鉢植えをそろえた写実的な3Dモデルのキットです。 | — |
| 日本の街路樹（ハナミズキ・イチョウ）と植樹ます・保護格子 | `model/town-street-tree-kit` | https://3d.freegameui.net/models/town-street-tree-kit | 3.2 MB、8,242 三角形、21.03×6.47×3.8 m | 歩道や道路沿いの緑を写実的に表現でき、現代日本の街並みや住宅街、都市シーンの制作に適しています。 | — |

### モデル: 自然・環境 / 樹木（8 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 丸太・倒木キット | `model/nature-log-kit` | https://3d.freegameui.net/models/nature-log-kit | 2.7 MB（）、4,000 三角形、10.59×1.52×7 m | 森の地面に自然な散らかりを加えられます。 | — |
| ヤシキット（ココヤシ・ナツメヤシ・ロイヤル・ワシントン・ソテツ） | `model/nature-palm-kit` | https://3d.freegameui.net/models/nature-palm-kit | 3.6 MB、4,964 三角形、47.35×18.6×10.7 m | 熱帯エリアやビーチ、公園など、現代やファンタジーのゲームに向いています。 | — |
| 切り株キット | `model/nature-stump-kit` | https://3d.freegameui.net/models/nature-stump-kit | 4.2 MB、4,802 三角形、10.85×1.04×2.88 m | 森・林や田舎のシーンで、現代、和風、ファンタジーなどのゲームに使えます。 | — |
| 広葉樹キット（オーク・ブナ・シナノキ・白樺） | `model/nature-tree-broadleaf-kit` | https://3d.freegameui.net/models/nature-tree-broadleaf-kit | 4.1 MB、9,198 三角形、77.52×18.48×22.15 m | 温帯の森や公園、丘陵を、自然な樹種の混ざりで作れます。 | — |
| 桜キット（ソメイヨシノ・シダレザクラ・ヤエザクラ・ヤマザクラ） | `model/nature-tree-cherry-kit` | https://3d.freegameui.net/models/nature-tree-cherry-kit | 3.4 MB、20,617 三角形、57.45×15×14.48 m | 日本らしい季節感のある風景を手軽に作れます。 | — |
| 針葉樹キット（トウヒ・ヨーロッパアカマツ・モミ） | `model/nature-tree-conifer-kit` | https://3d.freegameui.net/models/nature-tree-conifer-kit | 3.7 MB、7,018 三角形、37.06×19.7×9.47 m | 常緑の森や雪をかぶった高地の風景づくりに使えます。 | — |
| 日本の針葉樹キット（スギ・ヒノキ・アカマツ・クロマツ） | `model/nature-tree-japan-conifer-kit` | https://3d.freegameui.net/models/nature-tree-japan-conifer-kit | 4.3 MB、7,928 三角形、62.35×29.6×10.8 m | 現代、昭和レトロ、時代劇、ファンタジー、SFなど幅広いゲームの屋外シーンに向いています。 | — |
| 桜・紅葉・イチョウ・シダレヤナギキット | `model/nature-tree-seasonal-kit` | https://3d.freegameui.net/models/nature-tree-seasonal-kit | 4.3 MB、9,321 三角形、50.68×15.02×13.63 m | 公園や庭園、森に向いており、四季が移ろう日本風のシーンにも適しています。 | — |

### モデル: 小物 / 装飾・サイン・小物（7 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| ベルトパーテーション・案内スタンドキット | `model/office-belt-stanchion-kit` | https://3d.freegameui.net/models/office-belt-stanchion-kit | 1.4 MB、13,604 三角形、4.63×1.4×0.54 m | 日本のオフィスの受付やロビーで使える、ベルトパーテーションと案内スタンドの写実的な3Dモデルキットです。 | — |
| 幟・旗指物キット | `model/period-nobori-flag-kit` | https://3d.freegameui.net/models/period-nobori-flag-kit | 0.7 MB、2,672 三角形、2.31×3.5×0.11 m | リアルなPBR調で、城下町や神社、城の敷地など戦国時代のシーンに合います。 | — |
| 発車標・案内表示器（天井吊り下げ型） | `model/railway-departure-display-kit` | https://3d.freegameui.net/models/railway-departure-display-kit | 1.7 MB、11,336 三角形、5.85×1.2×0.42 m | 駅構内やホーム、電車を題材にしたゲーム、現代日本の街並みシーンに向いています。 | — |
| 駅名標（自立型） | `model/railway-station-name-sign-kit` | https://3d.freegameui.net/models/railway-station-name-sign-kit | 1.2 MB、9,372 三角形、8.7×3.02×0.28 m | 現代の駅はもちろん、昭和レトロな雰囲気の駅や電車がテーマのシーンにも合います。 | — |
| Restaurant Entrance Accessories | `model/restaurant-entrance-accessories` | https://3d.freegameui.net/models/restaurant-entrance-accessories | 1.5 MB、2,960 三角形、3.86×1.8×1.21 m | 飲食店の入口まわりを飾る、写実的な3Dモデルのキットです。 | — |
| Restaurant Signage Partition | `model/restaurant-signage-partition` | https://3d.freegameui.net/models/restaurant-signage-partition | 3.1 MB、2,792 三角形、4.83×2.4×1.61 m | メニューボードやスタンドメニュー、壁掛けメニュー、暖簾、縄暖簾、短冊メニュー、格子の衝立をそろえた飲食店向けの写実的な3Dモデルキットです。 | — |
| 日本の正月飾り（簡略門松ペア・玄関用しめ縄飾り） | `model/town-new-year-kadomatsu-shimenawa-set` | https://3d.freegameui.net/models/town-new-year-kadomatsu-shimenawa-set | 3.2 MB、42,506 三角形、1.06×0.78×0.43 m | 簡略化した門松のペアと、玄関用のしめ縄飾りをそろえた日本の正月飾りの3Dモデルセットです。 | — |

### モデル: 建物・人工物 / 住宅まわり（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の住宅街・コンクリートブロック塀キット | `model/town-concrete-block-wall-kit` | https://3d.freegameui.net/models/town-concrete-block-wall-kit | 4.1 MB、976 三角形、24.73×1.75×1.03 m | 住宅街や路地裏に並ぶ、日本ではおなじみの風景を作れます。 | — |
| 日本の住宅裏手・プロパンボンベ・灯油タンク・給湯器・物干し台キット | `model/town-house-service-yard-kit` | https://3d.freegameui.net/models/town-house-service-yard-kit | 1.5 MB、13,604 三角形、10.04×1.91×1.04 m | 家の壁沿いや路地裏にモジュール式で置けます。 | — |
| 日本の壁付け牛乳受け箱（昭和レトロ住宅・長屋向け） | `model/town-milk-box-wall-mount` | https://3d.freegameui.net/models/town-milk-box-wall-mount | 0.3 MB、992 三角形、0.21×0.27×0.15 m | 昭和レトロな住宅や長屋、下町の路地、戸建ての玄関先に似合います。 | — |

### モデル: 建物・人工物 / 神社・信仰（6 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の町の小さな仏教寺院・山門と本堂・鐘楼キット（候補） | `model/town-buddhist-temple-gate-hall-kit` | https://3d.freegameui.net/models/town-buddhist-temple-gate-hall-kit | 7.1 MB（）、10,608 三角形、22.95×8.25×11.5 m | 写実的な日本の町マップや観光シーン、探索ゲーム、雰囲気重視の物語の舞台に使えます。 | — |
| 日本の住宅街・小さな町内神社の鳥居と参道設備キット | `model/town-neighborhood-shrine-torii-kit` | https://3d.freegameui.net/models/town-neighborhood-shrine-torii-kit | 2.3 MB、4,598 三角形、12.99×4.18×4.99 m | パーツを組み合わせて、住宅街にある身近な神社の入口を作れます。 | — |
| 日本の住宅街・路傍のお地蔵さんと小祠 | `model/town-roadside-jizo-hokora` | https://3d.freegameui.net/models/town-roadside-jizo-hokora | 1.2 MB、17,004 三角形、2.41×1.4×0.9 m | 住宅街や路地裏、下町のシーンに置くだけで、地域の素朴な信仰の雰囲気を加えられます。 | — |
| 日本の町の小さな神社・狛犬一対（阿形・吽形）と台座 | `model/town-shrine-komainu-pair` | https://3d.freegameui.net/models/town-shrine-komainu-pair | 1.1 MB、12,120 三角形、3.71×1.4×1.17 m | 町の小さな神社のシーンに向いており、日本の街並みや探索ゲーム、和風ファンタジー寄りの神社の舞台にも使えます。 | — |
| 日本の町の小さな神社・社殿（拝殿・本殿）と賽銭箱 | `model/town-shrine-small-hall-kit` | https://3d.freegameui.net/models/town-shrine-small-hall-kit | 4.2 MB（）、5,582 三角形、6.5×5.79×12.33 m | 伝統的な木造の趣があり、現代日本の街並みの神社境内や、探索ゲーム、日本文化を扱う舞台づくりに適しています。 | — |
| 日本の町の小さな神社・石灯籠と手水鉢 | `model/town-shrine-stone-lantern-chozubachi` | https://3d.freegameui.net/models/town-shrine-stone-lantern-chozubachi | 1.4 MB、12,460 三角形、2.97×2×0.83 m | 町の小さな神社や伝統的な日本の風景づくりに向いており、探索・アドベンチャー・街づくり系のゲームで活躍します。 | — |

### モデル: 小物 / 小物・雑貨（5 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 路地の置き物キット | `model/cyber-alley-clutter-kit` | https://3d.freegameui.net/models/cyber-alley-clutter-kit | 1.3 MB、3,608 三角形、4.41×1.3×2.71 m | 路地裏や繁華街、資材置き場など、サイバーパンクや現代の街のゲームに向いています。 | — |
| 日本の商店街・裏路地のビールケース・コンテナ・パレット小物キット | `model/town-back-alley-crate-clutter-kit` | https://3d.freegameui.net/models/town-back-alley-crate-clutter-kit | 1.3 MB、7,286 三角形、7.14×0.86×1.76 m | 現代の日本の商店街の路地裏に向いています。 | — |
| 日本のごみ集積所・半透明ごみ袋の山 | `model/town-garbage-bag-pile` | https://3d.freegameui.net/models/town-garbage-bag-pile | 0.3 MB、1,660 三角形、5.42×0.65×1.45 m | ごみ置き場、住宅街、路地裏に置ける小さな散らかり小物です。 | — |
| 商店街・駅前の自転車用空気入れスタンド（単体・自立式） | `model/town-standalone-bicycle-air-pump-stand` | https://3d.freegameui.net/models/town-standalone-bicycle-air-pump-stand | 0.2 MB、1,320 三角形、0.26×0.7×0.15 m | フロアポンプ型で写実的に作られており、商店街や駅前、駐輪場周辺など現代の街並みに日常的なディテールを加えられます。 | — |
| いろいろな段ボール箱（8種：宅配サイズ箱・かぶせ蓋・開封箱・平箱・畳んだ束・積み箱） | `model/town-standalone-delivery-box-kit` | https://3d.freegameui.net/models/town-standalone-delivery-box-kit | 1.0 MB、524 三角形、3.02×0.72×1.54 m | 住宅街や店先、路地裏、玄関先の小物として使え、資源ごみや宅配のシーンづくりに便利です。 | — |

### モデル: 乗り物 / 自動車（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本のタクシー（無銘） | `model/tokyo-taxi-sedan-kit` | https://3d.freegameui.net/models/tokyo-taxi-sedan-kit | 1.5 MB、23,464 三角形、1.76×1.71×4.68 m | 現代の東京の道路や駅前、交差点、幹線道路に似合います。 | — |
| 日本の2t平ボディトラック（空荷／あおりを下げた状態、無銘） | `model/town-flatbed-truck-kit` | https://3d.freegameui.net/models/town-flatbed-truck-kit | 1.9 MB（）、14,332 三角形、2.31×2.17×4.89 m | 資材置き場、町工場、工事現場、道路などに合い、現代の町を舞台にしたゲーム、ドライブゲーム、オープンワールドに向いています。 | — |
| 日本の住宅街・駐車中の軽自動車（トールワゴン） | `model/town-parked-kei-car` | https://3d.freegameui.net/models/town-parked-kei-car | 2.4 MB、33,902 三角形、3.81×1.79×3.46 m | 住宅街の道路や駐車場、路肩に置けます。 | — |
| 日本の町・駐車中の軽トラック（空荷／シート掛け荷物） | `model/town-parked-kei-truck` | https://3d.freegameui.net/models/town-parked-kei-truck | 2.6 MB（）、38,424 三角形、4.07×1.76×3.48 m | 空荷の荷台と、シートを掛けた荷物の2種類をそろえた、駐車中の日本の軽トラックの写実系3Dモデルです。 | — |

### モデル: 建物・人工物 / 店先・装飾（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の商店街・店先のカプセルトイ自販機（無銘・段積み） | `model/town-capsule-toy-machine-bank` | https://3d.freegameui.net/models/town-capsule-toy-machine-bank | 0.9 MB、10,192 三角形、3.45×1.28×0.51 m | 日本のカプセルトイ（ガチャガチャ）の自販機を、無銘のまま段積みにした3Dモデルのキットです。 | — |
| 日本の飲み屋街・居酒屋の店先装飾（暖簾・赤提灯・行灯看板・縄のれん） | `model/town-izakaya-shopfront-dressing-kit` | https://3d.freegameui.net/models/town-izakaya-shopfront-dressing-kit | 2.2 MB、13,180 三角形、8.54×2.85×0.79 m | 日本の居酒屋の店先を飾る暖簾、縄のれん、赤提灯、行灯看板、すだれ、盛り塩などをまとめた写実系の3Dモデルキットです。 | — |
| 日本の商店街・店先ののぼり旗スタンドと置き看板・陳列台キット | `model/town-shopfront-display-kit` | https://3d.freegameui.net/models/town-shopfront-display-kit | 1.1 MB、3,648 三角形、6.77×2.52×0.7 m | 日本の商店街の店先を彩る、のぼり旗スタンド、A型の置き看板、メニュースタンド、陳列ワゴン・陳列台をそろえた3Dモデルキットです。 | — |
| 日本の商店街・店先の信楽狸と招き猫の置物 | `model/town-shopfront-lucky-statues` | https://3d.freegameui.net/models/town-shopfront-lucky-statues | 1.8 MB、26,544 三角形、2.68×0.89×0.56 m | 商店街や繁華街のシーンに置くことで、現代日本の街並みに親しみのある地域らしさを加えられます。 | — |

### モデル: 家具・食器 / 家具（4 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| プランターパーティションキット（低いプランター・ルーバー衝立付き・格子トレリス付き） | `model/office-planter-divider-kit` | https://3d.freegameui.net/models/office-planter-divider-kit | 1.8 MB、9,180 三角形、4.67×1.6×0.75 m | 緑を添えながら空間をゆるやかに仕切るパーティションとして使えます。 | — |
| ホームのベンチ | `model/railway-platform-bench-kit` | https://3d.freegameui.net/models/railway-platform-bench-kit | 1.3 MB、14,804 三角形、6.39×0.82×0.63 m | 現代や昭和レトロの駅構内、ホーム、待合の場面づくりに向き、街歩きやアドベンチャー、鉄道系のゲームに使えます。 | — |
| Restaurant Outdoor Terrace | `model/restaurant-outdoor-terrace` | https://3d.freegameui.net/models/restaurant-outdoor-terrace | 1.6 MB、1,488 三角形、5.5×2.41×2.21 m | テラス席や歩道沿いのカフェ、カジュアルな屋外の食事シーンに向いています。 | — |
| Restaurant Waiting Area | `model/restaurant-waiting-area` | https://3d.freegameui.net/models/restaurant-waiting-area | 0.3 MB、368 三角形、4.05×1.3×0.86 m | 店の入口やロビーに置けば、人気店らしい行列待ちの空間を現代のシーンで表現できます。 | — |

### モデル: 建物・人工物 / 公園（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| うんていキット | `model/school-monkey-bars-kit` | https://3d.freegameui.net/models/school-monkey-bars-kit | 0.6 MB、7,748 三角形、9.51×2.2×2.12 m | 写実的な作りで、現代の学校や公園はもちろん、昭和レトロな街並みにも合います。 | — |
| 日本の住宅街・街区公園の遊具と水飲み場キット | `model/town-neighborhood-park-play-kit` | https://3d.freegameui.net/models/town-neighborhood-park-play-kit | 1.4 MB、8,512 三角形、17.57×2.36×2.6 m | 現代日本の町並みやコミュニティ空間を作るシーンに向いています。 | — |
| 日本の街区公園の藤棚・時計柱・ベンチ・公衆トイレ | `model/town-park-furniture-kit` | https://3d.freegameui.net/models/town-park-furniture-kit | 2.9 MB、4,280 三角形、24.91×4.54×4.35 m | モジュール式のパーツを組み合わせて小さな公園を作れます。 | — |

### モデル: 乗り物 / 自転車・バイク（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の大型バイク（ネイキッド型、標準仕様とツーリング仕様、無銘） | `model/town-motorcycle-kit` | https://3d.freegameui.net/models/town-motorcycle-kit | 2.6 MB、52,296 三角形、2.55×1.43×4.88 m | 住宅街の道端や駐車場、道路に停めた二輪車として、街並みやオープンワールド、昭和レトロな町の背景にも使えます。 | — |
| 日本の町・駐輪中のママチャリ（前カゴ・子乗せ付き変種） | `model/town-parked-bicycle-kit` | https://3d.freegameui.net/models/town-parked-bicycle-kit | 2.4 MB、29,640 三角形、3.56×1.24×8.2 m | 駅前の駐輪場や住宅街の路地に置くのにぴったりで、現代日本の町並みに日常の空気感を加えられます。 | — |
| 日本の住宅街・駐輪中の50cc原付スクーター | `model/town-parked-scooter` | https://3d.freegameui.net/models/town-parked-scooter | 2.1 MB、20,320 三角形、2.97×1.03×1.84 m | 住宅街の通りや駅前、商店街に置けます。 | — |

### モデル: 機械 / 照明・天井・設備（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 投光器キット（三脚の 2 灯・床置きの 1 灯・照明塔トレーラー） | `model/cyber-floodlight-kit` | https://3d.freegameui.net/models/cyber-floodlight-kit | 2.9 MB（）、33,480 三角形、6.01×8.41×4.25 m | 工事現場や夜の路地、屋台、駐車場など、夜景シーンの小物として使えます。 | — |
| 提灯キット | `model/period-paper-lantern-kit` | https://3d.freegameui.net/models/period-paper-lantern-kit | 2.0 MB、31,800 三角形、1.94×0.5×0.28 m | 城下町や宿場町、長屋を舞台にした時代劇風のゲームはもちろん、昭和レトロや現代日本の夜の場面にも合います。 | — |
| レトロな外灯キット（グースネック・ブラケット・コーチランタン・ガード付き） | `model/town-retro-wall-lantern-kit` | https://3d.freegameui.net/models/town-retro-wall-lantern-kit | 2.0 MB、13,556 三角形、2.58×1.19×0.64 m | 商店街や玄関先、路地、住宅街の演出に使えます。 | — |

### モデル: 小物 / 日用品（3 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 室内物干しキット | `model/room-clothes-drying-rack-kit` | https://3d.freegameui.net/models/room-clothes-drying-rack-kit | 0.2 MB、1,644 三角形、3.17×1.6×0.58 m | 日本の家庭でよく見かけるアイテムで、浴室・洗面所やリビングに合います。 | — |
| 脚立・踏み台キット | `model/room-step-ladder-kit` | https://3d.freegameui.net/models/room-step-ladder-kit | 0.9 MB、5,948 三角形、2.35×0.85×0.7 m | 現代や昭和レトロの日本の住まいのリビング、台所、玄関に置ける日用品です。 | — |
| 傘立てキット | `model/room-umbrella-stand-kit` | https://3d.freegameui.net/models/room-umbrella-stand-kit | 0.2 MB、1,418 三角形、0.73×0.55×0.21 m | 現代や昭和レトロの住宅の玄関や玄関先に合います。 | — |

### モデル: 小物 / スポーツ・遊具（2 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| バスケットゴールキット | `model/school-basketball-goal-kit` | https://3d.freegameui.net/models/school-basketball-goal-kit | 2.5 MB、14,130 三角形、6.6×3.95×3.62 m | 校庭や体育館、公園のコートに置けるほか、現代の学校から昭和レトロな雰囲気の学園シーンまで幅広く使えます。 | — |
| サッカーゴールキット | `model/school-soccer-goal-kit` | https://3d.freegameui.net/models/school-soccer-goal-kit | 0.7 MB、11,040 三角形、18.91×2.58×2.12 m | 学校や公園、体育の授業、運動会のステージ、現代や昭和レトロの街並みを舞台にしたゲームに合います。 | — |

### モデル: 建物・人工物 / ステージ・舞台装置（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 朝礼台キット | `model/school-assembly-platform-kit` | https://3d.freegameui.net/models/school-assembly-platform-kit | 0.7 MB、3,200 三角形、5.2×1.67×2.53 m | 学校を舞台にしたゲームや、昭和レトロな町並み、現代の日本の校庭シーンに向いています。 | — |

### モデル: 乗り物 / 鉄道（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 通勤電車の車両（無銘） | `model/tokyo-commuter-train-kit` | https://3d.freegameui.net/models/tokyo-commuter-train-kit | 15.1 MB（）、260,438 三角形、3.06×4.16×40.52 m | 線路や駅構内など現代の都市シーンに向き、電車シミュレーターや街づくり、オープンワールドの背景車両に使えます。 | — |

### モデル: 乗り物 / 作業車・重機（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 日本の小型ショベル（ミニユンボ、キャノピー型とキャブ型） | `model/town-mini-excavator-kit` | https://3d.freegameui.net/models/town-mini-excavator-kit | 1.5 MB（）、13,504 三角形、4.17×2.4×4.24 m | 現代日本の町並みに、重機の小道具として加えられます。 | — |

### モデル: 自然・環境 / 岩・石（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 岩の形状キット | `model/nature-boulder-rounded-kit` | https://3d.freegameui.net/models/nature-boulder-rounded-kit | 8.6 MB（）、14,142 三角形、47.93×6.01×8.87 m | 山や森、河原、公園、庭園など幅広い世界観のシーンで使えます。 | — |

### モデル: 機械 / 事務機器（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| セキュリティゲートキット（フラップ式・スイング式の入退室ゲート） | `model/office-security-gate-kit` | https://3d.freegameui.net/models/office-security-gate-kit | 0.8 MB、7,768 三角形、4.43×1.01×1.3 m | ビルの入口やロビー、受付に合います。 | — |

### モデル: 建物・人工物 / 内装・建具（1 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 玄関土間・上がり框キット | `model/room-genkan-kit` | https://3d.freegameui.net/models/room-genkan-kit | 0.3 MB、564 三角形、6.6×0.33×1.32 m | 現代の住宅や古民家、昭和レトロの家、時代劇の舞台などに合い、玄関まわりや住宅内装のベースとして使えます。 | — |

## さらに足した物（20 点）

### デカール（8 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| 路面標示「止まれ」（通常書体・擦れて薄い白） | `decal/road-marking-tomare-kanji-worn-white-night-20261012-135212` | https://3d.freegameui.net/decals/road-marking-tomare-kanji-worn-white-night-20261012-135212 | 0.6 MB、1024×1024 px、1 枚 2×2 m | 白い塗装が擦れて薄れており、交差点や住宅街の細い道など日本の街並みに合います。 | — |
| 横断歩道（ゼブラ・幅4m） | `decal/road-crosswalk-zebra-4m-narrow-paint-decal` | https://3d.freegameui.net/decals/road-crosswalk-zebra-4m-narrow-paint-decal | 10 KB、1616×1216 px、1 枚 4.04×3.04 m | コンパクトな構成なので、細い道や狭い交差点にも合います。 | — |
| 道路標示の塗料摩耗 | `decal/road-marking-paint-wear` | https://3d.freegameui.net/decals/road-marking-paint-wear | 0.6 MB、1024×1024 px、1 枚 2×2 m | きれいすぎる塗装に重ねて投影すると、アスファルトに経年の風合いを加えられます。 | — |
| 停止線（白実線・幅45cm） | `decal/road-stop-line-single-white-paint-decal` | https://3d.freegameui.net/decals/road-stop-line-single-white-paint-decal | 1 KB、1216×196 px、1 枚 3.04×0.49 m | 交差点や横断歩道の手前のアスファルトに投影して、車両の停止位置を示せます。 | — |
| 横断歩道予告の菱形 | `decal/road-diamond-ahead-marking-paint-decal` | https://3d.freegameui.net/decals/road-diamond-ahead-marking-paint-decal | 12 KB、616×1216 px、1 枚 1.54×3.04 m | 日本の街路、都市の交差点、ドライブゲームや街づくりゲームに合います。 | — |
| 直進・左折矢印 | `decal/road-arrow-straight-left-white-paint-decal` | https://3d.freegameui.net/decals/road-arrow-straight-left-white-paint-decal | 15 KB、1096×2016 px、1 枚 2.74×5.04 m | 直進と左折ができるレーンを示し、アスファルトにきれいに投影できます。 | — |
| 縁石の黄色い駐停車禁止線 | `decal/road-curb-yellow-no-parking-line-pigment-015110-20261008` | https://3d.freegameui.net/decals/road-curb-yellow-no-parking-line-pigment-015110-20261008 | 25 KB、1024×512 px、1 枚 2×1 m | 縁石の縁に沿って投影し、駐停車の規制を示せます。 | — |
| 点字ブロック（点状・警告） | `decal/sidewalk-tactile-paving-yellow-dots-pigment-015110-20261008` | https://3d.freegameui.net/decals/sidewalk-tactile-paving-yellow-dots-pigment-015110-20261008 | 0.1 MB、1024×1024 px、1 枚 2×2 m | 横断歩道、階段、ホーム端付近の舗装に投影して、町や都市のシーンに本物らしいバリアフリーの細部を加えられます。 | — |

### 材質（12 点）

| 名前 | kind/slug | 元のページ | 大きさ | 使い道 | ZIP |
|---|---|---|---|---|---|
| インターロッキング舗装 | `material/ground-interlocking-paver` | https://3d.freegameui.net/materials/ground-interlocking-paver | 3.6 MB（5 枚）、2048×2048 px、1 枚 0.8×0.8 m | 駐車場、歩道、広場、私道、街中の道路に向いています。 | — |
| 点字ブロック | `material/ground-tactile-paving` | https://3d.freegameui.net/materials/ground-tactile-paving | 3.7 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 街の通りや駅、横断歩道、町並みのシーンに使えます。 | — |
| 都市の灰色歩道スラブ | `material/concrete-sidewalk-slab-control-joint-urban-gray` | https://3d.freegameui.net/materials/concrete-sidewalk-slab-control-joint-urban-gray | 5.7 MB（5 枚）、2048×2048 px、1 枚 0.9×0.9 m | 街路や日本の町並み、ドライブ・オープンワールド系ゲームなど、リアルな舗装面が必要な環境に向いています。 | — |
| 赤レンガ舗装（ヘリンボーン） | `material/brick-paver-station-plaza-herringbone-red-clay` | https://3d.freegameui.net/materials/brick-paver-station-plaza-herringbone-red-clay | 1.1 MB（5 枚）、2048×2048 px、1 枚 0.57×0.57 m | 駅前広場、街の広場、歩行者道、中庭などの舗装に向いており、街や都市のステージ、日本の街並みなどに使えます。 | — |
| コンクリート打ちっぱなし | `material/building-exposed-concrete` | https://3d.freegameui.net/materials/building-exposed-concrete | 2.1 MB（3 枚）、2048×2048 px、1 枚 1.5×1.5 m | モダン建築、立体駐車場、バンカー、都市の廃墟、工業地帯に向いています。 | — |
| 塗装コンクリート壁 | `material/building-painted-concrete` | https://3d.freegameui.net/materials/building-painted-concrete | 2.3 MB（4 枚）、2048×2048 px、1 枚 1.8×1.8 m | アパート、学校、オフィス、団地など身近な都市風景に向いており、外壁にも内装にも使えます。 | — |
| 白い外装タイル | `material/exterior-tile-white` | https://3d.freegameui.net/materials/exterior-tile-white | 12.1 MB（4 枚）、2048×2048 px、1 枚 0.25×0.25 m | 日本の町並みやマンション、浴室、公共施設、都市環境に合い、整った陶器タイルの質感を表現できます。 | — |
| 茶色いスクラッチタイルの壁 | `material/wall-scratch-tile-brown` | https://3d.freegameui.net/materials/wall-scratch-tile-brown | 7.5 MB（5 枚）、2048×2048 px、1 枚 0.94×0.94 m | 日本のレトロな建物や銭湯、アパート、古い街並みの外観に適しています。 | — |
| ベージュの吹き付けタイル壁 | `material/wall-spray-tile-headcut-beige` | https://3d.freegameui.net/materials/wall-spray-tile-headcut-beige | 15.9 MB（5 枚）、2048×2048 px、1 枚 1×1 m | 日本のアパートや団地、商業ビルなど、街や都市のシーンに適しています。 | — |
| 亜鉛めっきの金属屋根 | `material/building-roof-galvanized` | https://3d.freegameui.net/materials/building-roof-galvanized | 3.5 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 小屋、納屋、工場、作業場、田舎や工業系の建物に向いており、屋根やサイディングのテクスチャとして、リアルな田園、町、ポストアポカリプスの環境に使えます。 | — |
| 古びた灰色のシャッター | `material/building-roll-shutter-zinc-gray-weathered` | https://3d.freegameui.net/materials/building-roll-shutter-zinc-gray-weathered | 8.8 MB（5 枚）、2048×2048 px、1 枚 1.2×1.2 m | 店舗の正面、ガレージ、倉庫、路地裏、商店街に向いており、店先や搬入口のテクスチャとして、荒削りな都市や日本の町並みのシーンに使えます。 | — |
| 電柱のコンクリート | `material/utility-pole-concrete` | https://3d.freegameui.net/materials/utility-pole-concrete | 1.3 MB（3 枚）、2048×2048 px、1 枚 1×1 m | 日本の町並みや住宅街、街中の小道具など、電柱や同様のコンクリート設備が登場するシーンに使えます。 | — |

## 軽くできなかった物・上げられなかった物

ありません。

## 見つからなかった物

- ガスメーター: ライブラリに無し。`building-hvac-service-kit` の電気メーターが近い代わりです。
- モルタルの材質: 名前にモルタルと付く壁は無し。`rough-plaster-warm-gray` を代わりに選びました。
- 駐車場のコンクリート製の輪止め: 無し。`town-bollard-car-stop-kit`（ポール）と `town-parking-lot-equipment-kit`（ロック板）を選びました。
