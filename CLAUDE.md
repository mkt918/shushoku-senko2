# Polare（就職選考統合サイト）　開発メモ（引き継ぎ用）

画面・アイコン・配布物での名前は **Polare**（2026-12-16 に KJ が決めた。イタリア語の Stella Polare＝北極星から）。ショートカットと配布フォルダは「Polare 就職選考」。リポジトリ名・ブラウザ内の保存の名前（`shushoku-senko2`）・保存ファイルの `app: 'shushoku-senko'` は変えない。

校内の就職選考（学校斡旋）業務を、1つのスタンドアロン HTML に統合するプロジェクト。
設計の全体像と、移行・引き継ぎの手順は [設計書.md](設計書.md)、最初の計画と決定事項は [00_設計プラン.md](00_設計プラン.md) を参照。

データの流れ（DFD）は [データフロー図.md](データフロー図.md)、何ができるかの一覧は [仕様書.md](仕様書.md)。処理 P0〜P12、データストア D1〜D6・ブラウザ内 B1〜B3・ファイル F1〜F4 の名前はここに合わせる。機能を足したら DFD と仕様書も直す。

## 絶対のルール

- **GitHub に上げてよいのは、プログラムと文書だけ**（2026-10-15 にユーザーが決めた。それまでは「上げない」だった）。**データは絶対に上げない**：生徒・教員・企業担当者の情報を含むもの（保存した JSON、旧 Excel/Word、CSV、PDF、`dist/` の zip、`.claude/summaries/`）。
  - `.gitignore` は**許可リスト方式**（書いたもの以外は、すべて無視する）。新しいファイルやフォルダを上げたいときは、そこに足す。
  - リポジトリ（`mkt918/shushoku-senko2`。2026-12-15 に `mkt918/shushoku-senko` を履歴ごと複製した）は**公開（public）**。**GitHub Pages の Web アプリを基本にする**（2026-12-21 に KJ が決めた。12-16 は「配信しない」だったが、「スタンドアロンは更新がめんどくさすぎる」ので Web アプリにした。アドレスは `https://mkt918.github.io/shushoku-senko2/`。zip 配布・自動更新は残してある。`.github/workflows/pages.yml` が `main` のたびに `site/` を載せる。載るのはプログラムだけでデータは入らない。事前に Settings → Pages → Source を「GitHub Actions」にする。Web で開いたとき（`Updater.web`）は自動更新をしない。Web の保存先（ブラウザ内の一時保存・フォルダの許可）はアドレスごとに別なので、ファイルから開き直す。SharePoint の公開データ `shared-data.js` は Web からは読めないので、閲覧の先生は従来どおり「Polare 閲覧.html」）。配布は **`main` へのマージ**で、`APP.version` の版の Release がまだなければ、GitHub Actions がタグ `v{版}`・zip・Release を自動で作る（`.github/workflows/release.yml`。2026-12-16 に KJ が「最新の公開版がダウンロードできればよい」と決めた。この作業環境からはタグを push できないため）。版を上げずにマージしても公開しない。常に最新の zip：`https://github.com/mkt918/shushoku-senko2/releases/latest/download/Polare.zip`。
  - **学校を特定できる情報（学校名・住所・電話・管内の市町・校長や担当者の名前・メールアドレス。**学科名と番号の範囲の既定、安定所の一覧（`OFFICE_CODES`）と県名の判定（`Derive.withPref`）は、このままでよい**：2026-11-21 にユーザーが決めた）は、コード・文書・例のどこにも書かない**。既定は空欄で、利用者が「設定」に入力する（保存した JSON に入る）。画面の入力例は `〇〇` や `000-0000` にする。コミットの作者のメールは GitHub の noreply アドレスを使う。
  - Releases の zip にも、自動更新が取ってくるファイルにも、**データは入っていない**（生徒のデータは各自のブラウザと、自分で保存する暗号化した JSON にしかない）。学校に新しい版を届けるときは、`APP.version` を上げて `python3 tools/make_files_json.py` を実行・コミットし、パッチノートにその版の節を書き、KJ の了解を得て `main` にマージする（マージ＝公開）。
  - 上げる前に、実名が混ざっていないかを確かめる（`dist` を作る `tools/build_zip.py` も、配布物には禁止ファイルが入らないことを確かめる）。
- **個人名を扱わない**：既存の Excel/Word には生徒・教員・企業担当者の実名が入っている。
  - 読むときは、構造（シート名・見出し・数式）と数値だけを出力する。氏名の列は print しない。
  - コード・コメント・ドキュメント・テストデータに実名を書かない。テストは「生徒1」「ダミー1株式会社」などのダミーを使う。
  - 校長名・進路指導主事名は `settings.school.principal / director`（空欄が既定）から差し込む。
- **生徒のデータは外部に送らない**（2026-12-16 に「ネットに接続しない」から変えた）。外部と通信してよいのは、管理者のアプリが GitHub から新しい版のプログラムを取ってくるとき（`js/update.js`、`api.github.com` と `raw.githubusercontent.com` への読み取りだけ）。外部の CDN やフォントは読み込まない。ライブラリは `site/lib/` に同梱する（SheetJS 0.20.3、PptxGenJS 3.12.0）。
- **学籍（1・2・3年の番号）はすべて4桁の数字**という前提。共通関数 `studentNo(v)`（4桁でなければ `''`）と `badStudentNo(v)`（取り込みで弾く理由）を使う（core.js）。`digits()` で直接取り出さない。クラスは `no3.charAt(1)`、学科は番号の範囲（`deptOf`）で決まる。
- **ES Modules を使わない**：`file://` で開くため、`<script src>` による通常スクリプトで読み込む。
- UI の変更後にスクリーンショットは撮らない（ユーザーの方針）。確認は `node --check` と、ブラウザのコンソールや JS 実行による軽い確認で行う。

## テスト（`tools/test/`・`tools/e2e/`）

- **合否を返すテスト**：`node tools/test/run.mjs [名前の一部]`（`*.test.mjs` はブラウザで、`*_test.py` は Python で）。ログイン・アカウント・自動保存・自動更新・起動.bat・配る一覧と zip を確かめる。機能を足したら、ここにテストを先に書く。
- Linux（このクラウドの環境）では `E2E_BROWSER=<Chromium の場所> E2E_ARGS="--no-sandbox --disable-background-networking --disable-component-update"` を付ける。
- テストの起動（`lib.mjs` の `boot`）は、テスト用のパスワード `e2e-test-pass` で暗号化した空のデータを一時保存に置き、本物のログイン画面を通る。その日の新しい版の確認は済んだ扱いにする（テスト中に GitHub へ通信しない）。


全画面・全ボタン・印刷・表示の崩れを、Edge のヘッドレスで確かめる道具（使い方は `tools/e2e/README.md`）。2026-12-01 の点検で作った。デバッグを頼まれたら、まずこれを流す（利用者が `/debug` 系で依頼したときは、画像も見て確かめる）。

点検で決まった作り（戻さないこと）：
- 入力中の日本語入力（`isComposing`）では、欄の値を書き換えない・Enter で確定しない。
- `normalizeData` は、生徒・応募に足りない項目を `blankStudent`／`blankApplication` で補う。
- 閲覧専用では `Store.newFile` を止める。画面を移ると、開いたダイアログは閉じる（入力中は確認）。
- フォルダ名に `#` があるとき、`起動.bat` は URL ではなくファイルの場所をブラウザに渡す。

## 起動と動作確認

