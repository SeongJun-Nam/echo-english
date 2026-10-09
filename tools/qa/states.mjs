// Shared UI states for the static QA audits (contrast-check, card-depth). Each state is page code run after a fresh load.
export const SEED = `(() => { const old = '2000-01-01'; const mk = (text, kind, extra) => ({ text, kind, sentence: 'They are looking into using biodegradable materials.', added: old, due: old, interval: 1, count: 1, ...extra }); localStorage.setItem(reviewStorageKey(), JSON.stringify({ 'looking into': mk('looking into', 'chunk', { meaning: '자세히 알아보다 / 검토하다' }), biodegradable: mk('biodegradable', 'word') })); localStorage.setItem(vocabularyStorageKey(), JSON.stringify({ tampon: { word: 'tampon', meaning: '탐폰', due: old, interval: 1, savedDates: [todayKey()] } })); renderHome(); })()`;
export const click = `const click = (s) => document.querySelector(s)?.click(); const wait = (ms) => new Promise((r) => setTimeout(r, ms));`;
export const STATES = [
  ['home (seeded)', `${SEED}; await wait(100);`],
  ['lesson sheet (news)', `${SEED}; click('#homePick'); await wait(300);`],
  ['lesson sheet (daily)', `click('#homePick'); await wait(300); click('#sheetModeSeg [data-mode=daily]'); await wait(1500);`],
  ['settings sheet', `click('#homeSettings'); await wait(300);`],
  ['session 듣기', `click('#homeStart'); await wait(300);`],
  ['session 듣기 (typed, subtitles)', `click('#homeStart'); await wait(200); click('#sessionSubs'); await wait(100);`],
  ['session 확인 (missed words)', `click('#homeStart'); await wait(200); const t = document.querySelector('#sessionTyped'); t.value = 'The European Parliament want find better options'; t.dispatchEvent(new Event('input', { bubbles: true })); click('#sessionNext'); await wait(200);`],
  ['session 소리', `click('#homeStart'); await wait(200); click('#sessionNext'); click('#sessionNext'); await wait(200);`],
  ['session 말하기', `click('#homeStart'); await wait(200); click('#sessionNext'); click('#sessionNext'); click('#sessionNext'); click('[data-self=diff]'); await wait(200);`],
  ['session summary', `click('#homeStart'); await wait(200); for (let n = 0; n < 5; n++) { for (let i = 0; i < 3; i++) click('#sessionNext'); click('[data-self=diff]'); click('#sessionNext'); } await wait(200);`],
  ['practice 레벨 비교', `click('#homeStart'); click('#sessionTools'); click('[data-tool=compare]'); await wait(300);`],
  ['practice 쉐도잉', `click('#homeStart'); click('#sessionTools'); click('[data-tool=shadow]'); await wait(300);`],
  ['practice 받아쓰기 (graded)', `click('#homeStart'); click('#sessionTools'); click('[data-tool=dictation]'); await wait(300); document.querySelector('#dictationInput').value = 'wrong words'; click('#dictationCheck'); await wait(200);`],
  ['practice 기사 원음', `click('#homeStart'); click('#sessionTools'); click('[data-tool=audio]'); await wait(300);`],
  ['review 듣기', `${SEED}; click('#reviewStart'); await wait(200);`],
  ['review 보기', `${SEED}; click('#reviewStart'); click('#reviewNext'); click('[data-rv-pick=known]'); await wait(200);`],
  ['review 끝', `${SEED}; click('#reviewStart'); for (let i = 0; i < 3; i++) { click('#reviewNext'); click('[data-rv-pick=known]'); click('#reviewNext'); } await wait(200);`],
  ['vocabulary section', `${SEED}; click('#homeVocab'); await wait(300);`],
  ['profile dialog', `click('#authButton'); await wait(300);`]
];

