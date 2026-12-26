#!/bin/bash
# q.sh 名前 データ 分 時刻 並列数 場所... : 終わった順に /tmp/q_名前.txt へ
n=$1; d=$2; m=$3; h=$4; j=$5; shift 5; : > /tmp/q_$n.txt
printf '%s\n' "$@" | xargs -P $j -I{} sh -c 'node /home/claude/tl/sim/sim.cjs '${APP}' '$d' {} '$h' '$m' '${SEED:-1}' > /home/claude/tl/sim/r_'$n'_{}.json 2>/home/claude/tl/sim/r_'$n'_{}.err; echo {} >> /tmp/q_'$n'.txt'
echo END >> /tmp/q_$n.txt
