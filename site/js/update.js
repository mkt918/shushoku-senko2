'use strict';
/* ============================================================
   自動更新（設計 10章）。管理者だけが行う。
   - 管理者でログインしたあと、1日に1回、GitHub の Releases に新しい版があるか確かめる（通信はここだけ。データは送らない）。
   - 新しい版があれば知らせ、管理者が［更新する］を押したら、そのタグのファイルを一覧（site/files.json）どおりに全部取ってきて、
     ハッシュを照合してから、プログラムのフォルダ（起動.bat と site が入っているフォルダ）を入れ替える。
     1つでも合わなければ、何も書かない。入れ替える前のファイルは「前の版」フォルダに写す。
   - 同期フォルダを2台が同時に書き換えないよう、書いている間は「更新中.txt」を置く（10分たったものは止まった残りとみなす）。
   - 途中で止まったら、次に管理者でログインしたとき［前の版に戻す］を出す。
   ============================================================ */

const Updater = {
  REPO: 'mkt918/shushoku-senko2',
  DIR_KEY: 'programDir',
  LIST: 'site/files.json',
  LOCK: '更新中.txt',
  PREV: '前の版',
  STALE_MS: 10 * 60 * 1000,
  fetch: url => fetch(url, { cache: 'no-store' }),
  reload: () => location.reload(),

  // Web（https://…github.io）で開いているときは、プログラムの更新は要らない（開くたびに最新）。ファイルの置き換えもしない
  web: location.protocol !== 'file:',

  available: null,       // { tag, version }：新しい版があるとき
  checkedAt: null,
  error: '',

  _num(v) { return String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0); },
  /** a が b より新しい版か（'0.10.0' > '0.9.9'。先頭の v は無視） */
  newer(a, b) {
    const x = this._num(a), y = this._num(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  },

  /** いちばん新しい Release。ない（404）・回数の上限（403）・つながらないときは null */
  async latest() {
    try {
      const r = await this.fetch(`https://api.github.com/repos/${this.REPO}/releases/latest`);
      if (!r.ok) return null;
      const j = await r.json();
      return j && j.tag_name ? { tag: j.tag_name, version: String(j.tag_name).replace(/^v/i, '') } : null;
    } catch (e) { return null; }
  },

  /** 管理者のログイン後に呼ぶ。1日に1回だけ確かめる（force で今すぐ） */
  async autoCheck(force = false) {
    if (this.web || Auth.role !== 'admin') return null;
    const key = APP.key('updateCheckedAt'), today = todayISO();
    if (!force && localStorage.getItem(key) === today) return this.available;
    localStorage.setItem(key, today);
    this.checkedAt = new Date();
    const l = await this.latest();
    this.available = l && this.newer(l.version, APP.version) ? l : null;
    this.render();
    return this.available;
  },

  raw(tag, path) { return `https://raw.githubusercontent.com/${this.REPO}/${tag}/${encodeURI(path)}`; },

  /** 取ってきた中身に、一覧の変換（改行・BOM・版の差し込み）を当てる。tools/make_files_json.py の transform と同じ */
  async transform(bytes, e, ver) {
    if (!(e.eol || e.bom || e.fill)) return bytes;
    let t = new TextDecoder().decode(bytes).replace(/^﻿/, '').replace(/\r\n/g, '\n');
    if (e.fill === 'version') t = t.split('{VERSION}').join('v' + ver);
    if (e.eol === 'crlf') t = t.replace(/\n/g, '\r\n');
    const b = new TextEncoder().encode(t);
    if (!e.bom) return b;
    const out = new Uint8Array(b.length + 3); out.set([0xef, 0xbb, 0xbf]); out.set(b, 3);
    return out;
  },
  async sha(bytes) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2, '0')).join(''); },

  /** プログラムのフォルダ（起動.bat と site/index.html と site/files.json があるフォルダ）。ask なら、なければ選ばせる */
  async folder(ask) {
    let h = await Share._get(this.DIR_KEY);
    if (!h && ask) {
      h = await window.showDirectoryPicker({ id: 'shushoku-program', mode: 'readwrite' });
      for (const p of ['起動.bat', 'site/index.html', this.LIST]) {
        if (await this._read(h, p) == null) throw new Error('「起動.bat」と「site」フォルダが入っているフォルダ（Polare 就職選考）を選んでください。');
      }
      await Share._put(this.DIR_KEY, h);
    }
    if (h && !await Backup.allowed(h, ask)) throw new Error('プログラムのフォルダに書き込む許可がありません。');
    return h;
  },
  forget() { return Share._del(this.DIR_KEY); },

  async _dir(root, parts, create) { let d = root; for (const p of parts) d = await d.getDirectoryHandle(p, { create }); return d; },
  async _read(root, path, asBytes) {
    try {
      const s = path.split('/'), name = s.pop();
      const f = await (await (await this._dir(root, s, false)).getFileHandle(name)).getFile();
      return asBytes ? new Uint8Array(await f.arrayBuffer()) : await f.text();
    } catch (e) { return null; }
  },
  async _write(root, path, data) {
    const s = path.split('/'), name = s.pop();
    const w = await (await (await this._dir(root, s, true)).getFileHandle(name, { create: true })).createWritable();
    await w.write(data);
    await w.close();
  },
  async _remove(root, path, recursive = false) {
    try { const s = path.split('/'), name = s.pop(); await (await this._dir(root, s, false)).removeEntry(name, { recursive }); return true; } catch (e) { return false; }
  },

  half() { try { return JSON.parse(localStorage.getItem(APP.key('updateHalf')) || 'null'); } catch (e) { return null; } },

  /** 入れ替える。'done' | 'busy'（ほかの PC が更新中）| 'failed'（this.error に理由） */
  async apply() {
    this.error = '';
    const av = this.available || await this.latest();
    if (!av) { this.error = '新しい版が見つかりません。'; return 'failed'; }
    let root;
    try { root = await this.folder(true); } catch (e) { this.error = e.message; return 'failed'; }
    const lock = await this._read(root, this.LOCK);
    if (lock) {
      let at = 0; try { at = Date.parse(JSON.parse(lock).at) || 0; } catch (e) { /* 読めない印は古いとみなす */ }
      if (Date.now() - at < this.STALE_MS) return 'busy';
    }
    const id = uid();
    await this._write(root, this.LOCK, JSON.stringify({ at: new Date().toISOString(), id }));
    try {
      // 1. 新しい版を全部取ってきて、照合する（ここまでは何も書かない）
      const lr = await this.fetch(this.raw(av.tag, this.LIST));
      if (!lr.ok) throw new Error('ファイルの一覧を取ってこられませんでした（' + lr.status + '）。');
      const listText = await lr.text();
      const list = JSON.parse(listText);
      const got = [];
      for (const e of list.files) {
        const r = await this.fetch(this.raw(av.tag, e.src || e.path));
        if (!r.ok) throw new Error(`「${e.path}」を取ってこられませんでした（${r.status}）。`);
        const b = await this.transform(new Uint8Array(await r.arrayBuffer()), e, list.version);
        if (b.length !== e.size || await this.sha(b) !== e.sha256) throw new Error(`「${e.path}」の中身が一覧と一致しません（壊れているか、途中で変わりました）。何も書き換えていません。`);
        got.push([e.path, b]);
      }
      // 2. 今のファイルを「前の版」に写す
      const oldText = await this._read(root, this.LIST);
      let oldPaths = [];
      try { oldPaths = JSON.parse(oldText).files.map(e => e.path); } catch (e) { oldPaths = got.map(([p]) => p); }
      await this._remove(root, this.PREV, true);
      for (const p of [...oldPaths, this.LIST]) {
        const b = await this._read(root, p, true);
        if (b != null) await this._write(root, this.PREV + '/' + p, b);
      }
      // 3. 書き換える（途中で止まったら、次のログインで前の版に戻せるよう印を付けておく）
      localStorage.setItem(APP.key('updateHalf'), JSON.stringify({ at: new Date().toISOString(), from: APP.version, to: list.version, paths: got.map(([p]) => p) }));
      for (const [p, b] of got) await this._write(root, p, b);
      await this._write(root, this.LIST, listText);
      const keep = new Set(got.map(([p]) => p));
      for (const p of oldPaths) if (!keep.has(p)) await this._remove(root, p);
      localStorage.removeItem(APP.key('updateHalf'));
      this.available = null;
      return 'done';
    } catch (e) {
      console.warn('更新に失敗', e);
      this.error = e.message || String(e);
      return 'failed';
    } finally {
      const now = await this._read(root, this.LOCK);
      try { if (now && JSON.parse(now).id === id) await this._remove(root, this.LOCK); } catch (e) { /* 何もしない */ }
    }
  },

  /** 「前の版」フォルダから戻す */
  async rollback() {
    this.error = '';
    try {
      const root = await this.folder(true);
      const prevList = await this._read(root, this.PREV + '/' + this.LIST);
      if (!prevList) throw new Error('「前の版」フォルダが見つかりません。');
      const oldPaths = JSON.parse(prevList).files.map(e => e.path);
      for (const p of oldPaths) { const b = await this._read(root, this.PREV + '/' + p, true); if (b != null) await this._write(root, p, b); }
      await this._write(root, this.LIST, prevList);
      const h = this.half(), old = new Set(oldPaths);
      for (const p of (h && h.paths) || []) if (!old.has(p)) await this._remove(root, p);
      localStorage.removeItem(APP.key('updateHalf'));
      return 'done';
    } catch (e) { this.error = e.message || String(e); return 'failed'; }
  },

  /** 管理者でログインしたあと（app.js）。途中で止まった更新があれば知らせ、1日1回の確認をする */
  async onLogin() {
    if (this.web) return;
    this.render();
    if (!this.half()) this.autoCheck().catch(e => console.warn(e));
  },

  /** 上の帯の知らせ（#updateBox） */
  render() {
    const el = $('#updateBox'); if (!el) return;
    if (Auth.role !== 'admin') { el.innerHTML = ''; return; }
    if (this.half()) {
      el.innerHTML = '<span class="upd-msg upd-warn">前回の更新が途中で止まっています</span><button class="btn btn-sm btn-primary" id="updRollback">前の版に戻す</button>';
      $('#updRollback').addEventListener('click', () => this.ui('rollback'));
    } else if (this.available) {
      el.innerHTML = `<span class="upd-msg">新しい版 v${esc(this.available.version)} があります</span><button class="btn btn-sm btn-primary" id="updApply">更新する</button>`;
      $('#updApply').addEventListener('click', () => this.ui('apply'));
    } else el.innerHTML = '';
  },

  /** ボタンから：確かめて、実行して、結果を知らせる */
  async ui(kind) {
    if (kind === 'apply') {
      if (!await UI.confirm(`新しい版 v${this.available ? this.available.version : ''} に更新します。\nプログラムのフォルダのファイルを入れ替え、終わったら画面を開き直します。\n（データファイルと公開データは書き換えません。入れ替える前のファイルは「前の版」フォルダに残します）`, { ok: '更新する' })) return;
      UI.toast('更新しています…');
      const r = await this.apply();
      if (r === 'done') { UI.toast('更新しました。開き直します', 'ok'); setTimeout(() => this.reload(), 1200); return; }
      if (r === 'busy') { UI.toast('ほかのパソコンで更新しているところです。しばらくしてから、もう一度押してください', 'warn'); return; }
      await UI.modal({ title: '更新できませんでした', body: `<p class="confirm-msg">${esc(this.error)}</p><p class="sub">今の版のまま使えます。${this.half() ? '途中で止まったので、上の帯の［前の版に戻す］を押してください。' : ''}</p>` });
      this.render();
      return;
    }
    const r = await this.rollback();
    if (r === 'done') { UI.toast('前の版に戻しました。開き直します', 'ok'); this.render(); setTimeout(() => this.reload(), 1200); return; }
    await UI.modal({ title: '前の版に戻せませんでした', body: `<p class="confirm-msg">${esc(this.error)}</p><p class="sub">「前の版」フォルダの中身を、手で元の場所に写してください。</p>` });
  },
};
