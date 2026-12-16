'use strict';
/* ============================================================
   自動保存（設計 7章）
   - 変更（Store.changed）のたびに時計を進め、入力が IDLE_MS 止まったら、または最初の変更から MAX_MS たったら、
     開いているデータファイルに上書きする（管理者のパスワードで暗号化したまま。続けてバックアップと公開データも）。
   - 自動では何も聞かない：保存先がない・書き込みの許可がないときは、上の帯で知らせてボタンを出す。
   - 書く前に、ファイルが別の場所（ほかの PC・OneDrive）で変わっていないか確かめる。変わっていれば止めて選ばせる。
     更新日時・大きさが違っても、中身が最後に読んだ・書いたものと同じなら、変わっていないとみなす。
   - 書き込みの失敗（OneDrive の同期中など）は RETRY_MS あけて、合わせて RETRIES 回まで試す。
   ============================================================ */

const AutoSave = {
  IDLE_MS: 5000,
  MAX_MS: 60000,
  RETRY_MS: 30000,
  RETRIES: 3,

  state: 'saved',        // saved | pending | writing | nofile | denied | retry | failed | conflict
  savedAt: null,
  error: '',
  needPerm: false,       // 共有・バックアップのフォルダに、許可が要る（自動保存の中では聞けない）
  gen: 0,                // 別のデータを開くたびに進む（書いている途中の保存を止める）
  _idle: null, _max: null, _writing: false, _again: false, _tries: 0,

  _set(s) { this.state = s; if (typeof UI !== 'undefined' && $('#saveState')) UI.renderFileBar(); },
  _clear() { clearTimeout(this._idle); clearTimeout(this._max); this._idle = this._max = null; },

  /** 別のデータを開いたときなど：待ちと失敗の数を捨てる */
  reset() { this._clear(); this.gen++; this._again = false; this._tries = 0; this.error = ''; this.state = 'saved'; },

  /** 変更があった（Store.changed から） */
  touch() {
    if (Store.readOnly || this.state === 'conflict') return;
    if (!Store.fileHandle) { this._set('nofile'); return; }
    if (this._writing) { this._again = true; return; }
    if (this.state !== 'retry') this._set('pending');
    clearTimeout(this._idle);
    this._idle = setTimeout(() => this._run(false), this.IDLE_MS);
    if (!this._max) this._max = setTimeout(() => this._run(false), this.MAX_MS);
  },

  /** 待たずに書く（［今すぐ保存］・Ctrl+S・［自動保存を再開］。ボタンの操作の中なので、許可を聞ける） */
  flush() { this._tries = 0; return this._run(true); },

  async _hash(text) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  },

  /** ファイルを読んだ・書いたあとに、その印を覚える（B1 の付帯情報にも入る） */
  async remember(h, text) {
    try {
      const f = await h.getFile();
      Store.fileStamp = { lastModified: f.lastModified, size: f.size, hash: await this._hash(text) };
    } catch (e) { Store.fileStamp = null; }
  },

  /** ファイルが、覚えた印のときから変わったか。'same' | 'changed' | 'unknown'（印がない・読めない） */
  async checkStamp() {
    const s = Store.fileStamp, h = Store.fileHandle;
    if (!s || !h) return 'unknown';
    let f;
    try { f = await h.getFile(); } catch (e) { return 'unknown'; }
    if (f.lastModified === s.lastModified && f.size === s.size) return 'same';
    return (await this._hash(await f.text())) === s.hash ? 'same' : 'changed';
  },

  async _run(manual) {
    this._clear();
    if (Store.readOnly) return false;
    if (this._writing) { this._again = true; return false; }
    const h = Store.fileHandle, gen = this.gen;
    if (!h) { this._set('nofile'); return false; }
    // 待っている間に別のデータを開いた（保存先・データ・鍵が変わった）ら、古い保存先には書かない
    const stale = () => this.gen !== gen || Store.fileHandle !== h;
    let p = 'granted';
    try {
      if (h.queryPermission) p = await h.queryPermission({ mode: 'readwrite' });
      if (p !== 'granted' && manual && h.requestPermission) p = await h.requestPermission({ mode: 'readwrite' });
    } catch (e) { p = 'denied'; }
    if (stale()) return false;
    if (p !== 'granted') { this._set('denied'); return false; }
    this._writing = true;
    this._set('writing');
    let ok = false;
    try {
      if (await this.checkStamp() === 'changed') {
        this._writing = false;
        if (stale()) return false;
        if (!Store.dirty) { await this._reload(); return true; }   // こちらに未保存がなければ、新しいファイルを読み直すだけ
        this._set('conflict'); this._conflict(); return false;
      }
      if (stale()) return false;
      const rev = Store.rev;
      const body = await Store._payload();
      if (stale()) return false;
      const w = await h.createWritable();
      await w.write(body);
      await w.close();
      if (stale()) return false;
      await this.remember(h, body);
      this._tries = 0; this.error = '';
      this.savedAt = new Date();
      Store.lastMode = 'file';
      if (Store.rev === rev) Store._saved();
      else { Store.lastSavedAt = new Date(); Store._writeAutosave(); Store.emit(); this._again = true; }   // 書いている間に変わった：未保存のまま、もう一度書く
      Store._backup(body, false).then(rs => { if (rs.includes('perm') && !this.needPerm) { this.needPerm = true; this._set(this.state); } });
      this._set('saved');
      ok = true;
    } catch (e) {
      if (stale()) return false;
      console.warn('自動保存に失敗', e);
      if (typeof Store._log === 'function') Store._log('自動保存に失敗：' + (e.name || '') + ' ' + (e.message || ''));
      this.error = `${e.name || ''} ${e.message || ''}`.trim();
      this._tries++;
      if (this._tries >= this.RETRIES) this._set('failed');
      else { this._set('retry'); this._idle = setTimeout(() => this._run(false), this.RETRY_MS); }
    } finally {
      this._writing = false;
      if (this._again) { this._again = false; if (this.state === 'saved') this.touch(); }
    }
    return ok;
  },

  /** 上の帯の［共有・バックアップの許可］：ボタンの中で許可を聞いて、公開とバックアップをやり直す */
  async grantFolders() {
    const rs = await Store._backup(await Store._payload(), true);
    this.needPerm = rs.includes('perm');
    this._set(this.state);
  },

  /** ファイルが別の場所で変わっていた。自動保存を止めて選ばせる */
  async _conflict() {
    const name = Store.fileName || 'データファイル';
    const r = await UI.modal({
      title: 'ファイルが別の場所で変更されています',
      body: `<p class="confirm-msg">「${esc(name)}」は、このパソコンで最後に読んだ・保存したあとに、別の場所（ほかのパソコンなど）で変更されています。<br>上書きしないよう、自動保存を止めました。</p><p class="sub">どちらを残すか選んでください。迷ったら［別の名前で保存する］で、この画面の内容を別のファイルに残してください。</p>`,
      buttons: [{ label: 'ファイルを開き直す（この画面の変更は捨てる）', value: 'reload' }, { label: '別の名前で保存する', value: 'as' }, { label: 'こちらで上書きする', kind: 'primary', value: 'over' }],
    });
    if (r === 'reload') { await this._reload(); return; }
    if (r === 'over') { Store.fileStamp = null; this.state = 'pending'; await this._run(true); return; }
    if (r === 'as') { if (await Store.saveAs()) this._set('saved'); return; }
    // 閉じた：止めたまま（上の帯の［もう一度確かめる］から選び直せる）
  },

  async _reload() {
    const h = Store.fileHandle;
    const f = await h.getFile();
    await Store._loadText(await f.text(), h.name, h);
    this.reset();
    this._set('saved');
    if (typeof UI !== 'undefined' && $('#view')) UI.refresh();
  },

  /** 管理者でログインしたあと（app.js）：保存先を戻し、ファイルのほうが新しければ読み直す（設計 6.2 の 1） */
  async onLogin() {
    if (!Store.fileHandle) await Store.restoreHandle();
    const h = Store.fileHandle;
    if (!h) { if (Store.dirty) this._set('nofile'); return; }
    let p = 'granted';
    try { if (h.queryPermission) p = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { p = 'denied'; }
    if (p !== 'granted') { this._set('denied'); return; }    // 許可を聞けるのはボタンの中だけ。［自動保存を再開］で、ファイルのほうが新しくないかも確かめる
    if (await this.checkStamp() !== 'changed') { if (Store.dirty) this.touch(); return; }
    if (!Store.dirty) { await this._reload(); UI.toast('保存先のファイルのほうが新しかったので、ファイルを読み直しました'); return; }
    this._set('conflict');
    const r = await UI.modal({
      title: '保存先のファイルのほうが新しくなっています',
      body: `<p class="confirm-msg">「${esc(Store.fileName)}」は、このパソコンで最後に作業したあとに、別の場所で変更されています。<br>このパソコンには、ファイルに保存できていない変更も残っています。</p>`,
      buttons: [{ label: 'このパソコンの内容で続ける（自動保存は止めたまま）', value: 'keep' }, { label: 'ファイルを読み直す（このパソコンの変更は捨てる）', kind: 'primary', value: 'reload' }],
    });
    if (r === 'reload') await this._reload();
  },
};
