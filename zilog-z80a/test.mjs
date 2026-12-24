// Runs the Z80Tests embedded in index.html's shared-code script block.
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
let ok = new Function(`${m[1]}; return Z80Tests.run();`)();

// The picture: the table of facts, and the shapes made from it.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { CHIP_FACTS: F, ChipGeometry: G } = new Function(block('chip-facts') + block('chip-geometry') + block('chip-room') + '; return { CHIP_FACTS, ChipGeometry };')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  check(F.pins.length === 40 && new Set(F.pins).size === 40, 'forty pins');
  for (let i = 0; i < 16; i++) check(F.pins.includes('A' + i), 'pin A' + i);
  for (let i = 0; i < 8; i++) check(F.pins.includes('D' + i), 'pin D' + i);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  for (const id of ['decode', 'ir', 'timing', 'control', 'int', 'inc', 'pc', 'ir2', 'wz', 'sp', 'iy', 'ix', 'hl', 'de', 'bc', 'af', 'hl2', 'de2', 'bc2', 'af2', 'alu']) check(F.die.blocks.some(b => b.id === id), 'block ' + id);
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  check(F.viewOrder.length === views.size && F.viewOrder.every(v => views.has(v)), 'every view has a button');
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)), 'preset ' + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, 'four lamps at most: ' + id); for (const thing of p.props) check(typeof F.props[thing] === 'function', 'thing ' + thing + ' in ' + id); }
  const world = G.build(F, null);
  let bad = 0;
  for (const m of Object.values(world.mesh)) for (let i = 0; i < m.nv * G.STRIDE; i++) if (!Number.isFinite(m.data[i])) bad++;
  check(bad === 0, bad + ' numbers in the shapes are not finite');
  for (let i = 0; i < 16; i++) check(world.board.wired['A' + i], 'A' + i + ' is wired on the board');
  for (let i = 0; i < 8; i++) check(world.board.wired['D' + i], 'D' + i + ' is wired on the board');
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'view target ' + v.at);
  const keys = F.board.parts.find(p => p.kind === 'keyboard').rows.flatMap(r => r.keys.map(k => k[0]));
  check(keys.length === 74 && new Set(keys).size === 74, '74 different keys, found ' + keys.length);
  const T = world.tube; check(T && Math.abs(2 * Math.hypot(T.hw, T.hh) - 340) < 6, 'the glass is 34 cm across');
  check(world.nets.names.length <= 512, 'the lights fit in their table');
  for (const text of problems) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = picture() && ok;

// Calm flashing: a fast change of colour is averaged, everything else passes unchanged.
function calm() {
  const code = html.match(/<script id="chip-calm">([\s\S]*?)<\/script>/)[1], ScreenCalm = new Function(code + '; return ScreenCalm;')();
  const W = 96, H = 64, problems = [], check = (good, text) => { if (!good) problems.push(text); };
  const fill = (r, g, b, rows = [0, H]) => { const p = new Uint8ClampedArray(W * H * 4).fill(255); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, on = y >= rows[0] && y < rows[1]; p[q] = on ? r : 0; p[q + 1] = on ? g : 0; p[q + 2] = on ? b : 128; } return p; };
  const red = fill(255, 0, 0), cyan = fill(0, 255, 255), dark = fill(0, 0, 0), low = fill(255, 0, 0, [0, 24]);
  // the most flashes in one second in the middle of the picture; half a period in frames of 1/60 s
  const run = (a, b, half, seconds = 8) => {
    const c = new ScreenCalm(W, H, 2), at = (12 * W + 48) * 4, log = []; let far = null, dir = 0, same = true;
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
process.exit(ok ? 0 : 1);
