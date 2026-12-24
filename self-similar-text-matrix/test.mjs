// Runs the SSMTests embedded in index.html's shared-code script block, then compares what the page
// computes for two whole books with recorded fingerprints: counts, row sums, babble, and every pixel
// of the flat picture in all colour modes and letter orders.
// Usage: node test.mjs
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const m = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
if (!m) {
  console.error("shared-code block not found");
  process.exit(1);
}
const { SSM, PIC, ok } = new Function(`${m[1]}; return { SSM, PIC, ok: SSMTests.run() };`)();

const RECORDED = {
  alice: {
    "sym": "acf8256bd4790a67",
    "n": 50052,
    "g1": "bc6d3d2f8282416c",
    "g2": "ca427d33d36ed073",
    "g3": "599e73550ddabc25",
    "g4": "97099439bb71619e",
    "g5": 14258,
    "g6": 21255,
    "s6": 50047,
    "x6": 369349944,
    "rs": ["fdd4f102bd4a49d7", "bb7dfd8e97b4038e", "b652b0bcd370d949"],
    "babble": ["bb1fadbd6dc77f73", "3a94d0f3a6fcba92", "64e3b23f7af13ff4", "da8556d879934676", "28ceb16fc2ab5d57"],
  },
  relativity: {
    "sym": "e1cffc843f62cf97",
    "n": 177759,
    "g1": "5a494a2047b3f82d",
    "g2": "7636ab8b9f39fd98",
    "g3": "05d42de007db19e6",
    "g4": "6687eba93105846a",
    "g5": 23391,
    "g6": 39392,
    "s6": 177754,
    "x6": 872385657,
    "rs": ["a24c2558840211de", "7685c8a99a336381", "54250888a3afb14c"],
    "babble": ["fb96ea63b18ed8e3", "a6668b74a83ee100", "8e194a771072d893", "bde36787338b719c", "fe498e3df3cb9747"],
  },
  pictures: {
    "count alpha": ["0,2237,811,173", "8d29dd87f8ae31db", "d9cb137872d059c1", "e7fe91fb6f2c8aea", "6a0a7be8ad45c7be", "70f1385ce01f3b79"],
    "count freq": ["0,2237,811,173", "34a6f21d78b452eb", "0b4ea6cb051d4de1", "ed0c333ed1a13435", "9270832a0fd37a1f", "87dba19f70583a50"],
    "count vowel": ["0,2237,811,173", "f7aeda63a9d63222", "bef4f93e4ffe6372", "e254e874553d8453", "cc69a7a1b69f9774", "4ab9014b3e18cb5a"],
    "next alpha": ["0,2237,811,173", "28353801605c8e10", "c6611c6acef53fe2", "10c34b48414c841a", "90e9f15a0d841944", "6e039cf5919de16e"],
    "next freq": ["0,2237,811,173", "ef273059d7d07cc0", "1c322f2bb209fe03", "49ebfea3828ba930", "a5fc0123486ff8ab", "901e464dbbd2dba8"],
    "next vowel": ["0,2237,811,173", "16a67458e37371f9", "3ec76910fde9f1e5", "c1686b1c7564be79", "82378d530273925a", "13102b127e44f756"],
    "surprise alpha": ["0,2237,811,173", "d890680acbc50001", "4a0de1f2370d2247", "038ec39459853cd6", "3d88c4ea5520effe", "f677d39d10c6bf05"],
    "surprise freq": ["0,2237,811,173", "8e2eef8e68a6b835", "272a1b03b3843663", "a3189f6f61c6e19e", "b8fae4d4f7b4c4a0", "2fe710306843533d"],
    "surprise vowel": ["0,2237,811,173", "0d04602a93a515e4", "1e91ede830f3ba8f", "0ba43df677269e32", "0d0c790bb91003e1", "d96d98e5a6a98893"],
    "compare alpha": ["0,7368,3598,771", "a7180a86e73d8723", "359263a61b4e3cca", "4c62cd93e0a06441", "5cc3bd1d54000322", "c03972a260d41be5"],
    "compare freq": ["0,7368,3598,771", "3b580d091891543d", "398f0326fe9b7f12", "03f8c496820d849c", "ac2a63a73c488e72", "21f2e57d7ab78294"],
    "compare vowel": ["0,7368,3598,771", "fa3616472e265db4", "7c751bd91eadea34", "a1989c74507555ac", "5f8f05c2763207f6", "ab8326feaab46dfe"],
  },
};
const print = d => createHash("sha256").update(Buffer.from(d.buffer ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : d)).digest("hex").slice(0, 16);
const load = raw => { const sym = SSM.encode(SSM.stripGutenberg(raw)), M = SSM.count(sym); return { sym, M, rs: [null, SSM.rowSums(M, 1), SSM.rowSums(M, 2), SSM.rowSums(M, 3)] }; };
const alice = load(html.match(/<script type="text\/plain" id="text-alice">([\s\S]*?)<\/script>/)[1]);
const relativity = load(readFileSync(join(here, "texts/relativity.txt"), "utf8"));
let same = 0, differ = 0;
const compare = (name, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) same++; else { differ++; console.log("DIFFERENT", name, JSON.stringify(a), JSON.stringify(b)); } };
for (const [name, t] of Object.entries({ alice, relativity })) {
  let s6 = 0, x6 = 0; for (const [k, c] of t.M.g[6]) { s6 += c; x6 = (x6 + k * c) % 1000000007; }
  const got = { sym: print(t.sym), n: t.sym.length, g1: print(t.M.g[1]), g2: print(t.M.g[2]), g3: print(t.M.g[3]), g4: print(t.M.g[4]), g5: t.M.g[5].size, g6: t.M.g[6].size, s6, x6, rs: [1, 2, 3].map(d => print(t.rs[d])), babble: [1, 2, 3, 4, 5].map(k => print(Buffer.from(SSM.babble(t.M, k, 360, SSM.makeRng(7))))) };
  for (const k in RECORDED[name]) compare(name + " " + k, got[k], RECORDED[name][k]);
}
const deep = [PIC.deepIndex(alice.M), PIC.deepIndex(relativity.M)];
for (const [name, want] of Object.entries(RECORDED.pictures)) {
  const [mode, order] = name.split(" "), ORD = SSM.letterOrder(alice.M, order), POS = []; ORD.forEach((l, i) => POS[l] = i);
  const st = { A: alice, B: relativity, mode, max: PIC.maxima(alice, relativity, mode), min: 1 };
  const plane = d => print(PIC.plane(st, ORD, d, new Uint8ClampedArray(SSM.POW[d] ** 2 * 4), PIC.paint));
  const block = (p, n) => { const out = new Uint8ClampedArray(27 * 27 * 4); PIC.block(st, POS, p, n, out, PIC.paint, deep); return print(out); };
  compare(name, [st.max.join(), plane(1), plane(2), block([20, 0], [8, 5]), block([17, 0], [21, 5]), block([1, 8], [14, 4])], want);
}
console.log(same + " fingerprints equal, " + differ + " different");
process.exit(ok && !differ ? 0 : 1);
