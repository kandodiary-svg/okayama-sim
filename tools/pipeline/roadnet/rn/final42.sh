#!/bin/bash
# final42.sh 前 後 : 建物・壁・停止線・人の信号・(1390,-547) の青の順番・路面の欠けの仕上げ
set -e; A=$1; B=$2; cd /home/claude/tl; rm -rf $B; cp -r $A $B
MAR=0.5 IT=90 SIG=2.5 python3 rn/bldg.py $B fix | grep "後\|書いた"; python3 rn/wall.py $B fix | grep "動かす\|書いた"; python3 rn/nabld.py $B
python3 rn/stopfix.py $B /tmp/me/new.npz fix | tail -1; python3 rn/pedph.py $B fix | tail -1
python3 - $B <<'P'
import json,sys
p=sys.argv[1]+'/scene.json'; S=json.load(open(p)); I=S['isects']; q=min(I,key=lambda i:(i['x']-1378)**2+(i['z']+548)**2); print(q); q['off']=101; I[106]['off']=55; json.dump(S,open(p,'w'),ensure_ascii=False,separators=(',',':'))
P
python3 rn/fillgap.py $A $B fix
python3 rn/pinch.py $B fix; python3 rn/onmain.py $B fix; python3 rn/pinch2.py $B fix; python3 rn/arhead.py $B fix; python3 rn/pedtime.py $B fix 179
# v375: 市役所 新庁舎をよける・城下の短い車線をまとめる・電車の信号の現示（この後 bus_gtfs/sigfill.mjs）
python3 rn/cityfix.py $B "${REPO:-/home/claude/okayama-sim}" bus; python3 rn/joinx.py $B fix; python3 rn/shirosita.py $B fix; cp "${REPO:-/home/claude/okayama-sim}/data/routes.json" $B/ 2>/dev/null; python3 rn/tramph.py $B fix
# 確認役が見つけた細い道（前のデータ = いま公開中の data）: python3 rn/last.py $B 前のDATA REPO; python3 rn/markmove.py $B
# python3 rn/last2.py $B 前のDATA REPO（続けて markmove.py）
