// Recompute every number quoted on the A340646 page with code written separately from the page.
//   node test.mjs             the primes below 10^7, the page default (about ten seconds)
//   node test.mjs --limit=N   another bound: 1e6, 1e7 or 1e8 (1e8 takes about a minute)
//   node test.mjs --far       also repeat the offline search for a(n) = 1, q − 1 and a(n+1) over the primes below 4·10^9 (many minutes)
// The reference is a plain sieve and powers in BigInt. The page's own code runs twice: the shared-code block alone,
// and the whole page against a stub DOM, whose generated text and tooltips are then read.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);   // the blocks sq-… belong to the lamp wall, tested at the end
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
// (wrapped in a function: top-level code in a vm context is several times slower)
vm.runInContext('(function(){' + shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,FAR,ARTIN,FAST,mulmod,powmod,jacobi,gcd,aDef,bDef,cDef,aReduced,primeFactors,orderMod,phiOver,chi2Tail,rng,makeSieve,makeStats,makeCollector,compute,classRule,indexTotals,BINS,NEAR,NEAR_FROM};})()', sandbox);
const S = sandbox.S, { OEIS, FAR } = S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const near = (a, b, tol, m) => { assert.ok(Math.abs(a - b) <= tol, `${m}: ${a} against ${b} ± ${tol}`); checks++; };
const same = (a, b, m) => { assert.equal(JSON.stringify(Array.from(a)), JSON.stringify(Array.from(b)), m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const big = x => x.toLocaleString('en-US');

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : 1e7, KEEP = 200000;
assert.ok([1e6, 1e7, 1e8].includes(LIMIT), 'the limit must be 1e6, 1e7 or 1e8');

// ---------------------------------------------------------------- the reference
const comp = new Uint8Array(LIMIT + 1), P = [0];          // P[n] = prime(n)
for (let i = 2; i <= LIMIT; i++) { if (!comp[i]) { P.push(i); if (i * i <= LIMIT) for (let j = i * i; j <= LIMIT; j += i) comp[j] = 1; } }
const N = P.length - 2;                                   // the pairs (P[n], P[n+1]), n = 1 … N
const KNOWN_PI = { 1e6: 78498, 1e7: 664579, 1e8: 5761455 };
eq(P.length - 1, KNOWN_PI[LIMIT], 'pi(limit)');
const bpow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
const pw = (b, e, m) => Number(bpow(BigInt(b), BigInt(e), BigInt(m)));
const A = new Float64Array(N + 1), Bv = new Float64Array(N + 1), Cv = new Float64Array(N + 1), LEG = new Int8Array(N + 1);
let t0 = Date.now();
for (let n = 1; n <= N; n++) {
  const p = P[n], q = P[n + 1];
  A[n] = pw(p, n, q); Bv[n] = pw(q, n, p); Cv[n] = pw(n, p, q);
  const e = pw(A[n], (q - 1) / 2, q); LEG[n] = e === 1 ? 1 : e === q - 1 ? -1 : 0;       // Euler's criterion
}
console.log(`reference: ${big(N)} terms of three sequences in BigInt, ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------------------------------------------------------------- the page's shared code
t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`shared code: ${big(C.n)} terms in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
eq(C.n, N); eq(C.lastPrime, P[N + 1]);
const K = Math.min(N, KEEP);

// --- 01: the listed terms and the kept arrays.
eq(OEIS.A340646.length, 63); eq(OEIS.A240546.length, 53);
OEIS.A340646.forEach((v, i) => eq(A[i + 1], v, `A340646(${i + 1})`));
OEIS.A240546.forEach((v, i) => eq(Bv[i + 1], v, `A240546(${i + 1})`));
for (let n = 1; n <= K; n++) if (C.a[n] !== A[n] || C.b[n] !== Bv[n] || C.c[n] !== Cv[n] || C.p[n] !== P[n] || C.g[n] !== P[n + 1] - P[n] || C.leg[n] !== LEG[n]) assert.fail(`kept arrays differ at n = ${n}`);
checks++;
// the entry as fetched in December 2026: examples, programs, two cross-references, no comment and no formula
quoted('the cross-references A000040 (the primes) and A240546'); quoted('It has no comments and no formula.');
// mulmod and powmod against BigInt on both sides of the switch
for (let i = 0; i < 40000; i++) {
  const m = i % 2 ? Math.floor(Math.random() * 2 ** 34) + 2 : Math.floor(Math.random() * S.FAST) + 2, x = Math.floor(Math.random() * m), y = Math.floor(Math.random() * m), e = Math.floor(Math.random() * 2 ** 31);
  if (S.mulmod(x, y, m) !== Number(BigInt(x) * BigInt(y) % BigInt(m))) assert.fail(`mulmod ${x} ${y} ${m}`);
  if (i % 8 === 0 && S.powmod(x, e, m) !== pw(x, e, m)) assert.fail(`powmod ${x} ${e} ${m}`);
}
for (const m of [S.FAST - 1, S.FAST - 3, 93999989, 3, 2, 1]) for (const x of [m - 1, m - 2, 1, 0]) if (x >= 0 && S.powmod(x, 2147483647, m) !== pw(x, 2147483647, m)) assert.fail(`powmod edge ${x} ${m}`);
checks += 3;

// --- 02: the reduction, the wrap, no zero.
let failReduce = 0, zeros = 0; const wrapFree = [];
for (let n = 1; n <= N; n++) {
  const p = P[n], q = P[n + 1], g = q - p, r = pw(g, n, q);
  if ((n % 2 ? (q - r) % q : r) !== A[n]) failReduce++;
  if (A[n] === 0) zeros++;
  if (BigInt(g) ** BigInt(Math.min(n, 64)) < BigInt(q) && n <= 64) wrapFree.push(n);
}
eq(failReduce, 0, 'a(n) = (−g)^n mod q'); eq(C.failReduce, 0); eq(zeros, 0); eq(C.zeros, 0);
same(wrapFree, [1, 2], 'g^n < q only for n = 1, 2'); same(C.wrapFree, [1, 2]);
for (let n = 3; n <= N; n++) if (n < 60 && 2 ** n <= P[n + 1]) assert.fail('prime(n+1) < 2^n');
checks++;
eq(A[1], 2); eq(A[2], 4); quoted('n = 1 (g = 1, a(1) = 3 − 1 = 2) and n = 2 (g = 2, a(2) = 2² = 4)');
if (N >= 100000) { eq((2n ** 100000n).toString().length, 30103); eq(String(P[100001]).length, 7); }
quoted('At n = 100,000 even 2n has 30,103 digits, and q has seven.');

// --- 03: the forced bit. (a(n)/q) by Euler's criterion; (−g/q) by Euler's criterion on p.
let failLeg = 0, failJac = 0; const qr = [[0, 0], [0, 0]], gapOdd = {}, cls = {};
let failClass = 0;
for (let n = 1; n <= N; n++) {
  const p = P[n], q = P[n + 1], g = q - p;
  let base = LEG[n];
  if (n % 2 === 0 || n <= K) { const e = pw(p, (q - 1) / 2, q); base = e === 1 ? 1 : -1; }   // for odd n beyond K the symbol of a(n) is that of −g, once the rule is checked below
  if (LEG[n] !== (n % 2 ? base : 1)) failLeg++;
  if (n <= K && (S.jacobi(A[n], q) !== LEG[n] || S.jacobi(p, q) !== base)) failJac++;
  qr[n % 2][0]++; if (LEG[n] === 1) qr[n % 2][1]++;
  if (n % 2) { const G = gapOdd[g] || (gapOdd[g] = [0, 0]); G[0]++; if (LEG[n] === 1) G[1]++; }
  const key = g + ':' + (q % (4 * g)); if (cls[key] === undefined) cls[key] = base; else if (cls[key] !== base) failClass++;
}
eq(failLeg, 0, 'Legendre rule'); eq(failJac, 0, 'jacobi() against Euler’s criterion'); eq(C.failLegendre, 0); eq(failClass, 0, '(−g/q) depends on q mod 4g'); eq(C.failClass, 0);
same(C.A.qr[0], qr[0]); same(C.A.qr[1], qr[1]);
eq(qr[0][0], qr[0][1], 'every even n gives a square');
near(qr[1][1] / qr[1][0], 0.5, 2 / Math.sqrt(qr[1][0]), 'odd n: about half are squares');   // tolerances of four standard deviations
for (const g of [2, 4, 6, 8, 10, 12, 14, 16, 18]) { eq(C.gaps[g].odd, gapOdd[g][0]); eq(C.gaps[g].oddQR, gapOdd[g][1]); near(gapOdd[g][1] / gapOdd[g][0], 0.5, 2 / Math.sqrt(gapOdd[g][0]), `gap ${g}: half`); }
// the classes: −2 and −8 and −18 are squares for q ≡ 1, 3 (mod 8); −4 and −16 for q ≡ 1 (mod 4); −12 for q ≡ 1 (mod 3); −6 for q ≡ 1, 5, 7, 11 (mod 24)
const rule = g => { const r = S.classRule(C.cls[g]); return r.M + ':' + r.plus.join(','); };
eq(rule(2), '8:1,3'); eq(rule(8), '8:1,3'); eq(rule(18), '8:1,3'); eq(rule(4), '4:1'); eq(rule(16), '4:1'); eq(rule(12), '3:1'); eq(rule(6), '24:1,5,7,11');
// an independent check of those classes, by brute-force squares modulo small primes
for (let i = 4; i < 400; i++) { const q = P[i], sq = new Set(); for (let x = 1; x < q; x++) sq.add(x * x % q);
  const isSq = x => sq.has(((x % q) + q) % q);
  if (isSq(-2) !== [1, 3].includes(q % 8) || isSq(-4) !== (q % 4 === 1) || isSq(-12) !== (q % 3 === 1) || isSq(-6) !== [1, 5, 7, 11].includes(q % 24)) assert.fail(`classes at q = ${q}`); }
checks++;
// d-th powers: a(n)^((q−1)/d) = 1 with d = gcd(n, q − 1)
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
for (let n = 1; n <= K; n++) { const q = P[n + 1], d = gcd(n, q - 1); if (pw(A[n], (q - 1) / d, q) !== 1) assert.fail(`d-th power at ${n}`); }
checks++; eq(C.failPower, 0);

// --- 04: equidistribution. χ² by decade with expected counts found by a different route, correlations, shares.
const expBin = (q, k) => {     // integers v in 1 … q − 1 with k/10 ≤ v/q < (k+1)/10
  const lo = Math.max(1, Math.floor((k * q + 9) / 10)), hi = Math.min(q - 1, Math.floor(((k + 1) * q - 1) / 10)); return hi - lo + 1; };
for (const q of [3, 5, 7, 11, 13, 101, 997, 1009]) for (let k = 0; k < 10; k++) { let c = 0; for (let v = 1; v < q; v++) if (Math.floor(10 * v / q) === k) c++; eq(expBin(q, k), c, `bin ${k} of ${q}`); }
function stats(V, mod, from = 1) {
  const dec = {}; let su = 0, suu = 0, cnt = 0; const U = [];
  for (let n = from; n <= N; n++) {
    const m = mod(n), v = V[n], j = String(n).length - 1, D = dec[j] || (dec[j] = { count: 0, bins: new Array(10).fill(0), exp: new Array(10).fill(0) });
    D.count++; D.bins[Math.floor(10 * v / m)]++; for (let k = 0; k < 10; k++) D.exp[k] += expBin(m, k) / (m - 1);
    U.push(v / m); su += v / m; suu += (v / m) ** 2; cnt++;
  }
  const mean = su / cnt, vr = suu / cnt - mean * mean;
  const corr = lag => { let s = 0; for (let i = 0; i + lag < U.length; i++) s += U[i] * U[i + lag]; return (s / (cnt - lag) - mean * mean) / vr; };
  const pearson = lag => { let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; const L = U.length - lag; for (let i = 0; i < L; i++) { const x = U[i], y = U[i + lag]; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; } return (sxy / L - sx / L * sy / L) / Math.sqrt((sxx / L - (sx / L) ** 2) * (syy / L - (sy / L) ** 2)); };
  const chi = j => dec[j].bins.reduce((s, o, k) => s + (o - dec[j].exp[k]) ** 2 / dec[j].exp[k], 0);
  let total = 0, df = 0; for (const j in dec) if (j >= 1) { total += chi(j); df += 9; }
  return { dec, corr, pearson, chi, total, df, cnt };
}
const SA = stats(A, n => P[n + 1]), SB = stats(Bv, n => P[n], 2), SC = stats(Cv, n => P[n + 1]);
for (const [name, T, R] of [['a', C.A, SA], ['b', C.B, SB], ['c', C.Cc, SC]]) {
  eq(T.n, R.cnt);
  let total = 0;
  for (const D of T.dec) if (D) { eq(D.count, R.dec[D.j].count); same(D.bins, R.dec[D.j].bins, `${name}: bins of decade ${D.j}`); near(T.chi2(D), R.chi(D.j), 1e-6, `${name}: χ² of decade ${D.j}`); if (D.j >= 1) total += T.chi2(D); }
  near(total, R.total, 1e-6, `${name}: total χ²`);
  for (const lag of [1, 2, 3]) { near(T.corr(lag), R.corr(lag), 1e-9, `${name}: correlation lag ${lag}`); near(T.corr(lag), R.pearson(lag), 1e-5 + 10 / R.cnt, `${name}: Pearson lag ${lag}`); ok(Math.abs(R.pearson(lag)) < 3.5 / Math.sqrt(R.cnt), `${name}: lag ${lag} within 3.5/√N`); }
  const p = S.chi2Tail(R.total, R.df); ok(p > 0.01 && p < 0.99, `${name}: total χ² unremarkable (p = ${p})`);
  for (const j in R.dec) if (j >= 1) { const pj = S.chi2Tail(R.chi(j), 9); ok(pj > 0.01, `${name}: decade ${j} p = ${pj}`); }
  console.log(`${name}: χ² ${R.total.toFixed(2)} on ${R.df} d.f., p = ${p.toFixed(3)}; correlations ${[1, 2, 3].map(l => R.pearson(l).toFixed(5)).join(' ')}`);
}
// the χ² tail against tabulated critical values (9 d.f.: 5 % at 16.919, 1 % at 21.666; 45 d.f.: 5 % at 61.656; 1 d.f.: 5 % at 3.8415)
near(S.chi2Tail(16.919, 9), 0.05, 1e-4, 'χ² 5 %'); near(S.chi2Tail(21.666, 9), 0.01, 1e-4, 'χ² 1 %'); near(S.chi2Tail(61.656, 45), 0.05, 1e-4, 'χ² 45 d.f.'); near(S.chi2Tail(3.8415, 1), 0.05, 1e-4); near(S.chi2Tail(8.343, 9), 0.5, 1e-3, 'median');
quoted('above 21.7 only one time in a hundred');

// --- 05: special values and positions.
const ones = [], minus = [], equal = [], divides = []; let expOne = 0, varOne = 0, naive = 0, expMinus = 0, expEqual = 0, expEach = 0;
const low = new Array(21).fill(0), high = new Array(21).fill(0);
for (let n = 1; n <= N; n++) {
  const q = P[n + 1], d = gcd(n, q - 1);
  if (A[n] === 1) ones.push(n); if (A[n] === q - 1) minus.push(n); if (n < N && A[n] === A[n + 1]) equal.push(n); if ((q - 1) % n === 0) divides.push(n);
  expOne += d / (q - 1); varOne += d / (q - 1) * (1 - d / (q - 1)); naive += 1 / (q - 1); expEqual += 1 / (q - 1); if ((q - 1) / d % 2 === 0) expMinus += d / (q - 1);
  if (q > 41) { expEach += 1 / (q - 1); if (A[n] <= 20) low[A[n]]++; if (q - A[n] <= 20) high[q - A[n]]++; }
}
same(C.ones, ones); same(C.minus, minus); same(C.equal, equal); same(C.divides, divides);
const inRange = L => L.map(r => r[0]).filter(n => n <= N);
same(ones, inRange(FAR.ones), 'a(n) = 1 as in the offline list'); same(minus, inRange(FAR.minus), 'a(n) = q − 1 as in the offline list'); same(equal, inRange(FAR.equal), 'a(n) = a(n+1) as in the offline list');
same(divides, OEIS.A105286.filter(n => n <= N), 'n | prime(n+1) − 1 is A105286');
near(C.A.expOne, expOne, 1e-9, 'gcd model'); near(C.A.varOne, varOne, 1e-9); near(C.A.expOneNaive, naive, 1e-9); near(C.expMinus, expMinus, 1e-9); near(C.expEqual, expEqual, 1e-9); near(C.A.expEach, expEach, 1e-9);
same(C.A.low, low); same(C.A.high, high);
const powK = [1, 2, 4, 8, 16], nc = C.A.nearCounts();
eq(nc.pow, powK.reduce((s, k) => s + low[k] + high[k], 0)); eq(nc.other, low.reduce((s, v) => s + v, 0) + high.reduce((s, v) => s + v, 0) - nc.pow);
ok(nc.pow > 2.5 * 10 * expEach, `±2^k over-represented: ${nc.pow} against ${(10 * expEach).toFixed(1)}`);
ok(Math.abs(nc.other - 30 * expEach) < 3 * Math.sqrt(30 * expEach), `other near values at the random level: ${nc.other} against ${(30 * expEach).toFixed(1)}`);
ok(expOne > 3 * naive, 'the gcd makes 1 several times more likely');
ok(Math.abs(ones.length + minus.length - expOne - expMinus) < 2 * Math.sqrt(2 * varOne), 'ones and minus ones together near the model');
{ // the model for 1 and q − 1 together grows by about three per tenfold increase of n
  const at = m => C.curve.reduce((b, c) => Math.abs(c.n - m) < Math.abs(b.n - m) ? c : b), lo = at(N / 10), grow = expOne + expMinus - lo.one - lo.minus;
  ok(lo.n > N / 13 && lo.n < N / 8 && grow > 2 && grow < 4.5, `growth of the model per decade: ${grow.toFixed(2)}`); }
console.log(`a(n) = 1: ${ones.length} (model ${expOne.toFixed(1)}, naive ${naive.toFixed(1)}); a(n) = q − 1: ${minus.length} (model ${expMinus.toFixed(1)}); ±2^k: ${nc.pow} against ${(10 * expEach).toFixed(1)}; others: ${nc.other} against ${(30 * expEach).toFixed(1)}`);
// the offline lists: every entry is a pair of consecutive primes with the stated power, in increasing order
const isPrime = x => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; };
const consecutive = (p, q) => { if (!isPrime(p) || !isPrime(q) || q <= p) return false; for (let x = p + 1; x < q; x++) if (isPrime(x)) return false; return true; };
eq(FAR.ones.length, 13); eq(FAR.minus.length, 15); eq(FAR.equal.length, 2); eq(FAR.limit, 4e9); eq(FAR.n, 189961811);
for (const [n, p, q] of FAR.ones) { ok(consecutive(p, q), `consecutive ${p}, ${q}`); eq(pw(p, n, q), 1, `a(${n}) = 1`); ok(n <= FAR.n && q < FAR.limit); }
for (const [n, p, q] of FAR.minus) { ok(consecutive(p, q)); eq(pw(p, n, q), q - 1, `a(${n}) = q − 1`); ok(n <= FAR.n && q < FAR.limit); }
for (const [n, p, q, r, v] of FAR.equal) { ok(consecutive(p, q) && consecutive(q, r)); eq(pw(p, n, q), v); eq(pw(q, n + 1, r), v); eq(P[n], p); }
for (const L of [FAR.ones, FAR.minus]) ok(L.every((r, i) => !i || r[0] > L[i - 1][0]), 'increasing');
// the index n of each entry: by the sieve where it reaches, by a rough count elsewhere (the exact index is confirmed by --far)
for (const [n, p] of [...FAR.ones, ...FAR.minus]) { if (n <= N) eq(P[n], p, `prime(${n})`); else near(n, p / Math.log(p) * (1 + 1 / Math.log(p) + 2 / Math.log(p) ** 2), 0.004 * n, `prime(${n}) ≈ ${p}`); }
// the page's static lists
quoted('a(n) = 1 for n = 10, 25, 1778, 29700, 40118, 63420, 159136, 2153660, 2226268, 2931192, 4753580, 10553829, 99469089 and no other n ≤ 189961811.');
quoted('a(n) = prime(n+1) − 1 for n = 1, 2, 3, 6, 24, 51, 182, 186, 187, 1950, 6462, 40084, 40085, 197280, 15377520 and no other n ≤ 189961811.');
eq(FAR.ones.map(r => r[0]).join(', '), '10, 25, 1778, 29700, 40118, 63420, 159136, 2153660, 2226268, 2931192, 4753580, 10553829, 99469089');
eq(FAR.minus.map(r => r[0]).join(', '), '1, 2, 3, 6, 24, 51, 182, 186, 187, 1950, 6462, 40084, 40085, 197280, 15377520');
quoted('(13 positions with prime(n) below 4·109)'); quoted('(15 positions)'); quoted('over all n ≤ 189,961,811 (the primes below 4·109)');
// half of the positions are terms of A105286; there a(n) is a k-th root of 1 with k = (q − 1)/n
{ const all = [...FAR.ones, ...FAR.minus], inA = all.filter(r => OEIS.A105286.includes(r[0])); eq(all.length, 28); eq(inA.length, 14); quoted('Half of these positions are terms of A105286');
  for (const [n, , q] of inA) eq((q - 1) % n, 0);
  for (const n of OEIS.A105286) if (n <= N) { const q = P[n + 1]; eq((q - 1) % n, 0); eq(pw(A[n], (q - 1) / n, q), 1, `a(${n}) is a k-th root of 1`); }
  eq((1093 - 1) / 182, 6); eq((1117 - 1) / 186, 6); eq((1123 - 1) / 187, 6); eq((481009 - 1) / 40084, 12); eq((481021 - 1) / 40085, 12); eq((481417 - 1) / 40118, 12); }
// a(n) = q − 1 exactly when the order divides 2n but not n; a(n) = 1 exactly when it divides n (orders found below)

// --- 06: the order of −g, by a routine written separately (BigInt powers, its own factorisation), and by brute force for small q.
function orderRef(x, q) {
  let m = q - 1, o = m; const f = []; for (let d = 2; d * d <= m; d++) if (m % d === 0) { f.push(d); while (m % d === 0) m /= d; } if (m > 1) f.push(m);
  for (const l of f) while (o % l === 0 && pw(x, o / l, q) === 1) o /= l;
  return { o, f };
}
for (let n = 1; n <= 300; n++) { const q = P[n + 1], x = P[n] % q; let e = 1, y = x; while (y !== 1) { y = y * x % q; e++; } eq(orderRef(P[n], q).o, e, `order at n = ${n}`); }
const idx = {}, gapIdx = {}; let failFour = 0, failEight = 0, failOrder = 0, failB = 0, failC = 0, m1 = 0, m2 = 0, nonres = 0;
t0 = Date.now();
for (let n = 1; n <= K; n++) {
  const p = P[n], q = P[n + 1], g = q - p, { o, f } = orderRef(p, q), ix = (q - 1) / o;
  if (C.idx[n] !== ix) assert.fail(`index at n = ${n}`);
  idx[ix] = (idx[ix] || 0) + 1; const G = gapIdx[g] || (gapIdx[g] = { count: 0, prim: 0, model: 0, model2: 0 }); G.count++; if (ix === 1) G.prim++;
  let phi = q - 1; for (const l of f) phi = phi / l * (l - 1); G.model += phi / (q - 1); m1 += phi / (q - 1);
  const base = pw(p, (q - 1) / 2, q) === 1 ? 1 : -1; if (base === -1) { nonres++; G.model2 += 2 * phi / (q - 1); m2 += 2 * phi / (q - 1); }
  if ((ix % 2 === 1) !== (base === -1)) assert.fail('index odd exactly when −g is not a square');
  if (g === 4 && !(ix % 2 === 1 || ix % 4 === 0)) failFour++; if (g === 4 && (q % 4 === 1) !== (ix % 4 === 0)) failFour++;
  if (g === 8 && ix % 3 !== 0) failEight++;
  if ((A[n] === 1) !== (n % o === 0)) failOrder++; if ((A[n] === q - 1) !== (2 * n % o === 0 && n % o !== 0)) failOrder++;
  if (p > 3 && g % 3 === 2 && q % 3 !== 1) assert.fail('g ≡ 2 (mod 3) forces q ≡ 1'); if (p > 3 && g % 3 === 1 && q % 3 !== 2) assert.fail('g ≡ 1 (mod 3) forces q ≡ 2');
  if (g === 12 && (base === 1) !== (q % 3 === 1)) assert.fail('−12 is a square exactly when 3 | q − 1');
  if (p > 2 && pw(g, n, p) !== Bv[n]) failB++;
  if (Number(BigInt(Cv[n]) * bpow(BigInt(n), BigInt(g - 1), BigInt(q)) % BigInt(q)) !== 1) failC++;
}
console.log(`orders for n ≤ ${big(K)} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
checks += 5;
eq(failFour, 0, 'gap 4: index odd or divisible by 4'); eq(failEight, 0, 'gap 8: index divisible by 3'); eq(failOrder, 0, 'order rules for 1 and q − 1'); eq(failB, 0, 'b(n) = g^n mod p'); eq(failC, 0, 'c(n)·n^(g−1) ≡ 1');
eq(C.failFour, 0); eq(C.failEight, 0); eq(C.failOrder, 0); eq(C.failB, 0); eq(C.failC, 0);
const I = S.indexTotals(C.prim);
eq(I.count, K); eq(I.nonres, nonres); near(I.model[1], m1, 1e-6, 'random-residue model'); near(I.model2, m2, 1e-6, 'random non-square model');
for (let k = 1; k <= 12; k++) eq(I.idx[k], idx[k] || 0, `index ${k}`);
for (const g of [2, 4, 6, 8, 10, 12, 14, 16, 18]) { const Pg = C.prim[g], G = gapIdx[g]; eq(Pg.count, G.count); eq(Pg.idx[1], G.prim); near(Pg.model[1], G.model, 1e-6); near(Pg.model2, G.model2, 1e-6); }
eq(gapIdx[8].prim, 0, 'never a primitive root at gap 8'); eq(C.prim[4].idx[2], 0, 'never index 2 at gap 4');
near(m1 / K, S.ARTIN, 0.002, 'the random-residue share is Artin’s constant'); near(S.ARTIN, 0.3739558, 1e-7);
{ let a = 1; for (let i = 1; i < 5000; i++) a *= 1 - 1 / (P[i] * (P[i] - 1)); near(a, S.ARTIN, 1e-4, 'Artin’s constant as a product'); }
ok(Math.abs(m2 - gapIdx[8].model2 - idx[1]) / idx[1] < 0.01, 'after the bit and gap 8, the primitive-root count is within 1 % of chance');
ok(idx[2] < 0.85 * I.model[2], 'index 2 is rarer than for a random residue'); for (const k of [3, 4, 6, 8]) ok(idx[k] > 1.1 * I.model[k], `index ${k} more common`);
ok(gapIdx[2].model / gapIdx[2].count < S.ARTIN - 0.05, 'twins: fewer primitive roots than Artin’s constant');
console.log(`primitive roots: ${idx[1]} of ${K} (${(100 * idx[1] / K).toFixed(2)} %); random residue ${(100 * m1 / K).toFixed(2)} %; random non-square ${Math.round(m2)}, without gap 8 ${Math.round(m2 - gapIdx[8].model2)}`);
// −4 = (1 + i)^4
{ const mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c]; let z = [1, 0]; for (let i = 0; i < 4; i++) z = mul(z, [1, 1]); same(z, [-4, 0]); quoted('−4 = (1 + i)⁴'); eq((-2) ** 3, -8); quoted('−8 = (−2)³'); }

// --- 07: the twin primes.
{ let tw = 0; for (let n = 2; n <= N; n++) if (P[n + 1] - P[n] === 2) { tw++; if (P[n] > 3 && P[n + 1] % 6 !== 1) assert.fail('larger twin ≡ 1 (mod 6)'); if (n % 3 === 0 && n <= K && P[n] > 3 && pw(A[n], (P[n + 1] - 1) / 3, P[n + 1]) !== 1) assert.fail('cube at twins'); }
  eq(C.gaps[2].count, tw); checks += 2;
  same(FAR.ones.filter(r => r[2] - r[1] === 2).map(r => r[0]), [10, 10553829]); same(FAR.minus.filter(r => r[2] - r[1] === 2).map(r => r[0]), [2, 3, 182]); }

// --- 08: the variants.
{ let failBLeg = 0, failCLeg = 0, odd = 0, oddQR = 0, sq = 0, nonSq = 0, nonSqQR = 0; const isSq = x => Number.isInteger(Math.sqrt(x));
  const euler = (x, m) => { const e = pw(x, (m - 1) / 2, m); return e === 1 ? 1 : -1; };
  for (let n = 2; n <= N; n++) { const p = P[n], q = P[n + 1], g = q - p;
    if (n <= K || n % 7 === 0) { const lb = euler(Bv[n], p), gb = euler(g, p); if (lb !== (n % 2 ? gb : 1)) failBLeg++; if (euler(Cv[n], q) !== euler(n, q)) failCLeg++; if (isSq(g) && lb !== 1) assert.fail('square gap: b(n) is a square'); }
    if (n % 2) { const lb = S.jacobi(Bv[n], p); odd++; if (lb === 1) oddQR++; if (isSq(g)) { sq++; if (lb !== 1) assert.fail('square gap'); } else { nonSq++; if (lb === 1) nonSqQR++; } } }
  eq(failBLeg, 0, '(b(n)/p) = (g/p)^n'); eq(failCLeg, 0, '(c(n)/q) = (n/q)'); eq(C.failBLeg, 0); eq(C.failCLeg, 0);
  eq(C.B.qr[1][0], odd); eq(C.B.qr[1][1], oddQR); eq(C.B.qr[0][0], C.B.qr[0][1], 'b: every even n gives a square');
  // (at the non-square gaps the share is near one half but not exactly: 49.86 % below 10^8, four standard deviations low; hence the floor on the tolerance)
  near(oddQR / odd, 0.5 + sq / odd / 2, Math.max(0.004, 2 / Math.sqrt(odd)), 'b: odd-n share is ½(1 + share of square gaps)'); near(nonSqQR / nonSq, 0.5, Math.max(0.004, 2 / Math.sqrt(nonSq))); ok(oddQR / odd > 0.55);
  near(C.Cc.qr[0][1] / C.Cc.qr[0][0], 0.5, 2 / Math.sqrt(C.Cc.qr[0][0]), 'c: no forced bit at even n'); near(C.Cc.qr[1][1] / C.Cc.qr[1][0], 0.5, 2 / Math.sqrt(C.Cc.qr[1][0]));
  for (let n = 2; n <= Math.min(K, 20000); n++) if (P[n + 1] - P[n] === 2 && Cv[n] * n % P[n + 1] !== 1) assert.fail('twins: c(n) is the inverse of n');
  checks++;
  const ncB = C.B.nearCounts(), ncC = C.Cc.nearCounts(); ok(ncB.pow > 1.5 * 10 * C.B.expEach, 'b: powers of 2 over-represented'); ok(ncC.pow < 1.6 * 10 * C.Cc.expEach, 'c: no excess of powers of 2');
  console.log(`b: ${(100 * oddQR / odd).toFixed(2)} % squares at odd n (square gaps ${(100 * sq / odd).toFixed(2)} %); ±2^k: b ${ncB.pow}, c ${ncC.pow}, expected ${(10 * C.B.expEach).toFixed(1)}`); }
quoted('not in the OEIS');   // c(n) = 1, 3, 5, 5, 8, 10, 11, 4, 6, 28, 11, 7, 10, 34, 47, 19, …: searched December 2026
same(Array.from(Cv.slice(1, 17)), [1, 3, 5, 5, 8, 10, 11, 4, 6, 28, 11, 7, 10, 34, 47, 19]);

// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 40 }) : ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign'].includes(k) ? '' : () => {} });
const els = {}, canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
const el = id => els[id] || (els[id] = { id, value: { limit: String(LIMIT).replace(/^1(0+)$/, (m, z) => '1e' + z.length), vN: '3000', vC: 'leg', seqN: '3000' }[id] || '', options: [{ value: '1e6' }, { value: '1e7' }, { value: '1e8' }], textContent: '', innerHTML: '',
  getBoundingClientRect: () => ({ width: 900, height: 420, left: 0, top: 0 }), getContext: () => g2d });
const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] }, window: { devicePixelRatio: 1, addEventListener() {} }, location: { search: `?sync&limit=${el('limit').value}` } };
vm.createContext(ctx);
t0 = Date.now();
vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,C,MODES,drawViews};})()', ctx);
console.log(`page rendered against the stub DOM in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const PAGE = ctx.PAGE, plain = id => (els[id].innerHTML || els[id].textContent).replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
eq(PAGE.C.n, N, 'the page computed the same range');
for (const id in els) if (/class="bad"/.test(els[id].innerHTML)) assert.fail(`the page reports a failure in #${id}: ${plain(id)}`);
checks++;
const pct = (x, d = 2) => (100 * x).toFixed(d) + ' %';
ok(plain('listedLine').includes('63 of 63 agree') && plain('listedLine').includes('agree in 53 places'), 'listedLine');
ok(plain('reduceLine').includes(`all ${big(N)} pairs below ${big(P[N + 1])}: the two agree every time`), 'reduceLine');
ok(plain('wrapLine').includes('for n = 1 and 2 only, and no term is 0'), 'wrapLine');
ok(plain('legLine').includes('the rule holds every time'), 'legLine');
ok(plain('parRows').includes(`even ${big(qr[0][0])} ${big(qr[0][1])} 100.00 %`) && plain('parRows').includes(`odd ${big(qr[1][0])} ${big(qr[1][1])} ${pct(qr[1][1] / qr[1][0])}`), 'parRows');
ok(plain('gapRows').includes('q ≡ 1, 3 (mod 8)') && plain('gapRows').includes('q ≡ 1 (mod 4)') && plain('gapRows').includes('q ≡ 1, 5, 7, 11 (mod 24)') && plain('gapRows').includes('q ≡ 1 (mod 3)'), 'gapRows');
ok(plain('gapRows').includes(`2 ${big(gapOdd[2][0])} ${big(gapOdd[2][1])} ${pct(gapOdd[2][1] / gapOdd[2][0])}`), 'gapRows numbers');
ok(plain('chiLine').includes(`χ² = ${SA.total.toFixed(2)} on ${SA.df} degrees of freedom, p = ${S.chi2Tail(SA.total, SA.df).toFixed(3)}`), `chiLine: ${plain('chiLine')}`);
for (const j in SA.dec) if (j >= 1) ok(plain('decRows').includes(`${big(SA.dec[j].count)} ${SA.chi(j).toFixed(2)} ${S.chi2Tail(SA.chi(j), 9).toFixed(3)}`), `decRows decade ${j}`);
ok(plain('corrLine').includes(`over n ≤ ${big(N)}`) && plain('corrLine').includes((1 / Math.sqrt(N)).toFixed(5)), 'corrLine');
{ const sg = x => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(5); ok(plain('corrLine').includes([1, 2, 3].map(l => sg(SA.corr(l))).join(', ')), `corrLine values: ${plain('corrLine')}`); }
ok(plain('smallLine').includes(`are taken ${nc.pow} times; ten ordinary values would be taken about ${(10 * expEach).toFixed(1)} times`) && plain('smallLine').includes(`are taken ${nc.other} times, against ${(30 * expEach).toFixed(1)}`), `smallLine: ${plain('smallLine')}`);
ok(plain('onesLine').includes(`a(n) = 1 at ${ones.length} positions and a(n) = q − 1 at ${minus.length}, the same positions as in the offline run; the order rule holds`), 'onesLine');
ok(plain('onesLine').includes(`${expOne.toFixed(1)} ± ${Math.sqrt(varOne).toFixed(1)} and ${expMinus.toFixed(1)}`) && plain('onesLine').includes(`without the gcd it would be ${naive.toFixed(1)} each`), `onesLine numbers: ${plain('onesLine')}`);
ok(!plain('oneRows').includes('not confirmed') && !plain('minusRows').includes('not confirmed'), 'position tables confirmed by the page');
ok(plain('oneRows').includes('99,469,089 † 2,026,691,741 2,026,691,783 42') && plain('oneRows').includes('10 29 31 2 10 1 10 3'), `oneRows: ${plain('oneRows').slice(0, 200)}`);
ok(plain('divLine').includes('exactly the terms of A105286 in that range') && plain('divLine').includes('Of the 28 positions in the two tables above, 14 are terms of A105286') && plain('divLine').includes('such as 182, 186, 187 and 40084, 40085, 40118'), 'divLine');
{ const L = OEIS.A105286.filter(n => n <= K), hit = L.filter(n => A[n] === 1 || A[n] === P[n + 1] - 1).length; ok(plain('divLine').includes(`At ${hit} of the ${L.length} terms`), `divLine counts: ${plain('divLine')}`); }
ok(plain('equalLine').includes('n = 116 (641 116 mod 643 = 643 117 mod 647 = 131)') && plain('equalLine').includes('n = 1,905') && plain('equalLine').includes(`that is ${expEqual.toFixed(1)}, and ${equal.length} are found there`), `equalLine: ${plain('equalLine')}`);
ok(plain('idxRows').includes(`1 (primitive root) ${big(idx[1])} ${pct(idx[1] / K)} ${pct(m1 / K)}`), `idxRows: ${plain('idxRows').slice(0, 120)}`);
ok(plain('primRows').includes(`8 ${big(gapIdx[8].count)}`) && plain('primRows').includes('0.0 %') && plain('primRows').includes(`all ${big(K)} ${pct(nonres / K, 1)} ${pct(idx[1] / K, 1)} ${pct(m1 / K, 1)} ${pct(m2 / K, 1)}`), `primRows: ${plain('primRows').slice(-120)}`);
ok(plain('artinLine').includes(`a primitive root ${big(idx[1])} times`) && plain('artinLine').includes(`A random non-square gives ${big(Math.round(m2))}`) && plain('artinLine').includes(`it gives ${big(Math.round(m2 - gapIdx[8].model2))}`), `artinLine: ${plain('artinLine')}`);
ok(plain('twinLine').includes(`there are ${big(C.gaps[2].count)} twin pairs`) && plain('twinLine').includes('a(n) = 1 for n = 10, 10,553,829† and a(n) = q − 1 for n = 2, 3, 182'), `twinLine: ${plain('twinLine')}`);
ok(plain('varCheck').includes('the first holds every time, and so does the second'), 'varCheck');
ok(plain('varRows').includes(`${SB.total.toFixed(1)} (${SB.df} d.f.)`) && plain('varRows').includes(`${SC.total.toFixed(1)} (${SC.df} d.f.)`), 'varRows');
ok(plain('varLine').includes(`${pct(C.B.qr[1][1] / C.B.qr[1][0], 1)} of the terms with odd n are squares modulo p`) && plain('varLine').includes(`hold at all ${big(N)} terms.`), `varLine: ${plain('varLine')}`);
ok(plain('shortBit').includes(`${pct((qr[0][1] + qr[1][1]) / N, 1)} of all terms are squares modulo q`), 'shortBit'); ok(plain('shortEven').includes(`sums to ${SA.total.toFixed(1)} on ${SA.df} degrees of freedom`), 'shortEven');
ok(plain('shortNear').includes(`are taken ${nc.pow} times`), 'shortNear'); ok(plain('shortArtin').includes(`${pct(idx[1] / K, 1)} of the pairs`), 'shortArtin');
// the first table
{ const rows = els.firstRows.innerHTML.split('</tr>').filter(r => r.includes('<td')).map(r => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim()));
  eq(rows.length, 20);
  rows.forEach((r, i) => { const n = i + 1, q = P[n + 1]; eq(+r[0], n); eq(+r[1], P[n]); eq(+r[2], q); eq(+r[5], A[n]); eq(r[7], LEG[n] === 1 ? '+1' : '−1'); eq(+r[8], orderRef(P[n], q).o); eq(+r[8] * +r[9], q - 1);
    const pwr = (BigInt(-(q - P[n])) ** BigInt(n)).toString().replace('-', '−'); ok(r[4] === pwr || r[4].startsWith(pwr.slice(0, 5)), `(−g)^n at n = ${n}`); }); }
// every plot has a tooltip that answers somewhere, in each colour mode
eq(canvasIds.length, 12); same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'cloud', 'rand', 'ret', 'hist', 'small', 'special', 'idx', 'twin']);
function probe(id) { const f = PAGE.HOVER[id]; assert.ok(typeof f === 'function', `HOVER.${id} is registered`); let hits = 0, sample = '';
  for (let x = 5; x < 900; x += 13) for (let y = 5; y < 420; y += 11) { const h = f(x, y); if (h) { assert.ok(typeof h.html === 'string' && h.html.length > 10 && Number.isFinite(h.x) && Number.isFinite(h.y), `HOVER.${id} answers properly`); assert.ok(!/NaN|undefined/.test(h.html), `HOVER.${id}: ${h.html}`); hits++; sample = h.html; } }
  assert.ok(hits > 5, `HOVER.${id} answers at ${hits} of the probed positions`); checks++; return sample.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); }
