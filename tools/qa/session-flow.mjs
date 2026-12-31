// R1a session flow check. Usage: node session-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('session-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const state = (b) => b.ev("(() => ({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent, step: document.querySelector('#sessionBody').dataset.step, now: document.querySelector('#sessionSteps li.now span')?.textContent, next: document.querySelector('#sessionNext').textContent, body: document.querySelector('#sessionBody').innerText }))()");
const stored = (b) => b.ev("(() => { const k = Object.keys(localStorage).filter(k => k.startsWith('echoSession:')); return k.length ? { key: k[0], data: JSON.parse(localStorage.getItem(k[0])) } : null; })()");
// 마지막 문장 뒤의 꺼내 말하기 관문은 "건너뛰고 마치기"로 지나간다(recall: true면 관문에 남는다).
async function finishSentence(b, self = 'same', { recall = false } = {}) { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click(`[data-self=${self}]`); await b.click('#sessionNext'); if (!recall && await b.ev("document.querySelector('#sessionBody').dataset.step") === 'recall') await b.click('#sessionSecondary'); }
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
  const sound = await b.ev("({ groups: soundGroups(lessons()[0].sentence, lessons()[0].phrase).length, shown: document.querySelectorAll('#sessionRhythm .ls-group').length, panels: document.querySelectorAll('#sessionBody .ls-panel').length, notation: !!document.querySelector('#sessionNotation'), seq: document.querySelector('[data-act=groups]')?.textContent })");
  r.check(`${tag}: 소리 step: one panel with ${sound.shown} groups, hand-written sound tip, next label`, s.now === '소리' && sound.groups === sound.shown && sound.shown > 1 && sound.panels === 1 && !sound.notation && sound.seq === '▶ 차례로 듣기' && s.body.includes(await b.ev("lessons()[0].sound")) && s.next === '따라 말하기 →', JSON.stringify(sound));
  r.check(`${tag}: 소리 step: rhythm bar ${strongCount} strong / ${words1.length} words, weak lowercase + strong bold uppercase`, await b.ev(`(() => { const i = [...document.querySelectorAll('#sessionRhythm .ls-beats i')]; const bolds = [...document.querySelectorAll('#sessionRhythm .ls-group-words b')].map(e => e.textContent); return i.length === ${words1.length} && i.filter(e => e.classList.contains('s')).length === ${strongCount} && bolds.length === ${strongCount} && bolds.every(t => t === t.toUpperCase()) && document.querySelector('#sessionRhythm').textContent.toLowerCase().includes('to') && document.querySelectorAll('#sessionRhythm .ls-group.key').length === 1; })()`));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('[data-act=chunk]'); await b.click('[data-act=slow-sentence]');
  const sp3 = await b.ev('window.__spoken');
  r.check(`${tag}: 덩어리만 듣기 (phrase) and 문장 느리게 speak (${sp3.map((x) => x.rate.toFixed(2))})`, sp3.length === 2 && sp3[0].text === phrase && sp3[1].text === sentence1 && sp3[1].rate < 0.62);
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 말하기 step shows the Korean meaning first, primary disabled until self-check`, s.now === '말하기' && !s.body.includes(sentence1) && await b.ev("document.querySelector('#sessionKoPrompt').textContent === lessons()[learningSession.idx].korean") && await b.ev("document.querySelector('#sessionNext').disabled") === true && s.next === '다음 문장 →');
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
  r.check(`${tag}: all sentences done -> 레슨 완료`, /레슨 완료/.test(s.body) && s.next === '홈으로' && s.step === 'done', JSON.stringify(s).slice(0, 200));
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
  r.check(`${tag}: review stored in echoReview:guest, due tomorrow (${rev.items.length} items)`, JSON.stringify(rev.key) === '["echoReview:guest"]' && rev.items.filter((i) => i.origin !== 'lesson').length === reviewExpected + 1 && rev.items.filter((i) => i.origin !== 'lesson').every((i) => i.due === rev.tomorrow && i.added === rev.today && i.interval === 1 && i.count === 1 && i.lessonId === 'news|bundled|L1') && rev.items.filter((i) => i.kind === 'chunk' && i.origin !== 'lesson').length === 1 && rev.items.find((i) => i.kind === 'chunk' && i.origin !== 'lesson').text === phrase && rev.tomorrow > rev.today, JSON.stringify(rev).slice(0, 300));
  // 거의 같아요로 끝낸 문장 4개의 핵심 덩어리는 3일 뒤부터 복습에 나온다(2026-12-28).
  const kept = rev.items.filter((i) => i.origin === 'lesson');
  const keptPhrases = await b.ev("lessons().slice(1).map((l) => l.phrase)");
  r.check(`${tag}: 거의 같아요 chunks are kept for review in 3 days (${kept.map((i) => i.text)})`, kept.length === 4 && JSON.stringify(kept.map((i) => i.text).sort()) === JSON.stringify([...keptPhrases].sort()) && kept.every((i) => i.kind === 'chunk' && i.interval === 3 && i.count === 0 && i.meaning && i.added === rev.today) && kept.every((i) => i.due > rev.tomorrow) && JSON.stringify([...new Set(kept.map((i) => i.due))]) === JSON.stringify([await b.ev('dateKeyAfter(3)')]) && (await text(b, '#sessionKeptNote')) === '잘 따라 한 핵심 덩어리 4개는 3일 뒤부터 복습에 나와요.', JSON.stringify(kept).slice(0, 300));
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
  r.check(`${tag}: summary buttons: 홈으로 (primary) + 같은 레슨 다시`, (await text(b, '#sessionNext')) === '홈으로' && await b.ev("!document.querySelector('#sessionSecondary').hidden && document.querySelector('#sessionSecondary').textContent === '같은 레슨 다시'"));
  // 마무리: 자막 없이 전체 이어 듣기(다시 누르면 멈춘다)
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#sessionReplay'); await sleep(120);
  const replayOn = await b.ev("({ label: document.querySelector('#sessionReplay').textContent, pressed: document.querySelector('#sessionReplay').getAttribute('aria-pressed') })");
  await sleep(3200);
  const replay = await b.ev("({ spoken: window.__spoken.map((x) => x.text), all: lessons().map((l) => l.sentence), rates: window.__spoken.map((x) => x.rate), label: document.querySelector('#sessionReplay').textContent, text: document.querySelector('.ls-replay').textContent })");
  r.check(`${tag}: 전체 이어 듣기 reads every sentence in order at 1.0 and hides the text (${replay.spoken.length})`, replayOn.label === '■ 멈추기' && replayOn.pressed === 'true' && JSON.stringify(replay.spoken) === JSON.stringify(replay.all) && replay.rates.every((x) => Math.abs(x - 1) < 0.02) && replay.label === '▶ 전체 이어 듣기' && !replay.all.some((x) => replay.text.includes(x)), JSON.stringify(replay).slice(0, 300));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#sessionReplay'); await sleep(150); await b.click('#sessionReplay'); await sleep(900);
  r.check(`${tag}: pressing again stops the replay`, (await b.ev('window.__spoken.length')) < 3 && (await text(b, '#sessionReplay')) === '▶ 전체 이어 듣기');
  await b.click('#sessionNext'); await sleep(250);
  hh = await homeInfo(b);
  r.check(`${tag}: finished lesson -> home button 다시 하기`, hh.home && hh.btn === '다시 하기');
  r.check(`${tag}: home streak after one real session: 1일째, today circle done`, (await text(b, '#streakCount')) === '1일 연속' && (await text(b, '#streakSummary')) === '이번 주 1/5일' && /^[1-9]\d*개$/.test(await text(b, '#statSentences')) && (await text(b, '#statDays')) === '1일' && await b.ev("document.querySelectorAll('.wk-day.today.done').length") === 1);
  await b.open(); await b.ev(STUB);
  hh = await homeInfo(b);
  r.check(`${tag}: reload keeps finished state (home 다시 하기, ${await b.ev('learningSession.done.length')} done)`, hh.btn === '다시 하기' && await b.ev("learningSession.done.length") === 5 && await b.ev("document.querySelector('#sessionBody').dataset.step") === 'done');
  await b.click('#homeStart'); await sleep(250);
  s = await state(b);
  r.check(`${tag}: 다시 하기 resets to sentence 1 (session lists cleared, review kept)`, /문장 1 \/ 5/.test(s.progress) && s.step === '0' && await b.ev("learningSession.done.length === 0 && learningSession.missedWords.length === 0 && learningSession.diffChunks.length === 0") && await b.ev("loadReviewItems().length") === reviewExpected + 5 && await b.ev("learningSession.keptChunks.length") === 0);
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

// 레슨 흐름(2026-12-28): 문장 자동 재생, 레슨 진행 막대, 같은 레슨 다시, 말하기 단계의 평가 추천
async function flowRun(width, touch) {
  const tag = `flow@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  const PLAY = "window.__played = []; HTMLMediaElement.prototype.play = function () { if (this.dataset.wake) { setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); } window.__played.push(this.dataset.text); setTimeout(() => this.dispatchEvent(new Event('ended')), 20); return Promise.resolve(); }; true";
  const played = () => b.ev('window.__played.slice()');
  await b.open(); await b.ev("localStorage.clear(); true"); await b.open(); await b.ev(STUB); await b.ev(PLAY);
  await b.ev('loadTtsManifest()');
  const sentences = await b.ev("lessons().map((l) => l.sentence)");
  await b.click('#homeStart'); await sleep(300);
  r.check(`${tag}: starting a lesson plays the first sentence by itself`, JSON.stringify(await played()) === JSON.stringify([sentences[0]]) && (await b.ev('window.__spoken.length')) === 0);
  const bar0 = await b.ev("({ now: document.querySelector('#sessionLessonBar').getAttribute('aria-valuenow'), width: document.querySelector('#sessionLessonBar i').style.width, text: document.querySelector('#sessionLessonBar').getAttribute('aria-valuetext') })");
  await b.ev('window.__played.length = 0; true');
  await b.click('#sessionNext'); await b.click('#sessionNext');
  const bar2 = await b.ev("document.querySelector('#sessionLessonBar').getAttribute('aria-valuenow')");
  r.check(`${tag}: lesson bar moves with every step (${bar0.now} -> ${bar2}) and other steps do not autoplay`, bar0.now === '0' && bar0.width === '0%' && bar0.text === '5문장 중 0문장 완료' && bar2 === '10' && (await played()).length === 0);
  await b.click('#sessionBack'); await b.click('#sessionBack'); await sleep(100);
  r.check(`${tag}: going back to 듣기 does not autoplay`, (await state(b)).now === '듣기' && (await played()).length === 0);
  for (let k = 0; k < 3; k++) await b.click('#sessionNext');
  // 말하기 단계: 녹음이 주 버튼, 받아 적은 결과로 평가를 추천(자동으로 고르지는 않는다)
  const speakUi = await b.ev("({ steps: [...document.querySelectorAll('.ls-speak-step .ls-step-no')].map((e) => e.textContent).join(''), rec: document.querySelector('#sessionRecBtn').className, recH: Math.round(document.querySelector('#sessionRecBtn').getBoundingClientRect().height), playH: Math.round(document.querySelector('.ls-rec [data-act=play]').getBoundingClientRect().height), bg: getComputedStyle(document.querySelector('#sessionRecBtn')).backgroundColor, cta: getComputedStyle(document.querySelector('#sessionNext')).backgroundColor, tags: document.querySelectorAll('.ls-choice-tag').length, same: document.querySelector('[data-self=same] span').textContent })");
  r.check(`${tag}: 말하기: numbered 1·2, record is the filled main button (${speakUi.recH}px vs ${speakUi.playH}px), no suggestion before recording`, speakUi.steps === '12' && speakUi.rec === 'ls-rec-btn' && speakUi.recH > speakUi.playH && speakUi.bg === speakUi.cta && speakUi.tags === 0 && speakUi.same === '이 덩어리는 3일 뒤 복습에 나와요', JSON.stringify(speakUi));
  await b.ev("(() => { const words = normalizeWords(lessons()[0].sentence); Object.assign(sessionRec, { state: 'done', url: 'blob:x', transcript: lessons()[0].sentence, items: alignWords(words, words).items }); drawLearningSession(); })()");
  const sug1 = await b.ev("({ tag: document.querySelector('.ls-choice-tag')?.closest('[data-self]')?.dataset.self, count: document.querySelectorAll('.ls-choice-tag').length, verdict: document.querySelector('#sessionRecVerdict')?.textContent, pressed: document.querySelectorAll('[data-self][aria-pressed=true]').length, disabled: document.querySelector('#sessionNext').disabled, steps: [...document.querySelectorAll('.ls-speak-step .ls-step-no')].map((e) => e.textContent).join(''), rec: document.querySelector('#sessionRecBtn').className })");
  r.check(`${tag}: all words recognized -> 거의 같아요 is suggested but not picked`, sug1.tag === 'same' && sug1.count === 1 && /모든 단어가 그대로 들렸어요/.test(sug1.verdict) && sug1.pressed === 0 && sug1.disabled === true && sug1.steps === '123' && sug1.rec === 'ls-rec-btn again', JSON.stringify(sug1));
  await b.ev("(() => { const words = normalizeWords(lessons()[0].sentence); document.querySelector('[data-self=again]').focus(); sessionRec.items = alignWords(words, words.slice(1)).items; redrawSessionRecognition(); })()");
  const sug2 = await b.ev("({ tag: document.querySelector('.ls-choice-tag')?.closest('[data-self]')?.dataset.self, verdict: document.querySelector('#sessionRecVerdict')?.textContent, focus: document.activeElement?.dataset.self, disabled: document.querySelector('#sessionNext').disabled })");
  r.check(`${tag}: a late result with a missing word moves the suggestion to 조금 달라요 and keeps focus`, sug2.tag === 'diff' && /^1개 단어가 다르게 들렸어요/.test(sug2.verdict) && sug2.focus === 'again' && sug2.disabled === true, JSON.stringify(sug2));
  await b.ev('window.__played.length = 0; true');
  await b.click('[data-self=again]'); await b.click('#sessionNext'); await sleep(100);
  r.check(`${tag}: 이 문장 다시 plays the same sentence again`, JSON.stringify(await played()) === JSON.stringify([sentences[0]]) && (await state(b)).now === '듣기');
  await b.ev('window.__played.length = 0; true');
  await finishSentence(b); await sleep(100);
  const bar3 = await b.ev("document.querySelector('#sessionLessonBar').getAttribute('aria-valuenow')");
  r.check(`${tag}: 다음 문장 plays sentence 2 by itself (bar ${bar3}%)`, JSON.stringify(await played()) === JSON.stringify([sentences[1]]) && bar3 === '20' && /문장 2 \/ 5/.test((await state(b)).progress));
  // 설정에서 끄면 자동으로 재생하지 않는다
  await b.click('#sessionSettings'); await sleep(200);
  const sw0 = await b.ev("document.querySelector('#autoPlaySwitch').getAttribute('aria-checked')");
  await b.click('#autoPlaySwitch');
  const sw1 = await b.ev("({ checked: document.querySelector('#autoPlaySwitch').getAttribute('aria-checked'), saved: localStorage.getItem('echoAutoPlay') })");
  await b.ev("document.querySelector('#settingsSheet').close(); true");
  await b.ev('window.__played.length = 0; true');
  await finishSentence(b); await sleep(100);
  r.check(`${tag}: 문장 자동 재생 off (${sw0} -> ${sw1.checked}, saved ${sw1.saved}) -> sentence 3 stays silent`, sw0 === 'true' && sw1.checked === 'false' && sw1.saved === 'false' && (await played()).length === 0 && /문장 3 \/ 5/.test((await state(b)).progress));
  await b.open(); await b.ev(STUB); await b.ev(PLAY);
  await b.click('#homeStart'); await sleep(300);
  r.check(`${tag}: the off setting survives a reload`, (await played()).length === 0 && await b.ev("autoPlayNext === false"));
  await b.ev("localStorage.setItem('echoAutoPlay', 'true'); true");
  await b.open(); await b.ev(STUB); await b.ev(PLAY);
  await b.click('#homeStart'); await sleep(200);
  for (let i = 0; i < 3; i++) await finishSentence(b);
  const fin = await state(b);
  await b.ev('window.__played.length = 0; true');
  await b.click('#sessionSecondary'); await sleep(200);
  const again = await state(b);
  r.check(`${tag}: 같은 레슨 다시 restarts at sentence 1, plays it, keeps the review items`, fin.step === 'done' && again.step === '0' && /문장 1 \/ 5/.test(again.progress) && await b.ev("learningSession.done.length === 0 && loadReviewItems().length === 5") && JSON.stringify(await played()) === JSON.stringify([sentences[0]]) && await b.ev("document.querySelector('#sessionLessonBar').getAttribute('aria-valuenow')") === '0');
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

