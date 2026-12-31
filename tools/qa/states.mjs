// Shared UI states for the static QA audits (contrast-check, card-depth). Each state is page code run after a fresh load.
export const SEED = `(() => { const old = '2000-01-01'; const mk = (text, kind, extra) => ({ text, kind, sentence: 'They are looking into using biodegradable materials.', added: old, due: old, interval: 1, count: 1, ...extra }); localStorage.setItem(reviewStorageKey(), JSON.stringify({ 'looking into': mk('looking into', 'chunk', { meaning: '자세히 알아보다 / 검토하다' }), biodegradable: mk('biodegradable', 'word') })); localStorage.setItem(vocabularyStorageKey(), JSON.stringify({ tampon: { word: 'tampon', meaning: '탐폰', due: old, interval: 1, savedDates: [todayKey()] } })); renderHome(); })()`;
// 단어장에 서로 다른 두 날짜에 저장한 단어가 있는 상태(날짜 필터가 보여야 한다).
export const SEED_TWO_DATES = `(() => { const old = '2000-01-01'; localStorage.setItem(vocabularyStorageKey(), JSON.stringify({ tampon: { word: 'tampon', meaning: '탐폰', partOfSpeech: '명사', due: old, interval: 1, savedDates: [todayKey()] }, plastic: { word: 'plastic', meaning: '플라스틱, 플라스틱의', partOfSpeech: '명사·형용사', due: '2999-01-01', interval: 3, savedDates: ['2026-10-10'] }, 'looking into': { word: 'looking into', meaning: '자세히 알아보다, 검토하다', due: old, interval: 1, savedDates: ['2026-10-10'] } })); renderHome(); })()`;
export const click = `const click = (s) => document.querySelector(s)?.click(); const wait = (ms) => new Promise((r) => setTimeout(r, ms));`;
export const STATES = [
  ['home (seeded)', `${SEED}; await wait(100);`],
  ['lesson sheet (news)', `${SEED}; click('#homePick'); await wait(300);`],
  ['lesson sheet (news, 스포츠 카테고리)', `click('#homePick'); await wait(300); const c = document.querySelector('#categorySelect'); c.value = 'sport'; c.dispatchEvent(new Event('change', { bubbles: true })); await wait(300);`],
  ['lesson sheet (news, 뉴스 기사 선택됨)', `click('#homePick'); await wait(300); click('#sheetArticleList .lesson-opt'); await wait(400); click('#homePick'); await wait(300);`],
  ['lesson sheet (daily)', `click('[data-home-mode="daily"]'); await wait(200); click('#homePick'); await wait(1500);`],
  ['settings sheet', `click('#homeSettings'); await wait(300);`],
  ['session 듣기', `click('#homeStart'); await wait(300);`],
  ['session 듣기 (typed, subtitles)', `click('#homeStart'); await wait(200); click('#sessionSubs'); await wait(100);`],
  ['session 확인 (missed words)', `click('#homeStart'); await wait(200); const t = document.querySelector('#sessionTyped'); t.value = 'The European Parliament want find better options'; t.dispatchEvent(new Event('input', { bubbles: true })); click('#sessionNext'); await wait(200);`],
  ['session 소리', `click('#homeStart'); await wait(200); click('#sessionNext'); click('#sessionNext'); await wait(200);`],
  ['session 말하기', `click('#homeStart'); await wait(200); click('#sessionNext'); click('#sessionNext'); click('#sessionNext'); click('[data-self=diff]'); await wait(200);`],
  ['session summary', `click('#homeStart'); await wait(200); for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=diff]'); click('#sessionNext'); } click('#sessionSecondary'); await wait(200);`],
  ['session 꺼내 말하기 관문', `click('#homeStart'); await wait(200); for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=same]'); click('#sessionNext'); } await wait(200);`],
  ['session 꺼내 말하기 카드 (한 번 더, 정답)', `click('#homeStart'); await wait(200); for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=same]'); click('#sessionNext'); } click('#sessionNext'); for (let n = 0; n < 5; n++) { click('#reviewNext'); click('[data-rv-pick=again]'); click('#reviewNext'); } click('#reviewNext'); click('[data-rv-pick=known]'); await wait(200);`],
  ['session 말하기 (영어 보기)', `click('#homeStart'); await wait(200); for (let i = 0; i < 3; i++) click('#sessionNext'); click('#sessionReveal'); await wait(200);`],
  // 검사 도구는 미리 듣기를 꺼 둔 채 시작하므로 설정 스위치로 켠다.
  ['session 미리 듣기', `click('#gistIntroSwitch'); click('#homeStart'); await wait(200); click('[data-gist=mid]'); await wait(200);`],
  ['session summary (비교)', `click('#gistIntroSwitch'); click('#homeStart'); await wait(200); click('[data-gist=mid]'); click('#sessionNext'); for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=same]'); click('#sessionNext'); } click('#sessionSecondary'); click('[data-gist=high]'); await wait(200);`],
  ['practice 레벨 비교', `click('#homeStart'); click('#sessionTools'); click('[data-tool=compare]'); await wait(300);`],
  ['practice 쉐도잉', `click('#homeStart'); click('#sessionTools'); click('[data-tool=shadow]'); await wait(300);`],
  ['practice 받아쓰기 (graded)', `click('#homeStart'); click('#sessionTools'); click('[data-tool=dictation]'); await wait(300); document.querySelector('#dictationInput').value = 'wrong words'; click('#dictationCheck'); await wait(200);`],
  ['practice 기사 원음', `click('#homeStart'); click('#sessionTools'); click('[data-tool=audio]'); await wait(300);`],
  ['review 듣기', `${SEED}; click('#reviewStart'); await wait(200);`],
  ['review 보기', `${SEED}; click('#reviewStart'); click('#reviewNext'); click('[data-rv-pick=known]'); await wait(200);`],
  ['review 끝', `${SEED}; click('#reviewStart'); for (let i = 0; i < 3; i++) { click('#reviewNext'); click('[data-rv-pick=known]'); click('#reviewNext'); } await wait(200);`],
  ['vocabulary section', `${SEED}; click('#homeVocab'); await wait(300);`],
  ['vocabulary (날짜 두 개)', `${SEED_TWO_DATES}; click('#homeVocab'); await wait(300);`],
  ['vocabulary (삭제 확인)', `${SEED_TWO_DATES}; click('#homeVocab'); await wait(200); click('[data-vocab-del]'); await wait(200);`],
  ['daily session 듣기', `click('[data-home-mode="daily"]'); await wait(200); click('#homePick'); await wait(1500); click('#dailyDayList .day-pack'); await wait(300); click('#homeStart'); await wait(300);`],
  ['뉴스 레슨 session 확인', `click('#homePick'); await wait(300); click('#sheetArticleList .lesson-opt'); await wait(400); click('#homeStart'); await wait(200); click('#sessionNext'); await wait(200);`],
  ['profile dialog', `click('#authButton'); await wait(300);`]
];

