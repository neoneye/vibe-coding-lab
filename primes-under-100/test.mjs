// Extracts the <script id="shared-code"> block from index.html and runs XTests in Node.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const fn = new Function(m[1] + '\nreturn XTests.run();');
// Everything the drills and the chart compute (primes, factors, explanations, colours, pools, weights,
// the choice of the next number), written out and hashed. Changing any of it changes this number.
const results = new Function(m[1] + `
const H = s => { let h = 0xcbf29ce484222325n; for (let i = 0; i < s.length; i++) h = (h ^ BigInt(s.charCodeAt(i))) * 0x100000001b3n & 0xffffffffffffffffn; return h.toString(16); };
const out = [PRIMES, IMPOSTORS];
for (let n = 0; n <= 200; n++) out.push(isPrime(n), n ? factorize(n) : 0, digitSum(n));
for (let n = 1; n <= 100; n++) out.push(explain(n), breakdown(n), n > 9 ? sevenRule(n) : 0);
for (const a of [0, .3, .5, .6, .75, .8, 1]) for (let t = 1; t < 7; t++) out.push(heatColor(a, t));
for (const lo of [2, 32]) for (const hi of [99, 100]) for (const t of [true, false]) out.push(pool(lo, hi, t));
const st = {}; for (let n = 1; n <= 100; n++) if (n % 3) st[n] = { r: n % 5, w: n % 4, s: n % 3 };
for (let n = 1; n <= 100; n++) out.push(weight(st[n]).toFixed(12), tally([st, {}, st], n));
for (let i = 0; i < 500; i++) out.push(pickWeighted(pool(2, 100, i % 2 === 0), st, i / 500, i % 100));
return H(JSON.stringify(out));`);
try {
  fn();
  const h = results();
  if (h !== '6dc8c61f5d870c56') throw new Error('the results of the drill functions changed: ' + h);
  console.log('primes-under-100: all tests passed');
} catch (e) {
  console.error('primes-under-100: FAIL', e.message);
  process.exit(1);
}
