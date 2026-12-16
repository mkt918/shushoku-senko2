'use strict';
/* ============================================================
   共有（みんなが同じ最新のデータを見る）
   - 編集する人：「設定」で公開フォルダ（SharePoint の同期フォルダの中の site）を一度だけ選ぶ。
     以後、保存のたび（自動保存を含む）に、そのフォルダへ shared-data.js を書く（閲覧のパスワードで暗号化）。
     SharePoint（OneDrive の同期）が、それをほかの人のパソコンへ運ぶ。
   - 見る人：同じフォルダの「閲覧.html」をダブルクリックするだけ（index.html?view=1 が開く）。
     shared-data.js を <script> で読み込み（file:// でも動く）、30秒ごとに新しくなっていないか確かめて、画面を更新する。
     閲覧専用：データは書き換えられない（変更しても元に戻す）。このブラウザの一時保存も使わない。
   - 暗号化されているときは、閲覧する人は最初の1回だけパスワードを入れる（鍵は、このブラウザの IndexedDB に覚える）
   ============================================================ */

const Share = {
  DIR_KEY: 'shareDir',
  FILE: 'shared-data.js',
  POLL: 30 * 1000,                 // 閲覧側が新しさを確かめる間隔（ミリ秒）
  get viewer() { return Auth.role === 'viewer'; },
  crypt: null,                     // 閲覧側：ログインで作った鍵（閲覧のパスワード）
  first: null,
  preloaded: null,                 // 起動のときに読んでおいた公開データ（boot.js）                     // 閲覧側：ログインで開いた最初のデータ { sh, data }
  savedAt: '',                     // 閲覧側：いま見ているデータが公開された時刻
  lastAt: '',                      // 編集側：このセッションで最後に公開した時刻
  _text: '',                       // 閲覧側：いま見ているデータ（元に戻す用）
  _timer: null,
  _busy: false,
  _warnAt: 0,

  supported() { return Backup.supported(); },

  /* ---------------- 編集する人 ---------------- */

  async _get(key) {
    try {
      const db = await Watch._db();
      return await new Promise((res, rej) => { const q = db.transaction('handles').objectStore('handles').get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); });
    } catch (e) { return null; }
  },
  async _put(key, v) {
    const db = await Watch._db();
    await new Promise((res, rej) => { const t = db.transaction('handles', 'readwrite'); t.objectStore('handles').put(v, key); t.oncomplete = res; t.onerror = () => rej(t.error); });
  },
  async _del(key) {
    try { const db = await Watch._db(); await new Promise(res => { const t = db.transaction('handles', 'readwrite'); t.objectStore('handles').delete(key); t.oncomplete = res; t.onerror = res; }); } catch (e) { /* 何もしない */ }
  },
  folder() { return this._get(this.DIR_KEY); },
  forget() { return this._del(this.DIR_KEY); },

  /** 公開フォルダを選ぶ（ボタンの操作の中で呼ぶ）。index.html のないフォルダなら、warn に true を返す */
  async choose() {
    const h = await window.showDirectoryPicker({ id: 'shushoku-share', mode: 'readwrite' });
    await this._put(this.DIR_KEY, h);
    let hasApp = true;
    try { await h.getFileHandle('index.html'); } catch (e) { hasApp = false; }
    return { handle: h, hasApp };
  },

  /** 公開した最後の時刻（フォルダの中のファイルから。許可がないとき、ファイルがないときは null） */
  async publishedAt(h) {
    try {
      if (!await Backup.allowed(h, false)) return null;
      const f = await (await h.getFileHandle(this.FILE)).getFile();
      return new Date(f.lastModified);
    } catch (e) { return null; }
  },

  /** 閲覧のパスワード（設定）から作った鍵。パスワードが変わるまで使い回す。未設定なら null */
  async viewerCrypt() {
    const p = ((Store.data && Store.data.settings || {}).account || {}).viewerPass || '';
    if (!p) return null;
    if (!this._vc || this._vcPass !== p) { this._vc = await Crypt.setup(p); this._vcPass = p; }
    return this._vc;
  },

  VIEWER_FILE: 'Polare 閲覧.html',
  /** 閲覧用の1ファイルの HTML（tools/make_viewer.py が作る site/viewer-bundle.js の中身）。必要になったときだけ読む */
  viewerHtml() {
    if (window.POLARE_VIEWER_HTML) return Promise.resolve(window.POLARE_VIEWER_HTML);
    return new Promise(resolve => {
      const s = document.createElement('script');
      s.src = 'viewer-bundle.js';
      s.onload = () => { s.remove(); resolve(window.POLARE_VIEWER_HTML || null); };
      s.onerror = () => { s.remove(); resolve(null); };
      document.head.appendChild(s);
    });
  },
  /** 公開先に「Polare 閲覧.html」を書く。同じ版がもうあれば書かない（約2MB あるので、保存のたびには書かない） */
  async writeViewerHtml(h) {
    try {
      const mark = `data-polare-version="${APP.version}"`;
      try {
        const f = await (await h.getFileHandle(this.VIEWER_FILE)).getFile();
        const head = await (f.slice ? f.slice(0, 400) : f).text();
        if (head.slice(0, 400).includes(mark)) return false;
      } catch (e) { /* まだない */ }
      const html = await this.viewerHtml();
      if (!html) return false;
      const w = await (await h.getFileHandle(this.VIEWER_FILE, { create: true })).createWritable();
      await w.write(html);
      await w.close();
      return true;
    } catch (e) { console.warn('閲覧用の HTML を書けませんでした', e); return false; }
  },

  /** 保存したあとに呼ぶ。公開データ（閲覧のパスワードで暗号化したデータ）を書く。
      閲覧のパスワードが未設定・公開フォルダが未設定なら何もしない（null） */
  async after(body, ask = true) {
    if (Store.readOnly || !this.supported()) return null;
    const vc = await this.viewerCrypt();
    if (!vc) return null;
    const h = await this.folder();
    if (!h) return null;
    if (!await Backup.allowed(h, ask)) {
      if (!ask) return 'perm';
      UI.toast('共有フォルダに書き込めませんでした。「設定」の共有で、フォルダを選び直してください', 'warn'); return null;
    }
    const at = new Date().toISOString();
    const payload = JSON.stringify(await Crypt.encrypt(Store.data, vc));
    const text = `/* Polare 就職選考：共有データ（閲覧用。閲覧のパスワードで暗号化）。編集しないでください */\nwindow.SHARED_DATA={"savedAt":${JSON.stringify(at)},"version":${JSON.stringify(APP.version)},"payload":${payload}};\n`;
    try {
      const fh = await h.getFileHandle(this.FILE, { create: true });
      const w = await fh.createWritable();
      await w.write(text);
      await w.close();
      this.lastAt = at;
      await this.writeViewerHtml(h);
      UI.toast('共有フォルダに公開しました');
      return at;
    } catch (e) {
      console.warn('共有フォルダへの公開に失敗', e);
      UI.toast('共有フォルダへの公開に失敗しました（' + (e.message || e.name) + '）', 'warn');
      return null;
    }
  },

  /* ---------------- 見る人 ---------------- */

  /** shared-data.js を読み込み直す（キャッシュを避けるため、毎回違う URL にする）。なければ null */
  _load() {
    return new Promise(resolve => {
      try { delete window.SHARED_DATA; } catch (e) { window.SHARED_DATA = undefined; }
      const s = document.createElement('script');
      s.src = this.FILE + '?t=' + Date.now();
      s.onload = () => { s.remove(); resolve(window.SHARED_DATA || null); };
      s.onerror = () => { s.remove(); resolve(null); };
      document.head.appendChild(s);
    });
  },

  /** 公開されたデータを、ログインで作った鍵で開く。鍵が合わない（閲覧のパスワードが変わった）ときは null */
  async _open(sh) {
    const p = sh.payload;
    if (!Crypt.isEnc(p) || !this.crypt) return null;
    try { return await Crypt.openWith(p, this.crypt); }
    catch (e) {
      if (Date.now() - this._warnAt > 60000) { this._warnAt = Date.now(); UI.toast('閲覧のパスワードが変わりました。ログアウトして、新しいパスワードで入り直してください', 'warn'); }
      return null;
    }
  },

  _stamp(iso) {
    const d = new Date(iso), z = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`;
  },

  _bar() {
    $('#fileName').textContent = '共有データ（閲覧専用）';
    const st = $('#saveState');
    if (this.waiting) { st.textContent = `新しい版を受け取っています（v${this.waiting}。しばらくしても変わらないときは、閉じて開き直してください）`; st.className = 'save-state is-dirty'; return; }
    st.textContent = this.savedAt ? `最終更新 ${this._stamp(this.savedAt)}（自動で更新されます）` : 'まだ公開されていません';
    st.className = 'save-state is-clean';
  },

  _empty() {
    $('#view').innerHTML = `<div class="empty"><p class="empty-title">共有データがまだありません</p>
      <p>管理者が「設定」で閲覧のパスワードと共有フォルダを決めると、保存のたびに、ここに自動で表示されます。<br>この画面は開いたままで大丈夫です（${this.POLL / 1000}秒ごとに確かめます）。</p></div>`;
  },

  /** 閲覧モードの起動（app.js から）。最初のデータが読めたら画面を出し、あとは定期的に確かめる */
  async boot() {
    document.body.classList.add('view-only');
    document.title = 'Polare｜閲覧';
    this._bar();
    try {
      const f = this.first; this.first = null;
      if (f) { this._show(f.sh, f.data, true); this.versionGate(f.sh); }
      else { const sh = await this._load(); if (sh) await this._apply(sh, true); else this._empty(); }
    } catch (e) { console.error(e); UI.toast(e.message || '共有データを読み込めませんでした', 'error'); this._empty(); }
    this._timer = setInterval(() => this.check(), this.POLL);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.check(); });
  },

  async _apply(sh, first) {
    const data = await this._open(sh);
    if (!data) { if (first) this._empty(); return false; }
    this._show(sh, data, first);
    return true;
  },

  _show(sh, data, first) {
    this._text = JSON.stringify(data);
    this.savedAt = sh.savedAt;
    Store.replace(JSON.parse(this._text), '共有データ');
    this._bar();
    if (first) UI.route(); else UI.refresh();
    return true;
  },

  reload: () => location.reload(),
  /** 公開データの版が、このプログラムより新しい（同期でプログラムが届く途中）。開き直すのは同じ版について1回だけ。
      開き直したなら・待っているなら true */
  waiting: null,                   // 閲覧側：受け取り待ちの新しい版
  versionGate(sh) {
    if (!sh || !sh.version || !Updater.newer(sh.version, APP.version)) { this.waiting = null; return false; }
    const key = APP.key('reloadedFor'), at = APP.key('reloadedAt');
    const last = Number(sessionStorage.getItem(at)) || 0;
    if (sessionStorage.getItem(key) !== sh.version || Date.now() - last > 5 * 60000) {   // 同じ版は5分に1回まで開き直す
      sessionStorage.setItem(key, sh.version); sessionStorage.setItem(at, String(Date.now()));
      this.reload(); return true;
    }
    this.waiting = sh.version;          // 待つ間も、データは今のプログラムで見せる
    this._bar();
    return false;
  },


  /** 新しくなっていれば読み込み直す */
  async check() {
    if (this._busy || document.hidden) return;
    if ($('#modalRoot').children.length) return;       // ダイアログを開いている間は、画面を入れ替えない
    this._busy = true;
    try {
      const sh = await this._load();
      if (sh && this.versionGate(sh)) return;
      if (sh && sh.savedAt !== this.savedAt) {
        const first = !this.savedAt;
        if (await this._apply(sh, first) && !first) UI.toast('最新のデータに更新しました');
      }
    } catch (e) { console.warn('共有データの更新に失敗', e); }
    finally { this._busy = false; }
  },

  /** 閲覧専用のときに、データを書き換える操作があった（Store.changed から）。元に戻す */
  reject() {
    if (!this._text) return;
    Store.data = normalizeData(JSON.parse(this._text));
    if (Date.now() - this._warnAt > 3000) { this._warnAt = Date.now(); UI.toast('閲覧専用です。変更は保存されません（元の状態に戻しました）', 'warn'); }
    setTimeout(() => UI.refresh(), 0);
  },
};

