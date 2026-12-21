// site/js/update.js が欠けても（ウイルス対策ソフトに消された PC で起きた。2026-12-21）、ホームと設定は表示する
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert';
import { launch, sleep } from '../e2e/lib.mjs';
import { SITE } from './t.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'polare-noupd-'));
fs.cpSync(SITE, path.join(tmp, 'site'), { recursive: true });
fs.rmSync(path.join(tmp, 'site', 'js', 'update.js'));
const b = await launch({ site: path.join(tmp, 'site') });
let fail = 0;
const check = async (title, js, expected) => {
  try { assert.deepStrictEqual(await b.ev(`(async()=>{ ${js} })()`), expected); console.log(`  ok   ${title}`); }
  catch (e) { fail++; console.log(`  FAIL ${title}\n       ${String(e.message).split('\n').slice(0, 12).join('\n       ')}`); }
};
console.log('# 更新の部品が欠けたとき');
try {
  await b.boot();
  await check('home-renders', `location.hash = '#/dashboard'; await new Promise(r => setTimeout(r, 300));
    return [Updater.missing, $('#view').textContent.includes('就職選考'), $('#updateBox').textContent.includes('見つかりません')];`, [true, true, true]);
  await check('settings-renders', `location.hash = '#/settings'; await new Promise(r => setTimeout(r, 300));
    return [$('#view').textContent.includes('更新の部品（site/js/update.js）が見つかりません'), !!$('#updCheck')];`, [true, true]);
  const errs = b.log.filter(l => /例外/.test(l));
  if (errs.length) { fail++; console.log('  FAIL no-exceptions', errs); } else console.log('  ok   no-exceptions');
} finally {
  await b.close(); await sleep(100);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`# 更新の部品が欠けたとき: ${fail ? 'failed' : 'passed'}`);
if (fail) process.exitCode = 1;
