# Windows 版の作り方と公開のしかた（開発する人向け）

## しくみ

ゲームの本体（`okaden.js`・`data/` など）はブラウザ版と同じ物を使います。`desktop/` には、窓・保存・安全・更新の部分だけがあります。

```
tools/app/*.js ─ mkx.sh ─→ okaden.js・index.html・play.html ─→ ブラウザ版（main に入ると公開）
                                      │
                      desktop/scripts/gen.js（Windows 版の部品を足す）
                                      │
                      desktop/scripts/dist.js（Electron と固める）─→ インストーラー・ZIP
```

## 新しい版を出す

1. ゲームを直して `bash tools/work/mkx.sh` で組み立てる
2. `desktop/package.json` の `version` を上げる（`desktop` で `npm version 1.1.0 --no-git-tag-version`）
3. `docs/CHANGES_WINDOWS.md` に、その版の「変わった所」を書く
4. main に入れる

あとは GitHub Actions（`.github/workflows/windows.yml`）が、次を順に行います。どこかで失敗すると、公開されません。

1. コードの検証（組み立てた物が元と合うか・書き方・セーブの試験）
2. Windows 版の作成（x64・ARM64 のインストーラーと、x64 の ZIP）
3. 動作の試験（インストール → 起動 → 設定 → セーブ → 再起動 → 上書き → 削除、ZIP の展開と移動、8 つの遊び方それぞれで街を開いて操作、3D モデルの差し替え）
4. GitHub Releases への登録
5. ダウンロードのリンク（`data/windows/latest.json`）の更新。ブラウザ版のメニューと `data/windows/` のページに反映

`version` を上げずに main に入れた時は、3 までの検証だけを行います。

## 手元で動かす

Node.js 24 以上が必要です。

```powershell
cd desktop
npm ci
npm start            # 開発中の物を開く
npm test             # アプリを開かない試験
npm run test:app     # アプリを開く試験（1 分ほど）
npm run test:play    # 全部の乗り物で街を開く試験（20 分ほど）
npm run dist         # 配布ファイルを desktop/dist に作る
```

## 安全のための決まり

- `contextIsolation`・`sandbox` は入れたまま、`nodeIntegration` は切ったままにする。動かない時も、ここは変えない
- ページから本体に頼めることは `desktop/src/preload.js` に並んだ物だけ。足す時は、`main.js` の側で値を確かめる
- 読めるのは `desktop/src/dirs.js` のフォルダーと、利用者の `models` だけ
- 外への通信は国土地理院のタイルだけ。足す時は `content.js`（CSP）と `guard.js` の両方
- Electron は、決まった版を使う（`desktop/package.json`）。安全の直しが出たら上げる

## itch.io で配る

準備ができています。使う時だけ、次を行います（無料）。

1. itch.io でゲームのページを作り、種類を「Downloadable」にする
2. itch.io の「API keys」でキーを作り、GitHub の Settings → Secrets and variables → Actions で、Secrets に `BUTLER_API_KEY`、Variables に `ITCH_TARGET`（例: `アカウント名/okayama-sim`）として入れる
3. Actions → 「Windows 版」→「Run workflow」で「itch.io にも送る」に印を付けて動かす

## 電子署名

無料で配るため、付けていません。そのため、利用者には Windows の警告が出ます（案内は [WINDOWS.md](WINDOWS.md)）。
証明書を用意した時は、`CSC_LINK`・`CSC_KEY_PASSWORD` を Actions の Secrets に入れて渡すと、electron-builder が署名します。

## 権利

配布物に入れる物は、配ってよい条件を確かめた物だけにします。出典の一覧（アプリの「出典・ライセンスを見る」）は、README と `index.html` の出典から作られ、「確認中」が残っていると作成が止まります。
