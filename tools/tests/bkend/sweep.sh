#!/bin/bash
# sweep.sh list outdir back up side
cd /tmp/w; mkdir -p $2
while read k s; do f=$2/b${k}_${s}.png; [ -e $f ] && continue
 printf "window.__SH=[%s,'%s',%s,%s,%s]; 'ok'\n" $k $s $3 $4 $5 > sw_${RD##*/}_s.js; ./rc.sh sw_${RD##*/}_s.js >/dev/null; (echo "//shot:$f"; cat shot.js) > sw_${RD##*/}_s2.js; ./rc.sh sw_${RD##*/}_s2.js >/dev/null; done < $1
echo DONE > $2/DONE
