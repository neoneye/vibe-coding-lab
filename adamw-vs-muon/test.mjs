// Runs the tests embedded in index.html's shared-code script block, and checks that
// training still gives the numbers it gave when the page was first written.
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
const { Opt, OptTests, Land, LandTests } = new Function(`${m[1]}; return { Opt, OptTests, Land, LandTests };`)();
let ok = OptTests.run();
ok = LandTests.run() && ok;
const check = (name, cond, info = "") => { console.log(`  ${cond ? "ok  " : "FAIL"} ${name}${info ? `  (${info})` : ""}`); if (!cond) ok = false; };

// Recorded runs: the last minibatch loss, the held-out loss and the held-out accuracy of both networks.
const RECORDED = [
  {"task":"points","opts":{"dataset":"spiral3","n":300,"noise":0.03,"width":64,"depth":2,"seed":1},"seed":1,"steps":120,"h":{"batch":64,"adamw":{"lr":0.01,"beta1":0.9,"beta2":0.999,"eps":1e-8,"wd":0.01},"muon":{"lr":0.03,"momentum":0.95,"nesterov":true,"nsSteps":5,"wd":0.01,"scale":"keller"},"muonAll":false},"loss":[1.057602116783226,0.9939381836288913],"val":[1.031246306103783,0.9461553821337787],"acc":[0.5366666666666666,0.49333333333333335]},
  {"task":"points","opts":{"dataset":"moons","n":300,"noise":0.03,"width":32,"depth":1,"seed":3},"seed":7,"steps":60,"h":{"batch":32,"adamw":{"lr":0.01,"beta1":0.9,"beta2":0.999,"eps":1e-8,"wd":0.01},"muon":{"lr":0.03,"momentum":0.95,"nesterov":false,"nsSteps":5,"wd":0.01,"scale":"moonlight"},"muonAll":true},"loss":[0.15423407849174284,0.19057829202245735],"val":[0.0888177196064369,0.1265342321513706],"acc":[0.9833333333333333,0.9633333333333334]},
  {"task":"names","opts":{"ctx":3,"emb":12,"width":64,"depth":1,"seed":1},"seed":1,"steps":80,"h":{"batch":64,"adamw":{"lr":0.004,"beta1":0.9,"beta2":0.999,"eps":1e-8,"wd":0.1},"muon":{"lr":0.005,"momentum":0.95,"nesterov":true,"nsSteps":5,"wd":0.1,"scale":"keller"},"muonAll":false},"loss":[2.284921597924391,2.413024999749239],"val":[2.5645665888591895,2.5748219284696012],"acc":[0.22134387351778656,0.22332015810276679]},
];
for (const r of RECORDED) {
  const d = new Opt.Duel(r.task === "points" ? new Opt.PointsTask(r.opts) : new Opt.NamesTask(r.opts), r.seed);
  // the page keeps a trail of the weights while it trains; that must not change anything
  const trail = new Land.Trail(d.nets[0].paramCount());
  for (let i = 0; i < r.steps; i++) { d.trainStep(r.h); trail.add(d.step, d.nets); }
  const v = d.evaluate("val"), got = [d.loss[0][r.steps - 1], d.loss[1][r.steps - 1], v[0].loss, v[1].loss, v[0].acc, v[1].acc], want = [...r.loss, ...r.val, ...r.acc];
  // other engines round exp and tanh differently in the last digit, so not to the last bit
  const err = Math.max(...got.map((x, i) => Math.abs(x - want[i])));
  check(`recorded run: ${r.task}, seed ${r.seed}, ${r.steps} steps`, err < 1e-7, `largest difference ${err.toExponential(1)}`);
}

// The ground of the opening view was measured beforehand: measure a few of its spots again.
{
  const rec = JSON.parse(html.match(/^const OPENING = (\{.*\});$/m)[1]);
  const task = new Opt.PointsTask({ dataset: "spiral3", n: 300, noise: 0.03, width: 64, depth: 2, seed: 1 });
  const o = Land.openOpening(rec, new Opt.Net(task.spec, Opt.mulberry32(1))), s = task.evalSet("train");
  let worst = 0;
  for (const [i, j] of [[0, 0], [15, 18], [58, 17], [36, 30], [71, 47]]) {
    const at = { ...o.P, cx: o.P.cx + o.P.hx * (-1 + 2 * i / (o.nx - 1)), cy: o.P.cy + o.P.hy * (-1 + 2 * j / (o.ny - 1)) };
    const L = Land.sliceRow({ spec: task.spec, P: at, nx: 3, ny: 3, X: s.X, Y: s.Y, N: s.N }, 1)[1];
    worst = Math.max(worst, Math.abs(L - o.h[j * o.nx + i]));
  }
  check("the recorded ground of the opening run is right", worst < 1e-4, `largest difference ${worst.toExponential(1)} decades`);
}
process.exit(ok ? 0 : 1);
