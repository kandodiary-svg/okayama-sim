#!/bin/bash
# get.sh in1 [new]
k=$1-${2:-new}; rm -rf /tmp/shots/$k; mkdir -p /tmp/shots; git clone -q --depth 1 -b lab/sanste-chika-$k "$(git -C /home/claude/lab remote get-url origin)" /tmp/shots/$k 2>&1 | tail -1; ls /tmp/shots/$k; cut -c1-240 /tmp/shots/$k/log_*.txt | grep -v "WebGL\|GL Driver" | tail -${3:-22}
