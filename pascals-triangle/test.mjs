// Checks the number code of the page against independent definitions.   node test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={BORDER_PRESETS,borderTerm,buildTriangle,isqrt,icbrt,isSquare,isCube,isPrime,factorize,fibonacciIndex,classify,PRIME,FIB,SQUARE,CUBE,ownCycle,edgeCycle,isClassical,cellIndex,residueTriangle,valuationTriangle,logTriangle,binomial,exactCell,kummer,factorBinomial,lucas,farWindow,seededRandom,farPlace,trinomial,PATTERNS,ancestry,digitLayout,binShare};', sandbox);
const S = sandbox.S;
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
// arrays from the page's code belong to another realm, so they are compared as text
const same = (a, b, m) => { assert.equal(JSON.stringify(a, (k, v) => (typeof v === 'bigint' ? v.toString() : v)), JSON.stringify(b, (k, v) => (typeof v === 'bigint' ? v.toString() : v)), m); checks++; };

// The classical triangle is the binomial coefficients.
const fact = n => { let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i; return f; };
const T = S.buildTriangle(64, 'ones', 'ones');
eq(T.length, 64);
for (let n = 0; n < 64; n++) {
  eq(T[n].length, n + 1);
  for (let k = 0; k <= n; k++) eq(T[n][k], fact(n) / (fact(k) * fact(n - k)), `C(${n},${k})`);
  eq(T[n].reduce((a, b) => a + b, 0n), 2n ** BigInt(n), `row ${n} sums to 2^${n}`);
}

// The page's claim: in the classical triangle a prime only sits second from an edge.
for (let n = 0; n < 64; n++) for (let k = 0; k <= n; k++) {
  if (S.isPrime(T[n][k])) ok(k === 1 || k === n - 1, `prime ${T[n][k]} at row ${n}, position ${k}`);
}

// Edges follow the presets, the top cell is the left edge's first term, the inside is the sum of the two above.
const cycles = { ones: [1], alt10: [1, 0], alt1100: [1, 1, 0, 0], saw3: [0, 1, 2], saw4: [0, 1, 2, 3] };
eq(S.BORDER_PRESETS.length, 5);
for (const p of S.BORDER_PRESETS) same(p.cycle, cycles[p.id]);
for (const L of Object.keys(cycles)) for (const R of Object.keys(cycles)) {
  const U = S.buildTriangle(30, L, R);
  eq(U[0][0], BigInt(cycles[L][0]));
  for (let n = 1; n < 30; n++) {
    eq(U[n][0], BigInt(cycles[L][n % cycles[L].length]));
    eq(U[n][n], BigInt(cycles[R][n % cycles[R].length]));
    for (let k = 1; k < n; k++) eq(U[n][k], U[n - 1][k - 1] + U[n - 1][k]);
  }
}
same(S.buildTriangle(4, 'saw4', 'alt10'), [[0n], [1n, 0n], [2n, 1n, 1n], [3n, 3n, 2n, 0n]]);

// Primes, squares, cubes against plain definitions for small numbers.
const slowPrime = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
for (let n = 0; n < 20000; n++) {
  const b = BigInt(n);
  eq(S.isPrime(b), slowPrime(n), `isPrime(${n})`);
  eq(S.isSquare(b), Number.isInteger(Math.sqrt(n)), `isSquare(${n})`);
  eq(S.isCube(b), Math.round(Math.cbrt(n)) ** 3 === n, `isCube(${n})`);
}
for (const r of [3n, 10n ** 9n + 7n, 2n ** 40n - 87n, 123456789012345678n]) {
  eq(S.isqrt(r * r), r); eq(S.isqrt(r * r - 1n), r - 1n); eq(S.isqrt(r * r + 1n), r);
  eq(S.icbrt(r * r * r), r); eq(S.icbrt(r * r * r - 1n), r - 1n); eq(S.icbrt(r * r * r + 1n), r);
  ok(S.isSquare(r * r) && !S.isSquare(r * r + 1n)); ok(S.isCube(r * r * r) && !S.isCube(r * r * r - 1n));
}
ok(S.isPrime(2n ** 61n - 1n)); ok(S.isPrime(18446744073709551557n)); ok(!S.isPrime(2n ** 67n - 1n));
ok(!S.isPrime(3215031751n), 'a strong pseudoprime to bases 2, 3, 5, 7'); ok(!S.isPrime(561n));

// Factorizations multiply back, with prime factors in rising order.
const check = n => {
  const f = S.factorize(n);
  let product = 1n, last = 0n;
  for (const [p, e] of f) { ok(S.isPrime(p), `${p} is prime`); ok(p > last); ok(e >= 1); last = p; product *= p ** BigInt(e); }
  eq(product, n < 2n ? 1n : n, `factorize(${n})`);
  return f;
};
for (let n = 0n; n < 3000n; n++) check(n);
same(check(360n), [[2n, 3], [3n, 2], [5n, 1]]);
eq(S.factorize(0n).length, 0); eq(S.factorize(1n).length, 0);
same(check(2n ** 67n - 1n), [[193707721n, 1], [761838257287n, 1]]);      // Cole's factorization
check(1000003n * 1000033n); check(4294967291n * 4294967279n); check(1009n * 1009n); check(1009n ** 3n * 1013n); check(2n ** 64n + 1n);
for (const L of Object.keys(cycles)) { const U = S.buildTriangle(64, L, 'saw4'); for (const k of [20, 31, 32, 45]) check(U[63][k]); }
for (const k of [1, 30, 31, 32]) check(T[63][k]);

