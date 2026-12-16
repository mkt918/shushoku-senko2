import { suite } from './t.mjs';
// B1（一時保存）と F3（公開データ）を、決めたパスワードで暗号化して置く部品
const PREP = `
  const mk = async (pass, n = 1) => { const c = await Crypt.setup(pass); const d = blankData(2026); for (let i = 0; i < n; i++) d.students.push(blankStudent(String(3101 + i))); return { c, d, enc: await Crypt.encrypt(d, c) }; };
  const putB1 = async (pass, n) => { const x = await mk(pass, n); localStorage.setItem(APP.storageKey, JSON.stringify({ savedAt: new Date().toISOString(), fileName: 'a.json', dirty: true, enc: x.enc })); };
  const putF3 = async (pass, n) => { const x = await mk(pass, n); Share._load = async () => ({ savedAt: 't1', version: APP.version, payload: x.enc }); };
  const reset = () => { localStorage.removeItem(APP.storageKey); Share._load = async () => null; Auth.role = null; Auth.pw = null; Auth.viewParam = false; Store.readOnly = false; };
`;
await suite('ログイン（管理者／閲覧）', async ({ check }) => {
  await check('login-admin', PREP + `reset(); await putB1('p1', 2);
    const r = await Auth.tryLogin('p1');
    return [r, Store.readOnly, Store.data.students.length, Store.fileName, Auth.role, !!Store.crypt];`,
    ['admin', false, 2, 'a.json', 'admin', true]);
  await check('login-viewer', PREP + `reset(); await putF3('v1', 3);
    const r = await Auth.tryLogin('v1'); const out = [r, Store.readOnly, Auth.role];
    reset(); return out;`, ['viewer', true, 'viewer']);
  await check('login-wrong', PREP + `reset(); await putB1('p1'); await putF3('v1');
    const r = await Auth.tryLogin('x');
    $('#authGate') && $('#authGate').remove(); Auth.gate(() => {});
    $('#loginPw').value = 'x'; $('#loginGo').click();
    for (let i = 0; i < 80 && !/違います/.test($('#loginErr').textContent); i++) await E2E.wait(100);
    const vis = s => !!$(s) && $(s).offsetParent !== null;
    const out = [r, !!$('#loginErr').textContent, vis('#loginOpenFile'), vis('#loginNew')];
    $('#authGate').remove(); reset(); return out;`, [null, true, true, true]);
  await check('login-trim', PREP + `reset(); await putB1('p1');
    const r = await Auth.tryLogin(' p1 '); reset(); return r;`, 'admin');
  await check('login-view-param', PREP + `reset(); await putB1('same'); await putF3('same');
    const a = await Auth.tryLogin('same'); reset(); await putB1('same'); await putF3('same');
    Auth.viewParam = true; const v = await Auth.tryLogin('same'); reset(); return [a, v];`, ['admin', 'viewer']);
  await check('login-no-hash', `return ['PASS_HASH' in Auth, 'remember' in Auth, 'encFlag' in Auth];`, [false, false, false]);
});
