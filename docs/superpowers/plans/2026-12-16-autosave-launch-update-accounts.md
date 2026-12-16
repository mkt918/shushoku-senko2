# 自動保存・ショートカット起動・自動更新・アカウント 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **モデルの切り替え（KJ の決まり）**：この計画を書くまでが Opus。**ここで KJ に Sonnet への切り替えを頼んで止まる。** タスク1からは Sonnet で進める。

**Goal:** shushoku-senko2 を v0.7.0 にする。ファイルへの自動保存、管理者／閲覧のログイン（暗号化が必須）、専用アイコンのショートカット起動、GitHub Releases での配布、管理者のアプリからの自動更新を入れる。

**Architecture:** 素の JS（`<script src>`、`file://` で動く）のまま、新しい部品を3つ足す：`AutoSave`（`site/js/autosave.js`）、ログインの `Auth`（`site/js/auth.js` を書き直す）、`Updater`（`site/js/update.js`）。保存・暗号化・共有は今の `Store`・`Crypt`・`Share` を使い、足りないところだけ広げる。テストは今の E2E の道具（`tools/e2e/lib.mjs`、Chromium 系のヘッドレス）の上に、合否を返す小さな仕組みを足す。

**Tech Stack:** HTML／CSS／JavaScript（ES2020、モジュールなし）、WebCrypto、File System Access API、Node 22（テスト）、Python 3（配布物）、GitHub Actions、Windows の cmd と PowerShell 5.1（ショートカット）。

**Spec:** [docs/superpowers/specs/2026-12-15-autosave-launch-update-accounts-design.md](../specs/2026-12-15-autosave-launch-update-accounts-design.md)（以下「設計」。章番号はこの文書のもの）

## Global Constraints

- `file://` で開いて動くこと。ES Modules・ビルド・フレームワーク・外部 CDN は使わない。新しい JS は `site/index.html` に `<script src>` で足す。
- 生徒のデータはネットワークに出さない。外部への通信は `Updater` の GitHub への読み取り（`api.github.com` と `raw.githubusercontent.com`）だけ。
- ブラウザ内の保存の名前は、すべて `shushoku-senko2` で始める。保存ファイルの `app: 'shushoku-senko'` と `Crypt.isEnc` の判定は変えない。
- 暗号化は必須。`Crypt`（PBKDF2-SHA256 20万回→AES-GCM 256）と、暗号化ファイルの形 `{ app, enc, iter, salt, iv, data }` は変えない。
- データの形式は schema 1 のまま。足す項目は `normalizeData` で補う（`settings.account = { viewerPass: '' }`）。
- `起動.bat`：ASCII のみ・CRLF、`( )` のブロックと遅延展開を使わない、パスは引用符で囲む。日本語（ショートカットの名前）は PowerShell 側で組み立てる。
- 名前：配布物のフォルダ・zip・ショートカットは `就職選考統合管理2`。版は `0.7.0`。
- 値：自動保存は入力が止まって 5000ms、最初の変更から最長 60000ms、失敗のやり直しは 30000ms あけて 3 回。更新の確認は 1日1回。更新中の印は 10分で古いとみなす。共有の確認は今の 30秒のまま。
- 実名・学校を特定できる情報は、コード・テスト・文書に書かない。テストのデータは `tools/e2e/page.js` の `E2E.seed` のダミーだけ。
- 公開リポジトリ：`.gitignore` は許可リスト方式。新しいファイルの置き場所が許可されているか確かめる（`site/`・`tools/`・`docs/`・`.github/` は許可済み）。
- UI の見た目は今の部品（`.btn`・`.card`・`.top` など）に合わせる。GUI の一新はしない。
- 画面の言葉は CLAUDE.md の「言葉の決まり」に従う。

## Review Focus

1. **OneDrive が保存の直後にファイルを書き換える**（同期の印付けで更新日時だけ変わる）：自動保存が「別の場所で変更された」と誤って止まらないこと。中身が自分の最後に書いたものと同じなら、別の変更とみなさない → タスク4のテスト `stamp-same-content`。
2. **ログイン中にパスワードの前後に空白が入る・全角で入る**：今の `Auth.tryOpen` は前後の空白を除いても試す。新しいログインも同じに試すこと → タスク2のテスト `login-trim`。
3. **閲覧のパスワードが管理者のパスワードと同じ**：設定で決められないこと（同じだと管理者がどの PC でも閲覧として入ってしまう） → タスク3のテスト `viewer-pass-differs`。
4. **更新の途中でブラウザを閉じる**（書き込みの途中）：次に管理者で開いたとき、`前の版` から戻すボタンが出ること → タスク7のテスト `update-interrupted`。
5. **閲覧の先生が同期の途中の `site`（JS の一部だけ新しい）を開く**：画面が壊れても、F3 の版の再読み込みが1回で止まり、上の帯で待つこと → タスク7のテスト `viewer-reload-once`。

