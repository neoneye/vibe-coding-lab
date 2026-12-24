// Run the standalone page and verify the actual displacement connections it draws.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const elements = new Map();
const connections = [];
let path = [];
const context2d = new Proxy({
  beginPath() { path = []; },
  moveTo(x,y) { path.push([x,y]); },
  lineTo(x,y) { path.push([x,y]); },
  stroke() { if (this.strokeStyle === '#526e90') connections.push([...path]); }
}, { get: (target, key) => target[key] ?? (() => {}), set: (target, key, value) => (target[key] = value, true) });
for (const match of html.matchAll(/<(input|select|canvas|[a-z]+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)) {
  const [, tag, attrs, id] = match;
  const attr = name => attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '';
  let value = attr('value');
  if (tag === 'select') {
    const body = html.slice(match.index + match[0].length).split('</select>')[0];
    const options = [...body.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)];
    const chosen = options.find(m => /\bselected\b/.test(m[1])) ?? options[0];
    if (chosen) value = chosen[1].match(/value="([^"]*)"/)?.[1] ?? chosen[2];
  }
  elements.set(id, { value, min: attr('min'), max: attr('max'), checked: /\bchecked\b/.test(attrs), textContent: '', innerHTML: '', add() {}, setPointerCapture() {}, getBoundingClientRect: () => ({width: 1000, height: 500, left:0, top:0}), getContext: () => context2d });
}
const sandbox = vm.createContext({document: {getElementById: id => elements.get(id), createElement: () => ({getContext: () => context2d})}, window: {addEventListener() {}}, devicePixelRatio: 1, Option: function() {}, console: {...console, assert: (condition, message) => assert.ok(condition, message)}});
// The page's own script is the longest one; build_gallery.py adds a one-line folder-address script to the head.
vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0], sandbox);

assert.ok(!html.includes('greenShow') && !html.includes('drawGreen'), 'Unrequested overlays removed');
assert.match(elements.get('pellInfo').textContent, /u=24, v=17/);
assert.match(elements.get('pellInfo').textContent, /generalized Pell/);
const evaluate = code => vm.runInContext(code, sandbox);
const directions = evaluate('pell.map(p => [...p])');
assert.equal(directions.length, 14);
assert.deepEqual(Array.from(directions.slice(0,7), p => Array.from(p)), [[7,5],[17,12],[41,29],[99,70],[239,169],[577,408],[1393,985]]);
for (let i=0;i<directions.length;i++) {
  const [u,v] = directions[i];
  assert.ok([1,2].includes(Math.abs(u*u-2*v*v)));
  connections.length = 0;
  elements.get('pell').value = String(i);
  elements.get('pell').onchange();
  const N = Math.min(10000, Math.max(500, u*4));
  const expected = [];
  for (let n=2;n+u<=N;n++) {
    const a=evaluate(`exact(${n})`), b=evaluate(`exact(${n+u})`);
    if (Math.abs(a.a/a.m-b.a/b.m)<.15) expected.push([n,n+u,a.a/a.m,b.a/b.m]);
  }
  assert.equal(connections.length, expected.length, `Every eligible pair connected for u=${u}`);
  connections.forEach((line,j) => {
    const [n,next,y0,y1] = expected[j];
    const target=[[62+n/N*912,457-y0*440],[62+next/N*912,457-y1*440]];
    assert.equal(line.length,2);
    line.forEach((point,k)=>point.forEach((value,axis)=>assert.ok(Math.abs(value-target[k][axis])<1e-8)));
  });
  if(u===24) {
    // Both annotated paths plus many other parallel chains, with no chosen anchors.
    for (const n0 of [84,118]) for(let t=0;t<12;t++)
      assert.ok(expected.some(([n,next])=>n===n0+24*t&&next===n0+24*(t+1)));
    assert.ok(new Set(expected.map(([n])=>n%24)).size>20);
    assert.ok(expected.length>300);
  }
}
connections.length=0;
elements.get('links').checked=false;
elements.get('links').onchange();
assert.equal(connections.length,0,'Connection toggle disables all links');
elements.get('links').checked=true;
for(let i=0;i<3;i++) {
  elements.get('preset').value=String(i);
  elements.get('preset').onchange();
  const count=[21,26,41][i];
  assert.equal(elements.get('matches').textContent, `${count}/${count}`);
}
for(const limit of [250,1000,100000]) {
  elements.get('limit').value=String(limit);
  elements.get('limit').onchange();
}
console.log('Passed: all 14 displacement directions, annotated and parallel chains, wrap filtering, connection toggle, original polynomial examples, and range changes.');

// Mirror symmetry: exact integer checks for every index at every supported scale.
const symmetryScales = evaluate('symmetryScales');
const exactFn = evaluate('exact');
for(const [p,q] of symmetryScales){
  assert.equal(BigInt(p)**2n-2n*BigInt(q)**2n,1n);
  for(let n=2;n<q;n++){
    const k=Number(BigInt(p)*BigInt(n)%BigInt(q));
    assert.equal(Number(BigInt(p)*BigInt(k)%BigInt(q)),n);
    if(k<2)continue;
    const a=exactFn(n),b=exactFn(k);
    if(a.a!==0&&b.a!==0)assert.equal(a.a,b.a);
    const h=Math.floor(p*n/q),hp=Math.floor(p*k/q);
    assert.equal(hp,2*q*n-p*h);
    assert.equal(2*n*n-h*h,2*k*k-hp*hp);
  }
}
assert.equal(elements.get('symmetryPrimeCount').textContent,'5,551 / 5,552');
assert.equal(elements.get('symmetryEqualCount').textContent,'80,743 / 80,779');
assert.equal(elements.get('symmetryExceptionCount').textContent,'36');
assert.equal(elements.get('symmetryPairInfo').textContent,'');assert.equal(elements.get('symmetryPairInfo').hidden,true);
elements.get('symmetrySwap').onclick();
assert.equal(elements.get('symmetryIndex').value,'21096');
elements.get('symmetrySwap').onclick();
assert.equal(elements.get('symmetryIndex').value,'20140');
elements.get('symmetryMode').value='ideal';
elements.get('symmetryMode').onchange();
assert.match(elements.get('symmetryPairError').textContent,/0\.0000e\+0/);
elements.get('symmetryBoundary').onclick();
assert.equal(elements.get('symmetryIndex').value,'53062');
assert.match(elements.get('symmetryPairInfo').textContent,/Boundary exception/);
assert.match(elements.get('symmetryPairRows').innerHTML,/<th>a\(n\)<\/th><td>2<\/td><td>0<\/td>/);
assert.doesNotMatch(elements.get('symmetryPairRows').innerHTML,/·/);
assert.match(elements.get('symmetryPairRows').innerHTML,/<th>Is a\(n\) prime\?<\/th><td>prime<\/td><td>not prime<\/td>/);
elements.get('symmetryIndex').value='33461';
elements.get('symmetryIndex').oninput();
assert.equal(elements.get('symmetrySwap').disabled,true);
assert.match(elements.get('symmetryPairInfo').textContent,/outside the sequence/);
for(const n of ['', '1','80782','2.5','Infinity']){
  elements.get('symmetryIndex').value=n;
  elements.get('symmetryIndex').oninput();
  assert.notEqual(elements.get('symmetryInputError').textContent,'');
  assert.equal(evaluate('symmetrySelected'),33461);
}
elements.get('symmetryReset').onclick();
elements.get('symmetryNextPrime').onclick();
assert.equal(evaluate('symmetryState.points[symmetrySelected].prime'),true);
for(let i=0;i<symmetryScales.length;i++){
  elements.get('symmetryScale').value=String(i);
  elements.get('symmetryScale').onchange();
  const q=symmetryScales[i][1];
  assert.equal(Number(elements.get('symmetryIndex').max),q-1);
  assert.ok(evaluate('symmetrySelected')>=2&&evaluate('symmetrySelected')<q);
  for(const filter of ['all','exceptions','prime']){
    elements.get('symmetryFilter').value=filter;elements.get('symmetryFilter').onchange();
    assert.equal(evaluate('symmetryVisible.every(d => d.n >= 2 && d.n < symmetryState.q)'),true);
  }
}
elements.get('symmetryReset').onclick();
elements.get('symmetryZoom').value='pair';elements.get('symmetryZoom').onchange();
assert.ok(evaluate('symmetryMeta.xmax-symmetryMeta.xmin')<.06);
assert.equal(evaluate('symmetryMeta.xmin'),evaluate('symmetryMeta.ymin'));
assert.equal(evaluate('symmetryMeta.rr-symmetryMeta.l'),evaluate('symmetryMeta.b-symmetryMeta.t'));
elements.get('symmetryCanvas').onkeydown({key:'ArrowRight',preventDefault(){}});
assert.equal(elements.get('symmetryIndex').value,'20141');
elements.get('symmetryReset').onclick();
const pointer=evaluate('({clientX:symmetryMeta.X(21096/symmetryState.q),clientY:symmetryMeta.Y(symmetryState.points[21096].a/symmetryState.points[21096].m),button:0,pointerId:1})');
elements.get('symmetryCanvas').onpointerdown(pointer);
elements.get('symmetryCanvas').onpointerup();
assert.equal(elements.get('symmetryIndex').value,'21096');
// Custom (non-Pell) q: p = round(q√2), pairing not an involution, symmetry visibly breaks.
const scale=elements.get('symmetryScale'),custom=elements.get('symmetryCustomQ');
custom.value='1000';custom.onchange();
assert.equal(scale.value,'custom');
assert.equal(evaluate('symmetryState.p'),1414);
assert.match(elements.get('symmetryIdentity').textContent,/p² − 2q² = −604 ≠ 1/);
assert.equal(Number(elements.get('symmetryIndex').max),999);
assert.ok(evaluate('symmetryState.involutive')<998);
elements.get('symmetrySmaller').onclick();
assert.equal(evaluate('symmetryState.q'),408);
custom.value='1000';custom.onchange();
elements.get('symmetryLarger').onclick();
assert.equal(evaluate('symmetryState.q'),2378);
custom.value='80782';custom.onchange();
assert.equal(evaluate('symmetryState.p'),114243);
assert.equal(elements.get('symmetryEqualCount').textContent,'80,743 / 80,779');
for(const bad of ['2','3000001','12.5','']){
  custom.value=bad;custom.onchange();
  assert.notEqual(elements.get('symmetryInputError').textContent,'');
  assert.equal(evaluate('symmetryState.q'),80782);
}
scale.value='7';scale.onchange();
assert.equal(elements.get('symmetryCustomQ').value,'2744210');
assert.equal(elements.get('symmetryLarger').disabled,true);
elements.get('symmetryReset').onclick();
assert.equal(elements.get('symmetryIndex').value,'20140');
assert.equal(evaluate('symmetryState.q'),80782);
console.log('Passed: Pell mirror invariants, full-scale counts, custom q, paired values, ideal reflection, boundaries, out-of-domain partners, validation, scales, filters, zoom, keyboard, and pointer selection.');

