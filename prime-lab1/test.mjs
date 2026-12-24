// Extracts the <script id="shared-code"> block from index.html and runs XTests in Node, then compares
// what the functions and the 19 modes return for thousands of numbers with recorded fingerprints.
// node test.mjs [page.html] tests another page.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(process.argv[2] || join(here, 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }

// ---- fingerprints (FNV-1a over the JSON of the results) ----
function fingerprints(P, marks) {
  const print = (each) => {
    let h = 0x811c9dc5;
    each((v) => { const s = JSON.stringify(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); });
    return (h >>> 0).toString(16);
  };
  const S = P.sieve(200000), C = P.prefixCount(S), out = {};
  const span = (a, b, f) => print((put) => { for (let n = a; n <= b; n++) put(f(n)); });
  out.sieve = print((put) => { for (let n = 0; n < S.length; n += 97) put([S[n], C[n]]); });
  out.factorize = span(2, 3000, P.factorize); out.properDivisors = span(2, 3000, P.properDivisors);
  out.goldbachPairs = span(1, 800, (n) => P.goldbachPairs(S, n)); out.goldbachTriples = span(1, 160, (n) => P.goldbachTriples(S, n));
  out.threePrimeSum = span(1, 800, (n) => P.threePrimeSum(S, n)); out.consecutiveRuns = span(1, 2000, P.consecutiveRuns);
  out.squareDifferences = span(1, 2000, P.squareDifferences); out.twoSquares = span(1, 3000, P.twoSquares);
  out.twoTriangulars = span(1, 3000, P.twoTriangulars); out.remainderSet = span(1, 300, P.remainderSet);
  out.aliquotSum = span(1, 5000, P.aliquotSum); out.primePlusSquare = span(1, 2000, (n) => P.primePlusSquare(S, n));
  out.coprimeSplits = span(1, 300, P.coprimeSplits); out.weightedSquares = span(1, 2000, (n) => P.weightedSquares(n, 1 + n % 7));
  out.binomialReps = span(1, 12000, P.binomialReps); out.neighbours = span(3, 3000, (n) => [P.prevPrime(S, n), P.nextPrime(S, n)]);
  out.axes = span(1, 1500, (n) => ['linear', 'log', 'stretched', 'logstretched'].map((k) => { const r = P.yRangeAt(k, 1500, n), row = P.valueToRow(n / 3 + 1, r.lo, r.hi, 30, 400, r.scale); return [r, +row.toFixed(6), +P.rowToValue(120, r.lo, r.hi, 30, 400, r.scale).toFixed(6)]; }));
  out.displacement = span(0, 400, (r) => ['linear', 'log', 'exp'].map((c) => +P.rowDisplacement(r, 0, 400, 200, -0.7, c).toFixed(9)));
  out.view = span(1, 400, (n) => { const v = P.zoomAt({ x0: n * 3.5, ppn: 4 }, n, 1 + n / 100, 1000); return [+v.x0.toFixed(6), +v.ppn.toFixed(6), P.tickStep(v.ppn, 64), P.logTicks(2, n * n, 9)]; });
  out.vis1 = span(2, 600, (n) => [P.vis1Point(n, 3), P.vis1GuideRange(1 + n % 60, 0, 700, 0, 400), P.vis1SumPoint(n + 2, 2)].map((a) => a && a.map((x) => +x.toFixed(6))));
  const env = { S, k: 3, centre: 100.5, goldbach: (n) => P.goldbachPairs(S, n).flat(), triples: (n) => P.goldbachTriples(S, n) };
  for (const mode of ['bars', 'chart', 'factors', 'divisors', 'divoffset', 'vis1', 'accident1', 'goldbach', 'goldbach3', 'consecutive', 'sqdiff', 'sqsum', 'trisum', 'remainders', 'aliquot', 'primesq', 'coprime', 'exponents', 'weighted', 'binomial'])
    out['mode ' + mode] = span(2, mode === 'goldbach3' || mode === 'coprime' ? 120 : 360, (n) => marks(mode, n, env).map((k) => [k.v, k.v2, k.h, k.x, k.c, k.what]));
  return out;
}
export { fingerprints };

const RECORDED = {
  "sieve": '77a5bf5a',
  "factorize": 'c310f935',
  "properDivisors": '3d5fb9b9',
  "goldbachPairs": '577a25ff',
  "goldbachTriples": 'fceed283',
  "threePrimeSum": 'b702bfef',
  "consecutiveRuns": '5246df9c',
  "squareDifferences": 'ba32c57d',
  "twoSquares": 'fd716ae5',
  "twoTriangulars": 'dc404556',
  "remainderSet": '65a267d3',
  "aliquotSum": '67409c24',
  "primePlusSquare": 'dd4e8b58',
  "coprimeSplits": 'f83f0628',
  "weightedSquares": '48df93bb',
  "binomialReps": 'c8aeb75f',
  "neighbours": '304669ba',
  "axes": '947db2f3',
  "displacement": '8be2d623',
  "view": '5e0488c7',
  "vis1": '1b2dc5bc',
  "mode bars": 'd7be78e5',
  "mode chart": 'd7be78e5',
  "mode factors": '666e5d1c',
  "mode divisors": '398546d8',
  "mode divoffset": '398546d8',
  "mode vis1": '6929049b',
  "mode accident1": '23e438ac',
  "mode goldbach": '492ed1d2',
  "mode goldbach3": '8d38193',
  "mode consecutive": 'e70e1398',
  "mode sqdiff": 'eb5c20d3',
  "mode sqsum": 'a67f3568',
  "mode trisum": '7bdb633b',
  "mode remainders": '361a898c',
  "mode aliquot": 'efece975',
  "mode primesq": '908fda33',
  "mode coprime": '6947d7a6',
  "mode exponents": '63a05e8e',
  "mode weighted": 'e432ea8e',
  "mode binomial": '4e4edf38',
};

try {
  const { P, X } = new Function(m[1] + '\nreturn { P: PrimeLab, X: XTests };')();
  X.run();
  const now = fingerprints(P, P.marks), names = Object.keys(now);
  for (const k of names) if (now[k] !== RECORDED[k]) throw new Error(`${k}: results differ from the recorded ones (${now[k]}, want ${RECORDED[k]})`);
  if (names.length !== Object.keys(RECORDED).length) throw new Error('fingerprint list incomplete');
  // Collatz paths stay exact: no number on the way passes 2^53 (the highest starts below 50 million among these)
  let top = 0; for (const n of [27, 837799, 6631675, 19638399, 38595583]) for (let x = n; x !== 1;) { x = x % 2 ? 3 * x + 1 : x / 2; top = Math.max(top, x); }
  if (!(top < Number.MAX_SAFE_INTEGER)) throw new Error('Collatz path leaves the exact numbers');
  // the exhibits name modes, scales and classes that exist
  const modes = [...html.matchAll(/^ {4}\['([a-z0-9]+)', '[^']+', '/gm)].map((x) => x[1]);
  for (const [, text] of html.matchAll(/(?:top|bottom): '([a-z0-9._]+)'/g)) {
    const [cls, mode, scale = 'linear'] = text.split('.');
    if (!['composite', 'prime', 'all'].includes(cls) || !modes.includes(mode) || !['linear', 'log', 'stretched', 'logstretched'].includes(scale)) throw new Error('exhibit names something unknown: ' + text);
  }
  console.log(`prime-lab1: all tests passed (${names.length} fingerprints)`);
} catch (e) {
  console.error('prime-lab1: FAIL', e.message);
  process.exit(1);
}
