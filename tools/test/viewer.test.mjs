import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import { suite, SITE } from './t.mjs';
import { sleep } from '../e2e/lib.mjs';
// 管理者の Polare が、公開先に閲覧用の1ファイルの HTML を書き出し、閲覧の先生はそれをダブルクリックするだけで見る
await suite('閲覧用の1ファイルの HTML', async ({ check, b }) => {
  await check('publish-writes-viewer-html-once', `
    const dir = E2E.mockDir('公開', {}); Share.folder = async () => dir;
    Store.data.settings.account.viewerPass = 'v1';
    await Share.after(await Store._payload(), false); await Share.after(await Store._payload(), false);
    const name = 'Polare 閲覧.html', html = dir.files[name] || '';
    return ['shared-data.js' in dir.files, html.includes('window.POLARE_VIEWER=true'), html.includes('data-polare-version="' + APP.version + '"'), dir.writes.filter(n => n === name).length];`,
    [true, true, true, 1]);

  // 本当にファイルとして置いて、ダブルクリックと同じく file:// で開く
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(SITE, 'viewer-bundle.js'), 'utf8'), ctx);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'polare-view-'));
  const shared = await b.ev(`(async () => { const d = blankData(2026); d.students = [blankStudent('3101'), blankStudent('3102'), blankStudent('3103')];
    const payload = await Crypt.encrypt(d, await Crypt.setup('v1')); const enc = await Crypt.encrypt(blankData(2026), await Crypt.setup('p1'));
    localStorage.setItem(APP.storageKey, JSON.stringify({ savedAt: '', fileName: 'a.json', dirty: false, enc }));   // この PC に管理者の一時保存がある
    return 'window.SHARED_DATA=' + JSON.stringify({ savedAt: new Date().toISOString(), version: APP.version, payload }) + ';'; })()`);
  fs.writeFileSync(path.join(tmp, 'Polare 閲覧.html'), ctx.window.POLARE_VIEWER_HTML);
  fs.writeFileSync(path.join(tmp, 'shared-data.js'), shared);
  await b.goto(pathToFileURL(path.join(tmp, 'Polare 閲覧.html')).href);
  await sleep(2600);
  await check('viewer-html-admin-pass-refused', `return [!!$('#loginPw') && $('#loginPw').offsetParent !== null, !!$('#loginWelcome') && $('#loginWelcome').offsetParent !== null, await Auth.tryLogin('p1')];`, [true, false, null]);
  await check('viewer-html-login', `
    Auth.role = null; $('#loginPw').value = 'v1'; $('#loginGo').click();
    for (let i = 0; i < 60 && $('#authGate'); i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => setTimeout(r, 400));
    return [Auth.role, Store.readOnly, Store.data.students.length, document.body.classList.contains('locked')];`, ['viewer', true, 3, false]);
  fs.rmSync(tmp, { recursive: true, force: true });
});
