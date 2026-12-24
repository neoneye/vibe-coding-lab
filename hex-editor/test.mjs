// node hex-editor/test.mjs
// Takes the shared code out of the page and checks it: above all that a saved copy never has a wrong byte.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { crc32 as zlibCrc, gzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "index.html"), "utf8");
const code = /<script id="shared-code">([\s\S]*?)<\/script>/.exec(page)[1];
const { HX, Formats } = new Function(code + "\nreturn { HX, Formats };")();

let passed = 0, failed = 0;
const ok = (name, good, extra = "") => { if (good) passed++; else { failed++; console.log("FAILED", name, extra); } };
const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
const throws = f => { try { f(); return false; } catch { return true; } };
let seed = 12345; const rnd = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
const random = n => Uint8Array.from({ length: n }, () => rnd(256));
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer());
const reader = (source, doc = new HX.Doc(source.size)) => new HX.Reader(source, doc.snapshot());

/* ---- 1. Overwriting and saving, against an independent model ----
   The model keeps changed bytes in a Map and writes them into 64 KiB blocks of the file: slow, plain, easy to check by eye. */
const CHUNK = 65536;
class Model {
  constructor(source) { this.source = source; this.edits = new Map(); this.history = []; }
  overwrite(start, text, mode) {
    let values;
    if (mode === "hex") { const compact = text.replace(/\s/g, ""); if (!/^(?:[0-9a-fA-F]{2})+$/.test(compact)) return false; values = compact.match(/../g).map(v => parseInt(v, 16)); }
    else { if (!text || /[^\x00-\x7f]/.test(text)) return false; values = Array.from(text, c => c.charCodeAt(0)); }
    if (start + values.length > this.source.size) return false;
    const previous = [];
    values.forEach((value, i) => { previous.push([start + i, this.edits.get(start + i)]); this.edits.set(start + i, value); });
    this.history.push(previous); return true;
  }
  undo() { const previous = this.history.pop(); if (previous) for (const [offset, value] of previous) if (value === undefined) this.edits.delete(offset); else this.edits.set(offset, value); }
  async save() {
    const indices = [...new Set([...this.edits.keys()].map(o => Math.floor(o / CHUNK)))].sort((a, b) => a - b), parts = []; let cursor = 0;
    for (const index of indices) {
      const start = index * CHUNK; if (start > cursor) parts.push(this.source.slice(cursor, start));
      const bytes = new Uint8Array(await this.source.slice(start, start + CHUNK).arrayBuffer());
      for (let i = 0; i < bytes.length; i++) if (this.edits.has(start + i)) bytes[i] = this.edits.get(start + i);
      parts.push(bytes); cursor = start + bytes.length;
    }
    parts.push(this.source.slice(cursor)); return new Blob(parts, { type: "application/octet-stream" });
  }
}
for (const size of [1, 2, 15, 16, 17, 255, 4096, CHUNK - 1, CHUNK, CHUNK + 1, 3 * CHUNK + 777, 1500000]) {
  const source = new Blob([random(size)]), model = new Model(source), doc = new HX.Doc(size); let good = true;
  ok(`untouched copy, ${size} bytes`, same(await bytesOf((await HX.buildCopy(source, doc.snapshot())).blob), await bytesOf(source)));
  for (let step = 0; step < 300; step++) {
    if (rnd(5) === 0) { model.undo(); doc.undo(); }
    else {
      const mode = rnd(2) ? "hex" : "ascii", n = 1 + rnd(rnd(8) ? 12 : 400), text = mode === "hex" ? Array.from(random(n), b => HX.hex(b)).join(rnd(2) ? " " : "") : Array.from(random(n), b => String.fromCharCode(b & 127)).join("");
      const near = rnd(3) === 0 && size > CHUNK ? Math.max(0, CHUNK * (1 + rnd(Math.floor(size / CHUNK))) - rnd(20)) : rnd(size), at = Math.min(size - 1, near);
      const did = model.overwrite(at, text, mode); let mine = true;
      try { const bytes = HX.parseReplacement(text, mode); if (at + bytes.length > doc.size) mine = false; else doc.overwrite(at, bytes); } catch { mine = false; }
      if (did !== mine) good = false;
    }
    if (doc.modified !== model.edits.size || doc.size !== size) good = false;
  }
  ok(`300 edits accepted, refused and counted alike, ${size} bytes`, good);
  const a = await bytesOf(await model.save()), { blob, checked } = await HX.buildCopy(source, doc.snapshot()), b = await bytesOf(blob);
  ok(`the saved copy has the same bytes as the model, ${size} bytes`, same(a, b)); ok("same type of download", blob.type === "application/octet-stream"); ok("read back", checked > 0);
  while (doc.undos.length) doc.undo();
  ok(`undoing everything gives the file back, ${size} bytes`, !doc.changed && doc.pieces.length === 1 && same(await bytesOf((await HX.buildCopy(source, doc.snapshot())).blob), await bytesOf(source)), doc.pieces.length);
}
for (const text of ["", " ", "4", "48 6", "4G", "48,65", "0x48", "æ", "a\u0080"]) for (const mode of ["hex", "ascii"]) {
  const m = new Model(new Blob([new Uint8Array(64)])), did = m.overwrite(0, text, mode); ok(`"${text}" as ${mode}`, did === !throws(() => HX.parseReplacement(text, mode)));
}

