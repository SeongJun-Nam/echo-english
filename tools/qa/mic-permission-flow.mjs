// ECHO_URL=http://127.0.0.1:8765/ node tools/qa/mic-permission-flow.mjs
// Chrome의 실제 권한 검사와 가상 입력을 사용한다. iPhone 환경 모의는 안내 문구만 검증한다.
import { launch, reporter, sleep } from "./cdp.mjs";

const r = reporter("mic-permission-flow");
const url = process.env.ECHO_URL || "http://127.0.0.1:8765/";
const b = await launch({ width: 390, touch: true, fakeMic: true, autoGrantMic: false });
async function permission(setting) {
  const result = await b.send("Browser.setPermission", {
    permission: { name: "microphone" }, setting, origin: new URL(url).origin
  });
  if (result.error) throw new Error(result.error.message);
}
async function waitFor(condition) {
  for (let i = 0; i < 100; i++) {
    if (await b.ev(condition)) return;
    await sleep(50);
  }
  throw new Error("Timed out waiting for " + condition);
}
const clickMic = () => b.click("#sessionDictate");
const hold = () => b.ev("window.gate = new Promise(resolve => window.allow = resolve); true");
const hide = (hidden) => b.ev(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${hidden} }); document.dispatchEvent(new Event('visibilitychange'))`);

try {
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.calls = 0;
    window.tracks = [];
    window.live = () => tracks.some(t => t.readyState === "live");
    const capture = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async constraints => {
      calls++;
      if (window.gate) await gate;
      const stream = await capture(constraints);
      tracks.push(...stream.getTracks());
      return stream;
    };
  ` });
  await permission("denied");
  await b.open(url);
  await b.click("#homeStart");
  r.check("첫 진입 시 마이크를 요청하지 않고 일반 Chrome에 iPhone 안내를 표시하지 않는다",
    await b.ev("calls === 0 && !document.querySelector('#sessionBody details')"));
  await clickMic();
  await waitFor("typedDictation.state === 'idle'");
  r.check("거부 후 재시도가 가능하고 직접 입력을 안내한다",
    await b.ev("calls === 1 && !live() && !sessionDictate.disabled && sessionDictateStatus.textContent.includes('직접 입력')"));
  await permission("granted");
  await hold();
  await clickMic();
  await clickMic();
  await b.click("#sessionNext");
  await b.click("#sessionBack");
  await clickMic();
  await b.ev("allow()");
  await waitFor("typedDictation.state === 'rec'");
  r.check("재시도 및 단계 복귀 시 대기 중인 요청 하나로 녹음한다",
    await b.ev("calls === 2 && tracks.length === 1 && live()"));
  r.check("녹음 종료와 동시에 트랙을 닫는다", await b.ev("sessionDictate.click(); !live()"));
  await waitFor("typedDictation.state === 'idle'");

  // 같은 브라우저에서 새 문서를 연다. 권한을 다시 설정하지 않는다.
  await b.send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1" });
  await b.open(new URL("/?source=pwa", url).href);
  await b.click("#homeStart");
  const help = () => b.ev("document.querySelector('#sessionBody details')?.textContent || ''");
  r.check("주소의 source 값과 무관하게 Safari 탭에서는 사이트별 설정을 안내한다",
    /페이지 메뉴.*웹사이트 설정.*마이크.*허용/.test(await help()) && !(await help()).includes("홈 화면"));
  await b.ev("Object.defineProperty(navigator, 'standalone', {value:true}); drawLearningSession()");
  r.check("홈 화면 앱에서는 재실행 제약과 Safari의 적용 범위를 구분한다",
    /홈 화면 앱.*다시 열 때.*Safari.*적용되지 않을 수/.test(await help()));
  r.check("새 문서에서도 브라우저 허용 상태가 유지되고 자동 요청은 없다",
    await b.ev("navigator.permissions.query({name:'microphone'}).then(p => p.state === 'granted' && calls === 0 && !live())"));
  await clickMic();
  await waitFor("typedDictation.state === 'rec'");
  r.check("첫 탭 한 번으로 녹음한다", await b.ev("calls === 1 && live()"));
  await hide(true);
  await clickMic();
  await hide(false);
  r.check("숨김 중 탭과 복귀로 다시 요청하지 않는다", await b.ev("calls === 1 && !live()"));
  await hold();
  await clickMic();
  await hide(true);
  await hide(false);
  await b.ev("allow()");
  await waitFor("tracks.length === 2 && !live()");
  r.check("백그라운드 이동 뒤 늦은 허용은 폐기한다", await b.ev("calls === 2 && typedDictation.state === 'idle'"));
  await hold();
  await clickMic();
  for (let i = 0; i < 3; i++) await b.click("#sessionNext");
  await b.click("#sessionRecBtn");
  await b.ev("allow()");
  await waitFor("sessionRec.state === 'rec'");
  r.check("듣기에서 말하기로 옮겨 다시 누르면 말하기만 대기 중인 요청을 사용한다",
    await b.ev("live() && calls === 3 && typedDictation.state === 'idle'"));
  await b.click("#sessionBack");
  r.check("말하기 단계 종료 후 트랙이 없다", await b.ev("!live()"));
  await b.click("#sessionBack");
  await b.click("#sessionBack");
  await clickMic();
  await waitFor("typedDictation.state === 'rec'");
  await b.click("#sessionSettings");
  r.check("설정을 열면 즉시 녹음을 중단한다", await b.ev("settingsSheet.open && !live()"));
  await b.click("#closeSettingsSheet");
  r.check("설정을 닫아도 자동으로 재개하지 않는다",
    await b.ev("!live() && calls === 4 && typedDictation.state === 'idle'"));
  // 다른 앱 안의 브라우저(2026-12-31): 마이크를 처음 누를 때 Safari로 여는 안내를 한 번 펼친다.
  const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const inApp = async (agent) => {
    await b.send("Emulation.setUserAgentOverride", { userAgent: agent });
    await b.open(url); await b.click("#homeStart");
    if (await b.ev("learningSession.step") > 0) for (let i = 0; i < 3; i++) await b.click("#sessionBack");
    return b.ev("({ app: inAppBrowser(), help: document.querySelector('#micHelp')?.textContent.replace(/\\s+/g, ' ') || '', open: document.querySelector('#micHelp')?.open, link: document.querySelector('#openSafari')?.getAttribute('href') || '' })");
  };
  let app = await inApp(`${UA} Mobile/15E148 KAKAOTALK 26.1.0`);
  r.check("카카오톡 안에서는 Safari로 여는 안내와 단추가 있고 처음에는 접혀 있다",
    app.app === "kakao" && app.open === false && /카카오톡 안에서 연 화면/.test(app.help) && /공유 단추.*Safari/.test(app.help) && /페이지 메뉴.*웹사이트 설정.*마이크.*허용/.test(app.help) && /초대 코드를 다시/.test(app.help), JSON.stringify(app));
  r.check("Safari로 열기 주소에는 사이트 첫 주소만 들어간다", app.link === `kakaotalk://web/openExternal?url=${encodeURIComponent(new URL(url).origin + "/")}`, app.link);
  await clickMic();
  await waitFor("typedDictation.state === 'rec'");
  r.check("마이크를 처음 누르면 안내가 펼쳐지고 녹음은 그대로 된다", await b.ev("micHelp.open && calls === 1 && live()"));
  await clickMic();
  await waitFor("typedDictation.state === 'idle'");
  // 카카오톡 안에서 실제로 보이는 높이(656px)에서 안내와 마이크 단추가 아래 막대에 가려지지 않는다.
  const seen = async (mic) => {
    await b.ev("micHelpState.open = micHelpState.shown = false; drawLearningSession(); scrollTo(0, 0); true");
    await b.click(mic);
    await waitFor("live()");
    await sleep(300);
    const v = await b.ev(`(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(); return { mic: box("${mic}").top, help: box("#micHelp").bottom, link: box("#openSafari").bottom, foot: box(".ls-foot").top }; })()`);
    await b.click(mic);
    await waitFor("!live() && typedDictation.state === 'idle' && !sessionRec.pending");
    return { ...v, ok: v.mic >= 0 && v.link <= v.foot && v.help <= v.foot };
  };
  await b.viewport(390, 656);
  const atListen = await seen("#sessionDictate");
  for (let i = 0; i < 3; i++) await b.click("#sessionNext");
  const atSpeak = await seen("#sessionRecBtn");
  for (let i = 0; i < 3; i++) await b.click("#sessionBack");
  await b.viewport(390);
  r.check("작은 화면에서도 처음 펼친 안내와 마이크 단추가 함께 보인다", atListen.ok && atSpeak.ok, JSON.stringify([atListen, atSpeak]));
  await b.ev("document.querySelector('#micHelp').open = false; true"); await sleep(100);
  for (let i = 0; i < 3; i++) await b.click("#sessionNext");
  await b.click("#sessionRecBtn");
  await waitFor("sessionRec.state === 'rec'");
  r.check("접은 안내는 말하기 단계에서 다시 저절로 펼치지 않는다", await b.ev("!!document.querySelector('#micHelp') && !document.querySelector('#micHelp').open && live()"));
  await b.click("#sessionBack");
  app = await inApp(`${UA} Mobile/15E148 Instagram 400.0`);
  r.check("이름을 모르는 다른 앱에서는 공유 단추 안내만 한다", app.app === "app" && !app.link && /다른 앱 안에서/.test(app.help), JSON.stringify(app));
  const plain = [];
  for (const tail of ["Version/26.0 Mobile/15E148 Safari/604.1", "CriOS/140.0 Mobile/15E148 Safari/604.1"]) plain.push((await inApp(`${UA} ${tail}`)).app);
  r.check("Safari와 Chrome 앱은 다른 앱 안의 브라우저로 보지 않는다", plain.every((x) => x === ""), JSON.stringify(plain));
  r.check("브라우저 예외가 없다", !b.errors.length, b.errors.join("\n"));
} finally {
  await b.close();
}
process.exit(r.summary() ? 0 : 1);
