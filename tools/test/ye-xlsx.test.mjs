import { suite } from './t.mjs';
await suite('年度末の Excel（様式）', async ({ check }) => {
  await check('build', `
    const d = blankData(2026); Store.data = d; Store.data.year = 2026;
    const c = n => ({ [2025 - n % 3]: 1 + n % 2 });
    d.history.work = Array.from({ length: 130 }, (_, i) => ({ id: 'w' + i, ind: 'DEI'[i % 3], name: 'ダミー' + i + '株式会社', counts: c(i), ord: i }));
    d.history.senshu = Array.from({ length: 80 }, (_, i) => ({ id: 's' + i, sec: i < 30 ? 'shitei' : 'open', field: ['文化・教養', '衛生', 'その他'][i % 3], fieldNo: [800, 400, 99][i % 3], name: '架空' + i + '専門学校', counts: c(i), marks: {}, ord: i }));
    d.history.univ = Array.from({ length: 90 }, (_, i) => ({ id: 'u' + i, level: i < 70 ? 'univ' : 'junior', sec: i % 2 ? 'open' : 'shitei', school: '架空大学' + Math.floor(i / 6), faculty: '学部' + Math.floor(i / 3), dept: '学科' + i, counts: i % 5 ? c(i) : {}, marks: i === 1 ? { 2025: '※' } : {}, ord: i }));
    const out = [];
    for (const k of ['work', 'senshu', 'univ']) {
      const { file, blob } = await YeXlsx.blob(k);
      const zip = await JSZip.loadAsync(blob), x = await zip.file('xl/worksheets/sheet1.xml').async('string');
      const doc = new DOMParser().parseFromString(x, 'application/xml');
      const refs = [...doc.querySelectorAll('c')].map(e => e.getAttribute('r'));
      out.push([file.endsWith('.xlsx'), doc.querySelector('parsererror') === null, new Set(refs).size === refs.length, doc.querySelectorAll('brk').length > 0]);
    }
    return out;`,
    [[true, true, true, true], [true, true, true, true], [true, true, true, true]]);
  await check('専修各種の分野の見出しと出典', `
    const x = await (await JSZip.loadAsync((await YeXlsx.blob('senshu')).blob)).file('xl/worksheets/sheet1.xml').async('string');
    return [x.includes('（１）コード400：衛生'), x.includes('（２）コード800：文化・教養'), x.includes('（９）その他'), x.includes(History.SENSHU_SOURCE), YE.senshuHtml().includes('コード400：衛生')];`,
    [true, true, true, true, true]);
});
