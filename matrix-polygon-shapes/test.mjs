// Runs the tests embedded in index.html: MPTests (block shared-code) and TYTests
// (block shared-tiles), and checks that the investigation itself, its text, its numbers and
// the code that computes and draws them, is exactly the text the hashes below were made from.
// Change a text or a number on purpose and the hash changes with it.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) { console.error(`${id} block not found`); process.exit(1); }
  return m[1];
};
const shared = block("shared-code"), tiles = block("shared-tiles");
let ok = new Function(`${shared}; return MPTests.run();`)();
ok = new Function(`${shared}; ${tiles}; return TYTests.run();`)() && ok;

const check = (name, pass, more = "") => { console.log(`${pass ? "ok  " : "FAIL"} ${name}${pass ? "" : " " + more}`); if (!pass) ok = false; };
const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);

// The article, without the two switches that belong to the lit figures.
const article = html.slice(html.indexOf("<main>"), html.indexOf("</main>"))
  .replace(/<label class="lit-only">.*?<\/label>\n {4}/g, "")
  .replace(/<span style="white-space:nowrap">(n-gons\?)<\/span>/, "$1");
// The script after the shared code: measured results and the drawing of every figure.
const figures = html.slice(html.indexOf("</script>", html.indexOf('<script id="shared-code">')), html.indexOf('<script id="shared-tiles">')).trim();
const expected = { article: "09c2fb1950bcace1", computations: "5ac8f99887fe8ea8", figures: "c7643c1fc1773f20" };
for (const [name, text] of Object.entries({ article, computations: shared, figures })) check(`${name} unchanged`, sha(text) === expected[name], sha(text));

const scripts = [...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
check("every script parses", scripts.every((s) => { try { new Function(s); return true; } catch (e) { console.error(e.message); return false; } }));
const ids = [...html.replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
check("no id used twice", new Set(ids).size === ids.length, ids.filter((v, i) => ids.indexOf(v) !== i).join());
process.exit(ok ? 0 : 1);
