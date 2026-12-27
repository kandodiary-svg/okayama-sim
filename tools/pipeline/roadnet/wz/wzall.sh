# wzall.sh app.js ND 出力名 : 4 つに分けて走る
cd /tmp/w; rm -f wz/$3.done; for k in 0 1 2 3; do K=$k N=4 OUT=/tmp/w/wz/$3_$k.json timeout 1500 node --max-old-space-size=3500 wzone.cjs $1 $2 0,0 > wz/$3_$k.log 2>&1 & done; wait; echo D > wz/$3.done
