// 기본 목소리(Kokoro Heart 미리 만든 음성) 재생 검사.
// 실행: 로컬 서버를 띄운 뒤 `node tools/qa/tts-flow.mjs`
import { launch, reporter, sleep } from "./cdp.mjs";
const r = reporter("tts-flow");

// 실제 소리는 내지 않고, 어떤 파일·어떤 브라우저 음성을 재생하려 했는지만 기록한다.
const STUB = `(() => {
  window.__played = [];
  HTMLMediaElement.prototype.play = function () {
    if (this.dataset.wake) { window.__wakes = (window.__wakes || 0) + 1; setTimeout(() => this.dispatchEvent(new Event("ended")), 5); return Promise.resolve(); }
    const src = this.src; const rate = this.playbackRate;
    window.__played.push({ kind: "file", src: src.slice(src.indexOf("/audio/")), rate });
    setTimeout(() => this.dispatchEvent(new Event("ended")), 20);
    return Promise.resolve();
  };
  speechSynthesis.speak = (u) => { window.__played.push({ kind: "browser", text: u.text }); setTimeout(() => u.onend && u.onend(), 20); };
  return true;
})()`;

for (const [width, touch] of [[1280, false], [390, true]]) {
  const tag = `${width}${touch ? "-touch" : ""}`;
  const b = await launch({ width, height: 900, touch });
  await b.open();
  await b.ev("localStorage.clear(); true");
  await b.open();
  await sleep(800);
  await b.ev(STUB);
  await b.ev("loadTtsManifest()");
  const manifestSize = await b.ev("Object.keys(ttsManifest || {}).length");
  r.check(`${tag}: manifest loaded (${manifestSize} entries)`, manifestSize > 500);

  // 세션: 듣기 재생 → 미리 만든 파일
  await b.click("#homeStart"); await sleep(300);
  await b.ev("window.__played.length = 0; true");
  await b.click("#sessionPlay");
  await sleep(200);
  let played = await b.ev("window.__played.slice()");
  const sentence = await b.ev("lessons()[learningSession.idx].sentence");
  const inManifest = await b.ev(`hasPrerenderedAudio(${JSON.stringify(sentence)})`);
  r.check(`${tag}: lesson sentence plays ${inManifest ? "pre-rendered file" : "browser voice (not built-in)"} (${JSON.stringify(played[0])})`, played.length >= 1 && (inManifest ? played[0].kind === "file" && played[0].src.includes("/audio/tts/af_heart/") : played[0].kind === "browser"));

  // 블루투스·카플레이 앞부분 잘림: 쉬었다가 누르면 무음으로 먼저 깨우고, 연달아 누르면 바로 재생한다
  await sleep(400);
  const wake = await b.ev(`(async () => {
    const url = prerenderedAudioUrl(${JSON.stringify(sentence)});
    const wakes = () => window.__wakes || 0;
    window.__wakes = 0; audioLastEnded = 0;
    await playPrerendered(url, null, 1, "x");
    const afterIdle = wakes();
    await playPrerendered(url, null, 1, "x");
    const rapid = wakes();
    // 재생 중에 다른 재생을 누른 경우(이전 재생이 아직 끝나지 않음)도 바로 재생
    audioLastEnded = 0; audioBusy = true;
    const busyWake = audioOutputAsleep();
    audioBusy = false;
    // 무음을 트는 동안 멈추면 음성은 나오지 않는다
    window.__wakes = 0; audioLastEnded = 0;
    const keep = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this.dataset.wake) { window.__wakes++; return Promise.resolve(); } window.__played.push({ kind: "file", src: "late" }); return Promise.resolve(); };
    window.__played.length = 0;
    const p = playPrerendered(url, null, 1, "x");
    stopSpeech(); await p.catch(() => {});
    await new Promise((r) => setTimeout(r, 1700));
    HTMLMediaElement.prototype.play = keep;
    return { afterIdle, rapid, busyWake, stopped: window.__played.length === 0 && window.__wakes === 1 };
  })()`);
  r.check(`${tag}: after a pause the speaker is woken with silence first; rapid replays do not wait (${JSON.stringify(wake)})`, wake.afterIdle === 1 && wake.rapid === 1 && wake.busyWake === false && wake.stopped);

  // 내장 문장 직접 확인: 모든 일상 회화 Level 1 문장과 덩어리
  const coverage = await b.ev(`(() => { const rows = LOCAL_DAILY_PACK_SEEDS.routine.levels[1]; const miss = []; rows.forEach((row) => { [row[0], row[2]].forEach((t) => { if (!hasPrerenderedAudio(t)) miss.push(t); }); }); return { total: rows.length * 2, miss }; })()`);
  r.check(`${tag}: built-in daily sentences + chunks all have audio (${coverage.total - coverage.miss.length}/${coverage.total})`, coverage.miss.length === 0, JSON.stringify(coverage.miss.slice(0, 5)));

  // 아래 검사는 내장 문장으로 한다(로컬 서버는 실시간 뉴스를 받아올 수 있어서 현재 레슨 문장이 내장 문장이 아닐 수 있다).
  const builtIn = "That works for me.";
  r.check(`${tag}: built-in sentence has audio`, await b.ev(`hasPrerenderedAudio(${JSON.stringify(builtIn)})`));
  // 속도: 0.6 요청은 0.65로 제한, 0.8은 그대로
  await b.ev("window.__played.length = 0; true");
  await b.ev(`speak(${JSON.stringify(builtIn)}, null, 0.8)`);
  await b.ev(`speak(${JSON.stringify(builtIn)}, null, 0.6)`);
  played = await b.ev("window.__played.slice()");
  r.check(`${tag}: playbackRate follows speed (0.8 → ${played[0]?.rate}, 0.6 → ${played[1]?.rate})`, Math.abs(played[0]?.rate - 0.8) < 0.01 && Math.abs(played[1]?.rate - 0.65) < 0.01);

  // 기본 속도 1.0 고정: 예전에 0.8을 저장한 기기에서도 수업·쉐도잉·받아쓰기가 모두 1.0으로 재생된다.
  await b.ev("localStorage.setItem('echoSpeechRate', '0.8'); true");
  await b.open(); await sleep(900); await b.ev(STUB.replace("{ kind: \"browser\", text: u.text }", "{ kind: \"browser\", text: u.text, rate: u.rate }")); await b.ev("loadTtsManifest()");
  const rates = {};
  await b.click("#homeStart"); await sleep(300);
  const grab = async (name, action) => { await b.ev("window.__played.length = 0; true"); await action(); await sleep(400); rates[name] = (await b.ev("window.__played.slice()"))[0]?.rate; };
  await grab("수업", () => b.click("#sessionPlay"));
  await b.click("#sessionTools"); await b.click("[data-tool=shadow]"); await sleep(300);
  await grab("쉐도잉", () => b.click("#shadowPlay"));
  await b.ev("stopShadowSequence(); true");
  await b.click("#practiceBack"); await sleep(200); await b.click("#sessionTools"); await b.click("[data-tool=dictation]"); await sleep(300);
  await grab("받아쓰기", () => b.click("#dictationPlay"));
  await b.click("#practiceBack"); await sleep(200);
  await grab("예비 목소리", () => b.ev("speak('Zebras juggle purple umbrellas.')"));
  r.check(`${tag}: default speed is 1.0 everywhere even with 0.8 stored (${JSON.stringify(rates)})`, Object.values(rates).length === 4 && Object.values(rates).every((x) => x === 1) && (await b.ev("localStorage.getItem('echoSpeechRate')")) === null);

  // 목록에 없는 텍스트 → 브라우저 음성
  await b.ev("window.__played.length = 0; true");
  await b.ev("speak('Zebras juggle purple umbrellas quietly.', null, 0.8)");
  played = await b.ev("window.__played.slice()");
  r.check(`${tag}: unknown text falls back to browser voice`, played.length === 1 && played[0].kind === "browser");

  // 파일 재생 실패 → 브라우저 음성으로 이어서 읽기
  await b.ev(`(() => { const original = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { HTMLMediaElement.prototype.play = original; window.__played.push({ kind: "file-failed" }); return Promise.reject(new Error("blocked")); }; window.__played.length = 0; return true; })()`);
  await b.ev(`speak(${JSON.stringify(builtIn)}, null, 0.8)`);
  played = await b.ev("window.__played.slice()");
  r.check(`${tag}: failed file playback falls back to browser voice`, played.length === 2 && played[0].kind === "file-failed" && played[1].kind === "browser");

  // 차례로 듣기(speakSequence): 단어마다 파일
  await b.ev("window.__played.length = 0; true");
  await b.ev("speakSequence(['sugar', 'chemicals'], null, 0.75)");
  played = await b.ev("window.__played.slice()");
  r.check(`${tag}: speakSequence plays each word file (${played.map((p) => p.kind).join(",")})`, played.length === 2 && played.every((p) => p.kind === "file"));

  // 설정 화면: 고정 목소리 표시
  await b.ev("document.querySelector('#dictionaryDialog')?.open && document.querySelector('#dictionaryDialog').close(); true");
  await b.click("#sessionSettings"); await sleep(300);
  const settings = await b.ev("({ name: ttsVoiceName.textContent, note: ttsVoiceNote.textContent, fallback: (document.querySelector('#ttsFallbackName') || {}).textContent })");
  r.check(`${tag}: settings shows fixed voice (${settings.name})`, /Kokoro Heart/.test(settings.name) && /고정/.test(settings.name) && /Kokoro Heart/.test(settings.note));
  await b.ev("window.__played.length = 0; true");
  await b.click("#ttsPreviewButton"); await sleep(200);
  played = await b.ev("window.__played.slice()");
  r.check(`${tag}: 미리 듣기 plays Kokoro file`, played.length >= 1 && played[0].kind === "file");

  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join("\n"));
  await b.close();
}
process.exit(r.summary() ? 0 : 1);
