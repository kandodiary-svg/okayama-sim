# Godot の試し（作り直しの前の速さくらべ）
今のブラウザ版の岡山駅前（徒歩の始まりの所）で、画面に映る形を GLB に書き出し、
同じ形を Godot（PC アプリ）と three.js（今と同じ描画の仕組み）で描いて 1 秒あたりのコマ数を比べる。
- trial/export: 書き出し（ヘッドレスの Chrome で今の版を開く）
- trial/godot: Godot 4 の測るアプリ（Windows ARM64 / x64）
- trial/web: 比べ用のページ（trial/godot-web ブランチに置き、Cloudflare の試しの URL で開く）
- .github/workflows/godot-trial.yml: このブランチへの push で全部作る
main と公開中のサイトには入れない。
