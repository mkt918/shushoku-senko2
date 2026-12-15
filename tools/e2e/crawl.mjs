import { fileURLToPath } from 'node:url';
import { launch } from './lib.mjs';
import fs from 'node:fs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url)), mode = process.argv[3] || 'buttons', only = process.argv[4];
const b = await launch({ site });
await b.boot();
await b.ev(fs.readFileSync(new URL('./crawl.js', import.meta.url), 'utf8') + '\n1');
await b.ev(`window.DATA = JSON.stringify(normalizeData(E2E.seed(24))); E2E.load(24); 1`);
const views = await b.ev('E2E.views()');
const out = {};
let total = 0;
for (const v of views) {
  if (only && !new RegExp(only).test(v.page)) continue;
  const label = v.label;
  try {
    const r = await b.ev(`CRAWL.${mode}(DATA, '${v.page}', ${v.tab}, ${JSON.stringify(label)})`, 300000);
    total += r.n;
    console.log(`[${label}] ${r.n}件`);
    for (const x of r.res.slice(0, 12)) console.log('   ×', x.where, JSON.stringify(x.bad));
    if (r.res.length > 12) console.log('   …ほか', r.res.length - 12);
    if (r.seen) out[label] = r.seen;
  } catch (e) { console.log(`[${label}] 中断`, e.message.slice(0, 300)); await b.boot(); await b.ev(fs.readFileSync(new URL('./crawl.js', import.meta.url), 'utf8') + '\n1'); await b.ev(`window.DATA = JSON.stringify(normalizeData(E2E.seed(24))); 1`); }
}
console.log('操作した数', total);
console.log('コンソール', [...new Set(b.log)].slice(0, 30));
console.log('外部への通信', b.external.slice(0, 5));
console.log('ダイアログ', [...new Set(b.dialogs)]);
fs.writeFileSync(new URL(`./seen-${mode}.json`, import.meta.url), JSON.stringify(out, null, 1));
await b.close();
