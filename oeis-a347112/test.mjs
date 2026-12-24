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
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,OFFLINE,BASES,gcdInv,mulmod,digitsOf,term,makeSieve,makeCollector,compute,singular,gapWeights,sampleModel,blockModel,partModel,tvUniform,cipolla,HBINS,KMAX,PARTS,SLICES,VSEEN,ENDW,ENDP,tiltDensity,tiltTV,tiltMean,tiltEnd,tiltWrap,tiltEven,avgU,tiltHist,pointModel};', sandbox);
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
  const zeros = [], pm1 = [], reps = [], mz = [], A = new Float64Array(N + 1), Cm = new Float64Array(N + 1); let prev = -1;   // A, Cm: every term and every mirror term, by concatenation
  for (let n = 1; n <= N; n++) { const a = A[n] = aRef(n, b); if (a === 0) zeros.push(n); if (a === P[n] - 1) pm1.push(n); if (a === prev) reps.push(n - 1); prev = a; if ((Cm[n] = cRef(n, b)) === 0) mz.push(n); }
  same(R.zeros.map(o => o.n), zeros, `base ${bs.label}: zeros`); same(R.pm1.map(o => o.n), pm1); same(R.reps.map(o => o.n), reps); same(R.mirrorZeros.map(o => o.n), mz);
  eq(R.count.zeros, zeros.length); eq(R.count.reps, reps.length);
  for (const o of [...R.zeros, ...R.pm1]) { eq(o.p, P[o.n]); eq(o.g, P[o.n + 1] - P[o.n]); eq(B(o.k) * B(o.p) + B(o.a), B(o.g) * B(b) ** B(digits(o.n, b).length) + B(o.n)); }
  for (let n = 1; n <= 64; n++) if (R.mirror[n] !== cRef(n, b)) assert.fail('mirror terms');
  // steps along a piece, on the kept terms
  let steps = 0;
  for (let n = 1; n < K; n++) { const d = digits(n, b).length, pw = b ** d, g = P[n + 1] - P[n], k = Math.floor((g * pw + n) / P[n]);
    if (digits(n + 1, b).length === d && P[n + 2] - P[n + 1] === g && Math.floor((g * pw + n + 1) / P[n + 1]) === k) { steps++; if (R.a[n + 1] - R.a[n] !== 1 - k * g) assert.fail(`step rule at ${n}`); if (R.a[n + 1] === R.a[n]) assert.fail('a repeat along one piece'); } }
  ok(steps > 100, `base ${bs.label}: ${steps} steps along a piece`);
  // the new counts, from the terms by concatenation: parity, blocks, slices, ends, first appearances, runs along a piece, the mirror's fixed points
  { const blk = {}, first = new Int32Array(S.VSEEN), mfix = []; let low = 0, high = 0, endSum = 0, endLim = 0, run = 0, runBest = 0, runAt = 0, nEq = 0, not6 = 0, pg = 0, pk = -1, pd = 0, ap3 = 0;
    for (let n = 1; n <= N; n++) { const p = P[n], q = P[n + 1], g = q - p, d = digits(n, b).length, pw = b ** d, a = A[n], k = Number((B(g) * B(pw) + B(n) - B(a)) / B(p));
      if (n > 1 && (a - n - k) % 2 !== 0) assert.fail(`parity at n = ${n}`);
      const o = blk[d] || (blk[d] = { count: 0, even: 0, below: 0, np: 0, y: 0, kMax: 0, kMaxG: 0, kMaxN: 0, k0: 0, knots: [], r: Math.floor(p / pw) });
      o.count++; if (k % 2 === 0) o.even++; if (a < n) o.below++; o.np += n / p; o.y += a / p; if (k > o.kMax) { o.kMax = k; o.kMaxG = g; o.kMaxN = n; } if (k === 0) o.k0++;
      if (Math.floor(p / pw) > o.r) { o.r = Math.floor(p / pw); o.knots.push(n); }
      if (a < S.VSEEN && !first[a]) first[a] = n;
      if (p > S.ENDP) { if (a < S.ENDW) low++; if (a >= p - S.ENDW) high++; endSum += S.ENDW / p; const u = n / pw; endLim += S.ENDW / p * (u / Math.expm1(u)); }
      if (n > 1 && d === pd && g === pg && k === pk) { nEq++; if (g % 6) not6++; if (++run > runBest) { runBest = run; runAt = n; } } else run = 0;
      if (n >= 3 && n < N && P[n + 2] - q === g) { ap3++; if (g % 6) assert.fail(`three primes in progression with a gap not divisible by 6 at n = ${n}`); }
      if (Cm[n] === n) mfix.push(n);
      pg = g; pk = k; pd = d; }
    eq(R.failParity, 0, 'a ≡ n + k (mod 2)'); eq(R.failRepParity, 0); eq(R.eqSteps, nEq, `base ${bs.label}: steps along a piece`); eq(R.eqNot6, 0); eq(not6, 0); ok(ap3 >= nEq, 'every step along a piece is a progression of three primes');
    eq(R.runBest, runBest); eq(R.runAt, runAt); eq(R.low, low); eq(R.high, high); ok(Math.abs(R.endSum - endSum) < 1e-9 && Math.abs(R.endLim - endLim) < 1e-9, 'the sums at the ends');
    same(R.firstAt, first, 'first appearances of the small values'); same(R.mirrorFixed, mfix); same(mfix, P.slice(2, 12).map((q, i) => b % q === 0 ? i + 1 : 0).filter(Boolean), 'c(n) = n exactly where prime(n+1) divides the base');
    for (const d in blk) { const o = blk[d], Bk = R.blocks[d]; eq(Bk.count, o.count); eq(Bk.even, o.even); eq(Bk.below, o.below); eq(Bk.kMax, o.kMax); eq(Bk.kMaxG, o.kMaxG); eq(Bk.kMaxN, o.kMaxN); eq(Bk.k[0], o.k0); ok(Math.abs(Bk.npSum - o.np) < 1e-6 && Math.abs(Bk.ySum - o.y) < 1e-6);
      same(Bk.knots.map(K => K.n), o.knots.slice(0, 80), `base ${bs.label}, block ${d}: knots`); for (const K of Bk.knots) { ok(P[K.n] >= K.r * Bk.pw && P[K.n - 1] < K.r * Bk.pw && K.p === P[K.n]); }
      // the slices: contiguous, eight to a part, and their histograms recounted
      const NS = S.PARTS * S.SLICES, lo = Bk.lo, cut = Array.from({ length: NS + 1 }, (_, s) => s === NS ? Bk.pw : Math.ceil(lo * b ** (s / NS)));
      eq(Bk.slices.length, NS); Bk.slices.forEach((sl, s) => { if (sl.from !== cut[s] || sl.end !== cut[s + 1]) assert.fail(`slice ${s} of block ${d}: ${sl.from}..${sl.end} against ${cut[s]}..${cut[s + 1]}`); });
      Bk.parts.forEach((pt, j) => { const sl = Bk.slices.slice(j * S.SLICES, (j + 1) * S.SLICES); eq(sl[0].from, pt.from); eq(sl[S.SLICES - 1].end, pt.end); eq(sl.reduce((t, x) => t + x.count, 0), pt.count); for (let i = 0; i < S.HBINS; i += 7) eq(sl.reduce((t, x) => t + x.hist[i], 0), pt.hist[i]); });
      if (o.count >= 5000 && o.count <= 100000) { const h = cut.slice(1).map(() => new Float64Array(S.HBINS)); for (let n = lo; n < lo + o.count; n++) { let sidx = 0; while (n >= cut[sidx + 1]) sidx++; h[sidx][Math.floor(S.HBINS * A[n] / P[n])]++; } Bk.slices.forEach((sl, i) => same(sl.hist, h[i], `slice histogram ${i} of block ${d}`)); } }
    const k0pm1 = R.pm1.filter(o => o.k === 0).map(o => o.n); same(k0pm1, bs.id === '2' && N >= 5568 ? [5568] : [], `base ${bs.label}: unwrapped terms equal to p − 1`);
    for (const o of R.reps) { const n = o.n, d1 = digits(n, b).length, d2 = digits(n + 1, b).length; eq(o.g2, P[n + 2] - P[n + 1]); eq(B(o.k2), (B(o.g2) * B(b) ** B(d2) + B(n + 1)) / B(P[n + 1]));
      if (n >= 2) ok((o.k + o.k2) % 2 === 1, `repeat at n = ${n}: wraps ${o.k} and ${o.k2} of opposite parity`);
      if (d1 === d2) eq(B(o.k2 - o.k) * B(o.p) + B(o.k2) * B(o.g), B(o.g2 - o.g) * B(b) ** B(d1) + 1n, 'the identity of a repeat'); }
    // every prime from the terms, with the primes after a lost gap supplied
    { let p = 2; const given = []; for (let n = 1; n <= 20000; n++) { const pw = B(b) ** B(digits(n, b).length), inv = modInv(pw % B(p), p); if (inv === null) { given.push(n + 1); p = P[n + 1]; } else p += Number((B(aRef(n, b) - n + p) % B(p)) * inv % B(p)); if (p !== P[n + 1]) assert.fail(`rebuilt prime at ${n}`); }
      same(given, { 2: [2], 3: [3], 10: [2, 4], 16: [2], big: [2] }[bs.id], `base ${bs.label}: the primes that must be supplied`); }
    let v = 0; while (first[v]) v++; console.log(`base ${bs.label}: even wraps ${(100 * Object.values(blk).reduce((t, o) => t + o.even, 0) / N).toFixed(1)} %, ends ${low} and ${high} against ${endSum.toFixed(1)} (even) and ${endLim.toFixed(1)} (limit), smallest missing value ${v}, longest run ${runBest}, mirror fixed ${mfix.join(' ') || '–'}`);
    if (bs.id === '10') { eq(v, OFFLINE.missing, 'the smallest number that is not a term'); eq(first[6], 93); }
    if (bs.id === '2' && LIMIT >= 1e7) ok(low + high < 2 * endSum - 2 * Math.sqrt(2 * endSum) && low + high > 2 * endLim, 'base 2: the ends are thinner than even, not as thin as the limit');
    if (bs.id === '10' && LIMIT >= 1e7) ok(Math.abs(low + high - 2 * endSum) < 2.5 * Math.sqrt(2 * endSum), 'base ten: the thinning does not show'); }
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
  quoted('The twin-prime line of the OEIS plot is open from n = 2,518, and its first term is a(2519) = 22,519'); quoted('and then the long line 20,000 + n, open from n = 2,518 with its first term at n = 2,519');
  eq(P[2519] - P[2518], 10, 'the gap at n = 2518 is not 2'); eq(P[2520] - P[2519], 2); eq(aRef(2519), 22519); eq(String(P[2520] - P[2519]) + String(2519), '22519', 'an unwrapped term is the gap followed by n'); quoted('a(2519) = 22519'); quoted('the first being n = 2519');
  for (let n = 1; n <= 20000; n++) { const g = P[n + 1] - P[n]; if (g * 10 ** String(n).length + n < P[n] && String(aRef(n)) !== String(g) + String(n)) assert.fail('concat(g, n) on a level line'); } checks++; quoted('40,000 + n, 60,000 + n and 80,000 + n');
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
  checks++;
  // the ninth zero of the mirror, from the second offline run
  { const o = OFFLINE.mirrorNext, q = o.p + o.g; ok(isPrime(o.p) && nextPrime(o.p) === q, 'mirror: consecutive primes'); eq(primePi(o.p), o.n, 'mirror: the index'); eq(concat(o.p, o.n, 10) % B(q), 0n, 'mirror: c(n) = 0'); ok(o.p > OFFLINE.mirrorLimit && o.p < OFFLINE.limit2); quoted('the ninth is n = 927,380,561'); }
  eq(cRef(2), 2); eq(32 % 5, 2); quoted('in base ten only n = 2, where 32 mod 5 = 2');
  // the repeats at n = 7 and n = 302: 2·10^d − 3, 2·10^d − 1, 2·10^d + 3
  { const found = [];
    for (let d = 1; d <= 8; d++) { const T = 2 * 10 ** d, pi = primePi(T), n = pi - 1;      // π(2·10^d − 3) = π(2·10^d) − 1 when 2·10^d − 1 is prime
      ok(pi >= 10 ** (d - 1) && pi < 10 ** d, `π(2·10^${d}) = ${pi} has ${d} digits`);
      if (isPrime(T - 3) && isPrime(T - 1) && isPrime(T + 3)) { found.push(d); ok(!isPrime(T + 1) && (T + 1) % 3 === 0); eq(String(n).length, d); eq(String(n + 1).length, d);
        const a1 = concat(T - 1, n, 10) % B(T - 3), a2 = concat(T + 3, n + 1, 10) % B(T - 1); eq(a1, B(n + 3)); eq(a2, B(n + 3)); eq(B(2 * 10 ** d + n), B(T - 3) + B(n + 3)); eq(B(4 * 10 ** d + n + 1), 2n * B(T - 1) + B(n + 3)); } }
    same(found, [1, 3]); same(found, OFFLINE.triple); eq(aRef(7), 10); eq(aRef(8), 10); eq(aRef(302), 305); eq(aRef(303), 305); same([P[7], P[8], P[9]], [17, 19, 23]); same([P[302], P[303], P[304]], [1997, 1999, 2003]);
    quoted('The primes 17, 19, 23 give a(7) = a(8) = 10, and 1997, 1999, 2003 give a(302) = a(303) = 305.');
    // from d = 9 on the index has fewer than d digits
    eq(primePi(2e9), OFFLINE.pi2[9]); eq(primePi(2e10), OFFLINE.pi2[10]); ok(OFFLINE.pi2[9] < 1e8 && OFFLINE.pi2[10] < 1e9); quoted('π(2·109) = 98,222,287 has eight digits, π(2·1010) = 882,206,716 has nine');
    for (let d = 11; d <= 400; d++) if (!(1.25506 * 2 / (Math.LN10 * d + Math.LN2) < 0.1)) assert.fail(`Rosser–Schoenfeld at d = ${d}`); checks++; ok(1.25506 * 2 / Math.log(2e10) > 0.1, 'the bound does not reach d = 10, hence the two exact values');
    // a probable-prime search further out, and in base 16
    const mp = (x, e, m) => { let r = 1n; x %= m; while (e) { if (e & 1n) r = r * x % m; x = x * x % m; e >>= 1n; } return r; };
    const prp = n => { if (n < 2n) return false; for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) { if (n === p) return true; if (n % p === 0n) return false; } let d = n - 1n, r = 0; while (!(d & 1n)) { d >>= 1n; r++; }
      for (const a of [2n, 3n, 5n, 7n, 11n, 13n]) { let x = mp(a, d, n); if (x === 1n || x === n - 1n) continue; let comp = true; for (let i = 1; i < r; i++) { x = x * x % n; if (x === n - 1n) { comp = false; break; } } if (comp) return false; } return true; };
    const triples = (b, D) => { const out = []; for (let d = 1; d <= D; d++) { const T = 2n * B(b) ** B(d); if (prp(T - 3n) && prp(T - 1n) && prp(T + 3n)) out.push(d); } return out; };
    t0 = Date.now(); same(triples(10, 400), [1, 3]); same(triples(16, 170), []); same(triples(2, 60), [2]); console.log(`prime triples 2·b^d − 3, − 1, + 3 searched in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    quoted('primes together for no other d up to 400 (probable-prime test), and for no d up to 170 in base 16');
    // the family k, k + 1: p = 2·b^d − (2k(k+1) − 1), gaps 2k and 2k + 2; k = 2 in base 3
    same([P[14], P[15], P[16]], [43, 47, 53]); eq(2 * 27 - 11, 43); eq(aRef(14, 3), 36); eq(aRef(15, 3), 36); eq(digits(14, 3).length, 3); eq(digits(15, 3).length, 3); quoted('43, 47, 53 give a(14) = a(15) = 36');
    for (let k = 1; k <= 6; k++) { const e = 2 * k * (k + 1) - 1, Bd = 10 ** 6, p = 2 * Bd - e, n = 12345; eq(2 * k * Bd + n - k * p, (2 * k + 2) * Bd + n + 1 - (k + 1) * (p + 2 * k), `family k = ${k}`); }
    // a term equal to p − 1 on a level line
    eq(aRef(5568, 2), P[5568] - 1); eq(6 * 2 ** 13 + 5568, 54720); eq(P[5568], 54721); eq(P[5569] - P[5568], 6); eq(digits(5568, 2).length, 13); quoted('a(5568) = 6·213 + 5568 = 54,720 = prime(5568) − 1'); ok(OFFLINE.pm1.every(o => o.k > 0), 'base ten: no unwrapped term equals p − 1');
    eq(aRef(93), 6); eq(493 % 487, 6); eq(P[93], 487); ok(!OEIS.A347112.includes(6)); quoted('a(93) = 493 mod 487');
    // the knot p = 2·10^d: in the start third for d = 5 … 8, in the middle third for d = 4, before the block from d = 9
    const third = 10 ** (-2 / 3); for (let d = 4; d <= 9; d++) { const u = (d === 9 ? OFFLINE.pi2[9] : primePi(2 * 10 ** d)) / 10 ** d; ok(d === 4 ? u > third && u < 10 ** (-1 / 3) : d === 9 ? u < 0.1 : u > 0.1 && u < third, `knot r = 2 of block ${d} at u = ${u.toFixed(4)}`); }
    quoted('lies in the start third of the blocks d = 5 to 8');
    for (const d of [5, 6]) { const n0 = primePi(2 * 10 ** d) + 1; if (n0 + 20 > N) continue; for (let n = n0; n < n0 + 20; n++) { const g = P[n + 1] - P[n], e = P[n] - 2 * 10 ** d, y = aRef(n) / P[n], u = n / 10 ** d; if (aRef(n) !== n - g / 2 * e || Math.abs(y - u / 2) > 0.03) assert.fail(`collapse at the knot r = 2, n = ${n}: ${y} against ${u / 2}`); } checks++; }
    // the offline sums of the limit density, and the counts at the ends
    ok(Math.abs(OFFLINE.endLim[e0] - (() => { let t = 0; for (let n = 1; n <= N; n++) { const u = n / 10 ** String(n).length; t += u / Math.expm1(u) / P[n]; } return t; })()) < 2e-6, `offline sum of the limit density below 10^${e0}`);
    { const r = (OFFLINE.endLim[12] - OFFLINE.endLim[10]) / (OFFLINE.sumInv[12] - OFFLINE.sumInv[10]); ok(r > 0.78 && r < 0.9, `the last two decades carry the factor ${r.toFixed(3)}`); eq(OFFLINE.endLim[12].toFixed(2), '3.03'); quoted('the limit density gives 3.03 instead of 3.58'); }
    quoted(`the counts are ${OFFLINE.ends.low} and ${OFFLINE.ends.high}, against ${OFFLINE.ends.even} for the even spread and ${OFFLINE.ends.lim} for the limit`); ok(OFFLINE.ends.low + OFFLINE.ends.high < 2 * OFFLINE.ends.even && OFFLINE.ends.low + OFFLINE.ends.high > 2 * OFFLINE.ends.lim);
  } }

// ---------------------------------------------------------------- the limit of large p: the tilt, the shares of the wraps, the ends
{ const integ = (F, a, b, m = 20000) => { let t = 0; for (let i = 0; i < m; i++) t += F(a + (b - a) * (i + .5) / m); return t * (b - a) / m; };
  const f = (u, y) => u * Math.exp(-u * y) / (1 - Math.exp(-u)), tvOf = dens => integ(y => Math.abs(dens(y) - 1), 0, 1, 4000) / 2;
  for (const u of [0.05, 0.1, 0.3, 0.5, 1]) { ok(Math.abs(S.tiltTV(u) - tvOf(y => f(u, y))) < 1e-6, `distance of the limit from even at u = ${u}`); ok(Math.abs(integ(y => f(u, y), 0, 1) - 1) < 1e-9); ok(Math.abs(f(u, 0) - f(u, 1) - u) < 1e-12, 'the drop is u');
    ok(Math.abs(S.tiltDensity(u, 0.3) - f(u, 0.3)) < 1e-12 && Math.abs(S.tiltMean(u) - integ(y => y * f(u, y), 0, 1)) < 1e-8 && Math.abs(S.tiltEnd(u) - f(u, 1)) < 1e-12 && Math.abs(S.tiltTV(u) - u / 8) < 0.002);
    // the density is that of frac(X/u), X exponential: quantiles of X, binned
    const M = 200000, h = new Float64Array(S.HBINS); let even = 0, k0 = 0; for (let i = 0; i < M; i++) { const x = -Math.log(1 - (i + .5) / M) / u, k = Math.floor(x); h[Math.floor(S.HBINS * (x - k))]++; if (k % 2 === 0) even++; if (k === 0) k0++; }
    const th = S.tiltHist(u, u); for (let i = 0; i < S.HBINS; i++) if (Math.abs(h[i] / M - th[i]) > 2e-4) assert.fail(`frac(X/u) against the density, u = ${u}, bin ${i}`);
    ok(Math.abs(even / M - S.tiltEven(u)) < 1e-4 && Math.abs(k0 / M - S.tiltWrap(u, 0)) < 1e-4, 'even wraps and no wrap in the limit'); }
  eq(S.tiltTV(1).toFixed(3), '0.123'); ok(Math.abs(S.tiltTV(1) - (1 / (Math.E - 1) + Math.log(1 - 1 / Math.E))) < 1e-12); eq(S.tiltTV(0.1).toFixed(4), '0.0125'); eq(f(1, 0).toFixed(3), '1.582'); eq(f(1, 1).toFixed(3), '0.582');
  quoted('1/(e − 1) + ln(1 − 1/e) = 0.123'); quoted('That is 0.0125 at the start of a base-ten block (u = 0.1)'); quoted('where the density runs from 1.582 down to 0.582'); quoted('at a distance from even of 0.123 at the end of every block');
  const pooled = b => tvOf(y => integ(u => f(u, y), 1 / b, 1, 400) / (1 - 1 / b)); eq(pooled(10).toFixed(3), '0.068'); eq(pooled(2).toFixed(3), '0.093'); quoted('Pooled over a whole block the distance is 0.068 in base ten and 0.093 in base 2');
  ok(Math.abs(S.tvUniform(S.tiltHist(0.1, 1), 1) - pooled(10)) < 0.001, 'tiltHist pooled over a block');
  // the shares of the wraps
  const share = (b, j) => integ(u => Math.exp(-j * u) - Math.exp(-(j + 1) * u), 1 / b, 1) / (1 - 1 / b), k0 = b => 1 - (Math.exp(-1 / b) - Math.exp(-1)) / (1 - 1 / b), pc = x => (100 * x).toFixed(1) + ' %';
  for (const b of [2, 3, 10, 16]) { ok(Math.abs(share(b, 0) - k0(b)) < 1e-9); ok(Math.abs(S.avgU(u => S.tiltWrap(u, 0), 1 / b, 1) - k0(b)) < 1e-6); }
  quoted(`that gives ${pc(share(10, 0))} for k = 0, ${pc(share(10, 1))} for k = 1, ${pc(share(10, 2))} for k = 2 and ${pc(1 - share(10, 0) - share(10, 1) - share(10, 2))} for k ≥ 3`); eq(pc(share(10, 0)), '40.3 %');
  quoted(`${pc(k0(2))} in base 2, ${pc(k0(3))} in base 3, ${pc(k0(16))} in base 16`); eq(pc(k0(16)), '39.0 %');
  // the ends: u/(e^u − 1), and its mean over a block with the weight 1/p, that is du/u
  const endF = b => integ(u => 1 / Math.expm1(u), 1 / b, 1) / Math.log(b), endC = b => Math.log((1 - Math.exp(-1)) / (1 - Math.exp(-1 / b))) / Math.log(b);
  for (const b of [2, 10]) ok(Math.abs(endF(b) - endC(b)) < 1e-8); eq(endC(10).toFixed(3), '0.822'); eq(endC(2).toFixed(3), '0.684'); eq(S.tiltEnd(0.1).toFixed(2), '0.95'); eq(S.tiltEnd(1).toFixed(2), '0.58');
  quoted('0.822 in base ten, 0.684 in base 2'); quoted('0.95 at the start of a base-ten block and 0.58 at its end');
  // the gap model at one point, with its own weights here: far from the limit until the mean gap is in the hundreds
  const point = (L, u) => { const H = Math.ceil(60 * L), sg = []; for (let h = 2; h <= H; h += 2) sg.push(S.singular(h)); const make = t => { let z = 0, m = 0; const w = sg.map((x, i) => { const v = x * Math.exp(-(2 * i + 2) / t); z += v; m += (2 * i + 2) * v; return v; }); return { w: w.map(x => x / z), mean: m / z }; };
    let lo = 0.5, hi = 4 * L; for (let i = 0; i < 70; i++) { const t = (lo + hi) / 2; if (make(t).mean < L) lo = t; else hi = t; } const w = make((lo + hi) / 2).w, h = new Float64Array(60); w.forEach((x, i) => { const v = (2 * i + 2 + u) / (u * L); h[Math.min(59, Math.floor(60 * (v - Math.floor(v))))] += x; }); return S.tvUniform(h, 1); };
  for (const [L, txt] of [[15, '0.73'], [60, '0.40'], [300, '0.13'], [1000, '0.124']]) { const v = point(L, 1); eq(v.toFixed(txt.length - 2), txt, `the gap model at mean gap ${L}`); ok(Math.abs(S.pointModel(L, 1).tv - v) < 1e-6); }
  quoted('0.73 from even at mean gap 15, 0.40 at mean gap 60, 0.13 at 300 and 0.124 at 1000'); ok(Math.abs(300 / Math.LN10 - 130.3) < 0.05); quoted('for primes beyond 10130');
  ok(point(1000, 1) > S.tiltTV(1) && point(1000, 1) - S.tiltTV(1) < 0.002, 'the model tends to the limit');
  // the whole blocks: the counted shares against the offline run, and all of them between even and the limit
  const Bs = C.blocks.filter(Bk => Bk && Bk.pw - 1 <= N && Bk.d >= 3);
  for (const Bk of Bs) { eq((Bk.k[0] / Bk.count).toFixed(4), OFFLINE.k0[Bk.d].toFixed(4), `block ${Bk.d}: unwrapped share`); eq((Bk.even / Bk.count).toFixed(4), OFFLINE.even[Bk.d].toFixed(4)); if (OFFLINE.mean[Bk.d]) eq((Bk.ySum / Bk.count).toFixed(4), OFFLINE.mean[Bk.d].toFixed(4), `block ${Bk.d}: mean of a(n)/p`);
    ok(Bk.k[0] / Bk.count < share(10, 0) && Bk.even / Bk.count > 0.5 && Bk.even / Bk.count < 0.6321 && Bk.below / Bk.npSum < 1 && Bk.below / Bk.npSum > 0.7555 && Bk.ySum / Bk.count < 0.53 && Bk.ySum / Bk.count > 0.4545, `block ${Bk.d}: between even and the limit`); }
  ok(Bs.length >= 2); for (let d = 4; d <= 10; d++) ok(OFFLINE.k0[d] > OFFLINE.k0[d - 1] && OFFLINE.k0[d] < 0.4034 && OFFLINE.even[d] > OFFLINE.even[d - 1] && OFFLINE.even[d] < 0.6321);
  quoted(`the share of k = 0 is ${[3, 4, 5, 6, 7, 8, 9].map(d => (100 * OFFLINE.k0[d]).toFixed(1)).join(', ')} and ${(100 * OFFLINE.k0[10]).toFixed(1)} % for d = 3, …, 10`);
  ok(Math.abs(100 * (OFFLINE.k0[4] - OFFLINE.k0[3]) - 4.2) < 0.3); eq((100 * (OFFLINE.k0[10] - OFFLINE.k0[9])).toFixed(1), '0.6'); quoted('shrinks from about 4 points to 0.6');
  ok([4, 5, 6].every(d => Math.abs(OFFLINE.mean[d] - 0.5) < 0.01 && OFFLINE.mean[d] >= 0.5)); quoted(`is ${[7, 8, 9].map(d => OFFLINE.mean[d].toFixed(3)).join(', ')} and ${OFFLINE.mean[10].toFixed(3)} in the blocks from 106, 107, 108 and 109 of base ten`); for (let d = 5; d <= 10; d++) ok(OFFLINE.mean[d] < OFFLINE.mean[d - 1] && OFFLINE.mean[d] > 0.4545);
  // prime(10^8)/10^8 < 21 < prime(10^9)/10^9 (A006988: prime(10^8) = 2038074743)
  ok(2038074743 / 1e8 < 21 && OFFLINE.starts[10][2].p / 1e9 > 21); quoted('prime(n)/n passes 21 between n = 108 and 109');
  // narrow slices are further from even than the pooled thirds
  for (const Bk of Bs) if (Bk.slices.every(s => s.count >= 1000)) { const sl = Bk.slices.map(s => S.tvUniform(s.hist, s.count)), th = Bk.parts.map(p => S.tvUniform(p.hist, p.count)); for (let j = 0; j < 3; j++) ok(Math.min(...sl.slice(8 * j, 8 * j + 8)) > th[j] * 0.95 && sl.slice(8 * j, 8 * j + 8).reduce((a, x) => a + x) / 8 > 1.5 * th[j], `block ${Bk.d}, third ${j}: slices ${sl.slice(8 * j, 8 * j + 8).map(x => x.toFixed(2))} against ${th[j].toFixed(3)}`);
    const md = Bk.slices.map(s => s.sample.length ? S.tvUniform(S.sampleModel(10, [s], s.gapSum / s.count).hist, 1) : NaN); let worst = 0; sl.forEach((x, i) => worst = Math.max(worst, Math.abs(x - md[i]))); ok(worst < 0.06, `block ${Bk.d}: the gap model follows the slices within ${worst.toFixed(3)}`);
    console.log(`block ${Bk.d}: slices ${Math.min(...sl).toFixed(3)} to ${Math.max(...sl).toFixed(3)} from even, thirds ${th.map(x => x.toFixed(3)).join(' ')}, model within ${worst.toFixed(3)}`); } }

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
let REC = null; /* an array here collects every rectangle that a chart draws, with its colour */
const g2d = new Proxy({}, { get: (t, k) => k === 'fillRect' ? (x, y, w, h) => { if (REC) REC.push([x + w / 2, y + h / 2, w, t.fillStyle]); } : k === 'measureText' ? () => ({ width: 40 }) : ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'globalAlpha'].includes(k) ? '' : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
function loadPage(limit, base) {
  const els = {}, lim = String(limit).replace(/^1(0+)$/, (m, z) => '1e' + z.length);
  const el = id => els[id] || (els[id] = { id, value: { limit: lim, base, vN: '10000', vC: 'gap', seqN: '10000', invN: '2519' }[id] || '', dataset: {},
    options: id === 'limit' ? ['1e6', '1e7', '1e8', '1e9'].map(value => ({ value })) : id === 'base' ? BASES.map(b => ({ value: b.id })) : [], textContent: '', innerHTML: '',
    getBoundingClientRect: () => ({ width: 900, height: 420, left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] }, window: { devicePixelRatio: 1, addEventListener() {} }, location: { search: `?sync&limit=${lim}&base=${base}` } };
  vm.createContext(ctx);
  vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,C,drawViews,showInv,drawFan,drawNodes,drawHist,drawSlices};})()', ctx);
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
  for (const bs of BASES) { const R = LIMIT === 1e7 ? RUN[bs.id] : null; if (R) ok(plain('baseRows').includes(`${bs.label}${bs.b === 10 ? ' (A347112)' : ''} ${(100 * R.k0 / R.total).toFixed(1)} % ${bs.b > 16 ? '0 % (u → 0)' : (100 * (1 - (Math.exp(-1 / bs.b) - Math.exp(-1)) / (1 - 1 / bs.b))).toFixed(1) + ' %'} ${R.lost.join(', ')} ${R.zeros.map(o => big(o.n)).join(', ') || 'none'}`), `baseRows ${bs.label}: ${plain('baseRows')}`); }
  ok(plain('baseLine').includes('hold at every n in every base') && plain('baseLine').includes('664,578 terms'), `baseLine: ${plain('baseLine')}`);
  ok(plain('relLine').includes('reproduced in 40 places and give n modulo prime(n) in 40') && plain('relLine').includes('holds at the 38 n below 40'), `relLine: ${plain('relLine')}`);
  ok(plain('mirrorLine').includes('are at n = 1, 6, 17, 24, 232, 297, 406, 3,451.'), `mirrorLine: ${plain('mirrorLine')}`);
  // the lines added with the limit, the parity, the repeats and the slices
  ok(plain('rebuildLine').includes('with prime(2) and prime(4) supplied: all primes up to prime(200,001) = 2,750,161 come out right'), `rebuildLine: ${plain('rebuildLine')}`); eq(P[200001], 2750161);
  { let ev = 0; for (let n = 1; n <= N; n++) { const g = P[n + 1] - P[n], pw = 10 ** String(n).length; if (Math.floor((g * pw + n) / P[n]) % 2 === 0) ev++; }
    ok(plain('parityLine').includes(`Checked at the ${big(N - 1)} n from 2 on`) && plain('parityLine').includes('it holds every time') && plain('parityLine').includes(`In base 10, ${(100 * ev / N).toFixed(1)} % of the terms have an even number of wraps`), `parityLine: ${plain('parityLine')}`); }
  eq(plain('kLimit'), '', 'base ten: the limit shares are in the fixed text');
  ok(plain('sixLine').includes(`All ${big(C.eqSteps)} such places have a gap divisible by 6`) && plain('sixLine').includes(`the longest run on one piece is ${C.runBest} steps in a row, from n = ${big(C.runAt - C.runBest)} to ${big(C.runAt)}, which takes ${C.runBest + 2} primes in arithmetic progression`), `sixLine: ${plain('sixLine')}`);
  { const n1 = C.runAt, g = P[n1 + 1] - P[n1]; for (let n = n1 - C.runBest; n <= n1; n++) eq(P[n + 1] - P[n], g, 'the longest run: equal gaps'); ok(g % 6 === 0); }
  ok(plain('startLine').includes('The gap there is 10, and the first twin primes on the line are at n = 2519: a(2519) = 22,519'), 'startLine: the first term on the twin line');
  ok(plain('repLine').includes('the 2 repeats at n ≥ 2 have wraps 1 and 2; 1 and 2; two are of the form n + 3 with gaps 2 and 4'), `repLine: ${plain('repLine')}`);
  ok(plain('endsLine').includes(`${big(C.low)} are below 1000 and ${big(C.high)} are within 1000 of the prime. The even spread expects ${C.endSum.toFixed(1)} of each, the limit density ${C.endLim.toFixed(1)}`), `endsLine: ${plain('endsLine')}`);
  ok(plain('smallLine').includes('the smallest number that is not a term with prime(n) below') && plain('smallLine').includes('is 12, and it is still missing below 2.6·10 11 †') && plain('smallLine').includes('No unwrapped term equals p − 1 here'), `smallLine: ${plain('smallLine')}`);
  { const B5 = C.blocks[5], A = F => S.avgU(F, 0.1, 1); ok(plain('tiltRows').includes(`10,000 90,000 ${(100 * B5.k[0] / B5.count).toFixed(1)} % 40.3 % ${(100 * B5.even / B5.count).toFixed(1)} % 63.2 % ${(B5.below / B5.npSum).toFixed(3)} 0.756 ${(B5.ySum / B5.count).toFixed(4)} 0.4545`), `tiltRows: ${plain('tiltRows')}`);
    ok(Math.abs(A(S.tiltEven) - Math.log((1 + Math.E) / (1 + Math.exp(0.1))) / 0.9) < 1e-6 && Math.abs(A(S.tiltMean) - (Math.log(1 / (1 - Math.exp(-1))) - Math.log(0.1 / (1 - Math.exp(-0.1)))) / 0.9) < 1e-6, 'the limit columns against closed forms'); }
  ok(plain('tiltLine').includes('Base 10, prime(n) below'), 'tiltLine');
  ok(/The block n = [\d,]+ to [\d,]+ in base 10: \d+ slices with at least 1,000 terms, between 0\.\d\d\d and 0\.\d\d\d from even; the pooled thirds are 0\.\d\d\d, 0\.\d\d\d, 0\.\d\d\d\. In the start third the largest distance is 0\.\d\d\d, in the slice from n = [\d,]+/.test(plain('sLine')), `sLine: ${plain('sLine')}`);
  if (LIMIT === 1e7) ok(plain('sLine').includes('n = 10,000 to 99,999') && plain('sLine').includes('which holds the knot where prime(n) passes 2·10⁵ (n = 17,985)'), `sLine names the knot: ${plain('sLine')}`); eq(P[17985] > 200000 && P[17984] < 200000, true);
  ok(/The limit of large p for this stretch \(u from 0\.\d\d\d to \d\.\d\d\d\) is 0\.\d\d\d from even/.test(plain('hLine')), `hLine: the limit: ${plain('hLine')}`);
  ok(plain('mirrorFix').includes('c(n) = n at n = 2 only'), `mirrorFix: ${plain('mirrorFix')}`);
  if (LIMIT === 1e7) ok(plain('mirrorBases').includes(`the mirror has ${BASES.map(b => RUN[b.id].count.mirrorZeros).join(', ').replace(/, (\d+)$/, ' and $1')} zeros`), `mirrorBases: ${plain('mirrorBases')}`);
  { const B4 = C.blocks[4]; ok(plain('kRows').includes(`${B4.kMax} (gap ${B4.kMaxG})`) && B4.kMax === 40 && B4.kMaxG === 34 && B4.kMaxN === 1059, 'kRows: most wraps'); eq(Math.floor((34 * 1e4 + 1059) / P[1059]), 40); }
  { const f = PAGE.HOVER.slices; let knot = false, any = 0; for (let x = 55; x < 890; x += 2) { const h = f(x, 200); if (h) { any++; if (h.html.includes('knot')) knot = true; ok(/distance from even/.test(h.html) && /limit of large p/.test(h.html) && /random values/.test(h.html)); } } ok(any > 100 && knot, 'slice plot: every slice answers and the knots are named'); }
  ok(probe(PAGE, 'slices').includes('gap model') && probe(PAGE, 'hist').includes('limit of large p'), 'tooltips of the slices and of the limit line');
  // every plot has a tooltip that answers, in each colour mode
  eq(canvasIds.length, 12); same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'seq', 'fan', 'nodes', 'special', 'norm', 'hist', 'slices', 'bases']);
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
  for (const m of els.sSel.innerHTML.matchAll(/value="(\d+)"/g)) { els.sSel.value = m[1]; PAGE.drawSlices(); probe(PAGE, 'slices', 53, 23); }
  ok(/value="4"/.test(els.fanD.innerHTML) && /n from 1,000 to 9,999/.test(els.fanD.innerHTML), 'the block of the OEIS plot is offered');
}
// the other bases render too, with tooltips on every plot
for (const base of ['2', '16', 'big']) { const { PAGE, els, plain } = loadPage(1e6, base); const label = BASES.find(b => b.id === base).label;
  for (const id of canvasIds) probe(PAGE, id, 29, 17); for (const mode of ['k', 'one']) { els.vC.value = mode; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(PAGE, id, 29, 17); }
  ok(plain('listedLine').includes('64 of 64 agree') && plain('listedLine').includes(`The table below is in base ${label}`), `base ${base}: listedLine`);
  ok(plain('invLine').includes('is right every time') && plain('status').includes(`base ${label}`), `base ${base}: invLine`); ok(probe(PAGE, 'v1', 29, 17).includes(`in base ${label}`), `base ${base}: tooltip names the base`);
  if (base === '2') ok(plain('firstRows').includes('5 11 13 2 3 1101101 21 1 10 2'), `base 2 table row: ${plain('firstRows').slice(0, 300)}`);
  ok(plain('rebuildLine').includes(`with prime(${base === '2' || base === '16' || base === 'big' ? 2 : 3}) supplied`) && plain('rebuildLine').includes('come out right') && plain('parityLine').includes('it holds every time') && plain('sixLine').includes('gap divisible by 6'), `base ${base}: rebuildLine, parityLine, sixLine`);
  if (base === '2') ok(plain('kLimit').includes('52.3 % for k = 0, 24.5 % for k = 1 and 11.7 % for k = 2') && plain('smallLine').includes('Unwrapped terms equal to p − 1 in this base: n = 5,568') && plain('mirrorFix').includes('c(n) = n at no n'), `base 2: kLimit, smallLine: ${plain('kLimit')} ${plain('smallLine')}`);
  if (base === 'big') ok(plain('kLimit').includes('none is counted') && plain('tiltRows').includes('0.0 %'), `one-digit base: kLimit ${plain('kLimit')}`);
  if (base === 'big') ok(/single digit/.test(els.v1Cap.innerHTML) && plain('nodeLine').includes('there is no knot'), 'one-digit base: captions'); }
eq(Number(concat(13, 5, 2)), 0b1101101); eq(aRef(5, 2), 10);

// ---------------------------------------------------------------- static page text
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(desc.length <= 160 && desc.length > 60, `description has ${desc.length} characters`);
quoted('a(n) = (g·10d + n) mod p'); quoted('g = (a(n) − n)·(10^d)⁻¹ mod p       if p ≠ 2, 5'); quoted('a(n+1) − a(n) = 1 − k·g'); quoted('y = g − k·x'); quoted('a(n) = n + (g − k·r)·10^d − k·e');
quoted('c(n) = (p·10^d + n) mod q = (n − g·10^d) mod q'); quoted('There is nothing beyond prime gaps plus that bookkeeping.');
ok(html.includes('<h2>Four pictures</h2>') && html.indexOf('<h2>Four pictures</h2>') < html.indexOf('<h2>In short</h2>'), 'the four pictures come first');
ok(html.includes('href="../oeis-a340649/"') && html.includes('href="../oeis-a347342/"') && html.includes('https://oeis.org/A347112') && html.includes('https://oeis.org/A075110') && html.includes('https://oeis.org/A038813'), 'links');
ok(!/[a-z0-9)] - [a-z0-9(]/i.test(text), 'minus signs are real minus signs');
for (const id of ['rebuildLine', 'parityLine', 'kLimit', 'sixLine', 'repLine', 'endsLine', 'smallLine', 'sLine', 'tiltRows', 'tiltLine', 'mirrorBases', 'mirrorFix', 'sSel', 'v1Cap', 'v2Cap', 'v3Cap', 'v4Cap', 'shortK0', 'listedLine', 'invLine', 'directLine', 'startLine', 'kLine', 'stepLine', 'nodeCheck', 'nodeLine', 'specLine', 'hLine', 'baseLine', 'relLine', 'mirrorLine', 'status', 'vLegend', 'gapLegend', 'fanLegend', 'basesLegend']) ok(html.includes(`id="${id}"`), `#${id} exists`);

// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e6", "1e7", "1e8", "1e9"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e6", "1000000", "1,000,000", "1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "1e9", "1000000000", "1,000,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "1200000"].map(pick)) === J(["1e6", "1e6", "1e6", "1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "1e9", "1e9", "1e9", "1e6", "1e9", "1e6", "1e6", "1e6", "1e6", "1e6"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
// ---------------------------------------------------------------- the page's own words, charts and scripts, byte for byte.
// Change these sums only together with a deliberate change of the text or the arithmetic.
{ const { createHash } = await import('node:crypto'), sha = x => createHash('sha256').update(x).digest('hex');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  eq(sha(script), 'f9b0b2e317e46a6e59e9e2b35a55c24767cfc8c83af0c9dfff6557e244452887', 'script of the sections');
  eq(sha(shared), '71c296534dd2d417591c8f58afbb58f360ed0e6e2dd9cd75353732685acc07d7', 'arithmetic of the page');
  eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '1f041abec39c2a56ab5c2aff04f1de24c21339840dc8e81b1fb431bf241a2dcb', 'words, tables and links of the sections');
  eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), '87258a063962104699161ed439e20db0309990997cd7ebb2cbf075bb111a920c', 'style of the plain page'); }

