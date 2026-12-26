# 路面電車の架線の支えを作り直す
`tools/app/tramwire.js` の中の位置の一覧（D）を作る。車線・停留所・歩道・電停が大きく変わった時に流す。
1. `python3 -I missing.py` … レールの形から、架線の無い線路（渡り線・東山の引上線と車庫）の中心線 → miss.json
2. 試験台（画面なしのゲーム）の app.js の囲みの中で `gen.js` … 柱の場所 → gen.json。入力は miss.json、sup.json（v368 までの柱と腕）、furn.json（街に置いた物の場所）、chika_open.json（地下の階段の口）、avoid.json（当たった場所）
3. `python3 -I pack.py gen.json` → `bash tools/work/mkx.sh`
4. 試験: `tools/tests/tramwire_test.js`（ずれ・高さ・間・車線）、`tramwire_ray.js`（柱と線が建物などに当たらないか → ray.json）。当たりがあれば `avoid.py` で避ける場所に足して 2 へ
入力のファイルは `in/` に置いてある
