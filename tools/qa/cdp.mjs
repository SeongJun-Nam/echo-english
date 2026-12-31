// Shared headless-Chrome helper (CDP over WebSocket).
import { spawn } from 'node:child_process';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const GIST_INTRO_OFF = "try { if (localStorage.getItem('echoGistIntro') === null) localStorage.setItem('echoGistIntro', 'false'); } catch {}";
export async function launch({ width = 1280, height = 900, touch = false, fakeMic = false, autoGrantMic = true, gistIntro = false } = {}) {
  // Chrome 위치: CHROME_PATH 환경변수 → Windows 기본 위치 → Linux(GitHub Actions) 기본 위치 순서.
  const chrome = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
  const port = 9200 + Math.floor(Math.random() * 700);
  const micFlags = fakeMic ? ['--use-fake-device-for-media-stream'] : [];
  if (fakeMic && autoGrantMic) micFlags.push('--use-fake-ui-for-media-stream');
  const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP || process.env.TMPDIR || '/tmp'}/echo-cdp-${Date.now()}-${port}`, '--no-first-run', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), ...micFlags, 'about:blank'], { stdio: 'ignore' });
  let targets = [];
  for (let i = 0; i < 80; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {} await sleep(250); }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(); const errors = []; const logs = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map((a) => a.value || a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('eval failed: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) + '\n' + expression.slice(0, 200));
    return r.result?.result?.value;
  };
  await send('Runtime.enable'); await send('Page.enable');
  // 검사 대부분은 첫 문장 듣기부터 본다. 설정에서 미리 듣기를 꺼 둔 사용자와 같은 상태로 시작한다(gistIntro: true면 앱 기본값 그대로).
  if (!gistIntro) await send('Page.addScriptToEvaluateOnNewDocument', { source: GIST_INTRO_OFF });
  const api = {
    send, ev, errors, logs, touch,
    async viewport(w, h = height) { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); },
    async open(url = (process.env.ECHO_URL || 'http://127.0.0.1:8765/'), { pre } = {}) {
      await send('Page.navigate', { url });
      for (let i = 0; i < 100; i++) { await sleep(200); try { if (await ev("document.readyState === 'complete' && typeof renderLevel === 'function' && !!document.querySelector('#sessionBody')?.innerHTML")) break; } catch {} }
      if (touch) await ev("document.documentElement.classList.add('touch-mobile')");
      if (pre) await ev(pre);
      await sleep(700);
    },
    async click(sel) { return ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`); },
    async close() { try { ws.close(); } catch {} proc.kill(); },
  };
  await api.viewport(width, height);
  return api;
}
export function reporter(name) {
  const results = [];
  return {
    check(label, ok, detail = '') { results.push({ label, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail && !ok ? ' :: ' + detail : ''}`); },
    summary() { const pass = results.filter((r) => r.ok).length; console.log(`\n${name}: ${pass}/${results.length}`); return pass === results.length; },
  };
}
