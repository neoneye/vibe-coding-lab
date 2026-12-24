import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const m = html.match(/<script id="physics-core">([\s\S]*?)<\/script>/);
assert.ok(m, 'physics-core script block found');
const module = { exports: {} };
new Function('module', m[1])(module);
const P = module.exports;
assert.ok(P && P.slitSources, 'Physics exported');

const H = 480, CY = 240, BARRIER_X = 280, SCREEN_X = 700, PER_SLIT = 9;
const L = SCREEN_X - BARRIER_X; // 420

function params(over = {}) {
  return Object.assign({ slitCount: 2, sep: 100, widths: [10, 10, 10], midPos: 0, barrierX: BARRIER_X, cy: CY, perSlit: PER_SLIT }, over);
}

function groupYs(srcs, slit) { return srcs.filter(q => q.slit === slit).map(q => q.y); }
function center(ys) { return ys.reduce((a, b) => a + b) / ys.length; }
function span(ys) { return Math.max(...ys) - Math.min(...ys); }

// --- slitSources geometry: 2 slits ---
{
  const s = P.slitSources(params());
  assert.equal(s.length, 2 * PER_SLIT, 'two slits x perSlit sources');
  assert.ok(Math.abs(center(groupYs(s, 0)) - (CY - 50)) < 1e-9, 'slit A centered at cy-sep/2');
  assert.ok(Math.abs(center(groupYs(s, 1)) - (CY + 50)) < 1e-9, 'slit B centered at cy+sep/2');
  assert.ok(span(groupYs(s, 0)) <= 10 + 1e-9, 'sources span slit width');
  assert.ok(s.every(q => q.x === BARRIER_X), 'sources sit on the barrier');
  const one = P.slitSources(params({ slitCount: 1 }));
  assert.equal(one.length, PER_SLIT, 'single slit source count');
  assert.ok(one.every(q => q.slit === 0), 'single slit uses slot 0');
  assert.ok(Math.abs(center(groupYs(one, 0)) - CY) < 1e-9, 'single slit centered at cy');
}

// --- slitSources geometry: 3 slits, per-slit widths, midPos ---
{
  const widths = [6, 10, 20];
  const s0 = P.slitSources(params({ slitCount: 3, widths, midPos: 0 }));
  assert.equal(s0.length, 3 * PER_SLIT, 'three slits x perSlit sources');
  assert.ok(Math.abs(center(groupYs(s0, 0)) - (CY - 50)) < 1e-9, 'top slit at cy-sep/2');
  assert.ok(Math.abs(center(groupYs(s0, 1)) - CY) < 1e-9, 'midPos 0: middle slit at cy');
  assert.ok(Math.abs(center(groupYs(s0, 2)) - (CY + 50)) < 1e-9, 'bottom slit at cy+sep/2');
  assert.ok(Math.abs(span(groupYs(s0, 0)) - 6) < 1e-9, 'top slit width respected');
  assert.ok(Math.abs(span(groupYs(s0, 1)) - 10) < 1e-9, 'middle slit width respected');
  assert.ok(Math.abs(span(groupYs(s0, 2)) - 20) < 1e-9, 'bottom slit width respected');

  // midPos -1: middle slit adjacent to top slit (2 px wall between edges)
  const sT = P.slitSources(params({ slitCount: 3, widths, midPos: -1 }));
  const expTop = (CY - 50) + (6 + 10) / 2 + 2;
  assert.ok(Math.abs(center(groupYs(sT, 1)) - expTop) < 1e-9, `midPos -1: middle adjacent to top (${expTop})`);

  // midPos +1: middle slit adjacent to bottom slit
  const sB = P.slitSources(params({ slitCount: 3, widths, midPos: 1 }));
  const expBot = (CY + 50) - (20 + 10) / 2 - 2;
  assert.ok(Math.abs(center(groupYs(sB, 1)) - expBot) < 1e-9, `midPos +1: middle adjacent to bottom (${expBot})`);

  // midPos -0.5: halfway between center and adjacent-to-top
  const sH = P.slitSources(params({ slitCount: 3, widths, midPos: -0.5 }));
  assert.ok(Math.abs(center(groupYs(sH, 1)) - (CY + expTop) / 2) < 1e-9, 'midPos interpolates linearly');

  // cramped geometry: offsets clamp to zero instead of crossing
  const sC = P.slitSources(params({ slitCount: 3, sep: 30, widths: [24, 24, 24], midPos: -1 }));
  assert.ok(center(groupYs(sC, 1)) <= CY + 1e-9, 'cramped: middle never crosses past center');
}

