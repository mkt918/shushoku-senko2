import { fileURLToPath } from 'node:url';
// ダイアログの入力・連打・日本語入力・戻る・保存と復元・壊れたデータ・日付の境目
import { launch, sleep } from './lib.mjs';
import fs from 'node:fs';
const site = process.argv[2] || fileURLToPath(new URL('../../site', import.meta.url));
const b = await launch({ site });
await b.boot();
await b.ev(fs.readFileSync(new URL('./crawl.js', import.meta.url), 'utf8') + '\n1');
const run = async (name, js) => {
  try { const r = await b.ev(`(async()=>{ E2E.errors=[]; ${js} })()`); console.log(`\n## ${name}\n`, JSON.stringify(r)); }
  catch (e) { console.log(`\n## ${name}  中断`, e.message.slice(0, 400)); }
};
const reload = async () => { await b.send('Page.reload'); await sleep(1200); await b.login(); await b.ev(fs.readFileSync(new URL('./page.js', import.meta.url), 'utf8') + '\n1'); };

await run('ダイアログの入力欄に想定外の値を入れて保存', `
  const targets = [
    ['生徒の編集', () => StudentsPage.edit('s0', ['s0','s1'])],
    ['生徒の追加', () => StudentsPage.edit(null)],
    ['求人の編集', () => Jobs.edit('j0')],
    ['求人の追加', () => Jobs.edit(null)],
    ['進路先の入力(就職)', () => OutcomesPage.edit('s0')],
    ['進路先の入力(進学)', () => OutcomesPage.edit('s7')],
  ];
  const out = [];
  for (const [name, open] of targets) {
    for (const v of ['', '   ', 'abc', '-1', '1.5', '１２３', '<b>&"\\'</b>', 'あ'.repeat(300)]) {
      E2E.load(12); await E2E.closeModals(); E2E.errors = [];
      try { open(); } catch (e) { out.push(name + ' 開けない ' + e.message); break; }
      await E2E.wait(40);
      const m = CRAWL.top(); if (!m) { out.push(name + ' ダイアログが出ない'); break; }
      $$('.modal-body input:not([type=checkbox]):not([type=radio]):not([type=file]), .modal-body textarea', m).forEach(el => { el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); });
      const save = $$('.modal-foot .btn-primary', m).pop(); if (save) save.click(); await E2E.wait(60);
      for (let k = 0; k < 3 && CRAWL.top() && CRAWL.top() !== m; k++) { $$('.modal-foot button', CRAWL.top()).pop().click(); await E2E.wait(50); }
      const msg = $$('#toast .toast').map(t => t.textContent).join('|').slice(0, 80);
      const closed = !CRAWL.top();
      const bad = [...E2E.errors, ...E2E.integrity()];
      await E2E.closeModals();
      for (const p of Pages.list) { await E2E.open(p.id); bad.push(...E2E.bad().map(x => p.id + ': ' + x), ...E2E.errors); E2E.errors = []; }
      const st = Store.data.students.find(s => s.id === 's0'), jb = Store.data.jobs.find(j => j.id === 'j0');
      const extra = name === '生徒の編集' ? { no3: st && st.no3.slice(0, 12), n: Store.data.students.length } : name === '求人の編集' ? { company: jb && String(jb.company).slice(0, 8), openings: jb && jb.openings } : name.endsWith('追加') ? { students: Store.data.students.length, jobs: Store.data.jobs.length } : {};
      out.push({ name, v: v.slice(0, 6), closed, msg, extra, bad: [...new Set(bad)].slice(0, 3) });
    }
  }
  return out;
`);

await run('同じ学籍番号の生徒を追加・番号の重複', `
  E2E.load(8); const res = [];
  StudentsPage.edit(null); await E2E.wait(40);
  const m = CRAWL.top(); const no = $('[data-k="no3"]', m); no.value = Store.data.students[0].no3; no.dispatchEvent(new Event('change',{bubbles:true}));
  $$('.modal-foot .btn-primary', m).pop().click(); await E2E.wait(80);
  res.push({ count: Store.data.students.length, still: !!CRAWL.top(), toast: $$('#toast .toast').map(t=>t.textContent), dlg: CRAWL.top() && CRAWL.top().textContent.replace(/\\s+/g,' ').slice(0,120) });
  return res;
`);

