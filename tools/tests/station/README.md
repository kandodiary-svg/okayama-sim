# 駅の点検（v362）
画面なしで本体を動かし、全部の駅について「裏が透ける面」「食い込み」「歩いて外へ出られるか」を数える。

1. `bash tools/work/mkx.sh /tmp/site` で組み立て、`SITE=/tmp/site node --stack-size=4000 --max-old-space-size=6500 tools/tests/station/srv.js 7001` で待ち受ける（約 1 分、メモリ約 3GB）
2. `/a`（アプリの中）へ dump.js、expo.js を送って評価し、`__expo(["倉敷"])` で駅を書き出す（/tmp/station/dump）。鍵の一覧は expo.js の返り値。市内は `#`、新幹線は `*` が付く
3. `node tools/tests/station/audit.js 倉敷` … A = 部品と他の物の食い込み、B = 歩く空間に入る物、C = 目の高さから見て裏が抜けた面（％）
4. `/w`（徒歩の中）へ flood.js を送り、`__flood("倉敷")` … 他のホーム、駅前の広場、道路まで歩けるか
