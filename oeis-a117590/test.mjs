// Recompute every number quoted on the page, independently of the page's own helpers where practical.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={mahlerOrbit,mahlerLife,log10Big,isPrime,primeRun,A117590_LISTED,A333588_LISTED,fdiv,cdiv,tables,fracParts,fracIter,errSeries,lagCorr,uniformStats,ratio,devIter,devExact,errExact,limitDigits,floorLimit,waringExceptions};', sandbox);
const S = sandbox.S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '');
const quoted = s => assert.ok(text.includes(s), `page quotes "${s}"`);
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };

// Independent reference implementations (rationals as BigInt pairs).
const ceilQ = (p, q) => (p + q - 1n) / q;          // p, q > 0
const floorNeg = (a) => { const x = -3n * a; return x >= 0n ? x / 2n : -((-x + 1n) / 2n); };
const pow = (b, e) => b ** BigInt(e);

// --- 01: the OEIS data, the name and the formula line.
const listed = S.A117590_LISTED;
eq(listed.length, 40);
quoted('all 40 listed terms');
let nameOk = 0;
listed.forEach((v, i) => {
  const n = i + 1;
  eq(ceilQ(2n * pow(3n, n - 1), pow(2n, n - 1)), v, `A117590(${n}) = ceiling(2·(3/2)^(n-1))`);
  eq(ceilQ(pow(3n, n - 1), pow(2n, Math.max(n - 2, 0))) * (n === 1 ? 2n : 1n), v, 'ceiling(3^(n-1)/2^(n-2))');
  if (ceilQ(pow(3n, n - 1), pow(2n, n - 1)) === v) nameOk++;
  // the formula line ceiling(A008776(n)/A000079(n)) = ceiling(2·3^n/2^n) is a(n+1)
  if (n <= 39) eq(ceilQ(2n * pow(3n, n), pow(2n, n)), listed[n], 'formula line is one index ahead');
});
eq(nameOk, 0, 'no listed term equals the name’s formula'); quoted('No term agrees.'); quoted('n ≤ 39');
assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(n => Number(ceilQ(pow(3n, n - 1), pow(2n, n - 1)))), [1, 2, 3, 4, 6, 8, 12]);
quoted('1, 2, 3, 4, 6, 8, 12'); quoted('2, 3, 5, 7, 11, 16, 23');