---

### Task 1: テストの仕組みと、ブラウザ内の保存の名前

**Files:**
- Create: `tools/test/t.mjs`、`tools/test/run.mjs`、`tools/test/storage.test.mjs`
- Modify: `tools/e2e/lib.mjs`（起動の引数）、`site/js/core.js`（`APP`）、`site/js/watch.js`、`site/js/auth.js`（キーの名前だけ。書き直しはタスク2）、`tools/e2e/README.md`

**Interfaces:**
- Produces:
  - `APP.prefix = 'shushoku-senko2'`、`APP.storageKey = APP.prefix + ':autosave'`、`APP.key(name: string): string`（`APP.prefix + ':' + name`）。localStorage のキーは、すべて `APP.key(...)` で作る。
  - `Watch._db()` は IndexedDB `APP.prefix`（版1、ストア `handles`）を開く。
  - `tools/test/t.mjs`：`export async function suite(name, fn)`、`fn` には `{ b, check }` を渡す。`b` は `launch()` の戻り値（`boot` 済み）。`check(title: string, js: string, expected: any): Promise<void>` は、ページで `(async()=>{ js })()` を実行し、戻り値を `node:assert` の `deepStrictEqual` で比べる。失敗は数えて、`suite` の最後に `process.exitCode = 1`。
  - `node tools/test/run.mjs [名前の一部]`：`tools/test/*.test.mjs` を順に子プロセスで流し、全部の合否を最後に出す。
  - `lib.mjs` の `launch` は、環境変数 `E2E_ARGS`（空白区切り）をブラウザの引数に足す（Linux の root では `--no-sandbox`）。

- [ ] **Step 1: テスト `storage-names` を書く**（`tools/test/storage.test.mjs`）

```js
await check('storage-names', `
  Store.changed(); await E2E.wait(500);
  const keys = Object.keys(localStorage);
  const dbs = (await indexedDB.databases()).map(d => d.name);
  return { keys: keys.every(k => k.startsWith('shushoku-senko2:')), hasAutosave: keys.includes('shushoku-senko2:autosave'), db: dbs.includes('shushoku-senko2') && !dbs.includes('shushoku-senko') };
`, { keys: true, hasAutosave: true, db: true });
```
（`Watch._db()` を一度呼んでから `indexedDB.databases()` を見る。）

- [ ] **Step 2: 流して失敗を確かめる**

Run: `E2E_BROWSER=<Chromium> E2E_ARGS=--no-sandbox node tools/test/run.mjs storage`
Expected: FAIL（`hasAutosave: false`）

- [ ] **Step 3: `APP.prefix`・`APP.key` を足し、コード中の `'shushoku-senko:` で始まる文字列と `indexedDB.open('shushoku-senko'` をすべて置き換える**（`grep -rn "shushoku-senko[:']" site/js` で残りがないこと。`Crypt.encrypt` の `app: 'shushoku-senko'` と `isEnc` は除く）

- [ ] **Step 4: テストと、今の E2E を流す**

Run: `node tools/test/run.mjs` と `node tools/e2e/smoke.mjs`（同じ環境変数）
Expected: すべて PASS。smoke の「コンソール []」「外部への通信 []」

- [ ] **Step 5: README に Linux での動かし方（`E2E_BROWSER`・`E2E_ARGS`）と `tools/test` を足してコミット**

---

### Task 2: ログイン（管理者／閲覧）

**Files:**
- Modify: `site/js/auth.js`（書き直し）、`site/js/app.js`（起動の流れ）、`site/js/share.js`（`viewer` を役割から決める）、`site/js/core.js`（`Store.init` の戻り値、`Store.readOnly`）、`site/index.html`（上の帯に役割と［ログアウト］）、`site/css/app.css`、`tools/e2e/lib.mjs`（`boot`）
- Test: `tools/test/login.test.mjs`

