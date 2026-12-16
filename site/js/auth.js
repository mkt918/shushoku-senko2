'use strict';
/* ============================================================
   ログイン（管理者／閲覧）
   - パスワードは役割ごとに1つ。確かめるための情報（ハッシュなど）はどこにも置かず、
     「そのパスワードでデータを開けるか」で確かめる（設計 6章）。
       管理者のパスワード＝データの暗号化のパスワード（保存ファイル・一時保存・バックアップ）
       閲覧のパスワード　＝公開データ（shared-data.js）の暗号化のパスワード（設定で決める）
   - 試す順：このブラウザの一時保存（開けたら管理者）→ 公開データ（開けたら閲覧）。
     閲覧.html（?view=1）から開いたときは、公開データを先に試す。
   - パスワードはメモリにだけ持つ（覚えない）。毎回聞く。
   - ※ アプリの中の「張り紙」。エクスプローラーでファイルを直接いじることは止められない。
       データの中身は暗号化で守られる。
   ============================================================ */

const Auth = {
  role: null,            // 'admin' | 'viewer' | null
  pw: null,              // ログインに使ったパスワード（メモリだけ）
  viewParam: /[?&]view=1(&|$)/.test(location.search) || !!window.POLARE_VIEWER,
  viewOnly: !!window.POLARE_VIEWER,     // 閲覧用の1ファイルの HTML（Polare 閲覧.html）：閲覧としてしか入れない

  /** 暗号化したものを pass で開く。前後の空白を除いたものも試す。開けなければ null */
  async open(enc, pass) {
    if (!enc || pass == null) return null;
    const tries = [...new Set([String(pass), String(pass).trim()])].filter(Boolean);
    for (const p of tries) {
      try { const r = await Crypt.open(enc, p); return Object.assign(r, { pass: p }); } catch (e) { /* 次を試す */ }
    }
    return null;
  },

  /** パスワードでログインを試す。成功すれば役割、だめなら null */
  async tryLogin(pass) {
    const order = this.viewOnly ? ['viewer'] : this.viewParam ? ['viewer', 'admin'] : ['admin', 'viewer'];
    for (const r of order) {
      if (r === 'admin') {
        const saved = Store._readAutosave();
        if (!saved || !saved.enc) continue;
        const o = await this.open(saved.enc, pass);
        if (!o) continue;
        this._enter('admin', o.pass);
        Store.crypt = o.c;
        Store.data = normalizeData(o.data);
        Store.fileName = saved.fileName || '';
        Store.dirty = !!saved.dirty;
        Store.fileStamp = saved.fileStamp || null;
        Store.restored = saved;
        return 'admin';
      }
      const pre = Share.preloaded; Share.preloaded = null;    // 起動アニメーションのあいだに読んでおいたもの（最初の1回だけ使う）
      const sh = pre || await Share._load();
      if (!sh || !Crypt.isEnc(sh.payload)) continue;
      const o = await this.open(sh.payload, pass);
      if (!o) continue;
      this._enter('viewer', o.pass);
      Share.crypt = o.c;
      Share.first = { sh, data: o.data };
      return 'viewer';
    }
    return null;
  },

  _enter(role, pass) { this.role = role; this.pw = pass; Store.readOnly = role === 'viewer'; },

  /** 新しい管理者のパスワードを決めて、鍵を作る（2回入力）。取り消したら false */
  async newAdminPass(message) {
    const pass = await UI.askPassword({ title: '管理者のパスワードを決める', twice: true, ok: '決める', message: message + '\n\nこのパスワードでデータを暗号化します。忘れると、データは二度と開けません。紙に書いて、決められた場所に保管してください。' });
    if (pass == null) return false;
    Store.crypt = await Crypt.setup(pass);
    this._enter('admin', pass);
    return true;
  },

  /** ［管理者として、データファイルを開く］ */
  async openFileAsAdmin() {
    if (!await Store.open()) return false;
    if (!Store.crypt) {
      if (!await this.newAdminPass('このファイルは暗号化されていません。')) { Store.data = blankData(); Store.fileName = ''; return false; }
      Store._writeAutosave();             // 決めたらすぐ、暗号化した一時保存を書く
    }
    if (!this.role) this._enter('admin', this.pw);
    Store.dirty = true;
    return true;
  },

  /** ［はじめて使う］：年度 → 管理者のパスワード → 保存先 */
  async startNew() {
    const y = currentNendo();
    const yes = await UI.confirm(`${nendoLabel(y)}のデータを、新しく作ります。\n（すでに保存したデータがあるときは、［管理者として、データファイルを開く］を使ってください）`, { ok: '新しく作る' });
    if (!yes) return false;
    if (!await this.newAdminPass('新しいデータの管理者のパスワードを決めます。')) return false;
    Store.replace(blankData(y));
    Store.dirty = true;
    try { await Store.saveAs(); } catch (e) { console.warn(e); }   // 保存先を選ばなかったときは、あとで上の帯から決める
    return true;
  },

  /** ログアウト：鍵とデータをメモリから捨てる */
  reload: () => location.reload(),
  logout() {
    clearTimeout(Store._timer); Store._timer = null;      // 閉じるときの一時保存の書き込みを止める（鍵を捨てたあとに書かない）
    if (typeof AutoSave !== 'undefined') AutoSave.reset();
    this.role = null; this.pw = null; Store.crypt = null;
    this.reload();
  },

  /** ログイン画面。成功したら start(役割) を呼ぶ */
  gate(start) {
    const el = document.createElement('div');
    el.id = 'authGate';
    const hasB1 = !!Store._readAutosave();
    const fresh = !hasB1 && !this.viewParam && !Share.preloaded;     // このパソコンで初めて：まだ何のデータもない
    const lead = this.viewParam || (!hasB1 && Share.preloaded) ? '閲覧のパスワード（管理者から聞いたもの）を入れてください。' : 'パスワードを入れてください（管理者・閲覧のどちらも、ここから入ります）。';
    el.innerHTML = `
      <form class="auth-box" autocomplete="off">
        <div class="auth-mark">就</div>
        <h1>Polare</h1>
        <p class="auth-sub">就職選考 統合管理</p>
        <div id="loginWelcome" hidden>
          <p class="auth-lead">このパソコンで初めて開きました。下のどちらかを選んでください。</p>
          <p class="auth-first"><b>初期のパスワードはありません。</b>管理者は最初に、自分でパスワードを決めます。そのパスワードがデータを守る鍵になります。</p>
        </div>
        <div id="loginPwBox">
          <p class="auth-lead">${lead}</p>
          <input type="password" id="loginPw" aria-label="パスワード" autocomplete="off" autofocus>
          <button type="submit" class="btn btn-primary" id="loginGo">開く</button>
          <p class="auth-err" id="loginErr" role="alert"></p>
        </div>
        <div class="auth-more" id="loginMore" hidden>
          <p class="auth-note" id="loginMoreNote">このパソコンで初めて管理者として使うときや、一時保存を消したときは、保存したデータファイルを開いてください。</p>
          <div class="auth-choices">
            <button type="button" class="btn auth-choice" id="loginNew"><b>はじめて使う</b><span>データがまだないとき。管理者のパスワードを決めて、新しく始めます</span></button>
            <button type="button" class="btn auth-choice" id="loginOpenFile"><b>これまでのデータファイルを開く</b><span>保存してある .json（元の版のものも）を選びます。管理者として入ります</span></button>
          </div>
        </div>
        <button type="button" class="auth-link" id="loginAsViewer" hidden>閲覧のパスワードを聞いている先生は、こちらからパスワードを入れてください</button>
        <p class="auth-note">データは暗号化されています。パスワードを忘れると開けません。</p>
      </form>`;
    document.body.appendChild(el);
    const pw = el.querySelector('#loginPw'), err = el.querySelector('#loginErr'), go = el.querySelector('#loginGo');
    const done = role => { el.remove(); start(role); };
    const showMore = () => { if (!this.viewOnly) el.querySelector('#loginMore').hidden = false; };
    if (!hasB1 && !this.viewParam) showMore();   // このブラウザに一時保存がない：ファイルから入る道を最初から見せる
    if (this.viewOnly) {   // 閲覧用の HTML：管理者の入口は出さない
      el.querySelector('#loginMore').hidden = true;
      if (!Share.preloaded) err.textContent = 'このフォルダに公開データ（shared-data.js）がまだありません。管理者が公開するのを待ってください。';
    }
    if (fresh) {   // 初めて：パスワードの欄は隠し、2つの入口を大きく見せる（閲覧の先生はリンクから欄を出す）
      el.querySelector('#loginWelcome').hidden = false;
      el.querySelector('#loginPwBox').hidden = true;
      el.querySelector('#loginMoreNote').hidden = true;
      el.querySelector('#loginNew').classList.add('btn-primary');
      const asViewer = el.querySelector('#loginAsViewer');
      asViewer.hidden = false;
      asViewer.addEventListener('click', () => { el.querySelector('#loginPwBox').hidden = false; asViewer.hidden = true; pw.focus(); });
    }
    let fails = 0;
    el.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      if (go.disabled) return;
      go.disabled = true; err.textContent = '確かめています…';
      const role = await this.tryLogin(pw.value);
      if (role) { done(role); return; }
      fails++;
      err.textContent = 'パスワードが違います。';
      pw.value = ''; pw.focus();
      showMore();
      if (fails >= 3) {   // 続けて間違えたら、少し待たせる
        let s = 5; err.textContent = `パスワードが違います。${s}秒お待ちください。`;
        const t = setInterval(() => { s--; if (s <= 0) { clearInterval(t); go.disabled = false; err.textContent = 'パスワードが違います。'; } else err.textContent = `パスワードが違います。${s}秒お待ちください。`; }, 1000);
      } else go.disabled = false;
    });
    const guard = fn => async () => { try { if (await fn()) done('admin'); } catch (e) { console.error(e); err.textContent = e.message || 'うまくいきませんでした。'; } };
    el.querySelector('#loginOpenFile').addEventListener('click', guard(() => this.openFileAsAdmin()));
    el.querySelector('#loginNew').addEventListener('click', guard(() => this.startNew()));
    setTimeout(() => { if (!fresh) pw.focus(); }, 0);
  },
};
