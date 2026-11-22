// 운영 사이트에 공개된 뉴스 콘텐츠와 그 음성을 내려받아 로컬(또는 GitHub Actions 작업 폴더)을 되살린다.
// 매일 생성 작업은 이 위에 새 기사만 더한다. 운영 사이트가 곧 저장소라서 git에 음성을 쌓지 않는다.
// 실행: node tools/news/restore-from-site.mjs   (SITE_URL로 다른 주소 지정 가능)
// 받는 것: content/news/catalog.json·articles·img, audio/tts/af_heart/news/manifest.json·_formats.json·*.mp3
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = (process.env.SITE_URL || "https://echo-english-db6.pages.dev").replace(/\/+$/, "");
// 사이트가 초대제로 잠겨 있어서 파이프라인 열쇠를 함께 보낸다(환경변수 ECHO_PIPELINE_KEY 또는 tools/news/.pipeline-key).
const keyFile = path.join(root, "tools", "news", ".pipeline-key");
const KEY = (process.env.ECHO_PIPELINE_KEY || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, "utf8") : "")).trim();
const newsDir = path.join(root, "content", "news");
const audioDir = path.join(root, "audio", "tts", "af_heart", "news");

async function get(url, { json = false, optional = false } = {}) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { headers: KEY ? { "X-Echo-Key": KEY } : {}, signal: AbortSignal.timeout(60000) });
      if (response.status === 401 || response.status === 503) {
        throw Object.assign(new Error("사이트가 잠겨 있어 되살리지 못했습니다. 파이프라인 열쇠를 확인하세요."), { locked: true });
      }
      const type = response.headers.get("content-type") || "";
      // 없는 파일은 Pages가 앱 첫 화면(HTML)으로 답하므로 HTML이면 없는 것으로 본다.
      if (!response.ok || (type.includes("text/html") && !url.endsWith(".html"))) {
        if (optional) return null;
        throw new Error(`${response.status} ${type}`);
      }
      return json ? response.json() : Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (error.locked) throw error;
      if (attempt === 3) { if (optional) return null; throw new Error(`${url}: ${error.message}`); }
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

async function pool(items, size, worker) {
  let index = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (index < items.length) await worker(items[index++]);
  }));
}

const catalog = await get(`${SITE}/content/news/catalog.json`, { json: true, optional: true });
if (!catalog?.articles?.length) {
  console.log("운영 사이트에 공개된 뉴스가 없어 되살릴 것이 없습니다.");
  process.exit(0);
}
fs.mkdirSync(path.join(newsDir, "articles"), { recursive: true });
fs.mkdirSync(path.join(newsDir, "img"), { recursive: true });
fs.mkdirSync(audioDir, { recursive: true });
fs.writeFileSync(path.join(newsDir, "catalog.json"), JSON.stringify(catalog, null, 1));

let articleCount = 0;
await pool(catalog.articles, 6, async (entry) => {
  const article = await get(`${SITE}/content/news/articles/${encodeURIComponent(entry.slug)}.json`, { json: true, optional: true });
  if (article) { fs.writeFileSync(path.join(newsDir, "articles", `${entry.slug}.json`), JSON.stringify(article, null, 1)); articleCount += 1; }
  if (entry.image) {
    const image = await get(`${SITE}/content/news/${entry.image}`, { optional: true });
    if (image) fs.writeFileSync(path.join(newsDir, entry.image), image);
  }
});

const manifest = await get(`${SITE}/audio/tts/af_heart/news/manifest.json`, { json: true, optional: true }) || {};
const formats = await get(`${SITE}/audio/tts/af_heart/news/_formats.json`, { json: true, optional: true }) || {};
const hashes = [...new Set(Object.values(manifest))];
let downloaded = 0;
let missing = 0;
await pool(hashes, 16, async (hash) => {
  const file = path.join(audioDir, `${hash}.mp3`);
  if (fs.existsSync(file)) return;
  const audio = await get(`${SITE}/audio/tts/af_heart/news/${hash}.mp3`, { optional: true });
  if (audio) { fs.writeFileSync(file, audio); downloaded += 1; } else { missing += 1; delete formats[hash]; }
});
fs.writeFileSync(path.join(audioDir, "manifest.json"), JSON.stringify(manifest));
fs.writeFileSync(path.join(audioDir, "_formats.json"), JSON.stringify(formats));
const mb = fs.readdirSync(audioDir).reduce((sum, f) => sum + fs.statSync(path.join(audioDir, f)).size, 0) / 1048576;
console.log(`되살림: 기사 ${articleCount}/${catalog.articles.length}개, 음성 ${downloaded}개 새로 받음(없음 ${missing}개), 뉴스 음성 ${mb.toFixed(1)}MB`);
