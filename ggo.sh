#!/bin/bash
# 全体の試し撮りを始める（待たない）
bash /home/claude/ok2/tools/app/carkit_src/mkcar.sh && bash /home/claude/ok2/tools/work/mkx.sh /home/claude/lab/game && cd /home/claude/lab && mv game/index.html /tmp/ 2>/dev/null; git add -A; git -c user.name=lab -c user.email=lab@users.noreply.github.com commit -qm "[CF-Pages-Skip] game shots (test only, never merge)

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -qf origin lab/car-interior; git rev-parse HEAD
