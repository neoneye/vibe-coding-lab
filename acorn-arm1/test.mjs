// Runs the ARM1Tests embedded in index.html's shared-code script block.
// Then checks the lit picture: its facts, its shapes, the cask and the flash limiter.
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
let ok = new Function(`${m[1]}; return ARM1Tests.run();`)();

// The picture: the table of facts, and the shapes made from it.
const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
function picture() {
  const { CHIP_FACTS: F, ChipGeometry: G } = new Function(block('chip-geometry') + block('chip-facts') + block('chip-cask') + block('chip-room') + '; return { CHIP_FACTS, ChipGeometry };')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  check(F.pins.length === 84 && new Set(F.pins).size === 84, '84 pins with 84 names');
  for (let i = 0; i < 26; i++) check(F.pins.includes('A' + i), 'pin A' + i);
  for (let i = 0; i < 32; i++) check(F.pins.includes('D' + i), 'pin D' + i);
  for (const [n, name] of [[1, 'ph2'], [2, 'ph1'], [9, 'reset'], [16, 'ale'], [17, 'A25'], [31, 'A11'], [34, 'A10'], [44, 'A0'], [46, 'D0'], [53, 'D7'], [56, 'D8'], [74, 'D26'], [77, 'D27'], [81, 'D31'], [82, 'nc'], [84, 'bw']]) check(F.pins[n - 1] === name, 'pin ' + n + ' is ' + name + ' in the manual');
  check(F.die.pads.length === 84 && F.die.pads.every(([x, y, s]) => x > 0 && x < 1 && y > 0 && y < 1 && [0, 1, 2, 3].includes(s)), 'a pad for each pin');
  const side = F.die.pads.map(p => p[2]).filter((s, i, a) => i === 0 || s !== a[i - 1]).join(''); check(side === '01230', 'the pads go once round the die in the order of the pins, found ' + side);
  for (const s of [0, 1, 2, 3]) check(F.die.pads.filter(p => p[2] === s).length === 21, '21 pads on side ' + s);
  check(Math.abs(F.die.w * F.die.h - 50) < 0.2, '50 square millimetres');
  const at = id => F.die.blocks.find(b => b.id === id);
  for (const b of F.die.blocks) { check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die'); for (const c of F.die.blocks) check(b === c || b.x + b.w <= c.x + 1e-6 || c.x + c.w <= b.x + 1e-6 || b.y + b.h <= c.y + 1e-6 || c.y + c.h <= b.y + 1e-6, 'blocks ' + b.id + ' and ' + c.id + ' do not overlap'); }
  check(F.die.blocks.filter(b => /^[rfis]\d+$/.test(b.id)).length === 25, '25 registers');
  for (const id of ['skip', 'trap', 'cond', 'bitctr', 'prio', 'dctl', 'pstat', 'regdec', 'psr', 'aludec', 'shdec', 'idec', 'areg', 'inc', 'alu', 'shift', 'shout', 'din', 'ir', 'pd', 'pf', 'dout']) check(at(id), 'block ' + id);
  const order = ['areg', 'inc', 'r15', 'r0', 'alu', 'shift', 'din', 'ir', 'dout'].map(id => at(id).x); check(order.every((x, i) => !i || x > order[i - 1]), 'the data path runs from left to right as in the floor plan');
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  check(F.viewOrder.length === views.size && F.viewOrder.every(v => views.has(v)), 'every view has a button');
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)), 'preset ' + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, 'four lamps at most: ' + id); for (const thing of p.props) check(typeof F.props[thing] === 'function', 'thing ' + thing + ' in ' + id); }
  const world = G.build(F, null);
  let bad = 0;
  for (const m of Object.values(world.mesh)) for (let i = 0; i < m.nv * G.STRIDE; i++) if (!Number.isFinite(m.data[i])) bad++;
  check(bad === 0, bad + ' numbers in the shapes are not finite');
  for (let i = 0; i < 32; i++) check(world.board.wired['D' + i], 'D' + i + ' is wired on the board');
  for (let i = 2; i < 20; i++) check(world.board.wired['A' + i], 'A' + i + ' is wired on the board');
  for (const v of F.movers) check(world.mesh['move:' + v.id]?.nv > 0 && 'xyz'.includes(v.axis) && (v.places || []).every(p => places.has(p)), 'the turning thing ' + v.id);
  for (const p of places) for (const thing of F.places[p].props) { const m = new G.Mesh(), depth = m.stack.length; F.props[thing](m, { show() {}, lines() {}, bulb() {} }, F, -9, new G.Mesh()); check(m.stack.length === depth, 'the thing ' + thing + ' puts the pen back'); for (let i = 0; i < m.nv * G.STRIDE; i++) if (!Number.isFinite(m.data[i])) { check(false, 'the thing ' + thing + ' has a number that is not finite'); break; } }
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'view target ' + v.at);
  const keys = F.board.parts.find(p => p.kind === 'keyboard').rows.flatMap(r => r.keys.map(k => k[0]));
  check(keys.length === 72 && new Set(keys).size === keys.length, '72 different keys, found ' + keys.length);
  const T = world.tube; check(T && Math.abs(2 * Math.hypot(T.hw, T.hh) - 340) < 8, 'the glass is 34 cm across');
  check(world.nets.names.length <= 1024, 'the lights fit in their table');
  for (const text of problems) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = picture() && ok;

