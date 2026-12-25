#!/bin/bash
# 車内の部品（carkit.js）をまとめる。直すのは carkit_src/ck*.js のほう
set -e
D=$(cd "$(dirname "$0")" && pwd)
cat $D/ck1.js $D/ck2.js $D/ck3.js $D/ck4.js $D/ck6.js $D/ck6b.js $D/ck5.js $D/ck7.js $D/ck8.js $D/ck8b.js $D/ck9.js > $D/../carkit.js
node --check $D/../carkit.js
bash $D/../vehicles_src/mkveh.sh
