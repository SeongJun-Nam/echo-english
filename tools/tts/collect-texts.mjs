// 앱이 읽어 주는 내장 텍스트(문장·덩어리·끊어 읽기 묶음·예문·단어·앞뒤 구간)를 모아 tools/tts/texts.json으로 쓴다.
// 실행: 로컬 서버를 띄운 뒤 (PORT=8765 python server.py) `node tools/tts/collect-texts.mjs`
import { launch, sleep } from "../qa/cdp.mjs";
import fs from "node:fs";

const b = await launch({ width: 1280 });
await b.open();
await sleep(800);
const texts = await b.ev(`(() => {
  const rows = [];
  const addRow = (sentence, phrase, examples) => { if (typeof sentence === "string" && /[a-z]/i.test(sentence)) rows.push({ sentence, phrase: phrase || "", examples: examples || [] }); };
  const walk = (node) => {
    if (Array.isArray(node)) {
      // 배열 행: [문장, 한국어, 덩어리, 뜻, 소리 설명, 예문1, 예문1 뜻, 예문2, 예문2 뜻, ...]
      if (typeof node[0] === "string" && typeof node[1] === "string" && /[가-힣]/.test(node[1]) && !/[가-힣]/.test(node[0])) {
        addRow(node[0], node[2], [node[5], node[7]].filter((x) => typeof x === "string" && !/[가-힣]/.test(x)));
        return;
      }
      node.forEach(walk);
      return;
    }
    if (node && typeof node === "object") {
      if (typeof node.sentence === "string" && !/[가-힣]/.test(node.sentence)) {
        addRow(node.sentence, node.phrase, (node.examples || []).map((e) => Array.isArray(e) ? e[0] : e).filter((x) => typeof x === "string" && !/[가-힣]/.test(x)));
      }
      Object.values(node).forEach(walk);
    }
  };
  [ECHO_NEWS_LESSONS, newsLevelSeeds, localPacks, LOCAL_DAILY_PACK_SEEDS, dailyBackDataPools].forEach(walk);
  const out = new Map();
  const add = (kind, text) => { const t = String(text || "").trim(); if (!t || !/[a-z]/i.test(t)) return; const key = ttsKey(t); if (!out.has(key)) out.set(key, { kind, text: t }); };
  rows.forEach(({ sentence, phrase, examples }) => {
    add("sentence", sentence);
    add("phrase", phrase);
    examples.forEach((e) => add("example", e));
    soundGroups(sentence, phrase).forEach((g) => add("group", g.words.join(" ")));
    sentence.split(/\\s+/).map(cleanToken).filter(Boolean).forEach((w) => add("word", w));
  });
  add("preview", "This is the voice I'll use for shadowing practice.");
  return [...out.entries()].map(([key, v]) => ({ key, ...v }));
})()`);
await b.close();
const counts = texts.reduce((acc, t) => ((acc[t.kind] = (acc[t.kind] || 0) + 1), acc), {});
fs.writeFileSync(new URL("./texts.json", import.meta.url), JSON.stringify(texts, null, 1));
console.log("total", texts.length, counts, "chars", texts.reduce((s, t) => s + t.text.length, 0));
