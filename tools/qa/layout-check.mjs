// Layout check for Echo across 15 viewport/mode combinations (headless Chrome via CDP).
// Usage (repo served at http://127.0.0.1:8765, e.g. `python -m http.server 8765 --bind 127.0.0.1`):
//   node tools/qa/layout-check.mjs [out.json]
// Prints a summary per case: page scroll width vs viewport, right overflow, Korean mid-word breaks (MID),
// short labels on two lines (WRAP, known false positives filtered), tiny text, and horizontal scrollers.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GIST_INTRO_OFF } from './cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = process.argv[2] || path.join(process.env.TEMP || here, 'echo-layout.json');
const auditSrc = fs.readFileSync(path.join(here, 'layout-audit.js'), 'utf8');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP}/echo-layout-${Date.now()}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets = [];
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};

const cases = [[1600], [1440], [1280], [1024], [768], [390, { touch: true, review: true }], [390], [360], [390, { touch: true }], [1440, { daily: true }], [390, { touch: true, daily: true }], [390, { touch: true, sheet: 'lesson' }], [1280, { step: 2 }], [390, { touch: true, sheet: 'settings' }], [1024, { summary: true }]];
const results = {};
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: GIST_INTRO_OFF });
for (const [width, opts = {}] of cases) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:8765/?audit=${Date.now()}` });
  for (let i = 0; i < 80; i++) { await sleep(250); try { if (await evalJs("document.readyState === 'complete' && typeof renderLevel === 'function'")) break; } catch {} }
  await sleep(700);
  await evalJs(auditSrc + ';0');
  const label = `${width}${opts.touch ? ' touch' : ''}${opts.daily ? ' daily' : ''}${opts.sheet ? ' sheet-' + opts.sheet : ''}${opts.tool ? ' tool-' + opts.tool : ''}${opts.step ? ' step-' + opts.step : ''}${opts.summary ? ' summary' : ''}${opts.review ? ' review' : ''}`;
  results[label] = await evalJs(`(async () => {
    const o = ${JSON.stringify(opts)};
    if (o.touch) document.documentElement.classList.add('touch-mobile');
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const click = (sel) => document.querySelector(sel)?.click();
    if (o.daily) { click('[data-home-mode="daily"]'); await wait(200); click('#homePick'); await wait(1500); click('#closeLessonSheet'); await wait(300); }
    if (o.step || o.summary || o.tool) { click('#homeStart'); await wait(300); }
    if (o.review) { const old = '2000-01-01'; const mk = (text, kind, extra) => ({ text, kind, sentence: 'They are looking into using biodegradable materials.', added: old, due: old, interval: 1, count: 1, ...extra }); localStorage.setItem(reviewStorageKey(), JSON.stringify({ 'looking into': mk('looking into', 'chunk', { meaning: '자세히 알아보다 / 검토하다' }), biodegradable: mk('biodegradable', 'word') })); renderHome(); click('#reviewStart'); await wait(300); click('#reviewNext'); await wait(300); }
    if (o.sheet === 'lesson') { click('#homePick'); await wait(400); }
    if (o.sheet === 'settings') { click('#homeSettings'); await wait(400); }
    if (o.step) { for (let i = 0; i < o.step; i++) click('#sessionNext'); await wait(200); }
    if (o.summary) { for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=same]'); click('#sessionNext'); } click('#sessionSecondary'); await wait(200); }
    if (o.tool) { click('#sessionTools'); click('[data-tool="' + o.tool + '"]'); await wait(400); }
    await new Promise(r => setTimeout(r, 150));
    const result = auditDoc(document, window, ${JSON.stringify(label)});
    localStorage.clear();
    return result;
  })()`);
}
fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
ws.close(); proc.kill();

const short = (s) => s.split(' | ')[0].replace(/^.*> /, '');
const falsePos = /authButton|script-toggle|globalModeTabs|route-list|weekTrack|sound-drill|recordButton/;
let bad = 0;
for (const [k, v] of Object.entries(results)) {
  const wraps = [...new Set(v.labelWrap.filter((s) => /button|> a|label|kicker|h1|pill/.test(s.split(' | ')[0]) && !falsePos.test(s)).map((s) => short(s) + ' "' + s.split(' | ')[1] + '"'))];
  const hs = (v.hscroll || []).filter((s) => !/^(video-wrap|generatedPlayer)/.test(s));
  const caseBad = (v.scrollW > v.vw) + v.overflow.length + v.midword.length + v.tiny.length;
  bad += caseBad;
  console.log(`${k}: sw ${v.scrollW}/${v.vw} over ${v.overflow.length} mid ${v.midword.length} tiny ${v.tiny.length}`);
  if (v.overflow.length) console.log('  OVER', v.overflow.slice(0, 4).map(short).join(', '));
  if (v.midword.length) console.log('  MID', v.midword.map((s) => short(s) + ' ' + s.split('@')[1]).join(', '));
  if (v.tiny.length) console.log('  TINY', v.tiny.slice(0, 6).join(', '));
  if (wraps.length) console.log('  WRAP', wraps.join(', '));
  if (hs.length) console.log('  HSCROLL', hs.join(', '));
}
console.log(bad ? `FAIL: ${bad} layout problem(s)` : 'PASS: no overflow, mid-word breaks, or tiny text');
process.exit(0);
