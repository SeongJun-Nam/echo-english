// 뉴스 콘텐츠 생성 파이프라인(tools/news/update-news.mjs) 전용 AI 엔드포인트.
// 앱은 이 주소를 부르지 않는다. 헤더 X-Echo-Key가 비밀값 ECHO_PIPELINE_KEY와 같을 때만 동작한다.
//
// POST /api/enrich
//   { "task": "summary", "title": "...", "text": "..." }            → { "summary": "한국어 한 문장" }
//   { "task": "translate", "sentences": ["...", "..."] }            → { "items": [{ "ko", "phrase", "meaning" }, ...] }
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const reply = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

async function ask(ai, system, user, maxTokens) {
  const result = await ai.run(MODEL, {
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    max_completion_tokens: maxTokens,
    temperature: 0.2,
    chat_template_kwargs: { enable_thinking: false }
  });
  return String(result?.choices?.[0]?.message?.content ?? result?.response ?? "").trim();
}

async function summary(ai, title, text) {
  const raw = await ask(ai,
    "너는 한국인 영어 학습자를 위해 영어 뉴스를 한국어로 요약하는 편집자다. 요약만 출력한다.",
    `다음 영어 뉴스가 무슨 이야기인지 한국어 한 문장(45자 이내, '~했다/~한다' 체)으로 요약해. 따옴표·머리말·설명 없이 문장 하나만 써.\n\n제목: ${title}\n본문: ${String(text).slice(0, 2400)}`,
    120);
  const line = raw.replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, "").split(/\n+/).map((s) => s.trim()).filter(Boolean)[0] || "";
  return /[가-힣]/.test(line) ? (line.length > 80 ? `${line.slice(0, 78).trim()}…` : line) : "";
}

async function translate(ai, sentences) {
  const numbered = sentences.map((s, i) => `${i + 1}. ${s}`).join("\n");
  const raw = await ask(ai,
    "너는 한국인 영어 학습자를 돕는 영어 교사다. 지시한 JSON만 출력한다.",
    `아래 영어 문장마다 다음 세 가지를 만들어 JSON 배열로만 답해. 배열 길이는 ${sentences.length}개, 순서도 같아야 한다.\n` +
    `- "ko": 자연스러운 한국어 번역\n` +
    `- "phrase": 그 문장에서 학습자가 통째로 익히면 좋은 2~5단어 영어 표현(구동사·연어·관용 표현 우선). 문장에 나온 철자 그대로 복사한다. 고유명사만으로 된 표현은 피한다.\n` +
    `- "meaning": phrase의 짧은 한국어 뜻(15자 이내)\n` +
    `형식: [{"ko":"...","phrase":"...","meaning":"..."}]\n\n${numbered}`,
    Math.min(4000, 160 * sentences.length + 200));
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  let parsed = [];
  try { parsed = JSON.parse(raw.slice(start, end + 1)); } catch { parsed = []; }
  return sentences.map((sentence, i) => {
    const item = parsed[i] || {};
    const ko = /[가-힣]/.test(item.ko || "") ? String(item.ko).trim() : "";
    // 표현이 실제 문장에 그대로 들어 있을 때만 쓴다(앱이 문장 속에서 그 부분을 밑줄로 찾기 때문).
    const phrase = String(item.phrase || "").trim();
    const found = phrase && sentence.toLowerCase().includes(phrase.toLowerCase()) && phrase.split(/\s+/).length <= 6;
    const exact = found ? sentence.substr(sentence.toLowerCase().indexOf(phrase.toLowerCase()), phrase.length) : "";
    return { ko, phrase: exact, meaning: exact && /[가-힣]/.test(item.meaning || "") ? String(item.meaning).trim().slice(0, 30) : "" };
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.ECHO_PIPELINE_KEY || request.headers.get("X-Echo-Key") !== env.ECHO_PIPELINE_KEY) return reply({ error: "허용되지 않은 요청입니다." }, 403);
  if (!env.AI) return reply({ error: "AI 바인딩이 없습니다." }, 500);
  let body;
  try { body = await request.json(); } catch { return reply({ error: "JSON 본문이 필요합니다." }, 400); }
  try {
    if (body.task === "summary") return reply({ summary: await summary(env.AI, String(body.title || ""), String(body.text || "")) });
    if (body.task === "translate") {
      const sentences = (Array.isArray(body.sentences) ? body.sentences : []).map(String).filter(Boolean).slice(0, 16);
      if (!sentences.length) return reply({ error: "문장이 없습니다." }, 400);
      return reply({ items: await translate(env.AI, sentences) });
    }
    return reply({ error: "task는 summary 또는 translate여야 합니다." }, 400);
  } catch (error) {
    return reply({ error: `AI 처리 실패: ${error.message}` }, 502);
  }
}
