// Smoke test of the embedded wasm engine (the Rust tests cover the logic).
// Usage: node test.mjs   (run ./build.sh and ./build-arena.sh first after changing the Rust code)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const ctx = {};
vm.runInNewContext(readFileSync(join(here, "swarm_wasm.js"), "utf8"), { globalThis: ctx });
const bytes = Buffer.from(ctx.SWARM_WASM_BASE64, "base64");
const { instance } = await WebAssembly.instantiate(bytes, {});
const e = instance.exports;

let failures = 0;
function check(cond, msg) {
  if (!cond) {
    failures++;
    console.error("FAIL:", msg);
  } else {
    console.log("ok:", msg);
  }
}
const readOut = (len) => new TextDecoder().decode(new Uint8Array(e.memory.buffer, e.out_ptr(), len));
function writeIn(text) {
  const b = new TextEncoder().encode(text);
  const p = e.buf_alloc(b.length);
  new Uint8Array(e.memory.buffer, p, b.length).set(b);
  return b.length;
}

check(e.course_count() >= 7, `course_count ${e.course_count()}`);
const info = readOut(e.course_info(0)).split("\n");
check(info[0] === "Open field" && Number(info[2]) > 0, `course_info(0) ${JSON.stringify(info)}`);
check(readOut(e.function_info()).split("\n").length >= 12, "function_info lists the registry");
for (let i = 0; i < e.course_count(); i++) {
  const note = readOut(e.course_info(i)).split("\n")[6] || "";
  check(note.length > 10, `course ${i} says how far evolution gets (${note.slice(0, 40)}…)`);
}

e.ga_new(0, 7);
e.ga_steps(400);
check(e.ga_generation() >= 1, `ga_generation ${e.ga_generation()}`);
check(Number.isFinite(e.ga_best_fitness()), `ga_best_fitness ${e.ga_best_fitness()}`);
check(readOut(e.ga_best_text()).length > 0, "ga_best_text");
check(e.ga_history_len() === e.ga_generation(), "history has one entry per generation");

check(e.replay_new(0, 1, 0) === 0, "replay_new with the evolver's best");
const w = e.replay_w(), h = e.replay_h();
check(new Uint8Array(e.memory.buffer, e.replay_cells_ptr(), w * h).length === w * h, `cells ${w}x${h}`);
let calls = 0;
while (!e.replay_step() && calls < 200) calls++;
check(calls <= 101, `replay finishes within the tick limit (${calls} steps)`);
check(e.replay_creature_count() === 12, "12 creatures");
const rec = new Int32Array(e.memory.buffer, e.replay_creatures_ptr(), 8 * e.replay_creature_count());
check(rec[0] === 1, "first creature has id 1");

const ref = readOut(e.reference_text(3));
check(e.replay_new(3, 5, writeIn(ref)) === 0, "replay a pasted program");
while (!e.replay_step());
check(e.replay_arrived() === 12, `reference solves the gate (${e.replay_arrived()} out)`);
check(e.replay_station_count() === 1, "one station");

const badLine = e.library_load(writeIn("; course 0 Open field\nmov $1,\nfoo"));
check(badLine === 2, `library_load reports the bad line (${badLine})`);
check(readOut(e.out_len()).includes("line 2"), "error text names the line");
check(e.replay_new(0, 1, writeIn("lpb 3")) > 0, "replay_new rejects a bad program");

const lib = `; course 0 Open field\n; fitness 1 generation 0\n${readOut(e.reference_text(0))}\n; course 1 Wall\n; fitness 1 generation 0\nmov $1,1\n`;
check(e.library_load(writeIn(lib)) === 0, "library_load ok");
const kept = readOut(e.out_len());
check(kept.includes("kept 1") && kept.includes("rejected 1"), `unverified programs are rejected on load (${kept})`);
check(readOut(e.library_text()).includes("; course 0 Open field"), "library_text");