/* ---- 2. Inserting, deleting, replacing, undo and redo, against a plain array ---- */
for (const size of [0, 1, 50, 5000, 2 * CHUNK + 100]) {
  const start = random(size), source = new Blob([start]), doc = new HX.Doc(size), past = [Array.from(start)], future = []; let now = past[0], good = true, why = "";
  const check = async () => { const r = reader(source, doc), all = await r.read(0, doc.size); if (!same(all, now)) { good = false; why ||= "read"; } if (doc.size) { const at = rnd(doc.size), n = rnd(200); if (!same(await r.read(at, n), now.slice(at, at + n))) { good = false; why ||= "part"; } } };
  for (let step = 0; step < 250; step++) {
    const kind = rnd(10);
    if (kind < 2 && past.length > 1) { doc.undo(); future.push(past.pop()); now = past[past.length - 1]; }
    else if (kind === 2 && future.length) { doc.redo(); past.push(future.pop()); now = past[past.length - 1]; }
    else {
      const list = []; let at = 0, next = [], cursor = 0;
      for (let k = 0; k <= (kind === 9 ? 12 : 0); k++) { at = Math.min(doc.size, cursor + rnd(Math.max(1, Math.ceil((doc.size - cursor + 1) / (kind === 9 ? 4 : 1))))); const del = Math.min(doc.size - at, kind % 3 === 0 ? 0 : rnd(20)), bytes = random(kind % 3 === 1 ? 0 : kind % 3 === 2 && rnd(2) ? del : rnd(20)); list.push({ at, del, bytes }); next = next.concat(now.slice(cursor, at), Array.from(bytes)); cursor = at + del; }
      next = next.concat(now.slice(cursor)); doc.edit(list); now = next; past.push(now); future.length = 0;
    }
    if (doc.size !== now.length) { good = false; why ||= "size"; }
    if (step % 10 === 0 || size < 100) await check();
  }
  await check(); ok(`250 mixed edits, ${size} bytes`, good, why);
  const { blob } = await HX.buildCopy(source, doc.snapshot()); ok(`and the saved copy, ${size} bytes`, same(await bytesOf(blob), now));
  /* The list of changes describes the file completely: applied to the opened file by hand it gives the document. */
  const list = doc.changes(); let again = [], from = 0; for (const c of list) { again = again.concat(Array.from(start.slice(from, c.old)), now.slice(c.at, c.at + c.len)); from = c.old + c.oldLen; } again = again.concat(Array.from(start.slice(from)));
  ok(`the list of changes is complete, ${size} bytes`, same(again, now));
  for (let i = list.length - 1; i >= 0; i--) doc.revert(list[i]);
  ok(`taking back every change by itself gives the file back, ${size} bytes`, !doc.changed && same(await bytesOf((await HX.buildCopy(source, doc.snapshot())).blob), start), doc.pieces.length);
}
{
  const doc = new HX.Doc(10); for (const e of [[{ at: -1, del: 1 }], [{ at: 5, del: 6 }], [{ at: 5, del: 1 }, { at: 5, del: 1 }], [{ at: 1.5, del: 1 }], [{ at: NaN, del: 1 }], [{ at: 11, del: 0, bytes: [1] }]]) ok("bad edit is refused " + JSON.stringify(e), throws(() => doc.edit(e)) && doc.size === 10 && !doc.changed);
  const short = new HX.Reader(new Blob([new Uint8Array(5)]), new HX.Doc(10).snapshot()); let told = false; try { await short.read(0, 10); } catch { told = true; } ok("a file that shrank on disk is an error, not zeros", told);
  told = false; try { await HX.buildCopy(new Blob([new Uint8Array(5)]), new HX.Doc(10).snapshot()); } catch { told = true; } ok("and is not saved", told);
}
{ // a large file is never read as a whole when it is saved
  const block = new Blob([random(1048576)]), big = new Blob(new Array(300).fill(block)), doc = new HX.Doc(big.size), at = 200 * 1048576 + 5; doc.overwrite(at, Uint8Array.of(1, 2, 3)); const real = big.slice.bind(big); let refs = 0; const spy = { size: big.size, slice: (a, b) => { const s = real(a, b); if (b - a > 4 * CHUNK) refs++; return s; } };
  const { blob, checked } = await HX.buildCopy(spy, doc.snapshot()); ok("300 MiB: length", blob.size === big.size); ok("300 MiB: long stretches stay references", refs === 2 && checked < 100000, `${refs} ${checked}`); ok("300 MiB: the change is there", same(await bytesOf(blob.slice(at - 2, at + 5)), [...await bytesOf(real(at - 2, at)), 1, 2, 3, ...await bytesOf(real(at + 3, at + 5))]));
}

