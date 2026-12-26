#!/bin/bash
# 信号の量はそのまま（flow.json）、書き出しだけ
cd /home/claude/tl; rm -f /tmp/zig.log; ./exp.sh; (MASK=/home/claude/tl/mask2.u8 python3 audit.py t5.pkl > new6.txt 2>&1; echo END >> new6.txt); [ "$(cat /tmp/all.done)" = OK ] && python3 rn/follow.py nd fix > /tmp/zig.log 2>&1 && python3 rn/zig.py nd fix >> /tmp/zig.log 2>&1; echo DONE8 >> /tmp/zig.log
