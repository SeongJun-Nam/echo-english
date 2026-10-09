// Contrast check: for visible text under 18px, compare the computed text color with the nearest opaque
// background color and report anything below 4.5:1 (WCAG AA). Run from the repo root: node tools/qa/contrast-check.mjs [--all]
// Elements sitting on gradients/images are measured against the first solid ancestor color and flagged "grad".
import { launch, sleep } from './cdp.mjs';

const PAGE_AUDIT = `(() => {
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  // nearest opaque background; a gradient found before it contributes its color stops (worst case is reported)
  const bgOf = (el) => {
    const layers = []; let stops = null;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (!stops && cs.backgroundImage && cs.backgroundImage !== 'none') {
        const found = (cs.backgroundImage.match(/rgba?\\([^)]+\\)/g) || []).map(parse).filter(Boolean);
        if (found.length) stops = found;
      }
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    if (!layers.length || layers[layers.length - 1].a < 1) layers.push({ r: 255, g: 255, b: 255, a: 1 });
    let out = layers[layers.length - 1];
    for (let i = layers.length - 2; i >= 0; i--) out = blend(layers[i], out);
    return { color: out, stops: stops ? stops.map((st) => blend(st, out)) : null };
  };
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const found = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('[hidden], script, style, iframe')) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    const dlg = el.closest('dialog'); if (dlg && !dlg.open) continue;
    const size = parseFloat(cs.fontSize);
    if (size >= 18) continue;
    let fg = parse(cs.color); if (!fg) continue;
    let opacity = 1; for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    if (el.disabled || el.closest('button:disabled, [aria-disabled="true"]')) continue; // disabled controls are exempt
    const { color: base, stops } = bgOf(el);
    const backgrounds = stops || [base];
    let cr = 99; let bg = base;
    for (const candidate of backgrounds) {
      const text = opacity < 1 ? blend({ ...fg, a: fg.a * opacity }, candidate) : fg.a < 1 ? blend(fg, candidate) : fg;
      const value = ratio(text, candidate);
      if (value < cr) { cr = value; bg = candidate; }
    }
    const grad = Boolean(stops);
    if (cr < 4.5) {
      const key = name(el);
      const row = found.get(key) || { sel: key, ratio: cr, size, fg: [fg.r, fg.g, fg.b].map(Math.round).join(','), bg: [bg.r, bg.g, bg.b].map(Math.round).join(','), grad, sample: el.textContent.trim().slice(0, 24), n: 0 };
      row.n += 1; found.set(key, row);
    }
  }
  return [...found.values()].map((x) => ({ ...x, ratio: Math.round(x.ratio * 100) / 100 }));
})()`;

import { SEED, click, STATES } from './states.mjs';

const results = [];
for (const [width, touch] of [[1280, false], [390, true]]) {
  for (const [label, script] of STATES) {
    const b = await launch({ width, height: 900, touch });
    await b.open();
    await b.ev("localStorage.clear(); true");
    await b.open();
    await b.ev(`(async () => { ${click} ${script} })()`);
    await sleep(150);
    const rows = await b.ev(PAGE_AUDIT);
    results.push({ label: `${width}${touch ? 't' : ''} ${label}`, rows, errors: b.errors.length });
    await b.close();
  }
}
const merged = new Map();
results.forEach(({ label, rows }) => rows.forEach((row) => {
  const key = `${row.sel}|${row.fg}|${row.bg}`;
  const m = merged.get(key) || { ...row, where: new Set() };
  m.where.add(label); merged.set(key, m);
}));
const list = [...merged.values()].sort((a, b) => a.ratio - b.ratio);
list.forEach((x) => console.log(`${x.ratio.toFixed(2)}  ${x.sel}  fg(${x.fg}) bg(${x.bg})${x.grad ? ' grad' : ''}  ${x.size}px "${x.sample}"  [${[...x.where].slice(0, 3).join('; ')}${x.where.size > 3 ? '; +' + (x.where.size - 3) : ''}]`));
const bad = list.length;
console.log(bad ? `FAIL: ${bad} text style(s) below 4.5:1` : `PASS: all text under 18px has at least 4.5:1 contrast across ${results.length} states`);
process.exit(bad && !process.argv.includes('--all') ? 1 : 0);
