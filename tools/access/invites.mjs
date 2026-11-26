// 초대 코드 관리. 코드 원문은 이 PC의 tools/access/invites.local.json(git 제외)에만 있고, 서버에는 해시만 올린다.
//   node tools/access/invites.mjs add friend4      초대 추가(이름은 영문 소문자·숫자·- 만. 실제 이름은 쓰지 않는다)
//   node tools/access/invites.mjs remove friend4   초대 취소(그 사람의 로그인도 무효)
//   node tools/access/invites.mjs renew friend4    코드를 새로 발급(옛 코드·로그인 무효)
//   node tools/access/invites.mjs list             이름만 보기
//   node tools/access/invites.mjs push             서버 비밀값에 반영
// 추가·취소·재발급은 push 한 뒤 **다시 배포해야** 적용된다(Pages 비밀값은 새 배포부터 쓰인다).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "invites.local.json");
const linksFile = path.join(here, "초대링크.local.txt");
const SHARE_URL = "https://listenandsay.pages.dev";
const PROJECT = "echo-english";
const [action = "list", name = ""] = process.argv.slice(2);
const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { sessionKey: crypto.randomBytes(32).toString("hex"), invites: {} };

// 글자·숫자 4자리(헷갈리는 0·O·1·I·L·U 제외, 글자와 숫자가 모두 든 것 약 57만 가지). 짧아서 functions/_middleware.js의 시도 제한이 꼭 필요하다.
// 글자와 숫자가 모두 들어간 것만 쓰고, 이미 있는 코드는 피한다.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
function newCode() {
  for (;;) {
    const code = Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
    if (/[A-Z]/.test(code) && /[0-9]/.test(code) && !Object.values(data.invites).includes(code)) return code;
  }
}
const hashOf = (code) => crypto.createHash("sha256").update(code.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");

function save() {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
  const lines = Object.entries(data.invites).map(([who, code]) => `${who}\n  링크: ${SHARE_URL}/#invite=${code}\n  코드: ${code}\n`);
  fs.writeFileSync(linksFile, `초대 링크 (한 사람에게 하나씩, 공개된 곳에 올리지 않기)\n\n${lines.join("\n")}`);
}

if (action === "list") console.log(Object.keys(data.invites).join("\n") || "초대가 없습니다.");
else if (action === "push") {
  if (!Object.keys(data.invites).length) throw new Error("초대가 없어 올리지 않습니다.");
  const put = (key, value) => {
    const result = spawnSync(`npx --yes wrangler pages secret put ${key} --project-name ${PROJECT}`, { input: value, shell: true, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`${key} 저장 실패: ${(result.stderr || result.stdout).slice(-300)}`);
    console.log(`${key} 저장`);
  };
  put("ECHO_INVITES", JSON.stringify(Object.fromEntries(Object.entries(data.invites).map(([who, code]) => [who, hashOf(code)]))));
  put("ECHO_SESSION_KEY", data.sessionKey);
  console.log("다시 배포해야 적용됩니다.");
} else {
  if (!/^[a-z0-9-]{1,24}$/.test(name)) throw new Error("이름은 영문 소문자·숫자·- 24자 이내로 적어 주세요.");
  if (action === "add" && data.invites[name]) throw new Error("이미 있는 이름입니다.");
  if (["remove", "renew"].includes(action) && !data.invites[name]) throw new Error("없는 이름입니다.");
  if (action === "remove") delete data.invites[name];
  else if (["add", "renew"].includes(action)) data.invites[name] = newCode();
  else throw new Error("add, remove, renew, list, push 중 하나를 쓰세요.");
  save();
  console.log(`${action}: ${name} (링크는 ${path.relative(process.cwd(), linksFile)}에 있습니다. push와 재배포 뒤 적용)`);
}
