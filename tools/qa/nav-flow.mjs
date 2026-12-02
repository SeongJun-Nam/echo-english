// 홈 주제 카드, 레슨의 이전·홈 버튼, 브라우저 뒤로 가기, 녹음 뒤 마이크 놓기, 단계 이동 시 소리 멈춤 검사.
// 실행: ECHO_URL=<주소> node tools/qa/nav-flow.mjs  (매일 만든 기사 content/news가 있는 빌드에서 실행한다. 기사 썸네일·요약 카드를 확인하기 때문이다)
import { launch, reporter, sleep } from "./cdp.mjs";
const r = reporter("nav-flow");
const URL = process.env.ECHO_URL || "http://127.0.0.1:8765/";
const state = (b) => b.ev("({ view: appView, idx: learningSession.idx, step: learningSession.step, done: learningSession.done.length, typed: learningSession.typed, self: learningSession.self, box: document.querySelector('#sessionTyped')?.value, title: document.querySelector('#sessionTitle').textContent, path: location.pathname })");
const type = (b, text) => b.ev(`(() => { const t = document.querySelector('#sessionTyped'); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

for (const [width, touch] of [[1280, false], [390, true]]) {
  const tag = `${width}${touch ? "-touch" : ""}`;
  const b = await launch({ width, height: 900, touch, fakeMic: true });
  await b.open(URL);
  await b.ev("localStorage.clear(); true");
  await b.open(URL);
  await sleep(2500);

  // 홈: 정해 준 레슨 대신 고르는 카드
  const home = await b.ev("({ today: document.querySelector('#todayCard').hidden, cards: [...document.querySelectorAll('.topic-card')].map((c) => ({ v: c.dataset.topic, t: c.querySelector('b').textContent, thumb: !!c.querySelector('.topic-thumb') })), wide: document.documentElement.scrollWidth > innerWidth })");
  r.check(`${tag}: home shows ${home.cards.length} topic cards with thumbnail + title and no preset lesson`, home.today && home.cards.length >= 1 && home.cards.length <= 6 && home.cards.every((c) => c.t && c.thumb) && !home.wide);
  // 매일 기사 목록이 없는 빌드는 앱에 든 기사 1개뿐이라 더 보기가 없다.
  if (await b.ev("!document.querySelector('#homeMore').hidden")) {
    await b.click("#homeMore");
    r.check(`${tag}: 더 보기 reveals the rest`, (await b.ev("document.querySelectorAll('.topic-card').length")) > 6);
  } else r.check(`${tag}: 더 보기 hidden with ${home.cards.length} topics`, home.cards.length < 6);
  // 넓은 화면: 인사와 연속 학습이 왼쪽 위 한 카드. 좁은 화면: 주제 아래.
  const place = () => b.ev("(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(); const o = q('.home-overview'), s = q('#streakPanel'), h = q('.home-hello'), l = q('.home-lessons'), t = q('#todayCard'); return { inside: s.left >= o.left && s.bottom <= o.bottom && h.top >= o.top && o.width > 0, above: s.bottom <= l.top, left: Math.abs(o.left - l.left) < 2, beside: t.width === 0 || (t.left >= o.right && Math.abs(t.top - o.top) < 2), below: s.top >= l.bottom - 2, wide: document.documentElement.scrollWidth > innerWidth }; })()");
  const mobileHome = () => b.ev("(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return { streakHidden: !v('#streakPanel'), quick: v('.home-quick'), bar: v('#homeTabbar'), wide: document.documentElement.scrollWidth > innerWidth }; })()");
  const merged = async (p) => (!touch && width >= 761 ? p.inside && p.above && p.left && p.beside && !p.wide : await mobileHome().then((m) => m.streakHidden && m.quick && m.bar && !m.wide));
  let p0 = await place();
  r.check(`${tag}: streak is ${width >= 761 && !touch ? "merged into the top-left card" : "in the 내 기록 tab (학습 tab shows the summary buttons and tab bar)"}`, await merged(p0), JSON.stringify(p0));
  if (touch) {
    // 휴대폰 아래 탭: 내 기록 ↔ 학습, 뒤로 가기는 내 기록 → 학습
    await b.click('[data-home-tab="records"]'); await sleep(300);
    const rec = await b.ev("(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return { tab: document.body.dataset.homeScreen, streak: v('#streakPanel'), lessons: v('.home-lessons'), head: v('.records-head'), focus: document.activeElement.id, current: document.querySelector('[data-home-tab=records]').getAttribute('aria-current') }; })()");
    r.check(`${tag}: 내 기록 tab shows streak and stats, hides the topics, focuses its title`, rec.tab === "records" && rec.streak && !rec.lessons && rec.head && rec.focus === "recordsTitle" && rec.current === "page", JSON.stringify(rec));
    await b.ev("history.back(); true"); await sleep(400);
    r.check(`${tag}: phone back from 내 기록 returns to 학습 (stays in the app)`, (await b.ev("document.body.dataset.homeScreen + '/' + document.body.dataset.view")) === "learn/home");
    await b.click("#quickStreak"); await sleep(300);
    const viaChip = await b.ev("document.body.dataset.homeScreen");
    await b.click('[data-home-tab="learn"]'); await sleep(400);
    r.check(`${tag}: 🔥 summary button opens 내 기록 and the 학습 tab comes back`, viaChip === "records" && (await b.ev("document.body.dataset.homeScreen")) === "learn" && (await b.ev("history.state?.echoTab")) !== "records");
  }
  // 일상 회화 카드: 그림이 있으면 그림, 없으면 핵심 표현
  await b.click('[data-home-mode="daily"]'); await sleep(900);
  const dailyCards = () => b.ev("[...document.querySelectorAll('.topic-card')].map((c) => ({ art: !!c.querySelector('.topic-thumb.art img')?.naturalWidth, word: c.querySelector('.topic-thumb.word strong')?.textContent || '', sum: c.querySelector('.topic-text > span').textContent }))");
  await b.ev("window.__art = dailyArt; dailyArt = { [localPacks.routine.levels[homeLevel][1][0]]: Object.values(window.__art)[0] }; renderHome(); true"); await sleep(900);
  const dc = await dailyCards();
  r.check(`${tag}: daily cards show a picture when there is one and a key phrase otherwise (${dc.map((c) => c.art ? "art" : c.word).join(", ")})`, dc.length === 3 && dc[0].art && dc[1].word && dc[2].word && dc.every((c) => /[가-힣].* · /.test(c.sum)));
  p0 = await place();
  r.check(`${tag}: 일상 회화 uses the same home layout`, await merged(p0), JSON.stringify(p0));
  await b.ev("dailyArt = window.__art; renderHome(); true");
  await b.click('[data-home-mode="news"]'); await sleep(300);
  const before = await b.ev("levels[currentLevel].title + currentLevel");
  await b.click('[data-home-level="2"]');
  r.check(`${tag}: choosing a level on home does not change the lesson yet`, (await b.ev("levels[currentLevel].title + currentLevel")) === before);
  const pick = home.cards[Math.min(2, home.cards.length - 1)];
  await b.ev(`document.querySelector('.topic-card[data-topic="${pick.v}"]').click(); true`);
  await sleep(2000);
  let s = await state(b);
  r.check(`${tag}: tapping a card starts that topic at Level 2 (${s.title})`, s.view === "session" && s.title === pick.t && (await b.ev("currentLevel")) === 2);
  const both = await b.ev("['#sessionBack', '#sessionHome'].map((q) => { const e = document.querySelector(q).getBoundingClientRect(); return [e.width >= 40 && e.height >= 40, document.querySelector(q).getAttribute('aria-label')]; })");
  r.check(`${tag}: separate back and home buttons (${both.map((x) => x[1]).join(" / ")})`, both.every((x) => x[0]) && both[1][1] === "홈으로");

  // 이전 단계: 적은 글이 남는다
  await type(b, "my first answer");
  await b.click("#sessionNext"); await b.click("#sessionNext"); await b.click("#sessionNext");
  await b.click("#sessionBack"); s = await state(b);
  const back1 = s.step;
  await b.click("#sessionBack"); await b.click("#sessionBack"); s = await state(b);
  r.check(`${tag}: back goes 말하기 → 소리 → 확인 → 듣기 and keeps the typed answer (${back1}, ${s.step}, ${s.box})`, back1 === 2 && s.step === 0 && s.box === "my first answer");
  // 앞 문장으로 갔다가 돌아와도 두 문장의 답이 남는다
  for (let k = 0; k < 3; k += 1) await b.click("#sessionNext");
  await b.click("[data-self=same]"); await b.click("#sessionNext");
  await type(b, "second answer");
  await b.click("#sessionBack"); s = await state(b);
  r.check(`${tag}: back from sentence 2 returns to sentence 1 말하기 with its rating`, s.idx === 0 && s.step === 3 && s.self === "same" && s.typed === "my first answer" && s.done === 1);
  const xp = await b.ev("JSON.stringify(loadStudyActivity())");
  await b.click("#sessionNext"); s = await state(b);
  r.check(`${tag}: going forward again restores sentence 2's answer and does not record sentence 1 twice`, s.idx === 1 && s.step === 0 && s.box === "second answer" && s.done === 1 && xp === await b.ev("JSON.stringify(loadStudyActivity())"));

  // 브라우저·휴대폰 뒤로 가기
  await b.click("#sessionNext"); await b.click("#sessionNext");
  await b.ev("history.back(); true"); await sleep(500); s = await state(b);
  const p1 = s.step;
  await b.ev("history.back(); true"); await sleep(500); s = await state(b);
  r.check(`${tag}: browser back walks one step at a time inside the lesson (${p1}, ${s.step})`, p1 === 1 && s.step === 0 && s.view === "session" && s.idx === 1);
  await b.click("#sessionSettings"); await sleep(200);
  await b.ev("history.back(); true"); await sleep(500); s = await state(b);
  r.check(`${tag}: browser back closes an open settings sheet first`, s.view === "session" && s.step === 0 && !(await b.ev("document.querySelector('#settingsSheet').open")));
  await b.click("#sessionHome"); await sleep(500); s = await state(b);
  r.check(`${tag}: home button goes straight home and the lesson can be resumed`, s.view === "home" && await b.ev("!document.querySelector('#todayCard').hidden && /2번째 문장/.test(document.querySelector('#homeStart').textContent)"));
  p0 = await place();
  r.check(`${tag}: resume card sits next to the streak card on a wide screen`, await merged(p0), JSON.stringify(p0));
  const resume = await b.ev("({ img: document.querySelector('#todayThumb').naturalWidth > 0 && !document.querySelector('#todayThumb').hidden, sum: document.querySelector('#todaySummary').textContent, meta: newsCatalogMeta[selectedArticleBase]?.summary, level: document.querySelector('#homeLevelSeg [aria-pressed=true]').dataset.homeLevel, badge: [...document.querySelectorAll('.topic-card')].some((c) => c.dataset.topic === selectedArticleBase && /학습 중/.test(c.textContent)) })");
  r.check(`${tag}: resume card shows the article's thumbnail and Korean summary (${resume.sum})`, resume.img && /[가-힣]/.test(resume.meta || "") && resume.sum.startsWith(resume.meta));
  r.check(`${tag}: topic list follows the lesson's level and marks it 학습 중 (Level ${resume.level})`, resume.level === "2" && resume.badge);
  await b.click('[data-home-level="3"]'); await b.ev("renderHome(); true");
  r.check(`${tag}: a level picked on home is kept`, (await b.ev("homeLevel")) === 3);
  await b.click("#homeStart"); await sleep(300);
  await b.click("#sessionBack"); await b.click("#sessionBack"); await b.click("#sessionBack"); await b.click("#sessionBack");
  s = await state(b);
  r.check(`${tag}: first sentence's first step`, s.idx === 0 && s.step === 0 && s.view === "session", JSON.stringify(s));
  await b.click("#sessionBack"); await sleep(500); s = await state(b);
  r.check(`${tag}: back from the very first step goes to the topic page`, s.view === "home");

  // 소리: 단계를 옮기면 재생이 멈춘다
  await b.click("#homeStart"); await sleep(300);
  await b.ev("(async () => { await loadTtsManifest(); HTMLMediaElement.prototype.play = function () { if (this.dataset.wake) { setTimeout(() => this.dispatchEvent(new Event(\"ended\")), 5); return Promise.resolve(); } this.__on = true; return Promise.resolve(); }; const p = HTMLMediaElement.prototype.pause; HTMLMediaElement.prototype.pause = function () { this.__on = false; return p.call(this); }; return true; })()");
  await b.click("#sessionPlay"); await sleep(300);
  const on = await b.ev("ttsAudio?.__on === true");
  await b.click("#sessionNext"); await sleep(150);
  r.check(`${tag}: moving to the next step stops the sentence that was playing`, on && await b.ev("ttsAudio.__on === false"));

  // 녹음이 끝나면 마이크를 놓는다(휴대폰 소리가 작아지는 것을 막는다)
  await b.click("#sessionNext"); await b.click("#sessionNext");
  await b.click("#sessionRecBtn"); await sleep(1200);
  const live = await b.ev("microphoneStream?.getAudioTracks().some((t) => t.readyState === 'live') === true");
  await b.click("#sessionRecBtn"); await sleep(1000);
  r.check(`${tag}: microphone is on only while recording`, live && await b.ev("microphoneStream === undefined") && await b.ev("sessionRec.state === 'done'"));
  // 녹음 중 다른 앱으로 넘어가면 바로 꺼지고, 돌아와도 저절로 켜지지 않는다
  const hide = (hidden) => b.ev(`(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => ${hidden} }); document.dispatchEvent(new Event("visibilitychange")); return microphoneStream === undefined; })()`);
  await b.ev("window.__tracks = []; const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); window.__tracks.push(...s.getTracks()); return s; }; true");
  await b.click("#sessionRecBtn"); await sleep(1200);
  const wasLive = await b.ev("window.__tracks.length === 1 && window.__tracks[0].readyState === 'live'");
  const offNow = await hide(true);
  const ended = await b.ev("window.__tracks.every((t) => t.readyState === 'ended')");
  await sleep(700); await hide(false); await sleep(500);
  const back = await b.ev("({ tracks: window.__tracks.length, off: microphoneStream === undefined, state: sessionRec.state, msg: document.querySelector('#sessionRecStatus').textContent, mine: !!document.querySelector('[data-act=mine]'), btn: document.querySelector('#sessionRecBtn').textContent })");
  r.check(`${tag}: switching to another app turns the microphone off at once (${wasLive}, ${offNow}, ${ended})`, wasLive && offNow && ended);
  r.check(`${tag}: coming back does not turn it on, keeps the partial recording and says why (${back.state}, ${back.btn})`, back.tracks === 1 && back.off && back.state === "done" && back.mine && /마이크를 껐어요/.test(back.msg));
  await b.click("#sessionRecBtn"); await sleep(1000);
  const again = await b.ev("window.__tracks.length === 2 && window.__tracks[1].readyState === 'live'");
  await b.click("#sessionRecBtn"); await sleep(900);
  r.check(`${tag}: recording works again when the learner presses the button`, again && await b.ev("sessionRec.state === 'done' && !/마이크를 껐어요/.test(document.querySelector('#sessionRecStatus').textContent)"));
  // 허락을 기다리는 사이 나가면, 나중에 허락돼도 켜지지 않는다
  await b.ev("const g2 = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async (c) => { await new Promise((x) => setTimeout(x, 900)); return g2(c); }; true");
  await b.click("#sessionRecBtn"); await sleep(200); await hide(true); await sleep(1500); await hide(false); await sleep(300);
  r.check(`${tag}: leaving while the permission prompt is open never turns it on later`, await b.ev("microphoneStream === undefined && window.__tracks.every((t) => t.readyState === 'ended') && sessionRec.state !== 'rec'"));
  await b.click("#sessionRecBtn"); await sleep(1800);
  r.check(`${tag}: recording is still possible after that`, await b.ev("sessionRec.state === 'rec'"));
  await b.click("#sessionBack"); await sleep(600);
  r.check(`${tag}: leaving the step while recording also turns the microphone off`, await b.ev("microphoneStream === undefined"));

  // 일상 회화도 홈에서 고른다
  await b.click("#sessionHome"); await sleep(400);
  await b.click('[data-home-mode="daily"]'); await sleep(300);
  await b.click(".topic-card"); await sleep(2000);
  s = await state(b);
  r.check(`${tag}: a 일상 회화 card starts a daily lesson (${s.title})`, s.view === "session" && await b.ev("!!levels[currentLevel].local"));
  await type(b, "x"); await b.click("#sessionNext"); await b.click("#sessionHome"); await sleep(400);
  await b.ev("window.__art = dailyArt; dailyArt = {}; renderHome(); true");
  const dailyWord = await b.ev("!document.querySelector('#todayWord').hidden && document.querySelector('#todayWord strong').textContent === lessons()[learningSession.idx].phrase");
  await b.ev("dailyArt = { [lessons()[learningSession.idx].sentence]: Object.values(window.__art)[0] }; renderHome(); true"); await sleep(700);
  const dailyPic = await b.ev("!document.querySelector('#todayThumb').hidden && document.querySelector('#todayThumb').naturalWidth > 0 && document.querySelector('#todayWord').hidden");
  r.check(`${tag}: daily resume card shows the key phrase, or the picture when there is one`, dailyWord && dailyPic);
  await b.ev("dailyArt = {}; renderHome(); true");
  const daily = await b.ev("({ thumb: document.querySelector('#todayThumb').hidden, sum: document.querySelector('#todaySummary').textContent, ko: lessons()[0].korean })");
  r.check(`${tag}: a lesson without a summary shows its current sentence in Korean (${daily.sum})`, daily.thumb && daily.sum === `지금 문장: ${daily.ko}`);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join("\n"));
  await b.close();
}
process.exit(r.summary() ? 0 : 1);
