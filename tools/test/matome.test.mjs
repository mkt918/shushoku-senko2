import { suite } from './t.mjs';
// 進路指導まとめ「２ 学科別進路状況」：1列目（就職・進学）は同じ区分の行をまとめて1つのセルにする
await suite('進路指導まとめの表', async ({ check }) => {
  await check('dept-table-merged-cells', `
    E2E.load(40);
    const box = document.createElement('div'); box.innerHTML = YE.matomeHtml({ simple: false });
    const h = [...box.querySelectorAll('h3')].find(x => x.textContent.includes('学科別進路状況'));
    const t = h.nextElementSibling, rows = [...t.tBodies[0].rows];
    const first = rows.map(r => r.cells[0]);
    const label = c => c.textContent.trim();
    const shuku = first.filter(c => label(c) === '就職'), shin = first.filter(c => label(c) === '進学'), other = first.find(c => label(c) === 'その他');
    const nShin = rows.length - 3 - 1 - 1;   // 就職3行・その他1行・合計1行を除いた残り
    return [shuku.length, shuku[0].rowSpan, shin.length, shin[0].rowSpan === nShin, other.colSpan];`,
    [1, 3, 1, true, 2]);
});
