// node test.mjs : takes the shared code out of index.html and tests it.
import fs from 'fs';
import { fileURLToPath } from 'url';
const html = fs.readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
const C = new Function(`${/<script id="shared-code">([\s\S]*?)<\/script>/.exec(html)[1]}\nreturn Core;`)();
let passed = 0, failed = 0;
const eq = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) passed++; else { failed++; console.log(`FAILED ${name}\n  got      ${x}\n  expected ${y}`); } };
const M = (s) => s.split('/').map((r) => r.trim().split(/\s+/));

// typed numbers
for (const [a, b] of [['', '0'], ['7', '7'], ['007', '7'], ['-0', '0'], ['.5', '0.5'], ['1,5', '1.5'], ['1.', '1'], ['1.50', '1.5'], ['−3', '-3'], ['+3', '3'], [' 4 ', '4'], ['-', null], ['.', null], ['1e3', null], ['x', null], ['1.2.3', null], ['<b>', null]]) eq(`clean "${a}"`, C.clean(a), b);

// products
const A = M('1 2 1 1/0 1 0 1/2 3 4 1.5'), B = M('2 5/6 7/1 8/1 1');
eq('the example', C.multiply(A, B), M('16 28/7 8/27.5 64.5'));
eq('exact decimals', C.multiply(M('0.1 0.2'), M('1/1')), M('0.3'));
eq('negative', C.multiply(M('-1.5'), M('0.5')), M('-0.75'));
eq('large', C.multiply(M('9999999'), M('9999999')), M('99999980000001'));
eq('small', C.multiply(M('0.00001'), M('-0.00001')), M('-0.0000000001'));
eq('fits', [C.fits(A, B), C.fits(B, A)], [true, false]);
eq('shorten', ['64.5', '1234.56789', '99999980000001', '-0.0000000001', '-123.456789', '1000.00004'].map((s) => C.shorten(s)), ['64.5', '1234.57', '1.0e14', '-1.0e-10', '-123.46', '1000']);
eq('shortened results are short', ['-99999980000001', '-0.0000000001', '-999999.99999', '0.123456789'].filter((s) => C.shorten(s).length > 8), []);

// turns and flips
const X = M('1 2 3/4 5 6');
for (const [op, want] of [['ccw', '3 6/2 5/1 4'], ['cw', '4 1/5 2/6 3'], ['flipx', '3 2 1/6 5 4'], ['flipy', '4 5 6/1 2 3'], ['flip135', '1 4/2 5/3 6'], ['flip45', '6 3/5 2/4 1']]) eq(op, C.transform(X, op), M(want));
for (const op of ['flipx', 'flipy', 'flip45', 'flip135']) eq(op + ' twice', C.transform(C.transform(X, op), op), X);
eq('cw undoes ccw', C.transform(C.transform(X, 'ccw'), 'cw'), X);
eq('resize', C.resize(X, 3, 2), M('1 2/4 5/1 1'));

// the slide: every number of the product is met once, and what lies on a row of A is the turned B
for (let m = 1; m <= C.MAX; m++) for (let p = 1; p <= C.MAX; p++) {
  const met = []; for (let s = 1; s <= C.steps(m, p); s++) { const now = C.meeting(s, m, p); if (!now.length) met.push('an empty step'); met.push(...now.map(String)); }
  eq(`all sums ${m} × ${p}`, met.sort(), C.grid(m, p, (i, j) => `${i},${j}`).flat().sort());
}
const turned = C.transform(B, 'ccw');
eq('the lowest line of the turned B is its first column', turned[turned.length - 1], B.map((r) => r[0]));

// the rules about the product, on random matrices of all shapes
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, num = () => C.clean(String(Math.round(rnd() * 200 - 100) / 10));
for (const r of C.RULES) for (let t = 0; t < 60; t++) {
  const [m, n, p] = [0, 0, 0].map(() => 1 + Math.floor(rnd() * C.MAX)), P = C.grid(m, n, num), Q = C.grid(n, p, num), before = C.multiply(P, Q), [P2, Q2] = r.run(P, Q);
  eq(r.do, C.fits(P2, Q2) && C.multiply(P2, Q2), r.product ? C.transform(before, r.product) : before);
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
