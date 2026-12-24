// Recompute every number quoted on the page with code written separately from the page.
// node test.mjs            the primes below 10^8, the page default (about twenty seconds)
// node test.mjs --limit=N  another bound: 1e7, 1e8, 2e8 or 1e9
// Each block is a function of its own: V8 does not optimise a function as long as this whole file.
// The shared-code block is loaded through vm and compared with an independent sieve and recount
// (the lock modulo 3, the gap correlations and the identity behind them, the centre of the pen, differences of 1, …).
// Then the error-correction logic is tried on random corruptions, the whole page runs against a stub DOM,
// its generated text is read back, and every tooltip is asked. Last, every place of the picture at the top
// (block sq-math) is compared with the page's own functions, and the text and arithmetic with their checksums.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={OEIS,BLOCK,HB,LAGS,TRIPLET,tripletHL,parseBound,pickLimit,ecBlind,makeSieve,makeCollector,compute,singular,gapWeights,gapVar,seqFrom,nonPositive,sigma,ecChecks,ecDecode,ecSlip,ecLocate};', sandbox);
const S = sandbox.S, { OEIS, BLOCK, HB, LAGS } = S;
const strip = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const text = strip(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, ''));
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const eq = (a, b, m) => { assert.equal(a, b, m); checks++; };
const same = (a, b, m) => { assert.equal(JSON.stringify(Array.from(a)), JSON.stringify(Array.from(b)), m); checks++; };
const quoted = s => { assert.ok(text.includes(s), `page quotes "${s}"`); checks++; };
const big = x => x.toLocaleString('en-US'), pct = (x, d = 2) => (100 * x).toFixed(d) + ' %';

const arg = process.argv.find(a => a.startsWith('--limit='));
const LIMIT = arg ? Number(arg.slice(8)) : 1e8;
ok([1e7, 1e8, 2e8, 1e9].includes(LIMIT), 'the limit must be one of the page options');
const KEEP = 200000;

// The b-file of A336236, n = 1 … 1000 (Harvey P. Dale), fetched December 2026.
const BFILE = [
  1,1,1,2,4,5,7,8,10,11,13,18,18,19,23,24,24,29,35,32,32,39,41,40,42,
  49,55,52,48,55,61,58,66,73,71,66,78,85,79,78,88,95,91,86,100,107,97,92,114,131,
  113,98,120,141,121,110,136,153,133,118,144,163,139,130,168,181,145,136,186,201,161,148,192,211,175,
  162,204,221,185,176,216,233,203,188,228,245,211,198,238,259,223,204,244,275,243,216,256,287,253,234,
  270,307,277,250,286,319,285,258,302,335,297,266,310,347,307,272,324,369,319,278,334,381,327,292,350,
  391,341,310,368,409,359,324,380,419,371,338,390,431,383,356,414,453,397,368,426,459,403,380,450,477,
  409,386,468,495,415,392,492,519,427,410,510,531,437,422,530,549,447,434,544,563,465,450,554,571,477,
  462,562,587,489,474,574,595,513,496,580,601,523,508,594,615,535,536,618,627,553,554,634,639,567,574,
  650,649,579,582,658,667,601,610,678,673,611,618,686,683,617,624,702,697,625,664,742,709,639,690,770,
  733,657,696,776,743,671,708,782,751,689,730,794,757,695,736,804,775,719,756,824,793,729,766,838,805,
  741,778,856,823,751,786,862,833,759,794,878,863,785,804,884,889,813,810,896,911,827,822,914,925,839,
  834,938,949,849,840,952,971,871,860,976,1001,891,870,982,1007,897,882,1004,1025,909,906,1024,1043,927,930,
  1052,1057,941,940,1058,1063,953,954,1074,1075,965,978,1098,1091,983,992,1104,1097,995,1014,1118,1115,1013,1022,1128,
  1121,1025,1040,1154,1163,1053,1050,1168,1187,1071,1056,1180,1211,1089,1062,1192,1225,1101,1072,1208,1239,1125,1100,1216,1247,
  1135,1110,1236,1267,1145,1116,1244,1277,1155,1134,1262,1289,1175,1152,1272,1307,1195,1166,1282,1337,1239,1194,1300,1349,1249,
  1202,1308,1377,1283,1216,1326,1401,1295,1232,1352,1425,1307,1238,1364,1439,1319,1248,1370,1445,1329,1262,1382,1451,1337,1278,
  1394,1463,1355,1290,1412,1487,1377,1304,1420,1497,1383,1322,1450,1515,1393,1336,1464,1525,1415,1362,1482,1541,1427,1376,1500,
  1563,1453,1394,1510,1575,1461,1424,1540,1587,1479,1436,1558,1605,1491,1456,1576,1623,1507,1466,1602,1653,1519,1484,1644,1683,
  1525,1498,1662,1693,1541,1516,1676,1705,1553,1546,1700,1711,1559,1560,1740,1741,1567,1572,1752,1751,1577,1580,1766,1767,1593,
  1594,1778,1779,1611,1612,1796,1801,1637,1648,1820,1813,1643,1654,1826,1837,1673,1674,1844,1853,1685,1680,1854,1861,1693,1696,
  1866,1875,1715,1708,1878,1899,1735,1718,1888,1913,1749,1730,1910,1941,1763,1736,1928,1961,1773,1748,1946,1979,1787,1760,1974,
  2007,1795,1772,1998,2025,1805,1796,2018,2037,1829,1814,2024,2049,1853,1832,2036,2075,1875,1842,2044,2081,1885,1850,2058,2097,
  1909,1892,2092,2111,1915,1902,2104,2119,1923,1930,2128,2127,1945,1952,2146,2141,1953,1970,2174,2159,1959,1980,2194,2177,1965,
  2000,2236,2211,1981,2008,2248,2223,1993,2020,2260,2239,2001,2032,2272,2251,2017,2046,2310,2291,2029,2058,2328,2305,2045,2086,
  2352,2323,2069,2100,2372,2347,2079,2110,2384,2371,2099,2122,2408,2391,2109,2128,2414,2419,2135,2142,2432,2441,2159,2156,2444,
  2465,2193,2174,2450,2475,2201,2182,2462,2491,2217,2200,2486,2521,2237,2208,2496,2543,2263,2240,2524,2549,2269,2250,2532,2563,
  2285,2268,2576,2603,2301,2286,2602,2623,2317,2308,2616,2629,2327,2322,2630,2645,2339,2328,2648,2665,2351,2338,2658,2673,2363,
  2350,2676,2701,2383,2376,2698,2711,2401,2390,2706,2723,2413,2424,2740,2743,2431,2436,2758,2761,2451,2466,2780,2767,2457,2494,
  2816,2785,2465,2512,2838,2797,2485,2536,2862,2815,2519,2572,2874,2827,2533,2586,2884,2833,2547,2604,2894,2839,2555,2632,2922,
  2847,2561,2654,2942,2853,2577,2668,2950,2863,2607,2700,2962,2873,2619,2718,3004,2921,2637,2726,3014,2927,2643,2732,3026,2951,
  2663,2742,3038,2969,2679,2768,3062,2975,2687,2804,3096,2987,2705,2820,3108,3001,2719,2838,3124,3011,2727,2846,3134,3021,2735,
  2858,3146,3039,2757,2884,3170,3055,2783,2926,3204,3081,2807,2948,3230,3095,2817,2958,3250,3115,2829,2974,3262,3127,2851,2994,
  3280,3139,2863,3012,3300,3161,2897,3038,3306,3173,2911,3048,3318,3199,2939,3064,3330,3207,2947,3080,3352,3221,2959,3096,3364,
  3233,2973,3110,3380,3249,2981,3118,3392,3261,2997,3136,3424,3291,3025,3160,3444,3313,3037,3178,3484,3351,3063,3200,3490,3363,
  3079,3208,3498,3373,3101,3234,3518,3403,3135,3256,3526,3417,3153,3272,3538,3429,3165,3280,3554,3453,3183,3308,3580,3471,3201,
  3320,3592,3483,3231,3344,3598,3489,3243,3368,3620,3501,3251,3382,3648,3525,3263,3392,3684,3557,3275,3404,3692,3567,3285,3416,
  3706,3581,3295,3432,3724,3595,3315,3448,3742,3621,3337,3482,3772,3639,3355,3490,3796,3669,3381,3518,3812,3689,3399,3524,3820,
  3705,3417,3538,3830,3715,3453,3582,3854,3727,3467,3604,3866,3745,3485,3624,3908,3787,3509,3646,3942,3811,3517,3666,3964,3821,
  3525,3678,3982,3839,3541,3690,3996,3851,3551,3698,4008,3863,3565,3714,4018,3875,3573,3728,4034,3893,3605,3750,4044,3919,3629,
  3762,4058,3929,3641,3774,4076,3949,3651,3792,4102,3965,3657,3824,4136,3993,3687,3836,4154,4017,3713,3856,4164,4023,3719,3878
];

// ---------- the page's collector
let t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`collector: ${big(C.n)} primes below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const KNOWN_PI = { 1e7: 664579, 1e8: 5761455, 2e8: 11078937, 1e9: 50847534 };
eq(C.n, KNOWN_PI[LIMIT], 'pi(limit)'); eq(C.terms, C.n + 2);
for (const k in C.fail) eq(C.fail[k], 0, `no failure of "${k}"`);

// ---------- an independent sieve (one byte per odd number), the primes as a list, the terms by the definition
t0 = Date.now();
const half = Math.floor(LIMIT / 2) + 1, comp = new Uint8Array(half);          // index i is the number 2i + 1
for (let i = 1; (2 * i + 1) ** 2 <= LIMIT; i++) if (!comp[i]) for (let j = 2 * i * (i + 1); j < half; j += 2 * i + 1) comp[j] = 1;
const isP = x => x === 2 || (x > 2 && x % 2 === 1 && !comp[(x - 1) / 2]);
const P = new Float64Array(KNOWN_PI[LIMIT] + 1); let NP = 0;
P[++NP] = 2; for (let i = 1; i < half; i++) if (!comp[i] && 2 * i + 1 <= LIMIT) P[++NP] = 2 * i + 1;
eq(NP, C.n); eq(P[NP], C.lastPrime);
const N = NP + 2, A = new Float64Array(N + 1); A[1] = 1; A[2] = 1;
for (let n = 3; n <= N; n++) A[n] = P[n - 2] - A[n - 2];
console.log(`independent sieve and terms in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---------- 01: the listed terms, the b-file, A275017, A008347
eq(OEIS.A336236.length, 64); eq(OEIS.A275017.length, 63); eq(OEIS.A008347.length, 67); eq(BFILE.length, 1000);
OEIS.A336236.forEach((v, i) => eq(A[i + 1], v, `A336236(${i + 1})`));
BFILE.forEach((v, i) => { if (A[i + 1] !== v) assert.fail(`b-file at n = ${i + 1}`); }); checks++;
same(BFILE.slice(0, 64), OEIS.A336236, 'the b-file begins with the listed terms');
quoted('1, 1, 1, 2, 4, 5, 7, 8, 10, 11, 13, 18, 18, 19, 23, 24, 24, 29, 35, 32, 32, 39, 41, 40, 42, 49, 55, 52, 48, 55, …');
same(Array.from(A.slice(1, 31)), [1, 1, 1, 2, 4, 5, 7, 8, 10, 11, 13, 18, 18, 19, 23, 24, 24, 29, 35, 32, 32, 39, 41, 40, 42, 49, 55, 52, 48, 55]);
(() => { // A275017: the same recurrence from 1, 2; the difference has period 4
  const B = [0, 1, 2]; for (let n = 3; n <= 5000; n++) B.push(P[n - 2] - B[n - 2]);
  OEIS.A275017.forEach((v, i) => eq(B[i + 1], v, `A275017(${i + 1})`));
  for (let n = 1; n <= 5000; n++) if (A[n] - B[n] !== [1, 0, -1, 0][n % 4]) assert.fail(`A336236 − A275017 at ${n}`); checks++;
  quoted('a(n) − A275017(n) = 0, −1, 0, 1 for n ≡ 1, 2, 3, 0 (mod 4)');
  same(Array.from(S.seqFrom(1, 2, 63, k => P[k]).slice(1)), OEIS.A275017);
})();
(() => { // A008347 and the relation a(n+2) + a(n) = S(n) + S(n−1)
  const Sn = [0]; for (let n = 1; n <= 5000; n++) Sn.push(P[n] - Sn[n - 1]);
  OEIS.A008347.forEach((v, n) => eq(Sn[n], v, `A008347(${n})`));
  for (let n = 1; n <= 5000; n++) if (A[n + 2] + A[n] !== Sn[n] + Sn[n - 1]) assert.fail('relation to A008347'); checks++;
  quoted('a(n+2) + a(n) = prime(n) = S(n) + S(n−1)');
})();