for (const id of canvasIds) probe(id);
for (const mode of ['par', 'gap', 'leg']) { els.vC.value = mode; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(id); ok(els.vLegend.innerHTML.includes(mode === 'par' ? 'n even' : mode === 'gap' ? 'gap 2' : 'is a square'), `legend follows the colour mode ${mode}`); }
ok(/a\(n\).*Legendre symbol.*order of −g/.test(probe('v2')), 'term tooltip rows'); ok(probe('rand').includes('not a term'), 'random cloud tooltip says so');
ok(probe('idx').includes('random residue') && probe('small').includes('terms with this value') && probe('special').includes('gcd(n, q − 1)') && probe('hist').includes('standard deviations'), 'tooltips of the bar and step plots');

// ---------------------------------------------------------------- static page text
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(desc.length <= 160 && desc.length > 60, `description has ${desc.length} characters`);
quoted('a(n) = (−g)n mod q'); quoted('pseudo-random sequence with one hidden bit'); quoted('A105286 (Zak Seidov, 2005)');
quoted('For even n the term is always a square modulo q.'); quoted('a(n)^((q − 1)/d) ≡ 1 (mod q), d = gcd(n, q − 1)');
quoted('b(n) = prime(n+1)^n mod prime(n) = g^n mod p A240546'); quoted('c(n) = n^prime(n) mod prime(n+1) = inverse of n^(g−1) modulo q');
ok(html.includes('<h2>Four pictures</h2>') && html.indexOf('<h2>Four pictures</h2>') < html.indexOf('<h2>In short</h2>'), 'the four pictures come first');
ok(!/[a-z0-9)] - [a-z0-9(]/i.test(text), 'minus signs are real minus signs');

