// 起動.bat（ショートカットを作る）とアイコンの検査。cmd は Linux で動かせないので、ファイルの形を確かめる
import fs from 'node:fs';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
import { suite } from './t.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let fail = 0;
const t = (name, fn) => { try { fn(); console.log(`  ok   ${name}`); } catch (e) { fail++; console.log(`  FAIL ${name}\n       ${e.message.split('\n').slice(0, 6).join('\n       ')}`); } };
console.log('# 起動.bat とアイコン');
const raw = fs.readFileSync(ROOT + '起動.bat');
const txt = raw.toString('latin1');
const lines = txt.split('\r\n');
t('bat-ascii', () => assert.ok(raw.every(b => b < 0x80), 'ASCII でない文字がある'));
t('bat-crlf', () => assert.ok(!/[^\r]\n/.test(txt) && !txt.startsWith('\n'), 'CR のない改行がある'));
t('bat-no-blocks', () => {
  assert.ok(!lines.some(l => /\(\s*$/.test(l)), '( で終わる行（ブロック）がある');
  assert.ok(!/EnableDelayedExpansion/i.test(txt), '遅延展開を使っている');
});
t('bat-one-powershell', () => assert.strictEqual((txt.match(/^\s*(start\s+""\s+\/b\s+)?powershell(\.exe)?\s/gim) || []).length, 1));
t('bat-test-before-shortcut', () => {
  const iTest = txt.search(/if \/i "%~1"=="test" goto test/i), iPs = txt.search(/^\s*(start\s+""\s+\/b\s+)?powershell/im);
  assert.ok(iTest >= 0 && iPs > iTest, 'test の分岐がショートカットを作る前にない');
});
t('bat-shortcut-places', () => {
  for (const s of ["GetFolderPath('Programs')", "GetFolderPath('Desktop')", 'icon.ico', 'CreateShortcut']) assert.ok(txt.includes(s), s + ' がない');
});
t('shortcut-name', () => {
  const m = txt.match(/\$n=\('([^']*)'\+\(-join \[char\[\]\]\(([^)]*)\)\)\)\+'([^']*)'/);
  assert.ok(m, 'ショートカットの名前を組み立てる式がない');
  const name = m[1] + String.fromCharCode(...m[2].split(',').map(s => parseInt(s, 16))) + m[3];
  assert.strictEqual(name, 'Polare 就職選考.lnk');
});
t('icon-sizes', () => {
  const ico = fs.readFileSync(ROOT + 'site/icon.ico');
  assert.strictEqual(ico.readUInt16LE(2), 1, 'ICO ではない');
  const n = ico.readUInt16LE(4), sizes = [];
  for (let i = 0; i < n; i++) sizes.push(ico[6 + i * 16] || 256);
  for (const s of [16, 32, 48, 256]) assert.ok(sizes.includes(s), s + 'px がない（' + sizes + '）');
});
if (fail) process.exitCode = 1;

await suite('タスクバー固定の案内', async ({ check }) => {
  await check('pin-tip-once', `
    localStorage.removeItem(APP.key('pinTip')); await E2E.open('dashboard');
    const first = !!$('#pinTip'); if ($('#pinTipClose')) $('#pinTipClose').click(); await E2E.wait(50);
    await E2E.open('settings'); await E2E.open('dashboard');
    return [first, localStorage.getItem(APP.key('pinTip')), !!$('#pinTip')];`, [true, '1', false]);
});
