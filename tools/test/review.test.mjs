import { suite } from './t.mjs';
// 全体レビュー（2026-12-16）の指摘の再現。ログアウトの検査は鍵を捨てるので、最後に置く
const PREP = `
  AutoSave.IDLE_MS = 100; AutoSave.MAX_MS = 600; AutoSave.RETRY_MS = 100;
  await E2E.closeModals(); $('#toast').innerHTML = '';
  const f = E2E.mockFile('data.json'); Store.fileHandle = f; Store.fileName = f.name; Store.fileStamp = null; AutoSave.reset();
  const ch = () => { Store.data.students.push(blankStudent(String(3000 + Store.data.students.length))); Store.changed(); };
  const b1 = () => JSON.parse(localStorage.getItem(APP.storageKey) || '{}');
  const keep = Store.crypt;
`;
await suite('全体レビューの指摘', async ({ check }) => {
  await check('I2-open-plain-file-no-plaintext', PREP + `
    Store.crypt = null; localStorage.removeItem(APP.storageKey);
    await Store._loadText(JSON.stringify(Object.assign(blankData(2026), { students: [blankStudent('3101')] })), 'old.json', null);
    await E2E.wait(600); const plain = 'data' in b1();
    Store.crypt = keep; return plain;`, false);
  await check('C1-no-plaintext-without-key', PREP + `
    ch(); await E2E.wait(600); Store.crypt = null; ch(); await E2E.wait(600);
    let threw = false; try { await Store._payload(); } catch (e) { threw = true; }
    const r = ['data' in b1(), !!b1().enc, threw, f.text.includes('"students"')];
    Store.crypt = keep; return r;`, [false, true, true, false]);
  await check('I3-dirty-kept-when-typed-during-write', PREP + `
    AutoSave.IDLE_MS = 500; f.delay = 300; ch(); await E2E.wait(650); ch(); await E2E.wait(250);
    const mid = [f.writes, Store.dirty, b1().dirty]; await E2E.wait(900);
    return [mid, f.writes, Store.dirty];`, [[1, true, true], 2, false]);
  await check('I4-replace-during-write', PREP + `
    const orig = AutoSave.checkStamp; AutoSave.checkStamp = async () => { await E2E.wait(250); return 'same'; };
    ch(); await E2E.wait(170);
    const f2 = E2E.mockFile('b.json'); Store.replace(blankData(2026), 'b.json', f2); await E2E.wait(500);
    AutoSave.checkStamp = orig;
    return [f.writes, Store.fileHandle === f2, Store.fileStamp];`, [0, true, null]);
  await check('I5-login-no-permission-shows-bar', PREP + `
    ch(); await E2E.wait(300); f.perm = 'prompt'; Store.dirty = false; AutoSave.reset();
    await AutoSave.onLogin(); return [AutoSave.state, /自動保存を再開|確かめて再開/.test($('#saveAct').textContent)];`, ['denied', true]);
  await check('I5-resume-reloads-newer-when-clean', PREP + `
    ch(); await E2E.wait(300); const d = JSON.parse(JSON.stringify(Store.data)); d.students = [];
    f.bump(JSON.stringify(await Crypt.encrypt(d, Store.crypt))); Store.dirty = false;
    await AutoSave.flush(); await E2E.wait(100);
    const r = [Store.data.students.length, $('#modalRoot').children.length, AutoSave.state]; await E2E.closeModals(); return r;`, [0, 0, 'saved']);
  await check('I6-autosave-folders-no-prompt', PREP + `
    const dir = E2E.mockDir('site', { 'index.html': '' }); dir.perm = 'prompt'; Share.folder = async () => dir; Backup.folder = async () => null;
    Store.data.settings.account.viewerPass = 'v1'; ch(); await E2E.wait(500);
    const toasts = $$('#toast .toast').map(t => t.textContent).filter(t => /選び直して/.test(t)).length;
    const btn = $$('#saveAct button').find(b => /共有・バックアップの許可/.test(b.textContent));
    dir.perm = 'granted'; if (btn) btn.click(); await E2E.wait(300);
    return [toasts, !!btn, 'shared-data.js' in dir.files, AutoSave.needPerm];`, [0, true, true, false]);
  await check('I7-viewer-waiting-applies-data', `
    let n = 0; Share.reload = () => { n++; }; sessionStorage.removeItem(APP.key('reloadedFor')); sessionStorage.removeItem(APP.key('reloadedAt'));
    const a = Share.versionGate({ version: '99.0.0' }); const b = Share.versionGate({ version: '99.0.0' });
    const waiting = Share.waiting; Share._bar(); const msg = /新しい版を受け取っています/.test($('#saveState').textContent);
    sessionStorage.setItem(APP.key('reloadedAt'), String(Date.now() - 6 * 60000));
    const c = Share.versionGate({ version: '99.0.0' });
    Share.waiting = null; return [a, b, waiting, msg, c, n];`, [true, false, '99.0.0', true, true, 2]);
  await check('C1-logout-no-plaintext', PREP + `
    Auth.reload = () => {}; ch(); await E2E.wait(50);
    Auth.logout(); window.dispatchEvent(new Event('pagehide')); await E2E.wait(700);
    return ['data' in b1(), Store._timer, Store.crypt];`, [false, null, null]);
});
