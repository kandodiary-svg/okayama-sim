# data/life: 「岡山で生活」の 3D モデルの出所

すべて 3DAssets.dev の素材（CC0 1.0 Universal。配布元のページに「Free to use anywhere. No attribution required」、AI で作られたモデルと表示）。
ユーザーが配布元から取得して渡したファイル（okayama-life-glb-starter-85.zip、2026-12-19）を、中身を変えずに名前だけ短くして置いた。SHA-256 は取得時の一覧と一致を確認済み。

| ファイル | 元の名前 | 配布ページ | ライセンス | バイト | SHA-256（先頭） |
| --- | --- | --- | --- | ---: | --- |
| `till.glb` | Till and Card Reader (Street Food Market and Food Trucks) | https://3dassets.dev/assets/street-food-market-and-food-trucks-till-and-card-reade-02f658db | CC0 1.0 Universal | 31056 | `18a1cc8398cc570e` |
| `wetsign.glb` | Wet floor sign, white blades (Laundromat and Cleaning Services) | https://3dassets.dev/assets/laundrette-and-cleaning-wet-floor-sign-white-ba732958 | CC0 1.0 Universal | 24484 | `4524d3ef8bbe4e14` |
| `scrubber.glb` | Walk behind floor scrubber (Laundromat and Cleaning Services) | https://3dassets.dev/assets/laundrette-and-cleaning-floor-scrubber-walk-behind-e086a712 | CC0 1.0 Universal | 84388 | `84ac969628591ad9` |
| `fountain.glb` | Drinking Water Fountain (Japanese School and City Street) | https://3dassets.dev/assets/japanese-school-and-city-street-water-fountain-41607d12 | CC0 1.0 Universal | 85832 | `c2a85ef6c7930469` |
| `planter.glb` | Street Planter (Bus Station and City Transit) | https://3dassets.dev/assets/bus-station-and-city-transit-street-planter-9c898b1c | CC0 1.0 Universal | 37036 | `c61c69ee52711fc6` |
| `chalk.glb` | Chalkboard Price Sign (Food, Fresh Produce and Groceries) | https://3dassets.dev/assets/fresh-produce-and-groceries-chalkboard-price-sign-e74e6628 | CC0 1.0 Universal | 40060 | `7af3855be1d96dce` |
| `fridge.glb` | Tall larder fridge 600 (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-larder-fridge-tall-a85367f7 | CC0 1.0 Universal | 89028 | `4e31cabf50bf993a` |
| `microwave.glb` | Countertop microwave 500 (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-microwave-countertop-287ba668 | CC0 1.0 Universal | 82096 | `e54701ec51495645` |
| `ricecook.glb` | Rice cooker (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-rice-cooker-7d9c36a6 | CC0 1.0 Universal | 34292 | `654d75e9d4462c5a` |
| `kettle.glb` | Cordless jug kettle (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-kettle-cordless-09ebd962 | CC0 1.0 Universal | 33348 | `d45432a5f569a733` |
| `washer.glb` | Top load washing machine 400 (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-washing-machine-top-load-0e8b5d57 | CC0 1.0 Universal | 81448 | `f850455b11f05361` |
| `aircon.glb` | Split air conditioner indoor unit (Home Appliances and Utility Room) | https://3dassets.dev/assets/home-appliances-and-utility-ac-indoor-split-354b27e3 | CC0 1.0 Universal | 49396 | `5dfbee42d224f63d` |
| `lowtable.glb` | Coffee Table Rect (Bedroom and Living Room Furniture) | https://3dassets.dev/assets/bedroom-and-living-room-furniture-coffee-table-rect-2efbd4f9 | CC0 1.0 Universal | 21020 | `1a1229be4269b3b0` |

## v265: Blender で作った場所（このリポジトリで作ったもの。外の素材は使っていない）

`tools/blender/` の台本（chika.py・sanste.py・mall1f.py・mall4f.py と共通の bake_lib.py）が Blender 5.3（pip の bpy）で形と絵を作り、Cycles で光と影だけを 2 つ目の UV の絵（`*_lm.jpg`）に焼いて書き出したもの。文字は IPA ゴシック（IPA フォントライセンス v1.0）で描いた。店の名前は架空。

| ファイル | 中身 |
| --- | --- |
| `chika.glb`・`chika_lm.jpg`・`chika.json` | 岡山駅の地下街（試し）。通路・店 18 軒・広場・案内表示。json は当たり・出入口・歩く人の線 |
| `sanste.glb`・`sanste_lm.jpg`・`sanste.json` | 岡山駅の中（中央改札のまわり）とさんすて岡山の通り（試し） |
| `mall1f.glb`・`mall1f_lm.jpg`・`mall1f.json` | イオンモール岡山（試し）1 階の床・天井・壁・柱・吹き抜け。棚や看板はゲームが作る |
| `mall4f.glb`・`mall4f_lm.jpg`・`mall4f.json` | 同じく 4 階フードコートの床・天井・壁・照明 |
| `room_man.glb`・`room_man_lm.jpg`・`room_man.json` | マンション 1LDK の部屋（v285 で作り直し。家具・台所は ChatGPT の台本の形。tools/blender/room_ldk.py man） |
| `room_big.glb`・`room_big_lm.jpg`・`room_big.json` | 広い家（2LDK〜）の部屋（v285 で作り直し。tools/blender/room_ldk.py big） |
| `room_tower.glb`・`room_tower_lm.jpg`・`room_tower.json` | タワーマンションの部屋（v285 で作り直し。床から天井までの窓。tools/blender/room_ldk.py tower） |
| `room_k1.glb`・`room_k1_lm.jpg`・`room_k1.json` | 最初のアパートの 1K 洋室（v285 で作り直し。鉄の扉・靴箱・流しとガスコンロ・冷蔵庫と電子レンジ・浴室の折れ戸・網戸・カーテン・エアコン。tools/blender/room_k1r.py k1） |
| `room_wa.glb`・`room_wa_lm.jpg`・`room_wa.json` | 最初の家の和室（v285 で作り直し。8 畳の畳・障子・ふすま・ちゃぶ台・布団・たんす。tools/blender/room_k1r.py wa） |

## v270: 部屋に置ける家具（ユーザーが渡した 573 点のうち 16 点。中身はそのままで名前だけ短く）

| ファイル | 元の名前・配布ページ |
| --- | --- |
| `furn/plant.glb` | Plant Large (Cozy Home Interiors)（id 17149、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-plant-large-f54433e5 |
| `furn/beanbag.glb` | Bean Bag (Cozy Home Interiors)（id 17225、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-bean-bag-c28c5060 |
| `furn/lamp_arc.glb` | Floor Lamp Arc (Bedroom and Living Room Furniture)（id 38797、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-floor-lamp-arc-7aa27d3a |
| `furn/lamp_drum.glb` | Floor Lamp Drum (Bedroom and Living Room Furniture)（id 38796、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-floor-lamp-drum-eb15aef6 |
| `furn/bookcase.glb` | Bookcase 5 Shelf (Bedroom and Living Room Furniture)（id 38810、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-bookcase-5-shelf-8af13000 |
| `furn/armchair.glb` | Armchair Lounge (Bedroom and Living Room Furniture)（id 38780、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-armchair-lounge-6873b63b |
| `furn/rocking.glb` | Rocking Chair Timber (Bedroom and Living Room Furniture)（id 38787、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-rocking-chair-timber-56f3ad40 |
| `furn/guitar.glb` | Guitar Stand (Cozy Home Interiors)（id 17217、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-guitar-stand-29de3ff1 |
| `furn/piano.glb` | Keyboard Piano (Cozy Home Interiors)（id 17216、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-keyboard-piano-c6194853 |
| `furn/aquarium.glb` | Aquarium (Cozy Home Interiors)（id 17219、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-aquarium-60b88695 |
| `furn/desk.glb` | Gaming Desk (Cozy Home Interiors)（id 17213、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-gaming-desk-e0ad6d72 |
| `furn/plantshelf.glb` | Plant Shelf (Cozy Home Interiors)（id 17223、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-plant-shelf-657f8c69 |
| `furn/telescope.glb` | Telescope (Cozy Home Interiors)（id 17218、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-telescope-f8b2c2fe |
| `furn/pouffe.glb` | Pouffe Round (Bedroom and Living Room Furniture)（id 38781、bedroom-and-living-room-furniture）。CC0 1.0 Universal・https://3dassets.dev/assets/bedroom-and-living-room-furniture-pouffe-round-fa2b1e24 |
| `furn/wallart.glb` | Wall Art Frames (Cozy Home Interiors)（id 17153、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-wall-art-frames-7362db9c |
| `furn/wallshelf.glb` | Wall Shelf (Cozy Home Interiors)（id 17156、cozy-home-interiors）。CC0 1.0 Universal・https://3dassets.dev/assets/cozy-home-interiors-wall-shelf-cf54b3dc |

## v276: 家の外観（自作）
- home_apt2 / home_apt5 / home_nagaya / home_house2（.glb と _ao.jpg）: tools/blender/home_ext.py で作ったオリジナルのモデル（Blender 5.3、絵は PIL で生成）。実在の建物の複製ではない。陰（AO）は Cycles で焼き込み。

## v282: イオンモール岡山（試し）1 階の食品売り場
- foodmkt.glb / foodmkt_lm.jpg / foodmkt.json: ユーザーが ChatGPT で作って渡してくれた食品売り場のモデル（okayama-commercial-v5-food-market-02-standalone.zip の models/modules/aeon_food_market_standalone.glb、SHA256 7dbce512…f349）を tools/blender/foodmkt.py で軽くし（三角形 133 万 → 約 30 万、棚の奥の列と底の面を消す、絵は 1024 px まで）、モールの通路側の壁・通路の一部・日用品の棚を足して、光と影を焼き込み、tools/blender/glbq.py で数値を 16 bit に詰めたもの。
- ライセンス（同梱の LICENSE.txt より）: 生成されたメッシュ・テクスチャ・生成コードの使用・改変・商用利用・ゲームへの組み込み・再配布を許可、クレジット表記不要。保証なし。企業名・施設名・商品名などの権利は各権利者のもの。包装・値段・広告は自作の架空の例で、実際の品揃え・価格・配置を再現したものではない。

## v285: 部屋の中の家具・水回りの形（ChatGPT の住宅インテリアの台本）

| 物 | 出所・条件 |
|---|---|
| 5 つの部屋（room_k1・room_wa・room_man・room_big・room_tower）の家具・台所・冷蔵庫・洗濯機・ベッド・ソファ・食卓・カーテン・床の板など | ユーザーが ChatGPT に作らせて渡した `okayama-life-blender-residences.zip`（Blender 4.3 の台本 build_residential.py と GLB）。README によると実在の物件や製品の複製ではないオリジナルで、絵は台本の中で作ったもの（外の素材を使っていない）。ユーザーから「真似して使っていい」と言われたもの。形を作る部分を tools/blender/cg_lib.py に取り出して使った（GLB そのものは使っていない） |

## v287: マンションの共用部と、窓の外の手前（自作）
- m_lobby_s / m_lobby_l / m_corr_s / m_corr_l（.glb・_lm.jpg・.json）: tools/blender/mansion.py で作ったオリジナルのモデル（エントランス・オートロックの操作盤・郵便受け・宅配ボックス・管理事務室・ラウンジ・エレベーターのかご・外廊下・内廊下）。ソファ・植物・ラグ・絵・低いテーブルの形は v285 と同じ cg_lib.py（ユーザーが渡した ChatGPT の台本から取り出したもの）。文字の絵は PIL で生成。光と影は Cycles で焼き込み。建物の名前「ハイツ 晴れの国」「グランフォルム岡山」は架空。
- 窓の外の手前（バルコニー・専用庭・ブロック塀・フェンス・室外機・仕切り板）は tools/app/life.js の中で、絵を canvas で描いて作った。

## v323: 家の敷地の物（CC0）
すべて https://3d.freegameui.net/ の CC0-1.0（クレジット不要）。okayama-sim の assets/freegame3d ブランチから。Blender で形を減らし（ブロック塀はそのまま、ほかは 22〜60%）、絵を 128〜512 px に縮めた。
- model/japan-bicycle-parking-rack-kit: アパートとマンションの自転車ラック
- model/town-garbage-bag-pile: ごみ置き場のカラスよけネットとごみ袋（月・木の朝だけ見える）
- model/town-house-service-yard-kit: 長屋の裏のプロパンボンベ、一戸建ての横の庭の奥のエコキュート
- model/town-residential-outdoor-storage-shed: 一戸建ての庭の物置
- model/town-concrete-block-wall-kit: 一戸建ての庭の境のブロック塀
- material/wood-yakisugi-board: 長屋の腰の板壁
- material/metal-corrugated-sheet-painted: 長屋の玄関のひさし
- decal/town-sign-garbage-rules-night-20261016-170006: ごみ置き場の「ゴミ出しのルール」の看板
- decal/signboard-no-solicitation-sales-refused: 一戸建ての玄関の「訪問販売・勧誘はお断りします」のシール

## v322: 家の外観に CC0 の素材（3d.freegameui.net）
- home_apt2 / home_apt5 / home_nagaya / home_house2（.glb と _ao.jpg）を tools/blender/home_ext.py と tools/blender/cc0kit.py で作り直した。素材は okayama-sim の assets/freegame3d ブランチ（3d.freegameui.net から集めた物。index.md に出所を記録）。どれも CC0-1.0（クレジット不要・改変と再配布可）。
- 外壁・屋根・地面の絵（色の絵に AO を掛け、384〜512 px の JPEG に縮小）: material/wall-siding-tile-pattern（アパート）、material/building-fiber-cement と material/wall-siding-woodgrain-pattern-muted-brown（一戸建て）、material/rough-plaster-warm-gray（マンション・長屋の壁）、material/building-roof-tile-kawara-ibushi（長屋の瓦）、material/ground-concrete-broom-finish（土間）、material/asphalt-weathered-neutral（駐車場）。
- 模型（面を 15〜45% に減らし、色の絵だけ 128〜256 px に縮小）: model/building-hvac-service-kit（床置きの室外機 ACF、メーター MT）、model/town-mailbox-delivery-locker-kit（集合郵便受け MBX、宅配ボックス DLKA）、model/town-house-carport-gatepost-kit（2 台用カーポート CP2）、model/town-house-nameplate-intercom-panel（機能門柱 GP）、model/town-alley-potted-plant-cluster（鉢植え PMS・PSG・PLB）。