// ---------- the arena engine and the shared code of the page ----------
vm.runInNewContext(readFileSync(join(here, "swarm_arena_wasm.js"), "utf8"), { globalThis: ctx });
const page = readFileSync(join(here, "index.html"), "utf8");
const shared = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const S = new Function(shared + "; return { b64bytes, Engine, parseArena, arenaText, setCell, resizeMap, growMaze, wallDistance, instructionLines, callNames, diffPrograms, riddleText, decodeTrace, TRACE_REC, libraryBlocks, layoutTree, packShare, unpackShare, breederHost };")();
const load = async (b64) => new S.Engine((await WebAssembly.instantiate(S.b64bytes(b64), {})).instance.exports);
const O = await load(ctx.SWARM_WASM_BASE64), A = await load(ctx.SWARM_ARENA_BASE64);
const tenth = O.x.course_count(), last = A.x.course_count() - 1;

// the first ten courses give the same results in both engines, tick for tick
let ticks = 0, same = true, traced = 0;
for (let c = 0; c < tenth; c++) {
  same &&= O.text("reference_text", c) === A.text("reference_text", c);
  for (const program of [O.text("reference_text", c), O.text("reference_text", 9), "mov $1,3\nmov $2,1\nf11 $0,$1\nlpb 3\nsub $5,1\nlpe\n"]) for (const seed of [1001, 5]) {
    O.x.replay_new(c, seed, O.put(program)); A.x.replay_new(c, seed, A.put(program));
    for (let end = 0; !end; ticks++) {
      end = O.x.replay_step(); if (A.x.replay_step() !== end) { same = false; break; }
      const n = O.x.replay_creature_count(), cells = O.x.replay_w() * O.x.replay_h();
      for (const [t, name, len] of [[Int32Array, "replay_creatures_ptr", n * 8], [Uint8Array, "replay_cells_ptr", cells], [Int32Array, "replay_marks_ptr", cells], [Int32Array, "replay_stations_ptr", O.x.replay_station_count() * 4]]) same &&= O.array(t, name, len).join() === A.array(t, name, len).join();
      for (let i = 0; i < n; i += 5) same &&= O.array(BigInt64Array, "replay_regs_ptr", 16, i).join() === A.array(BigInt64Array, "replay_regs_ptr", 16, i).join();
      traced += A.x.replay_trace() > 0;
    }
  }
}
check(same && ticks > 2000, `both engines replay the ten courses alike (${ticks} ticks)`);
check(traced > ticks / 2, "the arena engine traces the instructions");
for (const [c, seed, steps] of [[0, 7, 1200], [3, 1, 1500], [9, 3, 600]]) {
  for (const E of [O, A]) { E.x.ga_new(c, seed); E.x.ga_steps(steps); }
  check(O.text("ga_best_text") === A.text("ga_best_text") && O.x.ga_best_fitness() === A.x.ga_best_fitness() && O.x.ga_evaluations() === A.x.ga_evaluations() && O.array(Float64Array, "ga_history_ptr", O.x.ga_history_len()).join() === A.array(Float64Array, "ga_history_ptr", A.x.ga_history_len()).join(), `both engines breed alike on course ${c}`);
}
for (let i = 0; i <= last; i++) {
  const v = [...A.array(Float64Array, "floats_ptr", A.x.exam(i, A.put(A.text("reference_text", i))))];
  check(v.length === 8 && Math.min(...v) >= 0.8, `arena ${i} can be solved (worst of eight seeds ${Math.min(...v).toFixed(2)})`);
}

// a trace, decoded
A.x.replay_new(3, 1001, A.put(A.text("reference_text", 3)));
const before = A.array(Int32Array, "replay_creatures_ptr", A.x.replay_creature_count() * 8);
A.x.replay_step();
const nt = A.x.replay_trace(), runs = S.decodeTrace(A.array(Float64Array, "floats_ptr", nt * S.TRACE_REC), nt, before);
const lines = S.instructionLines(A.text("reference_text", 3)).length;
check(runs.length === 12 && runs.every((r) => r.who >= 0 && r.ops.length > 0 && r.ops.every((o) => o.pc >= 0 && o.pc < lines)), "every creature's instructions of a tick");

