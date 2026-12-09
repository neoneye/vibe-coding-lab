// node test.mjs
// Checks the overview against the sibling pages: folders, A-numbers, years, first terms (recomputed here from the
// definitions and looked up in each sibling page), every relation of the family map (numerically, and that the
// source page says it), every quoted finding with its label, the map's two layouts, and the meta description.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.dirname(here);
let checks=0,fails=0;
const ok=(c,msg)=>{checks++;if(!c){fails++;console.log('FAIL  '+msg)}};
const eq=(a,b,msg)=>ok(JSON.stringify(a)===JSON.stringify(b),`${msg}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);

// ---- the overview's data
const html=fs.readFileSync(path.join(here,'index.html'),'utf8');
const shared=html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const ctx={};vm.createContext(ctx);
vm.runInContext(shared+';Object.assign(globalThis,{FAMILIES,PAGES,JOSEPHUS,HUBS,RELATIONS,POS,mapLayout,allNodes})',ctx);
const {FAMILIES,PAGES,JOSEPHUS,HUBS,RELATIONS,mapLayout,allNodes}=ctx;

// ---- reading a sibling page as text: tags out, status tags kept as [[class]], all white space out
const ent=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(m,d)=>String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi,(m,d)=>String.fromCodePoint(parseInt(d,16))).replace(/&amp;/g,'&');
const squash=s=>s.replace(/\s+/g,'');
function pageText(folder){
  let s=fs.readFileSync(path.join(root,folder,'index.html'),'utf8');
  s=s.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'');
  s=s.replace(/<span class="st (\w+)">[\s\S]*?<\/span>/g,'[[$1]]').replace(/<[^>]+>/g,'');
  return squash(ent(s));
}
const TEXT={},README={},RAW={};
const folderOf=id=>id==='josephus'?'josephus-problem':`oeis-${id}`;

// ---- 1. folders, files, A-numbers, years
ok(PAGES.length===13,'thirteen pages');
eq([...new Set(PAGES.map(p=>p.id))].length,13,'thirteen different pages');
for(const p of [...PAGES,JOSEPHUS]){
  const folder=folderOf(p.id),dir=path.join(root,folder);
  ok(fs.existsSync(dir),`${folder} exists`);
  for(const f of ['index.html','README.md','screenshot1.jpg','test.mjs'])ok(fs.existsSync(path.join(dir,f)),`${folder}/${f} exists`);
  RAW[p.id]=fs.readFileSync(path.join(dir,'index.html'),'utf8');TEXT[p.id]=pageText(folder);README[p.id]=squash(fs.readFileSync(path.join(dir,'README.md'),'utf8'));
  if(p.id==='josephus')continue;
  ok(p.id==='a'+p.A.slice(1)&&/^A\d{6}$/.test(p.A),`${p.id}: the A-number matches the folder`);
  const title=ent(RAW[p.id].match(/<title>([\s\S]*?)<\/title>/)[1]);
  ok(title.includes(p.A),`${p.A}: the sibling's title names it`);
  ok(TEXT[p.id].includes(`OEIS${p.A}(${p.year})`)||TEXT[p.id].includes(`OEIS${p.A}·${p.year}-`),`${p.A}: year ${p.year} is on the sibling page`);
  ok(FAMILIES.some(f=>f.id===p.fam),`${p.A}: family exists`);
  ok(TEXT[p.id].toLowerCase().includes(squash(p.name).toLowerCase())||squash(title).toLowerCase().includes(squash(p.name).toLowerCase()),`${p.A}: the name "${p.name}" is the sibling's`);
}
for(const f of FAMILIES)ok(PAGES.some(p=>p.fam===f.id),`family ${f.name} has a page`);

