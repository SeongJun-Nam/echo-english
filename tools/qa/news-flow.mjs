// 매일 만든 기사 목록이 없는 빌드(content/news 없음)의 뉴스 흐름 검사: 앱에 든 기사 1개(비상용)만 보인다.
// 매일 만든 새 기사가 있는 빌드는 news-daily-flow.mjs로 확인한다. 자체 제작 레슨은 2026-11-27에 지웠다.
// 확인: 비상용 목록, 카테고리 필터, 지운 옛 레슨이 저장돼 있어도 비상용 기사로 열림, 레벨 유지, 진도·새로고침 유지,
// 원음 도구·출처 링크, 레벨 비교, 데이터 무결성. 로컬 정적 서버(:8765, /api 없음) 또는 ECHO_URL 필요.
// Usage (repo root): node tools/qa/news-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('news-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const TAMPONS = 'bundled:biodegradable-tampons';
const home = (b) => b.ev("({ title: document.querySelector('#todayTitle').textContent, kicker: document.querySelector('#todayKicker').textContent, btn: document.querySelector('#homeStart').textContent, id: learningSession.id, base: selectedArticleBase, stored: localStorage.getItem('echoArticleBase'), s0: lessons()[0].sentence, n: lessons().length })");
const sheetItems = (b) => b.ev("[...document.querySelectorAll('#sheetArticleList .lesson-opt')].map((e) => ({ value: e.dataset.value, title: e.querySelector('b').textContent, meta: e.querySelector('span')?.textContent || '', pressed: e.getAttribute('aria-pressed') === 'true' }))");
async function setCategory(b, value) { await b.ev(`(() => { const c = document.querySelector('#categorySelect'); c.value = ${JSON.stringify(value)}; c.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(350); }
async function openSheet(b) { if (!(await b.ev("document.querySelector('#lessonSheet').open"))) { await b.click('#homePick'); await sleep(300); } }
async function pickLevel(b, level) { await openSheet(b); await b.click(`.sheet-levels [data-level="${level}"]`); await sleep(500); await b.click('#closeLessonSheet'); await sleep(250); }
async function finishSentence(b) { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click('[data-self=same]'); await b.click('#sessionNext'); }

async function run(width, touch) {
  const tag = `news@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: touch ? 844 : 900, touch });
  await b.open();
  // 지운 자체 제작 레슨을 고른 채 저장된 사용자도 오류 없이 비상용 기사로 열려야 한다.
  await b.ev("localStorage.clear(); localStorage.setItem('echoArticleBase', 'bundled:city-bike-lanes'); true");
  await b.open();
  await b.ev(STUB);

  // ---- 비상용 목록 ----
  r.check(`${tag}: no /api server here (serverApiAvailable === false)`, await b.ev("serverApiAvailable === false"));
  r.check(`${tag}: removed original lessons are gone from the app`, await b.ev("typeof ECHO_NEWS_LESSONS === 'undefined' && !document.querySelector('#echoSourceNote')"));
  let h = await home(b);
  r.check(`${tag}: a stored removed lesson falls back to the bundled tampons article (${h.title}, stored ${h.stored})`, h.base === TAMPONS && h.title === 'Biodegradable tampons' && h.stored === TAMPONS);
  const topics = await b.ev("[...document.querySelectorAll('#homeTopics .topic-card')].map((c) => c.dataset.topic)");
  r.check(`${tag}: home news topics show only the bundled article (${topics.join()})`, topics.length === 1 && topics[0] === TAMPONS);
  await b.click('#homePick'); await sleep(300);
  let items = await sheetItems(b);
  r.check(`${tag}: lesson sheet lists only the bundled article, selected (${items.length})`, items.length === 1 && items[0].value === TAMPONS && items[0].pressed);
  r.check(`${tag}: list item shows category · 문장 수 · source (${items[0]?.meta})`, /^과학·기술 · 5문장 · News in Levels 기사 · 원음 있음$/.test(items[0]?.meta || ''));
  const ctl = await b.ev("({ cat: !!document.querySelector('#categorySelect').offsetParent && !document.querySelector('#categorySelect').disabled, opts: document.querySelector('#categorySelect').options.length, refreshVisible: !!document.querySelector('#refreshCatalog').offsetParent, hiddenSelect: !document.querySelector('#articleSelect').offsetParent, status: document.querySelector('#catalogStatus').textContent, disabledVisible: [...document.querySelectorAll('select')].filter((s) => s.offsetParent && s.disabled).length })");
  r.check(`${tag}: 카테고리 select enabled with ${ctl.opts} options, ↻ 새로고침 hidden (${JSON.stringify(ctl)})`, ctl.cat && ctl.opts === 6 && !ctl.refreshVisible && ctl.hiddenSelect && ctl.disabledVisible === 0);
  r.check(`${tag}: status line says the daily list is not here yet (${ctl.status})`, /새 기사 목록을 아직 받지 못해 앱에 든 기사 1개/.test(ctl.status));

  // ---- 카테고리 필터 ----
  for (const [cat, n] of [['science', 1], ['sport', 0], ['all', 1]]) {
    await setCategory(b, cat);
    const list = await sheetItems(b);
    r.check(`${tag}: category ${cat} -> ${list.length} lessons (expected ${n})`, list.length === n);
  }
  await setCategory(b, 'sport');
  r.check(`${tag}: filtering does not switch the lesson silently (still tampons)`, (await home(b)).base === TAMPONS);
  await setCategory(b, 'all');
  await b.click('#closeLessonSheet'); await sleep(250);

  // ---- 레벨 변경은 같은 기사 유지 ----
  for (const level of [2, 3]) {
    await pickLevel(b, level);
    h = await home(b);
    const first = await b.ev("lessons()[0].sentence");
    r.check(`${tag}: Level ${level} keeps the article (${h.title}), id ends L${level}`, h.base === TAMPONS && h.id === `news|bundled|L${level}` && first === await b.ev(`newsLevelSeeds[${level}].lessons[0].sentence`) && h.kicker.endsWith(`Level ${level}`));
  }
  await pickLevel(b, 1);

  // ---- 진도 저장과 새로고침 ----
  await b.click('#homeStart'); await sleep(250);
  const sess = await b.ev("({ title: document.querySelector('#sessionTitle').textContent, progress: document.querySelector('#sessionProgress').textContent })");
  r.check(`${tag}: session header shows the article (${sess.title} · ${sess.progress})`, /문장 1 \/ 5 · Level 1/.test(sess.progress));
  await finishSentence(b); await sleep(150);
  await b.click('#sessionHome'); await sleep(250);
  h = await home(b);
  r.check(`${tag}: progress saved (${h.btn})`, /이어서 하기 · 2번째 문장/.test(h.btn));
  await b.open(); await b.ev(STUB);
  h = await home(b);
  r.check(`${tag}: reload keeps the article and progress (${h.title} · ${h.btn})`, h.base === TAMPONS && /이어서 하기 · 2번째 문장/.test(h.btn));

  // ---- 출처 링크·원음 도구·레벨 비교 ----
  await b.click('#homePick'); await sleep(300);
  r.check(`${tag}: the article shows its News in Levels source link`, await b.ev("!!document.querySelector('#sourceLink').offsetParent"));
  await b.click('#closeLessonSheet'); await sleep(250);
  await b.click('#homeStart'); await sleep(200);
  await b.click('#sessionTools'); await sleep(250);
  r.check(`${tag}: 기사 원음 tool present`, await b.ev("!document.querySelector('.practice-switch [data-tool=audio]').hidden && !!document.querySelector('.practice-switch [data-tool=audio]').offsetParent && sessionMoreItems().some(([key]) => key === 'audio')"));
  await b.click('[data-tool=compare]'); await sleep(250);
  const c = await b.ev("({ label: document.querySelector('#compareLabel').textContent, cards: [...document.querySelectorAll('.level-grid article p')].map((p) => p.textContent) })");
  const rows = await b.ev("[1, 2, 3].map((l) => newsLevelSeeds[l].lessons[1].sentence)");
  r.check(`${tag}: 레벨 비교 starts at the session's current sentence with Levels 1·2·3 (${c.label})`, /^문장 2 \/ \d+$/.test(c.label) && rows.every((s, i) => c.cards[i] === s));
  const swap = await b.ev("({ visible: !!document.querySelector('#swapNote').offsetParent, items: document.querySelectorAll('#swapNote .swap-chain em').length, arrows: document.querySelectorAll('#swapNote .swap-chain b').length })");
  r.check(`${tag}: 바꿔 말하기 공식 shown as a → b → c chain (${swap.items} items)`, swap.visible && swap.items === 3 && swap.arrows === 2);
  await b.click('#practiceBack'); await sleep(250);
  await b.click('#sessionHome'); await sleep(250);

  // ---- 데이터 무결성 ----
  const data = await b.ev(`(() => {
    const issues = []; const keysOf = (o) => Object.keys(o).sort().join();
    const lessonKeys = keysOf(newsLevelSeeds[1].lessons[0]);
    let sentences = 0;
    [1, 2, 3].forEach((lv) => newsLevelSeeds[lv].lessons.forEach((e, i) => {
      sentences++;
      const at = 'L' + lv + ' #' + (i + 1);
      if (keysOf(e) !== lessonKeys) issues.push('shape ' + at);
      ['sentence', 'korean', 'phrase', 'meaning', 'sound'].forEach((f) => { if (typeof e[f] !== 'string' || !e[f].trim()) issues.push('empty ' + f + ' ' + at); });
      if (!e.sentence.toLowerCase().includes(e.phrase.toLowerCase())) issues.push('phrase not in sentence ' + at);
      if (!/[가-힣]/.test(e.korean)) issues.push('korean ' + at);
    }));
    return { issues, sentences };
  })()`);
  r.check(`${tag}: data: ${data.sentences} sentences, all fields present ${JSON.stringify(data.issues.slice(0, 5))}`, data.issues.length === 0 && data.sentences >= 13);

  // ---- 편집해도 원본 데이터는 그대로 ----
  const seedSafe = await b.ev(`(async () => {
    const before = JSON.stringify(newsLevelSeeds);
    levels[1].lessons[0].sentence = 'CHANGED';
    await chooseLearningContent(${JSON.stringify(TAMPONS)});
    return lessons()[0].sentence.startsWith('The European') && before === JSON.stringify(newsLevelSeeds);
  })()`);
  r.check(`${tag}: reopening the article deep-copies (edits never change newsLevelSeeds)`, seedSafe === true);

  r.check(`${tag}: no exceptions (${b.errors.length})`, b.errors.length === 0, b.errors.join(' | ').slice(0, 300));
  await b.close();
}

await run(1280, false);
await run(390, true);
process.exit(r.summary() ? 0 : 1);