// Section 07: closed form via A087056, wrapped zeros, and unit orbits.
elements.get('limit').value='100000';elements.get('limit').onchange();
assert.equal(elements.get('closedCount').textContent,'99,999 / 99,999');
assert.equal(elements.get('wrapCount').textContent,'19');
assert.match(elements.get('wrapList').textContent,/2, 4, 7, 12, 24, 41, 70, 140, 239, 408, 816, 1,393, 2,378, 4,756, 8,119, 13,860, 27,720, 47,321, 80,782/);
for(let n=2;n<=3000;n++){
  const c=evaluate(`closedForm(${n})`),d=exactFn(n);
  assert.equal(c.a,d.a,`closed form n=${n}`);
}
const orbitCells=()=>[...elements.get('orbitRows').innerHTML.matchAll(/<tr>(.*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>([^<]*)<\/td>/g)].map(m=>m[1]));
let rows=orbitCells();
assert.equal(rows.length,7);
assert.ok(rows.every(r=>r[4]==='3,719'),'a(n) repeats along the orbit of 20140');
assert.ok(rows.every(r=>r[3]===rows[0][3]),'D is invariant along the orbit');
elements.get('orbitWrap').onclick();
rows=orbitCells();
assert.deepEqual(rows.slice(0,3).map(r=>r[1]),['4','22','128']);
assert.deepEqual(rows.map(r=>r[4]),['0','2','2','2','2','2','2']);
elements.get('orbitN').value='1';elements.get('orbitN').oninput();
assert.notEqual(elements.get('orbitError').textContent,'');
console.log('Passed: closed form via A087056, wrapped zeros, unit-orbit repeats and validation.');

// Section 07 example: one prime value at both mirror indices.
assert.equal(exactFn(71770).a,5449);assert.equal(exactFn(8674).a,5449);
assert.equal(114243*71770%80782,8674);
assert.equal(evaluate('prime(5449)'),true);
console.log('Passed: mirror example a(71770) = a(8674) = 5449.');

// Section 02 hover tooltip: nearest visible point, its values and primality.
elements.get('limit').value='1000';elements.get('limit').onchange();
const tipAt=n=>{const d=evaluate(`data[${n}-2]`);const pt=evaluate(`({x:landMeta.X(${n}),y:landMeta.Y(val(data[${n}-2],$('mode').value))})`);
  for(const id of ['landTip','landMark'])elements.get(id).style??={};elements.get('landTip').offsetWidth=150;elements.get('landTip').offsetHeight=100;
  elements.get('land').parentElement={getBoundingClientRect:()=>({left:0,top:0,width:1000,height:500})};
  elements.get('land').onpointermove({clientX:pt.x,clientY:pt.y});return d};
let d=tipAt(997);
assert.equal(elements.get('landTip').hidden,false);
// Two lines, each with its verdict: "n = 997 prime" and "a(n) = … prime / not prime".
assert.match(elements.get('landTip').innerHTML,new RegExp(`^<span>n =</span> 997 <b class="tip-verdict gold">prime</b><br><span>a\\(n\\) =</span> ${d.a} <b class="tip-verdict ${d.prime?'gold">prime':'blue">not prime'}</b><br><span>x</span>`));
assert.doesNotMatch(elements.get('landTip').innerHTML,/ is</);
// The hovered point is ringed: the marker sits exactly on its plotted position.
{const pt=evaluate('({x:landMeta.X(997),y:landMeta.Y(val(data[995],"raw"))})');
assert.equal(elements.get('landMark').hidden,false);
assert.equal(elements.get('landMark').style.left,pt.x+'px');assert.equal(elements.get('landMark').style.top,pt.y+'px');}
elements.get('mode').value='norm';
d=tipAt(500);
assert.match(elements.get('landTip').innerHTML,new RegExp(`y</span> ${(d.a/d.m).toFixed(4)} <span>\\(a\\(n\\)/m\\)`));
elements.get('land').onpointermove({clientX:5,clientY:5});
assert.equal(elements.get('landTip').hidden,true);
assert.equal(elements.get('landMark').hidden,true);
elements.get('mode').value='raw';
console.log('Passed: landscape hover tooltip.');

// Section 02 "Color yellow when n is prime": colors and the Yellow-only filter follow the index.
elements.get('limit').value='250';elements.get('limit').onchange();
// Record the dots drawn on the landscape chart.
vm.runInContext('var __dots=[];var __dot=dot;dot=function(c,x,y,p,r){if(c===landMeta)__dots.push([x,p]);return __dot(c,x,y,p,r)}',sandbox);
elements.get('overlay').checked=false;
elements.get('colorBy').value='n';elements.get('filter').value='all';elements.get('colorBy').oninput();
let dots=evaluate('__dots.map(d=>[d[0],d[1]])');
assert.equal(dots.length,249);
assert.ok(dots.every(([n,p])=>p===evaluate(`prime(${n})`)),'yellow exactly at prime n');
assert.equal(elements.get('landLegendYes').textContent,'● Prime index n');
vm.runInContext('__dots.length=0',sandbox);
elements.get('filter').value='prime';elements.get('mode').oninput();
dots=evaluate('__dots.map(d=>[d[0],d[1]])');
assert.equal(dots.length,53,'53 primes from 2 to 250');
// The counters follow the coloring: 53 prime indices among the 249 terms n = 2..250.
assert.equal(elements.get('countTag').textContent,'Prime indices n');
assert.equal(elements.get('count').textContent,'53 / 249');
assert.equal(elements.get('density').textContent,(100*53/249).toFixed(2)+'%');
elements.get('colorBy').value='a';elements.get('filter').value='all';elements.get('colorBy').oninput();
assert.equal(elements.get('landLegendYes').textContent,'● Prime output a(n)');
assert.equal(elements.get('countTag').textContent,'Prime-valued terms');
assert.equal(elements.get('count').textContent,evaluate('data.filter(d=>d.prime).length')+' / 249');
elements.get('overlay').checked=true;
console.log('Passed: color by prime index n.');

// Section 01: a(n)/m is the doubled Sacks angle of x(n) = floor(n²/2), within 1/m (circularly).
for(let n=4;n<=20000;n++){
  const d=exactFn(n),sacks=(2*(Math.sqrt(d.x)-d.m))%1,diff=Math.abs(((d.a/d.m-sacks)%1+1.5)%1-0.5);
  assert.ok(diff*d.m<=1+1e-6,`Sacks angle n=${n}`);
}
console.log('Passed: a(n)/m is the doubled Sacks angle of floor(n²/2).');

// Section 01 spirals: geometry, coloring, overlays and hover.
evaluate('drawSpirals()');
// Sacks: squares sit on the ray to the right, half-integers of sqrt on the ray to the left.
let P=evaluate('sacksMeta');
const [sx,sy]=evaluate('sacksXY(1600,sacksMeta)');assert.ok(sx>P.cx&&Math.abs(sy-P.cy)<1e-6,'squares on the right ray');
const [px2,py2]=evaluate('sacksXY(1640.25,sacksMeta)');assert.ok(px2<P.cx&&Math.abs(py2-P.cy)<1e-6,'(k+1/2)^2 on the left ray');
// A338227 spiral: radius m/mMax·R, angle 2π·a(n)/m.
const sp=evaluate('spiralMeta');
const d20=evaluate('spiralPts.find(d=>d.n===2000)');
const [ax,ay]=evaluate('spiralXY(spiralPts.find(d=>d.n===2000),spiralMeta)');
assert.ok(Math.abs(Math.hypot(ax-sp.cx,ay-sp.cy)-d20.m/sp.mMax*sp.R)<1e-6);
assert.ok(Math.abs(((Math.atan2(sp.cy-ay,ax-sp.cx)/(2*Math.PI)+1)%1)-d20.a/d20.m)<1e-9);
elements.get('spiralColor').value='n';elements.get('spiralColor').onchange();
assert.equal(evaluate('spiralPts.filter(spiralYellow).length'),evaluate('spiralPts.filter(d=>prime(d.n)).length'));
elements.get('spiralColor').value='a';elements.get('spiralColor').onchange();
// Hover: the point under the cursor is reported.
for(const id of ['spiralTip','sacksTip','spiralMark','sacksMark'])elements.get(id).style??={};
elements.get('spiralCanvas').onpointermove({clientX:ax,clientY:ay});
assert.equal(elements.get('spiralTip').hidden,false);
assert.match(elements.get('spiralTip').innerHTML,/^<span>n =<\/span> 2,000 <b class="tip-verdict blue">not prime<\/b><br><span>a\(n\) =<\/span> /);
assert.equal(elements.get('spiralMark').hidden,false);assert.equal(elements.get('spiralMark').style.left,ax+'px');
elements.get('sacksCanvas').onpointermove({clientX:evaluate('sacksXY(1601,sacksMeta)')[0],clientY:evaluate('sacksXY(1601,sacksMeta)')[1]});
assert.match(elements.get('sacksTip').innerHTML,/k<\/span> 1,601 /);
console.log('Passed: Sacks spiral and A338227 spiral geometry, coloring and hover.');

// Section 02 unskewed modes: rows at {n·p/q}; prime n use phi(q) rows.
elements.get('limit').value='10000';elements.get('limit').onchange();
for(const [mode,q,phi,lo] of [['shear12',12,4,1000],['shear70',70,24,3000],['shear408',408,128,3000]]){
  elements.get('mode').value=mode;elements.get('mode').oninput();
  const r=evaluate(`(()=>{let worst=0;const rows=new Set();for(const d of data){if(d.n<${lo})continue;const y=val(d,'${mode}'),k=Math.round(y*${q})%${q};worst=Math.max(worst,Math.abs(((y-k/${q})+.5)%1-.5)*${q});if(d.nprime)rows.add(k)}return {worst,rows:rows.size}})()`);
  assert.ok(r.worst<0.2,`${mode}: points sit on rows (${r.worst})`);
  assert.equal(r.rows,phi,`${mode}: prime n fill phi(q) rows`);
  assert.equal(elements.get('landNote').hidden,false);
}
elements.get('mode').value='raw';elements.get('mode').oninput();
assert.equal(elements.get('landNote').hidden,true);
console.log('Passed: unskewed landscape modes.');

// Unskewed note: mirror explanation and row groups.
elements.get('mode').value='shear70';elements.get('mode').oninput();
assert.match(elements.get('landNote').innerHTML,/groups of 2, 3, 2, 1, 4 \| 4, 1, 2, 3, 2\./);
assert.match(elements.get('landNote').innerHTML,/odd multiples of 5 or 7/);
assert.match(elements.get('landNote').innerHTML,/Row 35 = 5·7 lies on the line/);
elements.get('mode').value='shear12';elements.get('mode').oninput();
assert.match(elements.get('landNote').innerHTML,/groups of 1, 2, 1; the middle group \(k = 5, 7\) straddles/);
assert.match(elements.get('landNote').innerHTML,/odd multiples of 3\./);
elements.get('mode').value='shear408';elements.get('mode').oninput();
assert.match(elements.get('landNote').innerHTML,/128 of 408/);
assert.doesNotMatch(elements.get('landNote').innerHTML,/groups of/);
elements.get('mode').value='raw';elements.get('mode').oninput();
console.log('Passed: unskewed mirror note.');

