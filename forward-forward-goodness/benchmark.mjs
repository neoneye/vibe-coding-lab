// node forward-forward-goodness/benchmark.mjs [seed] [updates] [none|parity|count|tree] [scalar|onehot]
// Use the actual page model with reproducible training chunks and no rendering.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const seed = Number(process.argv[2] ?? 1);
const position = process.argv[5] ?? "scalar";
assert(["scalar", "onehot"].includes(position));
const updates = Number(process.argv[3] ?? 6000);
const read = path => readFileSync(new URL(path, import.meta.url));
const book = read("train/frankenstein.txt");
const start = book.indexOf("\nLetter 1") + 1;
const end = book.indexOf("*** END OF");
assert(start > 0 && end > start);
const cut = book.indexOf("\n", Math.floor(start + 0.9 * (end - start))) + 1;
const train = book.subarray(start, cut), test = book.subarray(cut, end);

const code = read("index.html").toString().split("<script>").pop().split("// =================== input wiring")[0];
// Separate streams for initialization and chunk selection.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}

function evaluate({checksum, dataStart}, alphabet, step, checksumTarget, countPenalty, treeTarget) {
  let state = new Float32Array(40);
  let correct = 0, high = 0, byte = 0, rawByte = 0, parity = 0, countError = 0;
  const n = test.length - 1;
  for (let i = 0; i < n; i++) {
    const cur = test[i], actual = test[i+1];
    const st = step(cur, state);
    state = st.next; // Teacher forcing, carrying state through the held-out text.
    const scores = st.decoded ? st.decoded.map(prob => {
      const q = Math.max(1e-6, Math.min(1-1e-6, prob));
      return Math.log(q / (1 - q));
    }) : st.scores.subarray(dataStart);
    const count = checksum === "count" ? st.count : null;
    if (st.decoded) for (let p = 0; p < 4; p++)
      countError += Math.abs(st.counts[p] - treeTarget(actual, p)) / 4;
    let prediction = 0;
    for (let p = 0; p < scores.length; p++) {
      assert(Number.isFinite(scores[p]));
      if (scores[p] > 0) prediction |= 1 << p;
      // The sampler clips sigmoid probabilities to [1e-6, 1 - 1e-6].
      scores[p] = Math.max(-Math.log(999999), Math.min(Math.log(999999), scores[p]));
    }
    const diff = prediction ^ actual;
    for (let p = 0; p < 8; p++) correct += 1 - ((diff >> p) & 1);
    high += (diff & 240) === 0;
    if (checksum === "parity") parity += (prediction >> 8) === checksumTarget(cur, actual, checksum);
    if (count !== null) countError += Math.abs(count - checksumTarget(cur, actual, checksum));
    // The sum of logits for set bits is the joint log score up to a
    // candidate-independent constant. Temperature does not change the argmax.
    let best = -Infinity, rawBest = -Infinity, pick, rawPick;
    for (const candidate of alphabet) {
      let score = 0;
      for (let p = 0; p < 8; p++) if (candidate & (1 << p)) score += scores[p];
      if (score > rawBest) { rawBest = score; rawPick = candidate; }
      if (count !== null) score -= countPenalty(cur, candidate, count);
      else if (checksum === "parity" && checksumTarget(cur, candidate, checksum)) score += scores[8];
      if (score > best) { best = score; pick = candidate; }
    }
    byte += pick === actual;
    rawByte += rawPick === actual;
  }
  return { bit: correct / (8*n), highNibble: high / n, byte: (checksum === "count" ? rawByte : byte) / n,
    byteWithCountPenalty: checksum === "count" ? byte / n : null,
    byteWithoutRescoring: rawByte / n, parityAccuracy: checksum === "parity" ? parity / n : null,
    countMAE: checksum === "count" || checksum === "tree" ? countError / n : null };
}

const run = new Function("Math", "train", "checksum", "updates", "chunkRandom", "evaluate", "seed", "position", code + `
  const { bits } = layout(checksum, position);
  seqBytes = train;
  ctxBytes = [...new Set(train.subarray(0, -1))].sort((a,b) => a-b);
  hp = { opt: "muon", lr: 0.01, batch: 64 };
  // Match shared initial weights across modes. Only the extra position and
  // optional count input keep their fresh random weights.
  const base = buildNet(2, 64, 64, 20, "none", "onehot");
  net = base;
  if (checksum !== "none") {
    net = buildNet(2, 64, 64, 20, checksum, "onehot");
    const src = base.layers[0], dst = net.layers[0];
    for (let i = 0; i < 64; i++) {
      const row = src.W.subarray(i*src.inDim, (i+1)*src.inDim);
      if (net.tree) {
        for (let j = 0; j < 4; j++) dst.W[i*dst.inDim + 4 + j] = row[2*j];
      } else dst.W.set(row.subarray(0, 8), i*dst.inDim + net.dataStart);
      dst.W.set(row.subarray(8, 264), i*dst.inDim + net.byteStart);
      dst.W.set(row.subarray(264), i*dst.inDim + net.inputs);
    }
    net.layers[1].W.set(base.layers[1].W);
  }
  // Share the byte, count and recurrent weights with the one-hot model.
  if (position === "scalar") {
    const reference = net;
    net = buildNet(2, 64, 64, 20, checksum, position);
    const src = reference.layers[0], dst = net.layers[0];
    for (let i = 0; i < 64; i++) {
      const row = src.W.subarray(i*src.inDim, (i+1)*src.inDim);
      dst.W.set(row.subarray(reference.byteStart), i*dst.inDim + net.byteStart);
    }
    net.layers[1].W.set(reference.layers[1].W);
  }
  net.alpha = 0.3;
  net.theta = calibrateTheta();
  Math.random = chunkRandom;
  const t = performance.now();
  for (let u = 0; u < updates; u++) {
    const c = newCursor();
    while (c.i < c.len-1) advanceByte(c);
    for (const _ of finishChunk(c)) {}
    if ((u+1) % 1500 === 0) console.error(seed, checksum, u+1, Math.round((performance.now()-t)/1000), "s");
  }
  const seconds = (performance.now() - t) / 1000;
  return { seconds, bits, ...evaluate(net, ctxBytes, step, checksumTarget, countPenalty, treeTarget) };
`);
const modes = ["none", "parity", "count", "tree"];
for (const checksum of process.argv[4] ? [process.argv[4]] : modes) {
  assert(modes.includes(checksum));
  const metrics = run(Object.assign(Object.create(Math), { random: random(seed) }),
    train, checksum, updates, random(seed + 100000), evaluate, seed, position);
  console.log(JSON.stringify({ seed, position, checksum, updates, trainBytes: train.length, testPairs: test.length-1, ...metrics }));
}