/* ---- 3. Search ---- */
{
  const text = "The cat sat. the CAT sat; THE END"; const src = new Blob([text]), r = reader(src), all = async (p) => (await HX.findAll(r, p)).hits.join();
  ok("text, exact", await all(HX.parsePattern("the", "text", {})) === "13"); ok("text, any case", await all(HX.parsePattern("the", "text", { ignoreCase: true })) === "0,13,26");
  ok("hex", await all(HX.parsePattern("73 61 74", "hex")) === "8,21"); ok("wildcards", await all(HX.parsePattern("?3 ?? 74", "hex")) === "4,8,21"); ok("bad hex", throws(() => HX.parsePattern("7", "hex")) && throws(() => HX.parsePattern("", "text")));
  const p = HX.parsePattern("sat", "text", {}); const one = async (from, back) => { const x = await HX.findOne(r, p, from, back); return x.hit + (x.wrapped ? "w" : ""); };
  ok("next and previous go round", [await one(-1, false), await one(8, false), await one(21, false), await one(21, true), await one(8, true), await one(0, true)].join() === "8,21,8w,8,21w,21w", [await one(-1, false), await one(8, false), await one(21, false), await one(21, true), await one(8, true), await one(0, true)].join());
  ok("matches do not overlap", (await HX.findAll(reader(new Blob([new Uint8Array(10)])), HX.parsePattern("00 00 00", "hex"))).hits.join() === "0,3,6");
  const u = new Blob([HX.encodeText("Straße Æble", "utf16le")]); ok("UTF-16, any case", (await HX.findAll(reader(u), HX.parsePattern("STRA", "text", { encoding: "utf16le", ignoreCase: true }))).hits.join() === "0");
  const data = random(9 * 1048576); for (let i = 0; i < data.length; i++) data[i] &= 3; const big = new Blob([data]), doc = new HX.Doc(data.length), needle = [9, 9, 1, 9], places = [0, 1048574, 4194302, 4194303 + 4, 8388606, data.length - 4]; for (const at of places) doc.overwrite(at, Uint8Array.from(needle));
  const pat = HX.makePattern(needle.map(v => [v])), br = reader(big, doc); ok("found across block borders and in changed bytes", (await HX.findAll(br, pat)).hits.join() === places.join());
  let at = -1; const seen = []; for (let i = 0; i < 6; i++) seen.push(at = (await HX.findOne(br, pat, at, false)).hit); ok("the same one by one", seen.join() === places.join()); const back = []; at = data.length; for (let i = 0; i < 6; i++) back.push(at = (await HX.findOne(br, pat, at, true)).hit); ok("and backwards", back.reverse().join() === places.join(), back.join());
  let slow = 0; const sub = data.subarray(0, 60000), q = HX.makePattern([[1], null, [2, 3], [0]]); const brute = []; for (let i = 0; i + 4 <= sub.length; i++) if (sub[i] === 1 && sub[i + 2] >= 2 && sub[i + 3] === 0) { brute.push(i); } for (let i = 0, k = 0; (i = HX.matchIn(sub, q, i)) >= 0; i++, k++) { if (brute[k] !== i) slow++; if (k === brute.length - 1) slow += HX.matchIn(sub, q, i + 1) >= 0 ? 1 : 0; } ok("same places as trying every offset", !slow && brute.length > 100);
  /* Replace all, in one step. */
  const d2 = new HX.Doc(src.size), h = (await HX.findAll(r, HX.parsePattern("the", "text", { ignoreCase: true }))).hits, piece = d2.store(new TextEncoder().encode("one")); d2.edit(h.map(at => ({ at, del: 3, pieces: [piece] }))); ok("replace all", new TextDecoder().decode(await bytesOf((await HX.buildCopy(src, d2.snapshot())).blob)) === text.replace(/the/gi, "one")); d2.undo(); ok("undone at once", !d2.changed);
  const t = await HX.findText(reader(new Blob([Uint8Array.from([0, 65, 66, 67, 68, 0, 69, 70, 0, 71, 72, 73, 74])])), 4); ok("readable text", t.list.map(x => x.at + x.text).join() === "1ABCD,9GHIJ");
}

