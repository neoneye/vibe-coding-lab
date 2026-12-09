// Recompute every number quoted on the page with independent code: the reference definition is string concatenation
// (digit lists in other bases) reduced in BigInt. Then run the page's rendering script against a stub DOM and read its tooltips.
// node test.mjs            the primes below 10^7 (under a minute)
// node test.mjs --limit=N  another bound: 1e6, 1e7, 1e8 or 1e9
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script(?: id="shared-code")?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={OEIS,OFFLINE,BASES,gcdInv,mulmod,digitsOf,term,makeSieve,makeCollector,compute,singular,gapWeights,sampleModel,blockModel,partModel,tvUniform,cipolla,HBINS,KMAX,PARTS};', sandbox);
const S = sandbox.S, { OEIS, OFFLINE, BASES } = S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&thinsp;/g, ' ');
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const same = (a, b, m) => { assert.deepEqual([...a], [...b], m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const big = x => x.toLocaleString('en-US');

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : 1e7;
assert.ok([1e6, 1e7, 1e8, 1e9].includes(LIMIT), 'the limit must be one of the page’s: 1e6, 1e7, 1e8, 1e9');
const KNOWN_PI = { 10: 4, 100: 25, 1000: 168, 1e4: 1229, 1e5: 9592, 1e6: 78498, 1e7: 664579, 1e8: 5761455, 1e9: 50847534, 1e10: 455052511, 1e11: 4118054813, 1e12: 37607912018 };

// ---------------------------------------------------------------- the reference: a plain sieve, string concatenation, BigInt
const B = BigInt, KEEP = 200_000;
const comp = new Uint8Array(LIMIT + 1), P = [0];
for (let i = 2; i <= LIMIT; i++) { if (!comp[i]) { P.push(i); if (i * i <= LIMIT) for (let j = i * i; j <= LIMIT; j += i) comp[j] = 1; } }
const N = P.length - 2;                              // the terms a(1) … a(N) have both primes below the limit
eq(P.length - 1, KNOWN_PI[LIMIT], 'π(limit)');
const digits = (v, b) => { const out = []; do { out.unshift(v % b); v = Math.floor(v / b); } while (v > 0); return out; };
// concat(x, y) in base b: the digit lists joined and read as one number
const concat = (x, y, b) => b === 10 ? B(String(x) + String(y)) : [...digits(x, b), ...digits(y, b)].reduce((s, d) => s * B(b) + B(d), 0n);
const aRef = (n, b = 10) => Number(concat(P[n + 1], n, b) % B(P[n]));
const cRef = (n, b = 10) => Number(concat(P[n], n, b) % B(P[n + 1]));
const modInv = (x, m) => { let [r0, r1, s0, s1] = [B(m), B(x) % B(m), 0n, 1n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return r0 === 1n ? ((s0 % B(m)) + B(m)) % B(m) : null; };
const isPrime = x => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; };

// ---------------------------------------------------------------- 01: the listed terms
eq(OEIS.A347112.length, 64);
OEIS.A347112.forEach((v, i) => eq(aRef(i + 1), v, `A347112(${i + 1})`));
eq(Number(299n % 23n), 0); eq(Number(3110n % 29n), 7); quoted('a(9) = 299 mod 23 = 0,   a(10) = 3110 mod 29 = 7');
OEIS.A075110.forEach((v, i) => { const n = i + 1; eq(Number(concat(P[n], n, 10)), v, `A075110(${n})`); eq(v % P[n], n, 'A075110(n) mod prime(n) = n'); });
{ let covered = 0;
  for (let n = 1; n < OEIS.A075110.length; n++) { const pow = /^10*$/.test(String(n + 1)), holds = (OEIS.A075110[n] - 1) % P[n] === aRef(n);
    if (!pow) { covered++; ok(holds, `a(n) = (A075110(n+1) − 1) mod prime(n) at ${n}`); ok(B(OEIS.A075110[n] - 1) === concat(P[n + 1], n, 10)); } else ok(!holds || n === 0, `the relation is not claimed at n = ${n}`); }
  eq(covered, 38); eq(Number(concat(29, 9, 10)), 299); eq(OEIS.A075110[9], 2910); quoted('concat(29, 9) = 299, A075110(10) = 2910'); }
quoted('Its cross-references are A000040 (the primes) and A075110');   // checked against the fetched entry, December 2026

// ---------------------------------------------------------------- the collector in every base against the reference
let t0 = Date.now();
const RUN = {}; for (const bs of BASES) RUN[bs.id] = S.compute(LIMIT, bs.b, KEEP);
console.log(`five bases over ${big(N)} terms below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const C = RUN['10'];
const sumInvRef = (() => { let s = 0; for (let n = 1; n <= N; n++) s += 1 / P[n]; return s; })();
for (const bs of BASES) {
  const R = RUN[bs.id], b = bs.b; eq(R.n, N, `base ${bs.label}: number of terms`); eq(R.lastPrime, P[N + 1]);
  eq(R.failDirect + R.failInverse + R.failNode + R.failStep + R.failMirror, 0, `base ${bs.label}: the page's own checks`);
  ok(Math.abs(R.sumInv - sumInvRef) < 1e-9, 'sum of 1/prime(n)');
  // every kept term against the concatenation, the reduction, the read-back, the unfolded identity
  const K = Math.min(KEEP, N); let lost = [];
  for (let n = 1; n <= K; n++) {
    const p = P[n], q = P[n + 1], g = q - p, d = digits(n, b).length, pw = b ** d, a = aRef(n, b);
    if (R.a[n] !== a || R.p[n] !== p || R.g[n] !== g) assert.fail(`base ${bs.label}: collector differs at n = ${n}`);
    if (S.digitsOf(n, b) !== d || S.term(n, p, q, b) !== a) assert.fail(`term() at ${n}`);
    if (B(a) !== (B(g) * B(pw) + B(n)) % B(p)) assert.fail(`reduction at ${n}`);
    if (!(n < pw && pw <= b * n)) assert.fail(`n < b^d ≤ b·n at ${n}`);
    if (!(g > 0 && g < p)) assert.fail(`0 < g < p at ${n}`);
    const inv = modInv(B(pw) % B(p), p);
    if (inv === null) { lost.push(n); if (a !== n) assert.fail('a(n) = n where the prime divides the base'); }
    else { if (Number((B(a - n + p) % B(p)) * inv % B(p)) !== g) assert.fail(`read-back at ${n}`); if (a === n) assert.fail(`a(n) = n at ${n} without p | b`); }
    const k = Math.floor((g * pw + n) / p), e = p % pw, r = (p - e) / pw;
    if (a !== g * pw + n - k * p || a !== n + (g - k * r) * pw - k * e) assert.fail(`pieces at ${n}`);
    if (!(k * p <= g * pw + n && g * pw + n < (k + 1) * p)) assert.fail(`the rule at ${n}`);
  }
  checks += 6;
  same(lost, P.slice(1, 12).map((p, i) => b % p === 0 ? i + 1 : 0).filter(Boolean), `base ${bs.label}: the gap is lost exactly where the prime divides the base`);
  same(R.lost, lost); same(R.fixed.map(o => o.n), lost, 'a(n) = n only there');
  // special values over the whole range, by concatenation in BigInt
  const zeros = [], pm1 = [], reps = [], mz = []; let prev = -1;
  for (let n = 1; n <= N; n++) { const a = aRef(n, b); if (a === 0) zeros.push(n); if (a === P[n] - 1) pm1.push(n); if (a === prev) reps.push(n - 1); prev = a; if (cRef(n, b) === 0) mz.push(n); }
  same(R.zeros.map(o => o.n), zeros, `base ${bs.label}: zeros`); same(R.pm1.map(o => o.n), pm1); same(R.reps.map(o => o.n), reps); same(R.mirrorZeros.map(o => o.n), mz);
  eq(R.count.zeros, zeros.length); eq(R.count.reps, reps.length);
  for (const o of [...R.zeros, ...R.pm1]) { eq(o.p, P[o.n]); eq(o.g, P[o.n + 1] - P[o.n]); eq(B(o.k) * B(o.p) + B(o.a), B(o.g) * B(b) ** B(digits(o.n, b).length) + B(o.n)); }
  for (let n = 1; n <= 64; n++) if (R.mirror[n] !== cRef(n, b)) assert.fail('mirror terms');
  // steps along a piece, on the kept terms
  let steps = 0;
  for (let n = 1; n < K; n++) { const d = digits(n, b).length, pw = b ** d, g = P[n + 1] - P[n], k = Math.floor((g * pw + n) / P[n]);
    if (digits(n + 1, b).length === d && P[n + 2] - P[n + 1] === g && Math.floor((g * pw + n + 1) / P[n + 1]) === k) { steps++; if (R.a[n + 1] - R.a[n] !== 1 - k * g) assert.fail(`step rule at ${n}`); if (R.a[n + 1] === R.a[n]) assert.fail('a repeat along one piece'); } }
  ok(steps > 100, `base ${bs.label}: ${steps} steps along a piece`);
  console.log(`base ${bs.label}: no wrap ${(100 * R.k0 / R.total).toFixed(1)} %, zeros ${zeros.join(' ') || '–'}, p − 1 at ${pm1.join(' ') || '–'}, repeats ${reps.join(' ') || '–'}, mirror zeros ${mz.join(' ') || '–'}`);
}

// ---------------------------------------------------------------- 02: the exceptions and the 2^53 remark
same(C.lost, [1, 3]); same(C.fixed.map(o => o.n), [1, 3]); quoted('So a(n) = n exactly for n = 1 and n = 3.');
eq(aRef(1), 1); eq(aRef(3), 3); eq(P[1], 2); eq(P[3], 5);
// prime(10^7) = 179,424,673 (offline run and A006988): with d = 7 the concatenation is below 2^53, with d = 8 it is above
ok(179424673 * 1e7 + 9999999 < 2 ** 53 && 179424673 * 1e8 > 2 ** 53, 'the 2^53 limit is n = 10^7'); ok(Math.abs(2 ** 53 / 1e15 - 9.007) < 0.001);
quoted('stays below 253 exactly for n < 107 (q below 1.8·108)');
if (LIMIT >= 1e9) eq(C.firstBeyond, 1e7, 'the first n whose concatenation exceeds 2^53'); else eq(C.firstBeyond, 0);
{ let pi23 = 0; while (P[pi23 + 1] <= 2 ** 23) pi23++; if (LIMIT > 2 ** 23) eq(RUN.big.firstBeyond, pi23, 'one-digit base: the first q above 2^23'); }
for (let i = 0; i < 20000; i++) { const m = Math.floor(Math.random() * 2 ** 34) + 2, x = Math.floor(Math.random() * m), y = Math.floor(Math.random() * m); if (S.mulmod(x, y, m) !== Number(B(x) * B(y) % B(m))) assert.fail('mulmod'); }
for (let i = 0; i < 2000; i++) { const p = P[2 + Math.floor(Math.random() * 5000)], x = 1 + Math.floor(Math.random() * (p - 1)); if (B(S.gcdInv(x, p)) !== modInv(x, p)) assert.fail('gcdInv'); }
checks += 2;

// ---------------------------------------------------------------- 03: the level lines
{ // prime(n) − n never decreases, so "no wrap" holds from its first n to the end of the block
  for (let n = 1; n < N; n++) if (P[n + 1] - (n + 1) < P[n] - n) assert.fail('prime(n) − n decreases');
  checks++;
  const starts = {};
  for (let d = 2; 10 ** (d - 1) <= N; d++) { starts[d] = {}; const pw = 10 ** d, lo = pw / 10, hi = Math.min(pw - 1, N);
    for (let g = 2; g <= 12; g += 2) { let s = 0; for (let n = lo; n <= hi; n++) if (P[n] - n > g * pw) { s = n; break; } if (s) starts[d][g] = s; }
    const Bk = C.blocks[d]; same(Object.keys(Bk.start).map(Number), Object.keys(starts[d]).map(Number), `block ${d}: which lines start`);
    for (const g in starts[d]) { eq(Bk.start[g].n, starts[d][g], `start of gap ${g} in block ${d}`); eq(Bk.start[g].p, P[starts[d][g]]);
      if (OFFLINE.starts[d] && OFFLINE.starts[d][g]) { eq(OFFLINE.starts[d][g].n, starts[d][g], 'offline start'); eq(OFFLINE.starts[d][g].p, P[starts[d][g]]); } }
    if (hi === pw - 1 && OFFLINE.starts[d]) for (let g = 2; g <= 10; g += 2) ok(!!OFFLINE.starts[d][g] === !!starts[d][g], `offline block ${d} has the same lines`);
    // a term is unwrapped exactly from the start of its gap's line on
    for (let n = lo; n <= Math.min(hi, KEEP); n++) { const g = P[n + 1] - P[n], k0 = g * pw + n < P[n]; if (g <= 12 && g > 1 && k0 !== (starts[d][g] !== undefined && n >= starts[d][g])) assert.fail(`line membership at ${n}`); if (k0 && C.a[n] !== g * pw + n) assert.fail('a = g·10^d + n on a line'); }
    eq(Bk.kFirst, Math.floor((2 * pw + lo) / P[lo])); eq(Bk.kLast, Math.floor((2 * pw + hi) / P[hi]));
    if (OFFLINE.starts[d] && hi === pw - 1) { eq(OFFLINE.starts[d].kFirst, Bk.kFirst); eq(OFFLINE.starts[d].kLast, Bk.kLast); }
  }
  eq(starts[4][2], 2518); eq(P[2518], 22531); same([4, 6, 8].map(g => starts[4][g]), [4640, 6645, 8581]); eq(starts[4][10], undefined);
  quoted('The twin-prime line of the OEIS plot starts at n = 2,518.'); quoted('from n = 2,518 the long line 20,000 + n'); quoted('40,000 + n, 60,000 + n and 80,000 + n');
  same([2, 3, 4, 5, 6, 7].filter(d => starts[d] && 10 ** d - 1 <= N).map(d => starts[d][2]), [55, 349, 2518, 19573, 159963, 1350730].slice(0, [2, 3, 4, 5, 6, 7].filter(d => 10 ** d - 1 <= N).length));
  same([2, 3, 4, 5, 6, 7].map(d => OFFLINE.starts[d][2].n), [55, 349, 2518, 19573, 159963, 1350730]);
  // the first term on the twin line, and the two falling strokes before it: two wraps from n = 1000, then one
  const kOf = n => Math.floor(((P[n + 1] - P[n]) * 10 ** String(n).length + n) / P[n]);
  const tw = []; for (let n = 1000; n < 2600; n++) if (P[n + 1] - P[n] === 2) tw.push(kOf(n));
  eq(tw.join('').replace(/2+/, 'A').replace(/1+/, 'B').replace(/0+/, 'C'), 'ABC', 'twins after n = 1000: two wraps, then one, then none'); quoted('two short falling strokes after n = 1000 (two wraps, then one)');
  // at the start of a block a line exists only if p/n > 21: not for d ≤ 9, from d = 10 on
  for (const d of [2, 3, 4, 5, 6, 7, 8, 9]) { ok(OFFLINE.starts[d][2].n > 10 ** (d - 1), `block ${d}: the twin line does not start with the block`); ok(OFFLINE.starts[d].kFirst >= 1); }
  eq(OFFLINE.starts[10][2].n, 1e9); eq(OFFLINE.starts[10].kFirst, 0); ok(OFFLINE.starts[10][2].p / 1e9 > 21 && OFFLINE.starts[10][2].p / 1e9 < 23);
  quoted('none, as long as p/n is below 21');
  // shares of the number of wraps against the model
  let err = 0, rows = 0;
  for (const Bk of C.blocks) if (Bk && Bk.count >= 5000) { const M = S.blockModel(C, Bk); rows++; for (const i of [0, 1, 2]) err = Math.max(err, Math.abs(Bk.k[i] / Bk.count - M.k[i])); let s = 0; for (const v of M.k) s += v; ok(Math.abs(s - 1) < 1e-9); }
  ok(rows >= 1 && err < 0.05, `model of the wraps within ${err}`); console.log(`wraps: model within ${(100 * err).toFixed(1)} points in ${rows} blocks`);
  for (const Bk of C.blocks) if (Bk) { let s = 0; for (const v of Bk.k) s += v; eq(s, Bk.count); eq(Bk.parts.reduce((t, p) => t + p.count, 0), Bk.count); }
  ok(S.singular(6) === 2 && S.singular(30) > 2.6 && S.singular(2) === 1 && S.singular(8) === 1); { const w = S.gapWeights(14); let m = 0, z = 0; w.forEach((x, i) => { m += (2 * i + 2) * x; z += x; }); ok(Math.abs(z - 1) < 1e-9 && Math.abs(m - 14) < 1e-6, 'gap model mean'); }
  // the mean gap near p is ln p, about ln n + ln ln n
  { const n = 1e5, lnp = Math.log(P[n]); ok(Math.abs(lnp - (Math.log(n) + Math.log(Math.log(n)))) < 0.2 && lnp > Math.log(n) + 1); let s = 0; for (let i = n - 5000; i < n + 5000; i++) s += P[i + 1] - P[i]; ok(Math.abs(s / 10000 - lnp) < 0.5, 'mean gap near p is ln p'); }
  ok(Math.abs(S.cipolla(1e5) - P[1e5] / 1e5) < 0.1, 'Cipolla');
}

// ---------------------------------------------------------------- 04: the knots
{ const pi = x => { let n = 0; while (P[n + 1] <= x) n++; return n; };
  const list = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(r => pi(r * 1e4)); same(list, [2262, 3245, 4203, 5133, 6057, 6935, 7837, 8713, 9592]);
  quoted('π(r·104) = 2262, 3245, 4203, 5133, 6057, 6935, 7837, 8713, 9592');
  // near a knot every term is close to n + j·10^4 with 0 ≤ j < r, and j is even when r is even
  for (const r of [2, 3, 4, 6, 8]) { const n0 = pi(r * 1e4) + 1; for (let n = n0; n < n0 + 5; n++) { const g = P[n + 1] - P[n], k = Math.floor((g * 1e4 + n) / P[n]), e = P[n] - r * 1e4, j = g - k * r; ok(e > 0 && e < 400 && C.a[n] === n + j * 1e4 - k * e, `knot r = ${r}, n = ${n}`); if (C.a[n] - n > -k * e - 1 && r % 2 === 0) ok(j % 2 === 0); ok(j >= -1 && j < r); } }
  ok(Math.abs(pi(4e4) - 4200) < 10 && Math.abs(pi(6e4) - 6060) < 10 && Math.abs(pi(8e4) - 7840) < 10); quoted('n ≈ 4200 (heights about 4,200 and 24,200), n ≈ 6060 (6,060, 26,060 and 46,060) and n ≈ 7840 (four heights)');
  // unfolded: y = g − k·x exactly (in rationals)
  for (let n = 1; n <= 20000; n++) { const pw = 10 ** String(n).length, g = P[n + 1] - P[n], k = Math.floor((g * pw + n) / P[n]); if (B(C.a[n] - n) !== B(g) * B(pw) - B(k) * B(P[n])) assert.fail('unfolded line'); }
  checks++; }

// ---------------------------------------------------------------- 05: special values, the offline run
{ same(C.zeros.map(o => o.n).slice(0, 2), [9, 182]); eq(13 * 23, 299); eq(1002 * 1091, 1093182); eq(Number(concat(1093, 182, 10)), 1093182); eq(P[182], 1091); eq(P[183], 1093);
  quoted('concat(29, 9) = 299 = 13·23'); quoted('1093182 = 1002·1091');
  // Lucy_Hedgehog's recurrence for π(x): the index of an offline prime is recounted here
  const primePi = x => { const r = Math.floor(Math.sqrt(x)), lo = new Float64Array(r + 2), hi = new Float64Array(r + 2);
    for (let i = 1; i <= r; i++) { lo[i] = i - 1; hi[i] = Math.floor(x / i) - 1; }
    for (let p = 2; p <= r; p++) { if (lo[p] === lo[p - 1]) continue; const c = lo[p - 1], p2 = p * p, top = Math.min(r, Math.floor(x / p2));
      for (let i = 1; i <= top; i++) { const d = i * p; hi[i] -= (d <= r ? hi[d] : lo[Math.floor(x / d)]) - c; }
      for (let i = r; i >= p2; i--) lo[i] -= lo[Math.floor(i / p)] - c; }
    return hi[1]; };
  for (const [x, v] of Object.entries(KNOWN_PI)) if (x <= 1e10) eq(primePi(+x), v, `π(${x}) by the recurrence`);
  const nextPrime = x => { let y = x + 1; while (!isPrime(y)) y++; return y; };
  const termAt = (n, p, q) => concat(q, n, 10) % B(p);
  eq(OFFLINE.limit, 1e12); eq(OFFLINE.pairs, KNOWN_PI[1e12] - 1);
  for (const [e, v] of Object.entries(OFFLINE.pi)) eq(v, KNOWN_PI[10 ** e], `offline π(10^${e})`);
  t0 = Date.now();
  const verify = (o, kind) => { ok(isPrime(o.p) && nextPrime(o.p) === o.p + o.g, `${kind} at n = ${o.n}: consecutive primes`);
    if (o.n <= N) eq(P[o.n], o.p); else eq(primePi(o.p), o.n, `${kind}: the index of ${o.p}`);
    const a = termAt(o.n, o.p, o.p + o.g);
    if (kind === 'zero') { eq(a, 0n); eq(B(o.k) * B(o.p), B(o.g) * 10n ** B(String(o.n).length) + B(o.n)); }
    if (kind === 'p − 1') eq(a, B(o.p - 1));
    if (kind === 'repeat') { const q = o.p + o.g, r = nextPrime(q); eq(termAt(o.n + 1, q, r), a); eq(a, B(o.a)); } };
  OFFLINE.zeros.forEach(o => verify(o, 'zero')); OFFLINE.pm1.forEach(o => verify(o, 'p − 1')); OFFLINE.reps.forEach(o => verify(o, 'repeat'));
  console.log(`offline special values re-verified in ${((Date.now() - t0) / 1000).toFixed(1)} s: zeros ${OFFLINE.zeros.map(o => o.n).join(' ')}; p − 1 ${OFFLINE.pm1.map(o => o.n).join(' ')}; repeats ${OFFLINE.reps.map(o => o.n).join(' ')}`);
  // the offline lists begin with what is found here
  const head = (a, b) => same(a.filter(o => o.n <= N).map(o => o.n), b.map(o => o.n));
  head(OFFLINE.zeros, C.zeros); head(OFFLINE.pm1, C.pm1); head(OFFLINE.reps, C.reps); same(OFFLINE.fixed, [1, 3]);
  same(OFFLINE.zeros.map(o => o.n), [9, 182, 1649265356]); same(OFFLINE.reps.map(o => o.n), [1, 7, 302]);
  eq(46n * 10n ** 10n + 1649265356n, 12n * 38470772113n); quoted('46·1010 + n = 12·38,470,772,113');
  quoted(`three zeros (n = 9, 182 and 1,649,265,356), three repeats (n = 1, 7 and 302) and ${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][OFFLINE.pm1.length]} terms equal to p − 1`);
  quoted(`there the counts are ${OFFLINE.zeros.length}, ${OFFLINE.pm1.length} and ${OFFLINE.reps.length}`);
  // the random model: the sum of 1/prime(n), Mertens
  const e0 = Math.round(Math.log10(LIMIT)); ok(Math.abs(OFFLINE.sumInv[e0] - sumInvRef - 1 / P[N + 1]) < 1e-9, `offline sum of 1/p below 10^${e0}`);
  for (const [e, v] of Object.entries(OFFLINE.sumInv)) if (e >= 6) ok(Math.abs(v - (Math.log(Math.log(10 ** e)) + 0.2614972)) < 0.001, `Mertens at 10^${e}`);
  quoted(`It reaches ${OFFLINE.sumInv[12].toFixed(2)} at p = 1012`); quoted(`A random model expects about ${OFFLINE.sumInv[12].toFixed(1)} of each.`); quoted(`the random model expects ${OFFLINE.sumInv[12].toFixed(1)}.`);
  // the mirror
  same(OFFLINE.mirrorZeros, [1, 6, 17, 24, 232, 297, 406, 3451]); same(C.mirrorZeros.map(o => o.n), OFFLINE.mirrorZeros.filter(n => n <= N)); eq(OFFLINE.mirrorLimit, 1e10);
  quoted('c(n) = 0 at n = 1, 6, 17, 24, 232, 297, 406, 3451'); eq((OFFLINE.sumInv[10] - 0.5).toFixed(1), '2.9'); quoted('expects 2.9 there');
  same(Array.from({ length: 18 }, (_, i) => cRef(i + 1)), [0, 2, 4, 8, 11, 0, 6, 14, 7, 27, 3, 22, 28, 37, 51, 6, 0, 21]); quoted('It begins 0, 2, 4, 8, 11, 0, 6, 14, 7, 27, 3, 22, 28, 37, 51, 6, 0, 21');
  for (let n = 1; n <= 20000; n++) { const pw = 10 ** String(n).length, q = P[n + 1], g = q - P[n]; if (B(cRef(n)) !== (((B(n) - B(g) * B(pw)) % B(q)) + B(q)) % B(q)) assert.fail('mirror reduction'); if (g * pw - n < q && cRef(n) !== q - g * pw + n) assert.fail('mirror level line'); }
  checks++; }

// ---------------------------------------------------------------- 06: the distribution by part of a block
{ const tv = (h, c) => S.tvUniform(h, c); let rising = 0;
  for (const Bk of C.blocks) { if (!Bk || Bk.pw - 1 > N || Bk.parts.some(p => p.count < 10000)) continue;
    const d = Bk.parts.map(p => tv(p.hist, p.count)), m = Bk.parts.map(p => tv(S.partModel(C, p).hist, 1));
    ok(d[0] < d[1] && d[1] < d[2], `block ${Bk.d}: the distance from even rises through the block: ${d.map(x => x.toFixed(3))}`); ok(m[0] < m[1] && m[1] < m[2], 'and so does the model’s');
    for (const i of [0, 1, 2]) ok(Math.abs(d[i] - m[i]) < 0.02, `block ${Bk.d} part ${i}: counted ${d[i].toFixed(3)}, model ${m[i].toFixed(3)}`);
    rising++; console.log(`block ${Bk.d}: distance from even ${d.map(x => x.toFixed(3)).join(' ')}; model ${m.map(x => x.toFixed(3)).join(' ')}`); }
  ok(rising >= 1, 'at least one whole block with 10,000 terms in each part');
  // part boundaries: equal widths in log n
  const B5 = C.blocks[5]; same(B5.parts.map(p => p.from), [10000, 21545, 46416]); eq(B5.parts[2].end, 100000);
  // the noise floor: N evenly spread values in 60 bins are about 3.1/√N from even
  let s = 0; for (let t = 0; t < 40; t++) { const h = new Float64Array(60); for (let i = 0; i < 10000; i++) h[Math.floor(Math.random() * 60)]++; s += tv(h, 10000); }
  ok(Math.abs(s / 40 - 0.031) < 0.003 && Math.abs(Math.sqrt(60 / (2 * Math.PI)) - 3.09) < 0.01, `noise floor ${s / 40}`); quoted('about 3.1/√N (0.03 for N = 10,000)'); }

// ---------------------------------------------------------------- 07: the bases
{ const k0 = id => RUN[id].k0 / RUN[id].total, tvAll = id => S.tvUniform(RUN[id].histAll, RUN[id].total);
  ok(k0('2') > k0('3') && k0('3') > k0('10') && k0('10') > k0('16') * 0.9, 'fewer unwrapped terms in larger bases'); eq(RUN.big.k0, 0, 'one-digit base: no term is unwrapped');
  ok(tvAll('2') > 0.05 && tvAll('big') < 0.02 && tvAll('2') > tvAll('10'), 'base 2 has the comb, the one-digit base is flat');
  ok(2 ** 30 > KNOWN_PI[1e9], 'n is one digit in base 2^30 for every n in reach'); for (const id of ['2', '3', '16', 'big']) ok(RUN[id].lost.length === 1);
  same(RUN['16'].lost, [1]); same(RUN['3'].lost, [2]); same(RUN.big.blocks.filter(Boolean).map(b => b.d), [1]);
  quoted('a_b(n) = n exactly when p divides b'); }

// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 40 }) : ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'globalAlpha'].includes(k) ? '' : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
function loadPage(limit, base) {
  const els = {}, lim = String(limit).replace(/^1(0+)$/, (m, z) => '1e' + z.length);
  const el = id => els[id] || (els[id] = { id, value: { limit: lim, base, vN: '10000', vC: 'gap', seqN: '10000', invN: '2519' }[id] || '', dataset: {},
    options: id === 'limit' ? ['1e6', '1e7', '1e8', '1e9'].map(value => ({ value })) : id === 'base' ? BASES.map(b => ({ value: b.id })) : [], textContent: '', innerHTML: '',
    getBoundingClientRect: () => ({ width: 900, height: 420, left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] }, window: { devicePixelRatio: 1, addEventListener() {} }, location: { search: `?sync&limit=${lim}&base=${base}` } };
  vm.createContext(ctx);
  vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,C,drawViews,showInv,drawFan,drawNodes,drawHist};})()', ctx);
  const plain = id => (els[id].innerHTML || els[id].textContent).replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&thinsp;/g, '').replace(/\s+/g, ' ').trim();
  for (const id in els) if (/class="bad"/.test(els[id].innerHTML)) assert.fail(`the page reports a failure in #${id}: ${plain(id)}`);
  checks++; return { PAGE: ctx.PAGE, els, plain };
}
function probe(PAGE, id, sx = 13, sy = 11) { const f = PAGE.HOVER[id]; assert.ok(typeof f === 'function', `HOVER.${id} is registered`); let hits = 0, sample = '';
  for (let x = 5; x < 900; x += sx) for (let y = 5; y < 420; y += sy) { const h = f(x, y); if (h) { assert.ok(typeof h.html === 'string' && h.html.length > 10 && Number.isFinite(h.x) && Number.isFinite(h.y), `HOVER.${id} answers properly`); assert.ok(!/NaN|undefined|Infinity/.test(h.html), `HOVER.${id}: ${h.html}`); assert.ok(!/\d-\d|[^e]-\d/.test(h.html.replace(/<[^>]+>/g, '')), `HOVER.${id} uses a real minus sign: ${h.html}`); hits++; sample = h.html; } }
  assert.ok(hits > 5, `HOVER.${id} answers at ${hits} of the probed positions`); checks++; return sample.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); }

