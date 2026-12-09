// Recompute every number quoted on the page, independently of the page's own helpers where practical.
// node test.mjs            sieves the primes below 10^8 (about five seconds)
// node test.mjs --full     sieves the primes below 10^9 (about a minute)
// node test.mjs --limit=N  any other bound, at least 10^7
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,GAP_2_64,VMAX,valuesCompleteFrom,mulmod,aDirect,branchOf,deficit,closedForm,makeSieve,makeCollector,compute,singular,gapModel,multiplicities,gapFromTerm};', sandbox);
const S = sandbox.S, { OEIS } = S;
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
let checks = 0; const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : process.argv.includes('--full') ? 1e9 : 1e8;
assert.ok(LIMIT >= 1e7, 'the limit must be at least 10^7');

// --- Independent reference: a plain sieve and the definition in BigInt.
const REF = 3_000_000, KEEP = 200_000;
const comp = new Uint8Array(REF + 1), P = [0];           // P[n] = prime(n)
for (let i = 2; i <= REF; i++) { if (!comp[i]) { P.push(i); for (let j = i * i; j <= REF; j += i) comp[j] = 1; } }
const def = n => Number((BigInt(P[n]) * BigInt(P[n + 1]) + 1n) % BigInt(P[n] + P[n + 1]));
const A212769 = n => Number((BigInt(P[n]) * BigInt(P[n + 1])) % BigInt(P[n] + P[n + 1]));
ok(P.length > KEEP + 2);

const t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`sieved ${(C.n + 1).toLocaleString('en-US')} primes below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const KNOWN_PI = { 1e7: 664579, 1e8: 5761455, 1e9: 50847534 };
if (KNOWN_PI[LIMIT]) eq(C.n + 1, KNOWN_PI[LIMIT], 'pi(limit)');

// --- 01: the listed terms, the collector against the definition.
eq(OEIS.A345366.length, 63);
OEIS.A345366.forEach((v, i) => eq(def(i + 1), v, `A345366(${i + 1})`));
OEIS.A212769.forEach((v, i) => eq(A212769(i + 1), v, `A212769(${i + 1})`));
for (let n = 1; n <= KEEP; n++) {
  if (C.p[n] !== P[n] || C.g[n] !== P[n + 1] - P[n] || C.a[n] !== def(n)) assert.fail(`collector differs from the definition at n = ${n}`);
  // the shift: a(n) = (A212769(n) + 1) mod (p + q), and = A212769(n) + 1 off the twins
  const s = P[n] + P[n + 1], b = A212769(n);
  if ((b + 1) % s !== def(n)) assert.fail(`shift fails at ${n}`);
  if ((P[n + 1] - P[n] === 2) !== (b + 1 === s)) assert.fail(`A212769 = p + q − 1 off the twins at ${n}`);
  if (n >= 2 && (P[n + 1] - P[n] !== 2) && def(n) !== b + 1) assert.fail(`a ≠ A212769 + 1 at ${n}`);
  // (1 − p²) mod (p + q)
  if (Number(((1n - BigInt(P[n]) ** 2n) % BigInt(s) + BigInt(s)) % BigInt(s)) !== def(n)) assert.fail(`(1 − p²) fails at ${n}`);
}
checks += 5;
eq(def(1), 2); quoted('a(1) = 7 mod 5 = 2');
// the listed related entries
const isP = x => x >= 2 && !comp[x];
const nextP = p => { let q = p + 1; while (!isP(q)) q++; return q; };
OEIS.A098059.forEach(p => { eq((nextP(p) - p) % 4, 0, `A098059 ${p}`); });
OEIS.A098058.forEach(p => { ok((nextP(p) - p) % 4 !== 0, `A098058 ${p}`); });
OEIS.A029707.forEach(k => { eq(P[k + 1] - P[k], 2); eq(def(k), 0); });
// the first table: the closed form column
for (let n = 2; n <= 20; n++) eq(S.closedForm(P[n], P[n + 1]), def(n));

// --- 02: the closed form everywhere below the limit, the worst (g/2)²/p.
eq(C.failDirect, 0, 'closed form'); eq(C.failAlt, 0, '(1 − p²) mod (p + q)'); eq(C.failShift, 0, 'shift'); eq(C.zerosOffTwins, 0, 'zeros = twins');
eq(C.worst.p, 7); eq(C.worst.g, 4); eq(C.worst.ratio.toFixed(4), '0.5714');
// exact check of mulmod against BigInt on large arguments
for (let i = 0; i < 20000; i++) {
  const m = Math.floor(Math.random() * 2 ** 34) + 2, x = Math.floor(Math.random() * m), y = Math.floor(Math.random() * m);
  if (S.mulmod(x, y, m) !== Number(BigInt(x) * BigInt(y) % BigInt(m))) assert.fail('mulmod');
}
checks++;
// the derivation: both conditions hold when k² ≤ p, and the closed form matches the brief's (r + 1 − k²) mod 2c
for (let n = 2; n <= KEEP; n++) {
  const p = P[n], q = P[n + 1], k = (q - p) / 2, c = p + k, r = c % 2 ? c : 0;
  if (((r + 1 - k * k) % (2 * c) + 2 * c) % (2 * c) !== def(n)) assert.fail(`brief's formula fails at ${n}`);
  if ((c % 2 === 1) !== ((q - p) % 4 === 0)) assert.fail('midpoint parity');
}
checks += 2;
for (let p = 3; p < 2e6; p += 2) for (let k = 1; k * k <= p; k++) {
  if (k % 2 && (k - 1) ** 2 > 2 * p + 2) assert.fail('top condition'); if (k % 2 === 0 && k * (k - 1) > p + 1) assert.fail('middle condition');
}
checks++;
eq(775 ** 2, 600625); eq(S.GAP_2_64 / 2, 775); quoted('k ≤ 775 and k² ≤ 600,625 < p');
// Andrica: g < 2√p + 1 with g = 2k even gives k(k − 1) < p and (k − 1)² < p
for (let p = 3; p < 1e6; p += 2) { const kmax = Math.ceil(Math.sqrt(p) + 0.5) - 1; if (kmax * (kmax - 1) > p + 1 || (kmax - 1) ** 2 > 2 * p + 2) assert.fail('Andrica suffices'); }
checks++;
// Israel's formulas on A212769
for (let n = 2; n <= KEEP; n++) {
  const p = P[n], g = P[n + 1] - p;
  if (g % 4 === 2) { const j = (g - 2) / 4; if (j * j <= p / 2 && A212769(n) !== 2 * p - 4 * j * j + 1) assert.fail('Israel 1'); }
  else { const j = g / 4; if (4 * j * j + 2 * j < p && A212769(n) !== p - 4 * j * j + 2 * j) assert.fail('Israel 2'); }
}
checks++;

