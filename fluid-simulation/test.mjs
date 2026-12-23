// Tests the simulation in index.html: the shared-code block together with the WebAssembly engine the page uses.
// Usage: node test.mjs   (under two minutes)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = id => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) { console.error(`${id} block not found`); process.exit(1); }
  return m[1];
};
const wasm = new WebAssembly.Module(Buffer.from(block("fluid-wasm").match(/BASE64 = "([^"]+)"/)[1], "base64"));
const F = new Function(`${block("shared-code")}; return FluidLab;`)();

let bad = 0;
const check = (name, ok, got = "") => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${got !== "" ? "  (" + got + ")" : ""}`); };
const near = (a, b, eps) => Math.abs(a - b) <= eps;

// A tank with one kind of liquid. detail 1.75 is what the scenes use.
function tank(set = {}, w = 80, seed = 5) {
  const s = F.create(new WebAssembly.Instance(wasm).exports, seed);
  s.setDims(w, 100, true);
  const l = F.LIQUIDS[set.liquid || "water"];
  Object.assign(s.cfg, F.DEFAULTS, { radius: 3 / 1.75, spacing: 1.9 / 1.75, maxParticles: 20000, fillPercent: 45, foam: 0, thickness: l.thick, stick: l.stick, tension: l.tension }, set);
  return s;
}
const run = (s, n) => { for (let i = 0; i < n; i++) s.tick(); return s; };
const all = (s, f) => { let a = 0; for (let i = 0; i < s.count(); i++) a += f(i); return a; };
const mean = (s, f, keep = () => true) => { let a = 0, n = 0; for (let i = 0; i < s.count(); i++) if (keep(i)) { a += f(i); n++; } return a / n; };
const energy = s => mean(s, i => 0.5 * (s.VX[i] ** 2 + s.VY[i] ** 2));
const finite = s => all(s, i => Number.isFinite(s.X[i] + s.Y[i] + s.VX[i] + s.VY[i] + s.C[i] + s.T[i] + s.F[i]) ? 0 : 1) === 0;
const surface = (s, from = 0, to = 1e9) => { const y = []; for (let i = 0; i < s.count(); i++) if (s.X[i] >= from && s.X[i] <= to) y.push(s.Y[i]); y.sort((a, b) => a - b); return y[Math.floor(y.length * 0.01)] - 0.5; };

// ---- the neighbour search and the density -----------------------------------------------------
{
  const s = tank(); s.reset(false); run(s, 40);
  // the densities belong to the places before the last correction: hold the liquid still and ask again
  s.cfg.gravity = 0; s.cfg.stiffness = 1e-6; s.cfg.nearStiffness = 0; s.cfg.tension = 0; s.VX.fill(0); s.VY.fill(0); s.cfg.linearDrag = 1;
  run(s, 2);
  let worst = 0; for (let i = 0; i < s.count(); i += 7) worst = Math.max(worst, Math.abs(s.RHO[i] - s.bruteDensity(i)));
  check("density by the grid = density by comparing everybody with everybody", worst < 0.12, "largest difference " + worst.toFixed(3) + " of " + s.restDensity().toFixed(2));
}

// ---- water that is left alone comes to rest and keeps its volume ------------------------------
for (const detail of [1, 1.75, 2.5]) {
  const s = tank({ radius: 3 / detail, spacing: 1.9 / detail }); s.reset(false); const n = s.count(), top0 = surface(s); run(s, 500);
  check(`still water is still at fineness ${detail}`, energy(s) < 0.02, "energy per drop " + energy(s).toFixed(4));
  check(`  and keeps its level`, near(surface(s), top0, 12) && s.count() === n && finite(s), `surface at ${surface(s).toFixed(1)}, poured in at ${top0.toFixed(1)}`);
}
{
  const s = tank({ gravity: 0, linearDrag: 0, tension: 0 }, 160); s.reset(false, [[0.3, 0.5, 0.4, 0.7, 0]]);
  for (let i = 0; i < s.count(); i++) { s.VX[i] = 0.3 + 0.3 * Math.sin(s.Y[i]); s.VY[i] = -0.1; }
  const m0 = [all(s, i => s.VX[i]), all(s, i => s.VY[i])]; run(s, 25); const m1 = [all(s, i => s.VX[i]), all(s, i => s.VY[i])];
  check("the pressure adds no momentum", near(m1[0] / m0[0], 1, 0.02) && near(m1[1] / m0[1], 1, 0.04), `${(m1[0] / m0[0]).toFixed(4)} and ${(m1[1] / m0[1]).toFixed(4)} of the start`);
}
{
  const flow = tank({ startShape: "column", fillPercent: 25 }, 120); flow.reset(false); const s0 = mean(flow, i => flow.X[i]); run(flow, 25); const s1 = mean(flow, i => flow.X[i]);
  const goo = tank({ startShape: "column", fillPercent: 25, liquid: "honey" }, 120); goo.reset(false); const h0 = mean(goo, i => goo.X[i]); run(goo, 25); const h1 = mean(goo, i => goo.X[i]);
  check("a column of water falls over faster than one of honey", s1 - s0 > 1.5 * (h1 - h0) && h1 > h0, `${(s1 - s0).toFixed(1)} and ${(h1 - h0).toFixed(1)}`);
  const v = tank({ viscosity: 0.6, viscosityQ: 0.6 }); v.reset(false); const u = tank({ viscosity: 0, viscosityQ: 0 }); u.reset(false);
  for (const s of [u, v]) for (let i = 0; i < s.count(); i++) s.VX[i] = s.Y[i] % 4 < 2 ? 1 : -1;
  run(u, 6); run(v, 6);
  check("viscosity slows layers that rub", energy(v) < 0.8 * energy(u), `${energy(v).toFixed(3)} against ${energy(u).toFixed(3)}`);
}

// ---- things that float and sink ----------------------------------------------------------------
{
  // share of a thing's area under the surface at rest, against its density divided by the liquid's (Archimedes)
  const afloat = (kind, liquid) => {
    const s = tank({ liquid, thickness: liquid === "honey" ? 0.3 : F.LIQUIDS[liquid].thick }); s.addThing(kind, 40, 40, 8); s.reset(false); run(s, 600);
    const b = s.obstacles[0]; let under = 0, n = 0;
    for (let k = 0; k < 40; k++) { s.tick(); const top = surface(s, 0, 22); for (let y = b.y - 14; y < b.y + 14; y += 0.5) for (let x = b.x - 14; x < b.x + 14; x += 0.5) if (s.probe(b, x, y) < 0) { n++; if (y > top) under++; } }
    return { share: under / n, y: b.y, want: F.SHAPES[kind].dens / F.LIQUIDS[liquid].dens };
  };
  for (const [k, l] of [["duck", "water"], ["ship", "water"], ["beach", "water"], ["brick", "mercury"], ["anvil", "mercury"]]) {
    const r = afloat(k, l); check(`${k} floats on ${l} at the right depth`, near(r.share, r.want, 0.13), `${Math.round(r.share * 100)} % under, Archimedes says ${Math.round(r.want * 100)} %`);
  }
  for (const k of ["brick", "anvil"]) { const r = afloat(k, "water"); check(`${k} sinks in water`, r.share > 0.99 && r.y > 85); }
}
{
  const s = tank({ wheelMotor: 0, startShape: "empty", faucetOn: true, faucetX: 65, faucetRate: 400 }); s.addThing("wheel", 40, 55, 15); s.reset(false); run(s, 200);
  check("water falling on the right side turns the wheel clockwise", s.obstacles[0].a > 0.5, s.obstacles[0].a.toFixed(2) + " radians");
}

// ---- two liquids, and heat ----------------------------------------------------------------------
{
  const pair = (liquid, second, secondPlace, n) => { const s = tank({ liquid, second, secondPlace, secondShare: 35 }); s.reset(false); run(s, n); return { s, a: mean(s, i => s.Y[i], i => s.C[i] < 0.5), b: mean(s, i => s.Y[i], i => s.C[i] > 0.5) }; };
  let r = pair("water", "oil", "beside", 500); check("oil comes to lie on water", r.a - r.b > 7, `mean depth ${r.a.toFixed(1)} and ${r.b.toFixed(1)}`);
  check("  and none of it has mixed", all(r.s, i => r.s.C[i] > 0 && r.s.C[i] < 1 ? 1 : 0) === 0);
  r = pair("oil", "mercury", "above", 500); check("mercury falls through oil", r.b - r.a > 12, `mean depth ${r.b.toFixed(1)} and ${r.a.toFixed(1)}`);
  const s = tank({ second: "ink", secondPlace: "beside", secondShare: 35 }); s.reset(false); const c0 = all(s, i => s.C[i]); run(s, 500); const c1 = all(s, i => s.C[i]);
  const mid = all(s, i => s.C[i] > 0.1 && s.C[i] < 0.9 ? 1 : 0) / s.count();
  check("ink spreads in water, and none is lost", mid > 0.2 && near(c1 / c0, 1, 0.01), `${Math.round(mid * 100)} % of the drops are in between, ${(c1 / c0 * 100).toFixed(2)} % of the ink is there`);
}
{
  const s = tank({ heater: 0.5, heaterWidth: 40, fizz: 0 }); s.reset(false); run(s, 300);
  const hot = mean(s, i => s.T[i]); s.cfg.heater = 0; s.cfg.cooling = 1; run(s, 600);
  check("a hot plate warms the water and the air cools it", hot > 0.02 && mean(s, i => s.T[i]) < hot, `${hot.toFixed(3)}, later ${mean(s, i => s.T[i]).toFixed(3)}`);
}
{
  const s = F.create(new WebAssembly.Instance(wasm).exports, 5); s.setDims(120, 100, true); F.load(s, "lamp"); let up = 0; for (let k = 0; k < 6; k++) { run(s, 200); up = Math.max(up, mean(s, i => s.Y[i] < 60 ? 1 : 0, i => s.C[i] > 0.5)); }
  check("the wax of the lava lamp rises", up > 0.15, Math.round(up * 100) + " % of it in the upper half");
}

// ---- tap, drain, limits -------------------------------------------------------------------------
{
  const s = tank({ startShape: "empty", faucetOn: true, faucetRate: 120, radius: 3, spacing: 1.9 }); s.reset(false); run(s, 300);
  check("the tap delivers what the slider says", near(s.count(), 600, 12), `${s.count()} drops in 5 s at 120 per second`);
  const d = tank({ drainOn: true, drainX: 50, drainWidth: 20 }); d.reset(false); const n = d.count(); run(d, 200);
  check("the drain drains", d.count() < n * 0.7 && near(d.count() + d.drained(), n, 3), `${n} drops, ${d.count()} left, ${d.drained()} gone`);
  const f = tank({ fillPercent: 85, radius: 1.2, spacing: 0.76, maxParticles: 20000 }, 160); f.reset(false); run(f, 20);
  check("20 000 drops fit", f.count() === 20000 && finite(f), f.count() + " drops");
}

// ---- outlines, scenes, repeatability --------------------------------------------------------------
{
  const s = tank(); let worst = 0;
  for (const kind of Object.keys(F.SHAPES)) if (kind !== "plank") { const b = s.addThing(kind, 40, 40, 8), q = s.probe(b, 40 + 8 * F.SHAPES[kind].bound * 1.5, 40); worst = Math.max(worst, q > 0 ? 0 : 1, Math.abs(Math.hypot(s.Q.nx, s.Q.ny) - 1)); }
  check("every shape has an outside with a direction", worst < 0.01);
}
for (const id of Object.keys(F.SCENES)) {
  const s = F.create(new WebAssembly.Instance(wasm).exports, 7); s.setDims(130, 100, true); F.load(s, id); run(s, 150);
  const out = all(s, i => s.X[i] < -1 || s.X[i] > 131 || s.Y[i] > 101 ? 1 : 0);
  check(`scene ${id}`, finite(s) && s.count() > 100 && out === 0 && s.obstacles.every(b => Number.isFinite(b.x + b.y + b.a)), s.count() + " drops");
}
{
  const go = () => { const s = F.create(new WebAssembly.Instance(wasm).exports, 7); s.setDims(130, 100, true); F.load(s, "mill"); run(s, 120); return [s.count(), all(s, i => s.X[i] * (i + 1)), s.obstacles[0].a].join(); };
  check("the same scene runs the same way twice", go() === go());
}

console.log(bad ? `${bad} FAILED` : "all passed");
process.exit(bad ? 1 : 0);
