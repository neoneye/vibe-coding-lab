// Runs the SixtyFiveOhTwoTests embedded in index.html's shared-code script
// block, then runs the cycle-level core in lockstep against the
// instruction-level core of ../mos-6510/, a separate implementation. Last, it
// builds the drawn chip and board from their table of facts and checks them.
// Usage: node test.mjs [lockstep trials, default 4000]
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const code = m[1];
let ok = new Function(`${code}; return SixtyFiveOhTwoTests.run();`)();

function lockstep(code6502, html6510, trials = 4000) {
  const m = html6510.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
  const { CPU6510, Bus } = new Function(m[1] + '; return { CPU6510, Bus };')();
  const { CPU6502, FlatBus, OPCODE_TABLE } = new Function(code6502 + '; return { CPU6502, FlatBus, OPCODE_TABLE };')();
  let seed = 12345;   // mulberry32
  const random = () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) & 0xFF;
  };
  let instructions = 0, failures = 0, aborted = 0;
  const opcodesSeen = new Set();
  for (let trial = 0; trial < trials && failures < 10; trial++) {
    const flat = new FlatBus(), bus = new Bus();
    for (let a = 0; a < 65536; a++) { const v = random(); flat.mem[a] = v; bus.ram[a] = v; }
    // $00/$01 read as plain RAM when every port bit is an output and the
    // port holds 0, which also keeps the 6510's I/O out of $D000-$DFFF.
    for (const [a, v] of [[0, 0xFF], [1, 0x00]]) { flat.mem[a] = v; bus.ram[a] = v; }
    const old = new CPU6510(bus), cpu = new CPU6502(flat);
    const pc = 0x0200 + ((random() << 8 | random()) % 0xC000);
    const regs = { a: random(), x: random(), y: random(), sp: random(), p: random() & 0xCF | 0x20 };
    Object.assign(old, { a: regs.a, x: regs.x, y: regs.y, sp: regs.sp, pc }); old.setP(regs.p);
    Object.assign(cpu, { a: regs.a, x: regs.x, y: regs.y, s: regs.sp, pc, resetting: 0, t: 0 }); cpu.setP(regs.p);
    for (let n = 0; n < 40; n++) {
      const entry = OPCODE_TABLE[bus.ram[old.pc]];
      if (entry.kind === 'jam' || entry.kind === 'unstable') { aborted++; break; }
      // Stop before anything writes the 6510's port registers.
      const { address } = old.address(entry, old.pc);
      const writes = ['STA','STX','STY','SAX','INC','DEC','ASL','LSR','ROL','ROR','SLO','RLA','SRE','RRA','DCP','ISC'].includes(entry.mnemonic) && entry.mode !== 'acc';
      if (writes && (address === 0 || address === 1)) { aborted++; break; }
      // A JSR whose own operand sits where it pushes: the real chip (and the
      // cycle core) fetch the high byte after the push and see the new value.
      // The instruction-level core read it first, so the two must differ here.
      if (entry.mnemonic === 'JSR' && (((old.pc + 2) & 0xFFFF) === (0x100 | old.sp) || ((old.pc + 2) & 0xFFFF) === (0x100 | ((old.sp - 1) & 0xFF)))) { aborted++; break; }
      const startPC = old.pc;
      const result = old.step();
      let cycles = 0;
      flat.log = []; flat.logging = true;
      do { cpu.endCycle(cpu.cycle()); cycles++; } while (cpu.t !== 0 && cycles < 12);
      flat.logging = false;
      instructions++; opcodesSeen.add(entry.code);
      const problems = [];
      if (cpu.a !== old.a) problems.push('A ' + cpu.a + ' vs ' + old.a);
      if (cpu.x !== old.x) problems.push('X');
      if (cpu.y !== old.y) problems.push('Y');
      if (cpu.s !== old.sp) problems.push('S');
      if (cpu.p !== old.p) problems.push('P ' + cpu.p.toString(16) + ' vs ' + old.p.toString(16));
      if (cpu.pc !== old.pc) problems.push('PC ' + cpu.pc.toString(16) + ' vs ' + old.pc.toString(16));
      if (cycles !== result.cycles) problems.push('cycles ' + cycles + ' vs ' + result.cycles);
      for (const [rw, a] of flat.log) if (rw === 'W' && flat.mem[a] !== bus.ram[a]) problems.push('mem $' + a.toString(16));
      for (let i = 0; i < result.writes.length; i += 2) { const a = result.writes[i]; if (a < 65536 && flat.mem[a] !== bus.ram[a]) problems.push('mem6510 $' + a.toString(16)); }
      if (problems.length) {
        failures++;
        console.error('LOCKSTEP trial ' + trial + ' $' + startPC.toString(16) + ' ' + result.text + ': ' + problems.join(', '));
        break;
      }
    }
  }
  const missing = OPCODE_TABLE.filter(e => (e.kind === 'legal' || e.kind === 'illegal') && !opcodesSeen.has(e.code)).map(e => e.code.toString(16) + ' ' + e.mnemonic + ' ' + e.mode);
  if (missing.length) console.log('not reached: ' + missing.join(', '));
  const stable = OPCODE_TABLE.filter(e => e.kind === 'legal' || e.kind === 'illegal').length;
  console.log('lockstep: ' + instructions + ' instructions, ' + opcodesSeen.size + ' of ' + stable + ' stable opcodes seen, ' + aborted + ' trials ended early, ' + failures + ' mismatches');
  return failures === 0;
}

const other = join(here, "..", "mos-6510", "index.html");
if (existsSync(other)) ok = lockstep(code, readFileSync(other, "utf8"), Number(process.argv[2] || 4000)) && ok;
else console.log("lockstep skipped: ../mos-6510/index.html not found");

// The picture: the table of facts, and the shapes made from it.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { CHIP_FACTS: F, ChipGeometry: G } = new Function(block('chip-facts') + block('chip-geometry') + '; return { CHIP_FACTS, ChipGeometry };')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  check(F.pins.length === 40, 'forty pins');
  for (let i = 0; i < 16; i++) check(F.pins.includes('A' + i), 'pin A' + i);
  for (let i = 0; i < 8; i++) check(F.pins.includes('D' + i), 'pin D' + i);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  for (const id of ['ir', 'timing', 'decode', 'control', 'p', 'ab', 'y', 'x', 's', 'alu', 'a', 'pc', 'dl']) check(F.die.blocks.some(b => b.id === id), 'block ' + id);
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)), 'preset ' + id);
  const world = G.build(F, null);
  let bad = 0;
  for (const m of Object.values(world.mesh)) for (let i = 0; i < m.nv * G.STRIDE; i++) if (!Number.isFinite(m.data[i])) bad++;
  check(bad === 0, bad + ' numbers in the shapes are not finite');
  for (let i = 0; i < 16; i++) check(world.board.wired['A' + i], 'A' + i + ' is wired on the board');
  for (let i = 0; i < 8; i++) check(world.board.wired['D' + i], 'D' + i + ' is wired on the board');
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'view target ' + v.at);
  check(world.nets.names.length <= 512, 'the lights fit in their table');
  for (const text of problems) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = picture() && ok;
process.exit(ok ? 0 : 1);