**Interfaces:**
- Consumes: `APP.key`（タスク1）、`Crypt.open(w, pass)`、`Share._load()`
- Produces:
  - `Auth.role: 'admin' | 'viewer' | null`、`Auth.pw: string | null`（メモリだけ）
  - `async Auth.tryLogin(pass: string): Promise<'admin' | 'viewer' | null>`：B1（`Store._readAutosave()` の `enc`）→ F3（`Share._load()` の `payload`）の順に、`pass` と `pass.trim()` で `Crypt.open` を試す（設計 6.2）。成功したら `Auth.role`・`Auth.pw`・`Store.crypt`（管理者）を決め、データを `Store` に入れる。`?view=1` のときは F3 を先に試す。
  - `Auth.gate(start: (role) => void)`：ログイン画面（`#loginPw`、`#loginGo`、`#loginOpenFile`［管理者として、データファイルを開く］、`#loginNew`［はじめて使う］、`#loginErr`）。3回続けて違えば5秒待たせる。
  - `Auth.logout()`：鍵とデータをメモリから捨てて `location.reload()`。
  - `Auth.PASS_HASH`・`remember`・`lock`・`encOn`・`encFlag` は削除する（呼び出し元も直す）。
  - `Store.readOnly` は `Auth.role === 'viewer'` で決める（今の `Store.readOnly = Share.viewer` をやめる）。
  - `lib.mjs` の `boot()`：テスト用のパスワード `e2e-test-pass` で暗号化した空のデータを B1 に置いて再読み込みし、`#loginPw` に入れて `#loginGo` を押す（本物のログインを通る。テスト用の裏口は作らない）。`boot({ role: 'viewer' })` は F3 を置いて閲覧で入る。

- [ ] **Step 1: テストを書く**（`tools/test/login.test.mjs`）
  - `login-admin`：B1 をパスワード `p1` で置く → `Auth.tryLogin('p1')` が `'admin'`、`Store.readOnly === false`、データが復元されている。
  - `login-viewer`：B1 なし、F3 をパスワード `v1` で置く（`window.SHARED_DATA` を差し替える）→ `'viewer'`、`Store.readOnly === true`。
  - `login-wrong`：`Auth.tryLogin('x')` が `null`、画面に `#loginOpenFile` と `#loginNew` が見える。
  - `login-trim`：`Auth.tryLogin(' p1 ')` が `'admin'`。
  - `login-view-param`：`?view=1` で B1 と F3 の両方があるとき、F3 のパスワードで `'viewer'`。
  - `login-no-hash`：`'PASS_HASH' in Auth === false`。

- [ ] **Step 2: 流して失敗を確かめる**（Expected: `Auth.tryLogin is not a function`）

- [ ] **Step 3: 実装する**
  - ［管理者として、データファイルを開く］は `Store.open()` を使い、開けたら `'admin'`。暗号化していないファイルなら、先に管理者のパスワードを決める画面（2回入力、「忘れると二度と開けません」を太字）を出し、`Crypt.setup` の鍵で `Store.crypt` を作ってから入る（設計 6.4）。
  - ［はじめて使う］は、年度の確認 → 管理者のパスワード → `Store.saveAs()` の順（設計 7.4）。
  - 上の帯に「管理者」／「閲覧」と［ログアウト］。
  - 閲覧側の復号の鍵の覚え（IndexedDB の `shareKey`、`Share._open` の聞き直し）はやめ、ログインのパスワードで毎回開く（設計 6.2）。`Share._open` はログイン済みの鍵で開くだけにする。

- [ ] **Step 4: テストと smoke・verify を流す**（Expected: PASS。verify.mjs の「閲覧専用」系の結果が今と同じ）

- [ ] **Step 5: コミット**

---

### Task 3: 閲覧のパスワードと、設定の「アカウント」

**Files:**
- Modify: `site/js/core.js`（`defaultSettings`・`normalizeData` に `account`）、`site/js/share.js`（公開を閲覧の鍵で暗号化、`version` を入れる）、`site/js/pages/settings.js`（「アカウント」の欄。「データの暗号化」をここにまとめ、［暗号化をやめる］を外す）
- Test: `tools/test/account.test.mjs`

