// Runs the tests embedded in index.html's shared-code script block, and checks that the four
// methods still are, letter for letter and digit for digit, the ones recorded here.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const { MCDA, PRESETS, MCDATests, LABTests } = new Function("module", `${m[1]}; return { MCDA, PRESETS, MCDATests, LABTests };`)(undefined);
let ok = MCDATests.run();
ok = LABTests.run() && ok;

const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 24);
const expect = (name, got, want) => { if (got === want) console.log("same: " + name); else { ok = false; console.log(`FAIL ${name}: ${got}, recorded ${want}`); } };
const between = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));

// the source of the methods, of the four first examples and of their tests
expect("source of the methods and the first examples", sha(between(m[1], "// A problem is", "\n// More examples.").trim()), "e1bd9395374d55346ee3c325");
// the results of the four first examples and of 400 made-up tables, all numbers to 12 digits
const round = x => JSON.stringify(x, (_, v) => typeof v === "number" ? +v.toPrecision(12) : v);
let seed = 2026; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const all = PRESETS.slice(0, 4).map(p => [MCDA.analyse(p), MCDA.analyse(p, { cThreshold: 0.4, dThreshold: 0.9 }), MCDA.sweep(p, 0, 50)]);
for (let t = 0; t < 400; t++) {
  const n = 2 + Math.floor(rnd() * 9), k = 1 + Math.floor(rnd() * 10);
  const p = { options: Array.from({ length: n }, (_, i) => "o" + i), criteria: Array.from({ length: k }, (_, i) => ({ name: "c" + i, dir: rnd() < 0.5 ? 1 : -1, weight: Math.floor(rnd() * 101) })), values: [] };
  for (let i = 0; i < n; i++) p.values.push(p.criteria.map(() => Math.round(rnd() * 400) / 4));
  all.push(MCDA.analyse(p, t % 2 ? { cThreshold: rnd(), dThreshold: rnd() } : {}));
}
expect("results of the methods", sha(round(all)), "435a970f43f0d05eab54dd56");
// the explanation on the page, word for word
const words = s => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
expect("article", sha(words(between(html, "<article>", "</article>"))), "c14e6434f24fbe6df4f1ee60");
expect("panels", sha(words(between(html, '<div class="wrap">', '<div class="litonly extra">') || "")), "e426dff9d95b7a6471649460");
process.exit(ok ? 0 : 1);