// --- 02: relations to the neighbours, n ≤ 2000, against OEIS data prefixes.
const N = 2000, T = S.tables(N + 600);
const prefix = (arr, from, data) => data.forEach((v, i) => eq(arr[from + i], BigInt(v)));
prefix(T.F2, 0, [2, 3, 4, 6, 10, 15, 22, 34, 51, 76, 115, 172, 259, 389, 583, 875, 1313, 1970]);            // A147788
prefix(T.F, 0, [1, 1, 2, 3, 5, 7, 11, 17, 25, 38, 57, 86, 129, 194, 291, 437, 656, 985, 1477, 2216]);      // A002379
prefix(T.C, 3, [4, 6, 8, 12, 18, 26, 39, 58, 87, 130, 195, 292, 438, 657, 986, 1478]);                      // A034082 from n = 3
prefix(T.R, 0, [1, 2, 2, 3, 5, 8, 11, 17, 26, 38, 58, 86, 130, 195, 292, 438, 657, 985]);                   // A179523 from n = 0
prefix(T.ceilIt, 1, [1, 2, 3, 5, 8, 12, 18, 27, 41, 62, 93, 140, 210, 315, 473, 710, 1065, 1598]);          // A061419
prefix(T.floorIt, 1, [2, 3, 4, 6, 9, 13, 19, 28, 42, 63, 94, 141, 211, 316, 474, 711]);                     // A061418
prefix(T.neg, 1, S.A333588_LISTED); eq(S.A333588_LISTED.length, 42);
const A073941 = [1, 1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47, 70, 105, 158];
for (let n = 2; n < A073941.length; n++) eq(T.ceilIt[n] - T.ceilIt[n - 1], BigInt(A073941[n - 1]), 'A073941 = differences of A061419');
const A002380 = [0, 1, 1, 3, 1, 19, 25, 11, 161, 227, 681, 1019, 3057, 5075, 15225, 29291, 55105, 34243];
let e1 = 0;
for (let n = 1; n <= N; n++) {
  eq(T.a[n], ceilQ(2n * pow(3n, n - 1), pow(2n, n - 1)));
  if (n < 3) { eq(T.a[n], T.F2[n - 1]); continue; }
  const k = n - 1, r = pow(3n, k) % pow(2n, k), h = 2n * r >= pow(2n, k) ? 1n : 0n;
  if (k < A002380.length) eq(r, BigInt(A002380[k]));
  eq(BigInt(T.h[k]), h);
  eq(T.a[n], T.F2[k] + 1n, 'A147788 + 1');
  eq(T.a[n], 2n * T.F[k] + 1n + h, '2·A002379 + 1 + h');
  eq(T.a[n], T.F[k] + T.R[k] + 1n, 'A002379 + A179523 + 1');
  if (n >= 4) { eq(T.C[k], T.F[k] + 1n); eq(T.a[n], 2n * T.C[k] - 1n + h); eq(T.C[k], ceilQ(pow(3n, k), pow(2n, k))); }
  eq(T.a[n] % 2n === 1n, 2n * r < pow(2n, k), 'odd exactly when frac < 1/2');
  eq(T.floorIt[n], T.ceilIt[n] + 1n);
}
for (let n = 1; n < N; n++) { const e = ceilQ(3n * T.a[n], 2n) - T.a[n + 1]; ok(e === 0n || e === 1n); if (e === 1n) e1++; }
eq(e1, 990, 'corrections e(n) = 1 for n < 2000');
// A061419(n+1) agrees with A117590(n) for n ≤ 3 only; A333588 agrees in absolute value for n ≤ 6 only.
const firstDiff = f => { for (let n = 1; ; n++) if (!f(n)) return n; };
eq(firstDiff(n => T.ceilIt[n + 1] === T.a[n]), 4);
eq(firstDiff(n => (T.neg[n] < 0n ? -T.neg[n] : T.neg[n]) === T.a[n]), 7);
quoted('2, 3, 5, 7, 11, 16, equal those of A117590');

// Constants. K = (2/3)·K(3), K(3) = 1.62227050288476731595695… (A083286).
const K = S.limitDigits(T.ceilIt[600], 600, 20);
eq(K, '1.08151366858984487730');
ok(Math.abs(1.5 * Number(K) - 1.6222705028847673) < 1e-14); quoted('1.62227050288'); ok(html.includes('K = 1.0815…'));
const tNeg = T.neg.map(x => x < 0n ? -x : x);
const c60 = S.limitDigits(tNeg[600], 600, 60);
eq(c60, '1.411422688464607057527967912474446707708082161201114789787341');
eq(c60, S.limitDigits(tNeg[2600], 2600, 60), 'the digits of c are stable');
quoted('c = 1.41142268846…'); quoted('1.41142268846460705752...');

// --- 03: parity counts for 3 ≤ n ≤ 10,001 (must match the page’s loop).
{
  let odd = 0, even = 0, p = 9n, run = 0, best = 0, bestAt = 0, prev = -1;
  for (let n = 3; n <= 10001; n++) { const k = n - 1, h = (2n * (p % (1n << BigInt(k))) >= (1n << BigInt(k))) ? 1 : 0; h ? even++ : odd++; run = h === prev ? run + 1 : 1; if (run > best) { best = run; bestAt = n; } prev = h; p *= 3n; }
  eq(odd + even, 9999); console.log(`parity: ${odd} odd, ${even} even, longest run ${best} ending at n = ${bestAt}`);
  ok(Math.abs(odd - even) < 300, 'near a fair coin');
}

