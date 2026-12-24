// Runs the TimeGridTests and PlannerTests embedded in index.html's shared-code script block.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const block = (id) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) { console.error(`${id} block not found`); process.exit(1); }
  return m[1];
};
const ok = new Function(`${block("shared-code")}
  const place = (() => { ${block("place-data").replace('"use strict";', "")}; return { ZONE_LIST, CITY_LIST, COAST }; })();
  const atlas = { zones: Planner.parseZones(place.ZONE_LIST), cities: Planner.parseCities(place.CITY_LIST), byZone: {}, ids: Intl.supportedValuesOf("timeZone") };
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  for (const z of atlas.zones) { z.country = names.of(z.cc); atlas.byZone[z.id] = z; }
  const coast = Planner.readCoast(place.COAST);
  const sound = coast.length > 900 && coast.every((r) => r.length > 2 && r.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90));
  if (!sound) console.error("FAIL: the coast does not unpack");
  return [TimeGridTests.run(), PlannerTests.run(atlas), sound].every(Boolean);`)();
process.exit(ok ? 0 : 1);
