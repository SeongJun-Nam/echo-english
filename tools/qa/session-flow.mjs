// R1a session flow check. Usage: node session-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('session-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const state = (b) => b.ev("(() => ({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent, step: document.querySelector('#sessionBody').dataset.step, now: document.querySelector('#sessionSteps li.now span')?.textContent, next: document.querySelector('#sessionNext').textContent, body: document.querySelector('#sessionBody').innerText }))()");
const stored = (b) => b.ev("(() => { const k = Object.keys(localStorage).filter(k => k.startsWith('echoSession:')); return k.length ? { key: k[0], data: JSON.parse(localStorage.getItem(k[0])) } : null; })()");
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
  let s = await state(b);
  r.check(`${tag}: header shows title + 문장 1 / 5`, s.title.length > 2 && /문장 1 \/ 5/.test(s.progress), JSON.stringify(s));
  r.check(`${tag}: step 1 (듣기) current, 4 step names`, s.now === '듣기' && await b.ev("[...document.querySelectorAll('#sessionSteps li span')].map(e => e.textContent).join('·') === '듣기·확인·소리·말하기'"));
  const sentence1 = await b.ev("lessons()[0].sentence");
  const korean1 = await b.ev("lessons()[0].korean");
  r.check(`${tag}: step 1 hides sentence and translation`, !s.body.includes(sentence1) && !s.body.includes(korean1));
  r.check(`${tag}: word-count slots shown`, await b.ev("document.querySelectorAll('.ls-slots i').length") === sentence1.split(/\s+/).length);
  r.check(`${tag}: textarea attrs off`, await b.ev("(() => { const t = document.querySelector('#sessionTyped'); return t.getAttribute('autocomplete') === 'off' && t.getAttribute('autocorrect') === 'off' && t.getAttribute('autocapitalize') === 'off' && t.spellcheck === false; })()"));
  const before = b.errors.length;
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
  r.check(`${tag}: placeholder for 소리/말하기 + 다음 문장`, s.now === '소리' && /다음 단계에서 열려요/.test(s.body) && s.next === '다음 문장 →', JSON.stringify(s).slice(0, 200));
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
  for (let i = 0; i < 3; i++) { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); }
  s = await state(b);
  r.check(`${tag}: all sentences done -> 레슨 완료`, /레슨 완료/.test(s.body) && s.next === '처음부터 다시' && s.step === 'done', JSON.stringify(s).slice(0, 200));
  const act1 = await activityTotal(b);
  r.check(`${tag}: activity recorded once per sentence (total ${act1})`, act1 === 50);
  r.check(`${tag}: streak >= 1`, (await b.ev("calculateStudyStreak(loadStudyActivity())")) >= 1);
  await b.open(); await b.ev(STUB);
  s = await state(b);
  r.check(`${tag}: reload keeps 레슨 완료`, s.step === 'done');
  // layout checks
  const lay = await b.ev(`(() => { const d = document.documentElement; return { overflowX: d.scrollWidth - d.clientWidth, minFont: Math.min(...[...document.querySelectorAll('#learningSession *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize))) }; })()`);
  r.check(`${tag}: no horizontal overflow, min font >= 11 (${lay.minFont})`, lay.overflowX <= 0 && lay.minFont >= 11, JSON.stringify(lay));
  // restart
  await b.click('#sessionNext');
  s = await state(b);
  r.check(`${tag}: 처음부터 다시 resets to sentence 1`, /문장 1 \/ 5/.test(s.progress) && s.step === '0');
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
  s = await state(b);
  r.check(`${tag}: next sentence 2 and synced old panel`, new RegExp(`문장 2 / ${total}`).test(s.progress) && (await b.ev("currentSentence")) === 1 && (await b.ev("document.querySelector('#dailySentenceCounter').textContent")).startsWith('2'));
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
  r.check(`${tag}: 이어서 학습 scrolls session into view (top=${y})`, y >= -4 && y < 200 && await b.ev("document.activeElement?.id") === 'sessionNext');
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

await newsRun(1280, false);
await newsRun(390, true);
await dailyRun(1280, false);
await dailyRun(390, true);
const ok = r.summary();
process.exit(ok ? 0 : 1);
