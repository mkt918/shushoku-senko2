import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
// 画面の崩れ：幅ごとの自動点検と、画像
import { launch, sleep } from './lib.mjs';
import fs from 'node:fs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url)), out = process.argv[3] || path.join(os.tmpdir(), 'shushoku-e2e', 'visual'), mode = process.argv[4] || 'all';
fs.mkdirSync(out, { recursive: true });
const b = await launch({ site });
await b.boot();
await b.ev(`E2E.load(40); 1`);
const views = await b.ev('E2E.views()');
const sizes = [['pc', 1366, 768, false], ['sp', 390, 844, true], ['spw', 844, 390, true], ['zoom', 910, 512, false]];
for (const [name, w, h, m] of sizes) {
  await b.size(w, h, m);
  console.log(`\n=== ${name} ${w}x${h}`);
  let k = 0;
  for (const v of views) {
    k++;
    await b.ev(`E2E.open('${v.page}', ${v.tab})`);
    const r = await b.ev('({ o: E2E.overflow(), s: E2E.small(), vw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth })');
    if (r.o.length || (m && r.s.length)) console.log(`[${v.label}]`, r.vw === w ? '' : `表示幅 ${r.vw}`, JSON.stringify(r.o.slice(0, 5)), m && r.s.length ? '小さい: ' + JSON.stringify(r.s.slice(0, 4)) : '');
    if (name !== 'zoom') await b.shot(`${out}/${name}-${String(k).padStart(2, '0')}.png`, { maxH: name === 'pc' ? 1500 : name === 'sp' ? 1700 : 900 });
  }
  // ダイアログ
  let d = 0;
  for (const [label, js] of [['生徒の編集', "StudentsPage.edit('s0', ['s0','s1'])"], ['求人の編集', "Jobs.edit('j0')"], ['進路先', "OutcomesPage.edit('s0')"], ['様式', 'Importer.templates()'], ['確認', "UI.confirm('長い説明の確認です。'.repeat(8), { ok: '削除する', danger: true })"]]) {
    d++;
    await b.ev(`(async()=>{ await E2E.open('students'); ${js}; await E2E.wait(150); })()`);
    const r = await b.ev(`(()=>{ const m = $('#modalRoot .modal'); if (!m) return { none: true }; const q = m.getBoundingClientRect(); const foot = $('.modal-foot', m).getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height), left: Math.round(q.left), right: Math.round(q.right), top: Math.round(q.top), footVisible: foot.bottom <= innerHeight + 1, over: $$('*', m).filter(e => e.getBoundingClientRect().right > q.right + 2 && !e.closest('.table-wrap')).slice(0, 3).map(e => e.tagName + '.' + e.className) }; })()`);
    if (r.none || r.right > w + 1 || r.left < -1 || !r.footVisible || r.over.length) console.log(`[ダイアログ ${label}]`, JSON.stringify(r));
    if (name !== 'zoom') await b.shot(`${out}/${name}-d${d}.png`, { full: false });
    await b.ev('E2E.closeModals()');
  }
}
// ダーク表示の指定
await b.size(1366, 768); await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await b.ev("E2E.open('selection')"); await b.shot(`${out}/dark-selection.png`, { full: false });
await b.ev("E2E.open('jobs')"); await b.shot(`${out}/dark-jobs.png`, { full: false });
console.log('\nコンソール', [...new Set(b.log)].slice(0, 12));
await b.close();
