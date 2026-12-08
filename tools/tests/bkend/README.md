# 橋の端の確認・修正（v135f）

`repl.js`（`RD=/tmp/replN MODE=heli`）に流す命令ファイルと、まわりの道具。
- `rc.sh 命令.js`: REPL に流して結果を表示（`RD`・`TMO`）。
- `shot.js`: `window.__SH=[橋番号,'start'|'end',後ろm,上m,横m]` の位置から橋の端を撮る（先頭に `//shot:出力.png`）。`sweep.sh 一覧 出力先 後ろ 上 横` で一覧（`橋番号 start|end` の行）を順に撮る。`sheet.py` で一覧画像。
- `probe.js`: `window.__PR=[[橋番号,'end'],...]` の端の前後（-3〜15m）・幅方向 1m ごとに、描いた一番上の面の高さ − 床版の高さを出す（三角形を 1 回なめる）。
- `dempatch2.js`: 端の先の road_dem の点を、走行の高さ（Car.hAt）の横の中央値を道に沿ってならした縦断へ置き直す案を JSON（`window.__DPOUT`）で出す。`tools/pipeline/dem_patch.py data patch.json` で書き込む。修正前のデータを読んだページで流すこと。
- `pick.js`: `window.__PK=[[x,y],...]`（1100×700 の画面の点）の先にある面の名前・高さ。
- `hideui.js`: 画面の表示（HUD）を隠す。
修正前と比べる時は、修正前の作業ツリーを `repo/base` に置き（シンボリックリンク）、`URL=http://localhost:8806/base/play.html?m=heli` で REPL を開く。
- `scan.js`: `window.__SB=[x0,z0,x1,z1,升,上限y]` の範囲で、上から見た一番上の面の名前と高さ（`keep_fill.py` の入力。ページは `?keepgeo=1` で開く。開かないと頂点の配列が捨てられて当たらない）。
- `shotxy.js` / `sx.sh 名前 x z dx 上 dz`: 任意の地点を斜め上から撮る。`tri_q.js`: `window.__TQ=[x0,z0,x1,z1,名前]` の範囲の三角形の頂点。
