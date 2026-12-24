// Runs the Scheme79Tests embedded in index.html's shared-code script block.
// Then the picture: that it left the emulator alone, and that its beads, its
// cleaner and its shapes are right.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
let ok = new Function(`${m[1]}; return Scheme79Tests.run();`)();
const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
function group(name, body) {
  const problems = [];
  const extra = body((good, text) => { if (!good) problems.push(text); });
  for (const text of problems.slice(0, 12)) console.error(name.toUpperCase() + ' failed: ' + text);
  console.log(name + ': ' + (extra ? extra + ', ' : '') + problems.length + ' problems');
  return problems.length === 0;
}

// The emulator, its microcode, compiler, programs and tests, byte for byte. Change the number when the emulator is changed on purpose.
ok = group('emulator', check => {
  check(createHash('sha256').update(m[1]).digest('hex') === 'c46026d4001289afcd916e64c7ef2eae7b1514f0e1bca368b6833fedeca186d9', 'the shared-code block is not the one the picture was made for');
}) && ok;

const engine = new Function(m[1] + '; return { Host, DEMOS, microcode, typeOf, addrOf, BODY_MASK, MARK_BIT };')();
const { CHIP_FACTS: F, ChipGeometry: G, ChipBeads: B, ChipTray } = new Function(['geometry', 'facts', 'beads', 'tray', 'room'].map(b => block('chip-' + b)).join('\n') + '; return { CHIP_FACTS, ChipGeometry, ChipBeads, ChipTray };')();

// The beads: strings that are complete, and a count of the garbage that agrees with the real collector.
ok = group('beads', check => {
  const code = engine.microcode(), T = n => code.types.get(n), table = B.classes(code.typeNames, T), of = w => w & engine.BODY_MASK;
  check(B.kind(0, table) === 0 && B.kind(T('symbol') << 24 | 5, table) === 1 && B.kind(5, table) === 2 && B.kind(T('conditional') << 24 | 5, table) === 3 && B.kind(T('closure') << 24 | 5, table) === 4 && B.kind(T('self-evaluating-immediate') << 24, table) === 5 && B.kind(T('gc-special-type') << 24 | 5, table) === 6, 'the kinds of beads');
  // a list ((1 2) 3) by hand: cells 2 to 5
  const n = v => (T('self-evaluating-immediate') << 24 | v) >>> 0, mem = { car: new Uint32Array(64), cdr: new Uint32Array(64), nodes: 64, leaf: () => false };
  mem.car[2] = 4; mem.cdr[2] = 3; mem.car[3] = n(3); mem.car[4] = n(1); mem.cdr[4] = 5; mem.car[5] = n(2);
  const L = B.layout(mem, 2), at = a => L.find(b => b.a === a);
  check(L.length === 4 && at(2).row === 0 && at(2).col === 0 && at(3).row === 1 && at(3).col === 0 && at(3).end === 'nil', 'CDR goes down and ends in nil');
  check(at(4).col === 1 && at(4).row === 0 && at(5).row === 1 && at(5).col === 1 && at(5).end === 'nil', 'a list inside a list hangs beside it');
  mem.cdr[3] = 2; const ring = B.layout(mem, 2); check(ring.length === 4 && ring.find(b => b.a === 3).end === 'more', 'a ring of cells is drawn once');
  for (let i = 10; i < 60; i++) mem.cdr[i] = i + 1; const long = B.layout(mem, 10, { rows: 15 }); check(long.length === 15 && long[14].end === 'more', 'a long string ends in “more”');
  check(B.per(1024) === 1 && B.per(2048) === 2 && B.per(32768) === 32 && B.cup(33, 1).join() === '1,1' && B.cup(65, 2).join() === '0,1', 'cups');
  // at the start of each collection: what we call reachable is what the chip then marks (cell 1 aside: it held the size of the memory, and EXP still points at it)
  let rounds = 0, marks = 0; const jobs = new Set();
  for (const i of [1, 2, 3, 4, 5]) {
    const D = engine.DEMOS[i], H = new engine.Host(D.source, { nodes: D.nodes, memtop: D.memtop ?? null }), c = H.chip; let was = '', mine = null, seen = null, here = 0;
    while (!c.halted && c.cycles < 60000 && here < 3) {
      const r = c.words[c.state]?.routine || '', d = B.duty(r, { exp: c.regs[3], newcell: c.regs[2], display: c.regs[6] }); jobs.add(d.job);
      if (d.job === 'mark' && was !== 'mark') { mine = B.reach({ car: H.memory.car.slice(), cdr: H.memory.cdr.slice(), nodes: H.nodes }, [...c.regs].filter((v, k) => ![0, 1, 2].includes(k)).map(of)); seen = new Uint8Array(H.nodes); }
      if (d.job === 'sweep' && was === 'mark') { for (let a = 0; a < H.nodes; a++) if (H.memory.car[a] >>> 31) seen[a] = 1; let wrong = 0; for (let a = 2; a < H.nodes; a++) { if (seen[a]) marks++; if (seen[a] && !mine[a]) wrong++; if (!seen[a] && mine[a]) wrong++; } check(wrong === 0, 'program ' + (i + 1) + ', collection ' + (here + 1) + ': ' + wrong + ' pairs differ from what the chip marks'); rounds++; here++; }
      if (d.job) check(d.at >= 0, 'he is somewhere in ' + r); was = d.job; c.cycle();
    }
  }
  check(['mark', 'sweep', 'tie', ''].every(j => jobs.has(j)), 'he marks, sweeps, ties and rests'); return rounds + ' collections, ' + marks + ' marks compared';
}) && ok;

