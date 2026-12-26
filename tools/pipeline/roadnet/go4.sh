#!/bin/bash
# 書き出しだけをやり直す
cd /home/claude/tl; ./exp.sh; MASK=/home/claude/tl/mask2.u8 python3 audit.py t5.pkl > new6.txt 2>&1; echo END >> new6.txt