- 利用者：`起動.bat`、または起動.bat が作るアイコン「Polare 就職選考」（スタートメニュー・デスクトップ）。
- 起動用：`起動.bat`（プロジェクト直下。ASCII のみ・CRLF で保存すること。Edge → Chrome → 既定ブラウザの順に `--app` で開き、続けて PowerShell でショートカットを作る（名前は文字コードから組み立てる。失敗しても起動は止めない）。`起動.bat test` で URL だけ表示して終了する）。リポジトリの中では LF で持つ（`.gitattributes`）ので、自動更新は CRLF に直して書く。
- 開発時の確認：プレビュー欄は `file://` のスクリプトを実行しない。`.claude/launch.json` の `site`（python http.server 8765）を `preview_start` で起動し、`javascript_tool` で動かして確かめる。
  - `window.print` は `window.print = () => {}` に差し替えてから試す。
  - 終わったら `localStorage.clear()` と `preview_stop` を行う。
- 構文チェック：`cd site && for f in js/*.js js/pages/*.js; do node --check "$f"; done`

## ファイル構成（site/）

| ファイル | 役割 |
|---|---|
| `index.html` | 画面の枠。スクリプトの読み込み順：lib → core → autosave → ui → excel → watch → backup → share → update → … → pages/planned → 各ページ → auth → app |
| `js/autosave.js` | `AutoSave`（ファイルへの自動保存。5秒・最長60秒、許可がなければ聞かずに上の帯で知らせる、書く前に `Store.fileStamp` で別の場所の変更を確かめる） |
| `js/auth.js` | `Auth`（ログイン。データを開けるかで管理者／閲覧を決める） |
| `js/boot.js` | `Boot`（起動アニメーション `#splash`。最低 0.9 秒見せ、そのあいだに IndexedDB・一時保存・公開データの読み込みを並べて済ませてから、`Auth.gate`。動きを減らす設定では待たない） |
| `viewer-bundle.js` | 閲覧用の1ファイルの HTML（`window.POLARE_VIEWER_HTML`）。`tools/make_viewer.py` が index.html の CSS と全 JS を入れて作る（生成物。コミットする）。`Share.writeViewerHtml` が公開先に「Polare 閲覧.html」として書く（版が変わったときだけ）。**js・css を直したら、`make_viewer.py` → `make_files_json.py` の順に実行する** |
| `js/update.js` | `Updater`（自動更新。`site/files.json` どおりに取ってきて照合し、プログラムのフォルダを入れ替える） |
| `css/app.css` | 画面と印刷のスタイル。色は `:root` の変数。印刷用のクラスは `.p-page .p-title .p-meta .p-table .p-note .p-shade` |
| `js/core.js` | ユーティリティ（`$ esc uid toHalf num digits reiwa nendoLabel todayISO`）、分類マスタ、`defaultSettings`、`blankData/normalizeData`、`Derive`（求人の派生値）、`Store`（保存）、`blankStudent/Students`、`Points`（校内選考ポイント）、`blankApplication/Apps/RESULTS` |
| `js/ui.js` | `Pages`（登録とナビ）、`UI`（route/refresh/toast/modal/confirm）、`Form`（フィールド定義から入力欄を生成・読み取り）、`sortRows`、`Print.open` |
| `js/excel.js` | `Excel`（読み込み・`download` による出力）、`ImportTypes`（grades/course/special/jobs）、`Importer.run()`（取り込みダイアログ） |
| `js/pages/*.js` | 1画面1ファイル。最後に `Pages.register({ id, no, group, title, render })` |
| `js/pages/planned.js` | 準備中の画面の仮登録（今は空）。同じ id で本物を登録すると置き換わる |
| `js/docs.js` | 帳票（`Docs`）と応募書類の送付カード（`SendDocs`）。index.html では excel.js の次に読み込む |
| `js/roster9.js` | ハローワーク提出の様式9 就職者名簿（`Roster9`） |

## データ（JSON 1ファイル＝1年度）

```
{ app:'shushoku-senko', schema:1, year:2026, settings, tasks:{taskId:true}, imports:[], jobs:[], students:[], applications:[] }
```

- **jobs**：`JOB_FIELDS`（jobs.js）のキー。`kind`（一般／指名／事前選考）、`receiptNo`（下4桁は `Derive.short`）、`jobNumber`（先頭5桁で受理安定所と管内・管外を判定）、`openings`（本校への求人数）、`workplace / workArea`（県内・県外）、`industryCode / occupationCode`、`dept / contact`（応募窓口）、`sendZip / sendAddress / sendDept / sendContact`（送付先の変更。`Derive.sendTo(job)` で最終の宛先が得られる）
- **students**：`blankStudent()` を参照。`no3`（3年番号の文字列）で照合する。対象者の判定は `Students.isJobSeeker(s)`（進路＝就職、かつ受験方法が「学校斡旋」または空欄）
- **applications**：`blankApplication()` を参照。
  - 1次＝`round:1`、第1〜第5希望は `pref`。確定したものは `confirmed:true`。
  - 2次以降は `round:n`（`pref:1`、`confirmed:true`）。
  - 今の応募先は `Apps.current(studentId)`、全員分は `Apps.currents()`。
  - 職場見学の項目（`visitCaller visitDate visitTime visitNote visitDone`）は「職場見学」画面で入力する。

### 変更するときの作法

1. データを書き換える
2. `Store.changed()` を呼ぶ（一時保存と「未保存」表示）
3. 必要なら `UI.refresh()`

データ形式を変えたら `normalizeData` に移行処理を足し、古い JSON も開けるようにする。

## 検証済みのこと（壊さないこと）

- **`Points.calc`**：01「R8元データ（就職）」の169人について、学習P・生活P・特活P・最終P がすべて一致した。
- **`Points.ranking`**：最終P → 生活P → 特活P（それぞれ高い順）→ 模試（小さい順）で並べる。すべて同じなら同順位。
- **`Derive.zone`**：既存の管内・管外列との食い違い25件は、すべて既存の手入力の誤りだった。
- **取り込み**：01「元データ」（評定・出欠）、01「260713進路希望」、02「00_求人票データ」を、そのまま読める。
  - 01「R8元データ（就職）」は値がポイントのため、特活としての取り込みを拒否する（意図どおり）。

## 実装済みの帳票・画面（Sonnet が追加）

- `js/docs.js`：`Docs`（依頼文・確認書・送付状・宛名ラベル・電話連絡分担表・座席表・出欠票・受験企業一覧）、`SendDocs`（応募・受験ページの送付カード）。帳票の本文はこのファイルの HTML。
- `js/pages/visits.js`：職場見学（電話連絡・日程／依頼文・確認書／宛名ラベル／事前指導）
- `js/pages/manual.js`：使い方（`DEFAULT_TASKS` と連動）
- `js/pages/second.js`：選考会議（2次）（メニュー7。不採用・辞退になった就職希望者を就職順位順に自動で並べ、2次以降の応募先・試験日・合否を続けて記録する。統計は生徒ごとに最新の応募先（`Apps.current`）で数えるので、1次と2次以降は自動で合算される）。**2次選考会議の資料**（A4 横。`SecondPage.printMeeting`、ユーザーの現行 PDF の列・幅に合わせた。会議で書き込む欄つき・内定した人の行は網掛け・末尾に「例」の行）。会議の確認リスト（選考会議・求職確認書・送付先住所確認Tel・郵送した旨Tel。「一覧表線引き」は 2026-10-29 に廃止）は、2次応募の表で押すたびに 空白→〇→済 と変わり、`student.second = { meet, form, addrTel, mailTel }` に入る（生徒ごと。3次に進んだときの自動リセットはしていない）。資料にも同じ印が出る。メニュー番号は 8報告 9進路決定 10年度末 11設定 12帳票の設定 13使い方
- 設定：宛名ラベル用紙（`settings.labels.visit / envelope`）、年度更新（`Settings.nextYear`）。
- **宛名ラベル**（2026-10-20 に、ユーザーの現行 PDF の寸法に合わせた）：職場見学（`visit`）は A4 12面（2列×6段・幅87.2mm・上25.8mm・左27.3mm。段の高さは PDF のとおり `rowH`＝39.2×3＋43.5×3）、レターパック用（`envelope`）は A4 4面（2列×2段・100.3×140.8mm・上7.6mm・左4.7mm）。以前の既定（A-one 31514／105×148.5mm）のまま使っていたデータは、`normalizeData` が新しい既定に置き換える。各行の位置は片の左上（職場見学は郵便番号の行）からの距離（mm）で書いてあり、住所・事業所名は枠の幅に収まるよう縮める（`Docs.fitSize`）。別の用紙なら設定で変える。**未確認**：PDF の段の高さが不揃い（39.2／43.5）なのは原本のとおり。実際のシールの寸法とずれるときは、設定の「段ごとの高さ」を直す。PDF の右にある小さな連番（54〜65）は何の番号か分からず、出していない。

