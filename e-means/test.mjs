// Runs the EMTests embedded in index.html's shared-code script block, then compares whole runs
// with results written down for fixed seeds. Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
let ok = new Function(`${m[1]}; return EMTests.run();`)();

// Data: a weighted sum of all coordinates of 1000 points. Runs: [set-up, [updates, final MSE, weighted
// sum of the centroids] for e-means, Lloyd and the mini-batch baseline].
const GOLD = {"data":{"line":48027.66717252458,"blobs":44478.401247866765,"unequal":47677.71937037355,"grid":47954.31458321329,"hotspots":39427.35680326252,"rings":48636.65224358471,"uniform":47950.52349386935},
"runs":[
  [["uniform",5000,16,"random",7,{"T":5},25],[[785,0.008763261161544637,265.5552203310207],[25,0.009057477697493085,264.71057760495415],[785,0.009298782878399355,271.15661551760144]]],
  [["line",5000,5,"random",2,{"T":5},25],[[785,0.0048122005082853,22.319726682216032],[19,0.004812174347285579,22.314647762405862],[785,0.004812182649935444,22.31654286283641]]],
  [["line",5000,5,"random",2,{"T":5,"batchSize":4,"alpha0":1},25],[[6250,0.0009689332835260629,24.717119156780836],[19,0.004812174347285579,22.314647762405862],[6250,0.004813147529784909,22.32269634483535]]],
  [["grid",5000,16,"clump",4,{"T":5,"tau":0.1},25],[[785,0.005074133537362726,259.7407189477558],[24,0.013745449774000147,259.9558411575007],[785,0.017427707907694517,243.16076140269362]]],
  [["blobs",5000,8,"random",3,{"T":10,"batchSize":5000,"alpha0":1,"closing":false},10],[[10,0.006344386788931776,54.37652831356303],[10,0.005694746458181316,55.01853540434273],[10,0.009024507868878857,54.03246478724932]]],
  [["hotspots",2000,24,"pp",11,{"T":3,"batchLaw":"throughput"},25],[[48,0.0012347937557954905,590.3396624448596],[19,0.001250301335284834,590.5153995511482],[48,0.00125694687087431,591.5458937169063]]],
  [["rings",2000,12,"random",5,{"T":4},25],[[500,0.0088424107924913,158.74525439222305],[25,0.007273904166798222,158.5555976022851],[500,0.009235621594396682,160.10113212728947]]],
  [["unequal",2000,4,"pp",9,{"T":5},25],[[625,0.015400291842133238,18.72811264077052],[18,0.01540001676735813,18.732696291638607],[625,0.01551074350570413,18.737561883466896]]]]};
const { EM, EMX } = new Function(`${m[1]}; return { EM, EMX };`)();
const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * ((i % 97) + 1); return s; };
const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
let bad = 0, n = 0;
const check = (cond, name) => { n++; if (!cond) { bad++; console.error("FAIL: " + name); } };
for (const [ds, want] of Object.entries(GOLD.data)) check(same(sum(EM.makeData(ds, 1000, 20261110)), want), "points of " + ds);
for (const [[ds, size, k, init, seed, o, L], want] of GOLD.runs) {
  const x = EMX.data({ dataset: ds, n: size, dataSeed: 20261110, strays: 0 }), start = EM.initCentroids(x, size, k, seed, init);
  const e = new EM.Emeans(x, size, k, start, { ...o, seed });
  const sims = [e, new EM.Lloyd(x, size, k, start, { maxIter: L }), new EM.MacQueen(x, size, k, start, { T: o.T, batchSize: e.recipe.B, seed })];
  sims.forEach((s, i) => {
    const run = new EMX.Run(x, size, k, s); while (!s.done) run.step();
    check(s.updates === want[i][0] && same(run.mse, want[i][1]) && same(sum(s.c), want[i][2]), `${ds}, k ${k}, seed ${seed}, method ${i}`);
  });
}
console.log(`Fixed seeds: ${n - bad} passed, ${bad} failed`);
if (bad) ok = false;
process.exit(ok ? 0 : 1);
