// node animal-stitches/test.mjs   (about half a minute; the groups run side by side)
import fs from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const S = new Function(code + '; return Stitches;')();
const { Patient, PATIENTS, THREADS, THINGS, SURGEONS, healed } = S;
const out = []; const ok = (name, pass, seen = '') => out.push([!!pass, name, seen]);
const run = (p, n) => { for (let i = 0; i < n; i++) p.step(); };
const finite = (p) => { for (let i = 0; i < p.n * 3; i++) if (!Number.isFinite(p.x[i])) return false; return true; };
const operate = (who, boss, change = {}) => { const p = new Patient(who, 3); p.haste = 9; p.hire({ ...SURGEONS.find((s) => s.key === boss), ...change }); let i = 0; while (p.queue.length && i++ < 4000) p.step(); run(p, 60); return p; };
const until = (p, day) => { while (p.day < day) { p.live(0.1); p.step(); } };
const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const force = (p) => mean(p.threads.filter((t) => !t.hidden).map((t) => t.T));

const everyone = (list) => { for (const s of list) { const p = operate(s.key === 'chef' ? 'teddy' : 'cat', s.key); ok(`${s.key}: finishes, and does something`, !p.queue.length && finite(p) && (p.threads.length + p.count.tore + p.count.snap + p.bonds.length) > 0, `${p.threads.length} threads`); } };

