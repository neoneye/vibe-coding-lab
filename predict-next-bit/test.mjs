// Exercise the embedded build without a web server or JavaScript ML runtime.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const binary = id => Buffer.from(html.split('id="' + id + '">')[1].split('</script>')[0], 'base64');
const book = gunzipSync(binary('book'));
assert.deepEqual(book, readFileSync(new URL("./train/frankenstein.txt", import.meta.url)));
const module = new WebAssembly.Module(binary("engine"));
const wasm = new WebAssembly.Instance(module).exports;
const write = bytes => {
  const ptr = wasm.input(bytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
};
const read = n => Array.from(new Float32Array(wasm.memory.buffer, wasm.report(), n));

for (let flags = 0; flags < 256; flags++) {
  const n = 8 + flags.toString(2).split("1").length - 1;
  assert.equal(wasm.positions(flags, false, 42), n);
  const ordered = read(n);
  assert.deepEqual(ordered, Array.from({ length:n }, (_, i) => i));
  assert.equal(wasm.positions(flags, true, 42), n);
  assert.deepEqual(read(n).sort((a,b) => a-b), ordered);
}

const weights = [];
for (const arch of [0,1,2]) {
  write(book);
  weights.push(wasm.init(arch,32,2,8,42,255,true,1));
  assert.ok(weights[arch] > 0);
  assert.equal(wasm.train(8,0.003,0.05),1);
  const [bits,correct,loss,retries,random,...errors] = read(12);
  assert.equal(bits,8*8*8);
  assert.ok(correct > 0 && correct < bits && loss > 0);
  assert.ok(errors.every(v => v > 0 && v <= bits/8));
  assert.equal(retries,3*bits);
  assert.ok(random>0 && random<=retries);
  const sample = (noise,seed=42) => {
    write(Buffer.from("Frankenstein"));
    const ptr=wasm.sample(32,0.8,seed,noise);
    return Buffer.from(new Uint8Array(wasm.memory.buffer,ptr,32));
  };
  const clean=sample(0), noisy=sample(1);
  assert.notDeepEqual(clean,noisy);
  assert.deepEqual(sample(0),clean);
  assert.deepEqual(sample(1),noisy);
  // Feedback noise only affects subsequent predictions.
  for(let seed=1;seed<=8;seed++)assert.equal(sample(0,seed)[0]&1,sample(1,seed)[0]&1);
  assert.equal(wasm.train(1,0.003,1),1);
  assert.equal(wasm.train(1,0.003,0),1);
  assert.equal(wasm.train(1,0.003,1.1),0);
  // Grouping updates into worker calls must not restart a shuffle.
  const run = (batches,rate,cycle) => {
    write(book);
    assert.ok(wasm.init(arch,16,2,4,42,0,true,0.1));
    for (const n of batches) assert.equal(wasm.train(n,0.003,rate,cycle),1);
    return sample(0);
  };
  const shuffled=run([20],0,true);
  assert.deepEqual(run([3,5,8,4],1,true),shuffled);
  assert.notDeepEqual(run([20],1,false),shuffled);
  write(Buffer.from("Z"));
  assert.ok(wasm.init(arch,16,2,4,42,0,true,0.1));
  assert.equal(wasm.train(120,0.005,0),1);
  write(Buffer.from("ZZ"));
  const ptr = wasm.sample(5,0,42,0);
  assert.equal(Buffer.from(wasm.memory.buffer,ptr,5).toString(),"ZZZZZ");
}
assert.ok(weights[2]<weights[1]);
console.log("Embedded WASM passed all position layouts, training, retries and generation for all three models.");