- **Handy進路指導室の求人票CSV**：`ImportTypes.handy`（excel.js）。見出し名で列を見つける（`map`）。求人番号で照合（`jobMatch(it, true)`）、既存の求人は**空欄で上書きしない**（送付先・区分・メモを残す）。`Excel.readFile` が CSV の文字コード（UTF-8／BOM／UTF-16／Shift_JIS）を自動判別し、値を文字列のまま読む。PDF（説明資料）の14ページの項目名をもとにしており、**実物の CSV の見出しで未確認**。実物が手に入ったら `map` を合わせる。
- **取り込みフォルダ**：`js/watch.js`（`Watch`＝フォルダのハンドルを IndexedDB に保存・新しい CSV の検出、`WatchBar`＝求人票ページ上部の帯）。File System Access API（Edge / Chrome）。取り込み済みは `data.imports`（名前|サイズ|更新日時）に記録して二重取り込みを防ぐ。権限の確認（`requestPermission`）はボタン操作の中でしか呼べない。実際のフォルダ選択ダイアログは自動テストできないため、模擬ハンドル（`name / queryPermission / requestPermission / entries()`）で検証した。**注意**：開発中のプレビューはブラウザがスクリプトをキャッシュするので、変更後は `fetch(url, {cache:'reload'})` してから再読み込みする。
- **選考会議の「枠」**：（2026-10-15 追記：確定の入力はチェックボックス。確定がまだの人は第1希望を「押さえている」とみなし、下位の同じ求人も取り消し線にする。成績未入力で順位がない人も並び順で上下を決める）求人票1枚に対して1人が就職できる前提。`Jobs.capacity(job)`＝求人数（空欄・0 は 1）。`Selection.rowHtml` が、自分より**上位**（`jobRank` が小さい）で確定した人数 ≧ 枠 のとき `is-taken`（縞の背景＋取り消し線）、自分が確定していて同順位も含めて枠を超えるとき `is-over`（赤）にする。取り消し線でも選択は禁止しない。**会議資料の印刷の取り消し線は、上位で確定した人数が求人数に達したときだけ**（2026-10-20 にユーザーが指定。求人数5人なら5人確定してから。以前は1人でも確定すれば引いていた）。「何位 番号 氏名 指名済」は常に出す。画面の取り消し線（`is-taken`）はそのまま。希望者は `jobStats().entries`（順位つき）から表示。確定案（`autoPropose`）も同じ枠を使う。
- **取り込み様式のダウンロード**：`ImportTypes.<type>.template()`（grades / course / special / **jobs＝現行の形式** / **handy＝Handyの形式**）、一覧ダイアログは `Importer.templates(only)`（`only` に種類を渡すと、その様式だけを出す。求人票の画面は `['jobs','handy']`、生徒・成績は `['grades','course','special']`）。**求人票の様式は2種類**：`jobs` は旧「00_求人票データ」と同じ30列の見出し（＋追加欄 区分・電話番号）、`handy` は説明資料の「読み取り項目」70項目の見出し。どちらも自分の様式を取り込める（往復）ことと、実データ（02の958件・03の964件）が読めることを確認済み。ダウンロードしたファイルを再び取り込めること（往復）を確認済み。見出しの文字を変えたら、`detect` / `parse` と `template` の両方を直す。

## ログイン（管理者／閲覧）（2026-12-16、v0.7.0）

- `js/auth.js`（`Auth`）。起動時のパスワード（ソースのハッシュ `PASS_HASH`）は**廃止**した（公開リポジトリに載り、全員が同じパスワードになるため）。
- 確かめるための情報はどこにも置かず、**そのパスワードでデータを開けるか**で確かめる（`Auth.tryLogin`）。B1（一時保存）を開けたら管理者、F3（`shared-data.js`）を開けたら閲覧。`?view=1`（`閲覧.html`）なら F3 を先に試す。前後の空白を除いたものも試す。パスワードは覚えない（毎回聞く）。
- 管理者のパスワード＝データの暗号化のパスワード（`Store.crypt`）。閲覧のパスワード＝`settings.account.viewerPass`（F3 だけを暗号化。`Share.viewerCrypt`）。同じにはできない（`Settings.setViewerPass`）。
- 一時保存がない PC の管理者は［管理者として、データファイルを開く］（`Auth.openFileAsAdmin`）。暗号化していないファイルなら管理者のパスワードを決めさせる。データがなければ［はじめて使う］（`Auth.startNew`）。
- **暗号化は必須**。暗号化をやめる道はない。［このブラウザの一時保存を消す］は、消したあとログアウトする。
- `app.js` は `Auth.gate(main)` で始まり、`main(role)` を呼ぶ。`Store.readOnly` は役割で決まる。
- アプリの中の「張り紙」で、フォルダを開ける人がファイルを直接いじることは止められない（KJ に説明済み、2026-12-16）。

## 自動バックアップ（2026-10-16）

- `js/backup.js`（`Backup`）：設定で選んだフォルダ（ハンドルは IndexedDB、キー `backupDir`。`Watch._db` を共用）に、保存のたび（自動保存を含む）に `{ファイル名}_バックアップ_YYYYMMDD-HHMM.json` を書く。10分に1回まで、新しい30個を残す。`Store._backup(body)` から呼ぶ（失敗しても保存は成功のまま）。

## 自動保存（2026-12-16、v0.7.0）

- `js/autosave.js`（`AutoSave`）。`Store.changed()` が `AutoSave.touch()` を呼ぶ。入力が `IDLE_MS`（5秒）止まったら、または最初の変更から `MAX_MS`（60秒）で、`Store.fileHandle` に `Store._payload()` を書き、`Store._saved()`・`Store._backup()`（バックアップと公開）。
- 自動では何も聞かない：`queryPermission` が granted でなければ書かずに `denied`（上の帯に［自動保存を再開］。ボタンの中で `requestPermission`）。保存先がなければ `nofile`。書けなければ `RETRY_MS`（30秒）あけて合わせて3回、だめなら `failed`。
- **別の場所の変更**：`Store.fileStamp = { lastModified, size, hash }`（最後に読んだ・書いた中身の SHA-256。B1 の付帯情報にも入れて起動をまたぐ）。書く前に `checkStamp()`。更新日時・大きさが違っても、中身のハッシュが同じなら同じとみなす（OneDrive の同期の印付け）。違えば `conflict` で止め、［ファイルを開き直す］［こちらで上書きする］［別の名前で保存する］。
- ログインのあと `AutoSave.onLogin()`：保存先を戻し、ファイルのほうが新しければ、一時保存に未保存がなければ読み直し、あれば2択。
- ［上書き保存］は［今すぐ保存］（`Store.save` → `AutoSave.flush`）。上の帯の表示は `UI.renderFileBar`（状態ごとの文言とボタン）。
- **平文で書かない**（2026-12-16 の全体レビューで直した）：`Store._payload()` は鍵（`Store.crypt`）がなければ例外、`_writeAutosave()` は鍵がなければ書かない。`Auth.logout()` は一時保存の時計を止めてから鍵を捨てる。
- 書いている間の変更は `Store.rev`（変更の通し番号）で見分け、未保存のまま残して書き直す。別のデータを開くと `AutoSave.gen` が進み、書きかけの保存は古い保存先に書かずにやめる。許可が切れていてこちらに未保存がなければ、ファイルのほうが新しいときは黙って読み直す。
- 自動保存からのバックアップ・公開は許可を聞かない（`Store._backup(body, false)`）。許可が要れば上の帯に［共有・バックアップの許可］（`AutoSave.needPerm`、`grantFolders`）。

