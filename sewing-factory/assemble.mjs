// Joins index.html and the files in parts/ into the finished page, the way Jekyll does on GitHub Pages:
// the front matter is dropped and each {% include_relative … -%} line is replaced by that file.
//
//   node assemble.mjs out.html     writes the finished page, which can be opened straight from disk
//
// test.mjs uses it too. It also refuses parts that contain {{ or {%, because Jekyll would read those as Liquid.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export function assemble() {
  const src = readFileSync(join(here, "index.html"), "utf8");
  const m = src.match(/^---\n[\s\S]*?\n---\n/);
  if (!m) throw new Error("index.html: no front matter");
  return src.slice(m[0].length).replace(/\{% include_relative (\S+) -%\}\n/g, (_, file) => {
    const text = readFileSync(join(here, file), "utf8");
    if (/\{\{|\{%/.test(text)) throw new Error(`${file} contains {{ or {%, which Jekyll would read as Liquid; write it another way`);
    return text;
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.argv[2];
  if (!out) { console.error("usage: node assemble.mjs out.html"); process.exit(1); }
  writeFileSync(out, assemble());
}
