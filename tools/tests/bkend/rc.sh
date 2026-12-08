#!/bin/bash
# usage: rc.sh file.js  -> runs in repl, prints output
RD=${RD:-/tmp/repl}; TMO=${TMO:-600}
n=0; while [ -e $RD/cmd_$n.js ]; do n=$((n+1)); done
cp "$1" $RD/cmd_$n.js.tmp; mv $RD/cmd_$n.js.tmp $RD/cmd_$n.js
for i in $(seq 1 $((TMO*2))); do [ -e $RD/out_$n.txt ] && { cat $RD/out_$n.txt; echo; exit 0; }; sleep 0.5; done
echo TIMEOUT; exit 1
