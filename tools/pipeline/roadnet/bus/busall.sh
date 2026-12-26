#!/bin/bash
# busall.sh 新しいデータ 作業木 : 作業木（駅のバス入り）の data/ に新しい車線を入れ、時刻表バスの通り道を作り直す
set -e; ND=$1; W=$2; export GTFS=/tmp/busdata/g; cp --remove-destination $ND/* $W/data/; cd $W; cp /mnt/project-files/okayamasim/match-by-geometry.mjs tools/pipeline/bus_gtfs/match.mjs
python3 /home/claude/tl/bus/busfit.py $ND /tmp/b1 /tmp/b2; cp /tmp/b2/* data/
sed -i "s/last\[0\]<-50.5&&Math.abs(last\[2\]-24)<4/last[0]<-49.5\&\&Math.abs(last[2]-22)<6/" tools/pipeline/bus_gtfs/build.mjs; rm -rf /tmp/busw; python3 tools/pipeline/bus_gtfs/dump.py /tmp/busw; node tools/pipeline/bus_gtfs/match.mjs /tmp/busw; python3 tools/pipeline/bus_gtfs/days.py /tmp/busw; node tools/pipeline/bus_gtfs/build.mjs /tmp/busw; node tools/pipeline/bus_gtfs/graft.mjs; cp /home/claude/tl/bus/flowsig.mjs tools/pipeline/bus_gtfs/; node tools/pipeline/bus_gtfs/flowsig.mjs; node tools/pipeline/bus_gtfs/mouth.mjs; node /home/claude/tl/bus/legs.mjs $W /tmp/legs.json; python3 /home/claude/tl/bus/busroad.py $W; echo BUSOK
