// 앱의 일상 회화 문장(날짜별로 돌려 쓰는 전체 목록)을 모아 tools/art/daily-sentences.json으로 쓴다.
// generate-daily-art.mjs가 이 목록에서 그림이 없는 문장을 찾는다.
// 실행: 로컬 서버를 띄운 뒤 (python -m http.server 8765 --bind 127.0.0.1) `node tools/art/collect-daily-sentences.mjs`
//   다른 주소는 ECHO_URL로 넘긴다(run-daily.ps1은 8797을 쓴다).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launch, sleep } from "../qa/cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const b = await launch({ width: 1280 });
try {
  await b.open();
  await sleep(800);
  const rows = await b.ev(`(() => {
    const out = [];
    Object.values(LOCAL_DAILY_PACK_SEEDS).forEach((pack) => [1, 2, 3].forEach((level) => (pack.levels[level] || []).forEach((row) => {
      if (typeof row?.[0] === "string" && !out.some((item) => item.sentence === row[0])) out.push({ sentence: row[0], korean: row[1] || "", phrase: row[2] || "", meaning: row[3] || "" });
    })));
    return out;
  })()`);
  if (!Array.isArray(rows) || !rows.length) throw new Error("일상 회화 문장을 하나도 읽지 못했습니다.");
  fs.writeFileSync(path.join(here, "daily-sentences.json"), `${JSON.stringify(rows, null, 1)}\n`);
  console.log(`일상 회화 문장 ${rows.length}개`);
} finally {
  await b.close?.();
}