// --- field symmetry about cy (2 slits) ---
{
  const s = P.slitSources(params());
  const k = 2 * Math.PI / 12;
  const up = P.fieldAt(s, k, SCREEN_X, CY - 77);
  const dn = P.fieldAt(s, k, SCREEN_X, CY + 77);
  const sum = f => (f.re[0] + f.re[1] + f.re[2]) ** 2 + (f.im[0] + f.im[1] + f.im[2]) ** 2;
  assert.ok(Math.abs(sum(up) - sum(dn)) / (sum(up) + sum(dn)) < 1e-6, 'intensity symmetric about cy');
}

// --- 3 slits symmetric config: screen intensity symmetric ---
{
  const s = P.slitSources(params({ slitCount: 3, midPos: 0 }));
  const I = P.screenIntensity(s, 2 * Math.PI / 12, SCREEN_X, H, true);
  for (const off of [33, 77, 120]) {
    const a = I[CY - off], b = I[CY + off - 1]; // I[y] sampled at y+0.5: mirror of CY-off is CY+off-1
    assert.ok(Math.abs(a - b) / (a + b) < 0.02, `3-slit intensity symmetric at ±${off}`);
  }
}

// --- coherent: central max + fringe spacing ~ lambda*L/d ---
{
  const lambda = 12, d = 100;
  const s = P.slitSources(params({ sep: d }));
  const I = P.screenIntensity(s, 2 * Math.PI / lambda, SCREEN_X, H, true);
  const peaks = P.findPeaks(I).filter(y => Math.abs(y - CY) < 135);
  assert.ok(peaks.length >= 4, `enough central peaks (got ${peaks.length})`);
  const best = peaks.reduce((a, b) => (I[a] > I[b] ? a : b));
  assert.ok(Math.abs(best - CY) < 6, 'brightest central fringe at cy');
  const gaps = peaks.slice(1).map((p, i) => p - peaks[i]);
  const mean = gaps.reduce((a, b) => a + b) / gaps.length;
  const expected = lambda * L / d; // 50.4
  assert.ok(Math.abs(mean - expected) / expected < 0.15,
    `fringe spacing ${mean.toFixed(1)} within 15% of ${expected.toFixed(1)}`);
}

// --- which-path (incoherent) kills fringe visibility, 2 and 3 slits ---
{
  const k = 2 * Math.PI / 12;
  const vis = I => {
    let mx = 0, mn = Infinity;
    for (let y = CY - 100; y <= CY + 100; y++) { mx = Math.max(mx, I[y]); mn = Math.min(mn, I[y]); }
    return (mx - mn) / (mx + mn);
  };
  for (const slitCount of [2, 3]) {
    const s = P.slitSources(params({ slitCount }));
    const co = P.screenIntensity(s, k, SCREEN_X, H, true);
    const inc = P.screenIntensity(s, k, SCREEN_X, H, false);
    assert.ok(vis(co) > 0.7, `${slitCount}-slit coherent visibility high (${vis(co).toFixed(2)})`);
    assert.ok(vis(inc) < 0.2, `${slitCount}-slit incoherent visibility low (${vis(inc).toFixed(2)})`);
  }
}

// --- CDF + sampling ---
{
  const s = P.slitSources(params());
  const I = P.screenIntensity(s, 2 * Math.PI / 12, SCREEN_X, H, true);
  const cdf = P.buildCDF(I);
  assert.ok(Math.abs(cdf[H - 1] - 1) < 1e-9, 'CDF ends at 1');
  for (let y = 1; y < H; y++) assert.ok(cdf[y] >= cdf[y - 1], 'CDF monotonic');
  let seed = 42;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  let sum = 0; const N = 20000;
  for (let i = 0; i < N; i++) sum += P.sampleIndex(cdf, rand());
  assert.ok(Math.abs(sum / N - CY) < 10, `sample mean ${(sum / N).toFixed(1)} near cy (symmetric P)`);
}

console.log('all physics tests passed');

// ===== the engine of the 3D view =====
const m2 = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
assert.ok(m2, 'shared-code script block found');
const mod2 = { exports: {} };
new Function('module', 'Physics', m2[1])(mod2, P);
const S = mod2.exports;
const cfg = (o = {}) => S.clean({ ...S.DEFAULTS, ...o });
const close = (a, b, e, msg) => assert.ok(Math.abs(a - b) <= e, `${msg}: ${a} vs ${b}`);
const contrast = (I, r = 60) => { let a = 0, b = Infinity; for (let y = CY - r; y < CY + r; y++) { a = Math.max(a, I[y]); b = Math.min(b, I[y]); } return (a - b) / (a + b); };

