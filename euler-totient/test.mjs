// Run the arithmetic directly from the self-contained page.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const { gcd, factors, phi, sieve, cycle, powers, reduceFraction } =
  new Function(code + '\nreturn { gcd, factors, phi, sieve, cycle, powers, reduceFraction };')();

assert.deepEqual([1, 2, 7, 12, 24, 36, 60, 97, 120].map(phi), [1, 1, 6, 4, 8, 12, 16, 96, 32]);
assert.deepEqual(factors(36), [{p:2,power:2}, {p:3,power:2}]);
assert.deepEqual(cycle(12, 8), [0, 8, 4]);
assert.deepEqual(reduceFraction(8, 12), [2, 3]);
assert.deepEqual(powers(10, 3), [1, 3, 9, 7, 1]);

for (let n = 1; n <= 120; n++) {
  const primes = factors(n);
  assert.equal(primes.reduce((v, {p, power}) => v * p ** power, 1), n);
  let remaining = n;
  for (let i = 0; i <= primes.length; i++) {
    if (i) remaining -= remaining / primes[i-1].p;
    const out = sieve(n, i);
    assert.equal(out.filter(p => !p).length, remaining);
    out.forEach((p, index) => {
      if (p) assert.equal((index + 1) % p, 0);
    });
  }
  const removed = sieve(n, primes.length);
  let coprime = 0, tours = 0, lowest = 0;
  for (let k = 1; k <= n; k++) {
    let d = k;
    while (n % d || k % d) d--;
    assert.equal(gcd(k, n), d);
    assert.equal(!removed[k - 1], d === 1);
    if (d === 1) coprime++;

    const path = cycle(n, k);
    assert.equal(path.length, n / d);
    assert.equal(new Set(path).size, path.length);
    if (path.length === n) tours++;

    const [a, b] = reduceFraction(k, n);
    assert.equal(a * n, k * b);
    assert.equal(gcd(a, b), 1);
    if (b === n) lowest++;

    const residues = powers(n, k);
    assert.equal(residues.length, phi(n) + 1);
    assert.equal(residues.at(-1), Number(BigInt(k) ** BigInt(phi(n)) % BigInt(n)));
    if (d === 1) assert.equal(residues.at(-1), 1 % n);
  }
  for (const count of [coprime, tours, lowest, remaining]) assert.equal(count, phi(n));
}
console.log('Totient, sieve, cycles, fractions and powers passed for every n from 1 to 120.');
