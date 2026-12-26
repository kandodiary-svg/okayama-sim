#!/bin/bash
# push.sh in1,out1 [new|old,new]  いまの試作を載せて撮る
cd /home/claude/okayama-sim && bash tools/work/mkx.sh /home/claude/h/site | tail -1; cd /home/claude/lab; cp /home/claude/h/site/{okaden.js,play.html,i18n_en.js} game/; mkdir -p game/chika; cp /home/claude/okayama-sim/data/chika/* game/chika/; sed -i "s/matrix: { k: \[[^]]*\], v: \[[^]]*\]/matrix: { k: [$1], v: [${2:-new}]/" .github/workflows/game.yml; date > game/stamp.txt; git add -A; git commit -qm "[CF-Pages-Skip] shots $1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -qf origin lab/sanste-chika 2>&1 | grep -v remote | tail -1; grep "matrix: {" .github/workflows/game.yml