// --- 03: the gap table. Counts of each gap below 10^8, from the reference where possible.
if (LIMIT === 1e8) {
  eq(C.gaps[6].count, 768752); eq(C.gaps[2].count, 440312); eq(C.gaps.length - 1, 220);
}
for (let g = 2; g <= 36; g += 2) { let first = 0; for (let n = 2; n < P.length - 1; n++) if (P[n + 1] - P[n] === g) { first = P[n]; break; } if (first) eq(C.gaps[g].firstP, first, `first gap ${g}`); }
let most = 0; for (let g = 2; g < C.gaps.length; g += 2) if (C.gaps[g] && C.gaps[g].count > C.gaps[most || 2].count) most = g; eq(most || 2, 6, 'gap 6 most common');
ok(html.includes('Gaps of 6 are the most common at this size'));

// --- 04: shares by decade, the model.
const shares = {};
for (const D of C.decades) if (D) { const m = S.gapModel(D.gapSum / D.count); shares[D.j] = { mid: D.middle / D.count, twin: D.twin / D.count, model: m }; }
// recount the shares below 3·10^6 from the reference
for (const j of [2, 3, 4, 5]) {
  let c = 0, mid = 0, tw = 0; for (let n = 2; n < P.length - 1; n++) { const p = P[n]; if (p >= 10 ** j && p < 10 ** (j + 1)) { c++; const g = P[n + 1] - p; if (g === 2) tw++; else if (g % 4 === 0) mid++; } }
  eq(C.decades[j].count, c); eq(C.decades[j].middle, mid); eq(C.decades[j].twin, tw);
}
const err = Math.max(...Object.entries(shares).filter(([j]) => j >= 4).map(([, s]) => Math.abs(s.mid - s.model.middle)));
ok(err < 0.006, `model error ${err}`);
console.log('model error from 10^4:', err.toFixed(4));
for (const [j, s] of Object.entries(shares)) console.log(j, 'middle', s.mid.toFixed(4), 'model', s.model.middle.toFixed(4), 'twin', s.twin.toFixed(4), 'model twin', s.model.twin.toFixed(4), 'ratio', (s.model.twin / s.twin).toFixed(3));
if (shares[7]) {  // the page's sentence is about the row from 10^7, present from a bound of 10^8 on
  const r7 = shares[7].model.twin / shares[7].twin; ok(r7 > 1.14 && r7 < 1.19, 'about a sixth too many twins near 10^7');
  ok(Math.abs(shares[7].mid - shares[7].model.middle) < 0.005, 'within half a percentage point near 10^7');
}
quoted('about a sixth too many near 107'); quoted('within about half a percentage point');
// heuristic limit: S(h) averages the same over h ≡ 0 and h ≡ 2 (mod 4)
{ let s0 = 0, s2 = 0; for (let h = 2; h <= 400000; h += 2) { if (h % 4) s2 += S.singular(h); else s0 += S.singular(h); } ok(Math.abs(s0 / s2 - 1) < 0.01, `S averages ${s0 / s2}`); }
{ const m = S.gapModel(200); ok(Math.abs(m.middle - 0.5) < 0.02, `model at mean gap 200: ${m.middle}`); }

