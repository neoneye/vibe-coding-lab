// Runs the M3Tests and M3LightTests embedded in index.html's shared-code script block,
// and checks that the page's computations still give exactly the answers they gave before the lit picture was added.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const [M3, okPage, okLight] = new Function(`${m[1]}; return [M3, M3Tests.run(), M3LightTests.run()];`)();

// Fingerprint of M3's answers to a fixed set of questions (ranks, write schedules, caching, activation cascade,
// sampling, walks, Strassen, EML). Recorded from the page before the picture at the top was added; it must not change.
const FINGERPRINT = "37d5e70d5a189e04dc25e10ba91becf7803d853ec0295412929d7d9a710b0980";
const out = [];
const put = (k, v) => out.push(k + "=" + JSON.stringify(v, (kk, x) => x instanceof Map ? [...x] : (typeof x === "number" && !Number.isFinite(x) ? String(x) : x)));
for (const N of [2, 3]) for (const w of ["AB|CD", "AC|BD"]) put("rank" + N + w, M3.rank(M3.flattening(N, w)));
for (const N of [2, 4, 8, 16]) for (const S of [1, 2, N]) for (const log of [false, true]) put(`runAll${N},${S},${log}`, M3.runAll(N, S, log).map(r => [r.name, r.W, r.ops, r.regs, r.ok]));
for (const N of [4, 16, 32]) for (const k of [2, 3, 4, 8, 16, Infinity]) put(`cache${N},${k}`, M3.cacheSchedules(M3.alphabetMatrices(N, k, 5), { triple: N <= 32 }).map(r => [r.name, r.mults, r.adds, r.table]));
for (const N of [16, 32]) { const inst = M3.actInstance(N, 11);
  for (const act of ["sign", "relu", "hardtanh", "sigmoid"]) for (const strategy of ["hybrid", "chain"]) for (const lev of ["4", "8", "10", "4,8"]) for (const beta of [-4, 0, 3]) for (const gam of [0, 2])
    { const r = M3.actCascade(inst, { act, beta, gain: 2, eps: act === "sigmoid" ? 0.01 : 0, levels: lev.split(",").map(Number), strategy, gamma: 10 ** (-0.5 * gam) }); put(`act${N}${act}${strategy}${lev}${beta}${gam}`, [r.cost, r.wrong, r.maxErr, r.perLevel, r.status]); } }
for (const kind of ["signed", "nonneg", "sparse"]) { const inst = M3.sampleData(32, kind, 21);
  for (const q of [0.5, 0.9, 0.99]) { for (const [strategy, bound] of [["triple", "empirical"], ["hybrid", "empirical"], ["hybrid", "strict"]]) { const r = M3.sampleThreshold(inst, { quantile: q, strategy, bound }); put(`samp${kind}${q}${strategy}${bound}`, [r.ratio, r.wrong, r.undecided, r.status]); }
    if (kind !== "signed") for (const perRow of [1024, 4096, 16384]) { const r = M3.walkThreshold(inst, { quantile: q, perRow }); put(`walk${kind}${q}${perRow}`, [r.ratio, r.wrong, r.undecided, r.draws, r.status]); } } }
for (const s of [3, 4, 5, 6, 7]) { const rnd = M3.mulberry(s), [A, B, C] = [0, 1, 2].map(() => M3.randInt(2, rnd)), cnt = { n: 0 }; put("str" + s, [M3.strassen2(M3.strassen2(A, B, cnt), C, cnt), cnt.n]); }
for (const v of [{ x: 1.7, y: -0.6, z: 2.3 }, { x: -2, y: 0, z: 3 }]) for (const r of [M3.XY, M3.composedProduct(["x", "y", "z"]), M3.directProduct(["x", "y", "z"])]) put("eml" + r, [M3.size(r), M3.evalRPN(r, v)]);
const fp = createHash("sha256").update(out.join("\n")).digest("hex");
const okFp = fp === FINGERPRINT;
console.log(`fingerprint of the computations: ${okFp ? "unchanged" : "CHANGED " + fp}`);
process.exit(okPage && okLight && okFp ? 0 : 1);
