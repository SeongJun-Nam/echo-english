// Static dead-code check for the no-build app. Run from the repo root: node tools/qa/dead-code.mjs
// 1) every "#id" used in app.js selectors must exist in index.html or in markup/ids created by app.js
// 2) top-level functions that are never referenced again
// 3) optional: pass --css to list CSS #id/.class tokens that no longer appear in index.html/app.js
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8');
const js = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
let problems = 0;

const known = new Set([...html.matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]));
[...js.matchAll(/\bid="([\w-]+)"/g)].forEach((m) => known.add(m[1]));
[...js.matchAll(/\.id\s*=\s*"([\w-]+)"/g)].forEach((m) => known.add(m[1]));
const used = new Map();
[...js.matchAll(/\$\$?\(\s*[`"']([^`"']+)[`"']/g)].forEach((m) => {
  [...m[1].matchAll(/#([A-Za-z][\w-]*)/g)].forEach((t) => used.set(t[1], (used.get(t[1]) || 0) + 1));
});
[...js.matchAll(/getElementById\(\s*"([\w-]+)"/g)].forEach((m) => used.set(m[1], 1));
const missingIds = [...used.keys()].filter((id) => !known.has(id) && !/\$\{/.test(id));
console.log(missingIds.length ? `FAIL ids used in app.js but absent from markup: ${missingIds.join(', ')}` : `PASS ${used.size} selector ids all exist`);
problems += missingIds.length;

const defs = [...js.matchAll(/^(?:async )?function ([A-Za-z_$][\w$]*)\(/gm)].map((m) => m[1]);
const PUBLIC_HELPERS = new Set(['loadReviewItems']); // used by the review screen in R3
const unused = defs.filter((name) => !PUBLIC_HELPERS.has(name)).filter((name) => (js.match(new RegExp(`\\b${name.replace(/\$/g, '\\$')}\\b`, 'g')) || []).length < 2);
console.log(unused.length ? `FAIL functions never referenced: ${unused.join(', ')}` : `PASS ${defs.length} functions all referenced`);
problems += unused.length;

if (process.argv.includes('--css')) {
  const present = html + '\n' + js;
  const tokens = new Set([...css.matchAll(/(?<![\w-])[.#]([A-Za-z_][\w-]*)/g)].map((m) => m[1]).filter((t) => !/^\d/.test(t)));
  const dead = [...tokens].filter((t) => !present.includes(t));
  console.log(`CSS tokens not found in html/js: ${dead.length}`);
  console.log(dead.join(' '));
}
process.exit(problems ? 1 : 0);