/* ---- 4. Offsets, numbers, copying ---- */
const off = (t, from) => { try { return HX.parseOffset(t, 0x10000, from); } catch { return "no"; } };
ok("offsets", [off("0x1000"), off("1000"), off("ffff"), off("10000"), off("#1000"), off("+10", 32), off("-10", 32), off("-30", 32), off("50%"), off("end"), off("xyz"), off("")].join() === "4096,4096,65535,no,1000,48,16,no,32768,65535,no,no");
for (const [t, v] of [["u8", "200"], ["i8", "-100"], ["u16", "65535"], ["i16", "-2"], ["u32", "4000000000"], ["i32", "-7"], ["u64", "18446744073709551615"], ["i64", "-9223372036854775808"], ["f32", "0.5"], ["f64", "-1.25e-300"]]) for (const little of [true, false]) ok(`number ${t} ${v}`, String(HX.decodeNumber(HX.encodeNumber(v, t, little), t, little)) === String(t[0] === "f" ? Number(v) : v));
ok("byte order", same(HX.encodeNumber("0x01020304", "u32", true), [4, 3, 2, 1]) && same(HX.encodeNumber("0x01020304", "u32", false), [1, 2, 3, 4]));
ok("numbers that do not fit", ["256", "-1", "1.5", "", "abc"].every(v => throws(() => HX.encodeNumber(v, "u8", true))) && throws(() => HX.encodeNumber("1e", "f32", true)));
ok("half floats", HX.half(0x3C00) === 1 && HX.half(0xC000) === -2 && HX.half(0x7BFF) === 65504 && HX.half(1) === 2 ** -24 && HX.half(0x7C00) === Infinity);
ok("DOS date", HX.dosDate((2026 - 1980) << 9 | 12 << 5 | 24, 12 << 11 | 30 << 5 | 5) === "2026-12-24 12:30:10");
{ const v = Object.fromEntries(HX.inspect(Uint8Array.from([0xC3, 0xA6, 0, 0, 0, 0, 0, 0]), true).map(x => [x.name, x.text])); ok("inspector", v["Whole, 16 bit"] === "42691" && v["UTF-8 character"] === "æ  U+00E6" && v.LEB128 === "4931" && v.Binary === "1100 0011", JSON.stringify(v)); }
{ const b = random(100000), oldHex = Array.from(b, v => v.toString(16).toUpperCase().padStart(2, "0")).join(" "), oldText = Array.from(b, v => v >= 32 && v <= 126 ? String.fromCharCode(v) : ".").join(""); ok("copy as hex and as text", HX.copyText(b, "hex") === oldHex && HX.copyText(b, "ascii") === oldText); ok("copy as Base64", HX.copyText(b, "base64") === Buffer.from(b).toString("base64")); ok("hex without spaces", HX.copyText(b, "plainhex") === Buffer.from(b).toString("hex")); ok("C array", new Function("return [" + /\{([\s\S]*)\}/.exec(HX.copyText(b, "c"))[1] + "]")().every((v, i) => v === b[i])); ok("table", HX.dump(Uint8Array.from([72, 105, 0]), 16) === "00000010  48 69 00" + " ".repeat(39) + "  Hi.\n"); }
ok("character sets", HX.TABLES.cp437[0xDB] === "█" && HX.TABLES.cp437[1] === "☺" && HX.TABLES.ebcdic[0xC1] === "A" && HX.TABLES.ebcdic[0xF9] === "9" && HX.TABLES.latin1[0xE6] === "æ" && Object.values(HX.TABLES).every(t => t.length === 256 && !t.includes(undefined)));
{ const b = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]); ok("changing a selection", same(HX.transform(b, "fill", [9, 8, 7]), [9, 8, 7, 9, 8, 7, 9, 8]) && same(HX.transform(HX.transform(b, "xor", [77, 3]), "xor", [77, 3]), b) && same(HX.transform(b, "invert"), b.map(v => 255 - v)) && same(HX.transform(b, "reverse"), [8, 7, 6, 5, 4, 3, 2, 1]) && same(HX.transform(b, "swap2"), [2, 1, 4, 3, 6, 5, 8, 7]) && same(HX.transform(b, "swap4"), [4, 3, 2, 1, 8, 7, 6, 5]) && same(HX.transform(b, "swap8"), [8, 7, 6, 5, 4, 3, 2, 1]) && same(HX.transform(b, "add", [255]), [0, 1, 2, 3, 4, 5, 6, 7]) && same(HX.transform(b, "and", [1]), [1, 0, 1, 0, 1, 0, 1, 0]) && same(HX.transform(b, "or", [8]), [9, 10, 11, 12, 13, 14, 15, 8])); ok("odd swap is refused", throws(() => HX.transform(b.subarray(0, 3), "swap2")) && throws(() => HX.transform(b, "fill", null))); }