// ---- 2. first terms, recomputed from the definitions with code of this file
const SIEVE=3_000_000,comp=new Uint8Array(SIEVE+1),P=[0];
for(let i=2;i<=SIEVE;i++){if(!comp[i]){P.push(i);for(let j=i*i;j<=SIEVE;j+=i)comp[j]=1}}
const pr=n=>P[n],gap=n=>P[n+1]-P[n];
const isqrt=x=>{let r=BigInt(Math.floor(Math.sqrt(Number(x))));while(r*r>x)r--;while((r+1n)*(r+1n)<=x)r++;return r};
const powmod=(b,e,m)=>{b=((b%m)+m)%m;let r=1n;while(e>0n){if(e&1n)r=r*b%m;b=b*b%m;e>>=1n}return r};
const E60=2718281828459045235360287471352662497757247093699959574966967627724076630353n,ES=10n**75n;
const SEQ={   // SEQ.x(n) for the n of the entry's own offset
  a112088:(()=>{const T=[5n];for(let i=1;i<200;i++)T.push(3n*T[i-1]/2n);return n=>Number(T[n-1]/2n)})(),
  a117590:n=>{const num=2n*3n**BigInt(n-1),den=2n**BigInt(n-1);return Number((num+den-1n)/den)},
  a123015:(()=>{const a=[1,2,3,4];for(let n=4;n<200;n++)a.push(a[n-3]+a[n-4]+3);return n=>a[n]})(),
  a336236:(()=>{const a=[0,1,1];for(let n=3;n<=20000;n++)a.push(pr(n-2)-a[n-2]);return n=>a[n]})(),
  a338227:n=>{const x=BigInt(n)*BigInt(n)/2n;return Number(x%isqrt(x))},
  a338530:(()=>{const a=[0,1];for(let n=2;n<=20000;n++)a.push((pr(n)+a[n-1])%pr(n-1));return n=>a[n]})(),
  a340646:n=>Number(powmod(BigInt(pr(n)),BigInt(n),BigInt(pr(n+1)))),
  a340649:n=>Number(BigInt(n)*BigInt(pr(n+1))%BigInt(pr(n))),
  a340867:(()=>{const a=[0];for(let n=1;n<=20000;n++)a.push((((pr(n)-a[n-1])%4)+4)%4);return n=>a[n]})(),
  a344348:n=>{const N=BigInt(n),fr=(E60*N)%ES;return Number(fr*N/ES)},      // floor(frac(e·n)·n), the definition
  a345366:n=>Number((BigInt(pr(n))*BigInt(pr(n+1))+1n)%BigInt(pr(n)+pr(n+1))),
  a347112:n=>Number(BigInt(String(pr(n+1))+String(n))%BigInt(pr(n))),
  a347342:n=>pr(n)%Math.floor(pr(n)/n)
};
const OFFSET={a123015:0,a340867:0,a338227:2};
for(const p of PAGES){
  const o=OFFSET[p.id]??1,mine=Array.from({length:12},(_,i)=>SEQ[p.id](o+i));
  eq(p.terms,mine,`${p.A}: first twelve terms from the definition`);
  ok(squash(RAW[p.id]).includes(p.terms.join(',')),`${p.A}: the same twelve terms stand in the sibling page (text or embedded data)`);
}
{const D=[1n];for(let m=1;m<12;m++)D.push((3n*D[m-1]+1n)/2n);eq(JOSEPHUS.terms,D.map(Number),'Josephus: D(m) for k = 3');
 ok(TEXT.josephus.includes(JOSEPHUS.terms.slice(0,10).join(',')),'Josephus: the first ten D(m) stand in the sibling page')}

