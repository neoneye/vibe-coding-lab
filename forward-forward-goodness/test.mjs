// Run with node forward-forward-goodness/test.mjs. Exercise the page's model without the UI.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const script = html.split("<script>").pop().split("// =================== input wiring")[0];
const model = vm.createContext({ performance });
vm.runInContext(script, model);
const { checksumTarget, buildNet, newCursor, advanceByte, finishChunk, sampleSequence } = model;

for (let cur = 0; cur < 256; cur++) {
  for (let next = 0; next < 256; next++) {
    const boundary = (cur & 15).toString(2) + (next >> 4).toString(2);
    const count = boundary.split("1").length - 1;
    assert.equal(checksumTarget(cur, next, "parity"), count % 2);
    assert.equal(checksumTarget(cur, next, "boundary"), count / 8);
    assert.equal(checksumTarget(cur, next, "count"), (next.toString(2).split("1").length - 1) / 8);
  }
}

for (const checksum of ["none", "parity", "count"]) {
  const bits = checksum === "none" ? 8 : 9;
  for (const position of ["scalar", "onehot"]) for (const opt of ["muon", "adam", "sgd"]) {
    const net = buildNet(2, 8, 1, 2, checksum, position);
    net.alpha = 0.3;
    Object.assign(model, { network: net, optimizer: opt });
    vm.runInContext("net = network; hp.opt = optimizer; seqBytes = Uint8Array.of(0xff, 0x10, 0x33)", model);
    const cursor = newCursor();
    advanceByte(cursor);
    advanceByte(cursor);
    assert.equal(cursor.total, 2 * bits);
    assert.equal(cursor.bt.length, bits);
    if (checksum === "parity") {
      assert.equal(cursor.bn1[8], 1);
      assert.equal(cursor.bn0[8], 1);
    }
    if (checksum === "count") {
      assert.equal(cursor.gs.length, 16);
      assert.equal(cursor.bt[0], 2);
      assert(Number.isFinite(cursor.countError));
    }
    for (const _ of finishChunk(cursor)) {} // Finish any deferred Muon work.
    for (const layer of net.layers) assert(layer.W.every(Number.isFinite));
    assert.equal(net.layers[0].inDim, (position === "scalar" ? 1 : bits) + 256 + net.dataStart + 4);
  }
}

// A two-byte batch at the last possible start must include the final transition.
vm.runInContext("hp.batch = 2; Math.random = () => 0.99", model);
assert.equal(newCursor().start, 1);

// Tie all eight data scores. A strong prediction of odd parity should favor
// 'A' (0100) after '@' (0000), then 'Q' (0101) after 'A' (0001).
vm.runInContext(`
  net = buildNet(1, 1, 0, 0, "parity", "onehot");
  net.layers[0].W.fill(0);
  net.layers[0].W[8] = 4;
  ctxBytes = [65, 81];
  seenBytes = new Set([64, 65, 81]);
  P.seed = "@";
  Math.random = () => 0.5;
`, model);
assert.equal(sampleSequence(2), "AQ");

// With a zero logit and 5 ones, the gradient at activation 1 must be
// 2 * (0.5 - 0.625). A hard label would give a different gradient.
vm.runInContext(`
  net = buildNet(1, 1, 1, 0, "count", "onehot");
  net.layers[0].W.fill(0);
  net.layers[0].b[0] = 1;
  seqBytes = Uint8Array.of(0x00, 0xb6);
`, model);
const cursor = newCursor();
advanceByte(cursor);
assert.equal(cursor.gW[0][0], -0.25);
assert.deepEqual(Array.from(cursor.gW[0].slice(1,9)), [1,-1,-1,1,-1,-1,1,-1]);
assert.equal(cursor.gW[0][265], -1); // Eight gradients sum to -2, multiplied by the prediction 0.5.
assert.equal(cursor.countError, 0.125);
assert.equal(model.checksumError("count", cursor), 0.125);
assert.equal(model.serializeNet().checksum, "count");

// Changing the count input weight affects all data passes and leaves the count alone.
// Check against two different labels for the same context to rule out target leakage.
vm.runInContext("net.layers[0].W[265] = 2", model);
for (const label of [0, 255]) {
  vm.runInContext("seqBytes[1] = " + label, model);
  const c = newCursor();
  advanceByte(c);
  assert.equal(c.countError, 0.5);
  assert.deepEqual(Array.from(c.gs), Array(8).fill(4)); // (bias 1 + 2 * 0.5)^2
}

// With the scalar weight zero, tied data scores stay tied. The count
// must not favor 'G' a second time just because it has four ones.
vm.runInContext(`
  net.layers[0].W.fill(0);
  ctxBytes = [65, 71];
  seenBytes = new Set(ctxBytes);
  P.seed = "A";
`, model);
assert.equal(sampleSequence(2), "AA");
// Position 8 is the MSB. A strong positive score must select a high byte.
vm.runInContext("ctxBytes = [65, 193]; net.layers[0].W[8] = 4", model);
assert.equal(sampleSequence(1), "·");
// Position is a single float, separate from the byte and predicted count.
// A unit with only the position weight set to 1 exposes its input after ReLU.
vm.runInContext(`
  net = buildNet(1, 1, 1, 0, "count");
  net.layers[0].W.fill(0);
  net.layers[0].W[0] = 1;
  seqBytes = Uint8Array.of(0, 0xb6);
`, model);
const {allActs} = model.step(0, new Float32Array(0));
assert.deepEqual(Array.from(allActs, acts => acts[0].a[0]),
  [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]);
assert.equal(model.serializeNet().position, "scalar");
vm.runInContext("net.layers[0].W.fill(0); net.layers[0].b[0] = 1", model);
const scalar = newCursor();
advanceByte(scalar);
// The shared gradient is the dot product of the position values with the
// per-position gradients from the one-hot model above.
assert.equal(scalar.gW[0][0], -1.5);
assert.equal(scalar.gW[0][1], -2.25); // Byte 0
assert.equal(scalar.gW[0][257], -1);  // Predicted count
// Normalize by checksum predictions only, including the older count-last layout.
const stats = { countError: 1, bt: new Uint32Array(9), bc: new Uint32Array(9) };
stats.bt[0] = 4;
stats.bt[8] = 8;
stats.bc[8] = 5;
assert.equal(model.checksumError("count", stats), 0.25);
assert.equal(model.checksumError("boundary", stats), 0.125);
assert.equal(model.checksumError("parity", stats), 0.375);
assert.equal(model.checksumError("none", stats), null);
console.log("Passed checksums, position inputs, training gradients, sampling and chart metrics.");
