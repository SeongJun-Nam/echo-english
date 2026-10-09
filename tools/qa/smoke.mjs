// Smoke check: drive the main entry points in both modes at desktop and phone widths and fail on any console exception.
// Run from the repo root: node tools/qa/smoke.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('smoke');
const STUB = "window.__spoken = []; speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 5); }; true";

async function run(width, touch) {
  const tag = `${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  const click = (sel) => b.click(sel);
  for (const mode of ['news', 'daily']) {
    // lesson sheet: switch mode, level pickers, pick the first lesson
    await click('#homePick'); await sleep(250);
    await click(`#sheetModeSeg [data-mode=${mode}]`); await sleep(1500); await b.ev(STUB);
    for (const level of [2, 3, 1]) { await click(`.sheet-levels [data-level="${level}"]`); await sleep(300); }
    await click(mode === 'daily' ? '#dailyPackGrid .lesson-opt' : '#sheetArticleList .lesson-opt'); await sleep(500);
    // settings sheet
    await click('#homeSettings'); await sleep(200);
    await click('#rateSeg [data-rate="0.9"]'); await click('#ttsPreviewButton'); await click('#hideSubsSwitch'); await click('#hideSubsSwitch');
    await click('#closeSettingsSheet'); await sleep(150);
    // session step loop with a typed answer, subtitles and self-check
    await click('#homeStart'); await sleep(200);
    await b.ev("(() => { const t = document.querySelector('#sessionTyped'); t.value = 'hello world'; t.dispatchEvent(new Event('input', { bubbles: true })); })()");
    await click('#sessionSubs'); await click('#sessionSubs');
    for (let k = 0; k < 3; k++) await click('#sessionNext');
    await click('[data-self=diff]'); await click('#sessionNext');
    // each practice tool, one after another, then back
    for (const tool of ['compare', 'shadow', 'dictation']) {
      await click('#sessionTools'); await click(`[data-tool=${tool}]`); await sleep(250);
      if (tool === 'shadow') { await click('#shadowPlay'); await click('#shadowNext'); await click('#shadowPrev'); await b.ev("document.querySelector('#scriptToggle').click(); true"); }
      if (tool === 'dictation') { await click('#dictationPlay'); await click('#dictationHintCount'); await b.ev("document.querySelector('#dictationInput').value = 'a test'; true"); await click('#dictationCheck'); await click('#dictationNext'); await click('[data-dictation-mode=blank]'); await click('[data-dictation-mode=bank]'); }
      await click('#practiceBack'); await sleep(150);
    }
    // word tap -> dictionary, session settings, summary actions, home review/vocabulary
    await click('#sessionNext'); await click('#sessionNext');
    await click('#sessionSentence .word-token'); await sleep(300);
    await b.ev("document.querySelector('#dictionaryDialog')?.open && document.querySelector('#dictionaryDialog').close(); true");
    await click('#sessionSettings'); await sleep(150); await click('#closeSettingsSheet');
    await click('#sessionHome'); await sleep(200);
    await click('#authButton'); await sleep(150);
    await b.ev("document.querySelector('#authDialog')?.open && document.querySelector('#authDialog').close(); true");
  }
  await click('#homePick'); await sleep(250);
  await click('#sheetModeSeg [data-mode=news]'); await sleep(1500);
  await click('#closeLessonSheet'); await sleep(200);
  r.check(`${tag}: no console exceptions across both modes (${b.errors.length})`, b.errors.length === 0, b.errors.join(' | '));
  r.check(`${tag}: home and session still render after the tour`, await b.ev("document.querySelector('#todayTitle').textContent.length > 2 && document.querySelector('#sessionBody').innerHTML.length > 50"));
  await b.close();
}
await run(1280, false);
await run(390, true);
process.exit(r.summary() ? 0 : 1);
