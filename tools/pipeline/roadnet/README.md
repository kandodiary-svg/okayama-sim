# 車線・白線・交差点・信号を 1 つの元から作る（v367）

これまでは、白線（markings.py）と車の走る車線（traffic.py と 10 本以上の後処理）を別々に作っていたので、線と車がずれ、大通りの直進の線が欠け、
交差点の中の線どうしがこわれていました。ここでは OpenStreetMap の道のつながりと PLATEAU の路面の形から、車線・交差点の中の線・停止線・横断歩道・矢印・
信号の現示・白線をまとめて作ります。

## 使い方
入力は**作り直す前の** data/（v333 = c3b71d2 の data/）です。今の data/ には結果が入っているので、もう一度入力にしないでください。

```
git worktree add /home/claude/old_wt c3b71d2      # 入力の data/
bash tools/pipeline/roadnet/setup.sh              # /home/claude/tl に置き、下ごしらえ（三角形・0.25m の路面の升・OSM）
cd /home/claude/tl && ./alln.sh                   # 形 → 書き出し（nd/）→ 点検。30 分ほど
python3 cross.py nd; python3 bl3.py t5.pkl; python3 offc3.py t5.pkl; python3 opw.py t5.pkl; python3 sigaudit.py nd; python3 markaudit.py; python3 refine.py audit_t5.json
sim/run.sh 名前 nd 4 7.5 601,-14 900,300          # 車だけを画面なしで走らせる（分・時刻・場所）
python3 bus/busfit.py nd 元のdata 出力            # バス運転と系統の線を新しい車線へ
```

## 段
| 段 | 中身 |
|---|---|
| rn/net1 | OSM の道を区間にし、上り下りを通りにまとめる |
| rn/net2 | 交差点をまとめる（近すぎて間に車が収まらない所は force.json で 1 つに） |
| rn/net3 | 車線の端（停止線）の位置、信号のある交差点 |
| rn/net4 | 路面の幅から、車線の横の位置（大通りはまっすぐに）。右折車線 |
| rn/net5 | 車線を切り、交差点の中の線を作る |
| rn/net6 | 高さ（橋の上と下を分ける）、近すぎる線を離す、停止線をほかの車の通り道から下げる |
| rn/smooth・rn/clean（fin2） | 残った折れを丸く、隣の道へ渡る車線・建物にかかる線を引き直し、つなぎ目の向きをそろえ、曲がる車が当たる停止線を下げる |
| rn/net7 | 信号の現示・右折矢印・秒数・幹線のずれ。近すぎる信号は 1 つの制御器に |
| rn/net8 | 白線（車線境界線・中央線・外側線・停止線・横断歩道・矢印） |
| rn/net9 | data/ の形で書き出し（traffic, signals, peds, geo_road の mark, scene, clear） |
| rn/netA | 車が通る帯に張り出した歩道を切り、縁石を立て、欠けた路面を足す（roadfix, lanecut） |
| rn/netB | 路面電車の信号の表（routes.json） |

高さは今までの車線・路面の三角形・data/bridges.json から取ります。交差点の中の線の `w` は車線の途中のつなぎ、`mg` は合流、車線の `na` は AI の車が
走らない細い道、`nw` は向かいの車線との間がせまく大型車が入らない道、`ly` は立体交差の段、`x` は交差点を共有しないのに同じ高さで交わる線の組、`sig.ar` は右折矢印の現示です。

## 追記（書き出しの後）
exp.sh の最後の rn/repx.py が、traffic.json に次を付けます。形（g6.pkl）と同じ版のデータにだけ使えます。
- `x`: 交差点を共有しないのに交わる線の組、合流でほかの車線の中を通る線、向かい合って重なる線（お互いに見て待つ）
- 線の `na`: AI の車を通さない線（上下の間が足りない所、ぐるりと回りこむ線）、`bs`: 大型車が曲がると、となりで待つ車に当たる線
- 車線の `nw`: 大型車を入れない車線（せまい、または上の道との間が 2m 未満）

## 仕上げの段（alln.sh の後に go7.sh）
- rn/lab.py: 「左・右」の名前を、実際に曲がる向きに合わせる（go.sh の中で動く）
- rn/fin4.py: 車線を本来の路面（mask0.u8）の中へ寄せる、線路から離す、交差点の真ん中に残る短い区間をやめる、並んだ道の列の前を横切る曲がりをやめる、待つ車の列の中を通る線を引き直す
  - mask0.u8 は、直す前の data/ の路面の三角形だけを rast で 0.25m の升にした物（roadfix の帯は入れない）
