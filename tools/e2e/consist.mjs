import { fileURLToPath } from 'node:url';
// 画面をまたいだ数字の一致（手で数え直した値と比べる）と、ダイアログの個別項目・実際の連打
import { launch, sleep } from './lib.mjs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url));
const b = await launch({ site });
await b.boot();
const run = async (name, js) => {
  try { const r = await b.ev(`(async()=>{ E2E.errors=[]; ${js} })()`); console.log(`\n## ${name}\n`, JSON.stringify(r)); }
  catch (e) { console.log(`\n## ${name}  中断`, e.message.slice(0, 600)); }
};
await run('手計算との照合（生徒170人）', `
  E2E.load(170); const d = Store.data; const diff = []; const eq = (name, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diff.push({ name, 画面: a, 手計算: b }); };
  // 手計算（アプリの関数を使わない）
  const seek = d.students.filter(s => s.course === '就職' && (!s.method || s.method === '学校斡旋'));
  const cur = s => { const l = d.applications.filter(a => a.studentId === s.id && a.confirmed); l.sort((x, y) => y.round - x.round); return l[0] || null; };
  const job = a => a && d.jobs.find(j => j.id === a.jobId);
  const won = seek.filter(s => { const a = cur(s); return a && a.result === '内定' && job(a); });
  const wonBy = asOf => won.filter(s => { const a = cur(s); return !a.resultDate || a.resultDate <= asOf; });
  const conf = d.students.filter(s => cur(s));
  const home = await (async () => { await E2E.open('dashboard'); return $$('#view .stats').map(x => $$('.stat-val', x).map(v => Number(v.textContent))); })();
  eq('ホーム上段 求人/就職希望/確定/内定', home[0], [d.jobs.length, d.students.filter(s => s.course === '就職').length, conf.length, won.length]);
  const wait = seek.filter(s => { const a = cur(s); return a && !a.result; }).length, next = seek.filter(s => { const a = cur(s); return a && (a.result === '不採用' || a.result === '辞退'); }).length, none = seek.filter(s => !cur(s)).length;
  eq('ホーム内定状況 内定/結果待ち/次/未確定', home[1], [won.length, wait, next, none]);
  const foot = $$('#view .dash-tbl tfoot td').map(x => x.textContent.trim());
  const g = (l, x) => l.filter(s => s.gender === x).length;
  eq('ホーム合計行 希望(男女計)内定(男女計)', foot.slice(0, 6).map(Number), [g(seek,'男'), g(seek,'女'), seek.length, g(won,'男'), g(won,'女'), won.length]);
  eq('男＋女＝計（性別未入力があると合わない）', g(seek,'男') + g(seek,'女'), seek.length);
  for (const m of Reports.months()) {
    const f = Reports.form13(m.asOf); const known = seek.filter(s => (s.gender === '男' || s.gender === '女') && Students.dept(s));
    const c = f.cell['合計']['計'];
    eq('様式13 希望 ' + m.label, c.want, known.length);
    eq('様式13 決定 ' + m.label, c.dec, wonBy(m.asOf).filter(s => known.includes(s)).length);
    eq('様式13 管内+管外+県外=決定 ' + m.label, c.decKannai + c.decKangai + c.decOut, c.dec);
    eq('様式13 男+女=計 ' + m.label, f.cell['合計']['男'].dec + f.cell['合計']['女'].dec, c.dec);
    for (const k of Object.keys(c)) eq('様式13 学科の和=合計 ' + k + m.label, f.groups.reduce((t, gg) => t + f.cell[gg]['計'][k], 0), c[k]);
  }
  const list = Reports.appList(); eq('内定一覧の内定（学校斡旋以外の確定を含まないか）', list.filter(x => x.result === '内定').length, won.length);
  eq('内定・受験一覧の件数', list.length, conf.length);
  const st = Reports.stat(); eq('統計調査の合計', st.reduce((t, r) => t + r.total, 0), won.filter(s => s.gender === '男' || s.gender === '女').length);
  eq('統計調査 職業コードなし＋分類の列＝合計', st.reduce((t, r) => t + r.counts.reduce((a, b) => a + b, 0) + r.noCode, 0), st.reduce((t, r) => t + r.total, 0));
  const hw = Roster9.collect(); eq('様式9の人数（2月末まで）', hw.rows.length, wonBy('2027-02-28').length);
  eq('様式9の卒業予定者数の和', hw.grads.reduce((t, x) => t + x.m + x.f, 0), d.students.filter(s => s.gender === '男' || s.gender === '女').length);
  eq('様式9の卒業予定者数と全員（性別未入力は？）', hw.grads.reduce((t, x) => t + x.m + x.f, 0), d.students.length);
  const bd = Reports.boardRows('2027-02-28', ''); eq('教委 卒業予定者=男+女', bd.rows[2][1], bd.rows[0][1] + bd.rows[1][1]);
  eq('教委 内定者（2月末）', bd.rows[2][7], wonBy('2027-02-28').filter(s => s.gender === '男' || s.gender === '女').length);
  const outAll = d.students.map(s => Outcomes.of(s));
  const oj = outAll.filter(o => o.type === '就職' && o.status === '決定').length, os = outAll.filter(o => o.type === '進学' && o.status === '決定').length;
  const m = YE.matomeData ? YE.matomeData() : null;
  await E2E.open('yearend', 0); const matome = $('#view').textContent.replace(/\\s+/g, ' ').slice(0, 900);
  await E2E.open('yearend', 4); const allN = $$('#view table tbody tr').length; eq('全生徒の進路先の行数', allN, d.students.length);
  await E2E.open('outcomes'); const outText = $('#view').textContent.replace(/\\s+/g, ' ').slice(0, 400);
  await E2E.open('selection'); eq('選考会議の行数＝就職希望（途中加入を除く）', $$('#view .slot-no').length / 5, seek.filter(s => !Students.lateEntrant(s)).length);
  await E2E.open('applications'); const apText = $('#view').textContent.replace(/\\s+/g, ' ').slice(0, 300);
  await E2E.open('second'); const sc = $$('#view .sc-card').length; const secondText = $('#view').textContent.replace(/\\s+/g, ' ').slice(0, 300);
  return { seekers: seek.length, won: won.length, wait, next, none, 決定_就職: oj, 決定_進学: os, diff: diff.slice(0, 14), ndiff: diff.length, matome, outText, apText, sc, secondText };
`);