// ---------------------------------------------------------------- --far: the offline search again, with the page's sieve and powers
if (process.argv.includes('--far')) {
  t0 = Date.now(); const sieve = S.makeSieve(FAR.limit, 1 << 20), one = [], min = [], eqs = []; let prev = 0, prevA = -1, n = 0, pp = 0;
  while (sieve.next(q => { if (prev) { n++; const a = S.powmod(prev, n, q); if (a === 1) one.push([n, prev, q]); if (a === q - 1) min.push([n, prev, q]); if (a === prevA) eqs.push([n - 1, pp, prev, q, a]); prevA = a; } pp = prev; prev = q; }));
  eq(n, FAR.n, 'number of terms below 4·10^9'); same(one, FAR.ones, 'offline a(n) = 1'); same(min, FAR.minus, 'offline a(n) = q − 1'); same(eqs, FAR.equal, 'offline a(n) = a(n+1)');
  console.log(`--far: ${big(n)} terms searched again in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e6", "1e7", "1e8"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e6", "1000000", "1,000,000", "1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "1200000"].map(pick)) === J(["1e6", "1e6", "1e6", "1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "1e6", "1e8", "1e6", "1e6", "1e6", "1e6", "1e6"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
// ---------------------------------------------------------------- the lamp wall above the sections
// The words, the style and the scripts of the page itself stay as they are: checksums of the text the checks above were written for.
{ const sha = s => createHash('sha256').update(s).digest('hex'), block = id => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))[1];
  eq(sha([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0]), 'b709a111b75817166e670e2328326658d072f62b83eb4b6e5e8c6f73f2fcded3', 'the drawing script of the sections');
  eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '31f00f4ec0f78c960d3e255b18a89438086ea5b07dc85e26332e5409a8c6aa3e', 'the words of the page');
  eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), 'd1efd0aafa18872753402090873315d25e7a4ea7bca5b2e2cba2353adb51a5af', 'the style of the page');
  eq(sha(shared), 'ba83e7bbbb3fcd73b44ab4dfffc4fea18c9dbf8e3bf4caa8a93ae5bad9b49b13', 'the block shared-code');
  for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), `${id} loads nothing`); }
  ok(!/<script[^>]+src=/.test(html) && html.split('<div id="sq-stage"').length === 2, 'one page, one picture');

  const box2 = vm.createContext({ console }); vm.runInContext('(function(){' + shared + block('sq-math') + ';globalThis.W=Walls;})()', box2);
  const W = box2.W, M = Math.min(K, 200000), pairs = W.pairs(M), seq = Object.fromEntries(['a', 'b', 'c', 'r'].map(id => [id, W.sequence(id, pairs, M)]));
  // every term, modulus, symbol and divisor of the lamps against the reference and the page's own arrays
  for (let n = 1; n <= M; n++) {
    const p = P[n], q = P[n + 1]; if (pairs[n] !== p || pairs[n + 1] !== q) assert.fail(`primes at ${n}`);
    if (seq.a.v[n] !== C.a[n] || seq.a.m[n] !== q || seq.a.leg[n] !== C.leg[n] || seq.a.d[n] !== gcd(n, q - 1)) assert.fail(`lamp ${n}, sequence a`);
    if (seq.b.v[n] !== C.b[n] || seq.b.m[n] !== p || seq.b.d[n] !== gcd(n, p - 1) || n > 1 && seq.b.leg[n] !== S.jacobi(Bv[n], p)) assert.fail(`lamp ${n}, sequence b`);
    if (seq.c.v[n] !== C.c[n] || seq.c.m[n] !== q || seq.c.leg[n] !== S.jacobi(Cv[n], q)) assert.fail(`lamp ${n}, sequence c`);
    if (!(seq.r.v[n] >= 1 && seq.r.v[n] < q) || seq.r.leg[n] !== S.jacobi(seq.r.v[n], q)) assert.fail(`lamp ${n}, chance`);
  }
  checks += 4;
  { const share = (s, odd) => { let c = 0, k = 0; for (let n = odd ? 1 : 2; n <= M; n += 2) { k++; if (s.leg[n] === 1) c++; } return c / k; };
    eq(share(seq.a, false), 1); eq(share(seq.b, false), 1); near(share(seq.c, false), 0.5, 0.01, 'c: nothing forced'); near(share(seq.r, false), 0.5, 0.01, 'chance: nothing forced'); near(share(seq.a, true), 0.5, 0.01, 'odd n'); }
  // what the filter tells apart
  { const cl = Object.fromEntries(Object.keys(W.FILTERS).map(id => [id, W.classes(id, seq.a, pairs)])), nearK = [1, 2, 4, 8, 16];
    for (let n = 1; n <= M; n++) { const q = P[n + 1], g = q - P[n], d = gcd(n, q - 1), e = Math.min(A[n], q - A[n]), ix = C.idx[n];
      const want = { leg: LEG[n] === 1 ? 0 : 1, why: LEG[n] !== 1 ? 2 : n % 2, par: n % 2, gap: { 2: 0, 4: 1, 6: 2 }[g] ?? 3, pow: d >= 12 ? 0 : d >= 6 ? 1 : d >= 3 ? 2 : d === 2 ? 3 : 4, idx: ix <= 4 ? ix - 1 : 4, small: e > 20 ? 3 : e === 1 ? 0 : nearK.includes(e) ? 1 : 2, hue: Math.floor(32 * A[n] / q) };
      for (const id in want) if (cl[id][n] !== want[id]) assert.fail(`filter ${id} at n = ${n}`); }
    checks += 8; for (const id in W.FILTERS) { const f = W.FILTERS[id]; eq(f.side.length, f.col.length); ok(id === 'hue' || f.text.length === f.col.length, `${id}: a word for every colour`); }
    // turned to 0° and 90° nothing is told apart, at 45° only the first kind passes, at 135° only the second
    for (const s of [1, -1]) { near(W.passes(s, 0), 0.5, 1e-12); near(W.passes(s, 90), 0.5, 1e-12); near(W.passes(s, 45), s > 0 ? 1 : 0, 1e-12); near(W.passes(s, 135), s > 0 ? 0 : 1, 1e-12); }
    const p8 = W.ONLY.g8[1]; for (let n = 1; n <= M; n++) if (p8(seq.a, n, pairs) && cl.idx[n] === 0) assert.fail('gap 8: a primitive root'); checks++; }
  // the places, against the page's own charts: a pointer at the place of lamp n must find term n there
  const few = 3000, terms = W.sequence('a', pairs, few), F = (id, x, y) => PAGE.HOVER[id](x, y), w0 = 900, h0 = 420; els.vC.value = 'leg'; els.vN.value = els.seqN.value = '3000'; PAGE.drawViews();
  { const views = {
      oeis: ['v1', (x, y, L) => { let top = 0; for (let n = 1; n <= few; n++) top = Math.max(top, A[n]); near(L.top, top * 1.04, 1e-6, 'height of the plot'); return null; }], share: ['v2'], spiral: ['v4'], next: ['ret'] };
    let far = 0; const hw = 1.72;
    for (const id in views) { const L = W.place(id, terms, { hw }); if (views[id][1]) views[id][1](0, 0, L); eq(L.xy.length, 2 * few);
      const left = id === 'oeis' ? 62 : 44, r = w0 - 18, b = h0 - 42, t = 14, R = h0 / 2 - 22, unit = id === 'spiral' ? R : (r - left) / 2;
      for (let n = 1; n <= (id === 'next' ? few - 1 : few); n++) { const x = L.xy[2 * n - 2], y = L.xy[2 * n - 1], px = id === 'spiral' ? w0 / 2 + R * x : id === 'next' ? left + (x + 1) / 2 * (r - left) : left + (x + hw) / (2 * hw) / 1.01 * (r - left), py = id === 'spiral' ? h0 / 2 - R * y : b - (y + 1) / 2 * (b - t), h = F(views[id][0], px, py);
        if (!h) assert.fail(`${id}: no term ${n} in the chart`); far = Math.max(far, Math.hypot(h.x - px, h.y - py) / unit); if (!h.html.includes(`<span>n</span> ${big(n)}`)) assert.fail(`${id}: another term at the place of ${n}`); } checks++; }
    ok(far < 2e-6, `largest distance between a lamp and its mark in the chart: ${far}`); console.log(`lamps against the charts: ${big(few)} terms in four views, largest distance ${far.toExponential(1)} of the radius`); }
  // the wall against the mosaic, with the same number in a row; the columns of even n
  { eq(W.pageRow(few), 56); const L = W.place('wall', terms, { hw: 1.72, row: 56 }), cw = (w0 - 8) / 56, ch = (h0 - 8) / 56; eq(L.side, 56); eq(L.rows, 54);
    for (let n = 1; n <= few; n++) { const col = L.xy[2 * n - 2] / L.cell + 27.5, row = 26.5 - L.xy[2 * n - 1] / L.cell, h = F('v3', 4 + (col + .5) * cw, 4 + (row + .5) * ch); if (!h || !h.html.includes(`<span>n</span> ${big(n)}`) || Math.abs(col - Math.round(col)) > 1e-3 || Math.abs(row - Math.round(row)) > 1e-3) assert.fail(`wall: lamp ${n}`);
      if ((Math.round(col) % 2 === 1) !== (n % 2 === 0)) assert.fail('even n in every second column'); if (Math.round(col) % 2 === 1 && terms.leg[n] !== 1) assert.fail('a hole in a column of squares'); } checks++;
    for (const N2 of [50, 300, 3000, 30000, 200000]) for (const ratio of [.86, 1, 1.72]) eq(W.autoRow(N2, ratio) % 2, 0, 'the row that fits is even');
    const odd = W.place('wall', terms, { hw: 1.72, row: 51 }); for (let n = 1; n <= few; n++) { const col = Math.round(odd.xy[2 * n - 2] / odd.cell + 25), row = Math.round((odd.rows - 1) / 2 - odd.xy[2 * n - 1] / odd.cell); if ((col + row) % 2 !== (n - 1) % 2) assert.fail('chessboard'); } checks++; }
  // the ten piles against the page's own bins
  { const T = S.makeStats(); for (let n = 1; n <= few; n++) T.add(n, C.a[n], P[n + 1], C.leg[n], 1); const sum = new Array(10).fill(0); for (const D of T.dec) if (D) D.bins.forEach((v, k) => { sum[k] += v; }); const L = W.place('piles', terms, { hw: 1.72 }); same(L.count, sum, 'lamps in each pile'); eq(sum.reduce((x, y) => x + y), few);
    const seen = new Set(); for (let n = 1; n <= few; n++) { const x = L.xy[2 * n - 2], b = Math.floor((x + 1.72) / .344); eq(b, Math.floor(10 * A[n] / P[n + 1])); seen.add(x.toFixed(5) + ',' + L.xy[2 * n - 1].toFixed(5)); } eq(seen.size, few, 'no two lamps in one place'); }
  // one power, step by step
  for (let n = 2; n <= 500; n++) { const w = W.power(n, pairs), q = P[n + 1], g = q - P[n]; let x = 1n; eq(w.walk.length, n + 1);
    for (let k = 0; k <= n; k++) { if (BigInt(w.walk[k]) !== x) assert.fail(`power ${k} at n = ${n}`); if (k % 2 === 0 && w.S.leg[w.walk[k]] !== 1) assert.fail('an even power that is no square'); if (w.base === -1 && k % 2 && w.S.leg[w.walk[k]] !== -1) assert.fail('an odd power of a non-square'); x = x * BigInt(q - g) % BigInt(q); }
    if (w.walk[n] !== A[n] || w.g !== g) assert.fail(`a(${n})`); }
  checks++;
  // the ringed terms are the page's lists
  same(W.special('one', M), ones.filter(n => n <= M)); same(W.special('minus', M), minus.filter(n => n <= M)); same(W.special('equal', M), equal.filter(n => n <= M)); same(W.special('div', M), divides.filter(n => n <= M)); eq(W.special('both', M).length, ones.filter(n => n <= M).length + minus.filter(n => n <= M).length);
}
console.log(`all ${checks} checks passed`);