// ---------- 02: closed forms in BigInt, the four-apart rule, threads, parity, positivity
(() => {
  const J = 1500;
  for (let j = 1; j <= J; j++) {
    let so = j % 2 ? -1n : 1n, se = so;
    for (let i = 0; i < j; i++) { const sg = i % 2 ? -1n : 1n; so += sg * BigInt(P[2 * j - 1 - 2 * i]); se += sg * BigInt(P[2 * j - 2 * i]); }
    if (Number(so) !== A[2 * j + 1] || Number(se) !== A[2 * j + 2]) assert.fail(`closed form at j = ${j}`);
  }
  checks++;
  let bad = 0;
  for (let n = 3; n <= N; n++) { if (A[n] + A[n - 2] !== P[n - 2]) bad++; if (n >= 5 && (A[n] - A[n - 4] !== P[n - 2] - P[n - 4] || !(A[n] > A[n - 4]))) bad++; if (n >= 4 && A[n] % 2 !== (n % 4 < 2 ? 0 : 1)) bad++; if (!(A[n] > 0)) bad++; }
  eq(bad, 0, 'two apart, four apart, threads, parity, positivity');
  // the page's example of the four threads
  const i = OEIS.A336236.indexOf(114); same(OEIS.A336236.slice(i, i + 8), [114, 131, 113, 98, 120, 141, 121, 110]); quoted('114, 131, 113, 98, 120, 141, 121, 110'); quoted('114, 120; 131, 141; 113, 121; 98, 110');
  // z(n) = a(n+2) + i·a(n+1) obeys z(n) = prime(n) + i·z(n−1)
  for (let n = 1; n <= 5000; n++) { const re = P[n] - A[n], im = A[n + 1]; if (re !== A[n + 2] || im !== A[n + 1]) assert.fail('z'); } checks++;
})();
for (let n = 1; n <= KEEP; n++) if (C.p[n] !== P[n] || C.a[n] !== A[n]) assert.fail(`kept terms at n = ${n}`); checks++;

const R0 = {};
// ---------- 02: coprime two apart, the lock modulo 3, modulo 4 along a thread, the smallest step of a thread
(() => {
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  let badGcd = 0; for (let n = 3; n <= N; n += n < 400000 ? 1 : 13) if (gcd(A[n], A[n - 2]) !== 1) badGcd++; eq(badGcd, 0, 'two terms two apart are coprime (every n below 400,000, every 13th after)');
  // the residues as a string per strand; the forbidden steps are searched as substrings
  const strand = par => { const out = new Uint8Array(Math.floor((N - par) / 2) + 1); for (let n = par, i = 0; n <= N; n += 2, i++) out[i] = A[n] % 3; return out; };
  const T = {}, res = [0, 0, 0], tc = new Float64Array(100); let runs = 0, runSum = 0, runOne = 0, runMax = 0, runMaxN = 0;
  for (const par of [1, 2]) { const r = strand(par); let run = 0;
    for (let i = 0; i < r.length; i++) { const v = r[i], n = par + 2 * i; res[v]++; if (n >= 5) tc[10 * r[i - 1] + v]++;
      if (v === 0) { if (run) { runs++; runSum += run; if (run === 1) runOne++; if (run > runMax) { runMax = run; runMaxN = n; } } run = 0; } else run++; } }
  tc.forEach((c, i) => { if (c) T[String(i).padStart(2, '0')] = c; });
  same(Object.keys(T).sort(), ['01', '02', '10', '11', '20', '22'], 'only the six allowed steps modulo 3 occur');
  same([C.t3[1], C.t3[2], C.t3[3], C.t3[4], C.t3[6], C.t3[8]], [T['01'], T['02'], T['10'], T['11'], T['20'], T['22']]); eq(C.t3[0] + C.t3[5] + C.t3[7], 0);
  same(C.res3, res); eq(C.lockRuns, runs); eq(C.lockSum, runSum); eq(C.lockOne, runOne); eq(C.lockMax, runMax); eq(C.lockMaxN, runMaxN);
  eq([A[2] % 3, A[4] % 3].join(), '1,2', 'the one step from 1 to 2 is a(2) to a(4)');
  same(Array.from(strand(2).slice(1, 15)), [2, 2, 2, 2, 0, 1, 0, 2, 2, 0, 1, 1, 1, 1]); quoted('reads 2, 2, 2, 2, 0, 1, 0, 2, 2, 0, 1, 1, 1, 1.');
  ok(res.every(c => Math.abs(c / N - 1 / 3) < 0.005) && Math.abs(runSum / runs - 2) < 0.02, 'residues and stretches are near the fair coin');
  // the same rule for A008347 one step apart (from the third prime on)
  { let sPrev = 0, bad = 0; for (let n = 1; n <= 200000; n++) { const sNow = P[n] - sPrev; if (n >= 3) { const a = sPrev % 3, b = sNow % 3; if ((a === 0 && b === 0) || a + b === 3 && a !== b) bad++; } sPrev = sNow; } eq(bad, 0, 'the lock for A008347'); }
  // modulo 4 along a thread; the primes two apart modulo 3
  let keep = 0, flip = 0, agree3 = 0, pairs3 = 0, bad4 = 0, step6 = 0, minStep = 99, tripA = 0, tripB = 0;
  for (let n = 6; n <= N; n++) { const d = ((A[n] - A[n - 4]) % 4 + 4) % 4, sameRes = P[n - 2] % 4 === P[n - 4] % 4; if (sameRes) keep++; else flip++; if (d !== (sameRes ? 0 : 2)) bad4++; }
  for (let n = 7; n <= N; n++) { pairs3++; if (P[n - 2] % 3 === P[n - 4] % 3) agree3++; }
  eq(bad4, 0, 'a thread keeps its residue modulo 4 exactly when the two primes agree'); eq(C.keep4, keep); eq(C.flip4, flip); eq(C.agree3, agree3); eq(C.pairs3, pairs3);
  // the smallest step of a thread and the prime triplets
  for (let n = 3; n + 4 <= N; n++) { const d = A[n + 4] - A[n]; if (d < minStep) minStep = d; if (d === 6) { step6++; if (isP(P[n] + 2) && isP(P[n] + 6) && !isP(P[n] + 4)) tripA++; else if (isP(P[n] + 4) && isP(P[n] + 6) && !isP(P[n] + 2)) tripB++; } }
  eq(minStep, 6); eq(C.step6, step6); eq(tripA + tripB, step6, 'a step of 6 is a prime triplet'); eq(A[5] - A[1], 3); eq(A[6] - A[2], 4);
  { let count = 0, steps = 0; for (let p = 5; p <= 3e6; p += 2) if (isP(p) && isP(p + 6) && (isP(p + 2) || isP(p + 4))) count++; for (let n = 3; P[n] <= 3e6; n++) if (P[n + 2] - P[n] === 6) steps++; eq(count, steps, 'every triplet below 3,000,000 is a step of 6'); }
  // the constant and the integral, again
  let c3 = 4.5; for (let p = 5; p < 2e6; p += 2) if (isP(p)) c3 *= p * p * (p - 3) / (p - 1) ** 3; ok(Math.abs(c3 / S.TRIPLET - 1) < 2e-6, `triplet constant ${c3}`);
  let I = 0; for (let t = 5; t < P[NP];) { const st = Math.min(P[NP] - t, Math.max(0.5, t * 2e-4)); I += st / Math.log(t + st / 2) ** 3; t += st; }
  ok(Math.abs(2 * c3 * I / S.tripletHL(P[NP]) - 1) < 1e-4, 'the Hardy–Littlewood count'); ok(Math.abs(step6 / S.tripletHL(P[NP]) - 1) < 0.01, `steps of 6: ${step6} against ${S.tripletHL(P[NP])}`);
  R0.lock = { T, res, runs, runSum, runOne, runMax, runMaxN, keep, flip, agree3, pairs3, step6 };
  console.log(`modulo 3: steps ${JSON.stringify(T)}; stretches ${big(runs)}, mean ${(runSum / runs).toFixed(3)}, longest ${runMax}; primes two apart agree mod 4 ${pct(keep / (keep + flip))}, mod 3 ${pct(agree3 / pairs3)}; steps of 6: ${big(step6)}`);
})();

// ---------- 03: the pen, from complex arithmetic on the terms (not from the gaps)
// Q(n) = (1 + i)·i^(−n)·(z(n) − prime(n)·(1 + i)/2), z(n) = a(n+2) + i·a(n+1); doubled to stay in integers.
const penOf = n => { let re = 2 * A[n + 2] - P[n], im = 2 * A[n + 1] - P[n];         // 2W
  [re, im] = [re - im, re + im];                                                      // times (1 + i)
  for (let k = 0; k < n % 4; k++) [re, im] = [im, -re];                               // times −i
  return [re / 2, im / 2]; };