- rn/smooth4.py: その形で残った折れを、もう一度ならす
- 停止線（net8.py の stopback）は、横断歩道の手前に置く。traffic.json の sig.s も同じ位置
- rn/fin5.py: 区間の境目で車線が横へずれる所をならす、向かい合う車線の間を 2.8m 以上あける
- rn/fin6.py: 短い 1 車線の所へ 2 車線がいったん集まって分かれる形を、別々のまっすぐな線につなぎ直す（その区間が 1 車線の時だけ）。同じ口から出る線どうしの交わりを引き直す
- rn/fin8.py: 横断歩道の上から始まる短い車線を手前へ延ばす、交差点の中で向かい合う直進の線を離す（fin6 の後、fin7 の前）
- rn/fin7.py（vit.c）: 街全体の車線とつなぎの高さを、路面の三角形・橋の床・元の車線の中から、前後が続くように選び直す。坂は 32% まで。段がつながらないつなぎは AI の車を通さない。となり合う車線は同じ段にそろえ、OSM で bridge の道は描かれた面の上の段に乗せる。`python3 fin7.py --dry --c` の後に `python3 fin7.py --use`
- go8.sh: go5.sh（信号・白線・書き出し・点検）の後に、rn/follow.py（合流の線が本線のまわりをふらつく所）と rn/zig.py（ごく小さい折れ）をかける。最後の行に DONE8 が出たら終わり。途中の nd/ は使わない
- rn/post.py（go8.sh の最後に動く）: 書き出した data/ への仕上げ。unmerge.py（直進の 2 車線が、出口が空いているのに同じ車線へ集まる所）、rturn.py（向かい合う右折が真ん中で交わる所。互いの内側を通す）、dupstub.py（格下のごく短い重複の道へ AI の車を入れない）、pedsig.py（歩行者信号。どの青でもまっすぐ来る車と重なる横断歩道は、信号なしとして車の切れ目で渡る）、tight.py（きつい曲がりしか出口の無い車線へ大型車を入れない）、東山の信号のずれ
- rn/net8.py の swept(): 大型車（10.5m）が曲がる時に、ほかの口で待つ車に当たらない所まで停止線を下げる
- go9.sh: 形も信号も変えず、書き出しだけをやり直す
- rn/net9.py の stray(): 横断歩道の上・停止線の先・短い車線の横に残る白線の切れ端を消す
- 点検: opp.py（反対向きの車線の上を通る線）、sigaudit.py（同時に青になる交わり）、markaudit.py（路面の外の白線）

## バス（data/ を入れ替えた後に必ず）
bus/busall.sh 新しいデータ リポジトリ — バス運転の線（busfit.py）、時刻表バスの通り道（tools/pipeline/bus_gtfs の dump → match → days → build → graft）、
試験用の信号の写し（flowsig.mjs）を作り直す。GTFS のフォルダが要る（リポジトリには入れていない）。
この中で、駅前広場を出入りする線（bus_gtfs/mouth.mjs → buslive.js の OUT・INW）と、バスの通る敷地の中の道の路面（busroad.py → roadfix.json）も作り直す。続けて
`node tools/tests/bus_tt_test.mjs`、`node tools/tests/bus_flow_test.mjs`、1 日分は `node tools/tests/bus_flow_sim.mjs 345 1350 11 7` で確かめる。

## v367 の仕上げ（go8.sh の後）
- rn/fix8.py（go8.sh の前に g6.pkl へ）: 福島橋本線の南行きを国道250号の橋の下へ通す。並んで進む 2 本の線の間が交差点の中でせまくなる所を、まっすぐな方に合わせて引き直す
- rn/xc.py: 高さの段が違うのに同じ高さで交わる線を、AI の車が使わないようにする
- rn/post.py に足した物: 横断歩道の中に停止点がある短い車線の信号を手前の車線へ移す。直進もする車線で灯器に右折の矢印がある所へ `a2`（右折する車だけが使える現示）を付ける
- rn/split4.py: 岡山駅の東で、路面電車・駅前広場のバスの青（現示 0）と、東から右折する車の青（現示 3）を分ける
- rn/pedmx.py: 横断歩道でないのに大通りの車線を横切る・たどる歩行者の道を数え、peds.json の `mx` に書く（街を歩く人は使わない）
- 走行格子や橋を変えた後は tools/work/prep/run.sh を回す（地面の調整の先の計算。lanecut.json も数えに入る）
- rn/lowroad.py（post.py の後）: 国道2号の高架のすぐ下の側道で、線が高架の高さに引っぱられて浮いた所を地面へ戻す。先に rn/low/comp.py（路面・走行格子・橋のどれとも合わない線を集める）を動かす。桁の下が低い側道は大型車を通さない

## 最後の仕上げ（rn/final42.sh 前のDATA 新しいDATA。lowroad.py の後、busall.sh の前）
- rn/bldg.py: 住宅街で、建物の角を通る線を外へ寄せる（近くの線をまとめて動かすので、つなぎ目は切れない）。rn/nabld.py: それでも 2m 以上通る細い道は AI の車を通さない
- rn/wall.py: 地下道などで車体が壁に入る、片側 2 車線以上の車線を内側へ寄せる
- rn/stopfix.py: 絵の停止線を越えて止まる車線を、線の手前へ戻す。rn/pedph.py: 人の青が直進の車の青と重なる横断歩道を、重ならない現示へ付け替える
- (1378,-548) の信号のずれ 101: 13800 の左折が先の 51m を埋めて、35517 の直進が青で進めなかった所
- rn/fillgap.py: 動かした線の下で路面が欠けた所に帯を足す（roadfix）
- この後: busall.sh → nav_road.py → gen_ground_clamp.cjs → 停留所（tools/pipeline/bus_gtfs/stopfit.js の順、stoproad.js・stopveg.js まで）→ 徒歩ナビの bs・sp・ln

