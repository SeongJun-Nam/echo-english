// 내장 레슨만 있는 빌드(content/news 없음)의 뉴스 흐름 검사. 매일 만든 새 기사가 있는 빌드는 news-daily-flow.mjs로 확인한다.
// 뉴스 레슨 흐름(서버 없는 배포와 같은 조건): 내장 뉴스 레슨 목록, 카테고리 필터, 레슨 전환, 레벨 유지, 새로고침 유지,
// 레슨별 진도, 원음 도구, 레벨 비교, 레슨 데이터 무결성. 로컬 정적 서버(:8765, /api 없음) 또는 ECHO_URL 필요.
// Usage (repo root): node tools/qa/news-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('news-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const BIKE = 'bundled:city-bike-lanes';
const TAMPONS = 'bundled:biodegradable-tampons';
const home = (b) => b.ev("({ title: document.querySelector('#todayTitle').textContent, kicker: document.querySelector('#todayKicker').textContent, btn: document.querySelector('#homeStart').textContent, id: learningSession.id, base: selectedArticleBase, stored: localStorage.getItem('echoArticleBase'), s0: lessons()[0].sentence, n: lessons().length })");
const sheetItems = (b) => b.ev("[...document.querySelectorAll('#sheetArticleList .lesson-opt')].map((e) => ({ value: e.dataset.value, title: e.querySelector('b').textContent, meta: e.querySelector('span')?.textContent || '', pressed: e.getAttribute('aria-pressed') === 'true' }))");
async function setCategory(b, value) { await b.ev(`(() => { const c = document.querySelector('#categorySelect'); c.value = ${JSON.stringify(value)}; c.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(350); }
async function openSheet(b) { if (!(await b.ev("document.querySelector('#lessonSheet').open"))) { await b.click('#homePick'); await sleep(300); } }
async function pick(b, base) { await openSheet(b); await setCategory(b, 'all'); await b.click(`#sheetArticleList [data-value="${base}"]`); await sleep(500); }
async function pickLevel(b, level) { await openSheet(b); await b.click(`.sheet-levels [data-level="${level}"]`); await sleep(500); await b.click('#closeLessonSheet'); await sleep(250); }
async function finishSentence(b) { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click('[data-self=same]'); await b.click('#sessionNext'); }
const words = (s) => s.replace(/[.,]/g, '').split(/\s+/).filter(Boolean).length;

async function run(width, touch) {
  const tag = `news@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: touch ? 844 : 900, touch });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open();
  await b.ev(STUB);

  // ---- offline catalog ----
  r.check(`${tag}: no /api server here (serverApiAvailable === false)`, await b.ev("serverApiAvailable === false"));
  let h = await home(b);
  r.check(`${tag}: default lesson is the bundled tampons article (${h.title})`, h.base === TAMPONS && h.title === 'Biodegradable tampons');
  await b.click('#homePick'); await sleep(300);
  let items = await sheetItems(b);
  r.check(`${tag}: lesson sheet lists >= 7 news lessons (${items.length}), tampons first and selected`, items.length >= 7 && items[0].value === TAMPONS && items[0].pressed && items.filter((i) => i.pressed).length === 1);
  r.check(`${tag}: every list item shows category · 문장 수 · source (${items.map((i) => i.meta).slice(0, 2).join(' / ')})`, items.every((i) => /^.+ · 5문장 · (Echo 자체 제작 레슨|News in Levels 기사 · 원음 있음)$/.test(i.meta)));
  const ctl = await b.ev("({ cat: !!document.querySelector('#categorySelect').offsetParent && !document.querySelector('#categorySelect').disabled, opts: document.querySelector('#categorySelect').options.length, refreshVisible: !!document.querySelector('#refreshCatalog').offsetParent, hiddenSelect: !document.querySelector('#articleSelect').offsetParent, status: document.querySelector('#catalogStatus').textContent, disabledVisible: [...document.querySelectorAll('select')].filter((s) => s.offsetParent && s.disabled).length, oneOption: [...document.querySelectorAll('select')].filter((s) => s.offsetParent && s.options.length < 2).length })");
  r.check(`${tag}: 카테고리 select enabled with ${ctl.opts} options, ↻ 새로고침 hidden, no visible disabled / single-option select (${JSON.stringify(ctl)})`, ctl.cat && ctl.opts === 6 && !ctl.refreshVisible && ctl.hiddenSelect && ctl.disabledVisible === 0 && ctl.oneOption === 0);
  r.check(`${tag}: status line is honest and counts the lessons (${ctl.status})`, new RegExp(`내장 뉴스 레슨 ${items.length}개 중에서 골라요`).test(ctl.status));

  // ---- category filter ----
  const counts = {};
  for (const [cat, min] of [['news', 2], ['economy', 2], ['sport', 1], ['health', 1], ['science', 2], ['all', items.length]]) {
    await setCategory(b, cat);
    const list = await sheetItems(b);
    counts[cat] = list.length;
    const allMatch = cat === 'all' || list.every((i) => i.meta.startsWith({ news: '시사', economy: '경제', sport: '스포츠', health: '건강·의학', science: '과학·기술' }[cat]));
    r.check(`${tag}: category ${cat} -> ${list.length} lessons (>= ${min}), all labelled for that category`, list.length >= min && allMatch && (cat === 'all' || list.length < items.length));
  }
  await setCategory(b, 'sport');
  const sportStatus = await b.ev("document.querySelector('#catalogStatus').textContent");
  r.check(`${tag}: filtering does not switch the lesson silently (still tampons) and status names the category (${sportStatus})`, (await home(b)).base === TAMPONS && /스포츠 내장 뉴스 레슨 \d+개/.test(sportStatus));

  // ---- choose a lesson ----
  await pick(b, BIKE);
  h = await home(b);
  r.check(`${tag}: choosing a lesson closes the sheet and updates the home card (${h.title} / ${h.kicker})`, !(await b.ev("document.querySelector('#lessonSheet').open")) && h.title === 'A small city opens new bike lanes' && /뉴스 원문 · Level 1/.test(h.kicker) && h.id === `news|${BIKE}|L1` && h.btn === '레슨 시작');
  r.check(`${tag}: persisted echoArticleBase = ${h.stored}`, h.stored === BIKE && h.base === BIKE);
  await b.click('#homeStart'); await sleep(250);
  const sess = await b.ev("({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent })");
  r.check(`${tag}: session header shows the lesson (${sess.title} · ${sess.progress})`, sess.title === 'A small city opens new bike lanes' && /문장 1 \/ 5 · Level 1/.test(sess.progress));
  await b.click('#sessionNext'); await sleep(150);
  const body = await b.ev("document.querySelector('#sessionBody').innerText");
  r.check(`${tag}: 확인 step shows that lesson's first sentence + Korean + chunk`, body.includes(h.s0) && body.includes('새 자전거 도로') && /bike lanes/i.test(body));
  await b.click('#sessionHome'); await sleep(250);

  // ---- level change keeps the lesson ----
  for (const level of [2, 3]) {
    await pickLevel(b, level);
    h = await home(b);
    const first = await b.ev("lessons()[0].sentence");
    r.check(`${tag}: Level ${level} keeps the lesson (${h.title}), id ends L${level}, new sentences (${first.slice(0, 40)}…)`, h.title === 'A small city opens new bike lanes' && h.base === BIKE && h.id === `news|${BIKE}|L${level}` && first === await b.ev(`ECHO_NEWS_LESSONS[${JSON.stringify(BIKE)}].levels[${level}][0][0]`) && /Level \d/.test(h.kicker) && h.kicker.endsWith(`Level ${level}`));
  }
  await pickLevel(b, 1);

  // ---- progress is separate per lesson ----
  await b.click('#homeStart'); await sleep(200);
  await finishSentence(b); await sleep(150);
  await b.click('#sessionHome'); await sleep(250);
  h = await home(b);
  r.check(`${tag}: bike lanes progress saved (${h.btn})`, /이어서 하기 · 2번째 문장/.test(h.btn));
  await pick(b, TAMPONS);
  h = await home(b);
  r.check(`${tag}: another lesson starts fresh (${h.title}: ${h.btn}, id ${h.id})`, h.title === 'Biodegradable tampons' && h.btn === '레슨 시작' && h.id === `news|bundled|L1`);
  await pick(b, 'bundled:youth-football-final');
  h = await home(b);
  r.check(`${tag}: third lesson also fresh (${h.btn})`, h.btn === '레슨 시작' && h.id === 'news|bundled:youth-football-final|L1');
  await pick(b, BIKE);
  h = await home(b);
  r.check(`${tag}: back to bike lanes resumes at sentence 2 (${h.btn})`, /이어서 하기 · 2번째 문장/.test(h.btn));

  // ---- reload keeps the selected lesson ----
  await pick(b, 'bundled:school-weather-station');
  await b.open(); await b.ev(STUB);
  h = await home(b);
  r.check(`${tag}: reload keeps the selected lesson (${h.title}, stored ${h.stored})`, h.title === 'Students build a small weather station' && h.base === 'bundled:school-weather-station' && h.stored === h.base);
  await b.click('#homePick'); await sleep(300);
  items = await sheetItems(b);
  r.check(`${tag}: after reload the sheet still lists all lessons with the selected one pressed`, items.length >= 7 && items.filter((i) => i.pressed).map((i) => i.value).join() === 'bundled:school-weather-station');
  await b.click('#closeLessonSheet'); await sleep(250);

  // ---- 기사 원음 tool + source line ----
  await pick(b, BIKE);
  await b.click('#homePick'); await sleep(300);
  const srcEcho = await b.ev("({ link: !!document.querySelector('#sourceLink').offsetParent, note: document.querySelector('#echoSourceNote').offsetParent ? document.querySelector('#echoSourceNote').textContent : '' })");
  r.check(`${tag}: Echo lesson shows 'Echo 자체 제작 레슨' source line, no News in Levels link (${srcEcho.note})`, !srcEcho.link && /Echo 자체 제작 레슨/.test(srcEcho.note));
  await b.click('#closeLessonSheet'); await sleep(250);
  await b.click('#homeStart'); await sleep(200);
  await b.click('#sessionTools'); await sleep(250);
  r.check(`${tag}: 기사 원음 tool hidden for the Echo lesson`, await b.ev("document.querySelector('.practice-switch [data-tool=audio]').hidden && !document.querySelector('.practice-switch [data-tool=audio]').offsetParent && !sessionMoreItems().some(([key]) => key === 'audio')"));

  // ---- 레벨 비교 with the same story ----
  await b.click('[data-tool=compare]'); await sleep(250);
  const cmp = async () => b.ev("({ label: document.querySelector('#compareLabel').textContent, title: document.querySelector('#practiceTitle').textContent, cards: [...document.querySelectorAll('.level-grid article p')].map((p) => p.textContent), small: [...document.querySelectorAll('.level-grid article small')].map((p) => p.textContent), nav: !!document.querySelector('#compareNav').offsetParent, swap: !!document.querySelector('#swapNote').offsetParent, note: document.querySelector('#compareNote').textContent, intro: document.querySelectorAll('#compareView .compare-intro, #compareView h3, #compareView .comparison-badge').length })");
  let c = await cmp();
  const rows = await b.ev(`ECHO_NEWS_LESSONS[${JSON.stringify(BIKE)}].levels`);
  // compare opens at the session's current sentence (checked again below), which earlier steps have already moved on
  const n0 = rows[1].length, k0 = Math.max(0, parseInt(c.label.replace(/^문장\s*/, ''), 10) - 1), at = (d) => (k0 + d + n0) % n0;
  r.check(`${tag}: 레벨 비교 shows the current sentence of Levels 1·2·3 of the same lesson (${c.label})`, c.label === `문장 ${k0 + 1} / ${n0}` && [1, 2, 3].every((l, i) => c.cards[i] === rows[l][k0][0]) && c.title === '같은 기사, 레벨별 문장' && c.nav);
  r.check(`${tag}: 레벨 비교 has no duplicated inner heading/badge, no '적당함' meta, shows the chunk phrase, no swap note for this lesson`, c.intro === 0 && c.small.every((s, i) => s.startsWith('핵심 덩어리 · ') && s.includes(rows[i + 1][k0][2]) && !/적당함|쉬움|어려움/.test(s)) && !c.swap && /길어지고 단어가 바뀌어요/.test(c.note));
  await b.click('#compareNext'); await sleep(150);
  c = await cmp();
  r.check(`${tag}: 다음 문장 -> next sentence across all levels (${c.label})`, c.label === `문장 ${at(1) + 1} / ${n0}` && [1, 2, 3].every((l, i) => c.cards[i] === rows[l][at(1)][0]));
  await b.click('#comparePrev'); await b.click('#comparePrev'); await sleep(150);
  c = await cmp();
  r.check(`${tag}: 이전 문장 twice -> one before the start, wrapping at the ends (${c.label})`, c.label === `문장 ${at(-1) + 1} / ${n0}` && c.cards[0] === rows[1][at(-1)][0]);
  await b.click('#practiceBack'); await sleep(250);
  await b.click('#sessionHome'); await sleep(250);
  // compare starts at the session's current sentence
  await b.click('#homeStart'); await sleep(200);
  await b.click('#sessionTools'); await sleep(250);
  await b.click('[data-tool=compare]'); await sleep(250);
  c = await cmp();
  r.check(`${tag}: 레벨 비교 starts at the session's current sentence (${c.label})`, c.label === '문장 2 / 5');
  await b.click('#practiceBack'); await sleep(250);
  await b.click('#sessionHome'); await sleep(250);

  // the tampons lesson keeps its audio tool, source link, and swap formula
  await pick(b, TAMPONS);
  await b.click('#homePick'); await sleep(300);
  const srcNil = await b.ev("({ link: !!document.querySelector('#sourceLink').offsetParent, note: !!document.querySelector('#echoSourceNote').offsetParent })");
  r.check(`${tag}: tampons lesson keeps the News in Levels source link (no Echo note)`, srcNil.link && !srcNil.note);
  await b.click('#closeLessonSheet'); await sleep(250);
  await b.click('#homeStart'); await sleep(200);
  await b.click('#sessionTools'); await sleep(250);
  r.check(`${tag}: 기사 원음 tool present for the tampons lesson`, await b.ev("!document.querySelector('.practice-switch [data-tool=audio]').hidden && !!document.querySelector('.practice-switch [data-tool=audio]').offsetParent && sessionMoreItems().some(([key]) => key === 'audio')"));
  await b.click('[data-tool=compare]'); await sleep(250);
  c = await cmp();
  const swap = await b.ev("({ visible: !!document.querySelector('#swapNote').offsetParent, items: [...document.querySelectorAll('#swapNote .swap-chain em')].length, arrows: document.querySelectorAll('#swapNote .swap-chain b').length, rowTop: [...document.querySelectorAll('#swapNote .swap-chain > *')].map((e) => Math.round(e.getBoundingClientRect().top)) })");
  r.check(`${tag}: tampons 바꿔 말하기 공식 shown as a → b → c chain (${swap.items} items)`, swap.visible && swap.items === 3 && swap.arrows === 2);
  await b.click('#practiceBack'); await sleep(250);
  await b.click('#sessionHome'); await sleep(250);

  // ---- data integrity (all built-in lessons) ----
  const data = await b.ev(`(() => {
    const issues = []; const keysOf = (o) => Object.keys(o).sort().join();
    const lessonKeys = keysOf(newsLevelSeeds[1].lessons[0]);
    const lim = { 1: [5, 11], 2: [9, 16], 3: [13, 23] };
    const cats = contentModes.news.categories.map(([v]) => v).filter((v) => v !== 'all');
    const used = new Set();
    const lessonsToCheck = Object.entries(ECHO_NEWS_LESSONS).map(([base, l]) => ({ base, title: l.title, category: l.category, levels: { 1: l.levels[1].map(echoLessonFromRow), 2: l.levels[2].map(echoLessonFromRow), 3: l.levels[3].map(echoLessonFromRow) } }));
    lessonsToCheck.push({ base: 'tampons', title: 't', category: 'science', levels: { 1: newsLevelSeeds[1].lessons, 2: newsLevelSeeds[2].lessons, 3: newsLevelSeeds[3].lessons }, seed: true });
    let sentences = 0;
    lessonsToCheck.forEach((l) => {
      if (!l.title || !l.base.startsWith(l.seed ? 'tampons' : 'bundled:')) issues.push('id/title ' + l.base);
      if (!cats.includes(l.category)) issues.push('category ' + l.base + ' ' + l.category);
      used.add(l.category);
      [1, 2, 3].forEach((lv) => {
        if (!l.seed && l.levels[lv].length !== 5) issues.push('count ' + l.base + ' L' + lv + ' ' + l.levels[lv].length);
        l.levels[lv].forEach((e, i) => {
          sentences++;
          const at = l.base + ' L' + lv + ' #' + (i + 1);
          if (keysOf(e) !== lessonKeys) issues.push('shape ' + at + ' ' + keysOf(e));
          ['sentence', 'korean', 'phrase', 'meaning', 'sound'].forEach((f) => { if (typeof e[f] !== 'string' || !e[f].trim()) issues.push('empty ' + f + ' ' + at); });
          if (!Array.isArray(e.examples) || e.examples.length < 2 || e.examples.some((x) => x.length !== 2 || !x[0].trim() || !x[1].trim())) issues.push('examples ' + at);
          if (!e.sentence.toLowerCase().includes(e.phrase.toLowerCase())) issues.push('phrase not in sentence ' + at + ' [' + e.phrase + ']');
          if (!l.seed) { const w = e.sentence.replace(/[.,]/g, '').split(/\\s+/).filter(Boolean).length; if (w < lim[lv][0] || w > lim[lv][1]) issues.push('words ' + w + ' ' + at); }
          if (!/[가-힣]/.test(e.korean) || !/[가-힣]/.test(e.meaning) || !/[가-힣]/.test(e.sound)) issues.push('korean ' + at);
        });
      });
    });
    const missing = cats.filter((c) => !used.has(c));
    return { issues, lessons: lessonsToCheck.length, echo: Object.keys(ECHO_NEWS_LESSONS).length, sentences, missing };
  })()`);
  r.check(`${tag}: data: ${data.echo} Echo lessons (+ tampons) = ${data.lessons} lessons, ${data.sentences} sentences; same shape, all fields non-empty, phrase inside sentence, word counts graded by level, Korean text present ${JSON.stringify(data.issues.slice(0, 5))}`, data.issues.length === 0 && data.echo >= 6);
  r.check(`${tag}: data: every news category has at least one lesson (missing: ${JSON.stringify(data.missing)})`, data.missing.length === 0);

  // ---- editing never mutates the seed data ----
  const seedSafe = await b.ev(`(async () => {
    const before = JSON.stringify(ECHO_NEWS_LESSONS) + JSON.stringify(newsLevelSeeds);
    await chooseLearningContent(${JSON.stringify(BIKE)});
    levels[1].lessons[0].sentence = 'CHANGED'; levels[1].lessons[0].examples[0][0] = 'CHANGED';
    await chooseLearningContent('bundled:school-lunch-garden');
    const cleanGarden = lessons()[0].sentence !== 'CHANGED';
    await chooseLearningContent(${JSON.stringify(TAMPONS)});
    levels[1].lessons[0].sentence = 'CHANGED';
    await chooseLearningContent(${JSON.stringify(BIKE)});
    await chooseLearningContent(${JSON.stringify(TAMPONS)});
    const cleanTampons = lessons()[0].sentence.startsWith('The European');
    return cleanGarden && cleanTampons && before === JSON.stringify(ECHO_NEWS_LESSONS) + JSON.stringify(newsLevelSeeds);
  })()`);
  r.check(`${tag}: switching lessons deep-copies (edited levels never change ECHO_NEWS_LESSONS / newsLevelSeeds)`, seedSafe === true);

  r.check(`${tag}: no exceptions (${b.errors.length})`, b.errors.length === 0, b.errors.join(' | ').slice(0, 300));
  await b.close();
}

await run(1280, false);
await run(390, true);
process.exit(r.summary() ? 0 : 1);
