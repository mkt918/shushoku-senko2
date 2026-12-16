import { suite } from './t.mjs';
const PREP = `
  const dir = E2E.mockDir('site', { 'index.html': '<html>' });
  Share.folder = async () => dir;
  const pub = () => { const s = dir.files['shared-data.js']; if (!s) return null; window.SHARED_DATA = null; (0, eval)(s); return window.SHARED_DATA; };
`;
await suite('閲覧のパスワードと設定のアカウント', async ({ check, b }) => {
  await check('share-viewer-key', PREP + `
    Store.data.settings.account.viewerPass = 'v1';
    await Share.after(await Store._payload(), false);
    const sh = pub(); let admin = '開けない';
    try { await Crypt.open(sh.payload, Auth.pw); admin = '開けた'; } catch (e) {}
    const v = await Crypt.open(sh.payload, 'v1');
    return [Crypt.isEnc(sh.payload), v.data.year, admin];`, [true, 2026, '開けない']);
  await check('share-version', PREP + `
    Store.data.settings.account.viewerPass = 'v1';
    await Share.after(await Store._payload(), false);
    return pub().version === APP.version;`, true);
  await check('share-no-viewer-pass', PREP + `
    Store.data.settings.account.viewerPass = '';
    const r = await Share.after(await Store._payload(), false);
    return [r, 'shared-data.js' in dir.files];`, [null, false]);
  await check('viewer-pass-differs', `
    Store.data.settings.account.viewerPass = '';
    const r = await Settings.setViewerPass(Auth.pw);
    const r2 = await Settings.setViewerPass('別の-pass');
    return [r, r2, Store.data.settings.account.viewerPass];`, [false, true, '別の-pass']);
  await check('admin-pass-change', `
    const ok = await Settings.setAdminPass('新しい-pass');
    const enc = JSON.parse(await Store._payload()); let old = '開けない';
    try { await Crypt.open(enc, '${'e2e-test-pass'}'); old = '開けた'; } catch (e) {}
    await Crypt.open(enc, '新しい-pass');
    return [ok, old, Auth.pw];`, [true, '開けない', '新しい-pass']);
  await check('no-encryption-off', `await E2E.open('settings'); return [!!$('#encOff'), !!$('#encOn'), !!$('#accAdmin'), !!$('#accViewer')];`, [false, false, true, true]);
  await check('normalize-account', `const d = normalizeData(Object.assign(blankData(2026), { settings: Object.assign(defaultSettings(), { account: undefined }) })); return d.settings.account;`, { viewerPass: '' });
});