## v383 の後の仕上げ（final42.sh の後に、この順）
1. rn/joinshort.py: 交差点の中の短い車線をまとめて 1 本の線にする（まとめた車線は `na:1` で残し、番号は変えない）。まとめた線の `k`（l・r・s）は、元の線から付け直す
2. rn/dub.py → rn/wapply.py: きつい曲がりを、円弧と直線で引き直す（停止線を下げる量は stop.json へ）→ rn/stopmove.py・rn/zebstop.py: 描いた停止線を合わせる
3. rn/lsm.py（ふらつきをならす）、rn/yfix.py（立体交差の下の路面を平らに・床版を薄く）、rn/opengap.py（途中で切れていた大通りをつなぐ）、rn/apart.py（重なって並ぶ車線を離す）
4. rn/unsw.py → rn/wapply.py → rn/revsw.py: 曲がる前に反対側へふくらむ線を直す。rn/hairna.py: 曲がれない折り返しを、街の車だけ通さない
5. rn/relines.py・rn/relines2.py: 車線を動かした所の白線を引き直す。rn/ext2.py: 街の端の手前で切れていた大通りを、道の絵の端まで延ばす（車線が 6 本増える）
6. rn/fillgap.py → rn/rexp.py（見て待つ組 `x`・大型の `bs` を今の線から計算し直す）→ rn/tight.py → rn/marksnap.py（路面の下に隠れた白線・浮いた白線を、路面の上へ）
7. rn/fix503.py・rn/recip.py（3 回）: 交差点の中で、行く線と帰る線が交わる所を離す
8. **画面に出る形で合わせる。** 路面は読み込む時に持ち上げ・車線へ合わせ・橋・ならしが入るので、geo_road のままの高さで数えると間違う
   - 試験台（tools/pipeline/bus_gtfs のハーネスと同じ、本体を画面なしで動かす物）で rn/dump.js（路面・白線）と rn/bk.js（橋の床版）を動かし、rn/shown.py で npz にする
   - rn/edge.js → rn/splitroad.py（5 回）: なめらかな面から離れる大きな路面の三角形を割る。clear.json・bridges.json の番号も直す
   - rn/settle.py: 車線の高さを、見える路面の段へ。rn/innerna.py: 高架の坂の中を通る側道の内側の車線を使わない形に。rn/br156.py: 途中で終わっていた下り坂の橋を地面まで
   - rn/gapfill2.py・rn/gapmark.py: 路面の無い所へ帯を足す。rn/marklift.py・rn/marksnap2.py（2 回）: 白線を見える路面の上へ
   - rn/lanelv.py: 走行格子の高さの表（lanecut.json の lo・up。app.js の Car.laneCut が読む）
   - 数える道具: rn/nosurf.py（路面の無い所・高さのずれ）、rn/markshown.py（隠れた・浮いた白線）
   - 最後に rn/rexp.py・rn/tight.py をもう一度
   - rn/slit.py（slit.c）: 車線の下の、路面と路面の細いすき間（0.2〜15m）を 0.2m ごとに探して帯を足す
9. rn/pinch.py（2 回）: 行きと帰りの線が、途中で 1.5m より近づく所を離す → rn/bldgconn.py DATA 元のDATA fix: 交差点の線を建物の外へ → rn/rexp.py（元の `x` も合わせる）
   - rn/endback.py: 信号の無い角で待つ車が、通る車の線をふさぐ車線の終わりを手前へ → rn/uturnna.py: 交差点の中でぐるりと回って戻る線を、街の車だけ通さない
   - rn/straight.py（前の版より曲がった直進の線を戻す）→ rn/bestshape.py（KIND=s と lr。路面・歩道・建物・対向の線・高さ・まっすぐさを全部くらべて、1 本ずつ形を選ぶ。線を動かした後は必ず通す）→ RF=1 rn/slit.py
   - rn/zig.py（左右交互に小さく折れる交差点の線を、両端を保ってなめらかにする。最後に通す）
   - rn/floatfix.py（BASE=帯を足す前の画面の形）: 車線より高く浮いた白線を車線の高さへ下ろし、浮いた帯を外す → rn/marksnap2.py。gapmark.py は浮いた白線の下にも帯を足してしまうので、先にこれを通す
   - rn/dedup.py: 同じ場所に 2 回描かれた白線の三角形を 1 枚にする → rn/quadsnap.py（画面に出る形）: 白線の四角（三角形 2 枚）を 1 組として路面の高さへそろえる。marksnap2 は 1 枚ずつ動かすので、2 枚の高さが違って 2 本に見える所ができる。その後に必ず通す
   - rn/cfix.py: 寄せの表 data/conform.bin を、今の車線の高さへ合わせる（車線を直した後は必ず。古いままだと、白線だけが昔の高さへ引っ張られる）→ rn/rawsnap.py: その升の白線を生の路面の高さへ置き直す → もう一度書き出して rn/quadsnap.py
   - rn/latslit.py: 車線の幅の中で、両わきに車道があるのに空いている所へ帯を足す（slit.py は車線の中央だけを見る）→ 書き出し直して rn/dropstrip.py: 路面より上に出た帯を外す。rn/scramble.py: 県庁通りのスクランブル交差点の停止線と、縞（data/markadd.json）の高さ
   - rn/vsnap.py: 白線の角に段がある所を、路面の高さへ角ごとにそろえる（三角形ごとに平らに動かすと、坂で線が階段のように見える）。白線の高さを直した後、最後に必ず通す
