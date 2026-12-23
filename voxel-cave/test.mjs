// Takes the shared-code block out of index.html and checks the cave without a browser.
// Usage: node voxel-cave/test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) { console.error('shared-code block not found'); process.exit(1); }
const V = new Function(`${m[1]}; return VoxelCave;`)();

let good = 0, bad = 0;
const ok = (name, v, more = '') => { v ? good++ : bad++; console.log((v ? 'ok   ' : 'FAIL ') + name + (more !== '' ? '  ' + more : '')); };
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const P = o => ({ ...V.DEFAULTS, day: 1, sun: 0.3, sunAz: 0.2, glow: 1, ...o });

// ── Random numbers ──
{ const a = V.rng(5), b = V.rng(5), c = V.rng(6), A = [a(), a(), a()], B = [b(), b(), b()], C = [c(), c(), c()];
  ok('rng repeats for a seed and differs for another', same(A, B) && !same(A, C));
  const n = V.makeNoise(3); let lo = 9, hi = -9; for (let i = 0; i < 20000; i++) { const v = n(i * 0.37, i * 0.11, i * 0.73); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  ok('noise stays within -1..1 and uses the range', lo >= -1 && hi <= 1 && hi - lo > 1.2, `${lo.toFixed(2)}..${hi.toFixed(2)}`); }

// every edge of a closed surface belongs to two triangles, once in each direction;
// above y = top it may end, because there the hole in the roof opens to the sky
function open(meshes, top = 1e9) {
  const id = new Map(), Y = [], at = (p, i) => { const k = `${Math.round(p[i * 3] * 4096)},${Math.round(p[i * 3 + 1] * 4096)},${Math.round(p[i * 3 + 2] * 4096)}`; let v = id.get(k); if (v === undefined) { id.set(k, v = id.size); Y.push(p[i * 3 + 1]); } return v; };
  const E = new Map(); let tris = 0;
  for (const q of meshes) { const g = q.mesh; if (!g) continue; for (let i = 0; i < g.idx.length; i += 3) { tris++; const t = [0, 1, 2].map(j => at(g.pos, g.idx[i + j])); for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3]; if (a === b) continue; const k = a < b ? a * 4e6 + b : b * 4e6 + a; E.set(k, (E.get(k) || 0) + (a < b ? 1 : -1)); } } }
  let n = 0; for (const [k, v] of E) if (v && Y[k % 4e6] < top) n++; return { n, tris };
}

// ── Every kind of cave ──
const caves = {};
for (const kind of Object.keys(V.KINDS)) {
  const p = P({ kind, seed: 7 }), c = V.build(p), F = V.features(c, p, c.thin); caves[kind] = { p, c, F };
  const meshes = V.meshAll(c), { n, tris } = open(meshes, (c.ny - 1) * c.cell);
  ok(`${kind}: the surface is closed`, n === 0 && tris > 5000, `${tris} triangles, ${n} loose edges`);
  let edge = true; for (let z = 0; z <= c.nz; z++) for (let y = 0; y <= c.ny; y++) for (const x of [0, c.nx]) if (c.dens[x + y * c.N1 + z * c.N1 * c.N2] <= 0 || c.dens[z + y * c.N1 + x * c.N1 * c.N2] <= 0 || c.dens[x + z * c.N1 * c.N2] <= 0) edge = false;
  ok(`${kind}: solid at the sides and underneath`, edge);
  let fin = true; for (const v of c.dens) if (!(v >= -20 && v <= 20)) { fin = false; break; }
  ok(`${kind}: every number is finite`, fin);
  ok(`${kind}: the first place is in the open`, !V.blocked(c, F.spawn.x, F.spawn.y, F.spawn.z, 0.3));
  ok(`${kind}: all places are in the open`, F.places.every(q => V.densityAt(c, q.x, q.y, q.z) < 0), F.places.length + ' places');
}

// ── Bare noise ──
{ const c = caves.noise.c; let worst = 0, n = 0;
  for (let z = 2; z < 47; z++) for (let y = 2; y < 31; y++) for (let x = 2; x < 47; x++) {
    if ((x - 24) ** 2 + (y - 16) ** 2 + (z - 24) ** 2 <= 14) continue;
    const d = Math.hypot((x - 24) / 24, (y - 16) / 16, (z - 24) / 24), v = 0.40 + d * 0.20 - V.fbm(x * 0.065, y * 0.065, z * 0.065); n++;
    if (Math.abs(v) > 0.02 && (v > 0) !== (c.dens[x + y * c.N1 + z * c.N1 * c.N2] > 0)) worst++;
  }
  const z0 = V.build(P({ kind: 'noise', seed: 0, rough: 0.45 })); let w0 = 0;
  for (let z = 2; z < 47; z++) for (let y = 2; y < 31; y++) for (let x = 2; x < 47; x++) { if ((x - 24) ** 2 + (y - 16) ** 2 + (z - 24) ** 2 <= 14) continue; const d = Math.hypot((x - 24) / 24, (y - 16) / 16, (z - 24) / 24), v = 0.40 + d * 0.20 - V.fbm(x * 0.065, y * 0.065, z * 0.065); if ((v > 0) !== (z0.dens[x + y * z0.N1 + z * z0.N1 * z0.N2] > 0)) w0++; }
  ok('bare noise no. 0 is four octaves of value noise against a bowl', w0 === 0, `${w0} of ${n} points differ`);
  ok('bare noise no. 7 is another cave', worst > 200, `${worst} points differ from no. 0`); }

