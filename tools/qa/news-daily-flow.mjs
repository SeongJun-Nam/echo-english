// 매일 만든 뉴스 콘텐츠(content/news + Kokoro Heart 음성) 흐름 검사.
// 실행: 빌드 후 pages-dist를 정적 서버로 띄우고 `ECHO_URL=http://127.0.0.1:<포트>/ node tools/qa/news-daily-flow.mjs`
//       운영: `ECHO_URL=https://echo-english-db6.pages.dev/ node tools/qa/news-daily-flow.mjs`
import { launch, reporter, sleep } from "./cdp.mjs";
const r = reporter("news-daily-flow");
const URL = process.env.ECHO_URL || "http://127.0.0.1:8790/";
const STUB = `(() => {
  window.__played = [];
  HTMLMediaElement.prototype.play = function () { if (this.dataset.wake) { setTimeout(() => this.dispatchEvent(new Event("ended")), 5); return Promise.resolve(); } window.__played.push({ kind: "file", text: this.dataset.text || "" }); setTimeout(() => this.dispatchEvent(new Event("ended")), 10); return Promise.resolve(); };
  speechSynthesis.speak = (u) => { window.__played.push({ kind: "browser", text: u.text }); setTimeout(() => u.onend && u.onend(), 10); };
  return true;
})()`;

