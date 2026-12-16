# Polare 就職選考

画面での名前は **Polare（ポラーレ）**。イタリア語の Stella Polare（北極星）から取った、進路の道しるべという意味です。リポジトリ名は `shushoku-senko2` のままです。

高校の就職選考（学校斡旋）の事務を、ひとつの画面にまとめたツールです。サーバーを使わず、Windows の Edge・Chrome だけで動きます。[shushoku-senko](https://github.com/mkt918/shushoku-senko) を引き継いで作り直している版です。

- 求人票の管理、校内順位（ポイント）、選考会議、職場見学、応募・受験、ハローワーク様式13、進路決定、年度末の資料までを扱います。
- **生徒のデータは外部に送りません。** 入力した内容は、管理者のパスワードで暗号化したデータファイル（JSON）と、使っているパソコンのブラウザにだけ残ります。
- 外部と通信するのは、管理者のアプリが、このリポジトリの Releases から新しい版のプログラムを取ってくるときだけです。外部のサービスやフォントは読み込みません。

## 使い方

1. [最新の公開版（Polare.zip）](https://github.com/mkt918/shushoku-senko2/releases/latest/download/Polare.zip) を落とし（過去の版は [Releases](https://github.com/mkt918/shushoku-senko2/releases)）、プロパティで［許可する］にチェックしてから展開します。
2. 展開したフォルダを SharePoint の同期フォルダの中に置き、`起動.bat` を開きます。スタートメニューとデスクトップに「Polare 就職選考」のアイコンができます。
3. ログイン画面で［はじめて使う］（または［管理者として、データファイルを開く］）を選び、管理者のパスワードを決めます。以後、入力した内容は自動で保存されます。

くわしくは zip の中の「はじめにお読みください.txt」、画面の「使い方」を見てください。何ができるかは [仕様書.md](仕様書.md)、データの流れは [データフロー図.md](データフロー図.md)、設計・引き継ぎは [設計書.md](設計書.md)、開発メモは [CLAUDE.md](CLAUDE.md)。

## このリポジトリに含まれないもの

**生徒・教員・企業担当者の情報と、学校を特定できる情報は含まれません。** 保存した JSON、旧 Excel/Word、CSV、PDF、配布 zip は `.gitignore` で上げないようにしています。

## 部品

SheetJS 0.20.3（Apache-2.0）、PptxGenJS 3.12.0（MIT）。どちらも `site/lib/` に同梱。配布用 zip は `python3 tools/build_zip.py`、テストは `node tools/test/run.mjs`。
