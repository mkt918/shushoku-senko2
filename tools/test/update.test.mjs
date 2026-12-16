import { suite } from './t.mjs';
// 模擬のプログラムのフォルダ（古い版）と、模擬の GitHub（新しい版 9.9.9）
const PREP = `
  await E2E.closeModals();
  const enc = s => new TextEncoder().encode(s);
  const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('');
  const OLD = { '起動.bat': 'old-bat\\r\\n', 'site/index.html': 'OLD index', 'site/old.js': 'OLD gone', 'site/js/a.js': 'OLD a' };
  const NEW = { '起動.bat': 'new-bat\\nline2\\n', 'site/index.html': 'NEW index', 'site/js/a.js': 'NEW a', 'site/js/b.js': 'NEW b' };
  const mkList = async (ver, files, conv = {}) => ({ version: ver, files: await Promise.all(Object.keys(files).sort().map(async p => {
    const e = Object.assign({ path: p }, conv[p] || {}); const b = await Updater.transform(enc(files[p]), e, ver);
    return Object.assign(e, { sha256: await hex(b), size: b.length }); })) });
  const root = E2E.mockDir('prog', { '起動.bat': OLD['起動.bat'] });
  root.dirs.site = E2E.mockDir('site', { 'index.html': OLD['site/index.html'], 'old.js': OLD['site/old.js'], 'shared-data.js': 'DATA', 'data.json': '{"x":1}' });
  root.dirs.site.dirs.js = E2E.mockDir('js', { 'a.js': OLD['site/js/a.js'] });
  root.dirs.site.files['files.json'] = JSON.stringify(await mkList('0.0.1', OLD, { '起動.bat': { eol: 'crlf' } }));
  const newList = await mkList('9.9.9', NEW, { '起動.bat': { eol: 'crlf' } });
  const served = Object.assign({}, NEW, { 'site/files.json': JSON.stringify(newList) });
  const calls = [];
  const res = (ok, status, body) => ({ ok, status, json: async () => JSON.parse(body), text: async () => body, arrayBuffer: async () => enc(body).buffer });
  let api = res(true, 200, JSON.stringify({ tag_name: 'v9.9.9' }));
  Updater.fetch = async (...a) => { calls.push(a); const u = a[0];
    if (u.startsWith('https://api.github.com/')) return api;
    const m = u.match(/^https:\\/\\/raw\\.githubusercontent\\.com\\/mkt918\\/shushoku-senko2\\/v9\\.9\\.9\\/(.+)$/);
    const p = m && decodeURI(m[1]); return p in served ? res(true, 200, served[p]) : res(false, 404, ''); };
  Updater.folder = async () => root; Updater.reload = () => {}; Updater.available = null; Updater.error = '';
  localStorage.removeItem(APP.key('updateCheckedAt')); localStorage.removeItem(APP.key('updateHalf'));
  const get = p => { const s = p.split('/'); let d = root; while (s.length > 1) d = d && d.dirs[s.shift()]; const v = d && d.files[s[0]]; return v === undefined ? 'なし' : v; };
`;
await suite('自動更新', async ({ check }) => {
  await check('newer', `return [Updater.newer('0.10.0', '0.9.9'), Updater.newer('v0.7.0', '0.7.0'), Updater.newer('0.7.1', 'v0.7.0'), Updater.newer('0.6.9', '0.7.0')];`, [true, false, true, false]);
  await check('latest-404', PREP + `api = res(false, 404, ''); return [await Updater.latest(), await Updater.autoCheck(), Updater.available];`, [null, null, null]);
  await check('latest-403', PREP + `api = res(false, 403, ''); return await Updater.latest();`, null);
  await check('autocheck-viewer', PREP + `Auth.role = 'viewer'; const r = await Updater.autoCheck(); Auth.role = 'admin'; return [r, calls.length];`, [null, 0]);
  await check('autocheck-daily', PREP + `const a = await Updater.autoCheck(); const b = await Updater.autoCheck();
    return [a && a.version, b && b.version, calls.length];`, ['9.9.9', '9.9.9', 1]);
  await check('apply-ok', PREP + `await Updater.autoCheck(); const r = await Updater.apply();
    return [r, get('site/index.html'), get('site/js/a.js'), get('site/js/b.js'), get('site/old.js'), get('起動.bat'),
      get('site/shared-data.js'), get('site/data.json'), get('前の版/site/index.html'), get('前の版/site/js/a.js'), get('更新中.txt'),
      JSON.parse(get('site/files.json')).version, localStorage.getItem(APP.key('updateHalf'))];`,
    ['done', 'NEW index', 'NEW a', 'NEW b', 'なし', 'new-bat\r\nline2\r\n', 'DATA', '{"x":1}', 'OLD index', 'OLD a', 'なし', '9.9.9', null]);
  await check('apply-hash-mismatch', PREP + `served['site/js/b.js'] = 'TAMPERED'; await Updater.autoCheck();
    const before = JSON.stringify([root.files, root.dirs.site.files, root.dirs.site.dirs.js.files]);
    const r = await Updater.apply();
    const after = JSON.stringify([root.files, root.dirs.site.files, root.dirs.site.dirs.js.files]);
    return [r, before === after, /一致しません|壊れ/.test(Updater.error)];`, ['failed', true, true]);
  await check('apply-busy', PREP + `await Updater.autoCheck();
    root.files['更新中.txt'] = JSON.stringify({ at: new Date(Date.now() - 5 * 60000).toISOString(), id: 'x' });
    const a = await Updater.apply(); const still = get('site/index.html');
    root.files['更新中.txt'] = JSON.stringify({ at: new Date(Date.now() - 15 * 60000).toISOString(), id: 'x' });
    const b = await Updater.apply();
    return [a, still, b, get('site/index.html')];`, ['busy', 'OLD index', 'done', 'NEW index']);
  await check('update-interrupted', PREP + `await Updater.autoCheck();
    root.dirs.site.dirs.js.failWrite = n => n === 'b.js';
    const r = await Updater.apply(); const half = !!localStorage.getItem(APP.key('updateHalf'));
    root.dirs.site.dirs.js.failWrite = null;
    await Updater.onLogin(); await E2E.wait(50);
    const btn = $('#updRollback'); const shown = !!btn; if (btn) btn.click();
    for (let i = 0; i < 30 && localStorage.getItem(APP.key('updateHalf')); i++) await E2E.wait(100);
    return [r, half, shown, get('site/index.html'), get('site/js/a.js'), get('起動.bat'), localStorage.getItem(APP.key('updateHalf'))];`,
    ['failed', true, true, 'OLD index', 'OLD a', 'old-bat\r\n', null]);
  await check('viewer-reload-once', `
    let n = 0; Share.reload = () => { n++; }; sessionStorage.removeItem(APP.key('reloadedFor'));
    const a = Share.versionGate({ version: '99.0.0' }); const b = Share.versionGate({ version: '99.0.0' });
    const c = Share.versionGate({ version: APP.version });
    const msg = /新しい版を受け取っています/.test($('#saveState').textContent); Share.waiting = null;
    return [a, b, c, n, msg];`, [true, false, false, 1, true]);
  await check('settings-update-section', `await E2E.open('settings');
    return ['#updCheck', '#updChoose', '#updRollbackS', '#updVersion'].map(s => !!$(s)).concat([$('#updVersion').textContent.includes(APP.version)]);`, [true, true, true, true, true]);
  await check('dashboard-update-notice', PREP + `await Updater.autoCheck(); await E2E.open('dashboard');
    const has = !!$('#dashUpdate'); Updater.available = null; await E2E.open('settings'); await E2E.open('dashboard');
    return [has, !!$('#dashUpdate')];`, [true, false]);
  await check('no-data-sent', PREP + `await Updater.autoCheck(); await Updater.apply();
    const okUrl = u => u.startsWith('https://api.github.com/repos/mkt918/shushoku-senko2/') || u.startsWith('https://raw.githubusercontent.com/mkt918/shushoku-senko2/');
    return [calls.length > 3, calls.every(a => okUrl(a[0]) && a.length === 1)];`, [true, true]);
});
