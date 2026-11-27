// 매일 뉴스 콘텐츠 만들기 1단계: News in Levels에서 새 기사를 찾아 Level 1·2·3 전체 문장, 썸네일,
// 한국어 한 줄 요약, 문장별 한국어 번역·핵심 표현·뜻을 content/news/articles/<slug>.json으로 저장한다.
// 음성(2단계)과 목록 공개(3단계)는 tools/news/run-daily.ps1이 이어서 한다.
//
// 실행: node tools/news/update-news.mjs
//   NEWS_MAX_NEW   한 번에 새로 만들 기사 수 (기본 6) — 남은 기사는 다음 실행에 만든다.
//   NEWS_RETAIN    보관할 최근 기사 수 (기본 60) — 더 오래된 기사 파일·썸네일은 지운다.
//   ENRICH_URL     AI 엔드포인트 (기본 운영 https://echo-english-db6.pages.dev/api/enrich)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, categoryUrls, fetchSite, parseArticle, parseCatalog } from "./nil-parse.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const newsDir = path.join(root, "content", "news");
const articleDir = path.join(newsDir, "articles");
const imageDir = path.join(newsDir, "img");
const MAX_NEW = Number(process.env.NEWS_MAX_NEW || 6);
const RETAIN = Number(process.env.NEWS_RETAIN || 60);
const ENRICH_URL = process.env.ENRICH_URL || "https://echo-english-db6.pages.dev/api/enrich";
const KEY = fs.readFileSync(path.join(root, "tools", "news", ".pipeline-key"), "utf8").trim();
const CATEGORIES = ["news", "sport", "economy", "health", "science"];
fs.mkdirSync(articleDir, { recursive: true });
fs.mkdirSync(imageDir, { recursive: true });

const log = (...parts) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const slugOf = (base) => base.split("/").pop();
const articlePath = (slug) => path.join(articleDir, `${slug}.json`);
const readArticle = (slug) => { try { return JSON.parse(fs.readFileSync(articlePath(slug), "utf8")); } catch { return null; } };
const writeArticle = (article) => fs.writeFileSync(articlePath(article.slug), JSON.stringify(article, null, 1));

async function enrich(body) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(ENRICH_URL, { method: "POST", headers: { "Content-Type": "application/json", "X-Echo-Key": KEY }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
      return payload;
    } catch (error) {
      log(`  AI 요청 실패(${attempt}/3): ${error.message}`);
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
    }
  }
  return null;
}

// 한국어 번역·핵심 표현·뜻. 12문장씩 나눠 보낸다. 실패한 문장은 비워 두고 다음 실행에 다시 채운다.
// 이미 채운 칸은 바꾸지 않는다(만든 음성이 다시 바뀌지 않게). 빈 칸만 채운다.
async function enrichLevel(items) {
  for (let start = 0; start < items.length; start += 12) {
    const chunk = items.slice(start, start + 12);
    if (chunk.every(itemDone)) continue;
    const result = await enrich({ task: "translate", sentences: chunk.map((item) => item.sentence) });
    (result?.items || []).forEach((extra, index) => { if (chunk[index] && extra) ["ko", "phrase", "meaning"].forEach((key) => { if (!chunk[index][key]) chunk[index][key] = extra[key] || ""; }); });
  }
}

const itemDone = (item) => Boolean(item.ko && item.phrase && item.meaning);
// 보완은 기사마다 3번까지만 한다(AI가 계속 빈 값을 주는 문장 때문에 매일 한도를 쓰지 않게). 번역이 빈 기사는 공개되지 않으므로 계속 시도한다.
const MAX_FILL_TRIES = 3;
const isComplete = (article) => Boolean(article?.summary) && Object.values(article.levels || {}).every((level) => level.items.every((item) => item.ko))
  && ((article.fillTries || 0) >= MAX_FILL_TRIES || Object.values(article.levels || {}).every((level) => level.items.every(itemDone)));

async function downloadThumbnail(slug, candidates) {
  for (const url of candidates.filter(Boolean)) {
    try {
      if (!url.startsWith(`${SITE}/wp-content/`)) continue;
      const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) continue;
      const ext = (url.match(/\.(jpe?g|png|webp)(?:$|\?)/i)?.[1] || "jpg").toLowerCase().replace("jpeg", "jpg");
      const file = `${slug}.${ext}`;
      fs.writeFileSync(path.join(imageDir, file), Buffer.from(await response.arrayBuffer()));
      return `img/${file}`;
    } catch { /* 다음 후보 */ }
  }
  return "";
}