// --- 04: fractional parts.
{
  const { f, g } = S.fracParts(1, 10000), st = S.uniformStats(f, 10000, 10);
  for (const n of [1, 2, 3, 10, 53, 54, 200, 9999]) { const m = 1n << BigInt(n), r = pow(3n, n) % m; ok(Math.abs(f[n] - Number(r * (1n << 60n) / m) / 2 ** 60) < 1e-15); eq(BigInt(g[n]), (pow(3n, n) / m) & 1n); }
  eq(st.below, 4963); eq(st.chi2.toFixed(2), '5.06'); eq(st.D.toFixed(5), '0.00929');
  assert.deepEqual(Array.from(st.records), [1, 2, 4, 29, 95, 153, 532, 613, 840, 2033, 2071, 3328]); // A081464
  const two = S.fracParts(2, 10000), st2 = S.uniformStats(two.f, 10000, 10);
  eq(st2.below, 4923);
  for (let n = 1; n < 2000; n++) { // f(n+1) = frac(3f/2 + g/2), and A117590(n+1) = 2(3/2)^n + 1 − frac
    const want = (1.5 * f[n] + g[n] / 2) % 1, d = Math.abs(want - f[n + 1]); ok(Math.min(d, 1 - d) < 1e-9);
  }
  assert.deepEqual(Array.from(S.waringExceptions(10000)), []);
  for (let k = 2; k <= 300; k++) { const q = pow(3n, k) / pow(2n, k), r = pow(3n, k) % pow(2n, k); ok(q + r <= pow(2n, k)); }
  quoted('471,600,000'); quoted('0.5803');
}