// The cask: whatever is put on it, at rest it shows what the emulator's own shifter says.
function cask() {
  const problems = [], check = (good, text) => { if (!good && problems.length < 12) problems.push(text); }, { shifter } = new Function(m[1] + '; return { shifter };')(), C = new Function(block('chip-cask') + '; return ChipCask;')();
  let seed = 7, cases = 0; const rnd = () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0, words = [0, 1, 0xFFFFFFFF, 0x80000000, 0x7FFFFFFF, 0x90000400, 0xF0A5, ...Array.from({ length: 40 }, rnd)];
  const lit = (rows, v, sign, carry) => { let o = 0; for (let i = 0; i < 32; i++) if (v >>> i & 1) { if (rows[0] < 63 && i + rows[0] < 32) o |= 1 << (i + rows[0]); if (rows[1] < 63 && i >= rows[1]) o |= 1 << (i - rows[1]); } return (o | sign) >>> 0; };
  for (const v of words) for (const c of [0, 1]) { for (let t = 0; t < 4; t++) for (let n = 0; n < 72; n++) { const a = shifter(t, v, n, c, true), j = C.job(C.OPS[t], n, v, c), r = C.result(j); cases++; check(a.value === r.value && a.carry === r.carry, C.OPS[t] + ' ' + n + ' of ' + v.toString(16));
      const fill = t === 2 && v >>> 31 && n ? (n > 31 ? 0xFFFFFFFF : ~(0xFFFFFFFF >>> n)) : 0; check(lit(C.rows(j), v, fill) === a.value, 'the switches of the crossbar for ' + C.OPS[t] + ' ' + n); }
    const a = shifter(3, v, 0, c, false), r = C.result(C.job('RRX', 1, v, c)); cases++; check(a.value === r.value && a.carry === r.carry, 'RRX of ' + v.toString(16)); }
  for (const n of [1, -1, 7, -31, 32]) { let last = 0, ok = C.ease(0, n, 1) === 0 && C.ease(1, n, 1) === n; for (let t = 0; t <= 1; t += 0.001) { const x = Math.abs(C.ease(t, n, 1)); if (x < last - 1e-9) ok = false; last = x; } check(ok, 'the cask turns by ' + n + ' and never back'); }
  const odd = C.job('nonsense', NaN, Infinity); check(odd.op === 'LSL' && odd.amount === 0 && Number.isInteger(odd.bits), 'nonsense from a link is harmless');
  for (const text of problems) console.error('CASK failed: ' + text);
  console.log('barrel shifter: ' + cases + ' shifts compared with the emulator, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = cask() && ok;

// Calm flashing: a fast change of colour is averaged, everything else passes unchanged.
function calm() {
  const code = html.match(/<script id="chip-calm">([\s\S]*?)<\/script>/)[1], ScreenCalm = new Function(code + '; return ScreenCalm;')();
  const W = 96, H = 64, problems = [], check = (good, text) => { if (!good) problems.push(text); };
  const fill = (r, g, b, rows = [0, H]) => { const p = new Uint8ClampedArray(W * H * 4).fill(255); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, on = y >= rows[0] && y < rows[1]; p[q] = on ? r : 0; p[q + 1] = on ? g : 0; p[q + 2] = on ? b : 128; } return p; };
  const red = fill(255, 0, 0), cyan = fill(0, 255, 255), dark = fill(0, 0, 0), low = fill(255, 0, 0, [0, 24]);
  // the most flashes in one second in the middle of the picture; half a period in frames of 1/60 s
  const run = (a, b, half, seconds = 8) => {
    const c = new ScreenCalm(W, H, 1), at = (12 * W + 48) * 4, log = []; let far = null, dir = 0, same = true;
    for (let i = 0; i < seconds * 60; i++) { const px = Math.floor(i / half) % 2 ? a : b; c.step(px, 1 / 60); if (c.out !== px) same = false; const v = c.out[at] / 255, d = v - (far ?? v); if (far === null || Math.sign(d) === dir) far = v; else if (Math.abs(d) > 0.2) { dir = Math.sign(d); far = v; log.push(i); } }
    return { same, worst: Math.max(0, ...log.map(t => log.filter(q => q >= t && q < t + 60).length)) / 2, c };
  };
  for (const half of [1, 2, 5, 8]) for (const [a, b, name] of [[red, cyan, 'red and cyan'], [red, dark, 'red and black'], [low, dark, 'a red band']]) { const r = run(a, b, half); check(r.worst <= 3, name + ', ' + 30 / half + ' a second: ' + r.worst + ' flashes'); check(!r.same, name + ' is averaged'); }
  check(run(red, cyan, 60).same, 'one change a second passes byte for byte'); check(run(red, red, 5).same, 'a still picture passes byte for byte');
  const { c } = run(red, cyan, 2); for (let i = 0; i < 60 * 4; i++) c.step(red, 1 / 60); check(c.busy === 0 && c.out === red, 'the true picture comes back when the flashing ends');
  for (const text of problems) console.error('CALM failed: ' + text);
  console.log('calm flashing: ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = calm() && ok;

// The registers of the four modes: 25 in all, of which FIQ has R10 to R14 to itself.
function banks() {
  const problems = [], check = (good, text) => { if (!good) problems.push(text); }, { ARM1, Bus } = new Function(m[1] + '; return { ARM1, Bus };')(), cpu = new ARM1(new Bus());
  const own = [[], [10, 11, 12, 13, 14], [13, 14], [13, 14]], name = (mode, n) => own[mode].includes(n) ? mode * 16 + n : n, held = {}; let next = 1; const fresh = new Set();
  for (const mode of [0, 1, 2, 3]) { cpu.setMode(mode); for (let n = 0; n < 15; n++) { cpu.r[n] = held[name(mode, n)] = next++; fresh.add(name(mode, n)); } }
  check(fresh.size + 1 === 25, '25 registers with R15, found ' + (fresh.size + 1));
  const all = text => { for (const mode of [2, 0, 1, 3, 1, 0, 3, 2, 1]) { cpu.setMode(mode); for (let n = 0; n < 15; n++) { check(cpu.r[n] === held[name(mode, n)], text + ': R' + n + ' in mode ' + mode); check(cpu.userValue(n) === held[n], text + ': the user R' + n + ' seen from mode ' + mode); } } }; all('switching');
  for (const mode of [0, 1, 2, 3]) { cpu.setMode(mode); for (let n = 0; n < 15; n++) cpu.setUserValue(n, held[n] = next++); } all('written with ^');
  for (const mode of [0, 1, 2, 3]) { cpu.setMode(mode); const s = cpu.snapshot(); for (const k of [1, 2, 3, 0]) { cpu.setMode(k); cpu.r.fill(0); } cpu.restore(s); check(cpu.mode === mode, 'the mode after going back'); all('going back from mode ' + mode); }
  for (const text of problems.slice(0, 12)) console.error('BANKS failed: ' + text);
  console.log('registers: ' + (fresh.size + 1) + ', ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = banks() && ok;

// The bank of FIQ is the only thing that was changed in the shared code since it was first tested.
// With these passages put back, [as it is, as it was], the rest must be the same to the last byte.
const FIQ_BANK = [
  ["fiq: new Uint32Array(5), irq:",
    "fiq: new Uint32Array(7), irq:"],
  ["this.banked.fiq[3] = 0x0E000;",
    "this.banked.fiq[5] = 0x0E000;"],
  ["    if (this.mode === 1) {                     // FIQ has R10 to R14 of its own: R8 and R9 are everybody's\n      for (let n = 0; n < 2; n++) b.usr[n] = this.r[8 + n];\n      for (let n = 0; n < 5; n++) b.fiq[n] = this.r[10 + n];\n      return;\n    }\n",
    "    if (this.mode === 1) { for (let n = 0; n < 7; n++) b.fiq[n] = this.r[8 + n]; return; }\n"],
  ["    if (mode === 1) {\n      for (let n = 0; n < 2; n++) this.r[8 + n] = b.usr[n];\n      for (let n = 0; n < 5; n++) this.r[10 + n] = b.fiq[n];\n      return;\n    }\n",
    "    if (mode === 1) { for (let n = 0; n < 7; n++) this.r[8 + n] = b.fiq[n]; return; }\n"],
  ["if (index < 10 || this.mode === 0) return this.readReg(index);",
    "if (index < 8 || this.mode === 0) return this.readReg(index);"],
  ["if (index < 10 || this.mode === 0) { this.writeReg(index, value); return; }",
    "if (index < 8 || this.mode === 0) { this.writeReg(index, value); return; }"],
  ["const regs = new Uint32Array(32);",
    "const regs = new Uint32Array(34);"],
  ["regs.set(this.banked.irq, 28); regs.set(this.banked.svc, 30);",
    "regs.set(this.banked.irq, 30); regs.set(this.banked.svc, 32);"],
  ["this.banked.fiq.set(s.regs.subarray(23, 28));",
    "this.banked.fiq.set(s.regs.subarray(23, 30));"],
  ["this.banked.irq.set(s.regs.subarray(28, 30)); this.banked.svc.set(s.regs.subarray(30, 32));",
    "this.banked.irq.set(s.regs.subarray(30, 32)); this.banked.svc.set(s.regs.subarray(32, 34));"],
  ["which brings its own R10 to R14 with it",
    "which brings its own R8 to R14 with it"],
  ["    description: 'Each mode brings its own copy of some of the high registers. On this chip FIQ gets five — R10 to R14 — so a fast interrupt handler has scratch registers waiting for it and can start work without saving a thing. IRQ and supervisor get two each. On the ARM2, FIQ had R8 and R9 of its own as well.',\n    watch: 'R10 and R11 change inside FIQ mode and change back on the way out, without anything being saved or restored. R9 does not change back, because all four modes share it. The registers panel marks the banked ones, and the mode strip on the left follows along.',",
    "    description: 'Each mode brings its own copy of the high registers. FIQ gets seven — R8 to R14 — so a fast interrupt handler has scratch registers waiting for it and does not have to save a thing before it starts work. IRQ and supervisor get two each.',\n    watch: 'R8 and R9 change inside FIQ mode and change back on the way out, without anything being saved or restored. The registers panel marks the banked ones, and the mode strip on the left follows along.',"],
  ["        MOV R9, #&A9          ; every mode shares this one\n        MOV R10, #&A0         ; the ordinary R10\n        MOV R11, #&A1\n",
    "        MOV R8, #&A0          ; the ordinary R8\n        MOV R9, #&A1\n"],
  ["IN_FIQ  MOV R10, #&F0         ; FIQ's own R10, nothing was saved\n        MOV R11, #&F1\n        MOV R9, #&F9          ; but this is the R9 of everybody\n",
    "IN_FIQ  MOV R8, #&F0          ; FIQ's own R8, nothing was saved\n        MOV R9, #&F1\n        MOV R10, #&F2         ; R10 is banked here too\n"],
  ["BACK    MOV R1, R10           ; &A0 again, untouched all along\n        MOV R2, R9            ; &F9: what FIQ left behind\n",
    "BACK    MOV R11, R8           ; &A0 again, untouched all along\n"],
  ["    cpu.r[8] = 0xA8; cpu.r[10] = 0xAA; cpu.r[13] = 0xAD;\n    cpu.setMode(1);\n    eq(cpu.r[8], 0xA8, 'FIQ shares R8 with user on this chip');\n    eq(cpu.r[10], 0, 'and starts with its own R10');\n    cpu.r[10] = 0xFA; cpu.r[13] = 0xFD;\n    cpu.setMode(2);\n    eq(cpu.r[8], 0xA8, 'IRQ shares R8 with user');\n    eq(cpu.r[10], 0xAA, 'and R10 as well');\n",
    "    cpu.r[8] = 0xA8; cpu.r[13] = 0xAD;\n    cpu.setMode(1);\n    eq(cpu.r[8], 0, 'FIQ starts with its own R8');\n    cpu.r[8] = 0xF8; cpu.r[13] = 0xFD;\n    cpu.setMode(2);\n    eq(cpu.r[8], 0xA8, 'IRQ shares R8 with user');\n"],
  ["    eq(cpu.r[10], 0xAA, 'and user got its own back');\n",
    "    eq(cpu.r[8], 0xA8, 'and user got its own back');\n"],
  ["    eq(cpu.r[10], 0xFA, 'FIQ still has what it had');\n    eq(cpu.r[13], 0xFD, 'all five of them');\n",
    "    eq(cpu.r[8], 0xF8, 'FIQ still has what it had');\n    eq(cpu.r[13], 0xFD, 'all seven of them');\n"],
  ["    eq(cpu.r[1], 0xA0, 'and the ordinary R10 was never touched');\n    eq(cpu.r[2], 0xF9, 'but R9 is shared, so it kept what FIQ wrote');\n    eq(cpu.banked.fiq[0], 0xF0, 'while FIQ still has its own');\n    eq(cpu.banked.fiq[1], 0xF1, 'and its own R11');\n",
    "    eq(cpu.r[11], 0xA0, 'and the ordinary R8 was never touched');\n    eq(cpu.banked.fiq[0], 0xF0, 'while FIQ still has its own');\n    eq(cpu.banked.fiq[1], 0xF1, 'and its own R9');\n"]
];
function onlyTheBank() {
  let code = m[1]; const problems = [];
  for (const [is, was] of FIQ_BANK) { if (code.split(is).length !== 2) problems.push('found ' + (code.split(is).length - 1) + ' times: ' + is.slice(0, 60)); code = code.split(is).join(was); }
  const hash = createHash('sha256').update(code).digest('hex'); if (hash !== '8f47f0dadd528720c6a3f2169cba1a56a3b381b507eb79d30a9ffc6cef616d0b') problems.push('something else in the shared code is different');
  for (const text of problems) console.error('SHARED CODE failed: ' + text);
  console.log('shared code: ' + FIQ_BANK.length + ' passages about the bank of FIQ, the rest ' + (problems.length ? 'differs' : 'unchanged'));
  return problems.length === 0;
}
ok = onlyTheBank() && ok;

process.exit(ok ? 0 : 1);
