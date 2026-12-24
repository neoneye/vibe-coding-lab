// Recompute every number quoted on the page, independently of the page's own helpers where practical,
// build the trees and count their leaves, and run the whole page against a stub DOM to read its text and tooltips.
// node test.mjs            all 5678 terms of the b-file range; primality for n ≤ 2000 and around the offline indices (about 18 s)
// node test.mjs --full     primality for every n ≤ 5678 as well (about 30 s)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,BFILE,C_KOTESOVEC,PRIME_LIMIT,PRIMES_OFFLINE,TAIL,step,orbit,pred,rootOf,val2,log10Big,lnBig,compute,cBounds,kappa,parityStats,residues,buildTree,isProbablePrime,family,firstDiff,threeAdic,rev3,bernoulliBins};', sandbox);
const S = sandbox.S, { OEIS } = S;
const scripts = [...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]); // the page's own; the blocks sq-… of the picture have their tests at the end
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
ok(PT.every(n => n < 2 || [1n, 4n].includes(T[n] % 9n)) && PA.every(n => A[n] === 3n || [2n, 4n, 5n, 7n].includes(A[n] % 9n)), 'primes and the classes modulo 9');
for (let n = 2; n <= N; n++) if (![0n, 1n, 4n, 6n].includes(T[n] % 9n)) assert.fail('T modulo 9'); checks++;
const expectA = M => { let e = 0; for (let n = 1; n <= M; n++) e += 1 / (A[n].toString().length < 16 ? Math.log(Number(A[n])) : Math.log(Number(A[n].toString().slice(0, 16))) + (A[n].toString().length - 16) * Math.LN10); return e; };
const expectT = M => { let e = 0; for (let n = 0; n <= M; n++) e += 1 / (T[n].toString().length < 16 ? Math.log(Number(T[n])) : Math.log(Number(T[n].toString().slice(0, 16))) + (T[n].toString().length - 16) * Math.LN10); return e; };
for (const M of [500, 2000, 5678]) ok(Math.abs(C.expect[M] - expectA(M)) < 1e-6, `sum of 1/ln a(k) to ${M}`);