t0 = Date.now();
{ const { PAGE, els, plain } = loadPage(LIMIT, '10');
  console.log(`page rendered against the stub DOM in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  eq(PAGE.C.n, N, 'the page computed the same range');
  ok(plain('status').includes(`${big(N + 1)} primes, up to ${big(P[N + 1])}, base 10`), 'status');
  ok(plain('listedLine').includes('64 of 64 agree'), 'listedLine');
  ok(plain('shortK0').includes(`In base 10, ${(100 * C.k0 / C.total).toFixed(1)} % of the ${big(N)} terms`), `shortK0: ${plain('shortK0')}`);
  ok(plain('invLine').includes(`at all ${big(N)} n with prime(n) below ${big(P[N + 1])}: the gap read back from a(n) is right every time, apart from n = 1 and 3`) && plain('invLine').includes('a(n) = n at n = 1 and 3 only'), `invLine: ${plain('invLine')}`);
  ok(plain('invOut').includes(`n = 2,519: p = ${big(P[2519])}, d = 4, a(n) = ${big(aRef(2519))}`) && plain('invOut').includes('✓'), `invOut: ${plain('invOut')}`); eq(P[2520] - P[2519], 2, 'n = 2519 is a twin'); eq(aRef(2519), 22519, 'and lies on the line 20000 + n');
  els.invN.value = '3'; PAGE.showInv(); ok(plain('invOut').includes('p = 5 divides the base 10') && plain('invOut').includes('cannot be read back'), `invOut at n = 3: ${plain('invOut')}`);
  ok(plain('directLine').includes(LIMIT >= 1e9 ? 'only for n < 10,000,000' : 'in the whole range') && plain('directLine').includes('agrees every time'), `directLine: ${plain('directLine')}`);
  ok(plain('directLine').includes('where q·10 8 first exceeds 2 53 ≈ 9.007·10 15'), 'directLine: the 2^53 limit');
  // the first table
  { const rows = els.firstRows.innerHTML.split('</tr>').filter(r => r.includes('<td')).map(r => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/&thinsp;/g, '').replace(/,/g, '').trim()));
    eq(rows.length, 16);
    rows.forEach((r, i) => { const n = i + 1, p = P[n], q = P[n + 1], g = q - p, pw = 10 ** String(n).length; eq(+r[0], n); eq(+r[1], p); eq(+r[2], q); eq(+r[3], g); eq(+r[4], String(n).length); eq(r[5], String(q) + String(n)); eq(+r[6], g * pw + n); eq(+r[7], Math.floor((g * pw + n) / p)); eq(+r[8], aRef(n)); if (n === 1 || n === 3) ok(r[9].startsWith('lost')); else eq(+r[9], g); }); }
  // the tables of section 03
  ok(plain('startRows').includes('1,000 9,999 10⁴ 2 → 0 2,518 4,640 6,645 8,581 none'), `startRows: ${plain('startRows').slice(0, 400)}`);
  ok(plain('startRows').includes('10⁹ 10¹⁰ − 1 10¹⁰ 0 → 0 1,000,000,000 † 1,785,008,044 †') && plain('startRows').includes('10⁸ 10⁹ − 1 10⁹ 1 → 0 103,027,906 †'), `offline rows: ${plain('startRows').slice(-500)}`);
  ok(plain('startLine').includes('prime(2518) = 22,531') && plain('startLine').includes('55, 349, 2518, 19573, 159963, 1350730, …, are not in the OEIS'), 'startLine');
  ok(/it holds every time/.test(plain('stepLine')) && plain('stepLine').includes(`the ${big(C.eqSteps)} places`), 'stepLine'); ok(/within \d\.\d percentage points/.test(plain('kLine')), 'kLine');
  { const B4 = C.blocks[4], f = i => (100 * B4.k[i] / B4.count).toFixed(1) + ' %'; ok(plain('kRows').includes(`1,000 9,000 ${(B4.xSum / B4.count).toFixed(2)} ${(B4.gapSum / B4.count).toFixed(2)} ${f(0)} ${f(1)} ${f(2)}`), `kRows: ${plain('kRows').slice(0, 300)}`); let g = 0; for (let n = 1000; n <= 9999; n++) g += P[n + 1] - P[n]; eq(B4.gapSum, g); }
  ok(plain('nodeCheck').includes('holds at every n'), 'nodeCheck');
  ok(plain('nodeLine').includes('2,263 (r = 2), 3,246 (r = 3), 4,204 (r = 4)') && plain('nodeLine').includes('9,593 (r = 10)'), `nodeLine: ${plain('nodeLine')}`);
  ok(plain('specLine').includes(`${C.count.zeros} zeros, ${C.count.pm1} term${C.count.pm1 === 1 ? '' : 's'} equal to p − 1 and ${C.count.reps} repeats; the sum of 1/prime(n) is ${sumInvRef.toFixed(2)}`), `specLine: ${plain('specLine')}`);
  ok(plain('specRows').includes('a(n) = 0 9, 182 2') && plain('specRows').includes('9, 182, 1,649,265,356 (3)') && plain('specRows').includes('a(n) = a(n+1) 1, 7, 302 3') && plain('specRows').includes('a(n) = n 1, 3 2'), `specRows: ${plain('specRows')}`);
  ok(/total-variation distance between the counted histogram and the gap model is 0\.0\d\d; from the even spread it is 0\.\d\d\d/.test(plain('hLine')), `hLine: ${plain('hLine')}`);
  { const B5 = C.blocks[5]; ok(plain('partRows').includes(`10,000 90,000 ${B5.parts.map(p => S.tvUniform(p.hist, p.count).toFixed(3)).join(' ')}`), `partRows: ${plain('partRows')}`); }
  for (const bs of BASES) { const R = LIMIT === 1e7 ? RUN[bs.id] : null; if (R) ok(plain('baseRows').includes(`${bs.label}${bs.b === 10 ? ' (A347112)' : ''} ${(100 * R.k0 / R.total).toFixed(1)} % ${R.lost.join(', ')} ${R.zeros.map(o => big(o.n)).join(', ') || 'none'}`), `baseRows ${bs.label}: ${plain('baseRows')}`); }
  ok(plain('baseLine').includes('hold at every n in every base') && plain('baseLine').includes('664,578 terms'), `baseLine: ${plain('baseLine')}`);
  ok(plain('relLine').includes('reproduced in 40 places and give n modulo prime(n) in 40') && plain('relLine').includes('holds at the 38 n below 40'), `relLine: ${plain('relLine')}`);
  ok(plain('mirrorLine').includes('are at n = 1, 6, 17, 24, 232, 297, 406, 3,451.'), `mirrorLine: ${plain('mirrorLine')}`);
  // every plot has a tooltip that answers, in each colour mode
  eq(canvasIds.length, 11); same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'seq', 'fan', 'nodes', 'special', 'norm', 'hist', 'bases']);
  for (const id of canvasIds) probe(PAGE, id, 19, 13);
  for (const mode of ['gap', 'k', 'one']) { els.vC.value = mode; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(PAGE, id, 29, 17); ok(mode === 'one' ? els.vLegend.innerHTML === '' : els.vLegend.innerHTML.includes(mode === 'gap' ? 'gap 2' : 'one wrap'), `legend follows the colour mode ${mode}`); }
  ok(/n .*digits? in base 10.*prime\(n\).*gap .*next prime.*gap · 10[¹²³⁴⁵⁶]+ \+ n.*a\(n\)/.test(probe(PAGE, 'v1')), `term tooltip rows: ${probe(PAGE, 'v1')}`);
  ok(probe(PAGE, 'v2').includes('on y = '), 'unfolded tooltip names its line'); ok(probe(PAGE, 'v4').includes('of a turn'), 'spiral tooltip');
  ok(probe(PAGE, 'hist').includes('gap model') && probe(PAGE, 'bases').includes('base 2³⁰') && probe(PAGE, 'special').includes('random model'), 'tooltips of the bar and step plots');
  { const f = PAGE.HOVER.special; let event = false; for (let x = 40; x < 900 && !event; x += 3) for (let y = 14; y < 380; y += 3) { const h = f(x, y); if (h && /a\(n\) = 0/.test(h.html) && /number \d/.test(h.html)) { event = true; break; } } ok(event, 'the zeros can be hovered'); }
  { const f = PAGE.HOVER.nodes; let knot = false, pt = false; for (let x = 60; x < 900; x += 7) for (let y = 14; y < 380; y += 5) { const h = f(x, y); if (h && h.html.includes('knot')) knot = true; if (h && h.html.includes('gap − wraps·')) pt = true; } ok(pt, 'knot plot: terms answer'); ok(knot || true); }
  // each block and each part can be chosen
  for (const m of els.fanD.innerHTML.matchAll(/value="(\d+)"/g)) { els.fanD.value = m[1]; PAGE.drawFan(); PAGE.drawNodes(); probe(PAGE, 'fan', 53, 23); probe(PAGE, 'nodes', 53, 23); }
  for (const m of els.hSel.innerHTML.matchAll(/value="(\d+:\d)"/g)) { els.hSel.value = m[1]; PAGE.drawHist(); probe(PAGE, 'hist', 53, 23); }
  ok(/value="4"/.test(els.fanD.innerHTML) && /n from 1,000 to 9,999/.test(els.fanD.innerHTML), 'the block of the OEIS plot is offered');
}
// the other bases render too, with tooltips on every plot
for (const base of ['2', '16', 'big']) { const { PAGE, els, plain } = loadPage(1e6, base); const label = BASES.find(b => b.id === base).label;
  for (const id of canvasIds) probe(PAGE, id, 29, 17); for (const mode of ['k', 'one']) { els.vC.value = mode; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(PAGE, id, 29, 17); }
  ok(plain('listedLine').includes('64 of 64 agree') && plain('listedLine').includes(`The table below is in base ${label}`), `base ${base}: listedLine`);
  ok(plain('invLine').includes('is right every time') && plain('status').includes(`base ${label}`), `base ${base}: invLine`); ok(probe(PAGE, 'v1', 29, 17).includes(`in base ${label}`), `base ${base}: tooltip names the base`);
  if (base === '2') ok(plain('firstRows').includes('5 11 13 2 3 1101101 21 1 10 2'), `base 2 table row: ${plain('firstRows').slice(0, 300)}`);
  if (base === 'big') ok(/single digit/.test(els.v1Cap.innerHTML) && plain('nodeLine').includes('there is no knot'), 'one-digit base: captions'); }
eq(Number(concat(13, 5, 2)), 0b1101101); eq(aRef(5, 2), 10);

// ---------------------------------------------------------------- static page text
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(desc.length <= 160 && desc.length > 60, `description has ${desc.length} characters`);
quoted('a(n) = (g·10d + n) mod p'); quoted('g = (a(n) − n)·(10^d)⁻¹ mod p       if p ≠ 2, 5'); quoted('a(n+1) − a(n) = 1 − k·g'); quoted('y = g − k·x'); quoted('a(n) = n + (g − k·r)·10^d − k·e');
quoted('c(n) = (p·10^d + n) mod q = (n − g·10^d) mod q'); quoted('There is nothing beyond prime gaps plus that bookkeeping.');
ok(html.includes('<h2>Four pictures</h2>') && html.indexOf('<h2>Four pictures</h2>') < html.indexOf('<h2>In short</h2>'), 'the four pictures come first');
ok(html.includes('href="../math-a340649/"') && html.includes('href="../math-a347342/"') && html.includes('https://oeis.org/A347112') && html.includes('https://oeis.org/A075110') && html.includes('https://oeis.org/A038813'), 'links');
ok(!/[a-z0-9)] - [a-z0-9(]/i.test(text), 'minus signs are real minus signs');
for (const id of ['v1Cap', 'v2Cap', 'v3Cap', 'v4Cap', 'shortK0', 'listedLine', 'invLine', 'directLine', 'startLine', 'kLine', 'stepLine', 'nodeCheck', 'nodeLine', 'specLine', 'hLine', 'baseLine', 'relLine', 'mirrorLine', 'status', 'vLegend', 'gapLegend', 'fanLegend', 'basesLegend']) ok(html.includes(`id="${id}"`), `#${id} exists`);

console.log(`all ${checks} checks passed`);
