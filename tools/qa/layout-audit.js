// Injected into the app page by layout-check.mjs. Defines auditDoc(document, window, label).
// Reports, for visible content:
//   midword  - Korean text that wraps between two Hangul syllables (word broken mid-word)
//   labelWrap - short labels (<= 24 chars) that render on more than one line
//   overflow - elements sticking out past the right edge of the viewport (not inside a scroll/clip container)
//   tiny     - text rendered smaller than 11px
//   hscroll  - horizontal scroll/clip containers whose content is wider than the box
window.auditDoc = function (d, w, label) {
  const hangul = /[가-힣]/;
  const vw = d.documentElement.clientWidth;
  const res = { label, vw, midword: [], labelWrap: [], overflow: [], tiny: [] };
  const visible = (el) => { const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; return w.getComputedStyle(el).visibility !== 'hidden'; };
  const path = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; else if (el.classList.length) s += '.' + [...el.classList].slice(0, 2).join('.'); const p = el.parentElement; const ps = p ? (p.id ? '#' + p.id : (p.classList[0] ? '.' + p.classList[0] : p.tagName.toLowerCase())) : ''; return ps + ' > ' + s; };
  const walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT);
  const seen = new Set(); let n; const range = d.createRange();
  while ((n = walker.nextNode())) {
    const t = n.textContent; if (!t.trim() || !n.parentElement) continue;
    const tag = n.parentElement.tagName; if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'OPTION') continue;
    if (visible(n.parentElement)) { const fs = parseFloat(w.getComputedStyle(n.parentElement).fontSize); if (fs < 11) res.tiny.push(path(n.parentElement) + ' ' + fs + 'px | ' + t.trim().slice(0, 20)); }
    if (!hangul.test(t)) continue;
    range.selectNodeContents(n); if (range.getClientRects().length < 2) continue;
    let prevTop = null;
    for (let i = 0; i < t.length && i < 300; i++) {
      range.setStart(n, i); range.setEnd(n, i + 1);
      const rc = range.getClientRects()[0]; if (!rc || !rc.width) continue;
      if (prevTop !== null && rc.top > prevTop + 4) { const a = t[i - 1], b = t[i]; if (a && hangul.test(a) && hangul.test(b)) { const k = path(n.parentElement) + ' | ' + t.trim().slice(0, 40); if (!seen.has(k)) { seen.add(k); res.midword.push(k + ' @' + a + '/' + b); } } }
      prevTop = rc.top;
    }
  }
  d.querySelectorAll('button, a, label, .kicker, h1, h2, h3, strong, small, span, em, li, p').forEach((el) => {
    const txt = el.textContent.trim().replace(/\s+/g, ' '); if (!txt || txt.length > 24 || el.children.length > 2) return;
    if (!visible(el)) return;
    range.selectNodeContents(el); const rects = [...range.getClientRects()].filter((r) => r.width > 1);
    if (new Set(rects.map((r) => Math.round(r.top / 6))).size > 1) res.labelWrap.push(path(el) + ' | ' + txt);
  });
  d.querySelectorAll('main, main *, header *, nav *, aside *, section *').forEach((el) => {
    const r = el.getBoundingClientRect(); if (!(r.width > 0) || r.right <= vw + 2 || r.width > vw * 3) return;
    let p = el.parentElement, clipped = false; while (p && p !== d.body) { if (w.getComputedStyle(p).overflowX !== 'visible') { clipped = true; break; } p = p.parentElement; }
    if (!clipped) res.overflow.push(path(el) + ' right ' + Math.round(r.right));
  });
  res.hscroll = [];
  d.querySelectorAll('body *').forEach((e) => { if (!e.getBoundingClientRect().width) return; const s = w.getComputedStyle(e); if (['auto', 'scroll', 'hidden'].includes(s.overflowX) && e.scrollWidth > e.clientWidth + 4) res.hscroll.push(`${e.id || String(e.className).split(' ')[0] || e.tagName} ${s.overflowX} ${e.clientWidth}/${e.scrollWidth} sb ${s.scrollbarWidth}`); });
  res.overflow = [...new Set(res.overflow)].slice(0, 12); res.tiny = [...new Set(res.tiny)].slice(0, 40); res.scrollW = d.documentElement.scrollWidth;
  return res;
};
