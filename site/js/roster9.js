'use strict';
/* ============================================================
   ハローワーク提出（2月末現在）：様式9「就職者名簿」
   元の Excel の体裁（H〜BO の60列・A4 横・79%・数字の行は106）を、
   1つの組み立て（layout）にして、画面・印刷（html）と Excel（xlsx）の両方に使う。
   列の名前（H, BO …）は元の Excel と同じ。
   ============================================================ */

const Roster9 = {
  FIRST: 8, COLS: 60,   // H 列から60列
  MIN_ROWS: 106,        // 様式の整理番号の行数（これより多いときは増やす）
  SCALE: 0.79,          // 様式の印刷倍率
  // ブラウザの印刷は、元の様式を Excel で印刷して測った寸法に合わせる（行は指定より低く、表の幅は 264.8mm になる）
  WIDTH_MM: 264.8,
  ROW_SCALE: 0.906,
  PAGE1_ROWS: 20,       // 1ページ目に入る人数
  PAGE_ROWS: 30,        // 2ページ目からの人数

  asOf() { return Reports.months().find(x => x.m === 2).asOf; },
  title() { return `様式9_就職者名簿_R${reiwa(Store.data.year) + 1}年2月末`; },

  /** 提出する中身を集める */
  collect() {
    const d = Store.data, set = d.settings, asOf = this.asOf();
    const depts = [...new Set(set.departments.map(x => x.name))];
    const grads = depts.map(name => {
      const list = d.students.filter(s => (Students.dept(s) || {}).name === name);
      const m = list.filter(s => s.gender === '男').length, f = list.filter(s => s.gender === '女').length;
      return { name, m, f };
    });
    const rows = [], later = [];
    let others = 0;
    for (const s of [...d.students].sort((a, b) => num(a.no3) - num(b.no3))) {
      const a = Apps.current(s.id), job = Apps.job(a);
      const won = Students.isJobSeeker(s) && a && a.result === '内定' && job;
      if (!won) {
        const o = Outcomes.of(s);
        if (o.type === '就職' && o.status === '決定' && !Students.isJobSeeker(s)) others++;
        continue;
      }
      if (a.resultDate && a.resultDate > asOf) { later.push(s); continue; }
      const place = /[市区町村郡県府都道]/.test(job.workplace || '') ? job.workplace : (job.address || job.workplace || '');
      let pref = Derive.workPref(job, set);
      if (!pref && job.workArea === '県外') {
        const full = Derive.withPref(place, place === job.address ? job.zip : '').match(/^(.{2,3}県)/);
        pref = full ? full[1].slice(0, -1) : '';
      }
      const size = Derive.sizeClass(job.employees);
      const hw = s.hw || {};
      rows.push({
        id: s.id, no3: s.no3, name: s.name, gender: s.gender, dept: (Students.dept(s) || {}).name || '',
        company: job.company || '', pref, place, jobNumber: job.jobNumber || '',
        ind: String(job.industryCode || ''), occ: String(job.occupationCode || ''), size: size ? size.cls : '',
        route: hw.route || '学校', note: hw.note || '',
      });
    }
    const unknown = d.students.filter(s => (s.gender !== '男' && s.gender !== '女') || !Students.dept(s)).length;
    return { rows, grads, later: later.length, others, unknown };
  },
  /** 空欄になっている欄（提出前の確認用） */
  missing(r) {
    return [['gender', '性別'], ['dept', '科名'], ['pref', '都道府県名'], ['place', '所在地'], ['jobNumber', '求人番号'],
      ['ind', '産業分類'], ['occ', '職業分類'], ['size', '従業員の規模']].filter(([k]) => r[k] === '' || r[k] == null).map(x => x[1]);
  },

  colNo(a) { return [...a].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0); },
  colName(n) { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; },

  /** 組み立て。heights＝行の高さ（pt）、cells＝{ r1, r2, c1, c2, v, f(式), 書式 }。b は罫線（左右上下：m太 t細 h極細 d二重 -なし） */
  layout(data) {
    const cells = [], heights = [];
    const add = (range, v, o = {}) => {
      const m = range.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
      cells.push(Object.assign({ c1: this.colNo(m[1]), r1: Number(m[2]), c2: this.colNo(m[3] || m[1]), r2: Number(m[4] || m[2]), v, font: 'ＭＳ 明朝', sz: 11, h: 'center', va: 'center', shrink: true, b: '----' }, o));
    };
    const y = reiwa(Store.data.year) + 1;
    const school = Store.data.settings.school;
    const n = Math.max(this.MIN_ROWS, data.rows.length), last = 10 + n;

    heights[1] = 25; heights[2] = 37.5; heights[3] = 31; heights[4] = 31; heights[5] = 19.5; heights[6] = 26.15; heights[7] = 26.15; heights[8] = 10; heights[9] = 20.15; heights[10] = 20.15;
    const g = { font: 'ＭＳ ゴシック', sz: 22, shrink: false };
    add('H2:L2', '様式９', { sz: 10, h: 'left', va: 'top', shrink: false });
    add('M2:V2', '就 職 者 名 簿', g);
    add('W2:AA2', '（令和', Object.assign({}, g, { h: 'left' }));
    add('AB2:AC2', y, g);
    add('AD2:AE2', '年', g);
    add('AF2:AG2', 2, g);
    add('AH2:AT2', '月末現在）', Object.assign({}, g, { h: 'left' }));
    add('AW3:BM3', school.reportName || school.name || '', { sz: 15, h: 'right' });
    add('H4:K4', `令和${y}`, { sz: 14, h: 'right', b: '---m', shrink: false });
    add('L4:T4', '年３月卒業予定者数', { sz: 14, h: 'left', b: '---m' });
    add('AW4:BI4', '就職決定者数（累計）', { sz: 14, h: 'right' });
    add('BJ4:BN4', data.rows.length, { sz: 14, h: 'right', f: `COUNTA(J11:J${last})` });
    add('BO4', '名', { sz: 14, h: 'right', shrink: false });

    // 学科ごとの卒業予定者数（4学科×2段）
    const groups = [['H:M', 'N:P', 'Q:S', 'T:V'], ['W:AB', 'AC:AE', 'AF:AH', 'AI:AK'], ['AL:AQ', 'AR:AT', 'AU:AW', 'AX:AZ'], ['BA:BF', 'BG:BI', 'BJ:BL', 'BM:BO']];
    const at = (span, r) => { const [a, b] = span.split(':'); return `${a}${r}:${b}${r}`; };
    groups.forEach(([nm, sum, m, f], i) => {
      add(at(nm, 5), '科　　名', { sz: 12, b: 'mmmd' });
      add(at(sum, 5), '計', { sz: 12, b: 'mtmd' });
      add(at(m, 5), '男', { sz: 12, b: 'thmd' });
      add(at(f, 5), '女', { sz: 12, b: 'hmmd' });
      [6, 7].forEach(r => {
        const x = data.grads[(r - 6) * 4 + i];
        const top = r === 7 ? 't' : '-', bottom = r === 7 ? 'm' : '-';
        const mc = m.split(':')[0], fc = f.split(':')[0];
        add(at(nm, r), x ? x.name : '', { sz: 12, h: 'distributed', b: 'mm' + top + bottom });
        add(at(sum, r), x ? x.m + x.f : 0, { sz: 10, b: 'mt' + top + bottom, f: `${mc}${r}+${fc}${r}` });
        add(at(m, r), x ? x.m : '', { sz: 10, b: 'th' + top + bottom });
        add(at(f, r), x ? x.f : '', { sz: 10, b: 'hm' + top + bottom });
      });
    });

    // 名簿の見出し
    const hd = (range, v, o = {}) => add(range, v, Object.assign({ shrink: false, b: 'ttmd' }, o));
    hd('H9:I9', '整理', { b: 'mtm-' });
    hd('H10:I10', '番号', { b: 'mt-d', va: 'top' });
    hd('J9:Q10', '就職者氏名', { sz: 12 });
    hd('R9', '性', { b: 'ttm-', va: 'bottom' });
    hd('R10', '別', { b: 'tt-d', va: 'top' });
    hd('S9:V10', '科　名');
    hd('W9:AE10', '就業先事業所名');
    hd('AF9:AI9', '就業先の', { b: 'ttm-', va: 'bottom' });
    hd('AF10:AI10', '都道府県名', { b: 'tt-d', va: 'top' });
    hd('AJ9:AS10', '就業先所在地');
    hd('AT9:AY10', '求人番号');
    hd('AZ9:BC10', '産業分類番号', { sz: 9 });
    hd('BD9:BG10', '職業分類番号', { sz: 9 });
    hd('BH9:BI10', '従業員\nの規模', { sz: 9, wrap: true });
    hd('BJ9:BK10', '紹介\n経路', { sz: 10, wrap: true });
    hd('BL9:BO10', '備考', { h: 'distributed', b: 'tmmd' });

    // 名簿の行
    const cols = [['H:I', 'no'], ['J:Q', 'name'], ['R', 'gender', { sz: 9 }], ['S:V', 'dept', { sz: 10 }], ['W:AE', 'company', { wrap: true, h: 'left' }],
      ['AF:AI', 'pref'], ['AJ:AS', 'place', { sz: 10 }], ['AT:AY', 'jobNumber'], ['AZ:BC', 'ind', { text: true }], ['BD:BG', 'occ', { text: true }],
      ['BH:BI', 'size'], ['BJ:BK', 'route', { sz: 9 }], ['BL:BO', 'note']];
    for (let i = 0; i < n; i++) {
      const r = 11 + i, x = data.rows[i];
      heights[r] = 25;
      for (const [span, key, o] of cols) {
        const [a, b] = span.split(':');
        const v = key === 'no' ? i + 1 : x ? x[key] : '';
        const side = key === 'no' ? 'mt' : key === 'note' ? 'tm' : 'tt';
        add(`${a}${r}${b ? ':' + b + r : ''}`, v, Object.assign({ b: side + (i === 0 ? 'd' : 't') + (i === n - 1 ? 'm' : 't') }, o));
      }
    }
    return { cells, heights, last, depts: data.grads.map(x => x.name) };
  },

  /* ---------- 画面・印刷 ---------- */
  html(data) {
    const L = this.layout(data);
    const border = { m: '1.4pt solid #000', t: '.5pt solid #000', h: '.5pt dotted #000', d: '2.25pt double #000' };
    const mm = pt => pt * this.SCALE * this.ROW_SCALE * 0.3528;
    const start = new Map(), covered = new Set();
    for (const c of L.cells) {
      start.set(c.r1 + ',' + c.c1, c);
      for (let r = c.r1; r <= c.r2; r++) for (let k = c.c1; k <= c.c2; k++) covered.add(r + ',' + k);
    }
    const td = c => {
      const span = c.c2 - c.c1 + 1;
      const shown = c.v === 0 && c.r1 < 9 && c.r1 !== 4 ? '' : c.v == null ? '' : String(c.v);   // 様式は0を表示しない（4行目の決定者数は出す）
      let size = c.sz * this.SCALE, two = false;
      if (c.shrink && shown) {
        const em = [...shown].reduce((t, ch) => t + (ch.charCodeAt(0) < 256 ? 0.55 : 1), 0), w = span * this.WIDTH_MM / this.COLS - 1;
        // 1行で小さくなりすぎる（長い氏名など）か、折り返しの欄は、2行にする
        // MS 明朝は、小さい大きさだと1字の幅が指定より最大15%ほど広く組まれるので、その分を見込む
        const need = em * 0.3528 * 1.15;
        two = need * size > w && (c.wrap || w / need < 5.5);
        size = Math.max(4.5, Math.min(size, w * (two ? 1.8 : 1) / need));
        // 2行にする欄は、行の高さに収める（行が伸びると、ページがずれる）
        if (two) size = Math.min(size, (mm(L.heights[c.r1]) - 0.4) / (2 * 1.15 * 0.3528));
      }
      if (c.r1 === 9 || c.r1 === 10) {   // 列の見出しは、1行が欄に収まる大きさにする（隣とくっついたり、割れたりしないように）
        const longest = Math.max(1, ...shown.split('\n').map(t => t.length));
        size = Math.min(size, (span * this.WIDTH_MM / this.COLS - 1.2) / (longest * 0.3528 * 1.15));
      }
      const sides = ['left', 'right', 'top', 'bottom'].map((s, i) => border[c.b[i]] ? `border-${s}:${border[c.b[i]]};` : '').join('');
      const align = c.h === 'distributed' ? 'text-align:justify;text-align-last:justify;padding-left:1mm;padding-right:1mm;' : `text-align:${c.h};`;
      // 2行の見出しは、指定した改行だけで折る（小さい文字は指定より広く組まれることがあり、自動で折り返すと4行になる）
      const ws = shown.includes('\n') ? 'white-space:pre;padding:0;' : c.wrap || two ? 'white-space:pre-line;overflow-wrap:anywhere;' : 'white-space:nowrap;';
      const va = { center: 'middle', top: 'top', bottom: 'bottom' }[c.va];
      return `<td colspan="${span}" rowspan="${c.r2 - c.r1 + 1}" style="${sides}${align}${ws}vertical-align:${va};font-size:${size.toFixed(2)}pt;${c.font === 'ＭＳ ゴシック' ? "font-family:'MS Gothic','ＭＳ ゴシック',monospace;" : ''}">${esc(shown)}</td>`;
    };
    const row = r => {
      let out = '', gap = 0;
      const flush = () => { if (gap) out += `<td colspan="${gap}"></td>`; gap = 0; };
      for (let k = this.FIRST; k < this.FIRST + this.COLS; k++) {
        const c = start.get(r + ',' + k);
        if (c) { flush(); out += td(c); } else if (!covered.has(r + ',' + k)) gap++; else flush();
      }
      flush();
      return `<tr style="height:${mm(L.heights[r]).toFixed(2)}mm">${out}</tr>`;
    };
    const rows = (a, b) => { let s = ''; for (let r = a; r <= b; r++) s += row(r); return s; };
    const cg = `<colgroup>${`<col style="width:${(100 / this.COLS).toFixed(4)}%">`.repeat(this.COLS)}</colgroup>`;
    const table = (a, b, cls = '') => `<table${cls}>${cg}<tbody>${rows(a, b)}</tbody></table>`;
    // 列の見出し（9・10行目）は、様式どおり1ページ目だけ（thead にすると、印刷で各ページに繰り返される）。
    // 2ページ目からは、様式と同じ人数ごとに表を分けて、改ページする
    let end = 10 + this.PAGE1_ROWS;
    let out = table(1, 8) + table(9, Math.min(end, L.last));
    for (; end < L.last; end += this.PAGE_ROWS) out += table(end + 1, Math.min(end + this.PAGE_ROWS, L.last), ' class="r9-next"');
    return `<div class="r9">${out}</div>`;
  },
  print(data) {
    Print.open({
      title: this.title(), orientation: 'landscape', margin: '15mm 10mm 5mm 15mm',
      html: `<style>@page { @top-right { content: counter(page) " / " counter(pages); font: 9pt serif; vertical-align: bottom; padding-bottom: 2mm; } }</style><div class="p-page">${this.html(data)}</div>`,
    });
  },

  /* ---------- Excel（書式つき。同梱の JSZip で xlsx を組み立てる） ---------- */
  xlsxFiles(data) {
    const L = this.layout(data);
    const x = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const SHEET = '学校原本';

    // 書式の登録
    const fonts = ['<font><sz val="11"/><name val="ＭＳ Ｐゴシック"/><family val="3"/><charset val="128"/></font>'];
    const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>'];
    const idx = (list, xml) => { let i = list.indexOf(xml); if (i < 0) i = list.push(xml) - 1; return i; };
    const line = { m: 'medium', t: 'thin', h: 'hair', d: 'double' };
    const style = (c, b) => {
      const font = idx(fonts, `<font><sz val="${c.sz}"/><name val="${c.font}"/><family val="${c.font === 'ＭＳ ゴシック' ? 3 : 1}"/><charset val="128"/></font>`);
      const bd = idx(borders, `<border>${['left', 'right', 'top', 'bottom'].map((s, i) => line[b[i]] ? `<${s} style="${line[b[i]]}"><color indexed="64"/></${s}>` : `<${s}/>`).join('')}<diagonal/></border>`);
      const al = `<alignment horizontal="${c.h}" vertical="${c.va}"${c.wrap ? ' wrapText="1"' : c.shrink ? ' shrinkToFit="1"' : ''}/>`;
      return idx(xfs, `<xf numFmtId="${c.text ? 49 : 0}" fontId="${font}" fillId="0" borderId="${bd}" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"${c.text ? ' applyNumberFormat="1"' : ''}>${al}</xf>`);
    };

    const grid = {};   // grid[行][列] = セルの XML
    const put = (r, k, s, v, f) => {
      const ref = this.colName(k) + r, sa = s ? ` s="${s}"` : '';
      let xml;
      if (f) xml = typeof v === 'number' ? `<c r="${ref}"${sa}><f>${x(f)}</f><v>${v}</v></c>` : `<c r="${ref}"${sa} t="str"><f>${x(f)}</f><v>${x(v)}</v></c>`;
      else if (v === '' || v == null) xml = `<c r="${ref}"${sa}/>`;
      else if (typeof v === 'number') xml = `<c r="${ref}"${sa}><v>${v}</v></c>`;
      else xml = `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      (grid[r] = grid[r] || {})[k] = xml;
    };
    const merges = [];
    // Excel の折り返しは縮小と併用できないので、2行に収まらない長い会社名は、文字を小さくする（行の高さは様式のまま）
    const fit = c => {
      if (!c.wrap || c.r1 < 11 || typeof c.v !== 'string') return c;
      const em = [...c.v].reduce((t, ch) => t + (ch.charCodeAt(0) < 256 ? 0.55 : 1), 0), w = (c.c2 - c.c1 + 1) * this.WIDTH_MM / this.COLS - 1;
      const max = Math.floor(2 * w * 0.9 / (em * this.SCALE * 0.3528) * 2) / 2;
      return em && max < c.sz ? Object.assign({}, c, { sz: Math.max(5, max) }) : c;
    };
    for (const c of L.cells) {
      if (c.r1 !== c.r2 || c.c1 !== c.c2) merges.push(`${this.colName(c.c1)}${c.r1}:${this.colName(c.c2)}${c.r2}`);
      for (let r = c.r1; r <= c.r2; r++) for (let k = c.c1; k <= c.c2; k++) {
        const b = (k === c.c1 ? c.b[0] : '-') + (k === c.c2 ? c.b[1] : '-') + (r === c.r1 ? c.b[2] : '-') + (r === c.r2 ? c.b[3] : '-');
        const head = r === c.r1 && k === c.c1;
        put(r, k, style(fit(c), b), head ? c.v : '', head ? c.f : '');
      }
    }

    // 隠し列 A〜G（元の様式の集計用の式。性別＋都道府県・分類・規模をつなげる）
    const home = PREFS[Number(Store.data.settings.homePref)] || '';
    for (let r = 11; r <= L.last; r++) {
      const o = data.rows[r - 11];
      const g = o ? o.gender : '';
      const keys = o ? [g + o.pref, g + o.ind.slice(0, 2), g + o.occ.slice(0, 2), g + o.size] : [g, g, g, g];
      const fm = [`R${r}&AF${r}`, `R${r}&LEFT(AZ${r},2)`, `R${r}&LEFT(BD${r},2)`, `R${r}&BH${r}`];
      keys.forEach((v, i) => put(r, i + 1, 0, v, fm[i]));
      ['B', 'C', 'D'].forEach((col, i) => put(r, i + 5, 0, o && o.pref !== home ? keys[i + 1] : '', `IF($J${r}="","",IF($AF${r}="${home}","",${col}${r}))`));
    }
    // 入力規則の一覧（印刷範囲の外）
    const base = Math.max(157, L.last + 41);
    const prefs = PREFS.slice(1);
    put(base - 1, 8, 0, '県名'); put(base - 1, 9, 0, '科名');
    prefs.forEach((p, i) => put(base + i, 8, 0, p));
    L.depts.forEach((p, i) => put(base + i, 9, 0, p));

    L.heights.forEach((h, r) => { if (h) grid[r] = grid[r] || {}; });   // 空白の行も、高さを書く
    const rowNos = Object.keys(grid).map(Number).sort((a, b) => a - b);
    const sheetData = rowNos.map(r => `<row r="${r}"${L.heights[r] ? ` ht="${L.heights[r]}" customHeight="1"` : ''}>${Object.keys(grid[r]).map(Number).sort((a, b) => a - b).map(k => grid[r][k]).join('')}</row>`).join('');
    const dv = (sqref, formula) => `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${sqref}"><formula1>${x(formula)}</formula1></dataValidation>`;
    const dvs = [
      dv(`R11:R${L.last}`, '"男,女"'), dv(`BJ11:BK${L.last}`, '"学校,安定所"'), dv(`BH11:BI${L.last}`, '"1,2,3,4,5,6"'),
      dv(`S11:V${L.last}`, `$I$${base}:$I$${base + Math.max(1, L.depts.length) - 1}`), dv(`AF11:AI${L.last}`, `$H$${base}:$H$${base + prefs.length - 1}`),
    ];
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const sheet = `${head}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0" showZeros="0" topLeftCell="H1" zoomScale="85"><pane ySplit="10" topLeftCell="H11" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="13.3"/><cols><col min="1" max="7" width="5.61" hidden="1" customWidth="1"/><col min="8" max="67" width="2.844" customWidth="1"/></cols><sheetData>${sheetData}</sheetData><mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells><dataValidations count="${dvs.length}">${dvs.join('')}</dataValidations><pageMargins left="0.5905511811023623" right="0.3937007874015748" top="0.5905511811023623" bottom="0.1968503937007874" header="0.31496062992125984" footer="0.2755905511811024"/><pageSetup paperSize="9" scale="79" orientation="landscape"/><headerFooter><oddHeader>&amp;R&amp;P / &amp;N </oddHeader></headerFooter></worksheet>`;
    const styles = `${head}<styleSheet xmlns="${NS}"><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="標準" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    return {
      '[Content_Types].xml': `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `${head}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="${SHEET}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'${SHEET}'!$H$1:$BO$${L.last}</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>`,
      'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': styles,
      'xl/worksheets/sheet1.xml': sheet,
    };
  },
  async xlsxBlob(data) {
    const zip = new JSZip();
    for (const [path, body] of Object.entries(this.xlsxFiles(data))) zip.file(path, body);
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  },
  async download(data) {
    if (!window.JSZip) { UI.toast('Excel を作る部品（lib/pptxgen.bundle.js）が読み込めていません', 'error'); return; }
    downloadBlob(await this.xlsxBlob(data), this.title() + '.xlsx');
  },
};