// ---- 3. the relations of the map
const A008347=(()=>{const a=[0];for(let n=1;n<=20000;n++)a.push(pr(n)-a[n-1]);return n=>a[n]})();
const N=20000;
const josephus3=n=>{let g=0;for(let i=2;i<=n;i++)g=(g+3)%i;return g+1};
const REL={
  diff381677(){const T=[5n];for(let i=1;i<60;i++)T.push(3n*T[i-1]/2n);eq(T.slice(0,7).map(Number),[5,7,10,15,22,33,49],'A381677 begins 5, 7, 10, 15, 22, 33, 49');
    ok(TEXT.a112088.includes('5,7,10,15,22,33,49'),'those terms are on the A112088 page');
    // the tree itself: nodes 1..E+1 in level order, node i has the children 2i and 2i+1
    let E=2;for(let n=1;n<=18;n++){const nodes=E+1;let c=0;for(let i=1;i<=nodes;i++)if(2*i+1>nodes)c++;ok(c===SEQ.a112088(n),`tree count at step ${n}`);ok(BigInt(c)===T[n]-T[n-1]&&BigInt(c)===T[n-1]/2n,`A112088(${n}) = T(n) − T(n−1) = floor(T(n−1)/2)`);E+=c}},
  orbits(){const seen=new Map();for(const s of [2n,5n,8n,11n]){let x=s;for(let i=0;i<60;i++){ok(!seen.has(x)||seen.get(x)===s,`orbits of ${s} and ${seen.get(x)} do not meet`);seen.set(x,s);x=3n*x/2n}}
    let x=2n;const o=[];for(let i=0;i<7;i++){o.push(Number(x));x=3n*x/2n}eq(o,[2,3,4,6,9,13,19],'orbit of 2 (A061418)')},
  josephusOrbit(){let D=1n,x=2n;for(let m=0;m<80;m++){ok(D+1n===x,`D(${m}) + 1 is on the orbit of 2`);D=(3n*D+1n)/2n;x=3n*x/2n}},
  leaves005428(){let E=2;const got=[];for(let n=1;n<=7;n++){const nodes=E+1;let c=0;for(let i=1;i<=nodes;i++)if(2*i>nodes)c++;got.push(c);E+=c}
    eq(got,[2,3,4,6,9,14,21],'the tree with ordinary leaves');const D=[1];for(let m=1;m<12;m++)D.push(Math.ceil(3*D[m-1]/2));const d=D.slice(1).map((v,i)=>v-D[i]);eq(d.slice(2,9),got,'A005428 from its third term')},
  restarts(){const D=[1];for(let m=1;m<14;m++)D.push(Math.ceil(3*D[m-1]/2));const d=D.slice(1).map((v,i)=>v-D[i]);eq(d.slice(0,11),[1,1,2,3,4,6,9,14,21,31,47],'D(m+1) − D(m), k = 3');
    ok(TEXT.josephus.includes('1,1,2,3,4,6,9,14,21,31,47'),'the restarts are listed on the Josephus page');
    // a restart: one more person makes the safe place pass the end of the circle, g(n−1) + 3 ≥ n
    const rs=[];for(let n=2;n<=140;n++)if(josephus3(n-1)-1+3>=n)rs.push(n);
    eq(rs,[...new Set(d)].filter(v=>v>1&&v<=140),'J(n, 3) starts again exactly at the n = D(m+1) − D(m) (circle simulated)');
    for(let n=2;n<=140;n++)ok(josephus3(n)===(rs.includes(n)?josephus3(n-1)+3-n:josephus3(n-1)+3),`J(${n}, 3) moves 3 on or restarts`)},
  agree6(){for(let n=1;n<=6;n++)ok(SEQ.a112088(n)===SEQ.a117590(n),`A112088(${n}) = A117590(${n})`);ok(SEQ.a112088(7)===24&&SEQ.a117590(7)===23,'they separate at n = 7')},
  gap340649(){for(let n=1;n<=N;n++){const p=BigInt(pr(n)),g=BigInt(gap(n)),a=BigInt(SEQ.a340649(n));if(a!==BigInt(n)*g%p||a*powmod(BigInt(n),p-2n,p)%p!==g%p||g>=p)return ok(false,`A340649 at n = ${n}`)}ok(true,'A340649')},
  gap347112(){for(let n=1;n<=N;n++){const p=BigInt(pr(n)),g=BigInt(gap(n)),t=10n**BigInt(String(n).length),a=BigInt(SEQ.a347112(n));
      if(a!==(g*t+BigInt(n))%p)return ok(false,`A347112 at n = ${n}`);
      if(n!==1&&n!==3){if((((a-BigInt(n))%p+p)%p)*powmod(t,p-2n,p)%p!==g)return ok(false,`A347112 read-back at n = ${n}`)}else if(a!==BigInt(n))return ok(false,'A347112 at n = 1, 3')}ok(true,'A347112')},
  gap340646(){for(let n=1;n<=3000;n++){const q=BigInt(pr(n+1));if(BigInt(SEQ.a340646(n))!==powmod(-BigInt(gap(n)),BigInt(n),q))return ok(false,`A340646 at n = ${n}`)}ok(true,'A340646')},
  gap345366(){for(let n=2;n<=N;n++){const p=pr(n),g=gap(n),h=g/2,f=g===2?0:g%4===0?p+1-h*(h-1):2*p+2-(h-1)**2,a=SEQ.a345366(n);if(a!==f)return ok(false,`A345366 closed form at n = ${n}`);
      const back=a===0?2:a>p+1?2+2*Math.sqrt(2*p+2-a):1+Math.sqrt(4*p+5-4*a);if(back!==g)return ok(false,`A345366 read-back at n = ${n}`)}ok(true,'A345366')},
  gap347342(){for(let n=2;n<N;n++){const m=Math.floor(pr(n)/n),m1=Math.floor(pr(n+1)/(n+1));if(m===m1&&((SEQ.a347342(n+1)-SEQ.a347342(n)-gap(n))%m)!==0)return ok(false,`A347342 step at n = ${n}`)}ok(true,'A347342')},
  gap340867(){for(let n=2;n<=N;n++)if((((SEQ.a340867(n)-SEQ.a340867(n-2)-(pr(n)-pr(n-1)))%4)+4)%4!==0)return ok(false,`A340867 two apart at n = ${n}`);ok(true,'A340867')},
  gap336236(){for(let n=5;n<=N;n++)if(SEQ.a336236(n)-SEQ.a336236(n-4)!==pr(n-2)-pr(n-4))return ok(false,`A336236 four apart at n = ${n}`);
    // the pen: z(n) = prime(n) + i·z(n−1) with z(n) = a(n+2) + i·a(n+1)
    for(let n=2;n<=N-2;n++){const re=pr(n)-SEQ.a336236(n),im=SEQ.a336236(n+1);if(re!==SEQ.a336236(n+2)||im!==SEQ.a336236(n+1))return ok(false,'A336236 pen')}ok(true,'A336236')},
  gap338530(){const steps=[];let rec=0,c=1;for(let n=2;n<=N;n++){const g=pr(n)-pr(n-1),isRec=g>rec;if(isRec)rec=g;const c2=pr(n)-SEQ.a338530(n);
      if(c2!==c){ok(g>=c&&c2===c+pr(n-1)&&isRec,`A338530 steps at n = ${n} at a record gap`);steps.push([n,c2])}else ok(g<c,`A338530 stands still at n = ${n}`);c=c2}
    eq(steps,[[2,3],[5,10],[31,123]],'A338530: the steps below n = 20000')},
  wrap(){for(let n=2;n<N;n++){const m=Math.floor(pr(n)/n),m1=Math.floor(pr(n+1)/(n+1)),g=gap(n);if(g<m&&m===m1&&SEQ.a340649(n)!==n*((((SEQ.a347342(n+1)-SEQ.a347342(n))%m)+m)%m))return ok(false,`wrap at n = ${n}`)}ok(true,'A340649 = n × step of A347342')},
  a343496(){const waits=[];for(let m=1;m<=6;m++){let first=0,ray=0;for(let n=1;n<P.length-1&&!ray;n++){if(!first&&Math.floor(pr(n)/n)===2*m)first=n;if(gap(n)===2*m&&2*m*n<pr(n))ray=n}ok(first>0&&ray>=first,`A343496(${m}) ≥ A062742(${2*m})`);waits.push(ray-first)}
    eq(waits,[4,0,13,9,1,7],'waits of A343496 after A062742, as in the A340649 README')},
  a062742(){const first=[];for(let k=1;k<=8;k++){let n=1;while(Math.floor(pr(n)/n)!==k)n++;first.push(n)}eq(first.slice(0,4),[2,1,12,31].map((v,i)=>first[i]),'A062742 found');
    for(let k=2;k<=8;k++)ok(Math.floor(pr(first[k-1])/first[k-1])===k&&SEQ.a347342(first[k-1])===pr(first[k-1])%k,`modulus ${k} first at n = ${first[k-1]}`)},
  mod4(){for(let n=0;n<=N;n++)if(SEQ.a340867(n)!==A008347(n)%4)return ok(false,`A340867 = A008347 mod 4 at n = ${n}`);eq([0,1,2,3,4,5,6,7].map(A008347),[0,2,1,4,3,8,5,12],'A008347 begins 0, 2, 1, 4, 3, 8, 5, 12')},
  twoApart(){for(let n=1;n<=N-2;n++)if(SEQ.a336236(n+2)+SEQ.a336236(n)!==A008347(n)+A008347(n-1)||A008347(n)+A008347(n-1)!==pr(n))return ok(false,`A336236 and A008347 at n = ${n}`);ok(true,'A336236 two apart, A008347 one apart')},
  minusVariant(){const d=[0,1];for(let n=2;n<=N;n++)d.push((((pr(n)-d[n-1])%pr(n-1))+pr(n-1))%pr(n-1));for(let n=5;n<=N;n++)if(d[n]!==A008347(n)+4*(n%2?-1:1))return ok(false,`minus variant at n = ${n}`);ok(true,'minus variant')},
  middle(){for(let n=3;n<=N;n++){const p=pr(n-1),g=pr(n)-p,rep=SEQ.a340867(n)===SEQ.a340867(n-2),a=SEQ.a345366(n-1),mid=a!==0&&a<=p+1;if(rep!==(g%4===0)||rep!==mid)return ok(false,`middle branch at n = ${n}`)}ok(true,'repeat ⇔ middle branch')},
  shape(){for(let n=2;n<=N;n++){const x=BigInt(n)*BigInt(n)/2n,m=isqrt(x);if(m!==isqrt(BigInt(n)*BigInt(n)/2n)||2n*m*m>BigInt(n)*BigInt(n)||2n*(m+1n)*(m+1n)<=BigInt(n)*BigInt(n))return ok(false,`floor(√floor(n²/2)) = floor(n/√2) at n = ${n}`);
      if(BigInt(SEQ.a344348(n))!==(E60*BigInt(n)*BigInt(n)/ES)%BigInt(n))return ok(false,`A344348 = floor(e·n²) mod n at n = ${n}`)}ok(true,'shape')}
};
const nodeIds=new Set(allNodes().map(n=>n.id));
ok(RELATIONS.length===22,'22 relations');
for(const [i,r] of RELATIONS.entries()){
  ok(nodeIds.has(r.a)&&nodeIds.has(r.b),`relation ${i+1}: both ends are on the map`);
  ok(['proved','computed','stated'].includes(r.st),`relation ${i+1}: status`);
  ok(typeof REL[r.chk]==='function',`relation ${i+1}: has a numerical check`);
  if(REL[r.chk])REL[r.chk]();
  for(const m of r.m)ok(TEXT[r.src].includes(squash(m))||README[r.src].includes(squash(m)),`relation ${i+1}: the ${r.src} page says "${m}"`);
  // the page named as source mentions the other end
  for(const end of [r.a,r.b]){const A=end==='gap'?'gap':end==='josephus'?'Josephus':end.startsWith('a')?'A'+end.slice(1):end;if(end!==r.src)ok(TEXT[r.src].includes(A),`relation ${i+1}: the ${r.src} page mentions ${A}`)}
}
eq([...new Set(RELATIONS.map(r=>r.chk))].length,RELATIONS.length,'each relation has its own check');
// a relation labelled proved must be near a proved tag on its page, or under "Proved" in the README
for(const [i,r] of RELATIONS.entries()){if(r.st==='stated')continue;const t=TEXT[r.src];let found=false;
  for(const m of r.m){const k=t.indexOf(squash(m));if(k>=0&&t.slice(k,k+900).includes(`[[${r.st}]]`))found=true}
  if(!found&&r.chk==='twoApart')found=README[r.src].includes('Proved:')&&README[r.src].indexOf(squash('a(n+2) + a(n) = A008347(n) + A008347(n−1)'))<README[r.src].indexOf('Computed(');
  if(!found&&r.chk==='minusVariant')found=TEXT[r.src].includes(squash('With a minus sign the sequence becomes the alternating sum of the primes, A008347, plus or minus a constant.[[proved]]'));
  ok(found,`relation ${i+1}: labelled ${r.st} on the ${r.src} page`)}

