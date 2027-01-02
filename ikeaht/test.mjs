import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {permute,fnv,IkeaHT,parseKey,split,combine,populate,restoreExample,inspect,workload,jobs,hashRows,lookupRows} =
  Function(code+'\nreturn {permute,fnv,IkeaHT,parseKey,split,combine,populate,restoreExample,inspect,workload,jobs,hashRows,lookupRows}')();
const bytes = Buffer.from(html.match(/id="engine">([^<]+)/)[1], 'base64');
const {instance} = await WebAssembly.instantiate(bytes);
const w = instance.exports;

test('seed 42 matches upstream C++ Permutation (76fd6225)', () => {
  for (const [k,c] of [
    [0,0],[1,0x00ae6e4a],[42,0x0092bbb3],[123456,0x007612f9],
    [0x3199fea5,0x31435459],[0xff000000,0xff34f99d],
    [0xffffffff,0xff14a5ca],[0x80000000,0x80b22eab]
  ]) {
    assert.equal(permute(k),c);
    assert.equal(w.permute(k)>>>0,c);
    assert.equal(w.recover(c)>>>0,k);
  }
  assert.deepEqual(split(0x31435459),[12,5173,1113]);
});

test('both hash implementations agree and all three fields reconstruct the key', () => {
  assert.equal(fnv(0),0x4b95f515);
  for (let i=0; i<100000; i++) {
    const k=Math.imul(i,0x9e3779b9)>>>0, c=permute(k);
    assert.equal(c,w.permute(k)>>>0);
    assert.equal(w.recover(combine(...split(c)))>>>0,k);
    assert.equal(fnv(k),w.fnv(k)>>>0);
  }
});

test('input accepts decimal and hex within u32',()=>{
  assert.equal(parseKey(' 0xffFFffff '),4294967295);
  assert.equal(parseKey('4294967295'),4294967295);
  assert.equal(parseKey('0'),0);
  for (const s of ['0x','-1','1.2','','0x100000000','4294967296','3e1']) assert.equal(parseKey(s),null);
});

test('live table examples include a false candidate and an overflow lookup',()=>{
  const data=populate(w), {examples}=data;
  const [hit,miss,collision,overflow]=examples.map(k=>inspect(w,k));
  assert.equal(hit.lane,14);
  assert.equal(hit.value,73);
  assert.equal(miss.value,-1);
  assert.equal(miss.checkedBack,false);
  assert.equal(collision.lanes[5].candidate,true);
  assert.equal(collision.lanes[5].match,false);
  assert.equal(collision.lane,20);
  assert.equal(overflow.checkedBack,true);
  assert.equal(overflow.lane,-1);
  assert.equal(overflow.value,204);
  w.erase(collision.lanes[5].key);
  restoreExample(w,data,2,new Set());
  assert.equal(inspect(w,examples[2]).lanes[5].candidate,true);
  w.erase(overflow.lanes[0].key);
  w.erase(examples[3]);
  w.put(examples[3],1);
  restoreExample(w,data,3,new Set([examples[3]]));
  assert.equal(inspect(w,examples[3]).lane,-1);
});

test('overflow growth, updates and erasures preserve probe chains and summary bits',()=>{
  w.init(12,0);
  const table=new IkeaHT(12);
  const keys=Array.from({length:2000},(_,i)=>w.recover(combine(i%64,i>>6,4095))>>>0);
  for (const [i,k] of keys.entries()) {
    w.put(k,i);
    table.set(k,i);
  }
  for (const [i,k] of keys.entries()) {
    assert.equal(w.get(k),i);
    assert.equal(table.get(k),i);
    if (i%2===0) w.erase(k);
    else {
      w.put(k,65535);
      table.set(k,65535);
      assert.equal(table.get(k),65535);
    }
  }
  for (const [i,k] of keys.entries()) assert.equal(w.get(k),i%2===0?-1:65535);
  for (const k of keys) w.put(k,0);
  for (const k of keys) {
    assert.equal(w.get(k),0);
    w.erase(k);
    assert.equal(w.get(k),-1);
  }
});

test('FxHash and fixed-seed AHash use the pinned wasm32 implementations',()=>{
  // Low words for single u32 inputs, including the high bit and zero.
  for (const [k,fx,ah] of [
    [0,0,0x50be00f6], [1,0x2139ac36,0xa1ad26ef],
    [42,0x1a7796e9,0x9a9d9308], [0xffffffff,0x21392c37,0x22b0ac03]
  ]) {
    const ptr=w.init(10,1);
    new Uint32Array(w.memory.buffer,ptr,1)[0]=k;
    w.build_maps();
    assert.equal(w.batch(5)>>>0,fx);
    assert.equal(w.batch(6)>>>0,ah);
  }
  for (const [name,hashId,lookupId] of [['FxHash',5,7],['AHash',6,8]]) {
    assert.equal(hashRows.find(([label])=>label===name)[1],hashId);
    assert.equal(lookupRows.find(([label])=>label==='HashMap · '+name)[1],lookupId);
  }
});

test('each workload has the requested hit rate and matching batched checksums',()=>{
  for (const [bits,hits] of [[10,0],[10,100],[12,50],[15,100]]) {
    const {tests,sums,n}=jobs(w,bits,hits);
    const {stored,queries}=workload(n,hits);
    const expected=new Map(stored.entries().map(([i,k])=>[k,i%65535+1]));
    assert.equal(expected.size,n);
    let count=0,sum=0;
    for (const k of queries) {
      if (expected.has(k)) count++;
      sum=(sum+(expected.get(k)??0))|0;
    }
    assert.equal(count,n*hits/100);
    assert.equal(lookupRows.length,6);
    assert.deepEqual(sums.slice(hashRows.length),Array(lookupRows.length).fill(sum));
    assert.deepEqual(tests.map(f=>f()),sums);
  }
});
