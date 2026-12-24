// Simulate the circle directly, person by person and count by count, and compare every formula of the page with it;
// check the OEIS terms, the presets, the numbers quoted in the text; run the whole page against a stub DOM,
// press its buttons and read its tooltips.
// node test.mjs      (about 5 s)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const names = 'OEIS,K3_OEIS,K4_OEIS,SHIP_SAFE,SHIP_RHYME,PRESETS,simulate,countPath,fullPath,survivor,survivorTable,j2closed,rotl,j2rec,survivorFast,elimChain,eliminated,elimRec,numbering,cycles,dSeq,owSurvivor,constK,owErrors,roundingDigits,restarts,mirror,firstOutIsOne,lcmRange,largestPrimeUpTo,kForPosition,leastK,runs,stepchildren,rng,hash01,bag,formation,autoFormation,seating,march,HATS,EXITS,SETS,ROLES,castMember,exitFor,SAY,numWord,makeVoice,STAGE_DEFAULTS,STAGE_RANGES,STAGE_CHOICES,readSettings,writeSettings,SHOWS,MODELS,shapeOf';
const sandbox = vm.createContext({ console });
vm.runInContext(shared + `\n;globalThis.S={${names}};`, sandbox);
const S = sandbox.S, { OEIS } = S;
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const same = (a, b, m) => { assert.equal(Array.from(a).join(','), Array.from(b).join(','), m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const t0 = Date.now();

// ---------------------------------------------------------------- the reference: nothing but counting
// People 1..n stand in a circle. `first` is counted "one"; each count moves one living person on in direction dir (+1 clockwise);
// the k-th counted is removed; the next living person in that direction is "one". Returns the order of removal, the last person included.
function brute(n, k, first = 1, dir = 1) {
  const gone = new Array(n + 1).fill(false), order = [], next = p => { do { p = ((p - 1 + dir + n) % n) + 1; } while (gone[p]); return p; };
  let p = first;
  for (let left = n; left > 1; left--) { for (let c = 1; c < k; c++) p = next(p); gone[p] = true; order.push(p); p = next(p); }
  order.push(p); return order;
}
const J = (n, k) => brute(n, k)[n - 1];
eq(J(41, 3), 31); eq(brute(41, 3)[39], 16); eq(J(5, 2), 3); same(brute(5, 2), [2, 4, 1, 5, 3]);   // the example of Odlyzko and Wilf: 2, 4, 1, 5, 3
same(brute(41, 3).slice(0, 14), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 1]);

// ---------------------------------------------------------------- the page's simulation against the reference
for (let n = 1; n <= 70; n++) for (let k = 1; k <= 30; k++) {
  const b = brute(n, k), sim = S.simulate(n, k);
  if (b.join() !== sim.order.join()) assert.fail(`simulate(${n}, ${k})`);
  if (S.simulate(n, BigInt(k)).order.join() !== b.join()) assert.fail(`simulate(${n}, ${k}n)`);
  for (let i = 1; i <= n; i++) {
    if (sim.removedAt[b[i - 1]] !== i) assert.fail('removedAt');
    const m = n - i + 1; if (sim.eff[i - 1] !== ((k - 1) % m) + 1) assert.fail('eff');
    const path = S.countPath(sim, i), full = S.fullPath(sim, i);
    if (path.length !== sim.eff[i - 1] || path[0] !== sim.start[i - 1] || path[path.length - 1] !== b[i - 1]) assert.fail(`countPath(${n}, ${k}, ${i})`);
    if (full.length !== k || full[0] !== sim.start[i - 1] || full[k - 1] !== b[i - 1]) assert.fail(`fullPath(${n}, ${k}, ${i})`);
    if (i > 1 && sim.lap[i - 1] < sim.lap[i - 2]) assert.fail('laps increase');
  }
  if (sim.start[0] !== 1) assert.fail('person 1 is "one"');
  if (k <= n && b[0] !== k) assert.fail('the first person removed is person k');
}
checks += 6;
// laps: with k ≤ n the first lap removes k, 2k, …, floor(n/k)·k
for (const [n, k] of [[41, 3], [10, 3], [30, 9], [200, 7], [16, 2]]) { const sim = S.simulate(n, k), q = Math.floor(n / k); for (let i = 0; i < q; i++) { eq(sim.order[i], (i + 1) * k); eq(sim.lap[i], 1); } if (q < n - 1) ok(sim.lap[q] > 1); }

// ---------------------------------------------------------------- 02: k = 2
for (let n = 1; n <= 3000; n++) {
  const j = S.survivor(n, 2);
  if (n <= 300 && j !== J(n, 2)) assert.fail(`J(${n}, 2)`);
  if (S.j2closed(n) !== j || S.rotl(n) !== j || S.j2rec(n) !== j) assert.fail(`closed form at ${n}`);
  if (j % 2 !== 1) assert.fail('J(n, 2) is odd');
  if ((j === n) !== ((n & (n + 1)) === 0)) assert.fail('J(n, 2) = n exactly when n = 2^m − 1');
  if ((j === 1) !== ((n & (n - 1)) === 0)) assert.fail('J(n, 2) = 1 exactly at the powers of two');
  if (n > 1 && j !== (n % 2 ? 2 * S.survivor((n - 1) / 2, 2) + 1 : 2 * S.survivor(n / 2, 2) - 1)) assert.fail('recurrence');
}
checks += 6;
// the first lap: with n = 2j the first j removals are 2, 4, …, 2j and "one" is person 1 again; with n = 2j + 1 the next removal is person 1 and "one" is person 3
for (let n = 2; n <= 60; n++) { const sim = S.simulate(n, 2), j = Math.floor(n / 2); for (let i = 0; i < j; i++) eq(sim.order[i], 2 * i + 2); if (n % 2 === 0) { if (n > 2) eq(sim.start[j], 1); } else { eq(sim.order[j], 1); if (n > 3) eq(sim.start[j + 1], 3); } }
eq(S.j2closed(41), 19); eq(S.rotl(41), 19); eq((41).toString(2), '101001'); eq((19).toString(2), '10011'); eq(S.j2closed(13), 11); eq(S.j2closed(6), 5);
quoted('J(2j) = 2·J(j) − 1'); quoted('J(2j + 1) = 2·J(j) + 1,        J(1) = 1'); quoted('J(2^m + ℓ) = 2ℓ + 1');

// ---------------------------------------------------------------- 03: one person less
for (let k = 1; k <= 60; k++) { const T = S.survivorTable(150, k); let j1 = 1;
  for (let n = 1; n <= 150; n++) {
    if (n > 1) j1 = ((j1 + k - 1) % n) + 1;                                  // the 1-based form of the page
    const b = n <= 90 || k <= 12 ? J(n, k) : S.simulate(n, k).order[n - 1];
    if (S.survivor(n, k) !== b || T[n] !== b || j1 !== b) assert.fail(`recurrence at (${n}, ${k})`);
    // moving on by k, or wrapping to one of the places 1 … k − 1; place k is never safe when n ≥ k
    if (n > 1 && n >= k && !(T[n] === T[n - 1] + k || (T[n] <= k - 1 && T[n - 1] + k > n))) assert.fail(`sawtooth at (${n}, ${k})`);
    if (n >= k && k > 1 && T[n] === k) assert.fail('place k is safe');
  } }
checks += 3;
// the renumbering itself: the i-th person removed in a circle of n stands k places after the (i − 1)-th of a circle of n − 1 (positions from 0)
for (let n = 2; n <= 40; n++) for (let k = 1; k <= 15; k++) { const a = brute(n, k), b = brute(n - 1, k); if (a[0] - 1 !== (k - 1) % n) assert.fail('first'); for (let i = 2; i <= n; i++) if (a[i - 1] - 1 !== (b[i - 2] - 1 + k) % n) assert.fail(`renumbering (${n}, ${k}, ${i})`); }
checks++;
quoted('g(n, k) = (g(n − 1, k) + k) mod n            positions 0 … n − 1'); quoted('J(n, k) = ((J(n − 1, k) + k − 1) mod n) + 1  the same, 1-based');
// the table of section 01 quotes two rows
same([1, 2, 3, 4, 5, 6, 7, 8].map(n => J(n, 2)), [1, 1, 3, 1, 3, 5, 7, 1]); same([1, 2, 3, 4, 5, 6, 7, 8].map(n => J(n, 3)), [1, 2, 2, 1, 4, 1, 4, 7]);

// ---------------------------------------------------------------- 04: a lap at a time; 06: Odlyzko and Wilf
for (let k = 1; k <= 60; k++) { const T = S.survivorTable(600, k); for (let n = 1; n <= 600; n++) { if (S.survivorFast(n, k).J !== BigInt(T[n])) assert.fail(`survivorFast(${n}, ${k})`); if (k > 1 && S.owSurvivor(n, k).J !== BigInt(T[n])) assert.fail(`owSurvivor(${n}, ${k})`); } }
for (const k of [2, 3, 7, 100, 999]) for (const n of [10n ** 6n + 3n, 10n ** 18n, 10n ** 30n, 2n ** 100n - 1n, 987654321987654321987654321n]) { const a = S.survivorFast(n, k), b = S.owSurvivor(n, k); if (a.J !== b.J) assert.fail(`large n: (${n}, ${k})`); ok(a.J >= 1n && a.J <= n); ok(a.steps < 80 * k + 200, 'about k·ln n steps'); }
for (const n of [10n ** 30n, 2n ** 100n - 1n, 12345678901234567890n]) { const b = n.toString(2); eq(S.survivorFast(n, 2).J, BigInt('0b' + b.slice(1) + '1')); }
eq(S.survivorFast(10 ** 6, 3).J, BigInt(S.survivor(10 ** 6, 3))); eq(S.owSurvivor(10 ** 6, 7).J, BigInt(S.survivor(10 ** 6, 7)));
checks += 3;
same(S.dSeq(3, 10), [1, 2, 3, 5, 8, 12, 18, 27, 41, 62]); quoted('1, 2, 3, 5, 8, 12, 18, 27, 41, 62, …'); same(S.dSeq(2, 8), [1, 2, 4, 8, 16, 32, 64, 128]);
for (let k = 2; k <= 12; k++) { const d = S.dSeq(k, 80); for (let m = 1; m < 80; m++) { const K = BigInt(k), q = K * d[m - 1]; if (d[m] * (K - 1n) < q || (d[m] - 1n) * (K - 1n) >= q) assert.fail('ceiling'); } }
checks++;
// the backward rule and the D iteration are the same thing: D = k·n + 1 − N
for (const [n, k] of [[41, 3], [10, 3], [100, 7], [30, 9]]) { let N = k * n, D = 1; while (N > n) { N = Math.floor(k * (N - n - 1) / (k - 1)) + 1; D = Math.ceil(k * D / (k - 1)); eq(D, k * n + 1 - N); } eq(N, J(n, k)); }
// the constants
eq(S.constK(3, 40), S.K3_OEIS); eq(S.constK(4, 40), S.K4_OEIS); eq(S.constK(2, 20), '1.00000000000000000000');
ok(S.constK(3, 30).startsWith('1.6222705028')); quoted('K(3) = 1.6222705028…'); ok(S.constK(5, 12).startsWith('2.6872305827'));
quoted('0.8111…'); ok((Number(S.constK(3, 20)) / 2).toFixed(5) === '0.81114' && String(Number(S.constK(3, 20)) / 2).startsWith('0.8111'));
// Theorem 1 with exact integers: K lies in [D(M)·a^−M, (D(M) + k − 2)·a^−M), so for m < M:  D(m)·k^(M−m) ≤ (D(M) + k − 2)·(k−1)^(M−m)  and  (D(m) + k − 2)·k^(M−m) > D(M)·(k−1)^(M−m)
for (let k = 2; k <= 12; k++) { const M = 400, d = S.dSeq(k, M + 1), K = BigInt(k); for (let m = 0; m < 200; m++) { const e = BigInt(M - m); if (d[m] * K ** e > (d[M] + K - 2n) * (K - 1n) ** e) assert.fail('upper'); if (k > 2 && (d[m] + K - 2n) * K ** e <= d[M] * (K - 1n) ** e) assert.fail('lower'); } }
checks++;
for (const k of [3, 4, 5, 6, 7, 10]) { const { err, d } = S.owErrors(k, 301); eq(err.length, 301); ok(err.every(e => e >= 0 && e < k - 2 + 1e-9), `0 ≤ K·a^m − D(m) < k − 2 for k = ${k}`); ok(d[300] > 0n); if (k >= 4) ok(Math.max(...err) > 1, 'the error exceeds 1 for k ≥ 4'); }
{ const d = S.dSeq(3, 200), Kf = BigInt(S.constK(3, 60).replace('.', '')); for (let m = 0; m < 200; m++) if (Kf * 3n ** BigInt(m) / 2n ** BigInt(m) / 10n ** 60n !== d[m]) assert.fail('floor formula'); checks++; }
// the formula of A054995: J(n, 3) = 3n + 1 − A061419(j) with A061419(j) the least term > 2n
for (let n = 1; n <= 300; n++) { const t = S.dSeq(3, 40).find(x => x > 2n * BigInt(n)); if (3n * BigInt(n) + 1n - t !== BigInt(J(n, 3))) assert.fail('A054995 formula'); } checks++;
// rounding digits
for (const k of [3, 4, 5, 6, 7]) { const c = S.roundingDigits(k, 3000); eq(c.length, k - 1); eq(c.reduce((a, b) => a + b, 0), 3000); ok(c.every(x => Math.abs(x / 3000 - 1 / (k - 1)) < 0.05), `digits roughly equally frequent for k = ${k}: ${c}`); }
{ const d = S.dSeq(3, 3001); let odd = 0; for (let m = 0; m < 3000; m++) if (d[m] % 2n) odd++; eq(S.roundingDigits(3, 3000)[1], odd); }
// restarts of the sawtooth = first differences of D
for (let k = 2; k <= 9; k++) { const T = S.survivorTable(3000, k), r = new Set(S.restarts(k, 200).map(Number)); for (let n = k; n <= 3000; n++) if ((T[n] <= k - 1) !== r.has(n)) assert.fail(`restart (${n}, ${k})`); const d = S.dSeq(k, 61), rs = S.restarts(k, 60); for (let m = 0; m < 60; m++) if (rs[m] !== (d[m] + BigInt(k) - 2n) / BigInt(k - 1)) assert.fail('ceiling(D/(k − 1))'); }
checks += 2;
same(S.restarts(2, 8), [1, 2, 4, 8, 16, 32, 64, 128]); same(S.restarts(3, 11), [1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47]); quoted('1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47, …');
for (const n of OEIS.A005428.slice(0, 16)) ok(J(n, 3) <= 2); for (const n of OEIS.A005427.slice(0, 12)) ok(J(n, 4) <= 3);

// ---------------------------------------------------------------- 05: the order of removal
for (let n = 1; n <= 90; n++) for (let k = 2; k <= 20; k++) { const b = brute(n, k); for (let i = 1; i <= n; i++) { if (S.eliminated(n, k, i) !== b[i - 1]) assert.fail(`eliminated(${n}, ${k}, ${i})`); if (S.elimRec(n, k, i) !== b[i - 1]) assert.fail(`elimRec(${n}, ${k}, ${i})`); } }
for (let n = 1; n <= 30; n++) for (let i = 1; i <= n; i++) { eq(S.eliminated(n, 1, i), i); if (S.elimRec(n, 1, i) !== i) assert.fail('k = 1'); }
checks += 2;
// the numbering: person p carries rows[p]; the last number is k·(step); the chain of the backward rule is the row read backwards
for (let n = 2; n <= 14; n++) for (let k = 2; k <= 6; k++) {
  const { rows, sim } = S.numbering(n, k), all = [];
  for (let p = 1; p <= n; p++) { const r = rows[p], i = sim.removedAt[p]; eq(r[0], p); eq(r[r.length - 1], k * i); same(S.elimChain(n, k, i), [...r].reverse()); all.push(...r); for (let j = 0; j + 1 < r.length; j++) { if (r[j] % k === 0) assert.fail('a multiple of k is removed'); if (j && r[j] !== n + r[j - 1] - Math.floor(r[j - 1] / k)) assert.fail('N = n + x − floor(x/k)'); } }
  same(all.sort((a, b) => a - b), Array.from({ length: k * n }, (_, i) => i + 1));          // every number 1 … k·n is used once
}
// cycles
same(S.cycles([2, 3, 1, 4]), [3, 1]); same(S.cycles(brute(41, 3)), [23, 10, 4, 2, 2]); same(S.cycles(brute(41, 2)), [41]);
{ const single = (k, lim) => { const o = []; for (let n = 2; n <= lim; n++) if (S.cycles(brute(n, k)).length === 1) o.push(n); return o; };
  same(single(2, 134), OEIS.A163782); same(single(3, 200), OEIS.A163783.slice(0, 4));
  const isPrime = p => { for (let q = 2; q * q <= p; q++) if (p % q === 0) return false; return p > 1; }, order2 = p => { let x = 2, c = 1; while (x !== 1) { x = x * 2 % p; c++; } return c; };
  for (let n = 2; n <= 300; n++) { const p = 2 * n + 1; if ((isPrime(p) && order2(p) === p - 1) !== (S.cycles(brute(n, 2)).length === 1)) assert.fail(`A163782 criterion at ${n}`); } checks++; ok(isPrime(83) && order2(83) === 82); }

// ---------------------------------------------------------------- 08: variants
for (const [n, k, a, b, c] of [[41, 3, 31, 16, 35], [41, 2, 19, 35, 3], [30, 9, 21, 20, 3], [100, 7, 50, 39, 20], [1000, 3, 604, 226, 706], [10, 3, 4, 10, 5]]) { const o = brute(n, k); same([o[n - 1], o[n - 2], o[n - 3]], [a, b, c]); same([n, n - 1, n - 2].map(i => S.eliminated(n, k, i)), [a, b, c]); }
// any place can be made safe
for (let n = 1; n <= 44; n++) { const p = S.largestPrimeUpTo(n); if (n > 1) ok(2 * p > n && p <= n, 'Bertrand'); for (let j = 1; j <= n; j++) { const k = S.kForPosition(n, j); if (k < 1n || S.simulate(n, k).order[n - 1] !== j) assert.fail(`kForPosition(${n}, ${j})`); } }
for (let n = 1; n <= 12; n++) { const L = Number(S.lcmRange(1, n)); eq(J(n, 1), n); if (L <= 30000) { eq(S.survivor(n, L), 1); for (let k = 1; k <= 40; k++) if (S.survivor(n, k) !== S.survivor(n, k + L)) assert.fail('period lcm(1..n)'); } }
eq(S.lcmRange(1, 10), 2520n); eq(S.lcmRange(16, 30), 2329089562800n);
for (let n = 1; n <= 15; n++) { const o = S.simulate(2 * n, S.lcmRange(n + 1, 2 * n)).order; same(o.slice(0, n), Array.from({ length: n }, (_, i) => 2 * n - i)); }
{ const { least, found } = S.leastK(41, 5000); eq(found, 41); eq(least[31], 3); eq(least[41], 1); eq(least[19], 2); eq(Math.max(...least), 161); eq(least[33], 161); for (let j = 1; j <= 41; j++) eq(J(41, least[j]), j); }
for (let n = 2; n <= 60; n++) eq(S.leastK(n, 100000).found, n);
// conventions
for (let n = 2; n <= 40; n++) for (let k = 1; k <= 14; k++) {
  const j = J(n, k);
  if (brute(n, k, 1, -1)[n - 1] !== S.mirror(n, j)) assert.fail('anticlockwise');
  const first = ((1 - (k - 1)) % n + n - 1) % n + 1, o = brute(n, k, ((1 - k) % n + n) % n + 1);                 // start the count k − 1 places before person 1
  if (o[0] !== 1 || o[n - 1] !== S.firstOutIsOne(n, k, j)) assert.fail(`person 1 removed first (${n}, ${k})`);
}
checks += 2;
same(brute(10, 2, 10), [1, 3, 5, 7, 9, 2, 6, 10, 8, 4]); eq(S.firstOutIsOne(10, 2, J(10, 2)), 4); eq(S.firstOutIsOne(41, 3, 31), 29); eq(S.mirror(41, 31), 12); eq(J(41, 4), 11); eq(J(10, 3), 4);

// ---------------------------------------------------------------- presets and history
const preset = id => S.PRESETS.find(p => p.id === id);
eq(S.PRESETS.length, 7);
for (const p of S.PRESETS) { ok(p.n >= 1 && p.n <= 300 && p.k >= 1 && p.safe >= 1 && p.safe <= p.n, p.id); ok(html.includes('id="dP"')); }
{ const p = preset('josephus'); eq(p.n, 41); eq(p.k, 3); eq(p.safe, 2); eq(J(41, 3), 31); eq(brute(41, 3)[39], 16); quoted('person 31 is the last and person 16 the second last'); }
{ const p = preset('pow2'); eq(p.n, 16); eq(p.k, 2); eq(J(16, 2), 1); }
{ const p = preset('pow2plus'); eq(p.n, 19); eq(p.k, 2); eq(J(19, 2), 7); eq(19, 16 + 3); eq(2 * 3 + 1, 7); }
{ const p = preset('ten'); eq(J(p.n, p.k), 4); same(brute(10, 3), [3, 6, 9, 2, 7, 1, 8, 5, 10, 4]); }
{ const p = preset('large'); eq(J(p.n, p.k), S.survivor(200, 7)); eq(S.survivor(200, 7), Number(S.owSurvivor(200, 7).J)); }
{ // the ship: 15 + 15, every 9th. Ball's places and his rhyme.
  const p = preset('ship'); eq(p.n, 30); eq(p.k, 9); eq(p.safe, 15);
  const o = brute(30, 9), saved = o.slice(15).sort((a, b) => a - b); same(saved, S.SHIP_SAFE); same(saved, [1, 2, 3, 4, 10, 11, 13, 14, 15, 17, 20, 21, 25, 28, 29]);
  quoted('1, 2, 3, 4, 10, 11, 13, 14, 15, 17, 20, 21, 25, 28, 29'); quoted('4, 5, 2, 1, 3, 1, 1, 2, 2, 3, 1, 2, 2, 1');
  const groups = S.runs(30, new Set(saved)); same(groups.map(g => g[0]), [4, 5, 2, 1, 3, 1, 1, 2, 2, 3, 1, 2, 2, 1]); eq(groups[0][1], true);
  const vowels = [...S.SHIP_RHYME.toLowerCase()].map(c => 'aeiou'.indexOf(c) + 1).filter(Boolean); same(vowels, groups.map(g => g[0])); quoted('From numbers’ aid and art, never will fame depart'); }
{ // Jinkōki: every 10th of 30; 14 go, then the count turns round at the one who would be next
  const p = preset('stepchildren'); eq(p.n, 30); eq(p.k, 10); eq(p.safe, 15);
  const o = brute(30, 10), firstWife = new Set(o.slice(0, 15)), X = o[14], st = S.stepchildren();
  same([...st.firstWife].sort((a, b) => a - b), [...firstWife].sort((a, b) => a - b)); eq(st.X, X); eq(X, 14); same(st.gone, o.slice(0, 14));
  // independent: remove the 14, then count from X anticlockwise among the 16 left
  const gone = new Array(31).fill(false); for (const q of o.slice(0, 14)) gone[q] = true; const next = q => { do { q = ((q - 2 + 30) % 30) + 1; } while (gone[q]); return q; }; let q = X; const second = [];
  for (let left = 16; left > 1; left--) { for (let c = 1; c < 10; c++) q = next(q); gone[q] = true; second.push(q); q = next(q); }
  eq(q, X); eq(second.length, 15); ok(second.every(v => !firstWife.has(v)), 'only the stepmother\'s own children go'); same(st.second, second); eq(st.left, X);
  same(S.runs(30, firstWife).map(g => g[0]), [2, 1, 3, 5, 2, 2, 4, 1, 1, 3, 1, 2, 2, 1]); eq(S.runs(30, firstWife)[0][1], false); }
// Halbeisen and Hungerbühler's constant is K(3)/2: rounding gives A005428
{ const half = BigInt(S.constK(3, 60).replace('.', '')), S60 = 10n ** 60n; for (let m = 0; m < 30; m++) { const x2 = half * 3n ** BigInt(m) / 2n ** BigInt(m); /* = K·(3/2)^m·10^60; round(x/2) */ const r = (x2 + S60) / (2n * S60); eq(r, BigInt(OEIS.A005428[m])); } }
// Josephus: forty others, so 41; the siege lasted 47 days; these are quoted
quoted('he hid in a cave with forty others'); quoted('a siege of 47 days'); quoted('In 67 CE'); quoted('Jinkōki</em> of 1627'.replace(/<[^>]+>/g, ''));

// ---------------------------------------------------------------- 10: the OEIS terms, from the reference where possible
same(OEIS.A006257.slice(1), OEIS.A006257.slice(1).map((_, i) => J(i + 1, 2))); eq(OEIS.A006257[0], 0);
{ const tri = []; for (let n = 1; n <= 11; n++) for (let k = 1; k <= n; k++) tri.push(J(n, k)); same(OEIS.A032434, tri); }
same(OEIS.A054995, OEIS.A054995.map((_, i) => J(i + 1, 3))); same(OEIS.A088333, OEIS.A088333.map((_, i) => J(i + 1, 4))); same(OEIS.A181281, OEIS.A181281.map((_, i) => J(i + 1, 5)));
same(OEIS.A007495, OEIS.A007495.map((_, i) => J(i + 1, i + 1)));
{ const rows = []; for (let n = 1; n <= 8; n++) rows.push(...brute(n, 2)); same(OEIS.A321298, rows); }
{ const c = [1]; for (let i = 1; i < 30; i++) c.push(Math.ceil(c[i - 1] * 3 / 2)); same(OEIS.A061419, c); const f = [2]; for (let i = 1; i < 30; i++) f.push(Math.floor(f[i - 1] * 3 / 2)); same(OEIS.A061418, f); same(S.dSeq(3, 30), c); same(f, c.map(x => x + 1));
  same(OEIS.A005428, c.map((x, i) => Math.ceil(c[i] / 2))); same(OEIS.A005428.slice(0, 29), f.slice(1).map((x, i) => x - f[i])); same(OEIS.A073941, [1, ...OEIS.A005428.slice(0, 29)]);
  // A005428 by its own definition: a(n) = ceiling((1 + sum of the preceding terms)/2), a(0) = 1
  const a = [1]; let sum = 1; for (let i = 1; i < 30; i++) { a.push(Math.ceil((1 + sum) / 2)); sum += a[i]; } same(OEIS.A005428, a); }
{ const T = S.survivorTable(47000, 3), one = [], two = []; for (let n = 1; n <= 47000; n++) { if (T[n] === 1) one.push(n); if (T[n] === 2) two.push(n); } same(OEIS.A081614, one.slice(0, 14)); same(OEIS.A081615, [1, ...two.slice(0, 13)]);
  same([...one, ...two].sort((a, b) => a - b).slice(0, 26), [...new Set(OEIS.A005428)].slice(0, 26)); }
{ const T = S.survivorTable(4000, 4), r = []; for (let n = 5; n <= 4000; n++) if (T[n] <= 3) r.push(n); same(OEIS.A005427, r.slice(0, 24)); same(OEIS.A005427, S.restarts(4, 31).slice(7)); }
{ const r = [2]; for (let i = 1; i < 24; i++) r.push(Math.round(4 * r[i - 1] / 3)); same(OEIS.A390254, r); same(OEIS.A390254, S.dSeq(4, 24).map(x => Number(x) + 1)); }

// ---------------------------------------------------------------- the stage: everything of it that needs no browser
{
  const a = S.rng(7), b = S.rng(7), many = Array.from({ length: 5000 }, a); same(many.slice(0, 9), Array.from({ length: 9 }, b)); ok(many.every(x => x >= 0 && x < 1)); ok(Math.abs(many.reduce((p, q) => p + q) / 5000 - .5) < .02);
  // a bag empties before anything comes back, and never repeats a line directly
  const items = [...'abcdefg'], draw = S.bag(items, S.rng(3)), got = Array.from({ length: 700 }, draw); for (let i = 0; i < 700; i += 7) eq(new Set(got.slice(i, i + 7)).size, 7); ok(got.every((x, i) => !got.slice(Math.max(0, i - 2), i).includes(x)), 'nothing comes back at once');
}
for (const kind of ['circle', 'spiral', 'bowl']) for (const m of [1, 2, 5, 41, 72, 300, 1500]) {   // room for everybody, seat 0 at the top, clockwise
  const f = S.formation(m, kind), s = f.seats; eq(s.length, m); ok(s.every(q => [q.x, q.y, q.z].every(Number.isFinite) && Math.hypot(q.x, q.z) <= f.R + 1e-9)); ok(Math.abs(s[0].x) < 1e-9 && s[0].z < 0);
  let least = 9; for (let i = 0; i < Math.min(m, 400); i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(s[i].x - s[j].x, s[i].z - s[j].z)); ok(least > .8, `${kind} of ${m}: ${least} apart`);
  if (m > 4) ok(s[1].x > 0, 'clockwise from above');
}
for (const [n, k] of [[41, 3], [32, 2], [10, 3], [13, 5], [7, 9]]) { const sim = S.simulate(n, k), o = brute(n, k);
  for (let s = 0; s < n; s++) { const alive = Array.from({ length: n }, (_, i) => i + 1).filter(p => !o.slice(0, s).includes(p));
    same(S.seating(sim, s, 'gaps').people, Array.from({ length: n }, (_, i) => i + 1)); same([...S.seating(sim, s, 'each').people].sort((p, q) => p - q), alive);
    if (s < n - 1) { const turned = S.seating(sim, s, 'turn').people; same([...turned].sort((p, q) => p - q), alive); eq(turned[0], sim.start[s], '“one” stands at the top'); eq(turned.indexOf(o[n - 1]) + 1, J(n - s, k), 'section 03: the last one has the number J of the smaller circle'); } } }
// one lap with k = 2 halves the circle, and the march gives the safe place
{ const sim = S.simulate(32, 2); for (let l = 0, s = 0, m = 32; m > 1; l++, m /= 2) { eq(S.seating(sim, s, 'lap').people.length, m); s += m / 2; } }
for (let n = 1; n <= 300; n++) { const m = S.march(n); eq(parseInt(m.from, 2), n); eq(parseInt(m.to, 2), J(n, 2)); }
// the cast: the same seed gives the same people; everybody has a name and a job; every exit exists
for (const set of S.SETS) { ok(set.exits.length >= 3); for (const e of set.exits) ok(S.EXITS.some(q => q[0] === e), e); ok(S.MODELS[set.cast], set.cast); ok(S.SAY.open[set.id] && S.ROLES[set.id].length >= 10);
  const names = new Set(); for (let p = 1; p <= 60; p++) { const c = S.castMember(7, set.id, p); eq(JSON.stringify(c), JSON.stringify(S.castMember(7, set.id, p))); ok(c.name && c.role && c.hat >= -1 && c.hat < S.HATS.length); names.add(c.name + c.role); } ok(names.size >= (set.id === 'floe' ? 12 : 40), `${set.id}: ${names.size} different people`);
  let prev = ''; const seen = new Set(); for (let s = 1; s <= 200; s++) { const e = S.exitFor(7, set, s, 'mixed'); ok(set.exits.includes(e)); seen.add(e); prev = e; } eq(seen.size, set.exits.length, 'every exit of the scene is used'); eq(S.exitFor(7, set, 5, 'swan'), 'swan'); }
// the lines: every field is filled in, nothing is said twice in one list, and nothing comes back soon
{ const lists = [...Object.values(S.SAY.go), ...Object.values(S.SAY.last), S.SAY.zero, S.SAY.wise, S.SAY.poke, S.SAY.obit, S.SAY.win], all = lists.flat(); eq(new Set(all).size, all.length); ok(all.length > 150);
  for (const [e] of S.EXITS) ok(S.SAY.go[e] && S.SAY.go[e].length >= 3, e);
  for (const set of S.SETS) { const v = S.makeVoice(7, set.id), c = { n: 'Mx Moth', k: 3, left: 5, p: 12, J: 31 }, last = []; for (let i = 0; i < 60; i++) { for (const line of [v.go(S.EXITS[i % 11][0], c), v.last(c), v.zero(c), v.wise(c), v.poke(c), v.obit(c), v.win(c)]) ok(line.length > 2 && !/[{}]|undefined/.test(line), line); last.push(v.last(c)); } eq(new Set(last.slice(0, 10)).size, 10); ok(last.every((x, i) => !i || x !== last[i - 1])); } }
// settings: what is written is read back; nonsense is refused; the programmes hold known names only
{ const plain = o => JSON.stringify(o), D = S.STAGE_DEFAULTS; eq(S.writeSettings(D).length, 0, 'the defaults need no address');
  for (const key in D) { const v = S.STAGE_CHOICES[key] ? S.STAGE_CHOICES[key].at(-1) : typeof D[key] === 'boolean' ? !D[key] : S.STAGE_RANGES[key][1], o = { ...D, [key]: v }, w = new Map(S.writeSettings(o)); eq(plain(S.readSettings(k => w.get(k))), plain(o), key); }
  eq(plain(S.readSettings(() => 'nonsense')), plain(D)); eq(S.readSettings(k => k === 'zoom' ? '9999' : null).zoom, S.STAGE_RANGES.zoom[1]);
  eq(new Set(S.SHOWS.map(s => s.id)).size, S.SHOWS.length); for (const s of S.SHOWS) { ok(s.n >= 1 && s.n <= 3000 && s.k >= 1); for (const key in s.o) ok(S.STAGE_CHOICES[key] ? S.STAGE_CHOICES[key].includes(s.o[key]) : key in D, `${s.id}: ${key}`); } }
// the shapes: closed surfaces with outward normals, no empty model
for (const key of ['clerk', 'robot', 'penguin', 'sheep', 'gnome', 'cannon', 'hook', 'plinth', 'sash:clerk', ...S.HATS]) { const m = S.shapeOf(key, key === 'hook' ? .05 : .06), n = m.pos.length / 3, edges = new Set(); ok(m.idx.length > 300, `${key} is empty`); ok([...m.pos, ...m.nor].every(Number.isFinite));
  let vol = 0; for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = m.idx.subarray(i, i + 3); for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.add(p * n + q); const P = q => [m.pos[3 * q], m.pos[3 * q + 1], m.pos[3 * q + 2]], [A, B, C] = [P(a), P(b), P(c)]; vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; }
  let open = 0; for (const e of edges) if (!edges.has((e % n) * n + Math.floor(e / n))) open++; eq(open, 0, `${key} has a hole`); ok(vol > 0, `${key} is inside out`); }