// Section 07: the exact parity-branch deviation a(n)/m − {n√2} = (r² + 2(h mod 2)r + (h mod 2) − 2(n mod 2))/(4m).
{const worst=evaluate(`(()=>{let w=0;for(const d of data){if(d.a===0)continue;const h=Math.floor(d.n*S),r=d.n*S-h;
  const rhs=(r*r+2*(h%2)*r+(h%2)-2*(d.n%2))/(4*d.m);w=Math.max(w,Math.abs(d.a/d.m-r-rhs)*d.m)}return w})()`);
assert.ok(worst<1e-6,`parity-branch formula (${worst})`);
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
assert.match(html,/What the unskewed view and the spirals add/);
// q = 12 rows hold n ≡ 5k (mod 12), since 17·5 ≡ 1.
for(let k=0;k<12;k++)assert.equal((17*((5*k)%12))%12,k);}
console.log('Passed: parity-branch deviation formula.');

// Section 07: value criterion, wrapped-zero list, parity lemma and the mod 8 rule for prime outputs.
{const isqrt=x=>{let r=Math.floor(Math.sqrt(x));while(r*r>x)r--;while((r+1)*(r+1)<=x)r++;return r};
const isNorm=k=>{for(let f=2;f*f<=k;f++){let e=0;while(k%f===0){k/=f;e++}if((f%8===3||f%8===5)&&e%2)return false}return !(k>1&&(k%8===3||k%8===5))};
const isPrime=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
const N=1000000,B=2000,seen=new Uint8Array(B),wraps=[],c8=[[0,0,0,0],[0,0,0,0]];
for(let n=2;n<=N;n++){const x=Math.floor(n*n/2),m=isqrt(x),a=x%m,h=isqrt(2*n*n),D=2*n*n-h*h;
  if(a<B)seen[a]=1;
  if(n<=300000&&Math.floor((D+1)/4)===m)wraps.push(n);
  if(h%2)assert.equal(a%2,0,`h odd gives even a(${n})`);
  else if(a>0){const b=h/2;
    if(n%2===0)assert.equal(a,2*(n/2)**2-b*b);
    else{assert.equal(a,(n*n-1)/2-b*b);assert.ok(a%4===0||a%4===3);assert.equal(2*a+1,n*n-2*b*b)}}
  if(n<=200000&&a>2&&isPrime(a))c8[n%2][(a%8-1)/2]++}
for(let v=1;v<B;v++)assert.equal(!!seen[v],[4*v-1,4*v,4*v+1,4*v+2].some(isNorm),`value criterion at v=${v}`);
// Wrapped zeros: q (A001542), 2q, and A002315.
const want=new Set();for(let p=3,q=2;q<=300000;[p,q]=[3*p+4*q,2*p+3*q]){want.add(q);if(2*q<=300000)want.add(2*q)}
for(let x=7,y=5;x<=300000;[x,y]=[3*x+4*y,2*x+3*y])want.add(x);
assert.deepEqual(wraps,[...want].sort((a,b)=>a-b));
// Odd primes: p occurs iff p or 2p+1 is a norm; none ≡ 5 (mod 8); every prime ≡ ±1 occurs.
const occ=[0,0,0,0],all=[0,0,0,0];
for(let p=3;p<B;p++)if(isPrime(p)){assert.equal(!!seen[p],isNorm(p)||isNorm(2*p+1),`prime rule at ${p}`);if(p<1500){all[(p%8-1)/2]++;if(seen[p])occ[(p%8-1)/2]++}}
assert.deepEqual(all,[55,60,61,62]);assert.deepEqual(occ,[55,25,0,62]);
// Even n: only residues 1 and 7. Odd n: only 3 and 7.
assert.equal(c8[0][1]+c8[0][2]+c8[1][0]+c8[1][2],0);assert.ok(c8[0][0]>0&&c8[0][3]>0&&c8[1][1]>0&&c8[1][3]>0);
// The live table on the page (default Maximum index) follows the same rule.
const rows=[...elements.get('mod8Rows').innerHTML.matchAll(/<tr>(.*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>([^<]*)<\/td>/g)].map(m=>m[1]));
assert.equal(rows.length,2);assert.equal(rows[0][2],'0');assert.equal(rows[0][3],'0');assert.equal(rows[1][1],'0');assert.equal(rows[1][3],'0');
assert.notEqual(rows[0][1],'0');assert.notEqual(rows[1][2],'0');
assert.match(elements.get('mod8Note').textContent,/h odd, 2 ≤ n ≤ [\d,]+: 0\./);
// Heuristic odd/even ratio: product of local factors is near 0.498.
let P=1;const L=1000000,sv=new Uint8Array(L).fill(1);for(let i=3;i<L;i+=2)if(sv[i]){for(let j=i*i;j<L;j+=2*i)sv[j]=0;P*=(i%8===3||i%8===5)?(i*i-i-1)/(i*i-1):(i*i-i+1)/((i-1)*(i-1))}
assert.ok(Math.abs(P-0.498)<0.001,`local ratio product ${P}`);}
console.log('Passed: value criterion, wrapped-zero list, parity lemma, mod 8 prime rule.');

// Section 02 Points picker: color primes by distance to the previous / next prime.
{const E=id=>elements.get(id);
E('limit').value='250';E('limit').onchange();E('overlay').checked=false;E('mode').value='raw';
const want={2:'#ffda56',4:'#75ed91',6:'#ff5d5d'},isP=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
const prevGap=w=>{for(let k=w-1;k>=2;k--)if(isP(k))return w-k;return 0},nextGap=w=>{for(let k=w+1;;k++)if(isP(k))return k-w};
for(const [by,filter,gap] of [['n','gapPrev',prevGap],['n','gapNext',nextGap],['a','gapPrev',prevGap],['a','gapNext',nextGap]]){
  E('colorBy').value=by;E('filter').value=filter;E('colorBy').oninput();vm.runInContext('__dots.length=0',sandbox);E('filter').oninput();
  const dots=evaluate('__dots.map(d=>[d[0],d[1]])'),vals=by==='n'?null:evaluate('Object.fromEntries(data.map(d=>[d.n,d.a]))');
  const primes=evaluate(`data.filter(d=>${by==='n'?'d.nprime':'d.prime'}).length`);
  assert.equal(dots.length,primes,`${by}/${filter}: only primes are drawn`);
  for(const [n,col] of dots){const w=by==='n'?n:vals[n];assert.ok(isP(w));assert.equal(col,want[gap(w)]??'#000000',`${by}/${filter} at n=${n}`)}
  assert.equal(E('landLegendGap').hidden,false);assert.equal(E('landLegendYes').hidden,true);
  assert.match(E('landLegendGapTitle').textContent,new RegExp(`${by==='n'?'index n':'output a\\(n\\)'}, distance to ${filter==='gapPrev'?'previous':'next'} prime`));}
// 13 → previous 11 (yellow), next 17 (green); 29 → next 31 (yellow); 2 has no previous prime (black).
assert.equal(evaluate("gapColor(gapT.gapPrev[13])+gapColor(gapT.gapNext[13])+gapColor(gapT.gapNext[29])+gapColor(gapT.gapPrev[2])+gapColor(gapT.gapNext[23])"),'#ffda56#75ed91#ffda56#000000#ff5d5d');
// The next prime after the largest index is found beyond the maximum index: 250 → 251.
assert.equal(evaluate('gapT.gapNext[250]'),1);assert.equal(evaluate('gapT.gapNext2[250]'),7);
// Tooltip names the neighbouring prime.
E('colorBy').value='n';E('filter').value='gapNext';E('filter').oninput();
const [px,py]=evaluate("(()=>{const d=data.find(d=>d.n===23);return [landMeta.X(23),landMeta.Y(val(d,'raw'))]})()");
E('land').onpointermove({clientX:px,clientY:py});
assert.match(E('landTip').innerHTML,/next prime<\/span> 29 <span>· distance<\/span> 6/);
E('colorBy').value='a';E('filter').value='all';E('filter').oninput();E('colorBy').oninput();E('overlay').checked=true;
assert.equal(E('landLegendGap').hidden,true);assert.equal(E('landLegendYes').hidden,false);}
// "prev prev" / "next next": the second prime before / after.
{const E=id=>elements.get(id),isP=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
const second=(w,s)=>{let c=0;for(let k=w+s;k>=2&&k<w+1000;k+=s)if(isP(k)&&++c===2)return Math.abs(k-w);return 0};
const want={2:'#ffda56',4:'#75ed91',6:'#ff5d5d',8:'#ff9f43',10:'#c58af9',12:'#6fd3ff'};
E('limit').value='250';E('limit').onchange();E('overlay').checked=false;E('mode').value='raw';
for(const [by,filter,s] of [['n','gapPrev2',-1],['n','gapNext2',1],['a','gapPrev2',-1],['a','gapNext2',1]]){
  E('colorBy').value=by;E('filter').value=filter;E('colorBy').oninput();vm.runInContext('__dots.length=0',sandbox);E('filter').oninput();
  const dots=evaluate('__dots.map(d=>[d[0],d[1]])'),vals=by==='n'?null:evaluate('Object.fromEntries(data.map(d=>[d.n,d.a]))');
  assert.equal(dots.length,evaluate(`data.filter(d=>${by==='n'?'d.nprime':'d.prime'}).length`));
  for(const [n,col] of dots){const w=by==='n'?n:vals[n];assert.equal(col,want[second(w,s)]??'#000000',`${by}/${filter} at n=${n}`)}
  assert.match(E('landLegendGapTitle').textContent,new RegExp(`distance to ${s<0?'prev prev':'next next'} prime`));
  assert.match(E('landLegendGapKeys').innerHTML,/● 6<.*● 8<.*● 10<.*● 12</);assert.doesNotMatch(E('landLegendGapKeys').innerHTML,/● 2</);}
// 11 → prev prev 5 (6, red); 2 and 3 have no second previous prime; 13 → next next 19 (6).
assert.equal(evaluate('[gapT.gapPrev2[11],gapT.gapPrev2[2],gapT.gapPrev2[3],gapT.gapPrev2[5],gapT.gapNext2[13],gapT.gapNext2[23]].join()'),'6,0,0,3,6,8');
E('colorBy').value='n';E('filter').value='gapPrev2';E('filter').oninput();
const [px,py]=evaluate("(()=>{const d=data.find(d=>d.n===23);return [landMeta.X(23),landMeta.Y(val(d,'raw'))]})()");
E('land').onpointermove({clientX:px,clientY:py});
assert.match(E('landTip').innerHTML,/prev prev prime<\/span> 17 <span>· distance<\/span> 6/);
E('filter').value='gapPrev';E('filter').oninput();assert.match(E('landLegendGapKeys').innerHTML,/● 2<.*● 4<.*● 6</);assert.doesNotMatch(E('landLegendGapKeys').innerHTML,/● 8</);
E('colorBy').value='a';E('filter').value='all';E('filter').oninput();E('colorBy').oninput();E('overlay').checked=true;}
console.log('Passed: prime-distance coloring in the Points picker.');

