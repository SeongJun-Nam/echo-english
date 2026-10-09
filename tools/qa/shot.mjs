// Usage: node shot.mjs out.png width height touch|mouse selector [js]
import fs from 'node:fs';
import { launch, sleep } from './cdp.mjs';
const [, , out, w = '1280', h = '900', mode = 'mouse', selector = '#learningSession', pre = ''] = process.argv;
const b = await launch({ width: +w, height: +h, touch: mode === 'touch' });
await b.open();
await b.ev("localStorage.clear(); true");
await b.open();
await b.ev("speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 5); true");
if (pre) await b.ev(`(async () => { ${pre}; await new Promise(r => setTimeout(r, 400)); })()`);
if (selector === 'viewport') {
  await b.ev("window.scrollTo({ top: document.querySelector('#learningSession').getBoundingClientRect().top + scrollY - 8, behavior: 'instant' }); true");
  await sleep(300);
  const v = await b.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out, Buffer.from(v.result.data, 'base64'));
  console.log(out, 'viewport', 'errors', b.errors.length);
  await b.close(); process.exit(0);
}
await b.ev("window.scrollTo({ top: 0, behavior: 'instant' }); true");
const box = await b.ev(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })()`);
const shot = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: box.w + 16, height: box.h + 16, scale: 1 } });
fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(out, Math.round(box.w), Math.round(box.h), 'errors', b.errors.length);
await b.close();
