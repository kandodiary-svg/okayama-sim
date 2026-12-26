#!/bin/bash
# 先に計算しておくファイルを作り直す（地面の調整・岡山駅の陰り）。最後に mkx.sh で組み立てる
set -e; R=$(cd "$(dirname "$0")/../../.." && pwd); cd "$R"
node tools/work/gen_ground_clamp.cjs | grep -E "count|sha:"
bash tools/work/mkx.sh
N="node --stack-size=4000 --max-old-space-size=6000"
$N tools/work/prep/station_sky.cjs
$N tools/work/prep/station_sky.cjs --check
