// Reproduce the 17-position Forward-Forward experiment with the embedded engine.
// Run with node compare-feedback.mjs [updates] [seed ...].
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const html=readFileSync(new URL("./index.html",import.meta.url),"utf8");
const binary=Buffer.from(html.split('id="engine">')[1].split('</script>')[0],"base64");
const wasm=new WebAssembly.Instance(new WebAssembly.Module(binary)).exports;
const book=readFileSync(new URL("./train/shakespeare.txt",import.meta.url));
const end=Math.floor(book.length*0.9);
const prompt=Buffer.from("To be ");
const updates=Number(process.argv[2]??83072);
const seeds=process.argv.length>3?process.argv.slice(3).map(Number):[42,43,44];
assert(Number.isSafeInteger(updates) && updates>0);
function write(bytes) {
  const ptr=wasm.input(bytes.length);
  new Uint8Array(wasm.memory.buffer,ptr,bytes.length).set(bytes);
}
function sample(bytes,len,temp,seed,alphabet) {
  write(bytes);
  const ptr=wasm.sample(len,temp,seed,0,1,alphabet);
  return new Uint8Array(wasm.memory.buffer,ptr,len);
}
// Float stream, T1, both T1 bounds, Ones, both ones bounds, balance and both bounds.
const flags=(63<<16)|113;
const offsets=Array.from({length:1024},(_,i)=>end+16+Math.floor(i*(book.length-end-16)/1024));
console.error("Always space",offsets.filter(offset=>book[offset]===32).length,"of",offsets.length);
console.log("seed,predictedCounts,alphabet,trainingMs,exactOf1024,distinctPer32,adjacentRepeatPct");
for(const seed of seeds) for(const predicted of [false,true]) {
  write(book.subarray(0,end));
  assert(wasm.init(0,32,2,16,seed,flags,true,0,2.5,0.3,0,0));
  const start=performance.now();
  for(let i=0;i<updates;i+=128)assert(wasm.train(Math.min(128,updates-i),0.003,0,true,0,predicted));
  const ms=Math.round(performance.now()-start);
  for(const alphabet of [false,true]) {
    let exact=0,distinct=0,repeated=0;
    for(const offset of offsets) {
      exact+=Number(sample(book.subarray(offset-16,offset),1,0,42,alphabet)[0]===book[offset]);
    }
    for(let draw=42;draw<74;draw++) {
      const out=sample(prompt,32,0.15,draw,alphabet);
      distinct+=new Set(out).size;
      for(let j=1;j<out.length;j++)repeated+=Number(out[j]===out[j-1]);
    }
    console.log([seed,predicted,alphabet,ms,exact,distinct/32,(100*repeated/(32*31)).toFixed(1)].join(","));
  }
}
