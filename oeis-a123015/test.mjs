// Recompute every number quoted on the page, independently of the page's own helpers where practical,
// build the trees and check their label sums against the OEIS terms and the entry's drawings,
// and run the whole page against a stub DOM to read its text and tooltips.
// node test.mjs      (about 2 s)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,OEIS_OFFSET,R_OEIS,S_OEIS,DRAWINGS,VARIANTS,DIGITS,growTree,labelAt,kidsAt,treeStats,treeString,model,literalReading,levelCounts,levelStats,polyRoots,charPoly,rootsOf,quarticRoots,residualClosed,fixedConstants,fixedStr,fixedNum,compute,roundingFailures,agreeWith};', sandbox);
const S = sandbox.S, { OEIS } = S;
const scripts = [...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]); // the blocks of the picture (sq-…) need a graphics card
const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const same = (a, b, m) => { assert.equal(Array.from(a).join(','), Array.from(b).join(','), m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const big = x => x.toLocaleString('en-US');
const NMAX = 1000;

// ---------------------------------------------------------------- the OEIS entry, as fetched in December 2026
const LISTED = [1, 2, 3, 4, 6, 8, 10, 13, 17, 21, 26, 33, 41, 50, 62, 77, 94, 115, 142, 174, 212, 260, 319, 389, 475, 582, 711, 867, 1060, 1296, 1581, 1930, 2359, 2880, 3514, 4292, 5242, 6397, 7809, 9537, 11642, 14209, 17349, 21182, 25854, 31561, 38534, 47039, 57418, 70098, 85576];
eq(LISTED.length, 51); same(OEIS.A123015, LISTED, 'the page stores the listed terms');
quoted('1, 2, 3, 4, 6, 8, 10, 13, 17, 21, 26, 33, 41, 50, 62, 77, 94, 115, 142, 174, 212, 260, 319, 389, 475, …');
// the example section of the entry: nine drawings
const EXAMPLE = `step #0:
..1
step #1:
..2
step #2:
..3
step #3:
..3
./
1
step #4:
..3
./.\\
2...1
step #5:
..3
./.\\
3...2
step #6:
....3
.../.\\
..3...3
./
1
step #7:
......3
..../...\\
..3.......3
./.\\...../
2...1...1
step #8:
......3
..../...\\
..3.......3
./.\\...../.\\
3...2...2...1`;
// each drawing as its rows of labels, top to bottom, left to right
const DRAWN = EXAMPLE.split(/step #\d+:\n/).slice(1).map(block => block.split('\n').filter(l => /\d/.test(l)).map(l => l.replace(/\D/g, '')));
eq(DRAWN.length, 9);

// ---------------------------------------------------------------- reference: Stephan's recurrence, nothing else
const A = []; for (let n = 0; n <= NMAX + 10; n++) A.push(n < 2 ? BigInt(n + 1) : (A[n - 3] ?? 0n) + (A[n - 4] ?? 0n) + 3n);
LISTED.forEach((v, i) => eq(A[i], BigInt(v), `a(${i})`));
// births and nodes from their own recurrences
const Bn = []; for (let n = 0; n <= NMAX + 20; n++) Bn.push(n === 0 ? 1n : (Bn[n - 3] ?? 0n) + (Bn[n - 4] ?? 0n));
const Nn = []; for (let n = 0; n <= NMAX + 10; n++) Nn.push((Nn[n - 3] ?? 0n) + (Nn[n - 4] ?? 0n) + 1n);
const get = (x, i) => i < 0 ? 0n : x[i];
same(OEIS.A123552, Nn.slice(0, OEIS.A123552.length), 'A123552 is N'); same(OEIS.A017817, Bn.slice(0, 30), 'A017817 is B');
for (let n = 0; n <= NMAX; n++) {
  if (A[n] !== Nn[n] + get(Nn, n - 1) + get(Nn, n - 2)) assert.fail(`a = N + N + N at ${n}`);
  if (n >= 5 && A[n] !== A[n - 1] + A[n - 3] - A[n - 5]) assert.fail(`Bower's recurrence at ${n}`);
  if (Nn[n] !== Bn[n + 4] + Bn[n + 6] - 1n || Nn[n] !== Bn[n + 2] + Bn[n + 7] - 1n) assert.fail(`N from B at ${n}`);
  if (A[n] - get(A, n - 1) !== Bn[n] + get(Bn, n - 1) + get(Bn, n - 2) || A[n] - get(A, n - 1) !== get(Nn, n - 4) + 1n) assert.fail(`differences at ${n}`);
  if (Nn[n] - get(Nn, n - 1) !== Bn[n]) assert.fail(`partial sums at ${n}`);
}
checks += 5;
// Bower's generating function, expanded as a power series: (1 + x + x²)/(1 − x − x³ + x⁵)
{ const g = []; for (let n = 0; n <= 200; n++) g.push((n <= 2 ? 1n : 0n) + get(g, n - 1) + get(g, n - 3) - get(g, n - 5)); same(g, A.slice(0, 201), 'series of the g.f.'); }
// (1 − x)(1 − x³ − x⁴) = 1 − x − x³ + x⁵
{ const p = [1, -1], q = [1, 0, 0, -1, -1], r = new Array(6).fill(0); p.forEach((a, i) => q.forEach((b, j) => r[i + j] += a * b)); same(r, [1, -1, 0, -1, 0, 1]); }
// the page's model
const C1000 = S.compute(NMAX);
for (let n = 0; n <= NMAX; n++) if (C1000.a[n] !== A[n] || C1000.B[n] !== Bn[n] || C1000.Nn[n] !== Nn[n]) assert.fail(`compute at ${n}`);
checks++; eq(A[300].toString().length, 27); eq(A[1000].toString().length, 88);

// ---------------------------------------------------------------- the trees: an independent port of the Ruby program
class RNode { constructor() { this.n = 1; this.c = []; } }
function rubyGrow(v, L, K, literal) {
  if (v.n < L) { v.n++; if (!(literal && v.n === L)) return; if (v.c.length < K) v.c.push(new RNode()); return; }
  for (const c of v.c) rubyGrow(c, L, K, literal);
  if (v.c.length < K) v.c.push(new RNode());
}
function measure(root) {
  const m = { sum: 0, nodes: 0, lab: [0, 0, 0, 0, 0], kids: [0, 0, 0, 0], levels: [], rows: [] };
  (function walk(v, d) { m.sum += v.n; m.nodes++; m.lab[v.n]++; m.kids[Math.min(v.c.length, 3)]++; m.levels[d] = (m.levels[d] || 0) + 1; m.rows[d] = (m.rows[d] || '') + v.n; v.c.forEach(c => walk(c, d + 1)); })(root, 0);
  m.height = m.levels.length - 1; m.width = Math.max(...m.levels); return m;
}
function rubyRun(steps, L = 3, K = 2, literal = false) { const root = new RNode(), out = [measure(root)]; for (let s = 1; s <= steps; s++) { rubyGrow(root, L, K, literal); out.push(measure(root)); } return out; }
const TSTEPS = 34, REF = rubyRun(TSTEPS), TREE = S.growTree(TSTEPS);
eq(TREE.nodes.length, 1411); eq(REF[TSTEPS].nodes, 1411);
for (let s = 0; s <= TSTEPS; s++) {
  const m = REF[s], st = S.treeStats(TREE, s), h = Math.floor(s / 3);
  eq(BigInt(m.sum), A[s], `label sum of the tree at step ${s}`); eq(BigInt(m.nodes), Nn[s]);
  eq(st.sum, m.sum); eq(st.nodes, m.nodes); same(st.lab.slice(1), m.lab.slice(1, 4)); same(st.kids, m.kids.slice(0, 3)); same(st.levels, m.levels); eq(st.height, m.height); eq(st.width, m.width);
  same(m.lab.slice(1, 4), [Bn[s], get(Bn, s - 1), get(Nn, s - 2)], 'labels are B(n), B(n−1), N(n−2)');
  same(m.kids.slice(0, 3), [Bn[s] + get(Bn, s - 1) + get(Bn, s - 2), get(Bn, s - 3), get(Nn, s - 4)], 'children counts'); eq(m.kids[3], 0);
  eq(m.height, h); eq(m.levels[h], [1, h + 1, 1 + h + h * (h - 1) / 2][s % 3], 'deepest level');
  same(S.levelCounts(s), m.levels, `levels at step ${s}`);
  if (s + 1 < OEIS.A079398.length) eq(m.kids[0], OEIS.A079398[s + 1], 'leaves are A079398(n+1)');
  m.levels.forEach((c, d) => eq(c === 2 ** d, s >= 4 * d, `level ${d} is full exactly when n ≥ 4d (step ${s})`));
}
// the drawings: rows of labels, and the page's transcription
DRAWN.forEach((rows, s) => { same(REF[s].rows, rows, `drawing of step ${s}`); eq(S.treeString(TREE, s), S.DRAWINGS[s]); eq(rows.join('').split('').reduce((x, y) => x + +y, 0), LISTED[s]); });
same(S.DRAWINGS, ['1', '2', '3', '3(1)', '3(2,1)', '3(3,2)', '3(3(1),3)', '3(3(2,1),3(1))', '3(3(3,2),3(2,1))']);
// the structure of the page's tree: born steps, first child 3 steps after its parent, second 4 steps
TREE.nodes.forEach((v, i) => { if (i === 0) return; const p = TREE.nodes[v.parent]; if (v.born !== p.born + 3 + v.rank || v.depth !== p.depth + 1 || v.born < TREE.nodes[i - 1].born) assert.fail(`node ${i}`); }); checks++;
// subtrees are whole trees of earlier steps
for (const s of [20, 34]) for (const v of TREE.nodes.slice(0, 60)) { if (v.born > s) continue; let sum = 0, cnt = 0; (function w(u) { if (u.born > s) return; cnt++; sum += S.labelAt(u, s); u.kids.forEach(k => w(TREE.nodes[k])); })(v); if (BigInt(sum) !== A[s - v.born] || BigInt(cnt) !== Nn[s - v.born]) assert.fail('subtree'); }
checks++;
// the other reading: a child in the same step in which the node reaches 3
{ const lit = rubyRun(12, 3, 2, true).map(m => m.sum); same(lit.slice(0, 10), [1, 2, 4, 6, 9, 13, 18, 25, 34, 46]); same(S.literalReading(12), lit); eq(lit.findIndex((v, i) => v !== LISTED[i]), 2); quoted('B(n) = B(n−2) + B(n−3), and the tree is the Padovan tree'); }
quoted('(1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 4, 7, 8, 8, 11, 15, 16, 16, 26, …)'); same(REF.slice(0, 19).map(m => m.width), [1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 4, 7, 8, 8, 11, 15, 16, 16, 26]);
quoted('(1, 1, 1, 1, 2, 2, 1, 3, 4, 1, 4, 7, 1, 5, 11, …)'); same(REF.slice(0, 15).map(m => m.levels[m.height]), [1, 1, 1, 1, 2, 2, 1, 3, 4, 1, 4, 7, 1, 5, 11]);

// ---------------------------------------------------------------- constants, with an own fixed point (130 decimals)
const D = 130, ONE = 10n ** BigInt(D), mul = (a, b) => a * b / ONE, div = (a, b) => a * ONE / b;
const dec = (x, d) => { const neg = x < 0n, s = (neg ? -x : x).toString().padStart(D + 1, '0'), i = s.length - D; return (neg ? '−' : '') + s.slice(0, i) + '.' + s.slice(i, i + d); };
const toNum = x => { if (x === 0n) return 0; const neg = x < 0n, s = (neg ? -x : x).toString(), e = Math.max(0, s.length - 17); return (neg ? -1 : 1) * Number(s.slice(0, 17)) * 10 ** (e - D); };
function bisect(f, lo, hi) { for (let i = 0; i < 460; i++) { const mid = (lo + hi) / 2n; (f(mid) > 0n) === (f(hi) > 0n) ? hi = mid : lo = mid; } return lo; }
const quartic = x => { const x2 = mul(x, x); return mul(x2, x2) - x - ONE; };
const r = bisect(quartic, ONE, 2n * ONE), s = bisect(quartic, -ONE, 0n);
const r2 = mul(r, r), r3 = mul(r2, r), cOf = x => { const x2 = mul(x, x), x3 = mul(x2, x); return div(4n * x3 + 5n * x2 + 6n * x + 3n * ONE, 4n * x3 - ONE); };
const Cc = cOf(r), Cs = cOf(s), CN = div(2n * r3 + 2n * r2 + 2n * r + ONE, 4n * r3 - ONE), CB = div(r3, 4n * r3 - ONE), p3 = div(ONE, r3), p4 = div(ONE, mul(r3, r));
ok(dec(r, 104) === S.R_OEIS, 'r agrees with the 104 decimals of A060007'); ok(dec(-s, 76) === S.S_OEIS, '|s| agrees with A356032');
eq(S.R_OEIS.length - 2, 104);
const F = S.fixedConstants();
ok(S.fixedStr(F.r, 120) === dec(r, 120) && S.fixedStr(F.C, 120) === dec(Cc, 120) && S.fixedStr(F.CN, 100) === dec(CN, 100) && S.fixedStr(F.CB, 100) === dec(CB, 100), 'the page\'s fixed-point constants');
ok(dec(r, 10) === '1.2207440846' && dec(Cc, 20) === '3.99131308824329973438' && dec(Cc, 16) === '3.9913130882432997' && dec(CN, 10) === '1.6027978680' && dec(CB, 10) === '0.2898299100' && dec(Cs, 10) === '0.0966316465', 'digits quoted on the page');
quoted('r = 1.2207440846…'); quoted('C = c(r) = (151 + 250r + 237r² + 176r³)/283 = 3.99131308824329973438…'); quoted('N(n) ~ 1.6027978680…·r'); quoted('B(n) ~ 0.2898299100…·r'); quoted('c(s) = 0.0966316465…'); quoted('|s| = 0.7244919590…');
ok(dec(p3, 4) === '0.5497' && dec(p4, 4) === '0.4502' && toNum(p3 + p4 - ONE) < 1e-100 && Math.abs(toNum(p3 + p4 - ONE)) < 1e-100, 'r⁻³ + r⁻⁴ = 1'); ok(Math.abs(toNum(p4) - 0.4503) < 5e-5);
ok(Math.abs(toNum(Cc - mul(CN, ONE + div(ONE, r) + div(ONE, r2)))) < 1e-100, 'C = CN·(1 + 1/r + 1/r²)');
ok(Math.abs(3 * toNum(p3) + 4 * toNum(p4) - 3.4503) < 5e-5 && Math.abs(1 / (3 * toNum(p3) + 4 * toNum(p4)) - toNum(CB)) < 1e-14, 'mean step 3.4503 and 0.2898 = 1/3.4503');
ok(Math.abs(toNum(p3) * toNum(p4) * toNum(CB) ** 3 - 0.00603) < 5e-6, 'the variance constant 0.00603');
// the complex pair from the quadratic factor x² + (r + s)x − 1/(rs)
const rf = toNum(r), sf = toNum(s), pq = rf + sf, qq = -1 / (rf * sf), zr = -pq / 2, zi = Math.sqrt(qq - pq * pq / 4), absZ = Math.hypot(zr, zi), theta = Math.atan2(zi, zr);
ok(Math.abs(qq - 1.1307) < 5e-5 && Math.abs(absZ - 1.0633369388) < 1e-9 && Math.abs(theta * 180 / Math.PI - 103.494) < 5e-4 && Math.abs(2 * Math.PI / theta - 3.478) < 5e-4 && Math.abs(absZ / rf - 0.8711) < 5e-5, 'z, its angle, the period and the damping');
ok(Math.abs(zr + 0.2481260628) < 1e-9 && Math.abs(zi - 1.0339820610) < 1e-9 && Math.abs(sf + 0.7244919590) < 1e-9);
{ // z is a root: (zr + i·zi)^4 = z + 1
  let re = 1, im = 0; for (let i = 0; i < 4; i++) [re, im] = [re * zr - im * zi, re * zi + im * zr]; ok(Math.abs(re - zr - 1) < 1e-12 && Math.abs(im - zi) < 1e-12, 'z⁴ = z + 1'); }
const cmul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], cdiv = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const Z = [zr, zi], Z2 = cmul(Z, Z), Z3 = cmul(Z2, Z), Cz = cdiv([4 * Z3[0] + 5 * Z2[0] + 6 * zr + 3, 4 * Z3[1] + 5 * Z2[1] + 6 * zi], [4 * Z3[0] - 1, 4 * Z3[1]]);
const amp = 2 * Math.hypot(...Cz), phase = Math.atan2(Cz[1], Cz[0]);
ok(Math.abs(amp - 0.1914340511) < 1e-9 && Math.abs(phase * 180 / Math.PI + 117.348) < 5e-4, `2|c(z)| = ${amp}, φ = ${phase * 180 / Math.PI}`);
quoted('2·|c(z)| = 0.1914340511…,   θ = 103.494°,   φ = −117.348°');
const Q = S.quarticRoots();
ok(Math.abs(Q.r - rf) < 1e-14 && Math.abs(Q.s - sf) < 1e-14 && Math.abs(Q.absZ - absZ) < 1e-13 && Math.abs(Q.theta - theta) < 1e-13 && Math.abs(Q.C - toNum(Cc)) < 1e-12 && Math.abs(Q.Cs - toNum(Cs)) < 1e-12 && Math.abs(Q.amp - amp) < 1e-12 && Math.abs(Q.phase - phase) < 1e-12 && Math.abs(Q.CB - toNum(CB)) < 1e-14 && Math.abs(Q.CN - toNum(CN)) < 1e-13, 'the page\'s float roots');
// the weights sum correctly: Σ c(ρ)·ρ^n − 3 = a(n) for small n, in floats
for (let n = 0; n <= 40; n++) { const v = toNum(Cc) * rf ** n + toNum(Cs) * sf ** n + amp * absZ ** n * Math.cos(n * theta + phase) - 3; if (Math.abs(v - Number(A[n])) > 1e-7) assert.fail(`closed form at ${n}: ${v}`); }
checks++;
// exact algebra in Z[x]/(x⁴ − x − 1): elements as [c0, c1, c2, c3]
const pm = (a, b) => { const t = new Array(7).fill(0n); a.forEach((x, i) => b.forEach((y, j) => t[i + j] += x * y)); for (let k = 6; k > 3; k--) { t[k - 3] += t[k]; t[k - 4] += t[k]; t[k] = 0n; } return t.slice(0, 4); };
const padd = (a, b) => a.map((x, i) => x + b[i]), psc = (a, k) => a.map(x => x * k), E1 = [1n, 0n, 0n, 0n];
{ const num = [3n, 6n, 5n, 4n], den = [-1n, 0n, 0n, 4n], c283 = [151n, 250n, 237n, 176n];
  same(pm(den, c283), psc(num, 283n), 'C = (151 + 250r + 237r² + 176r³)/283');
  // 283x⁴ − 1132x³ + 10x² − x + 1 at x = c283/283, times 283³
  const c2 = pm(c283, c283), c3 = pm(c2, c283), c4 = pm(c3, c283);
  same(padd(padd(padd(c4, psc(c3, -1132n)), psc(c2, 10n * 283n)), padd(psc(c283, -(283n ** 2n)), psc(E1, 283n ** 3n))), [0n, 0n, 0n, 0n], 'C is a root of 283x⁴ − 1132x³ + 10x² − x + 1');
  // degree 4: 1, C, C², C³ are linearly independent (determinant ≠ 0)
  const M = [E1, c283, c2, c3].map(v => v.map(Number)); const det = m => m.length === 1 ? m[0][0] : m[0].reduce((acc, v, j) => acc + (j % 2 ? -1 : 1) * v * det(m.slice(1).map(row => row.filter((_, k) => k !== j))), 0); ok(det(M) !== 0, 'C has degree 4');
  // the weights of the generating function: (4 + 5x + 6x² + 3x³)(1 − x) = numerator of A(x) + 3/(1 − x)
  const u = [4, 5, 6, 3], w = new Array(5).fill(0); u.forEach((a, i) => { w[i] += a; w[i + 1] -= a; }); same(w, [4, 1, 1, -3, -3]); same([A[0] + 3n, A[1] + 3n, A[2] + 3n, A[3] + 3n], [4n, 5n, 6n, 7n]);
}
// the discriminant of x⁴ + px + q is −27p⁴ + 256q³; here p = q = −1
eq(-27 * 1 + 256 * -1, -283); quoted('283 is the discriminant of x⁴ − x − 1 without its sign');
// (x² + 1)(x³ − x − 1) = x⁵ − x² − x − 1
{ const a = [1, 0, 1], b = [-1, -1, 0, 1], c = new Array(6).fill(0); a.forEach((x, i) => b.forEach((y, j) => c[i + j] += x * y)); same(c, [-1, -1, -1, 0, 0, 1]); quoted('x⁵ − x² − x − 1 = (x² + 1)(x³ − x − 1)'); }

// the residual a(n) + 3 − C·r^n, exactly, and the rounding
const RES = []; { let pw = ONE; for (let n = 0; n <= NMAX; n++) { RES.push(toNum((A[n] + 3n) * ONE - mul(Cc, pw))); pw = mul(pw, r); } }
for (let n = 0; n <= NMAX; n++) { const cl = toNum(Cs) * sf ** n + amp * absZ ** n * Math.cos(n * theta + phase); if (Math.abs(RES[n] - cl) > 1e-8 * absZ ** n) assert.fail(`residual at ${n}: ${RES[n]} against ${cl}`); if (Math.abs(RES[n] - C1000.resid[n]) > 1e-9 * absZ ** n) assert.fail(`page residual at ${n}`); if (Math.abs(S.residualClosed(Q, n) - cl) > 1e-9 * absZ ** n) assert.fail('residualClosed'); }
checks += 3;
const FAILS = []; for (let n = 0; n <= NMAX; n++) if (Math.abs(RES[n]) >= 0.5) FAILS.push(n);
same(FAILS.slice(0, 8), [17, 20, 22, 24, 25, 26, 27, 29]); eq(NMAX + 1 - FAILS.length, 27); same(S.roundingFailures(C1000), FAILS);
{ const from83 = FAILS.filter(n => n >= 83); eq(from83.length, NMAX - 82, 'fails at every n from 83 to 1000'); ok(!FAILS.includes(82)); eq(FAILS.filter(n => n <= 300).length, 274); eq(FAILS.filter(n => n <= 100).length, 74); }
quoted('works for the first 17 terms, then fails more and more often, and at every n from 83 to 1000');
// the ratio
for (const n of [5, 10, 20, 50, 100, 200, 500]) { const e = toNum(A[n + 1] * ONE / A[n] - r); if (Math.abs(e - C1000.ratioErr[n]) > 1e-9 * Math.abs(e)) assert.fail(`ratio at ${n}`); ok(Math.abs(e) < 3 * (absZ / rf) ** n, `ratio error at ${n} is of the order 0.8711^n`); }

// ---------------------------------------------------------------- the shape
function levelsOf(n) { const out = []; for (let d = 0; 3 * d <= n; d++) { let c = 1n, sum = 0n; for (let j = 0; j <= Math.min(d, n - 3 * d); j++) { sum += c; c = c * BigInt(d - j) / BigInt(j + 1); } out.push(sum); } return out; }
function shapeOf(n) { const lev = levelsOf(n); let tot = 0n, m1 = 0n, m2 = 0n, best = 0; lev.forEach((c, d) => { tot += c; m1 += BigInt(d) * c; m2 += BigInt(d * d) * c; if (c > lev[best]) best = d; });
  const q = (a, b) => Number(a * 10n ** 18n / b) / 1e18, mean = q(m1, tot); return { lev, tot, mean, variance: q(m2, tot) - mean * mean, widest: best, share: q(lev[best], tot) }; }
for (const n of [0, 1, 7, 34, 100, 333, 800]) { const sh = shapeOf(n); eq(sh.tot, Nn[n], `levels add up to N(${n})`); same(S.levelCounts(n), sh.lev); const P = S.levelStats(n); eq(P.widest, sh.widest); ok(Math.abs(P.mean - sh.mean) < 1e-12 && Math.abs(P.variance - sh.variance) < 1e-9 && Math.abs(P.share - sh.share) < 1e-12); }
// Manyama's formula in A017817: B(n) = Σ C(k, n − 3k)
for (let n = 0; n <= 120; n++) { let sum = 0n; for (let k = 0; 3 * k <= n; k++) { const j = n - 3 * k; if (j > k) continue; let c = 1n; for (let i = 0; i < j; i++) c = c * BigInt(k - i) / BigInt(i + 1); sum += c; } if (sum !== Bn[n]) assert.fail(`Manyama at ${n}`); } checks++;
let firstOff = 0, offs = 0; for (let n = 0; n <= 200; n++) if (shapeOf(n).widest !== Math.floor(2 * n / 7)) { offs++; firstOff ||= n; }
eq(firstOff, 31); eq(offs, 44); eq(shapeOf(31).widest, 9); eq(Math.floor(62 / 7), 8);
{ const sh = shapeOf(800), cb = toNum(CB); ok(Math.abs(sh.mean - cb * 800 + 1.292) < 1e-3 && Math.abs(sh.variance - 0.00603 * 800 - 2.1) < 0.03, `mean and variance at 800: ${sh.mean}, ${sh.variance}`); ok(Math.abs(shapeOf(400).mean - cb * 400 + 1.292) < 1e-3); }
quoted('the variance is 0.00603·n + 2.1 and the mean lags 0.2898·n by about 1.3 levels');
// the two subtrees
ok(Math.abs(Number(Nn[997] * 10n ** 15n / Nn[1000]) / 1e15 - toNum(p3)) < 1e-12 && Math.abs(Number(Nn[996] * 10n ** 15n / Nn[1000]) / 1e15 - toNum(p4)) < 1e-12, 'shares of the two subtrees');

// ---------------------------------------------------------------- the variants
const growthOf = (L, K) => { const f = x => K === Infinity ? x ** L - x ** (L - 1) - 1 : x ** (L + K - 1) - Array.from({ length: K }, (_, i) => x ** i).reduce((a, b) => a + b, 0); let lo = 1, hi = 2.5; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; f(m) > 0 ? hi = m : lo = m; } return lo; };
eq(S.VARIANTS.length, 12);
for (const v of S.VARIANTS) {
  const M = S.model(v.L, v.K, 40), steps = v.K === Infinity ? (v.L === 1 ? 10 : 14) : v.L === 1 ? 12 : 18, ref = rubyRun(steps, v.L, v.K);
  ref.forEach((m, n) => { eq(BigInt(m.sum), M.S[n], `variant ${v.L}, ${v.K}: sum at ${n}`); eq(BigInt(m.nodes), M.N[n]); if (v.L > 1) eq(BigInt(m.lab[1]), M.B[n]); else eq(BigInt(m.nodes) - (n ? BigInt(ref[n - 1].nodes) : 0n), M.B[n]); });
  for (const key of ['births', 'nodes', 'sums']) if (v[key]) { const seq = key === 'births' ? M.B : key === 'nodes' ? M.N : M.S, k = S.agreeWith(seq, v[key][0], v[key][1]); ok(k >= 26, `variant ${v.L}, ${v.K}: ${key} = ${v[key][0]} (${k} terms)`); eq(OEIS[v[key][0]].length >= 30, true); }
  const R = S.rootsOf(v.L, v.K); ok(Math.abs(R.growth - growthOf(v.L, v.K)) < 1e-9, `growth rate of variant ${v.L}, ${v.K}`);
  // the largest root really is real and positive, and M.S grows at that rate
  ok(Math.abs(Number(M.S[40]) / Number(M.S[39]) - R.growth) < 0.02);
}
{ const g = (L, K) => S.rootsOf(L, K); ok(g(1, 2).growth.toFixed(6) === '1.618034' && g(2, 2).growth.toFixed(6) === '1.324718' && g(3, 2).growth.toFixed(6) === '1.220744' && g(3, 3).growth.toFixed(6) === '1.324718' && g(3, Infinity).growth.toFixed(6) === '1.465571');
  ok(g(1, 2).second < 1 && g(2, 2).second < 1 && g(3, 2).second > 1.06 && g(4, 2).second > 1 && Math.abs(g(3, 2).second - absZ) < 1e-9 && Math.abs(g(3, 3).second - 1) < 1e-9 && Math.abs(g(2, 3).second - 1) < 1e-9, 'second roots'); }
// Fibonacci(n+3) − 1, Padovan − 2, Narayana
{ const fib = [0n, 1n]; for (let i = 2; i < 50; i++) fib.push(fib[i - 1] + fib[i - 2]); const M = S.model(1, 2, 40); for (let n = 0; n <= 40; n++) if (M.S[n] !== fib[n + 3] - 1n || M.B[n] !== fib[n + 1]) assert.fail('Fibonacci'); checks++;
  const pad = OEIS.A000931, P = S.model(2, 2, 20); for (let n = 0; n <= 19; n++) if (P.S[n] !== BigInt(pad[n + 10] - 2)) assert.fail(`Padovan − 2 at ${n}`); checks++;
  const cow = [1n, 1n, 1n]; for (let i = 3; i < 50; i++) cow.push(cow[i - 1] + cow[i - 3]); const W = S.model(3, Infinity, 40); for (let n = 0; n <= 40; n++) if (W.N[n] !== cow[n] || W.S[n] !== cow[n + 2]) assert.fail('Narayana'); checks++;
  for (const L of [1, 2, 3, 4]) { const one = S.model(L, 1, 30); for (let n = 0; n <= 30; n++) if (one.S[n] !== BigInt(n + 1)) assert.fail('one child'); } checks++; }
eq(S.OEIS_OFFSET.A000071, 1);

// ---------------------------------------------------------------- the whole page against a stub DOM
const g2d = new Proxy({}, { get: (t, k) => ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'textBaseline', 'globalAlpha'].includes(k) ? '' : k === 'measureText' ? () => ({ width: 60 }) : () => {} });
const canvasIds = [...html.matchAll(/<canvas id="([^"]+)"/g)].map(m => m[1]);
same(canvasIds, ['v1', 'v2', 'v3', 'v4', 'log', 'tree', 'roots', 'resid', 'conv', 'prof', 'var']);
function renderPage(limit, width = 900) {
  const els = {}, vals = { limit: String(limit), vN: '60', vC: 'label', vS: '16', treeS: '20', treeR: 'level', varS: '6' };
  const el = id => els[id] || (els[id] = { id, value: vals[id] || '', options: [{ value: '100' }, { value: '300' }, { value: '1000' }], textContent: '', innerHTML: '',
    getBoundingClientRect: () => ({ width, height: 420, left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] }, window: { devicePixelRatio: 1, addEventListener() {} }, location: { search: `?sync&limit=${limit}` } };
  vm.createContext(ctx);
  vm.runInContext('(function(){' + scripts.join('\n') + ';globalThis.PAGE={HOVER,drawViews,drawTree,drawBigTree,drawVariants,get C(){return C}};})()', ctx);
  const plain = id => (els[id].innerHTML || els[id].textContent).replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  for (const id in els) { if (/class="bad"/.test(els[id].innerHTML)) assert.fail(`the page reports a failure in #${id}: ${plain(id)}`); if (/NaN|undefined|Infinity/.test(els[id].innerHTML + els[id].textContent)) assert.fail(`#${id}: ${plain(id)}`); }
  checks++;
  return { PAGE: ctx.PAGE, els, plain, width };
}
function probe(R, id, need = 5, px = 7) { const f = R.PAGE.HOVER[id]; assert.ok(typeof f === 'function', `HOVER.${id} is registered`); let hits = 0, sample = ''; const all = new Set();
  for (let x = 3; x < R.width; x += px) for (let y = 3; y < 420; y += px) { const h = f(x, y); if (h) { assert.ok(typeof h.html === 'string' && h.html.length > 10 && Number.isFinite(h.x) && Number.isFinite(h.y), `HOVER.${id} answers properly`); assert.ok(!/NaN|undefined/.test(h.html), `HOVER.${id}: ${h.html}`); hits++; sample = h.html; all.add(h.html); } }
  assert.ok(hits > need, `HOVER.${id} answers at ${hits} of the probed positions`); checks++; return { sample: sample.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all: [...all].map(t => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')) }; }
const t0 = Date.now(), signed = (x, d = 4) => (x < 0 ? '−' : '+') + Math.abs(x).toFixed(d);
for (const limit of [100, 300, 1000]) {
  const R = renderPage(limit), plain = R.plain;
  const cells = id => R.els[id].innerHTML.split('</tr>').filter(x => x.includes('<td')).map(x => [...x.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1].replace(/<[^>]+>/g, '').trim()));
  ok(plain('status').includes(`${big(limit)} steps; a(${limit}) has ${big(A[limit].toString().length)} digits`), 'status');
  ok(plain('listedLine').includes('The OEIS lists 51 terms, a(0) to a(50)') && plain('listedLine').includes('the 51 terms agree with the count by ages, they satisfy Stephan’s recurrence and the recurrence') && plain('listedLine').includes('for steps 0 to 34 have these label sums'), `listedLine: ${plain('listedLine')}`);
  ok(plain('drawLine').includes('The trees built here are the same nine') && plain('altLine').includes('1, 2, 4, 6, 9, 13, 18, 25, 34, 46, … They leave the listed terms at n = 2 (4 against 3)'), 'drawLine, altLine');
  ok(plain('recLine').includes(`Checked for n ≤ ${big(limit)} with exact integers: the eight identities of this section hold at every n`), 'recLine');
  ok(plain('compLine').includes('(1,411 nodes at the end) and compared with its formula: no difference'), 'compLine');
  ok(plain('constLine').includes('The 104 decimals of r listed in A060007 are all confirmed'), 'constLine');
  eq(plain('rDigits'), 'r = ' + dec(r, 60) + '…'); eq(plain('cDigits'), 'C = ' + dec(Cc, 60) + '…');
  ok(plain('closedLine').includes('agree to better than 10 −9'), 'closedLine');
  const fl = FAILS.filter(n => n <= limit);
  ok(plain('roundLine').includes('for 0 ≤ n ≤ 16. It is not at n = 17, 20, 22, 24, 25, 26, 27, 29, …') && plain('roundLine').includes(`Among the n ≤ ${big(limit)} it fails ${big(fl.length)} times, and at every n from 83 on`), `roundLine: ${plain('roundLine')}`);
  ok(plain('shortRound').includes(`for n ≤ 16. That fails first at n = 17, and it holds at only 27 of the n ≤ ${big(limit)}`), `shortRound: ${plain('shortRound')}`);
  ok(plain('shortWide').includes('for every n ≤ 30, and not at n = 31'), 'shortWide');
  ok(plain('widestLine').includes('For n ≤ 30 the widest level is level floor(2n/7)') && plain('widestLine').includes('At n = 31 it is level 9, not 8, and among the n ≤ 200 the two differ 44 times'), 'widestLine');
  ok(plain('periodLine').includes('The angle of z is 103.494°') && plain('periodLine').includes('= 3.4785 steps. Seven steps are 2.0124 turns'), 'periodLine'); ok(Math.abs(7 * theta / 2 / Math.PI - 2.0124) < 5e-5);
  ok(plain('splitLine').includes(`r −3 = ${dec(p3, 10)}… and r −4 = ${dec(p4, 10)}…`), 'splitLine');
  { const sh = shapeOf(800), cb = toNum(CB); ok(plain('profLine').includes(`At n = 800 the mean level is ${sh.mean.toFixed(3)}`) && plain('profLine').includes(`the variance is ${sh.variance.toFixed(3)} = 0.00603·n + `) && plain('profLine').includes(`holds ${(100 * sh.share).toFixed(1)} % of the`), `profLine: ${plain('profLine')}`); }
  ok(plain('varLine').includes('all match, 928 terms in all') && plain('varLine').includes('up to step 10 and agree with the counts'), `varLine: ${plain('varLine')}`);
  if (limit === 300) {
    // the tables, cell by cell
    const first = cells('firstRows'); eq(first.length, 25);
    first.forEach((row, n) => { same(row.slice(0, 7), [n, A[n], Nn[n], Bn[n], get(Bn, n - 1), get(Nn, n - 2), Bn[n] + get(Bn, n - 1) + get(Bn, n - 2)]); eq(row[7], (toNum(Cc) * rf ** n - 3).toFixed(3)); eq(row[8], signed(RES[n], 3)); });
    const tr = cells('treeRows'); eq(tr.length, 21);
    tr.forEach((row, s) => { const m = REF[s]; same(row.slice(0, 11), [s, m.nodes, m.lab[1], m.lab[1], m.lab[2], m.lab[3], m.kids[0], m.kids[1], m.kids[2], m.height, m.sum]); eq(row[11], s <= 8 ? S.DRAWINGS[s] : ''); });
    const comp = cells('compRows'); eq(comp.length, 11); ok(comp[0][1].startsWith('1, 2, 3, 4, 6, 8, 10, 13, 17') && comp[5][3] === 'A079398(n+1)' && comp[9][1].startsWith(REF.slice(0, 17).map(m => m.width).join(', ')) && comp[10][1].startsWith('1, 1, 1, 1, 2, 2, 1, 3, 4, 1, 4, 7') && comp[9][3] === 'not found', 'compRows');
    const roots = cells('rootRows'); eq(roots.length, 3); ok(roots[0][1] === '1.2207440846' && roots[1][1] === '−0.7244919590' && roots[2][1] === '−0.2481260628 ± 1.0339820610·i' && roots[2][2] === '1.0633369388' && roots[2][3] === '±103.494°' && roots[0][4] === '3.9913130882' && roots[1][4] === '0.0966316465', 'rootRows');
    ok(Math.abs(Cz[0] + 0.0439723674) < 1e-9 && Math.abs(Cz[1] + 0.0850187032) < 1e-9 && roots[2][4] === '−0.0439723674 ∓ 0.0850187032·i', 'weight of z');
    const conv = cells('convRows'); same(conv.map(c => c[0]), [5, 10, 20, 50, 100, 200]); conv.forEach(c => eq(c[1], dec(A[+c[0] + 1] * ONE / A[+c[0]], 24)));
    const shape = cells('shapeRows'); same(shape.map(c => c[0]), [10, 20, 50, 100, 200, 400, 800]);
    shape.forEach(c => { const n = +c[0], sh = shapeOf(n), cb = toNum(CB); same(c.slice(1, 5), [Math.floor(n / 3), Math.floor(n / 4), sh.widest, Math.floor(2 * n / 7)]); eq(c[5], (cb * n).toFixed(2)); eq(c[6], sh.mean.toFixed(3)); eq(c[7], signed(sh.mean - cb * n, 3)); eq(c[8], sh.variance.toFixed(3)); eq(c[9], (100 * sh.share).toFixed(1) + ' %'); });
    const vr = cells('varRows'); eq(vr.length, 12); ok(vr[2][3] === '1.220744' && vr[2][4] === '1.0633' && vr[2][6] === 'A123015' && vr[2][7] === 'A123552' && vr[2][8] === 'A017817' && vr[0][6] === 'A000071(n+3)' && vr[1][6] === 'A054405' && vr[1][7] === 'A023434(n+1)' && vr[1][8] === 'A000931(n+3)' && vr[3][6] === 'not found' && vr[10][7] === 'A000930' && vr[10][6] === 'A000930(n+2)' && vr[10][9] === 'Narayana’s cows' && vr[5][4] === '1.0000' && vr[6][4] === '1.0000' && vr[1][4] === '0.8688' && vr[0][4] === '0.6180', `varRows: ${vr[0]}`);
    // tooltips on every canvas, in both colour modes, on the trees at every step and in both row modes
    for (const id of canvasIds) probe(R, id, 5, 11);
    for (const mode of ['kids', 'label']) { R.els.vC.value = mode; R.PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) probe(R, id, 5, 11); ok(R.els.vLegend.innerHTML.includes(mode === 'kids' ? 'one child (age 3)' : 'label 3 (age 2 or more)'), `legend follows the colour mode ${mode}`); }
    for (const [id, max] of [['v1', 26], ['tree', 30]]) for (const rows of ['level', 'born']) for (let s = 0; s <= max; s++) {
      const line = R.PAGE.drawTree(id, s, rows), m = REF[s], p = probe(R, id, 0, s > 12 ? 4 : 9);
      ok(line === `Step ${s}: ${big(m.nodes)} node${m.nodes > 1 ? 's' : ''}, ${s ? m.lab[1] : 1} new. Labels: ${m.lab[1]} × 1, ${m.lab[2]} × 2, ${m.lab[3]} × 3. Sum a(${s}) = ${big(m.sum)}.`, `tree line at step ${s}: ${line}`);
      ok(p.all.every(t => /node \d+ of [\d,]+ /.test(t) && /born at step \d+/.test(t) && /label [123] /.test(t) && /children [012] /.test(t) && /level \d+/.test(t) && /its subtree/.test(t)), `tree tooltip rows at step ${s}`);
      ok(p.all.some(t => t.includes('the root')), `the root answers at step ${s}`); if (s >= 3) ok(p.all.some(t => t.includes('child of node')), 'a child answers');
      if (m.lab[1] && s > 0) ok(p.all.some(t => t.includes('new in this step')), `a new node answers at step ${s}`);
      if (s >= 4 && s <= 20) ok(p.all.some(t => t.includes('children 2 complete')), 'a complete node answers');
    }
    { const t = probe(R, 'v1').all.find(x => x.includes('the root')); R.PAGE.drawTree('v1', 16, 'level'); const root = probe(R, 'v1').all.find(x => x.includes('the root')); ok(root.includes('node 1 of 37') && root.includes('its subtree 37 nodes, label sum 94 the whole tree of step 16'), `root tooltip: ${root}`); ok(t); }
    R.PAGE.drawViews();
    ok(/n .*a\(n\).*nodes.*labels 1, 2, 3.*\(a\(n\) \+ 3\)\/rⁿ.*n mod 7/.test(probe(R, 'v3').sample) && /n .*a\(n\)/.test(probe(R, 'log').sample), 'term tooltip rows');
    ok(probe(R, 'v2').all.some(t => t.includes('row step 16 37 nodes, a(16) = 94')) && probe(R, 'v4').all.some(t => t.includes('full: 2')) && probe(R, 'v4').all.some(t => t.includes('the deepest')), 'v2, v4 tooltips');
    { const rt = probe(R, 'roots', 3).all; ok(rt.some(t => t.includes('root r')) && rt.some(t => t.includes('root s')) && rt.some(t => t.includes('root z ')) && rt.some(t => t.includes('root z̄')) && rt.some(t => t.includes('inside the unit circle')), 'roots tooltips'); }
    ok(probe(R, 'resid').all.some(t => t.includes('is not a(n)')) && probe(R, 'resid').all.some(t => t.includes('is a(n)')) && probe(R, 'conv').sample.includes('ratio − r') && probe(R, 'prof').all.some(t => t.includes('step n 100')) && probe(R, 'prof').all.some(t => t.includes('step n 800')), 'resid, conv, prof tooltips');
    for (let s = 0; s <= 10; s++) { R.els.varS.value = String(s); R.PAGE.drawVariants(); const p = probe(R, 'var', 2, 5); for (const L of [1, 2, 3, 4]) ok(p.all.some(t => t.includes(`label limit ${L}, two children`)), `variant ${L} answers at step ${s}`); const sums = [1, 2, 3, 4].map(L => S.model(L, 2, 10).S[s]); ok(R.plain('varOut') === `Step ${s}. Sums: ${sums.join(', ')} for the limits 1, 2, 3, 4.`, 'varOut'); same(sums, [1, 2, 3, 4].map(L => rubyRun(s, L, 2)[s].sum)); }
  } else for (const id of canvasIds) probe(R, id, 5, 11);
}
// a narrow canvas (phone width): every plot still answers
{ const R = renderPage(300, 330); for (const id of canvasIds) probe(R, id, 3); }
console.log(`page rendered against the stub DOM four times in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------------------------------------------------------------- static page text
const desc = html.match(/<meta name="description" content="([^"]*)"/)[1]; ok(desc.length <= 160 && desc.length > 60, `description has ${desc.length} characters`);
ok(html.includes('<h2>Four pictures</h2>') && html.indexOf('<h2>Four pictures</h2>') < html.indexOf('<h2>In short</h2>'), 'the four pictures come first');
ok(html.indexOf('id="v1"') < html.indexOf('id="v2"') && /The growing tree<\/div><canvas id="v1"/.test(html), 'the growing tree is one of the four');
quoted('a(n) = a(n−3) + a(n−4) + 3          for n ≥ 2;   a(0) = 1, a(1) = 2'); quoted('A(x) = (1 + x + x²) / ((1 − x)(1 − x³ − x⁴)) = (1 + x + x²) / (1 − x − x³ + x⁵)');
quoted('a(n) = N(n) + N(n−1) + N(n−2)'); quoted('N(n) = B(0) + B(1) + … + B(n) = B(n+4) + B(n+6) − 1 = B(n+2) + B(n+7) − 1'); quoted('a(n) − a(n−1) = B(n) + B(n−1) + B(n−2) = N(n−4) + 1 = number of nodes without a child');
quoted('c(ρ) = (4ρ³ + 5ρ² + 6ρ + 3)/(4ρ³ − 1)'); quoted('a root of 283x⁴ − 1132x³ + 10x² − x + 1'); quoted('nodes on level d at step n = C(d, 0) + C(d, 1) + … + C(d, min(d, n − 3d))');
quoted('level d is full (2^d nodes) exactly when n ≥ 4d'); quoted('Narayana’s cows need unlimited children, not three.'); quoted('the brief took the other roots to be all complex');
quoted('a(n) = A123552(n) + A123552(n-1) + A123552(n-2).'); quoted('a(n) = A017817(n+4) + A017817(n+6) - 1.'); quoted('a(n) = a(n-1) + A079398(n+1) for n >= 1.');
quoted('so it grows like 0.19·1.0633'); quoted('|z|² = 1/(r·|s|) = 1.1307'); quoted('r−3 = 0.5497'); quoted('3·0.5497 + 4·0.4503 = 3.4503');
ok(html.includes('href="../oeis-a112088/"'), 'links to the sister page');
// real minus signs everywhere except in the lines written in OEIS style
{ const body = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<pre>A123015\n[\s\S]*?<\/pre>/, '').replace(/<[^>]+>/g, ''); ok(!/[a-z0-9)] - [a-z0-9(]/i.test(body), 'minus signs are real minus signs'); }
console.log(`r = ${dec(r, 50)}…   C = ${dec(Cc, 50)}…`);
console.log(`nearest-integer formula: holds at ${NMAX + 1 - FAILS.length} of the n ≤ ${NMAX}, fails first at n = ${FAILS[0]}; widest level leaves floor(2n/7) at n = ${firstOff}`);
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["100", "300", "1000"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["100", "100", "100", "300", "300", "300", "1000", "1000", "1,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "120"].map(pick)) === J(["100", "100", "100", "300", "300", "300", "1000", "1000", "1000", "100", "1000", "1000", "1000", "1000", "1000", "100"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }

// ---------- the page's own words, style and arithmetic, byte for byte. Change these sums only together with a deliberate change of the text.
{ const { createHash } = await import('node:crypto'), sha = s => createHash('sha256').update(s).digest('hex');
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0], main = html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7), style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  eq(sha(shared), '7a8f73303875159804012ba06dea845fa44272b51179bee4802063982327be3a', 'arithmetic of the sections'); eq(sha(script), 'ce69e4e734d601b8e9b6ea7f2dc85ae26578bd66e7f83343294caee1bcaf59b5', 'charts of the sections'); eq(sha(main), '7173d37fd4bd7f2f40281ae487eb52fdc96247817f033b970df676d363830f90', 'words, tables and links of the sections'); eq(sha(style), '3aaa4d3eb7f4978b73b9c3dc873b653e8edbfd4e5d0278ccaf1fa3f3f36c3bab', 'style of the plain page'); }
// ---------- the blocks of the picture: each parses, and loads nothing from elsewhere
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, `block ${id}`); return m[1]; };
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), `${id} loads nothing`); }
ok(!/<script[^>]+src=/.test(html) && html.split('<div id="sq-stage"').length === 2, 'one page, one picture');
// ---------- every knob of the coral against the page's own trees, labels, counts and drawing
{ const { createContext, runInContext } = vm, R = renderPage(300), box = createContext({}); runInContext(block('sq-math'), box); const Q = box.Coral, o = { spread: 29, twist: 97, crook: .55 }, PAGE = runInContextLayout();
  // the page's layoutTree, taken out of its own script
  function runInContextLayout() { const src = html.match(/function layoutTree\(tree,s,rows\)\{[\s\S]*?\n\}/)[0], c = createContext({}); runInContext(src + ';globalThis.f=layoutTree', c); return c.f; }
  ok(R.PAGE.C.a[24] === 475n, 'the opening picture shows 475');
  let knobs = 0, worst = 0;
  for (const [L, K, top] of [[3, 2, 40], [1, 2, 14], [2, 2, 22], [4, 2, 40], [5, 2, 40], [1, 3, 11], [2, 3, 17], [3, 3, 24], [3, 1, 40]]) {
    const tree = S.growTree(top, L, K), M = S.model(L, K, top);
    for (let s = 0; s <= top; s += s < 12 ? 1 : 7) {
      const st = S.treeStats(tree, s), n = Q.alive(tree, s); ok(n === st.nodes && BigInt(n) === M.N[s] && BigInt(st.sum) === M.S[s], `rule ${L}, ${K}, step ${s}: ${n} knobs`);
      const kids = new Int32Array(n); for (let i = 1; i < n; i++) kids[tree.nodes[i].parent]++; const byLabel = { l1: 0, l2: 0, mid: 0, full: 0 }, byKids = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) { const v = tree.nodes[i]; assert.equal(kids[i], v.kids.filter(c => tree.nodes[c].born <= s).length); byLabel[Q.classOf(tree, s, v, 'label', kids[i])]++; byKids[+Q.classOf(tree, s, v, 'kids', kids[i])[1]]++; assert.equal(Q.waits(tree, i).reduce((a, b) => a + b, 0), v.born, 'the waits add up to the step of birth'); assert.equal(Q.waits(tree, i).length, v.depth); }
      ok(byLabel.full === st.lab[L] && (L < 2 || byLabel.l1 === st.lab[1]) && (L < 3 || byLabel.l2 === st.lab[2]) && (L < 4 || byLabel.mid === st.lab.slice(3, L).reduce((a, b) => a + b, 0)), 'colours by label'); ok(byKids.every((c, k) => c === (st.kids[k] || 0)), 'colours by number of children');
      for (const shape of Object.keys(Q.SHAPES)) {
        const P = Q.place(tree, s, { ...o, shape }); knobs += n; assert.equal(P.n, n); const lay = PAGE(tree, s, shape === 'fan' ? 'born' : 'level'), root = lay.pos.get(0);
        for (let i = 0; i < n; i++) { const v = tree.nodes[i], [x, y, z] = P.pos.slice(3 * i, 3 * i + 3), r = Math.hypot(x, y, z); assert.ok([x, y, z].every(Number.isFinite));
          if (shape === 'dome') worst = Math.max(worst, Math.abs(r - v.born));
          else if (shape === 'stag') { if (v.parent >= 0) { const p = 3 * v.parent; worst = Math.max(worst, Math.abs(Math.hypot(x - P.pos[p], y - P.pos[p + 1], z - P.pos[p + 2]) - (L + v.rank) * .93 ** v.depth)); } }
          else { const [sx, row] = lay.pos.get(i), span = Math.min(Math.PI, 29 * Math.PI / 180 * 6.2), a = Math.PI / 2 - (sx - root[0]) / Math.max(lay.slots, 4) * span, far = shape === 'fan' ? row : 3 * row; worst = Math.max(worst, Math.hypot(x - far * Math.cos(a), y - far * Math.sin(a), z)); } }
      }
    }
  }
  ok(worst < 2e-6, `largest distance ${worst}`);
  // taken apart: every piece is, knob for knob, the coral of an earlier step, and the sums are the recurrence
  const T = S.growTree(40), M = S.model(3, 2, 40);
  for (const s of [0, 2, 3, 4, 9, 22, 25, 31]) for (const cuts of [1, 2, 3]) { const P = Q.place(T, s, { ...o, shape: 'dome' }, cuts), want = []; for (let j = 0; j <= cuts; j++) for (let k = 0; k < [1, cuts, cuts * (cuts - 1) / 2, 1][j]; k++) if (s - 3 * cuts - j >= 0) want.push(s - 3 * cuts - j);
    same([...P.pieces.map(p => p.step)].sort((a, b) => b - a), want.sort((a, b) => b - a), `cut ${cuts} at step ${s}`); let loose = 0n; for (let i = 0; i < P.n; i++) if (P.piece[i] < 0) loose += BigInt(Math.min(s - T.nodes[i].born + 1, 3)); eq(P.pieces.reduce((x, p) => x + M.S[p.step], loose), M.S[s], 'the pieces and the loose nodes make up the sum');
    P.pieces.forEach((p, k) => { const W = Q.place(T, p.step, { ...o, shape: 'dome' }), twin = new Map([[p.root, 0]]); let count = 0; for (let i = p.root; i < P.n; i++) if (P.piece[i] === k) { count++; if (i !== p.root) { const v = T.nodes[i], q = twin.get(v.parent); twin.set(i, T.nodes[q].kids[v.rank]); } const j = twin.get(i); for (let m = 0; m < 3; m++) assert.ok(Math.abs(P.pos[3 * i + m] - W.pos[3 * j + m]) < 1e-9, 'a piece is a whole earlier coral'); } eq(count, W.n); }); 
    const seat = Q.seats(T, s, P); eq(seat.at.length, P.pieces.length); eq(seat.loose.length, Array.from(P.piece).filter(k => k < 0).length); }
  { const P = Q.place(T, 22, { ...o, shape: 'dome' }, 1); same(P.pieces.map(p => p.step), [19, 18]); eq(M.S[22], M.S[19] + M.S[18] + 3n); }
  eq(BigInt(Q.subtree(T, 24, 1).reduce((a, b) => a + b, 0)), M.N[21], 'what grew from the first child'); eq(BigInt(Q.subtree(T, 24, 2).reduce((a, b) => a + b, 0)), M.N[20], 'what grew from the second child'); eq(Q.path(T, 24, 100).reduce((a, b) => a + b, 0), T.nodes[100].depth + 1);
  console.log(`${big(knobs)} knobs of the coral stand where the page's trees and drawing put them, largest distance ${worst.toExponential(1)} steps`); }
console.log(`all ${checks} checks passed`);
