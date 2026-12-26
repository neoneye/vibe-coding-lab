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
    const kinds = d.n === 'gfx_rendermesh' ? ['mesh_grid', 'gfx_photo'] : Array(count).fill(d.kind === 'mesh' ? 'mesh_grid' : d.kind === 'vector' || /^gfx_(rasterize|renderpath2)$/.test(d.n) ? 'path_shape' : 'gfx_photo');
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
// the examples
for (const e of examples) {
  const doc = C.clean(e.doc);
  eq(`example ${e.name}: nothing is dropped`, doc.blocks.length, e.doc.blocks.length);
  eq(`example ${e.name}: no wiring errors`, [...C.plan(doc).values()].filter((n) => n.error).map((n) => n.error), []);
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
