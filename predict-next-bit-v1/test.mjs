// Run with node predict-next-bit-v1/test.mjs. Exercise the page's model without the UI.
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

// Exact outputs must reconstruct every byte, including both boundaries.
for (let byte = 0; byte < 256; byte++) {
  const b = Array.from({length:8}, (_,p) => byte >> p & 1);
  const mean = values => values.reduce((a,v) => a+v,0) / values.length;
  const outputs = Array.from({length:8}, (_,p) => model.treeTarget(byte, p));
  assert.deepEqual(outputs, [mean(b), mean(b.slice(0,4)), mean(b.slice(0,2)),
    mean(b.slice(4,6)), b[0], b[2], b[4], b[6]]);
  assert.deepEqual(Array.from(model.inferTreeBits(outputs.slice(0,4), outputs.slice(4))), b);
}
const noisy = model.inferTreeBits([0,1,1,0],[1,0,1,0]);
assert(noisy.every(p => p>=0 && p<=1));
// Old weights still need the exact float inputs they were trained with.
assert.deepEqual(Array.from(model.layout("tree","scalar",[],[],7).positions, p=>p.value),
  [0,0.125,0.25,0.375,0.5,0.625,0.75,1]);
assert.equal(model.layout("triangle","scalar",[1],[],8).positions[7].value, 8/9);
assert.equal(model.layout("none","scalar",[],[],8).positions[7].value, 7/8);

for (const checksum of ["none", "parity", "count", "tree", "square", "triangle"]) {
  const bits = checksum === "parity" || checksum === "count" ? 9 : 8;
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
      assert(Number.isFinite(cursor.countError[0]));
    }
    if (checksum === "triangle" || checksum === "square") {
      assert.equal(cursor.gs.length, 0);
      assert.equal(net.countInputs, 7);
      assert.equal(net.countOutputs, 8);
      assert(cursor.countError.every(Number.isFinite));
      assert.equal(model.checksumError(checksum, cursor), cursor.countError.reduce((a,b)=>a+b)/16);
    }
    if (checksum === "tree") {
      assert.equal(cursor.gs.length, 8);
      assert.equal(net.countInputs, 4);
      assert.equal(cursor.bt.length, 8);
      assert(Number.isFinite(model.checksumError("tree", cursor)));
    }
    for (const _ of finishChunk(cursor)) {} // Finish any deferred Muon work.
    for (const layer of net.layers) assert(layer.W.every(Number.isFinite));
    assert.equal(net.layers[0].inDim, (position === "scalar" ? 1 : bits) + 256 + net.countInputs + 4);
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
assert.equal(cursor.countError[0], 0.125);
assert.equal(model.checksumError("count", cursor), 0.125);
assert.equal(model.serializeNet().checksum, "count");

