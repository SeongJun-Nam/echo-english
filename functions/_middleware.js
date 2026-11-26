// 초대받은 사람만 쓰는 잠금. 모든 요청이 정적 파일보다 먼저 여기를 지난다.
//   비밀값 ECHO_INVITES      {"이름": "초대 코드의 SHA-256(hex)"}  (tools/access/invites.mjs가 만든다. 코드 원문은 서버에 없다)
//   비밀값 ECHO_SESSION_KEY  로그인 쿠키 서명 키
//   D1 ACCESS_DB             코드를 틀린 횟수(주소는 서명한 값으로만 저장). 4자리 코드라서 이 제한이 꼭 필요하다.
// 비밀값이나 D1이 없거나 깨졌으면 새로 들어오지 못한다(열어 두지 않는다).
const COOKIE = "echo_access";
const MAX_AGE = 180 * 24 * 3600;
const IP_TRIES_PER_HOUR = 5;
const ALL_TRIES_PER_DAY = 30; // 모든 주소를 합친 한도. 주소를 바꿔 가며 찍는 것을 막는다.
// 쿠키 없이 열어 두는 파일. 폴더째로 열지 않고 정확한 이름만 적는다(/icons/..%2fapp.js 같은 우회 방지).
const OPEN_FILES = new Set(["/manifest.webmanifest", "/icons/echo-icon.svg"]);
const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
export const normalizeCode = (code) => String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function sign(key, text) {
  const imported = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", imported, encoder.encode(text)));
}

function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function settings(env) {
  try {
    const invites = JSON.parse(env.ECHO_INVITES || "");
    const valid = invites && typeof invites === "object" && Object.entries(invites).every(([name, hash]) => /^[a-z0-9-]{1,24}$/.test(name) && /^[0-9a-f]{64}$/.test(hash));
    if (!valid || String(env.ECHO_SESSION_KEY || "").length < 32) return null;
    return { invites, key: env.ECHO_SESSION_KEY };
  } catch { return null; }
}

// 쿠키는 이름·만료·초대 코드 해시를 함께 서명한다. 초대를 지우거나 코드를 바꾸면 그 사람의 쿠키도 무효가 된다.
async function signedIn(request, config) {
  const raw = (request.headers.get("Cookie") || "").split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  const [name, exp, signature] = (raw ? raw.slice(COOKIE.length + 1) : "").split(".");
  if (!name || !signature || !Object.hasOwn(config.invites, name) || !(Number(exp) > Date.now() / 1000)) return false;
  return same(signature, await sign(config.key, `${name}.${exp}.${config.invites[name]}`));
}

const PRIVATE_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };

