#!/bin/bash
# 形（まとめ方が収まるまで）→ なめらかに → 後始末（go.sh）→ 書き出し → 点検。  N="1" で形は 1 回だけ
rm -f /tmp/all.done; cd /home/claude/tl/rn; rm -f /tmp/geo.txt
for i in ${N:-1 2 3}; do python3 net6.py > /tmp/n6.log 2>&1 || { echo FAIL6 > /tmp/all.done; exit; }; grep "force" /tmp/n6.log >> /tmp/geo.txt; tail -1 /tmp/geo.txt | grep -Eq '\+ [0-9]$' && break; done
# 形を決める段は、もとの路面（mask.u8）を見る。mask2.u8 は書き出しの後の路面で、点検だけに使う
# ならす場所は、いま作った形を点検して決める（前の回の点検を使うと、前に直した所が元に戻る）
(cd .. && python3 audit.py t5.pkl > /tmp/au0.txt 2>&1)
python3 smooth.py > /tmp/sm.log 2>&1 || { echo FAILS > /tmp/all.done; exit; }
exec /home/claude/tl/go.sh
