// Checks every number on the A344348 page against code written separately from the page.
//   node oeis-a344348/test.mjs              terms to 10^6, the page default (about 6 s)
//   node oeis-a344348/test.mjs --limit=N    terms to N (one of 100000, 1000000, 3000000)
// The page runs here with a stub DOM; its generated text is parsed and compared with
// independent results: e from its own 100-digit series, a continued fraction expansion
// of that rational, brute-force nearest neighbours, a sieve and BigInt arithmetic.
import fs from 'fs';import {createHash} from 'crypto';import vm from 'vm';import path from 'path';import {fileURLToPath} from 'url';
const DIR=path.dirname(fileURLToPath(import.meta.url));
const html=fs.readFileSync(path.join(DIR,'index.html'),'utf8');
const LIMIT=+(process.argv.find(a=>a.startsWith('--limit='))||'--limit=1000000').slice(8);
let ok=0,bad=0;
const check=(c,msg)=>{if(c)ok++;else{bad++;console.log('FAIL',msg)}};
const eq=(a,b,msg)=>check(a===b,`${msg}: got ${a}, expected ${b}`);
const near=(a,b,tol,msg)=>check(Math.abs(a-b)<=tol,`${msg}: got ${a}, expected ${b} ± ${tol}`);
const plain=html.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ');
const quoted=s=>check(plain.includes(s),`page text should contain "${s}"`);
const big=x=>x.toLocaleString('en-US');

// ---- run the page with a stub DOM ----
const scripts=[...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);   // the picture's blocks are tested at the end
const g2d=new Proxy({},{get:(t,k)=>['font','fillStyle','strokeStyle','lineWidth','textAlign'].includes(k)?'':()=>{}});
const els={};
const el=id=>els[id]||(els[id]={id,value:{limit:String(LIMIT),spN:'10000',spC:'7'}[id]||'',options:[{value:String(LIMIT)}],textContent:'',innerHTML:'',
  getBoundingClientRect:()=>({width:900,height:420}),getContext:()=>g2d});
