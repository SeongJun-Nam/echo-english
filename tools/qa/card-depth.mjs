// Card-depth + shadow audit. A "card" is a visible box with a rounded border or fill. Reports:
//  - cards nested deeper than one level inside another card (depth >= 2), and
//  - box-shadows outside the allowed set (today's lesson card, primary buttons, dialogs/sheets).
// Run from the repo root: node tools/qa/card-depth.mjs
import { launch, sleep } from './cdp.mjs';
import { click, STATES } from './states.mjs';

const AUDIT = `(() => {
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const transparent = (c) => !c || c === 'transparent' || /rgba\\(.*,\\s*0\\)$/.test(c);
  const isCard = (e) => {
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    if (r.width < 60 || r.height < 28 || e.matches('button, input, select, textarea, a, mark, i, ol, ul, li, label, summary')) return false;
    if (e.closest('#sessionSteps') || e.matches('.workspace-header, .ls-top, .ls-foot, .sheet-head')) return false;
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const border = (parseFloat(cs.borderTopWidth) || 0) > 0 && !transparent(cs.borderTopColor);
    const fill = !transparent(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none');
    return radius >= 10 && (border || fill);
  };
  const visible = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden], iframe') && !(e.closest('dialog') && !e.closest('dialog').open); };
  const rows = []; const shadows = [];
  const root = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  const scope = root === document.body ? document.querySelector('main') : root;
  for (const el of scope.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      const allowed = el.matches('.today-card, .today-cta, .review-cta, .ls-cta, .primary, .voice-orbit, dialog, .sheet-dialog') || el.closest('dialog');
      if (!allowed && !el.matches('.switch::after')) shadows.push(name(el));
    }
    if (!isCard(el)) continue;
    let depth = 0;
    for (let p = el.parentElement; p && p !== scope.parentElement; p = p.parentElement) if (isCard(p) && p !== el) depth += 1;
    if (depth >= 2) rows.push(name(el) + ' (depth ' + depth + ')');
  }
  return { rows: [...new Set(rows)], shadows: [...new Set(shadows)] };
})()`;

const nested = new Map(); const shadowed = new Map();
for (const [width, touch] of [[1280, false], [390, true]]) {
  for (const [label, script] of STATES) {
    const b = await launch({ width, height: 900, touch });
    await b.open();
    await b.ev("localStorage.clear(); true");
    await b.open();
    await b.ev(`(async () => { ${click} ${script} })()`);
    await sleep(150);
    const out = await b.ev(AUDIT);
    out.rows.forEach((row) => nested.set(row, [...(nested.get(row) || []), `${width}${touch ? 't' : ''} ${label}`]));
    out.shadows.forEach((row) => shadowed.set(row, [...(shadowed.get(row) || []), `${width}${touch ? 't' : ''} ${label}`]));
    await b.close();
  }
}
let bad = 0;
nested.forEach((where, row) => { bad += 1; console.log(`NESTED  ${row}  [${where.slice(0, 2).join('; ')}${where.length > 2 ? '; +' + (where.length - 2) : ''}]`); });
shadowed.forEach((where, row) => { bad += 1; console.log(`SHADOW  ${row}  [${where.slice(0, 2).join('; ')}${where.length > 2 ? '; +' + (where.length - 2) : ''}]`); });
console.log(bad ? `FAIL: ${bad} card-depth/shadow issue(s)` : 'PASS: no card nested more than one level, shadows only on the allowed set');
process.exit(bad ? 1 : 0);
