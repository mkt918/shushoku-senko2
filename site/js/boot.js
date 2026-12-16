'use strict';
/* ============================================================
   起動アニメーション（#splash。index.html に置いてあるので、スクリプトを読む前から出る）
   - 最低 MIN_MS は見せ、そのあいだに下準備を並べて進める：
       db       … IndexedDB（保存先・フォルダの覚え）を開いておく
       autosave … このブラウザの一時保存を読んでおく（ログインで使う）
       shared   … 公開データ（shared-data.js）を読み込んでおく（閲覧のログインで使う。一時保存がある PC では読まない）
   - 終わったら FADE_MS で消して、ログイン画面へ（app.js）。
   - 動きを減らす設定（prefers-reduced-motion）のときは、待たずに下準備だけ。
   ============================================================ */

const Boot = {
  MIN_MS: 900,
  FADE_MS: 350,
  done: {},              // 終わった下準備（テストと「保存のテスト」の手がかり）
  ms: 0,                 // アニメーションを出していた時間

  reduced() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } },

  async _task(name, fn) {
    try { await fn(); } catch (e) { console.warn('起動の下準備に失敗：' + name, e); }
    this.done[name] = true;
  },

  start() {
    const el = document.getElementById('splash');
    const t0 = performance.now();
    const tasks = Promise.all([
      this._task('db', () => Watch._db()),
      this._task('autosave', () => { Store._readAutosave(); }),
      // 公開データは、閲覧として開いたときと、この PC に管理者の一時保存がないときだけ読む（管理者の PC で無駄に読まない）
      this._task('shared', async () => { if (Auth.viewParam || !Store._readAutosave()) Share.preloaded = await Share._load(); }),
    ]);
    if (!el) return tasks;
    const wait = this.reduced() ? 0 : this.MIN_MS;
    return Promise.all([tasks, new Promise(r => setTimeout(r, wait))]).then(() => new Promise(resolve => {
      this.ms = performance.now() - t0;
      el.classList.add('splash-out');
      setTimeout(() => { el.hidden = true; el.parentNode && el.parentNode.removeChild(el); resolve(); }, this.reduced() ? 0 : this.FADE_MS);
    }));
  },
};