(() => { P[0] = 0; const q0 = [(2 * 1 - 0 - (2 * 1 - 0)) / 2, (2 + 2) / 2]; same(q0, [0, 2]); quoted('Q(0) = (0, 2)');
  let x = 0, y = 2;
  for (let n = 1; n <= NP; n++) { const g = P[n] - P[n - 1], k = n % 4; if (k === 0) x += g; else if (k === 1) y -= g; else if (k === 2) x -= g; else y += g;
    if (n <= KEEP || n % 997 === 0 || n === NP) { const q = penOf(n); if (q[0] !== x || q[1] !== y) assert.fail(`pen at ${n}`); }
    if (n <= KEEP && (C.x[n] !== x || C.y[n] !== y)) assert.fail(`kept pen at ${n}`);
    const d = A[n + 2] - P[n] / 2; if (d !== [(x + y) / 2, (x - y) / 2, -(x + y) / 2, (y - x) / 2][k]) assert.fail('first pen formula');
    if (A[n + 2] - A[n + 1] !== [x, -y, -x, y][k]) assert.fail('second pen formula');
    if (n >= 2 && Math.abs(x) % 2 !== 1) assert.fail('x is odd after step 2'); }
  checks += 4; eq(C.penX, x); eq(C.penY, y);
  // other starting values move the start of the pen to (v − u, u + v)
  for (const [u, v] of [[1, 2], [5, -3], [0, 0]]) { const a = S.seqFrom(u, v, 60, k => P[k]); let X = v - u, Y = u + v;
    for (let n = 1; n <= 58; n++) { const g = P[n] - P[n - 1], k = n % 4; if (k === 0) X += g; else if (k === 1) Y -= g; else if (k === 2) X -= g; else Y += g; if (a[n + 2] - P[n] / 2 !== [(X + Y) / 2, (X - Y) / 2, -(X + Y) / 2, (Y - X) / 2][k]) assert.fail('pen for other starts'); } checks++; }
  quoted('Q(0) = (v − u, u + v)');
})();