// ── Seeds ──
{ const a = caves.limestone.c, b = V.build(caves.limestone.p), d = V.build(P({ kind: 'limestone', seed: 8 }));
  ok('the same number gives the same cave', same(a.dens, b.dens)); ok('another number gives another cave', !same(a.dens, d.dens));
  let lost = []; for (let seed = 0; seed < 14; seed++) { const p = P({ kind: ['limestone', 'crystal', 'ice', 'lava', 'fungus', 'slot'][seed % 6], seed: seed * 97 + 1 }), c = V.build(p), F = V.features(c, p, c.thin), k = F.finds.map(f => f.kind); for (const w of ['ladder', 'notice', 'canary', 'powder', 'office']) if (!k.includes(w)) lost.push(p.kind + p.seed + ':' + w); if (V.blocked(c, F.spawn.x, F.spawn.y, F.spawn.z, 0.3)) lost.push('spawn' + seed); }
  ok('14 other caves have a free start and all that was left behind', lost.length === 0, lost.join(' ')); }

// ── Dripstone ──
{ const { c, F } = caves.limestone; let pairs = 0; for (const d of c.thin) if (d.up > 0) { pairs++; if (d.top <= d.bot || d.len + d.up > d.gap * 1.9) pairs = -1e9; }
  ok('stalagmites stand under their stalactites', pairs > 5, pairs + ' thin pairs');
  const young = V.build(P({ kind: 'limestone', seed: 7, age: 0.4 })), old = V.build(P({ kind: 'limestone', seed: 7, age: 2 })), rock = q => { let n = 0; for (const v of q.dens) if (v > 0) n++; return n; };
  ok('older dripstone is more dripstone', rock(old) > rock(young), `${rock(old) - rock(young)} grid points`);
  ok('drips fall from below the roof', F.drips.length > 3 && F.drips.every(d => d[1] > d[3])); }

// ── Digging ──
{ const p = P({ kind: 'limestone', seed: 7 }), c = V.build(p); V.distances(c); const S = c.plan.halls[0];
  const t = V.raycast(c, [S.x, S.y, S.z], [1, 0, 0], 60), hit = [S.x + t, S.y, S.z]; ok('a ray finds the wall', t > 2 && Math.abs(V.densityAt(c, ...hit)) < 0.25, t.toFixed(2) + ' m');
  const n = V.gradient(c, ...hit); ok('the wall faces the hall', n[0] < 0, n.map(v => v.toFixed(2)).join(' '));
  const before = c.dens.slice(), e = V.edit(c, { x: hit[0], y: hit[1], z: hit[2], r: 1.5, s: 1 });
  ok('digging takes rock away', e.moved > 1 && V.raycast(c, [S.x, S.y, S.z], [1, 0, 0], 60) > t + 0.5, e.moved.toFixed(1) + ' m³');
  let out = 0; const [x0, y0, z0, x1, y1, z1] = e.box; for (let z = 0, i = 0; z <= c.nz; z++) for (let y = 0; y <= c.ny; y++) for (let x = 0; x <= c.nx; x++, i++) if (c.dens[i] !== before[i] && (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1)) out++;
  ok('nothing changes outside the box it names', out === 0);
  const m2 = Math.ceil(V.DMAX / c.cell) + 1, b2 = e.box.map((v, i) => i < 3 ? v - m2 : v + m2); V.distances(c, b2); const local = c.distB.slice(); V.distances(c); let far = 0; for (let i = 0; i < local.length; i++) far = Math.max(far, Math.abs(local[i] - c.distB[i]));
  ok('distances put right around the hole equal distances made afresh', far <= 1, `largest difference ${far} of 255`);
  const all = V.meshAll(c); ok('the dug surface is closed', open(all, (c.ny - 1) * c.cell).n === 0);
  const f = V.edit(c, { fill: true, x: hit[0] - 1, y: hit[1], z: hit[2], r: 1.6, s: 1 }); ok('filling adds rock', f.moved > 1 && V.raycast(c, [S.x, S.y, S.z], [1, 0, 0], 60) < t, f.moved.toFixed(1) + ' m³');
  ok('the filled surface is closed', open(V.meshAll(c), (c.ny - 1) * c.cell).n === 0); }

