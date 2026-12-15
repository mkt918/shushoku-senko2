// 全部のボタンと入力欄を順に動かす（ページの中で実行）
window.CRAWL = {
  sel: 'button, summary, [data-act], .chk-chip, .stat, tr[data-id] td:first-child, input[type=checkbox], input[type=radio]',
  skip: el => el.matches(E2E.tabSel) || el.closest('.tabs') && el.matches('button') || el.disabled || el.id === 'authLock',   // ロックは画面を読み直すので、別に確かめる
  key: el => `${el.tagName}|${el.id}|${el.dataset.act || ''}|${String(el.className)}|${(el.textContent || '').trim().replace(/\d+/g, '#').slice(0, 20)}|${Object.keys(el.dataset).join(',')}`,
  list(root) {
    const count = {}, out = [];
    $$(this.sel, root).forEach((el, i) => { if (this.skip(el)) return; const k = this.key(el); count[k] = (count[k] || 0) + 1; if (count[k] <= 2) out.push({ i, name: ((el.textContent || '').trim().replace(/\s+/g, ' ') || el.getAttribute('aria-label') || el.id || Object.keys(el.dataset)[0] || el.type || '').slice(0, 30) }); });
    return out;
  },
  top() { return $('#modalRoot').lastElementChild; },
  async check(where, res) {
    const bad = [...E2E.bad(), ...E2E.errors, ...E2E.integrity()];
    if (bad.length) res.push({ where, bad: bad.slice(0, 5) });
    E2E.errors = [];
  },
  async reset(data, page, tab) {
    await E2E.closeModals();
    Store.data = normalizeData(JSON.parse(data)); Store.crypt = null; Store.fileHandle = null; Store.fileName = ''; Store.dirty = false; Store.resetSession();
    await E2E.open(page, tab);
  },
  async buttons(data, page, tab, label) {
    const res = [], seen = [];
    await this.reset(data, page, tab);
    const items = this.list($('#view'));
    for (const it of items) {
      await this.reset(data, page, tab); E2E.errors = [];
      const el = $$(this.sel, $('#view'))[it.i]; if (!el) continue;
      const before = location.hash;
      el.click(); await E2E.wait(70);
      await this.check(`${label}｜${it.name}`, res);
      const m = this.top();
      if (m) {
        const title = $('h2', m).textContent;
        const subs = this.list($('.modal', m)).slice(0, 14);
        seen.push(`${it.name} → ［${title}］ ${$$('.modal-foot button', m).map(b => b.textContent.trim()).join('/')}`);
        for (const s of subs) {
          await this.reset(data, page, tab); E2E.errors = [];
          const e1 = $$(this.sel, $('#view'))[it.i]; if (!e1) break;
          e1.click(); await E2E.wait(70);
          const m1 = this.top(); if (!m1) break;
          const e2 = $$(this.sel, $('.modal', m1))[s.i]; if (!e2) continue;
          e2.click(); await E2E.wait(70);
          await this.check(`${label}｜${it.name} → ${title} → ${s.name}`, res);
          const m2 = this.top();
          if (m2 && m2 !== m1) {   // 重ねて出る確認：既定のボタンを押す
            const go = $$('.modal-foot button', m2).pop(); if (go) { go.click(); await E2E.wait(70); await this.check(`${label}｜${it.name} → ${title} → ${s.name} → ${go.textContent.trim()}`, res); }
          }
        }
        // Esc で閉じられるか
        await this.reset(data, page, tab);
        const e3 = $$(this.sel, $('#view'))[it.i];
        if (e3) { e3.click(); await E2E.wait(70); for (let k = 0; k < 4 && this.top(); k++) { const t = this.top(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await E2E.wait(40); if (this.top() === t) { res.push({ where: `${label}｜${it.name}`, bad: ['Esc で閉じない：' + $('h2', t).textContent] }); break; } } }
      } else if (location.hash !== before) seen.push(`${it.name} → ${location.hash}`);
    }
    return { n: items.length, res, seen };
  },
  VALUES: ['', '   ', 'abc', '-1', '0', '1.5', '１２３', '<b>&"\'</b>', '😀改行\nあり', 'あ'.repeat(300), '99999999999', '2027-02-28', '2026-13-45'],
  async inputs(data, page, tab, label) {
    const res = [];
    const q = 'input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select';
    await this.reset(data, page, tab);
    const count = {}, items = [];
    $$(q, $('#view')).forEach((el, i) => { const k = this.key(el) + el.type + (el.closest('td') ? el.closest('td').cellIndex : ''); count[k] = (count[k] || 0) + 1; if (count[k] <= 1) items.push({ i, name: el.id || Object.entries(el.dataset).map(x => x.join('=')).join(' ').slice(0, 30) || el.placeholder || el.type }); });
    for (const it of items) {
      await this.reset(data, page, tab);
      let el = $$(q, $('#view'))[it.i]; if (!el) continue;
      const values = el.tagName === 'SELECT' ? [...el.options].map(o => o.value).slice(0, 12) : this.VALUES;
      for (const v of values) {
        E2E.errors = [];
        el = $$(q, $('#view'))[it.i]; if (!el) break;
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        await E2E.wait(15);
        await this.check(`${label}｜入力 ${it.name} = ${JSON.stringify(v.slice(0, 12))}`, res);
        if (this.top()) await E2E.closeModals();
      }
      const ov = E2E.overflow(); if (ov.length) res.push({ where: `${label}｜入力 ${it.name}（最後の値のあと）`, bad: ov.slice(0, 2) });
    }
    return { n: items.length, res };
  },
};
