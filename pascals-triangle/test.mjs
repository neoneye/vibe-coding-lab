// Checks the number code of the page against independent definitions.   node test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={BORDER_PRESETS,borderTerm,buildTriangle,isqrt,icbrt,isSquare,isCube,isPrime,factorize,fibonacciIndex,classify,PRIME,FIB,SQUARE,CUBE};', sandbox);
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

console.log(`pascals-triangle: ${checks} checks passed`);