await run('ポイントと順位の手計算（生徒40人）', `
  E2E.load(40); const rows = Points.ranking(); const bad = [];
  for (const r of rows) { const s = r.s; const all = [...s.grades.y1, ...s.grades.y2, ...s.grades.y3]; const learn = all.length ? Math.round(all.reduce((a,b)=>a+b,0)/all.length*10 + 1e-9)/10 : null;
    const sum = a => a.reduce((t,v)=>t+(v||0),0), ab = sum(s.absent), la = sum(s.late)+sum(s.early);
    const life = Math.round(((ab<=0?0.2:ab<=5?0.15:ab<=9?0.1:0) + (la<=0?0.15:la<=5?0.1:la<=9?0.05:0) + (s.disc3?0:0.1) + (s.disc12?0:0.05))*100)/100;
    const sp = Math.round(((s.club3?0.1:0)+(s.captain?0.1:0)+Math.min(s.council*0.05,0.1))*100)/100;
    const fin = learn==null?null:Math.round((learn+life+sp)*100)/100;
    if (r.p.learning !== learn || r.p.life !== life || r.p.special !== sp || r.p.final !== fin) bad.push([s.no3, r.p.learning, learn, r.p.life, life, r.p.special, sp, r.p.final, fin]); }
  const ranked = rows.filter(r => r.overall).sort((a,b)=>a.overall-b.overall);
  let order = 0; for (let i=1;i<ranked.length;i++) { const a=ranked[i-1], b=ranked[i]; if (a.p.final < b.p.final) order++; }
  await E2E.open('ranking'); return { bad: bad.slice(0,5), nbad: bad.length, order逆転: order, 行: $$('#view tbody tr').length };
`);

await run('生徒の編集：番号以外の欄に想定外の値', `
  const out = [];
  for (const v of ['', 'abc', '-1', '1.5', '999999', '１２', '<b>&"\\'</b>', 'あ'.repeat(300)]) {
    E2E.load(12); await E2E.closeModals(); StudentsPage.edit('s0', ['s0','s1']); await E2E.wait(40); const m = CRAWL_top();
    function CRAWL_top() { return $('#modalRoot').lastElementChild; }
    $$('.modal-body input:not([type=checkbox]):not([type=radio]), .modal-body textarea', m).forEach(el => { if (['no3','no1','no2'].includes(el.dataset.k)) return; el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); });
    $$('.modal-foot .btn-primary', m).pop().click(); await E2E.wait(60);
    const s = Store.data.students.find(x => x.id === 's0'); const p = Points.calc(s, Store.data.settings.pointRules);
    const bad = [...E2E.errors, ...E2E.integrity()];
    const closed = !CRAWL_top(); await E2E.closeModals();
    for (const pg of ['dashboard','students','ranking','selection']) { await E2E.open(pg); bad.push(...E2E.bad().map(x => pg+': '+x)); }
    out.push({ v: v.slice(0,8), closed, council: s.council, mogi: s.mogi, absent: s.absent, final: p.final, bad: [...new Set(bad)].slice(0,3) });
  }
  return out;
`);

await run('設定：学科の番号範囲・ポイント規定に想定外の値', `
  const out = [];
  E2E.load(24); await E2E.open('settings'); const nums = $$('#view input').filter(i => i.dataset && Object.keys(i.dataset).length).slice(0, 80);
  return [...new Set(nums.map(i => Object.keys(i.dataset).join(',') + ':' + i.type))].slice(0, 30);
`);

// 実際のマウスで連打
await run('連打の準備（求人の追加）', `E2E.load(8); Jobs.edit(null); await E2E.wait(60); const m = $('#modalRoot').lastElementChild; $('[data-k="company"]', m).value = '連打株式会社'; const s = $$('.modal-foot .btn-primary', m).pop(); const r = s.getBoundingClientRect(); window.__pt = [r.x + r.width/2, r.y + r.height/2]; window.__j = Store.data.jobs.length; return window.__pt;`);
const click = async (x, y, n) => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: n }); };
let [x, y] = await b.ev('window.__pt'); await click(x, y, 1); await sleep(30); await click(x, y, 2); await sleep(200);
await run('実際のダブルクリックで増えた求人（期待：1）', `return { added: Store.data.jobs.length - window.__j, modals: $('#modalRoot').children.length };`);
await run('連打の準備（追加ボタン）', `await E2E.closeModals(); await E2E.open('jobs'); const s = $$('#view button').find(x => /登録/.test(x.textContent)); const r = s.getBoundingClientRect(); window.__pt = [r.x + r.width/2, r.y + r.height/2]; return s.textContent;`);
[x, y] = await b.ev('window.__pt'); await click(x, y, 1); await sleep(30); await click(x, y, 2); await sleep(200);
await run('実際のダブルクリックで開くダイアログ（期待：1）', `return { modals: $('#modalRoot').children.length };`);
console.log('\nコンソール', [...new Set(b.log)].slice(0, 12));
await b.close();