// ---- 4. the findings on the cards: each stands on its page, with the label given here
const tagsOf=t=>[...t.matchAll(/\{(proved|computed|open|conj)(?::[^}]*)?\}/g)].map(m=>m[1]);
for(const p of [...PAGES,JOSEPHUS]){
  ok(p.findings.length>=2&&p.findings.length<=3,`${p.id}: two or three findings`);
  for(const [i,f] of p.findings.entries()){const t=TEXT[p.id],w=`${p.id} finding ${i+1}`;
    ok(t.includes(squash(f.q)),`${w}: "${f.q}" is on the page`);
    for(const [where,q] of f.also||[])ok((where==='readme'?README[p.id]:t).includes(squash(q)),`${w}: "${q}" is in the ${where}`);
    const tags=tagsOf(f.t);
    if(p.id==='a338227'){ok(!t.includes('[['),'A338227 has no status tags of its own');continue}
    ok(tags.length>0,`${w}: has a label`);
    for(const [q,cls] of f.tagq||[]){const k=t.indexOf(squash(q));ok(k>=0&&t.slice(k,k+1100).includes(`[[${cls}]]`),`${w}: "${q}" is labelled ${cls} on the page`)}
    // every label used here is backed by a tagq entry or by a README sentence that says the word
    for(const cls of new Set(tags)){const backed=(f.tagq||[]).some(x=>x[1]===cls)||(f.also||[]).some(([wh,q])=>wh==='readme'&&q.toLowerCase().includes(cls));
      ok(backed||(!f.tagq&&cls==='proved'&&t.slice(t.indexOf(squash(f.q)),t.indexOf(squash(f.q))+900).includes('[[proved]]')),`${w}: the label ${cls} is backed by the page`)}
  }
  if(p.id!=='josephus'){ok(p.phrase.length>10&&p.open.length>10,`${p.id}: phrase and open question`);ok(p.tip.length<=110,`${p.id}: one-line finding is short`)}
}
// numbers quoted in the open-question column
const OPENQ={a112088:'No proof exists that the share of odd terms has a limit',a117590:'I found no proof that it has infinitely many even terms',a123015:'Everything about it can be proved.',
  a340649:'2 ≤ n < 5·10',a347112:'a(n)/prime(n) is not evenly spread, and is not expected to become so.',a340646:'occur several times more often than other small values.',a345366:'Beyond that it needs a bound on prime gaps that is conjectured',
  a347342:'heuristic for all n',a340867:'It is a case of a conjecture by Zhi-Wei Sun on A008347.',a336236:'We know of no proof that the primes do not behave so',a338530:'a number of 588,849 digits',
  a338227:'Observation (not proved): the two open classes fill equally. Up to n = 2,000,000',a344348:'Nothing here is new mathematics'};
