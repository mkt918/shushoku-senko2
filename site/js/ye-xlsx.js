'use strict';
/* 年度末の資料の Excel（就職先一覧・専修各種・四大短大）。2026-12-22：これまで使っている様式（列幅・罫線・フォント・段組・改ページ）に合わせる。
   同梱の JSZip（lib/pptxgen.bundle.js）で xlsx を組み立てる。細かい調整は、出力したファイルを Excel で直す。 */
const YeXlsx = {
  FONT: 'HGｺﾞｼｯｸM',
  /** 年の見出し：令和は 1〜、平成は 30 などの数字だけ（様式どおり） */
  yn(y) { return y >= 2019 ? y - 2018 : y - 1988; },
  /** 人数のセル。印（※）は数字の後ろに、「募集停止」などの文字はそのまま。0 は空欄 */
  val(r, y, n) {
    const m = (r.marks || {})[y] || '';
    return n ? (m ? `${n}${m}` : n) : m;
  },

  /* ---------- 組み立て（シートの部品） ---------- */
  sheet(widths, hidden = []) {
    return {
      widths, hidden, cells: new Map(), heights: {}, merges: [], breaks: [],
      put(r, c, v, st) { this.cells.set(`${r},${c}`, { r, c, v, st }); },
      merge(r1, c1, r2, c2) { if (r1 !== r2 || c1 !== c2) this.merges.push([r1, c1, r2, c2]); },
    };
  },
  ST: {
    title: { sz: 21, b: true, h: 'center' },
    head1: { sz: 13.5, b: true },
    plain: {},
    bold: { b: true },
    underB: { b: true, under: true },
    under: { under: true },
    th: { h: 'center', box: true, shrink: true },
    thB: { b: true, h: 'center', box: true, shrink: true },
    name: { h: 'left', box: true, shrink: true },
    num: { h: 'center', box: true, shrink: true },
    note: { wrap: true, top: true },
  },

  /* ---------- 2段組（就職先・専修各種）：塊を左の段→右の段→次のページの順に流す ---------- */
  /** blocks：{ title, rows:[[名前, 値…]], head:[見出し], brk?:右の段から始める }。pages は各段の行の並び */
  flow(blocks, cap) {
    const pages = [{ cols: [[], []] }];
    let p = 0, k = 0;
    const col = () => pages[p].cols[k];
    const room = () => cap(p) - col().length;
    const next = () => { if (k === 0) k = 1; else { k = 0; p++; pages.push({ cols: [[], []] }); } };
    blocks.forEach(b => {
      if (b.lead) {   // 次の段の頭に置く見出し（指定校が左の段に収まれば、右の段の先頭）
        if (k === 0 && col().length) next(); else if (col().length) col().push({ type: 'blank' });
        col().push({ type: 'lead', text: b.lead }); return;
      }
      if (b.lines) {   // 注記などの、分けない塊
        if (col().length && room() < b.lines) next();
        col().push({ type: 'note', text: b.text, lines: b.lines });
        for (let i = 1; i < b.lines; i++) col().push({ type: 'blank' });
        return;
      }
      let i = 0, cont = false;
      do {
        const left = b.rows.length - i, gap = col().length && col()[col().length - 1].type !== 'lead' ? 1 : 0;
        const need = gap + 2 + left;
        // 短い塊は段をまたがせない。長い塊も、見出しだけが残らないようにする
        if (col().length && need > room() && (left <= 15 || room() < gap + 5)) { next(); continue; }
        if (gap) col().push({ type: 'blank' });
        col().push({ type: 'title', text: cont ? `${b.title}（続き）` : b.title });
        col().push({ type: 'head', cells: b.head });
        const n = Math.max(1, Math.min(left, room()));
        b.rows.slice(i, i + n).forEach(cells => col().push({ type: 'row', cells }));
        i += n; cont = true;
        if (i < b.rows.length) next();
      } while (i < b.rows.length);
    });
    return pages;
  },
  /** flow の結果をシートに書く。left は左の段の最初の列（1始まり）、right は右の段の最初の列 */
  drawFlow(S, pages, opt) {
    const { starts, ncol, top, st } = opt;
    let base = top;
    pages.forEach((pg, p) => {
      const len = Math.max(pg.cols[0].length, pg.cols[1].length);
      pg.cols.forEach((lines, k) => {
        const c0 = starts[k];
        lines.forEach((l, i) => {
          const r = base + i;
          if (l.type === 'lead') S.put(r, c0, l.text, st.lead);
          else if (l.type === 'title') { for (let j = 0; j < ncol; j++) S.put(r, c0 + j, j ? '' : l.text, st.title); }
          else if (l.type === 'head') l.cells.forEach((v, j) => S.put(r, c0 + j, v, st.head));
          else if (l.type === 'row') l.cells.forEach((v, j) => S.put(r, c0 + j, v, j ? this.ST.num : this.ST.name));
          else if (l.type === 'note') { for (let a = 0; a < l.lines; a++) for (let j = 0; j < ncol; j++) S.put(r + a, c0 + j, a || j ? '' : l.text, this.ST.note); S.merge(r, c0, r + l.lines - 1, c0 + ncol - 1); }
        });
      });
      base += len;
      if (p < pages.length - 1) S.breaks.push(base - 1);
    });
    for (let r = top; r < base; r++) S.heights[r] = opt.height;
  },

  /* ---------- 就職先一覧 ---------- */
  work() {
    const t = History.workTable(), FY = Store.data.year, ny = t.years.length, ncol = ny + 2;   // 会社名＋年度＋それ以前（非表示）
    const widths = [32.1, ...Array(ny + 1).fill(3.3), 2.4, 33, ...Array(ny + 1).fill(3.3)];
    const S = this.sheet(widths, [ncol, ncol * 2 + 1]);
    S.put(1, 1, '年度別学校斡旋就職先一覧表', this.ST.title); S.merge(1, 1, 1, ncol * 2 + 1); S.heights[1] = 24.4; S.heights[2] = 15;
    const head = ['会　　社　　名', ...t.years.map(y => this.yn(y)), '前'];
    const blocks = t.groups.map(g => ({
      title: g.ind ? `${OC.fw(g.ind)}　${OC.IND_NAMES[g.ind] || ''}` : g.label, head,
      rows: g.rows.map(x => [x.r.name, ...t.years.map((y, i) => this.val(x.r, y, x.cells[i])), x.older || '']),
    }));
    this.drawFlow(S, this.flow(blocks, p => (p ? 53 : 56)), { starts: [1, ncol + 2], ncol, top: 3, height: 15, st: { title: this.ST.underB, head: this.ST.thB } });
    return { S, name: '就職', file: `年度別学校斡旋就職先一覧_${Yr.label(FY)}.xlsx`, scale: 92, margins: [0.59, 0.55, 0.39, 0.47] };
  },

  /* ---------- 専修・各種学校 ---------- */
  senshu() {
    const t = History.senshuTable(), FY = Store.data.year, ny = t.years.length, ncol = ny + 1;
    const widths = [22, ...Array(ny).fill(3.6), 4.9, 22, ...Array(ny).fill(3.6)];
    const S = this.sheet(widths);
    S.put(1, 1, '年度別専修・各種学校進学先一覧表', this.ST.title); S.merge(1, 1, 1, ncol * 2 + 1); S.heights[1] = 24.4;
    const head = ['学　校　名', ...t.years.map(y => this.yn(y))];
    const rows = list => list.map(x => [x.name, ...t.years.map((y, i) => this.val(x.r, y, x.cells[i]))]);
    const blocks = [{ title: '１．指定校推薦', head, rows: rows(t.shitei) },
      { lead: '２．公募制推薦・総合型選抜・一般選抜' },
      ...t.groups.map(g => ({ title: History.senshuHead(g), head, rows: rows(g.rows) })),
      { lines: 7, text: `※校名変更や学部・学科改変に伴い、記載内容に変更がある場合があります。最新の情報で確認してください。また、同じ校名でも、学科やコースによって分類先（分野）は変わります。\n${History.SENSHU_SOURCE}` }];
    const pages = this.flow(blocks, p => (p ? 53 : 52));
    this.drawFlow(S, pages, { starts: [1, ncol + 2], ncol, top: 3, height: 17.1, st: { lead: this.ST.plain, title: this.ST.plain, head: this.ST.th } });
    return { S, name: '専修各種', file: `年度別専修各種進学先一覧_${Yr.label(FY)}.xlsx`, scale: 85, margins: [0.59, 0.59, 0.59, 0.59] };
  },
  /* ---------- 四大・短大 ---------- */
  univ() {
    const o = History.opts(), FY = Store.data.year, ys = History.yearsBack(o.univYears), ny = ys.length;
    const rows = History.merged('univ').map(r => ({ r, cells: ys.map(y => History.cnt(r, y)) }));   // 様式は、実績のない学科の行も載せる
    const widths = [20.5, 18.3, 21.7, ...Array(ny).fill(4.6)], ncol = 3 + ny;
    const S = this.sheet(widths, ny === 8 ? [ncol] : []);
    S.put(1, 1, ' 年度別四大・短大進学先一覧表', this.ST.title); S.merge(1, 1, 1, ncol); S.heights[1] = 24.4;
    const CAP = 49;
    let r = 2, used = 1;
    const line = (h = 15.85) => { S.heights[r] = h; used++; return r++; };
    const newPage = () => { S.breaks.push(r - 1); used = 0; };
    const header = names => { const a = line(); [...names, ...ys.map(y => this.yn(y))].forEach((v, j) => S.put(a, j + 1, v, this.ST.th)); };
    const PARTS = [['univ', '１．四年制大学', ['大　学　名', '学　部', '学　科']], ['junior', '２．短期大学', ['短　大　名', '学　　科', '専攻・コース']]];
    const SECS = [['shitei', '（１）学校推薦型選抜（指定校推薦）'], ['open', '（２）学校推薦型選抜（公募制推薦・一般推薦）・総合型選抜・一般選抜']];
    PARTS.forEach(([level, title, names], pi) => {
      if (pi) newPage();
      S.put(line(18), 1, title, this.ST.head1);
      SECS.forEach(([sec, label], si) => {
        const list = rows.filter(x => x.r.level === level && x.r.sec === sec).sort((a, b) => a.r.ord - b.r.ord);
        if (si) line();
        if (used + 4 > CAP) newPage();
        const a = line();
        for (let j = 1; j <= 3; j++) S.put(a, j, j === 1 ? label : '', this.ST.under);
        header(names);
        // 学校ごとにまとめ、なるべくページをまたがせない
        const groups = [];
        list.forEach(x => { const g = groups[groups.length - 1]; if (g && g[0].r.school === x.r.school) g.push(x); else groups.push([x]); });
        groups.forEach(g => {
          if (used + g.length > CAP && g.length < CAP - 1) { newPage(); header(names); }
          let i = 0;
          while (i < g.length) {
            if (used >= CAP) { newPage(); header(names); }
            const part = g.slice(i, i + Math.max(1, CAP - used)), top = r;
            part.forEach((x, k) => {
              const y0 = line(), fac = x.r.faculty || '';
              const same = k && (part[k - 1].r.faculty || '') === fac;
              S.put(y0, 1, k ? '' : x.r.school, this.ST.name);
              S.put(y0, 2, same ? '' : fac, this.ST.name);
              S.put(y0, 3, x.r.dept || '', this.ST.name);
              ys.forEach((y, j) => S.put(y0, 4 + j, this.val(x.r, y, x.cells[j]), this.ST.num));
            });
            S.merge(top, 1, r - 1, 1);
            for (let k = 0, s = 0; k <= part.length; k++) {
              if (k === part.length || (k && (part[k].r.faculty || '') !== (part[s].r.faculty || ''))) { S.merge(top + s, 2, top + k - 1, 2); s = k; }
            }
            i += part.length;
          }
        });
      });
    });
    return { S, name: '大学短大', file: `年度別四大短大進学先一覧_${Yr.label(FY)}.xlsx`, scale: 93, margins: [0.59, 0.59, 0.59, 0.59] };
  },

  /* ---------- xlsx ---------- */
  colName(n) { let s = ''; for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; },
  files({ S, name, scale, margins }) {
    const x = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const font = (sz, b) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><name val="${this.FONT}"/><family val="3"/><charset val="128"/></font>`;
    const fonts = [font(11)], borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="center"/></xf>'];
    const idx = (list, xml) => { let i = list.indexOf(xml); if (i < 0) i = list.push(xml) - 1; return i; };
    const thin = s => `<${s} style="thin"><color indexed="64"/></${s}>`;
    const style = st => {
      const bd = st.box ? `<border>${['left', 'right', 'top', 'bottom'].map(thin).join('')}<diagonal/></border>` : st.under ? `<border><left/><right/><top/>${thin('bottom')}<diagonal/></border>` : borders[0];
      const al = `<alignment${st.h ? ` horizontal="${st.h}"` : ''} vertical="${st.top ? 'top' : 'center'}"${st.wrap ? ' wrapText="1"' : st.shrink ? ' shrinkToFit="1"' : ''}/>`;
      return idx(xfs, `<xf numFmtId="0" fontId="${idx(fonts, font(st.sz || 11, st.b))}" fillId="0" borderId="${idx(borders, bd)}" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${al}</xf>`);
    };
    const grid = {};
    S.cells.forEach(({ r, c, v, st }) => {
      const ref = this.colName(c) + r, s = style(st || {});
      const xml = v === '' || v == null ? `<c r="${ref}" s="${s}"/>` : typeof v === 'number' ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      (grid[r] = grid[r] || {})[c] = xml;
    });
    Object.keys(S.heights).forEach(r => { grid[r] = grid[r] || {}; });
    const last = Math.max(1, ...Object.keys(grid).map(Number)), ncol = S.widths.length;
    const sheetData = Object.keys(grid).map(Number).sort((a, b) => a - b).map(r => `<row r="${r}"${S.heights[r] ? ` ht="${S.heights[r]}" customHeight="1"` : ''}>${Object.keys(grid[r]).map(Number).sort((a, b) => a - b).map(c => grid[r][c]).join('')}</row>`).join('');
    const cols = S.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${S.hidden.includes(i + 1) ? ' hidden="1"' : ''}/>`).join('');
    const merges = S.merges.map(([r1, c1, r2, c2]) => `<mergeCell ref="${this.colName(c1)}${r1}:${this.colName(c2)}${r2}"/>`);
    const brk = S.breaks.map(r => `<brk id="${r}" max="16383" man="1"/>`);
    const [l, rr, t, b] = margins;
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return {
      '[Content_Types].xml': `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `${head}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'${name}'!$A$1:$${this.colName(ncol)}$${last}</definedName></definedNames></workbook>`,
      'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': `${head}<styleSheet xmlns="${NS}"><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="標準" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
      'xl/worksheets/sheet1.xml': `${head}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="13.5"/><cols>${cols}</cols><sheetData>${sheetData}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="${l}" right="${rr}" top="${t}" bottom="${b}" header="0.3" footer="0.3"/><pageSetup paperSize="9" scale="${scale}" orientation="portrait"/>${brk.length ? `<rowBreaks count="${brk.length}" manualBreakCount="${brk.length}">${brk.join('')}</rowBreaks>` : ''}</worksheet>`,
    };
  },
  async blob(kind) {
    const spec = this[kind]();
    const zip = new JSZip();
    for (const [path, body] of Object.entries(this.files(spec))) zip.file(path, body);
    return { file: spec.file, blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) };
  },
  async download(kind) {
    if (!window.JSZip) { UI.toast('Excel を作る部品（lib/pptxgen.bundle.js）が読み込めていません', 'error'); return; }
    const { file, blob } = await this.blob(kind);
    downloadBlob(blob, file);
  },
};
