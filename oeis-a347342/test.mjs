// Recompute every number quoted on the page, independently of the page's own helpers where practical.
// node test.mjs            sieves the primes below 10^9 (about 15 seconds)
// node test.mjs --full     sieves the primes below 10^10 (a few minutes)
// node test.mjs --limit=N  any other bound, at least 10^7
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,OFFLINE,WINDOWS,BFILE_A062742,gcd,units,phi,makeSieve,makeCollector,compute,piTable,classStats,singular,gapModel,a350493};', sandbox);
const S = sandbox.S, { OEIS, OFFLINE } = S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const quoted = s => assert.ok(text.includes(s), `page quotes "${s}"`);
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
// arrays made inside the vm context have another Array prototype, so compare their contents
const same = (a, b, m) => { assert.equal(JSON.stringify(Array.from(a)), JSON.stringify(Array.from(b)), m); checks++; };

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : process.argv.includes('--full') ? 1e10 : 1e9;
assert.ok(LIMIT >= 1e7, 'the limit must be at least 10^7');

// --- Independent reference: a plain sieve and the definitions written out directly.
const REF = 3_000_000, KEEP = 200_000;
const comp = new Uint8Array(REF + 1), P = [0];           // P[n] = prime(n)
for (let i = 2; i <= REF; i++) { if (!comp[i]) { P.push(i); for (let j = i * i; j <= REF; j += i) comp[j] = 1; } }
const pi = x => { let lo = 0, hi = P.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (P[mid] <= x) lo = mid; else hi = mid - 1; } return lo; };
const m = n => Number(BigInt(P[n]) / BigInt(n));
const a = n => P[n] % m(n);
const gcd = (x, y) => { while (y) [x, y] = [y, x % y]; return x; };
ok(P.length > KEEP + 1);

