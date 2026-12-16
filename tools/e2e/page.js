// ブラウザの中で使うテスト用の部品（ダミーデータだけ。実在の名前は使わない）
window.E2E = {
  errors: [],
  printed: 0,
  downloads: [],
  stub() {
    window.print = () => { E2E.printed++; };
    window.open = () => null;
    window.showOpenFilePicker = window.showSaveFilePicker = window.showDirectoryPicker = () => Promise.reject(new DOMException('テストで取り消し', 'AbortError'));
    HTMLAnchorElement.prototype.click = (orig => function () { if (this.download) { E2E.downloads.push(this.download); return; } return orig.call(this); })(HTMLAnchorElement.prototype.click);
    const wf = window.XLSX && XLSX.writeFile; if (wf) XLSX.writeFile = (wb, n) => { E2E.downloads.push(n); XLSX.write(wb, { type: 'array', bookType: /csv$/i.test(n) ? 'csv' : 'xlsx' }); };
    HTMLInputElement.prototype.click = (orig => function () { if (this.type === 'file') return; return orig.call(this); })(HTMLInputElement.prototype.click);
    if (window.PptxGenJS) PptxGenJS.prototype.writeFile = async function (o) { E2E.downloads.push((o && o.fileName) || 'pptx'); await this.write({ outputType: 'arraybuffer' }); };
    addEventListener('error', e => E2E.errors.push('error: ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
    addEventListener('unhandledrejection', e => E2E.errors.push('reject: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  },

  seed(n = 40, { hostile = false } = {}) {
    let r = 7; const rnd = m => { r = (r * 48271) % 2147483647; return r % m; };
    const bad = '<img src=x onerror="window.__xss=1">&"\'';
    const H = s => hostile ? s + bad : s;
    const d = blankData(2026);
    Object.assign(d.settings.school, { name: H('〇〇高等学校'), reportName: H('〇〇高等学校（全日制）'), zip: '000-0000', address: H('愛知県〇〇市〇〇町1-1'), tel: '000-000-0000', fax: '000-000-0001', principal: H('校長 太郎'), director: H('主事 次郎') });
    d.settings.homePref = '23'; d.settings.kannaiCities = ['〇〇市']; d.settings.kannaiOfficeCodes = ['23110'];
    if (hostile) d.settings.departments.forEach(x => { x.name += bad; x.short = '<b>'; });
    const base = [3101, 3301, 3501, 3601];
    const inds = ['061', '241', '311', '561', '833', '854', '791', '441', '', '391'];
    const occs = ['034-01', '036', '061-02', '069', '076', '083', '090', '096', '', '045'];
    const nj = Math.max(n ? 1 : 0, Math.ceil(n * 0.7));
    for (let i = 0; i < nj; i++) {
      const out = i % 7 === 3;
      d.jobs.push({
        id: 'j' + i, kind: ['一般', '一般', '一般', '指名', '事前選考'][i % 5], receiptNo: '0701' + String(1000 + i) + (i % 3), jobNumber: (out ? '21010' : i % 4 ? '23110' : '23010') + '-' + String(10000 + i),
        openings: 1 + (i % 6 === 0 ? 2 : 0), employment: '正社員', company: H(i === 2 ? '非常に長い名前の架空ホールディングス株式会社　東海第二製造事業本部　中央物流センター' : `ダミー${i + 1}株式会社`), kana: 'ダミー' + (i + 1), zip: '000-0000',
        address: H(out ? '岐阜県〇〇市2-2' : '愛知県〇〇市中央町三丁目' + (i + 1) + '番地'), tel: '000-111-2222', employees: [12, 45, 150, 420, 700, 2400, null][i % 7], capital: 1000 + i, business: H('架空の事業内容'),
        jobTitle: H(['一般事務', '製造オペレーター', '販売スタッフ', '介護職員'][i % 4]), workplace: H(out ? '岐阜県〇〇市' : i % 9 === 5 ? '本社' : '〇〇市'), workArea: out ? '県外' : '県内', salary: 185000 + i * 100, holidays: 105 + (i % 20), visitOk: '可', visitInfo: H('7月下旬'),
        industryCode: inds[i % inds.length], occupationCode: occs[i % occs.length], dept: H('総務部'), contact: H('担当 花子'), sendZip: '', sendAddress: '', sendDept: i % 8 === 1 ? H('人事課') : '', sendContact: '', memo: H('メモ'),
      });
    }
    let jp = 0;
    for (let i = 0; i < n; i++) {
      const s = blankStudent(String(base[i % 4] + Math.floor(i / 4)));
      s.id = 's' + i; s.no1 = String(1101 + i); s.no2 = String(2101 + i); s.name = H(i === 1 ? '長い氏名の生徒　アレクサンドロス・クリストファー' : i === 2 ? '生徒😀𠮷' : `生徒${i + 1}`); s.gender = i % 9 === 8 ? '' : i % 2 ? '女' : '男';
      s.grades = { y1: Array.from({ length: 8 }, () => 2 + rnd(4)), y2: Array.from({ length: 8 }, () => 2 + rnd(4)), y3: i % 11 === 10 ? [] : Array.from({ length: 6 }, () => 2 + rnd(4)) };
      if (i % 13 === 12) s.grades = { y1: [], y2: [], y3: [] };
      s.absent = [rnd(4), rnd(4), rnd(6)]; s.late = [rnd(3), rnd(3), rnd(3)]; s.early = [0, rnd(2), 0];
      s.club3 = i % 3 === 0; s.captain = i % 10 === 0; s.council = i % 15 === 0 ? 2 : 0; s.mogi = i % 6 === 5 ? null : i + 1;
      s.course = i % 10 < 7 ? '就職' : i % 10 < 9 ? '進学' : 'その他';
      s.method = s.course === '就職' ? (i % 17 === 4 ? '自己開拓' : i % 23 === 6 ? '公務員' : i % 2 ? '学校斡旋' : '') : s.course === '進学' ? '指定校' : '';
      s.hope = H('第一希望の記述'); s.hopeJob = H('事務'); s.note = H('備考\n2行目'); s.disability = i % 19 === 3; s.group = String(1 + i % 4);
      if (s.course === '進学') s.dest = { type: '進学', status: i % 3 ? '決定' : '活動中', level: ['senshu', 'junior', 'univ'][i % 3], school: H(`ダミー${i % 5}学園大学`), faculty: H('経営学部'), dept: H('経営学科'), exam: '指定校推薦', note: '' };
      if (s.course === '就職' && s.method === '自己開拓') s.dest = { type: '就職', status: '決定', jobKind: '斡旋外', company: H('架空商店'), ind: 'I', occ: '', jobTitle: H('販売'), note: '' };
      d.students.push(s);
      if (Students.isJobSeeker(s)) {
        const j1 = d.jobs[jp++ % nj], j2 = d.jobs[(jp + 3) % nj], j3 = d.jobs[(jp + 5) % nj];
        const k = i % 8;
        const a = blankApplication(s.id, j1.id, 1, 1); a.id = 'a' + i;
        d.applications.push(a);
        if (j2 !== j1) { const b = blankApplication(s.id, j2.id, 1, 2); b.id = 'b' + i; d.applications.push(b); }
        if (j3 !== j1 && j3 !== j2) { const c = blankApplication(s.id, j3.id, 1, 3); c.id = 'c' + i; d.applications.push(c); }
        if (k !== 7) {
          a.confirmed = true; a.visitCaller = H('教員A'); a.visitDate = '2026-07-2' + (i % 9); a.visitTime = '10:00'; a.visitNote = H('持ち物'); a.visitDone = k < 4;
          if (k < 6) { a.docsSent = true; a.docsSentDate = '2026-09-05'; a.examDate = '2026-09-1' + (6 + i % 3); a.examTime = '09:30'; }
          if (k < 3) { a.result = '内定'; a.resultDate = ['2026-09-20', '2026-10-31', '2026-11-01'][k]; a.reportSubmitted = k === 0; }
          if (k === 3 || k === 4) { a.result = '不採用'; a.resultDate = '2026-09-25'; }
          if (k === 4) { const n2 = blankApplication(s.id, j2.id, 2, 1); n2.id = 'n' + i; n2.confirmed = true; n2.result = i % 16 === 4 ? '内定' : ''; n2.resultDate = n2.result ? '2027-03-05' : ''; d.applications.push(n2); }
        }
      }
    }
    if (n) d.surveys.push({ id: 'sv1', year: 2026, label: H('4月調査'), date: '2026-04-14', responses: d.students.slice(0, Math.ceil(n * 0.9)).map((s, i) => ({ no3: s.no3, gender: s.gender, course: s.course || '未定', method: s.course === '進学' ? '指定校推薦' : '', field: s.course === '進学' ? 'その他' : '', school: s.course === '進学' ? '大学' : '', decided: '決まっている', destination: H('架空校'), jobMethod: s.course === '就職' ? '学校斡旋' : '', job: s.course === '就職' ? '事務' : '', worry: H('不安'), other: '', reason: H('理由\n改行'), at: '2026-04-14 08:00', count: 1 + (i % 11 === 0 ? 1 : 0), edited: false })) });
    d.history.work.push({ id: 'h1', name: H('ダミー1株式会社'), ind: 'E', counts: { 2023: 2, 2024: 1, 2025: 3 }, ord: 1 }, { id: 'h2', name: H('過去だけ商事'), ind: 'I', counts: { 2021: 1 }, ord: 2 });
    d.history.senshu.push({ id: 'h3', sec: 'shitei', field: H('看護'), fieldNo: 1, name: H('架空看護専門学校'), counts: { 2025: 1 }, marks: {}, ord: 1 });
    d.history.univ.push({ id: 'h4', level: 'univ', sec: 'shitei', school: H('架空大学'), faculty: '経済', dept: '経済', counts: { 2025: 2 }, marks: {}, ord: 1 });
    d.history.jobs = { 2024: 1500, 2025: 1570 };
    return d;
  },
  load(n, opt) { Store.data = normalizeData(E2E.seed(n, opt)); Store.resetSession(); Store.dirty = false; UI.renderFileBar(); UI.route(); },

  /** 画面に出てはいけない文字・要素 */
  bad(root = document.body) {
    const out = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (n.parentElement.closest('script,style')) continue;
      const m = n.textContent.match(/\bundefined\b|\bNaN\b|\bnull\b|\[object |Infinity|令和NaN|Invalid Date/);
      if (m) out.push(`${m[0]} ← 「${n.textContent.trim().slice(0, 80)}」`);
    }
    $$('input,textarea,select', root).forEach(e => { if (/^(undefined|NaN|null|\[object)/.test(e.value)) out.push('入力欄の値 ' + e.value + ' ' + (e.dataset.k || e.id || e.className)); });
    if (window.__xss) out.push('XSS 実行');
    if (document.querySelector('img[src="x"]')) out.push('HTML が解釈された img');
    return [...new Set(out)];
  },
  /** データの整合性 */
  integrity() {
    const d = Store.data, out = [];
    const sid = new Set(d.students.map(s => s.id)), jid = new Set(d.jobs.map(j => j.id));
    for (const a of d.applications) { if (!sid.has(a.studentId)) out.push('生徒のない応募 ' + a.id); if (!jid.has(a.jobId)) out.push('求人のない応募 ' + a.id); }
    const key = {};
    for (const a of d.applications) if (a.confirmed) { const k = a.studentId + ':' + a.round; key[k] = (key[k] || 0) + 1; }
    Object.entries(key).forEach(([k, v]) => { if (v > 1) out.push('同じ次で確定が2件 ' + k); });
    const ids = d.applications.map(a => a.id); if (new Set(ids).size !== ids.length) out.push('応募の id が重複');
    if (new Set(d.students.map(s => s.id)).size !== d.students.length) out.push('生徒の id が重複');
    if (new Set(d.jobs.map(s => s.id)).size !== d.jobs.length) out.push('求人の id が重複');
    const walk = (o, p) => { if (typeof o === 'number' && !Number.isFinite(o)) out.push('数でない値 ' + p); else if (o === undefined) out.push('undefined ' + p); else if (o && typeof o === 'object') for (const k in o) walk(o[k], p + '.' + k); };
    walk(d, 'data');
    try { normalizeData(JSON.parse(JSON.stringify(d))); } catch (e) { out.push('読み直せない ' + e.message); }
    return [...new Set(out)].slice(0, 10);
  },
  wait: (ms = 60) => new Promise(r => setTimeout(r, ms)),
  /** 模擬のファイル（File System Access API の形だけ）。failNext 回だけ書き込みに失敗、perm で許可、bump(中身) で別の PC が書いたふり、delay で書き込みを遅らせる */
  mockFile(name = 'data.json', text = '') {
    const f = {
      kind: 'file', name, text, mtime: 1, perm: 'granted', failNext: 0, writes: 0, delay: 0,
      async queryPermission() { return f.perm; }, async requestPermission() { return f.perm; },
      async getFile() { const s = f.text; return { name, size: new Blob([s]).size, lastModified: f.mtime, text: async () => s }; },
      async createWritable() {
        if (f.failNext > 0) { f.failNext--; throw new DOMException('同期中', 'NoModificationAllowedError'); }
        let buf = '';
        return { async write(x) { buf += typeof x === 'string' ? x : await new Blob([x]).text(); }, async close() { if (f.delay) await new Promise(r => setTimeout(r, f.delay)); f.text = buf; f.mtime += 10; f.writes++; } };
      },
      bump(s) { f.text = s; f.mtime += 1000; },
    };
    return f;
  },
  /** 模擬のフォルダ（File System Access API の形だけ）。files[パス] に中身（文字列）、dirs に下のフォルダ */
  mockDir(name = 'site', files = {}) {
    const dir = {
      kind: 'directory', name, files: Object.assign({}, files), dirs: {}, perm: 'granted', failWrite: null, writes: [],
      async queryPermission() { return dir.perm; }, async requestPermission() { return dir.perm; },
      async getFileHandle(n, o = {}) {
        if (!(n in dir.files)) { if (!o.create) throw new DOMException('なし', 'NotFoundError'); dir.files[n] = ''; }
        return E2E._mockFileIn(dir, n);
      },
      async getDirectoryHandle(n, o = {}) {
        if (!dir.dirs[n]) { if (!o.create) throw new DOMException('なし', 'NotFoundError'); dir.dirs[n] = E2E.mockDir(n); }
        return dir.dirs[n];
      },
      async removeEntry(n, o = {}) { if (n in dir.files) delete dir.files[n]; else if (dir.dirs[n]) delete dir.dirs[n]; else throw new DOMException('なし', 'NotFoundError'); },
      async *entries() { for (const n of Object.keys(dir.files)) yield [n, E2E._mockFileIn(dir, n)]; for (const n of Object.keys(dir.dirs)) yield [n, dir.dirs[n]]; },
      async *values() { for await (const [, h] of dir.entries()) yield h; },
    };
    return dir;
  },
  _mockFileIn(dir, n) {
    return {
      kind: 'file', name: n,
      async getFile() { const s = dir.files[n]; return { name: n, size: new Blob([s]).size, lastModified: dir.mtime?.[n] || 1, text: async () => s, arrayBuffer: async () => new TextEncoder().encode(s).buffer }; },
      async createWritable() {
        if (dir.failWrite && dir.failWrite(n)) throw new DOMException('書けない', 'NoModificationAllowedError');
        let buf = '';
        return { async write(x) { buf += typeof x === 'string' ? x : new TextDecoder().decode(x instanceof Blob ? await x.arrayBuffer() : x); }, async close() { dir.files[n] = buf; dir.writes.push(n); (dir.mtime = dir.mtime || {})[n] = Date.now(); } };
      },
      async queryPermission() { return dir.perm; }, async requestPermission() { return dir.perm; },
    };
  },
  async closeModals() { $('#modalRoot').innerHTML = ''; $('#toast').innerHTML = ''; document.body.classList.remove('printing'); },
  /** 画面とタブの一覧 */
  tabSel: '.tabs [data-tab], .tabs button',
  async open(page, tab = null) {
    await this.closeModals();
    if (location.hash !== '#/' + page) { location.hash = '#/' + page; await this.wait(30); }
    UI.route();
    if (tab != null) { const b = $$(this.tabSel, $('#view'))[tab]; if (b) b.click(); }
    await this.wait(30);
  },
  async views() {
    const out = [];
    for (const p of Pages.list) {
      await this.open(p.id);
      const tabs = $$(this.tabSel, $('#view')).map(b => b.textContent.trim().replace(/\s+/g, ''));
      if (!tabs.length) out.push({ page: p.id, tab: null, label: p.title });
      else tabs.forEach((t, i) => out.push({ page: p.id, tab: i, label: p.title + '／' + t }));
    }
    return out;
  },
  /** 横のはみ出し */
  overflow() {
    const vw = document.documentElement.clientWidth, out = [];
    if (document.documentElement.scrollWidth > vw + 1) out.push(`ページが横にはみ出す ${document.documentElement.scrollWidth}>${vw}`);
    const scrolls = el => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (p !== document.body && p !== document.documentElement && (o === 'auto' || o === 'scroll' || o === 'hidden')) return p; } return null; };
    $$('#view *, .top *, .side *').forEach(el => {
      const b = el.getBoundingClientRect(); if (!b.width || !b.height) return;
      if (b.right > vw + 2 && !scrolls(el)) out.push(`右にはみ出す ${el.tagName}.${String(el.className).split(' ')[0]} 「${el.textContent.trim().slice(0, 24)}」 ${Math.round(b.right)}`);
      if (['BUTTON', 'A', 'TH', 'TD', 'H1', 'H2', 'H3', 'LABEL', 'SPAN'].includes(el.tagName) && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && getComputedStyle(el).overflow !== 'visible') out.push(`文字が切れる ${el.tagName}.${String(el.className).split(' ')[0]} 「${el.textContent.trim().slice(0, 30)}」`);
    });
    return [...new Set(out)].slice(0, 8);
  },
  small() {
    return [...new Set($$('#view button, #view a[href], #view input[type=checkbox], .top button, #nav a').filter(el => { const b = el.getBoundingClientRect(); const t = el.matches('input') ? (el.closest('label') || el).getBoundingClientRect() : b; return t.width && (t.height < 20 || t.width < 20); }).map(el => { const b = el.getBoundingClientRect(); return `${el.tagName}.${String(el.className).split(' ')[0]} 「${el.textContent.trim().slice(0, 12)}」 ${Math.round(b.width)}x${Math.round(b.height)}`; }))].slice(0, 8);
  },
};
E2E.stub();
