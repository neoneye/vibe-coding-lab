// Recompute every number quoted on the page, independently of the page's own helpers where practical,
// build the trees and count their leaves, and run the whole page against a stub DOM to read its text and tooltips.
// node test.mjs            all 5678 terms of the b-file range; primality for n ≤ 2000 and around the offline indices (about 7 s)
// node test.mjs --full     primality for every n ≤ 5678 as well (about 30 s)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={OEIS,BFILE,C_KOTESOVEC,PRIME_LIMIT,PRIMES_OFFLINE,TAIL,step,orbit,pred,rootOf,val2,log10Big,lnBig,compute,cBounds,kappa,parityStats,residues,buildTree,isProbablePrime,family,firstDiff};', sandbox);
const S = sandbox.S, { OEIS } = S;
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const same = (a, b, m) => { assert.equal(Array.from(a).join(','), Array.from(b).join(','), m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const FULL = process.argv.includes('--full');
const N = 5678, big = x => x.toLocaleString('en-US');

// ---------------------------------------------------------------- reference: McRae's formula, nothing else
const A = [0n]; { let sum = 0n; for (let n = 1; n <= N + 400; n++) { const v = (5n + sum) / 2n; A.push(v); sum += v; } }
const T = [5n]; for (let n = 1; n <= N + 400; n++) T.push(T[n - 1] + A[n]);          // T(n) = 5 + a(1) + … + a(n)
const B = n => Number(T[n] % 2n);                                                    // the parity bit
eq(OEIS.A112088.length, 39);
OEIS.A112088.forEach((v, i) => eq(A[i + 1], BigInt(v), `A112088(${i + 1})`));
for (const n of [100, 1000, 5678]) eq(A[n].toString(), S.BFILE[n], `b-file term a(${n})`);
eq(A[5678].toString().length, 1000); eq(A[1000].toString().length, 177);
quoted('2, 3, 5, 7, 11, 16, 24, 36, 54, 81, 122, 183, 274, 411, 617, 925, 1388, 2082, 3123, 4684, …');
// the Mathematica program on the entry: Ceiling[2 + Plus @@ s/2]
{ let sum = 2n; for (let n = 2; n <= 200; n++) { if ((2n * 2n + sum + 1n) / 2n !== A[n]) assert.fail('Wilson'); sum += A[n]; } checks++; }

// the page's compute() against the reference
const C = S.compute(N);
for (let n = 0; n <= N + S.TAIL; n++) if (C.T[n] !== T[n] || C.bit[n] !== B(n)) assert.fail(`T(${n})`);
for (let n = 1; n <= N; n++) if (C.a[n] !== A[n]) assert.fail(`a(${n})`);
checks += 2;

// ---------------------------------------------------------------- 02: the trees
// Independent construction: nodes 0..E in breadth-first order, the children of node i are 2i + 1 and 2i + 2.
function heapCounts(E) { let none = 0, one = 0, two = 0; for (let i = 0; i <= E; i++) { const k = (2 * i + 1 <= E) + (2 * i + 2 <= E); k === 0 ? none++ : k === 1 ? one++ : two++; } return { none, one, two }; }
{
  const tree = S.buildTree(18); let E = 0, add = 2;
  eq(tree.counts.length, 18);
  for (let s = 1; s <= 18; s++) {
    E += add; const h = heapCounts(E), c = tree.counts[s - 1];
    eq(c.added, add); eq(c.edges, E); eq(c.none, h.none); eq(c.one, h.one); eq(c.two, h.two);
    eq(BigInt(c.counted), A[s], `leaf count of the tree after step ${s}`); eq(h.none + h.one, Number(A[s]));
    eq(c.counted, Math.floor((E + 3) / 2)); eq(c.two, Math.floor(E / 2)); eq(c.one, E % 2); eq(c.none, E + 1 - Math.ceil(E / 2));
    eq(BigInt(E), T[s - 1] - 3n, 'edges = T(n−1) − 3'); eq(c.one === 1, B(s - 1) === 0, 'a node with one child exactly when T(n−1) is even');
    add = c.counted;
  }
  eq(tree.nodes.length, 4162);   // the page says 4,162 nodes (checked below in the rendered text)
  // the shape: the parent of node i is floor((i − 1)/2), the depth is floor(log2(i + 1)), the steps are in order
  tree.nodes.forEach((v, i) => { if (i && (v.parent !== Math.floor((i - 1) / 2) || v.depth !== Math.floor(Math.log2(i + 1)) || v.step < tree.nodes[i - 1].step)) assert.fail(`node ${i}`); }); checks++;
  // the note's third drawing: 7 edges, four nodes without children, one with a single child, "5 leafs"
  const h7 = heapCounts(7); eq(h7.none, 4); eq(h7.one, 1); eq(tree.counts[2].edges, 7); eq(tree.counts[2].counted, 5);
  quoted('After 7 edges the tree has four nodes without children and one node with a single child'); quoted('The usual definition, no children, would give 4.');
  // adding e edges: + ceiling(e/2) when E is even, + floor(e/2) when E is odd
  for (let E0 = 0; E0 < 60; E0++) for (let e = 0; e < 60; e++) { const d = Math.floor((E0 + e + 3) / 2) - Math.floor((E0 + 3) / 2); if (d !== (E0 % 2 ? Math.floor(e / 2) : Math.ceil(e / 2))) assert.fail('increment'); } checks++;
  // the usual leaves: A005428 from its third term, floor(A061418(n+2)/2), and floor((4 + sum)/2)
  const strict = S.buildTree(16, true).counts.map(c => c.counted); let sum = 0;
  strict.forEach((v, i) => { eq(v, OEIS.A005428[i + 2], `strict tree, step ${i + 1}`); eq(v, Math.floor(OEIS.A061418[i + 2] / 2)); eq(v, Math.floor((4 + sum) / 2)); sum += v; });
  same(strict.slice(0, 7), [2, 3, 4, 6, 9, 14, 21]); quoted('gives 2, 3, 4, 6, 9, 14, 21, …, which is A005428 from its third term');
}

// ---------------------------------------------------------------- 03: the reduction, the entries, the recurrence
for (let n = 1; n <= N + 300; n++) { if (T[n] !== 3n * T[n - 1] / 2n) assert.fail(`T(${n}) = floor(3T(n−1)/2)`); if (A[n] !== T[n - 1] / 2n) assert.fail(`a(${n}) = floor(T(n−1)/2)`); }
checks += 2;
OEIS.A381677.forEach((v, i) => eq(T[i], BigInt(v), `A381677(${i + 1}) = T(${i})`));
quoted('T:  5, 7, 10, 15, 22, 33, 49, 73, 109, 163, 244, 366, 549, 823, 1234, …'); same(T.slice(0, 15), [5, 7, 10, 15, 22, 33, 49, 73, 109, 163, 244, 366, 549, 823, 1234]);
quoted('A381677(n) = T(n−1)'); quoted('Cf. A112088 (first differences)');
{ let up = 0, up2000 = 0; for (let n = 1; n < N; n++) { const plus = T[n - 1] % 4n === 3n; if (A[n + 1] !== 3n * A[n] / 2n + (plus ? 1n : 0n)) assert.fail(`recurrence at ${n}`); if (plus !== (A[n] % 2n === 1n && T[n - 1] % 2n === 1n)) assert.fail('rounded up exactly when both are odd'); if (plus) { up++; if (n < 2000) up2000++; } } checks += 2; var UP = up, UP2000 = up2000; }

// ---------------------------------------------------------------- 04: the constant
// c from its series, in exact rational arithmetic: c = 5/3 − (1/9)·Σ b(j)·(2/3)^j, cut after J terms (error below (2/3)^J/3).
const J = 3000, D = 420, SC = 10n ** BigInt(D);
let cLo, cHi; { let num = 0n; const den = 3n ** BigInt(J); for (let j = 0; j < J; j++) if (B(j)) num += 2n ** BigInt(j) * 3n ** BigInt(J - j); /* Σ b(j)(2/3)^j = num/3^J, a lower bound */
  cHi = (5n * SC) / 3n - num * SC / (9n * den) + 1n; cLo = cHi - 2n - (2n ** BigInt(J) * SC) / (3n * den) - 1n; }
const dec = x => { const s = x.toString(); return s.slice(0, s.length - D) + '.' + s.slice(s.length - D); };
const cStr = dec(cLo); let cCommon = 0; while (cStr[cCommon] === dec(cHi)[cCommon]) cCommon++;
ok(cCommon > 400, `the series fixes ${cCommon} characters of c`);
ok(cStr.startsWith(S.C_KOTESOVEC), 'Kotesovec’s digits'); eq(S.C_KOTESOVEC.length - 2, 67); quoted('with 67 digits and no formula');
ok(cStr.startsWith('1.40863933479136394095'), 'c'); quoted('c = 1.40863933479136394095…');
// K = 3c
{ const K = dec(3n * cLo); ok(K.startsWith('4.2259180043740918228659936792961587947'), `K = ${K.slice(0, 44)}`); quoted('K = 3c = 4.2259180043740918228659936792961587947…'); quoted('K = 3*c = 4.22591800437409182286...'); }
// the page's bounds: T(n)·(2/3)^n/3 from above, (T(n) − 1)·(2/3)^n/3 from below
for (const [n, d] of [[500, 86], [2000, 110], [5678, 110], [5678, 990]]) { const b = S.cBounds(C.T, n, d); ok(cStr.startsWith(b.common.slice(0, Math.min(b.common.length, 400))), `cBounds at ${n}`); ok(b.common.length - 2 >= d - 2, `cBounds at ${n} fixes ${b.common.length - 2} decimals`); ok(b.lo <= b.hi); }
ok(5678 * Math.log10(1.5) + Math.log10(3) > 1000, 'the b-file range fixes about 1000 decimals');
// δ(n) exactly: with X = T(n)·3^k − T(n+k)·2^k, X/3^k < δ(n) < (X + 2^k)/3^k
const KK = 80, P2 = 2n ** BigInt(KK), P3 = 3n ** BigInt(KK);
{ let maxErr = 0, at = 0, maxErr2000 = 0, at2000 = 0;
  for (let n = 0; n < N; n++) {
    const X = T[n] * P3 - T[n + KK] * P2; if (X < 0n || X + P2 > P3) assert.fail(`0 < δ(${n}) < 1`);
    if (B(n) ? 3n * X < P3 : 3n * (X + P2) > 2n * P3) assert.fail(`δ(${n}) against the thirds`);
    const d = Number(X * 10n ** 15n / P3) / 1e15; if (Math.abs(d - C.delta[n]) > 1e-9) assert.fail(`δ(${n}) as a float: ${d} against ${C.delta[n]}`);
    const e = (d - B(n)) / 2; if (!(Math.abs(e) < 1 / 3) || Math.abs(e - C.err[n + 1]) > 1e-9) assert.fail(`error at ${n + 1}`);
    if ((e < 0) !== (B(n) === 1)) assert.fail('sign of the error');
    if (Math.abs(e) > maxErr) { maxErr = Math.abs(e); at = n + 1; } if (n + 1 <= 2000 && Math.abs(e) > maxErr2000) { maxErr2000 = Math.abs(e); at2000 = n + 1; }
  }
  checks += 5; eq(at2000, 113); eq(maxErr2000.toFixed(4), '0.3297'); eq(at, 3042); eq(maxErr.toFixed(4), '0.3320');
}
// a(n) = round(c·(3/2)^n) and T(n) = ceiling(3c·(3/2)^n), with the 420-digit c, as far as its precision reaches (n ≤ 2000)
for (let n = 0; n <= 2000; n++) {
  const p3 = 3n ** BigInt(n), p2 = 2n ** BigInt(n), lo = cLo * p3 / p2, hi = cHi * p3 / p2 + 1n;      // c·(3/2)^n·10^D between lo and hi
  if (n >= 1) { const r1 = (lo + SC / 2n) / SC, r2 = (hi + SC / 2n) / SC; if (r1 !== A[n] || r2 !== A[n]) assert.fail(`a(${n}) = round(c·(3/2)^n)`); }
  const c1 = (3n * lo + SC - 1n) / SC, c2 = (3n * hi + SC - 1n) / SC; if (c1 !== T[n] || c2 !== T[n]) assert.fail(`T(${n}) = ceiling(K·(3/2)^n)`);
}
checks += 2;
quoted('T(n) = ceiling(K·(3/2)^n)'); quoted('|a(n) − c·(3/2)^n| < 1/3');
// the first table's column c·(3/2)^n
eq((Number(cStr.slice(0, 18)) * 1.5 ** 5).toFixed(4), '10.6969');
// the fractional part of K·(3/2)^2
{ const x = 3n * cLo * 9n / 4n, frac = Number(x % SC * 10000n / SC) / 10000; eq(x / SC, 9n); ok(frac > 0.5 && frac.toFixed(4) === '0.5083'); quoted('K·(3/2)² = 9.5083…'); }
// Mahler's map: T(n) − 1 follows x → ceiling(3x/2)
{ let m = 4n; for (let n = 0; n < 300; n++) { if (m !== T[n] - 1n) assert.fail('Mahler orbit of 4'); m = (3n * m + 1n) / 2n; } checks++; quoted('T(n) − 1 = 4, 6, 9, 14, 21, 32, …'); }

// ---------------------------------------------------------------- 05: the parity bits
quoted('1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, …'); same(Array.from({ length: 16 }, (_, i) => B(i)), [1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1]);
function refStats(M) {
  let odd = 0; const blocks = new Array(8).fill(0), runs = [{}, {}]; let longest = [0, 0, 0];
  for (let i = 0; i < M; i++) odd += B(i);
  for (let i = 0; i + 2 < M; i++) blocks[parseInt('' + B(i) + B(i + 1) + B(i + 2), 2)]++;
  let i = 0; while (i < M) { let j = i; while (j < M && B(j) === B(i)) j++; runs[B(i)][j - i] = (runs[B(i)][j - i] || 0) + 1; if (j - i > longest[0]) longest = [j - i, i, B(i)]; i = j; }
  return { odd, blocks, runs, longest, z: (2 * odd - M) / Math.sqrt(M) };
}
const REF = {}; for (const M of [100, 500, 1000, 2000, 5678]) {
  const r = REF[M] = refStats(M), p = S.parityStats(C.bit, M);
  eq(p.odd, r.odd); same(p.blocks, r.blocks); same([p.longest.len, p.longest.start, p.longest.value], r.longest); ok(Math.abs(p.z - r.z) < 1e-12);
  for (const v of [0, 1]) for (const L in r.runs[v]) eq(p.runs[v][L], r.runs[v][L], `runs of ${v} of length ${L} among ${M}`);
}
eq(REF[5678].odd, 2821); eq(REF[2000].odd, 987); same(REF[5678].longest, [12, 3042, 1]); same(REF[2000].longest, [10, 113, 1]);
ok(Math.abs(REF[5678].z) < 2 && Math.abs(REF[2000].z) < 2, 'within two standard deviations of a fair coin');
// a run of even terms starting at T has val2(T) terms, a run of odd terms val2(T − 1)
{ const v2 = x => { let k = 0; while (x % 2n === 0n) { x /= 2n; k++; } return k; }; let i = 0, runs = 0;
  while (i < N) { let j = i; while (B(j) === B(i)) j++; if (j - i !== v2(B(i) ? T[i] - 1n : T[i])) assert.fail(`run at ${i}`); runs++; i = j; } checks++; var RUNS = runs;
  for (let x = 2n; x < 3000n; x++) { const y = 3n * x / 2n; if (x % 2n === 0n ? v2(y) !== v2(x) - 1 : (x > 1n && v2(y - 1n) !== v2(x - 1n) - 1)) assert.fail(`one factor 2 is used up at ${x}`); } checks++; }
// Antihydra as the page states it: b = 2·(even terms) − (odd terms) on the orbit of 8; listed values of A386792
{ const o = S.orbit(8, OEIS.A386792.length); OEIS.A386792.forEach((v, i) => eq(o[i], BigInt(v), `A386792(${i})`)); }

// ---------------------------------------------------------------- 06: the orbits
{ const f = x => Math.floor(3 * x / 2), LIM = 20000, owner = new Int32Array(LIM + 1);
  for (let x = 0; x < 100000; x++) if (!(f(x + 1) - f(x) === (x % 2 ? 2 : 1))) assert.fail('f(x+1) − f(x)'); checks++;
  for (let r = 2; r <= LIM; r += 3) for (let x = r; x <= LIM; x = f(x)) { if (owner[x]) assert.fail(`${x} is in two orbits`); owner[x] = r; }
  for (let x = 2; x <= LIM; x++) { if (!owner[x]) assert.fail(`${x} is in no orbit`); const r = S.rootOf(x); if (Number(r.root) !== owner[x]) assert.fail(`rootOf(${x})`);
    const p = S.pred(BigInt(x)); if (x % 3 === 2 ? p !== null : f(Number(p)) !== x) assert.fail(`pred(${x})`); }
  checks += 3;
  // the table of orbits, and the listed entries
  OEIS.A061418.forEach((v, i) => eq(S.orbit(2, 40)[i], BigInt(v), `A061418(${i + 1})`));
  same(S.orbit(11, 10), [11, 16, 24, 36, 54, 81, 121, 181, 271, 406]); same(S.orbit(14, 9), [14, 21, 31, 46, 69, 103, 154, 231, 346]);
  // the constants: x − 1 < κ(x) < x, κ(f(x)) = (3/2)·κ(x), increasing; κ(2) = K(3) (A083286), κ(5) = K
  let prev = 0; for (let x = 2; x <= 300; x++) { const k = Number(S.kappa(x, 12)); if (!(k > x - 1 && k < x && k > prev)) assert.fail(`κ(${x}) = ${k}`); if (Math.abs(Number(S.kappa(f(x), 12)) - 1.5 * k) > 1e-9) assert.fail('κ(f(x))'); prev = k; } checks++;
  ok(S.kappa(2, 30).startsWith('1.6222705028847673159569509828'), 'κ(2) = K(3), digits of A083286'); ok(S.kappa(5, 30).startsWith('4.22591800437409182286599367929')); quoted('K(3) = 1.62227050288…');
  // the first differences of any orbit are its halves
  for (let r = 2; r < 200; r++) { const o = S.orbit(r, 30); for (let i = 0; i + 1 < 30; i++) if (o[i + 1] - o[i] !== o[i] / 2n) assert.fail('differences'); } checks++;
  // where the first terms sit
  same([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => owner[Number(A[n])]), [2, 2, 5, 5, 11, 11, 11, 11, 11, 11, 122, 122]);
  // A070885(n) = 3·A061419(n−1), its own rule, and A061418 = A061419 + 1
  OEIS.A070885.forEach((v, i) => { if (i) { eq(v, 3 * OEIS.A061419[i - 1]); const p = OEIS.A070885[i - 1]; eq(v, p % 2 ? 3 * (p + 1) / 2 : 3 * p / 2); } });
  OEIS.A061419.forEach((v, i) => eq(v + 1, OEIS.A061418[i])); quoted('A070885(n) = 3·A061419(n−1) = 3·(A061418(n−1) − 1) for n ≥ 2');
}

// ---------------------------------------------------------------- 07: the family, each from its own definition
{ // a formula, not a shortcut: where a 16-digit c stops, and the drift of unrounded 3/2 steps
  const T = [5n], A = [0n]; for (let n = 1; n <= 2000; n++) { A.push(T[n - 1] / 2n); T.push(T[n - 1] * 3n / 2n); }
  const c = 1.4086393347913639; let exact = 0, one = 0;
  for (let n = 1; n <= 140; n++) { const r = BigInt(Math.round(c * 1.5 ** n)), d = r > A[n] ? r - A[n] : A[n] - r; if (d === 0n && exact === n - 1) exact = n; if (d <= 1n && one === n - 1) one = n; }
  ok(exact >= 80 && exact <= 92 && one >= exact && one <= 98, `16-digit c: exact to ${exact}, within 1 to ${one}`); console.log(`round(c·(3/2)^n) with a double: exact to n = ${exact}, within 1 to n = ${one}`);
  const worst = j => { let w = 0; for (let m = 1; m + j <= 2000; m++) { const x = A[m + j] * 2n ** BigInt(j) - A[m] * 3n ** BigInt(j); w = Math.max(w, Number(x < 0n ? -x : x) / 2 ** j); } return w; };
  same([1, 2, 3, 4].map(worst), [0.5, 0.75, 1.125, 1.6875]);
  for (let n = 1; n <= 60; n++) ok(Math.abs(Number(A[n]) / (2 * 1.5 ** (n - 1)) - c / (4 / 3)) < (n < 8 ? 0.2 : 0.01), 'unrounded powers are 4/3 against c');
  ok(Math.abs(1 - (4 / 3) / c - 0.0534) < 0.001, 'about 5 % too small');
  ok(html.includes('A formula, not a shortcut') && html.includes('0.176·n decimal digits'), 'shortcut text');
}
{ // the rounding map: the kind of step from two neighbouring parity bits; ups and downs alternate
  const T = [5n]; for (let n = 1; n <= 5678; n++) T.push(T[n - 1] * 3n / 2n); const A = n => T[n - 1] / 2n;
  let last = 0; const cnt = [0, 0, 0];
  for (let n = 2; n <= 5678; n++) { const x3 = 3n * A(n - 1), direct = x3 % 2n === 0n ? 0 : 2n * A(n) > x3 ? 1 : 2, b0 = T[n - 2] % 2n, b1 = T[n - 1] % 2n, byBits = b0 === b1 ? 0 : b0 ? 1 : 2;
    eq(direct, byBits, `rounding kind at n = ${n}`); eq(direct, [0, 0, 2, 1][Number(T[n - 2] % 4n)]); if (direct) { ok(direct !== last, `alternation at n = ${n}`); last = direct; } cnt[direct]++; }
  ok(Math.abs(cnt[1] - cnt[2]) <= 1 && cnt[0] + cnt[1] + cnt[2] === 5677, 'ups and downs differ by at most one');
  ok(html.includes('the ups and downs alternate strictly') && html.includes('id="rnd"'), 'rounding map text');
}
{ // the two grey rows of the strip: 3·a(n−1)/2 with its rounding, and the curve c·(3/2)^n
  let T = [5n]; const A = [0n]; for (let n = 1; n <= 400; n++) { A.push(T[n - 1] / 2n); T.push(T[n - 1] * 3n / 2n); }
  for (let n = 2; n <= 400; n++) { const x3 = 3n * A[n - 1]; if (A[n - 1] % 2n === 0n) eq(2n * A[n], x3, 'even term: exact step'); else eq(2n * A[n] - x3, T[n - 2] % 4n === 3n ? 1n : -1n, `rounding at n = ${n}`); }
  const c = parseFloat(S.C_KOTESOVEC); for (let n = 1; n <= 16; n++) ok(Math.abs(Number(A[n]) - c * 1.5 ** n) < 1 / 3, `a(${n}) within 1/3 of the curve`);
  same([7, 11, 81, 183, 411, 617].map(v => { const n = A.indexOf(BigInt(v)); return 2n * A[n + 1] > 3n * A[n] ? 'up' : 'down'; }), ['up', 'down', 'up', 'down', 'up', 'down']);
  ok(html.includes('The gold row is A112088 itself, the reference') && html.includes('T(n−2) ≡ 3 (mod 4)'), 'section 07 explains the reference row');
}
const FAM = S.family(60), fam = id => FAM.find(f => f.id === id).terms;
{ const floorDiv = (x, y) => { const q = x / y; return (x % y !== 0n && (x < 0n) !== (y < 0n)) ? q - 1n : q; };
  const ref = {};
  ref.A333588 = [0n, -2n]; for (let n = 2; n <= 60; n++) ref.A333588.push(floorDiv(-3n * ref.A333588[n - 1], 2n));
  OEIS.A333588.forEach((v, i) => eq(ref.A333588[i + 1], BigInt(v), `A333588(${i + 1})`));
  for (let n = 1; n <= 60; n++) if (fam('A333588')[n] !== (ref.A333588[n] < 0n ? -ref.A333588[n] : ref.A333588[n])) assert.fail('|A333588|');
  ref.A333589 = [0n, 2n]; for (let n = 2; n <= 60; n++) { const p = ref.A333589[n - 1]; ref.A333589.push(3n * p / 2n | (p * BigInt(n) % 2n)); }
  OEIS.A333589.forEach((v, i) => eq(ref.A333589[i + 1], BigInt(v), `A333589(${i + 1})`)); same(fam('A333589').slice(1), ref.A333589.slice(1));
  OEIS.A117590.forEach((v, i) => { const n = i + 1, q = 2n ** BigInt(n - 1), x = 2n * 3n ** BigInt(n - 1); eq(BigInt(v), x % q ? x / q + 1n : x / q); eq(fam('A117590')[n], BigInt(v)); });
  OEIS.A002379.forEach((v, n) => { eq(BigInt(v), 3n ** BigInt(n) / 2n ** BigInt(n)); if (n >= 2) eq(fam('A002379')[n - 1], BigInt(v)); });
  OEIS.A061419.forEach((v, i) => { if (i) { eq(BigInt(v), (3n * BigInt(OEIS.A061419[i - 1]) + 1n) / 2n); eq(fam('A061419')[i], BigInt(v)); } });
  OEIS.A061418.forEach((v, i) => eq(fam('A061418')[i + 1], BigInt(v)));
  { let sum = 1; OEIS.A005428.forEach((v, i) => { if (i) { eq(v, Math.ceil((1 + sum) / 2)); sum += v; } if (i >= 2) eq(fam('A005428')[i - 1], BigInt(v)); }); }
  same(fam('A112088').slice(1), A.slice(1, 61));
  const d = id => S.firstDiff(fam('A112088'), fam(id), 60);
  same(['A333588', 'A333589', 'A117590', 'A002379', 'A061419', 'A061418', 'A005428'].map(d), [13, 11, 7, 6, 4, 3, 3]);
  eq(fam('A333588')[13], 275n); eq(A[13], 274n); eq(fam('A333589')[11], 121n); eq(A[11], 122n); eq(fam('A117590')[7], 23n); eq(fam('A002379')[6], 17n);
  same([1, 2, 3, 4, 5, 6].map(n => fam('A002379')[n]), [2, 3, 5, 7, 11, 17]); quoted('gives 2, 3, 5, 7, 11, 17: six primes, with 16 replaced by 17');
  // the pair table
  const five = ['A112088', 'A333588', 'A333589', 'A117590', 'A002379'], pairs = [];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 5; j++) pairs.push(S.firstDiff(fam(five[i]), fam(five[j]), 60));
  same(pairs, [13, 11, 7, 6, 11, 7, 6, 7, 6, 6]);
  // why |A333588| agrees up to a(12): for n ≤ 11, (a(n) and T(n−1) odd) ⇔ (a(n) odd and n even); at n = 12 not
  for (let n = 1; n <= 11; n++) eq(A[n] % 2n === 1n && T[n - 1] % 2n === 1n, A[n] % 2n === 1n && n % 2 === 0);
  eq(A[12], 183n); eq(T[11], 366n); quoted('183 is odd, T(11) = 366 is even, and A112088 rounds 274.5 down while A333588 rounds it up');
  // A333589 follows the orbit of 11 from n = 5 to n = 40
  { const o = S.orbit(11, 60); let leave = 0; for (let n = 5; n <= 60; n++) if (ref.A333589[n] !== o[n - 5]) { leave = n; break; } eq(leave, 41); }
}

// ---------------------------------------------------------------- 08: residues and primes
{ let cop = 0; const m9 = new Array(9).fill(0), m3 = [0, 0, 0];
  for (let n = 1; n <= N; n++) {
    if (T[n] !== 3n * A[n] + BigInt(B(n - 1)) || Number(T[n] % 3n) !== B(n - 1)) assert.fail('T(n) = 3·a(n) + b(n−1)');
    if (n >= 2) { const want = B(n - 2) === B(n - 1) ? 0 : B(n - 1) ? 1 : 2; if (Number(A[n] % 3n) !== want) assert.fail(`a(${n}) mod 3`); }
    if (Number(A[n] % 2n) !== Number((T[n - 1] >> 1n) & 1n)) assert.fail('parity of a(n)');
    m9[Number(A[n] % 9n)]++; m3[Number(A[n] % 3n)]++; if (A[n] % 2n && A[n] % 3n) cop++;
  }
  checks += 3; eq(m9[1], 0); eq(m9[8], 0); ok(m9.every((v, i) => i === 1 || i === 8 || v > 0));
  for (const m of [2, 3, 4, 5, 6, 7, 8, 9]) { const r = S.residues(C.a, N, m), ref = new Array(m).fill(0); for (let n = 1; n <= N; n++) ref[Number(A[n] % BigInt(m))]++; same(r, ref); if (m !== 9) ok(r.every(v => v > 0), `every class modulo ${m}`); }
  ok(Math.abs(m3[0] / N - .5) < .02 && Math.abs(m3[1] / N - .25) < .02); ok(Math.abs(cop / N - .25) < .02, `coprime to 6: ${cop / N}`); var COP = cop;
  // the mod 18 step of the proof: a ≡ 1 (mod 9) ⇔ T ≡ 2 or 3 (mod 18); a ≡ 8 ⇔ T ≡ 16 or 17; no T(n), n ≥ 1, is ≡ 2 (mod 3)
  for (let t = 0; t < 18; t++) { eq(Math.floor(t / 2) % 9 === 1, t === 2 || t === 3); eq(Math.floor(t / 2) % 9 === 8, t === 16 || t === 17); }
  for (let n = 1; n <= N; n++) if (T[n] % 3n === 2n) assert.fail('T ≡ 2 (mod 3)'); checks++;
}
// primes: an independent test (trial division to 10^4, then Fermat to the bases 2, 3, 5, 7) against the page's
const smallP = []; for (let i = 2; i < 10000; i++) if (smallP.every(p => p * p > i || i % p)) smallP.push(i);
const powmod = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
function refPrime(x) { if (x < 2n) return false; for (const p of smallP) { const q = BigInt(p); if (x === q) return true; if (x % q === 0n) return false; } if (x < 100000000n) return true; return [2n, 3n, 5n, 7n].every(b => powmod(b, x - 1n, x) === 1n); }
const PA = [1, 2, 3, 4, 5, 15, 23, 52, 67, 83, 151, 428, 576, 1227, 1267, 1309, 1701, 4169, 4378], PT = [0, 1, 7, 8, 9, 13, 29, 65, 135, 164, 169, 178, 182, 272, 730, 940, 1053, 1419, 2330, 3620, 4177];
{ const lim = FULL ? N : S.PRIME_LIMIT, pa = [], pt = [];
  for (let n = 1; n <= lim; n++) { const p = refPrime(A[n]); if (p !== S.isProbablePrime(A[n])) assert.fail(`primality of a(${n})`); if (p) pa.push(n); }
  for (let n = 0; n <= lim; n++) { const p = refPrime(T[n]); if (p !== S.isProbablePrime(T[n])) assert.fail(`primality of T(${n})`); if (p) pt.push(n); }
  same(pa, PA.filter(n => n <= lim)); same(pt, PT.filter(n => n <= lim));
  same(S.PRIMES_OFFLINE.a, PA.filter(n => n > 2000)); same(S.PRIMES_OFFLINE.T, PT.filter(n => n > 2000));
  // the offline indices and their neighbourhoods
  for (const n of S.PRIMES_OFFLINE.a) for (let k = n - 12; k <= n + 12; k++) eq(S.isProbablePrime(A[k]) && refPrime(A[k]), k === n, `a(${k})`);
  for (const n of S.PRIMES_OFFLINE.T) for (let k = n - 12; k <= n + 12; k++) eq(S.isProbablePrime(T[k]) && refPrime(T[k]), k === n, `T(${k})`);
  for (let x = 0n; x < 20000n; x++) { let p = x > 1n; for (let d = 2n; d * d <= x; d++) if (x % d === 0n) { p = false; break; } if (S.isProbablePrime(x) !== p) assert.fail(`isProbablePrime(${x})`); } checks++;
  eq(A[15], 617n); eq(A[6], 16n); quoted('a(6) = 16 is not 13');
  console.log(`primes among a(n), n ≤ ${lim}: ${pa.length}; among T(n): ${pt.length}${FULL ? '' : ' (run with --full for all 5678)'}`);
}
const expectA = M => { let e = 0; for (let n = 1; n <= M; n++) e += 1 / (A[n].toString().length < 16 ? Math.log(Number(A[n])) : Math.log(Number(A[n].toString().slice(0, 16))) + (A[n].toString().length - 16) * Math.LN10); return e; };
const expectT = M => { let e = 0; for (let n = 0; n <= M; n++) e += 1 / (T[n].toString().length < 16 ? Math.log(Number(T[n])) : Math.log(Number(T[n].toString().slice(0, 16))) + (T[n].toString().length - 16) * Math.LN10); return e; };
for (const M of [500, 2000, 5678]) ok(Math.abs(C.expect[M] - expectA(M)) < 1e-6, `sum of 1/ln a(k) to ${M}`);

// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'textBaseline', 'globalAlpha'].includes(k) ? '' : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'tree', 'ret', 'mosaic', 'walk', 'orb', 'fam', 'rnd', 'pr']);
function renderPage(limit, width = 900) {
  const els = {}, vals = { limit: String(limit), vN: '500', vC: 'bit', vS: '7', treeS: '7' };
  const el = id => els[id] || (els[id] = { id, value: vals[id] || '', options: [{ value: '500' }, { value: '2000' }, { value: '5678' }], textContent: '', innerHTML: '',
    getBoundingClientRect: () => ({ width, height: 420, left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] }, window: { devicePixelRatio: 1, addEventListener() {} }, location: { search: `?sync&limit=${limit}` } };
  vm.createContext(ctx);
  vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,drawViews,drawTree,get C(){return C},get PR(){return PR}};})()', ctx);
  const plain = id => (els[id].innerHTML || els[id].textContent).replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  for (const id in els) { if (/class="bad"/.test(els[id].innerHTML)) assert.fail(`the page reports a failure in #${id}: ${plain(id)}`); if (/NaN|undefined/.test(els[id].innerHTML + els[id].textContent)) assert.fail(`#${id}: ${plain(id)}`); }
  checks++;
  return { PAGE: ctx.PAGE, els, plain, width };
}
function probe(R, id, need = 5, px = 7) { const f = R.PAGE.HOVER[id]; assert.ok(typeof f === 'function', `HOVER.${id} is registered`); let hits = 0, sample = ''; const all = new Set();
  for (let x = 3; x < R.width; x += px) for (let y = 3; y < 420; y += px) { const h = f(x, y); if (h) { assert.ok(typeof h.html === 'string' && h.html.length > 10 && Number.isFinite(h.x) && Number.isFinite(h.y), `HOVER.${id} answers properly`); assert.ok(!/NaN|undefined/.test(h.html), `HOVER.${id}: ${h.html}`); hits++; sample = h.html; all.add(h.html); } }
  assert.ok(hits > need, `HOVER.${id} answers at ${hits} of the probed positions`); checks++; return { sample: sample.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all: [...all].map(s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')) }; }
const signed = (x, d = 4) => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(d), pct = (x, d = 2) => (100 * x).toFixed(d) + ' %';

let t0 = Date.now();
for (const limit of [2000, 5678, 500]) {
  const R = renderPage(limit), { plain } = R, r = refStats(limit);
  eq(R.PAGE.C.N, limit);
  ok(plain('listedLine').includes('39 of 39 agree') && plain('listedLine').includes('agree with T in 40 places') && !plain('listedLine').includes('only'), 'listedLine');
  ok(plain('shortBit').includes(`${big(r.odd)} are odd (${pct(r.odd / limit, 1)}), ${signed(r.z, 2)} standard deviations`), `shortBit: ${plain('shortBit')}`);
  ok(plain('shortFam').includes('|A333588| equals A112088 for n ≤ 12, A333589 for n ≤ 10, A117590 for n ≤ 6, and A002379 read from its third term for n ≤ 5'), 'shortFam');
  ok(plain('reduceLine').includes(`Checked for n ≤ ${big(limit)}`) && plain('reduceLine').includes('agree at every n'), 'reduceLine');
  ok(plain('treeLine').includes('For steps 1 to 18 (4,162 nodes) the counts equal a(n)'), 'treeLine');
  ok(plain('strictLine').includes('2, 3, 4, 6, 9, 14, 21, 31, 47, 70, 105, 158') && plain('strictLine').includes('These are the terms A005428(2)'), 'strictLine');
  ok(plain('runCheck').includes('is the number of factors 2 every time') && plain('orbLine').includes('each lies in exactly one orbit') && plain('orbLine').includes('are the orbits of 2, 5 and 8'), 'runCheck, orbLine');
  ok(plain('famLine').includes('all 266 compared terms agree') && plain('a589Line').includes('at n = 11 (121 against 122) and then follows the orbit of 11 under x → floor(3x/2) until n = 40'), 'famLine, a589Line');
  ok(plain('famRows').includes('12 275 at n = 13 274') && plain('famRows').includes('10 121 at n = 11 122') && plain('famRows').includes('6 23 at n = 7 24') && plain('famRows').includes('5 17 at n = 6 16'), `famRows: ${plain('famRows')}`);
  ok(plain('pairRows').includes('A112088 13 11 7 6') && plain('pairRows').includes('A117590 6'), 'pairRows');
  ok(plain('whereLine').includes('2 (2), 3 (2, step 1), 5 (5), 7 (5, step 1), 11 (11), 16 (11, step 1)') && plain('whereLine').includes('81 (11, step 5), 122 (122)'), 'whereLine');
  ok(plain('mod3Line').includes('the rule holds at every n') && plain('modLine').includes('No term is ≡ 1 or 8 (mod 9)'), 'mod lines');
  ok(plain('parityLine').includes(`has ${r.longest[0]} ${r.longest[2] ? 'odd' : 'even'} terms and starts at n = ${big(r.longest[1])}`), `parityLine: ${plain('parityLine')}`);
  ok(plain('blockRows').includes(r.blocks.map(big).join(' ')), 'blockRows');
  for (const M of [100, 500, 1000, 2000, 5678].filter(m => m <= limit)) ok(plain('parRows').includes(`M = ${big(M)} ${big(REF[M].odd)} ${big(M - REF[M].odd)} ${pct(REF[M].odd / M)} ${signed(REF[M].z, 2)}`), `parRows ${M}`);
  for (let L = 1; L <= 6; L++) ok(plain('runRows').includes(`${L} ${r.runs[1][L] || 0} ${r.runs[0][L] || 0} ${(limit / 2 ** (L + 2)).toFixed(1)}`), `runRows ${L}`);
  { let w = 0, lo = 0, hi = 0; for (let i = 0; i < limit; i++) { w += B(i) ? 1 : -1; lo = Math.min(lo, w); hi = Math.max(hi, w); } const m = x => (x < 0 ? '−' : '') + Math.abs(x);
    ok(plain('walkLine').includes(`the walk stands at ${m(w)}, and it has stayed between ${m(lo)} and ${hi}`), `walkLine: ${plain('walkLine')}`); }
  const lastA = PA.filter(n => n <= limit), lastT = PT.filter(n => n <= limit), mark = l => l.map(n => big(n) + (n > 2000 ? '†' : '')).join(', ');
  ok(plain('primeRows').includes(`${mark(lastA)} ${lastA.length} ${expectA(limit).toFixed(1)} ${(.75 * expectA(limit)).toFixed(1)}`), `primeRows a: ${plain('primeRows')}`);
  ok(plain('primeRows').includes(`${mark(lastT)} ${lastT.length} ${expectT(limit).toFixed(1)} ${(.75 * expectT(limit)).toFixed(1)}`), `primeRows T: ${plain('primeRows')}`);
  ok(plain('shortPrimes').includes(`there are ${lastA.length} primes`) && plain('shortPrimes').includes(`about ${expectA(limit).toFixed(1)}, and ${(.75 * expectA(limit)).toFixed(1)} after`), 'shortPrimes');
  ok(plain('primeLine').includes(`the largest is a(${big(lastA[lastA.length - 1])}), with ${big(A[lastA[lastA.length - 1]].toString().length)} digits`), 'primeLine');
  ok(plain('cLine').includes('The 67 decimals on the entry are all confirmed'), 'cLine'); ok(cStr.startsWith(plain('cDigits').slice(4, -1)) && plain('cDigits').length > 80, `cDigits: ${plain('cDigits')}`);
  ok(plain('status').includes(`${big(limit)} terms; a(${limit}) has ${big(A[limit].toString().length)} digits`), 'status');
  if (limit === 2000) {
    ok(plain('recLine').includes(`rounded up ${big(UP2000)} times`) && plain('roundLine').includes('the largest distance is 0.3297, at n = 113, and the sign follows the parity every time'), `recLine, roundLine: ${plain('roundLine')}`);
    ok(plain('cLine').includes('they share the 110 decimals shown below') && plain('briefC').includes('110 decimals from 2,000 terms'), 'cLine digits');
    ok(plain('listedLine').includes('the terms a(100), a(1000) are stored on this page and agree'), 'b-file line');
    // the first table and the tree table, cell by cell
    const cells = id => R.els[id].innerHTML.split('</tr>').filter(x => x.includes('<td')).map(x => [...x.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim()));
    const first = cells('firstRows'); eq(first.length, 20);
    first.forEach((row, i) => { const n = i + 1; same(row.slice(0, 6), [n, n === 1 ? 2 : A[n - 1], T[n - 1] - 3n, T[n - 1], B(n - 1) ? 'odd' : 'even', A[n]]); eq(row[6], (Number(cStr.slice(0, 18)) * 1.5 ** n).toFixed(4)); eq(row[7], signed(Number(A[n]) - Number(cStr.slice(0, 18)) * 1.5 ** n)); });
    const tr = cells('treeRows'); eq(tr.length, 10); let E = 0;
    tr.forEach((row, i) => { const add = i ? Number(A[i]) : 2; E += add; const h = heapCounts(E); same(row, [i + 1, add, E, E + 1, h.two, h.one, h.none, A[i + 1], Math.floor((E + 3) / 2)]); });
    const orb = cells('orbRows'); eq(orb.length, 10); eq(orb[1][0], '5'); ok(orb[1][2].startsWith('4.22591800437409') && orb[0][2].startsWith('1.62227050288476') && orb[2][3].includes('A386792') && orb[3][3].startsWith('no') && orb[4][3] === 'not found', 'orbRows');
    eq(orb[1][4].startsWith('2, 3, 5, 7, 11, 16, 24'), true);
    const mod = cells('modRows'); eq(mod.length, 8); eq(mod[7][2], '1, 8'); ok(mod.slice(0, 7).every(m => m[2] === 'none'));
    ok(plain('retLine').includes('are in the middle third'), 'retLine');
    { let low = 0, high = 0, mid = 0, mid1 = 0; for (let n = 0; n < 2000; n++) { const X = T[n] * P3 - T[n + KK] * P2; if (3n * (X + P2) <= P3) low++; else if (3n * X >= 2n * P3) high++; else { mid++; mid1 += B(n); } }
      ok(plain('retLine').includes(`${big(low)} are below 1/3, ${big(high)} are above 2/3, and ${big(mid)} are in the middle third; of those, ${big(mid1)} belong to an odd T(n) and ${big(mid - mid1)} to an even one`), `retLine: ${plain('retLine')}`); ok(mid1 > 100 && mid - mid1 > 100, 'both bits occur in the middle third'); }
    // tooltips on every canvas, in both colour modes, and on the trees at every step
    for (const id of canvasIds) probe(R, id, 5, 11);
    for (const mode of ['two', 'bit']) { R.els.vC.value = mode; R.PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(R, id, 5, 11); ok(R.els.vLegend.innerHTML.includes(mode === 'two' ? 'even, odd' : 'T(n−1) odd: a(n) = (T(n−1) − 1)/2'), `legend follows the colour mode ${mode}`); }
    for (const [id, radial] of [['v1', true], ['tree', false]]) for (let s = 1; s <= 10; s++) {
      const line = R.PAGE.drawTree(id, s, radial), Es = Number(T[s - 1]) - 3, h = heapCounts(Es), p = probe(R, id, 2, s > 6 ? 5 : 9);
      ok(line.includes(`Step ${s}: ${s === 1 ? 2 : A[s - 1]} edges added, ${Es} in all.`) && line.includes(`a(${s}) = ${A[s]}.`) && line.includes(`${h.none} nodes without a child`) && line.includes('1 with one child') === (h.one === 1), `tree line at step ${s}: ${line}`);
      ok(p.all.some(t => t.includes('no child: a leaf, counted')), `a leaf answers at step ${s}`); if (s > 1) ok(p.all.some(t => t.includes('two children: full, not counted')), 'a full node answers');
      if (h.one) ok(p.all.some(t => t.includes('one child: counted as a leaf by the entry')), `the node with one child answers at step ${s}`);
      if (s > 2) ok(p.all.some(t => t.includes('new in this step')) && p.all.some(t => t.startsWith(' edge ') || t.startsWith('edge ')), `new edges and an edge tooltip at step ${s}`);
      ok(p.all.every(t => /after step \d+/.test(t)), 'every tree tooltip says the step');
    }
    ok(/n .*a\(n\).*T\(n−1\).*a\(n\) − c·\(3\/2\)ⁿ.*a\(n\) mod 3/.test(probe(R, 'v3').sample), 'term tooltip rows');
    ok(probe(R, 'rnd').all.some(x => x.includes('rounded up')) && probe(R, 'rnd').all.some(x => x.includes('exact')), 'rnd tooltip');
    ok(probe(R, 'v4').all.some(t => t.includes('the last digit: the hidden bit')) && probe(R, 'ret').sample.includes('fractional part of K·(3/2)ⁿ') && probe(R, 'mosaic').sample.includes('in a row'), 'v4, ret, mosaic tooltips');
    ok(probe(R, 'walk').sample.includes('standard deviations') && probe(R, 'orb').all.some(t => t.includes('A381677 (T)')) && probe(R, 'orb').all.some(t => t.includes('an orbit starts here')), 'walk, orb tooltips');
    ok(probe(R, 'fam').all.some(t => t.includes('equal')) && probe(R, 'fam').all.some(t => t.includes('−1 from a(n)')) && probe(R, 'pr').all.some(t => t.includes('prime, 300 digits')), 'fam, pr tooltips');
  }
  if (limit === 5678) {
    ok(plain('listedLine').includes('the terms a(100), a(1000), a(5678) are stored on this page and agree; a(5678) has 1,000 digits'), 'b-file line');
    ok(plain('recLine').includes(`rounded up ${big(UP)} times`) && plain('roundLine').includes('the largest distance is 0.3320, at n = 3042'), `roundLine: ${plain('roundLine')}`);
    ok(plain('runCheck').includes(`on the ${big(RUNS)} runs`) && plain('modLine').includes(`${pct(COP / N, 1)} of the terms are coprime to 6`), 'runCheck, modLine');
    ok(plain('shortPrimes').includes('(the last 2 from an offline run)'), 'offline primes are marked');
    for (const id of canvasIds) probe(R, id, 5, 11);
  }
}
// a narrow canvas (phone width): every plot still answers
{ const R = renderPage(2000, 330); for (const id of canvasIds) probe(R, id, 3); }
console.log(`page rendered against the stub DOM four times in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------------------------------------------------------------- static page text
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(desc.length <= 160 && desc.length > 60, `description has ${desc.length} characters`);
ok(html.includes('<h2>Four pictures</h2>') && html.indexOf('<h2>Four pictures</h2>') < html.indexOf('<h2>In short</h2>'), 'the four pictures come first');
ok(html.indexOf('id="v1"') < html.indexOf('id="v2"') && /The growing tree<\/div><canvas id="v1"/.test(html), 'the growing tree is one of the four');
quoted('a(n) = floor((5 + a(1) + … + a(n−1))/2)'); quoted('counted                   E + 1 − floor(E/2) = ceiling(E/2) + 1 = floor((E + 3)/2)');
quoted('T(n) = T(n−1) + a(n) = T(n−1) + floor(T(n−1)/2) = floor(3·T(n−1)/2)'); quoted('a(n) = floor(A381677(n)/2) = A381677(n+1) − A381677(n)');
quoted('a(n+1) = floor(3·a(n)/2) + 1   if T(n−1) ≡ 3 (mod 4)'); quoted('c = K/3 = 5/3 − (1/9)·Σ b(j)·(2/3)^j');
quoted('The orbits of 2, 5, 8, 11, … are disjoint and together contain every integer from 2 on, once each.'); quoted('injective on evens but two starts can meet');
quoted('No term is ≡ 1 or 8 (mod 9).'); quoted('A112088 has no cross-references at all.'); quoted('by Juan Martin Rodriguez, March 2025');
quoted('a(n) = floor(A381677(n)/2) = A381677(n+1) - A381677(n).'); quoted('Counting only the nodes without children gives A005428(n+1) instead.');
ok(html.includes('href="../math-a117590/"'), 'links to the sister page');
// real minus signs everywhere except in the lines written in OEIS style
{ const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<pre>A112088\n[\s\S]*?<\/pre>/, '').replace(/<[^>]+>/g, ''); ok(!/[a-z0-9)] - [a-z0-9(]/i.test(body), 'minus signs are real minus signs'); }
console.log(`c = ${cStr.slice(0, 72)}…`);
console.log(`odd T(n) among the first ${N}: ${REF[N].odd} (${pct(REF[N].odd / N)}), z = ${REF[N].z.toFixed(2)}; longest run ${REF[N].longest[0]} at n = ${REF[N].longest[1]}`);
console.log(`all ${checks} checks passed`);
