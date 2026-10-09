// Full-page headless screenshot. Usage: node fullshot.mjs <out.png> <width> [touch|mouse] [js-before-shot]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [, , out, w = '1440', mode = 'mouse', pre = ''] = process.argv;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9600 + Math.floor(Math.random() * 150);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${process.env.TEMP}/echo-full-${Date.now()}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets = [];
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (targets.some((t) => t.type === 'page')) break; } catch {} await sleep(250); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `http://127.0.0.1:8765/?full=${Date.now()}` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await evalJs("document.readyState === 'complete' && typeof renderLevel === 'function'")) break; }
await sleep(900);
if (mode === 'touch') await evalJs("document.documentElement.classList.add('touch-mobile')");
if (pre) await evalJs(`(async () => { ${pre} ; await new Promise(r => setTimeout(r, 600)); })()`);
await evalJs("window.scrollTo({ top: 0, behavior: 'instant' })");
const h = await evalJs('document.documentElement.scrollHeight');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: Math.min(h, 7000), deviceScaleFactor: 1, mobile: false });
await sleep(500);
const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(out, 'height', h);
ws.close(); proc.kill(); process.exit(0);
