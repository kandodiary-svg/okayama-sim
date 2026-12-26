#!/bin/bash
# fin5 の後: 信号・書き出し・点検・小さなギザギザ
cd /home/claude/tl; ./go5.sh > /tmp/go5.log 2>&1; [ "$(cat /tmp/all.done)" = OK ] && python3 rn/follow.py nd fix > /tmp/zig.log 2>&1 && python3 rn/zig.py nd fix >> /tmp/zig.log 2>&1; python3 rn/post.py nd >> /tmp/zig.log 2>&1; echo DONE8 >> /tmp/zig.log
