// node riemann-stab/test.mjs
// The page's own checks: the maths of the landscape, and that the text, the engine,
// the checkers, the certificates and the numbers of the labs are the ones they should be.
// (The long proofs and sweeps have their own suite: dev/run_suite.sh.)
import fs from 'fs'; import path from 'path'; import {createHash} from 'crypto'; import {fileURLToPath} from 'url';
const here=path.dirname(fileURLToPath(import.meta.url)), dev=path.join(here,'dev'), sha=s=>createHash('sha256').update(s).digest('hex');
const htmlFile=process.argv[3]||path.join(here,'index.html'), html=fs.readFileSync(htmlFile,'utf8'), goldenFile=path.join(dev,'labs.golden.json');
const scripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map(m=>({attr:m[1],code:m[2]}));
const core=scripts.find(s=>/RH LAB CORE/.test(s.code.slice(0,300))).code, ui=scripts.find(s=>/§1 ladder chart/.test(s.code)).code;
let fail=0; const ok=(c,name,extra)=>{ if(!c) fail++; console.log((c?'  ok   ':'  FAIL ')+name+(extra!=null?'  ('+extra+')':'')); };

/* ---- the labs, run on a stand-in for the page; what they print is compared with a record ---- */
const tidy=s=>String(s).replace(/<[^>]*>/g,' ').replace(/[−-]?\d+\.\d+e-(\d+)/g,(m,e)=>+e>=8?'tiny':m).replace(/\b\d\.\d{4,12}e-(\d)\b/g,m=>(+m).toExponential(3)).replace(/\s+/g,' ').trim();
async function labs(){
  const reg={}, val={zpT0:'0',zpT1:'60',auditT:'50',efTau:'300',efW:'20',gPairs:'4',gBeta:'72',cS2:'2',cPairs:'1',cOff:'100',lfPairs:'3',lfBeta:'72'};
  const ctx=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:()=>undefined,set:(t,k,v)=>{t[k]=v;return true;}});
  const el=id=>{ const c=[], q={}; let inner=''; const e={id,style:{},className:'',textContent:'',disabled:false,checked:true,value:val[id]??'0',clientWidth:980,width:0,height:0,kids:c,q,
    get innerHTML(){return inner;}, set innerHTML(v){inner=v; c.length=0;}, appendChild(x){c.push(x);return x;}, querySelector:s=>q[s]||(q[s]={className:'',textContent:'',style:{}}), querySelectorAll:()=>[], setAttribute(){}, getAttribute:()=>null, addEventListener(){}, getContext:()=>ctx(), firstElementChild:{style:{}}}; return e; };
  const $=id=>reg[id]||(reg[id]=el(id));
  const win={devicePixelRatio:1,addEventListener(){}}; const doc={getElementById:$,createElement:()=>el('anon'),body:{},addEventListener(){}};
  win.RH=new Function(core+'\nreturn RH;')(); new Function('window','document','getComputedStyle',ui)(win,doc,()=>({getPropertyValue:()=>''}));
  const wait=ms=>new Promise(r=>setTimeout(r,ms)), until=async f=>{ const t=Date.now(); while(!f()&&Date.now()-t<60000) await wait(50); };
  await until(()=>$('efStats').kids.length>=6&&$('gStats').kids.length>=5&&$('zpTable').innerHTML);
  for(const id of ['auditRun','pcRun','lfLiveRun','convRun','mixRun']) $(id).onclick();
  await until(()=>$('auditVerdict').innerHTML&&$('pcStats').kids.length>=5&&$('lfWhatIf').innerHTML&&$('mixVerdict').innerHTML&&$('convTable').innerHTML&&$('selftest').kids.length===10&&$('selftest').kids.every(k=>k.q['.st-val'].textContent));
  const out={}; for(const id of ['constantsBox','zpStats','zpTable','auditStats','auditVerdict','efStats','efVerdict','pcStats','cStats','cVerdict','gStats','gVerdict','convTable','lfLiveStats','lfWhatIf','lfConst','mixStats','mixVerdict','funcStats']){ const e=reg[id]; out[id]=e?tidy(e.innerHTML+' '+e.kids.map(k=>k.innerHTML).join(' | ')):null; }
  out.selftest=$('selftest').kids.map(k=>k.q['.st-dot'].className).join(','); return out;
}
/* ---- the words of the page, without the landscape's own ---- */
const words=html.replace(/<section id="scene"[\s\S]*?<\/section>/,'').replace(/<button id="lookBtn">.*?<\/button>/,'').replace(/<(script|style)[\s\S]*?<\/\1>/g,'').replace(/<title>[\s\S]*?<\/title>/,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
/* ---- checkers and certificates (not the transcripts, which carry run times) ---- */
const PAGE=new Set(['template.html','style.css','look.css','ui.js','landscape.js','landscape-math.js','figures.js','build.js','labs.golden.json']), LARGE=/_full\.bin$|zeros600\.json$|labf_dump\.json$/;
function sources(d,pre=''){ let a=[]; for(const f of fs.readdirSync(d,{withFileTypes:true})){ const n=pre+f.name; if(f.isDirectory()){ if(!/^(target|__pycache__|\.lake|build)$/.test(f.name)) a=a.concat(sources(path.join(d,f.name),n+'/')); }
  else if(/\.(py|js|lean|rs|bin|sh|toml|candidate\.json|certificate\.json|golden\.json|stationary\.json)$/.test(n)&&!PAGE.has(n)&&!LARGE.test(n)) a.push(n); } return a.sort(); }
const list=sources(dev), digest=sha(list.map(n=>n+' '+sha(fs.readFileSync(path.join(dev,n)))).join('\n'));

if(process.argv[2]==='--record'){ fs.writeFileSync(goldenFile,JSON.stringify({words:sha(words),length:words.length,core:sha(core),sources:list.length,digest,labs:await labs()},null,1)+'\n'); console.log('recorded from',htmlFile); process.exit(0); }
const G=JSON.parse(fs.readFileSync(goldenFile,'utf8'));
console.log('text, engine, checkers');
ok(sha(words)===G.words,'every word of the ten sections, the header and the sources is unchanged',words.length+' characters');
ok(sha(core)===G.core,'the engine in the page is byte for byte the recorded one'); ok(core.trim()===fs.readFileSync(path.join(dev,'core.js'),'utf8').trim(),'and equals dev/core.js, which the suite tests');
ok(digest===G.digest,'checkers, certificates and proof sources are the recorded ones',list.length+' files; after an intended change: node test.mjs --record');
console.log('labs'); const L=await labs();
for(const k in G.labs) ok(L[k]===G.labs[k]&&G.labs[k]!=null,k+' prints the same',String(G.labs[k]).slice(0,44)+'…');

console.log('landscape'); const RH=new Function(core+'\nreturn RH;')(), LAND=new Function(scripts.find(s=>/id="shared-code"/.test(s.attr)).code+'\nreturn LAND;')();
const grid=(s0,s1,c,t0,dt,rows,tol,name)=>{ const F=LAND.zetaField(RH,s0,s1,c,t0,dt,rows); let m=0; for(let q=0;q<80;q++){ const j=(q*7919)%rows,i=(q*10473)%c,s=s0+(s1-s0)*i/(c-1),t=t0+dt*j; if(Math.hypot(s-1,t)<.1) continue; const z=RH.emzeta({re:s,im:t}); m=Math.max(m,Math.hypot(z.re-F.re[j*c+i],z.im-F.im[j*c+i])/Math.exp(LAND.logA(s,t))); } ok(m<tol,name,'largest difference '+m.toExponential(1)); return F; };
grid(0,2,41,0.5,.5,60,1e-9,'grid of zeta equals RH.emzeta, t = 0.5 to 30, summed directly');
grid(-1,3,64,100,.5,200,1e-7,'and through 48 nodes, t = 100 to 200'); grid(-.6,2,64,7003,.05,80,1e-6,'and at t = 7003 to 7007');
{ const dt=.05,F=LAND.zetaField(RH,0,1,5,20,dt,60),p=LAND.packField(F,0,1,20,dt),r=30,i=3,h=1e-4,s=.75,t=20+r*dt,a=RH.emzeta({re:s+h,im:t}),b=RH.emzeta({re:s-h,im:t}),k=(r*5+i)*4; ok(Math.hypot((a.re-b.re)/2/h-p[k+2],(a.im-b.im)/2/h-p[k+3])<1e-4,'the packed derivative is zeta′'); }
{ const dt=.05,L2=LAND.zetaRect(RH,[.5],10,dt,1800),z=LAND.zerosFrom(RH,10,dt,1800,L2.re,L2.im).zeros,w=RH.findZeros(10,99.95,.15); ok(z.length===w.length&&z.every((x,i)=>Math.abs(x-w[i])<1e-8),'zeros of the landscape are the zeros of Lab A',z.length+' up to t = 100'); }
{ const m=[[.2,17],[-1.3,44],[.9,8]].map(([s,t])=>{ const c=RH.chi({re:s,im:t}); return Math.abs(LAND.logChi(RH,s,t)-Math.log(Math.hypot(c.re,c.im))); }); ok(Math.max(...m)<1e-9,'log|chi| agrees with the functional equation of the engine'); }
{ let m=0; for(const [t,w] of [[60,1.5],[143,2],[300,1.2]]) m=Math.max(m,Math.abs(LAND.primeLight(RH,w,3000,t,.1,2)[0]-RH.explicitFormulaSidesCenter(t,w,[],600,3000,.004).rhs/2)); ok(m<1e-9,'the light is half of Lab C’s right-hand side',m.toExponential(1)); }
{ const w=.6,l=LAND.primeLight(RH,w,12000,12,.1,800),z=RH.findZeros(10,110,.15); let m=0; l.forEach((v,r)=>{ const t=12+r*.1; let s=0; for(const g of z) s+=Math.exp(-(((g-t)/w)**2)); m=Math.max(m,Math.abs(s-v)); }); ok(m<.012,'from primes to 12,000 alone it stands on the zeros',m.toFixed(4)); const few=LAND.primeLight(RH,w,3,12,.1,800); ok(few.some((v,r)=>Math.abs(v-l[r])>.5),'from 2 and 3 alone it does not'); ok(LAND.primeLight(RH,w,100,20,.1,2,[2])[0]!==LAND.primeLight(RH,w,100,20,.1,2)[0],'taking a prime out changes it'); }
{ const a=LAND.movedPair(21,25,.25),b=LAND.movedPair(21,25,.5),c=LAND.movedPair(21,25,1); ok(a[0].im===22&&a[1].im===24&&b[0].im===b[1].im&&Math.abs(c[0].re+c[1].re-1)<1e-15&&Math.abs(c[1].re-.9)<1e-15,'an imagined pair meets first, then leaves as mirror images');
  const dt=.05,F=LAND.zetaField(RH,0,1,41,28,dt,160),p=LAND.packField(F,0,1,28,dt),[ga,gb]=[30.424876125859513,32.93506158773919],q=LAND.applyPair(p,41,160,0,1,28,dt,ga,gb,1); const j=Math.round(((ga+gb)/2-28)/dt),v=(A,i,r)=>Math.hypot(A[(r*41+i)*4],A[(r*41+i)*4+1]); ok(v(q,36,j)<.06&&v(q,20,Math.round((ga-28)/dt))>.15&&LAND.applyPair(p,41,160,0,1,28,dt,ga,gb,0).every((x,i)=>x===p[i]),'and the invented function has its zeros there; at 0 nothing is touched'); }
{ const c=LAND.chordTones(RH,20,.3,[3],110,24); ok(c[0].n===2&&Math.abs(c[0].f-110)<1e-9&&Math.abs(c.find(q=>q.n===4).f-220)<1e-9&&!c.some(q=>q.n===3||q.n===9)&&Math.abs(c.reduce((a,q)=>a+q.g,0)-1)<1e-12,'the chord: 2 at 110 Hz, 4 an octave above, 3 and 9 silent when 3 is out'); }
{ const v=new Float64Array(400).fill(.7),b=LAND.blurLayers(v); ok(b.every(x=>Math.abs(x-.7)<1e-6),'blurring keeps an even light even'); }
console.log(fail?fail+' FAILED':'all passed'); process.exit(fail?1:0);