// ---------- the independent recount by decade, the blocks, the values
t0 = Date.now();
const R = { lag: new Array(13).fill(0), ones: [], onesLate: 0, oneHeur: 0, maxAbsY: 0, dec: [], blocks: 0, bsq: 0, bvar: 0, hist: new Array(HB).fill(0), zsq: 0, ties: [], rep: 0, primes: 0, heur: 0, primeN: [], maxDev: 0, maxDevN: 0, tieHeur: 0, tiesLate: 0, Vx: 0, Vy: 0 };
(() => {
  const digits = x => String(x).length - 1;
  const dec = j => R.dec[j] || (R.dec[j] = { steps: 0, gaps: 0, sg: 0, sg2: 0, blocks: 0, bsq: 0, bvar: 0, maxDev: 0, maxDevN: 0, minR: 9, minRN: 0, maxR: 0, maxRN: 0, ties: 0, ones: 0, lag: new Array(13).fill(0), rep: 0, primes: 0, heur: 0, endX: 0, endY: 0 });
  // how often each value occurs: a dense table
  const cap = Math.ceil(LIMIT * 0.6) + 1000, count = new Uint8Array(cap); for (let n = 1; n <= N; n++) count[A[n]]++;
  R.count = count;
  let x = 0, y = 2, bx = 0, by = 0, gs = [], lateFrom = 0, vprev = 0;
  for (let n = 1; n <= NP; n++) {
    const m = n + 2, p = P[n], g = p - P[n - 1], D = dec(digits(p)), k = n % 4;
    if (n >= 3 && gs.length === 0) { bx = x; by = y; }
    if (k === 0) x += g; else if (k === 1) y -= g; else if (k === 2) x -= g; else y += g;
    D.steps++; D.endX = x; D.endY = y; if (Math.abs(y) > R.maxAbsY) R.maxAbsY = Math.abs(y);
    const dv = Math.abs(A[m] - p / 2), r = A[m] / p;
    if (dv > D.maxDev) { D.maxDev = dv; D.maxDevN = m; } if (dv > R.maxDev) { R.maxDev = dv; R.maxDevN = m; }
    if (r < D.minR) { D.minR = r; D.minRN = m; } if (r > D.maxR) { D.maxR = r; D.maxRN = m; }
    if (count[A[m]] > 1) { D.rep++; R.rep++; }
    if (isP(A[m])) { D.primes++; R.primes++; if (R.primeN.length < 60) R.primeN.push(m); }
    if (m >= 6 && m % 4 >= 2) { D.heur += 2 / Math.log(A[m]); R.heur += 2 / Math.log(A[m]); }
    if (n >= 3) {
      D.gaps++; D.sg += g; D.sg2 += g * g;
      if (lateFrom) { if (n % 2) { R.Vy += vprev; R.tieHeur += 2 / Math.sqrt(2 * Math.PI * R.Vy); } else { R.Vx += vprev; R.oneHeur += 4 / Math.sqrt(2 * Math.PI * R.Vx); } }
      gs.push(g);
      if (gs.length === 2000) {
        const mean = gs.reduce((s, v) => s + v, 0) / 2000, v = gs.reduce((s, w) => s + (w - mean) ** 2, 0) / 2000, dx = x - bx, dy = y - by;
        R.blocks++; R.bsq += dx * dx + dy * dy; R.bvar += v; D.blocks++; D.bsq += dx * dx + dy * dy; D.bvar += v;
        for (let j = 1; j <= 12; j++) { let c = 0; for (let i = j; i < 2000; i++) c += (gs[i] - mean) * (gs[i - j] - mean); R.lag[j] += c; D.lag[j] += c; }
        for (const d of [dx, dy]) { const z = d / Math.sqrt(1000 * v); R.zsq += z * z; R.hist[Math.max(0, Math.min(HB - 1, Math.floor((z + 4) * 4)))]++; }
        if (!lateFrom) { lateFrom = n + 2; R.Vx = R.Vy = 1000 * v; } vprev = v; gs = [];
      }
    }
    // neighbours that differ by 1: at m − 1
    if (Math.abs(A[m] - A[m - 1]) === 1) { R.ones.push(m - 1); D.ones++; if (lateFrom && m - 1 >= lateFrom) R.onesLate++; }
    // a(m−1) = a(m): a tie at m − 1
    if (A[m] === A[m - 1]) { R.ties.push(m - 1); dec(digits(p)).ties++; if (lateFrom && lateFrom !== n + 2) R.tiesLate++; else if (lateFrom === n + 2 && false) R.tiesLate++; }
  }
  R.ties.unshift(1); R.dec[0].ties++; R.dec[0].rep += 2; R.rep += 2; R.lateFrom = lateFrom;      // a(1) = a(2) = 1, before the first step
  // values: settled up to the smallest of the last four terms
  const floor = Math.min(A[N], A[N - 1], A[N - 2], A[N - 3]); R.floor = floor; R.mult = [0, 0, 0, 0, 0];
  for (let v = 1; v <= floor; v++) R.mult[count[v]]++;
})();
console.log(`independent recount in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
eq(BLOCK, 2000); eq(HB, 32);
R.dec.forEach((D, j) => { const E = C.decades[j];
  for (const k of ['steps', 'gaps', 'sg', 'sg2', 'blocks', 'bsq', 'maxDev', 'maxDevN', 'minR', 'minRN', 'maxR', 'maxRN', 'ties', 'ones', 'rep', 'primes', 'endX', 'endY']) eq(E[k], D[k], `decade ${j}: ${k}`);
  ok(Math.abs(E.heur - D.heur) < 1e-6 && Math.abs(E.bvar - D.bvar) < 1e-6 * (1 + D.bvar), `decade ${j}: heur, bvar`);
  for (let k = 1; k <= 12; k++) ok(Math.abs(E.lag[k] - D.lag[k]) <= 1e-7 * (1 + D.bvar * 2000), `decade ${j}: lag ${k}`); });
eq(LAGS, 12); for (let k = 1; k <= 12; k++) ok(Math.abs(C.lag[k] - R.lag[k]) <= 1e-7 * R.bvar * 2000, `lag ${k}`);
eq(C.ones, R.ones.length); same(C.oneList, R.ones.slice(0, 60)); eq(C.onesLate, R.onesLate); ok(Math.abs(C.oneHeur - R.oneHeur) < 1e-6 * R.oneHeur, 'heuristic for x = ±1'); eq(C.maxAbsY, R.maxAbsY);
eq(C.decades.filter(Boolean).length, R.dec.length);
eq(C.blocks, R.blocks); eq(C.bsq, R.bsq); ok(Math.abs(C.bvar - R.bvar) < 1e-6 * R.bvar); same(C.hist, R.hist); ok(Math.abs(C.zsq - R.zsq) < 1e-6 * R.zsq);
eq(C.maxDev, R.maxDev); eq(C.maxDevN, R.maxDevN);
eq(C.ties, R.ties.length); same(C.tieList, R.ties.slice(0, 400)); eq(C.lateFrom, R.lateFrom); eq(C.tiesLate, R.ties.filter(m => m + 1 > R.lateFrom).length);
ok(Math.abs(C.tieHeur - R.tieHeur) < 1e-6 * R.tieHeur && Math.abs(C.Vy - R.Vy) < 1e-6 * R.Vy && Math.abs(C.Vx - R.Vx) < 1e-6 * R.Vx, 'tie heuristic');
eq(C.repTerms, R.rep); eq(C.floor, R.floor); same(Array.from(C.mult).slice(0, 5), R.mult); eq(R.mult[3], 1); eq(R.mult[4], 0);
eq(C.primeTerms, R.primes); same(C.primeList, R.primeN); ok(Math.abs(C.primeHeur - R.heur) < 1e-6);
console.log(`values up to ${big(R.floor)}: once ${big(R.mult[1])}, twice ${big(R.mult[2])}, never ${big(R.mult[0])}; repeated terms ${big(R.rep)} of ${big(N)}; ties ${R.ties.length}; prime terms ${big(R.primes)} (expected ${(R.heur + 1).toFixed(0)})`);

// ---------- 03: the walk against independent gaps, the gap model
(() => { const ratio = R.bsq / (R.blocks * 2000) / (R.bvar / R.blocks); console.log('walk variance / gap variance:', ratio.toFixed(4), ' mean square of the block displacements:', (R.zsq / (2 * R.blocks)).toFixed(4));
  ok(ratio > 0.9 && ratio < 1.15, 'the walk has nearly the variance of independent gaps');
  // the model, written again: weights S(h)·exp(−h/t) with the mean fitted
  const modelVar = lam => { const sing = h => { let s = 1; for (let q = 3; q <= h; q += 2) { let prime = true; for (let r = 3; r * r <= q; r += 2) if (q % r === 0) prime = false; if (prime && h % q === 0) s *= (q - 1) / (q - 2); } return s; };
    const Sg = []; for (let h = 2; h <= 1400; h += 2) Sg.push(sing(h));
    const f = t => { let z = 0, mean = 0, sq = 0; Sg.forEach((s, i) => { const h = 2 * i + 2, w = s * Math.exp(-h / t); z += w; mean += h * w; sq += h * h * w; }); return [mean / z, sq / z - (mean / z) ** 2]; };
    let lo = 0.5, hi = 200; for (let i = 0; i < 50; i++) { const t = (lo + hi) / 2; if (f(t)[0] < lam) lo = t; else hi = t; } return f((lo + hi) / 2)[1]; };
  R.dec.forEach((D, j) => { if (D.gaps < 1000) return; const lam = D.sg / D.gaps, v = D.sg2 / D.gaps - lam * lam, mine = modelVar(lam), page = S.gapVar(S.gapWeights(lam));
    ok(Math.abs(mine / page - 1) < 1e-6, `model variance, decade ${j}`); ok(page > v && page < 1.3 * v, `the model overestimates the variance a little, decade ${j}: ${page} against ${v}`); });
  // the largest deviation is of the size the walk predicts
  const sd = Math.sqrt((R.Vx + R.Vy) / 4); ok(R.maxDev < 4 * sd && R.maxDev > 0.5 * sd, `largest deviation ${R.maxDev} against s.d. ${sd}`); R.sd = sd;
  // the exact identity: over whole blocks, (Δx² + Δy²) / Σ d² = 1 + 2·Σ (−1)^k ρ(2k), all lags; on the first 120 blocks
  { let num = 0, den = 0, alt = 0, xx = 0, yy = 2; const g = new Float64Array(2000);
    for (let b = 0; b < Math.min(120, R.blocks); b++) { const s0 = 3 + 2000 * b; let mean = 0, dx = 0, dy = 0;
      for (let i = 0; i < 2000; i++) { const n = s0 + i, gg = P[n] - P[n - 1], k = n % 4; g[i] = gg; mean += gg; if (k === 0) dx += gg; else if (k === 1) dy -= gg; else if (k === 2) dx -= gg; else dy += gg; }
      mean /= 2000; for (let i = 0; i < 2000; i++) { g[i] -= mean; den += g[i] * g[i]; } num += dx * dx + dy * dy;
      for (let k = 1; k < 1000; k++) { let c = 0; for (let i = 0; i + 2 * k < 2000; i++) c += g[i] * g[i + 2 * k]; alt += (k % 2 ? -2 : 2) * c; } }
    ok(Math.abs(num / den - (1 + alt / den)) < 1e-9, `the variance ratio is the alternating sum of the even lags: ${num / den} against ${1 + alt / den}`); }
  // the counted correlations: all negative, the nearest the strongest; the lags up to 12 account for the ratio within its sampling error
  { const rho = j => R.lag[j] / (R.bvar * 2000); let part = 1; for (let k = 1; k <= 6; k++) part += (k % 2 ? -2 : 2) * rho(2 * k); R.part = part;
    for (let j = 1; j <= 12; j++) ok(rho(j) < 0 && rho(j) > -0.08, `rho(${j}) = ${rho(j)}`); ok(rho(1) < rho(2) && rho(2) < rho(4), 'the correlations weaken with the distance');
    ok(Math.abs(part - ratio) < 3 / Math.sqrt(R.blocks), `lags up to 12 give ${part}, counted ${ratio}`); console.log('rho(1..4):', [1, 2, 3, 4].map(j => rho(j).toFixed(4)).join(' '), ' 1 + 2·Σ(−1)^k rho(2k), k ≤ 6:', part.toFixed(4)); }
  // the centre of the pen: a(n+2) = prime(n)/2 + (prime(n) − prime(n−2))/4 + (the four expressions in the centre), and how the centre moves
  { let x = 0, y = 2, c = 0, d = 0, pc = 0, pd = 0, bad = 0, badMove = 0;      // c: the middle of the last horizontal move, d: of the last vertical move
    for (let n = 1; n <= NP; n++) { const g = P[n] - P[n - 1], k = n % 4;
      if (k === 0) { c = x + g / 2; x += g; } else if (k === 2) { c = x - g / 2; x -= g; } else if (k === 1) { d = y - g / 2; y -= g; } else { d = y + g / 2; y += g; }
      if (n < 2) continue;
      if (A[n + 2] !== P[n] / 2 + (P[n] - P[n - 2]) / 4 + (k === 0 ? (c + d) / 2 : k === 1 ? (c - d) / 2 : k === 2 ? -(c + d) / 2 : (d - c) / 2)) bad++;
      if (n >= 3) { const h = (g - (P[n - 2] - P[n - 3])) / 2; if (c - pc !== (k === 0 ? h : k === 2 ? -h : 0) || d - pd !== (k === 3 ? h : k === 1 ? -h : 0)) badMove++; }
      pc = c; pd = d; }
    eq(bad, 0, 'the centre formula'); eq(badMove, 0, 'the centre moves by half the difference of two gaps two apart'); eq(C.fail.centre, 0); }
  // the centre: d(n) + d(n+2) = (prime(n) − prime(n−2))/2
  for (let n = 3; n <= 5000; n++) if ((A[n] - P[n - 2] / 2) + (A[n + 2] - P[n] / 2) !== (P[n] - P[n - 2]) / 2) assert.fail('centre'); checks++;
})();

// ---------- 04: starting values
(() => { const prime = k => P[k];
  for (let u = -30; u <= 30; u++) for (let v = -30; v <= 30; v++) { const c = S.nonPositive(u, v, 400, prime), a = [0, u, v]; let cnt = 0, last = 0;
    for (let n = 3; n <= 600; n++) a.push(P[n - 2] - a[n - 2]); for (let n = 1; n <= 600; n++) if (a[n] <= 0) { cnt++; last = n; }
    if (c.count !== cnt || c.last !== last || (cnt === 0) !== (u === 1 && (v === 1 || v === 2))) assert.fail(`start ${u}, ${v}`);
    if (u % 7 === 0 && v % 7 === 0) for (let n = 1; n <= 400; n++) { const d = a[n] - A[n], want = n % 4 === 1 ? u - 1 : n % 4 === 3 ? 1 - u : n % 4 === 2 ? v - 1 : 1 - v; if (d !== want) assert.fail('shift by the start'); if (S.sigma(n) * (n % 2 ? u - 1 : v - 1) !== d) assert.fail('sigma'); } }
  checks += 2;
  // the ratio a(n)/prime(n−2)
  let mn = [9, 0], mx = [0, 0]; for (let n = 3; n <= N; n++) { const r = A[n] / P[n - 2]; if (r < mn[0]) mn = [r, n]; if (r > mx[0]) mx = [r, n]; }
  // the limit 1/2: a sequence that grows like n·ln n and whose x grows in proportion (gaps 1.5·ln n, ln n, 0.5·ln n, ln n for n ≡ 0, 1, 2, 3)
  { let q = 0, x = 0; const at = {}; for (let n = 2; n <= 4e6; n++) { const g = Math.log(n) * [1.5, 1, 0.5, 1][n % 4]; q += g; if (n % 4 === 0) x += g; else if (n % 4 === 2) x -= g; if (n === 4e5 || n === 4e6) at[n] = [q / (n * Math.log(n)), x / q]; }
    ok(Math.abs(at[4e6][1] - 0.25) < 0.01 && Math.abs(at[4e5][1] - 0.25) < 0.01 && at[4e6][0] > 0.9 && at[4e6][0] < 1, `the counterexample: ${JSON.stringify(at)}`); }
  // and for the primes below the bound, x and y are small against the prime
  ok(Math.abs(C.penX) / P[NP] < 0.01 && Math.abs(C.penY) / P[NP] < 0.01, 'the pen is small against the prime');
  // other step lengths: positive exactly when 0 < a(j) < prime(j); 2k increasing threads
  { const counts = [];
    for (let k = 1; k <= 4; k++) { let positive = 0, wrong = 0; const st = new Array(k).fill(0);
      const run = j => { if (j === k) { const a = [0, ...st]; for (let n = k + 1; n <= 400; n++) a.push(P[n - k] - a[n - k]); const all = a.slice(1).every(v => v > 0); if (all) positive++; if (all !== st.every((v, i) => v > 0 && v < P[i + 1])) wrong++;
          for (let n = 2 * k + 1; n <= 400; n++) if (a[n] - a[n - 2 * k] !== P[n - k] - P[n - 2 * k]) wrong++; return; }
        for (let v = -2; v <= P[j + 1] + 2; v++) { st[j] = v; run(j + 1); } };
      run(0); eq(wrong, 0, `step length ${k}`); counts.push(positive); }
    same(counts, [1, 2, 8, 48]); quoted('1, 2, 8, 48 for k = 1, 2, 3, 4'); const one = [0, 1]; for (let n = 2; n <= 8; n++) one.push(P[n - 1] - one[n - 1]); same(one.slice(1), [1, 1, 2, 3, 4, 7, 6, 11]); quoted('1, 1, 2, 3, 4, 7, 6, 11, …'); }
  eq(mn[1], 72); eq(mx[1], 5); eq(A[72], 148); eq(P[70], 349); eq(mx[0], 0.8); console.log('smallest ratio', mn[0].toFixed(4), 'at n = 72; largest 0.8 at n = 5');
})();

// ---------- 05: values at most twice, neighbours, no repeated pair
(() => { let bad = 0; for (let v = 2; v <= R.floor; v++) if (R.count[v] > 2) bad++; eq(bad, 0, 'no value other than 1 occurs three times'); eq(R.count[1], 3);
  ok(R.ties.every(m => m <= 2 || m % 2 === 0), 'a(n) = a(n+1) only for even n'); same(R.ties.slice(0, 5), [1, 2, 12, 16, 20]); same([A[12], A[16], A[20]], [18, 24, 32]);
  quoted('are at n = 12, 16 and 20'); quoted('(12, 16, 20, 4292, 4394, …)'); same(R.ties.slice(2, 7), [12, 16, 20, 4292, 4394]);
  // neighbours that differ by 1: only for odd n, exactly when x = ±1; y is always even
  { let x = 0, y = 2, bad = 0; const X = new Int32Array(NP + 1), early = [];
    for (let n = 1; n <= NP; n++) { const g = P[n] - P[n - 1], k = n % 4; if (k === 0) x += g; else if (k === 1) y -= g; else if (k === 2) x -= g; else y += g; X[n] = x; if (y % 2) bad++; if (n <= 20 && Math.abs(y) > 6) bad++; if (n === 1 && y !== 0) bad++; }
    for (let m = 3; m < N; m += 2) if ((Math.abs(A[m + 1] - A[m]) === 1) !== (Math.abs(X[m - 1]) === 1)) bad++;
    eq(bad, 0, 'differences of 1 and the pen'); ok(R.ones.every(m => m % 2 === 1 && m >= 3), 'a difference of 1 only for odd n');
    same(R.ones.slice(0, 6), [3, 5, 7, 9, 13, 15]); same([3, 5, 7, 9, 13, 15].map(m => `${A[m]}, ${A[m + 1]}`), ['1, 2', '4, 5', '7, 8', '10, 11', '18, 19', '23, 24']); quoted('1, 2 and 4, 5 and 7, 8 and 10, 11 and 18, 19 and 23, 24');
    ok(C.onesLate > C.oneHeur / 5 && C.onesLate < C.oneHeur * 5 && Math.abs(C.oneHeur / C.tieHeur - 2) < 0.01, 'returns of x to ±1: twice the expected returns of y to 0');
    console.log(`|a(n+1) − a(n)| = 1: ${R.ones.length} (late ${R.onesLate}, expected ${R.oneHeur.toFixed(0)}); ties late ${C.tiesLate}, expected ${R.tieHeur.toFixed(0)}`); }
  // two terms two apart are both prime only at n = 6
  { const both = []; for (let n = 3; n <= N; n++) if (isP(A[n]) && isP(A[n - 2])) both.push(n); same(both, [6]); let twos = 0; for (let n = 1; n <= N; n++) if (A[n] === 2) twos++; eq(twos, 1); }
  // positions of the repeated values: the two threads of one parity; and no pair of consecutive terms repeats, except 1, 1
  const where = new Map(); for (let n = 1; n <= N; n++) if (R.count[A[n]] > 1) { const l = where.get(A[n]); l ? l.push(n) : where.set(A[n], [n]); }
  let pairRep = [], maxDist = 0, wrongThreads = 0;
  for (const [v, l] of where) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const q = l[i], m = l[j]; if (m - q > maxDist) maxDist = m - q; if (v > 1 && !((q % 4) + (m % 4) === 1 || (q % 4) + (m % 4) === 5)) wrongThreads++; if (m < N && A[q + 1] === A[m + 1]) pairRep.push([q, m]); }
  same(pairRep, [[1, 2]]); same(C.pairRepeats, [[1, 2]]); eq(wrongThreads, 0); eq(C.maxRepDist, maxDist);
  ok(Math.abs(maxDist / (2 * R.maxAbsY / Math.log(P[NP])) - 1) < 0.15, `largest distance ${maxDist} against 2·max|y|/ln p = ${2 * R.maxAbsY / Math.log(P[NP])}`);
  // the lists quoted in the page's OEIS paragraph
  const seen = new Set(Array.from(A.slice(1, 2000))), occ = [], miss = []; for (let v = 1; v <= 20; v++) (seen.has(v) ? occ : miss).push(v);
  same(occ, [1, 2, 4, 5, 7, 8, 10, 11, 13, 18, 19]); same(miss, [3, 6, 9, 12, 14, 15, 16, 17, 20]); quoted('(1, 2, 4, 5, 7, 8, 10, 11, 13, 18, 19, …)'); quoted('(3, 6, 9, 12, 14, 15, 16, 17, 20, …)');
  same(R.primeN.slice(0, 8), [4, 6, 7, 10, 11, 14, 15, 18]); quoted('(4, 6, 7, 10, 11, 14, 15, 18, …)');
  { let o = 0, e = 0; const so = [], se = []; for (let n = 1; n <= 10; n++) { if (n % 2) { o = P[n] - o; so.push(o); } else { e = P[n] - e; se.push(e); } } same(so, [2, 3, 8, 9, 14]); same(se, [3, 4, 9, 10, 19]); quoted('(2, 3, 8, 9, 14, … and 3, 4, 9, 10, 19, …)'); }
  // the share of repeated terms is close to 1 / (mean gap) in the last full decades
  R.dec.forEach((D, j) => { if (D.steps < 50000) return; const lam = D.sg / D.gaps; ok(Math.abs(D.rep / D.steps * lam - 1) < 0.03, `repeats against 1/mean gap, decade ${j}`); });
  // primes among the terms against the heuristic, and the tie heuristic within an order of magnitude
  ok(Math.abs(R.primes / (R.heur + 1) - 1) < 0.01, 'primes among the terms'); ok(C.tiesLate > C.tieHeur / 5 && C.tiesLate < C.tieHeur * 5, 'returns of the walk');
})();

// ---------- 06: error detection and correction, on random corruptions
(() => { let seed = 20261209; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1)), nz = () => (rnd() < 0.5 ? -1 : 1) * ri(1, 40);
  const prime = k => P[k], base = n => A[n], pIndex = new Map(); for (let k = 1; k <= 30000; k++) pIndex.set(P[k], k); const primeIndex = v => pIndex.get(v) || 0;
  const win = (n0, L, u = 1, v = 1) => Array.from({ length: L }, (_, i) => A[n0 + i] + S.sigma(n0 + i) * ((n0 + i) % 2 ? u - 1 : v - 1));
  const posOf = (n0, L) => Array.from({ length: L }, (_, i) => n0 + i);
  const failing = t => t.map((v, i) => v ? i : -1).filter(i => i >= 0);
  same([1, 2, 3, 4, 5, 6, 7, 8].map(S.sigma), [1, 1, -1, -1, 1, 1, -1, -1]);
  let trials = 0, blindLater = 0;
  for (let k = 0; k < 4000; k++) {
    const n0 = ri(1, 9000), L = ri(16, 40), pos = posOf(n0, L), u = k % 3 ? 1 : ri(-50, 50), v = k % 3 ? 1 : ri(-50, 50), w = win(n0, L, u, v);
    // a codeword passes every check, and the decoder reads the starting values
    ok(S.ecChecks(w, pos, prime).every((t, i) => i < 2 ? t === null : t === 0)); { const d = S.ecDecode(w, pos, base); if (d.fixes.length || d.strands[1].start !== u || d.strands[0].start !== v || d.mismatch) assert.fail('codeword'); }
    // one wrong term: exactly the checks at i and i + 2 fail, both by e; decoded back
    { const r = w.slice(), i = ri(0, L - 1), e = nz(); r[i] += e; const t = S.ecChecks(r, pos, prime); same(failing(t), [i, i + 2].filter(j => j >= 2 && j < L)); for (const j of failing(t)) if (t[j] !== e) assert.fail('residual'); same(S.ecDecode(r, pos, base).word, w);
      const sl = S.ecSlip(r, n0, base); if (sl.slip && !(i >= L - 1)) assert.fail(`one wrong term read as a slip (i = ${i}, L = ${L})`); }
    // two wrong terms in one strand: four checks when far apart; e, e + f, f when neighbours
    { const r = w.slice(), i = ri(2, L - 7), e = nz(), f = nz(); r[i] += e; r[i + 2] += f; const t = S.ecChecks(r, pos, prime); same([t[i], t[i + 2], t[i + 4]], [e, e + f, f]); eq(failing(t).length, e + f ? 3 : 2); same(S.ecDecode(r, pos, base).word, w);
      const r2 = w.slice(), gap = 2 * ri(2, Math.floor((L - 3 - i) / 2)); r2[i] += e; r2[i + gap] += f; same(failing(S.ecChecks(r2, pos, prime)), [i, i + 2, i + gap, i + gap + 2].filter(j => j < L)); }
    // fewer than half of each strand wrong, anywhere: corrected
    { const r = w.slice(), idx = [[], []]; pos.forEach((n, i) => idx[n % 2].push(i));
      for (const l of idx) { const tErr = ri(0, Math.ceil(l.length / 2) - 1), pool = l.slice(); for (let q = 0; q < tErr; q++) { const j = pool.splice(ri(0, pool.length - 1), 1)[0]; r[j] += nz(); } }
      const d = S.ecDecode(r, pos, base); same(d.word, w); ok(d.strands[0].majority && d.strands[1].majority); }
    // a burst of L' consecutive wrong terms with ceil(L'/2) below half of the shorter strand
    { const r = w.slice(), Mmin = Math.floor(L / 2), Lb = 2 * (Math.ceil(Mmin / 2) - 1), s = ri(0, L - Lb); for (let i = s; i < s + Lb; i++) r[i] += nz(); same(S.ecDecode(r, pos, base).word, w); }
    // a whole strand shifted by ±c: no check fails, and the decoder reads another starting value
    { const r = w.slice(), c = nz(), par = k % 2; pos.forEach((n, i) => { if (n % 2 === par) r[i] += c * S.sigma(n); }); ok(S.ecChecks(r, pos, prime).every(t => !t)); const d = S.ecDecode(r, pos, base); eq(d.strands[par].start, (par ? u : v) + c); eq(d.fixes.length, 0);
      // any other change of one strand that is not ±c throughout is seen by some check
      const r3 = w.slice(), j = pos.findIndex(n => n % 2 === par); pos.forEach((n, i) => { if (n % 2 === par && i !== j) r3[i] += c * S.sigma(n); }); ok(S.ecChecks(r3, pos, prime).some(t => t)); }
    // erasures: any set that leaves one term in each strand
    { const r = w.slice(), keepO = pos.findIndex(n => n % 2 === 1) + 2 * ri(0, 5), keepE = pos.findIndex(n => n % 2 === 0) + 2 * ri(0, 5); for (let i = 0; i < L; i++) if (i !== keepO && i !== keepE && rnd() < 0.8) r[i] = null; same(S.ecDecode(r, pos, base).word, w);
      const r4 = w.slice(); pos.forEach((n, i) => { if (n % 2) r4[i] = null; }); const d = S.ecDecode(r4, pos, base); eq(d.strands[1], null); ok(d.word.every((x, i) => pos[i] % 2 ? x === null : x === w[i])); }
    // a dropped term: found, up to equal neighbours
    { const j = ri(0, L - 3), r = w.slice(); r.splice(j, 1); const sl = S.ecSlip(r, n0, base), equal = []; for (let q = 0; q < L; q++) { const r5 = w.slice(); r5.splice(q, 1); if (r5.every((x, i) => x === r[i])) equal.push(q); }
      ok(sl.slip, `a dropped term is seen (n0 = ${n0}, L = ${L}, j = ${j})`); same(sl.at, equal, `the place of the drop (n0 = ${n0}, L = ${L}, j = ${j})`); eq(sl.decoded.mismatch, 0); if (u === 1 && v === 1 && sl.decoded.strands[0].offset + sl.decoded.strands[1].offset !== 0) assert.fail('slip offsets');
      // every later check fails by the prime gap
      const t = S.ecChecks(r, posOf(n0, L - 1), prime); for (let i = j + 2; i < L - 1; i++) if (t[i] !== P[n0 + i - 1] - P[n0 + i - 2]) assert.fail('checks after a drop'); checks++; }
    // the decoder that is not told the position
    if (k % 8 === 0) { const b0 = S.ecBlind(w, primeIndex, base, 20000); if (b0.n0 !== n0 || b0.cost !== 0 || b0.res.slip) assert.fail('blind: a codeword');
      if (u === 1 && v === 1) {
        const r = w.slice(), i = ri(0, L - 1); r[i] += nz(); const b1 = S.ecBlind(r, primeIndex, base, 20000); if (b1.n0 !== n0 || b1.cost !== 1 || b1.res.slip) assert.fail(`blind: one wrong term (n0 = ${n0}, L = ${L}, i = ${i})`); same(b1.res.decoded.word, w);
        const j = ri(2, L - 3), r2 = w.slice(); r2.splice(j, 1); const b2 = S.ecBlind(r2, primeIndex, base, 20000), told = S.ecSlip(r2, n0, base);
        if (b2.n0 !== n0 || !b2.res.slip || b2.cost !== 1) assert.fail(`blind: a dropped term (n0 = ${n0}, L = ${L}, j = ${j}): ${JSON.stringify([b2.n0, b2.cost, b2.res.at])}`); same(b2.res.at, told.at);
        const r3 = w.slice(1), b3 = S.ecBlind(r3, primeIndex, base, 20000); if (b3.n0 !== n0 + 1 || b3.cost !== 0) assert.fail('blind: the first term dropped is a window one place later');
        const r4 = w.slice(); r4.splice(1, 1); const b4 = S.ecBlind(r4, primeIndex, base, 20000); if (b4.cost !== (w[0] === w[1] ? 0 : 1) || (b4.n0 !== n0 && b4.n0 !== n0 + 1)) assert.fail(`blind: the second term dropped (n0 = ${n0}): ${JSON.stringify([b4.n0, b4.cost])}`); if (b4.n0 === n0 + 1) blindLater++; }
      checks += 4; }
    // position: three terms give prime(n), for any starting values
    { eq(primeIndex(w[0] + w[2]), n0); const loc = S.ecLocate(w, primeIndex); eq(loc.n0, n0); eq(loc.votes, L - 2); const r = w.slice(); r[ri(0, L - 1)] += nz(); const l2 = S.ecLocate(r, primeIndex); eq(l2.n0, n0); ok(l2.votes >= L - 4); }
    trials++;
  }
  // more than half of a strand changed the same way fools the vote (the page's example)
  { const w = win(1, 24), r = w.slice(); for (let i = 0; i < 14; i += 2) r[i] += 3 * S.sigma(1 + i); const d = S.ecDecode(r, posOf(1, 24), base); eq(d.strands[1].start, 4); ok(d.word.some((x, i) => x !== w[i])); eq(failing(S.ecChecks(r, posOf(1, 24), k => P[k])).length, 1); }
  // a(12) = a(13) = 18: dropping either gives the same word
  { const w = win(1, 24), r = w.slice(); r.splice(12, 1); same(S.ecSlip(r, 1, base).at, [11, 12]); }
  ok(S.ecBlind([4, 6, 8, 10], primeIndex, base, 20000) === null, 'no sum is a prime: no position');
  console.log(`error correction: ${big(trials)} random windows, each with nine kinds of corruption; without the position, a dropped second term was read as a later window with a wrong first term ${blindLater} times`);
})();

// ---------- 07: synchronisation
(() => { // two consecutive terms name n for n ≥ 3 (all terms), by a hash of the pairs among repeated values: done above (pairRep). One term: the values that occur once.
  eq(N - R.rep, N - C.repTerms);
  let one = 0; for (let n = 1; n <= N; n++) if (R.count[A[n]] === 1) one++; eq(one, N - R.rep);
  // the first 3468 positions, as in the mosaic
  let two = 0; for (let n = 1; n <= 3468; n++) if (R.count[A[n]] > 1) two++; R.two3468 = two;
})();

// ---------- ?limit=
(() => { const opts = ['1e7', '1e8', '2e8', '1e9'], pick = q => S.pickLimit(q, opts);
  same(['1e6', '1000000', '1e7', '10000000', '10,000,000', '10^7', '1e8', '100000000', '2e8', '200000000', '2·10^8', '3e8', '1e9', '1000000000', '1e12', '5e7'].map(pick), ['1e7', '1e7', '1e7', '1e7', '1e7', '1e7', '1e8', '1e8', '2e8', '2e8', '2e8', '2e8', '1e9', '1e9', '1e9', '1e8']);
  same([null, '', 'abc', '-5', '0', 'NaN'].map(pick), [null, null, null, null, null, null]); eq(S.parseBound('1e6'), 1000000); eq(S.parseBound('10^6'), 1000000);
})();

// ---------- static text: what the entries say (fetched December 2026)
quoted('There are no comments and no formulas. The cross-references are A000040 (the primes) and A275017.');
quoted('There is a b-file with the terms for n = 1 to 1000, by Harvey P. Dale');
quoted('is the same recurrence with a(2) = 2');
quoted('“Adding a(n) + a(n−2) yields a prime. I don’t know if there are any good use cases for that, perhaps error correction.”');
quoted('a(n) = prime(n−2) − a(n−2)   for n > 2,      a(1) = 1,  a(2) = 1');
quoted('So as a code it has rate 2/N and nothing to recommend it.');
ok(html.includes('href="../oeis-a340867/"'), 'links to the sibling page');
const desc = html.match(/<meta name="description" content="([^"]*)">/)[1]; ok(desc.length <= 160, `description has ${desc.length} characters`);
ok(!/[0-9a-z)] - [0-9a-z(]/.test(text.replace(/—/g, '')), 'a real minus sign in the text');

// ---------- the page itself, against a stub DOM
(() => {
  const scripts = [...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const g2d = new Proxy({}, { get: (t, k) => k === 'measureText' ? () => ({ width: 80 }) : typeof k === 'string' && ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'globalAlpha', 'lineJoin'].includes(k) ? '' : () => {}, set: () => true });
  const sizes = { v1: [560, 560], v2: [560, 560], v3: [560, 560], v4: [560, 560], startMap: [420, 420], ratio: [420, 420], syncm: [1020, 340], strip: [1120, 236], lock3: [1152, 264] };
  const values = { limit: String(LIMIT.toExponential()).replace('+', ''), vN: '3000', vC: '4', ecStart: '1', ecPreset: 'one' }, els = {};
  const el = id => els[id] || (els[id] = { id, value: values[id] || '', options: [{ value: values[id] }], textContent: '', innerHTML: '', style: {}, addEventListener() {},
    getBoundingClientRect: () => ({ width: (sizes[id] || [900, 400])[0], height: (sizes[id] || [900, 400])[1], left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] },
    window: { devicePixelRatio: 2, addEventListener() {} }, location: { search: '?sync' } };
  vm.createContext(ctx);
  t0 = Date.now();
  vm.runInContext(scripts.join('\n') + ';globalThis.PAGE={HOVER,EC,dev,get C(){return C},drawViews,ecApply,drawStrip,drawLock};', ctx);
  const PAGE = ctx.PAGE; eq(PAGE.C.n, C.n, 'the page sieved to the same bound');
  console.log(`page rendered against the stub DOM in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const txt = id => strip(els[id].innerHTML || els[id].textContent).replace(/\s+/g, ' ').trim();
  const rows = id => els[id].innerHTML.split('</tr>').filter(r => r.includes('<td')).map(r => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => strip(m[1]).trim()));
  for (const id in els) ok(!/NaN|undefined|Infinity/.test(els[id].innerHTML) && (id === 'ecLine' || !/class="bad"/.test(els[id].innerHTML)), `no failure reported in #${id}: ${els[id].innerHTML.slice(0, 200)}`);
  // generated text against the independent recount
  ok(txt('listedLine').includes('64 of 64 agree') && txt('listedLine').includes('agree in 63 places') && txt('listedLine').includes('at 63 of 63 places') && txt('listedLine').includes('agree in 67 places'), txt('listedLine'));
  ok(txt('ruleLine').includes('holds every time') && txt('ruleLine').includes('every term is positive') && txt('penLine').includes('the first formula holds every time and the second holds every time'), txt('ruleLine'));
  const ratio = R.bsq / (R.blocks * 2000) / (R.bvar / R.blocks);
  ok(txt('shortDev').includes(`is ${big(R.maxDev)}, at n = ${big(R.maxDevN)}`) && txt('shortDev').includes(`${ratio.toFixed(3)} times`) && txt('shortDev').includes(`account for that (${R.part.toFixed(3)})`), txt('shortDev'));
  const distinct = R.mult[1] + R.mult[2] + R.mult[3];
  ok(txt('shortVals').includes(`${big(R.rep)} (${pct(R.rep / N, 1)}) have a value that occurs twice, ${big(R.ties.length)} equal their successor, ${big(R.ones.length)} differ from it by 1, and ${big(R.primes)} are prime`) && txt('shortVals').includes(`from 1 to ${big(R.floor)}, ${pct(distinct / R.floor, 1)} occur`), txt('shortVals'));
  ok(txt('shortSync').includes(`${pct(1 - R.rep / N, 1)} of the ${big(N)} positions`), txt('shortSync'));
  // 02: the lock, modulo 4, the smallest step
  { const K = R0.lock, T = K.T, line = txt('lockLine');
    for (const want of [`Counted for 5 ≤ n ≤ ${big(N)}.`, `to 1 ${big(T['01'])} times and to 2 ${big(T['02'])} times`, `From 1 they stayed ${big(T['11'])} times and went to 0 ${big(T['10'])} times`, `From 2 they stayed ${big(T['22'])} times and went to 0 ${big(T['20'])} times`, 'The three forbidden steps never occurred',
      `${pct(K.res[0] / N)} are multiples of 3, ${pct(K.res[1] / N)} have residue 1 and ${pct(K.res[2] / N)} have residue 2`, `holds ${(K.runSum / K.runs).toFixed(3)} terms on average (${big(K.runs)} stretches), and ${pct(K.runOne / K.runs, 1)} of the stretches hold a single term`, `has ${K.runMax} terms and ends at the multiple of 3 at n = ${big(K.runMaxN)}`]) ok(line.includes(want), `lockLine says "${want}": ${line}`);
    ok(txt('mod4Line').includes(`agree modulo 4 in ${big(K.keep)} of ${big(K.keep + K.flip)} cases, ${pct(K.keep / (K.keep + K.flip))}, and modulo 3 in ${pct(K.agree3 / K.pairs3)}`), txt('mod4Line'));
    ok(txt('stepLine').includes(`the step is 6 for ${big(K.step6)} values of n.`) && txt('stepLine').includes(`2·2.8582·∫ dt/ln³t from 5 to the bound, is ${big(Math.round(S.tripletHL(P[NP])))}`), txt('stepLine'));
    ok(txt('centreLine').includes(`from n = 2 to ${big(NP)}: the formula holds every time`), txt('centreLine')); }
  // 03: the correlations of the gaps
  { const rho = j => R.lag[j] / (R.bvar * 2000), r4 = x => (x < 0 ? '−' : '') + Math.abs(x).toFixed(4), line = txt('gcovLine');
    for (const want of [`ρ(1) = ${r4(rho(1))}, ρ(2) = ${r4(rho(2))}, ρ(3) = ${r4(rho(3))}, ρ(4) = ${r4(rho(4))}, and all 12 are negative`, `+ 2·ρ(12) = ${R.part.toFixed(3)}; the counted ratio is ${ratio.toFixed(3)}`, `1/√${big(R.blocks)} = ${(1 / Math.sqrt(R.blocks)).toFixed(3)}`]) ok(line.includes(want), `gcovLine says "${want}": ${line}`);
    const big2 = R.dec.map((D, j) => ({ D, j })).filter(o => o.D.blocks >= 100).slice(-3); ok(big2.length >= 1); for (const o of big2) ok(line.includes(`${r4(o.D.lag[2] / (o.D.bvar * 2000))} from 10`), `gcovLine gives rho(2) of decade ${o.j}: ${line}`);
    ok(txt('devLine').includes(`the largest value seen is ${big(R.maxDev)}, ${(R.maxDev / R.sd).toFixed(2)} times that`) && txt('devLine').includes('what that number measures is worked out below'), txt('devLine'));
    ok(/▮ j = 2, 6, 10/.test(els.gcovLegend.innerHTML) && (els.gcovLegend.innerHTML.match(/○/g) || []).length === big2.length, 'legend of the correlations'); }
  // 05: differences of 1
  { const line = txt('oneLine'); ok(line.includes(`there are ${big(R.ones.length)} such n: 3, 5, 7, 9, 13, 15, 23, 39, 191, 195, 201, 303, 307, 309, …`) && line.includes(`that is ${R.oneHeur.toFixed(0)} expected; ${big(R.onesLate)} were counted, next to ${R.tieHeur.toFixed(0)} expected and ${big(C.tiesLate)} counted for y = 0`) && line.includes(`the counted one is ${(R.onesLate / C.tiesLate).toFixed(1)} to 1`), line);
    ok(txt('valLine').includes(`The largest |y| is ${big(R.maxAbsY)}, and 2·${big(R.maxAbsY)} / ln ${big(P[NP])} = ${big(Math.round(2 * R.maxAbsY / Math.log(P[NP])))}`), txt('valLine'));
    ok(txt('tieLine').includes('|y| stays at most 6 for the first 20 steps') && txt('tieLine').includes(`${ratio.toFixed(3)} times larger, it would be ${pct(Math.abs(1 - 1 / Math.sqrt(ratio)), 0)} ${ratio > 1 ? 'lower' : 'higher'}`), txt('tieLine')); }
  const first = rows('firstRows'); eq(first.length, 24); first.forEach((r, i) => { const n = i + 1; eq(+r[3], A[n]); eq(+r[7], OEIS.A275017[i]); if (n >= 3) { eq(+r[1], P[n - 2]); eq(+r[8], OEIS.A008347[n - 2]); const q = penOf(n - 2); eq(r[6], `(${q[0]}, ${q[1]})`.replace(/-/g, '−')); } });
  const dr = rows('devRows'), lastD = R.dec[R.dec.length - 1], lamL = lastD.sg / lastD.gaps; eq(dr.length, R.dec.length);
  { const r = dr[dr.length - 1]; eq(r[1], big(lastD.steps)); eq(r[2], lamL.toFixed(2)); eq(r[3], (lastD.sg2 / lastD.gaps - lamL * lamL).toFixed(1)); eq(r[5], (lastD.bsq / (lastD.blocks * 2000) / (lastD.bvar / lastD.blocks)).toFixed(3)); ok(r[6].startsWith(big(lastD.maxDev) + ' at n = ' + big(lastD.maxDevN)), r[6]); }
  ok(txt('devLine').includes(`${big(R.blocks)} blocks of 2,000 steps`) && txt('devLine').includes(`variance is ${ratio.toFixed(3)} times`) && txt('devLine').includes(`standard deviation of ${big(Math.round(Math.sqrt((R.Vx + R.Vy) / 4)))}`) && txt('devLine').includes('above the counted one'), txt('devLine'));
  ok(txt('histLine').includes(`${big(2 * R.blocks)} displacements`) && txt('histLine').includes(`mean square is ${(R.zsq / (2 * R.blocks)).toFixed(3)}`), txt('histLine'));
  const rr = rows('ratioRows'); eq(rr.length, R.dec.length); rr.forEach((r, j) => { eq(r[2], R.dec[j].minR.toFixed(4)); eq(r[3], big(R.dec[j].minRN)); eq(r[4], R.dec[j].maxR.toFixed(4)); });
  ok(txt('ratioLine').includes('0.4241, at n = 72 (a(72) = 148), and the largest is 0.8000, at n = 5'), txt('ratioLine'));
  const vr = rows('valRows'); eq(vr.length, R.dec.length); vr.forEach((r, j) => { const D = R.dec[j]; eq(r[1], big(D.steps)); eq(r[2], big(D.rep)); eq(r[3], pct(D.rep / D.steps)); eq(r[5], big(D.ties)); eq(r[6], big(D.ones)); eq(r[7], big(D.primes)); if (D.gaps > 20) eq(r[4], pct(D.gaps / D.sg)); });
  ok(txt('tieLine').includes(`there are ${big(R.ties.length)} values of n`) && txt('tieLine').includes('then 12, 16, 20, 4,292, 4,394, 4,436') && txt('tieLine').includes('The first values are 18, 24, 32, 20,766, 20,781, 21,438') && txt('tieLine').includes(`gives ${R.tieHeur.toFixed(0)} expected returns; ${big(C.tiesLate)} were counted`), txt('tieLine'));
  ok(txt('valLine').includes(`${big(R.rep)} of ${big(N)} have a value that occurs again, ${pct(R.rep / N)}`) && txt('valLine').includes(`at most ${big(C.maxRepDist)} apart`), txt('valLine'));
  ok(txt('missLine').includes('are 3, 6, 9, 12, 14, 15, 16, 17, 20, 21, 22, 25,') && txt('missLine').includes(`${big(R.mult[1])} values occur once, ${big(R.mult[2])} twice, 1 three times (the value 1), and ${big(R.mult[0])} never`) && txt('missLine').includes(`So ${pct(distinct / R.floor)} of these integers occur`), txt('missLine'));
  ok(txt('primeLine').includes(`${big(R.primes)} terms are prime; the expected count is ${big(Math.round(R.heur + 1))}`) && txt('primeLine').includes('a(n) = 2, 5, 7, 11, 13, 19, 23, 29, 41, 61, 73, 71, 79, 107, 97, 131, … at n = 4, 6, 7, 10, 11, 14, 15, 18, 23, 31, 34, 35, 39, 46, 47, 50, …'), txt('primeLine'));
  ok(txt('syncLine').includes(`first 3,468 positions, ${big(R.two3468)} need more than one term`) && txt('syncLine').includes(`${big(N - R.rep)} positions are named by one term and ${big(R.rep)} need a second`) && txt('syncLine').includes('only for the pair 1, 1 at n = 1 and n = 2'), txt('syncLine'));
  // the demonstration: every prepared example, and what the page says about it
  const ex = name => { els.ecPreset.value = name; PAGE.ecApply(name); return txt('ecLine'); };
  const want = { none: ['All 22 checks hold', 'Nothing was changed'], one: ['2 of 22 checks fail: at n = 12 by +5; at n = 14 by +5', 'a(12) = 18 (received 23)', 'The decoder’s word is the original'],
    end: ['1 of 22 checks fail: at n = 24 by −4', 'a(24) = 40 (received 36)', 'is the original'], two: ['4 of 22 checks fail', 'a(7) = 7 (received 10)', 'a(16) = 24 (received 22)', 'is the original'],
    pair: ['3 of 22 checks fail: at n = 11 by +4; at n = 13 by +5; at n = 15 by +1', 'is the original'], cancel: ['2 of 22 checks fail: at n = 11 by +4; at n = 15 by −4', 'is the original'],
    burst: ['is the original'], shift: ['All 22 checks hold', 'agree on a(1) = 4', 'is not the original, and no check fails', 'a(1) = 4 and a(2) = 1'],
    half: ['1 of 22 checks fail', '7 of 12 received terms agree on a(1) = 4', 'is not the original', 'Too much of one strand'], erase: ['All 12 checks hold', 'a(4) = 2 (was erased)', 'a(18) = 29 (was erased)', 'is the original'],
    drop: ['Read with one term missing before the term now at position 10, none disagrees', 'The missing term is a(10) = 11', 'is the original'], droptie: ['before one of the positions 12, 13', 'The missing term is a(12) = 18', 'is the original'] };
  eq((html.match(/<option value="[a-z]+"/g) || []).length, Object.keys(want).length, 'every prepared example is tested');
  for (const name in want) { const line = ex(name); for (const s of want[name]) ok(line.includes(s), `example "${name}" says "${s}": ${line}`); ok(line.includes(name === 'drop' ? 'agree on a window starting at n = 2 (the true start is 1; the terms after the missing one sit one place early' : 'agree on a window starting at n = 1.'), `example "${name}" finds the position: ${line}`); ok(line.includes(name === 'drop' ? 'the reading with the fewest changes starts at n = 1: one term missing before the term now at position 10, 0 outvoted. That is the reading above.' : 'the reading with the fewest changes starts at n = 1: ') && line.includes('That is the reading above.'), `example "${name}" without the position: ${line}`); ok(PAGE.HOVER.strip(300, 110), 'the strip answers a hover'); }
  // without the position, a window that lost its second term is read as a later window with a wrong first term
  { els.ecStart.value = '101'; PAGE.ecApply('none'); PAGE.EC.r.splice(1, 1); PAGE.EC.tag.splice(1, 1); PAGE.EC.dropped++; PAGE.drawStrip(); const line = txt('ecLine'); ok(line.includes('Read with one term missing before the term now at position 102') && line.includes('is the original') && line.includes('starts at n = 102: no term missing, 1 outvoted. That is not the reading above.'), line); els.ecStart.value = '1'; }
  for (const st of ['101', '1001']) { els.ecStart.value = st; const line = ex('one'); ok(line.includes(`a(${+st + 11}) = ${A[+st + 11]} (received ${A[+st + 11] + 5})`) && line.includes(`starting at n = ${st}`) && line.includes('is the original'), line); }
  els.ecStart.value = '1'; ex('one');
  // every plot answers a hover
  const ask = id => { const [w, h] = sizes[id] || [900, 400]; let hits = 0; for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) { const r = PAGE.HOVER[id](w * i / 40, h * j / 40); if (r) { if (!(r.x >= 0 && r.x <= w && r.y >= 0 && r.y <= h) || /NaN|undefined/.test(r.html)) assert.fail(`tooltip of #${id}: ${JSON.stringify(r)}`); hits++; } } return hits; };
  const plots = ['v1', 'v2', 'v3', 'v4', 'lock3', 'devz', 'hist', 'gcov', 'startMap', 'ratio', 'tiesw', 'strip', 'syncm'];
  same(Object.keys(PAGE.HOVER).sort(), plots.slice().sort(), 'one tooltip function per canvas');
  eq((html.match(/<canvas /g) || []).length, plots.length, 'every canvas has a tooltip');
  for (const id of plots) ok(ask(id) > 0, `#${id} answers a hover`);
  for (const mode of ['2', '4']) for (const NN of ['300', '30000', '200000']) { els.vC.value = mode; els.vN.value = NN; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) ok(ask(id) > 0, `#${id} answers a hover for ${NN} terms`); }
  // a tooltip says what the term is made of
  els.vC.value = '4'; els.vN.value = '3000'; PAGE.drawViews();
  const tip = strip(PAGE.HOVER.v3(4 + 11.5 * (552 / 56), 4 + 0.5 * (552 / 56)).html.replace(/<br>/g, ' | '));
  ok(tip.includes('n 12') && tip.includes('prime(n−2) 29') && tip.includes('a(n) 18') && tip.includes('= 29 − 11') && tip.includes('a(n) − a(n−4) 10') && tip.includes('pen (x, y) (−5, −2) after step 10'), tip);
  // the lock: n = 12 is the fifth square of the lower band (a(12) = 18, a multiple of 3); n = 14 is the next (19 ≡ 1, from 0)
  { const cw = 1152 / 96, y = 20 + 7 * 1.5 * cw + 24 + cw / 2, t12 = strip(PAGE.HOVER.lock3(5.5 * cw, y).html.replace(/<br>/g, ' | ')), t14 = strip(PAGE.HOVER.lock3(6.5 * cw, y).html.replace(/<br>/g, ' | ')), t9 = strip(PAGE.HOVER.lock3(4.5 * cw, 20 + cw / 2).html.replace(/<br>/g, ' | '));
    ok(t12.includes('n 12 even strand') && t12.includes('a(n) 18 ≡ 0 (mod 3)') && t12.includes('prime(n−2) 29 ≡ 2 (mod 3)') && t12.includes('step 2 → 0 leaves residue 2: the prime is ≡ 2'), t12);
    ok(t14.includes('n 14') && t14.includes('step 0 → 1 from a multiple of 3') && t14.includes('stretch 1 terms'), t14);
    ok(t9.includes('n 9 odd strand') && t9.includes('a(n) 10 ≡ 1 (mod 3)') && t9.includes('step 1 → 1 stays at 1: the prime is ≡ 2') && t9.includes('stretch 6 terms n = 1 to 11'), t9);
    const tg = strip(PAGE.HOVER.gcov(62 + (2 - 0.3) / 12.4 * (900 - 18 - 62), 200).html.replace(/<br>/g, ' | ')); ok(tg.includes('gaps 2 apart both move the same coordinate') && tg.includes(`ρ(j) −${Math.abs(R.lag[2] / (R.bvar * 2000)).toFixed(4)}`) && tg.includes('in the ratio −2·ρ(2) = +0.0'), tg);
    const tg1 = strip(PAGE.HOVER.gcov(62 + (1 - 0.3) / 12.4 * (900 - 18 - 62), 200).html.replace(/<br>/g, ' | ')); ok(tg1.includes('gaps 1 apart') && tg1.includes('does not enter'), tg1); }
  const st = strip(PAGE.HOVER.strip(10 + 11.5 * (1100 / 24), 108).html.replace(/<br>/g, ' | ')); ok(st.includes('n = 12') && st.includes('received 23') && st.includes('the original term here was 18') && st.includes('23 + 11 ≠ 29 (off by +5)') && st.includes('decoder 18'), st);
  picture(PAGE, els);
})();