// Section 01: the Archimedean prime spiral and its comparison table.
{const E=id=>elements.get(id),html2=readFileSync(new URL('./index.html',import.meta.url),'utf8');
E('archTip').style??={};E('archMark').style??={};
const phi=u=>{let c=0;for(let i=0;i<u;i++){let a=i,b=u;while(b)[a,b]=[b,a%b];if(a===1)c++}return c};
const signed=d=>(d<0?'−':'+')+Math.abs(d).toFixed(5);
for(const [name,u,turn] of [['Archimedean',6,6/(2*Math.PI)],['Archimedean',44,44/(2*Math.PI)],['Archimedean',710,710/(2*Math.PI)],['A338227',12,12*Math.SQRT2],['A338227',29,29*Math.SQRT2],['A338227',70,70*Math.SQRT2],['A338227',408,408*Math.SQRT2],...[34,55,89,144].map(u=>['Sunflower',u,u*(3-Math.sqrt(5))/2])])
  assert.ok(html2.includes(`<tr><td>${name}</td><td>${u}</td><td>${turn.toFixed(5)}</td><td>${signed(turn-Math.round(turn))}</td><td>${phi(u)} of ${u}</td></tr>`),`table row ${name} ${u}`);
// Geometry: radius k, angle k radians; k and k + 710 lie almost on one ray.
for(const [N,u,primes,arms] of [[1000,6,168,2],[30000,44,3245,20],[600000,710,49098,280]]){
  E('spiralN').value=String(N);E('spiralN').onchange();
  assert.equal(evaluate('archMeta.u'),u);
  assert.match(E('archCaption').textContent,new RegExp(`^${primes.toLocaleString()} primes up to ${N.toLocaleString()}.*occupy the ${arms} whose`));}
const P=evaluate('({cx:archMeta.cx,cy:archMeta.cy,R:archMeta.R})'),[x1,y1]=evaluate('archXY(300000,archMeta)'),[x2,y2]=evaluate('archXY(300710,archMeta)');
assert.ok(Math.abs(Math.hypot(x1-P.cx,y1-P.cy)-P.R/2)<1e-9,'radius is k');
const ang=(x,y)=>Math.atan2(P.cy-y,x-P.cx);assert.ok(Math.abs(ang(x1,y1)-ang(x2,y2))<1e-4,'710 steps return to the same ray');
assert.ok(Math.abs(ang(x1,y1)-Math.atan2(Math.sin(300000),Math.cos(300000)))<1e-9,'angle is k radians');
// Hover names the prime and its arm.
E('spiralN').value='30000';E('spiralN').onchange();
const [hx,hy]=evaluate('archXY(10007,archMeta)');E('archCanvas').onpointermove({clientX:hx,clientY:hy});
assert.match(E('archTip').innerHTML,/k<\/span> 10,007 .*prime.*arm<\/span> 19 <span>\(k mod 44\)/);
E('archCanvas').onpointerleave();assert.equal(E('archTip').hidden,true);}
console.log('Passed: Archimedean prime spiral.');

// Section 01: the distance color picker on the three spirals.
{const E=id=>elements.get(id),isP=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
const nth=(w,s,c)=>{for(let k=w+s;k>=2&&k<w+3000;k+=s)if(isP(k)&&--c===0)return Math.abs(k-w);return 0};
const dist={gapPrev:w=>nth(w,-1,1),gapNext:w=>nth(w,1,1),gapPrev2:w=>nth(w,-1,2),gapNext2:w=>nth(w,1,2)};
const pal={2:'#ffda56',4:'#75ed91',6:'#ff5d5d'},pal2={...pal,8:'#ff9f43',10:'#c58af9',12:'#6fd3ff'};
const colorOf=(f,w)=>(/2$/.test(f)?pal2:pal)[dist[f](w)]??'#000000';
const tally=list=>{const t={};for(const c of list)t[c]=(t[c]??0)+1;return JSON.stringify(Object.entries(t).sort())};
let fills=[];context2d.fillRect=function(x,y,w){if(w<4)fills.push(this.fillStyle)};
const drawn=(id,ev='onchange')=>{fills=[];E(id)[ev]();return fills.filter(c=>c!=='#111925')};
E('spiralN').value='1000';E('spiralCurve').value='none';E('spiralAll').checked=true;
const primesTo=N=>Array.from({length:N-1},(_,i)=>i+2).filter(isP);
for(const f of ['gapPrev','gapNext','gapPrev2','gapNext2']){
  // Archimedean: primes k ≤ 600.
  // All three spirals share one picker; A338227 follows its own "Color yellow when".
  for(const by of ['a','n']){E('spiralColor').value=by;E('spiralGap').value=f;
    const got=drawn('spiralGap'),vals=by==='n'?primesTo(1000):evaluate('spiralPts.filter(d=>d.prime).map(d=>d.a).join()').split(',').map(Number);
    assert.equal(tally(got),tally([...primesTo(1000),...primesTo(1000),...primesTo(1000),...primesTo(1000),...vals,...(by==='n'?primesTo(1000):evaluate('goldPts.filter(d=>d.prime).map(d=>d.e).join()').split(',').map(Number))].map(k=>colorOf(f,k))),`sacks+a338 ${f} ${by}`);
    assert.match(E('spiralGapLegendTitle').textContent,new RegExp(`A338227 and golden integer: prime ${by==='n'?'index n':'output'}, distance to `));}
  assert.equal(/● 8</.test(E('spiralGapLegendKeys').innerHTML),/2$/.test(f));}
// The next primes past the range are found: 997 → 1009 → 1013.
assert.equal(evaluate('[sacksMeta.gaps.gapNext[997],sacksMeta.gaps.gapNext2[997],archMeta.gaps.gapNext[599]].join()'),'12,16,2');assert.equal(evaluate('[sacksMeta.size,spiralMeta.size,archMeta.size,sacksMeta.N,spiralMeta.N,archMeta.N].join()'),'2.8,2.8,2.8,1000,1000,1000');assert.equal(evaluate('[sunMeta.size,sunMeta.N,sunMeta.gaps.gapNext[997]].join()'),'2.8,1000,12');
// Tooltips name the neighbouring prime.
for(const id of ['spiralTip','sacksTip','spiralMark','sacksMark','archTip','archMark','sunTip','sunMark','silverTip','silverMark'])E(id).style??={};
E('spiralGap').value='gapNext2';E('spiralGap').onchange();
let [x,y]=evaluate('archXY(503,archMeta)');E('archCanvas').onpointermove({clientX:x,clientY:y});
assert.match(E('archTip').innerHTML,/next next prime<\/span> 521 <span>· distance<\/span> 18/);
E('spiralGap').value='gapPrev';E('spiralGap').onchange();
[x,y]=evaluate('sacksXY(883,sacksMeta)');E('sacksCanvas').onpointermove({clientX:x,clientY:y});
assert.match(E('sacksTip').innerHTML,/k<\/span> 883 .*previous prime<\/span> 881 <span>· distance<\/span> 2/);
E('spiralColor').value='n';E('spiralColor').onchange();
[x,y]=evaluate('spiralXY(spiralPts.find(d=>d.n===883),spiralMeta)');E('spiralCanvas').onpointermove({clientX:x,clientY:y});
assert.match(E('spiralTip').innerHTML,/previous prime<\/span> 881 <span>· distance<\/span> 2/);
// Back to plain yellow: legends hidden, blue non-primes return on the A338227 spiral.
E('spiralColor').value='a';E('spiralGap').value='all';E('spiralN').value='3000';
const plain=drawn('spiralGap');assert.ok(plain.includes('#5f7fb8')&&plain.includes('#ffda56')&&!plain.includes('#000000'));
// One range and one toggle: with non-primes shown each spiral draws every integer (3000 + 2999 + 3 × 3000 dots); without, only primes.
assert.equal(plain.length,17999);assert.equal(plain.filter(c=>c==='#ffda56').length,430+430+430+430+evaluate('spiralPts.filter(d=>d.prime).length+goldPts.filter(d=>d.prime).length'));
E('spiralAll').checked=false;const only=drawn('spiralAll');assert.ok(!only.includes('#5f7fb8'));assert.equal(only.length,430+430+430+430+evaluate('spiralPts.filter(d=>d.prime).length+goldPts.filter(d=>d.prime).length'));
for(const id of ['sacksLegendNo','spiralLegendNo','archLegendNo','sunLegendNo','silverLegendNo','goldLegendNo'])assert.equal(E(id).hidden,true,id);
E('spiralAll').checked=true;E('spiralAll').onchange();for(const id of ['sacksLegendNo','spiralLegendNo','archLegendNo','sunLegendNo','silverLegendNo','goldLegendNo'])assert.equal(E(id).hidden,false,id);
// Hover reports non-primes too.
{const [x,y]=evaluate('sacksXY(1600,sacksMeta)');E('sacksCanvas').onpointermove({clientX:x,clientY:y});assert.match(E('sacksTip').innerHTML,/k<\/span> 1,600 <b class="blue">not prime/);}
assert.equal(E('spiralGapLegend').hidden,true);
E('spiralCurve').value='euler';delete context2d.fillRect;}
console.log('Passed: distance coloring on the spirals.');

