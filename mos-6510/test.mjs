// Runs the SixtyFiveTenTests embedded in index.html's shared-code script block.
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
let ok = new Function(`${m[1]}; return SixtyFiveTenTests.run();`)();

// The picture: the table of facts, and the shapes made from it.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { CHIP_FACTS: F, ChipGeometry: G } = new Function(block('chip-geometry') + block('chip-facts') + block('chip-tape') + block('chip-room') + '; return { CHIP_FACTS, ChipGeometry };')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  check(F.pins.length === 40 && new Set(F.pins).size === 40, 'forty pins');
  for (let i = 0; i < 16; i++) check(F.pins.includes('A' + i), 'pin A' + i);
  for (let i = 0; i < 8; i++) check(F.pins.includes('D' + i), 'pin D' + i);
  for (let i = 0; i < 6; i++) check(F.pins.includes('P' + i), 'pin P' + i);
  check(F.die.pads.length === 40 && F.die.pads.every(([x, y, s]) => x > 0 && x < 1 && y > 0 && y < 1 && [0, 1, 2, 3].includes(s)), 'a pad for each pin');
  const side = F.die.pads.map(p => p[2]).filter((s, i, a) => i === 0 || s !== a[i - 1]).join(''); check(side === '01230', 'the pads go once round the die in the order of the pins, found ' + side);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  for (const id of ['decode', 'ir', 'timing', 'control', 'p', 'ab', 'y', 'x', 's', 'alu', 'a', 'pc', 'dl', 'ddr', 'port', 'pio']) check(F.die.blocks.some(b => b.id === id), 'block ' + id);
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
  for (const v of F.movers) check(world.mesh['move:' + v.id]?.nv > 0 && 'xyz'.includes(v.axis) && (v.places || []).every(p => places.has(p)), 'the turning thing ' + v.id);
  for (const p of places) for (const thing of F.places[p].props) { const m = new G.Mesh(), depth = m.stack.length; F.props[thing](m, { show() {}, lines() {}, bulb() {} }, F, -9, new G.Mesh()); check(m.stack.length === depth, 'the thing ' + thing + ' puts the pen back'); for (let i = 0; i < m.nv * G.STRIDE; i++) if (!Number.isFinite(m.data[i])) { check(false, 'the thing ' + thing + ' has a number that is not finite'); break; } }
  for (const v of Object.values(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board'].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), 'view target ' + v.at);
  const keys = F.board.parts.find(p => p.kind === 'keyboard').rows.flatMap(r => r.keys.map(k => k[0]));
  check(keys.length === 66 && new Set(keys).size === 66, '66 different keys, found ' + keys.length);
  const T = world.tube; check(T && Math.abs(2 * Math.hypot(T.hw, T.hh) - 330) < 6, 'the glass is 33 cm across');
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

// The cassette: the lengths of the pulses, and what a load takes.
function tape() {
  const T = new Function(html.match(/<script id="chip-tape">([\s\S]*?)<\/script>/)[1] + '; return ChipTape;')();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); }, near = (a, b, d) => Math.abs(a - b) <= d;
  check(near(T.BYTE * 1000, 9.3, 0.02), 'a byte takes 9.30 ms, found ' + T.BYTE * 1000);
  const small = () => new T.Deck([{ title: 'one', bytes: 40 }, { title: 'two', bytes: 100 }, { title: 'taped over', bytes: 3000, spoiled: true }]);
  const load = (d, o = { motor: false, azimuth: 0 }) => { d.press('PLAY'); const got = []; for (let t = 0; t < 4000 && d.moving(o.motor); t++) for (const e of d.run(0.25, o)) got.push(e.type + e.i); return got.join(' '); };
  let d = small(); check(load(d) === 'found0 done0', 'the first PLAY loads the first program'); check(d.at > 14 && d.at < 24, 'in about 17 seconds, found ' + d.at); check(load(d) === 'found1 done1', 'the next PLAY loads the next one'); check(/error2/.test(load(d)), 'the spoiled one ends in an error');
  d.press('REWIND'); for (let t = 0; t < 400; t++) d.run(0.25, { motor: false, azimuth: 0 }); check(d.at === 0 && d.counter === 0, 'rewinding goes back to 000');
  d = small(); check(!/found/.test(load(d, { motor: false, azimuth: 8 })), 'with the azimuth screw off it finds nothing');
  const big = T.layout ? new T.Deck([{ title: 'big', bytes: 38911 }]) : null; check(big && big.length > 700 && big.length < 800, '38,911 bytes take over 12 minutes, found ' + big?.length);
  for (const text of problems) console.error('TAPE failed: ' + text);
  console.log('cassette: ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = tape() && ok;
process.exit(ok ? 0 : 1);
