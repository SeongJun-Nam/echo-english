const ASSET_VERSION = "20260830-beta-comprehension-2";
const CACHE_NAME = `echo-pwa-v${ASSET_VERSION}`;
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css?v=20260830-beta-comprehension-2",
  "/app.js?v=20260830-beta-comprehension-2",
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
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

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(cacheFirst(request));
});
