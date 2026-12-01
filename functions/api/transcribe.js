// 레슨의 "들린 대로 적기"를 말로 적는 받아쓰기(Whisper). 초대 잠금(functions/_middleware.js) 뒤에 있어 초대받은 사람만 쓴다.
// POST /api/transcribe   본문: 녹음 파일(audio/*, 1.5MB·30초 이하)   헤더 X-Hint: 기사 제목 등 힌트(선택, URL 인코딩)
//   → { text, left }  (left: 오늘 남은 횟수)
//
// 무료로만 쓴다:
// - 계정은 Workers 무료 요금제라 하루 무료 한도(10,000뉴런, 한국 시간 09:00 초기화)를 넘으면 요금이 아니라 오류가 난다.
// - 그래도 뉴스·그림 작업 몫을 남기도록 하루 DAILY_LIMIT번까지만 받는다(30초 × 100번 = 50분 ≈ 2,300뉴런, 1분 약 47뉴런).
// - 횟수는 D1 ACCESS_DB의 tries 표에 "stt:<UTC 날짜>"로 센다(먼저 올리고 확인해서 동시에 보내도 넘지 못한다).
const MODEL = "@cf/openai/whisper-large-v3-turbo";
const DAILY_LIMIT = 100;
const MAX_BYTES = 1_500_000;

const reply = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// 힌트는 고유명사·약어를 맞게 적도록 돕는 정도로만 쓴다(정답 문장은 넣지 않는다. 학습자가 틀리게 말해도 정답으로 고쳐 적을 수 있다).
function hintFrom(request) {
  let hint = "";
  try { hint = decodeURIComponent(request.headers.get("X-Hint") || ""); } catch { hint = ""; }
  return hint.replace(/[^A-Za-z0-9 ,.'’\-]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
}

export async function onRequestPost({ request, env }) {
  if (!env.AI || !env.ACCESS_DB) return reply({ error: "받아쓰기를 지금 쓸 수 없어요." }, 503);
  if (!/^audio\//i.test(request.headers.get("Content-Type") || "")) return reply({ error: "녹음 파일만 받을 수 있어요." }, 415);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BYTES) return reply({ error: "녹음이 너무 길어요. 30초 안으로 말해 주세요." }, 413);
  const audio = await request.arrayBuffer();
  if (!audio.byteLength) return reply({ error: "녹음이 비어 있어요." }, 400);
  if (audio.byteLength > MAX_BYTES) return reply({ error: "녹음이 너무 길어요. 30초 안으로 말해 주세요." }, 413);

  const now = Math.floor(Date.now() / 1000);
  let used;
  try {
    const row = await env.ACCESS_DB.prepare("INSERT INTO tries (k, n, at) VALUES (?, 1, ?) ON CONFLICT(k) DO UPDATE SET n = n + 1, at = excluded.at RETURNING n")
      .bind(`stt:${Math.floor(now / 86400)}`, now).first();
    used = row.n;
  } catch {
    return reply({ error: "받아쓰기를 지금 쓸 수 없어요." }, 503);
  }
  if (used > DAILY_LIMIT) return reply({ error: "오늘 무료 받아쓰기 횟수를 다 썼어요. 내일 오전 9시에 다시 쓸 수 있어요.", left: 0 }, 429);

  const hint = hintFrom(request);
  try {
    const result = await env.AI.run(MODEL, {
      audio: toBase64(audio),
      task: "transcribe",
      language: "en",
      vad_filter: true,
      condition_on_previous_text: false,
      ...(hint ? { initial_prompt: hint } : {})
    });
    const text = String(result?.text || "").replace(/\s+/g, " ").trim();
    return reply({ text, left: DAILY_LIMIT - used });
  } catch (error) {
    const message = String(error?.message || error);
    if (/4006|daily free allocation|neurons/i.test(message)) return reply({ error: "오늘 무료 AI 사용량을 다 썼어요. 내일 오전 9시에 다시 쓸 수 있어요.", left: 0 }, 429);
    return reply({ error: "받아쓰기에 실패했어요. 다시 해 보거나 키보드로 적어 주세요." }, 502);
  }
}
