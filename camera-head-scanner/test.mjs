// Runs the scanning pipeline embedded in index.html (<script id="shared-code">) in Node.
// Usage: node test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
assert.ok(m, 'shared-code script block found');
const module = { exports: {} };
new Function('module', m[1])(module);
const H = module.exports;
let n = 0;
const test = (name, fn) => { const t0 = Date.now(); fn(); n++; console.log('ok', name, `(${Date.now() - t0} ms)`); };
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} vs ${b}`);
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

test('angle helpers', () => {
  assert.equal(H.wrap360(-30), 330); assert.equal(H.angDiff(10, 350), 20); assert.equal(H.angDiff(350, 10), -20);
  near(H.circMean([350, 10], [1, 1]), 0, 1e-9);
});

test('yaw from pose landmarks matches the turning convention, all the way round', () => {
  for (let th = 0; th < 360; th += 15) {
    const { lm2, lm3 } = H.syntheticPose(th);
    const y = H.yawFromPose(lm2, lm3);
    near(H.angDiff(y.shoulder, th), 0, 1e-6, 'shoulder ' + th);
    near(H.angDiff(y.ear, th), 0, 1e-6, 'ear ' + th);
    near(H.angDiff(y.nose, th), 0, 1e-6, 'nose ' + th);
    assert.equal(y.frontal, H.angDiff(th, 0) === 0 || Math.abs(H.angDiff(th, 0)) < 5, 'frontal only facing the camera at ' + th);
  }
  // A nose turned to image right is positive yaw.
  assert.ok(H.syntheticPose(30).lm2[0].x > 0.5);
});

// A realistic two-turn spin: uneven speed, noisy estimates, left/right swaps seen from behind,
// dropped frames. Returns the tracker plus the true yaw per record.
function simulateSpin({ seed = 1, dur = 32, flipRate = 0.25, noise = 7 } = {}) {
  const r = rng(seed), tr = new H.YawTracker(), truth = [];
  for (let t = 0; t <= dur; t += 1 / 30) {
    const u = t / dur, th = 720 * (u - Math.sin(2 * Math.PI * u) * 0.08 / Math.PI) + 4 * Math.sin(t * 3);  // speed varies
    let meas = null;
    if (r() > 0.08) {
      const back = Math.cos(th * Math.PI / 180) < -0.2;
      const { lm2, lm3 } = H.syntheticPose(th, { flipLR: back && r() < flipRate });
      const y = H.yawFromPose(lm2, lm3);
      meas = { est: H.wrap360(y.est + (r() - 0.5) * 2 * noise), frontal: y.frontal };
    }
    tr.update(t, meas);
    truth.push(th);
  }
  return { tr, truth };
}

test('yaw tracker + frontal anchors follow a noisy 720° spin', () => {
  for (const seed of [1, 2, 3]) {
    const { tr, truth } = simulateSpin({ seed });
    const corr = H.anchorCorrection(tr.records);
    assert.ok(corr.anchors.length >= 3, 'anchors at 0, 360 and 720: ' + corr.anchors.map((a) => a.target));
    let maxErr = 0;
    tr.records.forEach((rec, i) => { maxErr = Math.max(maxErr, Math.abs(corr.yaw(rec.t, rec.U) - truth[i])); });
    assert.ok(maxErr < 12, `seed ${seed}: max yaw error ${maxErr.toFixed(1)}°`);
    near(corr.yaw(tr.records.at(-1).t, tr.records.at(-1).U), truth.at(-1), 6, 'ends facing forward after two turns');
    near(truth.at(-1), 720, 5);
  }
});

test('the tracker learns either spin direction', () => {
  const tr = new H.YawTracker();
  for (let t = 0; t <= 10; t += 1 / 30) { const th = -36 * t; const { lm2, lm3 } = H.syntheticPose(th); tr.update(t, { est: H.yawFromPose(lm2, lm3).est }); }
  near(tr.U, -360, 6); assert.equal(tr.dir, -1);
});

test('view selection keeps the steadiest frame per bin and pass', () => {
  const frames = [{ yaw: 10.5, speed: 30 }, { yaw: 11, speed: 10 }, { yaw: 371, speed: 50 }, { yaw: 2, speed: 5 }, { yaw: null, speed: 0 }];
  const v = H.selectViews(frames, 2);
  assert.deepEqual(v.map((f) => f.yaw), [2, 11, 371]);
  // Counter-clockwise spins have negative yaw; passes still split at one turn.
  assert.deepEqual(H.selectViews([{ yaw: -11, speed: 1 }, { yaw: -370, speed: 1 }, { yaw: -11.5, speed: 0 }], 2).map((f) => f.yaw), [-11.5, -370]);
});

test('mask clean-up keeps the head blob only', () => {
  const S2 = 20, m = new Uint8Array(S2 * S2);
  for (let y = 2; y < 12; y++) for (let x = 6; x < 14; x++) m[y * S2 + x] = 1;  // head
  m[18 * S2 + 1] = m[18 * S2 + 2] = 1;                                        // a hand in the corner
  const k = H.keepComponent(m, S2, 10, 5);
  assert.equal(k.reduce((s, x) => s + x, 0), 80); assert.equal(k[18 * S2 + 1], 0);
  assert.equal(H.keepComponent(new Uint8Array(4), 2, 0, 0).reduce((s, x) => s + x, 0), 0);
});

const S = 96;
const synViews = (count, jitter = 0, seed = 7) => {
  const r = rng(seed), views = [];
  for (let k = 0; k < count; k++) {
    const theta = (720 * k) / count, err = (r() - 0.5) * 2 * jitter;
    // The crop drifts: axis anywhere near the middle, crown a few pixels down.
    const img = H.renderSynthetic(theta + err, S, S, { cx: S / 2 + (r() - 0.5) * 10, top: (r() - 0.5) * 4 + 2 });
    views.push({ theta, ...img });
  }
  return views;
};

test('synthetic render: nose to image right at +90°, silhouettes align on the cranium', () => {
  const front = H.renderSynthetic(0, S, S), side = H.renderSynthetic(90, S, S);
  const extent = (mask, row) => { let lo = S, hi = -1; for (let u = 0; u < S; u++) if (mask[row * S + u]) { lo = Math.min(lo, u); hi = Math.max(hi, u); } return [lo, hi]; };
  const noseRow = Math.round(80 * S / 160);
  const [l, r] = extent(side.mask, noseRow);
  assert.ok(r - S / 2 > S / 2 - l, 'profile sticks out to the right');
  const ref = H.silhouetteRef(front.mask, S, S);
  near(ref.cx, S / 2, 1); near(ref.top, 2 * S / 160, 2);
  const ref2 = H.silhouetteRef(H.renderSynthetic(90, S, S, { cx: 40 }).mask, S, S);
  // The cranium sits 6/160 of the crop behind the turning axis, so in profile its centre is that far off.
  near(ref2.cx, 40 - 6 * S / 160, 1.5, 'cranium centre in profile');
});

test('carving the synthetic head reproduces its volume (two passes, drifting crops)', () => {
  const views = synViews(180, 0);
  const rec = H.reconstruct(views, { W: S, H: S, N: 64 });
  const { dims: { nx, ny, nz }, step, origin } = rec.carved;
  let inter = 0, uni = 0;
  for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const X = origin.x + ix * step, Y = origin.y + iy * step, Z = origin.z + iz * step;
    // The reconstruction is centred on the cranium (Z offset) with Y = 0 at the crown.
    const k = S / 160, Yt = Y + 2 * k, Zt = Z - 6 * k;
    const a = rec.occ[(iy * nz + iz) * nx + ix] === 1, b = H.synInside(X, Yt, Zt, S, S) && Yt < S - 4;
    if (a && b) inter++; if (a || b) uni++;
  }
  const iou = inter / uni;
  assert.ok(iou > 0.85, 'IoU ' + iou.toFixed(3));
  assert.ok(rec.indices.length > 3000, 'a real mesh: ' + rec.indices.length / 3 + ' triangles');
  assert.ok(H.meshVolume(rec.positions, rec.indices) > 0, 'triangles face outward');
});

test('colour lands on the right side (left hair green, right hair purple, face skin)', () => {
  const rec = H.reconstruct(synViews(120, 0), { W: S, H: S, N: 56 });
  let gL = 0, pL = 0, gR = 0, pR = 0, skin = 0, skinN = 0;
  const p = rec.positions, c = rec.colors;
  for (let i = 0; i < p.length / 3; i++) {
    const X = p[3 * i], Y = p[3 * i + 1], Z = p[3 * i + 2], r = c[3 * i], g = c[3 * i + 1], b = c[3 * i + 2];
    if (Y < 0.3 * S && Z < 0) { if (X > 0.15 * S) { gL += g; pL += (r + b) / 2; } if (X < -0.15 * S) { gR += g; pR += (r + b) / 2; } }
    if (Z > 0.18 * S && Y > 0.5 * S && Y < 0.62 * S) { skin += r - b; skinN++; }
  }
  assert.ok(gL > pL, 'left side hair is green'); assert.ok(pR > gR, 'right side hair is purple');
  assert.ok(skinN > 0 && skin / skinN > 0.15, 'face is skin coloured');
});

test('redundancy: a few broken masks do not dent the head', () => {
  const views = synViews(180, 0);
  for (const k of [10, 50, 90, 130]) views[k].mask.fill(0, 0, (S * S) >> 1);  // top half missing
  views.forEach((v) => { v.top = undefined; });
  const good = H.reconstruct(synViews(180, 0), { W: S, H: S, N: 48 }), bad = H.reconstruct(views, { W: S, H: S, N: 48 });
  const count = (o) => o.reduce((s, x) => s + x, 0);
  near(count(bad.occ) / count(good.occ), 1, 0.03);
});

test('exports', () => {
  const rec = H.reconstruct(synViews(60, 0), { W: S, H: S, N: 32 });
  const obj = H.toOBJ(rec, 2), ply = H.toPLY(rec, 2);
  const nv = rec.positions.length / 3, nf = rec.indices.length / 3;
  assert.equal(obj.split('\n').filter((l) => l.startsWith('v ')).length, nv);
  assert.equal(obj.split('\n').filter((l) => l.startsWith('f ')).length, nf);
  assert.match(ply, new RegExp(`element vertex ${nv}\\n`)); assert.match(ply, new RegExp(`element face ${nf}\\n`));
  assert.equal(obj.split('\n').find((l) => l.startsWith('v ')).split(' ').length, 7, 'x y z r g b');
});

test('baked photo texture: hair green on the left, purple on the right, lips at the front', () => {
  const rec = H.reconstruct(synViews(180, 0), { W: S, H: S, N: 64 });
  const tex = H.bakeTexture(rec, { texW: 256 });
  assert.equal(tex.rgba.length, tex.width * tex.height * 4);
  assert.ok([...tex.rgba].filter((x, i) => i % 4 === 3).every((a) => a === 255), 'every texel filled');
  const k = S / 160, at = (azDeg, Y) => {
    const col = Math.round((azDeg / 360 + 0.5) * tex.width - 0.5), row = Math.round((Y - tex.yMin) / (tex.yMax - tex.yMin) * tex.height - 0.5);
    const i = (row * tex.width + col) * 4; return [tex.rgba[i], tex.rgba[i + 1], tex.rgba[i + 2]];
  };
  // Object Y is measured from the crown (2k below the crop top in the synthetic render).
  const hairY = 30 * k, lipsY = (100 - 2) * k;
  const left = at(90, hairY), right = at(-90, hairY), lips = at(0, lipsY);
  assert.ok(left[1] > left[0] && left[1] > left[2], 'left hair green ' + left);
  assert.ok(right[0] > right[1] && right[2] > right[1], 'right hair purple ' + right);
  assert.ok(lips[0] > lips[1] + 40, 'lips red ' + lips);
  // texCoord agrees with the texel lookup convention.
  const [u, v] = H.texCoord(1, hairY, 0, tex);
  near(u, 0.75, 1e-9); near(v, (hairY - tex.yMin) / (tex.yMax - tex.yMin), 1e-12);
});

test('zip writer: stored entries with correct CRCs and directory', () => {
  near(H.crc32(new TextEncoder().encode('123456789')), 0xCBF43926, 0);  // the standard check value
  const files = [{ name: 'a.txt', data: new TextEncoder().encode('hello') }, { name: 'dir/b.bin', data: Uint8Array.from([0, 1, 2, 255]) }];
  const zip = H.zipStore(files), dv = new DataView(zip.buffer);
  assert.equal(dv.getUint32(0, true), 0x04034b50, 'local header');
  const eocd = zip.length - 22;
  assert.equal(dv.getUint32(eocd, true), 0x06054b50); assert.equal(dv.getUint16(eocd + 10, true), 2);
  let p = dv.getUint32(eocd + 16, true);
  for (const f of files) {
    assert.equal(dv.getUint32(p, true), 0x02014b50);
    assert.equal(dv.getUint32(p + 16, true), H.crc32(f.data));
    const nl = dv.getUint16(p + 28, true);
    assert.equal(new TextDecoder().decode(zip.slice(p + 46, p + 46 + nl)), f.name);
    p += 46 + nl;
  }
  globalThis.__zipSample = zip;
});

test('high-resolution photos: sampled in crop coordinates, mask shrinks to match', () => {
  const lo = H.renderSynthetic(30, S, S, { cx: 50, top: 3 }), hi = H.renderSynthetic(30, 2 * S, 2 * S, { cx: 100, top: 6 });
  const m = H.downsampleMask(hi.mask, 2 * S, 2 * S, S, S);
  let diff = 0; for (let i = 0; i < m.length; i++) diff += m[i] !== lo.mask[i];
  assert.ok(diff < S * 2, 'masks agree except along edges: ' + diff);
  const sLo = H.photoSampler({ rgba: lo.rgba }, S, S), sHi = H.photoSampler({ img: { data: hi.rgba, w: 2 * S, h: 2 * S } }, S, S);
  const a = [...sLo(50, 70)], b = [...sHi(50, 70)];
  assert.ok(a.every((x, k) => Math.abs(x - b[k]) < 12), `same colour at the same crop point ${a} / ${b}`);
  // Reconstruction and texture use the sharp photo when a view has one.
  const views = [];
  for (let k = 0; k < 90; k++) { const th = k * 8, h = H.renderSynthetic(th, 2 * S, 2 * S); views.push({ theta: th, mask: H.downsampleMask(h.mask, 2 * S, 2 * S, S, S), img: { data: h.rgba, w: 2 * S, h: 2 * S } }); }
  const rec = H.reconstruct(views, { W: S, H: S, N: 48 }), tex = H.bakeTexture(rec, { texW: 128 });
  assert.ok(rec.colors.some((c) => c > 0.6), 'vertex colours came from the photos');
  assert.equal(tex.height, Math.round(S * 2.4));
});

test('render views: one per evenly spaced angle, either turn, sorted', () => {
  const views = [];
  for (let k = 0; k < 400; k++) views.push({ theta: k * 1.8 + 0.3 });  // two turns
  const r = H.selectRenderViews(views, 72);
  assert.equal(r.length, 72);
  r.forEach((v, i) => near(H.angDiff(H.wrap360(v.theta), i * 5), 0, 1.0, 'angle ' + i));
  assert.ok(r.some((v) => v.theta >= 360) && r.some((v) => v.theta < 360), 'both turns used');
});

// ---------------- Full body ----------------
const BW = 120, BH = 168;
const bodyViews = (count, seed = 11) => {
  const r = rng(seed), views = [];
  for (let k = 0; k < count; k++) {
    const theta = (720 * k) / count;
    views.push({ theta, ...H.renderSynthetic(theta, BW, BH, { cx: BW / 2 + (r() - 0.5) * 8, top: (r() - 0.5) * 4, model: 'body' }) });
  }
  return views;
};

test('body grid is tall, not cubic', () => {
  const g = H.gridFor({ NY: 96, W: BW, H: BH });
  assert.equal(g.dims.ny, 96); assert.equal(g.dims.nx, Math.round(96 * BW / BH)); assert.equal(g.dims.nz, g.dims.nx);
  near(g.step * g.dims.ny, BH, 1e-9);
});

test('body render: A-pose silhouette, torso band finds the axis', () => {
  const front = H.renderSynthetic(0, BW, BH, { model: 'body' });
  const ref = H.silhouetteRef(front.mask, BW, BH, { mode: 'body' });
  near(ref.cx, BW / 2, 1); near(ref.top, H.synModel('body', BW, BH).crownY, 1.5);
  assert.ok(ref.bottom > 0.9 * BH, 'feet near the bottom of the crop');
  // Arms stand clear of the torso in the front view: a gap at hip height between arm and body.
  const row = Math.round(0.45 * BH / 1.12 + 0.04 * BH);
  let runs = 0, prev = 0;
  for (let u = 0; u < BW; u++) { const m = front.mask[row * BW + u]; if (m && !prev) runs++; prev = m; }
  assert.equal(runs, 3, 'arm, torso, arm');
  // A known axis from the pose model wins over the silhouette.
  assert.equal(H.silhouetteRef(front.mask, BW, BH, { mode: 'body', cxHint: 42 }).cx, 42);
});

test('carving the synthetic body (A-pose, two passes)', () => {
  const rec = H.reconstruct(bodyViews(180), { W: BW, H: BH, N: 96, mode: 'body' });
  const { dims: { nx, ny, nz }, step, origin } = rec.carved, crown = H.synModel('body', BW, BH).crownY;
  let inter = 0, uni = 0;
  for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const X = origin.x + ix * step, Y = origin.y + iy * step + crown, Z = origin.z + iz * step;
    const a = rec.occ[(iy * nz + iz) * nx + ix] === 1, b = H.synInside(X, Y, Z, BW, BH, 'body') && Y < BH - 2;
    if (a && b) inter++; if (a || b) uni++;
  }
  const iou = inter / uni;
  assert.ok(iou > 0.8, 'IoU ' + iou.toFixed(3));
  assert.ok(H.meshVolume(rec.positions, rec.indices) > 0, 'triangles face outward');
  // The arms survive: the mesh spans the A-pose (hand to hand), not just the torso.
  const s0 = BH / 1.12, armSpan = 2 * (0.165 + Math.sin(25 * Math.PI / 180) * 0.36 + 0.024);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < rec.positions.length; i += 3) { lo = Math.min(lo, rec.positions[i]); hi = Math.max(hi, rec.positions[i]); }
  near((hi - lo) / s0, armSpan, 0.06, 'A-pose span in body heights');
  // Colour: green shirt on the person's left, purple on the right, yellow logo on the chest front.
  const p = rec.positions, c = rec.colors, s = BH / 1.12;
  let gL = 0, gR = 0, nL = 0, nR = 0, logo = 0, nLogo = 0;
  for (let i = 0; i < p.length / 3; i++) {
    const X = p[3 * i] / s, Y = (p[3 * i + 1]) / s, Z = p[3 * i + 2] / s, g = c[3 * i + 1], b = c[3 * i + 2];
    if (Y > 0.2 && Y < 0.35 && Z < -0.02) { if (X > 0.06) { gL += g - b; nL++; } if (X < -0.06) { gR += g - b; nR++; } }
    if (Math.abs(X) < 0.02 && Y > 0.22 && Y < 0.26 && Z > 0.05) { logo += (c[3 * i] + g) / 2 - b; nLogo++; }
  }
  assert.ok(nL && nR && gL / nL > 0 && gR / nR < 0, 'left shirt green, right shirt purple');
  assert.ok(nLogo && logo / nLogo > 0.25, 'yellow logo on the chest');
});

test('body: silhouette yaw refinement recovers arms lost to tracking drift', () => {
  const r = rng(5), views = [];
  for (let k = 0; k < 300; k++) { const th = k * 2.4, err = 5 * Math.sin(k / 23) + (r() - 0.5) * 4; views.push({ theta: th, ...H.renderSynthetic(th + err, BW, BH, { model: 'body', cx: BW / 2 + (r() - 0.5) * 8 }) }); }
  const span = (rec) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < rec.positions.length; i += 3) { lo = Math.min(lo, rec.positions[i]); hi = Math.max(hi, rec.positions[i]); } return (hi - lo) / (BH / 1.12); };
  const off = span(H.reconstruct(views, { W: BW, H: BH, N: 96, mode: 'body', refine: false }));
  const on = span(H.reconstruct(views, { W: BW, H: BH, N: 96, mode: 'body' }));
  console.log(`    span without / with refinement: ${off.toFixed(3)} / ${on.toFixed(3)} (A-pose 0.68)`);
  assert.ok(on > off + 0.08, `span ${off.toFixed(3)} -> ${on.toFixed(3)}`);
  assert.ok(on > 0.5, 'arms largely back: ' + on.toFixed(3));
});

test('mask clean-up works on tall crops', () => {
  const W2 = 10, H2 = 30, m = new Uint8Array(W2 * H2);
  for (let y = 0; y < 25; y++) m[y * W2 + 5] = 1;      // a long vertical body
  m[29 * W2 + 0] = 1;                                  // speck
  const k = H.keepComponent(m, W2, 5, 12);
  assert.equal(k.reduce((s, x) => s + x, 0), 25);
});

// ---------------- Stand-ins, live carving, checks ----------------
const meshesOf = (id, step = 1.6) => H.standinParts(id).map((p) => H.partMesh({ ...p, step: undefined }, step));
const extent3 = (ms) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const m of ms) for (let i = 0; i < m.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.positions[i]); hi[i % 3] = Math.max(hi[i % 3], m.positions[i]); } return { lo, hi }; };

test('stand-ins: closed solids that fit the crop, crown at the top, foot at their height, same on both sides', () => {
  for (const [id, d] of Object.entries(H.STANDINS)) {
    const ms = meshesOf(id, 2), { lo, hi } = extent3(ms);
    ms.forEach((m, k) => { assert.ok(m.indices.length > 60, `${id} part ${k} has a surface`); assert.ok(H.meshVolume(m.positions, m.indices) > 0, `${id} part ${k} faces outward`); });
    near(lo[1], 0, 2.6, id + ' crown'); near(hi[1], d.height, id === 'ball' ? 8 : 1.5, id + ' foot'); near(lo[0] + hi[0], 0, 0.5, id + ' is centred');
    const s = d.mode === 'body' ? 1 : 1, r = Math.max(...[lo[0], hi[0]].map(Math.abs), Math.hypot(0, hi[2]), -lo[2]);
    assert.ok(r * s < 78, `${id} stays inside the crop while it turns: ${r.toFixed(1)}`);
    // No part's box cuts the part off: the distance on the box is positive.
    for (const [k, p] of H.standinParts(id).entries()) for (let a = 0; a < 3; a++) for (const e of [p.lo, p.hi]) for (let u = 0; u <= 1; u += 0.1) for (let v = 0; v <= 1; v += 0.1) {
      const q = [0, 0, 0], b = (a + 1) % 3, c = (a + 2) % 3; q[a] = e[a]; q[b] = p.lo[b] + u * (p.hi[b] - p.lo[b]); q[c] = p.lo[c] + v * (p.hi[c] - p.lo[c]);
      assert.ok(p.f(...q) > 0, `${id} part ${k} is cut by its box at ${q.map((x) => x.toFixed(1))}`);
    }
  }
});

test('phrenology head: proportions of a head (nose foremost, eyes half way down, ears behind the middle)', () => {
  const f = (x, y, z) => H.standinDistance('phreno', x, y, z), front = (x, y) => { let z = 70; for (let k = 0; k < 400 && f(x, y, z) > 0.05; k++) z -= Math.max(0.05, 0.6 * f(x, y, z)); return z; };
  const nose = front(0, 69), brow = front(0, 44), lips = front(0, 80), chin = front(0, 95), eye = front(13.8, 52);
  assert.ok(nose > lips + 4 && nose > brow + 6 && nose > chin + 6, `nose ${nose} lips ${lips} chin ${chin} brow ${brow}`);
  assert.ok(eye < brow - 2, 'eyes lie behind the brow'); assert.ok(f(0, 51, -44) < 6 && f(0, 40, -46) > -1, 'back of the head');
  assert.ok(f(35, 61, -9) < 1.5 && f(-35, 61, -9) < 1.5 && f(40, 80, -9) > 6, 'ears on both sides');
});

test('silhouettes of a mesh equal the ray-cast ones of the same ellipsoids', () => {
  const W = 160, th = 35, a = H.renderSynthetic(th, W, W, { cx: 80, top: 0 }).mask, b = H.rasterMask(meshesOf('ball', 1), th, W, W, { cx: 80, top: 2 });
  let diff = 0, n = 0; for (let i = 0; i < a.length; i++) { diff += a[i] !== b[i]; n += a[i]; }
  assert.ok(diff / n < 0.012, `differ in ${diff} of ${n} pixels`);
});

const scanOf = (id, count = 120, opt = {}) => { const ms = meshesOf(id, 1.6), W = 160, Hc = H.STANDINS[id].mode === 'body' ? 224 : 160, views = []; for (let k = 0; k < count; k++) { const theta = 720 * k / count; const mask = H.rasterMask(ms, theta, W, Hc, { cx: 80 + 5 * Math.sin(k), top: 4 }); views.push({ theta, mask, rgba: new Uint8ClampedArray(W * Hc * 4).fill(200) }); } return H.reconstruct(views, { W, H: Hc, N: 80, mode: H.STANDINS[id].mode, ...opt }); };
test('a scanned stand-in matches the true shape, except in the hollows', () => {
  const head = scanOf('phreno'), c = H.compareWithTruth(head.positions, (x, y, z) => H.standinDistance('phreno', x, y, z));
  console.log(`    phrenology head: ${c.mean.toFixed(2)} px off on average, worst ${c.worst.toFixed(1)}`);
  assert.ok(c.mean < 1.1, 'mean ' + c.mean); assert.equal(c.err.length, head.positions.length / 3);
  const skull = scanOf('skull'), s = H.compareWithTruth(skull.positions, (x, y, z) => H.standinDistance('skull', x, y, z));
  assert.ok(s.worst > 8, 'the eye sockets fill in: ' + s.worst.toFixed(1)); assert.ok(s.mean < 3);
});

test('comparison finds the offset between scan and truth', () => {
  const m = meshesOf('phreno', 2)[0], p = m.positions.map((v, i) => v - [2, -1.5, 3][i % 3]);
  const c = H.compareWithTruth(p, (x, y, z) => H.standinDistance('phreno', x, y, z));
  c.offset.forEach((v, k) => near(v, [2, -1.5, 3][k], 0.12, 'axis ' + k));
});

test('live carving: the block only loses voxels, keeps the shape and takes the photo colours', () => {
  const W = 160, ms = meshesOf('phreno', 1.6), L = new H.LiveCarve({ NY: 40, W, H: W, bottom: 152 }), start = L.count; let last = start;
  const red = () => [255, 0, 0];
  for (let k = 0; k < 90; k++) { const theta = k * 4, mask = H.rasterMask(ms, theta, W, W, { cx: 80, top: 4 }), r = H.silhouetteRef(mask, W, W); L.add({ mask, theta, cx: r.cx, top: r.top, sample: red }); assert.ok(L.count <= last); assert.equal(L.removed.length, last - L.count); last = L.count; }
  assert.ok(L.count < start * 0.3 && L.count > start * 0.05, `${L.count} of ${start} left`);
  let inside = 0, kept = 0; const { nx, ny, nz } = L.dims;
  for (let i = 0; i < nx * ny * nz; i++) { const [x, y, z] = L.at(i); if (y < 140 && H.standinDistance('phreno', x, y + 1, z - 5) < -4) { inside++; kept += L.state[i]; } }
  assert.ok(kept / inside > 0.97, `core of the head kept: ${kept} of ${inside}`);
  let lit = 0; for (let a = 0; a < L.surfaceCount; a++) { const i = L.surface[a]; if (L.lit[i]) { lit++; assert.ok(L.color[3 * i] > 0.9 && L.color[3 * i + 1] < 0.1); } }
  assert.ok(lit > L.surfaceCount * 0.6, 'most of the surface was photographed');
});

test('votes, smoothing and the seen map', () => {
  assert.equal(H.votesAllowed(300, 3), 9); assert.equal(H.votesAllowed(16, 3), 0); assert.equal(H.votesAllowed(300, 0), 0); assert.equal(H.votesAllowed(61, 1), 1);
  const a = H.reconstruct(synViews(90), { W: S, H: S, N: 32, smoothing: 0 }), b = H.reconstruct(synViews(90), { W: S, H: S, N: 32 });
  const rough = (r) => { let s = 0; for (let i = 0; i < r.indices.length; i += 3) { const n = [0, 1, 2].map((k) => r.indices[i + k] * 3); s += 1 - (r.normals[n[0]] * r.normals[n[1]] + r.normals[n[0] + 1] * r.normals[n[1] + 1] + r.normals[n[0] + 2] * r.normals[n[1] + 2]); } return s / (r.indices.length / 3); };
  assert.ok(rough(a) > 1.5 * rough(b), 'less smoothing leaves steps');
  const seen = H.seenShare(b); assert.ok(seen.every((v) => v >= 0 && v <= 1));
  let top = 0, side = 0, nt = 0, ns = 0; for (let i = 0; i < seen.length; i++) { if (b.normals[3 * i + 1] < -0.95) { top += seen[i]; nt++; } else if (Math.abs(b.normals[3 * i + 1]) < 0.3) { side += seen[i]; ns++; } }
  assert.ok(nt && side / ns > 0.6 && top / nt < 0.1, 'the crown is not seen, the sides are');
});

test('STL: right size, unit normals, same volume', () => {
  const m = meshesOf('phreno', 3)[0], b = H.toSTL(m, 2), dv = new DataView(b.buffer), n = dv.getUint32(80, true); let vol = 0;
  assert.equal(n, m.indices.length / 3); assert.equal(b.length, 84 + 50 * n);
  for (let i = 0; i < n; i++) { const f = Array.from({ length: 12 }, (_, k) => dv.getFloat32(84 + 50 * i + 4 * k, true)), [, , , a, c, d, e, g, h, p, q, r] = f; near(Math.hypot(f[0], f[1], f[2]), 1, 1e-3); vol += (a * (g * r - h * q) - c * (e * r - h * p) + d * (e * q - g * p)) / 6; }
  near(vol / (8 * H.meshVolume(m.positions, m.indices)), 1, 1e-3);
});

test('the page asks for the camera only on a click and keeps nothing but settings', () => {
  const page = html.slice(html.indexOf('<script type="module">'));
  assert.equal(page.split('getUserMedia').length, 2, 'one place asks for the camera'); assert.match(page, /\$\('btnCamera'\)\.onclick = startCamera/); assert.equal(page.split('startCamera').length, 3, 'defined and wired to the button, nothing else');
  assert.equal(page.split('localStorage.setItem').length, 2); assert.match(page, /localStorage\.setItem\(STORE, JSON\.stringify\(S\)\)/); assert.doesNotMatch(page, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|indexedDB/);
});

if (process.env.ZIP_OUT) (await import('node:fs')).writeFileSync(process.env.ZIP_OUT, globalThis.__zipSample);
console.log(`${n} tests passed`);
