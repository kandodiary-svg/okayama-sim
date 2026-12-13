#!/bin/bash
# 全員を作り直す: bash bake_all.sh <出力先> （3 人ずつ並べて。1 人 10 秒ほど）。終わったら pack.py で data/human/ へ
H=$(cd "$(dirname "$0")" && pwd); OUT=${1:-/tmp/hk/out}
python3 -c "
import json,sys
for s in json.load(open('$H/specs.json')): s['out']='$OUT'; print(json.dumps(s))" | while IFS= read -r L; do printf '%s\0' "$L"; done |
  xargs -0 -P3 -I{} bash -c '"$0"/run.sh "$0"/bake.py "$1" 2>&1 | grep -E "DONE|Error|Traceback"' "$H" {}
