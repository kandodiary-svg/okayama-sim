#!/bin/bash
# 作業場所 /home/claude/tl を作る（入力: /home/claude/old_wt/data = 作り直す前の data）
set -e
H=$(cd "$(dirname "$0")" && pwd); R=$(cd "$H/../../.." && pwd); W=/home/claude/tl; mkdir -p $W/out $W/nd
[ -d /home/claude/old_wt/data ] || { echo "/home/claude/old_wt に c3b71d2 を出してください（README）"; exit 1; }
cp -r $H/rn $H/sim $H/bus $W/; cp $H/*.py $H/*.sh $H/*.cjs $H/force.json $W/; cd $W
for f in osm_core osm_v29_fetch osm_v30_fetch; do mkdir -p $f; tar -xJf $R/tools/osm/$f.tar.xz -C $f; done
for c in a h ty rt; do gcc -O2 -shared -fPIC -o rn/$c.so rn/$c.c -lm; done; gcc -O2 -o rast rn/rast.c -lm
node dump.cjs                       # 路面・標示の三角形（tri.*）
./rast tri.f32 tri.mat mask.u8      # 0.25m の升（材質ごとの印）
python3 -c "import osmx; osmx.load()"