await run('ボタンの連打（ダイアログの保存・確認）', `
  const out = {};
  E2E.load(8); StudentsPage.edit(null); await E2E.wait(40);
  let m = CRAWL.top(); $('[data-k="no3"]', m).value = '3199'; let s = $$('.modal-foot .btn-primary', m).pop(); s.click(); s.click(); s.click(); await E2E.wait(100); out.生徒の追加を3回 = Store.data.students.length - 8;
  await E2E.closeModals(); E2E.load(8); const j0 = Store.data.jobs.length; Jobs.edit(null); await E2E.wait(40); m = CRAWL.top(); $('[data-k="company"]', m).value = '連打株式会社'; s = $$('.modal-foot .btn-primary', m).pop(); s.click(); s.click(); await E2E.wait(100); out.求人の追加を2回 = Store.data.jobs.length - j0;
  await E2E.closeModals(); E2E.load(8); await E2E.open('students'); const add = $$('#view button').find(x => /生徒を追加|＋/.test(x.textContent)); if (add) { add.click(); add.click(); await E2E.wait(80); out.追加ボタンを2回で開くダイアログ = $('#modalRoot').children.length; }
  await E2E.closeModals(); E2E.load(40); await E2E.open('second'); const bt = $$('#view button').find(x => /生徒を追加/.test(x.textContent)); if (bt) { bt.click(); bt.click(); await E2E.wait(80); out.二次の生徒追加を2回で開くダイアログ = $('#modalRoot').children.length; }
  return out;
`);

await run('ダイアログを開いたままブラウザの戻る', `
  E2E.load(8); await E2E.open('students'); await E2E.open('jobs'); Jobs.edit('j0'); await E2E.wait(50);
  history.back(); await E2E.wait(300);
  return { hash: location.hash, modalLeft: $('#modalRoot').children.length, errors: E2E.errors };
`);

// 日本語入力（変換中）の Enter と数字
await run('評定の欄を開く', `E2E.load(8); await E2E.closeModals(); StudentsPage.edit('s0'); await E2E.wait(60); const c = $('[data-gy="y1"]', CRAWL.top()); $$('[data-gy="y1"]', CRAWL.top()).forEach(x=>x.value=''); c.focus(); return !!c;`);
for (const ch of ['３', '４', '５']) {
  await b.send('Input.imeSetComposition', { text: ch, selectionStart: 1, selectionEnd: 1 }); await sleep(80);
  await b.send('Input.insertText', { text: ch }); await sleep(80);
}
await run('日本語入力で全角の 3,4,5 を確定した結果（期待：3,4,5,空）', `return $$('[data-gy="y1"]', CRAWL.top()).slice(0,6).map(x=>x.value);`);
await run('半角キー入力の前準備', `$$('[data-gy="y1"]', CRAWL.top()).forEach(x=>x.value=''); $('[data-gy="y1"]', CRAWL.top()).focus(); return 1;`);
for (const ch of ['3', '4', '5']) { await b.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, key: ch }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch }); await sleep(60); }
await run('半角入力の結果', `const r = $$('[data-gy="y1"]', CRAWL.top()).slice(0,6).map(x=>x.value); await E2E.closeModals(); return r;`);

await run('選考会議の番号欄：変換中の Enter', `
  E2E.load(24); await E2E.open('selection'); const el = $('.slot-no'); el.focus();
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
  return { 変換中のEnterでフォーカスが外れる: document.activeElement !== el };
`);

await run('キーボードだけで押せないもの（クリックできるのに Tab で選べない）', `
  E2E.load(24); const out = new Set();
  const views = await E2E.views();
  for (const v of views) { await E2E.open(v.page, v.tab);
    $$('#view *').forEach(el => { const cs = getComputedStyle(el); if (cs.cursor !== 'pointer') return; if (el.closest('button, a[href], input, select, textarea, label, summary, [tabindex]')) return; if (el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer') return; out.add(v.label + ': ' + el.tagName + '.' + String(el.className).split(' ')[0] + ' ' + Object.keys(el.dataset).join(',') + ' 「' + el.textContent.trim().slice(0, 14) + '」'); });
  }
  return [...out].slice(0, 20);
`);

await run('一時保存：記録して読み直す準備', `
  localStorage.removeItem(APP.storageKey); E2E.load(40); Store.data.students[0].name = '復元テスト'; Store.changed(); await E2E.wait(700);
  window.__n = 1; return { saved: !!localStorage.getItem(APP.storageKey) };
`);
await reload();
await run('再読み込み後の復元', `return { name: Store.data.students[0] && Store.data.students[0].name, n: Store.data.students.length, dirty: Store.dirty, toast: $$('#toast .toast').map(t=>t.textContent), apps: Store.data.applications.length };`);

