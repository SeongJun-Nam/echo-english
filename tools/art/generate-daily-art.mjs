// 일상 회화 문장의 장면 그림을 한 번만 만들어 images/daily에 저장한다(매일 다시 만들지 않는다).
// 실행: FFMPEG=<ffmpeg 경로> node tools/art/generate-daily-art.mjs  (wrangler 로그인 필요, 이미 있는 그림은 건너뜀)
//   대상: tools/art/daily-sentences.json(collect-daily-sentences.mjs가 앱에서 모은 일상 회화 전체 문장)과 scenes.json.
//   장면 설명: tools/art/scenes.json { 영어 문장: 장면(영어) }. 사람이 쓴 장면이 없는 새 문장은 문장 자체로 자동 장면을 만든다.
//   앱에서 빠진 문장의 그림은 목록·폴더에서 지운다(문장 목록이 있을 때만).
//   tools/news/run-daily.ps1이 매일 뉴스 뒤에 LIMIT=20으로 실행한다. 그림이 없는 문장은 앱이 단어 썸네일로 보여 준다.
//   모델: Workers AI @cf/black-forest-labs/flux-2-klein-4b. 무료 한도(하루 10,000뉴런)는 매일 뉴스 작업과 함께 쓴다.
//   2026-11-22에 하루 100여 장으로 한도를 다 썼다. 한 번에 40장 이하로 만들고, 뉴스 작업(08:00)이 있는 같은 한도일(09:00~다음 날 09:00)에는 여유를 남긴다.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const outDir = path.join(root, "images", "daily");
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const limit = Number(process.env.LIMIT ?? 40); // 한 번에 만드는 최대 개수(무료 한도 보호). 0이면 목록만 정리한다.
const STYLE = "Flat vector illustration, simple rounded shapes, soft lavender, violet, cream and warm coral palette, plain pale lavender background, generous empty space, friendly editorial style. No text, no letters, no numbers, no logos. Scene: ";
const written = JSON.parse(fs.readFileSync(path.join(here, "scenes.json"), "utf8"));
const sentenceFile = path.join(here, "daily-sentences.json");
const sentences = fs.existsSync(sentenceFile) ? JSON.parse(fs.readFileSync(sentenceFile, "utf8")) : null;
// 사람이 쓴 장면이 없는 문장: 그 말을 하는 일상 장면을 그리게 한다(글자는 STYLE에서 막는다).
const autoScene = (sentence) => `an everyday moment between friends, coworkers or family that clearly shows the situation where someone would say "${sentence}"`;
const scenes = sentences ? Object.fromEntries(sentences.map(({ sentence }) => [sentence, written[sentence] || autoScene(sentence)])) : written;
const autoCount = sentences ? sentences.filter(({ sentence }) => !written[sentence]).length : 0;
const manifestFile = path.join(outDir, "manifest.json");
const hashOf = (text) => crypto.createHash("sha1").update(text).digest("hex").slice(0, 12);
fs.mkdirSync(outDir, { recursive: true });

const todo = Object.entries(scenes).filter(([text]) => !fs.existsSync(path.join(outDir, `${hashOf(text)}.webp`))).slice(0, limit);
const writeManifest = () => {
  const manifest = {};
  for (const text of Object.keys(scenes)) if (fs.existsSync(path.join(outDir, `${hashOf(text)}.webp`))) manifest[text] = `${hashOf(text)}.webp`;
  fs.writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);
  if (sentences) {
    const keep = new Set(Object.values(manifest));
    for (const file of fs.readdirSync(outDir)) if (/^[0-9a-f]{12}\.webp$/.test(file) && !keep.has(file)) fs.rmSync(path.join(outDir, file));
  }
  return Object.keys(manifest).length;
};

if (todo.length) {
  const port = 8799;
  const dev = spawn("npx", ["--yes", "wrangler", "dev", "--config", path.join(here, "wrangler.toml"), "--ip", "127.0.0.1", "--port", String(port)].map((arg) => `"${arg}"`), { cwd: here, shell: true, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  dev.stdout.on("data", (chunk) => { log += chunk; });
  dev.stderr.on("data", (chunk) => { log += chunk; });
  const stop = () => { if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(dev.pid), "/T", "/F"]); else dev.kill(); };
  try {
    let ready = false;
    for (let i = 0; i < 90 && !ready; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      try { ready = (await fetch(`http://127.0.0.1:${port}/`)).ok; } catch { /* 아직 켜지는 중 */ }
    }
    if (!ready) throw new Error(`그림 작업자가 켜지지 않았습니다.\n${log.slice(-800)}`);
    for (const [text, scene] of todo) {
      const started = Date.now();
      const response = await fetch(`http://127.0.0.1:${port}/`, { method: "POST", body: JSON.stringify({ prompt: STYLE + scene }) });
      const data = await response.json();
      if (!data.image) throw new Error(`그림 실패 (${text}): ${data.error}`);
      const file = path.join(outDir, `${hashOf(text)}.webp`);
      const made = spawnSync(ffmpeg, ["-loglevel", "error", "-y", "-i", "pipe:0", "-vf", "scale=480:-2", "-c:v", "libwebp", "-quality", "78", "-frames:v", "1", "-f", "webp", `${file}.part`], { input: Buffer.from(data.image, "base64") });
      if (made.status !== 0) throw new Error(`변환 실패 (${text}): ${made.stderr}`);
      fs.renameSync(`${file}.part`, file);
      console.log(`${path.basename(file)} ${(fs.statSync(file).size / 1024).toFixed(1)}KB ${((Date.now() - started) / 1000).toFixed(1)}초 · ${text}`);
    }
  } finally { stop(); writeManifest(); }
}
console.log(`그림 ${writeManifest()}개 / 장면 ${Object.keys(scenes).length}개 (자동 장면 ${autoCount}개)`);
