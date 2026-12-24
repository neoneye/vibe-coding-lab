// Checks the instruction reference on the page against what the disassembler
// actually decodes. The engine lives in the shared-code script block.
// Then it builds the drawn chip, board and calculator from their table of facts,
// and checks how each instruction is split into turns on the four data lines.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const { INSTRUCTION_GROUPS, engineMnemonics } =
  new Function(`${m[1]}; return { INSTRUCTION_GROUPS, engineMnemonics };`)();

const documented = new Set(INSTRUCTION_GROUPS.flatMap(group => group.entries.map(entry => entry[0])));
const implemented = engineMnemonics();
const failures = [];
for (const name of implemented) if (!documented.has(name)) failures.push(`${name} is implemented but not documented`);
for (const name of documented) if (!implemented.has(name)) failures.push(`${name} is documented but the emulator has no such instruction`);

for (const message of failures) console.error("FAIL  " + message);
console.log(failures.length
  ? `${failures.length} failures`
  : `${documented.size} instructions documented, and the decoder names exactly those`);

// The picture: facts, shapes and the turns A1 A2 A3 M1 M2 X1 X2 X3.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>'))[1].replace("'use strict';", '');
  const { CHIP_FACTS: F, ChipGeometry: G, ChipLink: L, CPU4004, decode } = new Function('function render() {} let window = globalThis;' + m[1] + block('chip-facts') + block('chip-things') + block('chip-geometry') + block('chip-link') + '; return { CHIP_FACTS, ChipGeometry, ChipLink, CPU4004, decode };')();
  const problems = [], check = (good, text) => { if (!good && !problems.includes(text)) problems.push(text); };
  check(F.pins.length === 16, 'sixteen pins');
  for (const n of ['D0', 'D1', 'D2', 'D3', 'SYNC', 'TEST', 'CM-ROM', 'CM-RAM0']) check(F.pins.includes(n), 'pin ' + n);
  for (const n of F.pins) check(F.die.pads[n]?.every(Number.isFinite) && F.pinNotes[n], 'pad and note of ' + n);
  const ids = new Set(F.die.blocks.map(b => b.id)), parts = [0, 0, 0, 0];
  for (const b of F.die.blocks) { check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 && b.y + b.h <= 1, 'block ' + b.id + ' lies on the die'); (b.parts || []).forEach((n, i) => { parts[i] += n; }); }
  for (const a of F.die.blocks) for (const b of F.die.blocks) if (a !== b) check(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) < 0.002 || Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) < 0.002, 'blocks ' + a.id + ' and ' + b.id + ' lie apart');
  check(parts.join() === '1807,427,66,8', 'parts are ' + parts);
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)), 'preset ' + id);
  for (const p of Object.values(F.places)) for (const t of p.props) check(typeof F.props[t] === 'function', 'thing ' + t);
  const world = G.build(F, null); let bad = 0;
  const finite = q => { for (let i = 0; i < q.nv * G.STRIDE; i++) if (!Number.isFinite(q.data[i])) bad++; };
  Object.values(world.mesh).forEach(finite); for (const t in F.props) { const q = new G.Mesh(); F.props[t](q, null, F, -9, q); finite(q); }
  check(bad === 0, bad + ' numbers in the shapes are not finite');
  check(world.chip.die.gates.length === F.count.total && F.count.total === 2308, 'as many parts are drawn as are counted');
  for (const n of F.board.row.nets) check(world.board.wired[n], n + ' is wired on the board');
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || ids.has(v.at), 'view target ' + v.at);
  check(world.nets.names.length <= 512, 'the lights fit in their table');
  // Every opcode from random states: the turns must carry the right nibbles, and every
  // cell that changes must have a moment at which it changes.
  const random = G.randomFrom(4004), roll = n => Math.floor(random() * n); let turns = 0;
  for (let op = 0; op < 256; op++) for (let k = 0; k < 40; k++) {
    const cpu = new CPU4004(), pc = roll(4090); for (let i = 0; i < 4096; i++) cpu.rom[i] = i * 37 + k & 255; cpu.rom[pc] = op; cpu.rom[pc + 1] = roll(256);
    if (decode(cpu.rom, pc).name === '.BYTE' || op === 0xE3) continue;
    for (let i = 0; i < 16; i++) { cpu.r[i] = roll(16); cpu.romIn[i] = roll(16); } cpu.sp = roll(4); for (let i = 0; i < 4; i++) cpu.addresses[i] = roll(4096); cpu.pc = pc; cpu.a = roll(16); cpu.c = roll(2); cpu.test = roll(2); cpu.src = roll(256); cpu.bank = roll(8); for (let i = 0; i < 2048; i++) cpu.ram[i] = roll(16);
    const before = cpu.snapshot(), last = cpu.step(), p = L.plan(last, before, cpu), s = p.slots, name = last.text, x = L.table(before), y = L.table(cpu); turns += s.length;
    check(s.length === last.clocks, name + ' has ' + s.length + ' turns');
    check((s[0].value | s[1].value << 4 | s[2].value << 8) === pc && (s[3].value << 4 | s[4].value) === op, name + ' sends its address and gets its opcode');
    if (s.length === 16) { const a = s[8].value | s[9].value << 4 | s[10].value << 8; check((s[11].value << 4 | s[12].value) === cpu.rom[a], name + ' gets its second byte'); check(last.size === 1 || a === (pc + 1 & 4095), name + ' sends its second address'); }
    for (const t of s) { check(t.text && !/undefined|NaN/.test(t.text), name + ' ' + t.name + ' text: ' + t.text); check(!t.dir || t.value >= 0 && t.value < 16, name + ' ' + t.name + ' carries a nibble'); check(ids.has(t.from), name + ' ' + t.name + ' comes from ' + t.from); check(!t.device || F.board.devices[t.device], 'device ' + t.device); for (const id in t.blocks) check(ids.has(id), name + ' lights ' + id); for (const n in t.lines) check(F.pins.includes(n), name + ' drives ' + n); }
    for (const id of ['a', 'c', 'sp', 'r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'pc0', 'pc1', 'pc2', 'pc3']) check(x[id] === y[id] || p.land[id] > 0 && p.land[id] <= 1, last.name + ' changes ' + id + ' at no time');
    if (last.hi === 14 && last.n < 8) check(s[6].dir === 'out' && s[6].value === before.a, name + ' sends A'); if (last.hi === 14 && last.n >= 8) check(s[6].dir === 'in', name + ' reads');
  }
  for (const text of problems) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + world.chip.die.gates.length + ' parts, ' + turns + ' turns checked, ' + problems.length + ' problems');
  return problems.length === 0;
}
const drawn = picture();
process.exit(failures.length || !drawn ? 1 : 0);