const groups = {
    skins() {
        for (const d of PATIENTS) {
            const p = new Patient(d.key, 5), E = new Map(), T = p.tri0;
            for (let t = 0; t < T.length / 3; t++) for (let e = 0; e < 3; e++) { const a = T[t * 3 + e], b = T[t * 3 + (e + 1) % 3], k = a < b ? a + ' ' + b : b + ' ' + a; E.set(k, (E.get(k) || 0) + 1); }
            ok(`${d.key}: the uncut skin has no holes`, [...E.values()].every((n) => n > 1), [...E.values()].filter((n) => n === 1).length);
            run(p, 40); ok(`${d.key}: the wound is open and the numbers are numbers`, finite(p) && p.gap() > 0.5, p.gap().toFixed(2));
        }
    },
    surgeons() {
        for (const who of ['cat', 'dachshund', 'rabbit', 'zebra', 'python', 'teddy']) { const p = operate(who, 'pro'); ok(`${who}: the professional closes it, and nothing tears`, p.gap() < 0.12 && !p.count.tore, `${p.gap().toFixed(2)} open, ${p.count.tore} torn`); }
        const one = operate('cat', 'optimist'); ok('one stitch in the middle leaves most of it open', one.gap() > 0.6, one.gap().toFixed(2));
    },
    holes() {
        for (const who of ['shark', 'pig']) { let n = 0; for (let s = 1; s < 9; s++) if (new Patient(who, s).wounds[0].isle?.length > 100) n++; ok(`${who}: a piece is missing whatever the seed`, n === 8, `${n} of 8`); }
    },
    first_five() { everyone(SURGEONS.slice(0, 5)); }, other_five() { everyone(SURGEONS.slice(5)); },
    forces() {
        const pull = (bite, F) => { const p = new Patient('cat', 3), w = p.wounds[0]; run(p, 20); for (const s of [0.35, 0.5, 0.65]) { const [a, b] = p.lips(w, s, bite); p.stitch([p.at(a), p.at(b)], 'silk', F, 5); run(p, 230); } return p; };
        const near = pull(0.14, 9), far = pull(0.75, 9); ok('close to the edge a stitch cuts through, further away it holds', near.count.tore > far.count.tore, `${near.count.tore} against ${far.count.tore}`);
        const p = operate('dachshund', 'pro', { collar: null }), before = force(p); p.wake(); run(p, 110); for (let i = 0; i < 3; i++) { p.act('dinner'); run(p, 200); } ok('dinners pull at the stitches', force(p) > before * 1.2 || p.count.tore + p.count.snap > 0, `${before.toFixed(1)} N, then ${force(p).toFixed(1)} N`);
        const k = operate('cat', 'hurry', { throws: 1, cloth: 0 }), g = operate('cat', 'hurry', { throws: 6, cloth: 0 }), len = (q) => (q.threads[0] ? q.threads[0].L / q.threads[0].L1 : 9); run(k, 300); run(g, 300); ok('a knot with one throw slips more than one with six', len(k) > len(g), `${len(k).toFixed(2)} against ${len(g).toFixed(2)}`);
        const c = new Patient('cat', 3), a = c.at([-26, 18, 0]), b = c.at(c.body.project([10, 23, 3])); c.stitch([a, b], 'lace', 14, 5); run(c, 150); c.wake(); run(c, 200); ok('an ear can be sewn to a tail, and it stays', c.threads.length === 1 && c.log.some((l) => /sewn to/.test(l.text)) && finite(c));
    },
    healing() {
        ok('a dog’s wound: weak after a week, a fifth after three, near 80 % after three months', healed(7) < 0.06 && Math.abs(healed(21) - 0.2) < 0.03 && healed(90) > 0.7 && healed(4000) <= 0.8, [7, 21, 90].map((d) => healed(d).toFixed(2)).join(', '));
        const p = operate('cat', 'pro'); p.wake(); until(p, 10); const early = mean(p.bonds.map((b) => b.s)); until(p, 90); const s = mean(p.bonds.map((b) => b.s)); ok('the cat is healed in three months, and never fully', s > 0.45 && s < 0.8 && early < 0.1, `${early.toFixed(2)}, then ${s.toFixed(2)}`);
        p.threads.length = 0; run(p, 120); ok('then the threads can come out and it stays shut', p.gap() < 0.1, p.gap().toFixed(2));
        const q = operate('cat', 'pro'); q.wake(); until(q, 1); q.threads.length = 0; run(q, 200); ok('after one day it falls open again', q.gap() > 0.5, q.gap().toFixed(2));
    },
    bear() {
        const t = operate('teddy', 'pro'); t.wake(); until(t, 90); ok('a teddy bear does not heal', !t.bonds.some((b) => b.s > 0.02));
    },
    germs() {
        const dirty = operate('sheep', 'pro', { wash: 0, shave: 0, loosen: false }), clean = operate('sheep', 'pro'); dirty.wake(); clean.wake(); until(dirty, 6); until(clean, 6); ok('dirt and hair in the wound: more infection', dirty.sick() > clean.sick() + 0.02, `${dirty.sick().toFixed(2)} against ${clean.sick().toFixed(2)}`);
        const a = operate('cat', 'farmer', { cloth: 0 }); a.wake(); until(a, 5); const s0 = a.sick(); a.drug = 7; until(a, 12); ok('antibiotics help', a.sick() < s0 * 0.6, `${s0.toFixed(2)}, then ${a.sick().toFixed(2)}`);
    },
    blood() {
        const z = operate('cat', 'zeal'); z.wake(); until(z, 25); let d = 0; for (let v = 0; v < z.n; v++) if (z.dead[v] > 0.55) d++; const g = operate('cat', 'pro'); g.wake(); until(g, 25); let e = 0; for (let v = 0; v < g.n; v++) if (g.dead[v] > 0.55) e++; ok('too many stitches starve the skin', d > e, `${d} against ${e} points`);
    },
    inside() {
        for (const who of ['cat', 'shark', 'teddy']) { const p = operate(who, 'first', { leave: Object.keys(THINGS), take: false }); p.wake(); until(p, 90); const words = [...p.log.map((l) => l.text), ...p.letter()]; ok(`${who}: everything left inside for ninety days: alive, and the sentences are whole`, finite(p) && words.every((w) => w && !/undefined|NaN|%[^ ]|\bnull\b/.test(w)), words.find((w) => /undefined|NaN|null/.test(w)) || `${words.length} sentences`); }
    },
    rest() {
        const p = new Patient('cat', 3), w = p.wounds[0]; run(p, 20); const s = p.save(), x = p.x.slice(0, p.n * 3), n = p.n; const [a, b] = p.lips(w, 0.5, 0.5); p.stitch([p.at(a), p.at(b)], 'nylon', 5, 4); run(p, 60); p.slice([p.at([-6, 12, 5]), p.at([-6, 10, 5]), p.at([-6, 8, 4.6])]); run(p, 20); p.restore(s); ok('undo gives back the skin as it was', p.n === n && !p.threads.length && x.every((v, i) => v === p.x[i])); run(p, 60); ok('and it goes on from there', finite(p));
        const c = new Patient('cat', 3), r = c.rim.length; ok('the scalpel makes the edge longer', c.slice([c.at([-9, 17, 4]), c.at([-9, 15, 5]), c.at([-9, 13, 5.5])]) && c.rim.length > r); run(c, 100); ok('and nothing explodes', finite(c));
    },
    more() {
        const g = new Patient('pig', 3); g.graft(10); g.haste = 9; g.hire(SURGEONS.find((q) => q.key === 'pro')); let i = 0; while (g.queue.length && i++ < 4000) g.step(); run(g, 60); ok('new skin is sewn on all the way round', g.threads.length > 15 && g.gap() < 0.6, `${g.threads.length} stitches, ${g.gap().toFixed(2)} open`);
        const t = new Patient('cat', 3); t.wrap(t.at(t.body.project([9, 5, 4])), 0.95); t.wake(); until(t, 5); let m = 0; for (let v = 0; v < t.n; v++) m = Math.max(m, t.swell[v]); ok('below a tight bandage the leg swells', m > 0.3, m.toFixed(2));
        for (const m2 of Object.keys(THREADS)) { const q = new Patient('teddy', 3); run(q, 10); const [u, v] = q.lips(q.wounds[0], 0.5, 0.5); q.stitch([q.at(u), q.at(v)], m2, 3, 4); run(q, 120); ok(`${m2}: can be used`, finite(q) && q.bill.length > 0); }
    },
};
if (isMainThread) {
    const only = process.argv[2], t0 = Date.now(); let bad = 0, n = 0;
    await Promise.all(Object.keys(groups).filter((k) => !only || k === only).map((k) => new Promise((done) => { const w = new Worker(new URL(import.meta.url), { workerData: k }); w.on('message', (r) => { for (const [pass, name, seen] of r) { n++; if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'} ${k}: ${name}${seen !== '' ? ` (${seen})` : ''}`); } }); w.on('error', (e) => { bad++; console.log(`FAIL ${k}: ${e.stack}`); done(); }); w.on('exit', done); })));
    console.log(`${n - bad} of ${n} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
} else { groups[workerData](); parentPort.postMessage(out); }
