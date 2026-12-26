// node test.mjs : takes the shared code out of index.html and tests it.
// Single and double are checked against the computer's own arithmetic, the others against published constants.
import fs from 'fs';
import { fileURLToPath } from 'url';
const src = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : /<script id="shared-code">([\s\S]*?)<\/script>/.exec(fs.readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8'))[1];
const F = new Function(`${src}\nreturn Float;`)();
let passed = 0, failed = 0;
const eq = (name, a, b) => { const j = (v) => JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString(16) : x)), x = j(a), y = j(b); if (x === y) passed++; else { failed++; if (failed < 25) console.log(`FAILED ${name}\n  got      ${x}\n  expected ${y}`); } };
const f = Object.fromEntries(F.FORMATS.map((x) => [x.id, x])), hex = (x, b) => b.toString(16).padStart(Math.ceil(x.bits / 4), '0'), enc = (id, t, mode) => hex(f[id], F.round(f[id], F.parse(t), mode));
const dv = new DataView(new ArrayBuffer(8)), dbl = (x) => { dv.setFloat64(0, x); return dv.getBigUint64(0); }, sgl = (x) => { dv.setFloat32(0, x); return BigInt(dv.getUint32(0)); };
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, bits = (n) => { let b = 0n; for (let i = 0; i < n; i += 16) b = (b << 16n) | BigInt(Math.floor(rnd() * 65536)); return b & ((1n << BigInt(n)) - 1n); };

// the two examples everyone can look up
eq('0.3423', enc('single', '0.3423'), '3eaf41f2'); eq('0.3423 exact', F.exact(F.value(f.single, 0x3eaf41f2n)), '0.342299997806549072265625');
eq('error', F.exact(F.sub(F.value(f.single, 0x3eaf41f2n), F.parse('0.3423'))), '-0.000000002193450927734375');
eq('11183883830.3423', [enc('single', '11183883830.3423'), F.exact(F.value(f.single, 0x5026a722n)), F.exact(F.sub(F.value(f.single, 0x5026a722n), F.parse('11183883830.3423')))], ['5026a722', '11183884288', '457.6577']);

// published constants
eq('half', ['65504', '65519', '65520', '1/3', '2^-24', '6.103515625e-5', '-2'].map((t) => enc('half', t)), ['7bff', '7bff', '7c00', '3555', '0001', '0400', 'c000']);
eq('bfloat16', ['1', 'pi', '1/3', 'inf', '3.38953139e38'].map((t) => enc('bfloat16', t)), ['3f80', '4049', '3eab', '7f80', '7f7f']);
eq('quadruple', ['1', '-2', '1/3', 'pi'].map((t) => enc('quadruple', t)), ['3fff0000000000000000000000000000', 'c0000000000000000000000000000000', '3ffd5555555555555555555555555555', '4000921fb54442d18469898cc51701b8']);
eq('largest', F.FORMATS.map((x) => F.show(F.value(x, x.max), 7)), ['65504', '3.402823e38', '1.797693e308', '1.189731e4932', '1.611326e78913', '3.389531e38', '3.401162e38', '448', '57344', '28', '7.5', '6']);
eq('smallest', F.FORMATS.map((x) => F.show(F.value(x, 1n), 4)), ['5.96e-8', '1.401e-45', '4.941e-324', '6.475e-4966', '2.248e-78984', '9.184e-41', '1.148e-41', '0.001953', '0.00001526', '0.0625', '0.125', '0.5']);
eq('octuple 1', enc('octuple', '1'), '3ffff' + '0'.repeat(59));
eq('FP4 values', Array.from({ length: 8 }, (_, i) => F.exact(F.value(f.e2m1, BigInt(i)))), ['0', '0.5', '1', '1.5', '2', '3', '4', '6']);
eq('no infinity', [enc('e4m3', '463'), enc('e4m3', '465'), enc('e4m3', 'inf'), enc('e4m3', '1000', 'zero'), enc('e3m2', '1e9'), enc('e2m1', '-99'), F.round(f.e2m1, F.parse('nan'))], ['7e', '7f', '7f', '7e', '1f', 'f', null]);
eq('π', F.toNumber(F.parse('pi')), Math.PI);

