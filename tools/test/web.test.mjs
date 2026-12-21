// Web（http）で開いたとき：更新の確認や部品の入れ替えをしない。設定とホームが出る
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { launch } from '../e2e/lib.mjs';
import { SITE } from './t.mjs';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.ico': 'image/x-icon' };
const srv = http.createServer((q, r) => {
  const f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(SITE) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
}).listen(0);
const port = srv.address().port;
const b = await launch({ site: SITE });
let fail = 0;
const check = async (title, js, expected) => {
  try { assert.deepStrictEqual(await b.ev(`(async()=>{ ${js} })()`), expected); console.log(`  ok   ${title}`); }
  catch (e) { fail++; console.log(`  FAIL ${title}\n       ${String(e.message).split('\n').slice(0, 10).join('\n       ')}`); }
};
console.log('# Web で開いたとき');
try {
  await b.boot(`http://127.0.0.1:${port}/index.html`);
  await check('web-mode', `await Updater.autoCheck(true); location.hash = '#/settings'; await new Promise(r => setTimeout(r, 300));
    return [Updater.web, Updater.available, $('#view').textContent.includes('Web（GitHub Pages）で開いている'), $('#updateBox').innerHTML];`, [true, null, true, '']);
  await check('zip-link', `return $('#updZip').href`, 'https://github.com/mkt918/shushoku-senko2/releases/latest/download/Polare.zip');
  await check('home', `location.hash = '#/dashboard'; await new Promise(r => setTimeout(r, 300)); return $('#view').textContent.includes('就職選考');`, true);
  if (b.external.length) { fail++; console.log('  FAIL 外部通信', b.external); } else console.log('  ok   no-external');
  const errs = b.log.filter(l => /例外/.test(l)); if (errs.length) { fail++; console.log('  FAIL 例外', errs); }
} finally { await b.close(); srv.close(); }
console.log(`# Web で開いたとき: ${fail ? 'failed' : 'passed'}`);
if (fail) process.exitCode = 1;