10. 画面で見つかった細かい所（v409。どれも書き出した「画面に出る形」SHOWN.npz を使う）
   - rn/crackfill.py（crack.c）: 車線の幅の中の幅 50cm までの細いすき間（下の地面が低く、黒い筋に見える所）を、すき間の形の四角でふさぐ（roadfix.json の kq）。車線・路面を直した後は、kq を消してから書き出し、作り直す
   - rn/bridgelow.py: 橋の床版の下敷きが路面の上に出ない高さ（bridges.json の u）。rn/bridgeopen.py: 車線が縁石を突き抜ける所の縁石をやめる（ol / or）
   - rn/scramble2.py: スクランブル交差点の縞（斜めの 2 本を 1 つの形にし、縞を 1 つの向きにそろえる。歩道の上には描かない）。rn/offwalk.py: 歩道に乗った白線を消す

- `rn/deckside.py LIFT.json SHOWN.npz fix`: lift.json の床版（車線に沿って敷いた板）の側面と端が、路面の中に薄茶色の線や板として見えていた。となりの路面と高さが合う所は描かず（s=1）、少し低い所は舗装の坂でつなぎ（s=2+cm）、下に同じ高さの路面がある区間は板ごと描かない（x）。床版か路面の高さを変えたら、もう一度走らせる
- `rn/wallaudit.py ND SHOWN.npz`: 車線の中に見える縦の面（縁の壁、床版、橋）を数える。縁の壁は、両側が同じ高さの車道なら舗装の色にする（app.js の EdgeWall）
11. 白線の無い大通りと、残った段（v413。SHOWN.npz を使う）
   - `rn/nomark.py ND SHOWN.npz`: 大通りの車線で、前後 10m の左右どちらにも白線が無い所を数える → `rn/cenline.py ND SHOWN.npz fix`: 行きと帰りの間に中央線、車線の左に外側線を引く（路面の上だけ）
   - `rn/crackfill.py … add`: 今の kq を残したまま、段のある所を細かく分けてふさぐ
   - `rn/soft.py`（part=k/n で分けて走る）→ `rn/softapply.py`: きつい曲がりを、横に 1.4m までの範囲でならす（路面と、ほかの線との近さを見る）
   - `rn/sunk.py`（数える）→ `rn/unsink.py ND SHOWN.npz fix`: 路面の穴へ落ちた車線を隣の高さへ戻し、板（kq）を敷く → `rn/resink.py 上げる前 ND SHOWN.npz fix`: 本物の路面が一段低いだけの所は元へ戻し、本物の路面の上に浮く板を外す
   - `rn/marksnap2.py` → `rn/offhid.py 足す前 ND SHOWN.npz fix`（足した線のうち島などの下に隠れる物を消す）→ 書き出し直して `rn/marksback.py 直す前 ND SHOWN.npz fix`（かえって隠れた三角形だけ元の高さへ）
   - `rn/fill53.py`: 国道53号の橋の上り口の、路面と歩道の間のすき間
   - `rn/busshift.py 前の車線 今の車線 REPO fix`: 車線を少しだけ動かした時、バスの通り道を同じだけ動かす（停留所・時刻表の表は作り直さない）
   - `rn/stepback.py 公開中 ND SHOWN.npz fix`: 高さを直して急な段ができた線を元の高さへ戻し、白線を隠す板・車線より高い板を外し、同じ向きの車線の間の実線を破線にする → 書き出し直して `rn/lost.py 前.npz 新.npz`（前に見えていて隠れた白線）→ `rn/platelost.py 公開中 ND fix`
   - `rn/xzback.py 公開中 ND`: 白線の書き込みをくり返してずれた横の位置（数 mm ずつ）を、元の位置へ戻す。最後に通す
   - `rn/cenfix.py 公開中 ND 公開中の画面.npz SHOWN.npz fix`: 足した線のうち、中央の細い帯のまん中・車線のまん中・浮く物・切れ端を消し、画面から消えた前の線の高さを戻す。`rn/closeback.py 公開中 ND fix`: ならした曲がりのうち、向かいの線へ近づいた物を元へ戻す
   - **rn/rexp.py fix は、前の版の `x`（見て待つ組）を落とす。** 使ったら、公開中の `x` と合わせる（v413 で 68 組が抜けかけた）
   - `rn/mouthfix.py 公開中 ND x,z … fix`: 足した線のうち、わき道の口や交差点の通り道を横切る物を消す（x,z は形を戻す曲がりの場所）
