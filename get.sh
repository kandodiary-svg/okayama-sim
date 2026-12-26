#!/bin/bash
# get.sh car  → /tmp/shots/car
k=$1; for v in old new; do rm -rf /tmp/shots/$k-$v; mkdir -p /tmp/shots; git clone -q --depth 1 -b lab/vehicle-motion-$k-$v https://github.com/kandodiary-svg/okayama-sim /tmp/shots/$k-$v 2>&1 | tail -1; ls /tmp/shots/$k-$v; cut -c1-260 /tmp/shots/$k-$v/log_*.txt | tail -25; done