## 配布と自動更新（2026-12-16、v0.7.0）

- 配布：`main` へのマージ（または `v` タグの push・手動実行）で `.github/workflows/release.yml` が動き、その版の Release がまだなければ、`site/files.json` が最新かを確かめ、`tools/build_zip.py` で `dist/Polare 就職選考_v{版}.zip` と、同じ中身の `Polare.zip`（名前が変わらないので、`releases/latest/download/Polare.zip` が常に最新）を作り、タグと Release を作る。GitHub Pages には `pages.yml` が `site/` を載せる（2026-12-21 に復活。上の「絶対のルール」参照）。
- `site/files.json`（`tools/make_files_json.py`）：配るファイル（`起動.bat`・`はじめにお読みください.txt`・`site/` の下。`shared-data.js`・`download/`・`前の版/`・`.json` を除く）の一覧と、`sha256`・`size`。テキストは LF にそろえて数える（raw.githubusercontent.com が LF を返すため）。`起動.bat` は `eol:'crlf'`、説明書は `src:'tools/readme_template.txt'`・`eol`・`bom`・`fill:'version'` を当てたあとで数える（`Updater.transform` と同じ手順）。**ファイルを足す・変えたら、`python3 tools/make_files_json.py` を実行してコミットする**（CI の `--check` と `build_zip.py` が止まる）。
- 自動更新（`js/update.js`、`Updater`）：管理者のログイン後に1日1回（`APP.key('updateCheckedAt')`）`api.github.com/.../releases/latest` を確かめ（404・403・通信エラーは黙ってやめる）、新しければ上の帯（`#updateBox`）とホームで知らせる。［更新する］で `raw.githubusercontent.com/{REPO}/{タグ}/{src か path}` を全部取ってきて照合し、1つでも違えば何も書かない。合えば `前の版/` に写し、`updateHalf` の印を付けて書き換え、一覧から消えたファイルを消す。プログラムのフォルダ（`起動.bat` と `site` が入ったフォルダ）のハンドルは IndexedDB の `programDir`。書いている間は `更新中.txt`（10分以内なら `busy`）。途中で止まったら、次のログインで［前の版に戻す］（`Updater.rollback`）。
- 閲覧側：F3 の `version` がプログラムより新しければ、同じ版について1回だけ開き直す（`Share.versionGate`、`sessionStorage`）。

## 保存ファイルの暗号化（2026-10-16、2026-12-16 に必須に）

- `core.js` の `Crypt`（PBKDF2-SHA256 20万回→AES-GCM 256）。鍵は `Store.crypt`（メモリだけ。パスワードは持たない）。保存ファイル・一時保存・バックアップは管理者のパスワード、公開データは閲覧のパスワード。
- ファイル：`{ app, enc, iter, salt, iv, data }`（`Crypt.isEnc`）。開くときは `Store._loadText` がまずログインのパスワード（`Auth.pw`）で試し、違えば聞く。書くときは `Store._payload()`。
- **パスワードを忘れると開けない。**

## 帳票のレイアウト（設定で直せる）

- 依頼文（`visitLetter`）・確認書（`visitConfirm`）・送付状（`cover`）・宛名ラベル（`label`）は、**コードに文面を書かず、設定（`settings.docLayout[key]`）から組み立てる**。`null` のあいだは `defaultDocLayout()`（core.js）の既定を使う。
- 文書＝`{ name, style: { font, size, line, margin:[上,右,下,左] }, blocks: [...] }`。ブロックは `text`（text, align, size, bold, indent, left, before, after, spacing。2026-10-20 追加：`right`＝右の余白mm、`lh`＝行の高さ（倍）、`height`＝決まった高さの欄の真ん中に1行を置く、`fit`＝この幅mmに収まるよう縮める、`box`＝枠、`hang`＝行ごとのぶら下げ（字）、`ul`＝下線の幅mm）／`table`（columns: [{header, field, width, align}], headerAlign, minRows。追加：`look`＝plain（罫線なし）／dot（横罫線が点線）、`rowHeight`、`bodySize`、`left`・`right`）／`form`（rows: [{label, height}], labelWidth。追加：`labelAlign`、`left`・`right`）／`space`（height）。
- 差し込み：文中の `{会社名}` など（`DOC_PLACEHOLDERS`）を `Docs.context()` の値に置き換える。**言葉を足すときは、`Docs.context` と `DOC_PLACEHOLDERS` の両方**に足す。表の中身の種類は `DOC_FIELDS` と `Docs.cellValue`。
- 描画は `Docs.renderDoc(key, g)`、余白は `Docs.margin(key)`（`Print.open` の margin）。見本のデータは `Docs.sampleGroup()`（実在しない）。
- 編集画面は `js/pages/docset.js`（`DocSet`）。入力欄は `data-p="blocks.3.align"` のようなパスで `working` に書き込み、`save()` で settings に保存し、見本を描き直す。**入力の受け付け（`bindForm`）は画面を作るときに1回だけ付ける**（描き直しのたびに付けると、ボタンが二重に動く）。
- 既定の見た目（2026-10-20 に、ユーザーの現行 PDF〔送付状・依頼文・確認書〕の位置・大きさ・行の高さに合わせた。縦の位置は PDF と 0.3mm 以内で一致することを確かめた）：送付状は 12pt・行の高さ1.81・左23.3mm、表の見出しは「〔学科〕／〔応募者氏名〕／〔応募職種〕」（〔 〕あり・罫線なし）、連絡先は左揃えで右半分（左86.9mm）、校長名は字間をあけて右寄せ。依頼文・確認書は 12pt・行の高さ1.44・余白 上20 右19.8 左20、確認書の表は横罫線が点線。**以前の「〔 〕なし・右揃え」という指定は、この PDF で置き換えた。** 保存済みの設定（`docLayout` が null でないもの）は変わらない。
- **直したバグ**：`renderDoc` の style にフォント名の `"` が入り、`style="…"` が途中で切れて、文字の大きさ・行の高さの設定が一度も効いていなかった（`'` に直した）。
- ほかの帳票（一覧表・分担表・座席表・出欠票・様式13 など）は、まだ設定で直せない（`p-table` 系の固定レイアウト）。

## 進路希望調査（4月・Forms）

- 旧「進路希望調査_作成くん.xlsx」（DATA→NORM→集計／個人別一覧）の作り直し。Forms の様式は**変えない**。`js/survey.js`（`Survey`＝取り込み・整形・集計・HTML）と `js/pages/survey.js`（`SurveyPage`＝画面）。
- データ：`Store.data.surveys = [{ id, year, label, date, responses:[{ no3, gender, course, method, field, school, decided, destination, jobMethod, job, worry, other, reason, at, count, edited }] }]`。
- 取り込み（`Survey.parse`）：Forms の見出しの文言で列を見つける（`Survey.COLS`）。**同じ番号は最新の1件**（ID → 完了時刻 → 行の順）。完了時刻は `2026/4/14 8:32` と `10/26/04 8:32:11`（日/年/月）の両方を読む。
- 整形は旧 NORM と同じ区分（`normCourse` `normMethod` `normJobMethod`）。集計の項目と並びは `SURVEY_ORDER`（Forms の選択肢が増えても末尾に足されて消えない）。
- 人ごとの一覧（`Survey.people`）＝回答＋名簿の未回答者（未定として数える）。個別の直し・口頭の回答は `edited:true` で保存し、取り込み直しても残る。
- **検証済み**：2026年4月の実データ（CSV 181行→166人）と名簿169人で、確定データ（集計）の40行を突き合わせた。27行は完全一致、残りは「確定後に回答した3人」と「手で直された1人」だけの差で、その差の分まで説明がつく。
- 印刷（`.sv-*` のスタイル）は、画面と同じ HTML。A4 横・表は途中で切らない・組ごとに太線・合計行を強調・0 は空欄（`settings.reports.hideZero`）。旧ファイルが見にくかった原因は、16列の細い表を縦向き・印刷範囲なしで出していたため。