12. 段の角、橋の上の片寄り、車体から決める待つ所（v416。SHOWN.npz を使う）
   - `rn/sidegap.py ND SHOWN.npz GROUND fix`: 車道の舗装と歩道の間の、下が低い細長い穴を舗装の板（kq）でふさぐ（穴の縁の壁が、道へ出た段の角に見えていた）。書き出し直して、もう一度 → `rn/platefloat.py 足す前のND ND SHOWN.npz fix`: 両わきの高さと合わず、路面の上に浮く板を外す
   - `rn/sideroom.py`（同じ引数。左右の余りを数える）→ `rn/center.py ND SHOWN.npz GROUND fix`: 橋の上で片側へ寄った車線と白線を真ん中へ。先に最後の引数を island にして走らせると、島・歩道に近づきすぎる所を覚えて、次の fix で寄せない。動かし始めは、制限速度で横の加速度 1.2m/s² までのなめらかさ。`rn/treebridge.py`: 橋の床に立つ木を消す・地面へ下ろす
   - `rn/soft2.py` → `rn/trim.py` → `rn/trim2.py`: 残ったきつい曲がり（車線の端を詰めて、曲がり始めを早くする）。`rn/spread.py`: 同じ 2 本の道の間の、行きと帰りの線を離す。`rn/nearopp.py` で数える → `rn/spreadback.py 離す前のND ND fix`（直進のふくらみは 0.25m まで。口が離れた相手だけの線・3m 未満の線は戻す）。`rn/newrival.py`: 新しく交わる組を数える → `rn/wavefix.py 公開中のND 離す前のND ND fix`: 波打つ線をなめらかな山にし、新しく近づいた組を戻す（最後に `公開中 公開中 ND th=30 fix` でもう一度）
   - 端が動いた線は、公開中の形を端のずれだけ引っぱると、曲がりごと内側へずれて歩道や舗装の外を通る。`rn/trackpath.py`（車線の残り + 元の線 + 車線の頭）で元の道すじを作る。`rn/trimfix.py`・`rn/backlane.py`・`rn/wavefix.py`・`rn/connback.py`（番号を指して戻す）がこれを使う
   - 曲がりをゆるくするために詰めた短い車線（25m 未満）は `rn/backlane.py 公開中のND ND "short 25" fix` で戻す。車が入りきらず、朝の列が長くなっていた。線を動かした後は wz を必ず作り直す
   - `audit.py` を前の版と両方にかけ、`wz/audiff.py`（増えた物）→ `wz/backconn.py ND 前の段階のND`（悪くなった線を前の形へ戻す）
   - `rn/nosig.py ND fix`: 信号のある大きい交差点の中の短い車線に、交わる流れが青の間だけ止まる決まり（`isg.pm` = 進んでよい現示）を付ける。灯器は無い。信号を見ずに入り、右折待ちの車と互いに待ち合って動けなくなっていた。**全部に付けると悪くなる交差点もある**ので、付ける前と後で走らせ、良くなった 139・216・575 番だけに残した
   - scene.json の信号 469 番（(6378,-1662)）の青の始まり off を 80 → 40 にした。となりの交差点の列が消える。87 番（(1751,910)）は 60 → 76（横道が青の間、90m 先の赤で先が詰まり、入れなかった。10 通りを 3〜8 回ずつ走らせて選んだ）
   - `wz/wzall.sh app.js ND 名前` → `wz/wzput.py ND 書き出しの頭`: 車体の大きさから、線どうしの「当たりうる所」を求めて traffic.json の `wz` に入れる（**車線を動かした後は必ず、`wz` を消してから作り直す**）。もう一度走らせて、当たりうる組が 0 なのを確かめる
   - `rn/busshift.py`: 時刻表バスの道、停止線と停留所の道のり、回送の道も合わせて動かす → `bus_gtfs/sigfill.mjs` → `data/bus_exit.json` の traffic を `bus_tt.json` と同じにする。`bus/buschk.py` で調べる