// against the computer: reading, exact value, shortest text, adding, multiplying
for (let i = 0; i < 3000; i++) {
  const b = bits(64), d = F.decode(f.double, b); dv.setBigUint64(0, b); const x = dv.getFloat64(0);
  if (d.kind === 'nan') { eq('nan', Number.isNaN(x), true); continue; } if (d.kind === 'infinity') continue;
  eq('double back', F.round(f.double, d.v), b); eq('single of double', F.round(f.single, d.v), sgl(x));
  if (i < 500) { eq('shortest double', Number(F.shortest(f.double, b)), x); eq('shortest digits', F.shortest(f.double, b).replace(/[-+.]|e.*/g, '').replace(/^0+|0+$/g, ''), String(x).replace(/e.*/, '').replace(/[-.]/g, '').replace(/^0+|0+$/g, '')); }
  const y = (rnd() - 0.5) * 2 ** Math.floor(rnd() * 80 - 40), z = (rnd() - 0.5) * 2 ** Math.floor(rnd() * 80 - 40), Y = F.value(f.double, dbl(y)), Z = F.value(f.double, dbl(z));
  eq('add', F.round(f.double, F.add(Y, Z)), dbl(y + z)); eq('multiply', F.round(f.double, F.mul(Y, Z)), dbl(y * z)); eq('divide', F.round(f.double, F.div(Y, Z)), dbl(y / z)); eq('single', F.round(f.single, Y), sgl(y));
  const t = (y).toPrecision(1 + Math.floor(rnd() * 20)); eq('parse ' + t, F.round(f.double, F.parse(t)), dbl(Number(t)));
}
eq('subnormal product', F.round(f.double, F.mul(F.parse('1e-200'), F.parse('1.23e-120'))), dbl(1.23e-320));
eq('famous', F.shortest(f.double, F.round(f.double, F.add(F.value(f.double, dbl(0.1)), F.value(f.double, dbl(0.2))))), '0.30000000000000004');
eq('exact 0.1', F.exact(F.value(f.double, dbl(0.1))), '0.1000000000000000055511151231257827021181583404541015625');
eq('places', [F.places(F.value(f.double, 1n)), F.places(F.value(f.double, dbl(0.1))), F.places(F.value(f.double, dbl(8)))], [1074, 55, 0]);

// every pattern of the small formats survives being written and read, and its neighbours are next to it
for (const x of [f.half, f.bfloat16, f.e4m3, f.e5m2, f.e3m2, f.e2m3, f.e2m1]) { let bad = 0; const stride = x.bits > 8 ? 7n : 1n;
  for (let b = 0n; b < 1n << BigInt(x.bits); b += stride) { const d = F.decode(x, b); if (d.kind === 'nan') continue; if (F.round(x, F.parse(F.shortest(x, b))) !== b) bad++;
    if (d.kind === 'normal' && b !== x.max && b !== (x.max | x.sign)) { const up = F.step(x, b, 1), dn = F.step(x, b, -1); if (F.cmp(F.value(x, up), d.v) !== 1 || F.cmp(F.value(x, dn), d.v) !== -1 || F.step(x, up, -1) !== b) bad++; } }
  eq('round trip ' + x.id, bad, 0); }
eq('step through zero', [F.step(f.half, 0n, -1), F.step(f.half, 0x8001n, 1), F.step(f.half, f.half.inf, 1)], [0x8001n, 0n, f.half.inf]);
for (const x of [f.quadruple, f.octuple]) for (const t of ['0.1', '1/3', '1e-300', '-123456789.125', 'pi']) { const b = F.round(x, F.parse(t)); eq(`round trip ${x.id} ${t}`, F.round(x, F.parse(F.shortest(x, b))), b); }
eq('shortest 0.1', ['quadruple', 'octuple'].map((id) => F.shortest(f[id], F.round(f[id], F.parse('0.1')))), ['0.1', '0.1']);
eq('ends of octuple', [f.octuple.max, 1n].map((b) => F.round(f.octuple, F.parse(F.shortest(f.octuple, b)))), [f.octuple.max, 1n]);