// ---------------------------------------------------------------- head
{ const d = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(d.length > 60 && d.length <= 160, `description has ${d.length} characters`); ok(/<title>[^<]{10,}<\/title>/.test(html)); ok(!/\d-\d|[^a-z<!-]-[0-9]/.test(text.replace(/[a-zA-Z]-[a-zA-Z0-9]/g, '')), 'a real minus sign in the text'); }
ok(html.includes('href="../oeis-a112088/"') && html.includes('href="../oeis-a117590/"'));
console.log(`mathematics: ${checks} checks in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'textBaseline', 'globalAlpha'].includes(k) ? '' : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
same(canvasIds, ['stage', 'circle', 'lap', 'saw', 'renum', 'rounds', 'perm', 'ow', 'ratio', 'heat', 'polar', 'choose']);
canvasIds.shift();                    // the stage needs WebGL 2; without it the page falls back to the plain circle, which is what runs here
// the values the controls start with, read from the markup
const defaults = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) { const id = /id="([^"]+)"/.exec(m[0]), v = /value="([^"]*)"/.exec(m[0]); if (id) defaults[id[1]] = v ? v[1] : ''; }
for (const m of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)) { const opts = [...m[2].matchAll(/<option([^>]*)>([^<]*)<\/option>/g)], pick = opts.find(o => /selected/.test(o[1])) || opts[0]; defaults[m[1]] = pick ? (/value="([^"]*)"/.exec(pick[1]) || [0, pick[2]])[1] : ''; }
function renderPage(search = '', width = 900, over = {}) {
  const els = {}, timers = [];
  const el = id => els[id] || (els[id] = { id, value: over[id] ?? defaults[id] ?? '', checked: false, textContent: '', innerHTML: '', style: {},
    getBoundingClientRect: () => ({ width, height: id === 'circle' ? Math.min(width, 560) : 420, left: 0, top: 0 }), getContext: () => g2d, addEventListener() {} });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, document: { getElementById: el, createElement: () => ({ style: {} }), body: { append() {} }, querySelectorAll: () => [], documentElement: { clientWidth: width } }, window: { devicePixelRatio: 2, addEventListener() {} }, location: { search } };
  vm.createContext(ctx);
  vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,DEMO,setDemo,drawAll,renderBig,renderNumbering,drawLap,drawRenum,drawOW,drawRatio,drawPolar,drawSaw};})()', ctx);
  const plain = id => (els[id].innerHTML || els[id].textContent).replace(/<\/?(strong|b|i|span|a|sup|em)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  const sane = () => { for (const id in els) { if (/class="bad"/.test(els[id].innerHTML)) assert.fail(`the page reports a failure in #${id}: ${plain(id)}`); if (/NaN|undefined|Infinity/.test(els[id].innerHTML + els[id].textContent)) assert.fail(`#${id}: ${plain(id)}`); } checks++; };
  sane();
  return { PAGE: ctx.PAGE, els, plain, width, timers, sane, click: id => els[id].onclick(), set: (id, v, ev = 'onchange') => { els[id].value = String(v); (els[id][ev] || els[id].oninput || els[id].onchange)(); } };
}
function probe(R, id, need = 5, px = 7) {
  const f = R.PAGE.HOVER[id]; assert.ok(typeof f === 'function', `HOVER.${id} is registered`); let hits = 0; const all = new Set(), H = id === 'circle' ? Math.min(R.width, 560) : 420;
  for (let x = 3; x < R.width; x += px) for (let y = 3; y < H; y += px) { const h = f(x, y); if (h) { assert.ok(typeof h.html === 'string' && h.html.length > 10 && Number.isFinite(h.x) && Number.isFinite(h.y), `HOVER.${id} answers properly`); assert.ok(!/NaN|undefined|Infinity/.test(h.html), `HOVER.${id}: ${h.html}`); hits++; all.add(h.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')); } }
  assert.ok(hits > need, `HOVER.${id} answers at ${hits} of the probed positions`); checks++; return [...all];
}
const t1 = Date.now();
// the page as it opens
{
  const R = renderPage('');
  eq(R.PAGE.DEMO.n, 41); eq(R.PAGE.DEMO.k, 3); eq(R.PAGE.DEMO.s, 0); eq(R.PAGE.DEMO.c, 0); eq(R.timers.length, 0, 'nothing moves until a button is pressed');
  ok(R.plain('dOut').includes('J(41, 3) = 31, second last 16')); ok(R.plain('dOrder').startsWith('Order of removal: 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 1, 5, 10')); ok(R.plain('dOrder').endsWith('16 → left: 31'));
  eq(R.els.dSOut.textContent, '0 of 40'); eq(R.els.dS.max, 40);
  for (const id of canvasIds) probe(R, id, id === 'circle' || id === 'lap' || id === 'renum' ? 5 : 20);
  // every person of the circle answers, with the step of the simulation
  const tips = probe(R, 'circle', 5, 3); const o = brute(41, 3); for (let i = 1; i <= 40; i++) ok(tips.some(t => t.includes(`person ${o[i - 1]} position ${o[i - 1] - 1} counted from 0`) && t.includes(`removed at step ${i} of 40`)), `tooltip of person ${o[i - 1]}`);
  ok(tips.some(t => t.includes('person 31 ') && t.includes('J(41, 3) = 31')));
  // Step, Back, the slider, Reset
  R.click('bStep'); eq(R.PAGE.DEMO.s, 1); eq(R.els.dSOut.textContent, '1 of 40'); R.click('bStep'); R.click('bStep'); eq(R.PAGE.DEMO.s, 3); R.click('bBack'); eq(R.PAGE.DEMO.s, 2);
  R.set('dS', 20, 'oninput'); eq(R.PAGE.DEMO.s, 20); ok(R.plain('dOrder').includes('Order of removal: 3, 6,'));
  ok((R.els.dOrder.innerHTML.match(/<b>/g) || []).length === 20, 'twenty people are marked as removed');
  R.set('dS', 40, 'oninput'); R.click('bStep'); eq(R.PAGE.DEMO.s, 40, 'Step stops at the end');
  R.click('bReset'); eq(R.PAGE.DEMO.s, 0); R.click('bBack'); eq(R.PAGE.DEMO.s, 0, 'Back stops at the start');
  // Run counts one person at a time; Pause stops; the third count removes person 3
  R.click('bRun'); eq(R.timers.length, 1); eq(R.els.bRun.textContent, 'Pause'); R.timers.pop()(); eq(R.PAGE.DEMO.c, 1); eq(R.PAGE.DEMO.s, 0); R.timers.pop()(); eq(R.PAGE.DEMO.c, 2); R.timers.pop()(); eq(R.PAGE.DEMO.s, 1); eq(R.PAGE.DEMO.c, 0);
  R.timers.pop()(); eq(R.PAGE.DEMO.c, 1); R.click('bRun'); eq(R.els.bRun.textContent, 'Run'); ok(!R.PAGE.DEMO.timer); R.click('bBack'); eq(R.PAGE.DEMO.c, 0); eq(R.PAGE.DEMO.s, 1, 'Back first cancels the count in progress');
  for (let i = 0; i < 500 && R.PAGE.DEMO.s < 40; i++) { if (!R.PAGE.DEMO.timer) R.click('bRun'); R.timers.pop()(); } eq(R.PAGE.DEMO.s, 40, 'Run reaches the end'); ok(!R.PAGE.DEMO.timer, 'and stops there');
  // the safe places
  R.els.dSafe.checked = true; R.set('dM', 2); ok(R.plain('dOut').includes('The last 2: 16, 31.'));
  // presets
  for (const p of S.PRESETS) { R.set('dP', p.id); eq(R.PAGE.DEMO.n, p.n); eq(R.PAGE.DEMO.k, p.k); eq(R.PAGE.DEMO.s, 0); eq(R.els.dSafe.checked, p.show); eq(String(R.els.dM.value), String(p.safe)); ok(R.plain('dOut').includes(`J(${p.n}, ${p.k}) = ${J(p.n, p.k)}`), p.id); R.sane(); probe(R, 'circle', 5); probe(R, 'rounds', 20); probe(R, 'perm', 5); probe(R, 'choose', 20); }
  R.set('dP', 'ship'); ok(R.plain('dOut').includes('The last 15: 1, 2, 3, 4, 10, 11, 13, 14, 15, 17, 20, 21, 25, 28, 29.'));
  R.set('dP', 'stepchildren'); ok(R.plain('dOut').includes('The last 15: 1, 2, 4, 5, 6, 12, 13, 16, 17, 18, 19, 21, 25, 28, 29.'));
  // typed values, the extremes
  for (const [n, k] of [[1, 2], [2, 1], [5, 999], [300, 2], [300, 999], [41, 2], [7, 7]]) { R.els.dN.value = String(n); R.set('dK', k); eq(R.PAGE.DEMO.n, n); eq(R.PAGE.DEMO.k, k); ok(R.plain('dOut').includes(`J(${n}, ${k}) = ${S.simulate(n, k).order[n - 1]}`)); R.sane(); R.set('dS', n - 1, 'oninput'); for (const id of ['circle', 'rounds', 'perm', 'choose']) probe(R, id, 0); R.click('bStep'); R.click('bRun'); while (R.timers.length) R.timers.pop(); R.click('bReset'); }
  R.els.dN.value = '100000'; R.set('dK', -5); eq(R.PAGE.DEMO.n, 300); eq(R.PAGE.DEMO.k, 1);
  // the other controls
  for (let n = 2; n <= 40; n++) { R.set('lapN', n, 'oninput'); probe(R, 'lap', 1); } for (let n = 2; n <= 24; n++) for (const k of [2, 3, 7, 12]) { R.els.reN.value = String(n); R.set('reK', k, 'oninput'); probe(R, 'renum', 1); }
  for (const v of [64, 128, 256, 1024]) { R.set('sawN', v); probe(R, 'saw', 20); } for (const k of [3, 4, 5, 6, 7, 10]) { R.set('owK', k); probe(R, 'ow', 20); ok(R.els.owOut.textContent.includes(`k = ${k}`)); }
  for (const v of [200, 1000, 5000]) for (const x of ['log', 'lin']) { R.els.raN.value = String(v); R.set('raX', x); probe(R, 'ratio', 20); }
  for (const k of [2, 3, 4, 5, 7, 9]) for (const v of [100, 300, 1000]) { R.els.poK.value = String(k); R.set('poN', v); probe(R, 'polar', 20); }
  for (let n = 2; n <= 14; n++) for (let k = 2; k <= 6; k++) { R.els.nuN.value = String(n); R.set('nuK', k, 'oninput'); ok(R.plain('nuRows').includes(String(k * n))); }
  R.sane();
}
// the text the page writes, with its own checks
{
  const R = renderPage('');
  ok(R.plain('tabLine').includes('the same by direct simulation')); ok(R.plain('recLine').includes('all 7,200 cases agree')); ok(R.plain('fastLine').includes('all 15,600 cases agree')); ok(R.plain('owLine').includes('all 15,600 cases agree'));
  ok(R.plain('elimLine').includes('cases agree')); ok(R.plain('crtLine').includes('all 820 cases leave the intended place')); ok(R.plain('lcmLine').includes('confirmed') && R.plain('lcmLine').includes('2,329,089,562,800'));
  ok(R.plain('twoLine').includes('agrees with simulation')); ok(/<td>41<\/td><td>3<\/td><td>31<\/td><td>16<\/td><td>35<\/td>/.test(R.els.twoRows.innerHTML));
  const big30 = 10n ** 30n, j30 = S.owSurvivor(big30, 3); ok(R.plain('bigLine').includes(`J(1,000,000,000,000,000,000,000,000,000,000, 3) = ${j30.J.toLocaleString('en-US')}`)); ok(R.plain('bigLine').includes('the same number'));
  R.set('bigN', '12', 'oninput'); ok(R.plain('bigLine').includes('J(12, 3) = 10')); eq(J(12, 3), 10); R.set('bigN', 'abc', 'oninput'); ok(R.plain('bigLine').includes('Type a whole number')); R.set('bigN', '9'.repeat(60), 'oninput'); ok(R.plain('bigLine').includes('the same number')); R.set('bigN', '9'.repeat(61), 'oninput'); ok(R.plain('bigLine').includes('Type a whole number'));
  ok(R.els.k3Line.innerHTML.includes(`K(3) = ${S.K3_OEIS}…`) && R.els.k3Line.innerHTML.includes(`K(4) = ${S.K4_OEIS}…`) && R.plain('k3Line').includes('confirmed'));
  ok(R.plain('owRows').includes('1, 2, 3, 5, 8, 12, 18, 27, 41, 62, 93, 140, 210, 315, 473, 710, …') && R.plain('owRows').includes('1.622270502884767315956950982899…') && R.plain('owRows').includes('1.000000000000000000000000000000…'));
  ok(R.plain('restartLine').includes('1, 1, 2, 3, 4, 6, 9, 14, 21, 31, 47, 70, 105, 158, …') && R.plain('restartLine').includes('5, 7, 9, 12, 16, 22, 29, 39, 52, 69, 92, 123, 164, …'));
  ok(R.plain('cycLine').includes('the cycle lengths are 23 + 10 + 4 + 2 + 2 = 41') && R.plain('cycLine').includes('2, 5, 6, 9, 14, 18, 26, 29, 30, 33, 41, 50, 53, 65, 69, 74, 81, 86, 89, 90, 98, 105, 113.') && R.plain('cycLine').includes('are 3, 5, 27, 89 (') && R.plain('cycLine').includes('confirms this'));
  ok(R.plain('chooseLine').includes('For n = 41 every place is safe for some k ≤ 161; the hardest is place 33.'));
  ok(R.plain('histJos').includes('the last is 31 and the second last is 16')); ok(R.plain('histShip').includes('Simulation confirms it'));
  ok(R.plain('histJin').includes('Simulation confirms the story') && R.plain('histJin').includes('place 14 would be next') && R.plain('histJin').includes('leaves 14') && R.plain('histJin').includes('2 own, 1 of the first wife, 3 own, 5 of the first wife'));
  ok(R.plain('histHH').includes('checked for m < 24')); ok(R.plain('convLine').includes('Checked by simulation'));
  ok(/<td>31<\/td><td>5<\/td>/.test(R.els.convRows.innerHTML) && /<td>30<\/td><td>4<\/td>/.test(R.els.convRows.innerHTML) && /<td>29<\/td><td>4<\/td>/.test(R.els.convRows.innerHTML) && /<td>12<\/td><td>7<\/td>/.test(R.els.convRows.innerHTML) && /<td>11<\/td><td>4<\/td>/.test(R.els.convRows.innerHTML));
  eq(J(10, 2), 5); eq(S.mirror(10, 5), 7);
  eq((R.els.oeisRows.innerHTML.match(/>agree</g) || []).length, 19); eq((R.els.oeisRows.innerHTML.match(/<tr>/g) || []).length, 19);
  ok(R.plain('binRows').includes('41 101001 32 9 19 010011 = 19 19')); ok(R.plain('digLine').includes('times in 3,000'));
  ok(R.plain('tabRows').includes('k = 3 1 2 2 1 4 1 4 7 1 4 7 10 13 2 5 8'));
}
// the screenshot state, a count in progress, a preset by address, a narrow screen
{ const R = renderPage('?n=41&k=3&step=20'); eq(R.PAGE.DEMO.s, 20); eq(R.els.dSOut.textContent, '20 of 40'); eq(R.timers.length, 0); probe(R, 'circle', 5); }
{ const R = renderPage('?n=41&k=3&step=20&count=2&safe=2'); eq(R.PAGE.DEMO.s, 20); eq(R.PAGE.DEMO.c, 2); eq(R.els.dSafe.checked, true); ok(R.plain('dOut').includes('The last 2: 16, 31.')); }
{ const R = renderPage('?preset=ship&step=15'); eq(R.PAGE.DEMO.n, 30); eq(R.PAGE.DEMO.k, 9); eq(R.PAGE.DEMO.s, 15); eq(R.els.dSafe.checked, true); }
{ const R = renderPage('?n=9999&k=0&step=-3'); eq(R.PAGE.DEMO.n, 300); eq(R.PAGE.DEMO.k, 1); eq(R.PAGE.DEMO.s, 0); }
{ const R = renderPage('', 343); for (const id of canvasIds) probe(R, id, 3, 5); }
console.log(`page rendered against the stub DOM in ${((Date.now() - t1) / 1000).toFixed(1)} s`);
console.log(`all ${checks} checks passed`);
