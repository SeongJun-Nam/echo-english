// Review (복습) flow check: unified due list on home, review session, scheduling dates, end screen, activity, retirement,
// profile isolation. Run from the repo root: node tools/qa/review-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('review-flow');
const STUB = "window.__spoken = []; try { speechSynthesis.speak = (u) => { window.__spoken.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 5); }; } catch (e) {} true";
const text = (b, sel) => b.ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`);
const activityTotal = (b) => b.ev("Object.values(loadStudyActivity()).reduce((a, v) => a + Number(v), 0)");
const store = (b, key) => b.ev(`JSON.parse(localStorage.getItem(${JSON.stringify(key)}) || '{}')`);
const view = (b) => b.ev("({ home: !document.querySelector('#homeView').hidden, review: !document.querySelector('#reviewSession').hidden, session: !document.querySelector('#learningSession').hidden, appBar: !document.querySelector('#appBar').hidden })");
const SENT = {
  wants: 'The European Parliament wants to find better options.',
  into: 'They are looking into using biodegradable materials.',
  work: 'Researchers are working on better ways to do this.'
};

// seeds are written through page code so dates are always relative to the browser's today
const seedGuest = `(() => {
  const ago = (n) => dateKeyAfter(-n); const mk = (o) => ({ added: ago(5), count: 1, lessonId: 'news|bundled|L1', ...o });
  localStorage.setItem(reviewStorageKey(), JSON.stringify({
    wants: mk({ text: 'wants', kind: 'word', sentence: ${JSON.stringify(SENT.wants)}, due: ago(1), interval: 1 }),
    'looking into': mk({ text: 'looking into', kind: 'chunk', sentence: ${JSON.stringify(SENT.into)}, meaning: '자세히 알아보다 / 검토하다', due: todayKey(), interval: 3 }),
    'working on': mk({ text: 'working on', kind: 'chunk', sentence: ${JSON.stringify(SENT.work)}, due: todayKey(), interval: 14 }),
    later: mk({ text: 'later', kind: 'word', sentence: 'x later y', due: dateKeyAfter(1), interval: 1 }),
    old: mk({ text: 'old', kind: 'word', sentence: 'an old one', due: ago(3), interval: 14, retired: true })
  }));
  localStorage.setItem(vocabularyStorageKey(), JSON.stringify({
    tampon: { word: 'tampon', meaning: '탐폰', partOfSpeech: '명사', due: ago(1), interval: 1, repetitions: 0, savedDates: [todayKey()] },
    plastic: { word: 'plastic', meaning: '플라스틱', due: dateKeyAfter(1), interval: 1, savedDates: [todayKey()] },
    gone: { word: 'gone', meaning: 'x', due: ago(2), interval: 14, retired: true, savedDates: [todayKey()] }
  }));
  renderHome();
})(); true`;

async function guestRun(width, touch) {
  const tag = `guest@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open(); await b.ev("localStorage.clear(); true"); await b.open(); await b.ev(STUB);
  r.check(`${tag}: no review items -> card hidden`, await b.ev("document.querySelector('#reviewPanel').hidden"));
  await b.ev(seedGuest);
  const card = await b.ev("({ hidden: document.querySelector('#reviewPanel').hidden, count: document.querySelector('#reviewCount').textContent, rows: [...document.querySelectorAll('.review-row')].map((x) => x.querySelector('b').textContent + ' | ' + x.querySelector('span').textContent), more: document.querySelector('.review-more')?.textContent, listen: [...document.querySelectorAll('.review-row button')].map((x) => x.textContent), start: document.querySelector('#reviewStart').textContent })");
  r.check(`${tag}: home card counts review items + saved words, excludes retired/future (${card.count}; ${JSON.stringify(card.rows)})`, !card.hidden && card.count === '4' && card.rows.length === 3 && card.more === '외 1개' && card.listen.every((t) => t === '듣기') && card.start === '복습 시작');
  r.check(`${tag}: rows show kind + reason`, card.rows[0].startsWith('wants | 단어 · 듣기에서 놓친 단어') && card.rows.some((x) => x.startsWith('tampon | 저장한 단어 · 사전에서 저장한 단어')));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('.review-row button');
  r.check(`${tag}: card 듣기 speaks the item`, (await b.ev('window.__spoken'))[0]?.text === 'wants');
  const act0 = await activityTotal(b);
  await b.click('#reviewStart'); await sleep(250);
  let v = await view(b);
  r.check(`${tag}: 복습 시작 opens the review session (home hidden)`, v.review && !v.home && !v.session && !v.appBar && await b.ev("document.activeElement?.id") === 'reviewStageTitle');
  r.check(`${tag}: header 복습 1 / 4 with ← 홈 and a progress bar at 0%`, (await text(b, '#reviewProgress')) === '복습 1 / 4' && await b.ev("!!document.querySelector('#reviewHome').offsetParent && document.querySelector('#reviewBarWrap').getAttribute('aria-valuenow') === '0'"));
  if (width <= 760 || touch) r.check(`${tag}: sticky foot on phones`, (await b.ev("getComputedStyle(document.querySelector('#reviewSession .ls-foot')).position")) === 'sticky');
  // --- item 1: missed word 'wants'
  let body = await text(b, '#reviewBody');
  r.check(`${tag}: listen phase hides the text (no 'wants', primary 보기)`, !/wants/.test(body) && (await text(b, '#reviewNext')) === '보기' && await b.ev("!!document.querySelector('[data-rv=sentence]')"));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#reviewPlay'); await b.click('[data-rv=sentence]');
  const sp = await b.ev('window.__spoken');
  r.check(`${tag}: ▶ plays the item and 문장으로 듣기 plays the source sentence (${sp.map((x) => x.rate.toFixed(2))})`, sp.length === 2 && sp[0].text === 'wants' && sp[1].text === SENT.wants && Math.abs(sp[0].rate - 1) < 0.02);
  await b.click('#reviewNext');
  r.check(`${tag}: 보기 reveals the word with the sentence, word highlighted`, (await text(b, '#reviewItemText')).trim() === 'wants' && await b.ev("document.querySelector('#reviewSentence mark')?.textContent.trim()") === 'wants' && /따라 말해/.test(await text(b, '#reviewBody')) && await b.ev("document.querySelector('#reviewNext').disabled") === true);
  await b.click('[data-rv-pick=known]');
  r.check(`${tag}: 기억났어요 pressed enables 다음 →`, await b.ev("document.querySelector('[data-rv-pick=known]').getAttribute('aria-pressed')") === 'true' && await b.ev("document.querySelector('#reviewNext').disabled") === false && (await text(b, '#reviewNext')) === '다음 →');
  await b.click('#reviewNext');
  let rv = await store(b, 'echoReview:guest');
  const d3 = await b.ev('dateKeyAfter(3)');
  r.check(`${tag}: wants: 기억났어요 at interval 1 -> interval 3, due +3 days (${rv.wants.due} = ${d3})`, rv.wants.interval === 3 && rv.wants.due === d3 && !rv.wants.retired && rv.wants.lastReviewed === (await b.ev('todayKey()')));
  r.check(`${tag}: progress 복습 2 / 4`, (await text(b, '#reviewProgress')) === '복습 2 / 4');
  // --- item 2: saved vocabulary word 'tampon' -> 다시 볼래요
  body = await text(b, '#reviewBody');
  r.check(`${tag}: next item text hidden again (listen phase)`, !/tampon/.test(body) && (await text(b, '#reviewNext')) === '보기' && await b.ev("!document.querySelector('[data-rv=sentence]')"));
  await b.click('#reviewNext');
  r.check(`${tag}: saved word shows part of speech + dictionary meaning`, (await text(b, '#reviewItemText')).trim() === 'tampon' && /명사 · 탐폰/.test(await text(b, '#reviewBody')));
  await b.click('[data-rv-pick=again]'); await b.click('#reviewNext');
  const vocab = await store(b, 'echoVocabulary:guest');
  const d1 = await b.ev('dateKeyAfter(1)');
  r.check(`${tag}: tampon: 다시 볼래요 -> interval 1, due tomorrow (${vocab.tampon.due} = ${d1}), not retired`, vocab.tampon.interval === 1 && vocab.tampon.due === d1 && !vocab.tampon.retired && vocab.tampon.repetitions === 0);
  // --- item 3: chunk with meaning, interval 3 -> 7. 뜻을 보고 영어로 말해 보는 카드(2026-12-28)
  const say = await b.ev("({ body: document.querySelector('#reviewBody').textContent, title: document.querySelector('#reviewStageTitle').textContent, next: document.querySelector('#reviewNext').textContent, blanks: document.querySelectorAll('#reviewBody .rv-blank i').length, cloze: document.querySelector('#reviewBody .rv-cloze')?.textContent.trim(), play: !!document.querySelector('#reviewPlay') })");
  r.check(`${tag}: chunk with meaning asks to say it: meaning shown, answer hidden, cloze sentence, 정답 보기 (${say.cloze})`, say.title.replace(/\u00A0/g, ' ') === '영어로 말해 보세요' && /자세히 알아보다 \/ 검토하다/.test(say.body) && !/looking into/i.test(say.body) && say.next === '정답 보기' && say.blanks === 2 && /^They are\s+using biodegradable materials\.$/.test(say.cloze) && !say.play, JSON.stringify(say));
  await b.ev('window.__spoken.length = 0; true');
  await b.click('#reviewNext'); await sleep(150);
  r.check(`${tag}: 정답 보기 reads the answer aloud once and asks 바로 말할 수 있었나요`, JSON.stringify((await b.ev('window.__spoken')).map((x) => x.text)) === '["looking into"]' && (await text(b, '#reviewPickLabel')).replace(/\u00A0/g, ' ') === '바로 말할 수 있었나요?' && (await text(b, '[data-rv-pick=known] b')) === '말했어요');
  const meaningShown = /자세히 알아보다 \/ 검토하다/.test(await text(b, '#reviewBody'));
  r.check(`${tag}: chunk shows its stored meaning and the sentence with the chunk highlighted`, meaningShown && (await text(b, '#reviewItemText')).trim() === 'looking into' && await b.ev("/looking into/i.test(document.querySelector('#reviewSentence mark')?.textContent || '')"));
  await b.click('[data-rv-pick=known]'); await b.click('#reviewNext');
  rv = await store(b, 'echoReview:guest');
  r.check(`${tag}: looking into: interval 3 -> 7, due +7`, rv['looking into'].interval === 7 && rv['looking into'].due === (await b.ev('dateKeyAfter(7)')) && !rv['looking into'].retired);
  // --- item 4: chunk without meaning at interval 14 -> retired
  await b.click('#reviewNext');
  r.check(`${tag}: chunk without stored meaning falls back to the sentence only (no empty-meaning notice)`, !/저장된 뜻이 없어요/.test(await text(b, '#reviewBody')) && await b.ev("!!document.querySelector('#reviewSentence mark')") && (await text(b, '#reviewNext')) === '결과 보기 →');
  const actBefore = await activityTotal(b);
  await b.click('[data-rv-pick=known]'); await b.click('#reviewNext'); await sleep(200);
  rv = await store(b, 'echoReview:guest');
  r.check(`${tag}: working on: 기억났어요 at interval 14 -> retired (kept in store)`, rv['working on'].retired === true && rv['working on'].interval === 14 && rv['working on'].retiredAt === (await b.ev('todayKey()')));
  // --- end screen
  const end = await b.ev("({ phase: document.querySelector('#reviewBody').dataset.phase, total: document.querySelector('#rvTotal').textContent, known: document.querySelector('#rvKnown').textContent, again: document.querySelector('#rvAgain').textContent, next: document.querySelector('#reviewNextDue').textContent, progress: document.querySelector('#reviewProgress').textContent, primary: document.querySelector('#reviewNext').textContent, second: document.querySelector('#reviewSecondary').hidden ? null : document.querySelector('#reviewSecondary').textContent })");
  r.check(`${tag}: end screen: 4 reviewed, 3 remembered, 1 again, next due tomorrow (${end.next})`, end.phase === 'end' && end.total === '4' && end.known === '3' && end.again === '1' && /^다음 복습 · 내일, /.test(end.next) && end.progress === '복습 완료 · 4개');
  r.check(`${tag}: end buttons: 오늘의 레슨 시작 (primary) + 홈으로 (lesson not done)`, end.primary === '오늘의 레슨 시작' && end.second === '홈으로');
  const act1 = await activityTotal(b);
  r.check(`${tag}: activity recorded once for the review session (${act0} -> ${act1}; before end ${actBefore})`, act1 === act0 + 10 && actBefore === act0);
  await b.click('#reviewSecondary'); await sleep(250);
  v = await view(b);
  r.check(`${tag}: 홈으로 -> home; nothing due -> review card gone`, v.home && !v.review && await b.ev("document.querySelector('#reviewPanel').hidden") && await b.ev("dueReviewItems().length") === 0);
  r.check(`${tag}: streak shows 1일째 after the review`, (await text(b, '#streakCount')) === '1일 연속');
  const retired = await b.ev("loadReviewItems().filter((x) => x.retired).map((x) => x.text).sort()");
  r.check(`${tag}: retired items kept for history (${retired})`, JSON.stringify(retired) === JSON.stringify(['old', 'working on']));
  // --- finish today's lesson, then a second review: end screen only offers 홈으로; activity +10 again
  await b.click('#homeStart'); await sleep(200);
  await b.ev(`(() => { for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) document.querySelector('#sessionNext').click(); document.querySelector('[data-self=same]').click(); document.querySelector('#sessionNext').click(); } })()`);
  await b.click('#sessionHome'); await sleep(200);
  await b.ev(`(() => { const s = JSON.parse(localStorage.getItem(vocabularyStorageKey())); s.tampon.due = todayKey(); localStorage.setItem(vocabularyStorageKey(), JSON.stringify(s)); renderHome(); })()`);
  const act2 = await activityTotal(b);
  await b.click('#reviewStart'); await sleep(200);
  await b.click('#reviewNext'); await b.click('[data-rv-pick=known]'); await b.click('#reviewNext'); await sleep(200);
  const end2 = await b.ev("({ total: document.querySelector('#rvTotal').textContent, primary: document.querySelector('#reviewNext').textContent, secondHidden: document.querySelector('#reviewSecondary').hidden })");
  const vocab2 = await store(b, 'echoVocabulary:guest');
  r.check(`${tag}: lesson done -> review end shows only 홈으로`, end2.total === '1' && end2.primary === '홈으로' && end2.secondHidden);
  r.check(`${tag}: tampon remembered at interval 1 -> 3 (saved-word scheduling matches)`, vocab2.tampon.interval === 3 && vocab2.tampon.due === (await b.ev('dateKeyAfter(3)')) && vocab2.tampon.repetitions === 1);
  r.check(`${tag}: second review session adds activity once more (${act2} -> ${await activityTotal(b)})`, (await activityTotal(b)) === act2 + 10);
  await b.click('#reviewNext'); await sleep(200);
  r.check(`${tag}: 홈으로 returns to home`, (await view(b)).home);
  // saved vocabulary: due retired after known at interval >= 14 (flashcard path uses the same scheduler)
  await b.ev(`(() => { const s = JSON.parse(localStorage.getItem(vocabularyStorageKey())); s.plastic.due = todayKey(); s.plastic.interval = 14; localStorage.setItem(vocabularyStorageKey(), JSON.stringify(s)); reviewVocabularyWord('plastic', 'known'); })()`);
  const vocab3 = await store(b, 'echoVocabulary:guest');
  r.check(`${tag}: reviewVocabularyWord known at interval 14 retires the saved word`, vocab3.plastic.retired === true && (await b.ev("dueReviewItems().length")) === 0);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function profileRun(width, touch) {
  const tag = `profile@${width}${touch ? '-touch' : ''}`;
  const b = await launch({ width, height: 900, touch });
  await b.open(); await b.ev("localStorage.clear(); true"); await b.open(); await b.ev(STUB);
  await b.ev(`(() => { localStorage.setItem('echoUserProfile', JSON.stringify({ name: '테스터', email: 'tester@example.com' })); })(); true`);
  await b.open(); await b.ev(STUB);
  // guest data (4 due) and profile data (2 due) live under different keys
  await b.ev(`(() => { const old = () => dateKeyAfter(-1); const mk = (text, kind) => ({ text, kind, sentence: 'a ' + text + ' b', added: old(), due: old(), interval: 1, count: 1 }); const g = {}; ['g1', 'g2', 'g3', 'g4'].forEach((t) => { g[t] = mk(t, 'word'); }); localStorage.setItem('echoReview:guest', JSON.stringify(g)); const p = {}; ['p1', 'p2'].forEach((t) => { p[t] = mk(t, 'word'); }); localStorage.setItem('echoReview:tester%40example.com', JSON.stringify(p)); renderHome(); })(); true`);
  const guestBefore = await b.ev("localStorage.getItem('echoReview:guest')");
  const c = await b.ev("({ count: document.querySelector('#reviewCount').textContent, rows: [...document.querySelectorAll('.review-row b')].map((x) => x.textContent) })");
  r.check(`${tag}: card uses the profile's review key only (${JSON.stringify(c)})`, c.count === '2' && JSON.stringify(c.rows.sort()) === '["p1","p2"]');
  await b.click('#reviewStart'); await sleep(200);
  for (let i = 0; i < 2; i++) { await b.click('#reviewNext'); await b.click(i === 0 ? '[data-rv-pick=known]' : '[data-rv-pick=again]'); await b.click('#reviewNext'); }
  const prof = await store(b, 'echoReview:tester%40example.com');
  r.check(`${tag}: ratings saved under the profile key, guest key untouched`, Object.values(prof).filter((x) => x.interval === 3).length === 1 && Object.values(prof).filter((x) => x.interval === 1 && x.due === undefined).length === 0 && (await b.ev("localStorage.getItem('echoReview:guest')")) === guestBefore);
  r.check(`${tag}: activity stored under the profile`, await b.ev("Object.keys(localStorage).includes('echoStudyActivity:tester%40example.com')"));
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

async function meaningRun() {
  const tag = 'meaning@1280';
  const b = await launch({ width: 1280, height: 900 });
  await b.open(); await b.ev("localStorage.clear(); true"); await b.open(); await b.ev(STUB);
  await b.click('#homeStart'); await sleep(200);
  for (let k = 0; k < 3; k++) await b.click('#sessionNext');
  await b.click('[data-self=diff]'); await b.click('#sessionNext');
  const item = await b.ev("loadReviewItems().find((x) => x.kind === 'chunk')");
  const meaning = await b.ev("lessons()[0].meaning");
  r.check(`${tag}: 조금 달라요 chunk is saved with its meaning (${item?.meaning})`, item && item.text === 'wants to find' && item.meaning === meaning && meaning.length > 2 && item.interval === 1);
  // 거의 같아요로 끝낸 문장의 덩어리는 3일 뒤부터, 같은 덩어리를 나중에 조금 달라요로 고르면 내일로 당겨진다(2026-12-28).
  for (let k = 0; k < 3; k++) await b.click('#sessionNext');
  await b.click('[data-self=same]'); await b.click('#sessionNext');
  const phrase2 = await b.ev("lessons()[1].phrase");
  const keptItem = await b.ev(`loadReviewItems().find((x) => x.text === ${JSON.stringify(phrase2)})`);
  r.check(`${tag}: 거의 같아요 chunk is kept with origin lesson, first review in 3 days (${keptItem?.due})`, keptItem && keptItem.origin === 'lesson' && keptItem.interval === 3 && keptItem.count === 0 && keptItem.due === (await b.ev('dateKeyAfter(3)')) && keptItem.meaning === (await b.ev("lessons()[1].meaning")));
  r.check(`${tag}: kept chunk is not due today and shows its own reason later`, (await b.ev("dueReviewItems().length")) === 0 && (await b.ev(`(() => { const s = readJsonObject(reviewStorageKey()); Object.values(s).forEach((e) => { e.due = todayKey(); }); localStorage.setItem(reviewStorageKey(), JSON.stringify(s)); return dueReviewItems().find((x) => x.text === ${JSON.stringify(phrase2)}); })()`))?.reason === '레슨에서 익힌 핵심 덩어리');
  await b.ev(`addReviewItems([{ text: ${JSON.stringify(phrase2)}, kind: 'chunk', meaning: 'x', kept: true }], 'news|bundled|L1', 'x')`);
  const keptAgain = await b.ev(`loadReviewItems().find((x) => x.text === ${JSON.stringify(phrase2)})`);
  r.check(`${tag}: keeping the same chunk again leaves its schedule alone`, keptAgain.interval === 3 && keptAgain.count === 0 && keptAgain.origin === 'lesson' && keptAgain.meaning === keptItem.meaning);
  await b.ev(`addReviewItems([{ text: ${JSON.stringify(phrase2)}, kind: 'chunk', meaning: 'x' }], 'news|bundled|L1', 'x')`);
  const moved = await b.ev(`loadReviewItems().find((x) => x.text === ${JSON.stringify(phrase2)})`);
  r.check(`${tag}: 조금 달라요 on a kept chunk moves it to tomorrow at interval 1`, moved.interval === 1 && moved.due === (await b.ev('dateKeyAfter(1)')) && moved.count === 1 && moved.origin === undefined && moved.meaning === keptItem.meaning);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join(' | '));
  await b.close();
}

await meaningRun();
await guestRun(1280, false);
await guestRun(390, true);
await profileRun(1280, false);
await profileRun(390, true);
process.exit(r.summary() ? 0 : 1);
