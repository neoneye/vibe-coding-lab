// Runs the TJTests embedded in index.html's shared-code script block, then plays real games on the built-in book
// and compares them with recorded results, so that the same seed keeps giving the same rounds.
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
let ok = new Function(`${m[1]}; return TJTests.run();`)();

// Recorded: per seed and memory (m: remembers, -: forgets) three rounds of accuracy, grades of real and written
// passages, the writer's grade before and after; then the dials, the judge's weights and the start of a passage.
const GOLD = {
  "1m":{"h":[[1,0.970973195,0.023151056,0.024130723,0.94730005],[0.98125,0.933314233,0.084875124,0.041850294,0.999159871],[0.99375,0.928333913,0.032171491,0.020943817,0.711897953]],"d":[0.009489246,0.773056372,0.031383202,0.113457893,0.111231061],"w":[-0.607603133,-0.664491623,2.00707407,-0.65345433,-0.00876114,-1.686882713,-0.239723341,0.14239666,-0.803448532,0.229984259,-0.05417444],"t":"i had been . but the martians had been at the . i had not know what is still . a"},
  "7m":{"h":[[1,0.974761937,0.024729079,0.023100165,0.987133916],[0.975,0.938733475,0.081237255,0.079702232,0.69405558],[0.86875,0.805581112,0.22050922,0.271759009,0.535825866]],"d":[0.719165564,1,0.448114402,0.314512089,0.218150929],"w":[-0.161967559,-0.613006653,0.510960874,0.667264413,1.142740021,-1.606155274,-0.509281394,0.633218843,-0.882855476,0.299936654,0.394769256],"t":"i heard it fumbling at the same . a number of noises , for that moment i raised "},
  "1-":{"h":[[1,0.970973195,0.023151056,0.024130723,0.94730005],[0.98125,0.917717983,0.054085425,0.037003991,0.165906464],[1,0.933954321,0.069078694,0.084969399,0.984308793]],"d":[0.627694878,0.145964218,0.557023881,0.54613158,0.158811886],"w":[0.083347116,0.162349806,1.143378808,0.848833349,0.784160553,-2.24433062,-0.20352536,0.757850951,-0.766445667,-0.29685484,0.528971094],"t":"they said . and over the treetops southwestward , and in its track rose early wi"},
  "7-":{"h":[[1,0.974761937,0.024729079,0.023100165,0.987133916],[0.98125,0.910545317,0.066305335,0.06229752,0.999987182],[1,0.978623343,0.016926678,0.010471208,0.995795482]],"d":[0.922904028,0.365155469,0.704575926,0.995185216,0.137917432],"w":[-1.170131971,-1.240102394,1.077209383,-1.256341032,0.079771568,0.016836734,0.092565242,0.075055828,-0.076032126,-0.020342811,0.17826869],"t":"after they a but saw and thought was out like me some waiting his i have said ; "}};
const SOURCE = "019178d22880b57de0ca24dba4ea0d1b45a819d9cd52c80bfe182c15d73cade6";   // of the tables, the writer, the clues, the judge and the game

const { TJ, TJX } = new Function(`${m[1].replace(/if \(typeof module[^\n]*/, "")}; return { TJ, TJX };`)();
const say = (name, good) => { console.log((good ? "ok   " : "FAIL ") + name); ok = ok && good; };
const src = m[1].slice(m[1].indexOf("const TJ = "), m[1].indexOf("\n// ---------- the court:")).trim();
say("the model's source is the recorded one", createHash("sha256").update(src).digest("hex") === SOURCE);
const body = TJ.stripGutenberg(html.match(/<script type="text\/plain" id="text-worlds">([\s\S]*?)<\/script>/)[1]), toks = TJ.tokenize(body);
const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 2e-8);
for (const key in GOLD) {
  const g = GOLD[key], G = new TJX.Court(toks, { seed: parseInt(key), memory: key.endsWith("m") });   // TJX.Court is what the page plays with
  for (let i = 0; i < 3; i++) G.playRound();
  say(`game ${key}`, G.history.every((h, i) => near([h.acc, h.realGrade, h.fakeGrade, h.before, h.after], g.h[i])) && near(TJ.DIALS.map(d => G.dials[d.key]), g.d) && near([...G.judge.w, G.judge.b], g.w) && G.fake(11).join(" ").startsWith(g.t));
}
process.exit(ok ? 0 : 1);
