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
vm.runInContext(shared + '\n;globalThis.S={OEIS,OFFLINE,gcdInv,mulmod,makeSieve,makeCollector,compute,singular,gapWeights,decadeModel,cipolla,HBINS,KMAX};', sandbox);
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
  quoted(`The terms for m = ${newTerms.slice(0, -1).join(', ')} and ${newTerms[newTerms.length - 1]} are new`);
  const maxE = Math.max(...Object.keys(OFFLINE.pi).map(Number)); quoted(`π(10k) for k ≤ ${maxE}`);
  ok(OFFLINE.limit === 2 ** 41); quoted('below 241 ≈ 2.2·1012, all 80,316,571,436 of them');
  eq(OFFLINE.primesBelowLimit, 80316571436, 'π(2^41) (A007053)');
  ok(!OFFLINE.terms.some(t => t.m === 14), 'no term for m = 14 below 2^41'); quoted('so A343496(14) > 80,316,571,436');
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

console.log(`all ${checks} checks passed`);