## 年度末の資料（進路先一覧・進路指導まとめ・指定校一覧）

- 旧「R7_進路先一覧（就職）／進学先一覧（専修各種・四大短大）／進路の手引 指定校一覧原稿／進路指導まとめ」の作り直し。**累積の表**（行＝会社・学校、列＝年度別の人数）に、今年度の列を自動で足す。
- データ：`Store.data.history`（`blankHistory()`／`normalizeData` で補う）
  - `work`＝就職先 `{ name, ind(業種の記号 A〜T), counts:{年度(西暦):人数}, ord }`、`senshu`＝専修各種 `{ sec:'shitei'|'open', field, fieldNo, name, counts, marks, ord }`、`univ`＝四大短大 `{ level:'univ'|'junior', sec, school, faculty, dept, counts, marks, ord }`
  - `jobs`＝求人票数の推移 `{年度:件数}`（今年度は求人票の件数から自動）、`summary`＝卒業者全体 `{年度:{jobSchool…other}}`、`master`＝指定校マスタ `{ year, univ[], junior[], senshu[] }`
  - 年度は**西暦の年度**（令和7年度＝2025）。表示は `Yr.label`（R7／H30）。`ord` は元の表の並び（読み順）。新しい行は同じグループ内の近い位置に入れる（`History.place`）。
- **過去の実績の数字は、プログラムに入れない**（2026-12-21 に KJ が決めた。`HISTORY_SEED` は廃止。新しいデータの `history` は空。実績は［過去の実績］タブで取り込む・入力し、保存ファイルにだけ残る）。
- 進路決定：`student.dest = { type:'就職'|'進学'|'その他', status:'決定'|'活動中', jobKind, company, ind, occ, jobTitle, level, school, faculty, dept, exam, field, note }`。`Outcomes.of(s)` が、入力済みの内容＋内定した求人からの自動（会社名は `shortCompany`）を返す。
- 取り込み：`History.parseWork／parseSenshu／parseUnivi／parseMaster`（SheetJS の ws）。**検証済み**：2025年度（R7）の4つのExcelを読み、進路指導まとめの数字と一致（就職67／専修50＝専門48＋大学校2／大学31＝指定校18＋公募ほか13／短大7）。人数が20以上のセルは年度の入力ミスとして0にして警告（R7四大短大に「30」が3か所）。
- 表の組み立て：`History.workTable／senshuTable／univTable`（`merged()`＝実績＋今年度）。今年度の列は、`Outcomes.hasData()`（決定した人がいる）ときだけ進路決定から上書きする。HTML と Excel は `js/yearend-docs.js`（`YE`）。
- 年度更新：`History.committed()` が、今年度の分を足した実績を返し、`Settings.nextYear` が新しい年度のデータに渡す（古い年度のファイルは変えない）。
- **数え方（2026-12-01 にユーザーが決めた）**：進路指導まとめは年度途中にも出す（1月ごろの簡易版）ので、**年度末版はどの表も、次の年度に残す実績（`History.committed`）も、「決定」した生徒（`Outcomes.decided()`）だけを数える**。簡易版は旧様式どおり活動中も人数に入れ、( ) に内数。説明会スライドの今年度の数字は、活動中も入れて「うち活動中」を添える（変えていない）。
- 未確認・質問中：就職先一覧の最後の列は R7 では「1」（令和2年がない）で、今は「最近5年＋それ以前」にしている／求人票数の R7 は、完全版1,570・簡易版1,778で食い違い（1,570を採用）／求人票数は区分「一般」の枚数で数える。

## ハローワーク提出（2月末）様式9 就職者名簿（2026-12-01）

- 報告・統計の「ハローワーク提出（2月末）」タブ（`Reports.draw_hw`、`js/roster9.js`＝`Roster9`）。ユーザーが渡した空の様式（Excel）の体裁を写した。`Roster9.layout` の1つの組み立てから、画面・印刷（HTML）と Excel を作るので、欄を直すときはここだけ直す。
- Excel は SheetJS では書式が付かないため、`lib/pptxgen.bundle.js` に含まれる JSZip で xlsx を組み立てる。シート名・隠し列 A〜G の式・入力規則・印刷範囲・ヘッダーの頁番号も様式どおり。106行を超える分は行を足す。元の様式の県名一覧の誤字は「高知」に直した。
- 対象：学校斡旋の内定者（結果日が2月末以前か空）。自己開拓などは入れず、人数を画面で知らせる。紹介経路「安定所」と備考は `student.hw`（省略可。移行処理は不要）。
- 確認済み：Excel で開き、行の高さ・4ページ・罫線（見出しと明細の代表行）が元の様式と一致。ダミー39人・120人で出力。**未確認**：ブラウザの印刷の実機での位置、ハローワークに出した実物との突き合わせ。
- **ブラウザ印刷は元の様式に合わせる（2026-12-01 にユーザーが決めた）**：列の見出しは1ページ目だけ（`thead` にしない）。元の様式を Excel で印刷して測った寸法（表の幅 `WIDTH_MM`＝264.8mm、行の高さは指定の `ROW_SCALE`＝0.906倍）に合わせ、20人＋30人ずつで表を分けて改ページする。MS 明朝は小さい大きさで字幅が最大15%ほど広がるので、欄に収める計算はその分を見込む（外すと、行が伸びてページがずれる）。ヘッドレス Edge で、ページごとの人数が Excel と一致することを確認。

## 進路決定の取り込み（2026-10-26）

- 進路決定の画面（メニュー9）から、**進学**と**就職**を別々に取り込む（CSV／Excel）。`ImportTypes.outShingaku` / `outShushoku`（excel.js）、共通の整形は `OutImport`。様式のダウンロードは CSV（`Excel.downloadCsv`、BOM 付き UTF-8・CRLF）。名簿の該当者（進学希望／就職希望）の番号・氏名が入った状態で出る。
- 進学の列（ユーザー指定）：番号・方法（総合型／指定校／AO／公募型／一般→受験方法に変換）・校種（専門／短大／四大）・校名・学部・学科・専攻・専修・コース等（`dest.major`）・備考（`dest.remarks`）・状態（決定／活動中。空欄は決定）。校種が空欄なら校名から判断する。
- 就職の列（こちらで決めた）：番号・種別・会社名・正式な会社名・業種（記号A〜Tまたは名前）・職業分類（記号A〜Oまたは名前）・職種・状態。学校斡旋の内定は自動で入るので、斡旋外・公務向け。
- **専修各種の分野（2026-12-22 に KJ が決めた）**：今年度から新しい分類。`dest.field`＝分野名、`dest.fieldCode`＝分類コード（例 800 文化・教養）。進学の取り込みの列「分類コード」「分野名」（「氏名(参考)」は読み飛ばす）か、進路先の入力画面で入れる。専修各種の一覧は、過去の行（旧分野・`fieldNo` 1〜）はそのまま、今年度の行は `fieldNo`＝分類コードで、旧分野のあとに並ぶ。分野が空欄なら「その他」（過去の分野を自動で当てはめない）。
- 空欄のセルでは今の入力を消さない。読めない行（名簿にない番号・方法や校種が不明など）は理由つきで読み飛ばす。取り込みは「取り消す」で戻せる。
- 確認済み：parse／apply／CSV の往復、入力画面（専攻・備考の欄）。**未確認**：実際のファイル選択からの取り込み、実データ。

