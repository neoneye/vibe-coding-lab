// Tests of the logic that runs without a browser: node camera-face-manipulator/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const page = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = /<script id="shared-code">([\s\S]*?)<\/script>/.exec(page)[1];
const names = [...code.matchAll(/^ {4}(?:function|const) (\w+)/gm)].map(m => m[1]);
const S = new Function(code + `\nreturn { ${names.join(', ')} };`)();

let bad = 0, n = 0;
const ok = (name, v, extra = '') => { n++; if (!v) { bad++; console.log('FAIL', name, extra); } };
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const area = (p, a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
const kinds = Object.keys(S.FIGURES);

// The effects on the page ask for these point numbers; the figures must have them
const list = name => JSON.parse(new RegExp(`const ${name}\\s*=\\s*(\\[[^;]*\\]);`).exec(page)[1].replace(/\s+/g, ''));
for (const name of ['L_EYE', 'R_EYE', 'LIPS', 'NOSE', 'LIP_OUTER', 'LIP_INNER']) {
    const have = S.namedPoints(S.figureShape('dummy'), S.POSE_REF);
    const missing = list(name).filter(i => !have.has(i));
    ok(`${name} is on the figure`, missing.length === 0, missing.join());
}
{
    const ring = new Set(S.FIG_LOWER_L.concat(S.FIG_UPPER_L));
    ok('left eye numbers agree', list('L_EYE').length === 16 && list('L_EYE').every(i => ring.has(i)));
    ok('outline has 36 different points', new Set(S.FIG_OVAL).size === 36);
}

for (const kind of kinds) {
    const f = S.figureShape(kind), m = S.figureMesh(f), p = m.rest, zero = new Float32Array(p.length);
    ok(`${kind}: at least 478 points`, p.length >= 478);
    ok(`${kind}: a few hundred triangles`, m.tris.length / 3 > 400 && m.tris.length / 3 < 1100, m.tris.length / 3);
    let same = true, inHole = 0, edges = new Map();
    const rings = Object.values(S.holeRings()).map(r => r.map(i => p[i]));
    for (let t = 0; t < m.tris.length; t += 3) {
        const [a, b, c] = m.tris.slice(t, t + 3);
        if (area(p, a, b, c) >= 0) same = false;
        const x = (p[a][0] + p[b][0] + p[c][0]) / 3, y = (p[a][1] + p[b][1] + p[c][1]) / 3;
        if (rings.some(r => S.inPoly(r, x, y))) inHole++;
        for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = Math.min(u, v) + '-' + Math.max(u, v); edges.set(k, (edges.get(k) || 0) + 1); }
    }
    ok(`${kind}: triangles all turn the same way`, same);
    ok(`${kind}: no skin over eyes and mouth`, inHole === 0, inHole);
    ok(`${kind}: no edge shared by three`, [...edges.values()].every(v => v <= 2));
    const eyeGap = f.eyeX - f.eyeA;
    ok(`${kind}: eyes apart, mouth under them`, eyeGap > 0.03 && f.mouthY < f.eyeY - 0.3);

    // Opening the mouth moves the lower lip and the chin, not the brow
    const shut = S.posePoints(f, m, zero, { ...S.POSE_REF, jaw: 0 }), open = S.posePoints(f, m, zero, { ...S.POSE_REF, jaw: 0.3 });
    ok(`${kind}: mouth shut is shut`, near(shut[13][1], shut[14][1], 1e-6));
    ok(`${kind}: jaw opens the lips`, shut[14][1] - open[14][1] > 0.28 && open[13][1] >= shut[13][1]);
    ok(`${kind}: chin follows, brow stays`, open[152][1] < shut[152][1] - 0.2 && near(open[105][1], shut[105][1]));
    ok(`${kind}: corners stay`, near(open[61][1], shut[61][1], 1e-9) && near(open[291][0], shut[291][0]));

    // In the picture
    const pose = { ...S.POSE_REF, jaw: 0, yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 };
    const lm = S.projectPoints(shut, pose, 4 / 3);
    ok(`${kind}: whole face in the picture`, S.FIG_OVAL.every(i => lm[i].x > 0.1 && lm[i].x < 0.9 && lm[i].y > 0.05 && lm[i].y < 0.98));
    ok(`${kind}: 33 is left, 263 right, chin down`, lm[33].x < lm[133].x && lm[133].x < lm[362].x && lm[362].x < lm[263].x && lm[152].y > lm[10].y);
    ok(`${kind}: straight on it is symmetric`, near(lm[33].x + lm[263].x, 1, 1e-9) && near(lm[61].x + lm[291].x, 1, 1e-9));
    const turned = S.projectPoints(shut.map(q => [q[0], q[1], 0.6]), { ...pose, yaw: 0.4 }, 4 / 3);
    ok(`${kind}: turning moves the nose`, turned[1].x > lm[1].x + 0.02);
}

