# fgprops (v150)

写実の自販機・電柱（アプリの `FgProps`）のデータを作る。素材は Free Game 3D Assets（https://3d.freegameui.net/ 、CC0 1.0）。

```
# 素材の取得（公式 API。URL は自分で組み立てず、詳細の download_url を使う）
curl -s https://3d-api.freegameui.net/v1/assets/model/town-vending-machine            # files[].download_url（glb）
curl -s https://3d-api.freegameui.net/v1/assets/model/japan-town-utility-pole-kit-astra-v001
# 変換（npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer sharp）
node bake.mjs town-vending-machine.glb japan-town-utility-pole-kit-astra-v001.glb ../../../data/fgp
```

出力: `props.json`（部品の目録）・`props.bin`（位置 f32 / 法線 i8×4（4 番目 = 広告の面の印）/ UV u16 / 索引 u16）・
`vend.jpg`（2048。左上 白・右上 赤・左下 青・右下 広告。AO を色に掛け済み）・`vend_s.jpg`（スマホ用 1024）・`pole.jpg`・`pole_s.jpg`。

## 街の小物（v152、アプリの `FgStreet`）

信号機・歩行者信号・「止まれ」標識・郵便ポスト・駐輪中の自転車・駐輪ラック。

```
node bake2.mjs <glb を置いたフォルダ> <出力先>   # glb 名は公式 API のスラッグ（tokyo-vehicle-signal-kit など 6 つ）。出力 street.json / street.bin / st_<名前>.jpg（_s = スマホ用）→ data/fgp/
# 場所（OpenStreetMap。q.txt を Overpass に投げた結果が osm_20261213.json.xz）
python3 street_osm.py osm.json ../../../data/streetprops.json   # post / stop / bikes / racks（pip install shapely）
```

信号機の場所は従来どおり（`buildSignals`）。車道にはみ出す駐輪ラックは車線から 5.2 m 離れる所まで下げ、置けなければ置かない。
ガードレール（曲がった道路に沿わせている）とバス停の標柱（実際の停留所名を描いている）は従来のまま。`?nofgp=1` で以前の見た目。

## バス停の屋根・ベンチ（v214、アプリの `FgStreet` の shelter / shglass / bench / bwa / bwd / bra）

素材は `town-bus-stop-kit`（上屋の柱・屋根・梁・背板のガラス・天井の照明、上屋の下のベンチ。停留所名の板は作り物の名前なので使わない）と
`town-sidewalk-standalone-bench`（屋根の無い停留所のベンチ: 木の背付き・仕切り付き・樹脂の背なし）。

```
node bake3.mjs <glb を置いたフォルダ> <出力先>          # glb 名はスラッグ。出力 bstop.json / bstop.bin / st_<名前>.jpg → data/fgp/
python3 bstop_osm.py osm.json bstop_osm.json            # q_bstop.txt を Overpass に投げた結果（osm_bstop_20261214.json.xz）。shelter=yes → 上屋、bench=yes だけ → ベンチ
# 置き場所: サーバー（リポジトリの一番上を :8806）と MODE=heli の tools/tests/repl.js（URL に &keepgeo=1。形の配列を残さないと光線が当たらない）で
#   bstop_place.js を読み、(async()=>{ await __BSP.run(0, 200); return JSON.stringify(__BSitems); })() → data/busstopfurn.json の items
```

置き場所の決め方は `bstop_place.js` の先頭に書いた。どこにも置けない停留所（歩道が狭い・建物の中・屋根の下など）には置かない。