// The tray: every number finite, every bead in its cup, all that is in use shown.
ok = group('tray', check => {
  const code = engine.microcode(), table = B.classes(code.typeNames, n => code.types.get(n)), special = code.types.get('gc-special-type'); let shown = 0;
  for (const [i, cycles] of [[4, 15000], [4, 19000], [6, 60000], [7, 200000]]) {
    const D = engine.DEMOS[i], H = new engine.Host(D.source, { nodes: D.nodes, memtop: D.memtop ?? null }), c = H.chip; for (let k = 0; k < cycles && !c.halted; k++) c.cycle(); const t = new ChipTray(F.tray, F.rack, F.beads), top = engine.addrOf(c.regs[2]), mem = { car: H.memory.car, cdr: H.memory.cdr, nodes: H.nodes, top, all: false, table, special, leaf: w => H.symbolAt.has(w & 0xFFFFFF) && B.isPointer(w), symbol: a => H.symbolAt.has(a), alive: null };
    t.mode = 'all'; t.look(mem); t.hang(F.rack.hooks.map((h, k) => k < 5 ? { word: c.regs[3 + k] & engine.BODY_MASK, label: () => 'x' } : null)); t.signs = [{ at: [0, 0, 0], h: 8, text: '1' }]; for (let k = 0; k < 90; k++) t.step(0.05, {});
    let bad = 0, on = 0, used = 0; for (const v of t.data) if (!Number.isFinite(v)) bad++; for (let a = 0; a < 1024; a++) if (t.data[a * 32 + 3] > 0.5 || t.heart[a]) on++; for (let a = 0; a < H.nodes; a += t.k) { let u = 0; for (let j = a; j < a + t.k; j++) if (j <= top && (j === 0 || H.memory.car[j] || H.memory.cdr[j])) u = 1; used += u; }
    check(bad === 0, bad + ' numbers are not finite'); check(on === used, 'program ' + (i + 1) + ': ' + on + ' cups are filled and ' + used + ' should be'); check(!t.moving, 'the tray comes to rest'); check(Object.values(t.lists).every(([a, n]) => a >= 0 && n >= 0 && (a + n) * 16 <= t.data.length), 'the lists fit in the table'); shown += on;
    for (const a of [0, 5, 1000]) { const p = t.place(a * t.k); check(t.nodeAt(p[0], p[2]) === a * t.k, 'the cup under the pointer'); }
  }
  return shown + ' cups';
}) && ok;

// The table of facts, and the shapes made from it.
ok = group('picture', check => {
  check(F.pins.length === 48 && new Set(F.pins).size === 48, '48 different pins'); for (let i = 0; i < 32; i++) check(F.pins.includes('b' + i), 'pin b' + i);
  for (const n of ['ph1', 'ph2', 'freeze', 'read-state', 'load-state', 'int-req', 'ale', 'read', 'write', 'cdr', 'read-int', 'gc-needed', 'vdd', 'gnd']) check(F.pins.includes(n) && F.pinNotes[n], 'pin ' + n);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  for (const id of ['nil', 'memtop', 'newcell', 'exp', 'val', 'args', 'display', 'stack', 'retpc', 'ia', 'micro', 'nano', 'state', 'sense']) check(F.die.blocks.some(b => b.id === id), 'block ' + id);
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places)), world = G.build(F, null);
  check(F.viewOrder.length === views.size && F.viewOrder.every(v => views.has(v)), 'every view has a button');
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)) && (p.velvet === undefined || F.velvets[p.velvet]) && (p.demo === undefined || engine.DEMOS[p.demo]), 'preset ' + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, 'four lamps at most: ' + id); for (const thing of p.props) { check(typeof F.props[thing] === 'function', 'thing ' + thing + ' in ' + id); const q = new G.Mesh(), depth = q.stack.length; F.props[thing](q, { show() {}, lines() {}, bulb() {} }, F, -9, new G.Mesh()); check(q.stack.length === depth, 'the thing ' + thing + ' puts the pen back'); } }
  let bad = 0; for (const q of Object.values(world.mesh)) for (let i = 0; i < q.nv * G.STRIDE; i++) if (!Number.isFinite(q.data[i])) bad++; check(bad === 0, bad + ' numbers in the shapes are not finite');
  for (const v of F.movers) check(world.mesh['move:' + v.id]?.nv > 0, 'the walking thing ' + v.id); check(world.nets.names.length <= 1024, 'the lights fit in their table'); check(F.feet.length <= 3, 'shadows under three things and the screen');
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'view target ' + v.at);
  const keys = F.board.parts.find(p => p.kind === 'keyboard').rows.flatMap(r => r.keys.map(k => k[0])); check(new Set(keys).size === keys.length, 'no key twice'); return world.nets.names.length + ' lights';
}) && ok;
process.exit(ok ? 0 : 1);