// --- 05: parity, zeros, values.
eq(C.odd, 0); eq(C.topNot4, 0);
ok(C.middleMod4[0] > 0 && C.middleMod4[1] > 0, 'both residues on the middle branch');
ok(C.valuesComplete(), 'values complete');
// independent value count from the reference primes (values below 10^6 come from p below 1,599,850)
eq(S.valuesCompleteFrom, 1599850); ok(P[P.length - 1] > S.valuesCompleteFrom);
const mult = new Map(); let terms6 = 0;
for (let n = 1; n < P.length - 1; n++) { const v = def(n); if (v < 1e6) { mult.set(v, (mult.get(v) || 0) + 1); if (v > 0) terms6++; } }
eq(terms6, C.termsBelow[6]);
const M = S.multiplicities(C.mult), distinct = [...mult.keys()].filter(v => v > 0).length;
let distinctPage = 0; for (const m in M) distinctPage += M[m].count; eq(distinctPage, distinct);
const byM = {}; for (const [v, m] of mult) if (v > 0) { const o = byM[m] || (byM[m] = { count: 0, first: v }); o.count++; if (v < o.first) o.first = v; }
same(Object.keys(byM).sort(), Object.keys(M).sort(), 'multiplicities');
for (const m in byM) { eq(M[m].count, byM[m].count); eq(M[m].first, byM[m].first); }
const firsts = Object.keys(byM).map(Number).sort((a, b) => a - b).map(m => byM[m].first);
same(firsts, [2, 78, 348, 14628, 251472], 'smallest value per multiplicity'); quoted('2, 78, 348, 14628, 251472');
eq(Math.max(...Object.keys(byM).map(Number)), 5);
console.log('distinct nonzero values below 10^6:', distinct, (distinct / 499999 * 100).toFixed(1) + ' %');
for (const j of [2, 3, 4, 5]) { let c = 0; for (const v of mult.keys()) if (v > 0 && v <= 10 ** j) c++; console.log(`  ≤ 10^${j}:`, c, (c / (10 ** j / 2) * 100).toFixed(1) + ' %'); }
// shares fall
{ const sh = [2, 3, 4, 5].map(j => { let c = 0; for (const v of mult.keys()) if (v > 0 && v <= 10 ** j) c++; return c / (10 ** j / 2); }); ok(sh.every((x, i) => !i || x < sh[i - 1]), 'shares fall'); }
// each value at most once per gap size (below the reference)
{ const seen = new Set(); for (let n = 2; n < P.length - 1; n++) { const key = def(n) + ':' + (P[n + 1] - P[n]); if (def(n) > 0 && seen.has(key)) assert.fail('value twice for one gap'); seen.add(key); } checks++; }
// value 2 only at n = 1
eq(mult.get(2), 1);
// the heuristic example: v = p − 1 = 2p′ − 2
{ let found = 0; for (let n = 2; n < P.length - 1 && found < 3; n++) { const p = P[n]; if (P[n + 1] - p !== 4) continue; const pp = (p + 1) / 2; if (Number.isInteger(pp) && isP(pp) && nextP(pp) === pp + 6) found++; } ok(found >= 3, 'v = p − 1 = 2p′ − 2 examples exist'); }
quoted('v = p − 1 = 2p′ − 2');
// a(n) ≥ √p + 1 when k² ≤ p
for (let n = 2; n <= KEEP; n++) if (P[n + 1] - P[n] > 2 && def(n) < Math.sqrt(P[n]) + 1) assert.fail('lower bound');
checks++;

