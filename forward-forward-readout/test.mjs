// Runs the FFTests embedded in index.html's shared-code script block, then
// checks that the trainer still gives the recorded results for fixed seeds.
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
const { ok, E } = new Function(`${m[1]}; return { ok: FFTests.run(), E: { Trainer, generate, makeRng, BUILTIN_CORPORA } };`)();
let bad = ok ? 0 : 1;
const check = (name, pass, more = "") => { console.log((pass ? "ok   - " : "FAIL - ") + name + (pass ? "" : ": " + more)); if (!pass) bad++; };

// The network, its optimizers, the readout and the texts: byte for byte the recorded source.
const core = m[1].slice(0, m[1].indexOf("// ====")).trimEnd();
const hash = createHash("sha256").update(core).digest("hex");
check("training code is the recorded one", hash === "81d25e3e0500e328a79ef2511cb667035984c9ed12de67d5092cbf402ecbe791", hash);

// 40 steps for each optimizer and token unit. Math.exp, log and pow may differ in the last
// digit between engines, so the numbers get a small tolerance; the written text must be equal.
const RECORDED = [
  { opt: "muon", n: 1, c: 0, gPos: [48.754403892481356, 43.921628828515246], gNeg: [48.480775094878396, 44.02839165201123], w: [0.12102108025771338, -0.15176134770888236, -0.35317924261510686], text: "To beeskh'lmp %`l`h`hoydd`iae(` bgaaugmfnqvoe", rng: 0.09713345300406218 },
  { opt: "adam", n: 2, c: 1, gPos: [52.03622948051765, 46.28846893661356], gNeg: [41.43513005469279, 48.28862523120109], w: [0.06459602873211184, 0.2272681908363181, -0.3856219095756449], text: "To beek&m ab`mldah gagfqk``avk`m\ufffdkmhaa e gm#s", rng: 0.9588862180244178 },
  { opt: "sgd", n: 3, c: 0, gPos: [69.0451660242212, 41.026939442202824], gNeg: [36.54560609019477, 42.298096074290406], w: [-0.04245734647391487, -0.04707291146434234, -0.45079440981507185], text: null, rng: 0.4717868829611689 }
];
for (const r of RECORDED) {
  const t = new E.Trainer({ text: E.BUILTIN_CORPORA[r.c].text, optimizer: r.opt, K: 8, layerSizes: [48, 48], theta: 48, lr: 0.02, batchSize: 32, valFraction: 0.1, n: r.n, seed: 1234 });
  let last; for (let i = 1; i <= 40; i++) { last = t.stepBatch(); if (i % 10 === 0) t.evalNextByte(40); }
  const got = [...last.gPos, ...last.gNeg, t.net.layers[0].W[100], t.net.layers[1].W[7], t.readout.V[11]], want = [...r.gPos, ...r.gNeg, ...r.w];
  check(`${r.opt}, n = ${r.n}: goodness and weights as recorded`, got.every((v, i) => Math.abs(v - want[i]) < 1e-6 * Math.max(1, Math.abs(want[i]))), JSON.stringify(got));
  const text = E.generate(t, "To be", 40, 0.8, E.makeRng(7));
  if (r.text) check(`${r.opt}, n = ${r.n}: writes the recorded text`, text === r.text, JSON.stringify(text));
  check(`${r.opt}, n = ${r.n}: random numbers at the recorded place`, t.rng() === r.rng);
}
process.exit(bad ? 1 : 0);