## 共有（みんなで同じ最新データを見る）（2026-10-23）

- **v0.8.0（2026-12-16、KJ が決めた）**：プログラムは各自の PC（同期していない場所）に置き、データと公開先だけ SharePoint の同期フォルダ。閲覧の先生は、管理者が公開先に書き出す「Polare 閲覧.html」（1ファイル。`window.POLARE_VIEWER=true` で閲覧としてしか入れない＝`Auth.viewOnly`）をダブルクリックするだけ。同期フォルダ（OneDrive の Shortcuts の下）から `起動.bat` で開くと Edge にページが読み込まれなかった（ダブルクリックは開けた）ため。公開先は site フォルダでなくてよい。

- 目的：編集は1人、ほかの先生は閲覧専用で、いつでも最新を見られる。置き場所は SharePoint の同期フォルダ（NAS は見送り）。サーバーは使わない。
- **v0.7.0 で変わったこと**：公開データは閲覧のパスワード（`settings.account.viewerPass`）で暗号化し、`version` を入れる。閲覧の人は閲覧のパスワードでログインし、その鍵で開く（IndexedDB の `shareKey` に鍵を覚える仕組みはやめた）。下の古い記述のうち、暗号化・鍵の覚えについてはこちらが正しい。
- `js/share.js`（`Share`）。**編集側**：設定「みんなで見る」で公開フォルダ（同期した `site` フォルダ）を一度選ぶ（ハンドルは IndexedDB、キー `shareDir`）。上書き保存・名前を付けて保存のたびに `Store._backup` から `Share.after(body)` が呼ばれ、`shared-data.js`（`window.SHARED_DATA={savedAt,payload}`。payload は保存と同じ中身で、暗号化の設定があれば暗号化のまま）を書く。
- **閲覧側**：`site/閲覧.html`（→ `index.html?view=1`）をダブルクリック。`Share.viewer` が真だと `Store.readOnly`。`<script src="shared-data.js?t=...">` で読み込む（`file://` でも動くようにするため。fetch は使えない）。30秒ごと・タブに戻ったときに `savedAt` を比べ、変わっていれば入れ替えて `UI.refresh()`（ダイアログを開いている間は待つ）。閲覧には File System Access API は要らない。
- 閲覧専用の作り：`Store.changed()` は `Share.reject()`（保存済みの状態に戻して通知）。`open/save/saveAs` は何もしない。ブラウザの一時保存は読まない・書かない。ボタンは `.view-only` で隠す。
- 暗号化されているとき：閲覧側は最初の1回だけパスワード。派生鍵（`CryptoKey`、取り出し不可）を IndexedDB（キー `shareKey`）に覚え、塩が変わる（パスワードを変えた）までは聞かない。
- **データなので上げない**：`shared-data.js` は `.gitignore` に入れ、`tools/build_zip.py` も配布物に入っていたら止める。
- **確認済み**：http のプレビューで、読み込み・更新の検知・編集の巻き戻し・暗号化（誤ったパスワード→再入力→鍵を覚える）・設定画面。**未確認**：`file://` でのクエリ付き `<script>` の読み込み（Chrome／Edge は通るはずだが実機で確かめていない）、OneDrive 同期の遅れ（数秒〜数分）、「常にこのデバイスに保存」していない場合の初回の遅さ、フォルダ選択ダイアログ（OneDrive 直下が選べない場合は、その中のフォルダを使う）。
- 編集中の内容は［上書き保存］まで公開されない（保存を忘れると古いまま）。

## 配布（zip）

- **作り方**：`python tools/build_zip.py`（プロジェクト直下）→ `dist/Polare 就職選考_v{バージョン}.zip`（タグの push で CI も同じものを作り、Releases に載せる）。
  - **この PC では `python` が Windows のストア用ダミー（WindowsApps）に当たって失敗する**ことがある。実体は `%LocalAppData%\Python\bin\python.exe`（`.claude/launch.json` もこの実体のパスにしてある）。PATH や「アプリ実行エイリアス」の変更は、ユーザーの設定なので勝手に触らない。
  - バージョンは `site/js/core.js` の `APP.version`。配布のたびに上げる。
  - スクリプトが、JS の構文・index.html が読み込むファイルの存在・外部通信の有無・配布してはいけない種類のファイル（json／Excel／Word／CSV／PDF）を確かめてから作る。
- **入るもの**：`site/`、`起動.bat`、`はじめにお読みください.txt`（`tools/readme_template.txt` から作る。UTF-8 BOM・CRLF）、`docs/`（設計書・設計プラン・CLAUDE.md）。**データ（JSON）や旧 Excel は入れない。**
- **利用側に Python は不要**（Edge／Chrome だけ。どちらもなければ既定のブラウザ）。
- 検証済み：展開先が「ダウンロード (1)\work dir」のような場所でも `起動.bat` の URL が正しく作られ、展開した中身だけで全画面・帳票が動く。
- **要注意**：インターネットや SharePoint から落とした zip は「ブロック」が付く。README に、プロパティで［許可する］→ 展開、と書いてある。zip の中で直接 `起動.bat` を開くと動かない。
- `起動.bat` を直すときは、(1) ASCII のみ・CRLF、(2) `(` `)` のブロックと遅延展開を使わない（フォルダ名に `&` `!` `( )` があっても壊れないように `goto` と引用符で書いてある）、(3) 表示用の `echo` でもパスは引用符で囲む。フォルダ名が `x (y) & z!` のような場合まで確認済み。

## 未確認・今後の候補

- 実際のプリンターでの印刷位置（ラベルのずれ）と、Edge / Chrome でファイルをダブルクリックして開いたときの保存・Excel 取り込みは、実機で確かめていない。
- レターパック用ラベルは、旧03の4つ目のシート「【応募書類ラベル】レターパックプラス」の配置を `Docs.letterLabelHtml` に写した（A4 4面・105×148.5mm。宛先／差出人（settings.school）／「就職応募書類在中」の枠）。実際のプリンターでの位置は未確認。
- 送付状の宛先は「部署＋担当者様（なければ人事採用担当者様）」。旧様式と違う点があれば `Docs.cover` を直す。

## 帳票の本文（既存の Word・Excel から。個人名は除いてある）

### 依頼文の本文（04 docx）
- 日付：`令和X年８月吉日`
- 宛名：（事業所名）／人事採用担当者　様
- 差出人：学校名、校長名（settings）、連絡先電話番号、連絡先教諭名＝進路指導主事（settings）
- 件名：**職場見学のお願い**
- 本文：
  > この度、別紙の生徒が見学を希望していますので、受入れ方よろしくお願いします。
  > また、職場見学をその後の就職指導に役立てるため、職場見学確認書に人事担当者の署名をいただいて帰るよう生徒に指導しています。誠に恐縮ですが、別紙の確認書にご記入の上、生徒にお渡しくださるようお願いいたします。
- 《お願い》：
  > 職場見学は、生徒が応募先を決定するのに先立って、実際の仕事や職場への理解を深めるために行うものです。そのため、職場見学の受入れに当たっては、採用選考とならないよう、次についてご留意いただくようお願いします。
  > ○ 応募書類をはじめとして生徒に書類の提出を求めないでください。
  > ○ 採用選考に直接つながる質問をしたり、内定と受け取られるような話をしたりしないようにしてください。
