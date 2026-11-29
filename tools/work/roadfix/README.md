# roadfix（v86）

車線（data/traffic.json）が通るのに路面（PLATEAU の道路の面）が欠けている所を探し、車線に沿った帯で埋めるデータ `data/roadfix.json` を作る。

1. `python3 gaps2.py` … 全部の車線を 1m おきに調べ、その高さ ±1.2m に路面（road / tunnel / stop / track 層と bridge 層の上向きの面）が無い点を `gaps2.json` に書く
2. `python3 mkfix.py` … 欠けが 40m 以下で前後に路面がある所を、前後の路面の高さに合わせた帯（中心線 x,y,z の列、幅 3.2m）にして `data/roadfix.json` に書く（駅前広場は Plaza が描くので除く）

画面側は `RoadFix`（帯を周りの路面の 3cm 下に描く）と `CutFix`（切土の法面が路面より上に出ている頂点を路面の 8cm 下へ下げる）。
