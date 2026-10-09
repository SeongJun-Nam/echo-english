// R1a session flow check. Usage: node session-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('session-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const state = (b) => b.ev("(() => ({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent, step: document.querySelector('#sessionBody').dataset.step, now: document.querySelector('#sessionSteps li.now span')?.textContent, next: document.querySelector('#sessionNext').textContent, body: document.querySelector('#sessionBody').innerText }))()");
const stored = (b) => b.ev("(() => { const k = Object.keys(localStorage).filter(k => k.startsWith('echoSession:')); return k.length ? { key: k[0], data: JSON.parse(localStorage.getItem(k[0])) } : null; })()");
async function finishSentence(b, self = 'same') { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click(`[data-self=${self}]`); await b.click('#sessionNext'); }
const tabsClear = (b) => b.ev("(() => { const t = document.querySelector('#globalModeTabs'); const top = document.querySelector('#learningSession .ls-top').getBoundingClientRect().top; const sticky = getComputedStyle(t).position === 'sticky'; const limit = sticky ? t.getBoundingClientRect().bottom : 0; return { top: Math.round(top), limit: Math.round(limit), sticky }; })()");
const REMOVED = ['#sentencesView', '#soundView', '.view-switch', '#recordButton', '#recordedAudio', '#aiFeedback', '#speakButton', '#nextSentence', '#speedButton', '#bookmarkButton', '#dailyShadowPlayer', '#dailyPlaySentence', '#dailySlowListen', '#dailyShadowSentence', '#dailyNextSentence', '#dailyPrevSentence', '#dailySentenceText', '.daily-coach-grid', '#learningCoach', '#soundAutoButton', '#dailySoundHint', '#dailyDifficulty', '#dailyPhraseFocus'];
const text = (b, sel) => b.ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`);
const practiceState = (b) => b.ev("({ tools: !document.querySelector('#practiceTools').hidden, session: !document.querySelector('#learningSession').hidden && !!document.querySelector('#learningSession').offsetParent, below: !document.querySelector('#sessionBelow').hidden, active: [...document.querySelectorAll('#practiceTools .view-panel.active')].map((e) => e.id), pressed: [...document.querySelectorAll('.practice-switch [aria-pressed=true]')].map((e) => e.dataset.tool), title: document.querySelector('#practiceTitle').textContent, vis: [...document.querySelectorAll('#practiceTools .view-panel')].filter((e) => e.offsetParent).map((e) => e.id) })");
const activityTotal = (b) => b.ev("Object.values(loadStudyActivity()).reduce((a, v) => a + Number(v), 0)");

async function newsRun(width, touch) {
  const tag = `news@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open();
  await b.ev(STUB);
  // reset anything stored so the run is deterministic
  await b.ev("localStorage.clear(); true");
  await b.open();
  await b.ev(STUB);
  const sessionTop = await b.ev("document.querySelector('#learningSession').getBoundingClientRect().top + scrollY");
  r.check(`${tag}: session visible near the top (y=${Math.round(sessionTop)})`, sessionTop < 500, String(sessionTop));
  r.check(`${tag}: removed learning UI is gone (${REMOVED.length} selectors)`, await b.ev(`${JSON.stringify(REMOVED)}.filter((sel) => document.querySelector(sel)).length`) === 0);
  r.check(`${tag}: practice tools hidden by default, session + tools link visible`, await b.ev("document.querySelector('#practiceTools').hidden && !document.querySelector('#sessionBelow').hidden"));
  r.check(`${tag}: route card current step = 듣기, 25% start`, await b.ev("document.querySelector('.route-list li.current')?.dataset.step") === '0' && await b.ev("document.querySelectorAll('.route-list li.done').length") === 0);
  let s = await state(b);
  r.check(`${tag}: header shows title + 문장 1 / 5`, s.title.length > 2 && /문장 1 \/ 5/.test(s.progress), JSON.stringify(s));
  r.check(`${tag}: step 1 (듣기) current, 4 step names`, s.now === '듣기' && await b.ev("[...document.querySelectorAll('#sessionSteps li span')].map(e => e.textContent).join('·') === '듣기·확인·소리·말하기'"));
  const sentence1 = await b.ev("lessons()[0].sentence");
  const korean1 = await b.ev("lessons()[0].korean");
  r.check(`${tag}: step 1 hides sentence and translation`, !s.body.includes(sentence1) && !s.body.includes(korean1));
  r.check(`${tag}: word-count slots shown`, await b.ev("document.querySelectorAll('.ls-slots i').length") === sentence1.split(/\s+/).length);
  r.check(`${tag}: textarea attrs off`, await b.ev("(() => { const t = document.querySelector('#sessionTyped'); return t.getAttribute('autocomplete') === 'off' && t.getAttribute('autocorrect') === 'off' && t.getAttribute('autocapitalize') === 'off' && t.spellcheck === false; })()"));
  const before = b.errors.length;
  await b.click('#sessionTools'); await sleep(250);
  let ps0 = await practiceState(b);
  r.check(`${tag}: 연습 도구 link opens tools (default 받아쓰기), session hidden`, ps0.tools && !ps0.session && JSON.stringify(ps0.vis) === '["dictationView"]' && ps0.pressed[0] === 'dictation');
  await b.click('[data-tool=compare]'); await sleep(150);
  r.check(`${tag}: 레벨 비교 shows 3 level cards`, await b.ev("document.querySelector('#compareView').offsetParent !== null && document.querySelectorAll('.level-grid article').length") === 3);
  await b.click('#practiceBack'); await sleep(250);
  ps0 = await practiceState(b);
  r.check(`${tag}: 세션으로 돌아가기 -> session visible at the same sentence`, !ps0.tools && ps0.session && /문장 1 \/ 5/.test((await state(b)).progress) && await b.ev("document.activeElement?.id") === 'sessionNext');
  await b.click('#sessionPlay'); await b.click('[data-act=slow]');
  const spoken = await b.ev('window.__spoken');
  r.check(`${tag}: play + slow speak the sentence (rates ${spoken.map((x) => x.rate.toFixed(2))})`, spoken.length === 2 && spoken[0].text === sentence1 && spoken[1].rate < spoken[0].rate);
  // 자막 보기 on/off
  await b.click('#sessionSubs');
  s = await state(b);
  r.check(`${tag}: 자막 보기 reveals sentence, count hint mentions no missed marks`, s.body.includes(sentence1.split(' ')[0]) && /놓친 단어를 표시하지 않아요/.test(s.body));
  await b.click('#sessionSubs');
  s = await state(b);
  r.check(`${tag}: 자막 숨기기 hides sentence again`, !s.body.includes(sentence1));
  // type a partial answer (reset subsUsed first by reloading the sentence state)
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  const typed = 'The European Parliament want find better options';
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = ${JSON.stringify(typed)}; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 확인 step shows sentence + korean`, s.now === '확인' && s.body.includes(sentence1) && s.body.includes(korean1) && s.next === '소리 익히기 →', JSON.stringify(s).slice(0, 300));
  const expected = await b.ev(`gradeDictationText(lessons()[0].sentence, ${JSON.stringify(typed)}).wrongWords`);
  const marked = await b.ev("[...document.querySelectorAll('#sessionSentence .ls-miss')].map(e => e.textContent.replace(/[^A-Za-z']/g, '').toLowerCase())");
  r.check(`${tag}: wavy words ${JSON.stringify(marked)} == gradeDictationText ${JSON.stringify(expected)}`, JSON.stringify(marked) === JSON.stringify(expected) && marked.length > 0);
  r.check(`${tag}: wavy underline is applied in CSS`, (await b.ev("getComputedStyle(document.querySelector('#sessionSentence .ls-miss')).textDecorationLine + ' ' + getComputedStyle(document.querySelector('#sessionSentence .ls-miss')).textDecorationStyle")).includes('wavy'));
  r.check(`${tag}: status line count`, s.body.includes(`물결 밑줄 ${marked.length}개가 놓친 단어예요.`));
  const phrase = await b.ev("lessons()[0].phrase");
  r.check(`${tag}: chunk card shows phrase + meaning; highlight matches phrase when present`, await b.ev(`(() => { const m = document.querySelector('#sessionSentence mark'); const c = document.querySelector('.ls-chunk-card'); const okCard = c.innerText.includes(${JSON.stringify(phrase)}) && c.innerText.includes(lessons()[0].meaning); return okCard && (m ? m.textContent.replace(/\s+/g,' ').trim().toLowerCase() === ${JSON.stringify(phrase.toLowerCase())} : true); })()`));
  r.check(`${tag}: chunk card has an example`, await b.ev("!!document.querySelector('.ls-chunk-card .ls-ex')"));
  r.check(`${tag}: word tap opens dictionary dialog`, await (async () => { await b.click('#sessionSentence .word-token'); await sleep(400); const open = await b.ev("document.querySelector('#dictionaryDialog')?.open === true"); await b.ev("document.querySelector('#dictionaryDialog')?.open && document.querySelector('#dictionaryDialog').close(); true"); return open; })());
  const act0 = await activityTotal(b);
  await b.click('#sessionNext');
  s = await state(b);
  const words1 = sentence1.replace(/[.,!?]/g, '').split(/\s+/);
  const softSet = ['a','an','the','to','of','for','and','or','is','are','was','were','it','this','that','on','in'];
  const strongCount = words1.filter((w) => !softSet.includes(w.toLowerCase())).length;
  const notation = await b.ev("document.querySelector('#sessionNotation').textContent");
  r.check(`${tag}: 소리 step: notation ${notation}, sound explanation, next label`, s.now === '소리' && notation === await b.ev("soundNotation(lessons()[0].phrase)") && notation.includes('‿') && s.body.includes(await b.ev("lessons()[0].sound")) && s.next === '따라 말하기 →');
  r.check(`${tag}: 소리 step: rhythm bar ${strongCount} strong / ${words1.length} words, weak lowercase + strong bold uppercase`, await b.ev(`(() => { const i = [...document.querySelectorAll('#sessionBeats i')]; const bolds = [...document.querySelectorAll('#sessionRhythmWords b')].map(e => e.textContent); return i.length === ${words1.length} && i.filter(e => e.classList.contains('s')).length === ${strongCount} && bolds.length === ${strongCount} && bolds.every(t => t === t.toUpperCase()) && document.querySelector('#sessionRhythmWords').textContent.includes('to'); })()`));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('[data-act=chunk]'); await b.click('[data-act=slow-sentence]');
  const sp3 = await b.ev('window.__spoken');
  r.check(`${tag}: 덩어리만 듣기 (phrase) and 문장 느리게 speak (${sp3.map((x) => x.rate.toFixed(2))})`, sp3.length === 2 && sp3[0].text === phrase && sp3[1].text === sentence1 && sp3[1].rate < 0.62);
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 말하기 step shows sentence, primary disabled until self-check`, s.now === '말하기' && s.body.includes(sentence1) && await b.ev("document.querySelector('#sessionNext').disabled") === true && s.next === '다음 문장 →');
  await b.click('#sessionRecBtn'); await sleep(600);
  const recMsg = await b.ev("({ text: document.querySelector('#sessionRecStatus').textContent, role: document.querySelector('#sessionRecStatus').getAttribute('role') })");
  r.check(`${tag}: no microphone -> inline message (${recMsg.text.slice(0, 24)}...), still can continue`, /스스로 골라 주세요/.test(recMsg.text) && recMsg.role === 'status' && await b.ev("document.querySelector('#sessionNext').disabled") === true);
  await b.click('[data-self=again]');
  r.check(`${tag}: 다시 해 볼래요 pressed -> label 이 문장 다시, primary enabled`, await b.ev("document.querySelector('[data-self=again]').getAttribute('aria-pressed')") === 'true' && await b.ev("document.querySelector('[data-self=same]').getAttribute('aria-pressed')") === 'false' && (await state(b)).next === '이 문장 다시 →' && await b.ev("document.querySelector('#sessionNext').disabled") === false);
  const actAgain = await activityTotal(b);
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 다시 해 볼래요 -> back to 듣기, same sentence, not completed`, s.now === '듣기' && /문장 1 \/ 5/.test(s.progress) && await b.ev("learningSession.done.length") === 0 && (await activityTotal(b)) === actAgain && await b.ev("document.querySelector('#sessionTyped').value") === '');
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = ${JSON.stringify(typed)}; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  for (let k = 0; k < 3; k++) await b.click('#sessionNext');
  await b.click('[data-self=diff]');
  r.check(`${tag}: 조금 달라요 pressed, label 다음 문장`, await b.ev("document.querySelector('[data-self=diff]').getAttribute('aria-pressed')") === 'true' && (await state(b)).next === '다음 문장 →');
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: sentence 2 step 1, activity +10`, /문장 2 \/ 5/.test(s.progress) && s.now === '듣기' && (await activityTotal(b)) === act0 + 10);
  // partial typing on sentence 2 then reload
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = 'they looking'; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const st = await stored(b);
  r.check(`${tag}: stored under echoSession:guest keyed by lesson id`, st && st.key === 'echoSession:guest' && Object.keys(st.data).some((k) => k === 'news|bundled|L1') && Object.values(st.data)[0].idx === 1 && Object.values(st.data)[0].typed === 'they looking' && Object.values(st.data)[0].done.length === 1, JSON.stringify(st));
  await b.open(); await b.ev(STUB);
  s = await state(b);
  r.check(`${tag}: reload resumes at sentence 2 with typed text`, /문장 2 \/ 5/.test(s.progress) && await b.ev("document.querySelector('#sessionTyped').value") === 'they looking');
  await b.click('#sessionNext');
  const mark2 = await b.ev("(() => { const m = document.querySelector('#sessionSentence mark'); return m ? m.textContent.trim().toLowerCase() : null; })()");
  const phrase2 = await b.ev("lessons()[1].phrase.toLowerCase()");
  const miss2 = await b.ev("[...document.querySelectorAll('#sessionSentence .ls-miss')].map(e => e.textContent.replace(/[^A-Za-z']/g, '').toLowerCase())");
  const exp2 = await b.ev("gradeDictationText(lessons()[1].sentence, 'they looking').wrongWords");
  r.check(`${tag}: sentence 2 chunk highlighted (${mark2}) and misses ${JSON.stringify(miss2)} match`, mark2 === phrase2 && JSON.stringify(miss2) === JSON.stringify(exp2));
  // finish the rest
  for (let k = 0; k < 2; k++) await b.click('#sessionNext');
  await b.click('[data-self=same]'); await b.click('#sessionNext');
  for (let i = 0; i < 3; i++) await finishSentence(b);
  s = await state(b);
  r.check(`${tag}: all sentences done -> 레슨 완료`, /레슨 완료/.test(s.body) && s.next === '같은 레슨 다시' && s.step === 'done', JSON.stringify(s).slice(0, 200));
  const act1 = await activityTotal(b);
  r.check(`${tag}: activity recorded once per sentence (total ${act1})`, act1 === 50);
  r.check(`${tag}: streak >= 1`, (await b.ev("calculateStudyStreak(loadStudyActivity())")) >= 1);
  const missedExpected = await b.ev(`[...new Set([...sessionMissedFlags(lessons()[0].sentence, ${JSON.stringify(typed)}), ...sessionMissedFlags(lessons()[1].sentence, 'they looking')].filter((x) => x.missed).map((x) => x.token))]`);
  const sum = await b.ev("({ done: document.querySelector('#sumDone').textContent, missed: document.querySelector('#sumMissed').textContent, chunks: document.querySelector('#sumChunks').textContent, title: document.querySelector('#sessionTitle').textContent, chips: [...document.querySelectorAll('.ls-chip-list span')].map(e => e.textContent), note: document.querySelector('#sessionReviewNote')?.textContent, more: [...document.querySelectorAll('[data-more]')].map(e => e.dataset.more) })");
  r.check(`${tag}: summary counts (${sum.done}, missed ${sum.missed}, chunks ${sum.chunks}) match`, sum.done === '5 / 5' && Number(sum.missed) === missedExpected.length && missedExpected.length > 0 && sum.chunks === '1' && sum.chips.includes(phrase) && missedExpected.every((w) => sum.chips.includes(w)) && sum.title.length > 2 && sum.note === `${missedExpected.length + 1}개가 내일 복습에 들어갔어요.`, JSON.stringify(sum));
  r.check(`${tag}: 더 해 보기 items for news (${sum.more})`, JSON.stringify(sum.more) === JSON.stringify(['audio', 'levels', 'shadow', 'dictation']));
  r.check(`${tag}: route card reflects the finished session (100%, all done)`, (await text(b, '#routePercent')) === '100%' && await b.ev("document.querySelectorAll('.route-list li.done').length") === 4 && (await text(b, '#completedCount')) === '4');
  const rev = await b.ev("({ key: Object.keys(localStorage).filter((k) => k.startsWith('echoReview:')), tomorrow: tomorrowKey(), today: todayKey(), items: loadReviewItems() })");
  r.check(`${tag}: review stored in echoReview:guest, due tomorrow (${rev.items.length} items)`, JSON.stringify(rev.key) === '["echoReview:guest"]' && rev.items.length === missedExpected.length + 1 && rev.items.every((i) => i.due === rev.tomorrow && i.added === rev.today && i.interval === 1 && i.count === 1 && i.lessonId === 'news|bundled|L1') && rev.items.filter((i) => i.kind === 'chunk').length === 1 && rev.items.find((i) => i.kind === 'chunk').text === phrase && rev.tomorrow > rev.today, JSON.stringify(rev).slice(0, 300));
  await b.click('[data-more=levels]'); await sleep(300);
  let ps = await practiceState(b);
  r.check(`${tag}: 더 해 보기 -> 레벨 비교 opens as the only visible tool, session hidden (${JSON.stringify(ps)})`, ps.tools && !ps.session && !ps.below && JSON.stringify(ps.active) === '["compareView"]' && JSON.stringify(ps.vis) === '["compareView"]' && JSON.stringify(ps.pressed) === '["compare"]');
  await b.click('[data-tool=shadow]'); await sleep(200);
  ps = await practiceState(b);
  r.check(`${tag}: tool switch -> 연속 쉐도잉 only`, JSON.stringify(ps.vis) === '["shadowView"]' && JSON.stringify(ps.pressed) === '["shadow"]' && await b.ev("Number(document.querySelector('#shadowTotal').textContent) === lessons().length"));
  await b.click('#practiceBack'); await sleep(300);
  ps = await practiceState(b);
  r.check(`${tag}: 세션으로 돌아가기 restores session and summary`, !ps.tools && ps.session && ps.below && (await state(b)).step === 'done');
  await b.click('[data-more=dictation]'); await sleep(300);
  ps = await practiceState(b);
  const dict = await b.ev("({ total: Number(document.querySelector('#dictationTotal').textContent), n: lessons().length, key: dictationState.key, id: sessionLessonId(), level: document.querySelector('#dictationLevelLabel').textContent })");
  r.check(`${tag}: 이 레슨 받아쓰기 opens dictation for the current lesson (${JSON.stringify(dict)})`, JSON.stringify(ps.vis) === '["dictationView"]' && dict.total === dict.n && /Level 1/.test(dict.level));
  await b.click('#practiceBack'); await sleep(200);
  await b.click('[data-more=shadow]'); await sleep(300);
  ps = await practiceState(b);
  r.check(`${tag}: 더 해 보기 -> 연속 쉐도잉 opens`, JSON.stringify(ps.vis) === '["shadowView"]');
  await b.click('#practiceBack'); await sleep(200);
  await b.click('[data-more=audio]'); await sleep(200);
  await b.ev("window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }); true");
  await b.click('#sessionSecondary'); await sleep(900);
  r.check(`${tag}: 다른 레슨 고르기 scrolls to lesson selection`, await b.ev("(() => { const t = document.querySelector('.hero-grid').getBoundingClientRect().top; return t >= -4 && t < 450; })()"));
  await b.open(); await b.ev(STUB);
  s = await state(b);
  r.check(`${tag}: reload keeps 레슨 완료 summary`, s.step === 'done' && await b.ev("document.querySelector('#sumMissed').textContent") === String(missedExpected.length));
  // layout checks
  const lay = await b.ev(`(() => { const d = document.documentElement; return { overflowX: d.scrollWidth - d.clientWidth, minFont: Math.min(...[...document.querySelectorAll('#learningSession *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))) }; })()`);
  r.check(`${tag}: no horizontal overflow, min font >= 11 (${lay.minFont})`, lay.overflowX <= 0 && lay.minFont >= 11, JSON.stringify(lay));
  // restart
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 같은 레슨 다시 resets to sentence 1 (session lists cleared, review kept)`, /문장 1 \/ 5/.test(s.progress) && s.step === '0' && await b.ev("learningSession.done.length === 0 && learningSession.missedWords.length === 0 && learningSession.diffChunks.length === 0") && await b.ev("loadReviewItems().length") === missedExpected.length + 1);
  if (width <= 760) {
    await b.ev("window.scrollTo({ top: 0, behavior: 'instant' }); true");
    const geo = await b.ev(`(() => { const f = document.querySelector('.ls-foot'); const fr = f.getBoundingClientRect(); return { pos: getComputedStyle(f).position, bottom: getComputedStyle(f).bottom, footBottom: Math.round(fr.bottom), vh: innerHeight, bodyPad: getComputedStyle(document.querySelector('.ls-body')).paddingBottom }; })()`);
    r.check(`${tag}: sticky foot pinned to viewport bottom while session top is in view (${JSON.stringify(geo)})`, geo.pos === 'sticky' && geo.bottom === '0px' && geo.footBottom <= geo.vh && geo.footBottom >= geo.vh - 2);
    const cover = await b.ev(`(() => { const sr = document.querySelector('#learningSession').getBoundingClientRect(); window.scrollTo({ top: sr.bottom + scrollY - innerHeight, behavior: 'instant' }); const body = document.querySelector('.ls-body').getBoundingClientRect(); const foot = document.querySelector('.ls-foot').getBoundingClientRect(); return { bodyBottom: Math.round(body.bottom), footTop: Math.round(foot.top) }; })()`);
    r.check(`${tag}: body content does not sit under the foot at the end (${JSON.stringify(cover)})`, cover.bodyBottom <= cover.footTop + 1);
  }
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function dailyRun(width, touch) {
  const tag = `daily@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  await b.click('#globalModeTabs [data-mode=daily]');
  await sleep(1500);
  await b.ev(STUB);
  let s = await state(b);
  const vis = await b.ev("({ session: !!document.querySelector('#learningSession').offsetParent, daily: !document.querySelector('#dailyConversationPage').hidden, hero: document.querySelector('.hero-grid').hidden, top: document.querySelector('#learningSession').getBoundingClientRect().top + scrollY })");
  r.check(`${tag}: session visible in daily mode, hero hidden, near top (${Math.round(vis.top)})`, vis.session && vis.daily && vis.hero && vis.top < 500, JSON.stringify(vis));
  const lessonTitle = await b.ev("levels[currentLevel].title");
  r.check(`${tag}: session follows daily pack (${s.title})`, s.title === lessonTitle && /문장 1 \/ 4/.test(s.progress) || /문장 1 \/ \d+/.test(s.progress) && s.title === lessonTitle, JSON.stringify(s).slice(0, 200));
  const total = await b.ev("lessons().length");
  const sentence1 = await b.ev("lessons()[0].sentence");
  // subs path: no missed marks even if typed
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = 'completely wrong words here'; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await b.click('#sessionSubs');
  await b.click('#sessionNext'); await sleep(100);
  s = await state(b);
  r.check(`${tag}: 자막 보기 used -> no wavy marks, no missed status`, s.now === '확인' && (await b.ev("document.querySelectorAll('#sessionSentence .ls-miss').length")) === 0 && !/물결 밑줄/.test(s.body));
  // typed path in daily
  await b.click('#sessionNext'); await b.click('#sessionNext');
  await b.click('[data-self=same]'); await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: next sentence 2`, new RegExp(`문장 2 / ${total}`).test(s.progress));
  // finish the daily lesson -> summary without audio/shadow items; restart; back to sentence 2
  for (let i = 1; i < total; i++) await finishSentence(b);
  const dsum = await b.ev("({ done: document.querySelector('#sumDone').textContent, more: [...document.querySelectorAll('[data-more]')].map(e => e.dataset.more) })");
  r.check(`${tag}: daily summary (${dsum.done}) offers levels/shadow/dictation, no audio`, dsum.done === `${total} / ${total}` && JSON.stringify(dsum.more) === '["levels","shadow","dictation"]');
  await b.click('[data-more=shadow]'); await sleep(300);
  let dps = await practiceState(b);
  r.check(`${tag}: daily 연속 쉐도잉 opens (only shadow visible, hero hidden, daily source shown)`, dps.tools && !dps.session && JSON.stringify(dps.vis) === '["shadowView"]' && await b.ev("document.querySelector('.hero-grid').hidden && /OPEN SOURCE/.test(document.querySelector('#generatedLevel').textContent) && !document.querySelector('#dailySourcePanel').hidden"));
  await b.ev("window.__spoken.length = 0; true");
  await b.click('#shadowMainAction'); await sleep(500);
  r.check(`${tag}: daily 연속 쉐도잉 starts and speaks (${await text(b, '#shadowPhase')})`, (await b.ev('window.__spoken.length')) >= 1 && (await text(b, '#shadowPhase')) !== '준비');
  await b.click('[data-tool=dictation]'); await sleep(200);
  r.check(`${tag}: daily 받아쓰기 via tool switch uses the daily lesson`, await b.ev("Number(document.querySelector('#dictationTotal').textContent) === lessons().length && lessons().some((l) => l.sentence === currentDictationLesson().sentence)"));
  await b.click('[data-tool=compare]'); await sleep(200);
  r.check(`${tag}: daily 레벨 비교 works with daily data (swap note hidden)`, await b.ev("document.querySelectorAll('.level-grid article p').length === 3 && [...document.querySelectorAll('.level-grid article p')].every((p) => p.textContent.length > 8) && document.querySelector('#swapNote').hidden"));
  await b.click('#globalModeTabs [data-mode=news]'); await sleep(1200);
  dps = await practiceState(b);
  r.check(`${tag}: switching mode closes the tools and shows the session`, !dps.tools && dps.session && dps.below);
  await b.click('#globalModeTabs [data-mode=daily]'); await sleep(1200);
  await b.ev(STUB);
  r.check(`${tag}: daily page has no learning studio, keeps selection + license`, await b.ev(`${JSON.stringify(REMOVED)}.filter((sel) => document.querySelector(sel)).length`) === 0 && await b.ev("!!document.querySelector('#dailyPackGrid button') && !!document.querySelector('#dailyLevelPicker button') && !!document.querySelector('#dailyLicenseName') && !!document.querySelector('#dailyDateList')"));
  await b.click('#sessionNext'); await finishSentence(b);
  s = await state(b);
  r.check(`${tag}: 같은 레슨 다시 then one sentence -> sentence 2`, new RegExp(`문장 2 / ${total}`).test(s.progress));
  // change level -> new lesson id, session restarts at 1
  const idBefore = await b.ev("learningSession.id");
  await b.click('#dailyLevelPicker [data-level="2"]'); await sleep(300);
  s = await state(b);
  const idAfter = await b.ev("learningSession.id");
  r.check(`${tag}: level change -> different lesson id, sentence 1 (${idBefore} -> ${idAfter})`, idBefore !== idAfter && /문장 1 \//.test(s.progress) && /L2/.test(idAfter));
  await b.click('#dailyLevelPicker [data-level="1"]'); await sleep(300);
  s = await state(b);
  r.check(`${tag}: back to level 1 resumes at sentence 2`, /문장 2 \//.test(s.progress), s.progress);
  // pack change
  await b.click('#dailyCategoryTabs [data-category=verbs]'); await sleep(300);
  const id3 = await b.ev("learningSession.id");
  r.check(`${tag}: pack change -> new lesson id (${id3})`, id3 !== idBefore && /^daily\|coreverbs\|\d{4}-\d{2}-\d{2}\|L1$/.test(id3));
  // switch to news and back
  await b.click('#globalModeTabs [data-mode=news]'); await sleep(1500);
  const idNews = await b.ev("learningSession.id");
  const visNews = await b.ev("({ session: !!document.querySelector('#learningSession').offsetParent, hero: !document.querySelector('.hero-grid').hidden })");
  r.check(`${tag}: switching to news shows hero + session with news id (${idNews})`, /^news\|/.test(idNews) && visNews.session && visNews.hero);
  // 이어서 학습 button scrolls to session
  await b.ev("window.scrollTo(0, document.body.scrollHeight); true");
  await sleep(200);
  await b.click('#continueLearning'); await sleep(900);
  const y = await b.ev("Math.round(document.querySelector('#learningSession').getBoundingClientRect().top)");
  const clr = await tabsClear(b);
  r.check(`${tag}: session header fully visible below sticky tabs (${JSON.stringify(clr)})`, clr.top >= clr.limit - 1);
  r.check(`${tag}: 이어서 학습 scrolls session into view (top=${y})`, y >= -4 && y < 200 && await b.ev("document.activeElement?.id") === 'sessionNext');
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function micRun(width, touch) {
  const tag = `mic@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch, fakeMic: true });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  for (let k = 0; k < 3; k++) await b.click('#sessionNext');
  await b.click('#sessionRecBtn'); await sleep(900);
  r.check(`${tag}: recording starts (button 녹음 끝내기)`, (await b.ev("document.querySelector('#sessionRecBtn').textContent")).includes('녹음 끝내기') && await b.ev("document.querySelector('#sessionRecBtn').classList.contains('recording')"));
  await sleep(600);
  await b.click('#sessionRecBtn'); await sleep(1800);
  const done = await b.ev("({ btn: document.querySelector('#sessionRecBtn').textContent, play: !!document.querySelector('[data-act=mine]'), orig: [...document.querySelectorAll('.ls-chips button')].map(e => e.textContent).join(','), info: !!document.querySelector('#sessionRecog, #sessionRecNote'), url: sessionRec.url.startsWith('blob:'), nextDisabled: document.querySelector('#sessionNext').disabled })");
  r.check(`${tag}: after recording 원문/내 목소리 buttons + recognition info or note (${JSON.stringify(done)})`, done.btn.includes('다시 녹음') && done.play && done.orig.includes('원문') && done.info && done.url && done.nextDisabled);
  await b.click('[data-act=mine]'); await sleep(300);
  await b.click('[data-self=same]');
  r.check(`${tag}: self-check after recording enables 다음 문장`, await b.ev("document.querySelector('#sessionNext').disabled") === false);
  await b.click('#sessionNext');
  r.check(`${tag}: next sentence resets recording state`, await b.ev("sessionRec.state === 'idle' && sessionRec.url === ''") && /문장 2/.test((await state(b)).progress));
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function narrowRun() {
  const b = await launch({ width: 390, height: 900, touch: false });
  await b.open();
  await b.ev("window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }); true"); await sleep(200);
  await b.click('#continueLearning'); await sleep(900);
  const clr = await tabsClear(b);
  r.check(`narrow@390 non-touch: session header fully visible (${JSON.stringify(clr)})`, clr.top >= clr.limit - 1);
  await b.close();
}

await newsRun(1280, false);
await newsRun(390, true);
await dailyRun(1280, false);
await dailyRun(390, true);
await micRun(1280, false);
await micRun(390, true);
await narrowRun();
const ok = r.summary();
process.exit(ok ? 0 : 1);
