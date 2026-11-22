// 초대 잠금 검사. 실행: GATE_URL=https://... node tools/qa/access-flow.mjs
//   코드는 tools/access/invites.local.json에서, 파이프라인 열쇠는 tools/news/.pipeline-key에서 읽는다(출력하지 않는다).
import fs from "node:fs";
import { reporter } from "./cdp.mjs";
const base = (process.env.GATE_URL || "http://127.0.0.1:8788").replace(/\/+$/, "");
const local = JSON.parse(fs.readFileSync(new URL("../access/invites.local.json", import.meta.url), "utf8"));
const key = fs.readFileSync(new URL("../news/.pipeline-key", import.meta.url), "utf8").trim();
const r = reporter("access-flow");
const get = (p, headers = {}) => fetch(base + p, { headers, redirect: "manual" });
const login = (code) => fetch(`${base}/__access`, { method: "POST", redirect: "manual", headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: base }, body: `code=${encodeURIComponent(code)}` });
const html = { Accept: "text/html" };

const catalog = await (await get("/content/news/catalog.json", { "X-Echo-Key": key })).json();
const manifest = await (await get("/audio/tts/af_heart/manifest.json", { "X-Echo-Key": key })).json();
const secret = ["/app.js", "/styles.css", "/index.html", "/content/news/catalog.json", `/content/news/articles/${catalog.articles[0].slug}.json`, `/content/news/${catalog.articles[0].image}`, "/audio/tts/af_heart/manifest.json", `/audio/tts/af_heart/${Object.values(manifest)[0]}.mp3`, "/%61pp.js", "//app.js", "/./app.js", "/app.js?x=/icons/", "/icons/..%2fapp.js", "/icons/none.svg", "/icons/", "/icons", "/icons/echo-icon.svg/..%2f..%2fapp.js", "/manifest.webmanifest/", "/api/enrich", "/api/enrich/", "/api/none", "/__access", "/__access/", "/icons/%2e%2e/app.js", "/manifest.webmanifest/../app.js", "/api/enrich/../../app.js", "/api/enrich%2f..%2f..%2fapp.js"];
for (const p of secret) {
  const res = await get(p); const body = await res.text();
  const leaked = /learningSession|"articles"\s*:|:root|data-home-mode/.test(body) || /audio|image\/(?!svg)/.test(res.headers.get("content-type") || "");
  r.check(`잠김: ${p.slice(0, 60)} → ${res.status}`, !leaked && res.status >= 300);
}
for (const p of ["/", "/index.html", "/anything"]) {
  const res = await get(p, html); const body = await res.text();
  r.check(`첫 화면은 초대 코드 화면: ${p} → ${res.status}`, res.status === 401 && /초대 코드/.test(body) && !/today-card/.test(body) && /no-store/.test(res.headers.get("cache-control")));
}
const sw = await get("/service-worker.js"); const swBody = await sw.text();
r.check("잠긴 기기에는 저장본을 지우는 서비스 워커", sw.status === 200 && /unregister/.test(swBody) && !/APP_SHELL/.test(swBody));
r.check("설치 정보·아이콘은 열림", (await get("/manifest.webmanifest")).status === 200 && (await get("/icons/echo-icon.svg")).status === 200);
r.check("AI 주소는 열쇠 없이 거절", (await fetch(`${base}/api/enrich`, { method: "POST", body: "{}" })).status === 403);
r.check("틀린 파이프라인 열쇠 거절", (await get("/app.js", { "X-Echo-Key": "x".repeat(key.length) })).status === 401);
for (const code of ["", "AAAA", "__proto__"]) {
  const res = await login(code);
  r.check(`틀린 코드 거절 (${code || "빈 값"})`, res.status === 401 && !res.headers.get("set-cookie"));
}
const cookies = {};
for (const [who, code] of Object.entries(local.invites)) {
  const res = await login(code.toLowerCase().replace(/-/g, " "));
  const set = res.headers.get("set-cookie") || "";
  cookies[who] = set.split(";")[0];
  r.check(`초대 ${who}: 들어가기, 안전한 쿠키`, res.status === 303 && /HttpOnly/.test(set) && /Secure/.test(set) && /SameSite=Lax/.test(set) && res.headers.get("location") === "/");
}
const me = Object.keys(cookies)[0];
const ok = { Cookie: cookies[me] };
const page = await get("/", { ...html, ...ok });
r.check("로그인하면 앱이 열림", page.status === 200 && /homeTopics/.test(await page.text()) && /noindex/.test(page.headers.get("x-robots-tag") || ""));
r.check("로그인하면 기사·음성이 열림", (await get("/content/news/catalog.json", ok)).status === 200 && /audio/.test((await get(`/audio/tts/af_heart/${Object.values(manifest)[0]}.mp3`, ok)).headers.get("content-type") || ""));
r.check("로그인하면 앱의 서비스 워커", /APP_SHELL/.test(await (await get("/service-worker.js", ok)).text()));
const [name, exp, sig] = cookies[me].split("=")[1].split(".");
const bad = async (value) => (await get("/app.js", { Cookie: `echo_access=${value}` })).status === 401;
r.check("고친 쿠키 거절 (만료 늘리기·이름 바꾸기·서명 바꾸기)", await bad(`${name}.${Number(exp) + 9999}.${sig}`) && await bad(`friend1.${exp}.${sig}`) && await bad(`${name}.${exp}.${"0".repeat(64)}`) && await bad(`constructor.${exp}.${sig}`) && await bad("..") && await bad(""));
// 시도 제한: LIMITS=1일 때만(로컬). 운영에서 돌리면 이 PC 주소의 새 입장이 한 시간 막힌다.
if (process.env.LIMITS) {
  const statuses = [];
  for (let i = 0; i < 6; i += 1) statuses.push((await login("ZZZZ")).status);
  const right = await login(Object.values(local.invites)[0]);
  r.check(`계속 틀리면 막고 맞는 코드도 막음 (${statuses.join(",")} → ${right.status})`, statuses.slice(0, 3).every((s) => s === 401) && statuses.at(-1) === 429 && right.status === 429);
  r.check("막혀도 이미 들어온 사람은 그대로 사용", (await get("/app.js", ok)).status === 200);
}
process.exit(r.summary() ? 0 : 1);
