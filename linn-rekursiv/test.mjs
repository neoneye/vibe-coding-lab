// Runs the RekursivTests embedded in index.html's shared-code script block.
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
let ok = new Function(`${m[1]}; return RekursivTests.run();`)();

// The lit picture only looks at the machine. The processor, its microcode, the nine programs and
// the text of the panels are held to these fingerprints: whoever changes them on purpose writes the new ones here.
const print = text => createHash("sha256").update(text).digest("hex");
for (const [name, text, want] of [
  ["emulator, microcode, compiler, programs", m[1], "a1c173c96ec09e85db3a8191b9cc41874d033990872d576a05bb921af49531f9"],
  ["panels and their text", html.match(/<main>[\s\S]*?<\/main>/)[0], "f199b5da6099ae19a1bfe52de42431e8faa9c3648e421908da0caec0c26b563d"],
]) if (print(text) !== want) { console.error("CHANGED: " + name + " " + print(text)); ok = false; }

// The picture: its table of facts, the shapes made from it, and the crates on the shelves.
function picture() {
  const block = id => html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'))[1];
  const { CHIP_FACTS: F, ChipGeometry: G, ChipCrates: C } = new Function(block("chip-facts") + block("chip-geometry") + block("chip-crates") + block("chip-room") + "; return { CHIP_FACTS, ChipGeometry, ChipCrates };")();
  const { buildSystem, DEMOS, powerCycle } = new Function(m[1] + "; return { buildSystem, DEMOS, powerCycle };")();
  const problems = [], check = (good, text) => { if (!good) problems.push(text); };
  const finite = (mesh, name) => { let bad = 0; for (let i = 0; i < mesh.nv * G.STRIDE; i++) if (!Number.isFinite(mesh.data[i])) bad++; check(mesh.nv > 0 && bad === 0, name + ": " + bad + " numbers are not finite"); };

  // the package, the die, the board, the views and the rooms
  check(F.pins.length === 299 && new Set(F.pins).size === 299, "299 different pins");
  for (const b of F.die.blocks) check(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001, "block " + b.id + " lies on the die");
  const views = new Set(Object.keys(F.views)), places = new Set(Object.keys(F.places));
  check(F.viewOrder.every(v => views.has(v)) && views.has(F.opening.view), "every button has a view");
  for (const [id, p] of Object.entries(F.presets)) check((!p.view || views.has(p.view)) && (!p.place || places.has(p.place)) && (p.demo === undefined || DEMOS[p.demo]), "preset " + id);
  for (const [id, p] of Object.entries(F.places)) { check(p.lights.length <= 4, "four lamps at most: " + id); for (const thing of p.props) check(typeof F.props?.[thing] === "function", "thing " + thing + " in " + id); }
  const world = G.build(F, null);
  for (const [k, mesh] of Object.entries(world.mesh)) finite(mesh, k);
  for (const [id, v] of Object.entries(F.views)) check(typeof v.at !== "string" || ["die", "chip", "board"].includes(v.at) || world.board.byRef[v.at] || F.die.blocks.some(b => b.id === v.at), "target of view " + id);
  check(world.nets.names.length <= 1024, "the lights fit in their table");

  // the crates: whatever a program does, the shelves come to show the pager table
  const source = q => { const o = q.objekt; return { key: q, slots: o.slots, half: o.half, base: o.base, free: o.free, vn: o.vn, vs: o.vs, va: o.va, vt: o.vt, vr: o.vr, name: t => String(t), stored: n => o.disk.has(n), last: o.lastAccess }; };
  const agrees = (S, src, name) => {
    let wrong = 0, seen = 0;
    for (let k = 0; k < S.L.bays; k++) {
      const s = k + S.aisle * S.L.bays, c = S.crates[k], p = c.i * 4, drawn = S.data[p + 3] > 0;
      if (src.vn[s] !== c.n || drawn !== (c.n !== 0)) { wrong++; continue; }
      if (!c.n) continue; seen++; const at = S.L.bay(k);
      if (c.words !== src.vs[s] || c.name !== String(src.vt[s]) || c.st !== S.status(src.vr[s]) || Math.hypot(S.data[p] - at[0], S.data[p + 1] - at[1], S.data[p + 2] - at[2]) > 0.05) wrong++;
    }
    check(wrong === 0, name + ": " + wrong + " bays differ from the table");
    check(S.data.every(Number.isFinite), name + ": finite numbers");
    return seen;
  };
  const look = { crates: "class", crane: 1 }, wait = (S, src, seconds) => { for (let i = 0; i < seconds * 60; i++) { S.follow(src, false); S.step(1 / 60, look); } };
  let crates = 0;
  DEMOS.forEach((d, k) => {
    for (const slots of new Set([d.slots ?? 256, 16, 64, 65536])) {
      const q = buildSystem(d.source, { slots, half: d.half, codeIn: d.codeIn }), S = new C.Store(F), name = d.title + ", " + slots + " slots"; let most = 0;
      for (let n = 0; n < 6 && !q.halted; n++) {
        for (let i = 0; i < 700 && !q.halted; i++) { q.stepMicro(); if (i % 9 === 0) { S.follow(source(q), i % 2 === 0); S.step(1 / 60, look); } }   // in the middle of a run
        for (const c of S.crates.slice(S.L.bays, C.SHELF)) check(!c.n, name + ": no crate outside the bays");
      }
      wait(S, source(q), 14); most = agrees(S, source(q), name + ", after a while"); S.settle(source(q), look); agrees(S, source(q), name + ", at once"); crates += most;
      check(S.crates.slice(C.SHELF).every(c => !c.n), name + ": nobody is left in the aisle");
      if (slots === 256) { powerCycle(q); S.settle(source(q), look); check(agrees(S, source(q), name + ", power cut") === 0, name + ": the shelves are empty after a power cut"); }
    }
  });
  for (const text of problems.slice(0, 20)) console.error("PICTURE failed: " + text);
  console.log("picture: " + world.nets.names.length + " lights, " + crates + " crates compared, " + problems.length + " problems");
  return problems.length === 0;
}
ok = picture() && ok;
process.exit(ok ? 0 : 1);