// ---------------------------------------------------------------- additions of 9 December 2026, each recomputed from T alone
const NEW = {};
{ // 01: the b-file ends at the last term with at most 1000 digits
  eq(A[5678].toString().length, 1000); eq(A[5679].toString().length, 1001); eq(A[5677].toString().length, 1000);
  quoted('a(5678) is the last term with at most 1000 digits, the customary limit for a b-file; a(5679) has 1001.');
}
{ // 02: the last level of the tree. Level sizes are counted directly: a tree with M nodes fills the levels 1, 2, 4, … in turn.
  const last = M => { let cap = 1n, left = M; while (left > cap) { left -= cap; cap *= 2n; } return [left, cap]; };   // [nodes in the last level, its capacity]
  for (let E = 0; E < 300; E++) { const [l, c] = last(BigInt(E + 1)); let d = 0; while (2 ** (d + 1) <= E + 1) d++; eq(Number(c), 2 ** d); eq(Number(l), E + 2 - 2 ** d); }
  const count = lim => { let half = 0, quarter = 0, one = 0; const full = []; for (let n = 1; n <= lim; n++) { const [l, c] = last(T[n - 1] - 2n); if (l === c) full.push(n); if (2n * l <= c) half++; if (4n * l <= c) quarter++; if (A[n].toString()[0] === '1') one++; } return { half, quarter, one, full }; };
  NEW.fill = { 5678: count(5678), 2000: count(2000), 500: count(500) }; const f = NEW.fill[5678];
  same(f.full, [1, 6]); eq(f.half, 3321); eq(f.one, 1707);
  ok(Math.abs(f.half / N - Math.log2(1.5)) < 0.002 && Math.abs(f.quarter / N - Math.log2(1.25)) < 0.002 && Math.abs(f.one / N - Math.log10(2)) < 0.002, 'Weyl: the shares are near log2(1 + x) and log10 2');
  // the filled share is 2^x − 1 with x the fractional part of log2(T(n−1) − 1), checked in floating point for small n
  for (let n = 2; n <= 60; n++) { const [l, c] = last(T[n - 1] - 2n), x = Math.log2(Number(T[n - 1] - 1n)) % 1; if (l !== c) ok(Math.abs(Number(l) / Number(c) - (2 ** x - 1)) < 1e-9, `filled share at step ${n}`); }
  // full exactly when T(n−1) = 2^e + 1, which starts a run of e odd terms; powers of 2 among a(n), T(n), T(n) − 1
  const pow2 = x => x > 0n && (x & (x - 1n)) === 0n, pa = [], pt = [], pt1 = [];
  for (let n = 0; n <= N; n++) { if (n && pow2(A[n])) pa.push(n); if (pow2(T[n])) pt.push(n); if (pow2(T[n] - 1n)) pt1.push(n); }
  same(pa, [1, 6]); same(pt, []); same(pt1, [0, 5]); eq(T[5], 33n); eq(A[6], 16n);
  for (const n of pt1) { const e = (T[n] - 1n).toString(2).length - 1; for (let i = 0; i < e; i++) eq(B(n + i), 1); eq(B(n + e), 0); }
  quoted('That is so after step 1 (T(0) = 5) and after step 6 (T(5) = 33, a(6) = 16), and after no other step up to 5678.');
  // d children per node: trees built edge by edge
  const dary = (d, steps) => { const kids = [0]; let first = 0, add = d, E = 0; const out = []; for (let st = 1; st <= steps; st++) { for (let i = 0; i < add; i++) { while (kids[first] === d) first++; kids.push(0); kids[first]++; E++; } let open = 0, full = 0; for (const k of kids) k < d ? open++ : full++; out.push({ E, open, full }); add = open; } return out; };
  same(dary(2, 14).map(r => r.open), A.slice(1, 15)); same(dary(3, 10).map(r => r.open), [3, 5, 9, 15, 25, 41, 69, 115, 191, 319]); same(dary(4, 10).map(r => r.open), [4, 7, 13, 22, 39, 68, 119, 208, 364, 637]);
  quoted('d = 3:   counts 3, 5, 9, 15, 25, 41, 69, 115, 191, 319, …'); quoted('d = 4:   counts 4, 7, 13, 22, 39, 68, 119, 208, 364, 637, …');
  for (let d = 2; d <= 7; d++) { const r = dary(d, 11); r.forEach((x, i) => { eq(x.full, Math.floor(x.E / d)); eq(x.open, x.E + 1 - Math.floor(x.E / d)); if (i) { eq(x.E, 2 * r[i - 1].E + 1 - Math.floor(r[i - 1].E / d)); eq(x.E, Math.ceil((2 * d - 1) * r[i - 1].E / d) + 1); } });
    ok(Math.abs(r[10].open / r[9].open - (2 * d - 1) / d) < 0.02, `growth factor for d = ${d}`);
    // a shift s with floor((2d − 1)(E + s)/d) = 2E + 1 − floor(E/d) + s for every E exists for d = 2, s = 3 only
    const shifts = []; for (let sh = -40; sh <= 40; sh++) { let all = true; for (let E = 0; E < 200 && all; E++) if (Math.floor((2 * d - 1) * (E + sh) / d) !== 2 * E + 1 - Math.floor(E / d) + sh) all = false; if (all) shifts.push(sh); }
    same(shifts, d === 2 ? [3] : []); }
}
{ // 04: the middle third, the gap to 1/3, the first differences. δ(n) is between X/3^80 and (X + 2^80)/3^80, exactly.
  for (let n = 1; n <= 2000; n++) {      // the fractional part of c·(3/2)^n, with the 420-digit bounds for c
    const p3 = 3n ** BigInt(n), p2 = 2n ** BigInt(n), lo = cLo * p3 / p2, hi = cHi * p3 / p2 + 1n, fl = lo % SC, fh = hi % SC;
    if (lo / SC !== hi / SC) assert.fail(`c·(3/2)^${n} is too near an integer for the test`);
    if (B(n - 1) ? !(3n * fh < SC && fl > 0n) : !(3n * fl > 2n * SC)) assert.fail(`fractional part of c·(3/2)^${n}`);
    const half = x => (x + SC) / (2n * SC);                                       // (c/2)·(3/2)^n rounded
    if (half(lo) !== A[n + 1] - A[n] || half(hi) !== A[n + 1] - A[n]) assert.fail(`a(${n + 1}) − a(${n}) = round((c/2)·(3/2)^n)`);
  }
  checks += 2;
  const recs = []; let best = null; const kinds = [0, 0, 0];
  for (let n = 1; n <= N; n++) {
    const X = T[n] * P3 - T[n + KK] * P2, b0 = B(n - 1), b1 = B(n);
    let L = 0; while (B(n + L) !== b0) L++;
    // gap = δ(n)/3 (odd T(n−1)) or (1 − δ(n))/3 (even): (2/3)^L/3 < δ(n) or 1 − δ(n) < (2/3)^L
    const lo = b0 ? X : P3 - X - P2, hi = b0 ? X + P2 : P3 - X, p2 = 2n ** BigInt(L), p3 = 3n ** BigInt(L);
    if (!(3n * lo * p3 >= p2 * P3 && hi * p3 <= p2 * P3)) assert.fail(`gap at n = ${n}`);
    if (best === null || hi < best) { best = hi; recs.push([n, L]); }
    // first differences: 18·(error) = 3·δ(n) − 9·b(n) + 6·b(n−1), in the band of the kind of step
    const elo = 3n * X + BigInt(6 * b0 - 9 * b1) * P3, ehi = elo + 3n * P2, kind = b0 === b1 ? 0 : b0 ? 1 : 2; kinds[kind]++;
    if (kind === 0 ? !(elo > -2n * P3 && ehi < 2n * P3 && (elo > 0n || ehi < 0n)) : kind === 1 ? !(elo > 6n * P3 && ehi < 8n * P3) : !(elo > -8n * P3 && ehi < -6n * P3)) assert.fail(`band of the first difference at n = ${n}`);
    if (2n * (A[n + 1] - A[n]) !== A[n] + BigInt(b0 - b1)) assert.fail('a(n+1) − a(n) = (a(n) + b(n−1) − b(n))/2');
    if (n >= 2 && kind !== (3n * A[n] % 2n === 0n ? 0 : 2n * A[n + 1] > 3n * A[n] ? 1 : 2)) assert.fail('kind of step');
  }
  checks += 4; NEW.kinds = kinds;
  ok(recs.some(r => r[0] === 113 && r[1] === 10) && recs[recs.length - 1][0] === 3042 && recs[recs.length - 1][1] === 12, `records of the gap: ${JSON.stringify(recs)}`);
  // the second differences: not rounded; first failure at n = 2
  { const c = Number(cStr.slice(0, 18)); eq(A[4] - 2n * A[3] + A[2], 0n); eq(Math.round(c / 4 * 2.25), 1); eq((c / 4 * 2.25).toFixed(2), '0.79'); eq(Number(A[3] - 2n * A[2] + A[1]), Math.round(c / 4 * 1.5)); }
  quoted('a(4) − 2·a(3) + a(2) = 0, while (c/4)·(3/2)² = 0.79 rounds to 1'); quoted('a(n+1) − a(n) is (c/2)·(3/2)n rounded to the nearest integer');
  // the fair-coin distribution: its distribution function satisfies F(x) = F(3x/2)/2 + F((3x − 1)/2)/2
  const F = (x, d = 0) => x <= 0 ? 0 : x >= 1 ? 1 : d >= 44 ? x : .5 * F(1.5 * x, d + 1) + .5 * F(1.5 * x - .5, d + 1);
  ok(Math.abs(F(1 / 3) - .25) < 1e-7 && Math.abs(F(2 / 3) - .75) < 1e-7 && Math.abs(F(.5) - .5) < 1e-7, 'the thirds get 1/4, 1/2, 1/4');
  NEW.model = {}; for (const Bn of [30, 60]) { const p = S.bernoulliBins(Bn), ref = Array.from({ length: Bn }, (_, i) => F((i + 1) / Bn) - F(i / Bn)); NEW.model[Bn] = ref;
    for (let i = 0; i < Bn; i++) { ok(Math.abs(p[i] - ref[i]) < 5e-6, `bin ${i} of ${Bn}`); ok(Math.abs(p[i] - p[Bn - 1 - i]) < 1e-9, 'symmetric'); }
    ok(Math.abs(p.slice(0, Bn / 3).reduce((x, y) => x + y) - .25) < 1e-6 && Math.abs(p.reduce((x, y) => x + y) - 1) < 1e-9); }
  // the histogram, with exact bins
  NEW.hist = lim => { const Bn = lim >= 2000 ? 60 : 30, cnt = [new Array(Bn).fill(0), new Array(Bn).fill(0)], bb = BigInt(Bn); for (let n = 0; n < lim; n++) { const X = T[n] * P3 - T[n + KK] * P2, i = X * bb / P3; if ((X + P2) * bb / P3 !== i) assert.fail('δ on a bin edge'); cnt[B(n)][Number(i)]++; }
    const tot = cnt[0].map((v, i) => v + cnt[1][i]), third = [0, 1, 2].map(j => tot.slice(j * Bn / 3, (j + 1) * Bn / 3).reduce((x, y) => x + y)); let chi = 0; tot.forEach((v, i) => chi += (v - lim * NEW.model[Bn][i]) ** 2 / (lim * NEW.model[Bn][i]));
    return { Bn, cnt, tot, third, chi }; };
  { const h = NEW.hist(5678); same(h.third, [1465, 2807, 1406]); ok(h.chi > 30 && h.chi < 95, `chi-square ${h.chi}`); ok(h.cnt[1].slice(0, 20).every(v => v === 0) && h.cnt[0].slice(40).every(v => v === 0), 'below 1/3 only even, above 2/3 only odd'); }
}
{ // 06: 2^k − (2/3)^k < κ(2^k) < 2^k < κ(2^k + 1) < 2^k + (2/3)^k
  for (let k = 1; k <= 14; k++) { const lo = Number(S.kappa(2 ** k, 14)), hi = Number(S.kappa(2 ** k + 1, 14)), e = (2 / 3) ** k; ok(lo > 2 ** k - e && lo < 2 ** k && hi > 2 ** k && hi < 2 ** k + e, `κ near 2^${k}`);
    const o = S.orbit(2 ** k, k + 1), o1 = S.orbit(2 ** k + 1, k + 1); eq(o[k], 3n ** BigInt(k)); eq(o1[k], 3n ** BigInt(k) + 1n); ok(o.slice(0, k).every(x => x % 2n === 0n) && o1.slice(0, k).every(x => x % 2n === 1n)); }
  ok(S.kappa(8, 6).startsWith('7.8641')); quoted('7.8641…');
}
{ // 08: powers of 3 and of 2
  const kindOf = j => B(j - 1) === B(j) ? '=' : B(j - 1) ? '↑' : '↓';      // the step a(j) → a(j+1)
  for (let k = 1; k <= 7; k++) {
    const m = 3n ** BigInt(k), byBits = new Map(), bySteps = new Map(), TA = S.threeAdic(k);
    for (let i = k; i <= N; i++) { let h = ''; for (let j = i - k; j < i; j++) h += B(j); const r = Number(T[i] % m); if (byBits.has(h) && byBits.get(h) !== r) assert.fail('T mod 3^k is not fixed by the k parities'); byBits.set(h, r); if (TA.T.get(r) !== h) assert.fail(`threeAdic(${k}).T at ${r}`); }
    for (let n = k + 1; n <= N; n++) { let h = ''; for (let j = n - k; j < n; j++) h += kindOf(j); const r = Number(A[n] % m); if (bySteps.has(h) && bySteps.get(h) !== r) assert.fail('a mod 3^k is not fixed by the k steps'); bySteps.set(h, r); if (TA.a.get(r) !== h) assert.fail(`threeAdic(${k}).a at ${r}: ${TA.a.get(r)} against ${h}`); }
    eq(TA.T.size, 2 ** k); eq(TA.a.size, 2 ** (k + 1) - 1); eq(TA.m, 3 ** k);
    eq(new Set(byBits.values()).size, byBits.size, 'different parities, different classes'); eq(new Set(bySteps.values()).size, bySteps.size, 'different steps, different classes');
    if (k <= 6) { eq(byBits.size, 2 ** k, `all ${2 ** k} classes of T modulo 3^${k} occur`); eq(bySteps.size, 2 ** (k + 1) - 1, `all classes of a modulo 3^${k} occur`); }
    // the proof, by enumeration: Σ 3^i·2^(k−1−i)·e_i takes 3^k different values modulo 3^k over all strings of +1, 0, −1; the alternating ones number 2^(k+1) − 1
    const seen = new Set(); let alt = 0;
    for (let code = 0; code < 3 ** k; code++) { let c = code, sum = 0n, last = 0, okAlt = true; for (let i = 0; i < k; i++) { const e = c % 3 - 1; c = Math.floor(c / 3); sum += 3n ** BigInt(i) * 2n ** BigInt(k - 1 - i) * BigInt(e); if (e) { if (e === last) okAlt = false; last = e; } } seen.add(((sum % m) + m) % m); if (okAlt) alt++; }
    eq(seen.size, 3 ** k); eq(alt, 2 ** (k + 1) - 1);
    // the order of the classes: a permutation, and a class sits under the class it reduces to
    const pos = new Set(); for (let v = 0; v < 3 ** k; v++) { pos.add(S.rev3(v, k)); if (k > 1) eq(Math.floor(S.rev3(v, k) / 3), S.rev3(v % 3 ** (k - 1), k - 1)); } eq(pos.size, 3 ** k);
    if (k <= 4) NEW['cls' + k] = { T: [...TA.T.keys()].sort((x, y) => x - y), a: [...TA.a.keys()].sort((x, y) => x - y) };
  }
  same(NEW.cls2.T, [0, 1, 4, 6]); same(NEW.cls2.a, [0, 2, 3, 4, 5, 6, 7]); eq(NEW.cls3.a.length, 15); eq(NEW.cls4.a.length, 31); eq(NEW.cls4.T.length, 16);
  ok(!NEW.cls2.T.includes(5) && !NEW.cls2.T.includes(7) && !NEW.cls3.a.includes(2) && !NEW.cls3.a.includes(5) && NEW.cls3.a.includes(3), 'the early terms outside');
  quoted('T(0) = 5 and T(1) = 7 modulo 9, and a(1) = 2, a(3) = 5 modulo 27'); quoted('Modulo 9 the classes of T are 0, 1, 4, 6, and those of a(n) are all but 1 and 8.');
  for (let n = 1; n <= N; n++) { if (2n * T[n] !== 3n * T[n - 1] - BigInt(B(n - 1))) assert.fail('2T(m) = 3T(m−1) − b(m−1)'); if (n >= 2 && 2n * A[n] !== 3n * A[n - 1] + BigInt(B(n - 2) - B(n - 1))) assert.fail('2a(n) = 3a(n−1) + e(n−1)'); } checks += 2;
  ok(Math.abs(Math.log(2) / Math.log(3) - 0.6309) < 0.0001); quoted('log 2/log 3 = 0.6309…');
  // powers of 2: the classes modulo 2^k against the strings of the next k bits, for every integer
  for (let k = 1; k <= 12; k++) { const seen = new Set(); for (let x = 0n; x < 2n ** BigInt(k); x++) { let y = x + 2n ** 40n, h = ''; for (let i = 0; i < k; i++) { h += y % 2n; y = 3n * y / 2n; } seen.add(h); } eq(seen.size, 2 ** k, `bijection modulo 2^${k}`); }
  NEW.blocks = lim => { let kAll = 0; for (let k = 1; k <= 16; k++) { const seen = new Set(); for (let n = 0; n < lim; n++) seen.add(Number(T[n] % 2n ** BigInt(k))); if (seen.size === 2 ** k) kAll = k; else return { kAll, k, c: seen.size }; } };
  { const b = NEW.blocks(5678); eq(b.kAll, 9); eq(b.c, 1023); for (let k = 2; k <= 9; k++) eq(new Set(A.slice(1, N + 1).map(x => x % 2n ** BigInt(k))).size, 2 ** k); }
  // neighbours
  const gcd = (x, y) => { while (y) [x, y] = [y, x % y]; return x; };
  for (let n = 0; n < N; n++) { if (gcd(T[n], T[n + 1]) !== (T[n] % 2n ? 1n : T[n] / 2n)) assert.fail(`gcd(T(${n}), T(${n + 1}))`); if (n && gcd(A[n], A[n + 1]) !== (A[n] % 2n ? 1n : A[n] / 2n)) assert.fail(`gcd(a(${n}), a(${n + 1}))`); } checks += 2;
  for (let m = 0n; m < 3000n; m++) { const x = 2n * m + 1n; if (gcd(x, 3n * m + 1n) !== 1n || gcd(x, 3n * m + 2n) !== 1n || gcd(2n * m + 2n, 3n * m + 3n) !== m + 1n) assert.fail('gcd of neighbours'); } checks++;
  // perfect powers: for each prime exponent p, a filter modulo three primes q ≡ 1 (mod p), then an exact root
  const sp = []; for (let i = 2; i < 3400; i++) if (sp.every(q => q * q > i || i % q)) sp.push(i);
  const isP = q => { for (let d = 2; d * d <= q; d++) if (q % d === 0) return false; return true; };
  const filt = {}; for (const pp of sp) { filt[pp] = []; for (let k = 1; filt[pp].length < 3; k++) if (isP(k * pp + 1)) filt[pp].push(BigInt(k * pp + 1)); }
  const mp = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
  const iroot = (x, pp) => { let r = 1n << BigInt(Math.ceil(x.toString(2).length / pp)); const P = BigInt(pp); for (;;) { const nr = ((P - 1n) * r + x / r ** (P - 1n)) / P; if (nr >= r) return r; r = nr; } };
  const power = x => { const bits = x.toString(2).length; for (const pp of sp) { if (pp >= bits) break; if (filt[pp].some(q => { const r = x % q; return r !== 0n && mp(r, (q - 1n) / BigInt(pp), q) !== 1n; })) continue; const r = iroot(x, pp); if (r ** BigInt(pp) === x) return `${r}^${pp}`; } return ''; };
  for (const [x, pp, r] of [[10n ** 300n, 2, 10n ** 150n], [7n ** 331n, 331, 7n], [3n ** 500n + 1n, 2, 3n ** 250n], [12345678901234567890n ** 3n, 3, 12345678901234567890n]]) eq(iroot(x, pp), r);
  eq(power(2n ** 3001n), '2^3001'); eq(power(6n ** 62n), `${6n ** 31n}^2`); eq(power(6n ** 62n + 1n), ''); eq(power(1000n), '10^3');
  const found = []; for (let n = 0; n <= N; n++) { if (power(T[n])) found.push(`T(${n}) = ${power(T[n])}`); if (n && power(A[n])) found.push(`a(${n}) = ${power(A[n])}`); }
  same(found, ['T(6) = 7^2', 'a(6) = 4^2', 'a(8) = 6^2', 'a(10) = 9^2']); quoted('a(6) = 16 = 24, a(8) = 36 = 6², a(10) = 81 = 34 and T(6) = 49 = 7²');
  // primes and the classes modulo 9
}
// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'textBaseline', 'globalAlpha'].includes(k) ? '' : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'tree', 'ret', 'dhist', 'mosaic', 'walk', 'orb', 'fam', 'rnd', 'cant', 'pr']);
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
  { const f = NEW.fill[limit], h = NEW.hist(limit), bl = NEW.blocks(limit);
    ok(plain('fillLine').includes(`at most half full after ${big(f.half)} steps, ${pct(f.half / limit)} (log 2 (3/2) is 58.50 %), and completely full after steps 1 and 6 only. The first digit of a(n) is 1 for ${big(f.one)} terms, ${pct(f.one / limit)} (log 10 2 is 30.10 %)`), `fillLine: ${plain('fillLine')}`);
    ok(plain('gapLine').includes('the two bounds hold at every n') && plain('diffLine').includes('is in the band of its step every time'), 'gapLine, diffLine');
    ok(plain('dhistLine').includes(`${pct(h.third[0] / limit, 1)} are below 1/3, ${pct(h.third[1] / limit, 1)} in the middle third and ${pct(h.third[2] / limit, 1)} above 2/3`) && plain('dhistLine').includes(`in ${h.Bn} bars`) && plain('dhistLine').includes(`over the bars is ${h.chi.toFixed(1)};`), `dhistLine: ${plain('dhistLine')} against ${h.chi}`);
    ok(plain('cantLine').includes('the T(m) take 2 of 2, 4 of 4, 8 of 8, 16 of 16 allowed classes and the a(n) take 3 of 3, 7 of 7, 15 of 15, 31 of 31. No term falls outside the allowed classes.'), `cantLine: ${plain('cantLine')}`);
    ok(plain('twoLine').includes(`every string of k bits occurs for k ≤ ${bl.kAll}, so T(n) takes every class modulo ${big(2 ** bl.kAll)}; of the ${big(2 ** bl.k)} strings of ${bl.k} bits, ${big(bl.c)} occur`), `twoLine: ${plain('twoLine')}`);
    const dh = probe(R, 'dhist', 5, 11), ct = probe(R, 'cant', 5, 5);
    ok(dh.all.every(t => t.includes('fair coin') && t.includes('with T(n) even')) && dh.all.length >= h.Bn - 2, `dhist tooltips: ${dh.all.length}`);
    { const t = dh.all.find(x => x.includes('between 0.500 and')); ok(t && t.includes(`values ${big(h.tot[h.Bn / 2])} `) && t.includes(`with T(n) even ${big(h.cnt[0][h.Bn / 2])}`) && t.includes(`fair coin ${pct(NEW.model[h.Bn][h.Bn / 2])}`), `dhist tooltip of the middle bar: ${t}`); }
    ok(ct.all.some(t => t.includes('never') && t.includes('proved')) && ct.all.some(t => t.includes('fair coin 6.3 %')) && ct.all.some(t => t.includes('but T(0)') && t.includes('too early')) && ct.all.some(t => t.includes('but a(1)')), 'cant tooltips');
    ok(ct.all.some(t => t.includes('T(m) ≡ 4 (mod 9)') && t.includes('even, odd')) && ct.all.some(t => t.includes('a(n) ≡ 0 (mod 27)') && t.includes('= = =') && t.includes('fair coin 12.5 %')) && ct.all.some(t => t.includes('a(n) ≡ 2 (mod 3)') && t.includes('↑')), `cant tooltips: histories`);
    eq(ct.all.filter(t => t.includes('(mod 81)') && t.includes('a(n)') && t.includes('fair coin')).length, 31); eq(ct.all.filter(t => t.includes('(mod 81)') && t.includes('T(m)') && t.includes('fair coin')).length, 16);
    if (limit === 5678) { ok(plain('gapLine').includes('The smallest gap is 0.00138, at n = 3,042, where a run of 12 odd terms starts: the longest run in the range (section 05)'), `gapLine: ${plain('gapLine')}`);
      ok(plain('diffLine').includes(`${big(NEW.kinds[0] - (B(5677) === B(5678) ? 1 : 0))} exact steps`), `diffLine: ${plain('diffLine')}`); }
  }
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
quoted('a(n) = floor(A381677(n)/2) = A381677(n+1) - A381677(n).'); quoted('For n > k, a(n) mod 3^k takes exactly 2^(k+1) - 1 of the 3^k possible values.'); quoted('a(n+1) - a(n) = round((c/2)*(3/2)^n) for n >= 1.');
quoted('Powers of 3 remember, powers of 2 predict.'); quoted('gcd(a(n), a(n+1)) = a(n)/2 if a(n) is even,  1 if a(n) is odd'); quoted('share of the steps n ≤ N after which the last level is at most x full   →   log2(1 + x)'); quoted('Counting only the nodes without children gives A005428(n+1) instead.');
ok(html.includes('href="../oeis-a117590/"'), 'links to the sister page');
// real minus signs everywhere except in the lines written in OEIS style
{ const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<pre>A112088\n[\s\S]*?<\/pre>/, '').replace(/<[^>]+>/g, ''); ok(!/[a-z0-9)] - [a-z0-9(]/i.test(body), 'minus signs are real minus signs'); }
console.log(`c = ${cStr.slice(0, 72)}…`);
console.log(`odd T(n) among the first ${N}: ${REF[N].odd} (${pct(REF[N].odd / N)}), z = ${REF[N].z.toFixed(2)}; longest run ${REF[N].longest[0]} at n = ${REF[N].longest[1]}`);
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["500", "2000", "5678"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["500", "500", "500", "2000", "2000", "2,000", "5678", "5678", "5,678", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "600"].map(pick)) === J(["500", "500", "500", "2000", "2000", "2000", "5678", "5678", "5678", "500", "5678", "5678", "5678", "5678", "5678", "500"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }

// ---------------------------------------------------------------- the picture at the top
// The page's own words, charts and scripts, byte for byte. Change these sums only together with a deliberate change of the text or the arithmetic.
{ const { createHash } = await import('node:crypto'), sha = s => createHash('sha256').update(s).digest('hex');
  const own = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  eq(sha(own), 'cf69462c8dc9d517e30c140a564f8ce5015d366350f83f62bec941816289724b', 'script of the sections');
  eq(sha(shared), 'fdf476a77f0b917fae66a130edf41fd86fe6382e0f470fe430503d6af5d817bb', 'shared code');
  eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '1647012f2b3bf3e660482a98f6b609687dd3d4aeca3897129a11b6f805adc8cb', 'words, tables and links');
  eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), '3aaa4d3eb7f4978b73b9c3dc873b653e8edbfd4e5d0278ccaf1fa3f3f36c3bab', 'style of the plain page'); }
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, `block ${id}`); return m[1]; };
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), `${id} loads nothing`); }
ok(!/<script[^>]+src=/.test(html) && html.split('<div id="sq-stage"').length === 2, 'one stage, no outside script');
{ // the numbers of the picture against buildTree, for both ways to count
  const box = { console, Math, performance }; box.window = box; vm.createContext(box); vm.runInContext(block('sq-math'), box); const Gr = box.Grove;
  for (const strict of [false, true]) {
    const tree = S.buildTree(20, strict), T0 = Gr.steps(20, strict);
    for (const c of tree.counts) for (const k of ['step', 'added', 'edges', 'none', 'one', 'two', 'counted']) eq(T0[c.step][k], c[k], `${k} after step ${c.step}`);
    const E = tree.counts[19].edges, kids = new Uint8Array(E + 1), wrong = [];
    for (let i = 1; i <= E; i++) { const v = tree.nodes[i]; kids[v.parent]++; if (Gr.parent(i) !== v.parent || Gr.level(i) !== v.depth || Gr.stepOf(i, T0) !== v.step) wrong.push(i); }
    for (let i = 0; i <= E; i++) if (Gr.kids(i, E) !== kids[i]) wrong.push(i); eq(wrong.length, 0, 'parent, level, step and children of every node');
    const w = Gr.load(E); eq(w[0], tree.counts[19].none + tree.counts[19].one, 'the trunk carries every node with fewer than two children'); }
  same(Gr.steps(24).slice(1).map(c => c.counted), A.slice(1, 25), 'all 24 steps of the slider are terms of the sequence');
  same(Gr.path(37), [37, 18, 8, 3, 1, 0], 'the way to the root');

  // what is sent to the graphics card, against the nodes of buildTree
  vm.runInContext(block('sq-core'), box); vm.runInContext(block('sq-scene'), box); const SQ = box.SQ, sent = [], gl = new Proxy({}, { get: (t, k) => k === 'bufferData' ? (a, d) => { sent.push(d); } : /^[A-Z_0-9]+$/.test(k) ? 0 : () => ({}) });
  const wood = new SQ.Orchard(); wood.gl = gl; wood.stage = { touch() {} }; wood.bits = Uint8Array.from(T.slice(0, 2001), x => Number(x % 2n)); wood.S.plots = 2000; wood.S.row = 12;
  const R = renderPage(500), REC = 18, near = (a, b, tol = 1e-5) => Math.abs(a - b) < tol;
  for (const strict of [false, true]) for (const form of Object.keys(Gr.FORMS)) for (const step of [1, 3, 6, 9, 14, 17]) {
    wood.S.strict = strict; wood.S.form = form; wood.S.step = step; wood.all(); const tree = S.buildTree(20, strict);
    for (const t of [wood.hero, ...wood.trees]) { const c = tree.counts[t.step - 1], v = t.v; eq(v.length, REC * (c.edges + 1), 'one branch for every edge, and the trunk'); let bad = 0, leaves = 0;
      for (let i = 0; i <= c.edges; i++) { const o = i * REC, p = REC * Math.max(0, tree.nodes[i].parent); if (v[o + 16] !== i || v[o + 17] !== tree.nodes[i].step) bad++; if (i) for (let k = 0; k < 3; k++) if (v[o + k] !== v[p + 3 + k]) bad++; if (2 * i + 1 > c.edges) leaves++; }
      eq(bad, 0, 'every branch starts where its parent ends, and knows its step'); eq(leaves, c.none, 'a leaf on every node without a child'); const a = wood.appleOf(t); eq(a >= 0, c.one === 1); if (a >= 0) { eq(Gr.kids(a, c.edges), 1, 'the apple hangs at the node with one child'); } } }
  // the espalier and the wheel are the page's two drawings: compare with the dots that drawTree really draws
  wood.S.strict = false;
  for (const [form, id, radial] of [['fence', 'tree', false], ['wheel', 'v1', true]]) for (let step = 1; step <= 10; step++) {
    const dots = [], was = R.els[id].getContext; let fill = ''; R.els[id].getContext = () => new Proxy({}, { get: (t, k) => k === 'arc' ? (x, y) => dots.push([x, y, fill]) : k === 'fillStyle' ? fill : () => {}, set: (t, k, v) => { if (k === 'fillStyle') fill = v; return true; } });
    R.PAGE.drawTree(id, step, radial); R.els[id].getContext = was; wood.S.form = form; wood.build(wood.hero, step); const g = wood.hero.g, E = wood.hero.E; eq(dots.length, E + 1, 'as many dots as nodes');
    const x0 = dots[0][0], y0 = dots[0][1], far = dots[E], colours = new Set(); let off = 0;
    const sx = radial ? Math.hypot(far[0] - x0, far[1] - y0) : (dots[2][0] - dots[1][0]) / (g.pos[6] - g.pos[3]), sy = radial ? sx : (far[1] - y0) / (g.pos[3 * E + 1] - g.pos[1]);
    ok(sx > 0 && sy > 0, 'not mirrored');
    for (let i = 0; i <= E; i++) { const X = x0 + g.pos[3 * i] * sx, Y = radial ? y0 + g.pos[3 * i + 2] * sx : y0 + (g.pos[3 * i + 1] - g.pos[1]) * sy; if (!near(X, dots[i][0], 1e-3) || !near(Y, dots[i][1], 1e-3)) off++; colours.add(dots[i][2] + Gr.kids(i, E)); }
    eq(off, 0, `${form}, step ${step}: every node where the page draws it`); eq(colours.size, new Set([...colours].map(c => c.slice(0, -1))).size, 'leaf, apple and fork are the page\'s green, coral and grey'); }
  // the field: an apple in tree n exactly when T(n − 1) is even, that is, when the tree of step n has a node with one child
  { const hung = new Set(); for (let i = 4; i < wood.fieldBalls.length; i += 6) hung.add(wood.fieldBalls[i] - SQ.FIELD); let bad = 0; for (let n = 1; n <= 2000; n++) if (hung.has(n) !== (T[n - 1] % 2n === 0n)) bad++; eq(bad, 0, 'apples of the field'); const t = S.buildTree(20).counts; for (const c of t) eq(hung.has(c.step), c.one === 1); }
}
console.log('the picture: text and arithmetic of the page unchanged, every branch, leaf and apple as in the page\'s own trees');
console.log(`all ${checks} checks passed`);
