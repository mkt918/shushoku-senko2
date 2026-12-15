import { fileURLToPath } from 'node:url';
import { launch } from './lib.mjs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url));
const b = await launch({ site });
const t0 = Date.now();
await b.boot();
console.log('起動', Date.now() - t0, 'ms（file://）');
for (const [n, opt] of [[0, {}], [1, {}], [40, {}], [170, {}], [40, { hostile: true }]]) {
  console.log(`\n=== 生徒 ${n} 人 ${opt.hostile ? '（記号・HTML 入り）' : ''}`);
  await b.ev(`E2E.load(${n}, ${JSON.stringify(opt)}); 1`);
  const views = await b.ev('E2E.views()');
  if (n === 0) console.log('画面とタブ', views.length, views.map(v => v.label).join(' / '));
  for (const v of views) {
    const r = await b.ev(`(async()=>{ E2E.errors = []; const t = performance.now(); await E2E.open('${v.page}', ${v.tab}); const ms = performance.now() - t; return { bad: E2E.bad(), err: E2E.errors, int: E2E.integrity(), ms: Math.round(ms), len: $('#view').textContent.trim().length, on: $$(E2E.tabSel, $('#view')).filter(x=>/\\bon\\b|active/.test(x.className)).map(x=>x.textContent.trim()) }; })()`);
    const issues = [...r.bad, ...r.err, ...r.int];
    if (r.ms > 500) issues.push(`描画に ${r.ms}ms`);
    if (r.len < 20) issues.push('画面がほぼ空');
    if (issues.length) console.log(`[${v.label}]`, issues.slice(0, 8));
  }
}
console.log('\nコンソール', [...new Set(b.log)].slice(0, 30));
console.log('外部への通信', b.external);
console.log('ダイアログ', b.dialogs);
await b.close();