**Interfaces:**
- Consumes: `Auth.role`・`Auth.pw`（タスク2）、`Crypt.setup/encrypt`
- Produces:
  - `settings.account = { viewerPass: string }`（空＝未設定）
  - `Share.viewerCrypt(): Promise<{key, salt, iter} | null>`：`viewerPass` から鍵を作り、パスワードが変わるまで使い回す。
  - `Share.after(body)` の書く中身は `window.SHARED_DATA={"savedAt":…,"version":APP.version,"payload":<閲覧の鍵で暗号化したデータ>}`。`viewerPass` が空なら書かない（設定の「みんなで見る」に「閲覧のパスワードを決めてください」）。
  - `Settings.setAdminPass()`・`Settings.setViewerPass()`：2回入力。管理者を変えたら `Store.crypt` を作り直して保存する。

- [ ] **Step 1: テストを書く**
  - `share-viewer-key`：`viewerPass='v1'` で `Share.after` → 書いた中身を `Crypt.open(payload,'v1')` で開ける。`Crypt.open(payload, 管理者のパスワード)` は例外。
  - `share-version`：書いた中身に `"version":"<APP.version>"`。
  - `share-no-viewer-pass`：`viewerPass=''` なら `Share.after` は `null` を返し、何も書かない。
  - `viewer-pass-differs`：`Settings.setViewerPass` に管理者と同じパスワードを渡すと保存せず、知らせる。
  - `no-encryption-off`：設定の画面に `#encOff` がない。
  - 公開フォルダは模擬のディレクトリ（`E2E.mockDir()`、このタスクで `page.js` に足す：`getFileHandle(name,{create})`・`getDirectoryHandle`・`removeEntry`・`entries()`・`queryPermission`・`requestPermission`、書いた中身を `E2E.mockDir().files[名前]` で読める）を使う。

- [ ] **Step 2: 失敗を確かめる → Step 3: 実装 → Step 4: テストと smoke → Step 5: コミット**

---

### Task 4: 自動保存

**Files:**
- Create: `site/js/autosave.js`（`index.html` で `core.js` の次）
- Modify: `site/js/core.js`（`Store.changed` から `AutoSave.touch()`、`Store._saved` で印を覚える、B1 の付帯情報 `fileStamp`）、`site/js/app.js`（［今すぐ保存］・閉じるときの警告）、`site/js/auth.js`（ログイン時の比較、設計 6.2 の 1）、`site/js/ui.js`（`UI.renderFileBar` の表示）、`site/index.html`（ボタンの名前）、`site/css/app.css`
- Test: `tools/test/autosave.test.mjs`、`tools/e2e/page.js`（`E2E.mockFile`）

**Interfaces:**
- Consumes: `Store._payload()`、`Store._backup(body)`、`Store.fileHandle`
- Produces:
  - `AutoSave.IDLE_MS = 5000`、`MAX_MS = 60000`、`RETRY_MS = 30000`、`RETRIES = 3`（テストでは小さくする）
  - `AutoSave.touch()`：変更を知らせる。`AutoSave.flush(): Promise<boolean>`：待たずに書く（［今すぐ保存］・Ctrl+S もこれ）。
  - `AutoSave.state: 'saved' | 'pending' | 'writing' | 'nofile' | 'denied' | 'retry' | 'failed' | 'conflict'`、`AutoSave.savedAt: Date | null`
  - `Store.fileStamp: { lastModified: number, size: number, hash: string } | null`（`hash` は最後に読んだ・書いた中身の SHA-256。`crypto.subtle.digest`）
  - `AutoSave.checkStamp(): Promise<'same' | 'changed' | 'unknown'>`：今のファイルを読み、`lastModified`・`size` が同じなら `'same'`。違っても中身の SHA-256 が `hash` と同じなら `'same'`（Review Focus 1）。
  - 書くのは `queryPermission` が `'granted'` のときだけ。聞かない（設計 7.1）。
  - `E2E.mockFile(name)`：`getFile()`（`text()`・`lastModified`・`size`）、`createWritable()`、`queryPermission`、`requestPermission`、テスト用に `failNext: number`、`perm: 'granted'|'prompt'`、`bump(text)`（別の PC が書いたふり）、`writes: number`

