// tools/tts/texts.json의 모든 텍스트를 Kokoro af_heart 음성 MP3로 만든다.
// 출력: audio/tts/af_heart/<해시>.mp3 + audio/tts/af_heart/manifest.json ({ key: 해시 })
// 실행 (tools/tts에서 `npm install`로 kokoro-js@1.2.1 설치): node tools/tts/generate-kokoro.mjs
//   KOKORO_DIR=kokoro-js가 설치된 폴더(기본 tools/tts), FFMPEG=ffmpeg 실행 파일 경로
//   TEXTS=입력 텍스트 목록(기본 tools/tts/texts.json), OUT=출력 폴더(기본 audio/tts/af_heart)
//   매일 뉴스: TEXTS=content/news/tts-texts.json OUT=audio/tts/af_heart/news
// 이미 있는 파일은 건너뛰므로 중간에 멈춰도 다시 실행하면 이어서 만든다.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

export const TTS_VOICE = "af_heart";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.resolve(root, process.env.OUT || path.join("audio", "tts", TTS_VOICE));
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const require = createRequire(path.join(path.resolve(root, process.env.KOKORO_DIR || path.join("tools", "tts")), "package.json"));
const { KokoroTTS } = await import(pathToFileURL(require.resolve("kokoro-js")).href);

const allTexts = JSON.parse(fs.readFileSync(path.resolve(root, process.env.TEXTS || path.join("tools", "tts", "texts.json")), "utf8"));
// SKIP_MANIFEST에 이미 있는 텍스트(예: 내장 레슨 음성의 흔한 단어)는 다시 만들지 않는다. 앱은 두 목록을 합쳐서 찾는다.
const skipKeys = process.env.SKIP_MANIFEST ? new Set(Object.keys(JSON.parse(fs.readFileSync(path.resolve(root, process.env.SKIP_MANIFEST), "utf8")))) : new Set();
const texts = allTexts.filter((item) => !skipKeys.has(item.key));
fs.mkdirSync(outDir, { recursive: true });

// 같은 폴더에 생성이 두 개 동시에 돌면, 한쪽이 다른 쪽의 새 파일을 "안 쓰는 파일"로 지운다(2026-11-22 실제 발생).
// 잠금 파일로 막는다. 남은 잠금은 그 프로세스가 끝났거나 4시간이 지나면 무시한다.
const lockFile = path.join(outDir, ".generate.lock");
const lockAlive = () => {
  try {
    const { pid, at } = JSON.parse(fs.readFileSync(lockFile, "utf8"));
    if (Date.now() - at > 4 * 3600 * 1000) return false;
    process.kill(pid, 0);
    return true;
  } catch { return false; }
};
if (lockAlive()) {
  console.error(`다른 음성 생성이 이미 이 폴더에서 진행 중입니다(${lockFile}). 끝난 뒤 다시 실행하세요.`);
  process.exit(3);
}
fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid, at: Date.now() }));
const releaseLock = () => { try { if (JSON.parse(fs.readFileSync(lockFile, "utf8")).pid === process.pid) fs.unlinkSync(lockFile); } catch { /* 이미 없음 */ } };
process.on("exit", releaseLock);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));
const hashOf = (key) => crypto.createHash("sha1").update(key).digest("hex").slice(0, 12);