const ctx={performance,console,Math,URLSearchParams,setTimeout,clearTimeout,document:{getElementById:el,createElement:()=>({}),body:{append(){}},querySelectorAll:()=>[]},window:{devicePixelRatio:1,addEventListener(){}},location:{search:`?sync&limit=${LIMIT}`}};
vm.createContext(ctx);
const t0=Date.now();
vm.runInContext(scripts.join('\n')+';globalThis.P={HOVER,T,CONV,CF,E,DIG,rotationNN,reigns,convergents,OEIS,spiralXY,VIEW_ALPHA,hue,viewPrime:()=>viewPrime,E_ERR,floatErrorExpected,convergentsBig,extremes,fatouNeighbours,cfE};',ctx);
const P=ctx.P,T=P.T,N=T.N;
const txt=id=>(els[id].innerHTML||els[id].textContent).replace(/<[^>]+>/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
const rows=id=>els[id].innerHTML.split('</tr>').filter(r=>r.includes('<td')).map(r=>[...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').trim()));
const num=s=>Number(String(s).replace(/,/g,'').replace(/ %.*/,''));
console.log(`page rendered ${big(N)} terms in ${((Date.now()-t0)/1000).toFixed(1)} s`);
eq(N,LIMIT,'limit');

// ---- independent e and terms ----
const D2=100n,TEN2=10n**D2;
let E2=0n;{let f=TEN2;for(let k=1n;k<90n;k++){E2+=f;f/=k}}            // e·10^100 − 90 < E2 ≤ e·10^100
{const d=E2/10n**(D2-P.DIG)-P.E;check(d>=0n&&d<=80n,`page e·10^60 is within 80 below an independent 100-digit e (off by ${d})`)}
const A=new Int32Array(N+1),F2=new Float64Array(N+1);
let minGap=1,minGapAt=0,firstFail=0,fails=0;
for(let n=1;n<=N;n++){
  const B=BigInt(n),x=B*B*E2,fl=x/TEN2;A[n]=Number(fl%B);
  const fr=Number((x%TEN2)/10n**80n)/1e20;F2[n]=fr;const g=Math.min(fr,1-fr);if(g<minGap){minGap=g;minGapAt=n}
  const fp=Math.floor((Math.E*n)%1*n);if(fp!==A[n]){fails++;if(!firstFail)firstFail=n}
}
let diff=0;for(let n=1;n<=N;n++)if(A[n]!==T.a[n])diff++;
eq(diff,0,`page terms agree with independent terms for n ≤ ${N}`);
// the definition itself, floor({e·n}·n), in exact rationals for small n
for(let n=1;n<=3000;n++){const B=BigInt(n),en=B*E2,frac=en%TEN2;if(Number(frac*B/TEN2)!==A[n]){check(false,`definition at n=${n}`);break}}
ok++;
// b-file
const BF=P.OEIS.A344348;eq(BF.length,1001,'b-file length');
let bfOk=0;BF.forEach((v,i)=>{if(i===0?v===0:v===A[i])bfOk++});eq(bfOk,1001,'b-file agrees');
const listed=[0,0,0,0,3,2,1,0,5,4,1,9,7,4,0,11,7,3,16,12,7,1,17,11,5,23,17,10,3,24,16,8,31,23,14,4,30,21,11,0,29,18,7,38,26,14,1,35,22,9,45,32,18,3,42,27,12,53,38,22,5,49,33,15,62,44,26,8,57,38,19,70];
eq(listed.every((v,i)=>BF[i]===v),true,'the 72 terms in the entry data start the b-file');
const L01=txt('listedLine');check(L01.includes('1001 of 1001 agree'),'listedLine b-file');check(L01.includes(`agree with the ${P.OEIS.A007677.length} listed terms of A007677 in ${P.OEIS.A007677.length} places`),'listedLine A007677');
// exactness and float
const ex=txt('exactLine');check(ex.includes(`closer than ${minGap.toExponential(2)}`)&&ex.includes(`n = ${big(minGapAt)}`),`exactLine: ${ex}`);
check(minGap>1e-40,'terms certain: e·n² never within 10^-40 of an integer');
const fl=txt('floatLine');
if(N>=265534){eq(firstFail,265534,'first float failure');check(fl.includes(`wrong term at n = ${big(firstFail)}`)&&fl.includes(`wrong ${big(fails)} times`),`floatLine: ${fl}`);
  check(fl.includes(`it gives ${Math.floor((Math.E*firstFail)%1*firstFail)}, the exact value is ${A[firstFail]}`),'floatLine values')}
quoted('first give a wrong term at n = 265,534');quoted('wrong from n = 265,534');quoted('gives wrong terms from n = 265534 on');
// the Ruby program on the entry is (Math::E*n).modulo(1)*n floored: same IEEE operations as Math.E*n%1*n
// A293412 identity and the rotation identity
for(let n=1;n<=2000;n++){const B=BigInt(n),f=B*B*E2/TEN2;if(Number(f%B)!==A[n]){check(false,'A293412 identity');break}}ok++;
{let worst=0;for(let n=1;n<=N;n+=7){const r=Number(BigInt(n)*E2%TEN2/10n**84n)/1e16,v=r-F2[n]/n,w=A[n]/n;worst=Math.max(worst,Math.abs(v-w))}check(worst<1e-9,`a(n)/n = {en} − {en²}/n (worst ${worst})`)}

// ---- continued fraction of e from the 100-digit rational ----
const cfInd=[];{let p=E2,q=TEN2;for(let i=0;i<45;i++){cfInd.push(Number(p/q));[p,q]=[q,p%q]}}
eq(cfInd.slice(0,40).join(),P.CF.e.join(),'page CF of e equals the expansion of the 100-digit rational');
quoted('[2; 1, 2, 1, 1, 4, 1, 1, 6, 1, 1, 8, …]');quoted('π = [3; 7, 15, 1, 292, …]');
{const pi=[3,7,15,1,292,1,1,1,2,1,3,1,14,2,1,1,2,2,2,2,1,84,2,1,1,15,3,13,1,4,2,6,6,99,1,2,2,6,3,5];eq(P.CF.pi.join(),pi.join(),'π CF (A001203)')}
const convInd=[];{let p0=1n,q0=0n,p1=BigInt(cfInd[0]),q1=1n;convInd.push({p:p1,q:q1});for(let i=1;i<38;i++){const p=BigInt(cfInd[i])*p1+p0,q=BigInt(cfInd[i])*q1+q0;convInd.push({p,q});p0=p1;q0=q1;p1=p;q1=q}}
eq(convInd.slice(0,23).map(c=>Number(c.q)).join(),P.OEIS.A007677.join(),'convergent denominators = A007677');
for(let k=0;k<30;k++){const c=convInd[k],pc=P.CONV.e[k],d=Number((c.q*E2-c.p*TEN2)*10n**30n/TEN2)/1e30;
  if(Number(c.q)!==pc.q||Number(c.p)!==pc.p||Math.abs(pc.delta-d)>1e-12*Math.max(1,Math.abs(d))*1e3&&Math.abs(pc.delta/d-1)>1e-9){check(false,`convergent ${k}: ${pc.p}/${pc.q} δ ${pc.delta} vs ${d}`);break}}
ok++;

// ---- 03 arms: independent crossover radii and minima ----
const twoPi=2*Math.PI;
const distq=(q,ad,R)=>Math.sqrt(q*q+4*R*(R+q)*Math.sin(Math.PI*ad)**2);   // 1 − cos 2x = 2 sin² x, without cancellation
const absD=k=>Math.abs(Number((convInd[k].q*E2-convInd[k].p*TEN2)*10n**40n/TEN2)/1e40);
const fam=[];for(let k=1;k<26;k++)fam.push({q:Number(convInd[k].q),p:Number(convInd[k].p),ad:absD(k),a:cfInd[k+1],k});
const winner=R=>{let b=Infinity,w=null;for(const f of fam){const d=distq(f.q,f.ad,R);if(d<b){b=d;w=f}}return {w,ratio:b/Math.sqrt(twoPi*R)}};
// exact crossovers by bisection
const cross=[];{let R=1.2,prev=winner(R).w;while(R<1e9){const R2=R*1.01,w=winner(R2).w;if(w!==prev){let lo=R,hi=R2;for(let i=0;i<60;i++){const m=Math.sqrt(lo*hi);winner(m).w===prev?lo=m:hi=m}cross.push({from:prev.q,to:w.q,R:hi});prev=w}R=R2}}
const armRows=rows('armRows');
const rowOf=q=>armRows.find(r=>num(r[0])===q);
for(const c of cross){if(c.R<6)continue;const r=rowOf(c.to);check(r&&Math.abs(num(r[4])/c.R-1)<0.006,`reign of ${c.to} starts near ${c.R.toFixed(0)} (page ${r&&r[4]})`)}
const reignOf=q=>{const i=cross.findIndex(c=>c.to===q);return i<0?null:{from:cross[i].R,to:cross[i+1]?cross[i+1].R:null}};
const factor=q=>{const r=reignOf(q);return r.to/r.from};
for(const q of [7,71,1001]){const r=rowOf(q);near(num(r[6]),factor(q),0.02*factor(q),`factor of the ${q} reign`);check(factor(q)>30&&factor(q)<=101,`${q} reign within 30 to 100`)}
quoted('each hold the field over a factor of 30 to 100');quoted('7 (before 4), 71 (before 6) and 1001 (before 8) last long');
for(const q of [32,39,465,536]){check(factor(q)<2.3&&factor(q)>1.4,`short reign of ${q}`);const r=rowOf(q);check(num(r[7])>0.98,`evenness stays about 1 in the ${q} reign`)}
check(txt('armLine').includes('reign over a factor of about 2 and never let the evenness fall below about 1'),'armLine short reigns');
for(const q of [190435,208524])check(armRows.find(r=>num(r[0])===q)[4].includes('beyond'),`${q} beyond 10^9`);
check(!fam.some(f=>f.q>18089&&reignOf(f.q)&&reignOf(f.q).from<1e9),'no family after 18,089 below radius 10^9');
// nearest neighbour of the rotation is always a convergent: brute force over every offset q ≤ 3000 at sampled radii
{let okc=0,tot=0;const qs=new Set(fam.map(f=>f.q));
  for(let R=3;R<2e5;R*=1.37){let b=Infinity,bq=0;for(let q=1;q<=3000;q++){let x=q*Math.E%1;x=Math.min(x,1-x);const d=distq(q,x,R);if(d<b){b=d;bq=q}}tot++;if(qs.has(bq))okc++}
  eq(okc,tot,'brute-force nearest offset is a convergent denominator')}
// minima of the evenness in each long reign: at R = q/(2π|δ|), below √(2/a)
const LOW={};for(const f of fam.filter(f=>[7,71,1001,18089].includes(f.q))){const R0=f.q/(twoPi*f.ad);let lo=Infinity,at=0;for(let e=Math.log10(R0)-0.3;e<Math.log10(R0)+0.3;e+=0.0002){const v=winner(10**e).ratio;if(v<lo){lo=v;at=10**e}}
  LOW[f.q]=lo;near(at/R0,1,0.004,`lowest evenness of ${f.q} at q/(2π|δ|)`);
  const r=rowOf(f.q);near(num(r[7]),lo,0.0015,`page lowest evenness for ${f.q}`);near(num(r[8])/R0,1,0.005,`page radius of the lowest for ${f.q}`);
  eq(el('low'+f.q).textContent,lo.toFixed(2),`In short: dip at ${f.q}`);check(html.includes(`<span id="low${f.q}">${lo.toFixed(2)}</span>`),`static fallback dip ${f.q}`)}
quoted('near radius 575 million');near((18089/(twoPi*fam.find(f=>f.q===18089).ad))/1e6,575,1,'575 million');
quoted('18,089 (before 10)');near(num(txt('nextFamily'))/reignOf(18089).from,1,0.006,'next family radius');
// the measured column: share of nearest neighbours at q at the middle of a reign, brute force
const nnOff=(n,arr)=>{const t=arr[n]/n,x=n*Math.cos(twoPi*t),y=n*Math.sin(twoPi*t);let b=Infinity,o=0;for(let d=1;d<b&&d<4000;d++)for(const m of [n-d,n+d]){if(m<1||m>N)continue;const u=m*Math.cos(twoPi*arr[m]/m)-x,v=m*Math.sin(twoPi*arr[m]/m)-y,r=Math.hypot(u,v);if(r<b){b=r;o=d}}return {o,b}};
for(const q of [7,71]){const r=reignOf(q),mid=Math.sqrt(r.from*r.to);let hit=0,k=0;for(let n=Math.ceil(mid/1.3);n<=mid*1.3;n+=Math.max(1,Math.floor(mid*0.6/400))){k++;if(nnOff(n,A).o===q)hit++}
  const pg=num(rowOf(q)[9]);near(pg,100*hit/k,1.5,`measured share at ${q}`);check(hit/k>0.95,`${q} arms dominate in the middle of the reign`)}
quoted('with q = 7 the inner part is seven arms, with q = 71 the outer part of the 10,000-point spiral is seventy-one');
check(reignOf(71).from<5000&&reignOf(71).to>10000&&reignOf(7).to>50,'71 reign covers the outer half of 10,000 points');
// √2: equal reigns of about 5.8
{const fs2=[];let p0=1,q0=0,p1=1,q1=1;for(let i=1;i<30;i++){const p=2*p1+p0,q=2*q1+q0;fs2.push(q);p0=p1;q0=q1;p1=p;q1=q}
  const R=P.reigns(P.CONV.sqrt2,1e9).filter(r=>r.to&&r.from>1000);for(const r of R)near(r.to/r.from,3+2*Math.SQRT2,0.07,`√2 reign of ${r.q}`)}
quoted('gives every Pell denominator the same factor of about 5.8');

// ---- 04 evenness ----
{const er=rows('evenRows');const byName=n=>er.find(r=>r[0]===n);
  const lowOf=key=>{let lo=Infinity,at=0;for(let e=1;e<=9;e+=0.0005){const v=P.rotationNN(P.CONV[key],10**e).ratio;if(v<lo){lo=v;at=10**e}}return {lo,at}};
  // independent minima for √2, φ, π from own convergents in floating point (quadratic irrationals: exact δ)
  const ownLow=(alpha,cf)=>{const fm=[];let p0=1,q0=0,p1=cf[0],q1=1;for(let i=1;i<cf.length;i++){const p=cf[i]*p1+p0,q=cf[i]*q1+q0;fm.push({q:q1,p:p1});p0=p1;q0=q1;p1=p;q1=q;if(q1>1e8)break}
    const fmd=fm.map(f=>({q:f.q,ad:Math.abs(f.q*alpha-f.p)}));let lo=Infinity,at=0;for(let e=1;e<=9;e+=0.0005){const R=10**e;let b=Infinity;for(const f of fmd)b=Math.min(b,distq(f.q,f.ad,R));const v=b/Math.sqrt(twoPi*R);if(v<lo){lo=v;at=R}}return {lo,at}};
  const s2=ownLow(Math.SQRT2,P.CF.sqrt2),ph=ownLow((1+Math.sqrt(5))/2,P.CF.phi),pi=ownLow(Math.PI,P.CF.pi.slice(0,12));
  near(num(byName('√2')[2]),s2.lo,0.002,'√2 lowest');near(num(byName('golden ratio')[2]),ph.lo,0.002,'φ lowest');near(num(byName('π')[2]),pi.lo,0.002,'π lowest');
  near(num(byName('e')[2]),LOW[18089],0.002,'e lowest below 10^9 is at the 18,089 arms');
  check(s2.lo>0.84&&s2.lo<0.845,'√2 never below 0.84');check(ph.lo>0.94&&ph.lo<0.95,'φ never below 0.94');check(pi.lo<0.085&&pi.lo>0.075,'π to 0.08');
  {const w=P.rotationNN(P.CONV.pi,pi.at).q;eq(w,113,'π dip at 113')}
  quoted('√2 never goes below 0.84 and the golden ratio never below 0.94; π dips once very deeply, to 0.08, at its 113-arms');
  // mean for radius 5000..9000, formula
  for(const [name,alpha,cf] of [['√2',Math.SQRT2,P.CF.sqrt2],['golden ratio',(1+Math.sqrt(5))/2,P.CF.phi]]){let s=0,k=0;for(let n=5000;n<=9000;n+=10){let b=Infinity;let p0=1,q0=0,p1=cf[0],q1=1;for(let i=1;i<20;i++){b=Math.min(b,distq(q1,Math.abs(q1*alpha-p1),n));const p=cf[i]*p1+p0,q=cf[i]*q1+q0;p0=p1;q0=q1;p1=p;q1=q}s+=b/Math.sqrt(twoPi*n);k++}
    near(num(byName(name)[1]),s/k,0.002,`${name} mean 5000..9000`)}
  // measured on the sequence, brute force
  let s=0,k=0;for(let n=5000;n<=9000;n+=2){s+=nnOff(n,A).b/Math.sqrt(twoPi*n);k++}near(num(er[4][1]),s/k,0.003,'A344348 measured mean 5000..9000');
  {let sE=0,kE=0;for(let n=5000;n<=9000;n+=10){sE+=winner(n).ratio;kE++}near(num(byName('e')[1]),sE/kE,0.002,'e mean 5000..9000');near(s/k,sE/kE,0.01,'the sequence follows the rotation within 0.01')}
  // dots within the stated tolerance of the curve, independently
  const m=txt('evenLine').match(/within ([0-9.]+) of/);const tol=+m[1];let worst=0;
  for(let e=3;e<=Math.log10(N/1.25);e+=0.1){const R=10**e;let s=0,k=0;const lo=Math.ceil(R/1.12),hi=Math.floor(R*1.12),st=Math.max(1,Math.floor((hi-lo)/120));for(let n=lo;n<=hi;n+=st){s+=nnOff(n,A).b/Math.sqrt(twoPi*n);k++}worst=Math.max(worst,Math.abs(s/k-winner(R).ratio))}
  check(worst<=tol+0.002&&tol<=0.01,`evenness dots within ${tol} (independent worst ${worst.toFixed(4)})`)}
// the bound: at R = q/(2π|δ|) the distance to n+q is at most √2·q, so the ratio is at most √(2qδ) < √(2/a)
for(const f of fam.filter(f=>f.q>=7&&f.q<1e7)){const R=f.q/(twoPi*f.ad),b=Math.sqrt(f.q*f.ad*(2+twoPi*f.ad));check(distq(f.q,f.ad,R)<=f.q*Math.sqrt(2+twoPi*f.ad)*(1+1e-12)&&f.q*f.ad<1/f.a&&b<Math.sqrt(2.1/f.a)&&distq(f.q,f.ad,R)/Math.sqrt(twoPi*R)<=b*(1+1e-12),`bound at q=${f.q}`)}
for(const q of [7,71,1001,18089])check(LOW[q]<Math.sqrt(2.1/fam.find(f=>f.q===q).a),`dip at ${q} below √(2.1/a)`);

// ---- 05 rounding displacement ----
{let s=0;for(let n=1;n<=N;n++)s+=F2[n];const d=txt('dispLine');check(d.includes(`is ${(s/N).toFixed(4)}`)&&d.includes(`arc is ${(twoPi*s/N).toFixed(3)}`),`dispLine: ${d}`);near(twoPi*s/N,Math.PI,0.01,'mean arc ≈ π')
  for(const r of rows('dispRows')){const [lo,hi]=r[0].split(' to ').map(num),step=Math.max(1,Math.floor((hi-lo)/600));let s=0,mx=0,k=0,ch=0;
    for(let n=lo;n<hi;n+=step){const a=twoPi*F2[n];s+=a;mx=Math.max(mx,a);k++}
    near(num(r[1]),s/k,0.006,`mean displacement ${r[0]}`);near(num(r[2]),mx,0.006,`largest displacement ${r[0]}`);near(num(r[3]),Math.sqrt(twoPi*Math.sqrt(lo*hi)),0.06,`spacing ${r[0]}`);check(mx<twoPi,'arc below 2π')}}
// the rounding changes the nearest neighbour: brute force for one band
{const exact=new Float64Array(N+1);for(let n=1;n<=Math.min(N,1100);n++)exact[n]=A[n]+F2[n];const r=rows('dispRows').find(r=>r[0]==='300 to 1,000');let ch=0,k=0;for(let n=300;n<1000;n+=1){k++;if(nnOff(n,A).o!==nnOff(n,exact).o)ch++}near(num(r[5]),100*ch/k,0.15,'nearest offset changed by rounding, 300..1000')}

// ---- 06 values ----
const zeros=[],tops=[];for(let n=1;n<=N;n++){if(A[n]===0)zeros.push(n);else if(A[n]===n-1&&n>1)tops.push(n)}
{const zr=rows('zeroRows');eq(zr[0][1],zeros.map(big).join(', '),'zeros');eq(zr[1][1],tops.map(big).join(', '),'tops')}
// convergents below e give zeros, above give q − 1
for(let k=1;k<convInd.length;k++){const q=Number(convInd[k].q);if(q>N)break;const sgn=(convInd[k].q*E2>convInd[k].p*TEN2);eq(A[q],sgn?0:q-1,`a(q) at convergent ${q}`)}
// a(jq) = floor(j²qδ) for jδ<1, at q = 7, 1001
for(const q of [7,1001,398959]){const k=convInd.findIndex(c=>Number(c.q)===q);const c=convInd[k];check(c.q*E2>c.p*TEN2,`${q} below e`);
  let okj=0,tot=0;for(let j=1;j*q<=N;j++){const d=c.q*E2-c.p*TEN2;if(BigInt(j)*d>=TEN2)break;tot++;const v=BigInt(j*j)*c.q*d/TEN2;if(Number(v)===A[j*q])okj++}eq(okj,tot,`a(j·${q}) = floor(j²qδ)`);
  check(Number(c.q)*absD(k)<1/cfInd[k+1],`qδ < 1/a at ${q}`)}
quoted('(q = 7, 1001, 398,959, …, one in every six)');
{const below=[];for(let k=1;k<36;k++)if(cfInd[k+1]>2&&convInd[k].q*E2>convInd[k].p*TEN2)below.push(k);check(below.length>3&&below.every((k,i)=>i===0||k-below[i-1]===6),'below-e convergents before large quotients are every sixth');eq(Number(convInd[below[0]].q)+','+Number(convInd[below[1]].q)+','+Number(convInd[below[2]].q),'7,1001,398959','first three')}
{const zl=txt('zeroLine');const bz=zeros.filter(n=>!fam.some(f=>n%f.q===0&&convInd[f.k].q*E2>convInd[f.k].p*TEN2&&(n/f.q)**2*f.q*f.ad<1)&&!(n===1));
  check(zl.includes(`(not: n = ${bz.join(', ')})`),`zero exceptions ${bz} in: ${zl}`);eq(bz.join(),'2','only exception is n = 2');eq(A[2],0,'a(2)=0');check(zl.includes('2·e = 5.44, and 2 × 0.44 rounds down to 0'),'a(2) explanation')}
// value counts
{const cnt=new Map();for(let n=1;n<=N;n++)cnt.set(A[n],(cnt.get(A[n])||0)+1);
  for(const r of rows('valRows')){const v=num(r[0]);eq(num(r[1]),cnt.get(v)||0,`count of value ${v}`);near(num(r[2]),Math.log(N/(v+1)),0.051,`ln(N/(v+1)) for ${v}`)}
  // every value up to 3 occurs at least 5 times already
  for(let v=0;v<=(N>=1e6?10:3);v++)check((cnt.get(v)||0)>=5,`value ${v} occurs often`)}
// primes mod 8 with a sieve
{const sv=new Uint8Array(N+1);sv[0]=sv[1]=1;for(let i=2;i*i<=N;i++)if(!sv[i])for(let j=i*i;j<=N;j+=i)sv[j]=1;const m8=[0,0,0,0,0,0,0,0];for(let n=1;n<=N;n++)if(!sv[A[n]])m8[A[n]%8]++;
  const pr=rows('primeRows')[0];eq([pr[1],pr[2],pr[3],pr[4],pr[5]].map(num).join(),[m8[1],m8[3],m8[5],m8[7],m8[2]].join(),'prime values mod 8');
  const odd=[m8[1],m8[3],m8[5],m8[7]];check(Math.max(...odd)/Math.min(...odd)<(N>=1e6?1.05:1.15),'odd classes even')}

// ---- 07 A342730 ----
{const L=P.OEIS.A342730;const pr=[];for(let k=2;pr.length<L.length+2;k++){let p=true;for(let d=2;d*d<=k;d++)if(k%d===0){p=false;break}if(p)pr.push(k)}
  let okc=0;L.forEach((v,n)=>{const p=BigInt(pr[n]);const val=Number(((BigInt(n)*E2%TEN2+TEN2)*p)/TEN2);if(val===v)okc++});eq(okc,L.length,'A342730 terms from floor(({en}+1)·prime(n+1))');
  check(txt('a342730Line').includes(`All ${L.length} of the ${L.length}`),'a342730Line')}

// ---- static text ----
quoted('a(n) = floor(e·n²) mod n = A293412(n) mod n');quoted('The b-file (1001 terms, Mathematica, exact) is right');
quoted('The page computes e·1060 from the series');eq(P.DIG,60n,'60 digits');
quoted('about ln(N/(v+1))');quoted('one in every six');

// ---- the zeros and maxima, completely (section 06) ----
// e to 1100 digits and exact convergents, independent of the page's doubles
const D3=1100n,TEN3=10n**D3;let E3=0n;{let f3=TEN3;for(let k=1n;f3>0n;k++){E3+=f3;f3/=k}}
const cf3=[2];for(let k=1;cf3.length<330;k++)cf3.push(1,2*k,1);
const C3=[];{let p0=1n,q0=0n,p1=2n,q1=1n;C3.push({p:p1,q:q1});for(let i=1;i<320;i++){const a=BigInt(cf3[i]),p=a*p1+p0,q=a*q1+q0;C3.push({p,q});p0=p1;q0=q1;p1=p;q1=q}}
const qdOf=(p,q)=>{let d=q*E3-p*TEN3;const sign=d<0n?-1:1;if(d<0n)d=-d;return {sign,v:Number(d*q*10n**20n/TEN3)/1e20}};
C3.forEach((c,k)=>{Object.assign(c,qdOf(c.p,c.q));c.k=k;c.next=cf3[k+1]});
check(C3.every(c=>c.sign===(c.k%2===0?1:-1)&&c.v<1),'convergents alternate about e and q·‖q·e‖ < 1');
const listFor=(sign,max)=>{const set=new Set(sign===1?['2']:[]);for(const c of C3){if(c.q>max)break;if(c.sign!==sign)continue;for(let j=1n;;j++){const jj=Number(j);if(!(jj*jj*c.v<1)||c.q*j>max)break;set.add(String(c.q*j))}}set.delete('1');return [...set].map(BigInt).sort((a,b)=>a<b?-1:a>b?1:0)};
{
  const zeros=[],tops=[];for(let n=2;n<=N;n++){if(A[n]===0)zeros.push(n);else if(A[n]===n-1)tops.push(n)}
  eq(listFor(1,BigInt(N)).join(),zeros.join(),'zeros from the continued fraction = zeros among the terms');
  eq(listFor(-1,BigInt(N)).join(),tops.join(),'maxima from the continued fraction = maxima among the terms');
  const Z=listFor(1,10n**15n),M=listFor(-1,10n**15n);
  eq(P.extremes(1,10n**15n).join(),Z.join(),'page zeros to 10^15');eq(P.extremes(-1,10n**15n).join(),M.join(),'page maxima to 10^15');
  const r=rows('extremeRows');eq(r[0][1].replace(/,/g,'').replace(/ /g,','),Z.join(),'zero row');eq(r[1][1].replace(/,/g,'').replace(/ /g,','),M.join(),'maxima row');
  check(txt('extremeLine').includes(`there are ${Z.length} zeros and ${M.length} maxima`),'counts below 10^15');check(txt('extremeLine').includes('are exactly the zeros and maxima'),'lists agree on the page');
  eq(Z.slice(0,10).join(', '),'2, 3, 7, 14, 39, 465, 1001, 2002, 3003, 9545','first zeros');quoted('n = 2, 3, 7, 14, 39, 465, 1001, 2002, 3003, 9545, 190435');
  eq(M.slice(0,9).join(', '),'4, 32, 71, 142, 536, 8544, 18089, 36178, 54267','first maxima');quoted('n = 4, 32, 71, 142, 536, 8544, 18089, 36178, 54267');
  // Fatou, by brute force: every reduced a/b with b ≤ 300,000 and b·‖b·e‖ < 1 is a convergent, or 5/2
  const gcdB=(x,y)=>{while(y)[x,y]=[y,x%y];return x},qs=new Set(C3.map(c=>String(c.q)));let near1=0,others=[];
  for(let b=1n;b<=300000n;b++){const x=b*E3,fl=x/TEN3,r0=x%TEN3,up=TEN3-r0,a=r0<up?fl:fl+1n,d=r0<up?r0:up;if(d*b<TEN3&&gcdB(a,b)===1n){near1++;if(!qs.has(String(b)))others.push(`${a}/${b}`)}}
  eq(others.join(),'5/2','the only fraction within 1/b² of e that is not a convergent');check(near1>=12,'fractions found');
  // the two neighbours, exactly, and the bounds of the proof
  const F=P.fatouNeighbours(60);let lo=9;
  for(let k=0;k<60;k++){const a=cf3[k+2],s=qdOf(C3[k].p+C3[k+1].p,C3[k].q+C3[k+1].q).v,d=qdOf(C3[k+2].p-C3[k+1].p,C3[k+2].q-C3[k+1].q).v;
    if(F[k].a!==a||Math.abs(F[k].sum.v-s)>1e-9||Math.abs(F[k].diff.v-d)>1e-9){check(false,`Fatou neighbours at k = ${k}`);break}
    if(a===1){if(!qs.has(String(C3[k].q+C3[k+1].q)))check(false,'a = 1: the sum is a convergent')}
    else if(a>=4){lo=Math.min(lo,s,d);const rho=Number(C3[k].q)/Number(C3[k+1].q),b1=(1+rho)*(a-1)/(a+1+rho),b2=(a-1+rho)*(1/(a+1+rho)+1/(2*a+2*rho+1));
      if(!(rho>0.5&&s>b1&&d>b2&&(a<6||(b1>=1&&b2>=1))))check(false,`bounds of the proof at a = ${a}: ${s} ${b1} ${d} ${b2}`)}}
  ok++;
  eq(qdOf(5n,2n).v.toFixed(2),'0.87','2·(2e − 5)');quoted('2·(2·e − 5) = 0.87');
  eq(qdOf(30n,11n).v.toFixed(3),'1.088','b = 11');eq(qdOf(68n,25n).v.toFixed(3),'1.074','b = 25');quoted('1.088 (b = 11) and 1.074 (b = 25)');
  check(txt('fatouLine').includes(`the smallest value of b·‖b·e‖ is ${lo.toFixed(3)}`),`fatouLine ${txt('fatouLine')}`);
}
// ---- the dips (section 04) ----
{
  const long=C3.filter(c=>c.next>=4&&c.next%2===0),R=rows('dipRows');
  eq(R.map(r=>r[0]).join(),'4,6,8,10,12,14,20,32,50,100,200','dip rows');
  for(const r of R){const c=long.find(c=>c.next===+r[0]);near(+r[2],c.v,6e-6,`q·‖q·e‖ before ${r[0]}`);near(+r[4],Math.sqrt(2*c.v),6e-5,`dip before ${r[0]}`);near(+r[3],1/(c.next+1),6e-6,'1/(a+1)');
    if(c.q<10n**15n)eq(num(r[1]),Number(c.q),'q');
    if(c.q<10n**6n)near(num(r[5]),Number(c.q)**2/(2*Math.PI*c.v),0.6,`radius of the dip before ${r[0]}`)}
  // q·‖q·e‖ = 1/(α + q′/q), α a little above a + ½, q′/q a little above ½
  for(const c of long.slice(0,40)){const prev=C3[c.k-1],rho=Number(prev.q*10n**18n/c.q)/1e18,alpha=1/c.v-rho;if(!(alpha>c.next+0.5&&alpha<c.next+0.55&&rho>0.5&&rho<0.58)){check(false,`α and q′/q at a = ${c.next}: ${alpha} ${rho}`);break}}
  ok++;
  const lg=x=>{const s=x.toString();return s.length-1+Math.log10(Number(s.slice(0,15))/1e14)},radius=c=>2*lg(c.q)-Math.log10(2*Math.PI*c.v);
  const reach=v=>long.find(c=>Math.sqrt(2*c.v)<v),L=txt('dipLine');
  for(const [v,a] of [[.25,32],[.2,50],[.1,200]]){const c=reach(v);eq(c.next,a,`first dip below ${v}`);check(L.includes(`at ${a}`)||L.includes(`quotient ${a}`),`dipLine names ${a}`);check(L.includes(`10 ${Math.round(radius(c))}`),`radius 10^${Math.round(radius(c))} for ${v}`)}
  check(txt('shortSlow').includes(`10 ${Math.round(radius(reach(.25)))}`)&&txt('shortSlow').includes(`10 ${Math.round(radius(reach(.1)))}`),'short: radii');
  quoted('√(2/(a + 1)) = √(2/(2m + 3))');
}
// ---- the floating-point error model (section 01) ----
{
  const eErr=Number(BigInt(Math.E*2**51)*TEN2/2n**51n-E2)/1e100;near(P.E_ERR/eErr,1,1e-9,'Math.E − e');check(eErr<0&&Math.abs(eErr+1.4456e-16)<1e-19,'Math.E is 1.45e-16 below e');
  let s=0,one=0;for(let n=1;n<=N;n++){const x=Math.E*n;let u=1;while(u*2<=x)u*=2;const h=n*u*2**-52/2,c=Math.abs(n*n*eErr);s+=c>=h?c:(c*c+h*h)/(2*h);if(!one&&s>=1)one=n}
  near(T.floatExpected/s,1,1e-9,'expected number of wrong terms');eq(T.floatExpectedOne,one,'where the expectation reaches 1');
  if(N>=300000){check(Math.abs(one/T.firstFloatFail-1)<0.02,`the model expects the first wrong term at ${one}, it is at ${T.firstFloatFail}`);check(Math.abs(s/T.floatFails-1)<0.35,`expected ${s.toFixed(1)} wrong terms, counted ${T.floatFails}`)}
  check(txt('floatWhy').includes(`reaches 1 at n = ${big(one)}`)&&txt('floatWhy').includes(`it is ${s.toFixed(1)} against ${big(T.floatFails)} counted`),'floatWhy text');
  console.log(`float model: first expected at ${one}, first wrong at ${T.firstFloatFail}; expected ${s.toFixed(1)}, counted ${T.floatFails}`);
}
// ---- tooltips: every plot answers somewhere, with the term it marks ----
{
  const H=ctx.P.HOVER,hit=id=>{for(let x=20;x<900;x+=9)for(let y=10;y<420;y+=9){const h=H[id]&&H[id](x,y);if(h)return h}return null};
  for(const id of ['scatter','spiral','even']){const h=hit(id);check(h&&h.html.length>10&&Number.isFinite(h.x)&&Number.isFinite(h.y),`tooltip on ${id}`)}
  const h=hit('scatter'),n=+h.html.match(/n<\/span> ([\d,]+)/)[1].replace(/,/g,''),a=+h.html.match(/a\(n\)<\/span> ([\d,]+)/)[1].replace(/,/g,'');
  eq(a,ctx.P.T.a[n],'the scatter tooltip shows a(n) for its n');
}
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["100000", "1000000", "3000000"], pick = q => ctx.pickLimit(q, opts), J = JSON.stringify;
  check(J(["100000", "100000", "100,000", "1000000", "1000000", "1,000,000", "3000000", "3000000", "3,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "120000"].map(pick)) === J(["100000", "100000", "100000", "1000000", "1000000", "1000000", "3000000", "3000000", "3000000", "100000", "3000000", "1000000", "1000000", "1000000", "1000000", "100000"]), '?limit picks the nearest option');
  check(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  check(ctx.parseBound('1e6') === 1000000 && ctx.parseBound('10^6') === 1000000 && ctx.parseBound('1,000,000') === 1000000 && ctx.parseBound('2·10^8') === 200000000, 'parseBound');
  check(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
// ---------- the galaxy: the words, style and scripts of the sections are fixed, and every star stands where the page's own terms put it
{
  const sha=s=>createHash('sha256').update(s).digest('hex'),longest=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
  eq(sha(longest),'1104736866579529f1dce5d5f0ea9c78e16be71c2bb481b6f56d05ed48921127','the script of the sections');eq(sha(html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1]),'93ed2e9431a1461eb140cd1a21539bafc240609cf619136c771ce9831368b734','the shared code');
  eq(sha(html.slice(html.indexOf('<main>'),html.indexOf('</main>')+7)),'01e7161de64e7c049529bbe40e98cab613394fd7ad3c1b8cf7f2ac74ca698efe','the words of the page');eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]),'d5fd51e6acb57ce049e1e02e4a0a4304830b4c5600dab2c2723e95d57caf19c9','the style of the plain page');
  const block=id=>html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))[1];
  for(const id of ['sq-early','sq-math','sq-core','sq-figures','sq-panel','sq-scene','sq-start']){const code=block(id);new vm.Script(code,{filename:id});check(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code),`${id} loads nothing`)}
  check(!/<script[^>]+src=/.test(html),'one file');
  const box=vm.createContext({Math});vm.runInContext(block('sq-math'),box);const G=box.Galaxy,M=Math.min(N,1000000),F=G.field('e',M);
  let wrong=0,far=0,turn=0;for(let n=1;n<=M;n++){if(F.a[n-1]!==T.a[n]||F.a[n-1]!==A[n])wrong++;far=Math.max(far,Math.abs(F.turn[n-1]-T.a[n]/n));const x=Math.abs(F.exact[n-1]-(T.a[n]+T.frac2[n])/n);turn=Math.max(turn,Math.min(x,1-x))}
  eq(wrong,0,`all ${big(M)} stars of e carry the exact term`);check(far<2e-7&&turn<2e-7,`angles of the stars (${far}, ${turn})`);
  // the places: section 02 with radius n, the opening charts with √n, and ln n
  {const K=10000;let w=0;for(let n=1;n<=K;n++){const [x,y]=ctx.P.spiralXY(T,n,false),r=G.radius(n,K,G.LAWS.lin),t=2*Math.PI*F.turn[n-1];w=Math.max(w,Math.hypot(r*Math.cos(t)-x/K,r*Math.sin(t)-y/K));
     w=Math.max(w,Math.abs(G.radius(n,K,G.LAWS.sqrt)-Math.sqrt(n)/Math.sqrt(K)),Math.abs(G.radius(n,K,G.LAWS.log)-Math.log(n)/Math.log(K)))}check(w<2e-6,`places of the stars, worst ${w}`)}
  // √2, golden ratio, π: the formula of drawViews
  ['sqrt2','phi','pi'].forEach((id,i)=>{const al=ctx.P.VIEW_ALPHA[i+1],f=G.field(id,100000);let k=0;for(let n=1;n<=100000;n++)if(f.a[n-1]!==Math.floor((al*n)%1*n))k++;eq(k,0,`stars of ${id}`)});
  // convergents and arms against the page: with radius n the rule is the one of section 03
  for(const [id,key] of [['e','e'],['sqrt2','sqrt2'],['phi','phi'],['pi','pi']]){const c=G.convergents(id,G.GALAXIES.find(g=>g.id===id).alpha),own=c.filter(x=>x.q>1&&x.q<20000),pg=P.CONV[key];
    check(own.length>5||id==='pi',`${id}: convergents`);for(const x of own){const y=pg.find(y=>y.q===x.q);if(!y||y.p!==x.p||Math.abs(x.delta/y.delta-1)>1e-4){check(false,`${id}: convergent ${x.p}/${x.q}`);break}}ok++;
    let q=0,v=0;for(let e=1;e<6;e+=.01){const n=10**e,a=G.armsAt(c,n,1e6,G.LAWS.lin),b=P.rotationNN(pg,n);if(a.c.q!==b.q&&Math.abs(a.ratio-b.ratio)>1e-6)q++;v=Math.max(v,Math.abs(a.ratio-b.ratio))}eq(q,0,`${id}: arms at each radius`);check(v<1e-4,`${id}: evenness, worst ${v}`)}
  // with √n and ln n the nearest star, by brute force over all stars, is the one the picture names
  const conv=G.convergents('e',Math.E);
  for(const [law,K] of [['sqrt',10000],['log',40000]]){const w=G.LAWS[law],X=new Float64Array(K+1),Y=new Float64Array(K+1);for(let n=1;n<=K;n++){const r=G.radius(n,K,w),t=2*Math.PI*F.exact[n-1];X[n]=r*Math.cos(t);Y[n]=r*Math.sin(t)}
    let same=0,all=0;for(let n=20;n<K*.9;n=Math.ceil(n*1.07)){let b=Infinity;for(let m=1;m<=K;m++)if(m!==n)b=Math.min(b,Math.hypot(X[m]-X[n],Y[m]-Y[n]));const c=G.armsAt(conv,n,K,w).c,d=Math.min(...[n-c.q,n+c.q].filter(m=>m>0&&m<=K).map(m=>Math.hypot(X[m]-X[n],Y[m]-Y[n])));all++;if(d<=b*1.06)same++}
    eq(same,all,`nearest stars with radius ${law}`)}
  // the opening view: the sets of arms named in the caption, and the radius named in the notes
  {const r=G.reigns(conv,40000,G.LAWS.log).filter(r=>r.best>=.5&&r.q>2&&r.to/r.from>1.6);eq(r.map(x=>x.q).join(),'7,71,1001','arms of the opening view');eq(r.map(x=>x.p).join(),'19,193,2721','their fractions');near(r[2].from,14600,200,'1001 arms with ln n begin near 14,600');check(block('sq-start').includes('begin near n = 14,600'),'as the notes say')}
  // haze and dust: every star of a clear ring lies on a whole phase, so on an arm and never in the dust
  {const K=40000,S=2048,L=G.lanes(conv,K,G.LAWS.log,S);let worst=0,k=0;for(let n=8;n<=K;n+=1){const x=G.radius(n,K,G.LAWS.log)/1.1*S,i=Math.floor(x),q=L[i*4];if(L[i*4+3]<.5)continue;const ph=F.exact[n-1]*q-L[i*4+1]-(x-i-.5)/S*1.1*L[i*4+2],d=Math.abs(ph-Math.round(ph));worst=Math.max(worst,d);k++;
     if(n%97===0){const m=((Math.round(ph)%q)+q)%q;if(m*L[(S+i)*4+1]%q!==n%q){check(false,`arm of star ${n}`);break}}}ok++;check(k>15000&&worst<.02,`${k} stars on the arms of the haze, worst ${worst.toFixed(4)} of a gap`)}
  // colours: the page's hues, primes, zeros and maxima, evenness
  {const K=100000,f=G.field('e',K),pr=G.sieve(K);let k=0;const [c7,c1001,np,ap,ends,ev]=['7','1001','np','ap','ends','even'].map(colour=>G.classes(f,{colour,primes:pr,conv}));
    for(let n=1;n<=K;n++){const a=A[n],hue=(i,m)=>+ctx.P.hue(i,m).match(/\((\d+),/)[1]%360;if(c7[n-1]!==32+hue(n%7,7)||c1001[n-1]!==32+hue(n%1001,1001)||(np[n-1]===3)!==!!ctx.P.viewPrime()[n]||(ap[n-1]===3)!==!!ctx.P.viewPrime()[a]||(ends[n-1]===4)!==(n>1&&a===0)||(ends[n-1]===5)!==(n>1&&a===n-1))k++}eq(k,0,'colours of the stars');
    let v=0;for(let n=10;n<K;n+=37){const want=(P.rotationNN(P.CONV.e,n).ratio-.4)/.65;v=Math.max(v,Math.abs((ev[n-1]-400)/99-Math.max(0,Math.min(1,want))))}check(v<.02,`evenness colours, worst ${v.toFixed(3)}`);
    for(const n of [...zeros.filter(n=>n>2),...tops])if(n<=K){const r=G.reason(conv,n,A[n]===0?1:-1);if(!r||r.j*r.q!==n){check(false,`reason for n = ${n}`);break}}ok++}
  for(let q=2;q<300;q++)for(const p of [q+1,2*q+1])if(p*G.gcdInverse(p,q)%q!==1){check(false,`inverse of ${p} modulo ${q}`)}ok++;
}
console.log(`${ok} checks passed, ${bad} failed (${((Date.now()-t0)/1000).toFixed(1)} s)`);
process.exit(bad?1:0);
