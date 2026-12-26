// node test.mjs : takes the shared code and the WebP encoder out of index.html and tests them.
// The expected values were made with Google's own command line tool, cwebp 1.6.0, from the same pixels: a fingerprint
// where the bytes are the same, a size where the two versions of the encoder pack the same picture slightly differently.
// "node test.mjs --cwebp" compares with the cwebp installed on this computer instead.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createHash } from 'crypto';
import { deflateSync } from 'zlib';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
const html = fs.readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
const block = (id) => new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`).exec(html)[1];
const C = new Function(`${block('shared-code')}\nreturn Core;`)();
let passed = 0, failed = 0;
const eq = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) passed++; else { failed++; console.log(`FAILED ${name}\n  got      ${x}\n  expected ${y}`); } };
const throws = (name, f) => { try { f(); } catch (e) { passed++; return; } failed++; console.log(`FAILED ${name}: nothing was thrown`); };
const live = process.argv.includes('--cwebp'), dir = live ? fs.mkdtempSync(path.join(os.tmpdir(), 'cwebp-')) : '';
const hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

// settings
const fresh = C.cleanSettings({});
eq('no stored settings', [fresh.format, fresh.webp.quality, fresh.webp.mode, fresh.jpeg.quality, fresh.png], ['webp', 75, 'lossy', 85, {}]);
for (const bad of [null, undefined, 7, 'x', [], { webp: null }, { webp: 'x', format: 'toString' }]) eq('damaged settings ' + JSON.stringify(bad), C.cleanSettings(bad), fresh);
eq('stored settings survive', C.cleanSettings(JSON.parse(JSON.stringify({ ...fresh, format: 'jpeg', webp: { ...fresh.webp, quality: 41.5, mode: 'lossless', autofilter: 1, background: '#12ab34' } }))).webp, { ...fresh.webp, quality: 41.5, mode: 'lossless', autofilter: 1, background: '#12ab34' });
eq('out of range and wrong values', ((w) => [w.quality, w.method, w.pass, w.filter_type, w.mode, w.background, w.sns_strength])(C.cleanSettings({ webp: { quality: 900, method: -3, pass: 2.6, filter_type: 9, mode: 'x', background: 'red', sns_strength: null } }).webp), [100, 0, 3, 1, 'lossy', '#ffffff', 50]);
eq('every default is valid', C.SCHEMA.webp.filter((p) => p.key && C.cleanValue(p, p.def) !== p.def), []);
eq('default preset', C.presetOf(fresh.webp), 'default');
for (const k in C.PRESETS) eq('preset ' + k, C.presetOf({ ...fresh.webp, ...C.PRESETS[k][1] }), k);
eq('own values', C.presetOf({ ...fresh.webp, sns_strength: 51 }), 'custom');

// names and numbers
eq('names', C.outputNames(['a.png', 'a.jpg', 'A.gif', 'b.tar.gz', 'noending', '.png', 'dir/c.png', 'a-2.png'], 'webp'), ['a.webp', 'a-2.webp', 'A-3.webp', 'b.tar.webp', 'noending.webp', '.png.webp', 'c.webp', 'a-2-2.webp']);
eq('sizes', [0, 999, 1000, 99949, 99950, 999499, 999500, 12345678, 2.5e9].map(C.formatBytes), ['0 B', '999 B', '1.0 kB', '99.9 kB', '100 kB', '999 kB', '1.0 MB', '12.3 MB', '2.50 GB']);
eq('percent', [[100, 24], [100, 100], [1000, 955], [100, 130], [0, 5]].map((a) => C.percent(...a)), ['−76%', '0%', '−4.5%', '+30%', '']);
eq('crc', C.crc32(Buffer.from('123456789')).toString(16), 'cbf43926');

// ZIP, checked by reading it with the unzip tool where there is one
{
  const files = [['blåbær.webp', Buffer.from('hello')], ['b.webp', Buffer.alloc(3000, 7)], ['empty.webp', Buffer.alloc(0)]];
  const { heads, tail } = C.zipLayout(files.map(([name, b]) => ({ name, size: b.length, crc: C.crc32(b) })), new Date(2026, 11, 26, 12, 30, 10));
  const zip = Buffer.concat([...files.flatMap(([, b], i) => [heads[i], b]), ...tail]);
  eq('zip: the directory is where the end says', zip.readUInt32LE(zip.readUInt32LE(zip.length - 6)), 0x02014b50);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-')), at = path.join(tmp, 'a.zip');
  fs.writeFileSync(at, zip);
  try { eq('zip: python reads it', JSON.parse(execFileSync('python3', ['-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps([z.testzip(),[[i.filename,i.file_size,list(i.date_time)] for i in z.infolist()]]))', at]).toString()), [null, files.map(([n, b]) => [n, b.length, [2026, 12, 26, 12, 30, 10]])]); }
  catch (e) { if (e.code !== 'ENOENT') throw e; console.log('no python3, ZIP not checked with it'); }
  fs.rmSync(tmp, { recursive: true });
  throws('zip: more than 4 GB', () => C.zipLayout([{ name: 'a', size: 3e9, crc: 0 }, { name: 'b', size: 2e9, crc: 0 }], new Date()));
}

// PNG files made here with every filter, and the reader
const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(C.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
function png(w, h, depth, color, rows, extra = []) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = depth; head[9] = color;
  const bpp = Math.max(1, ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color] * depth) >> 3), out = [];
  rows.forEach((row, y) => {
    const f = y % 5, up = y ? rows[y - 1] : Buffer.alloc(row.length), line = Buffer.alloc(row.length + 1);
    line[0] = f;
    row.forEach((v, i) => {
      const a = i >= bpp ? row[i - bpp] : 0, b = up[i], c = i >= bpp ? up[i - bpp] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      line[i + 1] = v - [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
    });
    out.push(line);
  });
  const z = deflateSync(Buffer.concat(out)), half = z.length >> 1;
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), ...extra.map(([t, d]) => chunk(t, Buffer.from(d))), chunk('IDAT', z.subarray(0, half)), chunk('IDAT', z.subarray(half)), chunk('IEND', Buffer.alloc(0))]);
}
const W = 160, H = 120, solid = new Uint8ClampedArray(W * H * 4), clear = new Uint8ClampedArray(W * H * 4);
let seed = 1;
const noise = () => ((seed = (seed * 16807) % 2147483647) & 15);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4, disc = (x - 60) ** 2 + (y - 50) ** 2 < 900, n = noise(), c = disc ? [220 - n, 60 + n, x] : [x + n, y * 2, 200 - ((x * y) >> 7)];
  solid.set([...c, 255], o); clear.set([...c, Math.max(0, Math.min(255, 330 - 4 * Math.abs(x - 80)))], o);
}
const rowsOf = (d) => Array.from({ length: H }, (_, y) => Buffer.from(d.subarray(y * W * 4, (y + 1) * W * 4)));
const read = async (b) => { const r = await C.readPngExactly(new Uint8Array(b)); return r && [r.width, r.height, hash(r.data)]; };
eq('png: RGBA comes back exactly', await read(png(W, H, 8, 6, rowsOf(clear))), [W, H, hash(clear)]);
eq('png: with an sRGB mark', await read(png(W, H, 8, 6, rowsOf(clear), [['sRGB', [0]]])), [W, H, hash(clear)]);
eq('png: a colour profile is for the browser', await read(png(W, H, 8, 6, rowsOf(clear), [['iCCP', [1, 2]]])), null);
eq('png: another gamma is for the browser', await read(png(W, H, 8, 6, rowsOf(clear), [['gAMA', [0, 1, 0x86, 0xa0]]])), null);
eq('png: nothing transparent is for the browser', await read(png(2, 1, 8, 2, [Buffer.from([1, 2, 3, 4, 5, 6])])), null);
eq('png: not a PNG', await read(Buffer.from('hello')), null);
const small = async (b) => Array.from((await C.readPngExactly(new Uint8Array(b))).data);
eq('png: palette, 2 bits', await small(png(3, 2, 2, 3, [Buffer.from([0b00011000]), Buffer.from([0b10010000])], [['PLTE', [9, 8, 7, 6, 5, 4, 3, 2, 1]], ['tRNS', [0, 128]]])), [9, 8, 7, 0, 6, 5, 4, 128, 3, 2, 1, 255, 3, 2, 1, 255, 6, 5, 4, 128, 9, 8, 7, 0]);
eq('png: grey with one clear shade, 1 bit', await small(png(2, 1, 1, 0, [Buffer.from([0b01000000])], [['tRNS', [0, 1]]])), [0, 0, 0, 255, 255, 255, 255, 0]);
eq('png: grey and alpha, 16 bits', await small(png(1, 1, 16, 4, [Buffer.from([0x80, 0x80, 0xff, 0xff])])), [128, 128, 128, 255]);

// what a file is
const bytes = (s) => new Uint8Array(Buffer.from(s, 'latin1'));
eq('sniff', ['\xff\xd8\xff', 'BM12', 'II*\0', '\0\0\0\x20ftypavif', '\0\0\0\x20ftypheic', '<?xml version="1.0"?><svg xmlns="">', 'RIFF1234WEBPVP8 ', 'RIFF1234WEBPVP8X\x0a\0\0\0\x02', 'nothing', ''].map((s) => { const r = C.sniff(bytes(s)); return r.type + (r.animated ? '+' : ''); }), ['JPEG', 'BMP', 'TIFF', 'AVIF', 'HEIC', 'SVG', 'WebP', 'WebP+', '', '']);
const frame = ',\0\0\0\0\x01\0\x01\0\0\x02\x02D\x01\0', gif = 'GIF89a\x01\0\x01\0\x80\0\0\0\0\0\xff\xff\xff';
eq('gif frames', [gif + frame + ';', gif + '!\xf9\x04\0\0\0\0\0' + frame + frame + ';'].map((s) => C.sniff(bytes(s)).animated), [false, true]);

// The encoder in the page writes the same bytes as cwebp.
const module = await new Function(`${block('webp-loader')}\nreturn WebPModule;`)()({ wasmBinary: Buffer.from(block('webp-wasm').trim(), 'base64') });
const encode = (px, s) => { const r = module.encode(px, W, H, C.webpConfig(C.cleanSettings({ webp: s }).webp)); return r && Buffer.from(r); };
const preset = (k) => C.PRESETS[k][1];
const CASES = [
  ['solid', {}, ''],
  ['solid', { quality: 30, method: 6 }, '-q 30 -m 6'],
  ['solid', { method: 1, partitions: 0, segments: 2 }, '-m 1 -segments 2'],
  ['solid', { aim: 'size', target_kb: 3 }, '-size 3000'],
  ['solid', { aim: 'psnr', target_PSNR: 40 }, '-psnr 40'],
  ['solid', { aim: 'psnr', target_PSNR: 36.5, pass: 9 }, '-psnr 36.5 -pass 9'],
  ['solid', { sns_strength: 90, filter_strength: 20, filter_sharpness: 5, filter_type: 0 }, '-sns 90 -f 20 -sharpness 5 -nostrong'],
  ['solid', { autofilter: 1, low_memory: 1 }, '-af -low_memory'],
  ['solid', { use_sharp_yuv: 1 }, '-sharp_yuv'],
  ['solid', { preprocessing: 2, emulate_jpeg_size: 1 }, '-pre 2 -jpeg_like'],
  ['solid', { partition_limit: 80 }, '-partition_limit 80'],
  ...['picture', 'photo', 'drawing', 'icon', 'text'].map((k) => ['solid', preset(k), `-preset ${k}`]),
  ['clear', {}, ''],
  ['clear', { alpha_quality: 30, alpha_filtering: 2 }, '-alpha_q 30 -alpha_filter best'],
  ['clear', { alpha_filtering: 0 }, '-alpha_filter none'],
  ['clear', { alpha_compression: 0 }, '-alpha_method 0'],
  ['clear', { exact: 1 }, '-exact'],
  ['clear', { mode: 'lossless' }, '-lossless -q 75'],
  ['clear', { mode: 'lossless', exact: 1, effort: 100, method: 6 }, '-lossless -exact -q 100 -m 6'],
  ['clear', { mode: 'lossless', near_lossless: 40, effort: 20 }, '-near_lossless 40 -q 20'],
];
const EXPECTED = [
  'd7fffdd4e428eaf6', 'bcc7344e28b97963', '44b78bee0e93b042', '33c53f78f6bac6ae', '075430c8b8a5f344', '47e2d34a4a03476d',
  '9c5ba86fefc18ba8', '4d60f6ee174d6770', 1028, 'be6810873d909ecb', '732ef47dbbaa4a33', 'a98448dbe5db10ee',
  'bc373053ce4a84b3', '5f440deeb17017e8', '221aed1a93ca2ea4', '221aed1a93ca2ea4', 988, 'd7a7adb39cceecc5',
  988, 'da4bbe2ce0cdca40', 988, 17020, 16142, 13646,
];
const px = { solid, clear }, made = [];
if (live) for (const k in px) fs.writeFileSync(path.join(dir, k + '.pam'), Buffer.concat([Buffer.from(`P7\nWIDTH ${W}\nHEIGHT ${H}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`), Buffer.from(px[k])]));
CASES.forEach(([name, s, args], i) => {
  const title = `cwebp ${args || '(defaults)'}, ${name}`, ours = encode(px[name], s);
  let want = EXPECTED[i];
  if (live) {
    const out = path.join(dir, 'o.webp'), mine = path.join(dir, 'm.webp');
    execFileSync('cwebp', ['-quiet', ...args.split(' ').filter(Boolean), path.join(dir, name + '.pam'), '-o', out]);
    const b = fs.readFileSync(out);
    want = hash(b) === hash(ours) ? hash(b) : b.length;
    made.push(want);
    if (s.mode === 'lossless' && s.near_lossless === undefined) {
      fs.writeFileSync(mine, ours);
      const pam = execFileSync('dwebp', ['-quiet', '-pam', mine, '-o', '-'], { maxBuffer: 1e9 }), got = pam.subarray(pam.indexOf('ENDHDR\n') + 7);
      eq(title + ': every visible pixel is kept', got.length === px[name].length && got.every((v, k) => v === px[name][k] || (!s.exact && px[name][k | 3] === 0)), true);
    }
  }
  if (typeof want === 'number') eq(`${title}: ${ours.length} bytes is near ${want}`, Math.abs(ours.length / want - 1) < 0.02, true);
  else eq(title, hash(ours), want);
});
if (live) { fs.rmSync(dir, { recursive: true }); if (process.argv.includes('--print')) console.log(JSON.stringify(made)); }
eq('a picture too wide is refused', module.encode(new Uint8ClampedArray(16384 * 4), 16384, 1, C.webpConfig(fresh.webp)), null);
eq('every setting reaches the encoder', C.SCHEMA.webp.filter((p) => p.key && !['mode', 'aim', 'target_kb', 'effort', 'alpha', 'background'].includes(p.key) && !(p.key in C.webpConfig(fresh.webp))).map((p) => p.key), []);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
