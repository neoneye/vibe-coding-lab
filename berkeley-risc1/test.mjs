// Runs the RISC1Tests embedded in index.html's shared-code script block.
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
let ok = new Function(`${m[1]}; return RISC1Tests.run();`)();

// The picture: the table of facts, the shapes made from it, and the drum of register windows.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { CHIP_FACTS: F, ChipGeometry: G, ChipDrum: D, ChipProps: room } = new Function(block('chip-facts') + block('chip-geometry') + block('chip-drum') + block('chip-room') + '; return { CHIP_FACTS, ChipGeometry, ChipDrum, ChipProps: typeof ChipProps === \'undefined\' ? {} : ChipProps };')();
  const { CONFIGS, mapRegister, registerRole } = new Function(m[1] + '; return { CONFIGS, mapRegister, registerRole };')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  const finite = (mesh, name) => { let bad = 0; for (let i = 0; i < mesh.nv * G.STRIDE; i++) if (!Number.isFinite(mesh.data[i])) bad++; check(bad === 0, name + ': ' + bad + ' numbers are not finite'); };

  // the package, the die and the board
  check(F.pins.length === 84 && new Set(F.pins).size === 84, '84 different legs');
  for (let i = 0; i < 32; i++) check(F.pins.includes('AD' + i), 'leg AD' + i);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  for (const id of ['file', 'decd', 'decb', 'deca', 'xbar', 'shl', 'alu', 'pc', 'npc', 'lpc', 'imm', 'dio', 'oppla', 'ccpla', 'wctl', 'cwpdec', 'ir']) check(F.die.blocks.some(b => b.id === id), 'block ' + id);
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  check(F.viewOrder.every(v => views.has(v)) && views.has(F.opening.view), 'every button has a view');
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)), 'preset ' + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, 'four lamps at most: ' + id); for (const thing of p.props) check(typeof (room[thing] || F.props?.[thing]) === 'function', 'thing ' + thing + ' in ' + id); }
  const world = G.build(F, null);
  for (const [k, mesh] of Object.entries(world.mesh)) finite(mesh, k);
  for (let i = 0; i < 32; i++) check(world.board.wired['AD' + i], 'AD' + i + ' is wired on the board');
  for (const [id, v] of Object.entries(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'target of view ' + id);
  check(world.nets.names.length <= 512, 'the lights fit in their table');

  // the drum shows the same registers as the emulator's own map, in every window of both register files
  for (const cfg of Object.values(CONFIGS)) {
    const L = D.layout(cfg), near = (a, b) => Math.abs(Math.sin((a - b) / 2)) < 1e-9, columns = new Set();
    for (let phys = 0; phys < cfg.physical; phys++) columns.add(L.column(phys));
    check(columns.size === cfg.physical && Math.max(...columns) === cfg.physical - 1, cfg.key + ': one column of the die for each register');
    for (let w = 0; w < cfg.windows; w++) for (let slot = 0; slot < L.slots; slot++) {
      const r = cfg.globals + slot, phys = mapRegister(cfg, w, r), at = L.rowAngle(phys - cfg.globals) + L.angle(w);
      check(L.under(w, slot) === phys, cfg.key + ' window ' + w + ': r' + r + ' is under its line');
      check(near(at, L.rowAngle(slot)), cfg.key + ' window ' + w + ': row ' + phys + ' has turned to the line of r' + r);
      check(D.role(cfg, slot) === registerRole(cfg, r), cfg.key + ': the colour of r' + r);
      if (slot < cfg.low) { const callee = (w - 1 + cfg.windows) % cfg.windows; check(near(L.rowAngle(phys - cfg.globals) + L.angle(callee), L.rowAngle(cfg.highBase - cfg.globals + slot)), cfg.key + ': after a call out' + slot + ' lies where in' + slot + ' is read'); }
    }
    const step = Math.sin(L.angle(cfg.windows - 2) - L.angle(cfg.windows - 1)); check(step > 0, cfg.key + ': a call rolls the drum upwards');
    const B = D.build(F, cfg, null, world.nets, world); for (const k of ['rotor', 'stand', 'file']) finite(B[k], cfg.key + ' ' + k);
  }
  check(world.nets.names.length <= 512, 'the lights fit in their table, with the drum');
  for (const text of problems.slice(0, 20)) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = picture() && ok;
process.exit(ok ? 0 : 1);