function same(a, b, m) { assert.equal(JSON.stringify(Array.from(a)), JSON.stringify(Array.from(b)), m); checks++; }
// --- Residues modulo 3, 6 and 12, and the gap read back, on the reference primes with the definition in BigInt.
{
  const isqrt = x => { let r = BigInt(Math.floor(Math.sqrt(Number(x)))); while (r * r > x) r--; while ((r + 1n) * (r + 1n) <= x) r++; return r; };
  let two = 0, g6 = 0; const top12 = new Set(), mid12 = new Set(), r5 = new Set(), r7 = new Set();
  for (let n = 2; n <= KEEP; n++) {
    const p = P[n], g = P[n + 1] - p, k = g / 2, v = def(n), br = S.branchOf(g);
    if (v % 3 === 1) assert.fail(`a(${n}) ≡ 1 (mod 3)`);
    if (v % 6 !== 0 && v % 6 !== 2) assert.fail('mod 6');
    if (g % 6 === 0) g6++;
    if (v % 3 === 2) { two++; if (g % 6) assert.fail(`≡ 2 (mod 3) at a gap not divisible by 6, n = ${n}`); }
    if (p > 3 && g % 6 === 0 && (v % 3 === 2) !== (br === 2 ? p % 3 === 2 : p % 3 === 1)) assert.fail(`the table of cases at n = ${n}`);
    if (p > 3 && g % 6 !== 0 && k % 3 !== (3 - p % 3) % 3) assert.fail('k ≡ −p when 3 does not divide g');
    if (br === 2) top12.add(v % 12); if (br === 1) mid12.add(v % 12);
    r5.add(v % 5); r7.add(v % 7);
    // the branch from the size of the term, and the gap from the two formulas
    if (br === 2 && !(v >= p + 2)) assert.fail('top branch ≥ p + 2'); if (br === 1 && !(v <= p - 1)) assert.fail('middle branch ≤ p − 1');
    const back = v === 0 ? 2 : v > p + 1 ? 2 + 2 * Number(isqrt(BigInt(2 * p + 2 - v))) : 1 + Number(isqrt(BigInt(4 * p + 5 - 4 * v)));
    if (back !== g || S.gapFromTerm(p, v) !== g) assert.fail(`gap read back at n = ${n}`);
  }
  checks += 6;
  eq([...top12].sort((a, b) => a - b).join(), '0,8'); eq([...mid12].sort((a, b) => a - b).join(), '0,2,6,8'); eq(r5.size, 5); eq(r7.size, 7);
  ok(Math.abs(two / g6 - 0.5) < 0.01, `half of the gaps divisible by 6 give ≡ 2: ${two / g6}`);
  eq([def(1), def(2), def(3)].join(', '), '2, 0, 0'); quoted('The first terms, 2, 0, 0, fit as well.');
  quoted('every term is ≡ 0 or 2 (mod 6)'); quoted('on the top branch ≡ 0 or 8 (mod 12), on the middle branch ≡ 0, 2, 6 or 8 (mod 12)'); quoted('Modulo 5 and 7 nothing is excluded');
  quoted('g = 2 + 2·√(2p + 2 − a(n))'); quoted('g = 1 + √(4p + 5 − 4·a(n))');
  eq(C.failInverse, 0); eq(C.mod3[1], 0); eq(C.twoOff6, 0); eq(C.bad12, 0); ok(Math.abs(C.mod3[2] / C.gap6 - 0.5) < 0.002);
  // the allowed values: v ≡ 0 or 2 (mod 6); none of the others is hit
  if (C.valuesComplete()) {
    let hit = 0, allowed = 0; for (let i = 1; i < S.VMAX / 2; i++) { const v = 2 * i; if (v % 6 !== 4) allowed++; if (C.mult[i]) { hit++; if (v % 6 === 4) assert.fail(`value ${v} occurs`); } }
    eq(allowed, Math.floor((S.VMAX - 2) / 6) + Math.floor((S.VMAX - 4) / 6) + 1); eq(allowed, 333333);
    console.log(`values below 10^6: ${hit} of ${allowed} allowed (${(100 * hit / allowed).toFixed(1)} %)`);
  }
  // what the entry has (fetched December 2026): the cross-references A212769 and A029707, no relation and no formula
  quoted('It also lists A212769 and A029707'); quoted('(A212769 and A029707 are there already)');
}
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e7", "1e8", "1e9"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "1e9", "1000000000", "1,000,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "12000000"].map(pick)) === J(["1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "1e9", "1e9", "1e9", "1e7", "1e9", "1e7", "1e7", "1e7", "1e7", "1e7"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
console.log(`all ${checks} checks passed`);