/* ---- 5. Checksums against Node's own ---- */
for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 5000000]) { const b = random(n), s = await HX.checksums(reader(new Blob([b]))), node = k => createHash(k).update(b).digest("hex"); ok(`checksums of ${n} bytes`, s.MD5 === node("md5") && s["SHA-1"] === node("sha1") && s["SHA-256"] === node("sha256") && parseInt(s["CRC-32"], 16) === (zlibCrc ? zlibCrc(b) : HX.crc32(b)), JSON.stringify(s)); }

/* ---- 6. The picture and the statistics ---- */
{
  const colours = new Uint8Array(768).map((_, i) => Math.floor(i / 3)), n = 200000, b = random(n), src = new Blob([b]), counted = new Array(256).fill(0); for (const v of b) counted[v]++;
  for (const cells of [300000, 65536, 1000, 7]) { const o = await HX.overview(reader(src), { cells, colours }), plan = HX.planMap(n, cells); let good = o.n === Math.min(n, cells) && o.read === n; for (let i = 0; i < o.n; i += Math.ceil(o.n / 500)) { const part = b.subarray(plan.cellStart(i), plan.cellStart(i + 1)); if (!part.length || o.rgb[i * 3] !== Math.floor(part.reduce((x, y) => x + y, 0) / part.length)) good = false; } ok(`${cells} dots are the averages of their bytes`, good); ok(`${cells} dots: bytes counted`, o.hist.every((v, i) => v === counted[i]) ); ok(`${cells} dots: every pair counted`, o.pairs.reduce((x, y) => x + y, 0) === n - 1); for (const at of [0, 1, 99999, n - 1]) { const c = HX.cellOf(plan, at); if (plan.cellStart(c) > at || plan.cellStart(c + 1) <= at) ok("dot of an offset", false, `${cells} ${at}`); } }
  const zero = await HX.overview(reader(new Blob([new Uint8Array(5000)])), { cells: 5000, colours }), chance = await HX.overview(reader(src), { cells: 4000, colours }); ok("entropy of zeros is 0", zero.entropy === 0 && zero.ent.every(v => v < 1e-6)); const mean = chance.ent.reduce((x, y) => x + y, 0) / chance.n; ok("256 bytes of chance measure about 7.2 bits", Math.abs(mean - 7.17) < .05, mean); ok("a long random file comes near 8", chance.entropy > 7.99 && chance.entropy <= 8);
  const every = await HX.overview(reader(new Blob([Uint8Array.from({ length: 256 }, (_, i) => i)])), { cells: 256, colours }); ok("all values once: 8 bits", Math.abs(every.entropy - 8) < 1e-9);
  const part = new Blob([random(1 << 20)]), big = new Blob(new Array(40).fill(part)), s = await HX.overview(reader(big), { cells: 65536, colours }); ok("large files are sampled and say so", s.sampled && s.read < HX.FULL_LIMIT && s.read > 1e6); const f = await HX.overview(reader(big), { cells: 65536, colours, full: true }); ok("until every byte is asked for", !f.sampled && f.read === big.size);
  let hil = true; const seen = new Set(); for (let i = 0; i < 4096; i++) { const [x, y] = HX.hilbert(64, i); seen.add(y * 64 + x); if (HX.hilbertIndex(64, x, y) !== i) hil = false; if (i) { const [a, c] = HX.hilbert(64, i - 1); if (Math.abs(a - x) + Math.abs(c - y) !== 1) hil = false; } } ok("the Hilbert curve visits every dot, step by step", hil && seen.size === 4096);
  let read = true; for (const theme of ["night", "paper", "phosphor"]) for (const mode of ["both", "kind", "value", "grey"]) { const p = HX.palette(mode, theme), ground = theme === "paper" ? [246, 241, 228] : [11, 14, 22]; if (p.length !== 256 || p.some(c => c.some(v => !(v >= 0 && v <= 255)))) read = false; for (const c of p) for (const t of [0, .3, .62]) { const tile = HX.mix(ground, c, t); if (HX.contrast(HX.readable(c, tile, 4.5), tile) < 4.4) read = false; } } ok("every byte can be read in every colouring", read);
}