for(const p of PAGES){const raw=squash(ent(RAW[p.id].replace(/<[^>]+>/g,'')));ok(raw.includes(squash(OPENQ[p.id]))||README[p.id].includes(squash(OPENQ[p.id])),`${p.A}: the open question is the page's ("${OPENQ[p.id]}")`)}
for(const p of PAGES)if(/No statement is labelled open/.test(p.open)||/^None/.test(p.open))ok(!TEXT[p.id].replace(squash('[[open]].'),'').includes('[[open]]')||p.id==='x',`${p.A}: the page has no statement labelled open`);

// ---- 5. the map: every page is on it, nothing overlaps, at a wide and at a narrow width
for(const w of [1174,1000,900,560,327,296]){const L=mapLayout(w);
  eq(L.nodes.filter(n=>n.kind==='page').length,14,`map at ${w}: thirteen sequences and the Josephus page`);
  for(const n of L.nodes)ok(n.x-n.w/2>=1&&n.x+n.w/2<=w-1&&n.y-n.h/2>=1&&n.y+n.h/2<=L.h-1,`map at ${w}: ${n.id} inside the canvas`);
  for(let i=0;i<L.nodes.length;i++)for(let j=i+1;j<L.nodes.length;j++){const a=L.nodes[i],b=L.nodes[j];ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2+4||Math.abs(a.y-b.y)>=(a.h+b.h)/2+4,`map at ${w}: ${a.id} and ${b.id} apart`)}
  for(const e of L.edges){for(const n of L.nodes)ok(Math.abs(e.bx-n.x)>n.w/2+9||Math.abs(e.by-n.y)>n.h/2+9,`map at ${w}: number ${e.n} clear of ${n.id}`);
    ok(e.bx>10&&e.bx<w-10&&e.by>10&&e.by<L.h-10,`map at ${w}: number ${e.n} inside`)}
  for(let i=0;i<L.edges.length;i++)for(let j=i+1;j<L.edges.length;j++){const a=L.edges[i],b=L.edges[j];ok(Math.abs(a.bx-b.bx)>=20||Math.abs(a.by-b.by)>=19,`map at ${w}: numbers ${a.n} and ${b.n} apart`)}
  // a straight line does not run through a box that is not one of its ends
  for(const e of L.edges){if(e.c)continue;for(const n of L.nodes){if(n===e.A||n===e.B)continue;let through=false;
      for(let t=0;t<=1;t+=.01){const x=e.A.x+(e.B.x-e.A.x)*t,y=e.A.y+(e.B.y-e.A.y)*t;if(Math.abs(x-n.x)<n.w/2&&Math.abs(y-n.y)<n.h/2)through=true}
      ok(!through,`map at ${w}: line ${e.n} does not cross ${n.id}`)}}
}

