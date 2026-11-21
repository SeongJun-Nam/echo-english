// 매일 뉴스 콘텐츠 만들기 2단계 준비: 저장한 기사들에서 앱이 읽어 줄 텍스트를 모은다.
// 앱과 똑같이 만들기 위해 헤드리스 Chrome에서 앱의 함수(newsLessonFromGenerated·soundGroups·cleanToken)를 쓴다.
// 출력: content/news/tts-texts.json (generate-kokoro.mjs 입력), content/news/article-keys.json (기사별 필요한 음성 열쇠)
// 실행: 프로젝트 루트를 정적 서버로 띄운 뒤 ECHO_URL=http://127.0.0.1:<포트>/ node tools/news/collect-news-texts.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, sleep } from "../qa/cdp.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const newsDir = path.join(root, "content", "news");
const articleDir = path.join(newsDir, "articles");
const articles = fs.existsSync(articleDir)
  ? fs.readdirSync(articleDir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(articleDir, f), "utf8")))
  : [];

const b = await launch({ width: 1280 });
await b.open();
await sleep(800);
const result = await b.ev(`(() => {
  const articles = ${JSON.stringify(articles)};
  const out = new Map();
  const keysBySlug = {};
  for (const article of articles) {
    const keys = new Set();
    const add = (kind, text) => { const t = String(text || "").trim(); if (!t || !/[a-z0-9]/i.test(t)) return; const key = ttsKey(t); keys.add(key); if (!out.has(key)) out.set(key, { kind, text: t }); };
    for (const level of Object.values(article.levels || {})) {
      for (const item of level.items || []) {
        const lesson = newsLessonFromGenerated(item);
        add("sentence", lesson.sentence);
        add("phrase", lesson.phrase);
        (lesson.examples || []).forEach(([en]) => add("example", en));
        soundGroups(lesson.sentence, lesson.phrase).forEach((g) => add("group", g.words.join(" ")));
        lesson.sentence.split(/\\s+/).map(cleanToken).filter(Boolean).forEach((w) => add("word", w));
      }
    }
    keysBySlug[article.slug] = [...keys];
  }
  return { texts: [...out.entries()].map(([key, v]) => ({ key, ...v })), keysBySlug };
})()`);
await b.close();
fs.writeFileSync(path.join(newsDir, "tts-texts.json"), JSON.stringify(result.texts));
fs.writeFileSync(path.join(newsDir, "article-keys.json"), JSON.stringify(result.keysBySlug));
console.log(`기사 ${articles.length}개에서 음성 텍스트 ${result.texts.length}개를 모았다.`);