// ── Loose rock ──
{ const c = caves.crystal.c, h = c.plan.halls[0], k = c.cell, X = Math.round(h.x / k), Y = Math.round((h.y + 2) / k), Z = Math.round(h.z / k); let put = 0;
  for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const i = X + x + (Y + y) * c.N1 + (Z + z) * c.N1 * c.N2; if (x * x + y * y + z * z <= 5 && c.dens[i] <= 0) { c.dens[i] = 0.3; put++; } }
  const L = V.looseRock(c, [X - 3, Y - 3, Z - 3, X + 3, Y + 3, Z + 3]); ok('a block in mid-air is loose', L.length === 1 && L[0].length === put, `${put} points`);
  const q = V.takePiece(c, L[0]); ok('it comes out as a closed piece', q.mesh && open([{ mesh: q.mesh }]).n === 0 && Math.abs(q.centre[1] - Y * k) < 0.2); ok('and leaves nothing behind', V.looseRock(c, [X - 3, Y - 3, Z - 3, X + 3, Y + 3, Z + 3]).length === 0);
  const c2 = caves.limestone.c, h2 = c2.plan.halls[0]; const b = [h2.x - 12, h2.y - 6, h2.z - 12, h2.x + 12, h2.y + 6, h2.z + 12].map(v => Math.round(v / c2.cell)); ok('the cave itself is not loose', V.looseRock(c2, b).every(s => s.length < 60)); }

// ── Light ──
{ const { p, c, F } = caves.limestone, K = V.KINDS.limestone, o = q => ({ albedo: K.albedo, leak: K.leak, direct: V.bigLights(c, q) }), a = V.spreadLight(c, V.emitters(c, p, F, []), o(p)), night = { ...p, day: 0 }, b = V.spreadLight(c, V.emitters(c, night, F, []), o(night));
  const sum = L => { let s = 0; for (let i = 2; i < L.raw.length; i += 4) s += L.raw[i]; return s; }; ok('daylight makes the cave brighter', sum(a) > 1.5 * sum(b), `${sum(a).toFixed(0)} against ${sum(b).toFixed(0)}`);
  ok('light is never negative or endless', a.raw.every(v => v >= 0 && v < 1e4)); ok('the sun reaches the floor', V.sunSpots(c, V.sunDir(0.3, 0.2)).length > 3);
  const d = V.sunDir(0, 0), e = V.sunDir(1, 0); ok('the slant runs from overhead to 40 degrees', Math.abs(d[1] - 1) < 1e-6 && Math.abs(Math.acos(e[1]) * 180 / Math.PI - 40) < 0.6); }

// ── Settings in the address ──
{ const D = { kind: 'limestone', seed: 7, mist: 0.4, drift: false }, R = { kind: ['limestone', 'ice'], seed: [0, 9999], mist: [0, 1] }, t = V.encode({ kind: 'ice', seed: 12, mist: 0.4, drift: true }, D), b = V.decode(t, D, R);
  ok('settings come back from the address', b.kind === 'ice' && b.seed === 12 && b.drift === true && !('mist' in b), t); const j = V.decode('kind=evil&seed=1e9&mist=abc&other=3', D, R); ok('nonsense is refused or clamped', !('kind' in j) && j.seed === 9999 && !('mist' in j) && !('other' in j)); }

// ── The worker's side ──
{ const got = []; const s = V.server(q => got.push(q)); s({ type: 'edit', ops: [] }); ok('no answer before there is a cave', got.length === 0);
  const p = P({ kind: 'limestone', seed: 7 }); s({ type: 'build', id: 4, p }); const c = got.find(q => q.type === 'cave'); ok('build answers with a cave', !!c && c.id === 4 && c.meshes.length > 20 && c.light.data.length > 1000);
  got.length = 0; const h = c.head.plan.halls[0], wy = c.head.plan.waterY; s({ type: 'edit', ops: [{ x: h.x + h.rx, y: h.y, z: h.z, r: 1.5, s: 1 }] }); const e = got.find(q => q.type === 'patch'); ok('an edit answers with a small patch', !!e && e.meshes.length > 0 && e.meshes.length < 30 && e.dens.length < 4000, e && `${e.meshes.length} blocks`);
  got.length = 0; s({ type: 'grow', p: { ...p, water: 0.8 } }); const g = got.find(q => q.type === 'grown'); ok('raising the water leaves the rock alone', !!g && g.waterY > wy && !got.some(q => q.type === 'cave')); s({ type: 'light', p, now: true }); ok('light alone can be asked for', got.some(q => q.type === 'light')); }

console.log(`${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