13. 川沿いの護岸、橋の縁、街灯、残った曲がり（v424。SHOWN.npz を使う）
   - `rn/platefix.py ND SHOWN.npz OUT fix`: 舗装の板（kq）の、8cm を超えてめくれた縁に坂の板を足し、歩道や何も無い所へ出た板を外す
   - 護岸: `rn/quayline.py`（川と道の境の線を探す）→ `rn/quay.py`（quay.c。斜面の線を `data/quay.json` の l へ）→ `rn/walkgap.py`（街全体の、途切れた歩道をつなぐ板を p へ）→ **`rn/quaysplit.py 寄せる前のND 公開中.npz quay.json 出力.json quay_ground.json 2840,-4048,-4692`（並んだ道・河川敷の道を川と間違えた線を外す。飛ばすと、となりの道を切り取り、車線の上に斜面が出る）** → `rn/quayclip.py ND ND fix`（道のぎざぎざの縁を線へ寄せる。2 回かけない。やり直す時は `rn/quayrestore.py 寄せる前のND ND` で点を戻してから）→ `rn/quaypoke.py`（斜面を突き抜ける地面の点を下げる表 `data/quay_ground.json`）→ `rn/quaytrees.py data fix`。描くのは app.js の QuayKit、地面を下げるのは `tools/work/gen_ground_clamp.cjs`（**表・橋・道を変えたら必ず作り直す**）
   - `rn/roadobj.py ND frn.bin data fix`（frn.bin は試験台で frn.js を動かして作る）: 車線の上に立つ小物と木を外す。街灯は app.js の buildLamps が、車線の中心から 2.05m 以上、橋では縁石の上に置く
   - 曲がり: `rn/arcfit.py` → `rn/trim.py` → `rn/hybfit.py`（hyb.c。舗装の中で車が本当に曲がれる道を探す）→ `rn/oppfit.py`（行きと帰りの線を離す）→ `rn/unwave.py`（波をならす）→ `rn/wavefix.py`・`rn/newrival.py` で確かめる
   - `rn/center.py ND SHOWN.npz GROUND island` を「0」が出るまでくり返してから `fix`（近づきすぎる点は、並べ替える前の番号で覚える）
   - 橋の縁: `rn/bridgeopen.py ND 材質.npz fix`（車体が欄干の土台に当たる所を広げるか、縁をやめる）→ `rn/deckkerb.py ND fix`（橋の歩道の縁石）→ `rn/deckthin.py ND fix`（すぐ下を車が通る所の床版を薄くする印 `th`）→ `rn/deckwalk.py ND SHOWN.npz GROUND fix`（橋の横に浮く歩道の切れ端）→ `rn/lanehole.py ND SHOWN.npz 材質の表 fix`（車の走る帯に歩道や床が見えている所。材質の表は bk.js が書く bk_tag.bin）
   - 向かい合って近すぎる線: `rn/xnear.py ND fix`（交わる組 `x` に、幅が足りずにすれ違えない組を足す。片方が待つ）
   - `rn/rexp.py ND fix` は、v424 から前の版の `x` を残して、新しく交わる組だけを足す
   - **rexp.py が車線（曲がる線でない方）を含む組を足した時は、入れずに、線の方を `rn/areaback.py 前のND ND x,z 半径 fix` で前の形へ戻す**。(125074, 17752) を足しただけで、500m 離れた交差点まで列がのび、10 回に 2 回動けなくなった。`bs`（大型が曲がれない印）は、形の変わっていない線では前の版の値を残す
   - `wz/wzput.py` は、v424 から今ある `wz` に足す（最初の 1 回の前に `wz` を空にする）
   - `rn/busdetour.py`: バスの道が車線から離れて戻る所を数える。車線の上へ載せ直す表も作れるが、部品のつなぎ目がずれる所が出たので、v424 では使っていない
14. 大通りの段と急な坂、小さな穴（v433。SHOWN.npz を使う。順番どおりに）
   - `rn/steps.py ND SHOWN.npz OUT.json`: 大通りの車線に沿って、見える路面の段を数える。`rn/laneface.py ND SHOWN.npz OUT.npz`: 車線と路面の高さの差・上にかぶる面。`rn/newover.py`: 前の版に無かった板が車線の上に出た所。`rn/railover.py`: 線路の上に出た面
   - `rn/ease2.py ND OUT.npz .09 .18 "" area.json`: 勾配の上限の中で、車線の高さを動かす量が小さくなるように解く。悪い所の無い大通りはほとんど動かさず、上下の道のすき間をせまくしない。area.json は、並んだ車線をまとめて同じ坂にする所（首部大橋）
   - `rn/heave.py ND EASE SHOWN 元のdata` → `rn/areadeck.py` → `rn/splitheave.py` + `rn/splitroad.py`（7 回）: 同じ動きを、路面（conform.bin）、なめらかな面（road_dem.bin）、走行格子（lanecut.json の dh・uh）、橋、床版、埋め物、護岸へ入れ、動く所の大きな三角形を割る
   - `rn/decktrim.py ND fix`（となりの低い道の上へ張り出す床版をつめる）→ 書き出し → `rn/shard.py ND NEWOVER.json 前のSHOWN fix`（割った三角形の途中の頂点が、寄せの範囲から外れて浮く物を戻す。割った後に必ず通す）
   - `rn/fit.py ND LANEFACE SHOWN LANEFACE` → `rn/fitveto.py` → `rn/splitfit.py` + `rn/splitroad.py`（6 回）: 残ったずれだけを、1m 格子の面（road_dem.bin の刻み 1 の層。app.js の GroundDrape.fitAt と Car.hAt が読む）で合わせる。**合っている路面を引っぱらないこと**（引っぱると、傾いた三角形が切れ端として消され、歩道と車道に穴が開く）
   - `rn/quayfill.py`・`rn/holes.py`・`rn/lanepatch.py`（穴と、路面の無い車線の下へ板。上下に車線がある所には置かない）→ `rn/fitkq.py` → `rn/quayfloat.py`（浮いた歩道の板を下げる）→ `rn/platemark.py`（白線にかぶる板を引っこめる）→ `rn/deckthin2.py 前のND ND jr.json fix`（すき間がせまくなった床版を薄くする）→ `rn/bridgelow.py`・`rn/deckside.py`
   - data へ入れて `gen_ground_clamp.cjs` → `rn/groundover.py ND data clamp.json fix`（車線より上に出た地面を下げる）→ もう一度 `gen_ground_clamp.cjs`
   - 白線を `rn/quadsnap.py`・`rn/vsnap.py` に通すと、1m の面を足した所で白線が沈む。この後には使わない
   - 数を前の版と比べる時は、走行は同じ条件を何通りも走らせた合計だけを使う（1 通りだけだと、まれな詰まりで大きくゆれる）
   - 1m の面の縁: `CUT=… CUTX=… rn/fitgrow.py ND SHOWN(面なし) LANEFACE(面なし) LANEFACE(試し)` で、縁を 5m 外までなだらかにつなぐ。車線と関わりの無い節と、`rn/fitback.py` が選んだ所（面のせいで穴や裂けができ、車線の直りが小さい所）は外す
   - `rn/confedge.py ND BASE=割る前のdata fix`: 割ってできた頂点だけに段を足す（もとの頂点へ足すと大きな三角形が折れて消える）
   - 数え方: `rn/openedge.py NEW OLD`（穴・裂け・段の縁の長さを前の版とくらべる。これが悪くなったら公開しない）、`rn/tearsee.py`（見える裂け）
   - 切れ端: `rn/unstand.py`（前の版に無く、車線の上や横に立つ舗装・歩道を消す）→ `rn/unstandback.py`（消し過ぎを戻す。この後に unstand を通さない）→ `rn/laneface.py` → `rn/lanepatch.py`。荒れた短い区間は `rn/lanelay.py`、寄せの表のくぼみは `rn/confflat.py`
