// Exercise the embedded build without a web server or JavaScript ML runtime.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const binary = id => Buffer.from(html.split('id="' + id + '">')[1].split('</script>')[0], 'base64');
const book = gunzipSync(binary('book'));
assert.deepEqual(book, readFileSync(new URL("./train/frankenstein.txt", import.meta.url)));
const module = new WebAssembly.Module(binary("engine"));
const module64 = new WebAssembly.Module(binary("engine64"));
const wasm = new WebAssembly.Instance(module).exports;
const write = bytes => {
  const ptr = wasm.input(bytes.length);
  new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
};
const read = n => Array.from(new Float32Array(wasm.memory.buffer, wasm.report(), n));
const init = (...args) => wasm.init(...args,2.5,0.3,2,0.01);
write(book);
assert.equal(wasm.replace_corpus(),0);
assert.equal(wasm.tune(4,0,2.5,0.3,0.01),0);

for (let flags = 0; flags < 256; flags++) {
  const n = 8 + flags.toString(2).split("1").length - 1;
  assert.equal(wasm.positions(flags, false, 42,65), n);
  const ordered = read(n);
  assert.deepEqual(ordered, Array.from({ length:n }, (_, i) => i));
  assert.equal(wasm.positions(flags, true, 42,65), n);
  assert.deepEqual(read(n).sort((a,b) => a-b), ordered);
}