- **職場見学確認書**：
  - 会社名、見学日（　月　日（　））、学校名
  - 表：生徒氏名／希望職種／求人番号／参加
  - 「◇ 上記生徒のうち、参加欄に「○」を付けた生徒は、確かに当社を見学しました。」
  - （注）当日訪問した生徒の参加欄に「○」を記入してください。特に学校へ伝える事項がある場合は「学校への連絡」欄に記入してください。
  - 担当者（役職名）ご氏名欄、学校への連絡欄

### 送付状の本文（03「応募書類」シート）
- 日付：`令和X年９月１日`（設定または入力）
- 宛名：（事業所名）／人事採用担当者
- 差出人：学校名＋「長」
- 件名：**就職応募書類の送付について**
- 本文：
  > （時候の挨拶）、ますます御清栄のこととお慶び申し上げます。
  > 日頃は本校生徒への求職活動につきまして、格別の御配慮を賜り厚く御礼申し上げます。
  > さて、令和（卒業年）年３月に本校卒業予定の就職希望者のうち、下記の生徒が希望しております。
  > つきましては、下記の生徒を推薦させていただきますとともに、統一応募書類を送付いたします。御査収の上、御高配を賜りますようお願い申し上げます。
  > なお、就職試験に関する連絡や採用結果に関する書類をお送りいただきます場合は、進路指導部宛にお願いいたします。
- 記：〔学科〕〔応募者氏名〕〔応募職種〕
- 〔連絡先〕：進路指導主事、〒・住所・TEL・FAX（settings.school）

## 進路説明会スライド（2026-10-21）

- 年度末の資料の「保護者説明会スライド」タブ。`js/slides.js`（`Slides`）が10枚を自動で組み立てる：表紙／全体（卒業者・就職者・進学者・求人票の4つの数字＋就職・進学・その他の円グラフ）／3年生の1年間（文章）／就職の内訳（円グラフ）／就職先の業種（棒）／求人票数の推移（柱）／主な就職先（産業分類別）／進学の内訳（校種の円グラフ＋受験方法の棒）／主な進学先／進路状況のまとめ（誰に話すときも使える。数字・自動のポイント・進路指導の考え方）。
- 数字の元：今年度＝`Outcomes`（進路決定が入っているとき）、過去＝`History`。「使う数字」で年度を選べる。進路決定が空なら前年度の実績で作る。受験方法は今年度のみ。
- **対象に合わせる**：表紙に「保護者の皆様へ」などの宛名は入れない（2026-10-21 削除）。相手に合わせた補足は各枚の「ひとこと」で。10枚目のまとめは中立な文面。
- **文面は「文面を直す」で変えられる**（各スライドの右に折りたたみ）：`settings.yearend.slides = { titles, hide, memo, coverTitle, cover2, year, summary }`。空欄は既定（`Slides.DEF`）に戻る。複数行は1行＝1項目。`Slides.build(y, raw, keepHidden)`。
- 各スライドは HTML（`body`）と PowerPoint 用の配置（`pp`：stack／cols／tiles／donut／bars／colchart／rows／bullets／names／groups／note）を両方持つ。**スライドの中身を変えるときは、この2つを両方直す**。
- **出力**：印刷・PDF（`Print.open`）／**PowerPoint（.pptx）**（`Slides.pptx`。PptxGenJS 3.12.0 を `lib/pptxgen.bundle.js` に同梱、MIT。文字・図形・グラフはPowerPointで直せる。フォントは Yu Gothic）／HTMLで保存（`Slides.download`。開くだけで発表、F で全画面）／全画面で発表（動きつき）。
- 発表の実体は `slidesPlayer()`（アプリと出力 HTML で共用。`toString()` で埋め込むので他の変数に頼らない）。CSS は `js/slides-css.js`（`SLIDE_CSS`）。縦横比は 16:9（1280×720）／4:3（960×720）をボタンで切り替え（`settings.yearend.slideRatio`）。4:3 は `.sl-43`。
- 動き（発表だけ）：スライドが左右から入る／項目が順に浮かぶ／棒・柱が伸びる／人数が0から数える／進行バー。`prefers-reduced-motion` では動かさない。
- **未確認**：実データでの見た目、PowerPoint で開いたときの文字のはみ出し（フォントや行数で変わる）。ダミーデータで、画面の高さのはみ出しがないことと、pptx が10枚・グラフ5つで正しく作られることは確認済み。
- **7枚目（主な就職先）と9枚目（主な進学先）はアピールポイント**：企業名・大学名を大きく見せる。数が多いほど文字を小さくし（`sl-lv1〜3`）、多すぎるときは分類ごとの表示数を絞って「ほかN」にする。9枚目は大学を左に大きく（緑の塗り）、短大・専門学校は右に小さく。0〜60社・60校のダミーで、16:9・4:3 とも高さのはみ出しがないことを確認済み（表示数や文字の大きさを変えたら再確認）。
- **10枚目（総まとめ）**は白ベース（2026-10-29 に濃い背景から変更。`sl-dark` の仕組みは残してあるが使っていない）：円グラフ、4つの数字カード、要点のラベル、考え方の番号カード。PowerPoint 版も同じ構成。
- **動きの整合**：ANIM（slides.js）と `:is(…)`（slides-css.js）に、動かす部品を同じ並びで登録する。円グラフは時計回りに描かれ（`@property --sw`）、数字は0から数える（カンマ付きの数も可。以前「1,570」が「1」になる不具合があった）。新しい部品を足したら、この2か所に足す。

## 進路の変更（進学⇔就職）と応募書類の宛先（2026-10-26）

- 進路決定の画面で区分（就職／進学／その他）を変えて保存すると、`student.course` と `method` もそろえる（就職選考の対象かどうかは `course`／`method` で決まるため）。履歴は `student.destLog = [{at, from, fromDesc, to}]`、前の入力は `student.destStash[区分]` に残し、区分を戻したとき空欄なら復元する。表に「変更あり」を出す。
- 就職から変えるとき、今の応募が内定・応募中なら確認を出し、`result='辞退'`（備考つき）にして枠を空ける。応募の記録は消さない。取り込み（`OutImport.apply`）でも履歴と `course` のそろえはするが、応募の辞退はしない。
- 応募書類の送付状とレターパックの宛名ラベルの宛先は、基本「人事採用担当者　様」。求人票の応募窓口（`dept`／`contact`）は使わず、「送付先の変更」の部署・担当者名（`sendDept`／`sendContact`）を入れたときだけ使う（`Docs.applyTo`）。職場見学の依頼文・ラベルは従来どおり。
- 進路を変えて就職に加わった生徒（`Students.lateEntrant`＝`destLog` の最後が「→就職」）は、**1次の選考会議には出さない**（`Selection.seekers/jobStats` から除く）。2次選考会議（`SecondPage.rows`）に最初から並び、応募は2次（`round:2`）から（`AppsPage.addNext`）。
- 2次の選考会議の画面の［生徒を追加］（`SecondPage.addStudent`）：1次に出ていない生徒を選んで2次の一覧に加える（`student.second.added`）。就職（学校斡旋）の希望でなければ、確認のうえ進路を就職に変える（履歴・`dest` を更新）。応募がまだなら、名前の横の［外す］で一覧から外せる。
- 「〇次の応募先を決める」のダイアログ（`AppsPage.addNext`）に［進学に変更する］［自己開拓に変更する］［家事手伝いに変更する］を付けた（`AppsPage.changeCourse`）。確認のうえ進路希望・受験方法・進路決定（進学／就職の斡旋外）を直し、履歴を残す。学校斡旋でなくなるので1次・2次の一覧から外れる。
- 応募書類の送付（`SendDocs`）：送付日は会社（求人）ごとに決められる（表の「送付日」列＝`job.sendDate`。空欄なら「送付日の既定」`settings.docs.sendDate`、それも空なら今日。`Docs.sendDateISO(job)`）。送付状の日付と「送付済みにする」の日付に使う。「送付済みも表示」のチェックはやめ、絞り込みの［未送付／事業所と違う送付先／未確認／住所が空／送付済み］に統一（`SendDocs.groupsOf`）。2次選考会議の資料から「書類送付」の列は外した。
- 年度末の資料の「全生徒の進路先」タブ（`YearendPage.draw_all`／`allRows`／`allHtml`）：名簿の全員を番号順に、組・番号・氏名・性・学科・区分・状態・進路先で一覧にする。学科で絞り込み、印刷（A4 縦）と Excel 出力ができる。進路が未入力の生徒は網掛け。

