'use strict';
/* ============================================================
   起動
   ============================================================ */
// js/update.js が読み込めなかったとき（ファイルが欠けた・ウイルス対策ソフトに消された）も、ホームや設定を動かす。
// 更新の操作は、入れ直しを頼む知らせだけにする
if (typeof Updater === 'undefined') {
  const MISSING = '更新の部品（site/js/update.js）が見つかりません。最新の Polare.zip をダウンロードして、プログラムを入れ直してください。';
  window.Updater = {
    missing: true, available: null, DIR_KEY: 'programDir',
    newer(a, b) {
      const n = v => String(v || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
      const x = n(a), y = n(b);
      for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
      return false;
    },
    onLogin() { const el = $('#updateBox'); if (el) el.innerHTML = '<span class="upd-msg upd-warn">更新の部品が見つかりません（設定 → 更新）</span>'; },
    render() {},
    async autoCheck() { UI.toast(MISSING, 'warn'); return null; },
    async ui() { UI.toast(MISSING, 'warn'); },
    async forget() {},
    async folder() { throw new Error(MISSING); },
  };
}

function main(role) {
  document.body.classList.remove('locked');      // ログインしたので、メニューの画面を見せる
  if (!Store.data) Store.data = blankData();      // 閲覧は、共有データを読み込むまで空のデータで画面を作る
  UI.renderNav();
  UI.renderFileBar();
  Store.on(() => UI.renderFileBar());

  const guard = async fn => {
    try { await fn(); }
    catch (e) { console.error(e); UI.toast(e.message || '処理に失敗しました', 'error'); }
  };

  $('#btnOpen').addEventListener('click', () => guard(async () => {
    if (Store.dirty && !await UI.confirm('保存していない変更があります。\n別のファイルを開くと、その変更は失われます。', { ok: '開く', danger: true })) return;
    if (await Store.open()) { UI.refresh(); UI.toast(`「${Store.fileName}」を開きました`); }
  }));
  $('#btnSave').addEventListener('click', () => guard(async () => {
    if (await Store.save()) UI.toast(Store.lastMode === 'download' ? `「${Store.fileName}」をダウンロードしました（ダウンロードフォルダ。上書きではなく、新しいファイルです）` : `「${Store.fileName}」に保存しました`, Store.lastMode === 'download' ? 'warn' : 'ok');
  }));
  $('#btnSaveAs').addEventListener('click', () => guard(async () => {
    if (await Store.saveAs()) UI.toast(Store.lastMode === 'download' ? `「${Store.fileName}」をダウンロードしました（ダウンロードフォルダ。上書きではなく、新しいファイルです）` : `「${Store.fileName}」に保存しました`, Store.lastMode === 'download' ? 'warn' : 'ok');
  }));

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      $('#btnSave').click();
    }
  });
  const flush = () => { if (Store._timer) { clearTimeout(Store._timer); Store._timer = null; Store._writeAutosave(); } };
  window.addEventListener('beforeunload', e => {
    flush();                                  // 0.4秒待たずに、一時保存を書いておく
    if (Store.dirty) { e.preventDefault(); e.returnValue = ''; }
  });
  window.addEventListener('pagehide', flush);
  // 同じブラウザの別のタブで、このデータの一時保存が書き換えられたら知らせる（同時に編集すると、後から書いた方だけが残る）
  let warned = 0;
  window.addEventListener('storage', e => {
    if (e.key !== APP.storageKey || Date.now() - warned < 60000) return;
    warned = Date.now();
    UI.toast('別のタブでもこのツールが開かれ、データが変更されました。同時に編集すると、後から保存した方だけが残ります。どちらか1つのタブで作業してください。', 'warn');
  });
  window.addEventListener('hashchange', () => {
    $$('#modalRoot [data-close]').reverse().forEach(b => b.click());   // 開いたままのダイアログを、別の画面に残さない
    UI.route();
  });
  UI.rowKeys($('#view'));

  UI.renderRole();
  if (role === 'viewer') Share.boot(); else UI.route();   // 閲覧専用は、共有データを読み込んでから画面を出す
  if (role === 'admin') guard(() => AutoSave.onLogin());
  if (role === 'admin') guard(() => Updater.onLogin());   // 途中で止まった更新の知らせと、1日1回の新しい版の確認   // 保存先を戻し、ファイルのほうが新しければ読み直す
  if (role === 'admin' && Store.restored) UI.toast('前回の作業内容を復元しました' + (Store.dirty ? '（ファイルには未保存です）' : ''), Store.dirty ? 'warn' : 'ok');
}

Boot.start().then(() => Auth.gate(main));   // 起動アニメーションのあいだに下準備をしてから、ログイン画面
