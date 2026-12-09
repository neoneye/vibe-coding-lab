// Recompute every number quoted on the page, independently of the page's own helpers where practical.
// node test.mjs            sieves the primes below 10^8 (about 20 seconds)
// node test.mjs --full     sieves the primes below 10^9 (about three minutes)
// node test.mjs --limit=N  any other bound, at least 10^7
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,OFFLINE,WINDOWS,gcdInv,mulmod,makeSieve,makeCollector,compute,singular,gapWeights,decadeModel,cipolla,HBINS,KMAX};', sandbox);
const S = sandbox.S, { OEIS, OFFLINE } = S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : process.argv.includes('--full') ? 1e9 : 1e8;
assert.ok(LIMIT >= 1e7, 'the limit must be at least 10^7');

// --- Independent reference: a plain sieve and the definitions in BigInt.
const REF = 3_000_000, KEEP = 200_000;
const comp = new Uint8Array(REF + 1), P = [0];
for (let i = 2; i <= REF; i++) { if (!comp[i]) { P.push(i); for (let j = i * i; j <= REF; j += i) comp[j] = 1; } }
const B = BigInt, mod = (x, m) => ((x % m) + m) % m;
const a = n => Number(B(n) * B(P[n + 1]) % B(P[n]));
const b = n => Number(B(n) * B(P[n]) % B(P[n + 1]));
const inv = (x, m) => { let [r0, r1, s0, s1] = [B(m), B(x), 0n, 1n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return Number(mod(s0, B(m))); };

// The OEIS values the window computation is compared with (fetched December 2026): A038626(k), and the b-file of A062742.
const OEIS_A038626 = { 28: 145935689357, 30: 1003652347080, 32: 6935812012540, 34: 48133044020749 }, BFILE_A062742 = { 30: 1003652347100, 32: 6935812012543, 34: 48133044020752 };
const t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`sieved ${(C.n + 1).toLocaleString('en-US')} primes below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const KNOWN_PI = { 1e7: 664579, 1e8: 5761455, 1e9: 50847534, 1e10: 455052511, 1e11: 4118054813, 1e12: 37607912018 };
if (KNOWN_PI[LIMIT]) eq(C.n + 1, KNOWN_PI[LIMIT], 'pi(limit)');

// --- 01: listed terms.
eq(OEIS.A340649.length, 64);
OEIS.A340649.forEach((v, i) => eq(a(i + 1), v, `A340649(${i + 1})`));
OEIS.A340128.forEach((v, i) => eq(b(i + 1), v, `A340128(${i + 1})`));
OEIS.A340781.forEach((v, i) => { const n = i + 1; eq(Number(B(n - 1) * B(P[n + 1]) % B(P[n])), v, 'A340781'); eq(v, (n - 1) * (P[n + 1] - P[n]) % P[n], 'A340781 = (n−1)·g mod p'); });
OEIS.A141042.forEach((v, i) => eq((i + 1) * (P[i + 2] - P[i + 1]), v, 'A141042'));
for (let n = 1; n <= KEEP; n++) {
  const p = P[n], g = P[n + 1] - p;
  if (C.p[n] !== p || C.g[n] !== g || C.a[n] !== a(n)) assert.fail(`collector differs at ${n}`);
  if (a(n) !== n * g % p) assert.fail(`a = n·g mod p fails at ${n}`);
  if (Number(B(a(n)) * B(inv(n % p, p)) % B(p)) !== g % p) assert.fail(`inverse fails at ${n}`);
  if (S.gcdInv(n % p, p) !== inv(n % p, p)) assert.fail('gcdInv');
  if (!(g < p) && n > 1) assert.fail('Bertrand');
}
checks += 5;

// --- 02: the inverse everywhere below the limit; mulmod on large arguments.
eq(C.failInverse, 0); eq(C.failRule, 0); eq(C.failMirror, 0); eq(C.mirror.other, 0);
for (let i = 0; i < 20000; i++) { const m = Math.floor(Math.random() * 2 ** 34) + 2, x = Math.floor(Math.random() * m), y = Math.floor(Math.random() * m); if (S.mulmod(x, y, m) !== Number(B(x) * B(y) % B(m))) assert.fail('mulmod'); }
checks++;

// --- 03: the rule and the k shares.
for (let n = 1; n <= KEEP; n++) {
  const p = P[n], g = P[n + 1] - p, k = Math.floor(n * g / p), L = p / n;
  if (a(n) !== n * g - k * p) assert.fail('a = n·g − k·p');
  if (!(g / (k + 1) < L && (k === 0 || L < g / k))) assert.fail(`rule at ${n}`);
  if (n * g === k * p && k > 0) assert.fail('equality');
}
checks++;
let tot = 0, k0 = 0; for (const D of C.decades) if (D) { tot += D.count; k0 += D.k[0]; }
ok(k0 / tot < 1 - Math.exp(-1), 'k = 0 share below 1 − 1/e'); quoted('1 − 1/e = 63.2 %'); eq((100 * (1 - Math.exp(-1))).toFixed(1), '63.2');
console.log('k = 0 share:', (100 * k0 / tot).toFixed(2), '%');
for (const D of C.decades) if (D && D.j >= 5) { const d = D.gapSum / D.count - D.ratioSum / D.count; ok(d > 0.9 && d < 1.2, `mean gap − p/n = ${d}`); }
quoted('the mean gap exceeds p/n by about 1');
let kerr = 0; for (const D of C.decades) if (D && D.j >= 4) { const M = S.decadeModel(D); for (const i of [0, 1, 2]) kerr = Math.max(kerr, Math.abs(D.k[i] / D.count - M.k[i])); }
ok(kerr < 0.035, `k model error ${kerr}`); console.log('k model error from 10^4:', (100 * kerr).toFixed(1), 'points');
// Cipolla against p/n at large n
for (const n of [1e4, 1e5, 2e5]) ok(Math.abs(S.cipolla(n) - P[n] / n) < 0.15, `Cipolla at ${n}: ${S.cipolla(n)} vs ${P[n] / n}`);

// --- 04: A343496, A062742.
const firstRay = []; for (let n = 1; n < P.length - 1; n++) { const g = P[n + 1] - P[n]; if (g * n < P[n] && firstRay[g] === undefined) firstRay[g] = n; }
for (let m = 1; m <= 6; m++) eq(firstRay[2 * m], OEIS.A343496[m - 1], `A343496(${m}) from the reference`);
for (let m = 1; m <= OEIS.A343496.length; m++) {
  const off = OFFLINE.terms.find(t => t.m === m); eq(off.n, OEIS.A343496[m - 1], `offline A343496(${m})`);
  if (C.first[2 * m] !== undefined) eq(C.first[2 * m], OEIS.A343496[m - 1], `live A343496(${m})`);
  ok(OEIS.A343496[m - 1] >= OEIS.A062742[2 * m - 1], 'A343496(m) ≥ A062742(2m)');
}
for (const t of OFFLINE.terms) { ok(t.n >= OEIS.A062742[2 * t.m - 1], `offline term ${t.m} ≥ A062742`); if (t.n <= KEEP) eq(P[t.n], t.p); }
eq(OEIS.A343496[1], OEIS.A062742[3], 'equality at m = 2'); quoted('as for m = 2');
for (const [k, n] of Object.entries(OFFLINE.quot)) if (OEIS.A062742[k - 1] !== undefined) eq(n, OEIS.A062742[k - 1], `offline A062742(${k})`);
for (let k = 1; k <= 19; k++) if (C.firstQuot[k] !== undefined) eq(C.firstQuot[k], OEIS.A062742[k - 1], `live A062742(${k})`);
for (const [e, v] of Object.entries(OFFLINE.pi)) if (KNOWN_PI[10 ** e] !== undefined) eq(v, KNOWN_PI[10 ** e], `offline pi(10^${e})`);
const newTerms = OFFLINE.terms.filter(t => t.m > OEIS.A343496.length).map(t => t.m);
console.log('new terms for m =', newTerms.join(', '), OFFLINE.complete ? '(offline search complete below 2^41)' : '(OFFLINE RUN NOT COMPLETE)');
if (OFFLINE.complete) {
  eq(newTerms.join(), '12,13', 'the sieve to 2^41 gives m = 12 and 13'); quoted('It gives m = 12 and 13.');
  const maxE = Math.max(...Object.keys(OFFLINE.pi).map(Number)); quoted(`π(10k) for k ≤ ${maxE}`);
  ok(OFFLINE.limit === 2 ** 41); quoted('below 241 ≈ 2.2·1012, all 80,316,571,436 of them');
  eq(OFFLINE.primesBelowLimit, 80316571436, 'π(2^41) (A007053)');
  ok(!OFFLINE.terms.some(t => t.m === 14), 'no term for m = 14 below 2^41');
  ok(Math.max(...Object.keys(OFFLINE.quot).map(Number)) === 27, 'A062742 known to k = 27 below 2^41');
}
// not the first occurrence of the gap (A000230): that comes far earlier
for (let m = 1; m <= 6; m++) { let f = 0; for (let n = 1; n < P.length - 1; n++) if (P[n + 1] - P[n] === 2 * m) { f = n; break; } ok(f < OEIS.A343496[m - 1] || m === 1 && f <= 5, `first gap ${2 * m} earlier`); }
quoted('It is not the first occurrence of the gap 2m (A000230)');

// --- 05: the histogram and the comb.
const D7 = C.decades[7];
if (D7) {
  const M = S.decadeModel(D7); let tv = 0, tvE = 0; const bw = 1 / S.HBINS;
  for (let i = 0; i < S.HBINS; i++) { tv += Math.abs(D7.hist[i] / D7.count - M.hist[i]) / 2; const e = (Math.exp(-i * bw) - Math.exp(-(i + 1) * bw)) / (1 - Math.exp(-1)); tvE += Math.abs(D7.hist[i] / D7.count - e) / 2; }
  ok(tv < 0.03, `histogram vs model ${tv}`); ok(tvE > 0.2, `histogram vs exponential ${tvE}`);
  console.log('histogram TV from 10^7: model', tv.toFixed(3), 'exponential', tvE.toFixed(3));
}
// about nine teeth near 10^9: L ≈ 19
{ const L = 1e9 / 50847534; ok(Math.abs(S.cipolla(50847534) - L) < 0.05, 'Cipolla near 1e9'); ok(Math.round(L) === 20 && Math.round(L / 2) === 10, `L near 1e9: ${L}`); }
quoted('where L is about 20, there are still only about ten of them');

// --- 06: the mirror identity, independently.
let same = 0, less = 0;
for (let n = 2; n <= KEEP; n++) {
  const p = P[n], q = P[n + 1], g = q - p, k = Math.floor(n * g / p), k2 = Math.floor(n * g / q), s = a(n) + b(n);
  if (b(n) !== mod(-n * g, q) || b(n) !== q - (n * g % q)) assert.fail('b = −n·g mod q');
  if (s !== (k2 + 1) * q - k * p) assert.fail('a + b');
  if (k2 === k) { same++; if (s !== q + k * g) assert.fail('k′ = k'); } else if (k2 === k - 1) { less++; if (s !== k * g) assert.fail('k′ = k − 1'); } else assert.fail('k′');
  if (k === 0 && s !== q) assert.fail('mirror on the rays');
}
checks += 4; ok(less > 0, 'k′ = k − 1 occurs');

// --- 03: steps along a line, repeats and flat runs, independently on the reference primes.
{
  const N = P.length - 3, k = n => Math.floor(n * (P[n + 1] - P[n]) / P[n]), g = n => P[n + 1] - P[n];
  let rep = 0, flat = 0, eqSteps = 0; const other = [], runs = []; let run = 1;
  for (let n = 1; n < N; n++) {
    if (g(n) === g(n + 1) && k(n) === k(n + 1)) { eqSteps++; if (a(n + 1) - a(n) !== g(n) * (1 - k(n))) assert.fail(`step rule at ${n}`); }
    if (a(n) === a(n + 1)) { rep++; if (g(n) === g(n + 1) && k(n) === 1 && k(n + 1) === 1) flat++; else other.push(n); run++; }
    else { if (run > 1 && n + 1 - run > 1) { const R = runs[run] || (runs[run] = { count: 0, firstN: n + 1 - run }); R.count++; } run = 1; }
  }
  eq(other.join(), '1', 'the only repeat that is not a flat run is n = 1'); ok(rep - flat === 1);
  eq(runs[2].firstN, 15); eq(P[15], 47); eq(a(15), 43); eq(a(16), 43); quoted('43, 43 at n = 15 (the primes 47, 53, 59)');
  eq(runs[3].firstN, 54); eq(P[54], 251); eq([a(54), a(55), a(56)].join(), '73,73,73'); quoted('73, 73, 73 at n = 54 (251, 257, 263, 269)');
  // the page's collector on the same range gives the same counts
  const c = S.compute(P[N], 10); eq(c.n, N - 1); eq(c.rep.total, rep - (a(N - 1) === a(N) ? 1 : 0)); eq(c.failStep, 0);
  for (const r of [2, 3]) ok(Math.abs(c.runs[r].count - runs[r].count) <= 1 && c.runs[r].firstN === runs[r].firstN, `runs of ${r}`);
  // the first repeats, the list compared with A219096, and where the gap of 6 stops wrapping
  const first = []; for (let n = 2; first.length < 7; n++) if (a(n) === a(n + 1)) first.push(n);
  eq(first.join(', '), '2, 15, 36, 39, 54, 55, 73'); quoted('begin 15, 36, 39, 54, 55, 73, 102');
  let last6 = 0, firstOther = 0; for (let n = 3; n < N; n++) if (a(n) === a(n + 1)) { if (g(n) === 6) last6 = n; else if (!firstOther) firstOther = n; }
  ok(last6 < 189 && firstOther > 189, `gap-6 repeats end at ${last6}, others begin at ${firstOther}`);
  let lastBelow6 = 0; for (let n = 1; n < N; n++) if (P[n] < 6 * n) lastBelow6 = n; eq(lastBelow6, 189); quoted('(after n = 189)');
  // seven primes in progression: the gap is a multiple of 210, so p/n > 105 and p is beyond e^106
  eq(2 * 3 * 5 * 7, 210); ok(Math.abs(106 / Math.LN10 - 46) < 0.1); quoted('p beyond about 1046');
}
eq(C.failStep, 0); eq(C.failSibling, 0); eq(C.rep.other.join(), '1'); eq(C.rep.flat, C.rep.total - 1);
if (LIMIT >= 1e8) { eq(C.runs[4].firstN, 654926); eq(C.runs[4].firstP, 9843019); eq(C.runs[4].gap, 30); eq(C.runs[3].firstP, 251); }
if (LIMIT >= 1e9) { eq(C.runs[5].firstP, 121174811); eq(C.runs[5].gap, 30); ok(C.n > 5e7, 'no other repeats for n < 5·10^7'); }
quoted('251 starts the first four consecutive primes in progression, 9,843,019 the first five and 121,174,811 the first six');
console.log('repeats:', C.rep.total, 'runs:', C.runs.map((R, r) => R ? `${r}×${R.count}` : '').filter(Boolean).join(' '));

// --- 06: the sibling identity with A347342, in BigInt.
{
  let below = 0;
  for (let n = 2; n <= KEEP; n++) {
    const p = P[n], g = P[n + 1] - p, m = Math.floor(p / n), w = Math.floor(n * g / p);
    if (B(a(n)) !== B(n) * B(g - w * m) - B(w) * B(p % n)) assert.fail(`sibling identity at ${n}`);
    const m2 = Math.floor(P[n + 1] / (n + 1));
    if (g < m && m2 === m) { below++; if (a(n) !== n * (((P[n + 1] % m) - (p % m) + m) % m)) assert.fail(`A347342 step at ${n}`); }
  }
  ok(below > KEEP / 3); checks += 2;
}

// --- 04: the windows beyond 2^41. The index of one prime is taken from the offline run; everything near it is re-sieved here.
{
  const dusart = n => { const l = Math.log(n), ll = Math.log(l); return l + ll - 1 + (ll - 2) / l; };
  const top = Math.max(...S.WINDOWS.map(w => w.ray.p)) + 1e6, sq = Math.ceil(Math.sqrt(top)), sm = new Uint8Array(sq + 1), bp = [];
  for (let i = 2; i <= sq; i++) if (!sm[i]) { bp.push(i); for (let j = i * i; j <= sq; j += i) sm[j] = 1; }
  const primesIn = (lo, hi) => { const seg = new Uint8Array(hi - lo + 1), out = []; for (const p of bp) { if (p * p > hi) break; for (let x = Math.max(p * p, Math.ceil(lo / p) * p); x <= hi; x += p) seg[x - lo] = 1; } for (let x = lo; x <= hi; x++) if (!seg[x - lo]) out.push(x); return out; };
  const waits = [];
  for (const w of S.WINDOWS) {
    const k = w.k; ok(k % 2 === 0 && w.from >= 688383 && dusart(w.from) < k && dusart(w.first) > k - 0.01, `Dusart below ${k} up to the window`);
    ok(w.piFrom >= w.from && k * w.from < 2 ** 53 && w.ray.p < 2 ** 53);
    const Q = primesIn(k * w.smallest - 20000, w.ray.p + 2000), i0 = Q.indexOf(w.firstPrime); ok(i0 > 0, 'firstPrime is prime');
    const idx = i => w.first + (i - i0);                       // index of Q[i], given that of firstPrime
    ok(w.firstPrime >= k * w.first, 'the quotient reaches k at first');
    for (let i = 1; i < i0; i++) if (Q[i] >= k * idx(i)) assert.fail(`quotient reaches ${k} before first`);
    let smallest = 0; for (let i = 1; i < Q.length - 1 && !smallest; i++) if (Q[i] <= k * idx(i) && k * idx(i) < Q[i + 1]) smallest = idx(i);
    eq(smallest, w.smallest, `smallest solution for ${k}`); eq(w.smallest, OEIS_A038626[k], `A038626(${k})`);
    let ray = 0; for (let i = i0; i < Q.length - 1 && !ray; i++) if (Q[i + 1] - Q[i] === k && k * idx(i) < Q[i]) ray = i;
    eq(idx(ray), w.ray.n, `A343496(${k / 2})`); eq(Q[ray], w.ray.p);
    if (OEIS.A062742[k - 1] !== undefined) eq(w.first, OEIS.A062742[k - 1], `A062742(${k})`); else eq(w.first, BFILE_A062742[k], `b-file A062742(${k})`);
    waits.push(w.ray.n - w.first);
  }
  eq(S.WINDOWS.map(w => w.k).join(), '28,30,32,34'); eq(waits.join(), '51,326,57,110');
  console.log('window terms:', S.WINDOWS.map(w => `a(${w.k / 2}) = ${w.ray.n}`).join(', '));
  quoted('between 0.11 and 0.16 % short of the boundary'); for (const w of S.WINDOWS) ok((w.first - w.from) / w.first < 0.0016 + 5e-5 && (w.first - w.from) / w.first > 0.0011);
  // the expected waits of the gap model
  const all = [...OEIS.A343496.map((n, i) => [i + 1, n]), ...OFFLINE.terms.filter(t => t.m > 11).map(t => [t.m, t.n]), ...S.WINDOWS.map(w => [w.k / 2, w.ray.n])];
  let sw = 0, se = 0; for (const [m, n] of all) { const q2 = OEIS.A062742[2 * m - 1] ?? S.WINDOWS.find(w => w.k === 2 * m).first; sw += n - q2; se += 1 / S.gapWeights(2 * m + 1 + 1 / Math.log(q2 + 2))[m - 1] - 1; }
  console.log('waits:', sw, 'expected:', se.toFixed(0)); ok(sw > se / 3 && sw < 3 * se, 'waits of the size the model expects');
}

// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e7", "1e8", "1e9"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "1e9", "1000000000", "1,000,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "12000000"].map(pick)) === J(["1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "1e9", "1e9", "1e9", "1e7", "1e9", "1e7", "1e7", "1e7", "1e7", "1e7"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
console.log(`all ${checks} checks passed`);