const get = async (path) => { const res = await fetch(new globalThis.URL(path, URL)); return res.ok ? res.json() : null; };
const catalog = await get("content/news/catalog.json");
const articles = catalog?.articles || [];
r.check(`catalog.json lists ${articles.length} published articles (voice ${catalog?.voice})`, articles.length >= 1 && catalog.voice === "af_heart");
r.check("every published article has a thumbnail, Korean summary, date and Level 1 count", articles.every((a) => a.image && /[가-힣]/.test(a.summary) && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && a.counts?.[1] > 0));
const newest = articles[0];
const article = newest && await get(`content/news/articles/${newest.slug}.json`);
r.check(`article file for "${newest?.title}" has Levels ${Object.keys(article?.levels || {}).join("·")}`, Boolean(article?.levels?.[1]?.items?.length));
const imageRes = newest && await fetch(new globalThis.URL(`content/news/${newest.image}`, URL));
await imageRes?.arrayBuffer().catch(() => null); // 응답을 끝까지 읽어 둔다(읽지 않은 채 연결이 닫히면 Node가 멈춘다)
r.check(`thumbnail is served from this site (${imageRes?.status} ${imageRes?.headers.get("content-type")})`, imageRes?.ok && /image\//.test(imageRes.headers.get("content-type") || ""));

for (const [width, touch] of [[1280, false], [390, true]]) {
  const tag = `${width}${touch ? "-touch" : ""}`;
  const b = await launch({ width, height: 1000, touch });
  await b.open(URL);
  await b.ev("localStorage.clear(); localStorage.setItem('echoContentMode', 'news'); true");
  await b.open(URL);
  await b.ev(STUB);
  await sleep(2500);
  const home = await b.ev("({ title: levels[currentLevel].title, base: selectedArticleBase, count: lessons().length })");
  r.check(`${tag}: news mode opens the newest article by default (${home.title}, ${home.count} sentences)`, home.base === newest.base && home.count === newest.counts[1]);
  await b.click("#homePick"); await sleep(400);
  // 썸네일은 지연 로딩이라, 카드를 하나씩 화면에 보이게 한 뒤 다 받을 때까지(최대 8초) 기다린다.
  await b.ev(`(async () => {
    for (const img of document.querySelectorAll('#sheetArticleList img.news-thumb')) {
      img.scrollIntoView({ block: 'nearest' });
      const until = Date.now() + 8000;
      while (!(img.complete && img.naturalWidth > 0) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
    }
    document.querySelector('#sheetArticleList').scrollTop = 0;
    return true;
  })()`);
  const list = await b.ev("({ cards: document.querySelectorAll('#sheetArticleList .news-card').length, imgs: [...document.querySelectorAll('#sheetArticleList img.news-thumb')].filter((img) => img.complete && img.naturalWidth > 0).length, summaries: [...document.querySelectorAll('#sheetArticleList .news-summary:not(.pending)')].length, bundled: document.querySelectorAll('#sheetArticleList .lesson-opt:not(.news-card)').length, status: document.querySelector('#catalogStatus').textContent })");
  r.check(`${tag}: lesson sheet shows ${list.cards} new-article cards (${list.imgs} thumbnails loaded, ${list.summaries} Korean summaries) and ${list.bundled} built-in lessons (the bundled article hides when the daily list exists)`, list.cards === articles.length && list.imgs === articles.length && list.summaries === articles.length && list.bundled === 0);
  r.check(`${tag}: status explains new articles (${list.status.slice(0, 40)}…)`, /새 기사 \d+개/.test(list.status));
  const overlap = await b.ev("(() => { const cards = [...document.querySelectorAll('#sheetArticleList .news-card')].slice(0, 4); return cards.some((c, i) => i && c.getBoundingClientRect().top < cards[i - 1].getBoundingClientRect().bottom - 1) || cards.some((c) => c.scrollHeight > c.clientHeight + 1); })()");
  r.check(`${tag}: cards do not overlap or clip`, overlap === false);
  // 마지막 새 기사 카드를 고른다
  const pick = articles[articles.length - 1];
  await b.ev(`document.querySelector('#sheetArticleList .news-card[data-value="${pick.base}"]').click(); true`);
  await sleep(1500);
  const chosen = await b.ev(`(() => { const ls = lessons(); return { base: selectedArticleBase, count: ls.length, korean: ls.filter((l) => /[가-힣]/.test(l.korean) && !/원문의 정확한 문장/.test(l.korean)).length, phrases: ls.filter((l) => l.sentence.toLowerCase().includes(l.phrase.toLowerCase())).length, audio: ls.filter((l) => hasPrerenderedAudio(l.sentence) && hasPrerenderedAudio(l.phrase)).length, groups: ls.flatMap((l) => soundGroups(l.sentence, l.phrase)).filter((g) => !hasPrerenderedAudio(g.words.join(' '))).length }; })()`);
  r.check(`${tag}: picking "${pick.title}" loads ${chosen.count}/${pick.counts[1]} sentences with Korean translations (${chosen.korean}) and in-sentence chunks (${chosen.phrases})`, chosen.base === pick.base && chosen.count === pick.counts[1] && chosen.korean === chosen.count && chosen.phrases === chosen.count);
  r.check(`${tag}: every sentence and chunk has Kokoro Heart audio (${chosen.audio}/${chosen.count}), groups missing audio: ${chosen.groups}`, chosen.audio === chosen.count && chosen.groups === 0);
  // 목록에만 있고 파일이 없는 음성을 잡는다(2026-11-22 동시 생성 사고). 이 기사의 문장·표현·묶음·단어 음성 파일을 실제로 받아 본다.
  const audioCheck = await b.ev(`(async () => {
    const texts = new Set();
    lessons().forEach((l) => { texts.add(l.sentence); texts.add(l.phrase); soundGroups(l.sentence, l.phrase).forEach((g) => texts.add(g.words.join(' '))); l.sentence.split(/\\s+/).map(cleanToken).filter(Boolean).forEach((w) => texts.add(w)); });
    const urls = [...texts].map(prerenderedAudioUrl).filter(Boolean);
    const bad = [];
    for (const url of urls) { const res = await fetch(url, { cache: 'no-store' }); if (!res.ok || !(res.headers.get('content-type') || '').includes('audio')) bad.push(url); }
    return { total: urls.length, bad: bad.slice(0, 3), badCount: bad.length };
  })()`);
  r.check(`${tag}: all ${audioCheck.total} audio files of this article actually download (missing ${audioCheck.badCount})`, audioCheck.total > 0 && audioCheck.badCount === 0, JSON.stringify(audioCheck.bad));
  // 세션에서 재생하면 미리 만든 파일
  await b.click("#homeStart"); await sleep(400);
  await b.ev("window.__played.length = 0; true");
  await b.click("#sessionPlay"); await sleep(300);
  const played = await b.ev("window.__played.slice()");
  r.check(`${tag}: session play uses the Kokoro file (${JSON.stringify(played[0])})`, played[0]?.kind === "file");
  // Level 3도 같은 기사, 음성 있음
  await b.ev("window.__played.length = 0; true");
  await b.click("#sessionSettings"); await sleep(200);
  await b.ev("document.querySelector('#settingsSheet')?.open && document.querySelector('#settingsSheet').close(); true");
  await b.click("#sessionHome"); await sleep(300);
  await b.click("#homePick"); await sleep(300);
  await b.click('.sheet-levels [data-level="3"]'); await sleep(1500);
  const l3 = await b.ev("(() => { const ls = lessons(); return { base: selectedArticleBase, level: currentLevel, count: ls.length, audio: ls.filter((l) => hasPrerenderedAudio(l.sentence)).length }; })()");
  r.check(`${tag}: Level 3 keeps the article (${l3.count}/${pick.counts[3]} sentences, audio ${l3.audio})`, l3.level === 3 && l3.base === pick.base && l3.count === pick.counts[3] && l3.audio === l3.count);
  r.check(`${tag}: no console exceptions`, b.errors.length === 0, b.errors.join("\n"));
  await b.close();
}
process.exit(r.summary() ? 0 : 1);
