#!/bin/bash
# v46: 公開用のページを組み立てる（このフォルダ = リポジトリの tools/work）。
#   index.html = メニューだけ（3D は読まない。背景は menu_bg.jpg）、play.html = 各モード（?m=tram|jr|bus|car|heli）、okaden.js = 本体（vehicles.js + app.js）
#   使い方: bash tools/work/mkx.sh [出力先（既定: リポジトリの一番上）]
set -e
R=$(cd "$(dirname "$0")/../.." && pwd); A=$R/tools/app; O=${1:-$R}
node --check $A/app.js
node --check $A/fast.js   # v356: 計算の速い置き換え（いちばん先に読む）
node --check $A/stakit.js
node --check $A/meshpack.js   # v423: 同じ材質の動かない物をまとめて描く
node --check $A/gatekit.js
node --check $A/ekikit.js
node --check $A/buskit.js
node --check $A/carkit.js
node --check $A/shrinekit.js
node --check $A/lmspec.js; node --check $A/lmspec2.js; node --check $A/lmspec3.js $A/lmspec4.js $A/lmspec5.js $A/lmspec6.js $A/lmspec7.js $A/lmspec8.js $A/lmgarden.js $A/lmspec9.js $A/lmspec10.js $A/lmspec11.js $A/lmspec12.js $A/lmspec13.js $A/lmspec14.js; node --check $A/lmkit.js   # 特徴的な建物
node --check $A/townkit.js
node --check $A/bustt.js
node --check $A/buslive.js
node --check $A/tramext.js
node --check $A/tramwire.js   # v391: 路面電車の架線と支え
node --check $A/walkfree.js   # 徒歩で電車・バス・車に挟まらないようにする係
node --check $A/navroad.js && node --check $A/carnav.js   # v336: 車のナビ（道探し・案内）
node --check $A/chikagai.js   # v382: 駅前の地下
node --check $A/vehmove.js   # v361: 車の体の動き（後輪の通り道・タイヤの回転・傾き・車の下の影）
node --check $A/guide.js   # v441: 操作の説明（カードと、運転しながらの案内）
node --check $A/carin.js   # v338: 車内の表示とゲームの状態をつなぐ
node --check $A/life.js && node --check $A/lifestore.js && node --check $A/modelkit.js && node --check $A/walknav.js
# v253: life.js（「岡山で生活」）は app.js の囲み（(function(){ "use strict";）の中、最初に入れる（Walk・camera などを同じ範囲で使うため）
head -n 2 $A/app.js | grep -q '^"use strict";$' || { echo "app.js の 2 行目が \"use strict\"; ではない"; exit 1; }
node --check $A/okaui.js
# v275: okaui.js（画面の配置係、独立した囲み）は最後に
{ cat $A/fast.js $A/vehicles.js $A/stakit.js $A/gatekit.js $A/buskit.js $A/carkit.js; head -n 2 $A/app.js; cat $A/ekikit.js $A/meshpack.js $A/vehmove.js $A/shrinekit.js $A/lmkit.js $A/lmspec.js $A/lmspec2.js $A/lmspec3.js $A/lmspec4.js $A/lmspec5.js $A/lmspec6.js $A/lmspec7.js $A/lmspec8.js $A/lmgarden.js $A/lmspec9.js $A/lmspec10.js $A/lmspec11.js $A/lmspec12.js $A/lmspec13.js $A/lmspec14.js $A/lifestore.js $A/life.js $A/walkfree.js $A/walknav.js $A/townkit.js $A/bustt.js $A/tramext.js $A/tramwire.js $A/buslive.js $A/navroad.js $A/carnav.js $A/carin.js $A/guide.js $A/modelkit.js $A/chikagai.js; tail -n +3 $A/app.js; cat $A/okaui.js; } > $O/okaden.js
H=$(md5sum $O/okaden.js | cut -c1-10)
# v222: 英語版の辞書と置き換え（英語を選んだ時だけ読む）。辞書は app/i18n/en.json、置き換えは app/i18n/core.js
node -e 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))' $A/i18n/en.json
{ printf 'window.OKA_I18N_EN='; tr -d '\n' < $A/i18n/en.json; printf ';\n'; cat $A/i18n/core.js; } > $O/i18n_en.js
node --check $O/i18n_en.js
HE=$(md5sum $O/i18n_en.js | cut -c1-10)
HT=$(md5sum $R/vendor/three.r128.oka.js | cut -c1-10)   # 古い three.js が手元に残っていても、okaden.js と組が合うように
tail -n1 $A/head.html | grep -q '^<script>$' || { echo "head.html の最後の行が <script> ではない"; exit 1; }
for pg in menu play; do f=$O/index.html; [ $pg = play ] && f=$O/play.html
  # v275: 全モード共通の見た目 okaui.css を head.html の後に
  { printf '<!doctype html><html lang="ja"><meta charset="utf-8">\n'; head -n -1 $A/head.html | sed "s#vendor/three.r128.oka.js\"#vendor/three.r128.oka.js?v=$HT\"#"; printf '<style id="oka-ui">\n'; cat $A/okaui.css; printf '</style>\n'; printf '<script>window.OKA_PAGE="%s";</script>\n' $pg; printf '%s\n' "<script>window.OKA_LANG===\"en\"&&document.write('<script src=\"i18n_en.js?v=$HE\"><\\/script>')</script>"; printf '<script src="okaden.js?v=%s"></script>\n' $H; } > $f; done
echo "built $O (okaden.js v=$H, i18n_en.js v=$HE)"
