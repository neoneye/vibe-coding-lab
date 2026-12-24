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
// --- The page's own words, charts and scripts, byte for byte. Change these sums only together with a deliberate change of the text or the arithmetic.
{
  const { createHash } = await import('node:crypto'), sha = s => createHash('sha256').update(s).digest('hex');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7), style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  eq(sha(script), '5be45da45cfb698907119c6082f419c9ac040c630ca810d1aa9c96eabc02b9f1', 'script of the sections');
  eq(sha(main), '896aeb4d931a858bc902551d92bfd714a2bdbdddcd59419680f11efbbacce706', 'words, tables and links of the sections');
  eq(sha(style), 'e430c7208e7310935bd3183a32425b16b257afabde808f689babdf4498d8a342', 'style of the plain page');
  eq(sha(shared), 'f7625d52cc8d934218071e7578c3dc528647c7e8e5f6767a213e8dd1211327e7', 'arithmetic of the page');
}

// --- The blocks of the picture: each is a script of its own, parses, and loads nothing from elsewhere.
const block = id => { const m = [...html.matchAll(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`, 'g'))]; eq(m.length, 1, `one block ${id}`); return m[0][1]; };
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); assert.doesNotMatch(code, /https?:\/\/|\bimport\b\s*\(|fetch\(/, id); checks++; }
assert.doesNotMatch(html, /<script[^>]+src=/); eq(html.split('<div id="sq-stage"').length, 2);

// --- Every string, bead, thread and rod of the picture against whole numbers computed here from the definitions.
{
  const box = vm.createContext({ console }); vm.runInContext(shared + block('sq-math') + ';globalThis.F=Fifths;', box); const F = box.F;
  const near = (a, b, m, e = 1e-12) => ok(Math.abs(a - b) <= e, `${m}: ${a} and ${b}`), quot = (p, q) => { const s = p < 0n ? -1 : 1; p = p < 0n ? -p : p; return s * Number((p << 80n) / q) / 2 ** 80; };
  // The seven sequences, from their definitions.
  const own = { listed: [], named: [], floor: [], near: [], ceilit: [], floorit: [], neg: [] }; let up = 1n, down = 2n, alt = -2n;
  for (let n = 1; n <= 400; n++) {
    const p = pow(3n, n - 1), q = pow(2n, n - 1); own.listed.push(ceilQ(2n * p, q)); own.named.push(ceilQ(p, q)); own.floor.push(p / q); own.near.push((2n * p + q) / (2n * q)); own.ceilit.push(up); own.floorit.push(down); own.neg.push(alt < 0n ? -alt : alt);
    up = (3n * up + 1n) / 2n; down = 3n * down / 2n; alt = floorNeg(alt);
  }
  assert.deepEqual(F.SEQS.map(s => s.id).join(), Object.keys(own).join());
  // Harp: the string is the term, the bead sits at the exact value, the piece between them is the rounding.
  for (const s of F.SEQS) { const l = F.harp(s.id, 24); eq(l.length, 24);
    l.forEach((o, i) => { const v = own[s.id][i], p = pow(3n, i), q = pow(2n, i); eq(String(o.a), String(v), `${s.id}(${i + 1})`); eq(o.v, Number(v)); eq(o.odd, Number(v & 1n)); near(o.x + o.err, o.v, 'bead and rounding make the string', 1e-9);
      if (s.kind < 4) near(o.x, quot((s.kind === 1 ? 2n : 1n) * p, q), `exact value of ${s.id}(${i + 1})`, 1e-9 * o.v); });
    if (s.kind === 1) assert.deepEqual(l.map(o => o.a).join(), listed.slice(0, 24).join()); if (s.kind === 6) assert.deepEqual(l.map(o => o.v).join(), S.A333588_LISTED.slice(0, 24).map(v => Math.abs(Number(v))).join()); }
  eq(F.harp('listed', 8).map(o => o.v).join(), '2,3,5,7,11,16,23,35');
  // "Alike for six strings", "the first five are primes".
  eq(own.listed.findIndex((v, i) => v !== own.neg[i]), 6); eq([2, 3, 5, 7, 11].join(), own.listed.slice(0, 5).join()); eq(Number(own.listed[5]), 16);
  // Zither: heights and whole numbers of the four fractional parts and the eight errors.
  const N = 3000; for (const [id, xi] of [['f1', 1n], ['f2', 2n]]) { const s = F.series(id, N); let p = xi; for (let n = 1; n <= N; n++) { p *= 3n; const m = 1n << BigInt(n), g = p >> BigInt(n), r = p & (m - 1n); if (n % 7 === 0 || n < 200) { near(s.v[n], Number((r << 60n) >> BigInt(n)) / 2 ** 60, `${id} at ${n}`); eq(s.odd[n], Number(g & 1n), `whole number of ${id} at ${n}`); } } }
  for (const [id, kind] of [['fc', 'c'], ['fK', 'K']]) { const s = F.series(id, N), r = S.fracIter(kind, N); for (let n = 1; n <= N; n++) { eq(s.v[n], r.f[n]); eq(s.odd[n], r.g[n]); } }
  for (let k = 0; k < 8; k++) { const s = F.series('e' + k, N), e = S.errSeries(k, N); for (let n = 1; n <= N; n++) { near(s.lo + s.v[n] * (s.hi - s.lo), e[n], `error ${k} at ${n}`); ok(s.v[n] >= 0 && s.v[n] <= 1, `error ${k} at ${n} within its range`); }
    const o = own[(F.SEQS.find(q => q.kind === (k === 7 ? 6 : k))).id]; for (let n = 1; n <= 400; n++) eq(s.odd[n], Number(o[n - 1] & 1n), `parity of error ${k} at ${n}`); }
  // Sorted: every place once, lengths never fall.
  for (const id of ['f1', 'fK', 'e3']) { const s = F.series(id, 1000), r = F.ranks(s.v, 1000), at = []; for (let n = 1; n <= 1000; n++) at[r[n]] = s.v[n]; eq(new Set(Array.from(r).slice(1)).size, 1000); for (let i = 2; i <= 1000; i++) ok(at[i] >= at[i - 1]); }
  // Threads: heights at both rails, and the crossings, where the straight lines really meet.
  const crossings = { f1: [4, 12, 34], f2: [4, 12, 34], fc: [4, 12, 30], fK: [2, 4, 8], e0: [4, 12, 34], e1: [4, 12, 34], e2: [4, 12, 34], e3: [5, 13, 35], e4: [2, 4, 8], e5: [2, 4, 8], e6: [3, 7, 15], e7: [2, 4, 8] };
  for (const [id, want] of Object.entries(crossings)) for (const lag of [1, 2, 3]) for (const flip of [true, false]) { const s = F.series(id, 2003), r = F.threads(id, 2000, lag, flip); eq(r.list.length, 2000); eq(r.knots.length, want[lag - 1], `${id}, ${lag} on: crossings`); eq(r.knots.reduce((a, k) => a + k.count, 0), 2000); near(r.at, 1 / (1 + 1.5 ** lag), 'place of the crossings');
    for (const o of r.list) { eq(o.a, s.v[o.n]); eq(o.b, flip ? 1 - s.v[o.n + lag] : s.v[o.n + lag]); if (flip) { const y = o.a + (o.b - o.a) * r.at; ok(r.knots.some(k => Math.abs(k.y - y) < 1e-7), `thread ${o.n} of ${id} goes through a crossing`); } } }
  // Four constants: every term over (3/2)^n, and the four heights.
  const lim = { listed: 4 / 3, named: 2 / 3, floor: 2 / 3, near: 2 / 3, ceilit: 1.0815136685898448, floorit: null, neg: null };
  for (const s of F.SEQS) { const v = F.settle(s.id, 60); for (let n = 1; n <= 60; n++) near(v[n], quot(own[s.id][n - 1] * pow(2n, n), pow(3n, n)), `${s.id}(${n}) over (3/2)^n`); near(v[60], F.limit(s.id), `${s.id} settles`, 1e-9); if (lim[s.id]) near(F.limit(s.id), lim[s.id], `constant of ${s.id}`, 1e-15); }
  near(F.limit('neg'), quot(own.neg[399] * pow(2n, 400), pow(3n, 400)), 'constant c', 1e-14); eq(F.limit('neg').toFixed(4), '1.4114'); eq(F.limit('ceilit').toFixed(4), '1.0815'); eq(new Set(F.SEQS.map(s => F.limit(s.id).toFixed(6))).size, 4, 'four constants');
  // Mahler: the length of a string is the number of steps before 3 (mod 4).
  for (const [from, n] of [[1, 150], [88501, 60], [801, 60], [2701, 60], [4951, 60], [37401, 60], [51861, 60], [59301, 60], [101, 60]]) for (const o of F.lives(from, n)) { let g = BigInt(o.g), k = 0; while (g % 4n !== 3n) { g = (3n * g + 1n) / 2n; k++; } eq(o.life, k, `start ${o.g}`); }
  for (const [g, l] of [[149, 27], [838, 33], [2725, 38], [4969, 41], [37421, 43], [51877, 47], [59341, 49], [88528, 56]]) { eq(F.lives(g, 1)[0].life, l); ok(block('sq-start').includes(`${g.toLocaleString('en-US')} lasts ${l}`), `the menu says ${g} lasts ${l}`); }
  // Waring: length of string k, height of the rod, and no string reaches it.
  const w = F.waring(400); let p = 1n; for (const o of w) { p *= 3n; const b = BigInt(o.k), m = 1n << b, r = p & (m - 1n), q = p >> b, lg = (x, y) => { let e = 0; while (x < y) { x *= 10n; e++; } return Math.log10(quot(x, y)) - e; }; near(o.d, -lg(m - r, m), `1 − frac((3/2)^${o.k})`, 1e-9); near(o.rod, -lg(q, m), `threshold at ${o.k}`, 1e-9); if (o.k > 1) ok(o.d < o.rod, `string ${o.k} stays above the rod`); else eq(q, m - r); }
  // Sound: half as long again is a fifth lower, only whole octaves are added, and a sample has the pitch it should have and never clips.
  near(F.cents(1.5), 701.955, 'a fifth', 1e-3); for (let l = 2; l < 40000; l *= 1.37) { const t = F.pitch(l, 2, 1320); ok(t.f >= 65 && t.f <= 2100); near(t.f / 2 ** t.oct, 2640 / l, `pitch of ${l}`, 1e-9); }
  for (const f of [82.5, 220, 880, 1320]) for (const bright of [.3, .9]) { const rate = 48000, y = F.pluck(f, 1.5, rate, bright); eq(y.length, 72000); let top = 0, bad = 0; for (const v of y) { top = Math.max(top, Math.abs(v)); if (!Number.isFinite(v)) bad++; } eq(bad, 0); ok(top <= .9001 && top > .3, `peak ${top}`); ok(Math.abs(y[0]) < 1e-3 && Math.abs(y[y.length - 1]) < 1e-3, 'no click at the ends');
    const power = g => { let a = 0, b = 0; for (let i = 24000; i < 60000; i++) { a += y[i] * Math.cos(2 * Math.PI * g * i / rate); b += y[i] * Math.sin(2 * Math.PI * g * i / rate); } return a * a + b * b; }; ok(power(f) > 20 * power(f * 1.03) && power(f) > 20 * power(f * .97), `sample sounds at ${f} Hz`); }

  // What the scene really draws: its own builder, without a graphics card. Heights are read back from the marks and must be the numbers above.
  const page = vm.createContext({ console, matchMedia: () => ({ matches: false }), addEventListener() {}, document: { addEventListener() {} } }); page.window = page;
  vm.runInContext(shared + block('sq-math') + block('sq-core') + block('sq-scene') + ';globalThis.B=window.SQ.Bench;', page);
  const bench = new page.B(); for (const k of ['fill', 'words', 'live', 'mesh']) bench[k] = () => null;
  const draw = o => { Object.assign(bench.S, { beside: 'none', log: false, sort: false, lag: 1, flip: true, set: 'all', from: 1, tall: false }, o); bench.build(false); return bench.marks.map((m, i) => { const [k, b] = bench.out.ring[i]; return { m, s: bench.out.str[k], b: bench.out.bead[b] }; }); };
  for (const tall of [false, true]) for (const s of F.SEQS) for (const n of [4, 8, 14, 24]) { const d = draw({ view: 'harp', seq: s.id, n, tall }), top = Math.max(...F.harp(s.id, n).map(o => Math.max(o.v, o.x))), one = 1.34 / top; eq(d.length, n);
    d.forEach(({ m, s: q, b }, i) => { near(b[1] / one, m.x, 'bead of the harp at the exact value', 1e-9 * top); near(q[5] / one, Math.min(m.v, m.x), 'string of the harp', 1e-9 * top); near(q[0], q[4], 'upright', 1e-12); if (i > 1) near(q[0] - d[i - 1].s[0], d[1].s[0] - d[0].s[0], 'equal steps', 1e-9); });
    const pieces = bench.out.str.filter(q => q[11] === 1); eq(pieces.length, d.filter(({ m }) => Math.abs(m.err) * one > 1e-9).length); for (const q of pieces) near(q[5] / one, d[q[7]].m.v, 'the piece ends at the whole number', 1e-9 * top);
    const plates = bench.out.text.filter(t => t.v < 0).map(t => t.txt).join(); eq(plates, own[s.id].slice(0, n).map(v => v.toLocaleString('en-US')).join(), 'numbers on the plates'); if (bench.notes.step) near(bench.grid[0], one * bench.notes.step, 'ruler', 1e-12); }
  for (const id of ['f1', 'f2', 'fc', 'fK', 'e1', 'e3', 'e6']) for (const sort of [false, true]) { const s = F.series(id, 1000), r = F.ranks(s.v, 1000), d = draw({ view: 'zither', series: id, n: 1000, sort }); let last = -1;
    d.forEach(({ m, b, s: q }) => { near((b[1] - .012) / 1.238, s.v[m.n], `bead ${m.n} of ${id}`, 1e-9); eq(q[5], b[1]); near((b[0] + 1.06) / 2.15 * 1000 + .5, sort ? r[m.n] : m.n, 'place in the row', 1e-6); last = m.n; }); eq(last, 1000); }
  for (const lag of [1, 2, 3, 4]) for (const flip of [true, false]) { const s = F.series('f1', 404), d = draw({ view: 'threads', series: 'f1', n: 400, lag, flip }), h = v => (v - .015) / 1.235; for (const { m, s: q } of d) { near(h(q[1]), s.v[m.n], 'thread, left', 1e-9); near(h(q[5]), flip ? 1 - s.v[m.n + lag] : s.v[m.n + lag], 'thread, right', 1e-9); } }
  { const d = draw({ view: 'settle', n: 30 }); eq(d.length, 210); for (const { m, b } of d) near(b[1] / 1.25 * 1.18 + .40, quot(own[m.id][m.n - 1] * pow(2n, m.n), pow(3n, m.n)), `${m.id}(${m.n}) on the board`, 1e-9); }
  { const d = draw({ view: 'mahler', n: 150 }); for (const { m, b } of d) near((b[1] - .028) / 1.15 * 27, S.mahlerLife(m.g), `start ${m.g} on the board`, 1e-9); }
  { const d = draw({ view: 'waring', n: 60 }), a = d[0], z = d[9], per = (a.b[1] - z.b[1]) / (z.m.d - a.m.d); for (const { m, b } of d) near(a.b[1] - b[1], (m.d - a.m.d) * per, `string ${m.k} below the beam`, 1e-9); }
}
console.log('picture: every string, bead, thread, crossing, constant, start and threshold agrees; words and arithmetic of the sections unchanged');
console.log(`ok: ${checks} checks`);
