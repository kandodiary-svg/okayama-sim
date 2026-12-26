#!/bin/bash
# keep/g6_23.pkl から: fin4 → 点検 → ならし → 信号・書き出し
rm -f /tmp/all.done; cd /home/claude/tl/rn; cp ../keep/g6_23.pkl ../g6.pkl; python3 -u fin4.py > /tmp/fin4.log 2>&1 && (cd .. && MASK=/home/claude/tl/mask2.u8 python3 audit.py t7.pkl > /tmp/au7.txt 2>&1) && python3 -u smooth4.py > /tmp/sm4.log 2>&1 && cp ../g6.pkl ../g6s4.pkl && python3 -u fin5.py > /tmp/fin5.log 2>&1 && python3 -u fin6.py > /tmp/fin6.log 2>&1 && cd .. && ./go5.sh > /tmp/go5.log 2>&1 || echo FAIL7 > /tmp/all.done
