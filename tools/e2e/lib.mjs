// Edge をヘッドレスで動かす小さな道具（追加の部品なし。Node 22 以上）
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDGES = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ site, width = 1366, height = 800 } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-prof-'));
  const exe = process.env.E2E_BROWSER || EDGES.find(p => fs.existsSync(p));
  const extra = (process.env.E2E_ARGS || '').split(/\s+/).filter(Boolean);
  const proc = spawn(exe, [...extra, '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', `--window-size=${width},${height}`, '--lang=ja', 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  let target;
  for (let i = 0; i < 50 && !target; i++) { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); if (!target) await sleep(100); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map(), listeners = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id) { const p = pending.get(m.id); pending.delete(m.id); if (p) m.error ? p.rej(new Error(p.method + ': ' + m.error.message)) : p.res(m.result); }
    else listeners.forEach(f => f(m));
  };
  const send = (method, params = {}, timeout = 60000) => new Promise((res, rej) => {
    const id = ++seq;
    const t = setTimeout(() => { pending.delete(id); rej(new Error('timeout ' + method)); }, timeout);
    pending.set(id, { method, res: v => { clearTimeout(t); res(v); }, rej: e => { clearTimeout(t); rej(e); } });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const log = [], external = [], dialogs = [], urls = new Map();
  // 公開データ（shared-data.js）は、公開する前は無いのが正常。読み込みの失敗を数えない
  const expectedMissing = u => /\/shared-data\.js(\?|$)/.test(u || '');
  listeners.push(m => {
    const p = m.params;
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(p.type)) log.push(`console.${p.type}: ` + p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    if (m.method === 'Runtime.exceptionThrown') log.push('例外: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 900));
    if (m.method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
    if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(p.entry.level) && !expectedMissing(p.entry.url)) log.push(`log.${p.entry.level}: ${p.entry.text} ${p.entry.url || ''}`.slice(0, 300));
    if (m.method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(p.request.url) && !/^http:\/\/(127\.0\.0\.1|localhost)/.test(p.request.url)) external.push(p.request.url);
    if (m.method === 'Network.loadingFailed' && !p.canceled && !expectedMissing(urls.get(p.requestId))) log.push('読み込み失敗: ' + p.errorText);
    if (m.method === 'Page.javascriptDialogOpening') { dialogs.push(p.type + ': ' + p.message); send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); }
  });
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable'); await send('Network.enable'); await send('DOM.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });

  const ev = async (expression, timeout = 120000) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, timeout);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const url = pathToFileURL(path.join(site, 'index.html')).href;
  const goto = async (u = url) => {
    const loaded = new Promise(res => { const f = m => { if (m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(f), 1); res(); } }; listeners.push(f); });
    await send('Page.navigate', { url: u });
    await Promise.race([loaded, sleep(8000)]);
    await sleep(250);
  };
  /** 起動して、本物のログイン画面を通る（テスト用のパスワードで暗号化した空のデータを一時保存に置いておく）。テスト用の部品も入れる。
      role:'viewer' は、公開データの読み込みを差し替えて閲覧で入る */
  const PASS = 'e2e-test-pass';
  const boot = async (u = url, { clear = true, role = 'admin' } = {}) => {
    await goto(u);
    if (clear) await ev(`localStorage.clear(); sessionStorage.clear(); 1`);
    await ev(`(async () => { const c = await Crypt.setup(${JSON.stringify(PASS)}); const enc = await Crypt.encrypt(blankData(2026), c);
      localStorage.setItem(APP.storageKey, JSON.stringify({ savedAt: new Date().toISOString(), fileName: '', dirty: false, enc }));
      localStorage.setItem(APP.key('updateCheckedAt'), todayISO()); return 1; })()`);   // その日の新しい版の確認は済んだことにする（テスト中に GitHub へ通信しない）
    await goto(u.split('#')[0] + '#/dashboard');
    await login(role);
    await ev(fs.readFileSync(path.join(HERE, 'page.js'), 'utf8') + '\n1');
  };
  /** いま出ているログイン画面に、テスト用のパスワードを入れる */
  const login = async (role = 'admin') => {
    if (role === 'viewer') await ev(`(async () => { const c = await Crypt.setup(${JSON.stringify(PASS)}); const payload = await Crypt.encrypt(blankData(2026), c);
      localStorage.removeItem(APP.storageKey); Share._load = async () => ({ savedAt: 't0', version: APP.version, payload }); return 1; })()`);
    await ev(`(async () => { for (let i = 0; i < 50 && !document.querySelector('#loginPw'); i++) await new Promise(r => setTimeout(r, 100));
      document.querySelector('#loginPw').value = ${JSON.stringify(PASS)}; document.querySelector('#loginGo').click();
      for (let i = 0; i < 100 && document.querySelector('#authGate'); i++) await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 300)); return Auth.role; })()`);
  };
  const size = async (w, h, mobile = false) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await sleep(150); };
  const shot = async (file, { full = true, maxH = 2600 } = {}) => {
    let clip;
    if (full) { const m = await send('Page.getLayoutMetrics'); const s = m.cssContentSize, v = m.cssLayoutViewport; clip = { x: 0, y: 0, width: v.clientWidth, height: Math.min(maxH, Math.max(v.clientHeight, s.height)), scale: 1 }; }
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(clip ? { clip } : {}) });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  };
  const pdf = async file => { const r = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: false }, 120000); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); };
  const close = async () => { try { await send('Browser.close', {}, 3000); } catch (e) { /* 閉じていれば何もしない */ } proc.kill(); await sleep(500); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* 後で消える */ } };
  return { send, ev, goto, boot, login, PASS, size, shot, pdf, close, log, external, dialogs, url, listeners };
}