for (const [label, raw] of [['壊れた JSON', '{"data":{"app":"shu'], ['別のアプリ', '{"data":{"app":"other"}}'], ['中身が null', '{"data":null}'], ['配列でない生徒', '{"data":{"app":"shushoku-senko","year":2026,"students":"x","jobs":null,"settings":null}}'], ['年がない', '{"data":{"app":"shushoku-senko"}}'], ['学科が空', '{"data":{"app":"shushoku-senko","year":2026,"settings":{"departments":[]}}}'], ['生徒の項目が欠けている', '{"data":{"app":"shushoku-senko","year":2026,"students":[{"id":"x","no3":"3101"}],"jobs":[{"id":"y"}],"applications":[{"id":"z","studentId":"x","jobId":"y","round":1,"pref":1,"confirmed":true,"result":"内定"}]}}']]) {
  // ログインのあとは、壊れたデータはファイルを開く道からしか入らない（一時保存は暗号化されている）。同じ中身をファイルとして開く
  let inner; try { inner = JSON.stringify(JSON.parse(raw).data); } catch (e) { inner = raw; }
  await b.ev(`(async () => { E2E.load(3); try { await Store._loadText(${JSON.stringify(inner || '')}, 'x.json', null); } catch (e) { window.__openErr = e.message; } return 1; })()`);
  await run('壊れたデータ：' + label, `
    const bad = []; const views = await E2E.views(); for (const v of views) { await E2E.open(v.page, v.tab); bad.push(...E2E.bad().map(x=>v.label+': '+x), ...E2E.errors.map(x=>v.label+': '+x)); E2E.errors=[]; }
    return { view: $('#view').textContent.trim().length > 20, students: Store.data.students && Store.data.students.length, bad: [...new Set(bad)].slice(0, 8) };
  `);
}
await run('壊れたファイルを開く', `
  localStorage.clear(); E2E.load(3); const out = [];
  for (const t of ['', 'abc', '{', '[]', 'null', '123', '{}', '{"app":"shushoku-senko"}', '{"app":"shushoku-senko","year":"abc"}', '\\ufeff{"app":"shushoku-senko","year":2026}']) {
    try { await Store._loadText(t, 'x.json', null); out.push([t.slice(0, 30), '開いた year=' + Store.data.year]); E2E.load(3); } catch (e) { out.push([t.slice(0, 30), e.message.slice(0, 80)]); }
  }
  return out;
`);
await run('保存→開くで同じ内容になる', `
  const keep = Store.crypt; E2E.load(170); const a = JSON.stringify(Store.data); const t = await Store._payload(); E2E.load(1); await Store._loadText(t, 'a.json', null); const b2 = JSON.stringify(Store.data);
  const plain = a === b2;
  Store.crypt = await Crypt.setup('テスト用-pass'); const enc = await Store._payload(); const hasName = enc.includes('生徒') || enc.includes('ダミー'); const o = await Crypt.open(JSON.parse(enc), 'テスト用-pass'); let wrong; try { await Crypt.open(JSON.parse(enc), 'x'); wrong = '開いた'; } catch (e) { wrong = '開けない'; }
  const same = JSON.stringify(normalizeData(o.data)) === JSON.stringify(Store.data); Store.crypt = keep;
  return { plain, 暗号化の中に平文: hasName, 復号して一致: same, 違うパスワード: wrong, KB: Math.round(a.length / 1024) };
`);

await run('日付の境目（年度の判定と様式13の月の初期値）', `
  const out = [];
  for (const d of ['2026-03-31T23:59', '2026-04-01T00:00', '2026-12-31T23:59', '2027-01-01T00:00', '2027-03-31T12:00', '2027-04-01T00:00']) out.push([d, currentNendo(new Date(d))]);
  const R = Date; const at = s => { window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [s])); } static now() { return new R(s).getTime(); } }; };
  const m = [];
  for (const s of ['2026-04-01T00:30', '2026-04-30T23:30', '2026-05-01T00:30', '2027-02-28T12:00', '2027-03-01T00:30', '2027-04-10T09:00']) { at(s); E2E.load(8); m.push({ now: s, today: todayISO(), form13: Reports.defaultMonth() + '月', hw: Roster9.asOf() }); window.Date = R; }
  return { 年度: out, m };
`);

await run('大量データ（生徒600・求人420）の時間', `
  const t0 = performance.now(); E2E.load(600); const load = performance.now() - t0; const out = [];
  const views = await E2E.views();
  for (const v of views) { const t = performance.now(); await E2E.open(v.page, v.tab); const ms = performance.now() - t - 60; if (ms > 300) out.push([v.label, Math.round(ms)]); }
  const t2 = performance.now(); Store.changed(); await E2E.wait(600);
  return { loadMs: Math.round(load), slow: out, errors: E2E.errors.slice(0, 3), KB: Math.round(JSON.stringify(Store.data).length / 1024) };
`);
await b.ev('localStorage.clear(); Store.dirty = false; clearTimeout(Store._timer); 1');
console.log('\nコンソール', [...new Set(b.log)].filter(x => !/required format|out of range/.test(x)).slice(0, 20));
console.log('ダイアログ', [...new Set(b.dialogs)]);
await b.close();
