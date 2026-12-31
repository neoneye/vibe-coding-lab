import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {words, gray, inverseGray, hamming, stats, boundary, actuator, similarity, randomLayout, lengths, fiveCycles, flipCounts, flipScore, neuronValues, swapPair, bestWeightSwap, neuronHistogram} =
  vm.runInNewContext(code + '\n({words, gray, inverseGray, hamming, stats, boundary, actuator, similarity, randomLayout, lengths, fiveCycles, flipCounts, flipScore, neuronValues, swapPair, bestWeightSwap, neuronHistogram})');

for(let n=3;n<=6;n++){
  for(let k=0;k<2**n;k++) assert.equal(inverseGray(gray(k)),k);
  for(const mode of ['binary','gray','fixed','limited','ternary','reflected','parity']){
    const seq=words(mode,n);
    const base=mode==='reflected'||mode==='ternary'?3:2;
    const size=mode==='fixed'?[3,6,10,20][n-3]:mode==='limited'?[6,8,20,30][n-3]:base**n;
    assert.equal(seq.length,size);
    assert.equal(new Set(seq.map(w=>w.join(''))).size,size);
    const s=stats(seq,base,true,2);
    for(let i=0;i<size;i++){
      const a=seq[i], b=seq[(i+1)%size];
      assert.equal(a.length,n);
      assert.ok(a.every(x=>Number.isInteger(x)&&x>=0&&x<base));
      if(mode==='fixed'){
        assert.equal(hamming(a,b),2);
        assert.equal(s.load[i],2*Math.floor(n/2));
      }
      if(mode==='parity'){
        const label=parseInt(a.join(''),2);
        assert.equal(label%2,+(i>=size/2));
        assert.equal(inverseGray(parseInt([...a].reverse().join(''),2)),i);
      }
      if(['gray','parity','ternary','limited'].includes(mode))assert.equal(hamming(a,b),1);
      if(mode==='ternary'){
        let prev=0;
        const decoded=a.map(v=>prev=(prev+v)%3);
        assert.equal(parseInt(decoded.join(''),3),i);
      }
      if(mode==='reflected' && i<size-1){
        assert.equal(a.reduce((sum,v,t)=>sum+Math.abs(v-b[t]),0),1);
      }
    }
    if(mode==='limited'){
      assert.equal(s.min,2*Math.floor((n-1)/2));
      assert.equal(s.max,s.min+2);
      assert.equal(s.peak,2);
    }else if(mode!=='fixed'){
      assert.equal(s.mean,n);
      assert.equal(s.min,0);
      assert.equal(s.max,n*2);
    }
    if(mode==='reflected'){
      assert.equal(stats(seq,3,false,2).worst,1);
      assert.equal(s.worst,n);
    }
    if(mode==='binary')assert.equal(s.avg,2-2/size);
  }
}
const mixed=boundary(words('binary',5),15,16,true);
assert.equal(mixed.count,32);
assert.equal(mixed.error,15);
assert.equal(boundary(words('gray',5),15,16,true).count,2);
assert.equal(boundary(words('fixed',5),0,1,false).valid,2);
assert.equal(actuator(5,65536),5000/65536);
for(let delta=0;delta<32;delta++){
  for(let m=0;m+delta<32;m++){
    const s=similarity(m,m+delta);
    assert.equal(s.rope,similarity(0,delta).rope);
    if([1,2,4,8,16].includes(delta))assert.equal(s.d,delta===1?1:2);
  }
}
assert.equal(similarity(0,3).d,1);
assert.equal(similarity(1,4).d,3);
assert.deepEqual(Object.keys(fiveCycles).map(Number),[6,8,10,12,14,16,18,20]);
assert.deepEqual(Object.values(fiveCycles).map(group=>group.length),[12,24,132,180,588,576,576,48]);
for(const [size,tours] of Object.entries(fiveCycles)){
  assert.equal(new Set(tours.map(path=>path.join(','))).size,tours.length);
  for(const path of tours){
    assert.equal(path[0],3);
    assert.equal(new Set(path).size,+size);
    const seq=path.map(v=>v.toString(2).padStart(5,'0').split('').map(Number));
    for(let i=0;i<seq.length;i++){
      assert.equal(seq[i].reduce((a,b)=>a+b),2+i%2);
      assert.equal(hamming(seq[i],seq[(i+1)%seq.length]),1);
    }
    if(+size===20)assert.deepEqual(Array.from(flipCounts(seq,true)),[4,4,4,4,4]);
  }
}
let tested=0;
for(let n=3;n<=6;n++){
  for(const loop of [true,false]){
    const all=Array.from(lengths(n,0,n,loop));
    assert.deepEqual(all,Array.from({length:loop?2**(n-1)-1:2**n},(_,i)=>loop?4+2*i:i+1));
    for(let lo=0;lo<n;lo++)for(let hi=lo+1;hi<=n;hi++){
      for(const size of lengths(n,lo,hi,loop)){
        const cfg={lo,hi,size,seed:0,balance:false};
        const seq=randomLayout(n,loop,cfg);
        assert.equal(seq.length,size);
        assert.equal(new Set(seq.map(w=>w.join(''))).size,size);
        for(let i=0;i<size;i++){
          const w=seq[i],high=w.reduce((x,y)=>x+y);
          assert.equal(w.length,n);
          assert.ok(high>=lo&&high<=hi);
          if(i||loop)assert.equal(hamming(seq[(i+size-1)%size],w),1);
        }
        assert.equal(flipCounts(seq,loop).reduce((a,b)=>a+b),size-Number(!loop));
        tested++;
      }
    }
  }
}
assert.equal(tested,1669);
for(const [n,lo,hi,size,loop] of [[5,2,3,14,true],[6,0,6,64,true],[5,1,3,15,false],[6,2,3,30,true]]){
  const cfg={lo,hi,size,seed:13,balance:true};
  const result=randomLayout(n,loop,cfg);
  assert.deepEqual(result,randomLayout(n,loop,cfg));
  const first=randomLayout(n,loop,{...cfg,balance:false});
  assert.ok(flipScore(flipCounts(result,loop))<=flipScore(flipCounts(first,loop)));
  assert.equal(stats(result,2,loop,1).worst,1);
}
assert.notDeepEqual(...[0,1].map(seed=>randomLayout(5,true,{lo:2,hi:3,size:20,seed,balance:true})));
for(const a of [8,4]){
  const w=Array.from({length:16},(_,i)=>i<a?1:i<2*a?-1:0);
  const bins=neuronHistogram(w);
  assert.equal(bins.length,9);
  assert.equal(bins.reduce((sum,b)=>sum+b.count,0),12870);
  assert.equal(bins[0].count,a===8?1:70);
  assert.equal(bins[4].count,a===8?4900:2+2*16*28+36*70);
  const counts=new Map();
  for(let mask=0;mask<65536;mask++){
    const x=Array.from({length:16},(_,i)=>(mask>>i)&1?1:-1);
    if(x.reduce((s,v)=>s+v,0)!==0)continue;
    const r=neuronValues(x,w);
    assert.equal(r.dot,r.active-2*r.mismatches);
    if(a===8)assert.equal(r.dot,16-2*hamming(x,w));
    counts.set(r.dot,(counts.get(r.dot)||0)+1);
  }
  for(const {example:x,sum,count} of bins){
    assert.equal(counts.get(sum),count);
    assert.equal(neuronValues(x,w).dot,sum);
    assert.equal(neuronValues(x.map(v=>-v),w).dot,0-sum);
    let current=w;
    for(let i=0;i<16;i++){
      const before=neuronValues(x,current).dot;
      const pair=bestWeightSwap(x,current);
      if(!pair)break;
      const next=swapPair(current,...pair);
      assert.equal(hamming(current,next),2);
      assert.deepEqual([...next].sort(),[...w].sort());
      const score=neuronValues(x,next).dot;
      assert.ok(score>before);
      for(let j=0;j<16;j++)for(let k=0;k<j;k++)
        assert.ok(neuronValues(x,swapPair(current,k,j)).dot<=score);
      current=next;
    }
    assert.equal(neuronValues(x,current).dot,a*2);
  }
}
console.log('Passed encoder, power, positional similarity, balanced neuron and '+tested+' randomized layout checks.');