// Fibonacci numbers and the combined flags.
const fib = S.fibonacciIndex(10n ** 18n);
const list = [0n, 1n]; while (list.at(-1) <= 10n ** 18n) list.push(list.at(-1) + list.at(-2));
for (let i = 0; i < list.length - 1; i++) eq(fib.get(list[i].toString()), i === 2 ? 1 : i, `F${i}`);
ok(!fib.has('4') && !fib.has('6') && fib.has('144') && fib.get('144') === 12);
const small = S.fibonacciIndex(200n);
eq(S.classify(0n, small), S.FIB | S.SQUARE | S.CUBE); eq(S.classify(1n, small), S.FIB | S.SQUARE | S.CUBE);
eq(S.classify(2n, small), S.PRIME | S.FIB); eq(S.classify(8n, small), S.FIB | S.CUBE); eq(S.classify(144n, small), S.FIB | S.SQUARE);
eq(S.classify(64n, small), S.SQUARE | S.CUBE); eq(S.classify(13n, small), S.PRIME | S.FIB); eq(S.classify(6n, small), 0);

// Edges written out by hand: "own:3.1.4" repeats 3, 1, 4.
same(S.ownCycle('own:3.1.4'), [3, 1, 4]); eq(S.ownCycle('ones'), null); eq(S.ownCycle('own:'), null); eq(S.ownCycle('own:x.-2'), null);
same(S.ownCycle('own:7.1234.999'), [7, 999]); eq(S.ownCycle('own:' + Array(20).fill(5).join('.')).length, 12);
ok(S.isClassical('ones', 'own:1.1')); ok(!S.isClassical('ones', 'alt10'));
const edges = [...Object.keys(cycles), 'own:3.1.4', 'own:0.0.7', 'own:999'];

// One cell on its own, remainders, valuations and sizes, all against the triangle built by adding.
for (const L of edges) for (const R of edges) {
  const U = S.buildTriangle(40, L, R), log = S.logTriangle(40, L, R), res = [2, 5, 9, 30].map(m => [m, S.residueTriangle(40, L, R, m)]);
  for (let n = 0; n < 40; n++) for (let k = 0; k <= n; k++) {
    const v = U[n][k], i = S.cellIndex(n, k);
    eq(S.exactCell(n, k, L, R), v, `cell ${n},${k} of ${L} ${R}`);
    for (const [m, r] of res) eq(BigInt(r[i]), v % BigInt(m), `${n},${k} of ${L} ${R} mod ${m}`);
    if (v === 0n) eq(log[i], -1); else ok(Math.abs(log[i] - Math.log2(Number(v))) < 1e-4, `size of ${v}`);
  }
}
const times = (v, p) => { let c = 0; while (v % p === 0n) { v /= p; c++; } return c; };
for (const p of [2, 3, 7]) for (const [L, R] of [['ones', 'ones'], ['saw3', 'own:3.1.4']]) {
  const U = S.buildTriangle(60, L, R), val = S.valuationTriangle(60, L, R, p);
  for (let n = 0; n < 60; n++) for (let k = 0; k <= n; k++) eq(val[S.cellIndex(n, k)], U[n][k] === 0n ? 255 : times(U[n][k], BigInt(p)), `${p} in ${n},${k}`);
}

// Kummer, and factorizations far beyond what trial division reaches.
for (let n = 0; n < 64; n++) for (let k = 0; k <= n; k++) {
  for (const p of [2, 3, 5]) eq(S.kummer(n, k, p), times(T[n][k], BigInt(p)));
  if (n < 40) same(S.factorBinomial(n, k), S.factorize(T[n][k]), `factors of C(${n},${k})`);
}
for (const [n, k] of [[200, 77], [2047, 1023], [1999, 3]]) eq(S.factorBinomial(n, k).reduce((v, [p, e]) => v * p ** BigInt(e), 1n), S.binomial(n, k), `C(${n},${k}) multiplies back`);

// Lucas, and the windows far down. The window near the top can be compared with the triangle itself.
for (const p of [2, 3, 5, 7, 13]) for (let n = 0; n < 64; n++) for (let k = 0; k <= n; k++) eq(BigInt(S.lucas(BigInt(n), BigInt(k), p)), T[n][k] % BigInt(p));
for (const p of [2, 5]) {
  const w = S.farWindow(300n, 120n, 20, 30, p);
  for (let n = 0; n < 20; n++) for (let j = 0; j < 30; j++) eq(BigInt(w[n * 30 + j]), S.binomial(300 + n, 120 + j) % BigInt(p), `window ${n},${j} mod ${p}`);
}
for (const N of [10n ** 12n, 10n ** 100n]) for (const p of [2, 3, 7]) for (let seed = 1; seed < 6; seed++) {
  const K = S.farPlace(N, p, 3, seed), w = S.farWindow(N, K, 40, 40, p);
  ok(K >= 0n && K <= N); ok(w.some(v => v > 0), `something to see at row ${N}`);
  eq(w[39 * 40 + 39], S.lucas(N + 39n, K + 39n, p), 'the far corner, reached by adding, agrees with Lucas');
}

