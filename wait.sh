#!/bin/bash
# wait.sh 枝の名前… : どれか新しく出るまで待つ（最大 25 分）
T0=$(date +%s); while [ $(( $(date +%s) - T0 )) -lt 1500 ]; do for b in "$@"; do h=$(git ls-remote origin refs/heads/lab/sanste-chika-$b | cut -c1-10); o=$(cat /tmp/w_$b 2>/dev/null); [ -n "$h" ] && [ "$h" != "$o" ] && { echo $h > /tmp/w_$b; echo "NEW $b $h"; exit; }; done; sleep 15; done; echo timeout