// rounding modes
const v = (t) => F.parse(t), M = (t, id = 'e2m1') => ['even', 'away', 'up', 'down', 'zero'].map((m) => F.show(F.value(f[id], F.round(f[id], v(t), m))));
eq('1.25', M('1.25'), ['1', '1.5', '1.5', '1', '1']); eq('-1.25', M('-1.25'), ['-1', '-1.5', '-1', '-1.5', '-1']); eq('1.75', M('1.75'), ['2', '2', '2', '1.5', '1.5']);
eq('overflow', M('99999', 'half'), ['∞', '∞', '∞', '65504', '65504']); eq('-overflow', M('-99999', 'half'), ['-∞', '-∞', '-65504', '-∞', '-65504']); eq('tiny', M('1e-9000', 'double').map((s) => s.slice(0, 5)), ['0', '0', '4.940', '0', '0']);
{ let up = 0; for (let i = 0; i < 4000; i++) if (F.round(f.e2m1, v('2.25'), 'random', rnd) === 5n) up++; eq('random goes up a quarter of the time', Math.abs(up / 4000 - 0.25) < 0.03, true); eq('random keeps exact values', F.round(f.e2m1, v('3'), 'random', () => 0), 5n); }

// special values
const I = v('inf'); eq('special', [F.add(I, F.negate(I)).k, F.mul(I, v('0')).k, F.show(F.mul(I, v('-2'))), F.show(F.parse('-0')), F.show(F.add(v('-0'), v('0')))], ['nan', 'nan', '-∞', '-0', '0']);
eq('parse', ['', 'x', '1e', '1/0', '1.2.3', '--1', '.'].map((t) => F.parse(t)), Array(7).fill(null)); eq('parse more', ['1,5', '1e3', '.5', '−2', '3/4', '2^-3', '1 000'].map((t) => F.exact(v(t))), ['1.5', '1000', '0.5', '-2', '0.75', '0.125', '1000']);
eq('1/3 has no end', F.exact(v('1/3')), null); eq('3/6 has', F.exact(v('3/6')), '0.5');

// experiments
const run = (id, op, list, mode) => F.compare(f[id], op, F.parseList(list).items, mode, rnd).rows.map((r) => F.show(r.v, 9));
eq('small numbers lost', run('single', '+', '1e8 1x24'), ['100000000', '100000000', '100000024', '100000024', '100000024']);
eq('cancelling, as written and largest first', run('single', '+', '1 1e8 -1e8').slice(0, 2), ['0', '1']);
eq('products', run('single', '*', '1e30 1e-30 1e25 1e-28').map((s) => s.slice(0, 4)), ['0.00', '∞', '0', '0.00']);
{ let s = 0; for (let i = 0; i < 10; i++) s += 0.1; eq('ten tenths', F.toNumber(F.compare(f.double, '+', F.parseList('0.1x10').items).rows[0].v), s); let q = 0; for (let i = 0; i < 10; i++) q = Math.fround(q + Math.fround(0.1)); eq('ten tenths, single', F.toNumber(F.compare(f.single, '+', F.parseList('0.1x10').items).rows[0].v), q); }
eq('list', [F.parseList('1 x').bad, F.parseList('1x99999').many], ['x', 3000]);
const total = (mode) => F.toNumber(F.value(f.half, F.repeat(f.half, v('0.001'), 10000, mode, 200, rnd).last));
eq('repeated adding stalls at 4', total('even'), 4); eq('up is too much, down too little', [total('up') > 10.5, total('down') < 9.5], [true, true]); eq('random stays near', Math.abs(total('random') - 10) < 1.5, true);
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