// The pyramid: every ball is the sum of the three above it, and layer n adds up to 3^n.
for (let n = 0; n < 16; n++) {
  let sum = 0n;
  for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
    const c = n - a - b, v = S.trinomial(a, b, c); sum += v;
    eq(v, fact(n) / (fact(a) * fact(b) * fact(c)));
    if (n) eq(v, (a ? S.trinomial(a - 1, b, c) : 0n) + (b ? S.trinomial(a, b - 1, c) : 0n) + (c ? S.trinomial(a, b, c - 1) : 0n));
  }
  eq(sum, 3n ** BigInt(n));
}

// Patterns: the cells exist, and what the captions claim is true.
const pattern = id => S.PATTERNS.find(p => p.id === id), C = S.binomial, num = v => v.toString().replace(/\B(?=(\d{3})+$)/g, ' ');
for (const p of S.PATTERNS) for (let d = p.min; d <= p.max; d++) {
  const m = p.make(d, p.rows);
  ok(m.cells.length > 0 && m.text.length > 20, p.id); ok(!/undefined|NaN/.test(m.text + JSON.stringify(m.labels)), p.id);
  for (const [n, k] of [...m.cells, ...m.labels]) ok(k >= 0 && k <= n && n < p.rows, `${p.id} ${d}: cell ${n},${k} is on the board`);
}
for (let d = 1; d <= 16; d++) ok(pattern('fib').make(d, 16).text.includes(`= ${num(list[d])}.`), `line ${d} adds up to F${d}`);
for (let d = 0; d <= 9; d++) { let v = 0n; for (let k = 0; k <= d; k++) v = v * 10n + C(d, k); eq(v, 11n ** BigInt(d)); }
const lit = (id, d, tone) => pattern(id).make(d, 20).cells.filter(c => c[2] === tone).map(([n, k]) => C(n, k)), total = a => a.reduce((x, y) => x + y, 0n);
for (let d = 2; d <= 10; d++) eq(total(lit('stick', d, 0)), lit('stick', d, 1)[0], `stick of ${d}`);
for (let d = 1; d <= 14; d++) eq(total(lit('zero', d, 0)), total(lit('zero', d, 1)), `row ${d} cancels`);
for (let d = 1; d <= 8; d++) eq(lit('squares', d, 0).reduce((x, y) => x + y * y, 0n), lit('squares', d, 1)[0]);
for (let d = 2; d <= 14; d++) eq(lit('star', d, 0).reduce((x, y) => x * y), lit('star', d, 1).reduce((x, y) => x * y));
for (let d = 0; d <= 7; d++) ok(lit('primerow', d, 0).every(v => v % [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n][d] === 0n));
const catalan = [1n]; for (let n = 1; n <= 9; n++) { let v = 0n; for (let i = 0; i < n; i++) v += catalan[i] * catalan[n - 1 - i]; catalan.push(v); }
for (let d = 1; d <= 9; d++) eq(lit('catalan', d, 0)[0] - lit('catalan', d, 1)[0], catalan[d]);
let seen = 0; for (let n = 1; n <= 3003; n++) { let c = 1n; for (let k = 1; k <= n / 2 && c < 3003n; k++) { c = c * BigInt(n - k + 1) / BigInt(k); if (c === 3003n) seen += k * 2 === n ? 1 : 2; } }
eq(seen, 8, '3003 appears eight times');

// The ways to a cell: each row above it carries all of them.
for (const [n, k] of [[8, 4], [20, 3], [63, 30]]) {
  const row = Array(n + 1).fill(0); for (const [i, , share] of S.ancestry(n, k)) row[i] += share;
  for (const s of row) ok(Math.abs(s - 1) < 1e-4, `shares above ${n},${k}`);
}

// Digits fit in a tile, the bins of a Galton board hold every ball, and a seed repeats itself.
for (let L = 1; L <= 60; L++) { const d = S.digitLayout(L); ok(d.lines >= 1 && d.lines * Math.ceil(L / d.lines) >= L && d.size > 0); }
eq(S.digitLayout(4).lines, 1); eq(S.digitLayout(6).lines, 2);
for (const p of [0.1, 0.5, 0.77]) { let s = 0; for (let k = 0; k <= 12; k++) s += S.binShare(12, k, p); ok(Math.abs(s - 1) < 1e-12); }
{ const a = S.seededRandom(5), b = S.seededRandom(5); let mean = 0; for (let i = 0; i < 2000; i++) { const v = a(); eq(v, b()); ok(v >= 0 && v < 1); mean += v / 2000; } ok(Math.abs(mean - 0.5) < 0.03); }

console.log(`pascals-triangle: ${checks} checks passed`);
