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
const init = (...args) => wasm.init(...args,2.5,0.3,2,0.01);
write(book);
assert.equal(wasm.replace_corpus(),0);

for (let flags = 0; flags < 256; flags++) {
  const n = 8 + flags.toString(2).split("1").length - 1;
  assert.equal(wasm.positions(flags, false, 42), n);
  const ordered = read(n);
  assert.deepEqual(ordered, Array.from({ length:n }, (_, i) => i));
  assert.equal(wasm.positions(flags, true, 42), n);
  assert.deepEqual(read(n).sort((a,b) => a-b), ordered);
}

for (const [arch,limit] of [[0,16],[1,6],[2,6]]) {
  for (const depth of [0,limit+1]) {
    write(book);
    assert.equal(init(arch,32,depth,16,42,0,true,0.1),0);
  }
  for (const depth of arch===0?[10,16]:[limit]) {
    write(book);
    assert.ok(init(arch,32,depth,16,42,0,true,0.1)>0);
    assert.equal(wasm.train(2,0.003,0.05),1);
    const [bits,,loss]=read(3);
    assert.equal(bits,256);
    assert.ok(Number.isFinite(loss));
    write(Buffer.from("I was "));
    assert.ok(wasm.sample(16,0.8,42,0));
  }
}

// Shuffled stream for A with every extra, including the separate Retry slot.
const floats = 1 << 16;
assert.equal(wasm.positions(floats|0x1bf,true,42),15);
const preview=read(29);
const order=preview.slice(0,14).map((_,i)=>i).sort((a,b)=>preview[a]-preview[b]);
assert.equal(preview[14],14);
assert.deepEqual(order.map(i=>preview[i+15]),[0,.5,.5,1,.25,1,.25,.5,.25,.25,.25,.5,0,0]);

const weights = [];
for (const arch of [0,1,2]) {
  // Four normalized counts, then four direct bits. The optional whole-byte
  // count must not duplicate the first split output.
  for (const flags of [256,0xff00,0xffff,floats|256,floats|0x1bf,floats|0xffff]) {
    const aux = flags&1 ? 10 : 4;
    const n = aux+4+Number(Boolean(flags&128));
    assert.equal(wasm.positions(flags,true,42),n);
    assert.deepEqual(read(n).sort((a,b)=>a-b), Array.from({length:n},(_,i)=>i));
    write(Buffer.from("Z"));
    assert.ok(init(arch,16,2,4,42,flags,true,0.1));
    const steps=flags&floats ? 1000 : 250;
    assert.equal(wasm.train(steps,0.005,0),1);
    const [bits,correct,loss,retries,,...metrics]=read(6+aux);
    const inferred=metrics.pop();
    assert.equal(bits,steps*4*8);
    assert.ok(inferred>bits*0.45 && inferred<=bits/2);
    assert.ok(correct-inferred>bits*0.45 && correct-inferred<=bits/2);
    assert.ok(loss>0 && metrics.every(e=>e>0 && e<=bits/8));
    assert.ok(flags&128 ? retries>0 && retries<=3*bits/2 : retries===0);
    write(Buffer.from("ZZ"));
    const ptr=wasm.sample(8,0,42,0);
    assert.equal(Buffer.from(wasm.memory.buffer,ptr,8).toString(),"ZZZZZZZZ");
  }
  write(book);
  weights.push(init(arch,32,2,8,42,255,true,1));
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
    assert.ok(init(arch,16,2,4,42,0,true,0.1));
    for (const n of batches) assert.equal(wasm.train(n,0.003,rate,cycle),1);
    return sample(0);
  };
  const shuffled=run([20],0,true);
  assert.deepEqual(run([3,5,8,4],1,true),shuffled);
  assert.notDeepEqual(run([20],1,false),shuffled);
  // Replacing a corpus with identical bytes must preserve optimizer and RNG state.
  const continuation = replacement => {
    write(book);
    assert.ok(init(arch,16,2,4,42,255,true,0.1));
    assert.equal(wasm.train(7,0.003,0,true),1);
    const before=sample(0);
    if(replacement){
      write(replacement);
      assert.equal(wasm.replace_corpus(),Number(replacement.length>0));
      assert.deepEqual(sample(0),before);
    }
    assert.equal(wasm.train(6,0.003,0,true),1);
    return read(12);
  };
  const unchanged=continuation();
  assert.deepEqual(continuation(book),unchanged);
  assert.deepEqual(continuation(Buffer.alloc(0)),unchanged);
  assert.notDeepEqual(continuation(Buffer.from("Z")),unchanged);
  write(Buffer.from("Z"));
  assert.ok(init(arch,16,2,4,42,0,true,0.1));
  assert.equal(wasm.train(120,0.005,0),1);
  write(Buffer.from("ZZ"));
  const ptr = wasm.sample(5,0,42,0);
  assert.equal(Buffer.from(wasm.memory.buffer,ptr,5).toString(),"ZZZZZ");
  // Change one architecture-specific setting at a time with the same seed.
  const lossFor = (threshold=2.5,memory=0.3,heads=2,decay=0.01) => {
    write(book);
    if(!wasm.init(arch,16,2,4,42,0,true,0,threshold,memory,heads,decay))return null;
    assert.equal(wasm.train(5,0.003,0),1);
    const loss=read(3)[2];
    assert.ok(Number.isFinite(loss));
    return loss;
  };
  const base=lossFor();
  assert.ok(base>0);
  const variants=arch===0 ? [[1.5],[2.5,0]] : [[2.5,0.3,4],[2.5,0.3,2,0.5]];
  for(const options of variants){
    const loss=lossFor(...options);
    assert.ok(loss>0);
    assert.notEqual(loss,base);
  }
  if(arch===0){
    assert.equal(lossFor(0),null);
    assert.equal(lossFor(2.5,1.1),null);
  }else{
    assert.equal(lossFor(2.5,0.3,3),null);
    assert.equal(lossFor(2.5,0.3,2,-1),null);
  }
}
assert.ok(weights[2]<weights[1]);
console.log("Embedded WASM passed position layouts, training, corpus changes, retries and generation for all three models.");