- **スライドの大きさと優先表示（2026-10-29）**：2枚目（円グラフを右に大きく：`donut(items,'col')`）・4枚目（`'xl'`）の円グラフを拡大。7枚目（就職先）・9枚目（進学先）は文字を大きく、4段階（`sl-lv1〜4`）で多く出す。**優先して出す企業・学校**は、編集欄（7・9枚目の「文面を直す」）のチェックで選び（`settings.yearend.slides.pin = { firms:[], schools:[] }`、候補は `Slides.cands(y)`）、先頭にオレンジ（`.pin`）で、省略されずに出る。表示数や文字の大きさを変えたら、ダミー（企業5〜70社・学校6〜60校、16:9／4:3）で `.sl-b` の scrollHeight がはみ出さないことを確かめる。

- 生徒の編集画面の「⑧ 進路先」（`StudentsPage.drawDest`）：いまの進路決定を見せ、［進路先を入力・変更する］で進路決定の入力画面（`OutcomesPage.edit`）を重ねて開く（戻ったら②の進路・受験方法も合わせ直す）。学校斡旋でない就職（自己開拓・縁故・公務員など。`StudentsPage.isOwn`）は、求人票と結びつかないので、状態・会社名・業種・職業分類・職種をその場で直接入力でき（`data-dk`）、生徒の保存時に `s.dest` へ書く（`applyOwn`）。

## 見直しの修正と使いやすさ（2026-11-17）

- 画面の描き直し（`UI.refresh` → `route(true)`）は、スクロールの位置（ページ・表の縦横）を保つ。画面を移るときは先頭から。
- 選択（送付カード・職場見学の印刷）は `SelSet`（外したものだけ覚える）。あとから増えた会社は、はじめからチェックが入る。送付カードの選択は、応募・受験と2次で別々（`SendDocs.sel()`）。別のデータを開くと `Store.resetSession()` が「元に戻す」「選択」を捨てる。
- 不採用・辞退になった前の応募は、「未送付」と職場見学に出さない。
- 2次の［外す］は `second.removed`（応募がまだない生徒）。［生徒を追加］で戻せる。
- 進路指導まとめの数え方：家事手伝い＝「その他」（`Outcomes.of` が `method==="家事手伝い"` を type その他にする）。公務員＝公務員（`jobPublic`、表の見出しも「公務員」）。統計調査は内定した応募で数えるので、斡旋外・家事手伝いは入らない。
- `UI.modal({ guard:true })`：入力を変えたまま ×・Esc・キャンセルで閉じるとき確認する（生徒・求人票・進路先の編集）。Esc は、重なっているダイアログの一番上だけ閉じる。
- 未保存のとき、上の帯が黄色（`.top.is-dirty-bar`）。表の左2列を固定する `.stick2`（1次・応募・受験・生徒の表）。
- ホームは「いま必要な作業」を上に出す（`todoHtml`）。内定・確定の数は学校斡旋の就職希望者の人数でそろえた。求人票の一覧に「応募・内定」の列。

- **進路を変える処理は `Outcomes.change(s, { type, to, method, dest })` の1か所**（退避 `destStash`・履歴 `destLog`・`course`／`method` をそろえる・2次の追加の印を戻す）。呼び出し元：進路決定の画面・応募先を決める画面の［進学／自己開拓／家事手伝いに変更］・2次の［生徒を追加］・進路決定の取り込み。就職から変えるときの応募の辞退は `Outcomes.declineActive`。進路先の1行の説明は `Outcomes.desc`、受験方法は `Outcomes.methodOf(jobKind)`。
- **言葉の決まり**：画面名は「選考会議（1次）」「選考会議（2次）」（「2次応募」は使わない）。応募先が決まっていない＝「未確定」、決まった＝「確定」、応募して結果が出ていない＝「結果待ち」（「未定」「応募中」は使わない）。

- **選考会議（2次）は生徒ごとのカード**（`#scTable` は `.sc-list`、1人＝`.sc-card`）。左の色の帯＝緑 内定／青 結果待ち／橙 応募先が未確定。各項目に小さな見出し（`.sc-lab`）。確認は横に4つの `.chk-chip`（押すたびに 空白→〇→済）。幅が 1180px 以下では縦に並ぶ。
- 共通部品：`UI.pick`（検索して1つ選ぶダイアログ。求人の選択・2次の応募先・2次への生徒追加）、`Jobs.pickRow`、`AppsPage.resultSelect`、`Apps.set`（応募の項目の書き換え。送付日・結果日の自動入力はここ）。`Selection.jobStats()` は順位表 `.rank` も返す（描画中の一時的な値は持たない）。

- **保存先のファイルを覚える（2026-11-17）**：開いた・保存したファイルのハンドルを IndexedDB（キー `dataFile`）に控え、開き直したとき（一時保存を復元したとき）`Store.restoreHandle()` が、名前が同じなら保存先に戻す。上書き保存のとき、許可がなければボタンの操作の中で聞く（`Store._canWrite`）。上書きに失敗したときは、理由を出してから保存先を選び直す。実際のフォルダ・ファイル選択は自動テストできず、模擬ハンドルで確認した。

- **保存のテスト**（設定 →［保存のテスト］、`Store.diagnose()`）：ブラウザの機能・一時保存・実際にテスト用のファイルを作って書き戻せるかを調べ、結果をダイアログに出す。保存できないという報告のときは、まずこれを実行してもらう。ダウンロードで保存したとき（ファイルを作る機能が使えないブラウザ）は、「上書きではなく、新しいファイルです」と知らせる（`Store.lastMode`）。

- **教育委員会 内定状況報告（2026-11-20）**：報告・統計の「教育委員会 内定状況」タブ（`Reports.board/boardRows/boardHtml/draw_board`）。年3回（10・11・2月末現在）。表(1)＝男・女・合計 × 卒業予定者数／就職希望者（県内・県外・小計A）／内定者（県内・県外・小計B）／率。学科は文科省の調査項目（`dept.stat`）で絞り、「学科別（すべて）」で全学科を並べて印刷・Excel（学科ごとにシート）。応募先が未確定の希望者は県内に数える。**この表だけ作った。ユーザーの PDF の他の様式があれば追加する。**

### 教育委員会 内定状況報告の数え方（ユーザー指定・PDF の決まり）
- **就職希望者数(A)は10月末で確定し、11月・2月も減らさない**（統計上の決まり）。10月末より前に就職から進学へ変えた生徒は入れない。10月末のあとで就職から進学に変えた生徒は、希望者に残す（`Reports.seekerAt`。基準は10月末＝`board` の `base`）。
- **内定者数(B)** は、希望者のうち、いま就職希望で、合否が「内定」、結果日が報告月の月末以前の人だけ。就職から進学に変えた生徒は入れないので、1人でもいると内定率は100%にならない。
- **進学から就職に切り替えた生徒は無視**（A・Bどちらにも入れない。進路の変更履歴の最後が「進学→就職」）。卒業予定者数には入る。
- **10月末のあとで就職に加わった生徒（進学以外から切り替えた生徒も）は、希望者数・内定者数に入れない**（増やさない。ユーザー指定）。未確認：PDF 本体はこの環境で読めなかった。
