// Runs the tests embedded in index.html, without a browser:
// - LCTests in the shared-code block (the ten codecs)
// - LCKitTests in the kit-code block (what the pressing room shows)
// - recorded results: every codec must give the same bits, byte for byte, for every preset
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
const shared = block("shared-code"), kit = block("kit-code");
let ok = new Function(`${shared}; return LCTests.run();`)();
ok = new Function(`${shared}; ${kit}; return LCKitTests.run();`)() && ok;

// preset: [bytes, hash of the input, then "bits:hash of the output" for each codec in order]
const SHARED = "562f2e441ef304b2";
const RECORDED = {
  "English prose": [1625, "2bc0d39ac235ed65", "13104:5ece4992b51ac2f2", "7737:11254514ef56452b", "7386:6576c8ab4e020ff8", "7514:392c2eb51bf713a3", "16760:901b847f5aec963a", "9357:9f42406e3e362079", "9738:3a32f1aa7d9ce935", "8169:fa053dc6f8547c75", "7307:c759b6c74d0da7e5", "7209:273a90568f5f08f8"],
  "abracadabra": [11, "045babdcd2118960", "96:efb1629dd0fc35f8", "129:72411803b353f18c", "93:ef80f09c34ef7724", "107:c5fd227e7877a063", "224:21f51465f025b105", "112:56d97528160a15f7", "103:3ba582d87b45dbc5", "113:e3a59d9b1e1f938a", "150:9df75d118c955faa", "166:9b356da908b2a1b4"],
  "banana": [6, "b493d48364afe44d", "56:388b2e4cc64788b2", "89:449a1ee9b157396b", "67:e09db64b367f95f3", "71:243cac5d8bcfa8f3", "176:66f11dcb23cc666f", "76:ca0e2c34b0de2939", "81:5650b56942ebd44b", "77:dad1034658ce57a9", "109:3339740122856195", "140:6f9ff2e73911b825"],
  "TOBEORNOTTOBEOR…": [24, "08a08dad02ee8a68", "200:2d97370236d0a7fd", "178:639dbe9d755c2636", "143:7f31d8d5bb93b91e", "161:7bb40e34755610d3", "296:06aa3c84b5f3b4c4", "147:f9079f80e823a152", "198:6d18a616929e0269", "176:0891a4a2729eda25", "205:d7993de81472a024", "288:ef13080377a59d0d"],
  "Server logs": [25506, "018cf9206d981ff2", "205608:689246a8d18f50f1", "126567:454b4b2dd89e79cd", "126012:f8bf94ff545488fd", "58119:d89c2b7c1edf4eae", "65624:083b717894c2b856", "43262:98e582e2268bac93", "58578:1e17e34c0de21e29", "44540:14a5daaecd61f7c9", "28599:7a4dcc3065eb7f87", "23745:323522eab138328f"],
  "JSON": [18772, "2e6b00a9c58dd766", "137592:f6c9650fbf0691c6", "74623:7cde8c1359d11335", "73761:082acf5b371acb15", "34383:2a4b84b4c3934cae", "33704:b4ebf7515e39b651", "23094:e2dfda0fac6d436c", "40498:570b0075909b7867", "29061:01b116915ddcf224", "12941:0e572acbe7c5f795", "9740:fb9a7ceaef01cd56"],
  "This page's JS": [34467, "d1c6ecaf849c6a76", "259888:2fb3297d1e647c1b", "171046:540cb695e37a3dda", "167063:b304234ca85970f9", "122662:727037f74c9642aa", "152984:6da0e88ee3918954", "99967:cdc9511a9f937ea1", "148922:70d229a28682d590", "117427:4e82d6dcb80df314", "78664:9a8a5e639db4964c", "74427:6df1f06ae1665edd"],
  "DNA with repeats": [12000, "96027b56b9d6ccbc", "93320:2aab7f531ae6736b", "24093:0b828cd50be315d2", "24218:2d9de8eaffa94573", "24463:9c2a50e5f0a5812f", "34952:226d3ef3ae755567", "28023:6dd009858a675a84", "40118:85301264e7989744", "28725:c3db7cb5fd0102bc", "19678:812e2a872c275b48", "21645:80481b2d98405e92"],
  "Fax scanlines": [12119, "6f2c6ded5277efa1", "24672:81698cf11625161e", "14191:c8e43655cd692f6c", "8666:078f119e7507f136", "6388:c95a7984f8382302", "19592:d070cce19601dd0a", "13132:2e9578a079f73139", "13266:0724ed820ab2c579", "8851:f0746e42b333630c", "9567:b9da233376258332", "8172:0eab400eddee43e3"],
  "Fibonacci word": [20000, "d53ef892ca9a5ca6", "161256:8c44f343eb5df275", "20067:654baf2275429b13", "19458:fde21135716eb73c", "12198:532151f256a99686", "30152:23e197250b71d7eb", "18997:32bb2fb7fe74368e", "12888:2414cfaae7be1c12", "7707:53b67467cae42a15", "1355:f88d4795d2178bfc", "245:d255d3ba93446894"],
  "Random bytes": [8192, "c4122918811021db", "66048:f5de0f4e0863369a", "68896:d67ff688bdff8b17", "67171:fc03f21409b480f1", "74716:a9149ede513998dd", "196568:b4aa0b412803dd6d", "73750:d9eae798abfa34f6", "79412:0d7c8df823d3c4ea", "93901:fc3f4d67525c6c72", "69188:fa51e45882f78502", "69159:9b9d4be160ce30c1"]
};
const sha = (b) => createHash("sha256").update(b).digest("hex").slice(0, 16);
let pass = 0, fail = 0;
const check = (name, cond, extra = "") => { if (cond) pass++; else { fail++; console.log("FAIL", name, extra); } };
check("the codec block is unchanged", sha(shared) === SHARED, sha(shared));
const LC = new Function(`${shared}; return LC;`)();
const a = html.indexOf("  function rng(seed)"), b = html.indexOf("  // ---------- state ----------");
const presets = new Function("$", html.slice(a, b) + "; return PRESETS;")(() => ({ textContent: shared }));
check("all presets are there", presets.map((p) => p.label).join() === Object.keys(RECORDED).join());
for (const p of presets) {
  let v = p.make();
  if (typeof v === "string") v = new TextEncoder().encode(v);
  const want = RECORDED[p.label] || [];
  check(p.label + ": input", v.length === want[0] && sha(v) === want[1]);
  LC.CODECS.forEach((c, i) => {
    const r = c.encode(v), got = r.bits + ":" + sha(r.bytes);
    check(`${p.label}: ${c.id}`, got === want[i + 2], got);
    const back = c.decode(r.bytes);
    check(`${p.label}: ${c.id} decodes`, back.length === v.length && sha(back) === want[1]);
  });
}
console.log(`Recorded results: ${pass} passed, ${fail} failed`);
process.exit(ok && !fail ? 0 : 1);
