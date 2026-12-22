import { suite } from './t.mjs';
// 専修各種の分野：今年度から新しい分類（分類コード・分野名）。過去の行は変えない
await suite('専修各種の新しい分野', async ({ check }) => {
  await check('import-and-table', `
    const d = blankData(2026); Store.data = d; Store.data.year = 2026;
    d.students = ['3101', '3102', '3103'].map((n, i) => Object.assign(blankStudent(n), { name: '生徒' + (i + 1), course: '進学' }));
    d.history.senshu = [{ id: 'h1', sec: 'open', field: '旧分野', fieldNo: 1, name: '架空専門学校', counts: { 2025: 2 }, marks: {}, ord: 0 }];
    const head = ['番号', '方法', '校種', '校名', '学部', '学科', '専攻・専修・コース等', '備考', '状態', '氏名(参考)', '分類コード', '分野名'];
    const rows = [head,
      ['3101', '総合型選抜', '専門', '架空専門学校', '', '音楽科', '', '', '決定', '生徒1', '800', '文化・教養'],
      ['3102', '一般選抜', '専門', '架空専門学校', '', '音楽科', '', '', '決定', '生徒2', '800', '文化・教養'],
      ['3103', '指定校推薦', '四大', '架空大学', '経営学部', '', '', '', '決定', '生徒3', '', '']];
    const r = ImportTypes.outShingaku.parse(rows);
    ImportTypes.outShingaku.apply(r.items);
    const t = History.senshuTable();
    return [r.items.length, r.skipped.length, Students.byNo('3101').dest.fieldCode, Students.byNo('3101').dest.field,
      t.groups.map(g => g.name + ':' + g.no + ':' + g.rows.map(x => x.cells[0]).join('/'))];`,
    [3, 0, '800', '文化・教養', ['旧分野:1:0', '文化・教養:800:2']]);
});

// 過去の行を新しい分類表に振り分ける
await suite('専修各種の分野の振り分け', async ({ check }) => {
  await check('reclass', `
    const d = blankData(2026); Store.data = d; Store.data.year = 2026;
    const row = (id, name, field, no) => ({ id, sec: 'open', field, fieldNo: no, name, counts: { 2025: 1 }, marks: {}, ord: no });
    d.history.senshu = [row('a', '架空調理製菓専門学校', '旧甲', 1), row('b', '架空ドッグトレーナー学院', '旧乙', 2), row('c', '架空介護福祉専門学校', '旧甲', 1), row('d', '架空不明学院', '旧丙', 3)];
    const p = History.reclassPlan();
    History.reclassApply(p, { d: '300' });
    const by = id => d.history.senshu.find(r => r.id === id);
    const after = ['a', 'b', 'c', 'd'].map(i => by(i).field + ':' + by(i).fieldNo);
    const n = History.reclassUndo();
    return [p.moves.length, p.unmatched.length, after, n, by('a').field, by('d').field, OC.fieldOf('グラフィックデザイン科').code];`,
    [3, 1, ['衛生:400', '農業:200', '教育・社会福祉:500', '医療:300'], 4, '旧甲', '旧丙', 800]);
});

await suite('専修各種：その他は最後・（９）', async ({ check }) => {
  await check('etc-last', `
    const d = blankData(2026); Store.data = d; Store.data.year = 2026;
    const row = (id, name, field, no) => ({ id, sec: 'open', field, fieldNo: no, name, counts: { 2025: 1 }, marks: {}, ord: no });
    d.history.senshu = [row('a', '架空校A', 'その他', 1), row('b', '架空校B', '旧乙', 2), row('c', '架空校C', '旧丙', 3)];
    const t = History.senshuTable();
    return [t.groups.map(g => g.num + g.name), YE.senshuHtml().includes('（９）その他')];`,
    [['1旧乙', '2旧丙', '9その他'], true]);
});

await suite('専修各種：学校名の表記', async ({ check }) => {
  await check('short-names', `
    return ['架空専門学校', '架空専門学校東校', '専門学校架空', '架空学院（東校）', '架空学院　東校', '架空看護学校', '架空医療 看護学校'].map(n => History.senshuName(n));`,
    ['架空', '架空', '架空', '架空学院', '架空学院', '架空看護学校', '架空医療 看護学校']);
});
