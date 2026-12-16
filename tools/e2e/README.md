# 画面を自動で動かすテスト（E2E）

追加の部品は要らない（Node 22 以上と、Edge か Chrome）。データは架空のものだけを使う。ブラウザは一時のプロフィールで動くので、ふだんの一時保存には触れない。

`tools/e2e` で実行する。`node smoke.mjs` のように、引数なしで `../../site` を調べる。

| 道具 | 調べること |
|---|---|
| `smoke.mjs` | 全画面・全タブを 0／1／40／170 人と記号入りのデータで開く |
| `crawl.mjs <site> buttons`／`inputs` | 全ボタンとダイアログ／全入力欄に想定外の値 |
| `abnormal.mjs` | 連打、日本語入力、戻る、壊れたデータ、保存と復元、日付の境目、大量データ |
| `consist.mjs` | 画面をまたぐ数字を手計算と照合 |
| `verify.mjs` | 2026-12-01 に直した不具合が戻っていないか |
| `print.mjs` → `python sheet.py <PDFの場所> <出力>` | 全部の印刷を PDF にして、一覧の画像にする |
| `visual.mjs` → `python montage.py "<画像>/pc-*.png" <出力> 0.4 1660` | PC・スマホ縦横の幅の崩れと画像 |

`print.mjs` と `visual.mjs` の出力先は、省くと一時フォルダの `shushoku-e2e`。`sheet.py` と `montage.py` には PyMuPDF と Pillow が要る。

## Linux（Chromium）で動かすとき

Edge がない環境では、ブラウザの場所を `E2E_BROWSER`、足す引数を `E2E_ARGS`（空白区切り）で渡す。root で動かす Chromium には `--no-sandbox` が要る。

```bash
export E2E_BROWSER=/path/to/chrome E2E_ARGS="--no-sandbox --disable-background-networking --disable-component-update"
```

## 合否を返すテスト（`tools/test/`）

`node tools/test/run.mjs [名前の一部]` で `tools/test/*.test.mjs` を順に流し、1つでも失敗すると終了コード 1。1つのファイルは `suite(名前, async ({ check }) => …)`（`t.mjs`）で書き、`check(見出し, ページで実行する JS, 期待する戻り値)` で比べる。
