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
