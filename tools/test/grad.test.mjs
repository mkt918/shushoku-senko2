import { suite } from './t.mjs';
// 年度末の資料「卒業生の状況」：様式の６（卒業者・進学者・就職者・専門学校等・浪人等・家事従事、進学者内訳）
await suite('卒業生の状況', async ({ check }) => {
  await check('grad-numbers', `
    E2E.load(40);
    const { cur, prev } = YE.gradData(false);
    const box = document.createElement('div'); box.innerHTML = YE.gradHtml({});
    return [cur.total === cur.edu + cur.school + cur.job + cur.ronin + cur.home, cur.uj === cur.pubU + cur.pubJ + cur.priU + cur.priJ, box.textContent.includes('卒業生の状況'), box.querySelectorAll('tr').length];`,
    [true, true, true, 8]);
  await check('grad-tab', `Store.data.year = 2026; YearendPage.state.tab = 'grad'; location.hash = '#/yearend'; UI.refresh(); await new Promise(r => setTimeout(r, 300));
    return [!!document.querySelector('#grPubU'), document.querySelector('#view').textContent.includes('国公立短')];`, [true, true]);
});
