// 말해서 적기(Whisper 받아쓰기) 화면 흐름 검사. 서버는 흉내 낸다(실제 AI를 부르지 않는다).
// 실행: 정적 서버를 띄운 뒤 ECHO_URL=http://127.0.0.1:<포트>/ node tools/qa/dictate-flow.mjs
import { launch, reporter, sleep } from "./cdp.mjs";
const r = reporter("dictate-flow");

const STUB = `(() => {
  window.__posts = [];
  window.__reply = { status: 200, body: { text: "It is called COP31", left: 99 } };
  const realFetch = window.fetch;
  window.fetch = async (url, options = {}) => {
    if (String(url).includes("/api/transcribe")) {
      window.__posts.push({ type: options.headers?.["Content-Type"], hint: decodeURIComponent(options.headers?.["X-Hint"] || ""), size: options.body?.size || 0 });
      await new Promise((r) => setTimeout(r, 150));
      return new Response(JSON.stringify(window.__reply.body), { status: window.__reply.status, headers: { "Content-Type": "application/json" } });
    }
    return realFetch(url, options);
  };
  window.__tracks = [];
  const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); window.__tracks.push(...s.getTracks()); return s; };
  window.micOn = () => window.__tracks.some((t) => t.readyState === "live");
  return true;
})()`;

for (const [width, touch] of [[1280, false], [390, true]]) {
  const tag = `${width}${touch ? "-touch" : ""}`;
  const b = await launch({ width, height: 900, touch, fakeMic: true });
  await b.open();
  await b.ev("localStorage.clear(); localStorage.setItem('echoContentMode', 'news'); true");
  await b.open();
  await sleep(1500);
  await b.ev(STUB);
  await b.ev("document.querySelector('.topic-card').click(); true"); await sleep(2500);
  const ui = () => b.ev("({ step: learningSession.step, label: document.querySelector('#sessionDictate')?.textContent || '', disabled: !!document.querySelector('#sessionDictate')?.disabled, note: document.querySelector('#sessionDictateStatus')?.textContent || '', typed: document.querySelector('#sessionTyped')?.value ?? null, saved: learningSession.typed, mic: micOn(), state: typedDictation.state })");
  let u = await ui();
  r.check(`${tag}: 듣기 단계에 '말해서 적기' 버튼이 있다 (${u.label})`, u.step === 0 && /말해서 적기/.test(u.label));

  // 녹음 → 멈춤 → 받아 적은 글이 들어감, 마이크는 녹음 중에만 켜짐
  await b.ev("document.querySelector('#sessionTyped').value = 'more than'; document.querySelector('#sessionTyped').dispatchEvent(new Event('input', { bubbles: true })); true");
  await b.click("#sessionDictate"); await sleep(1500);
  u = await ui();
  const recording = u.state === "rec" && u.mic && /다 말했어요/.test(u.label);
  await b.click("#sessionDictate"); await sleep(250);
  const busy = await ui();
  await sleep(900);
  u = await ui();
  const post = await b.ev("window.__posts[0] || null");
  r.check(`${tag}: 누르면 녹음, 다시 누르면 멈추고 마이크를 끈다`, recording && !busy.mic && !u.mic, JSON.stringify(busy));
  r.check(`${tag}: 녹음 파일과 기사 제목 힌트를 보낸다 (${post?.type}, ${post?.size}B, "${post?.hint}")`, post && /^audio\//.test(post.type) && post.size > 0 && post.hint === (await b.ev("levels[currentLevel].title")));
  r.check(`${tag}: 받아 적은 글을 이미 적은 글 뒤에 붙이고 저장한다 (${u.typed})`, u.typed === "more than It is called COP31" && u.saved === u.typed && u.state === "idle" && /받아 적었어요/.test(u.note));

  // 하루 상한에 걸리면 이유를 알려 주고 글은 그대로
  await b.ev("window.__reply = { status: 429, body: { error: '오늘 무료 받아쓰기 횟수를 다 썼어요. 내일 오전 9시에 다시 쓸 수 있어요.', left: 0 } }; true");
  await b.click("#sessionDictate"); await sleep(1200); await b.click("#sessionDictate"); await sleep(1200);
  u = await ui();
  r.check(`${tag}: 횟수를 다 쓰면 알려 주고 적은 글은 그대로 둔다`, /다 썼어요/.test(u.note) && u.typed === "more than It is called COP31" && !u.mic);

  // 녹음 중 다른 앱으로 넘어가면 바로 끄고 보내지 않는다
  await b.ev("window.__reply = { status: 200, body: { text: 'should not appear', left: 98 } }; window.__posts.length = 0; true");
  await b.click("#sessionDictate"); await sleep(1300);
  const before = await b.ev("micOn()");
  await b.ev("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); true"); await sleep(600);
  await b.ev("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); true"); await sleep(400);
  u = await ui();
  r.check(`${tag}: 녹음 중 다른 앱으로 가면 마이크를 끄고 보내지 않는다`, before && !u.mic && u.state === "idle" && (await b.ev("window.__posts.length")) === 0 && /마이크를 껐어요/.test(u.note));

  // 녹음 중 다음 단계로 가면 끈다
  await b.click("#sessionDictate"); await sleep(1300);
  await b.click("#sessionNext"); await sleep(600);
  u = await ui();
  r.check(`${tag}: 녹음 중 단계를 옮기면 마이크를 끈다`, !u.mic && u.state === "idle" && (await b.ev("window.__posts.length")) === 0);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join("\n"));
  await b.close();
}
process.exit(r.summary() ? 0 : 1);
