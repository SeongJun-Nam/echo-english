// Kokoro 도구 설치 폴더(tools/tts/node_modules)에서 이 PC가 쓰지 않는 운영체제용 실행 파일을 지운다(약 140MB).
// `npm install` 뒤에 한 번 실행한다: node tools/tts/prune-node-modules.mjs
// 지금 운영체제(process.platform)용 파일은 남긴다. 다시 필요하면 `npm install`로 복구된다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const binRoot = path.join(here, "node_modules", "onnxruntime-node", "bin");
let freed = 0;
const sizeOf = (p) => fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((s, f) => s + sizeOf(path.join(p, f)), 0) : fs.statSync(p).size;
if (fs.existsSync(binRoot)) {
  for (const napi of fs.readdirSync(binRoot)) {
    const dir = path.join(binRoot, napi);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const platform of fs.readdirSync(dir)) {
      if (platform === process.platform) continue;
      const target = path.join(dir, platform);
      freed += sizeOf(target);
      fs.rmSync(target, { recursive: true, force: true });
      console.log(`삭제: onnxruntime-node/bin/${napi}/${platform}`);
    }
  }
}
console.log(`정리 완료: ${(freed / 1024 / 1024).toFixed(0)}MB 확보 (남긴 운영체제: ${process.platform})`);