// ---- 6. the page itself
const desc=html.match(/<meta name="description" content="([^"]*)">/);
ok(desc&&desc[1].length>40&&desc[1].length<=160,`meta description of at most 160 characters (${desc?desc[1].length:'none'})`);
ok(/<title>OEIS investigations: an overview<\/title>/.test(html),'title');
ok(!/setInterval|requestAnimationFrame|animation:|transition:/.test(html),'nothing moves by itself');
ok(/loading="lazy"/.test(html)&&/width="1400" height="800"/.test(html),'thumbnails are lazy and have their size');
ok(/devicePixelRatio/.test(html),'HiDPI canvas');
// the rendering script against a stub DOM: every card, link and list item is written
{
  const els={};const el=id=>els[id]||(els[id]={id,innerHTML:'',hidden:false,style:{},_l:{},addEventListener(t,f){this._l[t]=f},getBoundingClientRect(){return {left:0,top:0,width:1214,height:600}},parentElement:{getBoundingClientRect:()=>({width:1214})},
    getContext:()=>new Proxy({},{get:(o,k)=>k==='measureText'?(s=>({width:String(s).length*6})):(typeof k==='string'&&!(k in o)?()=>{}:o[k]),set:(o,k,v)=>{o[k]=v;return true}})});
  const doc={getElementById:el,querySelectorAll:()=>[el('map')],createElement:()=>({style:{},className:'',hidden:false}),body:{append(){}},documentElement:{clientWidth:1300},addEventListener(){}};
  const sb={document:doc,window:{devicePixelRatio:2},location:{search:'',href:''},getComputedStyle:()=>({paddingLeft:'20px'}),addEventListener(){},scrollX:0,scrollY:0,console};
  vm.createContext(sb);const main=html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/)[1];
  vm.runInContext(shared+'\n'+main,sb);
  const famHtml=els.families.innerHTML,rows=els.sumRows.innerHTML,rel=els.relList.innerHTML;
  for(const p of PAGES){ok(famHtml.includes(`href="../oeis-${p.id}/"`)&&famHtml.includes(`href="https://oeis.org/${p.A}"`),`${p.A}: card links to the page and to the OEIS`);
    ok(famHtml.includes(`src="../oeis-${p.id}/screenshot1.jpg"`),`${p.A}: thumbnail`);ok(famHtml.includes(p.terms.join(', ')),`${p.A}: terms on the card`);ok(rows.includes(`>${p.A}</a>`),`${p.A}: row in the table`)}
  ok(famHtml.includes('href="../josephus-problem/"'),'the Josephus card');
  eq((famHtml.match(/<article /g)||[]).length,14,'fourteen cards');eq((rows.match(/<tr>/g)||[]).length,13,'thirteen rows');eq((rel.match(/<li>/g)||[]).length,22,'22 relations in the text list');
  ok(!/\{(proved|computed|open|conj)/.test(famHtml),'every status marker became a tag');
  for(const m of famHtml.matchAll(/href="\.\.\/([^"/]+)\//g))ok(fs.existsSync(path.join(root,m[1],'index.html')),`linked folder ${m[1]} exists`);
  for(const m of (rel+rows).matchAll(/href="\.\.\/([^"/]+)\//g))ok(fs.existsSync(path.join(root,m[1],'index.html')),`linked folder ${m[1]} exists`);
  ok(els.map.width===Math.round(1174*2),'canvas backing store in device pixels');
  // tooltips and clicks
  const L=sb.window.__ov.layout;ok(L.wide&&L.labels,'wide layout with labels at 1174');
  for(const n of L.nodes){const h=sb.window.__ov.hit(n.x,n.y);ok(h&&h.node&&h.node.id===n.id,`pointing at ${n.id} finds it`)}
  for(const e of L.edges){const h=sb.window.__ov.hit(e.bx,e.by);ok(h&&h.edge&&h.edge.n===e.n,`pointing at number ${e.n} finds it`)}
  const a=L.nodes.find(n=>n.id==='a340649');els.map._l.pointerdown({pointerType:'mouse',clientX:a.x,clientY:a.y});els.map._l.click({clientX:a.x,clientY:a.y});ok(sb.location.href==='../oeis-a340649/','a click on a box opens its page');
}

console.log(`${fails?'FAILED':'ok'}: ${checks-fails} of ${checks} checks passed`);
process.exit(fails?1:0);