// --- a wider slit counts for more; equal widths give the plain numbers ---
{
  const w = P.slitSources(params({ widths: [8, 24] }));
  close(w[0].a, 0.5, 1e-12, 'narrow slit weight'); close(w[9].a, 1.5, 1e-12, 'wide slit weight');
  assert.ok(P.slitSources(params()).every(q => q.a === 1), 'equal slits weigh 1');
}
// --- both engines agree wherever the plain page can go ---
for (const o of [{}, { slits: 1 }, { slits: 3, midPos: 0.4, w1: 6, w2: 9, w3: 18 }, { lambda: 9, sep: 140, w1: 20 }]) {
  const s = cfg(o), r = S.compute(s);
  const src = P.slitSources({ slitCount: s.slits, sep: s.sep, widths: s.slits === 1 ? [s.w2] : s.slits === 2 ? [s.w1, s.w3] : [s.w1, s.w2, s.w3], midPos: s.midPos, barrierX: BARRIER_X, cy: CY, perSlit: 9 });
  const a = P.screenIntensity(src, 2 * Math.PI / s.lambda, SCREEN_X, H, true), b = P.screenIntensity(src, 2 * Math.PI / s.lambda, SCREEN_X, H, false);
  for (let y = 0; y < H; y += 7) { close(r.coh[y], a[y], 1e-9, 'coherent'); close(r.inc[y], b[y], 1e-9, 'incoherent'); }
}
// --- half a turn of phase swaps bright and dark; a full turn changes nothing ---
{
  const a = S.compute(cfg()).coh, b = S.compute(cfg({ phase: 180 })).coh, c = S.compute(cfg({ phase: 360 })).coh;
  assert.ok(b[CY] < 0.02 * a[CY], 'dark centre at 180 degrees');
  for (let y = 0; y < H; y += 5) close(c[y], a[y], 1e-9, '360 degrees');
}
// --- a wide source and a short wave train blur the fringes; the blur never makes them stronger ---
{
  let last = 1;
  for (const spread of [0, 1, 2, 4]) { const s = cfg({ spread }), q = S.sharpness(s, S.compute(s)); assert.ok(q <= last + 1e-9, 'spread ' + spread); last = q; }
  assert.ok(last < 0.05, 'a very wide source leaves no fringes');
  // for a Gaussian spread the fringes keep exp(-(k d sigma)^2 / 2)
  const s = cfg({ spread: 1 }), x = 2 * Math.PI / 16 * 90 * Math.PI / 180;
  close(S.sharpness(s, S.compute(s)), Math.exp(-x * x / 2), 0.02, 'spread law');
  const t = S.compute(cfg({ train: 2 })), full = S.compute(cfg());
  assert.ok(contrast(t.coh, 42) > 0.8, 'the middle fringe survives a short train');
  const side = I => { let a = 0, b = 9; for (let y = CY + 120; y < CY + 210; y++) { a = Math.max(a, I[y] / t.inc[y]); b = Math.min(b, I[y] / t.inc[y]); } return (a - b) / (a + b); };
  assert.ok(side(t.coh) < 0.8 * side(full.coh), 'the outer fringes fade first');
}
// --- looking: V^2 + D^2 = 1 ---
{
  for (const D of [0, 0.3, 0.8, 1]) close(S.fringeFactor(D) ** 2 + D * D, 1, 1e-12, 'duality');
  const s = cfg({ mode: 'look', look: 0.8 }), r = S.compute(s), p = S.pattern(s, r);
  close(contrast(p, 40) / contrast(r.coh, 40), 0.6, 0.03, 'D 0.8 leaves 60 % of the fringes');
}
// --- the eraser: sorted piles have fringes, the whole pile never does ---
{
  const r = S.compute(cfg({ mode: 'eraser' })), [plus, minus, top, bottom] = S.sorted(r);
  for (let y = 0; y < H; y++) { close(plus[y] + minus[y], top[y] + bottom[y], 1e-9, 'same total'); assert.ok(minus[y] > -1e-9, 'no negative chance'); }
  assert.ok(contrast(plus) > 0.9 && contrast(minus) > 0.9 && contrast(r.inc) < 0.3, 'fringes only after sorting');
  assert.ok(plus[CY] > 50 * minus[CY], '+ is bright where - is dark');
  const u = S.rng(5), cdf = P.buildCDF(r.inc), A = new Float64Array(96), B = new Float64Array(96);
  for (let i = 0; i < 30000; i++) { const y = P.sampleIndex(cdf, u()); (S.partnerAnswer(r, y, 'erase', u()) ? B : A)[y / 5 | 0]++; }
  const t = S.histogram(plus, 96), n = S.sum(A); let chi = 0, dof = 0;
  for (let b = 0; b < 96; b++) if (t[b] * n > 5) { chi += (A[b] - t[b] * n) ** 2 / (t[b] * n); dof++; }
  assert.ok(chi / dof < 1.6, `drawn answers follow the curve (chi2/dof ${(chi / dof).toFixed(2)})`);
}
// --- counting: the fit finds the fringes that are there, and the evidence points the right way ---
for (const D of [0, 0.7, 1]) {
  const s = cfg({ mode: 'look', look: D }), r = S.compute(s), cdf = P.buildCDF(S.pattern(s, r)), u = S.rng(11), bins = new Float64Array(96);
  for (let i = 0; i < 8000; i++) bins[P.sampleIndex(cdf, u()) / 5 | 0]++;
  const f = S.fitFringes(bins, r.coh, r.inc);
  close(f.g, S.fringeFactor(D), Math.max(0.03, 4 * f.err), 'fringe share at D ' + D);
  const e = S.evidence(bins, r.coh, r.inc);
  assert.ok(D === 0 ? e > 50 : D === 1 ? e < -50 : true, 'evidence at D ' + D + ': ' + e.toFixed(0));
}
// --- more slits: sharper lines at the same places ---
{
  const width = n => { const I = S.compute(cfg({ slits: n, w1: 6, w2: 6, w3: 6, focus: true })).coh; let c = 0; for (let y = CY - 60; y < CY + 60; y++) if (I[y] > I[CY] / 2) c++; return c; };
  assert.ok(width(7) < width(5) && width(5) < width(3), 'lines get narrower with more slits');
  // with the lens, seven slits put a line at the grating angle: sin = lambda / pitch
  const s7 = cfg({ slits: 7, w1: 6, w2: 6, w3: 6, focus: true, lambda: 12, sep: 100 }), I7 = S.compute(s7).coh, pk = P.findPeaks(I7).filter(y => I7[y] > 0.4 * I7[CY]);
  const want = S.CY + 420 * Math.tan(Math.asin(12 / 50)); assert.ok(pk.some(y => Math.abs(y - want) < 6), `grating line at ${want.toFixed(0)}: ${pk}`);
  for (const n of [5, 7]) for (const sep of [40, 160]) { const L = S.layout(cfg({ slits: n, sep })); assert.ok(L[0].c - L[0].w / 2 > 10 && L.every((q, i) => !i || q.c - q.w / 2 > L[i - 1].c + L[i - 1].w / 2 + 1), 'slits fit'); }
}
// --- white light: the middle is white, the edges are coloured ---
{
  const r = S.compute(cfg({ kind: 'light', white: true })); assert.equal(r.bands.length, 9);
  const at = y => r.bands.map(b => b.coh[y] / b.inc[y]);
  assert.ok(Math.min(...at(CY)) > 1.9, 'all colours meet in the middle');
  const e = at(CY + 62); assert.ok(Math.max(...e) - Math.min(...e) > 1, 'they part further out');
}
// --- real sizes against published numbers ---
{
  const K = S.KINDS;
  close(S.energyEV(K.electron.mass, S.speedOf(K.electron.mass, 50e-12)), 600, 5, 'electrons: 50 pm at 600 eV (Bach 2013)');
  close(S.speedOf(K.c60.mass, 2.5e-12), 220, 4, 'C60: 2.5 pm at 220 m/s (Arndt 1999)');
  close(S.fringeSpacing(1.03e-10, 0.64, 8e-6) * 1e6, 8.2, 0.1, 'helium fringes in micrometres (Carnal 1991)');
  assert.ok(S.matterWave(4, 1) < 2e-34, 'a cat hardly waves');
}
// --- links and sliders ---
{
  const s = cfg({ kind: 'c60', slits: 7, lambda: 11, mode: 'look', look: 0.35, names: true, rate: 1200 });
  assert.deepEqual(S.decode('#' + S.encode(s)), s); assert.equal(S.encode(cfg()), '');
  assert.deepEqual(S.decode('slits=99&lambda=abc&kind=dog&nonsense=1'), cfg({ slits: 2 }));
  assert.equal(cfg({ mode: 'eraser', slits: 3 }).slits, 2); assert.equal(cfg({ slits: 1, mode: 'look' }).mode, 'none');
  for (const r of [0, 60, 300, 1000, 5000]) close(S.rateFromSlider(S.sliderFromRate(r)), r, Math.max(1, r * 0.01), 'rate');
}
console.log('all engine tests passed');