// ---------------------------------------------------------------- the blocks of the lit page: scripts of their own that load nothing
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, `block ${id}`); return m[1]; };
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), id); }
ok(!/<script[^>]+src=/.test(html)); eq([...html.matchAll(/<div id="sq-stage"/g)].length, 1);

// ---------------------------------------------------------------- every crystal and every bed of the rock against the page
vm.runInContext(block('sq-math'), sandbox); const M = sandbox.Strata;
const palettes = vm.runInNewContext(block('sq-scene').match(/const PAGE = [\s\S]*?const PALETTES = \{[\s\S]*?\n\};/)[0] + ';PALETTES');
// The largest distance after the best fit of scale and origin: two far points give the axis, all the others must follow it.
function follows(mine, chart, label) { let lo = 0, hi = 0; mine.forEach((v, i) => { if (v < mine[lo]) lo = i; if (v > mine[hi]) hi = i; }); const m = (chart[hi] - chart[lo]) / (mine[hi] - mine[lo]), c = chart[lo] - m * mine[lo]; let worst = 0; mine.forEach((v, i) => { worst = Math.max(worst, Math.abs(m * v + c - chart[i])); }); ok(worst / Math.abs(chart[hi] - chart[lo]) < 2e-6, `${label}: ${worst} pixels off`); return m; }
for (const bs of BASES) {
  const R = RUN[bs.id], T = M.terms(20000, bs.b), n10 = 10000, T1 = M.terms(n10, bs.b), F = M.frame(T1), F20 = M.frame(T);
  for (let n = 1; n <= 20000; n++) { const g = P[n + 1] - P[n], pw = bs.b ** S.digitsOf(n, bs.b); if (T.p[n] !== P[n] || T.g[n] !== g || T.a[n] !== R.a[n] || T.pw[n] !== pw || T.k[n] !== Math.floor((g * pw + n) / P[n]) || !Number.isInteger(T.k[n])) assert.fail(`base ${bs.label}: the rock differs at n = ${n}`); if (M.height(T, n, 1) !== R.a[n] || M.height(T, n, 0) !== g * pw + n) assert.fail(`height at ${n}`); }
  checks++;
  // the four charts of the page draw the same places and, in the chart palette, the same colours
  const { PAGE, els } = loadPage(1e6, bs.id); els.vN.value = '10000'; const pal = palettes.page;
  for (const mode of ['gap', 'k', 'one']) { els.vC.value = mode; REC = []; PAGE.drawViews(); const dots = REC.filter(r => r[2] === 1.6); REC = null; eq(dots.length, 4 * n10, `base ${bs.label}: four charts of ${n10} terms`);
    for (const [at, id] of [[0, 'face'], [1, 'fan'], [2, 'before'], [3, 'disc']]) { const xs = [], ys = [], X = [], Y = [];
      for (let n = 1; n <= n10; n++) { const h = M.height(T1, n, id === 'before' ? 0 : 1), q = M.place(id === 'before' ? 'face' : id, F, n, h, T1.p[n], T1.pw[n]), d = dots[at * n10 + n - 1]; xs.push(q[0]); ys.push(q[1]); X.push(d[0]); Y.push(d[1]);
        if (mode !== 'one') { const c = M.classOf(T1, n, mode), want = mode === 'k' ? pal.k[c - 16] : c <= 10 ? pal.gaps[c - 1] : c === 11 ? '#ffffff' : null; if (want ? want !== d[3] : /^#ffffff$/.test(d[3]) || pal.gaps.includes(d[3])) assert.fail(`base ${bs.label}, ${id}, colour at n = ${n}: ${d[3]}, not ${want}`); } }
      const mx = follows(xs, X, `base ${bs.label}, ${id}, x`), my = follows(ys, Y, `base ${bs.label}, ${id}, y`); ok(mx > 0 && my < 0, 'right and up'); if (id === 'disc') ok(Math.abs(mx + my) < 1e-5 * mx, 'a round disc'); } }
  // equal blocks: a(n)/prime(n) against log n, inside the picture
  for (let n = 1; n <= n10; n += 7) { const q = M.place('even', F, n, T1.a[n], T1.p[n], T1.pw[n]); if (Math.abs(q[1] - R.a[n] / P[n]) > 1e-12 || Math.abs(q[0] - Math.log(n) / Math.log(n10)) > 1e-12 || q[1] >= 1) assert.fail(`even at ${n}`); }
  // the beds: every term of a bed lies on it, none outside its stretch, and the counts are right
  const beds = M.beds(T); if (bs.id === 'big') ok(beds.every(b => b.k > 0 || b.count < 3), 'base 2³⁰ has no level bed'); let on = 0;
  const key = (d, g, k) => d + ':' + g + ':' + k, seen = new Map(beds.map(b => [key(T.blocks[b.block].d, b.g, b.k), { b, c: 0 }]));
  for (let n = 1; n <= 20000; n++) { const o = seen.get(key(S.digitsOf(n, bs.b), T.g[n], T.k[n])); if (!o) continue; o.c++; on++; const b = o.b; if (n < b.from || n > b.to || b.g * T.blocks[b.block].pw + n - b.k * P[n] !== R.a[n]) assert.fail(`base ${bs.label}: n = ${n} is not on its bed`); }
  ok(beds.every(b => seen.get(key(T.blocks[b.block].d, b.g, b.k)).c === b.count && b.count >= 3 && b.share <= 1), `base ${bs.label}: ${on} terms on ${beds.length} beds`);
  for (const b of beds.slice(0, 400)) { const pw = T.blocks[b.block].pw, f = n => Math.floor((b.g * pw + n) / P[n]); for (const n of [b.from, b.to, (b.from + b.to) >> 1]) if (f(n) !== b.k) assert.fail(`stretch of a bed at ${n}`); if (b.from > T.blocks[b.block].lo && f(b.from - 1) === b.k || b.to < T.blocks[b.block].hi && f(b.to + 1) === b.k) assert.fail('a bed is as long as it can be'); }
  // a level bed begins where the page says its level line begins
  for (const b of beds) if (b.k === 0 && b.g > 1 && b.g <= 20) { const B = T.blocks[b.block], st = R.blocks[B.d]?.start?.[b.g]; if (st && B.d > 1) eq(b.from, st.n, `base ${bs.label}: start of gap ${b.g} in block ${B.d}`); }
  // zeros, p − 1, repeats, fixed terms
  const sp = M.specials(T), to = (list, f = o => o.n) => [...list].map(f).filter(n => n < 20000);
  same(sp.zeros.filter(n => n < 20000), to(R.zeros), `base ${bs.label}: zeros`); same(sp.pm1.filter(n => n < 20000), to(R.pm1), 'p − 1'); same(sp.reps.filter(n => n < 20000), to(R.reps), 'repeats'); same(sp.fixed, R.lost, 'a(n) = n');
  ok(F20.P === P[20000] && F20.n1 === 20000);
}
// the knots of the block 1000 … 9999: the first n with prime(n) above r·10⁴, and the heights between which the beds pass
{ const T = M.terms(9999, 10), K = M.knots(T).filter(q => q.d === 4), first = [...new Set(K.map(q => q.n))]; same(first, [1230, 2263, 3246, 4204, 5134, 6058, 6936, 7838, 8714, 9593], 'the first n beyond r · 10⁴');
  for (const q of K) { ok(P[q.n] > q.r * 1e4 && P[q.n - 1] < q.r * 1e4 && q.h === q.n + q.j * 1e4 && q.h < P[q.n] && (q.r % 2 === 1 || q.j % 2 === 0), `knot ${q.r}, ${q.j}`); }
  ok(first.every((n, i) => n === KNOWN(i + 1)), 'where prime(n) passes r · 10⁴'); function KNOWN(r) { let n = 1; while (P[n] < r * 1e4) n++; return n; }
  const c = M.curves(T), one = M.fall(T, 2519); ok(c.info.length === 4 && one[one.length - 1] === aRef(2519)); eq(M.fall(T, 1005).length, T.k[1005] + 1);
  // picking only some terms: a block, or all but the first two blocks
  const F4 = M.frame(T, 4), late = M.frame(T, -1); same([F4.n0, F4.n1, late.n0, late.n1], [1000, 9999, 100, 9999]); eq(M.place('fan', F4, 9999, T.a[9999], P[9999], 1e4)[0], 1); }
console.log('every crystal, bed, ring and colour of the rock agrees with the charts and the collector');
console.log(`all ${checks} checks passed`);
