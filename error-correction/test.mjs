// Runs the tests embedded in index.html's shared-code script block, and checks that the
// coders give the same results, bit for bit, as the fixed fingerprint below.
// Usage: node test.mjs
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
const { EC, ECTests, MediaTests } = new Function(`${m[1]}; return { EC, ECTests, MediaTests: typeof MediaTests === "undefined" ? null : MediaTests };`)();

// Everything the coders answer to a fixed set of questions, hashed.
function fingerprint() {
  const h = createHash("sha256"), put = (v) => h.update(JSON.stringify(v) + "\n");
  let seed = 2024;
  const rnd = (n) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n;
  put([...EC.EXP]); put([...EC.LOG]);
  for (let n = 1; n <= 40; n++) put(EC.rsGenerator(n));
  for (let t = 0; t < 600; t++) {
    const k = 1 + rnd(120), n = 1 + rnd(40), data = Array.from({ length: k }, () => rnd(256)), cw = data.concat(EC.rsEncode(data, n)), bad = cw.slice(), era = [];
    for (let i = rnd(n + 3); i > 0; i--) { const p = rnd(cw.length); bad[p] ^= rnd(256); if (rnd(3) === 0 && !era.includes(p)) era.push(p); }
    put([cw, EC.syndromes(bad, n), EC.rsDecode(bad, n, era), EC.rsDecode(bad, n)]);
  }
  for (let v = 0; v < 128; v++) put(EC.hammingDecode([0, 1, 2, 3, 4, 5, 6].map((i) => (v >> i) & 1)));
  for (let t = 0; t < 60; t++) { const f = EC.fitParabola(Array.from({ length: 7 }, () => rnd(21))); put([f.agree, [0, 1, 2, 3, 4, 5, 6].map((x) => f.f(x).toFixed(6))]); }
  for (const text of ["", "HELLO", "https://example.com/error-correction", "Fejlkorrektion æøå ✓", "x".repeat(60), "x".repeat(130)]) for (const level of "LMQH") for (const mask of [undefined, 0, 1, 2, 3, 4, 5, 6, 7]) {
    const q = EC.qrEncode(text, level, mask);
    if (!q) { put(null); continue; }
    put([q.version, q.mask, [...q.modules], [...q.kind], [...q.cwOf], q.order, q.blocks]);
    const d = q.modules.slice(); for (let i = rnd(q.size * 6); i > 0; i--) d[rnd(d.length)] ^= 1;
    put(EC.qrDecode(d, q.version));
  }
  return h.digest("hex").slice(0, 32);
}
const print = fingerprint(), same = print === "eaf604dfe8707a363f28b269de1a257c";
console.log(same ? "ok   " : "FAIL ", "the coders answer a fixed set of questions as on record", same ? "" : print);

const ok = [same, ECTests.run(), MediaTests ? MediaTests.run() : true].every(Boolean);
process.exit(ok ? 0 : 1);
