#!/bin/bash
# go.sh types views → push and wait → /tmp/lab/*.jpg
cd /home/claude/lab; (cat /home/claude/ok2/tools/app/vehicles.js; cat /home/claude/ok2/tools/app/buskit.js; cat /home/claude/ok2/tools/app/carkit.js) > lib/all.js; python3 mkshots.py "$1" "$2"
git add -A; git -c user.name=lab -c user.email=lab@users.noreply.github.com commit -qm "[CF-Pages-Skip] car interior lab (test only, never merge)

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" --allow-empty; git push -qf origin lab/car-interior 2>&1 | tail -2; S=$(git rev-parse HEAD)
for i in $(seq 1 60); do sleep 7; R=$(gh api "repos/kandodiary-svg/okayama-sim/actions/runs?branch=lab/car-interior&per_page=1" -q '.workflow_runs[0]|.head_sha+" "+.status+" "+(.conclusion//"")+" "+(.id|tostring)'); case "$R" in "$S completed"*) echo "$R"; break;; esac; done
rm -rf /tmp/lab; git clone -q --depth 1 --branch lab/car-interior-out https://github.com/kandodiary-svg/okayama-sim /tmp/lab; cat /tmp/lab/log*.txt | cut -c1-220