// 1) 목록 훑기: 전체 최신 + 카테고리별. 기사마다 카테고리를 모은다.
const found = new Map();
async function scan(category, urls) {
  for (const url of urls) {
    try {
      for (const item of parseCatalog(await fetchSite(url), 1)) {
        const entry = found.get(item.base) || { ...item, categories: new Set() };
        if (!entry.image && item.image) entry.image = item.image;
        if (category !== "all") entry.categories.add(category);
        found.set(item.base, entry);
      }
    } catch (error) {
      log(`목록 실패 ${url}: ${error.message}`);
    }
  }
}
await scan("all", categoryUrls("all", 1));
for (const category of CATEGORIES) await scan(category, categoryUrls(category, 1));
const recent = [...found.values()].filter((item) => item.date).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).slice(0, RETAIN);
if (!found.size) {
  log("기사 목록을 하나도 받지 못했습니다(접속 거부 또는 연결 문제). 이전 콘텐츠를 그대로 둡니다.");
  process.exit(1);
}
log(`목록에서 기사 ${found.size}개를 찾았고 최근 ${recent.length}개를 대상으로 한다.`);

// 2) 이미 있는 기사는 카테고리를 갱신하고, 빠진 썸네일과 덜 채워진 번역·요약은 다시 채운다.
let made = 0;
for (const item of recent) {
  const slug = slugOf(item.base);
  let article = readArticle(slug);
  if (article) {
    article.categories = [...new Set([...(article.categories || []), ...item.categories])];
    if (!article.categories.length) article.categories = ["news"];
    // 썸네일이 비었거나 파일이 사라진 기사는 목록의 사진으로 다시 받는다(AI 한도를 쓰지 않는다).
    if (!article.image || !fs.existsSync(path.join(newsDir, article.image))) {
      const image = await downloadThumbnail(slug, [item.image]);
      if (image) { article.image = image; log(`썸네일 보완: ${article.title}`); }
    }
    if (!isComplete(article) && made < MAX_NEW) {
      log(`보완: ${article.title}`);
      article.fillTries = (article.fillTries || 0) + 1;
      if (!article.summary) article.summary = (await enrich({ task: "summary", title: article.title, text: article.levels[1]?.items.map((i) => i.sentence).join(" ") }))?.summary || "";
      for (const level of Object.values(article.levels)) await enrichLevel(level.items);
      made += 1;
    }
    writeArticle(article);
    continue;
  }
  if (made >= MAX_NEW) continue;
  log(`새 기사: ${item.title} (${item.date})`);
  const levels = {};
  let og = "";
  let notNews = false;
  for (const level of [1, 2, 3]) {
    try {
      const parsed = parseArticle(await fetchSite(`${item.base}-level-${level}/`), item.base, level);
      // Level 1에 "Difficult words"가 없으면 뉴스가 아닌 홍보·광고 글이라 만들지 않는다.
      if (level === 1 && !parsed.isNews) { notNews = true; break; }
      og = og || parsed.image;
      levels[level] = { sourceUrl: parsed.sourceUrl, mediaUrl: parsed.mediaUrl, trackId: parsed.trackId, items: parsed.sentences.map((sentence) => ({ sentence, ko: "", phrase: "", meaning: "" })) };
    } catch (error) {
      log(`  Level ${level} 본문 실패: ${error.message}`);
    }
  }
  if (notNews) { log("  뉴스 기사가 아닌 홍보·광고 글이라 건너뜀"); continue; }
  if (!levels[1]) { log("  Level 1이 없어 건너뜀"); continue; }
  const thumb300 = og ? og.replace(/(\.(?:jpe?g|png|webp))$/i, "-300x150$1") : "";
  article = {
    slug,
    base: item.base,
    title: item.title,
    date: item.date,
    time: item.time,
    // 카테고리 쪽 목록에 안 나온 기사(전체 최신에만 있는 기사)는 시사로 둔다.
    categories: item.categories.size ? [...item.categories] : ["news"],
    image: await downloadThumbnail(slug, [item.image, thumb300, og]),
    summary: "",
    createdAt: new Date().toISOString(),
    levels
  };
  article.summary = (await enrich({ task: "summary", title: article.title, text: levels[1].items.map((i) => i.sentence).join(" ") }))?.summary || "";
  for (const level of Object.values(levels)) await enrichLevel(level.items);
  writeArticle(article);
  made += 1;
  const total = Object.values(levels).reduce((sum, level) => sum + level.items.length, 0);
  log(`  저장: Level ${Object.keys(levels).join("·")} 총 ${total}문장, 썸네일 ${article.image ? "있음" : "없음"}, 요약 ${article.summary ? "있음" : "없음"}, 번역 ${isComplete(article) ? "완료" : "일부"}`);
}

// 3) 보관 기간이 지난 기사(최근 목록에서 빠지고 날짜가 가장 오래된 것부터) 정리.
const all = fs.readdirSync(articleDir).filter((f) => f.endsWith(".json")).map((f) => readArticle(f.replace(/\.json$/, ""))).filter(Boolean)
  .sort((a, b) => `${b.date} ${b.time || ""}`.localeCompare(`${a.date} ${a.time || ""}`));
for (const old of all.slice(RETAIN)) {
  fs.rmSync(articlePath(old.slug), { force: true });
  if (old.image) fs.rmSync(path.join(newsDir, old.image), { force: true });
  log(`보관 기간 지남, 삭제: ${old.title} (${old.date})`);
}
log(`완료: 이번에 만든·보완한 기사 ${made}개, 보관 중 ${Math.min(all.length, RETAIN)}개`);