- [ ] **Step 1: テストを書く**（`IDLE_MS=100`、`MAX_MS=600`、`RETRY_MS=100` にして）
  - `autosave-idle`：変更して 50ms 後は `writes===0`、200ms 後は `1`、`state==='saved'`。
  - `autosave-max`：40ms ごとに変更を続けて 700ms → `writes>=1`。
  - `autosave-single-flight`：書いている間の変更は、終わってからもう1回（同時に2つ書かない。`writes===2`、中身は最後の変更）。
  - `autosave-encrypted`：書いた中身が `Crypt.isEnc` で、管理者のパスワードで開ける。
  - `autosave-nofile`：`Store.fileHandle=null` → `state==='nofile'`、帯に［保存先を決める］。
  - `autosave-denied`：`perm='prompt'` → 書かない、`state==='denied'`、帯に［自動保存を再開］。
  - `autosave-retry`：`failNext=2` → 3回目で成功。`failNext=5` → `state==='failed'`、帯に［もう一度］。
  - `autosave-conflict`：`bump('別の中身')` のあと変更 → 書かない、`state==='conflict'`、ダイアログに［ファイルを開き直す］［こちらで上書きする］［別の名前で保存する］。
  - `stamp-same-content`：`bump(最後に書いた中身と同じ)`（更新日時だけ変わる）→ 書く。
  - `autosave-share-backup`：書いたあと `Share.after` が呼ばれる（模擬ディレクトリに `shared-data.js`）。
  - `login-newer-file`：B1 の `fileStamp` より新しいファイル・B1 に未保存なし → ログインでファイルを読み直す。未保存あり → 2択のダイアログ。

- [ ] **Step 2: 失敗を確かめる → Step 3: 実装**
  - 帯の表示は設計 7.3 の表のとおり。「未保存」の黄色の帯（`.top.is-dirty-bar`）は、`nofile`・`denied`・`failed` の黄色の帯に置き換える。
  - 閉じるとき：`pending`・`writing`・`retry` なら B1 だけすぐ書き、`beforeunload` で警告する。

- [ ] **Step 4: テスト・smoke・abnormal を流す**（abnormal の「保存と復元」が今と同じ結果）

- [ ] **Step 5: コミット**

---

### Task 5: ショートカット起動とアイコン

**Files:**
- Create: `site/icon.ico`（16・32・48・256px。今のロゴ「就」に合わせる。作り方は `tools/make_icon.py`（Pillow）として残す）
- Modify: `起動.bat`、`tools/readme_template.txt`、`site/js/pages/dashboard.js`（初回だけのタスクバー固定の案内。`localStorage` の `APP.key('pinTip')` で1回）
- Test: `tools/test/launcher.test.mjs`（bat の文字と形の検査）

**Interfaces:**
- Produces: `起動.bat` は、ブラウザを開いたあとで PowerShell を1回呼ぶ。名前 `就職選考統合管理2.lnk`、場所は `[Environment]::GetFolderPath('Programs')` と `[Environment]::GetFolderPath('Desktop')`、`TargetPath`＝見つけた Edge／Chrome、`Arguments`＝`--app="<URL>"`、`IconLocation`＝`<site>\icon.ico`、`WorkingDirectory`＝`site` の親。すでに同じ中身なら作り直さない。失敗しても `exit /b 0`。
- PowerShell に渡す値（URL・パス）は環境変数で渡す（引用符の入れ子で壊れないように）。日本語の名前は PowerShell の中で `[char]` の並びから作る（bat は ASCII のみ）。

- [ ] **Step 1: テスト `bat-ascii-crlf` を書く**：`起動.bat` の全バイトが ASCII、改行がすべて CRLF、`(` で終わる行と `setlocal EnableDelayedExpansion` がない、`powershell` の呼び出しが1か所、`test` 引数の分岐がショートカットを作る前にある。
- [ ] **Step 2: 失敗を確かめる → Step 3: 実装**（`#` を含むフォルダの今の分岐 `:plain` も、ショートカットの `Arguments` にファイルの場所を渡す）
- [ ] **Step 4: テストを流す。`cmd` は Linux で動かせないので、実機の確認は KJ に頼む項目として「12. 確かめ方」に残す**
- [ ] **Step 5: `readme_template.txt` に導入の手順（別のフォルダに置く・`起動.bat` を開く・タスクバーへの固定・ショートカットを手で作る手順）を書いてコミット**

---

### Task 6: Releases での配布と、ファイルの一覧

