// Profile + data-migration regression check (rewritten; the original 38-check profile-flow.mjs was not present).
// Includes the new echoSession key. Drives the auth dialog like a user.
import { launch, reporter, sleep } from './cdp.mjs';
const r = reporter('profile-flow');
const b = await launch({ width: 1280, height: 900 });
await b.open();
await b.ev("localStorage.clear(); true");
await b.open();
const STUB = "speechSynthesis.speak = (u) => setTimeout(() => u.onend && u.onend(), 5); true";
await b.ev(STUB);
const keys = () => b.ev("Object.keys(localStorage).filter((k) => /^echo(StudyActivity|Vocabulary|DictationLog|Session)/.test(k)).sort()");
const sess = (k) => b.ev(`JSON.parse(localStorage.getItem(${JSON.stringify(k)}) || 'null')`);
const submitProfile = async (name, email) => {
  await b.click('#authButton'); await sleep(150);
  await b.ev(`(() => { const n = document.querySelector('#authName'); const e = document.querySelector('#authEmail'); n.value = ${JSON.stringify(name)}; e.value = ${JSON.stringify(email)}; n.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await b.ev("document.querySelector('#authForm').requestSubmit(); true");
  await sleep(250);
};
// guest: finish sentence 1 -> activity + session saved for guest
await b.ev("document.querySelector('#sessionTyped').value = 'hello'; document.querySelector('#sessionTyped').dispatchEvent(new Event('input', { bubbles: true })); true");
for (let i = 0; i < 3; i++) await b.click('#sessionNext');
r.check('1 guest has activity + session keys', JSON.stringify(await keys()) === JSON.stringify(['echoSession:guest', 'echoStudyActivity:guest']), JSON.stringify(await keys()));
r.check('2 guest session progress is sentence 2', /문장 2 \/ 5/.test(await b.ev("document.querySelector('#sessionProgress').textContent")));
r.check('3 guest dialog offers migration (session/activity data exists)', await (async () => { await b.click('#authButton'); await sleep(150); const shown = await b.ev("!document.querySelector('#authMigrateRow').hidden"); await b.ev("document.querySelector('#authDialog').close(); true"); return shown; })());
await submitProfile('테스터', 'Tester@Example.com');
const prof = await b.ev("JSON.parse(localStorage.getItem('echoUserProfile'))");
r.check('4 profile saved lowercased', prof && prof.email === 'tester@example.com' && prof.name === '테스터');
const k1 = await keys();
r.check('5 guest data migrated to profile keys, guest keys removed', k1.every((k) => k.endsWith(':tester%40example.com')) && k1.includes('echoSession:tester%40example.com') && k1.includes('echoStudyActivity:tester%40example.com'), JSON.stringify(k1));
const migrated = await sess('echoSession:tester%40example.com');
r.check('6 migrated session keeps lesson entry (idx 1, 1 done)', migrated && migrated['news|bundled|L1']?.idx === 1 && migrated['news|bundled|L1'].done.length === 1);
r.check('7 session UI follows the profile (still sentence 2)', /문장 2 \/ 5/.test(await b.ev("document.querySelector('#sessionProgress').textContent")));
r.check('8 greeting shows the profile name', (await b.ev("document.querySelector('#learnerGreeting').textContent")) === '테스터');
// sign out -> guest view has fresh session
await b.click('#authButton'); await sleep(150);
await b.click('#signOutButton'); await sleep(100);
await b.click('#authLeaveConfirmButton'); await sleep(250);
r.check('9 sign out returns to guest, session resets to sentence 1', /문장 1 \/ 5/.test(await b.ev("document.querySelector('#sessionProgress').textContent")) && !(await b.ev("localStorage.getItem('echoUserProfile')")));
r.check('10 profile data kept after sign out', JSON.stringify(await keys()).includes('echoSession:tester%40example.com'));
// guest does two sentences, then signs into the same profile again: existing target entries win, missing ones are added
for (let k = 0; k < 6; k++) await b.click('#sessionNext');
await b.ev("(() => { const g = JSON.parse(localStorage.getItem('echoSession:guest')); g['news|extra|L1'] = { idx: 0, step: 0, done: [], typed: '', subsUsed: false, n: 5, updated: 1 }; localStorage.setItem('echoSession:guest', JSON.stringify(g)); })()");
await submitProfile('테스터', 'tester@example.com');
const merged = await sess('echoSession:tester%40example.com');
r.check('11 merge keeps target lesson entry and adds missing ones', merged['news|bundled|L1'].done.length === 1 && !!merged['news|extra|L1'], JSON.stringify(Object.keys(merged)));
r.check('12 session shows target progress after merge (sentence 2)', /문장 2 \/ 5/.test(await b.ev("document.querySelector('#sessionProgress').textContent")));
// email change migrates
await submitProfile('테스터', 'other@example.com');
const k2 = await keys();
r.check('13 email change moves session key', k2.includes('echoSession:other%40example.com') && !k2.includes('echoSession:tester%40example.com'), JSON.stringify(k2));
r.check('14 session store survives corrupted JSON (no exception)', await (async () => { await b.ev("localStorage.setItem('echoSession:other%40example.com', '{bad'); renderLearningSession(true); true"); return /문장 1 \/ 5/.test(await b.ev("document.querySelector('#sessionProgress').textContent")); })());
r.check('15 no console exceptions', b.errors.length === 0, b.errors.join('|'));
await b.close();
process.exit(r.summary() ? 0 : 1);