// ---------- the page's own words, charts and arithmetic, byte for byte
// Change these sums only together with a deliberate change of the text or the arithmetic.
{ const sha = s => createHash('sha256').update(s).digest('hex'), own = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  eq(sha(own), '87cb622df8f9c6fe27b7fa59b2786f1aa8f1f528f4c81c234311cb9b4ac1c05d', 'script of the sections'); eq(sha(shared), '3f56fe251a44b098d7b60902619e7b46bf865fea0ab9bbdc376ac14492f6b232', 'shared code');
  eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '98a004be5392edeac8f2b72450131a1d37b35130c5c8bbbafba40056e118f7b4', 'words, tables and links of the sections');
  eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), '51cd1605dbb8dbb5417668ace0b2a52d6a5103c93428a9a9004a744c5893d52b', 'style of the plain page');
  // the blocks of the lit page: each parses and loads nothing from elsewhere
  for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), id); }
  ok(!/<script[^>]+src=/.test(html)); eq([...html.matchAll(/<div id="sq-stage"/g)].length, 1); }

// ---------- the ropes on the quay: every place of the picture against the page's own functions
function block(id) { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, `block ${id}`); return m[1]; }
function picture(PAGE, els) {
  const box = vm.createContext({}); vm.runInContext(block('sq-math'), box); const Q = box.Strands, C = PAGE.C, all = Q.terms(1, KEEP);
  // terms, primes and the pen, one by one; the deviation, and the height, which is the deviation of the term before
  let bad = 0; for (let n = 1; n <= KEEP; n++) { if (all.a[n] !== C.a[n]) bad++; if (n > 2 && (Q.prime(all, n) !== C.p[n - 2] || Q.dev(all, n) !== PAGE.dev(n) || all.x[n - 2] !== C.x[n - 2] || all.y[n - 2] !== C.y[n - 2])) bad++;
    if (n > 3 && (Q.next(all, n) !== C.a[n - 1] - C.p[n - 2] / 2 || Math.abs(Q.dev(all, n) + Q.dev(all, n - 2) - (C.p[n - 2] - (C.p[n - 4] || 0)) / 2) > 1e-9)) bad++; } eq(bad, 0, 'terms, deviations and pen of the picture');
  // beads
  const count = (T, w) => Q.lit(T, w).reduce((a, b) => a + b, 0), where = (T, w) => { const o = []; Q.lit(T, w).forEach((v, i) => { if (v) o.push(T.from + i); }); return o; };
  same(where(all, 'tie'), R.ties.filter(n => n <= KEEP), 'a(n) = a(n+1)'); same(where(all, 'one'), R.ones.filter(n => n <= KEEP), 'a(n+1) differs by 1');
  { const seen = new Map(); for (let n = 1; n <= NP + 2 && n <= 2 * KEEP; n++) seen.set(A[n], (seen.get(A[n]) || 0) + 1); let w = 0; for (const from of [1, 5000, 180001]) { const T = Q.terms(from, 20000), t = Q.lit(T, 'twice'), h = Q.lit(T, 'three'), p = Q.lit(T, 'prime'), up = Q.lit(T, 'above'); for (let n = T.from; n <= T.to; n++) { const i = n - T.from, v = C.a[n]; if (T.a[n] !== v || !!t[i] !== seen.get(v) > 1 || !!h[i] !== (v % 3 === 0) || !!p[i] !== isPrimeSlow(v) || n > 2 && !!up[i] !== PAGE.dev(n) > 0) w++; } } eq(w, 0, 'beads'); }
  same(where(Q.terms(1, 50), 'prime'), [4, 6, 7, 10, 11, 14, 15, 18, 23, 31, 34, 35, 39, 46, 47, 50], 'the primes listed in section 05');
  // the ropes: n runs evenly along the quay, the deviation keeps one scale, and the line of a rope passes its own terms
  for (const [from, N, most] of [[1, 24, .3], [1, 120, .4], [1, 500, .6], [4100, 500, .6], [1, 3000, 1.6], [1, 30000, 2.7], [1, 200000, 2.7]]) {
    const T = Q.terms(from, N), P = Q.plan(T), r = .075, ropes = Q.ropes(T, P, r); eq(ropes.length, 4); let worst = 0, far = 0; for (let n = from; n <= T.to; n++) far = Math.max(far, Math.abs(n < 3 ? 1 : PAGE.dev(n)));
    ok(Math.abs(P.k * far - P.half) < 1e-9, 'the widest term reaches the edge of the band');
    for (const c of ropes) { ok(c.first % 4 === c.q); let j = 0; for (let i = 1; i < c.count; i++) if (!(c.n[i] >= c.n[i - 1] - 1e-9)) assert.fail('a rope runs back'); for (let n = c.first; n <= T.to; n += 4) { while (j < c.count - 2 && c.n[j + 1] < n) j++; const x = P.x0 + (n - from) * P.dx, z = P.k * (n < 3 ? 1 : PAGE.dev(n)); let d = 9; for (let i = Math.max(0, j - 60); i < Math.min(c.count, j + 60); i++) d = Math.min(d, Math.hypot(c.x[i] - x, c.z[i] - z)); worst = Math.max(worst, d); } }
    ok(worst < most * r, `terms ${from} to ${T.to}: a rope passes a term at ${(worst / r).toFixed(2)} of its radius`); }
  // the pen's rope and the mosaic
  { const T = Q.terms(1, 3000), W = Q.walk(T, .03, { size: 2.35, cx: 1.2, cz: .45 }), half = 2 / Math.max(...['x', 'y'].map(k => { let a = 1e9, b = -1e9; for (let m = 0; m <= 2998; m++) { a = Math.min(a, C[k][m]); b = Math.max(b, C[k][m]); } return b - a; })) * 2.35; let w = 0; for (let m = 1; m <= 2998; m++) w = Math.max(w, Math.abs(W.X(m) - W.X(0) - half * (C.x[m] - C.x[0])), Math.abs(W.Z(m) - W.Z(0) + half * (C.y[m] - C.y[0]))); ok(w < 2e-6, `pen off by ${w}`); }
  { els.vN.value = '3000'; els.vC.value = '4'; PAGE.drawViews(); const side = 56, cw = 552 / side, up = Q.lit(Q.terms(1, 3000), 'above'); let w = 0; for (let n = 3; n <= 3000; n++) { const t = strip(PAGE.HOVER.v3(4 + ((n - 1) % side + .5) * cw, 4 + (Math.floor((n - 1) / side) + .5) * cw).html.replace(/<br>/g, '|')); if (!t.includes(big(n)) || !!up[n - 1] !== PAGE.dev(n) > 0) w++; } eq(w, 0, 'stones'); }
  // section 06: the received terms and the failing checks of every example that changes values
  for (const st of [1, 101, 1001]) for (const name in Q.DAMAGE) { els.ecStart.value = String(st); els.ecPreset.value = name; PAGE.ecApply(name); const T = Q.damage(Q.terms(st, 24), name); same(T.a.slice(st, st + 24), Array.from(PAGE.EC.r), `example ${name} at ${st}`); const line = strip(els.ecLine.innerHTML), f = []; for (let n = st + 2; n < st + 24; n++) if (Q.check(T, n)) f.push(n); ok(line.includes(f.length ? `${f.length} of 22 checks fail` : 'All 22 checks hold'), line); for (const n of f.slice(0, 8)) ok(line.includes(`at n = ${n} by`), `${name} ${n}: ${line}`); }
  // far out: the last term of the picture
  { const T = Q.terms(Q.MAX - 9, 10); for (let n = T.from; n <= T.to; n++) if (n <= NP) eq(T.a[n], A[n], `a(${n})`); }
  console.log('every place of the picture agrees with the page');
}
function isPrimeSlow(v) { if (v < 2) return false; for (let d = 2; d * d <= v; d++) if (v % d === 0) return false; return true; }
console.log(`all ${checks} checks passed`);