for (const [arch,limit] of [[0,16],[1,6],[2,6],[3,6]]) {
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

// For A, shuffle the ten high-level fields before the four direct bits. Retry stays separate.
const floats = 1 << 16;
assert.equal(wasm.positions(floats|0x1bf,true,42,65),15);
const preview=read(15+14+14);
const order=preview.slice(29);
assert.deepEqual(preview.slice(0,15),Array.from({length:15},(_,i)=>i));
assert.deepEqual(order,[7,9,5,3,2,8,1,6,0,4,10,13,12,11]);
assert.deepEqual(order.map(i=>preview[i+15]),[.25,0,.25,.5,.5,.5,.25,.25,.5,.25,1,1,0,0]);
assert.equal(wasm.positions(floats|0x1bf,false,42,65),15);
assert.deepEqual(read(29),preview.slice(0,29));
assert.deepEqual(read(43).slice(29),Array.from({length:14},(_,i)=>i));

const minT1=1<<17,maxT1=1<<18,t1Bounds=minT1|maxT1;
for(const flags of [minT1,maxT1,t1Bounds,255|t1Bounds,0xffff|t1Bounds]){
  const n=flags&256?17:flags&128?18:flags===t1Bounds?10:9;
  assert.equal(wasm.positions(flags|floats,true,42,65),n);
  const tasks=n-Number(!!(flags&128));
  const values=read(n+tasks*2);
  assert.deepEqual(values.slice(n+tasks).sort((a,b)=>a-b),Array.from({length:tasks},(_,i)=>i));
  const offset=n+(flags&1?4:0);
  assert.equal(values[offset],0.5); // A has four circular transitions, two in each direction.
  if((flags&t1Bounds)===t1Bounds)assert.equal(values[offset+1],0.5);
}

const balance=1<<19,minBalance=1<<20,maxBalance=1<<21;
const allBalance=balance|minBalance|maxBalance;
const allBits=255|t1Bounds|allBalance,allSplit=0xffff|t1Bounds|allBalance;
// Preview and training must agree even when the seed, shuffle and chunk differ.
for(const arch of [0,1,2,3]){
  for(const [width,depth,heads,flags] of [[16,1,1,0],[32,2,2,floats|allBits],
    [48,3,4,allSplit],[64,arch===0?16:6,8,floats|allSplit]]){
    const expected=wasm.parameter_count(arch,width,depth,heads,flags);
    assert.ok(expected>0);
    write(book);
    assert.equal(wasm.init(arch,width,depth,8,7,flags,true,0.2,2.5,0.3,heads,0.01),expected);
  }
  const weightsAt=depth=>wasm.parameter_count(arch,32,depth,2,0);
  if(arch===2)assert.equal(weightsAt(1),weightsAt(6));
  else assert.ok(weightsAt(1)<weightsAt(6));
}

for(const [flags,n] of [[balance,9],[minBalance,9],[maxBalance,9],[allBalance,11],[allBits,21],[allSplit,20]]){
  assert.equal(wasm.positions(flags|floats,true,42,65),n);
  const tasks=n-Number(!!(flags&128));
  const values=read(n+tasks*2);
  assert.deepEqual(values.slice(n+tasks).sort((a,b)=>a-b),Array.from({length:tasks},(_,i)=>i));
  // The preview byte A (01000001) has one set bit in each nibble.
  const offset=n+(flags&1?8:0);
  const count=(flags&allBalance)===allBalance?3:1;
  assert.deepEqual(values.slice(offset,offset+count),Array(count).fill(0.5));
}

const weights = [];
for (const arch of [0,1,2,3]) {
  // Four normalized counts, then four direct bits. The optional whole-byte
  // count must not duplicate the first split output.
  for (const flags of [256,0xff00,0xffff,floats|256,floats|0x1bf,floats|0xffff]) {
    const aux = flags&1 ? 10 : 4;
    const n = aux+4+Number(Boolean(flags&128));
    assert.equal(wasm.positions(flags,true,42,65),n);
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
  // A pause and a round trip through other settings must preserve trained
  // weights, optimizer moments, chunk selection, noise cycle and retry RNG.
  const resume = (edit) => {
    write(book);
    assert.ok(init(arch,16,2,4,42,floats|0x1bf,true,0.1));
    assert.equal(wasm.train(7,0.003,0,true),1);
    edit();
    assert.equal(wasm.train(6,0.0007,0,true),1);
    return read(16);
  };
  const uninterrupted=resume(()=>{});
  assert.deepEqual(resume(()=>{
    assert.equal(wasm.set_rope_2d(true),Number(arch===2));
    if(arch===2)assert.equal(wasm.set_rope_2d(false),1);
  }),uninterrupted);
  if(arch===2)assert.notDeepEqual(resume(()=>wasm.set_rope_2d(true)),uninterrupted);
  assert.deepEqual(resume(()=>{
    assert.equal(wasm.tune(8,1,1.5,0.6,0.25),1);
    assert.equal(wasm.tune(4,0.1,2.5,0.3,0.01),1);
    assert.equal(wasm.tune(0,0,1.5,0.6,0.25),0);
    assert.equal(wasm.tune(8,1.1,1.5,0.6,0.25),0);
    assert.equal(wasm.tune(8,1,0,0.6,2),0);
  }),uninterrupted);
  assert.notDeepEqual(resume(()=>assert.equal(wasm.tune(4,0.1,1.5,0.6,0.25),1)),uninterrupted);
  const resized=resume(()=>assert.equal(wasm.tune(8,1,2.5,0.3,0.01),1));
  assert.equal(resized[0],6*8*8);
  assert.equal(resized[3],6*8*4*3);
  assert.ok(resized.every(Number.isFinite));
  assert.equal(sample(0).length,32);
  assert.equal(wasm.tune(4,0,2.5,0.3,0.01),1);
  assert.equal(wasm.train(2,0.001,0),1);
  assert.equal(read(1)[0],2*4*8);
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
// Let the actual page worker run one batch per click. Compare against
// direct WASM calls with the same seed, two chunk sizes and two rates.
const layoutCode=html.slice(html.indexOf("const extras="),html.indexOf("const url="))+
  html.slice(html.indexOf("function predictionPlan()"),html.indexOf("const formatBytes="));
const {planFromFlags,workerConfig}=runInNewContext(layoutCode+";({planFromFlags,workerConfig})");
const codec=html.split('<script id="shared-code">')[1].split('</script>')[0];
const repetitionMetrics=runInNewContext(codec+";repetitionMetrics");
const workerCode=html.split('<script id="worker" type="text/plain">')[1].split('</script>')[0]+"\n"+repetitionMetrics.toString();
{
  const measure=text=>structuredClone(repetitionMetrics(Buffer.from(text)));
  assert.deepEqual(measure("and vist the cconting all the cconting all the cconting all the "),{before:8,period:17});
  assert.deepEqual(measure("e dish"+" have".repeat(11)+" ha"),{before:6,period:5});
  assert.deepEqual(measure("é"+"ø".repeat(12)),{before:2,period:2});
  assert.deepEqual(measure("ab".repeat(8)),{before:0,period:2});
  assert.deepEqual(measure("x".repeat(640)),{before:0,period:1});
  assert.equal(measure(""),null);
  assert.equal(measure(" have".repeat(10)+" left"),null);
  assert.equal(measure("start"+"x".repeat(23)),null);
  assert.equal(measure(" all the cconting".repeat(2)),null);
  assert.equal(repetitionMetrics(Uint8Array.from({length:64},(_,i)=>128+i)),null);
}
const {encodeWeights,decodeWeights,convertWeights,sampleParts,trainingBatch,learningRateText,learningRateStep,defaultLearningRate}=runInNewContext(
  codec+";({encodeWeights,decodeWeights,convertWeights,sampleParts,trainingBatch,learningRateText,learningRateStep,defaultLearningRate})",{TextEncoder,TextDecoder,Blob});
const {splitCorpus,alphabetCorpus}=runInNewContext(codec+";({splitCorpus,alphabetCorpus})");
{
  assert.equal(splitCorpus(null).examples.length,0);
  assert.equal(splitCorpus(new Uint8Array(19)).heldOut,0);
  const files=[0,20,3,40,1].map(size=>({size}));
  const data=Uint8Array.from({length:64},(_,i)=>i);
  const {training,heldOut,examples}=splitCorpus(data,files);
  assert.equal(heldOut,6);
  assert.deepEqual([...training],[...data.slice(0,18),...data.slice(20,59),63]);
  assert.deepEqual(Array.from(examples,e=>[...e.prompt,e.target]),[[18,19],[59,60,61],[60,61,62]]);
  const large=splitCorpus(book);
  assert.equal(large.examples.length,64);
  assert.equal(large.training.length,book.length-Math.floor(book.length/10));
  assert.deepEqual(Buffer.from(large.training),book.subarray(0,large.training.length));
  for(const [i,{prompt,target}] of large.examples.entries()){
    const at=large.training.length+16+Math.floor((i+0.5)*(large.heldOut-16)/64);
    assert.deepEqual(Buffer.from(prompt),book.subarray(at-16,at));
    assert.equal(target,book[at]);
  }
  assert.deepEqual([...alphabetCorpus(Uint8Array.of(7,7,5,7,9))],[7,5,9]);
}
assert.deepEqual([0,1,2,3].map(id=>defaultLearningRate(id)),[0.003,0.000003,0.000001,0.000002]);
for(const text of ["0.0000001","0.0000005","0.00000015","0.0000005123456789123456","0.000001","0.003","0.1"]){
  assert.equal(learningRateText(Number(text)),text);
}
assert.equal(+learningRateStep(0.001),1e-7);
assert.equal(+learningRateStep(1e-7),1e-7);
assert.equal(+learningRateStep(1.5e-7),1e-8);
// Adding files preserves both the prior selection and the exact byte stream.
{
  const first=new File([Uint8Array.of(32,0xc3)],"first.txt");
  const second=new File([Uint8Array.of(0xa9,10)],"second.txt");
  const third=new File(["end "],"third.txt");
  const initial=trainingBatch([],[first,second]);
  const added=trainingBatch(initial.files,[third]);
  assert.equal(added.name,"first.txt + second.txt + third.txt");
  assert.equal(initial.files.length,2);
  assert.deepEqual(Buffer.from(await added.read()),Buffer.from(" é\nend "));
  assert.deepEqual(Buffer.from(await trainingBatch([],[third,second]).read()),Buffer.from([101,110,100,32,169,10]));
}
// A paused run can gain new models before Resume. Existing workers must
// stay intact, even when the new model is reconfigured or unchecked.
{
  const {canChooseModel}=runInNewContext(codec+";({canChooseModel})");
  const plan=planFromFlags(floats|0x1bf,true);
  const loaded=[1,2].map(id=>({id,plan,random:0.1,paused:true,timeline:[{time:10+id}],
    worker:{postMessage(){}}}));
  const jobs=loaded.slice(),checked=new Set([1,2]),stopped=[],sent=[];
  const controls={opt7:{checked:true},random:{value:"25"},temp:{validity:{valid:true}}};
  for(const id of [0,1,2,3])controls["trainModel"+id]={checked:true};
  const context={jobs,canChooseModel,mode:"paused",saving:null,
    $:key=>controls[key]??{checked:checked.has(+key.slice(5)),remove(){},querySelector(){return {}}},
    newModel:(id,plan,random)=>({id,plan,random,timeline:[],worker:{postMessage:m=>sent.push([id,m])}}),
    stopJob:j=>stopped.push(j),refresh:keep=>assert.equal(keep,true),requestValidation(){},
    sampling:()=>({}),modelConfig:()=>({rate:0.002,bytes:16})};
  const code=html.slice(html.indexOf("function updateAddition("),html.indexOf('$("settings").onchange='))+
    html.slice(html.indexOf("function broadcast("),html.indexOf("function valid("));
  runInNewContext(code,context);
  for(const id of [3,0]){
    checked.add(id);
    context.updateAddition(id);
    const fresh=jobs.at(-1);
    assert.equal(fresh.plan,plan);
    assert.equal(fresh.random,0.1); // Pending retry chance applies only on Resume.
    assert.equal(fresh.joined,12);
    assert.ok(canChooseModel("paused",fresh,null));
    assert.ok(!canChooseModel("paused",fresh,{}));
    assert.ok(!canChooseModel("running",fresh,null));
  }
  const first=jobs[2];
  context.updateAddition(3);
  assert.deepEqual(stopped,[first]);
  checked.delete(0);
  context.updateAddition(0);
  assert.deepEqual(jobs.map(j=>j.id),[1,2,3]);
  assert.equal(jobs[0],loaded[0]);
  assert.equal(jobs[1],loaded[1]);
  context.broadcast("train");
  assert.equal(sent.at(-1)[1].tuning.random,0.25);
  for(const job of jobs){
    assert.equal(job.random,0.25);
    assert.equal(canChooseModel("paused",job,null),false);
  }
  assert.equal(canChooseModel("paused",undefined,null),true);
  assert.equal(canChooseModel("ready",loaded[0],null),true);
}
// Pausing, resuming and switching the training subset must leave the
// other workers untouched and keep all of them available for generation.
{
  const log=[];
  const jobs=[1,2,3].map(id=>({id,paused:true,timeline:[{time:5}],joined:0,offset:0,
    worker:{postMessage:m=>log.push([id,m.type])}}));
  const checked=new Set([3]);
  const context={jobs,sampling:()=>({}),modelConfig:()=>({rate:0.001,bytes:16}),
    $:key=>({checked:checked.has(+key.replace("trainModel",""))}),
    clearTimeout(){},promptTimer:null};
  runInNewContext(html.slice(html.indexOf("function broadcast("),html.indexOf("function valid(")),context);
  context.broadcast("train");
  assert.deepEqual(jobs.map(j=>j.paused),[true,true,false]);
  context.broadcast("pause");
  assert.deepEqual(log,[[3,"train"],[3,"pause"]]);
  jobs[2].timeline.push({time:15});
  jobs[2].paused=true;
  log.length=0;
  context.broadcast("generate");
  assert.deepEqual(log,[[1,"generate"],[2,"generate"],[3,"generate"]]);
  log.length=0;
  checked.clear();
  checked.add(1);
  context.broadcast("train");
  assert.deepEqual(log,[[1,"train"]]);
  assert.equal(jobs[0].offset,10);
  assert.equal(jobs[0].segment,15);
  assert.equal(jobs[1].timeline.length,1);
  assert.equal(jobs[2].paused,true);
}
const {weightGroups,weightRange,heatPixels,weightAt}=runInNewContext(codec+
  ";({weightGroups,weightRange,heatPixels,weightAt})");
const {frequencyRange,activeMask,trainingGroups,nextPhase}=runInNewContext(codec+
  ";({frequencyRange,activeMask,trainingGroups,nextPhase})");
{
  // Two slots per group. Primary appearances exclude a weight from B even
  // when the weight missed the cutoff for A. Ties follow file order.
  const to={steps:1200,hits:new Uint32Array(200),secondaryHits:new Uint32Array(200)};
  to.hits.set([3,5,3]);
  to.secondaryHits.set([0,0,9,1,3,4,3]);
  const mask=trainingGroups(to,null,true);
  assert.deepEqual([...mask.slice(0,7)],[1,1,0,0,2,2,0]);
  const from={steps:200,hits:new Uint32Array(200),secondaryHits:new Uint32Array(200)};
  from.secondaryHits.set([2,0,2],4);
  assert.equal(trainingGroups(to,from,true),null);
  assert.deepEqual(trainingGroups(to,from,false),activeMask(to.hits));
  assert.equal(trainingGroups(from,null,true),null);
  for(const phaseSteps of [1,10,100]){
    const phase=n=>nextPhase({phaseSteps,phaseStart:427,latestStep:427+n});
    assert.deepEqual([0,phaseSteps-1,phaseSteps,phaseSteps*2].map(phase),[1,1,2,1]);
  }
}
{
  const from={steps:178,hits:Uint32Array.of(1,1,1,1,0,0)};
  const to={steps:2103,hits:Uint32Array.of(1,2,3,11,9,20)};
  const range=frequencyRange(to,from,0,6,false);
  assert.equal(range.windows,20);
  assert.equal(range.seen,5);
  assert.equal(range.repeated,4);
  assert.deepEqual([...range.values],[0,1,2,10,9,20]);
  const pixels=new Uint8ClampedArray(24);
  heatPixels(range,pixels);
  assert.deepEqual([...pixels.filter((_,i)=>i%4===0)],[255,154,41,13,41,13]);
  const reverse=frequencyRange(from,to,1,5,true);
  assert.deepEqual([...reverse.order],[2,3,1,0]);
  assert.deepEqual([...reverse.values],[10,9,2,1]);
  assert.deepEqual([...frequencyRange(to,null,0,6,false).values],[...to.hits]);
  const hits=new Uint32Array(29256);
  hits.fill(1,0,292);
  assert.equal(activeMask(hits),null);
  hits.fill(2,500,502);
  const mask=activeMask(hits);
  assert.equal(mask.reduce((a,b)=>a+b),293);
  assert.ok(mask[500] && mask[501] && mask[290] && !mask[291]);
}
{
  // Ignore primary appearances outside the range. Inside, primary wins even
  // when a weight was in the second band more often than in the first.
  const from={steps:150,hits:Uint32Array.of(0,1,0,0,0,0),secondaryHits:Uint32Array.of(0,0,1,1,0,0)};
  const to={steps:1099,hits:Uint32Array.of(2,1,1,0,0,0),secondaryHits:Uint32Array.of(1,2,8,2,6,0)};
  const colors=range=>{
    const pixels=new Uint8ClampedArray(range.values.length*4);
    heatPixels(range,pixels);
    return Array.from({length:range.values.length},(_,i)=>[...pixels.slice(i*4,i*4+4)]);
  };
  const blue=[13,48,116,255],yellow=[255,206,0,255],white=[255,255,255,255];
  const only=frequencyRange(to,from,0,6,false,"secondary");
  assert.deepEqual([...only.values],[0,2,0,0,6,0]);
  assert.deepEqual(colors(only),[white,yellow,white,white,[214,166,0,255],white]);
  const both=frequencyRange(to,from,0,6,false,"both");
  assert.equal(both.seen,2);
  assert.equal(both.secondary,2);
  assert.deepEqual(colors(both),[blue,yellow,blue,white,yellow,white]);
  const sorted=frequencyRange(from,to,1,6,true,"both");
  assert.deepEqual([...sorted.order],[1,3,0,2,4]);
  assert.deepEqual([...sorted.values],[1,6,2,0,0]);
  assert.deepEqual(colors(sorted),[blue,yellow,yellow,white,white]);
  assert.deepEqual(colors(frequencyRange(to,to,0,6,false,"both")),Array(6).fill(white));
}
// Check independent 100-step windows against saved weights, including a
// batch straddling a boundary and a nonzero AdamW decay while frozen.
for(const [engine,Float] of [[module,Float32Array],[module64,Float64Array]]){
  for(const id of [0,1,2,3]){
    const w=new WebAssembly.Instance(engine).exports;
    const put=a=>{const ptr=w.input(a.length);new Uint8Array(w.memory.buffer,ptr,a.length).set(a);};
    put(book.subarray(0,512));
    const n=w.init(id,16,1,4,42,0,false,0,2.5,0.3,2,0.1);
    assert.ok(n);
    const weights=()=>{assert.equal(w.save_weights(),n);return new Float(w.memory.buffer,w.report(),n).slice();};
    const hits=()=>new Uint32Array(w.memory.buffer,w.activity_counts(),n).slice();
    const secondaryHits=()=>new Uint32Array(w.memory.buffer,w.secondary_counts(),n).slice();
    const train=k=>assert.ok(w.train(k,0.001,0));
    const expected=new Uint32Array(n);
    const secondary=new Uint32Array(n);
    let before=weights();
    for(let i=0;i<2;i++){
      train(99);
      assert.deepEqual(hits(),expected);
      assert.deepEqual(secondaryHits(),secondary);
      train(1);
      const after=weights();
      const {ranks}=weightRange(after,before,0,n,false,true);
      ranks.forEach((rank,j)=>{if(rank && rank<=100)expected[j]++;});
      ranks.forEach((rank,j)=>{if(rank>100 && rank<=1000)secondary[j]++;});
      assert.deepEqual(hits(),expected);
      assert.deepEqual(secondaryHits(),secondary);
      before=after;
    }
    const mask=activeMask(expected);
    assert.ok(mask);
    put(mask);
    assert.ok(w.training_mask());
    put(new Uint8Array(n));
    assert.equal(w.training_mask(),0);
    train(104);
    const limited=weights();
    assert.ok(limited.some((v,i)=>v!==before[i]));
    const current=hits();
    const lower=secondaryHits();
    for(let i=0;i<n;i++)if(!mask[i]){
      assert.equal(limited[i],before[i]);
      assert.equal(current[i],expected[i]);
      assert.equal(lower[i],secondary[i]);
    }
    put(new Uint8Array());
    assert.ok(w.training_mask());
    train(1);
    assert.ok(weights().some((v,i)=>!mask[i] && v!==limited[i]));

    // Alternate on optimizer steps, even inside a multi-step worker batch.
    const groups=Uint8Array.from(mask,(v,i)=>v?1:i%10===0?2:0);
    put(groups);
    assert.ok(w.training_mask(1));
    const start=weights();
    train(1);
    const a=weights();
    train(1);
    const b=weights();
    assert.ok(a.some((v,i)=>v!==start[i]));
    assert.ok(b.some((v,i)=>v!==a[i]));
    for(let i=0;i<n;i++){
      if(groups[i]!==1)assert.equal(a[i],start[i]);
      if(groups[i]!==2)assert.equal(b[i],a[i]);
    }
    put(groups);
    assert.ok(w.training_mask(10));
    train(8);
    const first=weights();
    train(8);
    const crossed=weights();
    assert.ok(crossed.some((v,i)=>groups[i]===2 && v!==first[i]));
    for(let i=0;i<n;i++){
      if(groups[i]!==1)assert.equal(first[i],b[i]);
      if(!groups[i])assert.equal(crossed[i],b[i]);
    }
  }
}
console.log("Passed frequency, primary-only, alternating and unrestricted training for all models at both precisions.");
{
  const a=Float64Array.of(10,1,1,-1,10),b=Float64Array.of(11,1-Number.EPSILON,1,-1+Number.EPSILON,11);
  const {values,peak,changed}=weightRange(b,a,1,4);
  assert.equal(peak,Number.EPSILON);
  assert.equal(changed,2);
  assert.deepEqual([...values],[-peak,0,peak]);
  assert.deepEqual([...weightRange(a,b,1,4).values],[peak,0,-peak]);
  assert.deepEqual([...weightRange(a,null,1,4).values],[1,1,-1]);
  assert.equal(weightRange(a,a,0,5).changed,0);
  const image=new Uint8ClampedArray(16);
  heatPixels({values,peak},image);
  assert.deepEqual([...image],[23,101,178,255,244,244,244,255,205,73,14,255,0,0,0,0]);
  heatPixels({values:[0],peak:0},image);
  assert.deepEqual([...image.slice(0,4)],[244,244,244,255]);
  // Sort the selected group by signed change and retain original indices,
  // even when different weights have identical changes or FP64-only differences.
  for(const Float of [Float32Array,Float64Array]){
    const before=Float.of(9,1,1,2,4,0,2,10,9);
    const after=Float.of(0,4,1,0,5,0,0,7,0);
    const sorted=weightRange(after,before,1,8,true);
    assert.deepEqual([...sorted.order],[6,2,5,1,4,3,0]);
    assert.deepEqual([...sorted.values],[-3,-2,-2,0,0,1,3]);
    assert.equal(sorted.negative,3);
    assert.equal(sorted.changed,5);
    for(const [cell,offset] of sorted.order.entries())
      assert.equal(sorted.values[cell],after[1+offset]-before[1+offset]);
    assert.deepEqual([...weightRange(after,null,1,8,true).values],[0,0,0,1,4,5,7]);
    assert.deepEqual([...weightRange(after,before,1,8).values],[3,0,-2,1,0,-2,-3]);
    assert.deepEqual([...weightRange(before,before,1,8,true).order],[0,1,2,3,4,5,6]);
  }
  assert.deepEqual([...weightRange(a,b,1,4,true).order],[2,1,0]);
  // Rank decreases and increases together. Resolve ties by original index,
  // even when a tie straddles the tenth, hundredth or thousandth cell.
  const changes=Float64Array.from({length:1004},(_,i)=>i===0?0:i%2?i:-i);
  const zero=new Float64Array(changes.length);
  const ranked=weightRange(changes,zero,0,changes.length,false,true);
  assert.deepEqual([...ranked.values],[...changes]);
  const pixels=new Uint8ClampedArray(4*changes.length);
  heatPixels(ranked,pixels);
  for(let i=0;i<changes.length;i++){
    const rank=i===0?0:1004-i;
    assert.equal(ranked.ranks[i],rank);
    const color=!i || rank>1000?[255,255,255]:rank<=10?[13,48,116]:rank<=100?[41,116,205]:[154,207,255];
    assert.deepEqual([...pixels.slice(i*4,i*4+4)],[...color,255]);
  }
  const ties=Float64Array.from(changes,v=>Math.sign(v));
  const sortedRanks=weightRange(zero,ties,0,ties.length,true,true);
  assert.equal(sortedRanks.ranks.at(-1),0);
  for(let i=0;i<1003;i++){
    assert.equal(sortedRanks.order[i],i+1);
    assert.equal(sortedRanks.ranks[i],i+1);
    assert.equal(sortedRanks.values[i],-ties[i+1]);
  }
  const groupRanks=weightRange(changes,zero,1,6,true,true);
  assert.deepEqual([...groupRanks.values],[5,-4,3,-2,1]);
  assert.deepEqual([...groupRanks.ranks],[1,2,3,4,5]);
  assert.deepEqual([...weightRange(a,b,1,4,false,true).ranks],[1,0,2]);
  assert.deepEqual([...weightRange(a,a,0,5,false,true).ranks],[0,0,0,0,0]);
  // Fractional column widths, scrolled rows, and empty cells in the last row.
  assert.equal(weightAt(2.49,0,2.5,4,4,402),0);
  assert.equal(weightAt(2.5,403,2.5,4,4,402),401);
  assert.equal(weightAt(5,403,2.5,4,4,402),-1);
  assert.equal(weightAt(10,1,2.5,4,4,402),-1);
}
const snapshots=[];
for(const id of [0,1,2,3]){
  let now=0,nextTick;
  const messages=[];
  const worker={
    onmessage:null,
    postMessage:data=>messages.push(structuredClone(data)),
    performance:{now:()=>now+=100},
    setTimeout:fn=>{nextTick=fn;return 1;}, clearTimeout:()=>{nextTick=null;}
  };
  runInNewContext(workerCode,worker);
  const send=data=>worker.onmessage({data});
  const config={id,width:16,depth:2,bytes:4,seed:42,flags:0,shuffle:true,random:0,randomPadding:false,
    threshold:2.5,memory:0.3,heads:2,decay:0.01,rate:0.003,aux:0,boundCount:0,intervalCount:0,split:false};
  const sample={trainNoise:0.05,cycleNoise:false,live:false};
  const tuning={bytes:8,random:0,threshold:2.2,memory:0.5,decay:0.02,rate:0.0007};
  send({type:"init",config:{...config},module,corpus:book});
  send({type:"train",sample});
  send({type:"pause"});
  now+=60000; // A minute spent paused must stay off the active clock.
  send({type:"pause"}); // A worker that already stopped must ignore a repeated pause.
  assert.equal(messages.filter(m=>m.type==="paused").length,1);
  send({type:"train",sample,tuning});
  send({type:"pause"});
  const batch=id===0?8:1;
  const reports=messages.filter(m=>m.type==="stats");
  assert.deepEqual(reports.map(m=>m.processed),[batch*4,batch*12]);
  assert.equal(reports[1].steps,2*batch);
  assert.ok(reports[0].time>0 && reports[1].time>reports[0].time && reports[1].time<5);
  write(book);
  assert.ok(init(id,16,2,4,42,0,true,0));
  assert.equal(wasm.train(batch,0.003,0.05),1);
  assert.equal(wasm.tune(8,0,2.2,0.5,0.02),1);
  assert.equal(wasm.train(batch,0.0007,0.05),1);
  assert.deepEqual(reports[1].totals,read(5));
  // The Transformer batch has one step, so the new rate first affects
  // predictions in the following batch.
  send({type:"train",sample});
  send({type:"pause"});
  assert.equal(wasm.train(batch,0.0007,0.05),1);
  assert.deepEqual(messages.filter(m=>m.type==="stats").at(-1).totals,read(5));
  send({type:"save"});
  const saved=messages.at(-1);
  assert.equal(saved.type,"weights");
  assert.equal(saved.config.bytes,8);
  assert.equal(saved.config.rate,tuning.rate);
  assert.equal(wasm.save_weights(),saved.weights.length/4);
  assert.deepEqual(saved.weights,new Uint8Array(wasm.memory.buffer,wasm.report(),saved.weights.length));
  snapshots.push(saved);
  // A checkpoint is a read-only copy and never satisfies a user save request.
  send({type:"checkpoint",token:17});
  const checkpoint=messages.at(-1);
  assert.equal(checkpoint.type,"checkpoint");
  assert.equal(checkpoint.token,17);
  assert.equal(checkpoint.steps,3*batch);
  assert.deepEqual(checkpoint.weights,saved.weights);
  // Save an edit without training, then change the rate between running batches.
  send({type:"rate",rate:0.000123});
  send({type:"save"});
  assert.equal(messages.at(-1).config.rate,0.000123);
  assert.deepEqual(messages.at(-1).weights,saved.weights);
  send({type:"train",sample});
  assert.equal(wasm.train(batch,0.000123,0.05),1);
  send({type:"save",snapshot:true});
  const shot=messages.at(-1);
  assert.equal(shot.type,"weights");
  assert.equal(shot.steps,4*batch);
  assert.equal(messages.at(-2).type,"stats");
  assert.equal(messages.at(-2).steps,shot.steps);
  assert.equal(wasm.save_weights(),shot.weights.length/4);
  assert.deepEqual(shot.weights,new Uint8Array(wasm.memory.buffer,wasm.report(),shot.weights.length));
  send({type:"inspect"});
  assert.equal(messages.at(-1).type,"inspect");
  assert.deepEqual(messages.at(-1).weights,shot.weights);
  assert.deepEqual(messages.at(-1).sizes,shot.sizes);
  assert.equal(shot.secondaryHits.length,shot.hits.length);
  assert.deepEqual(messages.at(-1).secondaryHits,shot.secondaryHits);
  send({type:"rate",rate:1e-7});
  send({type:"rate",rate:1e-8});
  send({type:"rate",rate:0.5});
  nextTick();
  assert.equal(wasm.train(batch,1e-7,0.05),1);
  send({type:"pause"});
  send({type:"save"});
  assert.equal(messages.at(-1).config.rate,1e-7);
  assert.equal(wasm.save_weights(),saved.weights.length/4);
  assert.deepEqual(messages.at(-1).weights,new Uint8Array(wasm.memory.buffer,wasm.report(),saved.weights.length));
}
function restoreWorker({config,weights},train){
  let now=0;
  const messages=[];
  const worker={onmessage:null,postMessage:data=>messages.push(structuredClone(data)),
    performance:{now:()=>now+=100},setTimeout:()=>0,clearTimeout:()=>{},TextEncoder,TextDecoder};
  runInNewContext(workerCode,worker);
  const plan=planFromFlags(config.flags,config.randomPadding);
  const send=data=>worker.onmessage({data});
  send({type:"init",config:workerConfig(config,plan),weights,corpus:book,module:config.precision===64?module64:module});
  assert.equal(messages.at(-1).type,"loaded");
  if(train){
    const sample={trainNoise:0,cycleNoise:false,live:false,genNoise:0,prompt:"To be ",length:32,temp:0.15,seed:42,alphabet:true};
    send({type:"train",sample});
    send({type:"pause"});
    const stats=messages.find(m=>m.type==="stats");
    assert.ok(stats.totals.every(Number.isFinite) && stats.totals[0]>0 && stats.totals[2]>0);
    send({type:"generate",sample});
    assert.ok(messages.at(-1).text.length);
  }
  send({type:"inspect"});
  const view=messages.at(-1);
  const groups=weightGroups(config,view.sizes);
  assert.equal(groups[0].start,0);
  assert.equal(groups.at(-1).end,view.weights.length/(config.precision/8));
  assert.equal(new Set(groups.map(g=>g.name)).size,groups.length);
  for(const [i,g] of groups.entries()){
    assert.ok(g.name && g.end>g.start);
    if(i)assert.equal(g.start,groups[i-1].end);
  }
  send({type:"save"});
  assert.deepEqual(messages.at(-1).weights,view.weights);
  return messages.at(-1);
}
const reloadInWorker=record=>restoreWorker(record,false);
// Only 0xff is possible from this training alphabet. A one-bit miss (0xfe)
// decodes to the same replacement character, but must count as incorrect.
for(const precision of [32,64]){
  const data=new Uint8Array(100).fill(255);
  data.set([254,255,254,254,255],95);
  const {training,examples}=splitCorpus(data);
  assert.deepEqual([...alphabetCorpus(training)],[255,255]);
  const records=convertWeights(decodeWeights(encodeWeights(snapshots).buffer),precision);
  for(const {config,weights} of records){
    const messages=[];
    const worker={onmessage:null,postMessage:r=>messages.push(structuredClone(r))};
    runInNewContext(workerCode,worker);
    worker.onmessage({data:{type:"evaluate",config,module:precision===64?module64:module,
      weights,corpus:alphabetCorpus(training),examples}});
    assert.deepEqual(messages,[{correct:2,total:5}]);
    messages.length=0;
    worker.onmessage({data:{type:"evaluate",config,module:precision===64?module64:module,
      weights,corpus:alphabetCorpus(training),examples,testLoops:true}});
    assert.deepEqual(messages,Array.from(examples,(_,i)=>({done:i+1,loops:i+1,before:0,period:i+1})));
  }
}
console.log("Passed held-out file splits and exact next-byte accuracy on raw bytes for all models.");
// Multiple continuations require conditioning on the prompt. Score on
// untouched suffixes and also generate across several four-byte plans.
{
  const {training,examples}=splitCorpus(Buffer.from("one two three! ".repeat(120)));
  const flags=floats|t1Bounds|allBalance|1|16|32|64;
  write(training);
  assert.ok(wasm.init(3,32,2,16,42,flags,true,0,0,0,2,0.01,true));
  const continuation=(prompt,n)=>{
    write(prompt);
    const ptr=wasm.sample(n,0,42,0,0,true);
    return Buffer.from(new Uint8Array(wasm.memory.buffer,ptr,n));
  };
  const correct=()=>examples.filter(e=>continuation(e.prompt,1)[0]===e.target).length;
  const before=correct();
  // Use the documented rate for training a fresh NCM from scratch.
  assert.equal(wasm.train(500,0.002,0.05,false,0,true),1);
  const after=correct();
  assert.ok(after>=60 && after>before, `NCM next-byte matches: ${before} → ${after}`);
  assert.equal(continuation(Buffer.from("one "),11).toString(),"two three! ");
}
// Replacing data cancels an outstanding score. Neither a late snapshot nor a
// queued result from the old text may overwrite the replacement's score.
{
  let now=0;
  const requests=[];
  const job={worker:{postMessage:m=>requests.push(m)}};
  class Validator {
    postMessage(){}
    terminate(){this.stopped=true;}
  }
  const scheduling=html.slice(html.indexOf("function cancelValidation("),html.indexOf("function receive("));
  const {requestValidation,evaluateCheckpoint,clearLoopTest}=runInNewContext(scheduling+";({requestValidation,evaluateCheckpoint,clearLoopTest})",{
    validationToken:0,validationExamples:[{}],validationCorpus:book,url:"",Worker:Validator,
    performance:{now:()=>now},renderValidation:()=>{},renderLoopTest:()=>{},engines:{}
  });
  const deliver=request=>evaluateCheckpoint(job,{...request,steps:12,config:{precision:32},weights:new Uint8Array(4)});
  requestValidation(job);
  deliver(requests[0]);
  const previous=job.validator;
  requestValidation(job,true);
  assert.ok(previous.stopped);
  deliver(requests[0]);
  assert.equal(job.validator,null);
  deliver(requests[1]);
  job.validator.onmessage({data:{correct:2,total:5}});
  previous.onmessage({data:{correct:5,total:5}});
  assert.equal(job.validation.correct,2);
  now=29999;requestValidation(job);
  assert.equal(requests.length,2);
  now=30000;requestValidation(job);
  assert.equal(requests.length,3);
  const test=job.loopTest={token:10};
  deliver(test);
  const separate=test.worker;
  deliver(requests[2]);
  assert.notEqual(job.validator,separate);
  clearLoopTest(job);
  assert.ok(separate.stopped);
  separate.onmessage({data:{done:1,loops:1,before:0,period:1}});
  assert.equal(test.result,undefined);
  assert.equal(job.validation.correct,2);
}
// The minimum must survive saving, loading and training in both engines.
for(const precision of [32,64]){
  const records=convertWeights(decodeWeights(encodeWeights(snapshots).buffer),precision);
  for(const record of records)record.config.rate=1e-7;
  for(const record of decodeWeights(encodeWeights(records).buffer)){
    const trained=restoreWorker(record,true);
    assert.equal(trained.config.rate,1e-7);
    assert.notDeepEqual(trained.weights,record.weights);
  }
  records[0].config.rate=1e-8;
  assert.throws(()=>decodeWeights(encodeWeights(records).buffer),/Invalid or damaged/);
}
// Round-trip the original snapshot before applying the startup rates.
{
  const file=binary("startupWeights");
  const loaded=decodeWeights(Uint8Array.from(file).buffer);
  assert.deepEqual(Array.from(loaded,({config:c})=>[c.id,c.precision,defaultLearningRate(c.id)]),
    [[1,64,0.000003],[2,64,0.000001],[3,64,0.000002]]);
  assert.deepEqual(Buffer.from(encodeWeights(loaded.map(reloadInWorker))),file);
  const narrow=convertWeights(loaded,32);
  assert.deepEqual(encodeWeights(narrow.map(reloadInWorker)),encodeWeights(narrow));
  assert.notDeepEqual(Buffer.from(encodeWeights(convertWeights(narrow,64))),file);
  // 2D RoPE is metadata only. Both engines can open the same learned parameters.
  for(const records of [loaded,narrow]){
    const looped=records.find(r=>r.config.id===2);
    const variant={...looped,config:{...looped.config,rope2d:true}};
    const [restored]=decodeWeights(encodeWeights([variant]).buffer);
    assert.equal(restored.config.rope2d,true);
    assert.deepEqual(Buffer.from(reloadInWorker(restored).weights),Buffer.from(looped.weights));
    const trained=restoreWorker(restored,true);
    assert.equal(trained.config.rope2d,true);
    assert.notDeepEqual(Buffer.from(trained.weights),Buffer.from(looped.weights));
    for(const invalid of [{id:1},{width:16,heads:8},{rope2d:"false"}]){
      const bad={...variant,config:{...variant.config,...invalid}};
      assert.throws(()=>decodeWeights(encodeWeights([bad]).buffer),/Invalid or damaged/);
    }
  }
}
// One possible excerpt. Per-chunk orders must advance inside a batch and
// survive worker boundaries. Fixed-order and non-float controls stay intact.
for(const engine of [module,module64]){
  const w=new WebAssembly.Instance(engine).exports;
  const run=(batches,extra,bit,shuffle=true,flags=floats|255)=>{
    const text=Buffer.from("abcd");
    const ptr=w.input(text.length);
    new Uint8Array(w.memory.buffer,ptr,text.length).set(text);
    assert.ok(w.init(2,16,2,4,42,flags,shuffle,0,0,0,2,0.01,true,true));
    for(const n of batches)assert.ok(w.train(n,0.003,0,false,0,false,extra,bit));
    const size=w.save_weights()*(engine===module?4:8);
    return Buffer.from(new Uint8Array(w.memory.buffer,w.report(),size));
  };
  // Startup training must match the model's seeded generation order.
  const defaults=["extraOrder","bitOrder"].map(id=>{
    const options=html.split('<select id="'+id+'"')[1].split('</select>')[0];
    return Number(options.match(/<option value="(-?\d+)" selected>/)[1]);
  });
  assert.deepEqual(defaults,[1,1]);
  assert.deepEqual(run([12],...defaults),run([12]));
  const changed=run([12],-1,-1);
  assert.deepEqual(run([3,5,4],-1,-1),changed);
  assert.notDeepEqual(run([12],1,1),changed);
  assert.deepEqual(run([3],-1,-1,false),run([3],1,1,false));
  assert.deepEqual(run([3],-1,-1,true,255),run([3],1,1,true,255));
  assert.deepEqual(run([12],4,2),run([3,5,4],4,2));
  assert.notDeepEqual(run([12],4,2),run([12],4,-2));
  assert.notDeepEqual(run([12],4,2),run([12],-2,2));
  assert.deepEqual(run([3],-2,-2),run([3],1,1,false));
}
// Learn a byte cycle with shuffled slots and partial first bytes. Generate
// past the eight-byte attention window to exercise sliding 2D coordinates.
for(const engine of [module,module64]){
  const w=new WebAssembly.Instance(engine).exports;
  const put=text=>{
    const ptr=w.input(text.length);
    new Uint8Array(w.memory.buffer,ptr,text.length).set(Buffer.from(text));
  };
  const flags=floats|t1Bounds|allBalance|1|16|32|64;
  put("abc".repeat(128));
  assert.equal(w.init(2,16,2,8,42,flags,true,0,0,0,8,0.01,true,true),0);
  put("abc".repeat(128));
  assert.ok(w.init(2,16,2,8,42,flags,true,0,0,0,2,0.01,true,true));
  assert.equal(w.train(300,0.003,0,false,0,true),1);
  put("abc");
  const ptr=w.sample(18,0,42,0,0,true);
  assert.equal(Buffer.from(w.memory.buffer,ptr,18).toString(),"abc".repeat(6));
}
// Exercise the real workers in both directions, including FP64-only low bits.
{
  const original=decodeWeights(encodeWeights(snapshots).buffer);
  const wide=convertWeights(original,64);
  for(const [i,record] of wide.entries()){
    assert.equal(record.config.precision,64);
    assert.deepEqual(new Float64Array(record.weights.buffer),Float64Array.from(new Float32Array(original[i].weights.buffer)));
  }
  const trained=wide.map(record=>restoreWorker(record,true));
  const file=encodeWeights(trained);
  const loaded=decodeWeights(file.buffer);
  const narrow=convertWeights(loaded,32);
  for(const [i,record] of loaded.entries()){
    assert.equal(record.config.precision,64);
    const values=new Float64Array(record.weights.buffer);
    assert.ok(values.some(x=>x!==Math.fround(x)));
    assert.deepEqual(new Float32Array(narrow[i].weights.buffer),Float32Array.from(values));
    assert.notDeepEqual(Buffer.from(restoreWorker(narrow[i],true).weights),Buffer.from(narrow[i].weights));
  }
  assert.deepEqual(Buffer.from(encodeWeights(loaded.map(reloadInWorker))),Buffer.from(file));
  assert.throws(()=>convertWeights(loaded,16),/precision/);
  assert.throws(()=>encodeWeights([loaded[0],narrow[1]]),/same precision/);
  const values=new Float64Array(loaded[0].weights.buffer);
  values[0]=Number.MAX_VALUE;
  assert.throws(()=>convertWeights(loaded,32),/32-bit range/);
  values[0]=NaN;
  assert.throws(()=>convertWeights(loaded,64),/invalid weights/);
  assert.throws(()=>encodeWeights(loaded),/invalid weights/);
}
console.log("Passed FP32 ↔ FP64 conversion, resumed training and lossless FP64 snapshots for all models.");
// Round-trip all four workers in one file. Failures must leave every weight intact.
{
  const file=encodeWeights(snapshots);
  const loaded=decodeWeights(file.buffer);
  assert.equal(loaded.length,4);
  assert.throws(()=>decodeWeights(file.slice(0,-1).buffer));
  const corrupt=file.slice();
  corrupt[corrupt.length-1]^=1;
  assert.throws(()=>decodeWeights(corrupt.buffer));
  assert.throws(()=>decodeWeights(encodeWeights([snapshots[0],snapshots[0]]).buffer));
  assert.throws(()=>decodeWeights(encodeWeights([{...snapshots[0],config:{...snapshots[0].config,width:99}}]).buffer));
  for(const {config,weights} of loaded){
    assert.deepEqual(reloadInWorker({config,weights}).weights,snapshots[config.id].weights);
    write(book);
    const count=init(config.id,16,2,8,42,0,true,0);
    const before=()=>{assert.equal(wasm.save_weights(),count);return read(count)};
    const initial=before();
    write(weights.slice(4));
    assert.equal(wasm.load_weights(),0);
    const invalid=weights.slice();
    new DataView(invalid.buffer).setFloat32(invalid.length-4,NaN,true);
    write(invalid);
    assert.equal(wasm.load_weights(),0);
    assert.deepEqual(before(),initial);
  }
}
for(const arch of [0,1,2,3]){
  for(const flags of [0,allBits,floats|allSplit]){
    const fresh=()=>{write(book);return init(arch,16,2,4,42,flags,true,0.1)};
    const count=fresh();
    assert.ok(count>0);
    assert.ok(wasm.train(24,0.003,0.05));
    assert.equal(wasm.save_weights(),count);
    const saved=new Uint8Array(wasm.memory.buffer,wasm.report(),count*4).slice();
    const generate=()=>{
      write(Buffer.from("I was "));
      const ptr=wasm.sample(32,0.8,43,0);
      return new Uint8Array(wasm.memory.buffer,ptr,32).slice();
    };
    const generated=generate();
    fresh();
    write(saved);
    assert.equal(wasm.load_weights(),1);
    assert.deepEqual(generate(),generated);
    assert.ok(wasm.train(1,0.003,0));
    assert.equal(wasm.save_weights(),count);
    assert.notDeepEqual(new Uint8Array(wasm.memory.buffer,wasm.report(),count*4),saved);
  }
}
console.log("Passed weight files, invalid input, identical samples and resumed training for all models.");
// Live feedback controls reach the worker independently of temperature and noise.
for (const id of [0,1,2,3]) {
  const flags=floats|0x81; // T1 and Retry
  const config={id,width:16,depth:2,bytes:4,seed:42,flags,shuffle:true,random:1,
    threshold:2.5,memory:0.3,heads:2,decay:0.01,rate:0.003,aux:1,boundCount:0,intervalCount:0,split:false};
  const sample={trainNoise:0,cycleNoise:false,live:false,genNoise:0,prompt:"A",length:32,temp:0.8,seed:42};
  const messages=[];
  let now=0;
  const worker={TextEncoder,TextDecoder,postMessage:data=>messages.push(structuredClone(data)),performance:{now:()=>now+=100},
    setTimeout:()=>0,clearTimeout:()=>{},onmessage:null};
  runInNewContext(workerCode,worker);
  const send=data=>worker.onmessage({data});
  send({type:"init",config,module,corpus:book});
  write(book);
  assert.ok(init(id,16,2,4,42,flags,true,1));
  for (const [trainFeedback,predictedCounts,extraOrder,bitOrder] of [[1,false,4,2],[2,false,1,1],[0,false,-2,-2],[0,true,-1,-1]]) {
    send({type:"train",sample:{...sample,trainFeedback,predictedCounts,extraOrder,bitOrder}});
    send({type:"pause"});
    const batch=id===0?8:1;
    assert.equal(wasm.train(batch,config.rate,0,false,trainFeedback,predictedCounts,extraOrder,bitOrder),1);
    const totals=messages.filter(m=>m.type==="stats").at(-1).totals;
    assert.deepEqual(totals,read(9));
    assert.equal(totals[3],3*8*4*batch); // each forced retry counted once
    for (const alphabet of [false,true]) for (const genFeedback of [1,2,0]) {
      send({type:"generate",sample:{...sample,genFeedback,alphabet}});
      write(Buffer.from(sample.prompt));
      const ptr=wasm.sample(sample.length,sample.temp,sample.seed,0,genFeedback,alphabet);
      assert.equal(messages.at(-1).text,new TextDecoder().decode(new Uint8Array(wasm.memory.buffer,ptr,sample.length)));
    }
  }
  // Clearing the last file keeps the weights and falls back to sampling bits.
  send({type:"save"});
  const before=messages.at(-1).weights;
  send({type:"generate",sample:{...sample,alphabet:false}});
  const direct=messages.at(-1).text;
  send({type:"corpus",version:1,corpus:null});
  assert.throws(()=>send({type:"train",sample}),/Choose training data/);
  send({type:"generate",sample:{...sample,alphabet:true}});
  assert.equal(messages.at(-1).text,direct);
  send({type:"generate",sample:{...sample,alphabet:true,ranked:true}});
  const rows=messages.at(-1).variants;
  assert.equal(rows.length,3);
  assert.equal(new Set(rows.map(r=>r.first)).size,3);
  send({type:"generate",sample:{...sample,alphabet:false,ranked:true,temp:0,seed:123}});
  assert.deepEqual(messages.at(-1).variants,rows);
  send({type:"corpus",version:2,corpus:Buffer.from("AAAA")});
  send({type:"generate",sample:{...sample,alphabet:true}});
  assert.equal(messages.at(-1).text,"A".repeat(sample.length));
  assert.deepEqual(messages.at(-1).loop,{before:0,period:1});
  send({type:"generate",sample:{...sample,alphabet:true,ranked:true}});
  assert.deepEqual(messages.at(-1).variants,[{first:65,text:"A".repeat(sample.length),loop:{before:0,period:1}}]);
  send({type:"save"});
  assert.deepEqual(messages.at(-1).weights,before);
  send({type:"train",sample});
  send({type:"pause"});
  assert.equal(messages.filter(m=>m.type==="stats").at(-1).version,2);
}
console.log("Embedded WASM passed layouts, training, pause and resume, corpus changes, retries and generation for all four models.");

// Run the page's actual arithmetic on uneven reporting intervals.
const core=html.slice(html.indexOf("// Add raw counts"),html.indexOf("const tabs="));
const {reportMetrics,addReport,leaders}=runInNewContext(core+"\n({reportMetrics,addReport,leaders})");
// A partial byte contributes 1–7 bit targets but no count or bound targets.
// All architectures must draw the same lengths, even with separate retry RNGs.
let expectedLengths;
for(const arch of [0,1,2,3]){
  const lengths=[];
  write(book);
  assert.ok(wasm.init(arch,8,1,16,42,floats|16,true,0,2.5,0.3,2,0.01,true));
  for(let n=0;n<40;n++){
    assert.ok(wasm.train(1,0.003,0,false,0,false));
    const totals=read(16);
    const keep=totals[0]-15*8;
    assert.ok(keep>=1 && keep<=7);
    lengths.push(keep);
    assert.equal(totals.at(-1),15);
    const result=reportMetrics(totals,planFromFlags(floats|16,true));
    assert.equal(result.bytes,15);
    assert.equal(result.scores["Min ones MAE"],totals[5]/15);
    assert.equal(result.scores["Direct loss"],totals[2]/(120+keep));
  }
  assert.equal(new Set(lengths).size,7);
  expectedLengths??=lengths;
  assert.deepEqual(lengths,expectedLengths);
}
console.log("Random padding kept the same 1–7 low bits per chunk across all models.");
// Group related rows without changing the order of the WASM report.
for(const mode of ["bits","split"]){
  const fields={predictionMode:{value:mode},branch0:{value:"Bits 0–3"},branch1:{value:"Bits 0–1"},branch2:{value:"Bits 4–5"}};
  const enabled=["opt4","opt5","opt6","opt19"];
  const layout=runInNewContext(layoutCode+"predictionPlan()",{$:id=>fields[id]??{checked:enabled.includes(id),selectedIndex:0}});
  const groups=mode==="split"?["Count 0–3","Count 0–1","Count 4–5"]:[];
  assert.deepEqual([...layout.hints],["Min ones","Max ones","Balance","Ones",...groups]);
  assert.deepEqual([...layout.metricHints],["Ones","Min ones","Max ones","Balance",...groups]);
  assert.deepEqual([...layout.intervals],["Ones"]);
}
// The position table uses the same IDs and example targets as training.
const {positionRows,positionExampleBytes}=runInNewContext(
  html.slice(html.indexOf("function positionExample("),html.indexOf("let exampleSeed="))+"({positionRows,positionExampleBytes})"
);
function checkExamples(layout){
  const bytes=positionExampleBytes(wasm,layout,65);
  assert.notEqual(bytes[0],65);
  assert.equal(new Set(bytes).size,bytes.length);
  const seen=new Map();
  for(const byte of bytes){
    const rows=positionRows(wasm,layout,true,42,byte);
    for(const {name,raw} of rows){
      if(name==="Retry"){assert.equal(raw,"—");continue;}
      if(!seen.has(name))seen.set(name,new Set());
      seen.get(name).add(+raw);
      if(name.startsWith("Bit "))assert.equal(+raw,(byte>>Number(name.slice(4)))&1);
    }
  }
  for(const [name,values] of seen){
    const group=name.match(/^Count (\d)–(\d)$/);
    const scale=group?group[2]-group[1]+1:name.startsWith("Bit ")?1:name.includes("T")?4:8;
    assert.deepEqual([...values].sort((a,b)=>a-b),Array.from({length:scale+1},(_,i)=>i/scale),name);
  }
  return bytes;
}
for(const floatsEnabled of [true,false]){
  const enabled=["opt17","opt18","opt4","opt5","opt20","opt21"];
  if(floatsEnabled)enabled.push("floatStream");
  const layout=runInNewContext(layoutCode+"predictionPlan()",{$:id=>({checked:enabled.includes(id)})});
  checkExamples(layout);
  assert.equal(checkExamples({...layout,flags:layout.flags&floats,hints:[]}).length,2);
  const numeric=positionRows(wasm,layout,false,42);
  assert.deepEqual(Array.from(numeric,r=>r.position),Array.from({length:14},(_,i)=>i));
  assert.deepEqual(Array.from(numeric.slice(0,6),r=>[r.raw,r.resolved]),[
    ["0.500","4 transitions"],["0.500","4 transitions"],
    ["0.250","2 ones"],["0.250","2 ones"],
    ["0.500","0 (equal)"],["0.500","0 (equal)"]
  ]);
  assert.equal(numeric[0].formula,"4 ÷ 8");
  for(const [byte,changes] of [[0,0],[0x0f,2],[0x80,2],[0x55,8],[0xaa,8]]){
    const rows=positionRows(wasm,layout,true,42,byte);
    for(const row of rows.filter(r=>r.name.endsWith("T1"))){
      assert.equal(row.resolved,changes+" transitions");
      assert.equal(+row.raw,changes/8);
    }
  }
  assert.equal(numeric[6].type,"Bool");
  assert.equal(numeric[6].raw,"1");
  assert.equal(numeric[7].raw,"0");
  const shuffled=positionRows(wasm,layout,true,42);
  assert.ok(shuffled.slice(0,6).every(r=>r.type==="Float" && r.position<6));
  assert.ok(shuffled.slice(6).every(r=>r.type==="Bool" && r.position>=6));
  if(floatsEnabled){
    assert.deepEqual(Array.from(shuffled,r=>r.position),[3,0,1,5,4,2,7,8,10,11,9,13,6,12]);
    for(const row of shuffled)assert.deepEqual(row,numeric[row.position]);
    const bitsOnly=positionRows(wasm,{...layout,flags:floats,hints:[]},true,42);
    assert.deepEqual(shuffled.slice(6).map(r=>r.name),bitsOnly.map(r=>r.name));
  }else{
    wasm.positions(layout.flags,true,42,65);
    assert.deepEqual(Array.from(shuffled,r=>r.position),read(14));
    assert.deepEqual(shuffled.map(r=>r.name),numeric.map(r=>r.name));
  }
}
{
  const fields={predictionMode:{value:"split"},branch0:{value:"Bits 0–3"},branch1:{value:"Bits 0–1"},branch2:{value:"Bits 4–5"}};
  const layout=runInNewContext(layoutCode+"predictionPlan()",{$:id=>fields[id]??{checked:["floatStream","opt7"].includes(id),selectedIndex:0}});
  checkExamples(layout);
  const rows=positionRows(wasm,layout,true,42);
  assert.equal(rows.find(r=>r.name==="Count 0–3").formula,"1 ÷ 4");
  assert.equal(rows.find(r=>r.name==="Count 0–1").formula,"1 ÷ 2");
  assert.equal(rows.at(-1).name,"Retry");
  assert.equal(rows.at(-1).raw,"—");

  // Seeds 42 and 551 give the same split order. A click must still change it.
  const button=()=>({setAttribute(k,v){this[k]=String(v)},getAttribute(k){return this[k]}});
  const ui={positionDefault:button(),positionShuffle:button(),seed0:{value:"42"},
    positionSeed:{replaceChildren(){},add(){}},seedChoice:{},total:{},layout:{},positionHelp:{},exampleByte:{},exampleRange:{},shuffle:{checked:true}};
  const context={positionRows,positionExampleBytes,preview:wasm,predictionPlan:()=>layout,selected:()=>[0],
    $:id=>ui[id],Option:class {},Math:{floor:Math.floor,random:()=>551/2**32}};
  runInNewContext(html.slice(html.indexOf("let exampleSeed="),html.indexOf("function refresh(")),context);
  const orderIds=()=>Array.from(ui.layout.innerHTML.matchAll(/<td>(\d+)<\/td><th/g),m=>Number(m[1]));
  const click=button=>{button.onclick();return orderIds()};
  const numeric=click(ui.positionDefault);
  const first=click(ui.positionShuffle);
  assert.match(ui.positionHelp.textContent,/Training order controls/);
  const firstByte=ui.exampleByte.textContent;
  const next=click(ui.positionShuffle);
  assert.notEqual(ui.exampleByte.textContent,firstByte);
  const second=ui.layout.innerHTML;
  assert.notDeepEqual(first,numeric);
  assert.notDeepEqual(next,first);
  context.renderPositions();
  assert.equal(ui.layout.innerHTML,second);
  assert.deepEqual(click(ui.positionDefault),numeric);
  assert.equal(ui.exampleByte.textContent,"A (01000001)");
  assert.notDeepEqual(click(ui.positionShuffle),next);
  ui.positionSeed.value="42";
  ui.positionSeed.onchange();
  assert.deepEqual(orderIds(),first);
  assert.equal(ui.seed0.value,"42");
}
console.log("Passed position examples, seeded execution, encoding order and split counts with Retry.");

const plan=planFromFlags(16,false);
const short=[8,4,2,0,0,0.125,1,1,4/64,0,0,0,1,1,0];
const long=[24,24,1,0,0,0.25,0,0,0,1,2,4/64,2,0,1];
const combined=reportMetrics([short,long].reduce(addReport,[]),plan);
assert.equal(combined.scores["Bit accuracy"],28/32);
assert.equal(combined.scores["Min ones count MAE"],0.75);
assert.equal(combined.scores["Min ones rounded accuracy"],0.5);
assert.equal(combined.scores["Min ones rounded low rate"],0.25);
assert.equal(combined.scores["Min ones rounded high rate"],0.25);
assert.equal(combined.scores["Min ones penalty"],2/64);
assert.equal(combined.scores["Min ones undershoot rate"],0.25);
assert.equal(combined.scores["Min ones overshoot penalty"],1/64);
assert.equal(combined.bounds["Min ones"].exact,0.5);
assert.equal(combined.bounds["Min ones"].sides[1].miss,2);
assert.equal(reportMetrics(short,plan).bounds["Min ones"].sides[1].miss,null);
assert.deepEqual([...leaders([1,2,2],"up")],[1,2]);
assert.deepEqual([...leaders([1,0,2],"down")],[1]);
assert.deepEqual([...leaders([1],"up")],[]);
assert.deepEqual([...leaders([1,undefined],"down")],[]);

for(const arch of [0,1,2,3]){
  for(const flags of [2,16,32,127,floats|0x1bf,minT1,maxT1,255|t1Bounds,floats|255|t1Bounds,0xffff|t1Bounds,floats|0xffff|t1Bounds,
    balance,minBalance,maxBalance,minBalance|maxBalance,allBalance,allBits,allSplit,floats|allBits,floats|allSplit]){
    const split=!!(flags&256);
    const bounds=["Min T1","Max T1","Min ones","Max ones"].filter((_,i)=>flags&[minT1,maxT1,16,32][i]);
    const hints=["T1","T2","T3","T4"].filter((_,i)=>flags&(1<<i));
    hints.push(...bounds);
    if(flags&balance)hints.push("Balance");
    if(flags&minBalance){hints.push("Min balance");bounds.push("Min balance");}
    if(flags&maxBalance){hints.push("Max balance");bounds.push("Max balance");}
    if(split)hints.push("all","half","left","right");
    else if(flags&64)hints.push("Ones");
    write(book);
    assert.ok(init(arch,16,2,4,42,flags,true,0.1));
    assert.equal(wasm.train(5,0.003,0.05),1);
    const {intervals}=planFromFlags(flags,false);
    const row=read(5+4*hints.length+Number(split)+6*bounds.length+2*intervals.length);
    const result=reportMetrics(row,{split,hints,bounds,intervals});
    assert.equal(result.bytes,20);
    for(const name of intervals){
      const width=result.scores[name+" interval width"], coverage=result.scores[name+" interval coverage"];
      assert.ok(width>0 && width<=8);
      assert.ok(coverage>=0 && coverage<=1 && Number.isInteger(coverage*20));
    }
    for(const name of hints){
      const scale=name==="half"?4:["left","right"].includes(name)?2:8;
      assert.equal(result.scores[name+" count MAE"],scale*result.scores[name+" MAE"]);
      const shares=["accuracy","low rate","high rate"].map(m=>result.scores[name+" rounded "+m]);
      assert.ok(shares.every(v=>v>=0 && v<=1));
      assert.ok(Math.abs(shares.reduce((a,b)=>a+b)-1)<1e-6);
    }
    for(const name of bounds){
      const {sides,total,exact}=result.bounds[name];
      assert.ok(total>0 && exact>=0 && exact<=1);
      const mae=sides.reduce((sum,s)=>sum+s.rate*(s.miss??0)/8,0);
      assert.ok(Math.abs(mae-result.scores[name+" MAE"])<1e-6);
    }
    write(Buffer.from("I was "));
    assert.ok(wasm.sample(4,0.8,42,0.05));
  }
}
console.log("Passed KPI aggregation, ranking, rounded counts and directional penalty reports.");

// History keeps the run while the short-term KPI buffer rolls over.
const {recordHistory,historySeries,historyPointAt,historyWindows,historyChange}=runInNewContext(core+
  '\n({recordHistory,historySeries,historyPointAt,historyWindows,historyChange})');
const timeline=[];
for(let i=1;i<=20000;i++){
  recordHistory(timeline,{time:i/2,version:i<=10000?0:1,totals:i%2?short:long});
}
assert.ok(timeline.length<4000);
assert.ok(timeline.every((p,i)=>!i || p.time>timeline[i-1].time));
for(const version of [0,1]){
  const records=timeline.filter(p=>p.version===version);
  assert.equal(records.reduce((n,r)=>n+r.size,0),10000);
  assert.equal(records.at(-1).time,5000*(version+1));
  assert.equal(records.at(-1).size,1);
  const aggregated=records.reduce((a,r)=>addReport(a,r.totals),[]);
  assert.equal(aggregated[0],160000);
  assert.equal(reportMetrics(aggregated,plan).scores['Bit accuracy'],28/32);
}
// Two partial chunks can have the same number of full bytes but different bit counts.
const paddedHistory=[{time:1,totals:[25,20,1,0,0,0,0,0,0,3]},{time:2,totals:[31,15,2,0,0,3,12,0,3,3]}];
const paddedPlan=planFromFlags(1,true);
assert.equal(historySeries(paddedHistory,paddedPlan,"T1 MAE",0,10).at(-1).value,0.5);
assert.equal(historySeries(paddedHistory,paddedPlan,"Bit accuracy",0,10).at(-1).value,35/56);
{
  // Two bounds without the base prediction. Padding bits must not affect the weights.
  const pair=planFromFlags(minBalance|maxBalance,true);
  assert.deepEqual([...pair.intervals],["Balance"]);
  assert.deepEqual([...planFromFlags(minT1|32|balance,false).intervals],[]);
  const totals=(bits,width,hits,bytes)=>[bits,...Array(24).fill(0),width,hits,bytes];
  const points=[{time:1,totals:totals(15,1,1,1)},{time:2,totals:totals(25,6,1,3)}];
  const result=reportMetrics(points.map(p=>p.totals).reduce(addReport,[]),pair);
  for(const [metric,expected] of [["Balance interval width",1.75],["Balance interval coverage",0.5]]){
    assert.equal(result.scores[metric],expected);
    assert.equal(historySeries(points,pair,metric,0,10).at(-1).value,expected);
  }
  assert.equal(historyChange("Balance interval width",2,1).label,"Better");
  assert.equal(historyChange("Balance interval coverage",0.5,0.75).text,"+25.00 pp");
}
const full=historySeries(timeline,plan,"Bit accuracy",0,20000);
assert.equal(full.at(-1).value,28/32);
const recent=historySeries(timeline,plan,"Min ones penalty",9940,1);
assert.equal(recent.length,121);
assert.ok(recent.every(p=>p.value===2/64));
// Do not smooth across a period when only other models trained.
const gap=[];
recordHistory(gap,{time:1,version:0,segment:0,totals:long});
recordHistory(gap,{time:11,version:0,segment:10,totals:short});
const resumed=historySeries(gap,plan,"Bit accuracy",0,60);
assert.equal(resumed[1].value,0.5);
assert.equal(resumed[1].segment,10);
assert.equal(historyPointAt(resumed,5),null);
assert.equal(historyPointAt(resumed,11),resumed[1]);
const change=[];
for(let i=1;i<=10;i++)recordHistory(change,{time:i,version:i>5?1:0,totals:i>5?short:long});
assert.equal(historySeries(change,plan,"Bit accuracy",0,60)[5].value,0.5);
assert.deepEqual([...historyWindows(change,plan,"Bit accuracy",0,10,1)],[null,0.5,0.5]);
assert.equal(historyChange("Direct loss",.4,.3).label,"Better");
assert.equal(historyChange("Bit accuracy",.8,.7).label,"Worse");
assert.equal(historyChange("Bit accuracy",.8,.7).text,"−10.00 pp");
assert.equal(historyChange("Model retries",2,3).label,"");
assert.equal(historyChange("Bit accuracy",null,.7),null);
console.log("Passed long-run history, weighted smoothing, training text changes and improvement directions.");

// Moving the caret or selecting text must preserve the entire prompt in both modes.
{
  const code=html.slice(html.indexOf("function sampling("),html.indexOf("function cancelValidation("));
  const promptInput={value:"hello worl 👋  "};
  const ranked={checked:true};
  const sampling=runInNewContext(code+";sampling",{
    promptInput,sampleOffset:0,$:id=>id==="ranked"?ranked:{checked:false,value:"0"}
  });
  for(const enabled of [true,false]){
    ranked.checked=enabled;
    for(const [start,end] of [[0,0],[8,8],[4,9]]){
      promptInput.selectionStart=start;
      promptInput.selectionEnd=end;
      assert.equal(sampling({seed:42}).prompt,promptInput.value);
    }
  }
}

// Live and manual samples share the same rendering path.
const shown=(text,showSpaces=false)=>sampleParts(text,showSpaces).map(part=>part.symbol??part).join("");
assert.equal(shown("To be ",true),"To·be·");
assert.equal(shown("  To\tbe  ",true),"··To⇥be··");
assert.equal(shown("👩‍💻 \u00a0\u200b",true),"👩‍💻·␣␣");
for(const prompt of [""," ","To be ","  To\tbe  ","👩‍💻 e\u0301\u00a0\u200b\r\n"]){
  assert.equal(sampleParts(prompt,true).map(part=>part.raw??part).join(""),prompt);
}
const spaced="  To be  or not "+" ".repeat(28);
assert.deepEqual([...sampleParts(spaced)],[spaced]);
assert.equal(shown("a \t b"),"a ⇥ b");
assert.equal(shown("a\tb\r\nc\nd\re"),"a⇥b↵c↵d↵e");
assert.equal(shown("\n\n\r\n"),"↵↵↵");
for(const ending of ["\n","\r","\r\n","\u0085","\u2028","\u2029"]){
  const parts=sampleParts(ending);
  assert.equal(parts.length,1);
  assert.equal(parts[0].newline,true);
  assert.equal(parts[0].symbol,"↵");
}
assert.equal(shown("É好👩‍💻❤️e\u0301<em>"),"É好👩‍💻❤️e\u0301<em>");
assert.equal(shown(""),"");
for(const ch of ["\0","\x7f","\x85","\u00a0","\u200b","\u202e","\u2800","\ufeff","\ufffd"]){
  const [part]=sampleParts(ch);
  assert.ok(part.symbol);
  assert.ok(part.title.includes("U+"+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,"0")));
}
console.log("Passed generated whitespace, control characters, UTF-8 markers and visible Unicode.");