// --- 05: A333588.
{
  let a = -2n;
  for (let n = 1; n <= N; n++) {
    eq(T.neg[n], a); eq(a < 0n, n % 2 === 1, 'signs alternate');
    const t = tNeg[n], next = n % 2 ? 3n * t / 2n : ceilQ(3n * t, 2n);
    eq(tNeg[n + 1], next, 'floor after odd n, ceiling after even n');
    eq(S.floorLimit(tNeg[2600], 2600, n, n % 2 ? 3 : 2), t, 'rounding formula');
    const d = S.devIter(tNeg, n, 2600); ok(n % 2 ? (d > -0.4 && d < 0.6) : (d > -0.6 && d < 0.4), 'bounds');
    const dk = S.devIter(T.ceilIt, n, 2600); ok(dk > -1 && dk < 0, 'A061419 = floor(K(3/2)^n)');
    if (n >= 3) { const de = S.devExact(T.a[n], n); ok(de > 0 && de < 1); }
    a = floorNeg(a);
  }
  eq(floorNeg(1n), -2n); eq(floorNeg(-1n), 1n);
  for (let x = -5n; x <= 5n; x++) ok(floorNeg(x) !== -1n, 'no integer maps to −1');
  eq((1 + 2 / 3 - 4 / 9) / 3, 11 / 27); quoted('11/27');
}
// --- 02: the rounding-error picker.
{
  const fl = T.ceilIt.map((v, n) => n ? v + 1n : 0n);
  for (let n = 1; n <= N; n++) {
    const e1 = S.errExact(T.named[n], 1, n - 1), e2 = S.errExact(T.a[n], 2, n - 1), ef = S.errExact(T.F[n - 1], 1, n - 1), er = S.errExact(T.R[n - 1], 1, n - 1);
    ok(e1 >= 0 && e1 < 1 && e2 >= 0 && e2 < 1 && ef > -1 && ef <= 0 && er >= -0.5 && er <= 0.5, 'error ranges');
    if (n >= 2) { ok(Math.abs(e1 - ef - 1) < 1e-12, 'ceiling error = 1 + floor error'); ok(n === 2 ? er === 0.5 : Math.abs(er) < 0.5); }
    const ec = S.devIter(T.ceilIt, n, 2600), en = S.devIter(tNeg, n, 2600);
    ok(ec > -1 && ec < 0); eq(T.floorIt[n], fl[n]);
    ok(n % 2 ? en > -0.4 && en < 0.6 : en > -0.6 && en < 0.4);
    { const two = en + (n % 2 ? 0.4 : 0.6); ok(two > 0 && two < 1, 'two-case difference in (0, 1)'); ok((T.neg[n] > 0n) === (n % 2 === 0)); }
  }
  { const E = [0, 1, 2, 3, 4, 5, 6, 7].map(k => S.errSeries(k, N));
    for (let n = 1; n <= N; n++) {
      const dc = S.devIter(T.ceilIt, n, 2600), dn = S.devIter(tNeg, n, 2600);
      const want = [S.errExact(T.named[n], 1, n - 1), S.errExact(T.a[n], 2, n - 1), S.errExact(T.F[n - 1], 1, n - 1), S.errExact(T.R[n - 1], 1, n - 1), dc, dc + 1, dn, dn + (n % 2 ? 0.4 : 0.6)];
      want.forEach((w, k) => ok(Math.abs(E[k][n] - w) < 1e-9, 'errSeries ' + k));
    }
    // heuristic means quoted on the page: coin-flip roundings give −1/2 for A061419 and ±1/10 for |A333588|
    const g = (r, m) => { let x = 0; for (let k = 0; k < 200; k++) x += m(k) * (2 / 3) ** (k + 1); return x; };
    ok(Math.abs(g(0, () => -0.25) + 0.5) < 1e-12); ok(Math.abs(g(0, k => k % 2 ? -0.25 : 0.25) - 0.1) < 1e-12);
    const sum = Array.from(E[1].slice(1)).reduce((a, b) => a + b, 0); ok(Math.abs(sum - 1004.683) < 1e-3); ok(Math.sqrt(2000 / 12) > 12.9 && Math.sqrt(2000 / 12) < 13); }
  for (const k of [0, 1, 2, 3]) { const E = S.errSeries(k, 100000), mid = k < 2 ? 0.5 : k === 2 ? -0.5 : 0; let t = 0, worst = 0; for (let n = 1; n <= 100000; n++) { t += E[n] - mid; if (n >= 60) worst = Math.max(worst, Math.abs(t) / Math.sqrt(n / 12)); } ok(worst < 3.2, 'centred total within 3.2·√(n/12)'); }
  quoted('never exceeds 3.2 times');
  { const M = 100000, c = (k, j) => S.lagCorr(S.errSeries(k, M), M, j).toFixed(3);
    eq([1, 2, 3].map(j => c(4, j)).join(), '0.663,0.440,0.291'); eq([1, 2, 3].map(j => c(7, j)).join(), '0.668,0.446,0.297');
    eq([1, 2].map(j => c(0, j)).join(), '0.168,0.030'); eq([1, 2, 3, 4].map(j => c(6, j)).join(), '0.390,0.538,0.081,0.332');
    quoted('0.663, 0.440, 0.291'); quoted('0.668, 0.446, 0.297'); quoted('0.390, 0.538, 0.081, 0.332'); ok(Math.abs((2 / 3) ** 3 - 0.296) < 5e-4); }
  eq(S.errExact(2n, 1, 1), 0.5); eq(S.errExact(3n, 1, 2), 0.75); eq(S.errExact(1n, 1, 0), 0);
}
// --- 04: fractional parts of the curves behind the iterated roundings.
{
  const fc = S.fracIter('c', 2000), fk = S.fracIter('K', 2000);
  for (let n = 1; n <= 2000; n++) {
    const dc = S.devIter(tNeg, n, 2600), dk = S.devIter(T.ceilIt, n, 2600);
    ok(Math.abs(fc.f[n] - (dc > 0 ? 1 - dc : -dc)) < 1e-9, 'frac(c·(3/2)^n)'); ok(Math.abs(fk.f[n] + dk) < 1e-9, 'frac(K·(3/2)^n)');
    eq(fc.g[n], Number((tNeg[n] - (dc > 0 ? 1n : 0n)) & 1n)); eq(fk.g[n], Number(T.ceilIt[n] & 1n));
  }
  { const c = S.uniformStats(S.fracIter('c', 10000).f, 10000, 10).counts, K = S.uniformStats(S.fracIter('K', 10000).f, 10000, 10).counts;
    eq(c[4] + c[5], 1048); eq(c[0] + c[9], 2819); eq(K[4] + K[5], 3110); eq(K[0] + K[9], 605); quoted('visibly not uniform'); }
  for (const k of ['c', 'K']) { const st = S.uniformStats(S.fracIter(k, 10000).f, 10000, 10); console.log(`frac ${k}: below 1/2 ${st.below}, chi2 ${st.chi2.toFixed(2)}, D ${st.D.toFixed(5)}`); }
}
// --- 05: the difference d(n) = |A333588(n)| − A117590(n).
{
  const d = tNeg.map((t, n) => n ? t - T.a[n] : 0n);
  assert.deepEqual(Array.from(d.slice(1, 21), Number), [0, 0, 0, 0, 0, 0, 1, 1, 2, 4, 6, 10, 15, 22, 34, 51, 77, 115, 173, 259]);
  quoted('0, 0, 0, 0, 0, 0, 1, 1, 2, 4, 6, 10, 15, 22, 34');
  eq(3 * 16 / 2, 24); eq(Math.ceil(2 * 1.5 ** 6), 23); quoted('22.78');
  for (let n = 1; n <= N; n++) {
    eq(T.neg[n] + (n % 2 ? T.a[n] : -T.a[n]), n % 2 ? -d[n] : d[n], 'signed forms');
    if (n >= 3) { const r = S.devIter(d, n, 2600); ok(r > -1.6 && r < 0.6, 'remainder bound'); ok(n % 2 ? r > -1.4 && r < 0.6 : r > -1.6 && r < 0.4, 'remainder bound by parity'); }
    if (n < N) ok(d[n + 1] >= d[n], 'd never decreases');
  }
  quoted('(−7/5, 3/5)'); quoted('(−8/5, 2/5)'); ok(html.includes('the band centres are −0.4 and −0.6'));
  const dc = S.limitDigits(d[2600], 2600, 20);
  eq(dc, '0.07808935513127372419'); ok(html.includes("0.0781·(3/2)"));
  ok(Math.abs(Number(dc) - (Number(c60) - 4 / 3)) < 1e-15);
  ok(Math.abs(Number(dc) / (4 / 3) - 0.0586) < 5e-4 && Math.abs(Number(dc) / Number(c60) - 0.0553) < 5e-4); // "about 5.9 %" of A117590
  eq((Number(dc) * 1.5 ** 7).toFixed(5), '1.33423');
  const near = []; for (let n = 8; n <= 60; n++) { const g = d[n] - T.a[n - 7]; if (n <= 25) ok(g === 0n || g === -1n); if (g === 0n) near.push(n); }
  assert.deepEqual(near, [17, 19, 22, 23, 24, 25]); eq(d[26] - T.a[19], 1n); eq(d[27] - T.a[20], 2n);
  console.log(`difference: d(40) − A117590(33) = ${d[40] - T.a[33]}, d(60) − A117590(53) = ${d[60] - T.a[53]}`);
}
// --- 06: the primes at the start.
{
  // isPrime against a sieve, and against OEIS A070759 (k with floor((3/2)^k) prime).
  const sieve = new Uint8Array(20000).fill(1); sieve[0] = sieve[1] = 0;
  for (let i = 2; i * i < 20000; i++) if (sieve[i]) for (let j = i * i; j < 20000; j += i) sieve[j] = 0;
  for (let i = 0; i < 20000; i++) eq(S.isPrime(BigInt(i)), !!sieve[i]);
  for (const c of [561n, 3215031751n, 3825123056546413051n, 318665857834031151167461n]) ok(!S.isPrime(c), 'strong pseudoprime rejected');
  const idx = arr => { const out = []; for (let n = 1; n <= 1500; n++) if (S.isPrime(arr[n])) out.push(n); return out; };
  assert.deepEqual(idx(T.F), [2, 3, 4, 5, 6, 7, 21, 22, 98, 106, 164, 189, 219, 364, 443, 670, 775]);
  const pa = idx(T.a);
  assert.deepEqual(pa, [1, 2, 3, 4, 5, 7, 12, 26, 42, 63, 66, 91, 102, 116, 166, 538, 705, 750, 1099, 1459]);
  assert.deepEqual(idx(tNeg), [1, 2, 3, 4, 5, 38, 55, 130, 133, 172, 175, 225, 390, 695, 811, 1320, 1369]);
  assert.deepEqual(idx(T.ceilIt), [2, 3, 4, 9, 51, 82, 137, 146, 293, 497, 647, 686]);
  let heur = 0; for (let n = 1; n <= 1500; n++) heur += 1 / (Math.log(4 / 3) + n * Math.log(1.5));
  console.log(`primes: ${pa.length} prime terms of A117590 for n ≤ 1500, heuristic ${heur.toFixed(1)}`);
  ok(Math.abs(pa.length - heur) < 5); eq((1 / Math.log(1.5)).toFixed(2), '2.47'); quoted('2.47');
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(k => Number(T.F[k])), [2, 3, 5, 7, 11, 17]);
  // Six primes are impossible: the three inequalities quoted on the page.
  ok(10 * 10 / 7 > 13); ok(11 * 11 / 8 >= 14); ok(10.5 * 10.5 / 7.5 >= 13.5);
  eq(Math.floor(10000 / 7) / 100, 14.28); quoted('14.28'); eq((11 * 11 / 8).toFixed(1), '15.1'); eq((10.5 * 10.5 / 7.5).toFixed(1), '14.7');
  eq((5 ** 0.25).toFixed(4), '1.4953'); quoted('1.4953');
  eq(S.primeRun(2, 1.5), 5);
  let best = 0, lo = 9, hi = 0;
  for (let al = 1.3; al < 1.9; al += 1e-4) for (let xi = 1.0005; xi <= 2.00001; xi += 5e-4) { const k = S.primeRun(xi, al); best = Math.max(best, k); if (k >= 5) { lo = Math.min(lo, al); hi = Math.max(hi, al); } }
  eq(best, 5, 'no (xi, alpha) on the grid gives six primes'); ok(lo > 5 ** 0.25 && lo < 1.4956); ok(hi < Math.sqrt(11 / 4) && hi > 1.657); eq(Math.sqrt(11 / 4).toFixed(4), '1.6583'); quoted('1.6583');
  quoted('5/3 = 1.67'); quoted('7/5 = 1.4'); quoted('11/7 = 1.57'); quoted('13/11 = 1.18');
  eq((5 / 3).toFixed(2), '1.67'); eq((11 / 7).toFixed(2), '1.57'); eq((13 / 11).toFixed(2), '1.18');
}
// --- 03: Mahler's map and the 3 (mod 4) test.
{
  // The forced dynamics, in exact twelfths: xi(3/2)^n = g + r with 0 ≤ r < 1/2.
  for (let g = 1; g <= 60; g++) for (let r12 = 0; r12 < 6; r12 += 0.25) {
    const next = 1.5 * (g + r12 / 12), fl = Math.floor(next + 1e-12), fr = next - fl;
    const allowed = g % 2 ? r12 >= 4 : r12 < 4;                 // r ≥ 1/3 for odd g, r < 1/3 for even g
    eq(fr < 0.5 - 1e-9, allowed, 'remainder stays below 1/2 exactly in the allowed range');
    if (allowed) { eq(fl, Math.ceil(1.5 * g)); if (g % 2) ok(fr < 0.25); }
  }
  for (let g = 1; g <= 400; g += 2) eq(((3 * g + 1) / 2) % 2 === 0, g % 4 === 1);
  assert.deepEqual(Array.from(S.mahlerOrbit(1), Number), [1, 2, 3]);
  for (let i = 0; i < 3; i++) eq(S.mahlerOrbit(1)[i], T.ceilIt[i + 1]);     // the orbit of 1 is A061419
  const K3 = 1.5 * Number(K); eq(((K3 * 2.25) % 1).toFixed(3), '0.650'); quoted('0.650'); quoted('1.62227');
  const X = 200000, hist = [], recs = []; let rec = -1;
  for (let g = 1; g <= X; g++) { const l = S.mahlerLife(g); if (g % 97 === 0 || l > 30) eq(l, S.mahlerOrbit(g).length - 1); hist[l] = (hist[l] || 0) + 1; if (l > rec) { rec = l; recs.push([g, l]); } }
  assert.deepEqual(recs, [[1, 2], [4, 10], [13, 21], [53, 23], [149, 27], [838, 33], [2725, 38], [4969, 41], [37421, 43], [51877, 47], [59341, 49], [88528, 56]]);
  eq(hist[0], X / 4); eq(hist[1], X / 8); ok(html.includes('value="88528"'));
  let alive = X; const ratios = []; for (let l = 0; l < 12; l++) { const before = alive; alive -= hist[l]; if (l >= 2) ratios.push(alive / before); }
  ok(ratios.every(x => x > 0.74 && x < 0.86), 'the surviving share shrinks by roughly a fifth per step');
  eq(S.mahlerLife(365837), 59);
}