// arenas as text, and drawing one
const arena = S.parseArena(A.text("arena_text", 3));
check(S.arenaText(S.parseArena(S.arenaText(arena))) === S.arenaText(arena) && arena.map.length === O.x.replay_h(), "an arena survives being written and read");
check(A.x.custom_set(A.put(S.arenaText(arena))) === 0, "a copy of an arena can be used");
check(Math.min(...A.array(Float64Array, "floats_ptr", A.x.exam(last, A.put(A.text("reference_text", 3))))) >= 0.8, "and its program works there");
check(A.x.custom_set(A.put(S.arenaText({ ...arena, map: arena.map.map((r) => r.replace("E", "#")) }))) === 1 && /exit/.test(A.out(A.x.out_len())), "an arena without an exit is refused, with a reason");
check(S.setCell(arena.map, 3, 2, "F")[2][3] === "F" && arena.map[2][3] !== "F", "setCell leaves the old map alone");
const small = S.resizeMap(arena.map, 20, 9);
check(small.length === 9 && small.every((r) => r.length === 20) && /^#+$/.test(small[0]) && /^#+$/.test(small[8]), "resizing keeps the outer wall");
let open = true;
for (let seed = 1; seed <= 30; seed++) {
  const m = S.growMaze(31, 13, seed), seen = new Set(), todo = [];
  m.forEach((r, y) => [...r].forEach((c, x) => { if (c === "S" && !todo.length) todo.push([x, y]); }));
  while (todo.length) { const [x, y] = todo.pop(), k = x + "," + y; if (seen.has(k) || !m[y] || !m[y][x] || m[y][x] === "#") continue; seen.add(k); todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  open &&= m.every((r, y) => [...r].every((c, x) => c === "#" || seen.has(x + "," + y))) && m.join("").includes("E");
}
check(open, "every cell of a grown maze can be reached");
const wd = S.wallDistance(["#####", "#...#", "#...#", "#...#", "#####"], 4, 1);
check(wd.w === 13 && wd.data[6 * 13 + 6] === 1.5 && wd.data[5 * 13 + 5] === 0.5 && wd.data[4 * 13 + 4] < 0, "distances to the walls");

// programs, links, library
const d = S.diffPrograms("mov $1,1\nadd $1,2\nf11 $0,$1", "mov $1,1\nadd $1,3\nf11 $0,$1");
check(d.filter((l) => l.t === "add").length === 1 && d.filter((l) => l.t === "del").length === 1 && d.filter((l) => l.t === "same").length === 2, "one changed line in a diff");
check(S.riddleText([1, 5, 29, 0, 0, 34]).replace(/\s/g, "") === "5+29", `a sum reads as a sum (${S.riddleText([1, 5, 29, 0, 0, 34])})`);
const link = { c: 4, p: "mov $1,1 ; æ", a: S.arenaText(arena) };
check(JSON.stringify(S.unpackShare(S.packShare(link))) === JSON.stringify(link) && /^[\w-]+$/.test(S.packShare(link)), "a link holds the arena and the program");
check(S.libraryBlocks(lib).map((b) => b.course).join() === "0,1", "library blocks");

// breeding, the way the page does it
const got = { stats: null, tree: null, node: null }, queue = [];
const host = S.breederHost(await load(ctx.SWARM_ARENA_BASE64), (m) => { got[m.type] = m; }, 20, (f) => queue.push(f));
const settings = { population: 60, tournament: 3, crossover: 0.4, strangers: 0.05, brevity: 1, useLibrary: false };
host({ type: "start", run: 1, course: 0, custom: null, library: "", settings, seed: 3, running: true });
for (let k = 0; k < 400 && !(got.stats && got.stats.generation >= 8); k++) { const f = queue.shift(); if (!f) break; f(); }
check(got.stats && got.stats.generation >= 8 && got.stats.best.length > 0, `the breeder breeds with other settings (generation ${got.stats && got.stats.generation})`);
host({ type: "tree" });
const tree = S.layoutTree(got.tree.data);
check(tree.nodes.length > 50 && tree.best && tree.line.at(-1).id === tree.best.id && tree.nodes.every((n) => n.lane >= 0 && n.lane <= 1), `a family tree of ${tree.nodes.length} programs, ${tree.line.length} steps to the best`);
host({ type: "node", id: tree.best.id, ask: 1 });
check(got.node && got.node.program.trim().length > 0, "a program can be fetched from the tree");

process.exit(failures ? 1 : 0);
