// tools/tts/texts.json의 모든 텍스트를 Kokoro af_heart 음성 MP3로 만든다.
// 출력: audio/tts/af_heart/<해시>.mp3 + audio/tts/af_heart/manifest.json ({ key: 해시 })
// 실행 (이 폴더에서 kokoro-js@1.2.1 설치 필요): node tools/tts/generate-kokoro.mjs
//   KOKORO_DIR=kokoro-js가 설치된 폴더, FFMPEG=ffmpeg 실행 파일 경로
// 이미 있는 파일은 건너뛰므로 중간에 멈춰도 다시 실행하면 이어서 만든다.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

export const TTS_VOICE = "af_heart";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "audio", "tts", TTS_VOICE);
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const require = createRequire(path.join(process.env.KOKORO_DIR || root, "package.json"));
const { KokoroTTS } = await import(pathToFileURL(require.resolve("kokoro-js")).href);

const texts = JSON.parse(fs.readFileSync(path.join(root, "tools", "tts", "texts.json"), "utf8"));
fs.mkdirSync(outDir, { recursive: true });
const hashOf = (key) => crypto.createHash("sha1").update(key).digest("hex").slice(0, 12);

const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" });
const manifest = {};
let made = 0;
let skipped = 0;
const started = Date.now();
for (const [index, item] of texts.entries()) {
  const hash = hashOf(item.key);
  manifest[item.key] = hash;
  const file = path.join(outDir, `${hash}.mp3`);
  if (fs.existsSync(file)) { skipped += 1; continue; }
  const audio = await tts.generate(item.text, { voice: TTS_VOICE });
  const wav = Buffer.from(audio.toWav());
  const result = spawnSync(ffmpeg, ["-loglevel", "error", "-y", "-f", "wav", "-i", "pipe:0", "-ac", "1", "-b:a", "48k", file], { input: wav });
  if (result.status !== 0) throw new Error(`ffmpeg 실패 (${item.text}): ${result.stderr}`);
  made += 1;
  if (made % 100 === 0) console.log(`${index + 1}/${texts.length} 생성 중 · ${Math.round((Date.now() - started) / 1000)}초`);
}
// 목록에 없는 옛 파일은 지운다.
const keep = new Set(Object.values(manifest).map((h) => `${h}.mp3`));
fs.readdirSync(outDir).filter((f) => f.endsWith(".mp3") && !keep.has(f)).forEach((f) => fs.unlinkSync(path.join(outDir, f)));
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest));
const size = fs.readdirSync(outDir).reduce((s, f) => s + fs.statSync(path.join(outDir, f)).size, 0);
console.log(`완료: 새로 ${made}개, 건너뜀 ${skipped}개, 전체 ${Object.keys(manifest).length}개, ${(size / 1024 / 1024).toFixed(1)}MB, ${Math.round((Date.now() - started) / 1000)}초`);
