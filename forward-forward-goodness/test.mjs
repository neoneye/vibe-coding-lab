// Run with node forward-forward-goodness/test.mjs. Exercise the page's model without the UI.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const script = html.split("<script>").pop().split("// =================== input wiring")[0];
const model = vm.createContext({ performance });
vm.runInContext(script, model);
const { predictionTarget, buildNet, newCursor, advanceByte, finishChunk, sampleSequence } = model;

for (let cur = 0; cur < 256; cur++) {
  for (let next = 0; next < 256; next++) {
    const boundary = (cur & 15).toString(2) + (next >> 4).toString(2);
    const parity = (boundary.split("1").length - 1) % 2;
    assert.equal(predictionTarget(cur, next, 8), next);
    assert.equal(predictionTarget(cur, next, 9), next + parity * 256);
  }
}

for (const bits of [8, 9]) {
  for (const opt of ["muon", "adam", "sgd"]) {
    const net = buildNet(2, 8, 1, 2, bits);
    net.alpha = 0.3;
    Object.assign(model, { network: net, optimizer: opt });
    vm.runInContext("net = network; hp.opt = optimizer; seqBytes = Uint8Array.of(0xff, 0x10, 0x33)", model);
    const cursor = newCursor();
    advanceByte(cursor);
    advanceByte(cursor);
    assert.equal(cursor.total, 2 * bits);
    assert.equal(cursor.bt.length, bits);
    if (bits === 9) {
      assert.equal(cursor.bn1[8], 1);
      assert.equal(cursor.bn0[8], 1);
    }
    for (const _ of finishChunk(cursor)) {} // Finish any deferred Muon work.
    for (const layer of net.layers) assert(layer.W.every(Number.isFinite));
    assert.equal(net.layers[0].inDim, bits + 256 + 4);
  }
}

// A two-byte batch at the last possible start must include the final transition.
vm.runInContext("hp.batch = 2; Math.random = () => 0.99", model);
assert.equal(newCursor().start, 1);

// Tie all eight data scores. A strong prediction of odd parity should favor
// 'A' (0100) after '@' (0000), then 'Q' (0101) after 'A' (0001).
vm.runInContext(`
  net = buildNet(1, 1, 0, 0, 9);
  net.layers[0].W.fill(0);
  net.layers[0].W[8] = 4;
  ctxBytes = [65, 81];
  seenBytes = new Set([64, 65, 81]);
  P.seed = "@";
  Math.random = () => 0.5;
`, model);
assert.equal(sampleSequence(2), "AQ");
console.log("Passed byte-pair parity, training, and checksum sampling tests.");
