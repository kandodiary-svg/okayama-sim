#!/bin/bash
# 書き出しと切り取りだけ
rm -f /tmp/all.done; cd /home/claude/tl/rn
python3 net9.py /home/claude/tl/nd > /tmp/n9.log 2>&1 && python3 netA.py /home/claude/tl/nd > /tmp/nA.log 2>&1 && python3 netB.py /home/claude/tl/nd /home/claude/tl/nd > /tmp/nB.log 2>&1 && (cd .. && python3 rn/repx.py nd > /tmp/nx.log 2>&1) && echo OK > /tmp/all.done || echo FAIL > /tmp/all.done
