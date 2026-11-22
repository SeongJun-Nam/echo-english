// 매일 뉴스 콘텐츠 만들기 3단계: 음성까지 다 만든 기사만 content/news/catalog.json에 싣는다.
// 음성이 아직 없는 기사는 다음 실행에서 만들어진 뒤 올라간다. 그동안 학습자는 이미 올라간 기사로 공부한다.
// 실행: node tools/news/publish-catalog.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const newsDir = path.join(root, "content", "news");
const articleDir = path.join(newsDir, "articles");
const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; } };

const keysBySlug = readJson(path.join(newsDir, "article-keys.json"), {});
const available = new Set([
  ...Object.keys(readJson(path.join(root, "audio", "tts", "af_heart", "manifest.json"), {})),
  ...Object.keys(readJson(path.join(root, "audio", "tts", "af_heart", "news", "manifest.json"), {}))
]);
const newsAudioDir = path.join(root, "audio", "tts", "af_heart", "news");
const newsManifest = readJson(path.join(newsAudioDir, "manifest.json"), {});
const fileExists = (key) => !newsManifest[key] || fs.existsSync(path.join(newsAudioDir, `${newsManifest[key]}.mp3`));

const articles = (fs.existsSync(articleDir) ? fs.readdirSync(articleDir) : [])
  .filter((f) => f.endsWith(".json"))
  .map((f) => readJson(path.join(articleDir, f), null))
  .filter(Boolean)
  .sort((a, b) => `${b.date} ${b.time || ""}`.localeCompare(`${a.date} ${a.time || ""}`));

// 번역·요약이 빈 기사는 음성이 있어도 올리지 않는다(AI 무료 한도를 다 쓴 날). update-news.mjs가 다음 실행에 채운다.
const translated = (article) => Boolean(article.summary) && Object.values(article.levels || {}).every((level) => level.items.every((item) => item.ko));

const ready = [];
const waiting = [];
for (const article of articles) {
  const keys = keysBySlug[article.slug] || [];
  const missing = keys.filter((key) => !available.has(key) || !fileExists(key));
  if (keys.length && !missing.length && translated(article)) ready.push(article);
  else waiting.push({ title: article.title, reason: !translated(article) ? "번역·요약 미완성" : `남은 음성 ${missing.length || "목록 없음"}` });
}

const catalog = {
  updatedAt: new Date().toISOString(),
  voice: "af_heart",
  articles: ready.map((a) => ({
    slug: a.slug,
    base: a.base,
    title: a.title,
    date: a.date,
    image: a.image || "",
    summary: a.summary || "",
    categories: a.categories || [],
    counts: Object.fromEntries(Object.entries(a.levels || {}).map(([level, data]) => [level, data.items.length]))
  }))
};
fs.writeFileSync(path.join(newsDir, "catalog.json"), JSON.stringify(catalog, null, 1));
console.log(`공개: ${ready.length}개 (음성 완료) · 대기: ${waiting.length}개`);
waiting.forEach((w) => console.log(`  대기 중: ${w.title} — ${w.reason}`));