/* ---- 7. Structure ---- */
{
  const parse = b => Formats.parse(reader(new Blob([b]))), all = n => [n, ...(n.kids || []).flatMap(all)], find = (t, name) => all(t).find(n => n.name === name);
  const inside = (t, size) => all(t).every(n => n.start >= 0 && n.len >= 0 && n.start + n.len <= size);
  const zip = Formats.samples.archive[2](), t = await parse(zip); ok("sample archive", t.name === "ZIP archive" && !t.bad && t.kids.length === 8 && find(t, "BMP picture").value === "256 × 256, 8 bit" && find(t, "WAV sound").value.startsWith("8000 Hz") && inside(t, zip.length)); ok("the archive is the same every time", same(zip, Formats.samples.archive[2]()));
  const pixels = find(t, "Pixels"); ok("the planet starts at a whole row of 256", pixels.start % 256 === 0 && pixels.len === 65536);
  zip[pixels.start + 5] ^= 1; const hurt = await parse(zip), crc = all(hurt).find(n => n.fix); ok("one changed byte breaks the checksum", hurt.bad && !!crc); for (const e of crc.fix.edits) zip.set(e.bytes, e.at); ok("and the offered repair makes it fit", !(await parse(zip)).bad);
  const png = Formats.samples.broken[2](), p = await parse(png); ok("broken picture: the width does not fit its checksum", p.bad && all(p).filter(n => n.fix).length === 1 && find(p, "Width").value === "141" && find(p, "Width").start === 16); png[19] = 0x80; ok("with the width put right everything fits", !(await parse(png)).bad);
  const wasm = Formats.samples.program[2](); ok("the program adds", (await WebAssembly.instantiate(wasm)).instance.exports.add(20, 22) === 42 && (await parse(wasm)).value === "5 sections"); ok("every byte once", Formats.samples.every[2]().every((v, i) => v === i) && await parse(Formats.samples.every[2]()) === null);
  const gz = gzipSync(Buffer.from("hello hello hello")); const g = await parse(gz); ok("GZIP", g.name === "GZIP file" && find(g, "Size when unpacked").value.startsWith("17 bytes"));
  const jpg = path.join(path.dirname(fileURLToPath(import.meta.url)), "screenshot1.jpg"); if (fs.existsSync(jpg)) { const b = fs.readFileSync(jpg), j = await parse(b); ok("JPEG", j.name === "JPEG picture" && j.value === "1600 × 1000" && !j.bad && find(j, "Picture data").len > 10000 && inside(j, b.length)); }
  const l = Formats.leaves(t); ok("the smallest parts are in order", l.every((x, i) => !i || l[i - 1].start <= x.start) && l.length > 100);
  /* Damaged files must neither hang nor throw. */
  const samples = [Formats.samples.archive[2]().slice(), Formats.samples.broken[2](), wasm, gz, Uint8Array.from([0x7F, 0x45, 0x4C, 0x46, 2, 1, ...random(300)]), Uint8Array.from([0x4D, 0x5A, ...new Uint8Array(58), 64, 0, 0, 0, 0x50, 0x45, 0, 0, ...random(300)]), Uint8Array.from([0xCF, 0xFA, 0xED, 0xFE, ...random(300)]), Uint8Array.from([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, ...random(300)]), Uint8Array.from([71, 73, 70, 56, 57, 97, ...random(300)]), Uint8Array.from([255, 216, 255, 224, 0, 16, ...random(300)]), Uint8Array.from([0x4D, 0x54, 0x68, 0x64, ...random(50)]), new Uint8Array([...new TextEncoder().encode("SQLite format 3\0"), ...random(200)]), Uint8Array.from([0, 1, 0, 0, 0, 9, ...random(100)]), new Uint8Array([...new TextEncoder().encode("RIFF1234WAVEfmt "), ...random(90)])]; let calm = true;
  for (const s of samples) for (let i = 0; i < 40; i++) { const b = Uint8Array.from(s.slice(0, i % 3 ? s.length : 1 + rnd(s.length))); for (let k = 0; k < i; k++) b[rnd(Math.min(b.length, 400))] = rnd(256); try { Formats.leaves(await parse(b)); } catch (e) { calm = false; console.log(e.stack.split("\n").slice(0, 3).join("\n")); break; } } ok("damaged files are read without an accident", calm);
}
ok("the page asks no other address for anything", !/<(script|img|link rel="stylesheet")[^>]*(src|href)="https?:/.test(page) && !/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/.test(page.replace(/<head>[\s\S]*?<style>/, "")));
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
