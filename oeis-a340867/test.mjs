// Recompute every number quoted on the page with code written separately from the page.
// node test.mjs            the primes below 10^8, the page default (about a minute)
// node test.mjs --limit=N  another bound: 1e7, 1e8, 2e8 or 1e9
// The shared-code block is loaded through vm and compared with an independent sieve and recount.
// Then the whole page runs against a stub DOM, its generated text is read back, and every tooltip is asked.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const sandbox = vm.createContext({ console });
vm.runInContext(shared + '\n;globalThis.S={parseBound,pickLimit,OEIS,MODS,BLOCK,mod,makeSieve,makeCollector,compute,blockVar,singular,gapWeights,stayShare,strandVar4,valueVar4,asymVar,chain3,valueVar3,runCoin,runChain,runGeom,phi};', sandbox);
const S = sandbox.S, { OEIS, MODS, BLOCK } = S;
const block = id => { const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`)); assert.ok(m, `block ${id}`); return m[1]; };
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

// ---------- the page's collector
let t0 = Date.now();
const C = S.compute(LIMIT, KEEP);
console.log(`collector: ${big(C.n)} primes below ${LIMIT.toExponential()} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const KNOWN_PI = { 1e7: 664579, 1e8: 5761455, 2e8: 11078937, 1e9: 50847534 };
eq(C.n, KNOWN_PI[LIMIT], 'pi(limit)');
for (const k in C.fail) eq(C.fail[k], 0, `no failure of "${k}"`);

// ---------- an independent sieve (one byte per odd number) and an independent recount
t0 = Date.now();
const half = Math.floor(LIMIT / 2) + 1, comp = new Uint8Array(half);          // index i is the number 2i + 1
for (let i = 1; (2 * i + 1) ** 2 <= LIMIT; i++) if (!comp[i]) for (let j = 2 * i * (i + 1); j < half; j += 2 * i + 1) comp[j] = 1;
const R = {
  n: 0, val: MODS.map(m => new Array(m).fill(0)), ret: MODS.map(m => new Array(m * m).fill(0)), pairs: 0, gapSum: 0, same: MODS.map(() => 0),
  dec: [], runs: [], maxRun: 0, maxRunAt: 0, maxRunNext: 0, srun: [[], []], blocks4: [[], [], [], []], blocks3: [[], [], []], P: [0], last: 0,
  upDown3: [0, 0]
};
{
  const hist = MODS.map(() => [0]);                    // the terms are kept as short histories, by the definition
  let prev = 0, n3 = 0, T = 0, runLen = 0, bit = -1, second = 0, c4 = [0, 0, 0, 0], c3 = [0, 0, 0], inBlock = 0;
  const cur = MODS.map(() => 0), before = MODS.map(() => 0), strand = [[1, 1], [1, 1]];
  const dec = j => R.dec[j] || (R.dec[j] = { pairs: 0, gapSum: 0, same: MODS.map(() => 0), terms: 0, v4: [0, 0, 0, 0], v3: [0, 0, 0] });
  const digits = x => String(x).length - 1;
  const visit = p => {
    const n = ++R.n, g = p - prev;
    MODS.forEach((m, i) => {
      let x = (p - cur[i]) % m; if (x < 0) x += m;                 // a(n) = (prime(n) − a(n−1)) mod m
      R.val[i][x]++;
      if (n >= 2) { R.ret[i][before[i] * m + x]++; if ((((x - before[i]) % m) + m) % m !== g % m) assert.fail(`two-step rule, m = ${m}, n = ${n}`); }
      if (m % 2 === 0 && n >= 1 && (x + n) % 2 !== 1) assert.fail(`parity rule, m = ${m}, n = ${n}`);
      before[i] = cur[i]; cur[i] = x;
    });
    const a3 = cur[0], a4 = cur[1];
    // the bit: the number of primes ≡ 3 (mod 4) so far
    if (p % 4 === 3) n3++;
    const b = (1 + n3) % 2; if (a4 !== (n + 1) % 2 + 2 * b) assert.fail(`bit formula at n = ${n}`);
    if (b === bit) { runLen++; if (runLen === 2) second = p; if (p % 4 !== 1) assert.fail('a run continues only at a prime ≡ 1 (mod 4)'); } else { if (bit >= 0) { R.runs[runLen] = (R.runs[runLen] || 0) + 1; if (runLen > R.maxRun) { R.maxRun = runLen; R.maxRunAt = n - runLen; R.maxRunNext = second; } } runLen = 1; bit = b; }
    // modulo 3: the sum of signs
    if (n >= 3) T += (n % 2 ? -1 : 1) * (p % 3 === 1 ? 1 : -1);
    if (n >= 2 && ((((n % 2 ? -1 : 1) * (1 + T)) % 3) + 3) % 3 !== a3) assert.fail(`character formula at n = ${n}`);
    if (n >= 2) { if (g % 3 === 1) R.upDown3[0]++; if (g % 3 === 2) R.upDown3[1]++; }
    if (n >= 3) {
      R.pairs++; R.gapSum += g; const D = dec(digits(prev)); D.pairs++; D.gapSum += g;
      MODS.forEach((m, i) => { if (g % m === 0) { R.same[i]++; D.same[i]++; } });
      [6, 4].forEach((d, i) => { const st = strand[i], k = n % 2; if (g % d === 0) st[k]++; else { R.srun[i][st[k]] = (R.srun[i][st[k]] || 0) + 1; st[k] = 1; } });
    }
    const D = dec(digits(p)); D.terms++; D.v4[a4]++; D.v3[a3]++;
    c4[a4]++; c3[a3]++;
    if (++inBlock === 2000) { c4.forEach((x, v) => R.blocks4[v].push(x)); c3.forEach((x, v) => R.blocks3[v].push(x)); c4 = [0, 0, 0, 0]; c3 = [0, 0, 0]; inBlock = 0; }
    if (n <= KEEP + 2) R.P.push(p);
    prev = p; R.last = p;
  };
  visit(2); for (let i = 1; i < half; i++) if (!comp[i] && 2 * i + 1 <= LIMIT) visit(2 * i + 1);
}
console.log(`independent recount in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const P = R.P;
eq(R.n, C.n); eq(R.last, C.lastPrime);

// ---------- 01: the listed terms, from the alternating sum in BigInt
const alt = n => { let s = 0n; for (let i = 0; i < n; i++) s += (i % 2 ? -1n : 1n) * BigInt(P[n - i]); return s; };
eq(OEIS.A340867.length, 86); eq(OEIS.A339448.length, 86); eq(OEIS.A008347.length, 67);
OEIS.A008347.forEach((v, n) => eq(Number(alt(n)), v, `A008347(${n})`));
OEIS.A340867.forEach((v, n) => eq(Number(alt(n) % 4n), v, `A340867(${n})`));
OEIS.A339448.forEach((v, n) => eq(Number(alt(n) % 3n), v, `A339448(${n})`));
{ // the definition itself, term by term
  let a4 = 0, a3 = 0; for (let n = 1; n < 86; n++) { a4 = (P[n] - a4) % 4; a3 = (((P[n] - a3) % 3) + 3) % 3; if (a4 !== OEIS.A340867[n] || a3 !== OEIS.A339448[n]) assert.fail(`definition at ${n}`); } checks++;
}
// the kept arrays of the collector against the alternating sum, kept exactly as a running BigInt
{ let s = 0n, n3 = 0;
  for (let n = 1; n <= KEEP; n++) { s = BigInt(P[n]) - s; if (P[n] % 4 === 3) n3++;
    if (C.p[n] !== P[n] || C.S[n] !== Number(s) || C.a4[n] !== Number(s % 4n) || C.a3[n] !== Number(s % 3n) || C.n3[n] !== n3) assert.fail(`kept terms at n = ${n}`);
    if (n >= 1 && Number(s % 2n) !== (n + 1) % 2) assert.fail('parity of A008347'); }
  checks += 2; }
quoted('a(2) = 1 and a(3) = 0'); eq(OEIS.A340867[2], 1); eq(OEIS.A340867[3], 0);
quoted('S(1) = 2'); quoted('S(2) = 1'); eq(OEIS.A008347[1], 2); eq(OEIS.A008347[2], 1);
// the strands: odd n starts at 2 and adds the gaps prime(3) − prime(2), prime(5) − prime(4), …
{ let so = 2, se = 1; for (let n = 3; n <= 2001; n++) { if (n % 2) so += P[n] - P[n - 1]; else se += P[n] - P[n - 1]; if (C.S[n] !== (n % 2 ? so : se)) assert.fail('strand sums'); } checks++; }

// ---------- 02: counts
MODS.forEach((m, i) => { same(C.val[i], R.val[i], `value counts, m = ${m}`); same(C.ret[i], R.ret[i], `return map, m = ${m}`); eq(C.same[i], R.same[i]); });
eq(C.pairs, R.pairs); eq(C.gapSum, R.gapSum); eq(C.pairs, C.n - 2);
// modulo 4: no pair changes parity two steps apart, except a(0) → a(2) (the gap 1)
{ const M = R.ret[1]; let odd = 0; for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if ((x + y) % 2) odd += M[x * 4 + y]; eq(odd, 1); eq(M[0 * 4 + 1], 1); }
// modulo 3: the moves +1 and −1 differ by at most 2
{ const M = R.ret[0], up = M[1] + M[5] + M[6], down = M[2] + M[3] + M[7]; ok(Math.abs(up - down) <= 2, `up ${up}, down ${down}`); eq(up, R.upDown3[0]); eq(down, R.upDown3[1]); ok(html.includes('differ by at most 2')); }
// repeats two steps apart = the diagonal of the return map (the n ≥ 3 part; n = 2 is off the diagonal)
MODS.forEach((m, i) => { let d = 0; for (let x = 0; x < m; x++) d += R.ret[i][x * m + x]; eq(d, R.same[i], `diagonal, m = ${m}`); });

// ---------- 03: the bit, A038698, A080148, A098058/9
const bits = []; for (let n = 1; n <= 32; n++) bits.push(C.a4[n] >> 1);
quoted('b(1), b(2), … = ' + bits.join(', ') + ', …');
OEIS.A038698.forEach((v, i) => { const n = i + 1; let ex = 0; for (let k = 2; k <= n; k++) ex += P[k] % 4 === 3 ? 1 : -1; eq(ex, v, `A038698(${n})`); eq(((n + 1 + v) / 2) % 2, C.a4[n] >> 1, `bit from A038698 at ${n}`); });
{ const flips = []; for (let n = 2; n <= 128; n++) if ((C.a4[n] >> 1) !== (C.a4[n - 1] >> 1)) flips.push(n); same(flips, OEIS.A080148, 'the bit flips at A080148'); }
{ const isP = x => x > 1 && (x === 2 || (x % 2 === 1 && !comp[(x - 1) / 2])); const next = p => { let q = p + 1; while (!isP(q)) q++; return q; };
  OEIS.A098059.forEach(p => eq((next(p) - p) % 4, 0)); OEIS.A098058.forEach(p => ok((next(p) - p) % 4 !== 0));
  const s58 = new Set(OEIS.A098058); for (let n = 3; n <= 80; n++) eq((C.a4[n] >> 1) !== (C.a4[n - 2] >> 1), s58.has(P[n - 1]), `two-step flip at ${n}`); }

// ---------- 04: modulo 3
{ let zz = 0, r11 = 0, r22 = 0; for (let n = 3; n <= KEEP; n++) { const a = C.a3[n], b = C.a3[n - 1]; if (a === 0 && b === 0) zz++; if (a === 1 && b === 1 && P[n] % 3 !== 2) r11++; if (a === 2 && b === 2 && P[n] % 3 !== 1) r22++; } eq(zz + r11 + r22, 0, 'repeats modulo 3'); }
ok(OEIS.A339448.join().includes('1,1,1') && OEIS.A339448.join().includes('2,2,2,2') && !OEIS.A339448.join().includes('0,0'));

// ---------- 05: by decade, the gap model
R.dec.forEach((D, j) => { const E = C.decades[j]; eq(E.pairs, D.pairs); eq(E.gapSum, D.gapSum); same(E.same, D.same); eq(E.terms, D.terms); same(E.v4, D.v4); same(E.v3, D.v3); });
// the model, written again: weights S(h)·exp(−h/t) with the mean fitted
function modelShare(lam, d) {
  const sing = h => { let s = 1; for (let q = 3; q <= h; q += 2) { let prime = true; for (let r = 3; r * r <= q; r += 2) if (q % r === 0) prime = false; if (prime && h % q === 0) s *= (q - 1) / (q - 2); } return s; };
  const Sg = []; for (let h = 2; h <= 1200; h += 2) Sg.push(sing(h));
  const f = t => { let z = 0, mean = 0, hit = 0; Sg.forEach((s, i) => { const h = 2 * i + 2, x = s * Math.exp(-h / t); z += x; mean += h * x; if (h % d === 0) hit += x; }); return [mean / z, hit / z]; };
  let lo = 0.5, hi = 200; for (let i = 0; i < 50; i++) { const t = (lo + hi) / 2; if (f(t)[0] < lam) lo = t; else hi = t; } return f((lo + hi) / 2)[1];
}
let modelErr = [0, 0];
R.dec.forEach((D, j) => { if (j < 4 || D.pairs < 1000) return; const lam = D.gapSum / D.pairs, w = S.gapWeights(lam);
  [[3, 6, 0], [4, 4, 1]].forEach(([m, d, i]) => { const mine = modelShare(lam, d); ok(Math.abs(mine - S.stayShare(w, m)) < 1e-6, `model share, m = ${m}, decade ${j}`); modelErr[i] = Math.max(modelErr[i], Math.abs(D.same[i] / D.pairs - mine)); }); });
console.log('gap model error from 10^4: mod 3', modelErr[0].toFixed(4), 'mod 4', modelErr[1].toFixed(4));
ok(modelErr[0] < 0.01 && modelErr[1] < 0.01, 'the gap model is within one percentage point');
// the shares are below one half and rise
{ const sh = R.dec.filter((D, j) => j >= 2 && D.pairs > 1000); for (const i of [0, 1]) ok(sh.every((D, k) => D.same[i] / D.pairs < 0.5 && (!k || D.same[i] / D.pairs > sh[k - 1].same[i] / sh[k - 1].pairs)), 'shares rise, below one half'); }
// the limits 1/φ(m) in the model, at a large mean gap
MODS.forEach(m => { const w = S.gapWeights(600, 40000); ok(Math.abs(S.stayShare(w, m) - 1 / S.phi(m)) < 0.02, `model limit, m = ${m}: ${S.stayShare(w, m)}`); });
same(MODS.map(S.phi), [2, 2, 4, 2, 4, 4]);

// ---------- 06: runs
{ const runCount = R.runs.reduce((x, y) => x + (y || 0), 0); eq(C.runCount, runCount); for (let l = 1; l < R.runs.length; l++) eq(C.runs[l], R.runs[l] || 0, `runs of length ${l}`);
  eq(C.maxRun.len, R.maxRun); eq(C.maxRun.n, R.maxRunAt);
  // the longest run: a prime ≡ 3 (mod 4) and then maxRun − 1 primes ≡ 1 (mod 4), the first of them A057624(maxRun − 1)
  const k = R.maxRun - 1; if (R.maxRunAt + k + 1 <= KEEP) { eq(P[R.maxRunAt] % 4, 3); for (let i = 1; i <= k; i++) eq(P[R.maxRunAt + i] % 4, 1); eq(P[R.maxRunAt + 1], R.maxRunNext); }
  eq(C.maxRun.next, R.maxRunNext); if (k <= OEIS.A057624.length) eq(R.maxRunNext, OEIS.A057624[k - 1], 'A057624');
  for (const i of [0, 1]) { const tot = R.srun[i].reduce((x, y) => x + (y || 0), 0); eq(C.srunCount[i], tot); for (let l = 1; l < R.srun[i].length; l++) eq(C.srun[i][l], R.srun[i][l] || 0); }
  const s = R.same[1] / R.pairs;
  ok(R.runs[1] / runCount < 0.47, 'fewer runs of length 1 than a coin gives'); ok(Math.abs(R.runs[1] / runCount - s) < 0.002, 'runs of length 1 have share s');
  ok(R.runs[10] / runCount < S.runChain(10, s) && S.runChain(10, s) < S.runCoin(10), 'long runs are rarer than both models');
  ok(Math.abs(C.n / runCount - 2) < 0.01, 'mean run length 2');
  // the models are probability laws with mean 2
  let z = 0, mean = 0, zc = 0, zg = 0; for (let l = 1; l < 400; l++) { z += S.runChain(l, s); mean += l * S.runChain(l, s); zc += S.runCoin(l); zg += S.runGeom(l, s); }
  ok(Math.abs(z - 1) < 1e-9 && Math.abs(mean - 2) < 1e-9 && Math.abs(zc - 1) < 1e-9 && Math.abs(zg - 1) < 1e-9, 'run models');
  console.log('runs: length 1', (R.runs[1] / runCount).toFixed(4), 's', s.toFixed(4), 'longest', R.maxRun, 'at n =', R.maxRunAt);
}

// ---------- 07: variances
const variance = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1); };
eq(C.blocks, R.blocks4[0].length); eq(BLOCK, 2000);
const s4 = R.same[1] / R.pairs, s3 = R.same[0] / R.pairs, tol = 4 * Math.sqrt(2 / (C.blocks - 1)) + 0.03;
for (let v = 0; v < 4; v++) { const e = variance(R.blocks4[v]) / 2000; ok(Math.abs(S.blockVar(C.bs4[v], C.bq4[v], C.blocks) - e) < 1e-9, 'block variance mod 4'); ok(Math.abs(e / S.valueVar4(s4) - 1) < tol, `mod 4 value ${v}: ${e} against ${S.valueVar4(s4)}`); ok(e < 0.6 * 3 / 16); }
const V3 = S.valueVar3(s3);
for (let v = 0; v < 3; v++) { const e = variance(R.blocks3[v]) / 2000; ok(Math.abs(S.blockVar(C.bs3[v], C.bq3[v], C.blocks) - e) < 1e-9, 'block variance mod 3'); ok(Math.abs(e / V3[v] - 1) < tol, `mod 3 value ${v}: ${e} against ${V3[v]}`); }
ok(V3[0] < 0.1 && V3[1] > 0.3 && Math.abs(V3[1] - V3[2]) < 1e-9);
// the walk models against a simulation of the class chain (a fixed seed)
{ let seed = 12345; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32
  const sim = (m, s, steps, B) => { let c = 1, a = 0; const cnt = Array.from({ length: m }, () => []), cur = new Array(m).fill(0); const cls = m === 4 ? [1, 3] : [1, 2];
    for (let n = 1; n <= steps; n++) { if (rnd() >= s) c = 1 - c; a = (((cls[c] - a) % m) + m) % m; cur[a]++; if (n % B === 0) { cur.forEach((x, v) => { cnt[v].push(x); cur[v] = 0; }); } }
    return cnt.map(a => variance(a) / B); };
  const v4 = sim(4, 0.44, 4e6, 2000), v3 = sim(3, 0.44, 4e6, 2000), m3 = S.valueVar3(0.44);
  v4.forEach(e => ok(Math.abs(e / S.valueVar4(0.44) - 1) < 0.12, `simulated mod 4: ${e}`)); v3.forEach((e, v) => ok(Math.abs(e / m3[v] - 1) < 0.12, `simulated mod 3: ${e} against ${m3[v]}`));
  // independent values: the variance of an indicator
  const iid = Array.from({ length: 5 }, () => new Array(5).fill(0.2)); ok(Math.abs(S.asymVar(iid, [1, 0, 0, 0, 0]) - 0.16) < 1e-12); eq(S.strandVar4(0.5), 1); eq(S.valueVar4(0.5), 0.125);
}
// decade z-scores stay small
{ let zmax = 0; R.dec.forEach(D => { if (D.terms < 100) return; const sd = Math.sqrt(D.terms / 2 * S.strandVar4(D.same[1] / D.pairs)), vv = S.valueVar3(D.same[0] / D.pairs);
    zmax = Math.max(zmax, Math.abs(D.v4[0] - D.v4[2]) / sd, Math.abs(D.v4[1] - D.v4[3]) / sd, ...[0, 1, 2].map(v => Math.abs(D.v3[v] - D.terms / 3) / Math.sqrt(D.terms * vv[v]))); });
  console.log('largest |z| by decade:', zmax.toFixed(2)); ok(zmax < 3.5, 'no decade is far out'); }
console.log('shares mod 4:', R.val[1].map(x => (x / R.n).toFixed(4)).join(' '), ' mod 3:', R.val[0].map(x => (x / R.n).toFixed(4)).join(' '));
if (LIMIT === 2e8) { same(R.val[1].map(x => (x / R.n).toFixed(4)), ['0.2499', '0.2500', '0.2501', '0.2500'], "the brief's shares modulo 4"); same(R.val[0].map(x => (x / R.n).toFixed(4)), ['0.3333', '0.3331', '0.3337'], "the brief's shares modulo 3"); }

// ---------- 08: other moduli by the Chinese remainder theorem
for (let n = 1; n <= 5000; n++) { const s = C.S[n]; if (s % 6 % 3 !== C.a3[n] || s % 6 % 2 !== (n + 1) % 2 || s % 12 % 4 !== C.a4[n] || s % 12 % 3 !== C.a3[n] || s % 8 % 4 !== C.a4[n]) assert.fail('CRT'); } checks++;
MODS.forEach((m, i) => { const sh = R.val[i].map(x => x / R.n); ok((Math.max(...sh) - Math.min(...sh)) * m < 0.01, `shares for m = ${m}`); });

// ---------- static text: what the entries say (fetched December 2026)
quoted('A340867 has one formula, a(n) = A008347(n) mod 4, and the cross-references A008347 and A339448.');
quoted('its only cross-reference is A008347');
quoted('a(n+2) − a(n) = A001223(n+1)');
const desc = html.match(/<meta name="description" content="([^"]*)">/)[1]; ok(desc.length <= 160, `description has ${desc.length} characters`);

// ---------- the page itself, against a stub DOM
{
  const scripts = [...html.matchAll(/<script(?! id="sq-)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const g2d = new Proxy({}, { get: (t, k) => typeof k === 'string' && ['font', 'fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'globalAlpha', 'lineJoin'].includes(k) ? '' : () => {}, set: () => true });
  const sizes = { v1: [560, 560], v2: [560, 560], v3: [560, 560], v4: [560, 560], ret4: [420, 420], ret3: [420, 420], bitm: [1020, 340] };
  const values = { limit: String(LIMIT.toExponential()).replace('+', ''), vM: '4', vN: '3000' }, els = {};
  const el = id => els[id] || (els[id] = { id, value: values[id] || '', options: [{ value: values[id] }], textContent: '', innerHTML: '', addEventListener() {},
    getBoundingClientRect: () => ({ width: (sizes[id] || [900, 400])[0], height: (sizes[id] || [900, 400])[1], left: 0, top: 0 }), getContext: () => g2d });
  const ctx = { performance, console, Math, URLSearchParams, setTimeout, clearTimeout, document: { getElementById: el, createElement: () => ({}), body: { append() {} }, querySelectorAll: () => [] },
    window: { devicePixelRatio: 2, addEventListener() {} }, location: { search: '?sync' } };
  vm.createContext(ctx);
  t0 = Date.now();
  vm.runInContext(scripts.join('\n') + ';globalThis.PAGE={HOVER,get C(){return C},drawViews};', ctx);
  const PAGE = ctx.PAGE; eq(PAGE.C.n, C.n, 'the page sieved to the same bound');
  console.log(`page rendered against the stub DOM in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const txt = id => strip(els[id].innerHTML || els[id].textContent).replace(/\s+/g, ' ').trim();
  const rows = id => els[id].innerHTML.split('</tr>').filter(r => r.includes('<td')).map(r => [...r.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => strip(m[1]).trim()));
  for (const id in els) ok(!/class="bad"|NaN|undefined|Infinity/.test(els[id].innerHTML), `no failure reported in #${id}: ${els[id].innerHTML.slice(0, 200)}`);
  // generated text against the independent recount
  ok(txt('listedLine').includes('86 of 86 and 86 of 86 agree') && txt('listedLine').includes('agree in 67 places'), txt('listedLine'));
  ok(txt('shortVals').includes(`modulo 4 are ${R.val[1].map(x => (x / R.n).toFixed(4)).join(', ')}`) && txt('shortVals').includes(`modulo 3 are ${R.val[0].map(x => (x / R.n).toFixed(4)).join(', ')}`), txt('shortVals'));
  ok(txt('retLine').includes(`${pct(s4)} of the gaps`) && txt('retLine').includes(`${pct(s3)} are divisible by 6`), txt('retLine'));
  ok(txt('ruleLine').includes('every time') && txt('bitLine').includes('gives a(n) every time') && txt('charLine').includes('agrees every time'));
  ok(txt('bitLine').includes(`all ${OEIS.A038698.length} of its ${OEIS.A038698.length} listed terms`) && txt('bitLine').includes('127 of 127 positions'), txt('bitLine'));
  const first = rows('firstRows'); eq(first.length, 21); first.forEach((r, n) => { eq(+r[2], OEIS.A008347[n]); eq(+r[3], OEIS.A340867[n]); eq(+r[4], OEIS.A339448[n]); });
  const dec = rows('decRows'), lastDec = R.dec[R.dec.length - 1];
  ok(dec[dec.length - 1][1] === big(lastDec.pairs) && dec[dec.length - 1][3] === pct(lastDec.same[1] / lastDec.pairs) && dec[dec.length - 1][5] === pct(lastDec.same[0] / lastDec.pairs), 'last row of the decade table');
  const runCount = R.runs.reduce((x, y) => x + (y || 0), 0), rr = rows('runRows'); eq(rr.length, 12);
  rr.forEach((r, i) => { const l = i + 1; eq(r[1], big(R.runs[l] || 0)); eq(r[2], pct((R.runs[l] || 0) / runCount, 3)); eq(r[3], pct(2 ** -l, 3)); });
  ok(txt('runLine').includes(`The longest run has ${R.maxRun} terms and starts at n = ${big(R.maxRunAt)}`), txt('runLine'));
  ok(txt('runLine').includes('the same prime'), 'A057624 agrees on the page');
  const vr = rows('varRows'); eq(vr.length, 7);
  for (let v = 0; v < 4; v++) { eq(vr[v][2], (variance(R.blocks4[v]) / 2000).toFixed(4)); eq(vr[v][4], '0.1875'); }
  for (let v = 0; v < 3; v++) { eq(vr[4 + v][2], (variance(R.blocks3[v]) / 2000).toFixed(4)); eq(vr[4 + v][3], V3[v].toFixed(4)); eq(vr[4 + v][4], '0.2222'); }
  eq(rows('modRows').length, MODS.length); ok(rows('biasRows').length >= 5);
  // every plot answers a hover, for every modulus of the opening pictures
  const ask = id => { const [w, h] = sizes[id] || [900, 400]; let hits = 0; for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) { const r = PAGE.HOVER[id](w * i / 40, h * j / 40); if (r) { if (!(r.x >= 0 && r.x <= w && r.y >= 0 && r.y <= h) || /NaN|undefined/.test(r.html)) assert.fail(`tooltip of #${id}: ${JSON.stringify(r)}`); hits++; } } return hits; };
  const plots = ['v1', 'v2', 'v3', 'v4', 'ret4', 'ret3', 'bitm', 'share', 'runs', 'bias'];
  same(Object.keys(PAGE.HOVER).sort(), plots.slice().sort(), 'one tooltip function per canvas');
  eq((html.match(/<canvas /g) || []).length, plots.length, 'every canvas has a tooltip');
  for (const id of plots) ok(ask(id) > 0, `#${id} answers a hover`);
  for (const m of ['3', '5', '6', '8', '12']) for (const N of ['300', '200000']) { els.vM.value = m; els.vN.value = N; PAGE.drawViews(); for (const id of ['v1', 'v2', 'v3', 'v4']) ok(ask(id) > 0, `#${id} answers a hover for m = ${m}, ${N} terms`); }
  // a tooltip says what the term is made of
  els.vM.value = '4'; els.vN.value = '3000'; PAGE.drawViews();
  const tip = strip(PAGE.HOVER.v3(6, 6).html.replace(/<br>/g, ' | ')); ok(tip.includes('prime(n) 2') && tip.includes('a(n) 2') && tip.includes('bit b(n) 1'), tip);

  // ---------- the lit picture: every footprint against the page's own functions
  const W = vm.createContext({}); vm.runInContext(block('sq-math'), W); const K = W.Walk, P = K.primes(200001), pc = PAGE.C; let marks = 0;
  for (let n = 1; n <= pc.n && n < pc.p.length && n <= 200000; n++) if (P[n] !== pc.p[n]) assert.fail(`prime(${n})`); checks++;
  for (const m of [3, 4, 5, 6, 8, 12]) for (const N of [300, 3000, 200000]) {
    els.vM.value = String(m); els.vN.value = String(N); PAGE.drawViews(); const w = K.walk(P, m, N), range = Math.max(w.x1 - w.x0, w.y1 - w.y0);
    // the terms, from the unrolled definition: the alternating sum of the primes modulo m
    let sum = 0; for (let n = 1; n <= N; n++) { sum = P[n] - sum; if (w.a[n] !== ((sum % m) + m) % m) assert.fail(`a(${n}) mod ${m}`); } checks++;
    // the place of the pen: ask the page's fourth picture at the spot where the footprint must be
    const sc = Math.min(492 / Math.max(w.x1 - w.x0, 2), 492 / Math.max(w.y1 - w.y0, 2)), at = n => [280 + (w.x[n] - (w.x0 + w.x1) / 2) * sc, 280 - (w.y[n] - (w.y0 + w.y1) / 2) * sc], from = N > 3000 ? 4999 : 1; let worst = 0;
    for (let n = 0; n <= N; n += from) { const [x, y] = at(n), r = PAGE.HOVER.v4(x, y); if (!r) assert.fail(`no term at footprint ${n}, m = ${m}`); worst = Math.max(worst, Math.hypot(r.x - x, r.y - y) / sc); const k = +strip(r.html.replace(/<br>/g, ' ')).match(/after step\D*([\d,]+)/)[1].replace(/,/g, ''); if (Math.hypot(w.x[k] - w.x[n], w.y[k] - w.y[n]) > 1e-5) assert.fail(`the chart names step ${k} at footprint ${n}, m = ${m}`); marks++; }
    ok(worst < 1e-5, `footprints modulo ${m}, ${N} terms: farthest ${worst} steps from the chart`);
    // seen from the front the world of the picture is the same drawing: one scale, only moved
    for (const [stretch, swing] of [[1, 1], [.3, 2.2]]) { const g = K.world(w, stretch, swing); ok(g.k > 0 && g.k * range <= 4 * swing + 1e-9 && g.f > 0, 'the walk fits'); for (let n = 1; n <= N; n += from) { const a = K.place(w, g, n - 1), b = K.place(w, g, n), [dx, dy] = K.step(w.a[n], m); if (Math.abs((b[0] - a[0]) / g.k - dx) > 1e-6 || Math.abs((b[1] - a[1]) / g.k - dy) > 1e-6 || !(b[2] < a[2])) assert.fail(`step ${n} in the picture, m = ${m}`); }
      // the crest of the snow goes through the footprints where it is finer than the steps, and stays below the path elsewhere
      const M = 1800, half = K.LONG / 2 + 3, c = K.crest(w, g, M, half); if (c.fine) for (let n = 1; n < N; n++) { const [x, y, z] = K.place(w, g, n), j = (half - z) / (2 * half) * M - .5, i = Math.floor(j), f = j - i, y1 = c.data[4 * i + 1] * (1 - f) + c.data[4 * i + 5] * f; if (Math.abs(y1 - y) > .35 * g.k) assert.fail(`snow at footprint ${n}: ${y1} against ${y}`); } checks++; }
  }
  console.log(`${marks.toLocaleString('en-US')} footprints found in the chart "As a walk"`);
  // colours: value, hidden bit, class of the prime, repeat of two steps before, strand, order
  { const N = 20000, w = K.walk(P, 4, N), c = k => K.classes(w, P, k), v = c('value'), b = c('bit'), q = c('prime'), r = c('repeat'), s = c('strand'), o = c('order'), Z = K.SLOT; let flips = 1, bad = 0;
    for (let n = 1; n <= N; n++) { if (P[n] % 4 === 3) flips++; if (v[n] !== w.a[n] || b[n] - Z.bit !== flips % 2 || q[n] - Z.prime !== P[n] % 4 || r[n] - Z.repeat !== +(n > 2 && (P[n] - P[n - 1]) % 4 === 0) || s[n] - Z.strand !== n % 2 || o[n] < Z.order || o[n] < o[n - 1]) bad++; }
    eq(bad, 0, 'colours of the steps');
    // the strands: odd n move sideways only, even n up and down only, and together they are the walk
    const O = K.walk(P, 4, N, 'odd'), E = K.walk(P, 4, N, 'even'); for (let n = 1; n <= N; n++) if (O.x[n] !== w.x[n] || O.y[n] || E.y[n] !== w.y[n] || E.x[n]) bad++; eq(bad, 0, 'the two strands'); }
  // the stretches that can be lit up, by brute force
  for (const [m, N] of [[4, 120], [4, 3000], [4, 200000], [3, 120], [3, 3000]]) { const w = K.walk(P, m, N), find = same => { let best = [1, 1], from = 1; for (let n = 2; n <= N; n++) { if (!same(n)) from = n; if (n - from > best[1] - best[0]) best = [from, n]; } return best; };
    if (m === 4) same(K.longest(w, P, 'run'), find(n => K.bit(w.a[n]) === K.bit(w.a[n - 1])), `longest run of the bit, ${N}`);
    const [a, b] = K.longest(w, P, 'repeat'); let good = true; for (let n = a + 2; n <= b; n++) if (w.a[n] !== w.a[n - 2]) good = false; let most = 0, len = 0; for (let n = 3; n <= N; n++) { len = w.a[n] === w.a[n - 2] ? len + 1 : 0; most = Math.max(most, len); } ok(good && b - a - 1 === most, `longest repeat modulo ${m}, ${N}: ${a} to ${b}`); }
  // walks by lot: same rule, classes kept with the given share; the fair share is 1/φ(m)
  for (const m of [3, 4, 5, 6, 8, 12]) { eq(K.units(m).length, S.phi(m)); const N = 200000, s = K.keepShare(P, m, N); let c = 0; for (let n = 3; n <= N; n++) if (S.mod(P[n] - P[n - 1], m) === 0) c++; ok(Math.abs(s - c / (N - 2)) < 1e-12 && s > .1 && s < .5, `kept classes modulo ${m}: ${s}`);
    const g = K.ghost(m, 3000, s, 7, 3000), h = K.ghost(m, 3000, s, 7, 3000); same(g, h, 'a lot is repeatable'); let odd = 0; for (let n = 1; n <= 3000; n++) if (Math.abs(Math.hypot(g[2 * n] - g[2 * n - 2], g[2 * n + 1] - g[2 * n - 1]) - 1) > 1e-3) odd++; eq(odd, 0, 'every step by lot is one unit'); }
  for (const m of [3, 4]) for (let v = 0; v < m; v++) { const [x, y] = K.step(v, m), d = K.direction(v, m); ok((x > .1) === d.includes('right') && (x < -.1) === d.includes('left') && (y > .1) === d.includes('up') && (y < -.1) === d.includes('down'), d); }
}
// ---------- ?limit= accepts 1e6, 1000000, 1,000,000 and 10^6 and takes the nearest offered option
{ const opts = ["1e7", "1e8", "2e8", "1e9"], pick = q => S.pickLimit(q, opts), J = JSON.stringify;
  ok(J(["1e7", "10000000", "10,000,000", "1e8", "100000000", "100,000,000", "2e8", "200000000", "200,000,000", "1e9", "1000000000", "1,000,000,000", "1", "1e15", "10^6", "1e6", "1000000", "1,000,000", "12000000"].map(pick)) === J(["1e7", "1e7", "1e7", "1e8", "1e8", "1e8", "2e8", "2e8", "2e8", "1e9", "1e9", "1e9", "1e7", "1e9", "1e7", "1e7", "1e7", "1e7", "1e7"]), '?limit picks the nearest option');
  ok(J([null, '', 'abc', '-5', '0', 'NaN', 'Infinity'].map(pick)) === J([null, null, null, null, null, null, null]), '?limit: garbage gives the default');
  ok(S.parseBound('1e6') === 1000000 && S.parseBound('10^6') === 1000000 && S.parseBound('1,000,000') === 1000000 && S.parseBound('2·10^8') === 200000000, 'parseBound');
  ok(J(opts) === J([...html.matchAll(/<select id="limit">(.*?)<\/select>/g)][0][1].match(/<option value="[^"]+"/g).map(o => o.slice(15, -1))), 'the options of the page'); }
// ---------- the page's own words, charts and scripts, byte for byte. Change these sums only together with a deliberate change of the text or the arithmetic.
{ const { createHash } = await import('node:crypto'), sha = s => createHash('sha256').update(s).digest('hex');
  eq(sha(shared), 'f362c2d3061fc32a572765a7d9264b4841c39c90156f0fc2f656c9dd21a1a93a', 'arithmetic of the sections');
  eq(sha(html.match(/<script>([\s\S]*?)<\/script>/g).map(s => s.slice(8, -9)).sort((a, b) => b.length - a.length)[0]), 'fea2d9bf7c0a03a71099381db58951c0df1f02ecd320179f6c6063461f81370c', 'script of the sections');
  eq(sha(html.slice(html.indexOf('<main>'), html.indexOf('</main>') + 7)), '630ec325dd6664eb42f26d65341de251122b83a645aff8dada6c93a38d0a09e2', 'words, tables and links of the sections');
  eq(sha(html.match(/<style>([\s\S]*?)<\/style>/)[1]), 'b347c54b0fab5a4e984474764d7e802b3d791362073235d00dca95055004c536', 'style of the plain page'); }
// ---------- the blocks of the picture: each parses and loads nothing from elsewhere
for (const id of ['sq-early', 'sq-math', 'sq-core', 'sq-figures', 'sq-panel', 'sq-scene', 'sq-start']) { const code = block(id); new vm.Script(code, { filename: id }); ok(!/https?:\/\/|\bimport\b\s*\(|fetch\(/.test(code), id); }
ok(!/<script[^>]+src=/.test(html), 'no outside script'); eq((html.match(/<div id="sq-stage"/g) || []).length, 1);
ok(html.match(/<meta name="description" content="([^"]*)"/)[1].length <= 160, 'length of the description');
console.log(`all ${checks} checks passed`);
