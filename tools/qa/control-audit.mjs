// Dead-control sweep: in every shared UI state, click each visible control (or change each select)
// and report controls that change nothing, visible-but-disabled controls, and exceptions.
// Run from the repo root (local server on :8765, or ECHO_URL=...): node tools/qa/control-audit.mjs [1280|390t] [from] [to]
// A full sweep takes over ten minutes; [from] [to] audit only STATES.slice(from, to) so it can run in parts.
import { launch, sleep } from './cdp.mjs';
import { STATES as ALL_STATES, click } from './states.mjs';

const STATES = ALL_STATES.slice(Number(process.argv[3] || 0), process.argv[4] ? Number(process.argv[4]) : undefined);
const mode = process.argv[2] || '1280';
const touch = mode.endsWith('t');
const width = parseInt(mode, 10);
const STUB = "window.__spoken = []; speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 5); }; window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; true";
const FINGERPRINT = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  let h = 0; const s = document.body.innerHTML + '|' + [...document.querySelectorAll('input,textarea,select')].map((e) => e.type === 'checkbox' ? e.checked : e.value).join(',');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return [h, scrollY, (window.__spoken || []).length, (window.__opened || []).length, location.href, [...document.querySelectorAll('dialog[open]')].map((d) => d.id).join(','), document.activeElement && (document.activeElement.id || document.activeElement.className), localStorage.length, [...document.querySelectorAll('section,[id]')].filter(vis).length].join('~');
})()`;
const LIST = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.pointerEvents === 'none') return false; return !e.closest('[hidden], dialog:not([open])'); };
  const top = document.querySelector('dialog[open]');
  const scope = top || document;
  const path = (e) => e.id ? '#' + e.id : (() => { const attrs = [...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => '[' + a.name + '="' + a.value + '"]').join(''); const cls = [...e.classList].slice(0, 2).map((c) => '.' + c).join(''); const base = e.tagName.toLowerCase() + cls + attrs; const all = [...scope.querySelectorAll(base)]; return all.length > 1 ? base + '@' + all.indexOf(e) : base; })();
  return [...scope.querySelectorAll('button, select, a[href], input[type=checkbox], [role=switch], .word-token')].filter(vis).map((e) => ({ sel: path(e), label: (e.getAttribute('aria-label') || e.textContent || e.value || '').trim().replace(/\\s+/g, ' ').slice(0, 30), disabled: e.disabled || e.getAttribute('aria-disabled') === 'true', tag: e.tagName, options: e.tagName === 'SELECT' ? e.options.length : 0, href: e.getAttribute('href') || '' }));
})()`;
const resolve = (sel) => `(() => { const top = document.querySelector('dialog[open]'); const scope = top || document; const [base, idx] = ${JSON.stringify(sel)}.split('@'); const all = [...scope.querySelectorAll(base)]; return all[idx ? Number(idx) : 0] || null; })()`;

const b = await launch({ width, height: touch ? 844 : 900, touch });
const report = { noEffect: [], disabled: [], exceptions: [], selectOneOption: [] };
const replay = async (code) => { try { await b.ev('try { localStorage.clear(); sessionStorage.clear(); } catch {} true'); } catch {} await b.open(undefined, { pre: STUB }); try { await b.ev(`(async () => { ${click} ${code} })()`); } catch (e) { report.exceptions.push('STATE ' + code.slice(0, 60) + ' :: ' + String(e.message).slice(0, 120)); } await sleep(250); };
for (const [name, code] of STATES) {
  await replay(code);
  const controls = await b.ev(LIST);
  for (const c of controls) {
    if (c.disabled) { report.disabled.push(`${name} :: ${c.sel} "${c.label}"`); continue; }
    if (c.tag === 'A' && /^https?:/.test(c.href) && !c.href.includes('127.0.0.1')) continue; // external link, opens a new tab
    await replay(code);
    const before = await b.ev(FINGERPRINT);
    const errBefore = b.errors.length;
    if (c.tag === 'SELECT') {
      if (c.options < 2) { report.selectOneOption.push(`${name} :: ${c.sel} "${c.label}" (${c.options} option)`); continue; }
      await b.ev(`(() => { const e = ${resolve(c.sel)}; if (!e) return; e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    } else {
      await b.ev(`(() => { const e = ${resolve(c.sel)}; if (e) e.click(); })()`);
    }
    await sleep(600);
    const after = await b.ev(FINGERPRINT);
    if (b.errors.length > errBefore) report.exceptions.push(`${name} :: ${c.sel} "${c.label}" -> ${b.errors.slice(errBefore).join(' | ').slice(0, 160)}`);
    if (before === after) report.noEffect.push(`${name} :: ${c.sel} "${c.label}"`);
  }
  process.stdout.write('.');
}
await b.close();
console.log(`\n== control-audit ${mode}`);
for (const [k, v] of Object.entries(report)) { console.log(`-- ${k}: ${v.length}`); [...new Set(v)].forEach((x) => console.log('   ' + x)); }