// --- 04: Waring's g(k) and the room in the condition.
{
  const A002804 = [1, 4, 9, 19, 37, 73, 143, 279, 548, 1079, 2132, 4223, 8384, 16673, 33203, 66190];
  A002804.forEach((v, i) => { const k = i + 1; eq(pow(2n, k) + T.F[k] - 2n, BigInt(v)); });
  quoted('4, 9, 19, 37, 73');
  // N = 2^k·q − 1 needs exactly 2^k + q − 2 k-th powers (dynamic programme over sums of k-th powers).
  for (const k of [2, 3, 4, 5]) {
    const q = Number(T.F[k]), Nn = 2 ** k * q - 1, best = new Array(Nn + 1).fill(Infinity); best[0] = 0;
    for (let x = 1; x <= Nn; x++) for (let b = 1; b ** k <= x; b++) best[x] = Math.min(best[x], best[x - b ** k] + 1);
    eq(best[Nn], 2 ** k + q - 2, `N for k = ${k}`); ok(Nn < 3 ** k);
  }
  eq(8 * 3 - 1, 23); quoted('nine cubes');
  let best = 9, bestK = 0, p = 3n;
  for (let k = 2; k <= 10000; k++) { p *= 3n; const m = 1n << BigInt(k), q = p >> BigInt(k), r = p & (m - 1n); ok(q + r <= m); const gap = S.log10Big(m - r) - S.log10Big(q); if (k >= 10 && gap < best) { best = gap; bestK = k; } }
  console.log(`waring: tightest k in 10..10000 is ${bestK}, distance = ${(10 ** best).toFixed(2)} × threshold`);
  ok(best > 0);
  for (const x of [1n, 9n, 10n ** 30n, 3n ** 500n]) { const d = x.toString(), head = d.slice(0, 15); ok(Math.abs(S.log10Big(x) - (d.length - 1 + Math.log10(Number(head) / 10 ** (head.length - 1)))) < 1e-9); }
  ok(0.5803 < 0.75);
}
console.log(`ok: ${checks} checks`);
