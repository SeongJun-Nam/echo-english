// News in Levels 목록·본문 파서 (tools/news/update-news.mjs가 쓴다).
// 기사마다 원문 주소(sourceUrl)와 원음 플레이어 주소를 함께 남겨 출처를 항상 보여 준다.

export const SITE = "https://www.newsinlevels.com";
export const ARTICLE_BASE_RE = /^https:\/\/www\.newsinlevels\.com\/products\/[a-z0-9-]+$/;
const USER_AGENT = "Mozilla/5.0 (compatible; EchoEnglishShadowing/1.0; +https://echo-english-db6.pages.dev/)";

const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };

export function decodeEntities(text) {
  return String(text || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const value = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(value) ? String.fromCodePoint(value) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

export function cleanText(html) {
  const text = decodeEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return text.replace(/\s+([.,!?;:])/g, "$1");
}

const stripLevel = (title) => title.replace(/\s*[–-]\s*level\s*\d\s*$/i, "").trim();

export function categoryUrls(category, level) {
  if (category === "news" || category === "sport") return [`${SITE}/category/${category}/?level=level-${level}`, `${SITE}/category/${category}/page/2/?level=level-${level}`];
  const searchTerms = { economy: ["economy", "business", "money"], health: ["health", "medicine", "medical", "hospital"], science: ["science", "technology"] };
  if (searchTerms[category]) return searchTerms[category].map((term) => `${SITE}/?s=${encodeURIComponent(term)}`);
  return [`${SITE}/level/level-${level}/`, `${SITE}/level/level-${level}/page/2/`];
}

// 목록 페이지의 .news-block 카드에서 기사 주소·제목·날짜·썸네일·발췌문을 뽑는다.
export function parseCatalog(html, level) {
  const items = [];
  const seen = new Set();
  // "news-block" 또는 "news-block highlighted"만 카드 시작이다("news-block-right"는 카드 안쪽).
  const CARD = /class="news-block(?:\s[^"]*)?"/;
  const blocks = String(html).split(CARD).slice(1);
  for (const raw of blocks) {
    // 다음 카드에서 잘린 여는 태그 조각("<div ")은 지운다.
    const block = raw.split(/<div id="newsi-|<aside|<footer/)[0].replace(/<[^>]*$/, "");
    const link = block.match(/href="(https:\/\/www\.newsinlevels\.com\/products\/([a-z0-9-]+?)-level-(\d))\/?"/);
    if (!link) continue;
    const base = `${SITE}/products/${link[2]}`;
    const titleMatch = block.match(/<h3[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/);
    const title = stripLevel(cleanText(titleMatch ? titleMatch[1] : link[2].replace(/-/g, " ")));
    const image = (block.match(/<img[^>]+src="(https:\/\/www\.newsinlevels\.com\/wp-content\/uploads\/[^"]+)"/) || [])[1] || "";
    const date = (block.match(/(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})/) || []);
    const afterTitle = block.slice((titleMatch?.index ?? 0) + (titleMatch?.[0].length ?? 0)).split(/<div class="fancy-buttons"|<ul/)[0];
    const excerpt = cleanText(afterTitle).replace(/^\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}\s*/, "").replace(/\.{3,}$/, "…").trim();
    if (!title || /^level\s*\d$/i.test(title)) continue;
    // 검색 결과에는 같은 기사의 세 레벨이 모두 나온다. 요청한 레벨만, 기사마다 한 번만 담는다.
    if (Number(link[3]) !== Number(level) || seen.has(base)) continue;
    seen.add(base);
    items.push({
      base,
      title,
      level: Number(link[3]),
      date: date.length ? `${date[3]}-${date[2]}-${date[1]}` : "",
      time: date[4] || "",
      image,
      excerpt
    });
  }
  return items;
}

export function splitSentences(paragraphs) {
  const sentences = [];
  for (const paragraph of paragraphs) {
    for (const part of paragraph.split(/(?<=[.!?])\s+(?=[A-Z0-9"“'])/)) {
      const text = part.trim();
      if (text.split(/\s+/).length >= 2) sentences.push(text);
    }
  }
  return sentences;
}

// 기사 본문(<div id="nContent">의 <p>)과 제목·대표 이미지·원음 플레이어 주소를 뽑는다.
export function parseArticle(html, base, level) {
  const markup = String(html);
  const start = markup.indexOf('id="nContent"');
  if (start < 0) throw new Error("기사 본문을 찾지 못했습니다.");
  const paragraphs = [];
  // 실제 뉴스 기사는 본문 끝에 "Difficult words:" 문단이 있다. 없으면 사이트의 홍보·광고 글이다(2026-11-22 확인: 뉴스 13개 모두 있음, 홍보 글 3개 모두 없음).
  let isNews = false;
  for (const match of markup.slice(start).matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)) {
    const text = cleanText(match[1]);
    if (/^difficult words:/i.test(text)) { isNews = true; break; }
    if (/^you can watch/i.test(text)) break;
    // 페이지 아래쪽 저작권 문구는 본문이 아니다.
    if (/^©|all rights reserved/i.test(text)) break;
    if (!text || /^\d{2}-\d{2}-\d{4}(\s+\d{2}:\d{2})?$/.test(text) || /^news in levels/i.test(text)) continue;
    paragraphs.push(text);
    if (paragraphs.length >= 30) break;
  }
  const sentences = splitSentences(paragraphs);
  if (!sentences.length) throw new Error("기사 문장을 찾지 못했습니다.");
  const heading = (markup.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1];
  const title = stripLevel(cleanText(heading || base.split("/").pop().replace(/-/g, " ")));
  const image = (markup.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || "";
  const date = (markup.match(/<p>\s*(\d{2})-(\d{2})-(\d{4})\s+\d{2}:\d{2}\s*<\/p>/) || []);
  let mediaUrl = null;
  let trackId = null;
  const iframe = markup.match(/<iframe[^>]+(?:src|data-src|data-lazy-src)=["']([^"']*(?:w\.soundcloud\.com|api\.soundcloud\.com|youtube(?:-nocookie)?\.com\/embed|player\.vimeo\.com)[^"']*)["']/i);
  if (iframe) {
    mediaUrl = decodeEntities(iframe[1]);
    if (mediaUrl.startsWith("//")) mediaUrl = `https:${mediaUrl}`;
    let decoded = mediaUrl;
    for (let i = 0; i < 3; i += 1) { try { decoded = decodeURIComponent(decoded); } catch { break; } }
    trackId = (decoded.match(/tracks[/:](\d{5,})/) || [])[1] || null;
  }
  return {
    base,
    level,
    title,
    sourceUrl: `${base}-level-${level}/`,
    image,
    date: date.length ? `${date[3]}-${date[2]}-${date[1]}` : "",
    trackId,
    mediaUrl,
    isNews,
    paragraphs,
    sentences,
    sentenceCount: sentences.length
  };
}

// News in Levels 페이지를 가져온다(Node). 사이트에 부담을 주지 않도록 요청 사이에 쉬는 시간을 둔다.
let lastFetchAt = 0;
export async function fetchSite(url, { gapMs = 1200 } = {}) {
  if (!url.startsWith(`${SITE}/`)) throw new Error("허용되지 않은 주소입니다.");
  const wait = lastFetchAt + gapMs - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastFetchAt = Date.now();
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } });
  if (!response.ok) throw new Error(`News in Levels 응답 ${response.status} (${url})`);
  return response.text();
}
