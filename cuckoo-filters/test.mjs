import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import vm from 'node:vm';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const code=html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {defaults,alternate,locate,operate,sample,probe,estimate,kickExample,match}=
  vm.runInNewContext(code+'\n;({defaults,alternate,locate,operate,sample,probe,estimate,kickExample,match})');

function verify(state) {
  const {cfg,table,keys}=state;
  const copy=table.map(row=>row.slice());
  // Every key needs its own slot, even if a fingerprint is repeated.
  for(const key of keys) {
    const p=locate(key,cfg);
    const hit=match(copy,p);
    assert.ok(hit,key+' disappeared');
    copy[hit[0]][hit[1]]=0;
  }
  assert.equal(copy.flat().filter(Boolean).length,0);
}

test('the alternate bucket is distinct, in range and reversible',()=>{
  for(const buckets of [4,8,16,32]) {
    for(let i=0;i<buckets;i++) for(let f=1;f<=65535;f+=39) {
      const j=alternate(i,f,{buckets});
      assert.ok(i!==j && j>=0 && j<buckets);
      assert.equal(alternate(j,f,{buckets}),i);
    }
  }
});

test('default table exercises alternate placement, lookup and delete',()=>{
  const s=sample(defaults);
  assert.equal(s.keys.size,21);
  const p=locate('mango',defaults);
  assert.equal(p.fp,0xab);
  assert.equal(match(s.table,p),null);
  const inserted=operate(s,'mango','insert').state;
  assert.equal(operate(inserted,'mango','lookup').found[0],p.b);
  assert.equal(operate(inserted,'mango','insert').state,inserted);
  verify(inserted);
  const removed=operate(inserted,'mango','delete').state;
  assert.deepEqual(removed.table,s.table);
  assert.equal(operate(removed,'mango','lookup').found,null);
});

test('kick chain preserves the old keys, failure restores the original table',()=>{
  const s=sample(defaults);
  const key=kickExample(s);
  assert.ok(key);
  const r=operate(s,key,'insert');
  assert.ok(r.moved>=2 && r.state.keys.has(key));
  assert.deepEqual(r.frames[0].table,s.table);
  assert.deepEqual(r.frames.at(-1).table,r.state.table);
  verify(r.state);
  for(const kicks of [0,1]) {
    const limited={...s,cfg:{...s.cfg,kicks}};
    const fail=operate(limited,key,'insert');
    assert.equal(fail.moved,kicks);
    assert.equal(fail.state,limited);
    assert.deepEqual(fail.frames.at(-1).table,s.table);
    verify(limited);
  }
});

test('false positives cannot authorize deletion and colliding members can coexist',()=>{
  const s=sample({...defaults,fill:25,bits:4});
  const p=probe(s,10000);
  assert.ok(p.hits>0 && p.hits<10000);
  const key=p.example;
  const r=operate(s,key,'lookup');
  assert.ok(r.found && !r.known);
  assert.equal(operate(s,key,'delete').state,s);
  const added=operate(s,key,'insert').state;
  assert.ok(added.keys.has(key));
  verify(added);
  const removed=operate(added,key,'delete').state;
  assert.equal(removed.keys.size,s.keys.size);
  verify(removed);
});

test('load, collision rate and empty tables',()=>{
  const s=sample({...defaults,fill:0});
  assert.equal(probe(s,10000).hits,0);
  assert.equal(estimate(8,4,0),0);
  assert.ok(estimate(8,4,.65)>estimate(12,4,.65));
  assert.ok(estimate(8,4,.65)<estimate(8,4,.9));
  const measured=probe(sample(defaults),10000).hits/10000;
  assert.ok(Math.abs(measured-estimate(8,4,21/32))<.01);
});

test('mixed operations across dimensions, including full tables and Unicode keys',()=>{
  for(const buckets of [4,8,16,32]) for(const slots of [1,2,3,4,6,8]) for(const bits of [4,8,16]) {
    let s=sample({buckets,slots,bits,fill:100,kicks:5});
    verify(s);
    for(const key of [...s.keys].filter((_,i)=>i%3===0)) s=operate(s,key,'delete',false).state;
    for(let i=0;i<32;i++) s=operate(s,'🍒'+i,'insert',false).state;
    verify(s);
  }
});
