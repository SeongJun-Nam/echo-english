// Profile dialog + per-profile data migration check (wording, validation, toast, persistence, migration of
// activity / session / review keys, leave flow, 390px fit). Run from the repo root: node tools/qa/profile-flow.mjs
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('profile-flow');
const b = await launch({ width: 1280, height: 900 });
await b.open();
await b.ev("localStorage.clear(); true");
await b.open();
const STUB = "speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 5); true";
await b.ev(STUB);
const keys = () => b.ev("Object.keys(localStorage).filter((k) => /^echo(StudyActivity|Vocabulary|DictationLog|Session|Review)/.test(k)).sort()");
const ls = (k) => b.ev(`JSON.parse(localStorage.getItem(${JSON.stringify(k)}) || 'null')`);
const text = (sel) => b.ev(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`);
const attr = (sel, a) => b.ev(`document.querySelector(${JSON.stringify(sel)})?.getAttribute(${JSON.stringify(a)})`);
const hidden = (sel) => b.ev(`!!document.querySelector(${JSON.stringify(sel)})?.hidden`);
const toastShown = () => b.ev("document.querySelector('#toast').classList.contains('show')");
const fill = (name, email) => b.ev(`(() => { const n = document.querySelector('#authName'); const e = document.querySelector('#authEmail'); n.value = ${JSON.stringify(name)}; e.value = ${JSON.stringify(email)}; n.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const openDialog = async () => { await b.click('#authButton'); await sleep(200); };
const submit = async () => { await b.ev("document.querySelector('#authForm').requestSubmit(); true"); await sleep(250); };
const submitProfile = async (name, email) => { await openDialog(); await fill(name, email); await submit(); };
const finishSentence = async (self = 'same') => { for (let k = 0; k < 3; k++) await b.click('#sessionNext'); await b.click(`[data-self=${self}]`); await b.click('#sessionNext'); };
const progress = () => text('#sessionProgress');

// --- guest state and entry wording ---
r.check('1 auth button label is 프로필 and aria-label invites creating one', (await text('#authLabel')) === '프로필' && /학습 프로필 만들기/.test(await attr('#authButton', 'aria-label')));
r.check('2 greeting defaults to 학습자 and avatar ME', (await text('#learnerGreeting')) === '학습자' && (await text('#authAvatar')) === 'ME');
await openDialog();
r.check('3 dialog opens with title 학습 프로필', await b.ev("document.querySelector('#authDialog').open") && (await text('#authDialog h2')) === '학습 프로필');
r.check('4 sync disclaimer sentence present, no old .dialog-note', (await b.ev("document.querySelector('#authDialog').innerText")).includes('이 브라우저에만 저장되며 다른 기기와 동기화되지 않아요.') && (await b.ev("document.querySelectorAll('#authDialog .dialog-note').length")) === 0);
r.check('5 submit button reads 프로필 만들기, no leave button for guests', (await text('#authSubmit')) === '프로필 만들기' && await hidden('#signOutButton'));
r.check('6 no guest data yet -> migrate row hidden', await hidden('#authMigrateRow'));
// --- validation ---
await submit();
r.check('7 empty submit: both inline errors shown, aria-invalid set', !(await hidden('#authNameError')) && !(await hidden('#authEmailError')) && (await attr('#authName', 'aria-invalid')) === 'true' && (await attr('#authEmail', 'aria-invalid')) === 'true' && (await text('#authNameError')) === '이름을 입력해 주세요.' && (await text('#authEmailError')) === '이메일을 입력해 주세요.');
r.check('8 focus lands on the first invalid field (name)', (await b.ev("document.activeElement.id")) === 'authName');
await fill('테스터', 'not-an-email');
await submit();
r.check('9 invalid email: name error cleared on input, email error says 올바른', (await hidden('#authNameError')) && !(await hidden('#authEmailError')) && /올바른 이메일/.test(await text('#authEmailError')) && (await b.ev("document.activeElement.id")) === 'authEmail');
await b.ev("(() => { const e = document.querySelector('#authEmail'); e.value = 'x@y.kr'; e.dispatchEvent(new Event('input', { bubbles: true })); })()");
r.check('10 email error clears and aria-invalid removed on input', (await hidden('#authEmailError')) && (await attr('#authEmail', 'aria-invalid')) === null);
r.check('11 nothing was saved by failed submits', (await b.ev("localStorage.getItem('echoUserProfile')")) === null);
await b.ev("document.querySelector('#authDialog').close(); true");

// --- guest learns, then creates a profile with migration ---
await b.click('#homeStart'); await sleep(200);
await b.ev("document.querySelector('#sessionTyped').value = 'hello'; document.querySelector('#sessionTyped').dispatchEvent(new Event('input', { bubbles: true })); true");
await finishSentence('diff');
await b.click('#sessionHome'); await sleep(200);
const kg = await keys();
r.check('12 guest has activity + session + review keys', JSON.stringify(kg) === JSON.stringify(['echoReview:guest', 'echoSession:guest', 'echoStudyActivity:guest']), JSON.stringify(kg));
const reviewGuest = await ls('echoReview:guest');
r.check('13 guest review holds missed words and the 조금 달라요 chunk with due = tomorrow', reviewGuest && Object.keys(reviewGuest).length >= 2 && Object.values(reviewGuest).every((i) => i.due > i.added && i.interval === 1 && i.count === 1) && Object.values(reviewGuest).some((i) => i.kind === 'chunk'));
r.check('14 guest session progress is sentence 2', /문장 2 \/ 5/.test(await progress()));
await openDialog();
r.check('15 migrate checkbox visible and checked when guest data exists', !(await hidden('#authMigrateRow')) && await b.ev("document.querySelector('#authMigrate').checked"));
await b.ev("document.querySelector('#authDialog').close(); true");
await submitProfile('테스터', 'Tester@Example.com');
const prof = await ls('echoUserProfile');
r.check('16 profile saved (email lowercased, name kept)', prof && prof.email === 'tester@example.com' && prof.name === '테스터');
r.check('17 dialog closes and toast says 프로필을 만들었어요 + 기록 이동', !(await b.ev("document.querySelector('#authDialog').open")) && (await toastShown()) && /프로필을 만들었어요\. 학습 기록을 옮겼어요/.test(await text('#toast')));
r.check('18 toast is role=status', (await attr('#toast', 'role')) === 'status');
r.check('19 greeting, avatar, label updated', (await text('#learnerGreeting')) === '테스터' && (await text('#authAvatar')) === '스터' && /* 한글 세 글자 이름은 성을 빼고 이름 두 글자 */ (await text('#authLabel')) === '테스터' && /학습 프로필 열기: 테스터/.test(await attr('#authButton', 'aria-label')));
const k1 = await keys();
r.check('20 guest keys moved to profile keys (activity, session, review)', k1.every((k) => k.endsWith(':tester%40example.com')) && ['echoSession:', 'echoStudyActivity:', 'echoReview:'].every((p) => k1.includes(p + 'tester%40example.com')), JSON.stringify(k1));
const mig = await ls('echoSession:tester%40example.com');
r.check('21 migrated session keeps the lesson entry (idx 1, 1 done)', mig && mig['news|bundled|L1']?.idx === 1 && mig['news|bundled|L1'].done.length === 1);
r.check('22 migrated review keeps items', Object.keys(await ls('echoReview:tester%40example.com')).length === Object.keys(reviewGuest).length);
r.check('23 session UI follows the profile (still sentence 2)', /문장 2 \/ 5/.test(await progress()));
await sleep(2800);
r.check('24 toast auto-hides', !(await toastShown()));
// --- reload persistence ---
await b.open(); await b.ev(STUB);
r.check('25 reload keeps profile (greeting/label) and session progress', (await text('#learnerGreeting')) === '테스터' && (await text('#authLabel')) === '테스터' && /문장 2 \/ 5/.test(await progress()));
// --- edit name ---
await openDialog();
r.check('26 signed-in dialog: fields prefilled, button 저장, 프로필에서 나가기 visible, migrate row hidden', (await b.ev("document.querySelector('#authName').value")) === '테스터' && (await b.ev("document.querySelector('#authEmail').value")) === 'tester@example.com' && (await text('#authSubmit')) === '저장' && !(await hidden('#signOutButton')) && await hidden('#authMigrateRow'));
await fill('새이름', 'tester@example.com');
await submit();
r.check('27 edit name -> toast 저장했어요 and UI updates', (await toastShown()) && (await text('#toast')) === '저장했어요' && (await text('#learnerGreeting')) === '새이름' && (await ls('echoUserProfile')).name === '새이름');
// --- email change ---
await openDialog();
await fill('새이름', 'other@example.com');
r.check('28 email change note appears when email differs', !(await hidden('#authEmailNote')));
await submit();
const k2 = await keys();
r.check('29 email change moves activity/session/review keys', ['echoSession:', 'echoStudyActivity:', 'echoReview:'].every((p) => k2.includes(p + 'other%40example.com') && !k2.includes(p + 'tester%40example.com')) && /기록을 새 이메일로 옮겼어요/.test(await text('#toast')), JSON.stringify(k2));
r.check('30 session still sentence 2 after email change', /문장 2 \/ 5/.test(await progress()));
// --- leave flow ---
await openDialog();
await b.click('#signOutButton'); await sleep(150);
r.check('31 leave confirm shown, fields hidden', !(await hidden('#authLeaveConfirm')) && await hidden('#authFormFields') && (await b.ev("document.activeElement.id")) === 'authLeaveConfirmButton');
await b.click('#authLeaveCancel'); await sleep(150);
r.check('32 cancel returns to the form, still signed in', await hidden('#authLeaveConfirm') && !(await hidden('#authFormFields')) && !!(await ls('echoUserProfile')));
await b.click('#signOutButton'); await sleep(100);
await b.click('#authLeaveConfirmButton'); await sleep(250);
r.check('33 leave: guest state, toast 게스트로 전환했어요', (await ls('echoUserProfile')) === null && (await text('#toast')) === '게스트로 전환했어요' && (await text('#authLabel')) === '프로필' && (await text('#learnerGreeting')) === '학습자' && (await text('#authAvatar')) === 'ME');
r.check('34 guest session resets to sentence 1 (profile data not shown)', /문장 1 \/ 5/.test(await progress()));
r.check('35 profile data retained after leaving', (await keys()).includes('echoReview:other%40example.com') && (await keys()).includes('echoSession:other%40example.com'));
// --- merge into an existing profile: duplicates keep earlier due + summed counts, session entries: target wins ---
await b.ev(`(() => {
  const g = { 'news|bundled|L1': { idx: 3, step: 0, done: [0, 1, 2], typed: '', subsUsed: false, n: 5, updated: 1 }, 'news|extra|L1': { idx: 0, step: 0, done: [], typed: '', n: 5, updated: 1 } };
  localStorage.setItem('echoSession:guest', JSON.stringify(g));
  localStorage.setItem('echoReview:guest', JSON.stringify({ wants: { text: 'wants', kind: 'word', sentence: 's', lessonId: 'x', added: '2026-10-01', due: '2026-10-02', interval: 3, count: 2, retired: true }, both: { text: 'both', kind: 'word', sentence: 's', lessonId: 'x', added: '2026-10-01', due: '2026-10-09', interval: 7, count: 1, retired: true }, mixed: { text: 'mixed', kind: 'word', sentence: 's', lessonId: 'x', added: '2026-10-01', due: '2026-10-09', interval: 14, count: 1, retired: true }, brandnew: { text: 'brandnew', kind: 'word', sentence: 's', lessonId: 'x', added: '2026-10-09', due: '2026-10-10', interval: 1, count: 1 } }));
  const t = JSON.parse(localStorage.getItem('echoReview:other%40example.com') || '{}');
  t.wants = { text: 'wants', kind: 'word', sentence: 's', lessonId: 'y', added: '2026-10-05', due: '2026-10-06', interval: 7, count: 3 }; t.both = { text: 'both', kind: 'word', sentence: 's', lessonId: 'y', added: '2026-10-05', due: '2026-10-10', interval: 3, count: 1, retired: true }; t.mixed = { text: 'mixed', kind: 'word', sentence: 's', lessonId: 'y', added: '2026-10-05', due: '2026-10-12', interval: 1, count: 1 };
  localStorage.setItem('echoReview:other%40example.com', JSON.stringify(t));
})(); true`);
await submitProfile('새이름', 'other@example.com');
const merged = await ls('echoSession:other%40example.com');
const rev = await ls('echoReview:other%40example.com');
r.check('36 session merge: target lesson entry kept, missing one added', merged['news|bundled|L1'].done.length === 1 && !!merged['news|extra|L1'], JSON.stringify(Object.keys(merged)));
r.check('37 review merge: duplicate keeps earlier due and sums count, new item added', rev.wants.due === '2026-10-02' && rev.wants.added === '2026-10-01' && rev.wants.count === 5 && !!rev.brandnew, JSON.stringify(rev.wants));
r.check('37b review merge: larger interval kept, retired only if both retired (wants 7 / both retired / mixed active)', rev.wants.interval === 7 && rev.wants.retired === false && rev.both.retired === true && rev.both.interval === 7 && rev.mixed.retired === false && rev.mixed.interval === 14 && rev.mixed.due === '2026-10-09', JSON.stringify([rev.wants, rev.both, rev.mixed]));
r.check('38 guest keys cleared after merge', !(await keys()).some((k) => k.endsWith(':guest')));
await b.ev("localStorage.setItem('echoSession:other%40example.com', '{bad'); localStorage.setItem('echoReview:other%40example.com', '[1'); renderLearningSession(true); true");
r.check('39 corrupted session/review JSON does not break the session or loadReviewItems', /문장 1 \/ 5/.test(await progress()) && (await b.ev("loadReviewItems().length")) === 0);
await b.close();

// --- 390px dialog fit (touch) ---
const m = await launch({ width: 390, height: 800, touch: true });
await m.open();
await m.click('#authButton'); await sleep(250);
const fit = await m.ev("(() => { const d = document.querySelector('#authDialog'); const rc = d.getBoundingClientRect(); const over = [...d.querySelectorAll('*')].filter((e) => e.offsetParent !== null && e.getBoundingClientRect().right > rc.right + 1).length; return { open: d.open, left: Math.round(rc.left), right: Math.round(rc.right), vw: innerWidth, over }; })()");
r.check(`40 390px dialog fits the viewport (${JSON.stringify(fit)})`, fit.open && fit.left >= 0 && fit.right <= fit.vw && fit.over === 0);
r.check('41 no console errors (both runs)', b.errors.length === 0 && m.errors.length === 0, [...b.errors, ...m.errors].join(' | '));
await m.close();
process.exit(r.summary() ? 0 : 1);
