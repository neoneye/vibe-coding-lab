// Tests of the shared code in index.html: node blur/test.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const names = [...code.matchAll(/^(?:function|const|let) (\w+)/gm)].map((m) => m[1]);
const C = new Function(code + '\nreturn {' + [...new Set(names)].join(',') + '};')();

let failed = 0, count = 0;
const check = (name, ok, extra = '') => { count++; if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? '  ' + extra : ''}`); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const worst = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const R = C.rng(77);
const noise = (w, h, alpha) => { const p = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < p.length; i++) p[i] = i % 4 === 3 && !alpha ? 255 : Math.floor(R() * 256); return p; };

/* ---- Reference: the box blur on its own. The page must give the same bytes. ---- */
const reference = (() => {
  // In-place horizontal box blur using sliding window
  function horizontalBlur(r, g, b, a, w, h, radius, wrap) {
    if (radius === 0) return;

    const diam = radius * 2 + 1;
    const inv = 1.0 / diam;
    const tmpR = new Float32Array(w);
    const tmpG = new Float32Array(w);
    const tmpB = new Float32Array(w);
    const tmpA = new Float32Array(w);

    // Index helper: clamp or wrap
    const ix = wrap
      ? (k) => ((k % w) + w) % w
      : (k) => Math.min(Math.max(k, 0), w - 1);

    for (let y = 0; y < h; y++) {
      const row = y * w;

      // Compute initial window sum (centered at x=0)
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      for (let k = -radius; k <= radius; k++) {
        const idx = row + ix(k);
        sumR += r[idx];
        sumG += g[idx];
        sumB += b[idx];
        sumA += a[idx];
      }

      tmpR[0] = sumR * inv;
      tmpG[0] = sumG * inv;
      tmpB[0] = sumB * inv;
      tmpA[0] = sumA * inv;

      for (let x = 1; x < w; x++) {
        const addIdx = row + ix(x + radius);
        const remIdx = row + ix(x - radius - 1);

        sumR += r[addIdx] - r[remIdx];
        sumG += g[addIdx] - g[remIdx];
        sumB += b[addIdx] - b[remIdx];
        sumA += a[addIdx] - a[remIdx];

        tmpR[x] = sumR * inv;
        tmpG[x] = sumG * inv;
        tmpB[x] = sumB * inv;
        tmpA[x] = sumA * inv;
      }

      // Write back
      for (let x = 0; x < w; x++) {
        r[row + x] = tmpR[x];
        g[row + x] = tmpG[x];
        b[row + x] = tmpB[x];
        a[row + x] = tmpA[x];
      }
    }
  }

  // Rotate 90° clockwise: (x, y) in WxH → (H-1-y, x) in HxW
  function rotateCW(r, g, b, a, w, h) {
    const newW = h;
    const newH = w;
    const n = w * h;
    const nr = new Float32Array(n);
    const ng = new Float32Array(n);
    const nb = new Float32Array(n);
    const na = new Float32Array(n);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcIdx = y * w + x;
        const dstIdx = x * newW + (h - 1 - y);
        nr[dstIdx] = r[srcIdx];
        ng[dstIdx] = g[srcIdx];
        nb[dstIdx] = b[srcIdx];
        na[dstIdx] = a[srcIdx];
      }
    }

    return [nr, ng, nb, na, newW, newH];
  }

  // Rotate 90° counter-clockwise: (x, y) in WxH → (y, W-1-x) in HxW
  function rotateCCW(r, g, b, a, w, h) {
    const newW = h;
    const newH = w;
    const n = w * h;
    const nr = new Float32Array(n);
    const ng = new Float32Array(n);
    const nb = new Float32Array(n);
    const na = new Float32Array(n);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const srcIdx = y * w + x;
        const dstIdx = (w - 1 - x) * newW + y;
        nr[dstIdx] = r[srcIdx];
        ng[dstIdx] = g[srcIdx];
        nb[dstIdx] = b[srcIdx];
        na[dstIdx] = a[srcIdx];
      }
    }

    return [nr, ng, nb, na, newW, newH];
  }

  return (pixels, w, h, radius, iterations, wrapX, wrapY) => {
    // Work with separate channel arrays for easier manipulation during rotation
    let r = new Float32Array(w * h);
    let g = new Float32Array(w * h);
    let b = new Float32Array(w * h);
    let a = new Float32Array(w * h);

    // Unpack
    for (let i = 0; i < w * h; i++) {
      r[i] = pixels[i * 4];
      g[i] = pixels[i * 4 + 1];
      b[i] = pixels[i * 4 + 2];
      a[i] = pixels[i * 4 + 3];
    }

    let curW = w;
    let curH = h;

    for (let iter = 0; iter < iterations; iter++) {
      // Step 1: 1D horizontal blur (X-axis)
      horizontalBlur(r, g, b, a, curW, curH, radius, wrapX);

      // Step 2: Rotate 90° CW → dimensions swap
      [r, g, b, a, curW, curH] = rotateCW(r, g, b, a, curW, curH);

      // Step 3: 1D horizontal blur (effectively Y-axis in original orientation)
      horizontalBlur(r, g, b, a, curW, curH, radius, wrapY);

      // Step 4: Rotate 90° CCW → back to original dimensions
      [r, g, b, a, curW, curH] = rotateCCW(r, g, b, a, curW, curH);
    }

    // Pack back
    for (let i = 0; i < w * h; i++) {
      pixels[i * 4]     = Math.round(r[i]);
      pixels[i * 4 + 1] = Math.round(g[i]);
      pixels[i * 4 + 2] = Math.round(b[i]);
      pixels[i * 4 + 3] = Math.round(a[i]);
    }
    return pixels;
  };
})();

/* ---- The box blur ---- */
{
  let bad = 0, runs = 0;
  for (const [w, h] of [[1, 1], [7, 5], [40, 33], [64, 17], [3, 90]]) for (const radius of [0, 1, 2, 5, 13, 100]) for (const n of [1, 2, 3, 8]) for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const src = noise(w, h, runs % 2 === 0), a = reference(new Uint8ClampedArray(src), w, h, radius, n, !!x, !!y), p = C.cleanParams('box', { radius, iterations: n });
    runs++; if (!same(a, C.boxTurned(new Uint8ClampedArray(src), w, h, radius, n, !!x, !!y)) || !same(a, C.blurAll(src, w, h, 'box', p, !!x, !!y))) bad++;
  }
  check('box blur gives the bytes of the reference', bad === 0, `${runs} pictures, ${bad} differ`);
  const d = C.defaultsOf('box'); check('box starts at radius 5, one iteration, values as stored', d.radius === 5 && d.iterations === 1 && d.light === 0);
  const s = C.KINDS.box.params; check('box ranges: radius 0 to 100, iterations 1 to 8', s.radius[0] === 0 && s.radius[1] === 100 && s.iterations[0] === 1 && s.iterations[1] === 8);
  const src = noise(12, 9), steps = []; C.boxTurned(new Uint8ClampedArray(src), 12, 9, 2, 2, false, false, (it, st, r, g, b, a, W, H) => steps.push([it, st, W, H].join()));
  check('four steps per pass, turned in the middle', steps.join(' ') === '0,0,12,9 0,1,9,12 0,2,9,12 0,3,12,9 1,0,12,9 1,1,9,12 1,2,9,12 1,3,12,9');
}

/* ---- Stamps ---- */
{
  const sum = (K) => K.v.reduce((s, v) => s + v, 0); let bad = [];
  for (const k of Object.keys(C.ONE_STAMP)) for (const e of [0, 0.03, 0.5, 1]) { const p = C.defaultsOf(k); for (const n in p) { const s = C.KINDS[k].params[n]; if (e !== 0.03 && !(k === 'box' && n === 'radius' && e === 1)) p[n] = s[0] + (s[1] - s[0]) * e; } const K = C.kernelOf(k, C.cleanParams(k, p)); if (Math.abs(sum(K) - 1) > 1e-9 || K.v.some((v) => !(v >= 0)) || K.v.length !== (2 * K.rx + 1) * (2 * K.ry + 1)) bad.push(k + e); }
  check('every stamp adds up to 1 and has no negative weight', !bad.length, bad.join());
  for (let i = 0; i < 8; i++) { const K = C.kernelOf('lens', { ...C.defaultsOf('lens'), shape: i, turn: 17, rim: -40, hole: 30 }); if (Math.abs(sum(K) - 1) > 1e-9) bad.push(i); } check('all eight openings', !bad.length);
  { const K = C.kernelOf('lens', { ...C.defaultsOf('lens'), r: 20, shape: 6, rim: 0 }), N = 2 * K.rx + 1; let x0 = 99, x1 = -99, y0 = 99, y1 = -99; K.v.forEach((v, i) => { if (v > 0) { x0 = Math.min(x0, i % N - K.rx); x1 = Math.max(x1, i % N - K.rx); y0 = Math.min(y0, Math.floor(i / N) - K.ry); y1 = Math.max(y1, Math.floor(i / N) - K.ry); } }); check('the heart sits in the middle and fills the radius', Math.abs(x0 + x1) <= 1 && Math.abs(y0 + y1) <= 2 && Math.abs(Math.max(x1, y1) - 20) <= 1, [x0, x1, y0, y1].join()); }
  // the box stamp is what the box blur does to one point
  const n = 41, px = new Uint8ClampedArray(n * n * 4); for (let i = 3; i < px.length; i += 4) px[i] = 255; px.fill(255, (20 * n + 20) * 4, (20 * n + 20) * 4 + 3);
  const p = { radius: 2, iterations: 2, light: 0 }, K = C.kernelOf('box', p), o = C.blurAll(px, n, n, 'box', p, false, false); let m = 0;
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) m = Math.max(m, Math.abs(o[((20 + y) * n + 20 + x) * 4] - Math.round(255 * K.v[(y + K.ry) * (2 * K.rx + 1) + x + K.rx]))); check('box stamp = one point through the box blur', m === 0, `largest difference ${m}`);
  const s = C.kernelStats(C.kernelOf('box', { radius: 7, iterations: 3 })); check('spread of a box: sqrt(n r (r + 1) / 3)', Math.abs(s.sx - C.boxSigma(7, 3)) < 1e-9 && Math.abs(s.sx - Math.sqrt(3 * 7 * 8 / 3)) < 1e-9, s.sx.toFixed(4));
  const g = [1, 2, 3, 4].map((q) => C.bellGap(10, q)); check('more passes come closer to a bell', g[1] < g[0] && g[2] < g[1] && g[3] < g[2] && g[2] < 0.07, g.map((v) => (v * 100).toFixed(1) + ' %').join(', '));
  check('a hand gives the same path for the same number', same(C.kernelOf('shake', C.defaultsOf('shake')).v, C.kernelOf('shake', C.defaultsOf('shake')).v) && !same(C.kernelOf('shake', C.defaultsOf('shake')).v, C.kernelOf('shake', { ...C.defaultsOf('shake'), seed: 8 }).v));
}

/* ---- The quick way against the plain sum ---- */
{
  const w = 46, h = 31, src = noise(w, h);
  const slow = (K, light, wx, wy) => { const P = C.toPlanes(src, w, h, light, 0), out = new Uint8ClampedArray(w * h * 4), N = 2 * K.rx + 1; const r = new Float64Array(1), g = new Float64Array(1), b = new Float64Array(1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R0 = 0, G0 = 0, B0 = 0; for (let j = -K.ry; j <= K.ry; j++) for (let i = -K.rx; i <= K.rx; i++) { const q = K.v[(j + K.ry) * N + i + K.rx]; if (!q) continue; const o = C.place(y - j, h, wy) * w + C.place(x - i, w, wx); R0 += q * P.R[o]; G0 += q * P.G[o]; B0 += q * P.B[o]; } r[0] = R0; g[0] = G0; b[0] = B0; C.writeRow(out, (y * w + x) * 4, 1, r, g, b, null, light); } return out; };
  for (const [k, q] of [['lens', { r: 6.5, shape: 3, turn: 20, rim: 60, hole: 20 }], ['lens', { r: 5, shape: 6, squeeze: 60 }], ['motion', { len: 21, angle: 33, bend: 80, fade: 60 }], ['shake', { size: 16 }], ['gauss', { sigma: 2.3, tall: 60, light: 1 }]]) {
    const p = C.cleanParams(k, { ...q, glow: 0 }); let m = 0; for (const [wx, wy] of [[false, false], [true, true], [true, false]]) m = Math.max(m, worst(slow(C.kernelOf(k, p), 1, wx, wy), C.blurAll(src, w, h, k, p, wx, wy))); check(`${k}: running sums agree with the plain sum`, m <= 1, `largest difference ${m} of 255`);
  }
  let bad = []; for (const k of Object.keys(C.IN_BANDS)) { const p = C.scaleParams(k, C.defaultsOf(k), 0.3), a = C.blurAll(src, w, h, k, p, true, false), b = new Uint8ClampedArray(a.length); for (let y = 0; y < h; y += 7) b.set(C.blurBand(src, w, h, k, p, true, false, y, Math.min(h, y + 7)), y * w * 4); if (!same(a, b)) bad.push(k); } check('work cut in strips gives the same picture', !bad.length, bad.join());
}

/* ---- All kinds ---- */
{
  const w = 60, h = 44, flat = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < flat.length; i += 4) flat.set([180, 90, 33, 255], i); let bad = [], still = [], soft = [];
  const src = noise(w, h, true), zero = { box: { radius: 0 }, gauss: { sigma: 0 }, lens: { r: 0 }, motion: { len: 0 }, shake: { size: 0 }, zoom: { amount: 0 }, spin: { amount: 0 }, tilt: { r: 0 } };
  for (const k of C.KIND_IDS) { const p = { ...C.defaultsOf(k), glow: 0 }; if (worst(flat, C.blurAll(flat, w, h, k, p, false, false)) > 1 || worst(flat, C.blurAll(flat, w, h, k, p, true, true)) > 1) bad.push(k); if (C.blurAll(src, w, h, k, p, false, true).length !== src.length) soft.push(k); if (zero[k]) { const n = noise(w, h); if (worst(n, C.blurAll(n, w, h, k, { ...p, ...zero[k] }, false, false)) > 0) still.push(k); } }
  check('an even colour stays that colour under every blur', !bad.length, bad.join()); check('strength 0 changes nothing', !still.length, still.join()); check('see-through pictures pass through every kind', !soft.length);
  const q = C.toPlanes(Uint8ClampedArray.from({ length: 1024 }, (_, i) => i % 4 === 3 ? 255 : i >> 2), 256, 1, 1, 0), o = new Uint8ClampedArray(1024); C.writeRow(o, 0, 256, q.R, q.G, q.B, null, true); check('values to light and back: all 256 return', o.every((v, i) => i % 4 === 3 || v === i >> 2));
  // half white, half black: as light the middle is 188, as stored 128
  const e = new Uint8ClampedArray(20 * 4); for (let i = 0; i < 20; i++) e.set(i % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], i * 4); const L = C.blurAll(e, 20, 1, 'gauss', { sigma: 3, tall: 100, light: 1 }, true, true)[40], D = C.blurAll(e, 20, 1, 'gauss', { sigma: 3, tall: 100, light: 0 }, true, true)[40]; check('black and white mixed: 188 as light, 128 as stored', Math.abs(L - 188) <= 1 && Math.abs(D - 128) <= 1, `${L}, ${D}`);
  const m = C.blurAll(noise(w, h), w, h, 'mosaic', { size: 10, shape: 0, light: 0 }, false, false); let one = true; for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) if (m[(y * w + x) * 4] !== m[0]) one = false; check('a mosaic cell has one colour', one);
  const t = C.defaultsOf('tilt'); check('tilt: sharp at its centre, full blur far away', C.tiltAt(t, 1200, 800, 600, 464) === 0 && C.tiltAt(t, 1200, 800, 600, 0) === 1);
  const n = noise(w, h), z = C.blurAll(n, w, h, 'tilt', { ...t, r: 6 }, false, false), row = Math.round(h * 0.58); check('tilt leaves the sharp strip as it was', same(n.slice(row * w * 4, (row + 1) * w * 4), z.slice(row * w * 4, (row + 1) * w * 4)));
}

/* ---- Use and place ---- */
{
  const w = 30, h = 20, s = noise(w, h), b = C.blurAll(s, w, h, 'box', C.defaultsOf('box'), false, false), o = (x) => ({ mode: 'blur', amount: 100, grain: 0, area: { ...C.AREA0 }, ...x });
  check('plain mix returns the blur itself', same(C.composite(s, b, w, h, o()), b)); check('mix 0 returns the picture', same(C.composite(s, b, w, h, o({ amount: 0 })), s)); check('sharpen 0 returns the picture', same(C.composite(s, b, w, h, o({ mode: 'sharpen', amount: 0 })), s));
  const A = { ...C.AREA0, shape: 'rect', x: 50, y: 50, w: 40, h: 40, feather: 0 }, i = C.composite(s, b, w, h, o({ area: A })), u = C.composite(s, b, w, h, o({ area: { ...A, outside: 1 } })), mid = (10 * w + 15) * 4;
  check('inside only, outside only', i[mid] === b[mid] && i[0] === s[0] && u[mid] === s[mid] && u[0] === b[0]);
  const c = C.composite(s, b, w, h, o({ area: { ...A, fill: 'cover', colour: '#102030' } })); let clean = true; for (let y = 6; y < 14; y++) for (let x = 9; x < 21; x++) { const q = (y * w + x) * 4; if (c[q] !== 16 || c[q + 1] !== 32 || c[q + 2] !== 48) clean = false; } check('filled area holds nothing of the picture', clean);
}

/* ---- Links and saved settings ---- */
{
  const s = C.freshState(); s.kind = 'spin'; s.p.spin.cx = 31.5; s.wrapY = true; s.mode = 'sharpen'; s.amt.sharpen = 220; s.grain = 7; s.area = { ...C.AREA0, shape: 'oval', x: 20, outside: 1, colour: '#abcdef' }; s.sample = 'town';
  const t = C.fromLink(C.toLink(s), C.freshState()); check('a link gives the same settings back', JSON.stringify(t) === JSON.stringify(s), C.toLink(s));
  check('a strange link or store does no harm', C.fromLink('kind=nothing') === null && C.fromLink('kind=box&radius=9999&iterations=abc', null).p.box.radius === 100 && C.cleanState({ kind: 7, p: 'x', area: { shape: '<b>' } }).kind === 'lens' && C.fromLink('kind=box&radius=9999&iterations=abc', null).p.box.iterations === 1);
}

console.log(failed ? `\n${failed} of ${count} failed` : `\nall ${count} passed`);
process.exit(failed ? 1 : 0);