// Section 01: one grid holds the three spirals, followed by the comparison table.
{const h=readFileSync(new URL('./index.html',import.meta.url),'utf8'),g=h.slice(h.indexOf('<div class="grid spiral-grid">'),h.indexOf('<h3>The six spirals compared</h3>'));
assert.equal(h.split('<div class="grid spiral-grid">').length,2);for(const id of ['sacksCanvas','spiralCanvas','archCanvas','sunCanvas','silverCanvas'])assert.ok(g.includes(`id="${id}"`),id);
assert.match(h,/<th><\/th><th>A338227 spiral<\/th><th>Silver spiral<\/th><th>Sacks spiral<\/th><th>Archimedean prime spiral<\/th><th>Sunflower spiral<\/th><th>Golden integer spiral<\/th>/);assert.deepEqual([...g.matchAll(/spiral-title">([^<]*)/g)].map(m=>m[1]),['A338227 spiral','Silver spiral','Sacks spiral','Archimedean prime spiral','Sunflower spiral','Golden integer spiral']);assert.doesNotMatch(h,/main\{max-width/);}
// Section 01: every spiral has a title and its own legend.
{const E=id=>elements.get(id),h=readFileSync(new URL('./index.html',import.meta.url),'utf8');
for(const t of ['Sacks spiral','A338227 spiral','Archimedean prime spiral','Sunflower spiral','Silver spiral'])assert.ok(h.includes(`<div class="spiral-title">${t}</div>`),t);
E('spiralColor').value='n';E('spiralColor').onchange();assert.equal(E('spiralLegendYes').textContent,'● Prime index n');assert.equal(E('spiralLegendNo').textContent,'● Non-prime index n');
E('spiralColor').value='a';E('spiralGap').value='gapPrev';E('spiralGap').onchange();assert.equal(E('spiralLegendYes').textContent,'● Prime output a(n)');assert.equal(E('spiralLegendNo').hidden,true);
E('spiralGap').value='all';E('spiralGap').onchange();assert.equal(E('spiralLegendNo').hidden,false);
assert.equal(h.split('<select id="spiralN"').length,2);assert.ok(!h.includes('id="sacksN"')&&!h.includes('id="archN"'));}
console.log('Passed: spiral titles and legends.');

// Section 01: one curve dropdown rings the same integers in all three spirals.
{const E=id=>elements.get(id),isP=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
let arcs=[];context2d.arc=function(x,y){arcs.push([x,y])};
const draw=id=>{E('spiralCurve').value=id;arcs=[];E('spiralCurve').onchange();return arcs.length};
E('spiralN').value='3000';E('spiralN').onchange();
const count=(f,t0)=>{let c=0;for(let t=t0;f(t)<=3000;t++)c++;return c};
for(const [id,f,t0,primesTo] of [['euler',t=>t*t-t+41,1,40],['legendre',t=>2*t*t+29,0,28],['k17',t=>t*t+t+17,0,15],['squares',t=>t*t,1,0],['pronic',t=>t*t+t,1,0],['triangular',t=>t*(t+1)/2,1,0]]){
  const n=count(f,t0);assert.equal(draw(id),6*n-(f(t0)<2?1:0),`${id}: ${n} rings on each spiral`);
  assert.equal(evaluate(`curveValues(3000).join()`),Array.from({length:n},(_,i)=>f(t0+i)).join());
  if(primesTo){for(let t=t0;t<=primesTo;t++)assert.ok(isP(f(t)),`${id} prime at ${t}`);assert.ok(!isP(f(primesTo+1)));assert.match(E('curveNote').textContent,new RegExp(`prime for k = ${t0} to ${primesTo}\\.`))}
  for(const s of ['sacks','spiral','arch','sun','silver','gold']){assert.equal(E(s+'LegendCurve').hidden,false);assert.match(E(s+'LegendCurve').textContent,/^○ /)}
  assert.match(E('curveNote').textContent,new RegExp(`: ${n} values up to 3,000`));}
// Rings sit on the plotted integer: Euler's 41 on each spiral.
draw('euler');const e41=evaluate('[sacksXY(41,sacksMeta),spiralXY(spiralPts[39],spiralMeta),archXY(41,archMeta),sunXY(41,sunMeta),silverXY(41,silverMeta)].map(p=>p.join()).join(";")').split(';');
for(const p of e41)assert.ok(arcs.some(a=>a.join()===p),'ring at 41');
// Section 03's progression: its indices, ringed on all three.
const sel=evaluate('selected.map(d=>d.n).filter(n=>n<=3000).length');assert.ok(sel>1);assert.equal(draw('sel'),6*sel);
assert.equal(E('spiralLegendCurve').textContent,evaluate('`○ Progression n = ${selected[0].n} + ${selected[1].n-selected[0].n}t (section 03)`'));assert.match(E('spiralLegendCurve').textContent,/n = \d+ \+ \d+t/);
// None: no rings, no legend entry, no note.
assert.equal(draw('none'),0);for(const s of ['sacks','spiral','arch','sun','silver','gold'])assert.equal(E(s+'LegendCurve').hidden,true);assert.equal(E('curveNote').hidden,true);
E('spiralCurve').value='euler';E('spiralCurve').onchange();delete context2d.arc;}
console.log('Passed: curve dropdown on the three spirals.');

// Section 01: the A338227 spiral colors by prime index n by default, so all three spirals highlight the same primes.
assert.ok(readFileSync(new URL('./index.html',import.meta.url),'utf8').includes('<select id="spiralColor"><option value="n" selected>n is prime</option>'));
console.log('Passed: spiral default coloring.');

// Section 01: nearest-neighbour evenness figures quoted in "How evenly the points are spread".
{const N=10000,h=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const stats=(pts,linear,lo=.5,hi=.9)=>{const cell=0.02,g=new Map(),key=(a,b)=>a*100000+b;
  pts.forEach(([x,y],i)=>{const k=key(Math.floor(x/cell),Math.floor(y/cell));(g.get(k)??g.set(k,[]).get(k)).push(i)});
  const v=[];pts.forEach(([x,y],i)=>{const r=Math.hypot(x,y);if(!(r>lo&&r<hi))return;let best=9;const cx=Math.floor(x/cell),cy=Math.floor(y/cell);
    for(let a=cx-2;a<=cx+2;a++)for(let b=cy-2;b<=cy+2;b++)for(const j of g.get(key(a,b))??[])if(j!==i)best=Math.min(best,Math.hypot(pts[j][0]-x,pts[j][1]-y));
    v.push(best/Math.sqrt(linear?2*Math.PI*r/N:Math.PI/N))});
  const m=v.reduce((a,b)=>a+b)/v.length,sd=Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length);return [m.toFixed(2),Math.round(100*sd/m)+'%']};
const polar=(r,t)=>[r*Math.cos(t),r*Math.sin(t)],ks=Array.from({length:N},(_,i)=>i+1),phi=(1+Math.sqrt(5))/2;
const rad=(f,lin)=>lin?f:Math.sqrt(f),ex=ks.slice(1).map(n=>evaluate(`(()=>{const d=exact(${n});return [d.m,d.a]})()`));
const fam={A338227:lin=>ex.map(d=>polar(rad(d[0]/(N/Math.SQRT2),lin),2*Math.PI*d[1]/d[0])),Silver:lin=>ks.map(k=>polar(rad(k/N,lin),2*Math.PI*((k*Math.SQRT2)%1))),
  Sacks:lin=>ks.map(k=>polar(rad(k/N,lin),2*Math.PI*Math.sqrt(k))),Archimedean:lin=>ks.map(k=>polar(rad(k/N,lin),k)),Sunflower:lin=>ks.map(k=>polar(rad(k/N,lin),2*Math.PI*k/(phi*phi))),
  'Golden integer':lin=>ks.map(n=>{const [s,e]=evaluate(`(()=>{const d=goldenExact(${n});return [d.s,d.e]})()`);return polar(rad(s/Math.floor(N*Math.sqrt(5)),lin),2*Math.PI*e/s)})};
const own={A338227:true,Silver:true,Sacks:false,Archimedean:true,Sunflower:false,'Golden integer':true},cell=(v,bold)=>bold?`<td><b>${v}</b></td>`:`<td>${v}</td>`;
for(const name of Object.keys(fam)){const [lm,lc]=stats(fam[name](true),true),[sm,sc]=stats(fam[name](false),false),o=own[name];
  assert.ok(h.includes(`${cell(lm,o)}${cell(lc,o)}${cell(sm,!o)}${cell(sc,!o)}</tr>`)&&new RegExp(`<tr><td>${name}</td><td>[^<]*</td>${(cell(lm,o)+cell(lc,o)+cell(sm,!o)+cell(sc,!o)).replace(/[/]/g,'\\/')}</tr>`).test(h),`${name}: ${lm} ${lc} ${sm} ${sc}`)}
assert.ok(h.includes('0.91 and 0.92 linear, 0.85 and 0.87 with the square root'));
const silver=fam.Silver(false),a338=fam.A338227(true);
let same=0;for(let n=2;n<100000;n++)if(evaluate(`exact(${n}).m===exact(${n+1}).m`))same++;assert.equal((100*same/99998).toFixed(1),'29.3');assert.ok(h.includes('for 29.3% of the indices (1 − 1/√2)'));
assert.ok(h.includes('<h3>Limits of the spiral view</h3>'));
// Raw nearest-neighbour distance by ring: it grows like √r on A338227 and stays level on the silver spiral.
const nnMean=(pts,lo,hi)=>{const cell=0.02,g=new Map(),key=(a,b)=>a*100000+b;pts.forEach(([x,y],i)=>{const k=key(Math.floor(x/cell),Math.floor(y/cell));(g.get(k)??g.set(k,[]).get(k)).push(i)});
  let sum=0,c=0;pts.forEach(([x,y],i)=>{const r=Math.hypot(x,y);if(!(r>lo&&r<hi))return;let best=9;const cx=Math.floor(x/cell),cy=Math.floor(y/cell);
    for(let a=cx-3;a<=cx+3;a++)for(let b=cy-3;b<=cy+3;b++)for(const j of g.get(key(a,b))??[])if(j!==i)best=Math.min(best,Math.hypot(pts[j][0]-x,pts[j][1]-y));sum+=best;c++});return (1000*sum/c).toFixed(1)};
const rings=[[.2,.3],[.45,.55],[.7,.8],[.9,1]];
for(const [name,pts] of [['A338227 (linear radius)',a338],['Silver (radius √k)',silver]])assert.ok(h.includes(`<tr><td>${name}</td>${rings.map(([lo,hi])=>`<td>${nnMean(pts,lo,hi)}</td>`).join('')}</tr>`),`${name}: ${rings.map(([lo,hi])=>nnMean(pts,lo,hi))}`);
assert.ok(Math.abs(nnMean(a338,.9,1)/nnMean(a338,.2,.3)-Math.sqrt(.95/.25))<0.15);}
console.log('Passed: evenness of the three spirals.');

// Section 01: A338227 is the silver spiral rounded; displacement over local spacing by range of n.
{const h=readFileSync(new URL('./index.html',import.meta.url),'utf8'),S=Math.SQRT2,row=[];let total=0,max=0;
const off=n=>{const [m,a]=evaluate(`(()=>{const d=exact(${n});return [d.m,d.a]})()`),t1=2*Math.PI*a/m,t2=2*Math.PI*((n*S)%1),r=n/S;return Math.hypot(m*Math.cos(t1)-r*Math.cos(t2),m*Math.sin(t1)-r*Math.sin(t2))};
for(const [lo,hi] of [[2,30],[30,100],[100,300],[300,1000],[1000,3000],[3000,10000]]){let s=0;for(let n=lo;n<hi;n++){const d=off(n);s+=d/Math.sqrt(2*Math.PI*n/2);total+=d;max=Math.max(max,d)}row.push((s/(hi-lo)).toFixed(2))}
assert.ok(h.includes(`<tr><td>Displacement / spacing</td>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`),row.join(' '));
assert.equal(Math.round(total/9998),2);assert.ok(max<2*Math.PI+0.2&&max>6);assert.ok(h.includes('<h3>The silver spiral, rounded to integers</h3>'));}
console.log('Passed: silver spiral rounded to integers.');

// Section 01: the sunflower spiral: radius √k, golden-angle turn, hover.
{const E=id=>elements.get(id);E('spiralN').value='3000';E('spiralN').onchange();
const P=evaluate('({cx:sunMeta.cx,cy:sunMeta.cy,R:sunMeta.R})'),[x,y]=evaluate('sunXY(750,sunMeta)'),[x2,y2]=evaluate('sunXY(751,sunMeta)');
assert.ok(Math.abs(Math.hypot(x-P.cx,y-P.cy)-P.R/2)<1e-9,'radius √(k/N)');
let turn=(Math.atan2(P.cy-y2,x2-P.cx)-Math.atan2(P.cy-y,x-P.cx))/(2*Math.PI);turn-=Math.floor(turn);assert.ok(Math.abs(turn-(3-Math.sqrt(5))/2)<1e-9,'golden-angle step');
assert.ok(Math.abs(360*(3-Math.sqrt(5))/2-137.5)<0.01);
// 89 steps nearly return to the same direction (a Fibonacci arm).
const [x3,y3]=evaluate('sunXY(839,sunMeta)');let d=(Math.atan2(P.cy-y3,x3-P.cx)-Math.atan2(P.cy-y,x-P.cx))/(2*Math.PI);d-=Math.round(d);assert.ok(Math.abs(d+0.00502)<1e-4);
const [hx,hy]=evaluate('sunXY(1009,sunMeta)');E('sunCanvas').onpointermove({clientX:hx,clientY:hy});
assert.match(E('sunTip').innerHTML,/k<\/span> 1,009 <b class="gold">prime/);E('sunCanvas').onpointerleave();assert.equal(E('sunTip').hidden,true);}
console.log('Passed: sunflower spiral.');

// Section 01: arms of the A338227 spiral as curves (n ≡ start mod a Pell step); click to move the arm.
{const E=id=>elements.get(id);let arcs=[];context2d.arc=function(x,y){arcs.push([x,y])};
E('spiralN').value='10000';E('spiralCurve').value='arm70';E('spiralCurve').onchange();
assert.equal(evaluate('curveValues(10000).join()'),Array.from({length:143},(_,t)=>24+70*t).join());
assert.equal(E('spiralLegendCurve').textContent,'○ Arm n = 24 + 70t (Pell step 70)');
assert.match(E('curveNote').textContent,/143 values up to 10,000.*each step makes 98\.995 turns, a drift of −0\.0051\. 0 of the indices n are prime; 10 of the outputs a\(n\) are prime\. Click a point/);
// The arm is smooth: consecutive points turn by the drift, and it ends at 0.224 of a turn at n = 9964.
const ang=evaluate('curveValues(10000).map(n=>{const d=spiralPts[n-2];return d.a/d.m}).join()').split(',').map(Number);
assert.ok(Math.abs(ang.at(-1)-0.224)<0.001);
for(let i=20;i<ang.length;i++){let d=ang[i]-ang[i-1];d-=Math.round(d);assert.ok(Math.abs(d+0.00505)<0.002,`step ${i}: ${d}`)}
// Clicking a point moves the arm through it: n = 53 + 70t carries 52 prime indices.
const [cx,cy]=evaluate('spiralXY(spiralPts[9993-2],spiralMeta)');arcs=[];E('spiralCanvas').onclick({clientX:cx,clientY:cy});
assert.equal(evaluate('armStart'),9993);assert.equal(E('spiralLegendCurve').textContent,'○ Arm n = 53 + 70t (Pell step 70)');
assert.match(E('curveNote').textContent,/ 52 of the indices n are prime; 6 of the outputs/);assert.equal(arcs.length,6*143);
// Other steps keep the clicked residue; a residue below 2 starts one step later.
E('spiralCurve').value='arm12';E('spiralCurve').onchange();assert.equal(E('spiralLegendCurve').textContent,'○ Arm n = 9 + 12t (Pell step 12)');
vm.runInContext('armStart=408',sandbox);E('spiralCurve').value='arm408';E('spiralCurve').onchange();assert.equal(evaluate('curveValues(10000)[0]'),408);
// A click does nothing when no arm is selected.
E('spiralCurve').value='euler';E('spiralCurve').onchange();E('spiralCanvas').onclick({clientX:cx,clientY:cy});assert.equal(evaluate('armStart'),408);
vm.runInContext('armStart=24',sandbox);E('spiralN').value='3000';E('spiralN').onchange();delete context2d.arc;}
console.log('Passed: A338227 arms as curves.');

// Section 01: the "new kind of spiral?" note, and the fact it rests on: √2 and the silver ratio turn alike.
{const h=readFileSync(new URL('./index.html',import.meta.url),'utf8');assert.ok(h.includes('<h3>Is this a new kind of spiral?</h3>'));
assert.ok(Math.abs(((1+Math.SQRT2)%1)-(Math.SQRT2%1))<1e-12);}
console.log('Passed: new-kind-of-spiral note.');

// Section 01: the silver spiral: radius √k, a turn of √2 per step, Pell arms.
{const E=id=>elements.get(id);E('spiralRadius').value='sqrt';E('spiralN').value='3000';E('spiralN').onchange();E('silverTip').style??={};E('silverMark').style??={};
const P=evaluate('({cx:silverMeta.cx,cy:silverMeta.cy,R:silverMeta.R})'),at=k=>{const [x,y]=evaluate(`silverXY(${k},silverMeta)`);return [Math.hypot(x-P.cx,y-P.cy),Math.atan2(P.cy-y,x-P.cx)/(2*Math.PI)]};
const [r,a0]=at(750),[,a1]=at(751),[,a70]=at(820);assert.ok(Math.abs(r-P.R/2)<1e-9);
let turn=a1-a0;turn-=Math.floor(turn);assert.ok(Math.abs(turn-(Math.SQRT2-1))<1e-9,'turn √2 − 1');assert.ok(Math.abs(360*(Math.SQRT2-1)-149.1)<0.05);
let d=a70-a0;d-=Math.round(d);assert.ok(Math.abs(d+0.00505)<1e-4,'70 steps nearly return');
// Same angle as the A338227 spiral, up to the 1/m floor correction.
const dn=evaluate('(()=>{const d=spiralPts[2000-2];return d.a/d.m})()');let da=at(2000)[1]-dn;da-=Math.round(da);assert.ok(Math.abs(da)<1/1414);
const [hx,hy]=evaluate('silverXY(1009,silverMeta)');E('silverCanvas').onpointermove({clientX:hx,clientY:hy});
assert.match(E('silverTip').innerHTML,/k<\/span> 1,009 <b class="gold">prime/);E('silverCanvas').onpointerleave();assert.equal(E('silverTip').hidden,true);}
console.log('Passed: silver spiral.');

// Section 01: silver spiral with a linear radius coincides with the A338227 spiral, up to integer rounding.
{const E=id=>elements.get(id),h=readFileSync(new URL('./index.html',import.meta.url),'utf8');assert.ok(h.includes('<option value="own" selected>Each spiral’s own</option>'));
E('spiralRadius').value='sqrt';E('spiralN').value='3000';E('spiralN').onchange();
assert.match(E('silverCaption').textContent,/^Each integer k sits at radius √k,.*A338227 spiral to its left.*spacing stays level/);
E('spiralRadius').value='linear';E('spiralRadius').onchange();
assert.match(E('silverCaption').textContent,/^Each integer k sits at radius k,.*A338227 spiral to its left, without the integer rounding/);
const R=evaluate('silverMeta.R');let worst=0;
for(const n of [50,300,1000,2000,2999]){const [x,y]=evaluate(`silverXY(${n},silverMeta)`),[u,v]=evaluate(`spiralXY(spiralPts[${n}-2],spiralMeta)`);worst=Math.max(worst,Math.hypot(x-u,y-v)/R)}
assert.ok(worst<0.006,`silver(linear) and A338227 coincide (${worst})`);
// Radius k: the point at half the range sits at half the radius.
const [hx,hy]=evaluate('silverXY(1500,silverMeta)'),c=evaluate('[silverMeta.cx,silverMeta.cy]');assert.ok(Math.abs(Math.hypot(hx-c[0],hy-c[1])-R/2)<1e-9);
E('silverTip').style??={};E('silverMark').style??={};E('silverCanvas').onpointermove({clientX:hx,clientY:hy});assert.match(E('silverTip').innerHTML,/<span>k<\/span> 1,500 <span>\(radius\)/);
E('spiralRadius').value='sqrt';E('spiralRadius').onchange();const [sx,sy]=evaluate('silverXY(750,silverMeta)');assert.ok(Math.abs(Math.hypot(sx-c[0],sy-c[1])-R/2)<1e-9);}
console.log('Passed: silver spiral radius switch.');

// Section 01: the radius switch applies to all five spirals.
{const E=id=>elements.get(id);E('spiralN').value='3000';
const radius=(fn,meta)=>{const [x,y]=evaluate(fn),c=evaluate(`[${meta}.cx,${meta}.cy,${meta}.R]`);return Math.hypot(x-c[0],y-c[1])/c[2]};
const all=()=>[radius('sacksXY(750,sacksMeta)','sacksMeta'),radius('archXY(750,archMeta)','archMeta'),radius('sunXY(750,sunMeta)','sunMeta'),radius('silverXY(750,silverMeta)','silverMeta'),radius('spiralXY(spiralPts[750-2],spiralMeta)','spiralMeta')];
const near=(got,want)=>got.forEach((v,i)=>assert.ok(Math.abs(v-want[i])<1e-9,`spiral ${i}: ${v} vs ${want[i]}`));
const mf=evaluate('spiralPts[750-2].m/spiralMeta.mMax');
E('spiralRadius').value='linear';E('spiralRadius').onchange();near(all(),[.25,.25,.25,.25,mf]);
assert.equal(E('sacksRad').textContent,'k');assert.equal(E('sunRad').textContent,'k');assert.match(E('archCaption').textContent,/each at radius p and/);
E('spiralRadius').value='sqrt';E('spiralRadius').onchange();near(all(),[.5,.5,.5,.5,Math.sqrt(mf)]);
assert.equal(E('sacksRad').textContent,'√k');assert.match(E('archCaption').textContent,/each at radius √p and/);assert.match(E('spiralRad').textContent,/^√m/);
E('spiralRadius').value='own';E('spiralRadius').onchange();near(all(),[.5,.25,.5,.25,mf]);
assert.equal(E('sunRad').textContent,'√k');assert.match(E('spiralRad').textContent,/^m = floor/);}
console.log('Passed: radius switch for all spirals.');

// Section 01: the golden integer spiral: e(n) = n² + nh − h² with h = floor(nφ), turning by φ.
{const E=id=>elements.get(id),h=readFileSync(new URL('./index.html',import.meta.url),'utf8'),phi=(1+Math.sqrt(5))/2;
const G=n=>evaluate(`(()=>{const d=goldenExact(${n});return [d.s,d.h,d.e]})()`);
assert.equal(Array.from({length:16},(_,i)=>G(i+1)[2]).join(', '),'1, 1, 5, 4, 1, 9, 5, 16, 11, 4, 19, 11, 1, 20, 9, 31');assert.ok(h.includes('It starts 1, 1, 5, 4, 1, 9, 5, 16, 11, 4, 19, 11, 1, 20, 9, 31, which is OEIS A005752.'));
// The first terms of A005752 from n = 1, as listed in the OEIS.
assert.equal(Array.from({length:40},(_,i)=>G(i+1)[2]).join(),'1,1,5,4,1,9,5,16,11,4,19,11,1,20,9,31,19,5,31,16,45,29,11,44,25,4,41,19,59,36,11,55,29,1,49,20,71,41,9,64');
// h is the lower Wythoff sequence; the angle e/s is within about 0.25/s of nφ turns.
const seen=new Set();let worst=0;const disp=[0,0];
for(let n=1;n<=300000;n++){const [s,hh,e]=G(n);if(n<=2000)assert.equal(hh,Math.floor(n*phi));seen.add(e);
  if(n>=10){let d=Math.abs(e/s-(n*phi)%1);d=Math.min(d,1-d);worst=Math.max(worst,d*s)}
  if(n>=2&&n<30){const t1=2*Math.PI*e/s,t2=2*Math.PI*((n*phi)%1),r=n*Math.sqrt(5);disp[0]+=Math.hypot(s*Math.cos(t1)-r*Math.cos(t2),s*Math.sin(t1)-r*Math.sin(t2))/Math.sqrt(2*Math.PI*r*Math.sqrt(5))/28}}
assert.ok(worst<0.251,`angle error ${worst}`);assert.equal(disp[0].toFixed(2),'0.05');assert.ok(h.includes('the average displacement is 0.05 of the local spacing, where A338227 has 0.38'));
// Primes below 2,000 that occur: exactly 5 and the primes ending in 1 or 9.
const isP=k=>{if(k<2)return false;for(let f=2;f*f<=k;f++)if(k%f===0)return false;return true};
for(let p=2;p<2000;p++)if(isP(p))assert.equal(seen.has(p),p===5||p%10===1||p%10===9,`prime ${p}`);
// The plot: radius s, angle e/s, own radius linear; the hover names n and e(n).
E('spiralRadius').value='own';E('spiralColor').value='n';E('spiralGap').value='all';E('spiralN').value='3000';E('spiralN').onchange();E('goldTip').style??={};E('goldMark').style??={};
const P=evaluate('({cx:goldMeta.cx,cy:goldMeta.cy,R:goldMeta.R,sMax:goldMeta.sMax})'),[x,y]=evaluate('goldXY(goldPts[1009-1],goldMeta)'),[s,,e]=G(1009);
assert.ok(Math.abs(Math.hypot(x-P.cx,y-P.cy)-s/P.sMax*P.R)<1e-9);let turn=Math.atan2(P.cy-y,x-P.cx)/(2*Math.PI)-e/s;assert.ok(Math.abs(turn-Math.round(turn))<1e-9);
E('goldCanvas').onpointermove({clientX:x,clientY:y});assert.match(E('goldTip').innerHTML,/n =<\/span> 1,009 <b class="tip-verdict gold">prime/);assert.match(E('goldTip').innerHTML,/e\(n\) =<\/span>/);
E('goldCanvas').onpointerleave();assert.equal(E('goldTip').hidden,true);assert.equal(E('goldLegendYes').textContent,'● Prime index n');
E('spiralColor').value='a';E('spiralColor').onchange();assert.equal(E('goldLegendYes').textContent,'● Prime output e(n)');E('spiralColor').value='n';E('spiralColor').onchange();
E('spiralRadius').value='sqrt';E('spiralRadius').onchange();{const [u,v]=evaluate('goldXY(goldPts[1009-1],goldMeta)');assert.ok(Math.abs(Math.hypot(u-P.cx,v-P.cy)-Math.sqrt(s/P.sMax)*P.R)<1e-9);assert.match(E('goldRad').textContent,/^√s/)}
E('spiralRadius').value='own';E('spiralRadius').onchange();}
console.log('Passed: golden integer spiral.');

// Section 06: the histogram has its own number-of-terms picker.
{const E=id=>elements.get(id);let bars=[];context2d.fillRect=function(x,y,w,h){bars.push(h)};
for(const N of [1000,100000]){E('histN').value=String(N);bars=[];E('histN').onchange();
  const bins=Array(20).fill(0);for(let n=2;n<=N;n++){const [m,a]=evaluate(`(()=>{const d=exact(${n});return [d.m,d.a]})()`);bins[Math.min(19,Math.floor(20*a/m))]++}
  assert.equal(bins.reduce((a,b)=>a+b),N-1);
  assert.equal(E('histNote').textContent,`${(N-1).toLocaleString()} terms, n = 2 to ${N.toLocaleString()}, in 20 bins. Yellow line: an equal share per bin, ${((N-1)/20).toLocaleString()}. Fullest bin ${Math.max(...bins).toLocaleString()}, emptiest ${Math.min(...bins).toLocaleString()}.`);
  assert.ok(bars.length>=20);}
// Independent of section 02's Maximum index.
E('limit').value='250';E('limit').onchange();assert.match(E('histNote').textContent,/^99,999 terms/);
E('histN').value='10000';E('histN').onchange();E('limit').value='10000';E('limit').onchange();delete context2d.fillRect;}
console.log('Passed: histogram term picker.');

// Points taken from an external review, each recomputed here.
{const h=readFileSync(new URL('./index.html',import.meta.url),'utf8');
// Zeros of a(n) up to 3,000.
const zeros=[];for(let n=2;n<=3000;n++)if(evaluate(`exact(${n}).a`)===0)zeros.push(n);assert.equal(zeros.length,21);assert.equal(zeros.slice(0,7).join(),'2,3,4,5,7,12,17');assert.ok(h.includes('There are 21 of them up to n = 3,000, and 2, 3, 4, 5, 7, 12 and 17'));
// Golden integer: 1 ≤ e < s, radii never shared, and e − f·s is f² or f(f − 1).
let ps=0;for(let n=1;n<=2000000;n++){const x=5*n*n;let s=Math.floor(Math.sqrt(x));while((s+1)*(s+1)<=x)s++;while(s*s>x)s--;const hh=Math.floor((n+s)/2),e=n*n+n*hh-hh*hh;assert.ok(e>=1&&e<s&&s-ps>=2,`n=${n}`);ps=s;
  if(n<=2000){const phi=(1+Math.sqrt(5))/2,f=n*phi-Math.floor(n*phi),d=e-f*s;assert.ok(Math.abs(d-(f<.5?f*f:f*(f-1)))<1e-6,`n=${n}`)}}
// The local-ratio product is L(1, χ8) times a fast-converging product.
const N=10000000,sv=new Uint8Array(N+1);let P=1,Q=1;for(let i=2;i<=N;i++){if(sv[i])continue;for(let j=i*i;j<=N;j+=i)sv[j]=1;if(i===2)continue;const chi=i%8===1||i%8===7?1:-1,ratio=chi<0?(i*i-i-1)/(i*i-1):(i*i-i+1)/((i-1)*(i-1));
  if(i<1000)assert.ok(Math.abs(ratio-(1/(1-chi/i))*(1+chi/(i*(i-1))))<1e-12);P*=ratio;Q*=1+chi/(i*(i-1))}
const L=Math.log(1+Math.SQRT2)/Math.SQRT2;assert.equal(L.toFixed(5),'0.62323');assert.equal(Q.toFixed(5),'0.79930');assert.equal((L*Q).toFixed(5),'0.49814');assert.ok(Math.abs(P-L*Q)<5e-5);
assert.ok(h.includes('L(1, χ₈) = ln(1 + √2)/√2 = 0.62323. The second multiply to 0.79930. Together they give 0.49814.'));}
console.log('Passed: review points recomputed.');

// Section 01: which Pell step is the nearest neighbour, for how long, and the floor 2^(−1/4) under the evenness.
{const h=readFileSync(new URL('./index.html',import.meta.url),'utf8');
// Pell numbers and ‖q√2‖ from a 60-digit integer square root of 2, independent of the identity 1/(q√2 + p).
const TEN=10n**30n;let S=10n**30n*14n/10n;for(let i=0;i<200;i++)S=(S+2n*TEN*TEN/S)/2n;
const steps=[];{let p0=1n,q0=0n,p1=1n,q1=1n;for(let i=0;i<26;i++){const r=q1*S-p1*TEN,del=Number((r<0n?-r:r)*10n**20n/TEN)/1e20;steps.push({q:Number(q1),s:Math.sin(Math.PI*del)**2});const p=2n*p1+p0,q=2n*q1+q0;p0=p1;q0=q1;p1=p;q1=q}}
const dist2=(c,n)=>c.q*c.q+4*n*(n+c.q)*c.s,ratio=n=>Math.sqrt(Math.min(...steps.map(c=>dist2(c,n)))/(2*Math.PI*n));
// takeover index: the positive root of dist2(a, n) = dist2(b, n), a quadratic in n
const take=(a,b)=>{const A=4*(a.s-b.s),B=4*(a.q*a.s-b.q*b.s),C=a.q*a.q-b.q*b.q;const r1=(-B-Math.sqrt(B*B-4*A*C))/(2*A),r2=(-B+Math.sqrt(B*B-4*A*C))/(2*A);return Math.max(r1,r2)};
const body=h.split('<th>A338227 there: evenness</th></tr></thead><tbody>\n')[1].split('</tbody>')[0];
const trs=body.split('</tr>').filter(r=>r.includes('<td>')).map(r=>[...r.matchAll(/<td>([^<]*)<\/td>/g)].map(m=>m[1]));
const num=x=>Number(x.replace(/,/g,'').replace('%',''));
assert.equal(trs.map(r=>num(r[0])).join(),'5,12,29,70,169,408,985,2378,5741,13860,33461','Pell steps listed');
// n = 3,000,000 terms of A338227: m = floor(sqrt(floor(n²/2))), a = floor(n²/2) mod m (all below 2^53), spot-checked against the page.
const N=3000000,M=new Float64Array(N+1),Av=new Float64Array(N+1);
for(let n=2;n<=N;n++){const x=Math.floor(n*n/2);let m=Math.floor(Math.sqrt(x));while((m+1)*(m+1)<=x)m++;while(m*m>x)m--;M[n]=m;Av[n]=x%m}
for(const n of [2,3,4,22,1000,99991,2999999])assert.equal(`${M[n]},${Av[n]}`,evaluate(`(()=>{const d=exact(${n});return d.m+','+d.a})()`),`terms at ${n}`);
const pos=n=>{const t=2*Math.PI*Av[n]/M[n];return [M[n]*Math.cos(t),M[n]*Math.sin(t)]};
const near=n=>{const [x,y]=pos(n);let b=Infinity,o=0;for(let d=1;d<2*b+3;d++)for(const k of [n-d,n+d]){if(k<2||k>N)continue;const [u,v]=pos(k),r=Math.hypot(u-x,v-y);if(r<b){b=r;o=d}}return {o,b}};
for(const r of trs){const i=steps.findIndex(c=>c.q===num(r[0])),c=steps[i];
  const from=take(steps[i-1],c),to=take(c,steps[i+1]);assert.equal(num(r[1]),Math.round(from),`takeover at ${c.q}`);assert.equal(num(r[2]),Math.round(to),`handover at ${c.q}`);assert.equal(r[3],(to/from).toFixed(2));
  // just inside the reign, c is the nearest; just outside, it is not
  for(const [n,inside] of [[from*1.001,true],[to*0.999,true],[from*0.999,false],[to*1.001,false]])assert.equal(dist2(c,n)===Math.min(...steps.map(s=>dist2(s,n))),inside,`reign of ${c.q} at ${n}`);
  // lowest evenness: scan the reign on a log grid, then compare with the table
  let lo=9,at=0;for(let e=Math.log10(from);e<=Math.log10(to);e+=2e-6){const v=ratio(10**e);if(v<lo){lo=v;at=10**e}}
  assert.equal(r[4],lo.toFixed(4),`lowest at ${c.q}`);assert.ok(Math.abs(num(r[5])-at)<=Math.max(0.5,2e-5*at),`lowest at n for ${c.q}: ${r[5]} vs ${at}`);assert.ok(Math.abs(at/(Math.SQRT2*c.q*c.q/Math.PI)-1)<(c.q>=70?1e-3:0.03),`√2·q²/π at ${c.q}`);
  if(r[6]==='–'){assert.ok(num(r[5])*1.3>N-5000);continue}
  let hit=0,k=0,s=0;const a=Math.ceil(num(r[5])/1.3),b=Math.floor(num(r[5])*1.3),st=Math.max(1,Math.floor((b-a)/400));
  for(let n=a;n<=b;n+=st){const z=near(n);k++;if(z.o===c.q)hit++;s+=z.b/Math.sqrt(2*Math.PI*M[n]/Math.SQRT2)}
  assert.equal(r[6],(100*hit/k).toFixed(0)+'%',`A338227 share at ${c.q}`);assert.equal(r[7],(s/k).toFixed(3),`A338227 evenness at ${c.q}`)}
// the floor: computed up to 10^9 the rotation never goes below 2^(−1/4) = 0.8409
let low=9;for(let e=1;e<=9;e+=1e-4)low=Math.min(low,ratio(10**e));assert.ok(low>2**-0.25-1e-6&&low<0.84095,`floor ${low}`);
assert.equal((2**-0.25).toFixed(4),'0.8409');assert.equal(Math.sqrt(2/Math.sqrt(5)).toFixed(4),'0.9457');
for(const c of steps.slice(10,20))assert.ok(Math.abs(c.q*Math.sqrt(c.s)/Math.PI-1/(2*Math.SQRT2))<1e-6,'q‖q√2‖ → 1/(2√2)');
const plain=h.replace(/<[^>]+>/g,'');
for(const t of ['an index about 3 + 2√2 = 5.83 times larger','lowest at n ≈ √2·q²/π','The integer rounding lowers the evenness near the centre (0.69 at the 12-arms)','fall towards 2−1/4 = 0.8409 and, computed up to n = 109, never go below it','The golden ratio gives √(2/√5) = 0.9457 the same way','The companion page A344348 does the same with e in place of √2','There every value occurs, infinitely often'])assert.ok(plain.includes(t),t);
assert.equal(trs.find(r=>r[0]==='12')[7],'0.688');}
console.log('Passed: Pell step of the nearest neighbour and the evenness floor.');

// The page's own words, charts and script, byte for byte. Change these sums only together with a deliberate change of the text or the arithmetic.
{const {createHash}=await import('node:crypto');const sha=s=>createHash('sha256').update(s).digest('hex');
const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0],main=html.slice(html.indexOf('<main>'),html.indexOf('</main>')+7),style=html.match(/<style>([\s\S]*?)<\/style>/)[1];
assert.equal(sha(script),'16961c313b082ac9072b55ac3032bae8af024616e4faffaadd9e836a509916c1','script of the sections');
assert.equal(sha(main),'de0373d0f21c16b8d2c83c4c82a0dd155f5033f9aea6d2fc3fd65749bf29a0f8','words, tables and links of the sections');
assert.equal(sha(style),'9c75d21ebed99f5ede340d8ace48a6b375197fee1348652441c823d640859d32','style of the plain page');}
console.log('Passed: text and arithmetic of the sections unchanged.');

// The blocks of the lit page: each is a script of its own, parses, and loads nothing from elsewhere.
const block=id=>{const m=html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));assert.ok(m,`block ${id}`);return m[1]};
for(const id of ['sq-early','shared-code','sq-core','sq-figures','sq-panel','sq-scene','sq-start']){const code=block(id);new vm.Script(code,{filename:id});assert.doesNotMatch(code,/https?:\/\/|\bimport\b\s*\(|fetch\(/,id);}
assert.doesNotMatch(html,/<script[^>]+src=/);assert.equal([...html.matchAll(/<div id="sq-stage"/g)].length,1);

// Every lamp of the picture stands where the page's own charts put the same number.
{const box=vm.createContext({});vm.runInContext(block('shared-code'),box);const L=box.Lamps,E=id=>elements.get(id),N=10000;
assert.deepEqual(Array.from(L.SPIRALS,s=>s.id),['a338227','silver','sacks','arch','sun','gold','own']);
for(let n=2;n<=200000;n+=n<5000?1:97){const a=L.a338227(n),b=evaluate(`(()=>{const d=exact(${n});return [d.x,d.m,d.a]})()`);assert.equal(`${a.x},${a.m},${a.a}`,`${b[0]},${b[1]},${b[2]}`);
  const g=L.golden(n),q=evaluate(`(()=>{const d=goldenExact(${n});return [d.s,d.h,d.e]})()`);assert.equal(`${g.s},${g.h},${g.e}`,`${q[0]},${q[1]},${q[2]}`);}
E('spiralN').value=String(N);E('spiralAll').checked=true;E('spiralGap').value='all';E('spiralColor').value='n';E('spiralCurve').value='none';
const charts={a338227:['spiralXY(spiralPts[k-2],spiralMeta)','spiralMeta'],silver:['silverXY(k,silverMeta)','silverMeta'],sacks:['sacksXY(k,sacksMeta)','sacksMeta'],arch:['archXY(k,archMeta)','archMeta'],sun:['sunXY(k,sunMeta)','sunMeta'],gold:['goldXY(goldPts[k-1],goldMeta)','goldMeta']};
for(const law of ['own','linear','sqrt']){E('spiralRadius').value=law;evaluate('drawSpirals()');
  for(const s of L.SPIRALS){if(s.id==='own')continue;const f=L.field(s.id,N),power=law==='own'?s.own:law==='linear'?1:.5,[xy,meta]=charts[s.id],P=evaluate(`({cx:${meta}.cx,cy:${meta}.cy,R:${meta}.R})`),at=evaluate(`(()=>{const o=[];for(let k=2;k<=${N};k++)o.push(${xy});return o})()`);let worst=0;
    for(let k=2;k<=N;k++){const r=L.radius(f.raw[k-1],f.raw[N-1],power),t=2*Math.PI*f.turn[k-1];worst=Math.max(worst,Math.hypot(r*Math.cos(t)-(at[k-2][0]-P.cx)/P.R,r*Math.sin(t)-(P.cy-at[k-2][1])/P.R));}
    assert.ok(worst<2e-6,`${s.id}, radius ${law}: largest distance ${worst} of the radius`);}}
E('spiralRadius').value='own';
// primes, gaps, curves and remainders as on the page
const p=L.sieve(N*3),q=evaluate(`sieve(${N*3})`);assert.ok(p.every((v,i)=>v===q[i]));
for(const mode of ['gapPrev','gapNext','gapPrev2','gapNext2']){const a=L.gaps(p,N,mode),b=evaluate(`makeGaps(sieve(${N*3}),${N})`)[mode];assert.ok(a.every((v,i)=>v===b[i]),mode);}
for(const id of ['euler','legendre','k17','squares','pronic','triangular','arm12','arm29','arm70','arm408']){E('spiralCurve').value=id;evaluate('armStart=24');assert.deepEqual(Array.from(L.curve(id,N,24)),Array.from(evaluate(`curveValues(${N})`)),id);}
const f=L.field('a338227',N),mod8=L.classes(f,{colour:'mod8',test:'a',p,step:12,turn:0});assert.equal(mod8.filter(c=>c===12).length,0,'no prime output ≡ 5 (mod 8)');assert.ok([10,11,13].every(c=>mod8.includes(c)));
const col=L.classes(f,{colour:'prime',test:'a',p,step:12,turn:0});assert.equal(col[0],0);assert.equal(col.filter(c=>c===2).length,evaluate(`(()=>{let c=0;for(let n=2;n<=${N};n++)if(prime(exact(n).a))c++;return c})()`));
// the step to the nearest neighbour agrees with the table in section 01, for the linear radius
for(const [from,to,step] of [[26,152,12],[155,900,29],[910,5290,70],[5310,30900,169],[31000,180000,408]])for(const n of [from,Math.round(Math.sqrt(from*to)),to])assert.equal(L.nearestStep(Math.SQRT2,n,1),step,`nearest at ${n}`);
assert.equal(L.nearestStep(1/(2*Math.PI),10000,1),44);assert.equal(L.nearestStep(1/(2*Math.PI),300000,1),710);
// a turn of one's own: exact for simple fractions, a million numbers, and the first number of A338227 has no place
const own=L.field('own',7000,1/7);for(let k=1;k<=7000;k+=11)assert.ok(Math.abs(((own.turn[k-1]*7-k%7)%7+7.5)%7-.5)<1e-4);
const big=L.field('a338227',1000000),last=evaluate('exact(1000000)');assert.equal(big.out[999999],last.a);assert.equal(big.raw[999999],last.m);assert.equal(big.raw[0],-1);
assert.equal(JSON.stringify(L.factors(3719)),'[[3719,1]]');assert.equal(JSON.stringify(L.factors(360)),'[[2,3],[3,2],[5,1]]');}
console.log('Passed: every lamp of the picture stands where the charts put its number.');
