// Runs the TrolleyTests embedded in index.html's shared-code script block, then compares
// verdicts and seeded samples of all cases with stored fingerprints.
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
let ok = new Function(`${m[1]}; return TrolleyTests.run();`)();

// 33 cases x 108 settings of lever and weights: every verdict with its reason, and every expected value.
// Then 20 runs for each track of each case, from a seeded generator. Any change to the model changes these.
const Trolley = new Function(`${m[1]}; return Trolley;`)();
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = createHash("sha256"), S = createHash("sha256");
for (const p of Trolley.presets) for (const reliability of [1, .8, .5]) for (const penalty of [1, 2, 3.5, 5]) for (const meansPenalty of [1, 2, 4]) for (const kinWeight of [1, 10, 40]) {
  const s = { ...Trolley.stateFromPreset(p), reliability, penalty, meansPenalty, kinWeight };
  V.update(JSON.stringify(Trolley.verdicts(s)));
  V.update(JSON.stringify(Trolley.evaluate(s).map(o => ({ ...o, t: 0 }))));
}
for (const p of Trolley.presets) for (let k = 0; k < p.tracks.length; k++) for (const reliability of [1, .6]) {
  const rng = mulberry(k * 77 + p.id.length * 13 + reliability * 10), s = { ...Trolley.stateFromPreset(p), reliability };
  for (let i = 0; i < 20; i++) S.update(JSON.stringify(Trolley.sample(s, k, rng)));
}
for (const [name, got, want] of [
  ["verdicts", V.digest("hex"), "f49acb76b43475f1d804c6ace37e32767efd25927c9b82e62e93aa207fac2156"],
  ["samples", S.digest("hex"), "9ad61413048545197acd67110524489d246889a972a48a60c45b359dd376cffb"],
]) {
  if (got !== want) ok = false;
  console.log(`${got === want ? "ok  " : "FAIL"} ${name} fingerprint`);
}
process.exit(ok ? 0 : 1);