// 음성 형식. 바꾸면 이 형식으로 만들지 않은 파일을 모두 다시 만든다(파일별 형식은 _formats.json에 기록, 배포에는 안 올림).
// v2: 앞뒤 무음 제거(-45dB) + MP3 48kbps 모노. 음질은 그대로이고 크기는 약 29% 줄어든다.
// v3: v2 + 음량 맞춤. 파일마다 말소리 구간의 크기를 재서 같은 크기(TARGET_DB)로 올리거나 내리고, 튀는 소리는 리미터로 막는다.
const FORMAT = "mp3-48k-trim-loud-v3";
const TARGET_DB = -18;
function speechGainDb(samples, sampleRate) {
  const size = Math.round(sampleRate * 0.02);
  const frames = [];
  for (let start = 0; start + size <= samples.length; start += size) {
    let sum = 0;
    for (let i = start; i < start + size; i += 1) sum += samples[i] * samples[i];
    frames.push(sum / size);
  }
  // 무음은 빼고 잰다: 가장 큰 구간보다 20dB 넘게 작은 구간은 말소리가 아니다.
  const peak = Math.max(...frames, 0);
  const voiced = frames.filter((power) => power > peak * 0.01);
  if (!voiced.length) return 0;
  const level = 10 * Math.log10(voiced.reduce((a, b) => a + b, 0) / voiced.length);
  return Math.max(-12, Math.min(12, TARGET_DB - level));
}
// 대문자 약어는 음성으로 만들 때 글자 단위로 푼다(COP31 → C-O-P 31). 발음 변환기가 문맥에 따라
// 같은 약어를 "씨오피"로도, 단어 "캅"으로도 읽어서 한 화면 안에서 소리가 달라졌다(2026-11-30).
// 단어처럼 읽는 약어와 5글자 이상 이름(NATUNAKIDS 등)은 그대로 둔다. app.js의 spokenText와 같은 규칙이다.
const SPOKEN_AS_WORD = new Set(["NATO", "NASA", "NICU", "UNESCO", "UNICEF", "OPEC", "FIFA", "UEFA", "COVID", "AIDS", "ASEAN", "LEGO", "SARS", "MERS", "IKEA", "NASDAQ", "SWAT", "GIF", "JPEG", "ESPN"]);
function spokenText(text) {
  return String(text || "").replace(/\b([A-Z]{2,4})(s?)(\d*)\b/g, (match, caps, plural, number) => (SPOKEN_AS_WORD.has(caps) ? match : caps.split("").join("-") + (plural ? "'s" : "") + (number ? ` ${number}` : "")));
}
// 글자 단위로 푼 텍스트로 만든 파일은 형식 뒤에 표시를 붙인다. 규칙을 바꾸면 SPELL을 올려 해당 파일만 다시 만든다.
const SPELL = "spell1";
const formatFor = (text) => (spokenText(text) === text ? FORMAT : `${FORMAT}+${SPELL}`);
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse";
const formatsFile = path.join(outDir, "_formats.json");
let formats = {};
try { formats = JSON.parse(fs.readFileSync(formatsFile, "utf8")); } catch { formats = {}; }

const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" });
const manifest = {};
let made = 0;
let skipped = 0;
const started = Date.now();
for (const [index, item] of texts.entries()) {
  const hash = hashOf(item.key);
  manifest[item.key] = hash;
  const file = path.join(outDir, `${hash}.mp3`);
  const wanted = formatFor(item.text);
  if (fs.existsSync(file) && formats[hash] === wanted) { skipped += 1; continue; }
  const audio = await tts.generate(spokenText(item.text), { voice: TTS_VOICE });
  const wav = Buffer.from(audio.toWav());
  // 임시 이름으로 만든 뒤 바꿔서, 중간에 멈춰도 반쯤 쓴 파일이 "이미 있음"으로 남지 않게 한다.
  const partial = `${file}.part.mp3`;
  const gain = speechGainDb(audio.audio, audio.sampling_rate).toFixed(2);
  const filter = `${TRIM},volume=${gain}dB,alimiter=limit=0.9:attack=2:release=50:level=disabled`;
  const result = spawnSync(ffmpeg, ["-loglevel", "error", "-y", "-f", "wav", "-i", "pipe:0", "-ac", "1", "-af", filter, "-b:a", "48k", partial], { input: wav });
  if (result.status !== 0) throw new Error(`ffmpeg 실패 (${item.text}): ${result.stderr}`);
  fs.renameSync(partial, file);
  formats[hash] = wanted;
  made += 1;
  if (made % 100 === 0) {
    fs.writeFileSync(formatsFile, JSON.stringify(formats));
    console.log(`${index + 1}/${texts.length} 생성 중 · ${Math.round((Date.now() - started) / 1000)}초`);
  }
}
// 목록에 없는 옛 파일은 지운다.
const keep = new Set(Object.values(manifest).map((h) => `${h}.mp3`));
fs.readdirSync(outDir).filter((f) => f.endsWith(".mp3") && !keep.has(f)).forEach((f) => fs.unlinkSync(path.join(outDir, f)));
fs.writeFileSync(formatsFile, JSON.stringify(Object.fromEntries(Object.values(manifest).map((h) => [h, formats[h]]).filter(([, f]) => f))));
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest));
const size = fs.readdirSync(outDir).reduce((s, f) => s + fs.statSync(path.join(outDir, f)).size, 0);
console.log(`완료: 새로 ${made}개, 건너뜀 ${skipped}개, 전체 ${Object.keys(manifest).length}개, ${(size / 1024 / 1024).toFixed(1)}MB, ${Math.round((Date.now() - started) / 1000)}초`);