**Files:**
- Create: `tools/make_files_json.py`、`site/files.json`（生成物。コミットする）、`.github/workflows/release.yml`
- Delete: `.github/workflows/pages.yml`
- Modify: `tools/build_zip.py`（`NAME='就職選考統合管理2'`、`site/files.json` だけ `.json` の禁止から外す、`--check` で一覧が最新か確かめる）、`site/js/pages/dashboard.js`（「配布用の zip」を消す）、`site/js/core.js`（`APP.version='0.7.0'`）
- Test: `tools/test/files_json.test.py`（`python3 -m unittest`）

**Interfaces:**
- Produces: `site/files.json` = `{ "version": "0.7.0", "files": [ { "path": "site/index.html", "sha256": "…", "size": 1234 }, { "path": "起動.bat", "src": "起動.bat", "eol": "crlf", … }, { "path": "はじめにお読みください.txt", "src": "tools/readme_template.txt", "eol": "crlf", "bom": true, … } ] }`
  - `path`＝プログラムのフォルダからの場所、`src`＝リポジトリでの場所（省略時は `path`）、`eol`・`bom`＝取ってきた中身に当てる変換。`sha256`・`size` は**変換したあとの**バイト（リポジトリは `*.bat` を LF で持つため。`.gitattributes`）。
  - 入れるもの：`起動.bat`、`はじめにお読みください.txt`、`site/` の下のうち `shared-data.js`・`download/`・`前の版/`・`files.json` 以外のすべて。並びはパスの順。
  - `python3 tools/make_files_json.py` で書き、`--check` で違えば終了コード 1。
- `release.yml`：`on: push: tags: ['v*']`、`permissions: contents: write`。手順：タグの版＝`APP.version` を確かめる → `make_files_json.py --check` → `build_zip.py` → `gh release create "$TAG" dist/*.zip --title "$TAG" --notes-file <パッチノートのその版の節>`。

- [ ] **Step 1: テストを書く**：`test_bat_crlf_hash`（`起動.bat` の項目の `sha256` が CRLF にしたバイトの値）、`test_excludes`（`shared-data.js`・`download/` を置いても一覧に入らない）、`test_check_detects_change`（ファイルを1つ変えると `--check` が 1）、`test_zip_allows_files_json`（`build_zip.py` が止まらない）。
- [ ] **Step 2: 失敗を確かめる → Step 3: 実装 → Step 4: テストと `python3 tools/build_zip.py` を流す**（Expected: `dist/就職選考統合管理2_v0.7.0.zip`、中のフォルダも `就職選考統合管理2`）
- [ ] **Step 5: コミット**（タグはまだ打たない。タスク9のあと、KJ の確認を経て打つ）

---

### Task 7: 自動更新

**Files:**
- Create: `site/js/update.js`（`index.html` で `share.js` の次）
- Modify: `site/js/pages/settings.js`（「更新」の欄）、`site/js/pages/dashboard.js` と `site/js/ui.js`（新しい版の知らせ）、`site/js/share.js`（閲覧側の版の再読み込み）、`site/js/app.js`（管理者のログイン後に `Updater.autoCheck()`）
- Test: `tools/test/update.test.mjs`

**Interfaces:**
- Consumes: `Auth.role`（タスク2）、`site/files.json` の形（タスク6）、`E2E.mockDir`（タスク3）
- Produces:
  - `Updater.REPO = 'mkt918/shushoku-senko2'`、`Updater.fetch = (url) => fetch(url, { cache: 'no-store' })`（テストで差し替える）
  - `Updater.newer(a: string, b: string): boolean`（`'0.10.0'` > `'0.9.9'`、先頭の `v` は無視）
  - `async Updater.latest(): Promise<{ tag: string, version: string } | null>`：404・403・通信エラーは `null`
  - `async Updater.autoCheck()`：管理者だけ・1日1回（`APP.key('updateCheckedAt')`）。新しければ `Updater.available = { tag, version }` にして知らせる。
  - `async Updater.folder(ask: boolean)`：プログラムのフォルダのハンドル（B3 のキー `programDir`）。`起動.bat`・`site/index.html`・`site/files.json` がなければ断る。
  - `async Updater.apply(): Promise<'done' | 'busy' | 'failed'>`：設計 10.1 の 4 の順。取ってきた中身に `eol`・`bom` を当ててから `sha256` を照合する。1つでも違えば何も書かずに `'failed'`。
  - 印：プログラムのフォルダの `更新中.txt`（`{ at: ISO, id }`）。10分以内なら `'busy'`。
  - 途中で止まった印：`APP.key('updateHalf')`（始めたら付け、終わったら消す）。管理者でログインしたとき付いていれば、［前の版に戻す］（`Updater.rollback()`）を出す。
  - 閲覧側：`Share` は F3 の `version` が `APP.version` より新しければ再読み込みする。同じ版への再読み込みは `sessionStorage` の `APP.key('reloadedFor')` で1回だけ。

