#!/bin/bash
# 使い方: push.sh '[car]'  いまの試作の okaden.js を載せて撮る
cd /home/claude/lab; cp /home/claude/okayama-sim/{okaden.js,play.html,i18n_en.js} game/; sed -i "s/k: [^,]*\(\[.*\]\)\?, v:/k: $1, v:/; s/KINDS/$1/" .github/workflows/game.yml; git add -A; git commit -qm "[CF-Pages-Skip] shots $1"; git push -qf origin lab/vehicle-motion 2>&1 | tail -1; grep -n "matrix: {" .github/workflows/game.yml
