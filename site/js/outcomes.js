'use strict';
/* ============================================================
   進路決定（生徒ごとの進路先）と、年度末の表（今年度の列＋過去の実績）
   - 就職（学校斡旋）は、内定した求人から自動で入る。進学・斡旋外・公務などは入力
   - 年度末の表の「今年度の列」は、ここから自動で数える。過去の列は History（実績）
   ============================================================ */

const OC = {
  LEVELS: [['univ', '四年制大学'], ['junior', '短期大学'], ['senshu', '専門学校・各種学校'], ['college', '大学校'], ['nurse', '准看護学校'], ['eduOther', 'その他の進学']],
  EXAMS: ['指定校推薦', '公募制推薦', '総合型選抜', '一般選抜'],
  JOBKINDS: ['学校斡旋', '斡旋外', '公務'],
  STATUS: ['決定', '活動中'],
  // 業種の見出し（R7 の一覧表と同じ名称）
  IND_NAMES: { A: '農業・林業', B: '漁業', C: '鉱業、採石業、砂利採取業', D: '建設業', E: '製造業', F: '電気・ガス・熱供給・水道業', G: '情報通信業', H: '運輸業', I: '卸売業、小売業', J: '金融業、保険業', K: '不動産業、物品賃貸業', L: '学術研究、専門・技術サービス業', M: '宿泊業、飲食サービス業', N: '生活関連サービス業、娯楽業', O: '教育、学習支援業', P: '医療、福祉', Q: '複合サービス事業', R: 'サービス業（他に分類されないもの）', S: '公務', T: '分類不能の産業' },
  // 進路指導まとめ「就職者の職種内訳」の行（厚労省の職業分類）
  OCC_SHORT: { A: '管理的職業', B: '研究・技術', C: '法務・経営・文化芸術等', D: '医療・看護・保健', E: '保育・教育', F: '事務', G: '販売・営業', H: '福祉・介護', I: 'サービス', J: '警備・保安', K: '農林漁業', L: '製造・修理・塗装・製図等', M: '配送・輸送・機械運転', N: '建設・土木・電気工事', O: '運搬・清掃・包装・選別' },
  OCC_FIXED: ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M', 'O'],
  fw(ch) { return ch ? String.fromCharCode(ch.charCodeAt(0) + 0xFEE0) : ''; },
  indLabel(l) { return l ? `${this.fw(l)}${this.IND_NAMES[l] || ''}` : 'その他（業種未設定）'; },
  levelName(k) { return (this.LEVELS.find(x => x[0] === k) || [])[1] || ''; },
  /** 専修・各種学校の分野の分類表（2026-12-22 から。原稿の分類表）：[大分類コード, 大分類, 小分類コード, 小分類, 語句（|区切り）] */
  FIELD_TABLE: [
    [100, '工業関係', 110, 'IT・情報処理', '情報処理|プログラミング|AI|ネットワーク|セキュリティ|システム'],
    [100, '工業関係', 120, 'ゲーム・CG・Web', 'ゲーム|CG|Webデザイン|アプリ開発'],
    [100, '工業関係', 130, '機械・自動車・電気', '自動車整備|機械|電気|電子|ロボット|航空整備'],
    [100, '工業関係', 140, '建築・土木・インテリア', '建築|土木|CAD|測量|インテリア設計'],
    [200, '農業関係', 210, '農業・園芸・バイオ', '農業|園芸|造園|バイオ|フラワー'],
    [200, '農業関係', 220, '動物・ペット（非医療）', 'トリマー|ドッグトレーナー|動物飼育|ペット'],
    [300, '医療関係', 310, '看護・保健', '看護|助産|保健'],
    [300, '医療関係', 320, 'リハビリ・治療', '理学療法|作業療法|言語聴覚|柔道整復|鍼灸'],
    [300, '医療関係', 330, '歯科・検査・その他医療', '歯科衛生|歯科技工|臨床検査|診療放射線|救急救命|愛玩動物看護'],
    [400, '衛生関係', 410, '美容・理容・エステ', '美容|理容|ヘアメイク|エステ|ネイル|ビューティー'],
    [400, '衛生関係', 420, '調理・製菓・栄養', '調理|製菓|製パン|栄養|カフェ|フード'],
    [500, '教育・社会福祉関係', 510, '保育・幼児教育', '保育|幼児教育|こども'],
    [500, '教育・社会福祉関係', 520, '介護・社会福祉', '介護福祉|社会福祉|精神保健福祉|福祉'],
    [600, '商業実務関係', 610, 'ビジネス・会計・事務', '経営|経理|簿記|会計|秘書|ビジネス'],
    [600, '商業実務関係', 620, '医療事務・調剤事務', '医療事務|調剤|診療情報管理'],
    [600, '商業実務関係', 630, '観光・ホテル・ブライダル', '旅行|観光|ホテル|ブライダル|エアライン'],
    [700, '服飾・家政関係', 710, 'ファッション・アパレル', 'ファッション|アパレル|スタイリスト|和裁|洋裁'],
    [800, '文化・教養関係', 810, 'デザイン・美術・映像', 'グラフィック|イラスト|マンガ|アニメ|写真|映像|デザイン'],
    [800, '文化・教養関係', 820, '音楽・芸能・声優', '音楽|音響|声優|俳優|演劇|ダンス'],
    [800, '文化・教養関係', 830, '語学・国際', '英語|韓国語|中国語|通訳|翻訳|国際|語学'],
    [800, '文化・教養関係', 840, '公務員・スポーツ・その他', '公務員|スポーツ|トレーナー|インストラクター'],
  ],
  /** 分野名（一覧の見出し）は大分類の名前から「関係」を除いたもの（例：文化・教養） */
  majors() {
    const m = new Map();
    this.FIELD_TABLE.forEach(([c, n]) => { if (!m.has(c)) m.set(c, n.replace(/関係$/, '')); });
    return [...m.entries()].map(([code, name]) => ({ code, name }));
  },
  /** 分野名・コードから大分類を探す（分野名だけ、コードだけでも可）。なければ null */
  majorOf(name, code) {
    const ms = this.majors(), c = parseInt(code, 10), n = String(name || '').replace(/関係$/, '').trim();
    return ms.find(x => x.code === c) || ms.find(x => x.name === n) || null;
  },
  /** 学校名・学科などの文字から分類を決める。語句のうち最も長く一致したものの小分類。なければ null */
  fieldOf(...texts) {
    const t = toHalf(texts.filter(Boolean).join(' ')).toLowerCase();
    let best = null;
    this.FIELD_TABLE.forEach(([code, major, sc, sn, kw]) => kw.split('|').forEach(k => {
      if (t.includes(toHalf(k).toLowerCase()) && (!best || k.length > best.len)) best = { len: k.length, code, name: major.replace(/関係$/, ''), sub: sc, subName: sn, keyword: k };
    }));
    return best;
  },
};