// Sliders keep the mesh usable at their ends
for (const kind of kinds) for (const v of [0.65, 1.4]) {
    const f = S.figureShape(kind, { eyes: v, mouth: v, head: S.clamp(v, 0.8, 1.25), nose: 4 });
    ok(`${kind}: eyes do not touch at ${v}`, f.eyeX - f.eyeA > 0.03, f.eyeX - f.eyeA);
    ok(`${kind}: all points finite at ${v}`, S.posePoints(f, S.figureMesh(S.figureShape(kind)), new Float32Array(900), S.POSE_REF).every(q => Number.isFinite(q[0]) && Number.isFinite(q[1])));
}

// Lids
{
    const f = S.figureShape('doll');
    const o = S.lidCurves(f, 0, 1), c = S.lidCurves(f, 0, 0);
    ok('open eye is open', near(o.up - o.low, f.lidU + f.lidL));
    ok('shut eye is shut', near(c.up, c.low));
    ok('lids meet in the corners', near(S.lidCurves(f, 1, 1).up, 0) && near(S.lidCurves(f, -1, 1).low, 0));
}

// The turning matrix is a rotation
{
    const m = S.headMatrix(0.5, -0.3, 0.2), r = i => m.slice(i * 3, i * 3 + 3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ok('rotation', near(dot(r(i), r(j)), i === j ? 1 : 0, 1e-12));
}

// Acting
for (const mood of S.MOODS) {
    const f = S.figureShape('dummy');
    let max = 0, lids = 9;
    for (let t = 0; t < 40; t += 0.05) {
        const a = S.actPose(f, t, { move: 2, mood, jaw: 1 });
        ok('pose is finite', Object.values(a).every(Number.isFinite));
        max = Math.max(max, a.jaw); lids = Math.min(lids, a.openL);
        if (Math.abs(a.yaw) > 0.7 || Math.abs(a.pitch) > 0.6) ok(`${mood}: the head stays on`, false, a.yaw + ' ' + a.pitch);
    }
    ok(`${mood}: jaw within reach`, max <= 0.75, max);
    ok(`${mood}: blinks`, mood === 'scream' ? lids > 1 : lids < 0.1, lids);
    const a = S.actPose(f, 3, { move: 0, mood, jaw: 0 }), b = S.actPose(f, 9, { move: 0, mood, jaw: 0 });
    ok(`${mood}: still when movement is 0`, JSON.stringify(a) === JSON.stringify(b));
}

// Bulbs
{
    const b = S.bulbRing(1.43, 1.1, 0.3, 0.25, true, 11, 0.47);
    ok('a quarter is dead', b.filter(q => q.state === 0).length === Math.round(b.length / 4));
    ok('one is dying', b.filter(q => q.state === 2).length === 1);
    ok('none behind the name plate', !b.some(q => q.y < 0 && near(q.y, -1.1) && Math.abs(q.x) < 0.47));
    ok('all on the frame', b.every(q => near(Math.abs(q.x), 1.43) || near(Math.abs(q.y), 1.1)));
    ok('fits the shader', S.bulbRing(2.2, 1.1, 0.3, 0, false, 1).length <= 64);
    ok('all dead, none dying', S.bulbRing(1.43, 1.1, 0.3, 1, true, 11).every(q => q.state === 0));
    ok('same seed, same bulbs', JSON.stringify(b) === JSON.stringify(S.bulbRing(1.43, 1.1, 0.3, 0.25, true, 11, 0.47)));
}

// The picture and its frame fit between the panels
for (const [w, h] of [[1440, 900], [1280, 720], [1000, 700], [2560, 1300]]) {
    const L = S.layoutPicture(w, h, 4 / 3, 0.2, 270);
    ok(`frame fits ${w}x${h}`, L.cx - (4 / 3 + 0.26) * L.unit >= 269 && L.cy - 1.26 * L.unit >= 0 && L.cy + 1.2 * L.unit < h);
}

// Acts, rooms and controls exist on the page
{
    const has = id => new RegExp(`id="${id}"`).test(page);
    for (const a of S.ACTS) for (const k of [...Object.keys(a.set), ...Object.keys(a.stage || {})]) ok(`act ${a.id}: ${k} is a control`, has(k));
    for (const r of Object.values(S.ROOMS)) for (const k of Object.keys(r.set)) ok(`room ${r.name}: ${k} is a control`, has(k));
    ok('no id twice', (ids => new Set(ids).size === ids.length)([...page.matchAll(/ id="([^"$]+)"/g)].map(m => m[1])));
}

// Links
{
    const def = { a: true, b: '5', c: 'x', d: false }, all = { a: false, b: '7', c: 'x', d: true };
    const s = S.packSettings(all, def);
    ok('only differences', s === 'a=0&b=7&d=1', s);
    ok('round trip', JSON.stringify({ ...def, ...S.unpackSettings(s, def) }) === JSON.stringify(all));
    ok('strangers are ignored', Object.keys(S.unpackSettings('zz=1&__proto__=2&b=%E0%A4%A&=3&a', def)).length === 0);
    ok('colours survive', S.unpackSettings(S.packSettings({ c: '#ff0011' }, def), def).c === '#ff0011');
}
// Whose choice the effects are
{
    const def = { fxLeak: false, eyeSwap: true, eyeFlipX: true, mouthFlipX: true, gPale: '50', mirrorView: true, showOverlay: false, bulbs: '100', figure: 'dummy' };
    const ink = { ...def, fxLeak: true };
    ok('first visit', !S.ownChoice(null, def) && !S.ownChoice('x', def));
    ok('opening act saved along with a room slider', !S.ownChoice({ ...ink, bulbs: '20', ownEffects: false }, def));
    ok('an act was picked', S.ownChoice({ ...ink, ownEffects: true }, def));
    ok('older settings with an effect', S.ownChoice({ mirrorView: true, eyeSwap: false }, def) && S.ownChoice({ gPale: 22 }, def));
    ok('older settings without one', !S.ownChoice({ ...def, gPale: 50, bulbs: '20', figure: 'doll', mirrorView: false, showOverlay: true }, def));
    ok('the picked figure and room are no effect', ['figure', 'bulbs', 'mirrorView', 'showOverlay'].every(k => !S.changesFace(k)) && ['fxLeak', 'gPale', 'eyeSwap', 'bgMode', 'delayL'].every(S.changesFace));
    ok('every stage control is on the page', S.STAGE_CONTROLS.every(id => page.includes(`id="${id}"`) || page.includes(`id=\"${id}\"`)), S.STAGE_CONTROLS.filter(id => !page.includes(`id="${id}"`)).join());
    const p = S.plainFace(def);
    ok('plain face', !p.fxLeak && !p.eyeSwap && !p.eyeFlipX && !p.mouthFlipX && p.gPale === '50' && !('bulbs' in p) && !('mirrorView' in p));
}

// The room's light in tiles
for (const [w, h, side] of [[1512, 945, 393], [562, 700, 0], [801, 501, 210]]) {
    const s = { cx: w / 2, cy: h * .52, unit: h * .36, hx: side ? 4 / 3 : .7, side }, T = S.lightTiles(w, h, s, 1, 44), seen = new Uint8Array(w * h);
    for (const t of T) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) seen[y * w + x] += t.most;
    let bare = 0, dim = 0, twice = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = seen[y * w + x], picture = Math.abs(x - s.cx) < s.hx * s.unit - 2 && Math.abs(y - s.cy) < s.unit - 2;
        if (!v && !picture) bare++;
        if (v > 44) twice++;
        if (v && v < 44 && x >= side && x < w - side) dim++;
    }
    ok(`light everywhere but behind the picture ${w}x${h}`, bare === 0 && twice === 0, `${bare} ${twice}`);
    ok(`all samples between the panels ${w}x${h}`, dim === 0, dim);
    ok('first tile gets every sample', T[0].most === 44);
}
ok('hex to light', S.hexLight('#ffffff').every(v => near(v, 1)) && S.hexLight('#000000').every(v => v === 0));

console.log(bad ? `${bad} of ${n} checks failed` : `all ${n} checks passed`);
process.exit(bad ? 1 : 0);