const t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`sieved ${C.n.toLocaleString('en-US')} primes below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const KNOWN_PI = { 1e7: 664579, 1e8: 5761455, 1e9: 50847534, 1e10: 455052511 };
if (KNOWN_PI[LIMIT]) eq(C.n, KNOWN_PI[LIMIT], 'pi(limit)');

// --- 01: the entry, the listed terms, the identity.
eq(OEIS.A347342.length, 86);
OEIS.A347342.forEach((v, i) => eq(a(i + 1), v, `A347342(${i + 1})`));
for (let n = 1; n <= KEEP; n++) {
  if (C.prime[n] !== P[n] || C.mod[n] !== m(n) || C.a[n] !== a(n)) assert.fail(`collector differs from the definition at n = ${n}`);
  if ((P[n] % n) % m(n) !== a(n)) assert.fail(`(prime mod n) mod m fails at n = ${n}`);
}
checks += 2;
OEIS.A004648.forEach((v, i) => eq(P[i + 1] % (i + 1), v, 'A004648'));
OEIS.A038605.forEach((v, i) => eq(m(i + 1), v, 'A038605'));
quoted('a(n) = (prime(n) mod n) mod m(n) = A004648(n) mod A038605(n)');

// --- 02: the modulus moves by ±1, the gap bound, the first step down.
eq(C.maxStep, 1, 'the modulus never changes by more than 1');
eq(C.maxGapAt, 4); eq(C.maxGapRatio, 0.8);
for (let n = 1; n < KEEP; n++) {
  if (Math.abs(m(n + 1) - m(n)) > 1) assert.fail('step larger than 1');
  if (P[n + 1] - P[n] > n + 1) assert.fail('gap larger than n + 1');
  if (n >= 2 && P[n] >= n * n) assert.fail('prime(n) ≥ n²');
}
checks += 3;
const downs = C.changes.filter(x => x[3] < x[2]).map(x => x[0]);
same(downs.slice(0, 6), [2, 70, 182, 1053, 6458, 6461]);
eq(m(69), 5); eq(m(70), 4); quoted('for the first time after n = 2 at n = 70');
// n never divides prime(n) for n > 1
for (let n = 2; n <= KEEP; n++) if (P[n] % n === 0) assert.fail('n divides prime(n)');
// x/(25 ln²x) is below pi(x) from Dusart's bound on
ok(396738 / (25 * Math.log(396738) ** 2) < pi(396738)); quoted('396,738');

// Stretches: the browser run, the offline table and the OEIS.
const liveMax = (() => { let k = 0; while (C.complete(k + 1)) k++; return k; })();
ok(liveMax >= 12, 'at least twelve finished stretches');
for (let k = 1; k <= liveMax; k++) {
  const L = C.per[k], O = OFFLINE.rows[k];
  eq(L.first, OEIS.A062742[k - 1], `first n, k = ${k}`); eq(L.last, OEIS.A102281[k - 1], `last n, k = ${k}`);
  if (k !== 23 && k !== 24) eq(L.count, OEIS.A072916[k - 1], `count, k = ${k}`);
  for (const f of ['count', 'first', 'last', 'ups', 'downs', 'pairs', 'rep']) eq(L[f], O[f], `offline ${f}, k = ${k}`);
  same(Array.from(L.res), O.res, `offline residues, k = ${k}`);
  eq(L.ups - L.downs, k <= 2 ? 0 : 1, 'one more step up than down');
}
// independent recount of the stretches that end below n = 200,000
for (let k = 1; k <= 12; k++) {
  let count = 0, first = 0, last = 0;
  for (let n = 1; n <= KEEP; n++) if (m(n) === k) { count++; if (!first) first = n; last = n; }
  eq(count, C.per[k].count); eq(first, C.per[k].first); eq(last, C.per[k].last);
}
// the offline table itself
eq(OFFLINE.limit, 1e12); eq(OFFLINE.n, 37607912018); quoted('37,607,912,018');
const offKs = Object.keys(OFFLINE.rows).map(Number);
eq(Math.max(...offKs), 26, 'the modulus has reached 26 below 10^12'); quoted('has only reached 26');
eq(OFFLINE.complete, 24);
eq(offKs.reduce((s, k) => s + OFFLINE.rows[k].count, 0), OFFLINE.n, 'offline counts add up to pi(10^12)');
for (const k of offKs) {
  const O = OFFLINE.rows[k];
  eq(O.res.reduce((s, v) => s + v, 0), O.count, `offline residues add up, k = ${k}`);
  if (k >= 2) O.res.forEach((v, r) => { if (gcd(r, k) !== 1 && !(k === 2 && r === 0)) eq(v, 0, `no term with a common factor, k = ${k}`); });
  if (k > OFFLINE.complete) continue;
  eq(O.first, OEIS.A062742[k - 1]); eq(O.last, OEIS.A102281[k - 1]);
  if (k !== 23 && k !== 24) eq(O.count, OEIS.A072916[k - 1], `A072916(${k})`);
  if (k > 2) eq(O.ups - O.downs, 1);
}
// A072916(23) and A072916(24): the listed pair counts the dips below 24 after the first 24 as 24
const s23 = OFFLINE.rows[23], ex = OFFLINE.excursions23;
eq(s23.count, 1932223276); eq(OEIS.A072916[22], 1932223170); eq(s23.count - OEIS.A072916[22], 106);
eq(s23.last - s23.first + 1 - ex.below - ex.above, s23.count, 'span minus excursions');
quoted('1,932,223,170'); quoted('1,932,223,276');
const s24 = OFFLINE.rows[24];
eq(s24.count, 5038580340); eq(OEIS.A072916[23], 5038580446); eq(OEIS.A072916[23] - s24.count, 106);
eq(s24.first - s23.first - ex.below, OEIS.A072916[22], 'listed A072916(23) = indices with modulus 23 before the first 24');
eq(s23.last - s24.first + 1 - ex.above, 106, 'indices with modulus 23 after the first 24');
eq(OFFLINE.rows[25].count, OEIS.A072916[24], 'A072916(25) agrees');
quoted('5,038,580,446'); quoted('5,038,580,340'); quoted('106 more and 106 fewer');
// ratio of successive first indices
for (let k = 12; k <= 26; k++) { const r = OEIS.A062742[k - 1] / OEIS.A062742[k - 2]; ok(r > 2.50 && r < 2.61, `ratio at k = ${k}`); }
quoted('For 12 ≤ k ≤ 26 it lies between 2.50 and 2.61'); quoted('For 12 ≤ k ≤ 26 the factor lies between 2.50 and 2.61');

// Golomb's solutions
for (let k = 2; C.complete(k); k++) {
  const G = C.golomb[k];
  eq(G.count, OEIS.A038627[k - 1], `A038627(${k})`); eq(G.min, OEIS.A038626[k - 2], `A038626(${k})`);
  eq(G.max, OEIS.A102281[k - 2], `A102281(${k})`); eq(G.max, C.per[k - 1].last, 'largest solution = last n with modulus k − 1');
}
for (let k = 2; k <= 12; k++) {             // by brute force, with the reference sieve
  const sol = []; for (let j = 1; j * k <= REF && j <= KEEP; j++) if (pi(k * j) === j) sol.push(j);
  eq(sol.length, C.golomb[k].count); eq(sol[0], C.golomb[k].min); eq(sol[sol.length - 1], C.golomb[k].max);
}
{ const xs = []; for (let x = 2; xs.length < OEIS.A057809.length; x++) if (x % pi(x) === 0) xs.push(x);
  same(xs, OEIS.A057809); }
// every step up is a solution
for (const [n, p, from, to] of C.changes) if (to > from && n <= KEEP) eq(pi(to * (n - 1)), n - 1, 'step up gives a solution');

// --- 03: units.
for (let n = 2; n <= KEEP; n++) if (gcd(a(n), m(n)) !== 1) assert.fail(`common factor at n = ${n}`);
for (let n = 5; n <= KEEP; n++) if (a(n) === 0) assert.fail(`zero at n = ${n}`);
same([1, 2, 3, 4].map(a), [0, 0, 0, 0]); checks += 2;
let forbidden = 0; C.per.forEach(Q => { if (Q && Q.m >= 2) Q.res.forEach((v, r) => { if (gcd(r, Q.m) !== 1) forbidden += v; }); });
eq(forbidden, 1, 'a(1) = 0 is the only term with a common factor');

// --- 04: evenness and Chebyshev's bias, over all finished stretches (browser range, then offline).
const PI = S.piTable(2_200_000);
const row = k => C.complete(k) ? { ...C.per[k], x1: C.per[k].firstPrime, x2: C.per[k].lastPrime } : { ...OFFLINE.rows[k], x1: k * OFFLINE.rows[k].first, x2: (k + 1) * OFFLINE.rows[k].last };
let pos = 0, rowsCheb = 0, sumObs = 0, sumPred = 0;
for (let k = 3; k <= OFFLINE.complete; k++) {
  const r = row(k), U = S.units(k), E = r.count / U.length;
  let chi = 0; for (const u of U) chi += (r.res[u] - E) ** 2 / E;           // written out again here
  const st = S.classStats(k, r.res, r.count, r.x1, r.x2, PI);
  ok(Math.abs(st.chi - chi) < 1e-9); ok(chi < U.length - 1, `χ² below its degrees of freedom, k = ${k}`);
  if (k >= 11) ok(chi / (U.length - 1) < 0.15, `χ²/dof small, k = ${k}`);
  rowsCheb++; if (st.bias > 0) pos++; sumObs += st.bias; sumPred += st.biasPredicted;
}
ok(pos >= 0.8 * rowsCheb, 'non-square classes ahead in most stretches');
ok(sumObs > sumPred / 2 && sumObs < 2 * sumPred, 'summed bias within a factor of two of the prediction');
quoted('far below its number of degrees of freedom in every stretch up to modulus 24');
ok(Math.abs(Math.log(20) / Math.log(1e10) - 0.13) < 0.005); quoted('about 0.13');
// the offline end points k·first and (k+1)·last are within one gap of the real primes
for (let k = 3; k <= liveMax; k++) { const L = C.per[k]; ok(Math.abs(k * L.first - L.firstPrime) < 400 && Math.abs((k + 1) * L.last - L.lastPrime) < 400); }

// --- 05: consecutive terms.
for (let n = 1; n < KEEP; n++) if (m(n) === m(n + 1)) {
  const k = m(n), g = P[n + 1] - P[n];
  if ((a(n) + g) % k !== a(n + 1)) assert.fail('a(n+1) ≡ a(n) + g fails');
  if ((a(n + 1) === a(n)) !== (g % k === 0)) assert.fail('repeat ⇔ k divides g fails');
}
checks += 2;
for (let k = 3; k <= 12; k++) {             // repeats recounted from the reference sieve
  let pairs = 0, rep = 0; for (let n = 1; n < KEEP; n++) if (m(n) === k && m(n + 1) === k) { pairs++; if (a(n) === a(n + 1)) rep++; }
  eq(pairs, C.per[k].pairs); eq(rep, C.per[k].rep); eq(C.per[k].diff[0], rep);
  eq(C.per[k].diff.reduce((s, v) => s + v, 0), pairs);
}
for (let k = 11; k <= OFFLINE.complete; k++) {
  const r = row(k), f = S.phi(k), share = r.rep / r.pairs, ratio = share * f, lam = (r.x2 - r.x1) / (r.count - 1);
  if (k % 2) ok(ratio > 0.22 && ratio < 0.35, `odd k = ${k}: a quarter to a third (${ratio.toFixed(3)})`);
  else ok(ratio > 0.45 && ratio < 0.67, `even k = ${k}: a half to two thirds (${ratio.toFixed(3)})`);
  ok(lam - k > 1.6 && lam - k < 1.7, `mean gap − k near 1.65, k = ${k}`);
  if (k >= 12) { const model = S.gapModel(lam, k).dist[0]; ok(Math.abs(model / share - 1) < 0.1, `gap model within a tenth, k = ${k} (${model.toFixed(4)} against ${share.toFixed(4)})`); }
}
quoted('a quarter to a third'); quoted('a half to two thirds'); quoted('k + 1.65'); quoted('within a tenth of the observed share in every row from modulus 12 on');
eq(S.singular(2), 1); eq(S.singular(6), 2); ok(Math.abs(S.singular(30) - 8 / 3) < 1e-12); ok(Math.abs(S.singular(38) - 18 / 17) < 1e-12);
{ const M = S.gapModel(14.67, 13); ok(Math.abs(M.dist.reduce((s, v) => s + v, 0) - 1) < 1e-9); M.dist.forEach((v, d) => { if (d % 2 === 1) ok(v > 0); }); }

// --- 06: first occurrence of each value.
const firstVal = []; for (let n = 1; n <= KEEP; n++) if (firstVal[a(n)] === undefined) firstVal[a(n)] = n;
same(firstVal.slice(1, 11), [5, 13, 31, 75, 190, 445, 1063, 2701, 6480, 15929]);
quoted('5, 13, 31, 75, 190, 445, 1063, 2701, 6480, 15929'); quoted('5, 13, 31, 75, 190, 445, 1063, 2701, 6480, …');
C.firstVal.forEach((n, v) => eq(n, OFFLINE.firstVal[v], `first n with a(n) = ${v}`));
eq(firstVal[3], OEIS.A062742[3]); eq(firstVal[8], OEIS.A062742[8]); eq((P[31] + 1) % 4, 0); eq((P[2701] + 1) % 9, 0);
quoted('as at n = 31 and n = 2701');

// --- 07: A350493.
eq(OEIS.A350493.length, 72);
const sq = n => { const s = Math.floor(Math.sqrt(P[n])); return s * s; };
OEIS.A350493.forEach((v, i) => eq(sq(i + 1) % (i + 1), v, `A350493(${i + 1})`));
same(S.a350493(P, 72).slice(1), OEIS.A350493);
for (let n = 1; n < KEEP; n++) {
  const s2 = sq(n), q = Math.floor(s2 / n), b = s2 % n;
  if (q !== m(n) && q !== m(n) - 1) assert.fail(`q is not m or m − 1 at n = ${n}`);
  if (sq(n + 1) === s2 && b >= q && sq(n + 1) % (n + 1) !== b - q) assert.fail(`the step rule fails at n = ${n}`);
  if (n >= 13 && 4 * P[n] > n * n) assert.fail(`2√prime(n) > n at n = ${n}`);
  if (sq(n + 1) !== s2 && Math.sqrt(sq(n + 1)) - Math.sqrt(s2) !== 1) assert.fail('s increases by more than 1');
}
ok(4 * P[12] > 144, '2√prime(12) > 12'); checks += 4;

// --- 05: where the 1.65 comes from, and the sibling A340649.
{
  eq((1 / (Math.E - 1)).toFixed(3), '0.582'); quoted('k + 1/(e − 1) = k + 0.582'); eq((1 + 1 / (Math.E - 1)).toFixed(3), '1.582'); quoted('falls slowly towards 1.582');
  let worst = 0;
  for (let k = 12; k <= OFFLINE.complete; k++) { const O = OFFLINE.rows[k], lam = ((k + 1) * O.last - k * O.first) / (O.count - 1), pred = 1 / (Math.E - 1) + 1 + 1 / Math.log(Math.sqrt(O.first * O.last)); worst = Math.max(worst, Math.abs(lam - k - pred)); ok(lam - k > 1.6 && lam - k < 1.7, `mean gap − k near 1.65 at ${k}`); }
  ok(worst < 0.006, `mean gap − k against 1/(e − 1) + 1 + 1/ln n: ${worst}`); console.log('mean gap offset, worst difference from modulus 12 on:', worst.toFixed(4));
  const B = BigInt; let below = 0;
  for (let n = 2; n <= KEEP; n++) {
    const p = P[n], g = P[n + 1] - p, mm = m(n), w = Math.floor(n * g / p), A = Number(B(n) * B(P[n + 1]) % B(p));
    if (B(A) !== B(n) * B(g - w * mm) - B(w) * B(p % n)) assert.fail(`sibling identity at ${n}`);
    if (g < mm && m(n + 1) === mm) { below++; if (A !== n * ((a(n + 1) - a(n) + mm) % mm)) assert.fail(`A340649 = n·step at ${n}`); }
  }
  ok(below > KEEP / 3, 'the gap is below the modulus at more than a third of the n'); checks++;
}
// --- 02: the boundaries beyond 10^12. One index per window is taken from the offline run; the primes near it are re-sieved here.
{
  const dusart = n => { const l = Math.log(n), ll = Math.log(l); return l + ll - 1 + (ll - 2) / l; };
  const W = S.WINDOWS, top = Math.max(...W.map(w => w.firstPrime)) + 1e6, sq = Math.ceil(Math.sqrt(top)), sm = new Uint8Array(sq + 1), bp = [];
  for (let i = 2; i <= sq; i++) if (!sm[i]) { bp.push(i); for (let j = i * i; j <= sq; j += i) sm[j] = 1; }
  const primesIn = (lo, hi) => { const seg = new Uint8Array(hi - lo + 1), out = []; for (const p of bp) { if (p * p > hi) break; for (let x = Math.max(p * p, Math.ceil(lo / p) * p); x <= hi; x += p) seg[x - lo] = 1; } for (let x = lo; x <= hi; x++) if (!seg[x - lo]) out.push(x); return out; };
  eq(W.map(w => w.k).join(), '28,29,30,31,32,33,34');
  let prev = OEIS.A062742[26];
  for (const w of W) {
    const k = w.k; ok(w.from >= 688383 && dusart(w.from) < k && w.piFrom >= w.from && w.firstPrime < 2 ** 53, `Dusart keeps the quotient below ${k} before the window`);
    ok((w.first - w.from) / w.first > 0.0011 && (w.first - w.from) / w.first < 0.00165, '0.11 to 0.16 % short');
    const Q = primesIn(k * w.smallest - 20000, w.firstPrime + 2000), i0 = Q.indexOf(w.firstPrime); ok(i0 > 0, 'firstPrime is prime');
    const idx = i => w.first + (i - i0);
    ok(w.firstPrime >= k * w.first); for (let i = 1; i < i0; i++) if (Q[i] >= k * idx(i)) assert.fail(`quotient reaches ${k} before first`);
    let smallest = 0; for (let i = 1; i < i0 && !smallest; i++) if (Q[i] <= k * idx(i) && k * idx(i) < Q[i + 1]) smallest = idx(i);
    eq(smallest, w.smallest, `smallest solution for ${k}`); eq(w.smallest, OEIS.A038626[k - 2], `A038626(${k})`);
    if (OEIS.A062742[k - 1] !== undefined) eq(w.first, OEIS.A062742[k - 1], `A062742(${k})`);
    else if (k !== 31) eq(w.first, S.BFILE_A062742[k], `b-file A062742(${k})`);
    const r = w.first / prev; ok(r > 2.61 && r < 2.64, `ratio ${r}`); prev = w.first;
  }
  const w31 = W.find(w => w.k === 31);
  eq(S.BFILE_A062742[31], OEIS.A038626[29], 'the b-file term for 31 is A038626(31)'); eq(w31.first - S.BFILE_A062742[31], 18); eq(w31.first, 2636913002908); eq(w31.firstPrime - 31 * w31.first, 45);
  quoted('the first index found here is 2,636,913,002,908'); ok(html.includes('first reaches 31 eighteen indices later')); quoted('a(31) should be 2636913002908 (it has 2636913002890 = A038626(31))');
  eq((W[6].first / W[5].first).toFixed(2), '2.64'); quoted('by k = 34 it is 2.64'); quoted('between 0.11 and 0.16 % short of the boundary');
  console.log('first indices beyond 10^12:', W.map(w => `${w.k}: ${w.first}`).join(', '));
}

for (const s of ['A062742', 'A102281', 'A072916', 'A038626', 'A038627', 'A004648', 'A038605', 'A038606', 'A038607', 'A038624', 'A062743', 'A014085', 'A001223', 'A065730']) quoted(s);
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e7", "1e8", "1e9", "1e10"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "1e9", "1000000000", "1,000,000,000", "1e10", "10000000000", "10,000,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "12000000"].map(pick)) === J(["1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "1e9", "1e9", "1e9", "1e10", "1e10", "1e10", "1e7", "1e10", "1e7", "1e7", "1e7", "1e7", "1e7"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
// ---------- the page's own words, charts and scripts, byte for byte. Change these sums only together with a deliberate change of the text or the arithmetic.
const { createHash } = await import('node:crypto'), sha = s => createHash('sha256').update(s).digest('hex');
eq(sha([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(q => q[1]).sort((x, y) => y.length - x.length)[0]), '0ab6fc7eadfabad6f9575e96277559f674d1bd59c81a20738c0bed3486ff0c48', 'script of the sections');
eq(sha(shared), 'f67950b888a4af0b03ba1366b687760740e230c87b11a83314a20a4a2ad0f137', 'counting and tables');
eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '4cf2797368164d5c7c2a40869a2fd0afbcbf2628f8b9f550fef157193fe0e757', 'words, tables and links');
eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), '88e0698ca9d0bded39b3277c4b0bc25fb6110bcf494000e5a837db8b6b19e8a9', 'style of the plain page');

// ---------- the blocks of the picture: each parses and loads nothing from elsewhere
const block = id => { const q = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(q, `block ${id}`); return q[1]; };
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), `${id} loads nothing`); }
ok(!/<script[^>]+src=/.test(html)); eq([...html.matchAll(/<div id="sq-stage"/g)].length, 1); ok(html.match(/<meta name="description" content="([^"]*)"/)[1].length <= 160, 'description');

// ---------- every mark of the picture against the page's own functions
{
  const none = () => {}, gl = new Proxy({}, { get: (_, q) => /^[A-Z_0-9]+$/.test(q) ? 1 : none });
  sandbox.window = sandbox; vm.runInContext(block('sq-math') + '\n;globalThis.Drum=Drum;globalThis.SQ={QUAD:"",clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),ease:t=>t*t*(3-2*t)};', sandbox);
  vm.runInContext(block('sq-scene'), sandbox);
  const D = sandbox.Drum, TAU = 2 * Math.PI, near = (x, y, e, t) => { if (!(Math.abs(x - y) <= e)) assert.fail(`${t}: ${x} and ${y}`); };
  const stage = { touch: none }, scene = o => { const d = new sandbox.SQ.DrumScene(); d.stage = stage; d.gl = gl; d.buf = [0, 1, 2]; d.dat = new Float32Array(27 * 27 * 4); d.col = new Float32Array(27 * 27 * 4); d.ribs = [{ n: 0 }, { n: 0 }]; d.sent = []; d.load = (b, v) => { d.sent.push(v); }; Object.assign(d.S, { face: -.155 }, o); d.S.count = d.S.N; d.build(); for (let i = 0; i < 40; i++) d.update(stage, 1); return d; };

  // the terms: the collector for 200,000 of them, the definition for the million
  const d = scene({ N: 1e6 }), T = d.T; eq(T.N, 1e6); eq(T.prime[1e6], 15485863, 'prime(10^6)');
  for (let n = 1; n <= KEEP; n++) if (T.prime[n] !== C.prime[n] || T.mod[n] !== C.mod[n] || T.a[n] !== C.a[n]) assert.fail(`term ${n}`);
  for (let n = 1; n <= 1e6; n++) { const p = T.prime[n], k = Math.floor(p / n); if (T.mod[n] !== k || T.a[n] !== p % k || T.a[n] >= k || (n > 4 && T.a[n] === 0)) assert.fail(`term ${n}`); }
  OEIS.A347342.forEach((v, i) => eq(T.a[i + 1], v, 'listed term')); checks += 2;

  // the rings begin at the first index of each modulus, and the counts are those of the collector and of the offline table
  OEIS.A062742.forEach((v, i) => { if (i >= 2 && i < 26) eq(D.FIRST[i + 1], v, `ring ${i + 1}`); }); eq(D.FIRST[2], 5);
  for (let k = 2; k <= 26; k++) { eq(D.topRing(D.FIRST[k]), k); if (k > 2) eq(D.topRing(D.FIRST[k] - 1), k - 1); ok(k * D.topSpeed(k) < 3, 'fewer than three windows a second pass one place'); }
  const small = S.compute(D.terms(1e5).prime[1e5] + 1, 10), part = new D.Counts(T).to(1e5); eq(small.n, 1e5);
  small.per.forEach(q => { if (q) { eq(part.sum[q.m], q.count, `terms in ring ${q.m}`); q.res.forEach((v, r) => eq(part.c[q.m * 27 + r], v, `ring ${q.m}, window ${r}`)); } });
  part.to(300); let c300 = 0; for (let k = 1; k < 27; k++) c300 += part.sum[k]; eq(c300, 300, 'counting back');
  const all = new D.Counts(T).to(OFFLINE.n); for (let k = 1; k <= 26; k++) { eq(all.sum[k], OFFLINE.rows[k].count); OFFLINE.rows[k].res.forEach((v, r) => eq(all.c[k * 27 + r], v, `table, ring ${k}, window ${r}`)); }

  // a window is open exactly where its value occurs; grains stand in their own window and ring, whatever the shape of the drum
  for (const o of [{}, { tilt: 1 }, { roll: 1 }, { roll: 1, cut: 1, inside: 'value' }, { tilt: .4, inside: 'spread' }, { twist: .03 }, { R: .7, H: 2.4, spin: 1 }]) {
    const e = scene({ N: 1e5, ...o }), K = e.K(); eq(K, 12);
    for (let k = 2; k <= K; k++) for (let r = 0; r < k; r++) { const seen = small.per[k].res[r] > (k === 2 && r === 0 ? 1 : 0); eq(e.dat[(k * 27 + r) * 4 + 1], seen ? 1 : 0, `window ${r} of ring ${k}`); }
    let up = 0; for (let n = 5; n <= 1e5; n += n < 3000 ? 1 : 37) {
      const k = T.mod[n], w = e.wide(k), t = e.theta(n) - e.now.twist * (k - 2); if (Math.round(t / w) !== T.a[n]) assert.fail(`term ${n} outside its window`);
      const h = e.s(n), lo = e.now.e[k], hi = e.now.e[k + 1]; if (h < lo - 1e-9 || h > hi + .07 * (hi - lo)) assert.fail(`term ${n} outside its ring`); near(h * Math.log(1e5), Math.log(n), .07 * Math.log(D.FIRST[k + 1] / D.FIRST[k]), `height of term ${n}`); if (h > hi) up++;
      const P = e.stand(n), eye = [P[0] * 1.5, P[1] + (o.tilt === 1 ? 3 : 0), e.geom().zc + (P[2] - e.geom().zc) * 1.5], q = P.map((v, i) => v - eye[i]);
      if (h < hi && n % 7 === 0) { const got = e.windowAt(eye, q); if (!got || got[0] !== k || got[1] !== T.a[n]) assert.fail(`the pointer reads ${got} at term ${n}, not ${k},${T.a[n]}`); } }
    ok(up < 60, 'only terms around a step of the modulus reach over the edge of their ring'); }

  // the dial has the angles of the page's dial: clockwise from the top, value / modulus of a turn; ring 2 inside
  const dial = scene({ N: 1e5, tilt: 1, inside: 'value' }), seenFromAbove = P => [P[0], P[2] - dial.geom().zc]; let was = 0;
  for (let k = 2; k <= 12; k++) for (let v = 0; v < k; v++) { const [x, y] = seenFromAbove(dial.put(v / k, (dial.now.e[k] + dial.now.e[k + 1]) / 2)), r = Math.hypot(x, y), at = -Math.PI / 2 + TAU * v / k; near(x / r, Math.cos(at), 1e-9, 'dial'); near(y / r, Math.sin(at), 1e-9, 'dial'); if (!v) { ok(r > was); was = r; } checks++; }

  // A350493: s² mod n of the page, at a(n)/n of a turn; seen from above anticlockwise from the right, as in section 07
  const hel = scene({ N: 1e6, helix: true, tilt: 1 }), B = S.a350493(C.prime, KEEP); for (let n = 1; n <= KEEP; n++) { near(hel.theta(n), B[n] / n, 1e-7, `A350493(${n})`); const s = Math.floor(Math.sqrt(C.prime[n])); if (hel.two.kind[4 * n - 4] !== s % 4 || hel.two.kind[4 * n - 3] !== (n > 1 && s !== Math.floor(Math.sqrt(C.prime[n - 1])) ? 1 : 0)) assert.fail(`row of ${n}`); }
  for (let n = 3; n <= 20000; n += 11) { const P = hel.stand(n), x = P[0], y = -(P[2] - hel.geom().zc), r = Math.hypot(x, y); near(x / r, Math.cos(TAU * B[n] / n), 1e-5, 'spiral'); near(y / r, Math.sin(TAU * B[n] / n), 1e-5, 'spiral'); } checks += 2;

  // the ribbons are the counted steps of one ring, from window a(n) to window a(n+1), the more frequent the wider
  const k = 9, M = small.per[k].trans, ring = scene({ N: 1e5, focus: k }); ring.trans = q => small.per[q].trans; ring.sent.length = 0; ring.chords(); const V = ring.sent[0], bands = []; for (let i = 0, seg; i < V.length; i += seg * 66) { const ang = Math.atan2(V[i], V[i + 2] - ring.geom().zc) / TAU * k; seg = 1; const from = Math.round(ang + .2 + k) % k; let j = i; while (seg < 30) { const nx = j + 66; if (nx >= V.length || Math.hypot(V[nx] - V[j + 3], V[nx + 1] - V[j + 4], V[nx + 2] - V[j + 5]) > 1e-6) break; j = nx; seg++; } const to = Math.round(Math.atan2(V[j + 3], V[j + 5] - ring.geom().zc) / TAU * k - .2 + k) % k; bands.push([from, to, V[i + 7]]); }
  const steps = []; let mx = 0; for (let a1 = 0; a1 < k; a1++) for (let b1 = 0; b1 < k; b1++) if (M[a1 * k + b1]) { steps.push(`${a1}>${b1}`); mx = Math.max(mx, M[a1 * k + b1]); }
  same(bands.map(q => `${q[0]}>${q[1]}`).sort(), steps.sort(), 'one ribbon for every step that happens'); for (const [f, t, w] of bands) near(w, .8 + 6.5 * M[f * k + t] / mx, 1e-4, 'width of a ribbon');

  // following the count: the spark goes one window onward for each unit of the gap
  const go = scene({ N: 1e5, inside: 'value' }); for (let n = 5; n < 4000; n++) if (T.mod[n] === T.mod[n + 1]) { const q = go.way(n), z = go.geom().zc; let turn = 0; for (let i = 1; i < q.length; i++) turn += D.wrap((Math.atan2(q[i][0], q[i][2] - z) - Math.atan2(q[i - 1][0], q[i - 1][2] - z)) / TAU); near(turn * T.mod[n], T.prime[n + 1] - T.prime[n], 1e-6, `way from ${n}`); }
  checks += 3;
  console.log('ok: every mark of the picture agrees with the functions of the page');
}
console.log(`ok: ${checks.toLocaleString('en-US')} checks, ${liveMax} stretches recounted here, offline table to modulus ${OFFLINE.complete}`);
