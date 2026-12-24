// Runs the tests embedded in index.html's shared-code script block, and checks that the calculator's
// results, its explanations and the text of the lessons are exactly the recorded ones.
// Usage: node test.mjs            (node test.mjs other.html checks another file)
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const { RPN, ok, desk } = new Function(`${m[1]}; return { RPN, ok: RPNTests.run(), desk: typeof RPNDeskTests === "undefined" ? true : RPNDeskTests.run() };`)();

// Recorded answers: every example and exercise, and 3000 random rows of tokens, right and wrong ones.
let s = 20261224, n = 0;
const rnd = k => (s = (s * 48271) % 2147483647) % k;
const pool = ["1", "2", "3", "7", "10", "0", "0.5", "2.25", "a", "b", "+", "-", "*", "/", "^", "neg", "sqrt", "+", "-", "*", "/", "×", "÷", "x", "(", "$"];
const env = { a: 4, b: -3, c: 2, f: 212, p: 1000, r: 0.05, n: 12, t: 10, x1: 1, y1: 2, x2: 4, y2: 6, d: 9, e: 5 };
const rows = RPN.LEVELS.flatMap(L => [...L.blocks.flatMap(b => [b.example, ...(b.compare || [])]), ...L.exercises.map(e => e.rpn)]).filter(Boolean);
for (let i = 0; i < 3000; i++) {
  const row = [];
  let depth = 0;
  for (let k = 3 + rnd(12); k > 0; k--) {
    const t = pool[rnd(rnd(20) ? 24 : 26)], op = /^(neg|sqrt|[+\-*/^×÷x])$/.test(t);
    row.push(op && depth < 2 && rnd(9) ? String(1 + rnd(20)) : t);
    depth += op && depth >= 2 ? (/neg|sqrt/.test(t) ? 0 : -1) : 1;
  }
  rows.push(row.join(" "));
}
const answers = createHash("sha256");
for (const row of rows) for (const e of [{}, env]) {
  const r = RPN.run(row, e);
  answers.update(JSON.stringify([row, r.error, r.errorAt, r.steps.map(q => [q.kind, q.say, q.stack.map(v => [RPN.short(v), RPN.toInfix(v), String(v.val)])])]));
  n += r.steps.length;
}
const texts = createHash("sha256").update(JSON.stringify(RPN.LEVELS)).digest("hex").slice(0, 24);
const got = answers.digest("hex").slice(0, 24);
const same = got === "1cda675e0955669067f42feb" && texts === "21c5d74a414410cdf6c77ecd";
console.log(same ? `recorded answers: ${n} steps in ${rows.length} rows are the same, and so are the lessons` : `recorded answers differ: ${got} ${texts}`);
process.exit(ok && desk && same ? 0 : 1);
