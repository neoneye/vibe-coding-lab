import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {test} from "node:test";

const html=readFileSync(new URL("./index.html",import.meta.url),"utf8");
const code=html.split('<script id="shared-code">')[1].split("</script>")[0];
const {W,H,randomStream,patchMeans,maskAt,regionDistance,features,defaults,experiments,
       makeNetwork,forward,stats,gradients,update}=Function(code+`
return {W,H,randomStream,patchMeans,maskAt,regionDistance,features,defaults,experiments,
        makeNetwork,forward,stats,gradients,update}`)();

const rng=randomStream(138);
const scenes=Array.from({length:80},()=>{
  const base=rng()*.7;
  return Float64Array.from({length:W*H*3},()=>base+rng()*.3);
});
const make=overrides=>makeNetwork({...defaults,...overrides},scenes);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);

test("RGB values are averaged inside each patch without mixing neighbors",()=>{
  const rgba=new Uint8ClampedArray(W*H*4*4);
  rgba[0]=255;rgba[4]=255;rgba[8+1]=255;
  const patches=patchMeans(rgba,W*2,H*2);
  assert.deepEqual([...patches.slice(0,6)],[.5,0,0,0,.25,0]);
});

test("clamped masks hide exactly size squared patches, even at the edges",()=>{
  for(let size=1;size<=8;size++)for(const x of [-10,3,20])for(const y of [-1,2,12]){
    const mask=maskAt(x,y,size);
    let count=0;
    for(let i=0;i<W*H;i++)if(regionDistance(i,mask)===0)count++;
    assert.equal(count,size**2);
    assert.ok(features(scenes[0],mask,false).every(Number.isFinite));
  }
});

test("changing only hidden pixels changes the target and cannot affect the prediction",()=>{
  const net=make({noise:.3}),mask=maskAt(3,2,5);
  const scene=scenes[0];
  const changed=scene.map((v,i)=>regionDistance(Math.floor(i/3),mask)?v:1);
  const a=forward(net,scene,mask,randomStream(5)),b=forward(net,changed,mask,randomStream(5));
  assert.deepEqual(a.pred,b.pred);
  assert.notDeepEqual(a.target,b.target);
  const clean=forward(make(),scene,mask,randomStream(5));
  assert.deepEqual(clean.target,a.target);
  assert.notDeepEqual(clean.pred,a.pred);
});

test("stop gradient, joint gradients and spread penalty match finite differences",()=>{
  for(const joint of [0,1]){
    const net=make({joint,dim:4});
    const batch=()=>scenes.slice(0,7).map((s,i)=>forward(net,s,maskAt(i,i%3,4),rng));
    const {a,b}=gradients(net,batch());
    function objective(){
      const rows=batch(),{sd}=stats(rows.map(r=>r.z));
      return rows.reduce((v,r)=>v+r.loss/rows.length,0)+
        sd.reduce((v,s)=>v+net.p.guard*Math.max(0,.3-s)**2/sd.length,0);
    }
    for(const [w,g] of [[net.student,a],[net.predictor,b]]){
      for(let i=0;i<w.length;i++){
        const save=w[i],h=1e-5;
        w[i]=save+h;const plus=objective();
        w[i]=save-h;const minus=objective();
        w[i]=save;
        near(g[i],(plus-minus)/(2*h));
      }
    }
  }
});

test("EMA uses updated student weights and has the correct endpoints",()=>{
  for(const momentum of [0,.9,1]){
    const net=make({momentum});
    const before=net.teacher.slice();
    update(net);
    assert.notDeepEqual(net.student,before);
    net.teacher.forEach((v,i)=>near(v,momentum*before[i]+(1-momentum)*net.student[i]));
  }
});

test("seeded runs repeat and balanced training reduces loss",()=>{
  const a=make(),b=make();
  for(let i=0;i<120;i++){update(a);update(b)}
  assert.deepEqual(a.history,b.history);
  const loss=rows=>rows.reduce((s,r)=>s+r.loss,0)/rows.length;
  assert.ok(loss(a.history.slice(-20))<loss(a.history.slice(0,20)));
  assert.ok(a.history.at(-1).spread>.1);
});

test("the collapse preset can achieve low error with tiny spread",()=>{
  const net=make(experiments.collapse);
  for(let i=0;i<experiments.collapse.steps;i++)update(net);
  const {loss,spread}=net.history.at(-1);
  assert.ok(loss<.005 && spread<.04);
});

test("extreme settings remain finite and the history is bounded",()=>{
  const net=make({size:8,dim:32,batch:4,guard:8,rate:1,noise:1});
  for(let i=0;i<610;i++)update(net);
  assert.equal(net.history.length,600);
  assert.equal(net.history[0].step,11);
  assert.ok(net.history.every(({loss,spread})=>loss>=0 && loss<=4 && spread>=0 && spread<=1));
});
