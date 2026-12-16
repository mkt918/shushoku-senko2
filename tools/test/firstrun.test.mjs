import { suite } from './t.mjs';
// 初めて開いた PC で、ログイン画面のボタンを本当に押して最後まで進めるか（窓がログイン画面の後ろに隠れないか）
const PREP = `
  await E2E.closeModals(); localStorage.removeItem(APP.storageKey); Share.preloaded = null; Share._load = async () => null;
  Auth.role = null; Auth.pw = null; Store.crypt = null;
  $('#authGate') && $('#authGate').remove(); window.__role = null; Auth.gate(r => { window.__role = r; });
  const onTop = () => { const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!(el && el.closest('.modal-backdrop')); };
  const waitFor = async (fn, ms = 3000) => { for (let t = 0; t < ms && !fn(); t += 50) await E2E.wait(50); return !!fn(); };
  const btn = text => $$('#modalRoot .btn').reverse().find(b => b.textContent.includes(text));
`;
await suite('初めて開いた PC でボタンを押して進む', async ({ check }) => {
  await check('start-new-flow', PREP + `
    window.showSaveFilePicker = async () => E2E.mockFile('就職選考データ.json');
    $('#loginNew').click();
    const confirmShown = await waitFor(() => $('#modalRoot .modal')); const confirmOnTop = onTop();
    btn('新しく作る').click();
    const pwShown = await waitFor(() => $('#modalRoot #pw2')); const pwOnTop = onTop();
    $('#pw1').value = 'first-pass'; $('#pw2').value = 'first-pass'; btn('決める').click();
    const entered = await waitFor(() => window.__role === 'admin', 5000);
    return [confirmShown, confirmOnTop, pwShown, pwOnTop, entered, !!$('#authGate'), Store.fileName];`,
    [true, true, true, true, true, false, '就職選考データ.json']);
  await check('open-plain-file-flow', PREP + `
    const f = E2E.mockFile('old.json', JSON.stringify(Object.assign(blankData(2026), { students: [blankStudent('3101')] })));
    window.showOpenFilePicker = async () => [f];
    $('#loginOpenFile').click();
    const pwShown = await waitFor(() => $('#modalRoot #pw2')); const pwOnTop = onTop();
    $('#pw1').value = 'admin-pass'; $('#pw2').value = 'admin-pass'; btn('決める').click();
    const entered = await waitFor(() => window.__role === 'admin', 5000);
    return [pwShown, pwOnTop, entered, Store.data.students.length, !!Store.crypt];`,
    [true, true, true, 1, true]);
});
