// R1a session flow check. Usage: node session-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('session-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const state = (b) => b.ev("(() => ({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent, step: document.querySelector('#sessionBody').dataset.step, now: document.querySelector('#sessionSteps li.now span')?.textContent, next: document.querySelector('#sessionNext').textContent, body: document.querySelector('#sessionBody').innerText }))()");
const stored = (b) => b.ev("(() => { const k = Object.keys(localStorage).filter(k => k.startsWith('echoSession:')); return k.length ? { key: k[0], data: JSON.parse(localStorage.getItem(k[0])) } : null; })()");
async function finishSentence(b, self = 'same') { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click(`[data-self=${self}]`); await b.click('#sessionNext'); }
const key = async (b, k) => { const code = { Escape: 27 }[k]; await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code }); await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code }); await sleep(250); };
async function switchMode(b, mode) { await b.click(`[data-home-mode="${mode}"]`); await sleep(200); await b.click('#homePick'); await sleep(1700); await b.ev(STUB); await b.click('#closeLessonSheet'); await sleep(250); }
const homeInfo = (b) => b.ev("({ home: !document.querySelector('#homeView').hidden && !!document.querySelector('#homeView').offsetParent, session: !document.querySelector('#learningSession').hidden, tools: !document.querySelector('#practiceTools').hidden, kicker: document.querySelector('#todayKicker').textContent, title: document.querySelector('#todayTitle').textContent, meta: document.querySelector('#todayMeta').textContent, btn: document.querySelector('#homeStart').textContent, id: learningSession.id })");
const REMOVED = ['#sentencesView', '#soundView', '.view-switch', '#recordButton', '#recordedAudio', '#aiFeedback', '#speakButton', '#nextSentence', '#speedButton', '#bookmarkButton', '#dailyShadowPlayer', '#dailyPlaySentence', '#dailySlowListen', '#dailyShadowSentence', '#dailyNextSentence', '#dailyPrevSentence', '#dailySentenceText', '.daily-coach-grid', '#learningCoach', '#soundAutoButton', '#dailySoundHint', '#dailyDifficulty', '#dailyPhraseFocus', '.hero-grid', '.source-card', '.route-card', '.momentum-card', '#globalModeTabs', '#ttsVoicePanel', '#contentModeSwitcher', '#mobileLessonOptionsToggle', '#continueLearning', '#vocabReviewButton', '#routePercent', '#completedCount', '#topProgress', '#dailyConversationPage', '#dailyLevelPicker', '#sourceTitle', '#levelDuration', '#weeklyXp', '.daily-progress', '#completeLessonButton'];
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
  const h0 = await homeInfo(b);
  r.check(`${tag}: app opens on home (session + tools hidden) with today's lesson card (${h0.kicker} / ${h0.title} / ${h0.btn})`, h0.home && !h0.session && !h0.tools && /뉴스 원문 · Level 1/.test(h0.kicker) && h0.title.length > 2 && /^5문장 · 약 8분/.test(h0.meta) && h0.btn === '레슨 시작', JSON.stringify(h0));
  r.check(`${tag}: home streak panel (0 days, 7 circles, today marked), review card hidden, 단어장 hidden`, (await text(b, '#streakSummary')) === '이번 주 0/5일' && await b.ev("document.querySelectorAll('.wk-day').length") === 7 && await b.ev("document.querySelectorAll('.wk-day.today').length") === 1 && await b.ev("document.querySelector('#reviewPanel').hidden && document.querySelector('#homeVocab').hidden"));
  r.check(`${tag}: home top bar has ⚙ and the profile button`, await b.ev("!!document.querySelector('#homeSettings')?.offsetParent && !!document.querySelector('#authButton')?.offsetParent"));
  r.check(`${tag}: home streak is ${width >= 761 && !touch ? 'merged into the top card' : 'in the 내 기록 tab (summary buttons on 학습)'}`, await b.ev(`(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(); const streak = box('#streakPanel'), lessons = box('.home-lessons'); return ${width >= 761 && !touch} ? streak.bottom <= lessons.top : streak.height === 0 && document.querySelector('.home-quick').getBoundingClientRect().height > 0; })()`));
  await b.click('#homeStart'); await sleep(250);
  const h1 = await homeInfo(b);
  r.check(`${tag}: 레슨 시작 -> session view (home hidden)`, !h1.home && h1.session && await b.ev("document.activeElement?.id") === 'sessionStageTitle');
  const sessionTop = await b.ev("document.querySelector('#learningSession').getBoundingClientRect().top + scrollY");
  r.check(`${tag}: session sits at the top of the page (y=${Math.round(sessionTop)})`, sessionTop < 200, String(sessionTop));
  r.check(`${tag}: removed learning UI is gone (${REMOVED.length} selectors)`, await b.ev(`${JSON.stringify(REMOVED)}.filter((sel) => document.querySelector(sel)).length`) === 0);
  r.check(`${tag}: practice tools hidden by default, session + tools link visible`, await b.ev("document.querySelector('#practiceTools').hidden && !document.querySelector('#sessionBelow').hidden"));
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
  await b.click('#homeStart');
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
  r.check(`${tag}: chunk card shows phrase + meaning; highlight matches phrase when present`, await b.ev(`(() => { const m = document.querySelector('#sessionSentence mark'); const c = document.querySelector('.ls-chunk-card'); const okCard = c.innerText.includes(${JSON.stringify(phrase)}) && c.innerText.includes(lessons()[0].meaning); return okCard && (m ? m.textContent.replace(/\\s+/g,' ').trim().toLowerCase() === ${JSON.stringify(phrase.toLowerCase())} : true); })()`));
  r.check(`${tag}: chunk card has an example`, await b.ev("!!document.querySelector('.ls-chunk-card .ls-ex')"));
  r.check(`${tag}: word tap opens dictionary dialog`, await (async () => { await b.click('#sessionSentence .word-token'); await sleep(400); const open = await b.ev("document.querySelector('#dictionaryDialog')?.open === true"); await b.ev("document.querySelector('#dictionaryDialog')?.open && document.querySelector('#dictionaryDialog').close(); true"); return open; })());
  const act0 = await activityTotal(b);
  await b.click('#sessionNext');
  s = await state(b);
  const words1 = sentence1.replace(/[.,!?]/g, '').split(/\s+/);
  const softSet = ['a','an','the','to','of','for','and','or','is','are','was','were','it','this','that','on','in'];
  const strongCount = words1.filter((w) => !softSet.includes(w.toLowerCase())).length;
  const notation = await b.ev("document.querySelector('#sessionNotation').textContent");
  r.check(`${tag}: 소리 step: notation ${notation}, sound explanation, next label`, s.now === '소리' && notation === await b.ev("soundGroups(lessons()[0].sentence, lessons()[0].phrase).map((g) => soundNotation(g.words)).join(' / ')") && notation.includes(await b.ev("soundNotation(lessons()[0].phrase)")) && notation.includes('‿') && s.body.includes(await b.ev("lessons()[0].sound")) && s.next === '따라 말하기 →');
  r.check(`${tag}: 소리 step: rhythm bar ${strongCount} strong / ${words1.length} words, weak lowercase + strong bold uppercase`, await b.ev(`(() => { const i = [...document.querySelectorAll('#sessionRhythm .ls-beats i')]; const bolds = [...document.querySelectorAll('#sessionRhythm .ls-group-words b')].map(e => e.textContent); return i.length === ${words1.length} && i.filter(e => e.classList.contains('s')).length === ${strongCount} && bolds.length === ${strongCount} && bolds.every(t => t === t.toUpperCase()) && document.querySelector('#sessionRhythm').textContent.toLowerCase().includes('to') && document.querySelectorAll('#sessionRhythm .ls-group.key').length === 1; })()`));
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
  await b.click('#sessionHome'); await sleep(200);
  let hh = await homeInfo(b);
  r.check(`${tag}: ← 홈 returns to home, button 이어서 하기 · 2번째 문장 (${hh.btn})`, hh.home && !hh.session && hh.btn === '이어서 하기 · 2번째 문장' && await b.ev("document.activeElement?.id") === 'homeStart');
  await b.click('#homeStart'); await sleep(200);
  s = await state(b);
  r.check(`${tag}: 이어서 하기 resumes at sentence 2 with typed text`, /문장 2 \/ 5/.test(s.progress) && await b.ev("document.querySelector('#sessionTyped').value") === 'they looking');
  await b.open(); await b.ev(STUB);
  hh = await homeInfo(b);
  r.check(`${tag}: reload shows home with 이어서 하기 · 2번째 문장`, hh.home && hh.btn === '이어서 하기 · 2번째 문장');
  await b.click('#homeStart'); await sleep(200);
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
  // 짧은 기능어(a, in, the …)는 복습에 저장하지 않는다(2026-12-02).
  const reviewExpected = await b.ev(`${JSON.stringify(missedExpected)}.filter((w) => !isReviewSkipWord(w)).length`);
  const sum = await b.ev("({ done: document.querySelector('#sumDone').textContent, missed: document.querySelector('#sumMissed').textContent, chunks: document.querySelector('#sumChunks').textContent, title: document.querySelector('#sessionTitle').textContent, chips: [...document.querySelectorAll('.ls-chip-list span')].map(e => e.textContent), note: document.querySelector('#sessionReviewNote')?.textContent, more: [...document.querySelectorAll('[data-more]')].map(e => e.dataset.more) })");
  r.check(`${tag}: summary counts (${sum.done}, missed ${sum.missed}, chunks ${sum.chunks}) match`, sum.done === '5 / 5' && Number(sum.missed) === missedExpected.length && missedExpected.length > 0 && sum.chunks === '1' && sum.chips.includes(phrase) && missedExpected.every((w) => sum.chips.includes(w)) && sum.title.length > 2 && sum.note === `${missedExpected.length + 1}개가 내일 복습에 들어갔어요.`, JSON.stringify(sum));
  r.check(`${tag}: 더 해 보기 items for news (${sum.more})`, JSON.stringify(sum.more) === JSON.stringify(['audio', 'levels', 'shadow', 'dictation']));
  const rev = await b.ev("({ key: Object.keys(localStorage).filter((k) => k.startsWith('echoReview:')), tomorrow: tomorrowKey(), today: todayKey(), items: loadReviewItems() })");
  r.check(`${tag}: review stored in echoReview:guest, due tomorrow (${rev.items.length} items)`, JSON.stringify(rev.key) === '["echoReview:guest"]' && rev.items.length === reviewExpected + 1 && rev.items.every((i) => i.due === rev.tomorrow && i.added === rev.today && i.interval === 1 && i.count === 1 && i.lessonId === 'news|bundled|L1') && rev.items.filter((i) => i.kind === 'chunk').length === 1 && rev.items.find((i) => i.kind === 'chunk').text === phrase && rev.tomorrow > rev.today, JSON.stringify(rev).slice(0, 300));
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
  await b.click('[data-more=audio]'); await sleep(300);
  ps = await practiceState(b);
  r.check(`${tag}: 더 해 보기 -> 기사 원음 tool (news with audio): only audio panel, player loads on open`, JSON.stringify(ps.vis) === '["audioView"]' && JSON.stringify(ps.pressed) === '["audio"]' && await b.ev("!!document.querySelector('#sourceAudio').getAttribute('src') && document.querySelector('#sourceAudio').getAttribute('src') === document.querySelector('#sourceAudio').dataset.src"));
  await b.click('#practiceBack'); await sleep(200);
  const lay = await b.ev(`(() => { const d = document.documentElement; return { overflowX: d.scrollWidth - d.clientWidth, minFont: Math.min(...[...document.querySelectorAll('#learningSession *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))) }; })()`);
  r.check(`${tag}: summary: no horizontal overflow, min font >= 11 (${lay.minFont})`, lay.overflowX <= 0 && lay.minFont >= 11, JSON.stringify(lay));
  await b.click('#sessionSecondary'); await sleep(300);
  r.check(`${tag}: 다른 레슨 고르기 (summary) opens the lesson sheet over the session`, await b.ev("document.querySelector('#lessonSheet').open && !document.querySelector('#learningSession').hidden && document.querySelector('#lessonSheet').contains(document.activeElement)"));
  await key(b, 'Escape');
  r.check(`${tag}: Esc closes the sheet and keeps the summary`, await b.ev("!document.querySelector('#lessonSheet').open") && (await state(b)).step === 'done');
  await b.click('#sessionHome'); await sleep(250);
  hh = await homeInfo(b);
  r.check(`${tag}: finished lesson -> home button 다시 하기`, hh.home && hh.btn === '다시 하기');
  r.check(`${tag}: home streak after one real session: 1일째, today circle done`, (await text(b, '#streakCount')) === '1일 연속' && (await text(b, '#streakSummary')) === '이번 주 1/5일' && /^[1-9]\d*개$/.test(await text(b, '#statSentences')) && (await text(b, '#statDays')) === '1일' && await b.ev("document.querySelectorAll('.wk-day.today.done').length") === 1);
  await b.open(); await b.ev(STUB);
  hh = await homeInfo(b);
  r.check(`${tag}: reload keeps finished state (home 다시 하기, ${await b.ev('learningSession.done.length')} done)`, hh.btn === '다시 하기' && await b.ev("learningSession.done.length") === 5 && await b.ev("document.querySelector('#sessionBody').dataset.step") === 'done');
  await b.click('#homeStart'); await sleep(250);
  s = await state(b);
  r.check(`${tag}: 다시 하기 resets to sentence 1 (session lists cleared, review kept)`, /문장 1 \/ 5/.test(s.progress) && s.step === '0' && await b.ev("learningSession.done.length === 0 && learningSession.missedWords.length === 0 && learningSession.diffChunks.length === 0") && await b.ev("loadReviewItems().length") === reviewExpected + 1);
  if (width <= 760) {
    await b.viewport(width, 640);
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
  await switchMode(b, 'daily');
  const dh = await homeInfo(b);
  r.check(`${tag}: daily lesson on home (${dh.kicker} / ${dh.title} / ${dh.meta})`, dh.home && !dh.session && /일상 회화 · Level 1/.test(dh.kicker) && /^4문장 · 약 6분/.test(dh.meta) && dh.btn === '레슨 시작' && /^daily\|/.test(dh.id), JSON.stringify(dh));
  r.check(`${tag}: daily mode: no removed learning studio / old selection page`, await b.ev(`${JSON.stringify(REMOVED)}.filter((sel) => document.querySelector(sel)).length`) === 0);
  await b.click('#homeStart'); await sleep(250);
  let s = await state(b);
  const vis = await b.ev("({ session: !!document.querySelector('#learningSession').offsetParent, home: !document.querySelector('#homeView').hidden, top: document.querySelector('#learningSession').getBoundingClientRect().top + scrollY })");
  r.check(`${tag}: session visible in daily mode at the top (${Math.round(vis.top)})`, vis.session && !vis.home && vis.top < 200, JSON.stringify(vis));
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
  r.check(`${tag}: daily 연속 쉐도잉 opens (only shadow visible, daily source shown)`, dps.tools && !dps.session && JSON.stringify(dps.vis) === '["shadowView"]' && await b.ev("/오늘의 .* · .*일 · Level 1/.test(document.querySelector('#generatedLevel').textContent) && !/[A-Za-z]{4,} [A-Za-z]{4,}/.test(document.querySelector('#generatedLevel').textContent.replace(/Level/, '')) && !document.querySelector('#dailySourcePanel').hidden"));
  await b.ev("window.__spoken.length = 0; true");
  await b.click('#shadowMainAction'); await sleep(500);
  r.check(`${tag}: daily 연속 쉐도잉 starts and speaks (${await text(b, '#shadowPhase')})`, (await b.ev('window.__spoken.length')) >= 1 && (await text(b, '#shadowPhase')) !== '준비');
  await b.click('[data-tool=dictation]'); await sleep(200);
  r.check(`${tag}: daily 받아쓰기 via tool switch uses the daily lesson`, await b.ev("Number(document.querySelector('#dictationTotal').textContent) === lessons().length && lessons().some((l) => l.sentence === currentDictationLesson().sentence)"));
  await b.click('[data-tool=compare]'); await sleep(200);
  r.check(`${tag}: daily 레벨 비교 works with daily data (swap note hidden)`, await b.ev("document.querySelectorAll('.level-grid article p').length === 3 && [...document.querySelectorAll('.level-grid article p')].every((p) => p.textContent.length > 8) && document.querySelector('#swapNote').hidden"));
  await b.click('#practiceBack'); await sleep(250);
  await b.click('#sessionHome'); await sleep(250);
  r.check(`${tag}: practice -> 세션으로 돌아가기 -> ← 홈 shows 다시 하기 (finished daily lesson)`, (await homeInfo(b)).btn === '다시 하기');
  await switchMode(b, 'news');
  dps = await homeInfo(b);
  r.check(`${tag}: switching to news from the sheet: home shows news lesson, no tool/session open (${dps.kicker})`, dps.home && !dps.session && !dps.tools && /뉴스 원문/.test(dps.kicker) && /^news\|/.test(dps.id));
  await switchMode(b, 'daily');
  r.check(`${tag}: back to daily: home keeps 다시 하기 for the finished pack`, (await homeInfo(b)).btn === '다시 하기');
  r.check(`${tag}: lesson sheet keeps daily selection + license (date previews, level, source)`, await b.ev("document.querySelectorAll('#dailyDayList .day-pack').length >= 21 && document.querySelectorAll('#dailyDayList .day-pack[aria-pressed=true]').length === 1 && !document.querySelector('#dailyCategoryTabs, #sheetModeSeg') && !!document.querySelector('.sheet-levels button') && document.querySelector('#dailyLicenseName').textContent.length > 2 && document.querySelector('#dailyLicenseLink').href.startsWith('http')"));
  await b.click('#homeStart'); await sleep(200); await finishSentence(b);
  s = await state(b);
  r.check(`${tag}: 다시 하기 then one sentence -> sentence 2`, new RegExp(`문장 2 / ${total}`).test(s.progress));
  // change level / pack through the lesson sheet: home updates, nothing starts
  const idBefore = await b.ev("learningSession.id");
  await b.click('#sessionHome'); await sleep(250);
  await b.click('#homePick'); await sleep(250);
  await b.click('.sheet-levels [data-level="2"]'); await sleep(400);
  await b.click('#closeLessonSheet'); await sleep(250);
  let lh = await homeInfo(b);
  const idAfter = await b.ev("learningSession.id");
  r.check(`${tag}: level change in sheet -> new lesson id, home shows Level 2 with 레슨 시작, session not started (${idBefore} -> ${idAfter})`, idBefore !== idAfter && /L2/.test(idAfter) && /Level 2/.test(lh.kicker) && lh.btn === '레슨 시작' && lh.home && !lh.session);
  await b.click('#homePick'); await sleep(250);
  await b.click('.sheet-levels [data-level="1"]'); await sleep(400);
  await b.click('#closeLessonSheet'); await sleep(250);
  lh = await homeInfo(b);
  r.check(`${tag}: back to Level 1 -> home resumes at 이어서 하기 · 2번째 문장 (${lh.btn})`, lh.btn === '이어서 하기 · 2번째 문장');
  await b.click('#homePick'); await sleep(250);
  await b.click('#dailyDayList .day-group:first-child [data-pack=coreverbs]'); await sleep(600);
  const id3 = await b.ev("learningSession.id");
  lh = await homeInfo(b);
  r.check(`${tag}: choosing today's 기본동사 preview -> verbs pack id (${id3}), sheet closes, home not started`, id3 !== idBefore && /^daily\|coreverbs\|\d{4}-\d{2}-\d{2}\|L1$/.test(id3) && await b.ev("!document.querySelector('#lessonSheet').open") && lh.home && !lh.session && /^기본동사 · \d+월 \d+일$|^오늘의 기본동사 · \d+월 \d+일$/.test(lh.title) && lh.btn === '레슨 시작');
  // 날짜별 미리보기: 어제 날짜의 일상 회화 카드를 고르면 그 날짜·주제가 적용되고 홈으로 돌아간다
  await b.click('#homePick'); await sleep(250);
  const dateBtn = await b.ev("document.querySelector('#dailyDayList .day-group:nth-child(2) [data-pack=routine]')?.dataset.date");
  const previewPhrase = await b.ev("document.querySelector('#dailyDayList .day-group:nth-child(2) [data-pack=routine] .day-pack-text span').textContent.split(' · ')[0]");
  await b.click('#dailyDayList .day-group:nth-child(2) [data-pack=routine]'); await sleep(900);
  r.check(`${tag}: picking yesterday's preview applies that date and pack, closes the sheet (${dateBtn}, ${previewPhrase})`, !(await b.ev("document.querySelector('#lessonSheet').open")) && await b.ev(`selectedLocalPack === 'routine' && localPacks.routine.dailyDate === ${JSON.stringify(dateBtn)} && lessons().some((l) => l.phrase === ${JSON.stringify(previewPhrase)})`));
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function homeRun(width, touch) {
  const tag = `home@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  // --- streak from real activity: finish one sentence in the session, come back home
  await b.click('#homeStart'); await sleep(200);
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = 'The European Parliament want find better options'; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await finishSentence(b, 'diff');
  await b.click('#sessionHome'); await sleep(250);
  r.check(`${tag}: streak panel after a completed sentence: 1일째 and today done`, (await text(b, '#streakCount')) === '1일 연속' && (await text(b, '#streakSummary')) === '이번 주 1/5일' && /^[1-9]\d*개$/.test(await text(b, '#statSentences')) && (await text(b, '#statDays')) === '1일' && await b.ev("document.querySelectorAll('.wk-day.today.done').length") === 1);
  r.check(`${tag}: nothing due today -> review card hidden (items are due tomorrow)`, await b.ev("document.querySelector('#reviewPanel').hidden"));
  // --- streak with seeded days
  const seeded = await b.ev(`(() => { const y = new Date(); y.setDate(y.getDate() - 1); const a = {}; a[localDateKey(y)] = 10; a[todayKey()] = 10; localStorage.setItem(studyActivityStorageKey(), JSON.stringify(a)); renderMotivation(); const week = weekDateKeys().filter((d) => a[d]).length; return { week, streak: calculateStudyStreak(a), text: document.querySelector('#streakSummary').textContent, count: document.querySelector('#streakCount').textContent, days: document.querySelector('#statDays').textContent, done: document.querySelectorAll('.wk-day.done').length }; })()`);
  r.check(`${tag}: streak panel reflects seeded activity (${seeded.text})`, seeded.streak === 2 && seeded.text === `이번 주 ${seeded.week}/5일` && seeded.count === '2일 연속' && seeded.days === '2일' && seeded.done === seeded.week);
  // --- review card with due items
  await b.ev(`(() => { const today = todayKey(); const past = '2000-01-01'; const mk = (text, due, kind = 'word') => ({ text, kind, sentence: 's', lessonId: 'x', added: past, due, interval: 1, count: 1 }); localStorage.setItem(reviewStorageKey(), JSON.stringify({ alpha: mk('alpha', past), beta: mk('beta', today), 'gamma delta': mk('gamma delta', today, 'chunk'), epsilon: mk('epsilon', past), zeta: mk('zeta', '2999-01-01') })); renderHome(); })()`);
  const rc = await b.ev("({ hidden: document.querySelector('#reviewPanel').hidden, count: document.querySelector('#reviewCount').textContent, rows: document.querySelectorAll('.review-row').length, more: document.querySelector('.review-more')?.textContent, buttons: [...document.querySelectorAll('.review-row button')].map((x) => x.textContent), start: document.querySelector('#reviewStart')?.textContent })");
  r.check(`${tag}: review card: 4 due items (future one excluded), 3 rows + 외 1개, 듣기 per row + 복습 시작 (${JSON.stringify(rc)})`, !rc.hidden && rc.count === '4' && rc.rows === 3 && rc.more === '외 1개' && rc.buttons.every((t) => t === '듣기') && rc.start === '복습 시작');
  const firstText = await b.ev("document.querySelector('.review-row b').textContent");
  await b.ev('window.__spoken.length = 0; true');
  await b.click('.review-row button');
  const sp = await b.ev('window.__spoken');
  r.check(`${tag}: review 듣기 speaks the item (${firstText})`, sp.length === 1 && sp[0].text === firstText);
  // --- vocabulary shortcut only with saved words
  r.check(`${tag}: 단어장 button hidden without saved words`, await b.ev("document.querySelector('#homeVocab').hidden"));
  await b.ev(`(() => { localStorage.setItem(vocabularyStorageKey(), JSON.stringify({ tampon: { word: 'tampon', meaning: 'x', savedDates: [todayKey()] } })); renderHome(); })()`);
  await b.click('#homeVocab'); await sleep(300);
  r.check(`${tag}: 단어장 opens the vocabulary section (홈 단어장 버튼 hidden while open, 닫기 in the header) and 닫기 closes it (button back)`, await b.ev("document.querySelector('#homeVocab').hidden && !document.querySelector('#vocabularySection').hidden && !!document.querySelector('#vocabularySection .vocabulary-head #closeVocabulary')") && await (async () => { await b.click('#closeVocabulary'); return b.ev("document.querySelector('#vocabularySection').hidden && !document.querySelector('#homeVocab').hidden"); })());
  // --- lesson sheet (news)
  await b.click('#homePick'); await sleep(300);
  const ls = await b.ev("({ open: document.querySelector('#lessonSheet').open, focusIn: document.querySelector('#lessonSheet').contains(document.activeElement), title: document.querySelector('#lessonSheetTitle').textContent, level: [...document.querySelectorAll('.sheet-levels [aria-pressed=true]')].map((x) => x.dataset.level), news: !document.querySelector('#sheetNews').hidden, daily: document.querySelector('#sheetDaily').hidden, items: document.querySelectorAll('#sheetArticleList .lesson-opt').length, sel: document.querySelectorAll('#sheetArticleList [aria-pressed=true]').length, cat: !!document.querySelector('#categorySelect')?.offsetParent && !document.querySelector('#categorySelect').disabled, refresh: !!document.querySelector('#refreshCatalog')?.offsetParent })");
  r.check(`${tag}: lesson sheet (news): modal, focus inside, 뉴스 고르기 + Level 1 pressed, article list with a selected item (${JSON.stringify(ls)})`, ls.open && ls.focusIn && ls.title === '뉴스 고르기' && JSON.stringify(ls.level) === '["1"]' && ls.news && ls.daily && ls.items >= 1 && ls.sel === 1 && ls.cat && !ls.refresh);
  const geoSheet = await b.ev(`(() => { const r = document.querySelector('#lessonSheet').getBoundingClientRect(); return { l: r.left, w: r.width, b: r.bottom, iw: document.documentElement.clientWidth, ih: innerHeight }; })()`);
  r.check(`${tag}: sheet geometry (${width <= 760 || touch ? 'bottom sheet, full width' : 'centered dialog'}) ${JSON.stringify(geoSheet)}`, width <= 760 || touch ? Math.abs(geoSheet.w - geoSheet.iw) < 2 && geoSheet.b > geoSheet.ih - 4 : geoSheet.l > 100 && geoSheet.w < 700);
  await key(b, 'Escape');
  r.check(`${tag}: Esc closes the sheet and focus returns to 다른 레슨 고르기`, await b.ev("!document.querySelector('#lessonSheet').open") && await b.ev("document.activeElement?.id") === 'homePick');
  await b.click('#homePick'); await sleep(250);
  await b.ev("document.querySelector('#lessonSheet').dispatchEvent(new MouseEvent('click', { bubbles: true })); true"); await sleep(200);
  r.check(`${tag}: backdrop click closes the sheet`, await b.ev("!document.querySelector('#lessonSheet').open"));
  await b.click('#homePick'); await sleep(250);
  await b.click('.sheet-levels [data-level="2"]'); await sleep(500);
  const l2 = await b.ev("({ id: learningSession.id, n: lessons().length, pressed: document.querySelector('.sheet-levels [data-level=\"2\"]').getAttribute('aria-pressed') })");
  r.check(`${tag}: Level 2 in the sheet switches the lesson (${l2.id}, ${l2.n} sentences)`, /L2$/.test(l2.id) && l2.n === 4 && l2.pressed === 'true');
  await b.click('#sheetArticleList .lesson-opt'); await sleep(500);
  let hh = await homeInfo(b);
  r.check(`${tag}: choosing the article closes the sheet, returns home with 4문장 and does not start (${hh.meta})`, await b.ev("!document.querySelector('#lessonSheet').open") && hh.home && !hh.session && /^4문장/.test(hh.meta) && /Level 2/.test(hh.kicker) && hh.btn === '레슨 시작');
  // --- mode change through the sheet
  await b.click('[data-home-mode="daily"]'); await sleep(200);
  await b.click('#homePick'); await sleep(1700); await b.ev(STUB);
  const dl = await b.ev("({ daily: !document.querySelector('#sheetDaily').hidden, news: document.querySelector('#sheetNews').hidden, packs: document.querySelectorAll('#dailyDayList .day-pack').length, groups: document.querySelectorAll('#dailyDayList .day-group').length, title: document.querySelector('#lessonSheetTitle').textContent, gone: !document.querySelector('#sheetModeSeg, #dailyCategoryTabs, #dailyDateList'), days: true })");
  r.check(`${tag}: home 일상 회화 tab opens 날짜별 일상 회화 with 7 date previews × 3 topics, no 뉴스 원문 switch or category tabs (${JSON.stringify(dl)})`, dl.daily && dl.news && dl.groups === 7 && dl.packs === 21 && dl.title === '날짜별 일상 회화' && dl.gone);
  await b.click('#dailyDayList .day-pack'); await sleep(600);
  hh = await homeInfo(b);
  r.check(`${tag}: daily pack pick -> home shows 일상 회화 lesson (${hh.kicker}), not started`, hh.home && !hh.session && /일상 회화 · Level 2/.test(hh.kicker) && hh.btn === '레슨 시작');
  await switchMode(b, 'news');
  hh = await homeInfo(b);
  r.check(`${tag}: back to 뉴스 원문 via the sheet`, /뉴스 원문/.test(hh.kicker));
  await b.click('#homePick'); await sleep(250);
  await b.click('.sheet-levels [data-level="1"]'); await sleep(500);
  await b.click('#closeLessonSheet'); await sleep(250);
  // --- settings sheet
  await b.click('#homeSettings'); await sleep(300);
  const st0 = await b.ev("({ open: document.querySelector('#settingsSheet').open, focusIn: document.querySelector('#settingsSheet').contains(document.activeElement), voice: !!document.querySelector('#ttsVoiceSelect'), preview: !!document.querySelector('#ttsPreviewButton'), note: document.querySelector('#ttsVoiceNote').textContent.includes('Kokoro Heart') && document.querySelector('#ttsVoiceName').textContent.includes('Kokoro Heart'), rates: document.querySelectorAll('#rateSeg button').length, fixed: document.querySelector('#rateFixed')?.textContent, sw: document.querySelector('#hideSubsSwitch').getAttribute('aria-checked'), role: document.querySelector('#hideSubsSwitch').getAttribute('role') })");
  r.check(`${tag}: settings sheet: voice select + 미리 듣기 + note, speed fixed at 1.0×, subtitle switch on (${JSON.stringify(st0)})`, st0.open && st0.focusIn && st0.voice && st0.preview && st0.note && st0.rates === 0 && /1\.0× \(고정\)/.test(st0.fixed || '') && st0.sw === 'true' && st0.role === 'switch');
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#ttsPreviewButton');
  await sleep(300);
  const p10 = (await b.ev('window.__spoken'))[0] || { rate: 1 };
  r.check(`${tag}: default speed is fixed at 1.0 and no stored speed remains`, await b.ev('speechRate') === 1 && (await b.ev("localStorage.getItem('echoSpeechRate')")) === null);
  const voiceOptions = await b.ev("document.querySelectorAll('#ttsVoiceSelect option').length");
  await b.ev(`(() => { const s = document.querySelector('#ttsVoiceSelect'); const o = [...s.options].find((x) => x.value !== 'auto'); if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } })()`);
  const storedVoice = await b.ev("localStorage.getItem('echoTtsVoice')");
  r.check(`${tag}: voice choice is stored (options ${voiceOptions}, echoTtsVoice=${storedVoice})`, voiceOptions === 1 ? storedVoice === null || storedVoice === 'auto' : storedVoice !== 'auto');
  await b.ev(`(() => { const s = document.querySelector('#ttsVoiceSelect'); s.value = 'auto'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await b.click('#hideSubsSwitch');
  r.check(`${tag}: subtitle switch off persists (echoHideSubs=false)`, (await b.ev("document.querySelector('#hideSubsSwitch').getAttribute('aria-checked')")) === 'false' && (await b.ev("localStorage.getItem('echoHideSubs')")) === 'false');
  await b.click('#closeSettingsSheet'); await sleep(200);
  // speed is used by the session play button
  await b.click('#homeStart'); await sleep(250);
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#sessionPlay');
  const sp1 = (await b.ev('window.__spoken'))[0];
  r.check(`${tag}: session play uses the saved speed (${sp1?.rate.toFixed(2)} ≈ ${p10?.rate.toFixed(2)})`, sp1 && Math.abs(sp1.rate - p10.rate) < 0.01);
  // subtitle default off -> 듣기 starts with the sentence visible; typed words still get marked, nothing counted as peeking
  const lesson0 = await b.ev("lessons()[0].sentence");
  r.check(`${tag}: with 자막 숨기기 off the 듣기 step shows the sentence (button says 자막 숨기기, not counted as peeking)`, await b.ev("!!document.querySelector('.ls-sentence-shown')") && (await text(b, '#sessionSubs')) === '자막 숨기기' && await b.ev("learningSession.subsUsed") === false && (await state(b)).body.includes(lesson0.split(' ')[0]));
  await b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = 'hello'; t.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await b.click('#sessionSubs'); await b.click('#sessionSubs');
  r.check(`${tag}: toggling the visible subtitle does not mark it as used`, await b.ev("learningSession.subsUsed") === false);
  await b.click('#sessionNext');
  r.check(`${tag}: typed answer still marks missed words when subtitles were not peeked (${await b.ev("document.querySelectorAll('.ls-miss').length")})`, await b.ev("document.querySelectorAll('.ls-miss').length") > 0);
  // ⚙ in the session header opens the same sheet; turn the default back on
  await b.click('#sessionSettings'); await sleep(250);
  r.check(`${tag}: session ⚙ opens the settings sheet`, await b.ev("document.querySelector('#settingsSheet').open"));
  await b.click('#hideSubsSwitch');
  r.check(`${tag}: subtitle default back on`, (await b.ev("localStorage.getItem('echoHideSubs')")) === 'true');
  await b.click('#closeSettingsSheet'); await sleep(200);
  await b.click('#sessionNext'); await b.click('#sessionNext'); await b.click('[data-self=same]'); await b.click('#sessionNext');
  r.check(`${tag}: next sentence hides subtitles again (default on)`, await b.ev("!document.querySelector('.ls-sentence-shown')"));
  // ← 홈 and Esc on the settings sheet
  await b.click('#sessionHome'); await sleep(200);
  await b.click('#homeSettings'); await sleep(250);
  await key(b, 'Escape');
  r.check(`${tag}: Esc closes settings, focus returns to ⚙`, await b.ev("!document.querySelector('#settingsSheet').open") && await b.ev("document.activeElement?.id") === 'homeSettings');
  r.check(`${tag}: removed home-era UI is absent`, await b.ev(`${JSON.stringify(REMOVED)}.filter((sel) => document.querySelector(sel)).length`) === 0);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function micRun(width, touch) {
  const tag = `mic@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch, fakeMic: true });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open(); await b.ev(STUB);
  await b.click('#homeStart');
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
  await b.click('#homeStart'); await sleep(250);
  const top = await b.ev("({ top: Math.round(document.querySelector('#learningSession .ls-top').getBoundingClientRect().top), home: !!document.querySelector('#sessionHome').offsetParent, sticky: getComputedStyle(document.querySelector('.ls-foot')).position })");
  r.check(`narrow@390 non-touch: session header fully visible at the top, ← 홈 shown, sticky foot (${JSON.stringify(top)})`, top.top >= 0 && top.top < 60 && top.home && top.sticky === 'sticky');
  await b.close();
}

const only = (process.argv[2] || '').split(',').filter(Boolean);
const want = (name) => !only.length || only.includes(name);
if (want('home')) { await homeRun(1280, false); await homeRun(390, true); }
if (want('news')) { await newsRun(1280, false); await newsRun(390, true); }
if (want('daily')) { await dailyRun(1280, false); await dailyRun(390, true); }
if (want('mic')) { await micRun(1280, false); await micRun(390, true); }
if (want('narrow')) await narrowRun();
const ok = r.summary();
process.exit(ok ? 0 : 1);
