#!/bin/bash
# sx.sh name x z dx up dz  (RD env) -> /tmp/w/sx/name.png
cd /tmp/w; mkdir -p sx; printf "window.__SX=[%s,%s,%s,%s,%s]; 'ok'\n" $2 $3 $4 $5 $6 > sx_${RD##*/}.js; ./rc.sh sx_${RD##*/}.js >/dev/null; (echo "//shot:/tmp/w/sx/$1.png"; cat shotxy.js) > sx2_${RD##*/}.js; ./rc.sh sx2_${RD##*/}.js
