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
