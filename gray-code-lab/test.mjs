import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {words, gray, inverseGray, hamming, stats, boundary, actuator, similarity} =
  vm.runInNewContext(code + '\n({words, gray, inverseGray, hamming, stats, boundary, actuator, similarity})');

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
console.log('Passed all encoder, current, boundary, actuator and positional similarity checks.');