const Outcomes = {
  /** 進路先の説明（一覧・変更履歴に出す1行） */
  desc(d) {
    if (d.type === '就職') return [d.jobKind, d.company, d.ind ? OC.IND_NAMES[d.ind] : '', d.jobTitle].filter(Boolean).join('　');
    if (d.type === '進学') return [OC.levelName(d.level), d.school, [d.faculty, d.dept, d.major].filter(Boolean).join(' '), d.exam, d.remarks].filter(Boolean).join('　');
    if (d.type === 'その他') return d.note || '';
    return '';
  },
  /** 就職の種別（学校斡旋・斡旋外・公務）に合う、生徒・成績の受験方法 */
  methodOf(jobKind) { return { 学校斡旋: '学校斡旋', 斡旋外: '自己開拓', 公務: '公務員' }[jobKind] || '学校斡旋'; },

  /**
   * 進路の区分を変える（進学⇔就職など）。次の4つを必ず一緒に行う：
   *  ・前の進路先を destStash に退避（区分を戻したとき復元する）　・変更履歴 destLog に残す
   *  ・進路希望（course）と受験方法（method）をそろえる（就職選考の対象かどうかは、この2つで決まる）
   *  ・2次の一覧に加えた印（second.added）を戻す
   * type＝新しい区分／to＝履歴に書く行き先（省略は type）／method＝受験方法／dest＝新しい進路先（省略は、呼び出し側があとで入れる）
   */
  change(s, { type, to, method = '', dest }) {
    const was = this.of(s);
    if (s.dest && was.type) { s.destStash = s.destStash || {}; s.destStash[was.type] = JSON.parse(JSON.stringify(s.dest)); }
    (s.destLog = s.destLog || []).push({ at: todayISO(), from: was.type || '未入力', fromDesc: this.desc(was), to: to || type });
    s.course = type;
    s.method = method;
    if (dest) s.dest = dest; else delete s.dest;
    if (s.second && s.second.added) s.second = Object.assign({}, s.second, { added: false });
    return was;
  },
  /** 就職から進路を変えるとき、いまの応募（結果待ち・内定）を辞退にする。確認して、断られたら false（記録は消さない） */
  async declineActive(s, toLabel) {
    const a = Apps.current(s.id);
    if (!a || a.result === '辞退' || a.result === '不採用') return true;
    const jb = Apps.job(a);
    const ok = await UI.confirm(`この生徒には${a.result === '内定' ? '内定' : '結果待ち'}の記録があります${jb ? `（${shortCompany(jb.shortName || jb.company)}）` : ''}。\n進路を「${toLabel}」に変えると、その応募を「辞退」として記録し、求人の枠を空けます。\n（応募の記録は消えません）`, { title: '就職から進路を変えます', ok: '変えて辞退にする', danger: true });
    if (!ok) return false;
    a.result = '辞退'; a.resultDate = a.resultDate || todayISO();
    a.note = (a.note ? a.note + '／' : '') + `進路変更（${toLabel}）のため辞退`;
    return true;
  },

  jobKindFromMethod(m) { return m === '自己開拓' || m === '縁故' ? '斡旋外' : m === '公務員' ? '公務' : '学校斡旋'; },

  /** 生徒の進路先（入力した内容＋内定からの自動）。status：決定／活動中 */
  of(s) {
    const d = Object.assign({ type: '', status: '' }, s.dest || {});
    const a = Apps.current(s.id);
    const job = a && a.result === '内定' ? Apps.job(a) : null;
    // 家事手伝いは、進路指導まとめでは「その他」に数える（統計調査の就職には入らない）
    if (s.method === '家事手伝い' && (!d.type || (d.type === '就職' && d.jobKind === '斡旋外' && !d.company))) {
      d.type = 'その他'; d.note = d.note || '家事手伝い'; d.status = '決定'; d.auto = !s.dest;
    }
    if (!d.type) {
      if (job) { d.type = '就職'; d.jobKind = '学校斡旋'; d.status = '決定'; d.auto = true; }
      else if (s.course === '就職') { d.type = '就職'; d.jobKind = this.jobKindFromMethod(s.method); d.status = '活動中'; d.auto = true; }
      else if (s.course === '進学') { d.type = '進学'; d.status = '活動中'; d.auto = true; }
    }
    if (d.type === '就職' && d.jobKind === '学校斡旋' && job) {
      const ind = Derive.industry(job.industryCode), occ = Derive.occupation(job.occupationCode);
      d.company = d.company || shortCompany(job.shortName || job.company);
      d.companyFull = d.companyFull || job.company;
      d.ind = d.ind || (ind ? ind.letter : '');
      d.occ = d.occ || (occ ? occ.mhlw : '');
      d.jobTitle = d.jobTitle || job.jobTitle || '';
      d.status = d.status || '決定';
      if (d.status === '活動中') { d.status = '決定'; d.auto = true; }   // 内定が出たら、活動中のままにせず決定にする
    }
    if (d.type && !d.status) d.status = '決定';
    return d;
  },
  list() {
    return Store.data.students.filter(s => STUDENT_NO.test(s.no3)).sort((a, b) => a.no3.localeCompare(b.no3)).map(s => {
      const dp = Students.dept(s);
      return { s, d: this.of(s), dept: dp ? dp.name : '（学科不明）', gender: s.gender === '男' || s.gender === '女' ? s.gender : '' };
    });
  },
  /** 進路先が「決定」している生徒（年度末の資料と、実績に残す数字は、この人たちだけを数える） */
  decided() { return this.list().filter(x => x.d.type && x.d.status === '決定'); },
  /** 1人が「決定」している進路先を持つか */
  hasData() { return this.decided().length > 0; },

  /* ---------- まとめの集計（表1・表3・表6） ---------- */
  KEYS: ['jobSchool', 'jobOther', 'jobPublic', 'univ', 'junior', 'senshu', 'college', 'nurse', 'eduOther', 'other'],
  keyOf(d) {
    if (d.type === '就職') return { 学校斡旋: 'jobSchool', 斡旋外: 'jobOther', 公務: 'jobPublic' }[d.jobKind] || 'jobSchool';
    if (d.type === '進学') return this.KEYS.includes(d.level) ? d.level : 'eduOther';
    if (d.type === 'その他') return 'other';
    return null;
  },
  summary(list = this.list()) {
    const zero = () => Object.fromEntries(this.KEYS.map(k => [k, 0]));
    const out = { all: zero(), active: zero(), total: 0, activeTotal: 0, byDept: {}, blank: 0, exam: {} };
    list.forEach(x => {
      const k = this.keyOf(x.d);
      if (!k) { out.blank++; return; }
      out.all[k]++; out.total++;
      const act = x.d.status === '活動中';
      if (act) { out.active[k]++; out.activeTotal++; }
      const bd = (out.byDept[x.dept] = out.byDept[x.dept] || { 男: zero(), 女: zero(), 他: zero() });
      bd[x.gender || '他'][k]++;
      if (x.d.type === '進学' && x.d.exam) { const e = (out.exam[k] = out.exam[k] || {}); e[x.d.exam] = (e[x.d.exam] || 0) + 1; }
    });
    return out;
  },
  /** 履歴に残す数字（大学校と准看護は合算：進路指導まとめの表1と同じ） */
  summaryNumbers(list) {
    const s = this.summary(list).all;
    return { jobSchool: s.jobSchool, jobOther: s.jobOther, jobPublic: s.jobPublic, univ: s.univ, junior: s.junior, senshu: s.senshu, college: s.college + s.nurse, eduOther: s.eduOther, other: s.other };
  },

  /* ---------- 年度末の表の「今年度の列」を作る元（決定した人だけ） ---------- */
  currentCounts(kind) {
    const m = new Map();
    const add = (key, proto) => { const e = m.get(key) || { proto, n: 0 }; e.n++; m.set(key, e); };
    const H = Store.data.history;
    this.list().forEach(({ d }) => {
      if (!d.type || d.status !== '決定') return;
      if (kind === 'work' && d.type === '就職' && d.jobKind === '学校斡旋' && d.company) {
        const r = { name: d.company, ind: d.ind || '' };
        add(History.keyOf('work', r), r);
      } else if (kind === 'senshu' && d.type === '進学' && ['senshu', 'college', 'nurse'].includes(d.level) && d.school) {
        const sec = d.exam === '指定校推薦' ? 'shitei' : 'open';
        // 分野は、今年度から新しい分類（分類コード・分野名）。過去の行の分野は変えない（前の年の分野を当てはめもしない）
        let field = sec === 'open' ? (d.field || '') : '', no = parseInt(d.fieldCode, 10) || 0;
        if (sec === 'open' && field) { const mj = OC.majorOf(field, d.fieldCode); if (mj) { field = mj.name; no = mj.code; } }
        else if (sec === 'open') { const g = OC.fieldOf(d.school, d.dept, d.major); if (g) { field = g.name; no = g.code; } }   // 分野が空欄なら、学校名・学科の語句から分類表で決める
        const r = { sec, field, fieldNo: field ? (no || 99) : 99, name: d.school };
        add(History.keyOf('senshu', r), r);
      } else if (kind === 'univ' && d.type === '進学' && ['univ', 'junior'].includes(d.level) && d.school) {
        const r = { level: d.level, sec: d.exam === '指定校推薦' ? 'shitei' : 'open', school: d.school, faculty: d.faculty || '', dept: d.dept || '' };
        add(History.keyOf('univ', r), r);
      }
    });
    return m;
  },
};

