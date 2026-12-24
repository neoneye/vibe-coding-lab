// Runs the checks of the three script blocks in index.html that need no browser.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) { console.error(id + " block not found"); process.exit(1); }
  return m[1];
};
const shared = block("shared-code");
let failed = 0;
const check = (name, good, more = "") => { if (!good) failed++; console.log(`${good ? "ok  " : "FAIL"} ${name}${good || !more ? "" : ": " + more}`); };

// 1. the cards: schema, links, editorial rules
check("dataset tests", new Function(`${shared}; return DataTests.run();`)());
const data = new Function(`${shared}; return { ELEMENTS, CATEGORIES, warnings: auditWarnings(ELEMENTS).length };`)();
check("no editorial warnings", data.warnings === 0, String(data.warnings));

// 2. nothing in the texts, numbers and sources changes by accident. After an intended edit of a card, put the new value here.
const hash = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
check("texts, facts and sources of all cards", hash(data.ELEMENTS) === "cfa98b53540839fc", hash(data.ELEMENTS));
check("categories", hash(data.CATEGORIES) === "dfb5866e36b2c5ba", hash(data.CATEGORIES));

// 3. the plan of the city: places, islands, heights, colours, the way to every idea
const city = new Function(`${shared}\n${block("city-code")}; return { bad: City.check(), order: City.order.map((e) => e.symbol) };`)();
check("plan of the city", city.bad.length === 0, city.bad.slice(0, 5).join("; "));
check("numbering of the cards", hash(city.order) === "38a6cd3c4faeb52d", hash(city.order));

// 4. the moving pictures: every run compares its result with an independent way to get it (D.ok), and every frame can be drawn
const { PICS, picRng } = new Function(`${block("moving-pictures")}; return { PICS, picRng };`)();
const symbols = new Set(data.ELEMENTS.map((e) => e.symbol));
check("every picture belongs to a card", Object.keys(PICS).every((s) => symbols.has(s)));
const COLOUR = /^(bg|dim|line|faint|soft|main|hi|good|bad|cool|white|ink|wall|c[0-7])$/;
const seeds = Number(process.argv[2]) || 4;
const wrong = [];
let frames = 0;
for (const [sym, p] of Object.entries(PICS)) for (let seed = 0; seed < seeds; seed++) {
  const say = (t) => wrong.push(`${sym}, seed ${seed}: ${t}`);
  try {
    const D = p.run(picRng(seed));
    if (!D.ok) say("wrong result");
    if (JSON.stringify(D.f) !== JSON.stringify(p.run(picRng(seed)).f)) say("the same seed gives another run");
    const looks = new Set();
    for (const st of D.f) {
      frames++;
      if (!st.s || /undefined|NaN|Infinity/.test(st.s)) say("caption: " + st.s);
      const sig = [];
      const num = (...v) => { for (const x of v) if (typeof x !== "number" || !Number.isFinite(x)) throw new Error("not a number in: " + st.s); sig.push(...v); };
      const col = (c) => { if (!COLOUR.test(c)) throw new Error("colour " + c); sig.push(c); };
      const pts = (P, c) => { P.forEach((q) => num(...q)); col(c); };
      p.draw({
        rect(x, y, w, h, c, a) { num(x, y, w, h); if (a !== undefined) num(a); col(c); }, line(a, b, c, d, k) { num(a, b, c, d); col(k); }, dot(x, y, r, c) { num(x, y, r); col(c); }, ring(x, y, r, c) { num(x, y, r); col(c); }, poly: pts, path: pts,
        text(t, x, y, z, c) { if (typeof t !== "string" || /undefined|NaN/.test(t)) throw new Error("text " + t); num(x, y, z); sig.push(t); col(c); },
      }, st, D);
      looks.add(sig.join());
    }
    if (looks.size < 2) say("stands still");
  } catch (e) { say(e.message); }
}
check(`${Object.keys(PICS).length} moving pictures, ${seeds} runs each, ${frames} frames`, wrong.length === 0, wrong.slice(0, 6).join("; "));

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