15. 白線の細る所・二重の線、きつい曲がり、大通りの穴（v436）
   - `rn/markwidth.py ND`: 幅 15cm の線が細くとがる所、横に切れ端が付く所を、4m の升ごとに数える。`rn/markdir.py ND`: 線の向きと車線の向きのずれ、車線の真ん中に乗った線（上から見た形だけなので、上下に道が重なる所は、高さを見て除く）
   - `rn/ribbon.py ND fix`（NS=60 と 160。3 回）: 乱れた線を、1 本の帯として引き直す。矢印・もとから二重の線・20cm の線は変えない。1 か所ごとに、前より良くなった時だけ入れる → `rn/ribback.py 前のND ND fix`（引き直しで消えた線を戻す）→ 最後に `rn/ribback3.py 前のND ND fix KEEP=x0,z0,x1,z1`（高さも見て戻す。道が上下に重なる所で正しい線が消えるので、必ず通す。KEEP は描き直した範囲）→ `rn/relines3.py`（側道の線を車線の間へ描き直す。場所は決め打ち）
   - その後に必ず `LH=1.2 rn/ribback3.py 前のND ND fix` → `rn/linegap.py 前のND ND fix`（前の線に沿って 40cm おきに、高さも見て、とぎれを戻す）。KEEP の範囲は、描き直した所。v436 の 1 回目の確認で、道が上下に重なる所の実線が破線のようになっていたのを、これで直した
   - 書き出した後に `rn/markkeep.py 前のND ND 前のSHOWN SHOWN fix 見込み.npz KEEP=…`: 前の版で見えていた線が、画面で見えない（消えた・路面の下）、または浮く所を、前の線に戻す。見込み.npz を SHOWN にして、減らなくなるまでくり返す。引き直した線は、寄せの表に頂点が無いと高さがずれるので、必ず通す。最後に `rn/marklevel.py ND SHOWN 前のSHOWN fix`（同じ三角形なのに、画面に出る高さだけが変わった線を合わせる）
   - `rn/strip.py ND 車線a 車線b xa,za xb,zb fix`: 高さの違うとなりの車線の間を、坂の板でつなぐ（となりの車線に広い板をかぶせない）。本線にかぶった板は `rn/boardclip.py` で外す。白線は書き直すたびに数 mm ずつ下がるので、最後の marklevel.py を忘れない
   - `LIM=0.26 RG=x0,z0,x1,z1 rn/markup.py ND SHOWN fix`（板の下に沈んだ線を持ち上げる）、`rn/newchip.py ND SHOWN 前のSHOWN x0,z0,x1,z1 fix`（前の版に無い高さに浮く切れ端を消す）、`rn/midline.py ND 車線a 車線b x0 x1`（向かい合う車線の真ん中の破線を、車線の高さで引き直す）
   - `rn/turnoff.py ND fix`: 小さい車でも曲がれない急な曲がりを、ほかの行き方がある時だけ、街の車が使わない線（`na`）にする。着ける車線の数が変わらない事を確かめる
   - `rn/resplit.py`: 青の長さの配分を、流れの量から出し直して比べる（v436 では、良くなる所が無かったので使っていない）
   - `rn/easeman.py`: 上下の車線がつながる交差点の高さを、手で決めた高さへそろえる（rn/heave.py へ渡す EASE を作る）。heave.py は、前に動かした走行格子の分（lanecut.json の dh・uh）に足す。**data/ は、必ず main のままの物を渡す**
   - `rn/roadhole.py ND SHOWN OUT.json 3 cells`（大通りの幅の中の穴）→ `rn/holefill.py ND OUT.json fix`（下に車線がある所には置かない）→ `rn/airchip.py ND SHOWN x,z,r fix`（決めた円の中で、車線の上に浮く切れ端を消す）。書き出して `rn/openedge.py` で前の版と比べ、道の縁が増えた升の板は `rn/holeback.py 埋める前のND ND OUT.json fix` で外す。荒れた交差点の本線には `rn/lanelay.py`
   - `rn/deckon.py ND NPZ`: 大通りの車線の上で、いちばん上の面が舗装でない所を数える。橋の床は上がアスファルトなので、先に `rn/tagm.py` で材質を分けた NPZ を使う
