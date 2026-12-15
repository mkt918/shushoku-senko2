import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
// 全部の印刷ボタンを押して、PDF（A4 など、@page の大きさ）を作る
import { launch, sleep } from './lib.mjs';
import fs from 'node:fs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url)), out = process.argv[3] || path.join(os.tmpdir(), 'shushoku-e2e', 'print');
fs.mkdirSync(out, { recursive: true });
const b = await launch({ site });
await b.boot();
await b.ev(`window.P = {
  data: null,
  async list() {
    const out = [];
    for (const v of await E2E.views()) {
      await E2E.open(v.page, v.tab);
      const view = $('#view');
      // 折りたたみは開いてから探す
      $$('details', view).forEach(d => d.open = true);
      $$('button', view).forEach((x, i) => { if (/印刷|PDF/.test(x.textContent) && !x.disabled) out.push({ page: v.page, tab: v.tab, i, label: v.label + '｜' + x.textContent.trim().replace(/\\s+/g, ' ') }); });
    }
    return out;
  },
  async go(it) {
    Store.data = normalizeData(JSON.parse(this.data)); Store.resetSession(); $('#printRoot') && ($('#printRoot').innerHTML = '');
    await E2E.open(it.page, it.tab);
    $$('details', $('#view')).forEach(d => d.open = true); await E2E.wait(60);
    const n = E2E.printed; E2E.errors = [];
    $$('button', $('#view'))[it.i].click(); await E2E.wait(200);
    for (let k = 0; k < 3 && E2E.printed === n && $('#modalRoot').children.length; k++) { const m = $('#modalRoot').lastElementChild; const c = $$('button', m).find(x => /印刷/.test(x.textContent)) || $$('.modal-foot button', m).pop(); c.click(); await E2E.wait(200); }
    const root = $('#printRoot');
    return { printed: E2E.printed - n, errors: E2E.errors, bad: root ? E2E.bad(root) : [], title: document.title, toast: $$('#toast .toast').map(t => t.textContent).join('|').slice(0, 100), page: ($('#printPageStyle') || {}).textContent };
  },
}; 1`);
const sizes = JSON.parse(process.argv[4] || '[40]');
for (const n of sizes) {
  await b.ev(`P.data = JSON.stringify(normalizeData(E2E.seed(${n}))); E2E.load(${n}); 1`);
  const list = await b.ev('P.list()');
  console.log('印刷ボタン', list.length);
  let k = 0;
  for (const it of list) {
    k++;
    const r = await b.ev(`P.go(${JSON.stringify(it)})`);
    const file = `${n}-${String(k).padStart(2, '0')}.pdf`;
    if (r.printed) { await sleep(150); await b.pdf(`${out}/${file}`); await b.ev(`document.body.classList.remove('printing'); 1`); }
    console.log(file, it.label, '→', r.printed ? r.title : '印刷されない', r.page || '', r.errors.length ? r.errors : '', r.bad.length ? r.bad.slice(0, 3) : '', r.printed ? '' : r.toast);
  }
}
console.log('コンソール', [...new Set(b.log)].slice(0, 12));
await b.close();
