import { fileURLToPath } from 'node:url';
// 直した箇所を1つずつ確かめる
import { launch, sleep } from './lib.mjs';
import fs from 'node:fs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url));
const b = await launch({ site });
await b.boot();
const run = async (name, js) => {
  try { const r = await b.ev(`(async()=>{ E2E.errors=[]; ${js} })()`); console.log(`\n## ${name}\n`, JSON.stringify(r)); }
  catch (e) { console.log(`\n## ${name}  中断`, e.message.slice(0, 600)); }
};
await run('生徒の負の数・小数', `
  const res = [];
  for (const [k, v] of [['a1', '-1'], ['l2', '1.5'], ['mogi', '0'], ['council', '-2'], ['a3', '3']]) {
    E2E.load(8); await E2E.closeModals(); StudentsPage.edit('s0', ['s0']); await E2E.wait(60); const m = $('#modalRoot').lastElementChild; const el = $('[data-k="' + k + '"]', m); el.value = v;
    $$('.modal-foot .btn-primary', m).pop().click(); await E2E.wait(80); res.push([k, v, $('#modalRoot').children.length ? '保存しない' : '保存', $$('#toast .toast').map(t => t.textContent).filter(t => /整数/.test(t))[0] || '']);
  } await E2E.closeModals(); return res;
`);
await run('取り込み：見出しがない表・負の数と小数', `
  const out = {};
  for (const [k, T] of Object.entries(ImportTypes)) { for (const rows of [[], [['a', 'b'], [1, 2]]]) { try { T.parse(rows); } catch (e) { (out[k] = out[k] || []).push(e.message.slice(0, 30)); } } }
  E2E.load(0);
  const g = ImportTypes.grades.parse([['3年番号', '氏名', '1年評定', '', '1年欠席', '2年欠席'], ['3101', '生徒1', 5.5, 4, -3, 1.5]]).items[0];
  const j = ImportTypes.jobs.parse([['事業所名', '求人数', '全従業員数', '資本金', '基本給'], ['ダミー', -1, 2.5, 1.5, '200,000']]).items[0];
  return { 例外の文: out, 評定: g.grades.y1, 欠席: g.absent, 求人: [j.openings, j.employees, j.capital, j.salary] };
`);
await run('ホーム・様式9・まとめの知らせ', `
  E2E.load(40); await E2E.open('dashboard'); const a = $$('#view .help').map(x => x.textContent).filter(t => /性別が未入力/.test(t));
  await E2E.open('reports', 1); const h = $$('#view .notice').map(x => x.textContent.trim().slice(0, 40)).filter(t => /性別か学科/.test(t));
  await E2E.open('yearend', 0); const y = $$('#view .notice').map(x => x.textContent.trim().slice(0, 50));
  Store.data.students.find(s => s.course === '進学').dest = { type: '進学', status: '決定', level: '不明な校種', school: 'X' };
  const sm = Outcomes.summary(); return { a, h, y, 合計: sm.total, 区分の和: Object.values(sm.all).reduce((p, q) => p + q, 0) };
`);
await run('行と見出しをキーボードで', `
  E2E.load(12); await E2E.open('students'); await E2E.wait(80);
  const tr = $('#view tbody tr[tabindex]'), th = $('#view thead th[tabindex]'); const r = { tr: !!tr, th: !!th };
  if (tr) { tr.focus(); tr.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await E2E.wait(80); r.開いた = $('#modalRoot h2') && $('#modalRoot h2').textContent; await E2E.closeModals(); }
  await E2E.open('students'); await E2E.wait(80); const th2 = $$('#view thead th[tabindex]')[1]; const first = $('#view tbody tr').textContent.slice(0, 12); th2.focus(); th2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await E2E.wait(80); th2; r.並べ替え = [first, $('#view tbody tr').textContent.slice(0, 12)];
  return r;
`);
await run('まとめ：年度末版は決定した生徒だけ／簡易版は活動中を内数', `
  E2E.load(40); await E2E.open('yearend', 0);
  const dec = Outcomes.decided().length, all = Outcomes.summary().total;
  const last = t => { const c = $$('tbody tr', t).pop().cells; return c[c.length - 1].textContent.normalize('NFKC'); };
  const read = simple => { const d = document.createElement('div'); d.innerHTML = YE.matomeHtml({ simple }); const t = $$('table', d); return { 表1: last(t[0]), 表2: last(t[t.findIndex(x => /種 別/.test(x.textContent))]) }; };
  const H = History.committed().summary[Store.data.year];
  return { 決定: dec, 全員: all, 年度末版: read(false), 簡易版: read(true), 次年度に残す合計: Object.values(H).reduce((a, b) => a + b, 0) };
`);
await run('様式9：見出しは1ページ目だけ、20人＋30人ずつ', `
  E2E.load(40); await E2E.open('reports', 1); const d = document.createElement('div'); d.innerHTML = Roster9.html(Roster9.collect());
  return { thead: $$('thead', d).length, 改ページ: $$('.r9-next', d).map(t => t.rows[0].cells[0].textContent) };
`);
await b.send('Emulation.setEmulatedMedia', { media: 'print' });
await run('様式9：長い名前でも、印刷の行が伸びず欄からはみ出さない（どちらも 0）', `
  E2E.load(40);
  Store.data.students.forEach((s, i) => { if (i % 3 === 0) s.name = '架空の苗字の長い生徒　とても長い名前の人物' + i; });
  Store.data.jobs.forEach((j, i) => { if (i % 2 === 0) { j.company = '社会福祉法人架空福祉会　特別養護老人ホームとても長い名称の施設' + i; j.workplace = '愛知県〇〇郡〇〇町大字架空字長い地名の沢一丁目2番地の3　架空ビル4階'; } });
  await E2E.open('reports', 1); $$('#view button').find(x => /印刷/.test(x.textContent)).click(); await E2E.wait(300); document.body.classList.add('printing');
  const tall = $$('#printRoot .r9 tr').filter(tr => tr.getBoundingClientRect().height > parseFloat(tr.style.height) * 96 / 25.4 + 1).length;
  const over = $$('#printRoot .r9 td').filter(td => { if (!td.textContent) return false; const c = td.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(td); const r = g.getBoundingClientRect(); return r.left < c.left - 1.5 || r.right > c.right + 1.5; }).length;
  document.body.classList.remove('printing'); return { 伸びた行: tall, はみ出し: over };
`);
await b.send('Emulation.setEmulatedMedia', { media: '' });
await run('宛名の見本',`E2E.load(3); await E2E.open('docset', 3); return $('#view').textContent.match(/.{0,10}サンプル市.{0,6}/)[0];`);
await run('ダイアログ：入力中に戻る→確認が出る', `
  E2E.load(8); await E2E.open('students'); await E2E.open('jobs'); Jobs.edit('j0'); await E2E.wait(60); $('#modalRoot [data-k="company"]').value = '書き換え'; history.back(); await E2E.wait(300);
  const r = { hash: location.hash, dialogs: $$('#modalRoot h2').map(x => x.textContent) }; await E2E.closeModals(); return r;
`);
await b.ev('Store.dirty = false; clearTimeout(Store._timer); localStorage.clear(); 1');
// 閲覧専用
const { pathToFileURL } = await import('node:url'); const path = await import('node:path');
const tmp = fs.mkdtempSync(path.join(process.env.TEMP, 'e2e-view2-')); fs.cpSync(site, path.join(tmp, 'site'), { recursive: true });
await b.goto(b.url); await b.ev(`localStorage.setItem(Auth.KEY, Auth.PASS_HASH); 1`); await b.send('Page.reload'); await sleep(900); await b.ev(fs.readFileSync(new URL('./page.js', import.meta.url), 'utf8') + '\n1');
const payload = await b.ev('E2E.load(12); Store._payload()');
fs.writeFileSync(path.join(tmp, 'site', 'shared-data.js'), 'window.SHARED_DATA=' + JSON.stringify({ savedAt: new Date().toISOString(), payload: JSON.parse(payload) }) + ';');
await b.ev('Store.dirty = false; clearTimeout(Store._timer); localStorage.clear(); localStorage.setItem(Auth.KEY, Auth.PASS_HASH); 1');
await b.goto(pathToFileURL(path.join(tmp, 'site', '閲覧.html')).href); await sleep(2000); await b.ev(fs.readFileSync(new URL('./page.js', import.meta.url), 'utf8') + '\n1');
await run('閲覧専用の設定画面', `
  await E2E.open('settings'); const vis = ['#dataNew', '#clearCache', '#yearNext'].map(s => $(s) && getComputedStyle($(s)).display); Store.newFile(2026); await E2E.wait(80); await Settings.nextYear();
  return { students: Store.data.students.length, buttons: vis, modals: $('#modalRoot').children.length, errors: E2E.errors };
`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('\nコンソール', [...new Set(b.log)].slice(0, 12));
await b.close();
