// node test.mjs : takes the shared code out of index.html and tests it, and checks the engine inside
// the page against stored fingerprints of every block.
import fs from 'fs';
import { inflateRawSync } from 'zlib';
import { fileURLToPath } from 'url';
const html = fs.readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
const block = (id) => new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`).exec(html)[1];
const C = new Function(`${block('shared-code')}\nreturn Core;`)();
const catalog = JSON.parse(block('catalog')), packed = JSON.parse(block('example-data')),
  examples = JSON.parse(inflateRawSync(Buffer.from(packed.docs, 'base64'))).map((doc, i) => ({ ...packed.list[i], doc }));
C.setCatalog(catalog);
const blocks = [...C.defs.values()].filter((d) => d.u >= 20000 && d.u < 60000 && d.u !== C.PHOTO);
let failed = 0, passed = 0;
const eq = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) passed++; else { failed++; console.log(`FAILED ${name}\n  got      ${x}\n  expected ${y}`); } };
const uid = (n) => [...C.defs.values()].find((d) => d.n === n).u;
const make = (...list) => { const d = { blocks: [], view: 0 }; for (const [n, x, y, w, p, label] of list) { const b = C.makeBlock(d, uid(n), x, y, w, p); if (label) b.label = label; d.blocks.push(b); } return d; };
const at = (d, n) => d.blocks.find((b) => C.name(b) === n);
const layout = (d) => d.blocks.map((b) => `${C.name(b)} ${b.x},${b.y}w${b.w}`).sort();
const names = (l) => l.map(C.name);

// the wiring rule
{
  const d = make(['gfx_solid', 4, 0, 2, {}, 'B'], ['gfx_solid', 0, 0, 3, {}, 'A'], ['gfx_solid', 8, 0, 2, {}, 'C'], ['gfx_join', 2, 1, 4], ['gfx_blur', 6, 1, 2], ['gfx_blur', 2, 3, 4, {}, 'Far']);
  eq('inputs come from the touching blocks, left to right', names(C.producers(d, at(d, 'Join'))), ['A', 'B']);
  eq('a shared border is not touching', names(C.producers(d, at(d, 'Blur'))), []);
  eq('an empty row breaks the connection', names(C.producers(d, at(d, 'Far'))), []);
  eq('downstream', [...C.downstream(d, at(d, 'A'))].map((i) => C.name(C.find(d, i))), ['A', 'Join']);
}
// putting blocks in between and taking them out
{
  const start = () => make(['gfx_photo', 2, 2, 8, { 1000: 'a.jpg' }], ['gfx_blur', 2, 3, 4], ['meta_pass', 6, 3, 4], ['gfx_mix', 2, 4, 8], ['gfx_radial', 10, 4, 4], ['gfx_mix', 2, 5, 12, {}, 'End']);
  const d = start(), before = layout(d), wires = (d) => { const p = C.plan(d); return p.get(at(d, 'End').id).key; }, key = wires(d);
  const n = C.insertBelow(d, at(d, 'Blur'), uid('gfx_invert'), { 1000: 1000 });
  eq('insert: the new block reads the one above', names(C.producers(d, n)), ['Blur']);
  eq('insert: the mix still has two inputs', C.producers(d, at(d, 'Mix')).length, 2);
  eq('insert: the last block still has two inputs', C.producers(d, at(d, 'End')).length, 2);
  eq('insert then remove gives the same layout', [C.removeAndClose(d, n), layout(d)], [true, before]);
  eq('and the same work', wires(d), key);
  const e = make(['gfx_solid', 0, 0, 3], ['gfx_blur', 0, 1, 3], ['gfx_mix', 0, 2, 6], ['gfx_radial', 3, 1, 3]);
  eq('no closing when another input would lose its place', [C.removeAndClose(e, at(e, 'Blur')), C.find(e, 3).y], [false, 2]);
}
// inlets, outlets, select, loops
{
  const d = make(['gfx_solid', 0, 0, 3], ['meta_outlet', 0, 1, 3, { 1000: 'x' }], ['meta_inlet', 8, 0, 3, { 1000: 'x' }], ['gfx_blur', 8, 1, 3], ['meta_inlet', 14, 0, 3, { 1000: 'y' }]);
  const p = C.plan(d);
  eq('an inlet is the block its outlet reads', p.get(3).key, p.get(1).key);
  eq('an inlet without outlet says so', /No Outlet/.test(p.get(5).error), true);
  eq('downstream goes through the link', C.downstream(d, C.find(d, 1)).has(4), true);
  const loop = make(['meta_inlet', 0, 0, 3, { 1000: 'x' }], ['gfx_blur', 0, 1, 3], ['meta_outlet', 0, 2, 3, { 1000: 'x' }]);
  eq('a loop is an error, not a hang', /loop/.test(C.plan(loop).get(2).error), true);
  const s = make(['gfx_solid', 0, 0, 1], ['gfx_radial', 1, 0, 1], ['meta_select', 0, 1, 2, { 1000: 1 }]);
  eq('select', C.plan(s).get(3).key, C.plan(s).get(2).key);
}
// numbers
{
  const d = make(['num_number', 0, 0, 3, { 1: 25 }], ['num_remap', 0, 1, 3], ['num_op2', 0, 2, 3, { 1: 3, 2: 2 }], ['gfx_solid', 10, 0, 3], ['gfx_blur', 10, 1, 3]);
  const blur = C.find(d, 5), q = C.def(blur).p[0];
  eq('remap', C.numberOf(d, 2), 75);
  eq('calculate', C.numberOf(d, 3), 150);
  blur.k = { [q.i]: { from: 1 } };
  eq('a slider follows the range of a number', C.param(d, blur, q), 25);
  blur.k = { [q.i]: { from: 3 } };
  eq('a followed value stays within the slider', C.param(d, blur, q), 100);
  blur.k = { [q.i]: { from: 99 } };
  eq('a missing number leaves the slider alone', C.param(d, blur, q), q.v);
  const r = make(['num_random', 0, 0, 3], ['num_random', 5, 0, 3, { 1: 2 }]);
  eq('random repeats', C.numberOf(r, 1) === C.numberOf(r, 1) && C.numberOf(r, 1) !== C.numberOf(r, 2), true);
}
// equal work has equal keys, whatever the layout
{
  const a = make(['gfx_solid', 0, 0, 3], ['gfx_blur', 0, 1, 3]), b = make(['gfx_blur', 7, 5, 2], ['gfx_solid', 6, 4, 3]);
  eq('same key for the same work', C.plan(a).get(2).key, C.plan(b).get(1).key);
  a.blocks[1].p[C.def(a.blocks[1]).p[0].i] = 26;
  eq('another key for other settings', C.plan(a).get(2).key === C.plan(b).get(1).key, false);
}
// files
{
  const d = make(['gfx_solid', 1, 1, 3], ['gfx_blur', 1, 2, 3]);
  d.view = 2;
  eq('a document survives saving', C.clean(JSON.parse(JSON.stringify(d))), d);
  eq('nonsense is dropped', C.clean({ blocks: [{ id: 1, uid: 5 }, { id: 2, uid: 20069, x: 0, y: 0, w: 2, p: { 1000: 1e9, 5: 1 } }, null, 7].filter(Boolean) }).blocks.length, 1);
  const box = C.fromBox1({ bricks: [{ brick_id: 20023, location_x: 5, location_y: 5, location_width: 3, parameters: [{ parameter_id: 1001, value_integer: 300 }] }, { brick_id: 20069, location_x: 5, location_y: 6, location_width: 3, parameters: [] }] });
  eq('.box1', [layout(box.doc), box.doc.view, box.doc.blocks[0].p], [['Blur 2,3w3', 'Solid 2,2w3'], 2, { 1001: 300 }]);
}
// the list on the left
{
  const listed = new Set(C.CATEGORIES.flatMap((c) => c[1]));
  eq('every block that is not an older variant is listed', [...C.defs.values()].filter((d) => !d.old && !listed.has(d.n)).map((d) => d.n), []);
  eq('nothing unknown is listed', [...listed].filter((n) => ![...C.defs.values()].some((d) => d.n === n && !d.old)), []);
}

// ---- the engine -------------------------------------------------------------------------------
const wasm = Buffer.from(/"([^"]+)"/.exec(block('engine-wasm'))[1], 'base64');
const X = (await WebAssembly.instantiate(wasm, {})).instance.exports;
const info = (h) => { const [kind, w, hh, ptr, bytes] = new Int32Array(X.memory.buffer, X.info(h), 8); return { kind, w, h: hh, ptr: ptr >>> 0, bytes }; };
const message = () => Buffer.from(new Uint8Array(X.memory.buffer, X.message_ptr(), X.message_len())).toString();
function run(u, inputs, words) { const n = inputs.length + words.length, p = X.scratch(n), m = new Int32Array(X.memory.buffer, p, n); m.set(inputs); m.set(words, inputs.length); return X.eval(u, inputs.length, words.length); }
/** A test picture: smooth colours, hard edges and a soft alpha. */
function picture(w, h, seed) {
  const b = X.new_bitmap(w, h), d = new Uint8Array(X.memory.buffer, info(b).ptr, w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, c = ((x >> 4) + (y >> 4) + seed) & 1; d[i] = x * 255 / w; d[i + 1] = c ? 200 : y * 255 / h; d[i + 2] = (x * y * (seed + 1)) >> 5; d[i + 3] = 255 - (c ? 0 : x >> 1); }
  return b;
}
/** Evaluates a document in the engine with test pictures for photos and lettering. */
function evaluate(doc, id) {
  const done = new Map(), nodes = C.plan(doc), want = nodes.get(id);
  if (want.error) return want.error;
  for (const n of C.order(nodes, [want.key])) {
    const ins = n.inputs.map((k) => done.get(k));
    let h;
    if (n.uid === C.PHOTO) h = picture(160, 120, n.text[0].length % 3);
    else { if (n.uid === C.TEXT) ins.splice(1, 9, picture(200, 150, 1)); h = run(n.uid, ins, n.words); }
    if (!h) return message();
    done.set(n.key, h);
  }
  return done.get(want.key);
}
const FP = fileURLToPath(new URL('./fingerprints.json', import.meta.url));
/** 6 x 6 averages of the picture: a change of the result shows, a rounding difference does not. */
function fingerprint(h) {
  const p = X.picture(h, 0, 0, 0), i = info(p), d = new Uint8Array(X.memory.buffer, i.ptr, i.bytes), out = [];
  for (let v = 0; v < 6; v++) for (let u = 0; u < 6; u++) {
    const s = [0, 0, 0, 0]; let n = 0;
    for (let y = Math.floor(v * i.h / 6); y < Math.max(Math.floor((v + 1) * i.h / 6), 1); y++) for (let x = Math.floor(u * i.w / 6); x < Math.max(Math.floor((u + 1) * i.w / 6), 1); x++) { const k = (y * i.w + x) * 4; for (let c = 0; c < 4; c++) s[c] += d[k + c]; n++; }
    out.push(...s.map((a) => Math.round(a / Math.max(1, n))));
  }
  return `${i.w}x${i.h} ${Buffer.from(out).toString('hex')}`;
}
const near = (a, b) => { const [s, x] = a.split(' '), [t, y] = b.split(' '); if (s !== t || !x !== !y) return false; const p = Buffer.from(x, 'hex'), q = Buffer.from(y, 'hex'); return p.every((v, i) => Math.abs(v - q[i]) <= 1); };
/** Every block, with its starting values and with two other settings, on test pictures. */
function cases(d) {
  const out = [];
  const [lo, hi] = d.in;
  for (let k = 0; k < 3; k++) {
    let r = 7 + k * 131 + d.u;
    const rnd = () => { r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff; return (r >> 8) / 8388608; };
    const count = Math.max(lo, Math.min(hi, k === 2 ? 3 : 2)), doc = { blocks: [], view: 0 };
    const kinds = d.n === 'gfx_rendermesh' ? ['mesh_grid', 'gfx_photo'] : Array(count).fill(d.n === 'path_trace' ? 'gfx_photo' : d.kind === 'mesh' ? 'mesh_grid' : d.kind === 'vector' || /^gfx_(rasterize|renderpath2)$/.test(d.n) ? 'path_shape' : 'gfx_photo');
    if (/^gfx_(rasterize|renderpath2)$/.test(d.n) && count > 1) kinds[1] = 'gfx_photo';
    kinds.forEach((n, i) => { const b = C.makeBlock(doc, uid(n), i * 2, 0, 2, n === 'gfx_photo' ? { 1000: 'abc'.slice(i) } : {}); if (n === 'path_shape') { b.p[C.def(b).p.find((q) => q.n === 'Assign Tag To Shape').i] = C.def(b).p.find((q) => q.n === 'Assign Tag To Shape').m[1][0]; } doc.blocks.push(b); });
    const b = C.makeBlock(doc, d.u, 0, 1, Math.max(1, kinds.length * 2));
    for (const q of d.p) {
      if ((q.t === 'f' || q.t === 'i') && /^(output )?(width|height)/i.test(q.n) && q.hi > 200) b.p[q.i] = Math.max(q.lo, 96 + (q.i % 2) * 32);
      else if (k && (q.t === 'f' || q.t === 'i')) { const v = q.v + (rnd() - 0.5) * 0.5 * (q.hi - q.lo), c = Math.min(q.hi, Math.max(q.lo, v)); b.p[q.i] = q.t === 'i' ? Math.round(c) : c; }
      else if (k && q.t === 'm') b.p[q.i] = q.m[Math.floor(rnd() * q.m.length)][0];
      else if (k && q.t === 'c') b.p[q.i] = [rnd(), rnd(), rnd(), 1];
    }
    doc.blocks.push(b);
    out.push([doc, b.id]);
  }
  return out;
}
const stored = fs.existsSync(FP) ? JSON.parse(fs.readFileSync(FP)) : {}, fresh = {}, write = process.argv.includes('--write');
for (const d of blocks) {
  fresh[d.n] = cases(d).map(([doc, id]) => { const h = evaluate(doc, id); return typeof h === 'string' ? `error: ${h}` : fingerprint(h); });
  if (write) continue;
  const old = stored[d.n] || [];
  if (fresh[d.n].every((f, i) => old[i] && (f.startsWith('error') ? f === old[i] : near(f, old[i])))) passed++; else { failed++; console.log(`FAILED ${d.n} gives another picture than before`); }
}
if (write) { fs.writeFileSync(FP, '{\n' + Object.entries(fresh).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); console.log('wrote', FP); const bad = Object.entries(fresh).filter(([, v]) => v.some((s) => s.startsWith('error'))); for (const [k, v] of bad) console.log(' ', k, v.find((s) => s.startsWith('error'))); }
// extreme settings must not bring the engine down
for (const d of blocks) {
  for (const end of ['lo', 'hi']) {
    const [doc, id] = cases(d)[0], b = C.find(doc, id);
    for (const q of d.p) if ((q.t === 'f' || q.t === 'i') && !/width|height|size/i.test(q.n)) b.p[q.i] = q[end];
    try { evaluate(doc, id); passed++; } catch (e) { failed++; console.log(`FAILED ${d.n} stops the engine with everything at its ${end === 'lo' ? 'lowest' : 'highest'}: ${e.message}`); }
  }
}
// results: blocks that nothing reads, from top to bottom and left to right
{
  const doc = { blocks: [], view: 0 }, add = (n, x, y) => { const b = C.makeBlock(doc, [...C.defs.values()].find((d) => d.n === n).u, x, y, 3); doc.blocks.push(b); return b.id; };
  add('gfx_solid', 2, 2); const c = add('gfx_blur', 2, 3), a = add('gfx_solid', 9, 2), b = add('gfx_solid', 14, 2); add('meta_outlet', 14, 5);
  eq('results in reading order, without outlets', C.ends(doc).map((q) => q.id), [a, b, c]);
}
// what some blocks promise in their help text
{
  const put = (w, h, f) => { const b = X.new_bitmap(w, h), d = new Uint8Array(X.memory.buffer, info(b).ptr, w * h * 4); for (let i = 0; i < w * h; i++) d.set(f(i % w, Math.floor(i / w)), i * 4); return b; };
  const get = (h) => { if (!h) throw new Error(message()); const i = info(h); return { w: i.w, h: i.h, d: new Uint8Array(X.memory.buffer, i.ptr, i.bytes).slice() }; };
  const by = (n) => [...C.defs.values()].find((d) => d.n === n);
  const use = (n, inputs, p = {}) => { const d = by(n), b = { uid: d.u, p: Object.fromEntries(Object.entries(p).map(([k, v]) => { const q = d.p.find((q) => q.n === k); return [q.i, q.t === 'm' ? q.m.find((m) => m[1] === v)[0] : v]; })) }; return get(run(d.u, inputs, C.encodeParams({ blocks: [] }, b))); };
  const same = (a, b) => a.d.every((v, i) => v === b.d[i]), W = [255, 255, 255, 255], K = [0, 0, 0, 255];
  const pic = picture(160, 120, 1), square = put(80, 80, (x, y) => (x >= 20 && x < 60 && y >= 30 && y < 50 ? W : K));

  // noise has alpha 0 all over and must not vanish
  const haze = put(64, 64, (x, y) => [x * 4, y * 4, 90, 0]);
  for (const n of ['gfx_ramp', 'gfx_tiles', 'gfx_motionblur', 'gfx_tilt', 'gfx_canny', 'gfx_bevel', 'gfx_water', 'gfx_synth']) eq(`${n} sees a picture whose alpha is 0`, use(n, [haze], n === 'gfx_synth' ? { Width: 64, Height: 64, 'Patch Size': 20 } : {}).d.some((v, i) => i % 4 === 3 && v > 0), true);

  // settings that should leave the picture alone
  const plain = get(pic);
  eq('Motion Blur of no length', same(use('gfx_motionblur', [pic], { Length: 0 }), plain), true);
  eq('Levels as they start', same(use('gfx_levels', [pic]), plain), true);
  eq('Grain of no strength', same(use('gfx_grain', [pic], { Amount: 0 }), plain), true);
  eq('Daltonize by nothing', use('gfx_daltonize', [pic], { Amount: 0 }).d.every((v, i) => Math.abs(v - plain.d[i]) <= 1), true);

  const thin = use('gfx_thinning', [square]), lit = []; thin.d.forEach((v, i) => { if (i % 4 === 0 && v) lit.push([(i / 4) % 80, Math.floor(i / 320)]); });
  eq('Thinning leaves one line in the middle of a bar', [lit.length > 15 && lit.length < 45, lit.every(([x, y]) => x >= 20 && x < 60 && y > 35 && y < 45)], [true, true]);
  eq('Thinning by 0 keeps the shape', use('gfx_thinning', [square], { Amount: 0 }).d.filter((v, i) => i % 4 === 0 && v).length, 800);
  const fill = use('gfx_filler', [square], { X: 0, Y: 0, Show: 'Only the Area' });
  eq('Filler stays inside the shape', fill.d.filter((v, i) => i % 4 === 0 && v).length, 800);
  eq('Filler around the shape', use('gfx_filler', [square], { X: -95, Y: 0, Show: 'Only the Area' }).d.filter((v, i) => i % 4 === 0 && v).length, 5600);
  const ring = use('gfx_canny', [square], { Smooth: 0.5 }).d.filter((v, i) => i % 4 === 0 && v).length;
  eq('Canny draws one line around a shape', ring > 100 && ring < 130, true);

  // the synthesised texture only has pixels of the input, and the opposite edges fit
  const noisy = put(90, 90, (x, y) => [128 + 100 * Math.sin(x * 0.35) * Math.cos(y * 0.3), 80, 128 + 100 * Math.cos(x * 0.3 + y * 0.2), 255]), have = new Set(), q = get(noisy);
  for (let i = 0; i < q.d.length; i += 4) have.add(q.d.slice(i, i + 4).join());
  const more = use('gfx_synth', [noisy], { Width: 200, Height: 150, 'Patch Size': 40 }); let odd = 0, step = 0, seam = 0;
  for (let i = 0; i < more.d.length; i += 4) if (!have.has(more.d.slice(i, i + 4).join())) odd++;
  for (let y = 0; y < 150; y++) for (let x = 0; x < 200; x++) { const e = Math.abs(more.d[(y * 200 + x) * 4] - more.d[(y * 200 + (x + 1) % 200) * 4]); if (x === 199) seam += e / 150; else step += e / 150 / 199; }
  eq('Synth copies pixels, and tiles', [odd, seam < step * 2.5], [0, true]);

  // a skewed wave spends the promised share in the second colour
  const wave = use('gfx_wave', [], { Width: 400, Height: 400, Rings: 0, Arms: 10, Balance: 30 });
  eq('Balance of Waves', Math.abs(wave.d.reduce((a, v, i) => (i % 4 ? a : a + v), 0) / 160000 / 255 - 0.3) < 0.01, true);
  const life = (a, b) => use('gfx_randomcells', [], { Width: 90, Height: 90, 'First Line': 'All Alive', 'Chance With 0': a, 'Chance With 3': b, 'Color 1': [0, 0, 0, 1], 'Color 2': [1, 1, 1, 1] }).d.filter((v, i) => i % 4 === 0 && v).length;
  eq('Random Cells that all die and all live', [life(0, 0), life(0, 100)], [270, 8100]);
  // what is blurred follows the second picture
  const half = put(160, 120, (x) => (x < 80 ? K : W)), soft = use('gfx_blurmap', [pic, half], { Radius: 12 });
  const change = (x0, x1) => { let s = 0; for (let y = 0; y < 120; y++) for (let x = x0; x < x1; x++) s += Math.abs(soft.d[(y * 160 + x) * 4 + 1] - plain.d[(y * 160 + x) * 4 + 1]); return s; };
  eq('Blur Map keeps the dark side sharp', [change(0, 79) <= 79 * 120, change(81, 160) > 100000], [true, true]);

  // more settings that should leave the picture alone
  const close = (a, b, by = 1) => a.w === b.w && a.h === b.h && a.d.every((v, i) => Math.abs(v - b.d[i]) <= by);
  for (const [n, set] of [
    ['gfx_vignette', { Amount: 0 }], ['gfx_bloom', { Strength: 0 }], ['gfx_clarity', { Amount: 0, 'Fine Detail': 0 }], ['gfx_shadowlight', { Shadows: 0, Highlights: 0 }], ['gfx_lensblur', { Radius: 0 }],
    ['gfx_whitebalance', { Guess: 'Off', Warm: 0 }], ['gfx_glass', { Strength: 0, Shine: 0 }], ['gfx_pagecurl', { Amount: 0 }], ['gfx_pixelsort', { Chance: 0 }], ['gfx_droplets', { Amount: 0, Mist: 0, Fog: 0 }],
    ['gfx_glitch', { Amount: 0, 'Color Split': 0, 'Stuck Pixels': 0, Lines: 0 }], ['gfx_extrude', { Length: 0 }],
  ]) eq(`${n} switched off`, close(use(n, [pic], set), plain), true);

  // patterns that promise to repeat: the step over the border is like the steps inside
  const jump = (b) => { let inside = 0, over = 0; const at = (x, y) => (y * b.w + x) * 4; for (let i = 0; i < 3; i++) { for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const e = Math.abs(b.d[at(x, y) + i] - b.d[at((x + 1) % b.w, y) + i]); if (x === b.w - 1) over += e / b.h; else inside += e / b.h / (b.w - 1); } } return over <= inside * 3 + 3; };
  for (const n of ['gfx_cells', 'gfx_marble', 'gfx_brick', 'gfx_weave', 'gfx_knit', 'gfx_cracks', 'gfx_reaction']) eq(`${n} repeats without a seam`, jump(use(n, [], { Width: 240, Height: 200 })), true);

  const colors = (b) => { const s = new Map(); for (let i = 0; i < b.d.length; i += 4) { const k = b.d.slice(i, i + 4).join(); s.set(k, (s.get(k) || 0) + 1); } return s; };
  const sorted = use('gfx_pixelsort', [pic], { 'Lower Limit': 0, 'Upper Limit': 100 });
  eq('Pixel Sort only moves pixels', [...colors(sorted)].sort().join(';') === [...colors(plain)].sort().join(';') && !same(sorted, plain), true);
  eq('Dither uses few colors', colors(use('gfx_dither', [pic])).size <= 16, true);
  eq('Low Poly leaves no gap', use('gfx_lowpoly', [noisy], { Points: 300 }).d.every((v, i) => i % 4 !== 3 || v === 255), true);
  eq('Crumpled Paper without a picture is paper', use('gfx_crumple', [], { Width: 90, Height: 70 }).w, 90);

  // vector shapes: a traced bar has the area of the bar, and a dashed one has gaps
  const raw = (n, inputs, p = {}) => { const d = by(n), h = run(d.u, inputs, C.encodeParams({ blocks: [] }, { uid: d.u, p: Object.fromEntries(Object.entries(p).map(([k, v]) => { const q = d.p.find((q) => q.n === k); return [q.i, q.t === 'm' ? q.m.find((m) => m[1] === v)[0] : v]; })) })); if (!h) throw new Error(message()); return h; };
  const traced = raw('path_trace', [square], { Smooth: 0, Round: 0, Simplify: 0 }), ink = (b) => b.d.reduce((a, v, i) => (i % 4 ? a : a + (255 - v) / 255), 0);
  const drawn = ink(use('gfx_rasterize', [traced], { 'Width Height': 80, 'Fill Color': [0, 0, 0, 1], 'Stroke Width': 0 }));
  eq('Trace keeps the area', Math.abs(drawn - 800) < 5, true);
  const line = (h) => ink(use('gfx_rasterize', [h], { 'Width Height': 400, 'Fill Color': [1, 1, 1, 1], 'Stroke Width': 6 }));
  const share = line(raw('path_dash', [traced], { 'Dash Length': 30, Gap: 30 })) / line(traced);
  eq('Dash with equal gaps draws half of the line', share > 0.4 && share < 0.6, true);
  eq('Dash without gaps draws all of it', Math.abs(line(raw('path_dash', [traced], { Gap: 0 })) / line(traced) - 1) < 0.05, true);
  // a camera in the middle of the tunnel sees the same on the left and on the right
  const tunnel = use('gfx_rendermesh', [raw('mesh_flight', []), put(128, 128, (x, y) => [(y * 2) % 256, 0, 0, 255])]); let lean = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) lean += Math.abs(tunnel.d[(y * 128 + x) * 4] - tunnel.d[(y * 128 + 127 - x) * 4]);
  eq('Free flight in the middle is even', lean / 8192 < 12, true);

  // more settings that should leave the picture alone
  for (const [n, set] of [
    ['gfx_autolevels', { Strength: 0 }], ['gfx_film', { Strength: 0, Grain: 0 }], ['gfx_balance', {}], ['gfx_denoise', { Strength: 0 }], ['gfx_seamcarve', { Width: 100 }], ['gfx_wobble', { Amount: 0 }],
    ['gfx_fourier', { From: 0, To: 100 }], ['gfx_corners', { 'Top Left X': 0, 'Top Left Y': 0, 'Top Right X': 100, 'Top Right Y': 0, 'Bottom Right X': 100, 'Bottom Right Y': 100, 'Bottom Left X': 0, 'Bottom Left Y': 100, Do: 'Straighten' }],
    ['gfx_weather', { Amount: 0, Mist: 0 }], ['gfx_mosaic', { Tiles: 'Squares', Size: 2, Gap: 0, Depth: 0, Variation: 0 }],
  ]) {
    if (n === 'gfx_mosaic') { const q = use(n, [square], set); eq('Mosaic of 2 pixels keeps a shape that fits', close(q, get(square)), true); } else eq(`${n} switched off`, close(use(n, [pic], set), plain, n === 'gfx_corners' ? 40 : 1), true);
  }

  // photo tools
  const dull = put(100, 60, (x) => [80 + x, 80 + x, 80 + x, 255]), wideLight = use('gfx_autolevels', [dull], { 'Cut Off': 0 });
  eq('Auto Levels reaches black and white', [Math.min(...wideLight.d), Math.max(...wideLight.d)], [0, 255]);
  eq('Smart Resize gives the size', ['w', 'h'].map((k) => use('gfx_seamcarve', [pic], { Width: 60, Height: 140 })[k]), [96, 168]);
  // the bar stays as wide as it is when the empty ground around it is taken away
  const slim = use('gfx_seamcarve', [square], { Width: 70 }), row = (b, y) => { let n = 0; for (let x = 0; x < b.w; x++) n += b.d[(y * b.w + x) * 4] / 255; return n; };
  eq('Smart Resize keeps the bar', [slim.w, Math.abs(row(slim, 40) - 40) < 5], [56, true]);
  const rough = put(100, 100, (x, y) => { const v = (x < 50 ? 60 : 190) + (((x * 7919 + y * 104729) % 23) - 11); return [v, v, v, 255]; }), calm = use('gfx_denoise', [rough], { Strength: 60, 'Keep Grain': 0 }), spread = (b, x0, x1) => { let s = 0, q = 0, n = 0; for (let y = 10; y < 90; y++) for (let x = x0; x < x1; x++) { const v = b.d[(y * 100 + x) * 4]; s += v; q += v * v; n++; } return Math.sqrt(q / n - (s / n) ** 2); };
  eq('Denoise calms the areas and keeps the edge', [spread(calm, 10, 40) < spread(get(rough), 10, 40) * 0.5, calm.d[(50 * 100 + 51) * 4] - calm.d[(50 * 100 + 48) * 4] > 100], [true, true]);
  const stage = put(80, 80, (x, y) => (x >= 20 && x < 60 && y >= 30 && y < 50 ? [200, 60, 50, 255] : [32, 176 - x, 64, 255])), keyed = use('gfx_chromakey', [stage]);
  eq('Green Screen removes the cloth only', [keyed.d[(5 * 80 + 5) * 4 + 3], keyed.d[(40 * 80 + 40) * 4 + 3]], [0, 255]);
  const count = (b, i) => b.d.filter((v, k) => k % 4 === i && v > 127).length;
  eq('Magic Wand takes the bar', count(use('gfx_wand', [square], { Then: 'Show It as a Mask', Feather: 0 }), 0), 800);
  eq('Magic Wand keeps what it did not take', count(use('gfx_wand', [square], { Feather: 0 }), 3), 5600);
  const dots = put(128, 128, (x, y) => { const v = 128 + 60 * Math.cos(x * Math.PI / 2) * Math.cos(y * Math.PI / 2); return [v, v, v, 255]; }), clean = use('gfx_fourier', [dots], { To: 100, 'Remove Patterns': 100 });
  eq('Frequencies removes a regular pattern', Math.max(...clean.d.filter((v, i) => i % 4 === 0)) - Math.min(...clean.d.filter((v, i) => i % 4 === 0)) < 40, true);
  // a red cut-out in a gray picture turns gray; without matching it stays red
  const patch = put(40, 40, () => [220, 40, 40, 255]), gray = put(100, 100, () => [120, 120, 120, 255]), mid = (50 * 100 + 50) * 4;
  eq('Blend In shifts the colors', [[...use('gfx_clone', [patch, gray]).d.slice(mid, mid + 3)], [...use('gfx_clone', [patch, gray], { 'Match Colors': 0 }).d.slice(mid, mid + 3)]], [[120, 120, 120], [220, 40, 40]]);

  // the hidden picture repeats after one strip where it is flat, and after a shorter distance where it is high
  const flat = put(400, 40, () => K), high = put(400, 40, () => W), again = (b, by) => { let n = 0; for (let y = 0; y < 20; y++) for (let x = 200; x < 380; x++) n += b.d[(y * 400 + x) * 4] === b.d[(y * 400 + x - by) * 4]; return n / 3600; };
  const set = { 'Strip Width': 100, Depth: 50, 'Guide Dots': 'No', 'Dot Size': 1 };
  eq('Hidden Picture repeats', [again(use('gfx_stereogram', [flat], set), 100), again(use('gfx_stereogram', [high], set), 84)], [1, 1]);

  // moving once around is back at the start
  for (const [n, k] of [['gfx_field', 'Time'], ['gfx_blobs', 'Time'], ['gfx_flame', 'Morph']]) eq(`${n}: ${k} 100 looks like 0`, close(use(n, [], { Width: 120, Height: 90, [k]: 0 }), use(n, [], { Width: 120, Height: 90, [k]: 100 }), n === 'gfx_flame' ? 60 : 2), true);
  eq('Craters repeats without a seam', jump(use('gfx_craters', [], { Width: 240, Height: 200, Show: 'Heights' })), true);
  const flake = use('gfx_snowflake', [], { Size: 200, Detail: 50, 'Edge Color': [1, 1, 1, 1], 'Middle Color': [1, 1, 1, 1], 'Background Color': [0, 0, 0, 1], Depth: 0 }), mirror = flake.d.reduce((a, v, i) => (i % 4 ? a : a + Math.abs(v - flake.d[((Math.floor(i / 800)) * 200 + 199 - (i / 4) % 200) * 4])), 0);
  eq('Snowflake is even', mirror / 40000 < 1, true);
  // no two circles overlap: each of them has one flat color, with the ground between them
  const packed = use('gfx_circles', [pic], { Gap: 3, Smallest: 4, Largest: 20, 'Background Color': [0, 0, 0, 1] }), ground = colors(packed).get('0,0,0,255');
  eq('Circle Packing leaves gaps but fills most', [ground > 1900, ground < 11000], [true, true]);
  eq('Penrose Tiles and Star Pattern cover everything', ['gfx_penrose', 'gfx_starpattern'].every((n) => use(n, [], { Width: 200, Height: 200 }).d.every((v, i) => i % 4 !== 3 || v === 255)), true);

  // QR Code: the three corner squares, and an error for a text that can't fit
  const code = use('gfx_qr', [], { Text: 'HELLO', Size: 290, Border: 4 }), dark = (x, y) => (code.d[((y * 10 + 45) * 290 + x * 10 + 45) * 4] < 128 ? 1 : 0), finder = [0, 1, 2, 3, 4, 5, 6].map((x) => dark(x, 3)).join('');
  eq('QR Code has its corner squares', [finder, [14, 15, 16, 17, 18, 19, 20].map((x) => dark(x, 3)).join(''), dark(7, 3), dark(20, 20) + dark(17, 20) + dark(14, 20) < 3], ['1011101', '1011101', 0, true]);
  let refused = ''; try { use('gfx_qr', [], { Text: 'x'.repeat(3000) }); } catch (e) { refused = e.message; }
  eq('QR Code refuses a text that is too long', refused.includes('too long'), true);

  // vector shapes
  eq('Rough without shaking keeps the line', Math.abs(line(raw('path_rough', [traced], { Shake: 0, Times: 1, Miss: 0 })) / line(traced) - 1) < 0.02, true);
  eq('Warp by nothing keeps the line', Math.abs(line(raw('path_warp', [traced], { Amount: 0 })) / line(traced) - 1) < 0.02, true);
}
// the examples
for (const e of examples) {
  const doc = C.clean(e.doc);
  eq(`example ${e.name}: nothing is dropped`, doc.blocks.length, e.doc.blocks.length);
  eq(`example ${e.name}: no wiring errors`, [...C.plan(doc).values()].filter((n) => n.error).map((n) => n.error), []);
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
