'use strict';
/* ============================================================
   8. 設定
   ============================================================ */

/** "a.b.0.c" 形式のパスで値を取得・設定 */
function getPath(o, path) { return path.split('.').reduce((x, k) => (x == null ? x : x[k]), o); }
function setPath(o, path, v) {
  const ks = path.split('.');
  const last = ks.pop();
  const t = ks.reduce((x, k) => x[k], o);
  t[last] = v;
}

const Settings = {
  /** 管理者のパスワード（＝データの暗号化のパスワード）を変える。pass を省くと聞く。変えたら true */
  async setAdminPass(pass) {
    if (pass === undefined) pass = await UI.askPassword({ title: '管理者のパスワードを変える', twice: true, ok: '変える', message: '新しい管理者のパスワードを決めてください（4文字以上）。\n忘れると、データは二度と開けません。' });
    if (pass == null) return false;
    if (pass === Store.data.settings.account.viewerPass) { UI.toast('閲覧のパスワードと同じにはできません', 'warn'); return false; }
    Store.crypt = await Crypt.setup(pass);
    Auth.pw = pass;
    Store.changed();
    UI.toast('管理者のパスワードを変えました。保存すると、ファイルが新しいパスワードで暗号化されます');
    return true;
  },
  /** 閲覧のパスワードを決める・変える。pass を省くと聞く。変えたら true */
  async setViewerPass(pass) {
    if (pass === undefined) pass = await UI.askPassword({ title: '閲覧のパスワード', twice: true, ok: '決める', message: 'ほかの先生が見るためのパスワードを決めてください（4文字以上）。\n管理者のパスワードとは別にしてください。' });
    if (pass == null) return false;
    if (pass === Auth.pw || (Auth.pw && pass.trim() === Auth.pw.trim())) { UI.toast('管理者のパスワードと同じにはできません（同じだと、管理者がどのパソコンでも閲覧として入ってしまいます）', 'warn'); return false; }
    Store.data.settings.account.viewerPass = pass;
    Store.changed();
    UI.toast('閲覧のパスワードを決めました。次に保存したときから、このパスワードで公開します');
    return true;
  },

  render(view) {
    const d = Store.data;
    const s = d.settings;
    const inp = (path, { type = 'text', cls = '', ph = '' } = {}) =>
      `<input data-path="${path}" data-type="${type}" class="${cls}" value="${esc(getPath(s, path) ?? '')}" placeholder="${esc(ph)}" ${type === 'number' ? 'inputmode="decimal"' : ''} autocomplete="off">`;
    const pr = s.pointRules;

    view.innerHTML = `
      <div class="page-head"><div><h1>設定</h1>
      <p class="lead">帳票に入る学校情報や、学科の判定・校内選考規定の値をここで管理します。変更はすぐに反映されます。</p></div></div>
      <nav class="toc" id="setToc"></nav>

      <section class="card">
        <h2>年度</h2>
        <div class="grid">
          <div class="field narrow"><label class="label">年度（西暦）</label>
            <input id="setYear" value="${d.year}" inputmode="numeric"><span class="help">${nendoLabel(d.year)}／令和${reiwa(d.year) + 1}年3月卒業予定</span></div>
        </div>
      </section>

      <section class="card">
        <h2>学校情報</h2>
        <p class="sub">送付状・依頼文・報告書に入ります。校長名と進路指導主事名は年度ごとに確認してください。</p>
        <div class="grid">
          <div class="field wide"><label class="label">学校名</label>${inp('school.name')}</div>
          <div class="field"><label class="label">報告書での表記</label>${inp('school.reportName')}</div>
          <div class="field narrow"><label class="label">郵便番号</label>${inp('school.zip')}</div>
          <div class="field wide"><label class="label">所在地</label>${inp('school.address')}</div>
          <div class="field"><label class="label">電話</label>${inp('school.tel')}</div>
          <div class="field"><label class="label">FAX</label>${inp('school.fax')}</div>
          <div class="field"><label class="label">校長名</label>${inp('school.principal')}</div>
          <div class="field"><label class="label">進路指導主事名</label>${inp('school.director')}</div>
          <div class="field"><label class="label">連絡先の部署</label>${inp('school.dept')}</div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h2>学科の判定（3年生の番号）</h2><button class="btn btn-sm" id="deptAdd">＋ 行を追加</button></div>
        <p class="sub">番号の範囲で学科を決めます。報告書の集計（大学科別）にも使います。</p>
        <div class="table-wrap"><table class="tbl tbl-edit">
          <thead><tr><th>開始番号</th><th>終了番号</th><th>大学科</th><th>学科名</th><th>略称</th><th>様式13の列</th><th>統計調査の学科</th><th>統計コード</th><th></th></tr></thead>
          <tbody>${s.departments.map((dp, i) => `<tr>
            <td>${inp(`departments.${i}.from`, { type: 'number', cls: 'w-num' })}</td>
            <td>${inp(`departments.${i}.to`, { type: 'number', cls: 'w-num' })}</td>
            <td>${inp(`departments.${i}.major`, { cls: 'w-s' })}</td>
            <td>${inp(`departments.${i}.name`)}</td>
            <td>${inp(`departments.${i}.short`, { cls: 'w-xs' })}</td>
            <td>${inp(`departments.${i}.report`, { cls: 'w-s' })}</td>
            <td>${inp(`departments.${i}.stat`)}</td>
            <td>${inp(`departments.${i}.statCode`, { cls: 'w-xs' })}</td>
            <td><button class="icon-btn" data-del-dept="${i}" aria-label="削除">×</button></td></tr>`).join('')}</tbody>
        </table></div>
      </section>

      <section class="card">
        <h2>管内・管外の判定</h2>
        <p class="sub">求人番号の先頭5桁（受理安定所）で判定します。先頭2桁が本校の都道府県番号なら「管外」、それ以外は「県外」です。</p>
        <div class="grid">
          <div class="field"><label class="label">管内の安定所コード（カンマ区切り）</label>
            <input id="kannaiCodes" value="${esc(s.kannaiOfficeCodes.join(', '))}">
            <span class="help">${s.kannaiOfficeCodes.map(c => `${c}＝${OFFICE_CODES[c] || '？'}`).join('、')}</span></div>
          <div class="field"><label class="label">様式13の「管内」の市町（カンマ区切り）</label>
            <input id="kannaiCities" value="${esc(s.kannaiCities.join(', '))}">
            <span class="help">就業場所の最初の地名で判定します</span></div>
          <div class="field narrow"><label class="label">本校の都道府県番号</label>${inp('homePref', { cls: 'w-xs' })}
            <span class="help">${esc(PREFS[Number(s.homePref)] || '')}</span></div>
        </div>
      </section>

      <section class="card">
        <h2>校内選考規定の値</h2>
        <p class="sub">「校内選考に関する規定（R2施行）」Ⅰ-2 の値です。規定が改正されたときだけ変更してください。</p>
        <div class="rule-grid">
          <div>
            <h3>欠席ポイント</h3>
            <table class="tbl tbl-edit tbl-compact"><thead><tr><th>欠席の合計（以下）</th><th>ポイント</th></tr></thead><tbody>
            ${pr.absence.map((r, i) => `<tr><td>${inp(`pointRules.absence.${i}.max`, { type: 'number', cls: 'w-num' })} 日</td><td>${inp(`pointRules.absence.${i}.p`, { type: 'number', cls: 'w-num' })}</td></tr>`).join('')}
            </tbody></table><p class="help">これを超えると加算なし</p>
          </div>
          <div>
            <h3>遅刻・早退ポイント</h3>
            <table class="tbl tbl-edit tbl-compact"><thead><tr><th>遅刻＋早退（以下）</th><th>ポイント</th></tr></thead><tbody>
            ${pr.lateEarly.map((r, i) => `<tr><td>${inp(`pointRules.lateEarly.${i}.max`, { type: 'number', cls: 'w-num' })} 回</td><td>${inp(`pointRules.lateEarly.${i}.p`, { type: 'number', cls: 'w-num' })}</td></tr>`).join('')}
            </tbody></table>
          </div>
          <div>
            <h3>その他の加算</h3>
            <table class="tbl tbl-edit tbl-compact"><tbody>
              <tr><td>3年で謹慎なし</td><td>${inp('pointRules.noDiscipline3', { type: 'number', cls: 'w-num' })}</td></tr>
              <tr><td>1・2年で謹慎なし</td><td>${inp('pointRules.noDiscipline12', { type: 'number', cls: 'w-num' })}</td></tr>
              <tr><td>3年で部活動在籍</td><td>${inp('pointRules.club', { type: 'number', cls: 'w-num' })}</td></tr>
              <tr><td>部長経験</td><td>${inp('pointRules.captain', { type: 'number', cls: 'w-num' })}</td></tr>
              <tr><td>生徒会役員（1期あたり）</td><td>${inp('pointRules.councilPer', { type: 'number', cls: 'w-num' })}</td></tr>
              <tr><td>生徒会の上限</td><td>${inp('pointRules.councilMax', { type: 'number', cls: 'w-num' })}</td></tr>
            </tbody></table>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>時候の挨拶（送付状）</h2>
        <p class="sub">送付状の日付の月で自動的に選ばれます。</p>
        <div class="greet-grid">${s.greetings.map((g, i) => `<label><span>${i + 1}月</span>${inp(`greetings.${i}`)}</label>`).join('')}</div>
      </section>

      <section class="card">
        <h2>宛名ラベル用紙</h2>
        <p class="sub">初期値は、現行の様式（PDF）に合わせてあります。職場見学の宛名は A4 12面（2列×6段・幅 87.2mm・段の高さは下の「段ごとの高さ」）、応募書類（レターパック）の宛名は A4 4面（2列×2段・100.3×140.8mm・上 7.6mm・左 4.7mm）です。ラベルの寸法が違うときは、面数と寸法（mm）を入れ替えてください。</p>
        ${['visit', 'envelope'].map(k => `<h3>${esc(s.labels[k].name)}</h3>
        <div class="grid grid-labels">
          ${[['cols', '列数'], ['rows', '段数'], ['w', '幅'], ['h', '高さ'], ['top', '上余白'], ['left', '左余白'], ['gapX', '列の間隔'], ['gapY', '段の間隔']]
            .map(([f, l]) => `<div class="field narrow"><label class="label">${l}</label>${inp(`labels.${k}.${f}`, { type: 'number', cls: 'w-num' })}</div>`).join('')}
        </div>
        <div class="field"><label class="label">段ごとの高さ（mm・カンマ区切り。段数ぶん。空欄なら「高さ」をすべての段に使う）</label>${inp(`labels.${k}.rowH`, { ph: '例：39.2,39.2,39.2,43.5,43.5,43.5' })}</div>`).join('')}
      </section>

      <section class="card">
        <h2>自動バックアップ</h2>
        ${Backup.supported() ? `<p>バックアップのフォルダ：<b id="bkName">確認中…</b></p>
        <p class="help">フォルダを決めておくと、保存のたび（自動保存を含む。10分に1回まで）に、<b>日時入りのコピー</b>（例：就職選考データ_R8年度_バックアップ_20261016-1530.json）をそのフォルダに残します（10分に1回まで。新しい順に${Backup.KEEP}個を残し、古いものは消します）。暗号化の設定があれば、コピーも暗号化されます。保存先と同じく、校内の決められた場所（または USB）にしてください。</p>
        <div class="btn-row"><button class="btn btn-primary" id="bkChoose">フォルダを選ぶ</button><button class="btn" id="bkNow">今すぐバックアップ</button><button class="btn btn-danger-ghost" id="bkOff">自動バックアップをやめる</button></div>`
          : '<p class="help">このブラウザでは使えません（Edge／Chrome で開いてください）。</p>'}
      </section>

      <section class="card">
        <h2>みんなで見る（共有フォルダに公開）</h2>
        ${Share.supported() ? `<p>公開するフォルダ：<b id="shName">確認中…</b></p>
        <p class="help">SharePoint の同期フォルダの中に、公開用のフォルダを1つ作り、ここで一度だけ選びます。以後、<b>保存のたびに</b>（自動保存を含む）、そのフォルダに閲覧用の <b>「Polare 閲覧.html」</b>と、閲覧のパスワードで暗号化した最新のデータ（shared-data.js）が書き出されます。<br>ほかの先生は、同期フォルダの<b>「Polare 閲覧.html」をダブルクリックして、閲覧のパスワードを入れるだけ</b>で見られます（自分のパソコンにプログラムを置く必要も、更新の必要もありません。約30秒ごとに自動で最新になります）。</p>
        <p class="help">${Store.data.settings.account.viewerPass ? '公開するデータは、<b>閲覧のパスワード</b>で暗号化されます。閲覧する人は、そのパスワードでログインします。' : '<b>閲覧のパスワードがまだ決まっていないので、公開していません。</b>下の「アカウント」で閲覧のパスワードを決めてください。'}</p>
        <div class="btn-row"><button class="btn btn-primary" id="shChoose">フォルダを選ぶ</button><button class="btn" id="shNow">今すぐ公開</button><button class="btn btn-danger-ghost" id="shOff">公開をやめる</button></div>`
          : '<p class="help">このブラウザでは使えません（Edge／Chrome で開いてください）。</p>'}
      </section>

      <section class="card">
        <h2>アカウント（管理者・閲覧のパスワード）</h2>
        <p>閲覧のパスワード：<b>${Store.data.settings.account.viewerPass ? '決めてあります' : 'まだ決めていません（共有は止まっています）'}</b></p>
        <p class="help"><b>管理者のパスワード</b>は、データの暗号化のパスワードです（保存ファイル・一時保存・バックアップ）。管理者は、このパスワードでログインして編集・更新をします。<b>忘れると、データは二度と開けません。</b>紙に書いて、決められた場所に保管してください。<br><b>閲覧のパスワード</b>は、ほかの先生が見るためのものです。公開するデータだけを、このパスワードで暗号化します（閲覧の人は保存ファイルを開けません）。管理者と同じパスワードにはできません。</p>
        <div class="btn-row"><button class="btn" id="accAdmin">管理者のパスワードを変える</button><button class="btn" id="accViewer">閲覧のパスワードを決める・変える</button></div>
      </section>

      <section class="card">
        <h2>更新（新しい版）</h2>
        ${Updater.missing ? '<div class="notice notice-warn"><b>更新の部品（site/js/update.js）が見つかりません。</b>自動更新は使えません。最新の Polare.zip をダウンロードして、プログラムのフォルダを入れ直してください（データは消えません）。</div>' : ''}
        ${Updater.web && !Updater.missing ? '<div class="notice notice-info">Web（GitHub Pages）で開いているので、プログラムは開くたびに最新になります。更新の操作は要りません。</div>' : ''}
        <p><a class="btn btn-primary" id="updZip" href="https://github.com/mkt918/shushoku-senko2/releases/latest/download/Polare.zip" target="_blank" rel="noopener">最新版の zip をダウンロード</a>　<span class="sub">いつでも最新の公開版が落とせます（自動更新を使わない PC は、これを展開して入れ替えます）。Web 版のアドレス：<b>https://mkt918.github.io/shushoku-senko2/</b></span></p>
        <p id="updVersion">今の版：<b>v${esc(APP.version)}</b>　${Updater.available ? `<b class="upd-msg">新しい版 v${esc(Updater.available.version)} があります</b>` : ''}</p>
        <p>最後に確かめた日：${esc(localStorage.getItem(APP.key('updateCheckedAt')) || 'まだ')}　／　プログラムのフォルダ：<b id="updDir">確認中…</b></p>
        <p class="help">管理者でログインすると、1日に1回、GitHub に新しい版があるかを確かめます（送るのは確かめる問い合わせだけで、データは送りません）。新しい版は［更新する］を押したときに、プログラムのフォルダ（「起動.bat」と「site」が入っているフォルダ）に入れ替えます。入れ替える前のファイルは「前の版」フォルダに残ります。閲覧の先生のパソコンには、SharePoint の同期で届きます。</p>
        <div class="btn-row" ${Updater.web ? 'hidden' : ''}><button class="btn" id="updCheck">今すぐ確かめる</button><button class="btn" id="updChoose">プログラムのフォルダを選ぶ</button><button class="btn btn-danger-ghost" id="updRollbackS">前の版に戻す</button></div>
      </section>

      <section class="card">
        <h2>データ管理</h2>
        <div class="btn-row">
          <button class="btn" id="dataNew">新しい空のデータを作る</button>
          <button class="btn" id="saveTest" title="保存のしくみを調べます。テスト用のファイルを1つ作ります">保存のテスト</button>
          <button class="btn btn-danger-ghost" id="clearCache">このブラウザの一時保存を消す</button>
        </div>
        <p class="help">新しい年度の準備：学校情報・学科・規定値などの設定を引き継ぎ、求人票・生徒・応募を空にした新年度のデータを作ります。元の年度のファイルはそのまま残ります（翌年4月の統計調査で使うため）。</p>
        <div class="btn-row"><button class="btn btn-primary" id="yearNext">新年度のデータを作る（年度更新）</button></div>
        <p class="help">アプリ版 ${APP.version}／データ形式 ${d.schema}</p>
      </section>`;

    // 値の即時反映
    $$('[data-path]', view).forEach(el => el.addEventListener('change', () => {
      const v = el.dataset.type === 'number' ? num(el.value) : el.value.trim();
      setPath(s, el.dataset.path, v);
      Store.changed();
    }));
    $('#setYear', view).addEventListener('change', e => {
      const y = num(e.target.value);
      if (!y || y < 2019 || y > 2100) { UI.toast('年度は西暦で入力してください', 'warn'); e.target.value = d.year; return; }
      d.year = y;
      Store.changed();
      UI.refresh();
    });
    $('#kannaiCodes', view).addEventListener('change', e => {
      s.kannaiOfficeCodes = e.target.value.split(/[,、\s]+/).map(digits).filter(Boolean);
      Store.changed();
      UI.refresh();
    });
    $('#kannaiCities', view).addEventListener('change', e => {
      s.kannaiCities = e.target.value.split(/[,、\s]+/).map(x => x.trim()).filter(Boolean);
      Store.changed();
    });
    $('#deptAdd', view).addEventListener('click', () => {
      s.departments.push({ from: null, to: null, major: '', name: '', short: '', report: '', stat: '', statCode: '' });
      Store.changed();
      UI.refresh();
    });
    $$('[data-del-dept]', view).forEach(b => b.addEventListener('click', async () => {
      const i = Number(b.dataset.delDept);
      if (!await UI.confirm(`学科「${s.departments[i].name || '（無名）'}」の行を削除します。`, { ok: '削除', danger: true })) return;
      s.departments.splice(i, 1);
      Store.changed();
      UI.refresh();
    }));
    $('#yearNext', view).addEventListener('click', () => this.nextYear());
    // 目次（長い画面なので、見出しへ飛べるようにする）
    const hs = $$('section.card > h2', view);
    hs.forEach((h, i) => { h.id = 'set-' + i; });
    $('#setToc', view).innerHTML = hs.map((h, i) => `<a href="#" data-to="set-${i}">${esc(h.textContent)}</a>`).join('');
    $('#setToc', view).addEventListener('click', e => { const a = e.target.closest('[data-to]'); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.to).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    // 自動バックアップ
    if (Backup.supported()) {
      const showBk = async () => {
        const h = await Backup.folder(), el = $('#bkName', view); if (!el) return;
        if (!h) { el.textContent = '未設定'; $('#bkNow', view).disabled = true; $('#bkOff', view).disabled = true; return; }
        const ok = await Backup.allowed(h, false), n = ok ? await Backup.count(h) : null;
        el.textContent = `${h.name}${ok ? `（バックアップ ${n} 個）` : '（次の保存のときに、書き込みの許可を聞きます）'}${Backup.lastName ? '　最後に作ったもの：' + Backup.lastName : ''}`;
      };
      showBk();
      $('#bkChoose', view).addEventListener('click', async () => {
        try { const h = await Backup.choose(); UI.toast(`バックアップのフォルダを「${h.name}」にしました`); showBk(); }
        catch (e) { if (e.name !== 'AbortError') UI.toast('フォルダを選べませんでした', 'warn'); }
      });
      $('#bkNow', view).addEventListener('click', async () => {
        const n = await Backup.after(await Store._payload(), Store.fileName, true);
        if (n) UI.toast('バックアップ：' + n);
        showBk();
      });
      $('#bkOff', view).addEventListener('click', async () => {
        if (!await UI.confirm('自動バックアップをやめます（フォルダの中のバックアップは消えません）。', { ok: 'やめる' })) return;
        await Backup.forget(); showBk();
      });
    }
    // 共有フォルダへの公開
    if (Share.supported()) {
      const showSh = async () => {
        const h = await Share.folder(), el = $('#shName', view); if (!el) return;
        if (!h) { el.textContent = '未設定'; $('#shNow', view).disabled = true; $('#shOff', view).disabled = true; return; }
        const at = await Share.publishedAt(h);
        el.textContent = `${h.name}${at ? `　最後に公開：${Share._stamp(at)}` : '（次の保存のときに、書き込みの許可を聞きます）'}`;
      };
      showSh();
      $('#shChoose', view).addEventListener('click', async () => {
        try {
          const r = await Share.choose();
          UI.toast(`公開するフォルダを「${r.handle.name}」にしました`);
          showSh();
        } catch (e) { if (e.name !== 'AbortError') UI.toast('フォルダを選べませんでした', 'warn'); }
      });
      $('#shNow', view).addEventListener('click', async () => {
        if (!Store.data.settings.account.viewerPass) { UI.toast('先に「アカウント」で閲覧のパスワードを決めてください', 'warn'); return; }
        if (await Share.after(await Store._payload(), true)) showSh();
      });
      $('#shOff', view).addEventListener('click', async () => {
        if (!await UI.confirm('公開をやめます（フォルダの中の shared-data.js は消えません。消すと、閲覧する人には何も表示されなくなります）。', { ok: 'やめる' })) return;
        await Share.forget(); showSh();
      });
    }
    // 更新
    if ($('#updDir', view)) Share._get(Updater.DIR_KEY).then(h => { const el = $('#updDir', view); if (el) el.textContent = h ? h.name : '未設定（初めて更新するときに選びます）'; });
    if (!Updater.web) $('#updCheck', view).addEventListener('click', async () => {
      const a = await Updater.autoCheck(true);
      if (Updater.missing) return;
      UI.toast(a ? `新しい版 v${a.version} があります。上の帯の［更新する］で入れ替えます` : '新しい版はありません（または、GitHub につながりませんでした）', a ? 'ok' : 'info');
      UI.refresh();
    });
    if (!Updater.web) $('#updChoose', view).addEventListener('click', async () => {
      try { await Updater.forget(); const h = await Updater.folder(true); UI.toast(`プログラムのフォルダを「${h.name}」にしました`); UI.refresh(); }
      catch (e) { if (e.name !== 'AbortError') UI.toast(e.message || 'フォルダを選べませんでした', 'warn'); }
    });
    if (!Updater.web) $('#updRollbackS', view).addEventListener('click', async () => {
      if (!await UI.confirm('「前の版」フォルダに残っている、ひとつ前の版のプログラムに戻します。', { ok: '前の版に戻す', danger: true })) return;
      await Updater.ui('rollback');
    });
    // アカウント
    $('#accAdmin', view).addEventListener('click', async () => { if (await this.setAdminPass()) UI.refresh(); });
    $('#accViewer', view).addEventListener('click', async () => { if (await this.setViewerPass()) UI.refresh(); });
    $('#dataNew', view).addEventListener('click', async () => {
      if (!await UI.confirm('空のデータで始めます。\n今のデータを保存していない場合は、先に「名前を付けて保存」をしてください。', { ok: '空のデータにする', danger: true })) return;
      Store.newFile(currentNendo());
      UI.go('dashboard');
    });
    $('#saveTest', view).addEventListener('click', async () => {
      const L = await Store.diagnose();          // 最初の await がファイルを作る画面（ボタンの操作の中で呼ぶ）
      const body = document.createElement('div');
      body.innerHTML = `<p class="sub">保存のしくみを調べた結果です。×があるときは、この画面の内容を教えてください。</p><ul class="plain diag">${L.map(([m, t]) => `<li class="${m === '×' ? 'diag-ng' : ''}"><b>${m}</b> ${esc(t)}</li>`).join('')}</ul>`;
      UI.modal({ title: '保存のテスト', body, wide: true });
    });
    $('#clearCache', view).addEventListener('click', async () => {
      if (Store.readOnly) return;
      if (!await UI.confirm('このブラウザに残っている一時保存を消します。\n（保存済みのファイルは消えません）\n共用PCで作業を終えるときに使ってください。', { ok: '消す', danger: true })) return;
      localStorage.removeItem(APP.storageKey);
      Store.dirty = false; Auth.logout(); return;   // 鍵もメモリから捨てて、ログイン画面に戻る
      Store.crypt = null;
      Store.data = blankData();
      Store.fileName = '';
      Store.fileHandle = null;
      Store.dirty = false;
      Store.emit();
      UI.go('dashboard');
      UI.refresh();
      UI.toast('一時保存を消しました');
    });
  },
};

Settings.nextYear = async function () {
  if (Store.readOnly) return;
  const d = Store.data;
  const body = document.createElement('div');
  body.innerHTML = `<p>${nendoLabel(d.year)} → <b>${nendoLabel(d.year + 1)}</b> のデータを作ります。</p>
    <ul class="plain"><li>引き継ぐ：学校情報・学科・管内の設定・規定値・ラベル用紙・時候の挨拶・帳票の設定・<b>過去の実績（就職先・進学先・指定校一覧。今年度の進路決定も足されます）</b></li>
    <li>空にする：生徒・応募・進路希望調査・年間タスクのチェック・求人票</li></ul>
    <label class="check" style="margin-top:10px"><input type="checkbox" id="ynJobs"> 求人票のうち、事業所の情報（名称・住所・電話・窓口など）だけ引き継ぐ</label>
    <p class="help">引き継ぐ場合も、受付番号・求人番号・求人数・職種は空にします。事業所の担当者や住所は変わっていることがあるため、使うときに確認してください。</p>`;
  const res = await UI.modal({ title: '年度更新', body, buttons: [{ label: 'キャンセル', value: null }, { label: '新年度のデータを作る', kind: 'primary', value: 'ok' }] });
  if (res !== 'ok') return;
  const carry = $('#ynJobs', body).checked;
  if (Store.dirty && !await UI.confirm('今の年度のデータが保存されていません。\n先に［今すぐ保存］を押してから、もう一度年度更新をしてください。\n（このまま続けると、未保存の変更は失われます）', { ok: 'このまま続ける', danger: true })) return;
  const next = blankData(d.year + 1);
  next.settings = clone(d.settings);
  next.settings.docs = { visitLetterDate: '', sendDate: '' };
  next.settings.yearend = Object.assign({}, next.settings.yearend, { asOf: '' });
  if (carry) {
    const seen = new Set();
    for (const j of d.jobs) {
      const key = j.company + '|' + (j.address || '');
      if (seen.has(key)) continue;
      seen.add(key);
      next.jobs.push({ id: uid(), kind: '一般', employment: '正社員', company: j.company, kana: j.kana, zip: j.zip, address: j.address, tel: j.tel,
        employees: j.employees, capital: j.capital, business: j.business, industryCode: j.industryCode, dept: j.dept, contact: j.contact, workArea: '県内' });
    }
  }
  const hist = History.committed();   // 過去の実績に、今年度の進路決定・求人票数を足したもの
  Store.newFile(d.year + 1);
  Store.data.history = hist;
  Store.data.settings = next.settings;
  Store.data.jobs = next.jobs;
  Store.changed();
  UI.go('dashboard');
  UI.toast(`${nendoLabel(d.year + 1)}のデータを作りました。「名前を付けて保存」で保存してください`);
};

Pages.register({ id: 'settings', no: 11, group: '管理', title: '設定', render: v => Settings.render(v) });