// 홈 "오늘 할 일"(휴대폰, 2026-12-28): 하루 목표, 복습 줄, 새 레슨 줄
async function planRun() {
  const tag = 'plan@390-touch';
  const b = await launch({ width: 390, height: 900, touch: true });
  await b.open(); await b.ev("localStorage.clear(); true"); await b.open(); await b.ev(STUB);
  const plan = () => b.ev("(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return { card: v('.home-plan'), goal: document.querySelector('#planGoalText').textContent, bar: document.querySelector('#planGoalBar').style.width, now: document.querySelector('#planGoal').getAttribute('aria-valuenow'), review: document.querySelector('#quickReviewText').textContent, note: document.querySelector('#quickReviewNote').textContent, go: document.querySelector('#quickReview').classList.contains('go'), fresh: v('#planNew'), freshNote: document.querySelector('#planNewNote').textContent.replace(/\\u00A0/g, ' '), freshGo: document.querySelector('#planNew').classList.contains('go'), today: v('#todayCard'), streak: document.querySelector('#quickStreakText').textContent, lit: document.querySelector('#quickStreak').classList.contains('lit'), wide: document.documentElement.scrollWidth > innerWidth }; })()");
  let p = await plan();
  const title = await b.ev("homeTopicList()[0].title");
  r.check(`${tag}: first visit: 오늘 0 / 5문장, 복습 없음 with a reason, 새 레슨 시작 names the first topic`, p.card && p.goal === '오늘 0 / 5문장' && p.bar === '0%' && p.review === '복습 없음' && p.note === '레슨을 하면 생겨요' && !p.go && p.fresh && p.freshGo && p.freshNote === title && !p.today && p.streak === '0일 연속' && !p.lit && !p.wide, JSON.stringify(p));
  await b.click('#planNew'); await sleep(500);
  r.check(`${tag}: 새 레슨 시작 opens that lesson at sentence 1`, await b.ev("!document.querySelector('#learningSession').hidden") && /문장 1 \/ 5/.test((await state(b)).progress));
  await finishSentence(b);
  await b.click('#sessionHome'); await sleep(250);
  p = await plan();
  r.check(`${tag}: after one sentence: 오늘 1 / 5문장 (20%), streak lit, 이어서 하기 card replaces the new-lesson row, next review date shown`, p.goal === '오늘 1 / 5문장' && p.bar === '20%' && p.now === '1' && p.lit && p.streak === '1일 연속' && p.today && !p.fresh && p.review === '복습 없음' && /^다음 복습 · \d+월 \d+일$/.test(p.note), JSON.stringify(p));
  await b.click('#homeStart'); await sleep(200);
  for (let i = 0; i < 3; i++) await finishSentence(b);
  const before = await b.ev("document.querySelector('#toast').classList.contains('show')");
  await finishSentence(b); await sleep(150);
  const toast = await b.ev("({ show: document.querySelector('#toast').classList.contains('show'), text: document.querySelector('#toast').textContent, lines: (() => { const t = document.querySelector('#toast'); const c = getComputedStyle(t); return Math.round((t.getBoundingClientRect().height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) / parseFloat(c.lineHeight)); })() })");
  r.check(`${tag}: the 5th sentence of the day shows the goal toast on one line (${toast.text})`, !before && toast.show && toast.text === '오늘 목표 5문장을 채웠어요!' && toast.lines === 1, JSON.stringify(toast));
  await b.click('#sessionNext'); await sleep(250);
  p = await plan();
  r.check(`${tag}: 홈으로 from the summary: goal reached, finished lesson is not offered again`, (await homeInfo(b)).home && p.goal === '오늘 목표 달성 · 5문장' && p.bar === '100%' && p.now === '5' && !p.today && !p.fresh, JSON.stringify(p));
  await b.ev("(() => { const s = readJsonObject(reviewStorageKey()); Object.values(s).forEach((e) => { e.due = todayKey(); }); localStorage.setItem(reviewStorageKey(), JSON.stringify(s)); renderHome(); })()");
  p = await plan();
  r.check(`${tag}: due items: 복습 5개 → goes first`, p.review === '복습 5개 →' && p.note === '레슨 전에 먼저 해요' && p.go, JSON.stringify(p));
  await b.click('#quickReview'); await sleep(250);
  r.check(`${tag}: the review row starts the review`, await b.ev("!document.querySelector('#reviewSession').hidden"));
  for (let i = 0; i < 5; i++) { await b.click('#reviewNext'); await b.click('[data-rv-pick=known]'); await b.click('#reviewNext'); }
  await b.click('#reviewNext'); await sleep(250);
  p = await plan();
  r.check(`${tag}: after today's review: 오늘 복습 끝 with the next date`, (await homeInfo(b)).home && p.review === '오늘 복습 끝' && /^다음 복습 · /.test(p.note) && !p.go, JSON.stringify(p));
  await b.ev("(() => { const s = loadStudyStats(); s.day = '2000-01-01'; localStorage.setItem(studyStatsStorageKey(), JSON.stringify(s)); renderMotivation(); })()");
  p = await plan();
  r.check(`${tag}: a new day starts the goal again at 0 and keeps the totals`, p.goal === '오늘 0 / 5문장' && p.bar === '0%' && await b.ev("loadStudyStats().sentences") === 5);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

// 미리 듣기(2026-12-29): 새 레슨 첫 화면, 전체 이어 듣기, "얼마나 들렸나요?", 설정 스위치, 완료 화면 비교. 앱 기본값(켜짐) 그대로 돈다.
async function gistRun(width, touch) {
  const tag = `gist@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch, gistIntro: true });
  const PLAY = "window.__played = []; HTMLMediaElement.prototype.play = function () { if (this.dataset.wake) { setTimeout(() => this.dispatchEvent(new Event('ended')), 5); return Promise.resolve(); } window.__played.push(this.dataset.text); setTimeout(() => this.dispatchEvent(new Event('ended')), 20); return Promise.resolve(); }; true";
  const open = async () => { await b.open(); await b.ev(STUB); await b.ev(PLAY); await b.ev('loadTtsManifest().then(() => true)'); };
  const fresh = async () => { await b.ev('localStorage.clear(); true'); await open(); };
  const played = () => b.ev('window.__played.concat(window.__spoken.map((x) => x.text))');
  const quiet = () => b.ev('window.__played.length = 0; window.__spoken.length = 0; true');
  const same = (a, c) => JSON.stringify(a) === JSON.stringify(c);
  const view = () => b.ev(`(() => { const q = (s) => document.querySelector(s); const play = q('#sessionGistPlay'); return {
    session: !q('#learningSession').hidden, step: q('#sessionBody').dataset.step, title: q('#sessionStageTitle')?.textContent.replace(/\u00A0/g, ' '), progress: q('#sessionProgress').textContent,
    steps: q('#learningSession .ls-steps-wrap').getClientRects().length > 0, next: q('#sessionNext').textContent, disabled: q('#sessionNext').disabled, back: q('#sessionBack').getAttribute('aria-label'), bar: q('#sessionLessonBar').getAttribute('aria-valuenow'),
    play: play && { pressed: play.getAttribute('aria-pressed'), text: play.textContent, speaking: play.classList.contains('speaking'), label: play.getAttribute('aria-label') },
    picked: [...document.querySelectorAll('#sessionBody [data-gist][aria-pressed=true]')].map((e) => e.dataset.gist).join(), choices: document.querySelectorAll('#sessionBody [data-gist]').length,
    compare: q('#sessionGistCompare')?.textContent.replace(/\u00A0/g, ' ') || '', focus: document.activeElement?.id || document.activeElement?.dataset.gist || '',
    leak: lessons().some((l) => q('#sessionBody').textContent.includes(l.sentence) || q('#sessionBody').textContent.includes(l.korean)) }; })()`);
  const gist = async () => Object.values((await stored(b))?.data || {})[0]?.gist;
  const hide = (on) => b.ev(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${on} }); document.dispatchEvent(new Event('visibilitychange')); true`);
  // 홈의 주제 카드에서 지금 레슨을 다시 연다(시작 전 레슨과 끝난 레슨은 이어서 하기 카드가 없다)
  const reopen = async () => { await b.click(await b.ev("'#homeTopics [data-topic=\"' + homeTopicList().find((x) => x.id === learningSession.id).value + '\"]'")); await sleep(600); };

  await b.open(); await fresh();
  const sentences = await b.ev('lessons().map((l) => l.sentence)');
  await b.click('#homeStart'); await sleep(500);
  let v = await view();
  r.check(`${tag}: a new lesson opens on 미리 듣기 (${v.progress})`, v.session && v.step === 'gist' && v.title === '먼저 전체를 들어 보세요' && v.progress === '미리 듣기 · 5문장 · Level 1' && v.next === '문장 연습 시작 →' && !v.disabled && v.back === '레슨 고르기로 (홈)' && v.bar === '0', JSON.stringify(v));
  r.check(`${tag}: no sentence or translation text, 4-step bar hidden, nothing plays by itself`, !v.leak && !v.steps && v.choices === 3 && v.picked === '' && same(await played(), []), JSON.stringify(v));
  r.check(`${tag}: fits the width with 44px targets`, await b.ev("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#sessionBody button')].every((e) => { const x = e.getBoundingClientRect(); return x.height >= 44 && x.left >= 0 && x.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; })"));

  r.check(`${tag}: the intro breaks only between its two sentences`, await b.ev("(() => { const x = [...document.querySelectorAll('#sessionBody .ls-by-sentence > span')]; return x.length === 2 && x.every((e) => e.getBoundingClientRect().height < parseFloat(getComputedStyle(e).lineHeight) * 1.5); })()"));

  await b.click('#sessionGistPlay'); await sleep(120);
  v = await view();
  r.check(`${tag}: 전체 듣기 shows the stop state`, v.play.pressed === 'true' && v.play.text === '■' && v.play.speaking && v.play.label === '전체 듣기', JSON.stringify(v.play));
  await b.click('[data-gist=low]');
  v = await view();
  r.check(`${tag}: rating while it plays keeps the stop state`, v.picked === 'low' && v.play.pressed === 'true' && v.play.text === '■');
  await sleep(2600);
  v = await view();
  r.check(`${tag}: every sentence is requested once in order, then the button resets`, same(await played(), sentences) && v.play.pressed === 'false' && v.play.text === '▶' && !v.play.speaking, JSON.stringify([await played(), v.play]));
  await quiet(); await b.click('#sessionGistPlay'); await sleep(150); await b.click('#sessionGistPlay');
  v = await view();
  const count = (await played()).length;
  r.check(`${tag}: pressing again resets the button at once`, v.play.pressed === 'false' && v.play.text === '▶' && !v.play.speaking);
  await b.click('#sessionGistPlay'); await sleep(320);
  v = await view();
  r.check(`${tag}: a quick restart is not undone by the stopped run`, v.play.pressed === 'true' && v.play.speaking, JSON.stringify(v.play));
  await b.click('#sessionGistPlay'); await quiet(); await sleep(900);
  r.check(`${tag}: stopping really stops (${count} requested before the stop)`, count >= 1 && count < 5 && (await played()).length === 0);

  // 화면을 떠나면 멈춘다
  for (const [name, leave, back] of [
    ['opening settings', () => b.click('#sessionSettings'), () => b.ev("document.querySelector('#settingsSheet').close(); true")],
    ['hiding the tab', () => hide(true), () => hide(false)],
    ['going home', () => b.click('#sessionHome'), reopen],
  ]) {
    await quiet(); await b.click('#sessionGistPlay'); await sleep(120);
    const started = (await played()).length;
    await leave(); await quiet(); await sleep(900);
    const after = (await played()).length;
    await back(); await sleep(200);
    v = await view();
    r.check(`${tag}: ${name} stops the playback, 미리 듣기 is still there`, started >= 1 && after === 0 && v.session && v.step === 'gist' && v.play.pressed === 'false' && v.picked === 'low', JSON.stringify([started, after, v]));
  }

  await b.click('[data-gist=mid]');
  v = await view();
  r.check(`${tag}: picking 절반쯤 들려요 moves aria-pressed and is saved`, v.picked === 'mid' && same(await gist(), { seen: false, before: 'mid', after: '' }), JSON.stringify(await gist()));
  await open(); await b.click('#homeStart'); await sleep(300);
  v = await view();
  r.check(`${tag}: a reload keeps the screen and the choice`, v.step === 'gist' && v.picked === 'mid');

  await quiet(); await b.click('#sessionGistPlay'); await sleep(120); await quiet();
  await b.click('#sessionNext'); await sleep(900);
  v = await view();
  r.check(`${tag}: 문장 연습 시작 -> sentence 1 듣기 with the 4-step bar; only sentence 1 plays`, v.step === '0' && v.steps && v.progress === '문장 1 / 5 · Level 1' && v.next === '확인하기 →' && v.focus === 'sessionStageTitle' && same(await played(), [sentences[0]]) && (await gist()).seen === true, JSON.stringify([v, await played()]));
  await b.click('#sessionBack'); await sleep(250);
  const atHome = (await homeInfo(b)).home;
  await reopen();
  v = await view();
  r.check(`${tag}: 이전 goes home; reopening lands on sentence 1, not 미리 듣기`, atHome && v.session && v.step === '0' && v.steps, JSON.stringify(v));

  for (let i = 0; i < 5; i++) await finishSentence(b);
  await sleep(200);
  v = await view();
  r.check(`${tag}: summary asks 지금은 얼마나 들리나요? with 3 choices, nothing compared yet`, v.step === 'done' && v.choices === 3 && v.picked === '' && v.compare === '' && (await text(b, '#sessionGistLabel')) === '지금은 얼마나 들리나요?', JSON.stringify(v));
  await quiet(); await b.click('#sessionReplay'); await sleep(120);
  await b.click('[data-gist=high]');
  v = await view();
  r.check(`${tag}: 대부분 들려요 -> comparison (${v.compare}), replay keeps playing`, v.compare === '처음 ‘절반쯤 들려요’ → 지금 ‘대부분 들려요’처음보다 더 잘 들려요.' && v.picked === 'high' && (await text(b, '#sessionReplay')) === '■ 멈추기' && (await gist()).after === 'high', JSON.stringify(v));
  await b.click('#sessionReplay');
  await b.click('[data-gist=mid]');
  v = await view();
  r.check(`${tag}: the same level gets the other sentence`, v.compare === '처음 ‘절반쯤 들려요’ → 지금 ‘절반쯤 들려요’같은 레슨을 한 번 더 하면 더 또렷해져요.', v.compare);
  // 처음부터 "대부분"이던 레슨은 다른 말을 한다(고른 값만 바꿔 문구를 본다)
  await b.ev("learningSession.gist.before = 'high'; true"); await b.click('[data-gist=high]');
  const top = (await view()).compare;
  await b.click('[data-gist=low]');
  const lower = (await view()).compare;
  r.check(`${tag}: high -> high praises listening and points to speaking; lower keeps the repeat advice`, top === '처음 ‘대부분 들려요’ → 지금 ‘대부분 들려요’처음부터 잘 들렸어요. 이제 말하기에 더 집중해 보세요.' && lower.endsWith('같은 레슨을 한 번 더 하면 더 또렷해져요.'), JSON.stringify([top, lower]));
  await b.ev("learningSession.gist.before = 'mid'; true");
  r.check(`${tag}: two-sentence notes break only between sentences`, await b.ev("[...document.querySelectorAll('#sessionBody .ls-by-sentence > span')].length >= 2 && [...document.querySelectorAll('#sessionBody .ls-by-sentence > span')].every((e) => e.getBoundingClientRect().height < parseFloat(getComputedStyle(e).lineHeight) * 1.5)"));
  r.check(`${tag}: summary fits the width`, await b.ev('document.documentElement.scrollWidth <= innerWidth'));

  await quiet(); await b.click('#sessionSecondary'); await sleep(300);
  v = await view();
  r.check(`${tag}: 같은 레슨 다시 skips 미리 듣기, plays sentence 1, clears both choices`, v.step === '0' && v.steps && same(await played(), [sentences[0]]) && same(await gist(), { seen: true, before: '', after: '' }), JSON.stringify([v, await gist()]));
  for (let i = 0; i < 5; i++) await finishSentence(b);
  v = await view();
  r.check(`${tag}: without a first choice the summary has no choices`, v.step === 'done' && v.choices === 0 && !(await b.ev("!!document.querySelector('#sessionGistLabel')")));

  // 미리 듣기에서 고르지 않고 넘어간 레슨
  await fresh(); await b.click('#homeStart'); await sleep(200); await b.click('#sessionNext');
  for (let i = 0; i < 5; i++) await finishSentence(b);
  v = await view();
  r.check(`${tag}: skipping the choice leaves the summary as before`, v.step === 'done' && v.choices === 0 && (await text(b, '#sessionReplay')) === '▶ 전체 이어 듣기');

  await b.click('#sessionNext'); await sleep(200); await reopen();
  v = await view();
  r.check(`${tag}: a finished lesson reopened from home starts at sentence 1 듣기 without old choices`, v.session && v.step === '0' && v.steps && same(await gist(), { seen: true, before: '', after: '' }), JSON.stringify([v, await gist()]));

  // 설정 스위치
  await fresh(); await b.click('#homeStart'); await sleep(200); await b.click('#sessionSettings'); await sleep(200);
  const sw = () => b.ev("({ on: document.querySelector('#gistIntroSwitch').getAttribute('aria-checked'), saved: localStorage.getItem('echoGistIntro') })");
  const sw0 = await sw(); await b.click('#gistIntroSwitch'); const sw1 = await sw();
  v = await view();
  r.check(`${tag}: switch on by default; turning it off redraws the open lesson as sentence 1 듣기`, sw0.on === 'true' && sw0.saved === null && sw1.on === 'false' && sw1.saved === 'false' && v.step === '0' && v.steps, JSON.stringify([sw0, sw1, v.step]));
  await b.ev("document.querySelector('#settingsSheet').close(); true");
  await open(); await quiet(); await b.click('#homeStart'); await sleep(300);
  v = await view();
  r.check(`${tag}: off survives a reload and a new lesson starts at sentence 1, playing it`, v.step === '0' && same(await played(), [sentences[0]]) && (await b.ev('gistIntroOn')) === false);
  // 끈 채 연습하다가 켜도 하던 레슨은 미리 듣기로 돌아가지 않는다
  await b.click('#sessionNext'); await b.click('#gistIntroSwitch'); await b.click('#sessionBack');
  v = await view();
  r.check(`${tag}: turning it on mid-lesson does not send the lesson back to 미리 듣기`, v.step === '0' && (await sw()).saved === 'true');
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

// 글자 가리고 말하기(2026-12-29): 말하기 단계에서 문장을 가리고 한국어 뜻만 보며 말한다.

// 말하기 단계(2026-12-31): 한국어 뜻이 먼저, 영어는 "영어 보기"로 바로 아래에 펼친다. 녹음이 1번, 원문 듣기가 2번이다.
async function hideRun(width, touch) {
  const tag = `hide@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch, fakeMic: true });
  await b.open(); await b.ev('localStorage.clear(); true'); await b.open(); await b.ev(STUB);
  await b.ev("window.__said = []; { const real = speak; speak = (text, ...rest) => { __said.push(text); return real(text, ...rest); }; } true");
  const view = () => b.ev(`(() => { const q = (s) => document.querySelector(s); const btn = q('#sessionReveal'); const lesson = lessons()[learningSession.idx]; const ko = q('#sessionKoPrompt'); const en = q('#sessionSentence'); const box = (e) => e?.getBoundingClientRect(); return {
    step: q('#sessionBody').dataset.step, idx: learningSession.idx, open: btn?.getAttribute('aria-expanded'), label: btn?.textContent, height: box(btn)?.height, toggles: document.querySelectorAll('[data-act=reveal]').length,
    sentence: en?.textContent === lesson.sentence, leak: q('#sessionBody').textContent.includes(lesson.sentence), words: lesson.sentence.trim().split(/\\s+/).length,
    below: !!en && !!ko && box(en).top >= box(ko).bottom && box(en).top - box(ko).bottom < 40 && box(en).bottom <= box(btn).top, visible: !!ko && ko.offsetHeight > 0,
    slots: document.querySelectorAll('#sessionHiddenSlots i').length, aria: q('#sessionHiddenSlots')?.getAttribute('aria-label'), ko: ko?.textContent === lesson.korean, nudge: q('#sessionHideNudge')?.textContent.replace(/\u00A0/g, ' ') || '',
    order: [...document.querySelectorAll('#sessionBody .ls-speak-step')].map((x) => x.querySelector('.ls-step-no').textContent + (x.querySelector('#sessionRecBtn') ? '녹음' : x.querySelector('[data-act=mine]') ? '비교' : x.querySelector('[data-act=play]') ? '원문' : '?')).join(' '),
    rec: sessionRec.state, live: sessionRecorder?.state || '', btn: q('#sessionRecBtn')?.textContent, self: learningSession.self, focus: document.activeElement?.id, wide: document.documentElement.scrollWidth > innerWidth }; })()`);
  const closed = (v) => v.step === '3' && v.open === 'false' && v.label === '영어 보기' && v.ko && v.visible && !v.sentence && !v.leak && v.slots === v.words;
  const opened = (v) => v.open === 'true' && v.label === '영어 가리기' && v.ko && v.visible && v.sentence && v.below && v.slots === 0;
  const waitRec = async (want) => { for (let i = 0; i < 60; i++) { if (await b.ev(`sessionRec.state === '${want}' && !sessionRec.pending`)) return; await sleep(100); } };
  const toSpeak = async () => { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); };
  await b.click('#homeStart'); await sleep(200); await b.click('#sessionNext'); await b.click('#sessionNext'); await b.click('[data-act=groups]'); await sleep(100);
  await b.ev('__said.length = 0; true'); await b.click('#sessionNext');
  let v = await view();
  r.check(`${tag}: 말하기 starts with the Korean meaning and ${v.slots} blanks, English hidden`, closed(v) && v.aria === `${v.words}단어` && v.toggles === 1 && v.height >= 44 && v.nudge === '', JSON.stringify(v));
  r.check(`${tag}: recording is step 1 and 원문 듣기 is step 2 (${v.order})`, v.order === '1녹음 2원문');
  await sleep(1500);
  r.check(`${tag}: entering 말하기 plays nothing by itself`, await b.ev('__said.length === 0'), JSON.stringify(await b.ev('__said')));
  await b.click('#sessionBody .ls-speak-step [data-act=play]');
  r.check(`${tag}: 원문 듣기 works before recording and keeps the text hidden`, await b.ev('__said.length === 1 && __said[0] === lessons()[learningSession.idx].sentence') && closed(await view()));
  await b.ev("document.querySelector('#sessionReveal').focus(); true"); await b.click('#sessionReveal');
  v = await view();
  r.check(`${tag}: 영어 보기 shows the English right under the Korean, which stays`, opened(v) && v.focus === 'sessionReveal', JSON.stringify(v));
  r.check(`${tag}: the opened screen fits the width`, !v.wide && await b.ev("[...document.querySelectorAll('#sessionBody *')].every((e) => { const x = e.getBoundingClientRect(); return !x.width || (x.left >= 0 && x.right <= innerWidth + 1); })"));
  await b.click('#sessionSentence .word-token'); await sleep(300);
  r.check(`${tag}: words in the opened sentence open the dictionary`, await b.ev("document.querySelector('#dictionaryDialog').open"));
  await b.ev("document.querySelector('#dictionaryDialog').close(); true");
  await b.click('#sessionReveal');
  r.check(`${tag}: 영어 가리기 hides only the English`, closed(await view()));

  await b.click('#sessionReveal'); await b.click('#sessionBack'); await b.click('#sessionNext');
  r.check(`${tag}: leaving to 소리 and coming back hides the English again`, closed(await view()));

  await b.click('#sessionReveal'); await b.click('[data-self=same]');
  v = await view();
  const kept = v.self === 'same' && opened(v);
  await b.click('#sessionReveal'); const self = (await view()).self; await b.click('#sessionReveal');
  await b.click('#sessionNext'); await sleep(100); await toSpeak();
  v = await view();
  r.check(`${tag}: the rating and the toggle do not disturb each other; the next sentence starts with Korean only`, kept && self === 'same' && v.idx === 1 && closed(v), JSON.stringify(v));

  // 영어를 펼친 채 녹음
  await b.click('#sessionReveal');
  await b.click('#sessionRecBtn'); await waitRec('rec'); await sleep(700); await b.click('#sessionRecBtn'); await waitRec('done'); await sleep(300);
  v = await view();
  r.check(`${tag}: a recording made with the English open suggests hiding it, with one toggle`, v.rec === 'done' && opened(v) && v.nudge === '이번에는 영어를 가리고 한 번 더 말해 보세요.' && v.toggles === 1 && v.order === '1녹음 2원문 3비교', JSON.stringify(v));
  await b.click('#sessionReveal');
  v = await view();
  const gone = v.nudge === '' && v.rec === 'done' && await b.ev("!!document.querySelector('#sessionRecognition [id]')");
  await b.click('#sessionReveal'); const again = (await view()).nudge; await b.click('#sessionReveal');
  r.check(`${tag}: hiding removes the suggestion, keeps the recording and its result`, gone && again === '');
  // 녹음 중에 바꾸고, 가린 채 끝내기
  await b.click('#sessionRecBtn'); await waitRec('rec'); await sleep(300);
  await b.click('#sessionReveal'); const mid1 = await view(); await b.click('#sessionReveal'); const mid2 = await view(); await sleep(400);
  r.check(`${tag}: toggling while recording keeps recording`, opened(mid1) && closed(mid2) && [mid1, mid2].every((x) => x.rec === 'rec' && x.live === 'recording' && x.btn === '녹음 끝내기'), JSON.stringify([mid1, mid2]));
  await b.click('#sessionRecBtn'); await waitRec('done'); await sleep(300);
  v = await view();
  r.check(`${tag}: a recording finished while hidden is done, stays hidden, no suggestion`, v.rec === 'done' && v.open === 'false' && v.slots === v.words && v.nudge === '' && await b.ev("sessionRec.url.startsWith('blob:') && !microphoneStream"), JSON.stringify(v));
  await b.click('#sessionReveal'); await b.click('#sessionHome'); await sleep(200); await b.click('#homeStart'); await sleep(200);
  r.check(`${tag}: going home and resuming starts with Korean only`, closed(await view()));
  // 번역이 없으면 영어를 바로 보여 주고 단추가 없다
  const none = await b.ev("(() => { const l = lessons()[learningSession.idx]; const old = l.korean; const out = ['', '선택한 News in Levels 원문의 정확한 문장입니다.'].map((ko) => { l.korean = ko; drawLearningSession(); return !document.querySelector('#sessionReveal') && document.querySelector('#sessionSentence')?.textContent === l.sentence && !document.querySelector('#sessionSpeakIntro').textContent.includes('영어 보기'); }); l.korean = old; drawLearningSession(); return out; })()");
  r.check(`${tag}: without a real translation the English shows at once, no toggle`, none.every(Boolean), JSON.stringify(none));
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

// 꺼내 말하기(2026-12-29): 마지막 문장 뒤 관문 → 뜻만 보고 말하기 → 요약.
const recallView = (b) => b.ev(`(() => { const q = (s) => document.querySelector(s); const clean = (s) => q(s)?.textContent.replace(/\u00A0/g, ' ') ?? null; const targets = sessionRecallTargets(); return {
  view: appView, step: q('#sessionBody').dataset.step, title: clean('#sessionStageTitle'), progress: clean('#sessionProgress'), next: clean('#sessionNext'), second: q('#sessionSecondary').hidden ? null : clean('#sessionSecondary'), bar: q('#sessionLessonBar').getAttribute('aria-valuenow'), stepsDone: document.querySelectorAll('#sessionSteps li.done').length,
  n: targets.length, leak: targets.some((x) => q('#sessionBody').textContent.toLowerCase().includes(x.key)), note: clean('#sessionRecallNote'), status: learningSession.recall, focus: document.activeElement?.id, scroll: scrollY,
  card: { heading: clean('#reviewSessionTitle'), title: clean('#reviewStageTitle'), progress: clean('#reviewProgress'), next: clean('#reviewNext'), phase: q('#reviewBody').dataset.phase, prompt: clean('.rv-prompt'), cloze: !!q('.rv-cloze'), item: clean('#reviewItemText'), again: clean('#reviewBody .rv-again-tag'), hints: [...document.querySelectorAll('#reviewBody [data-rv-pick] span')].map((e) => e.textContent.replace(/\u00A0/g, ' ')), text: q('#reviewBody').textContent.toLowerCase() },
  wide: document.documentElement.scrollWidth > innerWidth }; })()`);
const FITS = "document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.learning-session:not([hidden]) *')].every((e) => { const x = e.getBoundingClientRect(); return !x.width || (x.left >= -1 && x.right <= innerWidth + 1); })";
const reviewStore = (b) => b.ev('readJsonObject(reviewStorageKey())');
async function reopenLesson(b) { await b.click(await b.ev("'#homeTopics [data-topic=\"' + homeTopicList().find((x) => x.id === learningSession.id).value + '\"]'")); await sleep(600); }
async function rateCard(b, pick) { await b.click('#reviewNext'); await b.click(`[data-rv-pick=${pick}]`); await b.click('#reviewNext'); await sleep(60); }

async function recallRun(width, touch) {
  const tag = `recall@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  const open = async () => { await b.open(); await b.ev(STUB); };
  const fresh = async () => { await b.ev('localStorage.clear(); true'); await open(); await b.click('#homeStart'); await sleep(200); };
  const finish = async (selfs) => { for (const self of selfs) await finishSentence(b, self, { recall: true }); await sleep(150); };
  await b.open(); await fresh();
  const all = await b.ev('lessons().map((l) => ({ text: l.phrase, meaning: l.meaning, key: l.phrase.toLowerCase() }))');
  const tomorrow = await b.ev('dateKeyAfter(1)'); const third = await b.ev('dateKeyAfter(3)');

  // 1. 관문
  await finish(['same', 'same', 'diff', 'same', 'same']);
  let v = await recallView(b);
  r.check(`${tag}: the last sentence leads to the gate (${v.next} / ${v.second})`, v.step === 'recall' && v.n === 5 && v.title === '마지막으로 꺼내 말하기' && v.next === '꺼내 말하기 5개 →' && v.second === '건너뛰고 마치기' && v.progress === '꺼내 말하기 · 5개' && v.bar === '100' && v.stepsDone === 4 && v.focus === 'sessionStageTitle' && !v.leak && v.note === null, JSON.stringify(v));
  r.check(`${tag}: the gate fits the width`, await b.ev(FITS));
  await open(); await reopenLesson(b);
  v = await recallView(b);
  r.check(`${tag}: a reload keeps the gate and the finished sentences`, v.view === 'session' && v.step === 'recall' && v.n === 5 && await b.ev('learningSession.done.length') === 5);
  await b.click('#sessionHome'); await sleep(200);
  const homeCard = () => b.ev("({ shown: document.querySelector('#todayCard').getClientRects().length > 0, btn: document.querySelector('#homeStart').textContent, meta: document.querySelector('#todayMeta').textContent, summary: document.querySelector('#todaySummary').textContent, planNew: document.querySelector('#planNew').getClientRects().length > 0, fits: document.documentElement.scrollWidth <= innerWidth })");
  const left = await homeCard();
  await b.click('#homeStart'); await sleep(200);
  v = await recallView(b);
  r.check(`${tag}: home keeps the 이어서 하기 card (${left.meta}) and it opens the gate`, left.shown && left.btn === '이어서 하기 · 꺼내 말하기' && left.meta === '5문장 완료 · 꺼내 말하기 5개 남음' && !/지금 문장/.test(left.summary) && !left.planNew && left.fits && v.view === 'session' && v.step === 'recall', JSON.stringify([left, v.step]));
  await b.click('#sessionHome'); await sleep(200); await b.click('#homePick'); await sleep(1500);
  await b.click(await b.ev("'#sheetArticleList .lesson-opt[data-value=\"' + homeTopicList().find((x) => x.id === learningSession.id).value + '\"]'")); await sleep(700);
  const picked = await homeCard();
  await b.click('#homeStart'); await sleep(200);
  v = await recallView(b);
  r.check(`${tag}: picking the same lesson in the lesson sheet leads to the gate too`, picked.shown && picked.btn === '이어서 하기 · 꺼내 말하기' && v.step === 'recall', JSON.stringify([picked, v.step]));

  // 3·4. 라운드, 모두 "말했어요"
  const before = await reviewStore(b);
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#sessionNext'); await sleep(200);
  v = await recallView(b);
  r.check(`${tag}: the round opens on the 조금 달라요 chunk with meaning and blanks, no answer`, v.view === 'review' && v.card.heading === '꺼내 말하기' && v.card.progress === '꺼내 말하기 1 / 5' && v.card.prompt === all[2].meaning && v.card.cloze && !v.card.text.includes(all[2].key) && v.card.next === '정답 보기' && v.card.again === null && await b.ev('window.__spoken.length') === 0, JSON.stringify(v.card));
  r.check(`${tag}: the question card fits the width`, await b.ev(FITS));
  await b.click('#reviewNext'); await sleep(150);
  v = await recallView(b);
  r.check(`${tag}: 정답 보기 reads the chunk aloud and shows it`, v.card.item === all[2].text && JSON.stringify(await b.ev('window.__spoken.map((x) => x.text)')) === JSON.stringify([all[2].text]) && v.card.hints[0] === '복습 일정대로 다시 만나요' && v.card.hints[1] === '조금 뒤에 한 번 더 나오고, 내일 복습에 넣어요', JSON.stringify([v.card, await b.ev('window.__spoken')]));
  r.check(`${tag}: the answer card fits the width`, await b.ev(FITS));
  await b.click('[data-rv-pick=known]'); await b.click('#reviewNext');
  const order = [];
  for (let i = 1; i < 5; i++) { order.push((await recallView(b)).card.prompt); await rateCard(b, 'known'); }
  await sleep(150);
  v = await recallView(b);
  r.check(`${tag}: then the 거의 같아요 chunks in sentence order`, JSON.stringify(order) === JSON.stringify([0, 1, 3, 4].map((i) => all[i].meaning)));
  r.check(`${tag}: all said -> straight to the summary (${v.note})`, v.view === 'session' && v.step === 'done' && v.title === '레슨 완료' && v.note === '꺼내 말하기 · 5개 중 5개를 한 번에 말했어요.' && v.next === '홈으로' && v.second === '같은 레슨 다시' && v.focus === 'sessionStageTitle' && v.scroll === 0, JSON.stringify(v));
  const after = await reviewStore(b);
  r.check(`${tag}: the review schedule is untouched (3 days, interval 3, origin lesson)`, JSON.stringify(after) === JSON.stringify(before) && [0, 1, 3, 4].every((i) => after[all[i].key].due === third && after[all[i].key].interval === 3 && after[all[i].key].origin === 'lesson') && after[all[2].key].due === tomorrow);
  await open();
  r.check(`${tag}: the result is saved`, JSON.stringify(await b.ev('learningSession.recall')) === JSON.stringify({ status: 'done', total: 5, first: 5, missed: [] }));

  // 9. 다시 끝내면 관문이 또 나온다 · 5. 한 카드에서 "다시 볼래요"
  await reopenLesson(b);
  v = await recallView(b);
  r.check(`${tag}: a lesson with the round done starts over from sentence 1`, v.view === 'session' && v.step === '0' && v.status.status === '');
  await finish(['same', 'same', 'same', 'same', 'same']);
  await b.click('#sessionSecondary'); await sleep(100); await b.click('#sessionSecondary'); await sleep(150);
  const restarted = (await recallView(b)).step;
  await finish(['same', 'same', 'same', 'same', 'same']);
  v = await recallView(b);
  r.check(`${tag}: 같은 레슨 다시 -> finishing again shows the gate again`, restarted === '0' && v.step === 'recall' && v.n === 5, JSON.stringify([restarted, v.step]));
  await b.click('#sessionNext'); await sleep(150);
  for (let i = 0; i < 4; i++) await rateCard(b, 'known');
  await b.click('#reviewNext'); await b.click('[data-rv-pick=again]');
  v = await recallView(b);
  const lastLabel = v.card.next;
  await b.click('#reviewNext'); await sleep(100);
  v = await recallView(b);
  const pulled = (await reviewStore(b))[all[4].key];
  r.check(`${tag}: 다시 볼래요 adds one card (${v.card.progress}, ${v.card.again}) and pulls the chunk to tomorrow`, lastLabel === '다음 →' && v.card.progress === '꺼내 말하기 6 / 6' && v.card.again === '한 번 더' && v.card.prompt === all[4].meaning && pulled.due === tomorrow && pulled.interval === 1 && !pulled.origin, JSON.stringify([lastLabel, v.card, pulled]));
  await b.click('#reviewNext');
  v = await recallView(b);
  const hints = v.card.hints; const againTag = v.card.again;
  await b.click('[data-rv-pick=again]'); await b.click('#reviewNext'); await sleep(150);
  v = await recallView(b);
  r.check(`${tag}: failing the repeated card does not add another; the summary says so`, hints[1] === '내일 복습에서 다시 만나요' && againTag === '한 번 더' && v.view === 'session' && v.step === 'done' && v.note === '꺼내 말하기 · 5개 중 4개를 한 번에 말했어요. 못 말한 덩어리는 내일 복습에 나와요.' && (await reviewStore(b))[all[4].key].count === pulled.count, JSON.stringify([hints, v.note]));
  r.check(`${tag}: the 3-days-later count leaves out the missed chunk`, (await text(b, '#sessionKeptNote')) === '잘 따라 한 핵심 덩어리 4개는 3일 뒤부터 복습에 나와요.' && JSON.stringify(await b.ev('learningSession.recall.missed')) === JSON.stringify([all[4].text]));
  await open(); await b.ev('drawLearningSession(); true');
  r.check(`${tag}: the missed list survives a reload`, /덩어리 4개는/.test(await text(b, '#sessionKeptNote')));

  // 이미 복습 일정이 있던 덩어리: 멀면 내일로 당기고, 졸업했으면 되살리고, 오늘이면 그대로 둔다
  await fresh(); await finish(['same', 'same', 'same', 'same', 'same']);
  await b.ev(`(() => { const keys = ${JSON.stringify(all.map((x) => x.key))}; const s = readJsonObject(reviewStorageKey()); keys.slice(0, 3).forEach((k) => { delete s[k].origin; }); Object.assign(s[keys[0]], { interval: 7, due: dateKeyAfter(7) }); Object.assign(s[keys[1]], { interval: 14, due: dateKeyAfter(20), retired: true }); Object.assign(s[keys[2]], { interval: 3, due: todayKey() }); localStorage.setItem(reviewStorageKey(), JSON.stringify(s)); })()`);
  await b.click('#sessionNext'); await sleep(150);
  for (let i = 0; i < 10; i++) await rateCard(b, 'again');
  await sleep(150);
  v = await recallView(b);
  const pulledAll = await reviewStore(b);
  const today = await b.ev('todayKey()');
  r.check(`${tag}: 다시 볼래요 pulls a 7-days-later item to tomorrow, revives a retired one, leaves today's as is`, [0, 1].every((i) => pulledAll[all[i].key].due === tomorrow && pulledAll[all[i].key].interval === 1 && !pulledAll[all[i].key].retired) && pulledAll[all[2].key].due === today && pulledAll[all[2].key].interval === 3, JSON.stringify(pulledAll));
  r.check(`${tag}: all missed -> no 3-days line (${v.note})`, v.step === 'done' && v.note === '꺼내 말하기 · 5개 중 0개를 한 번에 말했어요. 못 말한 덩어리는 내일 복습에 나와요.' && (await text(b, '#sessionKeptNote')) === null);

  // 6. 도중에 홈으로 → 관문, 보통 복습은 보통대로
  await fresh(); await finish(['same', 'same', 'same', 'same', 'same']);
  await b.click('#sessionNext'); await sleep(150); await rateCard(b, 'again');
  await b.click('#reviewHome'); await sleep(250);
  const home = (await homeInfo(b)).home;
  await b.ev("(() => { const s = readJsonObject(reviewStorageKey()); Object.values(s).forEach((e) => { e.due = todayKey(); }); localStorage.setItem(reviewStorageKey(), JSON.stringify(s)); renderHome(); })()");
  const due = await b.ev('dueReviewItems().map((x) => x.key)');
  await b.click('#reviewStart'); await sleep(200);
  v = await recallView(b);
  const plain = v.card;
  for (let i = 0; i < 5; i++) await rateCard(b, 'known');
  v = await recallView(b);
  const store = await reviewStore(b);
  r.check(`${tag}: the ordinary review stays ordinary (${plain.progress}), raises intervals and has its end screen`, home && plain.heading === '오늘 복습' && plain.progress === '복습 1 / 5' && v.view === 'review' && v.card.phase === 'end' && v.card.title === '복습 끝' && due.length === 5 && store[all[0].key].interval === 3 && [1, 2, 3, 4].every((i) => store[all[i].key].interval === 7), JSON.stringify([plain, v.card, store]));
  await b.click('#reviewHome'); await sleep(200); await reopenLesson(b);
  v = await recallView(b);
  r.check(`${tag}: leaving mid-round brings the gate back`, v.view === 'session' && v.step === 'recall' && v.n === 5 && v.status.status === '');

  // 2. 건너뛰기
  await b.click('#sessionSecondary'); await sleep(150);
  v = await recallView(b);
  await b.click('#sessionNext'); await sleep(200);
  const closed = await homeCard();
  r.check(`${tag}: after skipping, home no longer offers the finished lesson`, !closed.shown);
  await b.click('#homeStart'); await sleep(200);
  r.check(`${tag}: 건너뛰고 마치기 -> summary without the recall line`, v.step === 'done' && v.note === null && v.next === '홈으로' && v.second === '같은 레슨 다시' && v.focus === 'sessionStageTitle', JSON.stringify(v));
  await open(); await reopenLesson(b);
  v = await recallView(b);
  r.check(`${tag}: a skipped lesson starts over, no gate`, v.view === 'session' && v.step === '0' && await b.ev('learningSession.done.length') === 0);

  // 복습을 열지 않은 채 숨은 복습 버튼이 눌려도 예외가 없다
  const errorsBefore = b.errors.length;
  await b.click('#reviewNext'); await b.ev("drawReview(); reviewSession.phase = 'reveal'; document.querySelector('#reviewBody').innerHTML = '<button data-rv-pick=known></button>'; document.querySelector('#reviewBody button').click(); document.querySelector('#reviewNext').click(); document.querySelector('#reviewBody').innerHTML = ''; true"); await sleep(100);
  r.check(`${tag}: review handlers ignore an empty queue`, b.errors.length === errorsBefore && await b.ev("reviewSession.items.length === 0 && appView === 'session'"), b.errors.join(' | '));

  // 이 기능 전에 끝낸 레슨: 관문 없이 예전처럼 다시 시작
  await finish(['same', 'same', 'same', 'same', 'same']);
  await b.ev("(() => { const k = learningSessionStorageKey(); const s = readJsonObject(k); Object.values(s).forEach((x) => { delete x.recall; }); localStorage.setItem(k, JSON.stringify(s)); })()");
  await open();
  r.check(`${tag}: a lesson finished before this feature has no gate`, await b.ev("learningSession.recall.status === 'skipped' && sessionFinished() && !sessionRecallOpen()"));

  // 8. 뜻이 있는 덩어리가 없는 레슨(실제 레슨에는 없어서 뜻만 안내 문구로 바꾼다)
  await b.ev('localStorage.clear(); true'); await open();
  await b.ev('lessons().forEach((l) => { l.meaning = GENERIC_CHUNK_MEANING; }); true');
  await b.click('#homeStart'); await sleep(200); await finish(['same', 'diff', 'same', 'same', 'same']);
  v = await recallView(b);
  r.check(`${tag}: no chunk with a meaning -> straight to the summary`, v.step === 'done' && v.n === 0 && v.note === null && v.second === '같은 레슨 다시', JSON.stringify(v));

  // 7. 긴 레슨은 6개까지. 짧은 레슨만 있으면 다른 레벨의 실제 문장을 이어 붙인다.
  await b.ev('localStorage.clear(); true'); await open();
  const size = await b.ev("(() => { if (lessons().length < 7) { const extra = [2, 3].flatMap((n) => levels[n].lessons); lessons().push(...extra); renderLearningSession(); } return lessons().length; })()");
  await b.click('#homeStart'); await sleep(200);
  await finish(Array.from({ length: size }, (_, i) => i === size - 1 ? 'diff' : 'same'));
  const useful = await b.ev("new Set(lessons().filter((l) => l.meaning && l.meaning !== GENERIC_CHUNK_MEANING).map((l) => l.phrase.toLowerCase())).size");
  v = await recallView(b);
  await b.click('#sessionNext'); await sleep(150);
  const long = await recallView(b);
  r.check(`${tag}: ${size} sentences with ${useful} chunks -> 6 cards, 조금 달라요 first`, size >= 7 && useful >= 7 && v.step === 'recall' && v.n === 6 && v.next === '꺼내 말하기 6개 →' && long.card.progress === '꺼내 말하기 1 / 6' && long.card.prompt === await b.ev('lessons()[lessons().length - 1].meaning'), JSON.stringify([v.next, long.card]));
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

const only = (process.argv[2] || '').split(',').filter(Boolean);
const want = (name) => !only.length || only.includes(name);
if (want('home')) { await homeRun(1280, false); await homeRun(390, true); }
if (want('news')) { await newsRun(1280, false); await newsRun(390, true); }
if (want('daily')) { await dailyRun(1280, false); await dailyRun(390, true); }
if (want('mic')) { await micRun(1280, false); await micRun(390, true); }
if (want('narrow')) await narrowRun();
if (want('flow')) { await flowRun(1280, false); await flowRun(390, true); }
if (want('plan')) await planRun();
if (want('gist')) { await gistRun(1280, false); await gistRun(390, true); await gistRun(360, true); }
if (want('hide')) { await hideRun(1280, false); await hideRun(390, true); await hideRun(360, true); }
if (want('recall')) { await recallRun(1280, false); await recallRun(390, true); await recallRun(360, true); }
const ok = r.summary();
process.exit(ok ? 0 : 1);