// Changing the count input weight affects all data passes and leaves the count alone.
// Check against two different labels for the same context to rule out target leakage.
vm.runInContext("net.layers[0].W[265] = 2", model);
for (const label of [0, 255]) {
  vm.runInContext("seqBytes[1] = " + label, model);
  const c = newCursor();
  advanceByte(c);
  assert.equal(c.countError[0], 0.5);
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
const stats = { countError: new Float64Array(9), bt: new Uint32Array(9), bc: new Uint32Array(9) };
stats.countError.fill(1);
stats.bt[0] = 4;
stats.bt[8] = 8;
stats.bc[8] = 5;
assert.equal(model.checksumError("count", stats), 0.25);
assert.equal(model.checksumError("boundary", stats), 0.125);
assert.equal(model.checksumError("parity", stats), 0.375);
assert.equal(model.checksumError("none", stats), null);
assert.equal(model.checksumError("tree", stats), 0.25);

// Give count inputs distinct weights. Each pass must use just the earlier
// predictions and stay independent of the actual next byte.
vm.runInContext(`
  net = buildNet(1, 1, 1, 0, "tree");
  net.layers[0].W.fill(0);
  net.layers[0].b[0] = 1;
  net.layers[0].W.set([0.1, 0.2, 0.3, 0.4], 257);
`, model);
const step = model.step(0, new Float32Array(0));
let expected = 1;
for (let p = 0; p < 8; p++) {
  assert(Math.abs(step.allActs[p][0].a[0]-expected)<1e-6);
  if (p < 4) expected += step.counts[p] * (p+1)/10;
}
for (const label of [0, 255]) {
  vm.runInContext("seqBytes[1] = " + label, model);
  const c = newCursor();
  advanceByte(c);
  assert.deepEqual(Array.from(c.gs), Array.from(step.allActs.slice(4), acts=>acts[0].G));
  assert.equal(c.total,8);
  assert.equal(c.gs.length,4);
  for (let i=0;i<4;i++) {
    assert.equal(c.countError[i], Math.abs(step.counts[i] - label/255));
    assert(c.gW[0][257+i] !== 0);
  }
}
// Check every predicted fraction and all 256 reconstructions for both graphs.
for (const mode of ["square", "triangle"]) {
  const edges = mode === "square" ? [[0,2],[2,4],[4,6],[6,0]] : [[0,2],[2,4],[4,0],[6,0]];
  const {codes} = model.layout(mode);
  assert.equal(new Set(codes.map(row=>row.join(","))).size, mode==="square" ? 255 : 256);
  for (let byte=0; byte<256; byte++) {
    const bits = Array.from({length:8}, (_,p)=>byte>>p&1);
    const pairs = edges.map(([a,b])=>(bits[a]+bits[b])/2);
    const targets = [0,1,2,3].map(p=>model.treeTarget(byte,p)).concat(pairs);
    assert.deepEqual(Array.from(codes[byte]), targets);
    const tie = mode==="square" && (byte===0x66 || byte===0x99);
    assert.deepEqual(Array.from(model.decodePairs(targets,codes)), tie ? Array(8).fill(0.5) : bits);
  }
  vm.runInContext(`
    net = buildNet(1,1,1,0,"${mode}","onehot");
    net.layers[0].W.fill(0);
    net.layers[0].b[0] = 1;
    seqBytes = Uint8Array.of(0,0x66);
  `, model);
  const c = newCursor();
  advanceByte(c);
  assert.deepEqual(Array.from(c.gW[0].slice(0,8)), Array.from(codes[0x66], v=>1-2*v));
  assert.equal(model.serializeNet().checksum, mode);
}
// Identical square codes retain equal probability, even for noisy estimates.
vm.runInContext(`
  net = buildNet(1,1,1,0,"square");
  ctxBytes = [0x66,0x99]; seenBytes = new Set(ctxBytes); P.seed = "f";
  Math.random = () => 0.49;
`, model);
assert.equal(sampleSequence(1),"f");
vm.runInContext("Math.random = () => 0.51", model);
assert.equal(sampleSequence(1),"·");
// Circular 0-to-1 counts divided by four agree with XOR distance divided by eight.
for (let byte=0; byte<256; byte++) for (let k=1; k<=4; k++){
  let rises = 0;
  for (let b=0; b<8; b++)
    if (!(byte >> b & 1) && (byte >> ((b+k)%8) & 1)) rises++;
  assert.equal(model.transitionCount(byte,k), rises/4);
}
assert.deepEqual([1,2,3,4].map(k=>model.transitionCount(0x55,k)), [1,0,1,0]);

const elements = {bitTable:{}, inferred:{}};
model.document = {getElementById: id=>elements[id]};
const both = model.layout("triangle","scalar",[],["min","max"]);
for (let byte=0; byte<256; byte++){
  const target = byte.toString(2).split("1").length - 1;
  assert.deepEqual(Array.from(both.codes[byte].slice(0,2)),[target/8,target/8]);
}
const five = 0b11010011;
for (const [i,key] of ["min","max"].entries()){
  const extra = both.extras[i];
  for (const prediction of [4,5,6]){
    const delta = (prediction-5)/8;
    const weight = (key==="min" ? prediction<5 : prediction>5) ? 4 : 1;
    const counts = both.codes[five].slice();
    counts[i] = prediction/8;
    assert.equal(model.extraPenalty(both,counts,five),weight*delta**2);
    assert.equal(model.pairScore(counts,both.codes[five],both.extras),-(weight*delta**2));
    assert.equal(model.errorWeight(extra,delta),weight);
  }
}
// At logit zero the model predicts four ones. Only the two count gradients
// change weight when the target moves from three to five.
for (const [byte,expected] of [[0b00000111,[0.125,0.5]], [0x55,[0,0]], [five,[-0.5,-0.125]]]){
  const net = buildNet(1,1,1,0,"none","onehot",[],["min","max"]);
  net.layers[0].W.fill(0);
  net.layers[0].b[0]=1;
  Object.assign(model,{network:net,byte});
  vm.runInContext("net=network; seqBytes=Uint8Array.of(0,byte)",model);
  const c=newCursor();
  advanceByte(c);
  assert.deepEqual(Array.from(c.gW[0].slice(0,2)),expected);
  assert(Math.abs(c.loss[0]-8*Math.log(2)-(byte===0x55 ? 0 : 5/64))<1e-10);
}
for (const position of ["scalar","onehot"]){
  const net=buildNet(1,1,1,0,"triangle",position,[1,4],["min","max"]);
  const order=model.shuffledOrder(net.bits,()=>0);
  model.applyPositionOrder(net,order);
  assert.equal(new Set(order).size,net.bits);
  assert.equal(order[0],1);
  assert.equal(net.positions[0].extra.name,"T1");
  assert.equal(net.positions[2].extra.name,"Min ones");
  net.layers[0].W.fill(0);
  for(let i=0;i<net.byteStart;i++) net.layers[0].W[i]=i+1;
  model.network=net;
  vm.runInContext("net=network",model);
  const acts=model.step(0,new Float32Array(0)).allActs;
  for(let p=0;p<net.bits;p++){
    const expected=position==="onehot" ? order[p]+1 : order[p]/(net.bits-1);
    assert.equal(acts[p][0].a[0],Math.fround(expected));
  }
  assert.deepEqual(model.serializeNet().positionOrder,order);
  assert.throws(()=>model.applyPositionOrder(net,Array(net.bits).fill(0)),/exactly once/);
}
for (let mask=0; mask<64; mask++){
  const bounds = ["min","max"].filter((key,i)=>mask & (16<<i));
  const distances = [1,2,3,4].filter(k=>mask & (1<<(k-1)));
  for (const mode of ["none","parity","count","tree","square","triangle"]) {
    for (const position of ["scalar","onehot"]){
      const net = buildNet(1,1,1,0,mode,position,distances,bounds);
      const base = mode==="parity" || mode==="count" ? 9 : 8;
      assert.equal(net.bits, base + distances.length + bounds.length);
      assert.equal(net.byteStart, position==="onehot" ? net.bits : 1);
      model.renderBitTable(null, null, net);
      const rows = [...elements.bitTable.innerHTML.matchAll(/<tr><td>(\d+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td>/g)];
      assert.equal(rows.length, net.bits);
      assert.equal(net.baseStart, distances.length + bounds.length);
      assert.equal(rows[net.baseStart][3], net.tree ? "count 0–7" : mode==="count" ? "checksum" : "bit 0 (LSB)");
      assert.equal(net.countInputs, distances.length + bounds.length + (net.codes ? 7 : net.tree ? 4 : mode==="count" ? 1 : 0));
      for (const [p, input] of net.positions.entries()){
        assert.equal(input.column, position==="onehot" ? p : 0);
        assert.equal(input.value, position==="onehot" ? 1 : p/(net.bits-1));
        assert.equal(rows[p][1], String(p));
        assert.equal(rows[p][2], position==="onehot" ? "one-hot "+p : input.value.toFixed(3));
      }
      net.layers[0].W.fill(0);
      net.layers[0].b[0]=1;
      model.network = net;
      vm.runInContext("net = network; seqBytes = Uint8Array.of(0x00,0x55)",model);
      const c=newCursor();
      advanceByte(c);
      assert.equal(c.total,net.bits);
      assert.equal(c.gs.length,net.codes ? 0 : mode==="tree" ? 4 : mode==="parity" ? 9 : 8);
      for(const [p,k] of distances.entries()){
        const target=k%2;
        assert.equal(rows[p][3], `T${k} · distance ${k}`);
        assert.equal(net.positions[p].extra.name,"T"+k);
        assert.equal(c.countError[p],0.5);
        if (position==="onehot") assert.equal(c.gW[0][p],1-2*target);
        if (net.codes) assert.equal(net.codes[0x55][p],target);
      }
      for(const [i,key] of bounds.entries()){
        const p=distances.length+i;
        assert.equal(rows[p][3],key==="min" ? "Min ones" : "Max ones");
        assert.equal(c.countError[p],0);
        if (position==="onehot") assert.equal(c.gW[0][p],0);
        if (net.codes) assert.equal(net.codes[0x55][p],0.5);
      }
      if (net.tree || mode==="count") {
        assert.equal(c.countError[net.baseStart], 0);
        assert.equal(model.checksumError(mode,c,net.baseStart), net.codes ? 0.25 : 0);
      }
      if (net.codes) {
        assert.deepEqual(Array.from(net.codes[0x55].slice(net.baseStart)),[0.5,0.5,0.5,0.5,1,1,1,1]);
        assert.deepEqual(Array.from(model.decodePairs(net.codes[0x55], net.codes)), [1,0,1,0,1,0,1,0]);
      }
      assert.equal(model.serializeNet().version,12);
      assert.deepEqual(model.serializeNet().bounds,bounds);
      assert.deepEqual(model.serializeNet().transitions,distances);
    }
  }
}
assert.throws(()=>model.layout("triangle","onehot",[1,1]), /Transition/);
assert.throws(()=>model.layout("triangle","onehot",[5]), /Transition/);
// The enabled output changes generation. T1 of 'A' is 0.5, T1 of 'U' is 1.
vm.runInContext(`
  net = buildNet(1,1,0,0,"none","onehot",[1]);
  net.layers[0].W.fill(0);
  net.layers[0].W[0]=4;
  ctxBytes=[65,85]; seenBytes=new Set(ctxBytes); P.seed="A";
  Math.random=()=>0.5;
`,model);
assert.equal(sampleSequence(1),"U");
// Later passes see the predicted transition, even before the whole-byte count.
vm.runInContext(`
  net = buildNet(1,1,1,0,"triangle","onehot",[2,4]);
  net.layers[0].W.fill(0);
  net.layers[0].b[0] = 1;
  net.layers[0].W[net.byteStart+256] = 2;
`,model);
const prefixed = model.step(0,new Float32Array(0));
assert.equal(prefixed.counts[0],0.5);
assert.equal(prefixed.allActs[1][0].a[0],2);
assert.equal(prefixed.allActs[2][0].a[0],2);
assert.equal(prefixed.count,prefixed.counts[2]);
// Existing models must retain their original target and input columns.
const legacy = model.layout("triangle","onehot",[2,4],[],9);
assert.equal(legacy.baseStart,0);
assert.equal(legacy.positions[8].extra.name,"T2");
assert.deepEqual(Array.from(legacy.codes[0x55]),[0.5,0.5,0.5,0.5,1,1,1,1,0,0]);
assert.equal(model.layout("tree","scalar",[1],[],9).countInputs,4);

// One retry flips all eight predictions from 1 to 0. Only the accepted
// attempt advances the byte stream and contributes to the bit statistics.
vm.runInContext(`
  net = buildNet(1,1,1,0,"none","onehot",[],[],true);
  net.layers[0].W.fill(0);
  net.layers[0].b[0] = 1.5;
  net.layers[0].W[8] = 0.75;
  net.layers[0].W[net.feedbackStart+8] = -2;
  seqBytes = Uint8Array.of(65,0);
`,model);
const noState = new Float32Array(0);
const attempt = model.predictAttempt(65,noState);
assert(attempt.scores[8]>0 && attempt.scores[0]>0);
const accepted = model.step(65,noState);
assert.equal(accepted.retries,1);
assert(accepted.scores[8]<0 && accepted.scores[0]<0);
const once = newCursor();
advanceByte(once);
assert.equal(once.i,1);
assert.equal(once.total,9);
assert.equal(once.retried,1);
assert.equal(once.retries,1);
assert.equal(once.randomRetries,0);
assert.equal(once.gs.length,8);
assert(once.bc.slice(0,8).every(n=>n===1));
assert(once.gW[0][8]<0); // A helpful retry is rewarded.
vm.runInContext("seqBytes[1]=255",model);
const worse = newCursor();
advanceByte(worse);
assert.equal(worse.retries,1); // The actual target cannot affect the decision.
assert(worse.gW[0][8]>0);
assert.equal(model.serializeNet().retry,true);
assert.equal(model.serializeNet().version,13);

// Make the network stop on the first attempt. Training can explore the
// second prediction and actually use it, while inference must still stop.
vm.runInContext("net.layers[0].W[8]=0; seqBytes[1]=0",model);
assert.equal(model.step(65,noState).retries,0);
const draws = [0.09,0.10];
const explored = newCursor();
advanceByte(explored,()=>draws.shift());
assert.equal(draws.length,0);
assert.equal(explored.randomRetries,1);
assert.equal(explored.retries,1);
assert.equal(explored.i,1);
assert.equal(explored.total,9);
assert(explored.bc.slice(0,8).every(n=>n===1));
const skipped = newCursor();
advanceByte(skipped,()=>0.5);
assert.equal(skipped.retries,0);
assert(skipped.bc.slice(0,8).every(n=>n===0));
vm.runInContext("randomRetryChance=1",model);
const forced = newCursor();
advanceByte(forced,()=>0.99);
assert.equal(forced.retries,3);
assert.equal(forced.randomRetries,3);
assert.equal(forced.retried,1);
assert.equal(forced.total,9);
assert.equal(model.step(65,noState).retries,0);
const finished = finishChunk(forced);
let result = finished.next();
while (!result.done) result=finished.next();
assert.equal(result.value.randomRetries,3);
vm.runInContext("randomRetryChance=0",model);
const disabled = newCursor();
advanceByte(disabled,()=>0);
assert.equal(disabled.retries,0);
vm.runInContext("randomRetryChance=0.1; net.layers[0].b[0]=1.5",model);

// A constant positive decision cannot loop forever. For identical estimates,
// the cost is the only decision gradient and grows with each retry.
vm.runInContext("net.layers[0].W.fill(0)",model);
const costs = [];
const capped = model.step(65,noState,(a,b)=>{
  const c = newCursor();
  model.trainRetry(c,65,255,a,b);
  costs.push(c.gW[0][8]);
});
assert.equal(capped.retries,3);
assert.equal(capped.randomRetries,0);
assert.equal(costs.length,3);
assert(costs[0]>0 && costs[0]<costs[1] && costs[1]<costs[2]);
assert.deepEqual([1,2,3].map(model.retryCost),[0.02,0.04,0.06]);
vm.runInContext("net.layers[0].W[8]=-1.5",model);
assert.equal(model.step(65,noState).retries,0);
for (const mode of ["none","parity","count","tree","square","triangle"]){
  for (const pos of ["scalar","onehot"]){
    const net=buildNet(2,4,1,2,mode,pos,[1,4],["min","max"],true);
    model.applyPositionOrder(net,model.shuffledOrder(net.bits));
    model.network=net;
    vm.runInContext("net=network",model);
    assert.equal(net.bits,net.baseBits+5);
    assert(!net.positions.at(-1).isCount);
    if (net.codes) assert.equal(net.codes[0].length,net.bits-1);
    const c=newCursor();
    const st=model.step(65,c.state);
    advanceByte(c);
    assert.equal(c.retries,st.retries);
    assert.deepEqual(c.state,st.next);
    assert.equal(c.total,net.bits);
    assert(c.loss.every(Number.isFinite));
    assert(c.gW.every(g=>g.every(Number.isFinite)));
    for (const _ of finishChunk(c)) {}
    assert(net.layers.every(l=>l.W.every(Number.isFinite)));
    assert.equal(sampleSequence(3).length,3);
  }
}
// A stale fractional layer count used to create one layer and zero loss
// series, which stopped the animation loop on the very first report.
const field = (value, defaultValue, min, max="") =>
  ({value, get valueAsNumber(){return Number(this.value)}, defaultValue, min, max, previousElementSibling:{textContent:"Setting"}});
Object.assign(elements, {
  layers:field("0.005", "2", "1", "6"), width:field("64", "64", "4", "1024"),
  rec:field("20", "20", "0"), batch:field("64", "64", "2"),
  bits:{value:"triangle", setAttribute(){}}, position:{value:"scalar"}, retry:{checked:true},
  opt:{value:"muon"}, lr:{value:"0.01"}, theta:{value:"0.010"}, alpha:{value:"0.3"}
});
model.document.getElementById = id => elements[id] ??= {textContent:"",style:{}};
model.selectedTransitions = () => [];
model.selectedBounds = () => [];
model.requestAnimationFrame = () => 1;
assert.equal(model.trainingSizes().L, 2);
assert.equal(elements.layers.value, "0.005"); // Preview does not rewrite a field during editing.
vm.runInContext(`
  const mockChart = () => ({data:{datasets:[{},{}]},update(){}});
  lossChart = mockChart(); accChart = mockChart(); checksumChart = mockChart();
  net = null;
  seqBytes = Uint8Array.of(65, 66);
  startTrain();
  const first = newCursor();
  advanceByte(first);
  foldChunk(first, net.layers.length);
  report(net.layers.length);
`, model);
assert.equal(+elements.layers.value, 2);
assert.equal(vm.runInContext("lossChart.data.datasets.length", model), 2);
assert(vm.runInContext("lossChart.data.datasets.every(d => Number.isFinite(d.data[0]))", model));
assert.match(elements.checksumStats.textContent, /Latest 0\./);
assert.match(elements.bitTable.innerHTML, /retries\/byte/);
assert.match(elements.bitTable.innerHTML, /random · \d+ model-requested/);
console.log("Passed byte encodings, training, sampling, retries, first report, chart metrics, shuffled positions and all 64 transition and count subsets.");

// ---- The training and sampling behind the picture give fixed numbers for a fixed seed ----
{
const seeded = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const novel = readFileSync(new URL("./train/frankenstein.txt", import.meta.url));
const corpus = Uint8Array.from(novel.subarray(20000, 60000));
const alphabet = [...new Set(corpus)].sort((a,b) => a-b);
// Weights summed after 12 updates of 32 bytes, and 24 sampled bytes.
const golden = {
  none:{weights:[1185.063, 311.922], theta:0.181037, text:"mvMhms_eDO dlG7bme·2aodo"},
  parity:{weights:[1153.099, 332.282], theta:0.207122, text:"g·31hROP·DFiVHFa;tqDJ7· "},
  count:{weights:[1197.053, 317.002], theta:0.162183, text:"1dhlelwbogPgd3jrDguwuers"},
  boundary:{weights:[1124.462, 343.095], theta:0.153626, text:"·9RSAx·tYx·cki·r2APr7aE3"},
  tree:{weights:[1190.2, 316.503], theta:0.139771, text:"uEENitEtPnpezhEHUzskuABf"},
  square:{weights:[1174.755, 334.665], theta:0.122363, text:"·9TUAy·qax·dkf·n.?Ln3aF1"},
  triangle:{weights:[1159.794, 312.742], theta:0.199077, text:"dzAbjtNV9M·IiE-SgV·1RiMm"},
  extras:{weights:[1246.418, 338.177], theta:0.179693, text:"rnEzd3M··Nm3k·TvN;cfqedm"},
  retry:{weights:[1197.806, 313.144], theta:0.145033, text:"e·y!7gqsDfTTme·WvEMIu.bb"}
};
const variants = {
  none:["none","onehot",[],[],false,"muon"], parity:["parity","scalar",[],[],false,"adam"],
  count:["count","onehot",[],[],false,"muon"], boundary:["boundary","onehot",[],[],false,"sgd"],
  tree:["tree","onehot",[],[],false,"muon"], square:["square","scalar",[2],[],false,"muon"],
  triangle:["triangle","scalar",[],[],false,"muon"], extras:["triangle","onehot",[1,3],["min","max"],false,"adam"],
  retry:["tree","scalar",[1],["max"],true,"muon"]
};
function trained(context, name){
  const [checksum, position, transitions, bounds, retry, opt] = variants[name];
  context.random12 = seeded(12);
  Object.assign(context, {corpus, spec:{checksum, position, transitions, bounds, retry, opt}, alphabetList:alphabet});
  vm.runInContext(`Math.random = random12;
    seqBytes = corpus; ctxBytes = alphabetList.slice(); ctxCum = ctxBytes.map((_,i) => i+1); seenBytes = new Set(ctxBytes); hp = {...hp, opt:spec.opt, lr:0.01, batch:32};
    P.seed = "To be "; P.temp = 0.6;
    net = buildNet(2, 24, 24, 6, spec.checksum, spec.position, spec.transitions, spec.bounds, spec.retry);
    net.alpha = 0.3; net.theta = calibrateTheta();
    for (let u=0; u<12; u++){ const c = newCursor(); while (c.i < c.len-1) advanceByte(c, random12); for (const _ of finishChunk(c)) {} }`, context);
  return {weights:vm.runInContext("net.layers.map(l => l.W.reduce((s,w,i) => s+Math.abs(w)*(1+i%7), 0))", context).map(x => +x.toFixed(3)),
    theta:+vm.runInContext("net.theta", context).toFixed(6), text:vm.runInContext("sampleSequence(24)", context)};
}
const near = (a, b, tolerance, note) => assert(Math.abs(a-b) <= tolerance*Math.max(1, Math.abs(b)), `${note}: ${a} instead of ${b}`);

const part = id => html.split(`<script id="${id}">`)[1].split("</script>")[0];
model.atob = atob;
vm.runInContext(part("shared-code"), model);
const js = code => vm.runInContext(code, model);
const same = (a, b, note) => { assert.equal(a.length, b.length, note); for (let i=0; i<a.length; i++) assert.equal(a[i], b[i], note); };
js(`function guided(cur, memory, hold){ const seen = [], g = guidedStep(cur, memory, hold); let r;
  while (!(r = g.next()).done) seen.push(r.value); return {st:r.value, seen}; }
  function written(len){ // sampleSequence, but through the functions that light the letters
    const c = Array.from(P.seed, x => x.charCodeAt(0)), cand = ctxBytes; let state = new Float32Array(net.R*net.layers.length), out = "";
    for (const b of c.slice(0,-1)) state = guided(b, state).st.next;
    let cur = c.at(-1);
    for (let n=0; n<len; n++){ const st = guided(cur, state).st;
      cur = drawLetter(letterOdds(st, cur, P.temp, cand), cand, Math.random()); out += renderByte(cur); state = st.next; }
    return out; }`);
let modelRetries = 0;
for (const name of Object.keys(variants)) {
  const got = trained(model, name), want = golden[name];
  assert.equal(got.text, want.text, name);
  near(got.theta, want.theta, 1e-5, name);
  got.weights.forEach((w,l) => near(w, want.weights[l], 1e-5, name));

  // Pass by pass gives exactly what the model's own step gives, with every retry.
  js("mem = new Float32Array(net.R*net.layers.length)");
  for (const cur of [84, 104, 101, 32, 109, 10]) {
    model.curByte = cur;
    const own = js("step(curByte, mem)"), {st, seen} = js("guided(curByte, mem)");
    same(st.scores, own.scores, name); same(st.next, own.next, name); same(st.counts, own.counts, name);
    assert.equal(st.retries, own.retries); assert.equal(st.count, own.count);
    if (own.decoded) same(st.decoded, own.decoded, name);
    assert.equal(seen.length, js("net.predictionCount")*(own.retries+1) +
      (variants[name][4] ? Math.min(own.retries+1, js("MAX_RETRIES")) : 0)); // the last attempt is not asked again
    modelRetries += own.retries;
    // Holding every tube at the model's own values changes nothing that can be seen.
    const steady = js("guided(curByte, mem, guided(curByte, mem).seen.filter(x => !x.retry && !x.attempt).map(x => x.value))").st;
    if (!own.retries) steady.scores.forEach((s,p) => near(s, own.scores[p], 1e-3, name+" held"));
    model.next = own.next; js("mem = next");
  }
  // The lit letters are drawn exactly as the Generate button draws them.
  js("Math.random = random12"); model.random12 = seeded(99); js("Math.random = random12");
  const own = js("sampleSequence(40)"); model.random12 = seeded(99); js("Math.random = random12");
  assert.equal(js("written(40)"), own, name);

  // Unscrewed lamps are dark, change the guess, and are whole again afterwards, also after an error.
  const before = js("net.layers.map(l => [l.W.slice(), l.b.slice()])");
  const dark = js("withBroken(net, new Set([0, 3, 4096+5, 4096+4000]), () => guided(101, mem).seen[0].acts.map(x => Array.from(x.a)))");
  assert.equal(dark[0][0], 0); assert.equal(dark[0][3], 0); assert.equal(dark[1][5], 0);
  assert.throws(() => js("withBroken(net, new Set([1]), () => { throw new Error('stop'); })"));
  js("net.layers").forEach((l,k) => { same(l.W, before[k][0], name); same(l.b, before[k][1], name); });
}
assert(modelRetries > 0, "no retry was exercised");

// A value held by hand reaches the later passes. In the count modes they see it as an input.
trained(model, "square");
js("mem = new Float32Array(net.R*net.layers.length)");
const free = js("guided(101, mem)"), forced = js("guided(101, mem, {0:1})");
assert.equal(forced.st.counts[0], 1); assert(forced.seen[0].held && !forced.seen[1].held);
assert.notEqual(forced.st.scores[3], free.st.scores[3]);
js("own = net; other = {bits:1}; inside = null; withNet(other, () => { inside = net; })");
assert(js("inside === other && net === own"));

// The ready-made models: they unpack, survive packing, and reach their stated share of letters.
vm.runInContext(part("weights-and-book").replace(/^\s*const /gm, "var "), model);
const names = js("Object.keys(DEMOS)"); assert.deepEqual(Array.from(names), ["none","parity","count","tree","square","triangle"]);
const heldOut = novel.subarray(Math.floor(novel.length*0.9), Math.floor(novel.length*0.9)+4000);
for (const name of names) {
  model.name = name; model.heldOut = heldOut;
  js("d = DEMOS[name]; obj = unpackWeights(d, bytesFrom64(d.data)); net = netFrom(obj); again = unpackWeights(d, packWeights(obj))");
  js("obj.layers").forEach((l,k) => { const m = js("again.layers")[k]; l.W.forEach((w,i) => assert(Math.abs(w-m.W[i]) <= 1e-6*Math.max(1,Math.abs(w)))); });
  const right = js(`(() => { let m = new Float32Array(net.R*net.layers.length), hit = 0; const cand = obj.alphabet;
    for (let i=0; i+1<heldOut.length; i++){ const st = step(heldOut[i], m); m = st.next; const o = letterOdds(st, heldOut[i], 1, cand);
      let b = 0; for (let k=1; k<cand.length; k++) if (o.weight[k] > o.weight[b]) b = k; hit += cand[b]===heldOut[i+1]; } return hit/(heldOut.length-1); })()`);
  const stated = js("d.byte");
  assert(Math.abs(right-stated) < .035, `${name}: ${right} of letters right, stated ${stated}`);
}

// Settings of the picture survive being written as text; nonsense is ignored.
const start = js("stageDefaults()"); assert.equal(js("stageToText(stageDefaults())"), "");
const text = js("stageToText(stageFromText('room=dawn&rain=0.25&candles=99&lamp=nothing&lens=abc&task=write&%=%'))");
assert.equal(text, "task=write&room=dawn&rain=0.25&candles=12");
assert.equal(js(`stageToText(stageFromText(${JSON.stringify(text)}))`), text); assert.equal(start.room, "storm");
for (const n of [1, 4, 63, 64, 100, 1024]) { model.n = n; const g = js("lampGrid(n, 3, 3)"); assert(g.cols*g.rows >= n && g.cell*g.cols <= 3+1e-9 && g.cell*g.rows <= 3+1e-9); }
assert.equal(js("lampLevel(0, 1, 64)"), 0); assert(js("lampLevel(1, 1, 64) > lampLevel(.1, 1, 64) && lampLevel(1e9, 1, 64) === 1"));
console.log("Passed fixed-seed training in nine set-ups, the pass-by-pass show, lit letters, unscrewed lamps, held tubes, ready-made models and picture settings.");
}
