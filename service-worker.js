const ASSET_VERSION = "20261127-news-only-1";
const CACHE_NAME = `echo-pwa-v${ASSET_VERSION}`;
// 미리 만든 Kokoro 음성은 따로 캐시해서, 앱을 새로 배포해도 이미 들은 음성을 다시 받지 않게 한다.
// 폴더 이름에 목소리 id가 들어 있어서 목소리가 바뀌면 캐시도 바뀐다.
// v3: 앞뒤 무음을 빼고 음량을 맞춘 새 음성(같은 파일 이름)으로 바뀌어서, 예전 캐시는 지우고 새로 받는다.
const AUDIO_CACHE = "echo-tts-af_heart-v3";
// 휴대폰 저장 공간 보호: 들은 음성은 최대 1,500개(약 12MB)까지만 두고, 넘으면 먼저 받은 것부터 지운다.
const MAX_AUDIO_ENTRIES = 1500;
let audioPutsSinceTrim = 0;
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=20261127-news-only-1",
  "/app.js?v=20261127-news-only-1",
  "/manifest.webmanifest",
  "/icons/echo-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME && key !== AUDIO_CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isNewsBridgeApi(url) {
  return url.pathname === "/api/articles" || url.pathname === "/api/article";
}

function isDailyConversationApi(url) {
  return url.pathname === "/api/daily-conversation";
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw error;
  }
}

async function audioCacheFirst(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.status === 200) {
    await cache.put(request, response.clone());
    audioPutsSinceTrim += 1;
    if (audioPutsSinceTrim >= 25) { audioPutsSinceTrim = 0; trimAudioCache(cache); }
  }
  return response;
}

async function trimAudioCache(cache) {
  try {
    const keys = await cache.keys();
    const extra = keys.length - MAX_AUDIO_ENTRIES;
    for (let i = 0; i < extra; i += 1) await cache.delete(keys[i]);
  } catch { /* 다음에 다시 정리한다 */ }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isNewsBridgeApi(url)) {
    event.respondWith(fetch(request));
    return;
  }

  if (isDailyConversationApi(url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.pathname.startsWith("/audio/tts/")) {
    event.respondWith(url.pathname.endsWith("/manifest.json") ? networkFirst(request) : audioCacheFirst(request));
    return;
  }

  // 매일 만든 뉴스와 일상 회화 그림: 목록·기사 파일은 새 내용을 먼저 확인하고(오프라인이면 저장본), 썸네일은 저장본 우선.
  if (url.pathname.startsWith("/content/news/") || url.pathname.startsWith("/images/daily/")) {
    event.respondWith(url.pathname.endsWith(".json") ? networkFirst(request) : cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(cacheFirst(request));
});