/* ============================================================
   History の続き：今年度を足した行、表の組み立て、年度更新での引き継ぎ
   ============================================================ */
const facKey = s => nameKey(s).replace(/(学部|学科|コース|専攻)$/, '');
Object.assign(History, {
  keyOf(kind, r) {
    if (kind === 'work') return `${r.ind || ''}|${nameKey(r.name)}`;
    if (kind === 'senshu') return `${r.sec}|${r.sec === 'open' ? r.field || '' : ''}|${schoolKey(r.name)}`;
    return `${r.level}|${r.sec}|${schoolKey(r.school)}|${facKey(r.faculty)}|${facKey(r.dept)}`;
  },

  /** 保存済みの実績 ＋ 今年度（進路決定から自動）。進路決定が空なら、保存済みの実績のまま */
  merged(kind) {
    const H = Store.data.history, FY = Store.data.year;
    const rows = H[kind].map(r => clone(r));
    if (!Outcomes.hasData()) return rows;
    const idx = new Map();
    rows.forEach(r => { delete r.counts[FY]; idx.set(this.keyOf(kind, r), r); });
    Outcomes.currentCounts(kind).forEach(({ proto, n }, key) => {
      let r = idx.get(key);
      if (!r) { r = Object.assign({ id: uid(), counts: {}, marks: {}, isNew: true }, proto); rows.push(r); idx.set(key, r); }
      r.counts[FY] = n;
    });
    return this.place(kind, rows);
  },
  /** 並び順（ord）。元の表の順を保ち、新しい行は同じグループの中で名前の近い位置に入れる */
  place(kind, rows) {
    const grp = r => kind === 'work' ? r.ind || '' : kind === 'senshu' ? `${r.sec}|${r.sec === 'open' ? r.field || '' : ''}` : `${r.level}|${r.sec}`;
    const label = r => kind === 'univ' ? r.school : r.name;
    const have = rows.filter(r => r.ord != null).sort((a, b) => a.ord - b.ord);
    rows.filter(r => r.ord == null).forEach(r => {
      const peers = have.filter(x => grp(x) === grp(r));
      const next = peers.find(x => this.collate(nameKey(label(x)), nameKey(label(r))) > 0);
      r.ord = next ? next.ord - 0.5 : (peers.length ? peers[peers.length - 1].ord + 0.5 : (have.length ? have[have.length - 1].ord + 1 : 0));
      have.push(r); have.sort((a, b) => a.ord - b.ord);
    });
    return rows;
  },
  /** 過去の専修各種（公募制ほか）の行を、新しい分類表に振り分ける案。語句が見つからない行は unmatched */
  reclassPlan() {
    const rows = Store.data.history.senshu.filter(r => r.sec === 'open'), moves = [], unmatched = [], done = [];
    rows.forEach(r => {
      const g = OC.fieldOf(r.name);
      if (!g) return unmatched.push(r);
      if (r.field === g.name && r.fieldNo === g.code) return done.push(r);
      moves.push({ r, g });
    });
    return { moves, unmatched, done, total: rows.length };
  },
  /** 振り分けを実行する。元の分野は oldField に残す（取り消しで戻せる）。choose：{行id: 大分類コード} で手で選んだ分 */
  reclassApply(plan, choose = {}) {
    const set = (r, name, no) => { if (r.oldField === undefined) { r.oldField = r.field || ''; r.oldFieldNo = r.fieldNo || 0; } r.field = name; r.fieldNo = no; };
    plan.moves.forEach(({ r, g }) => set(r, g.name, g.code));
    plan.unmatched.forEach(r => { const mj = OC.majorOf('', choose[r.id]); if (mj) set(r, mj.name, mj.code); });
  },
  reclassUndo() {
    let n = 0;
    Store.data.history.senshu.forEach(r => { if (r.oldField !== undefined) { r.field = r.oldField; r.fieldNo = r.oldFieldNo; r.oldField = undefined; r.oldFieldNo = undefined; n++; } });
    return n;
  },
  cnt(r, y) { return r.counts[y] || 0; },
  sumYears(r, ys) { return ys.reduce((t, y) => t + this.cnt(r, y), 0); },
  collate: (a, b) => String(a).localeCompare(String(b), 'ja'),
  yearsBack(n) { const FY = Store.data.year; return Array.from({ length: n }, (_, i) => FY - i); },
  opts() { return Object.assign({ workRecent: 5, senshuYears: 7, univYears: 8, dropEmpty: true }, Store.data.settings.yearend || {}); },

  /** 学校斡旋の就職先一覧：最近の N 年＋それ以前 */
  workTable() {
    const o = this.opts(), ys = this.yearsBack(o.workRecent), older = ys[ys.length - 1] - 1;
    const rows = this.merged('work').map(r => ({ r, cells: ys.map(y => this.cnt(r, y)), older: Object.entries(r.counts).filter(([y]) => +y <= older).reduce((t, [, v]) => t + v, 0) }))
      .filter(x => !o.dropEmpty || x.cells.some(v => v));
    const groups = {};
    rows.forEach(x => { (groups[x.r.ind || ''] = groups[x.r.ind || ''] || []).push(x); });
    const order = Object.keys(groups).sort((a, b) => (a || '~').localeCompare(b || '~'));
    return {
      years: ys, olderLabel: `${Yr.label(older)}以前`,
      groups: order.map(k => ({ ind: k, label: OC.indLabel(k), rows: groups[k].sort((a, b) => a.r.ord - b.r.ord) })),
      totals: ys.map((y, i) => rows.reduce((t, x) => t + x.cells[i], 0)), olderTotal: rows.reduce((t, x) => t + x.older, 0), count: rows.length,
    };
  },

  /** 専修・各種学校の進学先：指定校推薦／公募制推薦・総合型選抜・一般選抜（分野ごと） */
  /** 一覧表に出す学校名：「専門学校」と「〇〇校」（分校）は書かない。保存してある名前は変えない */
  senshuName(name) {
    const s = String(name || '').trim();
    const t = s.replace(/[（(][^（()）]*校[）)]$/, '')          // （〇〇校）
      .replace(/[\s　]+(?![^\s　]*学校$)[^\s　]+校$/, '')          // 空白で区切った 〇〇校（「看護学校」などは残す）
      .replace(/専門学校([^学]{0,10}校)?$/, '')                  // 〇〇専門学校、〇〇専門学校△△校
      .replace(/^専門学校/, '').trim();
    return t || s;
  },
  /** 表に出す名前が同じ行（分校など）は、1行にまとめて人数を足す */
  mergeNames(rows) {
    const m = new Map();
    rows.forEach(x => {
      const name = this.senshuName(x.r.name), e = m.get(name);
      if (e) e.cells = e.cells.map((v, i) => v + x.cells[i]); else m.set(name, { r: x.r, name, cells: x.cells.slice() });
    });
    return [...m.values()];
  },
  /** 専修各種の分野の見出し：「（１）コード100：工業」。コードのない分野（その他・振り分け前）は名前だけ */
  senshuHead(g) { return `（${zen(String(g.num))}）${g.no >= 100 ? `コード${Math.floor(g.no / 100) * 100}：` : ''}${g.name}`; },
  SENSHU_SOURCE: '分類は、令和５年度学校基本調査の手引き（専修学校）におけるコード表を参照。',
  senshuTable() {
    const o = this.opts(), ys = this.yearsBack(o.senshuYears);
    const rows = this.merged('senshu').map(r => ({ r, cells: ys.map(y => this.cnt(r, y)) })).filter(x => !o.dropEmpty || x.cells.some(v => v));
    const shitei = this.mergeNames(rows.filter(x => x.r.sec === 'shitei').sort((a, b) => a.r.ord - b.r.ord));
    const fields = new Map();
    rows.filter(x => x.r.sec === 'open').forEach(x => { const k = x.r.field || 'その他'; if (!fields.has(k)) fields.set(k, { name: k, no: x.r.fieldNo || 99, rows: [] }); const g = fields.get(k); g.no = Math.min(g.no, x.r.fieldNo || 99); g.rows.push(x); });
    // 「その他」は、番号が何であっても最後に置き、（９）とする。ほかは（１）から順に
    const isEtc = g => g.name === 'その他';
    let seq = 0;
    const groups = [...fields.values()].sort((a, b) => (isEtc(a) - isEtc(b)) || a.no - b.no).map(g => Object.assign(g, { num: isEtc(g) ? 9 : ++seq, rows: this.mergeNames(g.rows.sort((a, b) => a.r.ord - b.r.ord)) }));
    const tot = list => ys.map((y, i) => list.reduce((t, x) => t + x.cells[i], 0));
    return { years: ys, shitei, groups, totals: { shitei: tot(shitei), open: tot(groups.flatMap(g => g.rows)) }, count: rows.length };
  },

  /** 四大・短大の進学先：校種 × （指定校推薦／公募制推薦ほか） */
  univTable() {
    const o = this.opts(), ys = this.yearsBack(o.univYears);
    const rows = this.merged('univ').map(r => ({ r, cells: ys.map(y => this.cnt(r, y)) })).filter(x => !o.dropEmpty || x.cells.some(v => v));
    const mk = (level, sec) => {
      const list = rows.filter(x => x.r.level === level && x.r.sec === sec)
        .sort((a, b) => a.r.ord - b.r.ord);
      let prevS = null, prevF = null;
      list.forEach(x => { x.showSchool = x.r.school !== prevS; x.showFaculty = x.showSchool || x.r.faculty !== prevF; prevS = x.r.school; prevF = x.r.faculty; });
      return { level, sec, rows: list, totals: ys.map((y, i) => list.reduce((t, x) => t + x.cells[i], 0)) };
    };
    return { years: ys, parts: [mk('univ', 'shitei'), mk('univ', 'open'), mk('junior', 'shitei'), mk('junior', 'open')], count: rows.length };
  },

  /** 求人票数の推移（過去は実績、今年度は求人票の件数から自動） */
  jobsTrend(n = 11) {
    const FY = Store.data.year, H = Store.data.history.jobs;
    const cur = Store.data.jobs.filter(j => (j.kind || '一般') === '一般').length;
    return Array.from({ length: n }, (_, i) => FY - n + 1 + i).map(y => ({ y, v: y === FY ? (cur || H[y] || 0) : (H[y] || 0), auto: y === FY && cur > 0 }));
  },

  /** 年度更新で次の年度に渡す実績：今年度の分を足す */
  committed() {
    const H = clone(Store.data.history), FY = Store.data.year;
    if (Outcomes.hasData()) {
      for (const k of ['work', 'senshu', 'univ']) H[k] = this.merged(k).sort((a, b) => a.ord - b.ord).map((r, i) => { const { isNew, ...x } = r; x.ord = i; return x; });
      H.summary[FY] = Outcomes.summaryNumbers(Outcomes.decided());
    }
    H.jobs[FY] = this.jobsTrend(1)[0].v;
    return H;
  },
});
