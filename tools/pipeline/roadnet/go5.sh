#!/bin/bash
# g6.pkl の形はそのまま、曲がる向きの名前・信号・書き出しだけやり直す
rm -f /tmp/all.done; cd /home/claude/tl/rn; python3 flow1.py /tmp/fl >> /tmp/fin.log 2>&1 && node ../sim/flow.cjs /home/claude/okayama-sim/tools/app/app.js /tmp/fl ../flow.json >> /tmp/fin.log 2>&1 || { echo FAILF > /tmp/all.done; exit; }
cd ..; rm -f m8.pkl; ./exp.sh; MASK=/home/claude/tl/mask2.u8 python3 audit.py t5.pkl > new6.txt 2>&1; echo END >> new6.txt