- [ ] **Step 1: テストを書く**（`fetch` は、タグごとのファイルを返す模擬に差し替える）
  - `newer`：`newer('0.10.0','0.9.9') === true`、`newer('v0.7.0','0.7.0') === false`
  - `latest-404`・`latest-403`：`null`、知らせは出ない
  - `autocheck-viewer`：閲覧では `fetch` を1回も呼ばない
  - `autocheck-daily`：同じ日の2回目は `fetch` を呼ばない
  - `apply-ok`：一覧のファイルが新しい中身になり、`前の版/` に古い中身、`shared-data.js` と利用者のファイル（`data.json`）はそのまま、一覧から消えたファイルは消える、`更新中.txt` は残らない、`起動.bat` は CRLF
  - `apply-hash-mismatch`：1つだけ中身を変えた模擬 → `'failed'`、どのファイルも書いていない
  - `apply-busy`：5分前の `更新中.txt` → `'busy'`。15分前 → 進める
  - `update-interrupted`：書き込みの途中で例外 → 次の管理者のログインで［前の版に戻す］が出て、押すと元の中身に戻る
  - `viewer-reload-once`：F3 の `version` が新しい → 1回だけ `location.reload`（差し替えて数える）、2回目は帯に「新しい版を受け取っています」
  - `no-data-sent`：`apply` 中の `fetch` の URL がすべて `api.github.com` か `raw.githubusercontent.com/mkt918/shushoku-senko2/` で始まり、要求に本文がない

- [ ] **Step 2: 失敗を確かめる → Step 3: 実装**（設定の「更新」：今の版、最後に確かめた日時、［今すぐ確かめる］、プログラムのフォルダ、［前の版に戻す］）
- [ ] **Step 4: テストと smoke を流す**（smoke の「外部への通信 []」：ログインしただけでは通信しないこと。`autoCheck` はテストでは `Updater.fetch` を差し替える）
- [ ] **Step 5: コミット**

---

### Task 8: 文書・使い方・版

**Files:**
- Modify: `データフロー図.md`（P0 をログインに、P9 に自動保存、P12 自動更新を足す、B の名前、「次の版で変わるところ」を「v0.7.0 で変わったところ」に）、`仕様書.md`（15章を本文に移す）、`設計書.md`（1章の通信・起動・配布、11.5 セキュリティ、13 章）、`CLAUDE.md`（「ネットに接続しない」を設計 3章の文に、起動時のパスワードの節をログインの節に、Pages の記述を Releases に、`tools/test` の使い方）、`site/js/pages/manual.js`（ログイン・自動保存・更新）、`パッチノート.md`（v0.7.0）、`README.md`
- Test: なし（文書）。`grep -rn "Pages\|PASS_HASH\|shushoku-senko:" --include=*.md --include=*.js .` で古い記述が残っていないこと

- [ ] **Step 1: 書き換える → Step 2: grep で確かめる → Step 3: 全テスト・smoke・verify・abnormal を流す → Step 4: コミット**

---

### Task 9: 全体の確認と、KJ への引き渡し

- [ ] **Step 1: 全部流す**：`node tools/test/run.mjs`、`tools/e2e` の smoke・verify・abnormal・consist、`python3 -m unittest tools/test/files_json.test.py`、`cd site && for f in js/*.js js/pages/*.js; do node --check "$f"; done`、`python3 tools/build_zip.py`
- [ ] **Step 2: ブランチ全体のレビュー**（superpowers:requesting-code-review）
- [ ] **Step 3: KJ に実機での確認を頼む一覧を渡す**（設計 12章：ショートカットとタスクバーの固定、OneDrive の同期フォルダでの自動保存、学校のネットワークから GitHub への接続、2台目の PC への同期、元のツールの JSON を開いて移ること）。確認が済んだら、KJ の了解を得てタグ `v0.7.0` を push する（Releases ができる）。