function loginPage(message = "", status = 401) {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#6d50df"><title>듣고 한마디 · 초대 코드</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#f7f6fc;color:#211f2b;font-family:system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
main{width:min(400px,100%);display:grid;gap:14px;padding:28px 24px;border:1px solid #e8e5f0;border-radius:22px;background:#fff}h1{margin:0;font-size:22px}p{margin:0;color:#656273;font-size:15px;line-height:1.55}form{display:grid;gap:10px}label{font-size:14px;font-weight:700}
input{width:100%;min-height:52px;padding:0 14px;border:1.5px solid #cfc9e2;border-radius:14px;font:inherit;font-size:22px;letter-spacing:.18em;text-transform:uppercase}button{min-height:52px;border:0;border-radius:14px;background:#6d50df;color:#fff;font:inherit;font-size:16px;font-weight:800;cursor:pointer}
input:focus-visible,button:focus-visible{outline:3px solid #b9a8f7;outline-offset:2px}.bad{color:#b3261e;font-weight:700}</style></head>
<body><main><h1>듣고 한마디</h1><p>초대받은 사람만 쓸 수 있어요. 받은 초대 코드를 넣어 주세요. 한 번 넣으면 이 기기에서 180일 동안 다시 묻지 않아요.</p>
<form method="post" action="/__access"><label for="code">초대 코드</label><input id="code" name="code" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" required maxlength="12" placeholder="4자리"${message ? ' aria-describedby="msg" aria-invalid="true"' : ""}>${message ? `<p class="bad" id="msg" role="alert">${message}</p>` : ""}<button type="submit">들어가기</button></form></main>
<script>(function(){try{caches.keys().then(function(k){k.filter(function(n){return n.indexOf("echo-")===0}).forEach(function(n){caches.delete(n)})});navigator.serviceWorker.getRegistrations().then(function(r){r.forEach(function(x){x.unregister()})})}catch(e){}var m=/[#&]invite=([A-Za-z0-9-]+)/.exec(location.hash);if(!m)return;history.replaceState(null,"",location.pathname);document.getElementById("code").value=m[1];${message ? "" : 'document.querySelector("form").submit();'}})();</script></body></html>`;
  return new Response(html, { status, headers: { ...PRIVATE_HEADERS, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; worker-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
}

// 잠그기 전에 앱을 설치했던 기기: 잠금 화면이 저장된 기사·음성을 지운다. 화면을 열지 않고 갱신만 하는 경우를 위해 저장된 기사·음성을 지우고 스스로 물러나는 서비스 워커를 준다(학습 기록은 건드리지 않는다).
const CLEANUP_WORKER = `self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",(event)=>event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key.startsWith("echo-")).map((key)=>caches.delete(key)))).then(()=>self.registration.unregister())));`;

// 한 번 시도할 때마다 먼저 횟수를 올리고(동시에 여러 번 보내도 한도를 넘지 못한다), 맞으면 되돌린다.
async function reserveTry(request, env, key) {
  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const place = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip; // IPv6는 /64 단위
  const ipKey = `ip:${(await sign(key, place)).slice(0, 24)}:${Math.floor(now / 3600)}`;
  const allKey = `all:${Math.floor(now / 86400)}`;
  const rows = await env.ACCESS_DB.prepare("SELECT k, n FROM tries WHERE k IN (?, ?)").bind(ipKey, allKey).all();
  const used = Object.fromEntries(rows.results.map((row) => [row.k, row.n]));
  if ((used[ipKey] || 0) >= IP_TRIES_PER_HOUR) return { blocked: "hour" };
  if ((used[allKey] || 0) >= ALL_TRIES_PER_DAY) return { blocked: "day" };
  const add = env.ACCESS_DB.prepare("INSERT INTO tries (k, n, at) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n");
  const [one, all] = await env.ACCESS_DB.batch([add.bind(ipKey, now), add.bind(allKey, now), env.ACCESS_DB.prepare("DELETE FROM tries WHERE at < ?").bind(now - 3 * 86400)]);
  if (one.results[0].n > IP_TRIES_PER_HOUR) return { blocked: "hour" };
  if (all.results[0].n > ALL_TRIES_PER_DAY) return { blocked: "day" };
  return { undo: () => env.ACCESS_DB.batch([ipKey, allKey].map((k) => env.ACCESS_DB.prepare("UPDATE tries SET n = n - 1 WHERE k = ? AND n > 0").bind(k))) };
}

async function enter(request, env, config, url) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== "null" && origin !== url.origin) return loginPage("잘못된 요청이에요.", 403);
  let code = "";
  try { code = normalizeCode((await request.formData()).get("code")); } catch { /* 빈 코드로 처리 */ }
  if (!code) return loginPage("초대 코드를 넣어 주세요.");
  let attempt;
  try { attempt = await reserveTry(request, env, config.key); } catch { return loginPage("지금은 코드를 확인할 수 없어요. 잠시 뒤 다시 해 주세요.", 503); }
  if (attempt.blocked) return loginPage(attempt.blocked === "hour" ? "여러 번 틀려서 잠시 막았어요. 한 시간쯤 뒤에 다시 해 주세요." : "오늘은 틀린 시도가 너무 많아 새로 들어올 수 없어요. 내일 다시 해 주세요.", 429);
  const hash = await sha256(code);
  const match = Object.entries(config.invites).find(([, saved]) => same(saved, hash));
  if (!match) return loginPage("초대 코드가 맞지 않아요. 다시 확인해 주세요.");
  try { await attempt.undo(); } catch { /* 횟수를 못 되돌려도 들어가는 데는 문제없다 */ }
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const cookie = `${match[0]}.${exp}.${await sign(config.key, `${match[0]}.${exp}.${match[1]}`)}`;
  return new Response(null, { status: 303, headers: { ...PRIVATE_HEADERS, Location: "/", "Set-Cookie": `${COOKIE}=${cookie}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax` } });
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  // 뉴스 생성용 AI 주소는 자체 열쇠(X-Echo-Key)로 검사한다(functions/api/enrich.js).
  if (url.pathname === "/api/enrich" && request.method === "POST") return next();
  // 설치 정보와 앱 아이콘은 브라우저가 쿠키 없이 받으므로 열어 둔다(기사·문장·음성은 없음).
  if (request.method === "GET" && OPEN_FILES.has(url.pathname)) return next();

  const config = settings(env);
  if (!config) return loginPage("지금은 들어갈 수 없어요. 잠금 설정을 확인해 주세요.", 503);
  if (url.pathname === "/__access") return request.method === "POST" ? enter(request, env, config, url) : Response.redirect(`${url.origin}/`, 303);

  const pipeline = env.ECHO_PIPELINE_KEY && same(request.headers.get("X-Echo-Key") || "", env.ECHO_PIPELINE_KEY);
  if (pipeline || await signedIn(request, config)) {
    const response = await next();
    const open = new Response(response.body, response);
    open.headers.set("X-Robots-Tag", "noindex, nofollow");
    if (!open.headers.get("Cache-Control")?.includes("no-")) open.headers.set("Cache-Control", "private, max-age=0, must-revalidate");
    return open;
  }

  if (url.pathname === "/service-worker.js") return new Response(CLEANUP_WORKER, { headers: { ...PRIVATE_HEADERS, "Content-Type": "text/javascript; charset=utf-8" } });
  // 화면 이동이 아니면(음성·기사 파일) 짧게 거절한다.
  if (!(request.headers.get("Accept") || "").includes("text/html")) return new Response("초대받은 사람만 볼 수 있습니다.", { status: 401, headers: { ...PRIVATE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  return loginPage();
}
