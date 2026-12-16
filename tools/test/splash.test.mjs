import { suite } from './t.mjs';
import { sleep } from '../e2e/lib.mjs';
// 起動アニメーション：1秒ほど出し、その間に下準備（IndexedDB・一時保存・公開データ）を済ませてからログイン画面
// ページの読み込み中は外から確かめにくいので、開く前に記録係を仕込み、出た順番と時刻をページの中で記録する
const RECORDER = `
  window.__boot = [];
  const t0 = performance.now(), mark = what => window.__boot.push([what, Math.round(performance.now() - t0)]);
  document.addEventListener('DOMContentLoaded', () => mark(document.querySelector('#splash') ? 'splash-shown' : 'no-splash'));
  new MutationObserver(() => {
    if (document.querySelector('#authGate') && !window.__gate) { window.__gate = 1; mark(document.querySelector('#splash') ? 'gate-under-splash' : 'gate-after-splash'); mark('app-' + getComputedStyle(document.querySelector('.app')).visibility); }
    if (window.__gate === 1 && !document.querySelector('#splash')) { window.__gate = 2; mark('splash-gone'); }
  }).observe(document, { childList: true, subtree: true });
`;
await suite('起動アニメーションと名前', async ({ check, b }) => {
  await check('names', `return [document.title.startsWith('Polare'), $('.brand-name').textContent.trim()];`, [true, 'Polare']);
  const { identifier } = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
  await b.send('Page.navigate', { url: b.url + '?t=' + Date.now() });
  await sleep(3200);
  await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  await check('splash-then-gate', `
    const ev = window.__boot.map(x => x[0]), at = Object.fromEntries(window.__boot);
    return [ev, at['splash-gone'] - at['splash-shown'] >= 1900, Object.keys(Boot.done).sort(), Boot.ms >= 1550 && Boot.ms < 2300, $('#authGate h1').textContent];`,
    [['splash-shown', 'gate-under-splash', 'app-hidden', 'splash-gone'], true, ['autosave', 'db', 'shared'], true, 'Polare']);
  await b.login();
  await check('app-visible-after-login', `return getComputedStyle($('.app')).visibility;`, 'visible');
});