16. 破れた路面の張り直し、小さな水の面、白線の細い所の残り（v445）
   - `BW=1.2 rn/torn.py ND SHOWN TAG OUT.npz` → `rn/torn2.py OUT.npz`: 車線の帯の中で、面が無い穴、となりと 6cm より大きくずれる段、舗装でないかけらを数える。**この数だけで直す所を決めないこと**（橋の上や道の縁を拾いすぎる）
   - `rn/repave.py ND SHOWN TAG TORN OUTDIR`（本体は repave_body.py）: 破れた 12m 升のまわりを、車線の高さに合わせた 1 枚のなめらかな面にする → `rn/repaveput.py`: 面を road_dem.bin の刻み 1 の層へ入れ、車線・走行格子・白線の高さも合わせる → 書き出し → `SWEEP=OUTDIR/repave.npz OLD=前のSHOWN rn/repave.py`（はみ出した板を消し、前に面があった所の穴だけを `data/roadpave.bin` の升でふさぐ。rn/pave.py が読み書き、app.js の RoadFix.pave が描く。`?nopave=1` で無し）→ `rn/repaveput.py … sweep`
   - **`rn/repavejudge.py 前TAG 後TAG REPAVE 前torn 後torn skip.json`: かたまりごとに、破れの減りと、消えた白線・欠けた面・歩道や中央の帯が舗装に変わった広さをくらべ、損になるかたまりを出す。`SKIP=skip.json` で最初からやり直す**（多くは橋の上）。続けて `rn/spikejudge.py 前TAG 後TAG REPAVE OUT.json`（新しくできたとがり・段・抜けを 0.5m おきに探す）で、かけらが出るかたまりも skip.json に足す（v445 では 307 のうち 130 をやめた）。`rn/lossmap.py` は欠けた所の一覧
   - `rn/patchfill.py ND 前SHOWN 前TAG SHOWN TAG REPAVE torn17 torn06 fix`: 車線の真ん中（±0.6m）に面が無い所と、前より欠けた所をふさぐ。±1.2m の穴を種にすると、まっすぐな道の縁がぎざぎざになる
   - `rn/strandfix.py ND fix`: 細くとがる線を 1 本ずつ両側のきれいな所か端までたどり、幅 15cm の帯に置きかえる（1 回だけ。くり返しても減らない）→ `rn/markkeep.py` で消えた線を戻す
   - 小さな水の面: `rn/puddle.py`・`rn/puddleseen.py`（描く地面と水面をくらべる）→ `rn/puddlefill.py data pud3.npz 60 fix [LOW=low.npz]`（道に切られて残った 60m2 未満の水を、まわりの地面の高さで埋める）→ `rn/puddlepoke.py 前SHOWN 前g 後g low.npz`（前は見えていた舗装が埋めた地面の下になる分）→ もう一度、main の geo_ground・geo_drive から puddlefill → `gen_ground_clamp.cjs` → `rn/hump.py 前のND ND`（車の乗る高さ `Car.hAt` と車線の差を街全体でくらべる。必ず通す）
   - `rn/riser.py ND REPAVE fix`: 向かい合う車線の高さが違う所で、面と面の間にたての板を立てる
   - `rn/sunkjudge.py 前TAG 後TAG REPAVE 前g 後g OUT.json`: 張り直した面の縁が地面より低くなり、縁がのこぎりの歯に見える所を数える。OUT.npz を puddlefill の `LOW2=` に渡すと、まわりの地面を路面の 5cm 下まで下げる（v445 では 45cm まで）。`EXC=x,z,r` の円の中の水は埋めない
   - 水たまりの 2 回目: `rn/puddle2.py`（見える水を 14m 以内でまとめ、300m2 未満・長さ 40m 未満の組も選ぶ）→ `puddlefill.py … DRY LOW=…`（舗装を隠さない事を先にする）と `puddlepoke.py` を、隠れる所が無くなるまで繰り返す（下げる量を足していく）→ `rn/sliver.py`（水を消した升のとなりに残る幅 20〜30cm の筋を消す）。1m 升の点で数えると筋を見落とす。本物の画面で見つけた
   - 高さの違う 2 本の道の継ぎ目: `rn/seamwall.py ND SHOWN TAG seams.json OUT.npz` → `repaveput.py … sweep` → `rn/wallg.py data OUT.json g.json g.g fix`（地面と走行格子）。(2420,918)〜(2487,976) に使った。帯は横断歩道に触れない幅にする（線は 1m の層の高さに乗るので、足した面の下に隠れる）
   - 最後に `rn/markkeep.py` をもう一度通し、組み立て → 書き出し → 点検（repavejudge・spikejudge・sunkjudge・hump・markkeep・openedge）
