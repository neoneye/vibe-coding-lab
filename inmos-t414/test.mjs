// Runs the T414Tests embedded in index.html's shared-code script block,
// then checks that the lit picture shows what the emulator does.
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
let ok = new Function(`${m[1]}; return T414Tests.run();`)();

function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { F, G, M, T } = new Function(m[1] + block('chip-facts') + block('chip-geometry') + block('chip-many') + block('chip-room')
    + '; return { F: CHIP_FACTS, G: ChipGeometry, M: ChipMany, T: { DEMOS, compileOccam, compileAssembly, buildNetwork, Transputer, BIT, MOSTNEG } };')();
  const problems = [], check = (good, text) => { if (!good && !problems.includes(text)) problems.push(text); };
  const finite = (mesh, name) => { let bad = 0; for (let i = 0; i < mesh.nv * G.STRIDE; i++) if (!Number.isFinite(mesh.data[i])) bad++; check(bad === 0, name + ': ' + bad + ' numbers are not finite'); };

  // the package, the die, the tile and the board
  check(F.pins.length === 84 && new Set(F.pins).size === 84, '84 different legs');
  check(new Set(F.pinNo).size === 84 && F.pinNo[F.pins.indexOf('CapMinus')] === 1 && F.pinNo[F.pins.indexOf('ClockIn')] === 84 && F.pinNo[F.pins.indexOf('LinkOut0')] === 75, 'the legs keep their numbers');
  for (const n of [...F.AD, 'LinkIn3', 'LinkOut3', 'notMemRd', 'ClockIn']) check(F.pins.includes(n), 'leg ' + n);
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, 'block ' + b.id + ' lies on the die');
  const B = F.die.blocks; for (let i = 0; i < B.length; i++) for (let j = 0; j < i; j++) check(B[i].x >= B[j].x + B[j].w - 1e-6 || B[j].x >= B[i].x + B[i].w - 1e-6 || B[i].y >= B[j].y + B[j].h - 1e-6 || B[j].y >= B[i].y + B[i].h - 1e-6, 'blocks ' + B[j].id + ' and ' + B[i].id + ' do not overlap');
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  check(F.viewOrder.every(v => views.has(v)) && views.has(F.opening.view), 'every button has a view');
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)) && T.DEMOS[p.demo], 'preset ' + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, 'four lamps at most: ' + id); for (const thing of p.props) check(typeof F.props[thing] === 'function', 'thing ' + thing + ' in ' + id); }
  const world = G.build(F, null);
  for (const [k, mesh] of Object.entries(world.mesh)) finite(mesh, k);
  for (const n of F.AD) check(world.board.wired[n], n + ' is wired on the tile');
  for (const [id, v] of Object.entries(F.views)) check(typeof v.at !== 'string' || ['die', 'chip', 'board', 'spot'].includes(v.at) || world.common.byRef[v.at] || B.some(b => b.id === v.at), 'target of view ' + id);

  // the picture against the emulator: processes, packets, memory, and what an instruction touches
  let seen = 0, packets = 0, touched = 0, most = 0;
  const plain = T.Transputer.prototype.step;
  T.DEMOS.forEach((demo, d) => {
    const asm = demo.language === 'asm', program = asm ? T.compileAssembly(demo.source) : T.compileOccam(demo.source), boot = asm && program.processors[0].bytes.length <= 255, net = T.buildNetwork(program, { boot }), name = 'program ' + (d + 1);
    check(program.count <= F.spots.length, name + ' has a place for every processor');
    program.connections.forEach(([a, la, b, lb], i) => check(net.wires[2 + 2 * i].from === net.transputers[a].links[la] && net.wires[3 + 2 * i].from === net.transputers[b].links[lb], name + ': the fibres belong to the right links'));
    check(net.wires[0].from === net.host.end && net.wires[1].from === net.transputers[0].links[0], name + ': the first fibre is the terminal');
    const fibres = G.buildFibres([{ a: [0, 5, 0], b: [0, 5, 0] }, ...program.connections.map(([a, la, b, lb]) => ({ a: world.plugAt(a, la), b: world.plugAt(b, lb) }))], world.nets, 1); finite(fibres, name + ' fibres');
    const crowd = net.transputers.map(() => new M.Tracker(F.balloons.slots));
    T.Transputer.prototype.step = function () {
      if (net.transputers[this.id] !== this || !this.active) return plain.call(this);
      const before = { a: this.a, b: this.b, c: this.c }, n = this.stats.instructions, done = plain.call(this); if (this.stats.instructions === n) return done;
      const l = this.last, x = M.access(l.name, l.operand, before, l.wptr); if (!x) return done; touched++;
      if (l.name === 'stl') check(this.peek(x.at) === before.a, 'stl writes where the picture says'); if (l.name === 'stnl') check(this.peek(x.at) === before.b, 'stnl writes where the picture says');
      if (l.name === 'ldl' || l.name === 'ldnl') check(this.a === this.peek(x.at), l.name + ' reads where the picture says'); return done;
    };
    for (let n = 0; n < 60000 && net.step(); n++) {
      if (n % 37) continue;
      net.transputers.forEach((t, k) => {
        if (t.booting) return; const list = M.processes(t, program.processors[k].statics); seen += list.length; most = Math.max(most, list.length);
        check(list.filter(p => p.state === 'run').length === (t.active ? 1 : 0), name + ': one balloon has its flame lit, if any');
        check(new Set(list.map(p => p.w)).size === list.length, name + ': a process is in one place only');
        for (const p of list) check(((p.w - T.MOSTNEG) >>> 0) < 0x10000 && (p.w & 3) === 0, name + ': workspaces lie in memory');
        const slots = crowd[k].update(list, null, n).filter(s => s?.hit); check(slots.length === Math.min(list.length, F.balloons.slots), name + ': every process has a balloon'); check(new Set(slots.map(s => s.w)).size === slots.length, name + ': no two balloons for one process');
      });
    }
    T.Transputer.prototype.step = plain;
    for (const w of net.wires) for (const p of w.history) {
      packets++; const bits = M.bits(p.kind, p.byte), n = M.length(p.kind); check((p.end - p.start) === n * T.BIT, 'a packet is as long as its bits');
      if (p.kind === 'data') check((bits & 3) === 3 && ((bits >> 2) & 255) === p.byte && bits >> 10 === 0, 'the light spells the byte'); else check(bits === 1 && n === 2, 'the light spells the answer');
      const mid = M.packet({ history: [p] }, (p.start + p.end) / 2); check(mid && Math.abs(mid.at - 0.5) < 1e-9 && !M.packet({ history: [p] }, p.end) && !M.packet({ history: [p] }, p.start - 1), 'a packet is seen while it is under way');
    }
    const size = program.processors[0].bytes.length, kinds = M.memoryClass(size); check(kinds.filter(k => k === 2).length === M.HARD && M.HARD === M.HARD_WORDS.length, 'the words of the hardware have names'); check(kinds.filter(k => k === 1).length === Math.min(512 - M.HARD, Math.ceil(size / 4)), name + ': the program is as long as it looks');
  });
  check(world.nets.names.length <= 512, 'the lights fit in their table');
  for (const text of problems.slice(0, 20)) console.error('PICTURE failed: ' + text);
  console.log('picture: ' + world.nets.names.length + ' lights, ' + packets + ' packets, ' + seen + ' sightings of processes (at most ' + most + ' on one chip), ' + touched + ' memory accesses, ' + problems.length + ' problems');
  return problems.length === 0;
}
ok = picture() && ok;
process.exit(ok ? 0 : 1);
