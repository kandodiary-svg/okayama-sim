#!/bin/bash
# run.sh 名前 データ 分 時刻 場所...
n=$1; d=$2; m=$3; h=$4; shift 4; i=0
for c in "$@"; do timeout 400 node /home/claude/tl/sim/sim.cjs ${APP:-/home/claude/okayama-sim/tools/app/app.js} $d $c $h $m ${SEED:-1} > /home/claude/tl/sim/r_${n}_$c.json 2>/home/claude/tl/sim/r_${n}_$c.err & i=$((i+1)); [ $((i%4)) = 0 ] && wait; done; wait
for c in "$@"; do python3 - /home/claude/tl/sim/r_${n}_$c.json <<'P'
import json,sys
try: r=json.loads(open(sys.argv[1]).read())["R"]; print({k:r[k] for k in r if k not in("app","forced")})
except Exception as e: print(sys.argv[1],"ERR",open(sys.argv[1][:-4]+"err").read()[-600:])
P
done
