# 山陽新幹線：広島・新神戸まで運転

「JR・新幹線」→「山陽新幹線」→「広島行き」または「新神戸行き」で区間運転できます。広島・新神戸から岡山へ向かう区間運転も選べます。終点で停車してドアを開けると、結果画面から反対方向へ折り返せます。

- 西：岡山 → 新倉敷 → 福山 → **新尾道 → 三原 → 東広島 → 広島**
- 東：岡山 → 相生 → 姫路 → **西明石 → 新神戸**

## データと再現範囲

- 延伸部分の線路中心線と駅位置は、国土交通省「[国土数値情報（鉄道データ）2025年度](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)」を加工。
- 地形と地面の写真は、国土地理院の[標高タイル・シームレス空中写真](https://maps.gsi.go.jp/development/ichiran.html)を加工。
- 縦断勾配、複線間隔、橋・トンネル、ホームの形はシミュレーター用の近似。駅舎・街並み全体の3D再現はこの変更には含まれません。
- 時刻表コースの未収録区間は推定時刻。区間運転はすべての途中駅に停車します。
- 在来線ルート、岡山周辺の既存地形・車両・音源データは変更していません。

## 再生成・確認

ルートのソースは `tools/app/app.js`、データ生成は `tools/pipeline/shinkansen_extension.py`。
`python tools/pipeline/shinkansen_extension.py N02-25_GML.zip --data-dir data --terrain` を実行します（NumPy、SciPy、Pillowが必要）。次に `python tools/pipeline/pack_shinkansen_terrain.py` を実行して、地形タイルを配信用ファイルにまとめます。公開用HTML/JSは `bash tools/work/mkx.sh` で生成します。

`python -m http.server 8816` で配信し、PlaywrightとChromiumのある環境で
`CHROMIUM=/path/to/chromium node tools/tests/shinkansen_extension_test.js` を実行できます。通常はメニュー選択・連続した線路・停車駅・終端でのドアと折り返しを確認し、`FULL=1` は加速したシミュレーション時間で車両の力行・制動を操作する検証も行います。
