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
