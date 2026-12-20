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
| `room_man.glb`・`room_man_lm.jpg`・`room_man.json` | マンション 1LDK の部屋（v269。tools/blender/room.py man） |
| `room_big.glb`・`room_big_lm.jpg`・`room_big.json` | 広い家（2LDK〜）の部屋（v269。tools/blender/room.py big） |
| `room_tower.glb`・`room_tower_lm.jpg`・`room_tower.json` | タワーマンションの部屋（v269。床から天井までの窓。tools/blender/room.py tower） |
| `room_k1.glb`・`room_k1_lm.jpg`・`room_k1.json` | 最初のアパートの 1K 洋室（v269。廊下に台所。tools/blender/room_small.py k1） |
| `room_wa.glb`・`room_wa_lm.jpg`・`room_wa.json` | 最初の家の和室（v269。畳・障子・押し入れ・布団。tools/blender/room_small.py wa） |
