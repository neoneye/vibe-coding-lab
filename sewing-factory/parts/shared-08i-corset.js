  // -------- holographic corset with wings, after the owner's reference photos

  // A boned corset in crinkled holographic foil: five panels a side, a zip down the front and lacing down an open back. A
  // sweetheart top edge, a point in front. Two stiff wings stand out from each hip like the brim of a hat, and two leaf-shaped
  // ones rise over each shoulder from the straps. All the wings have wire in their edges.
  function wingcorset(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.6, loose: 0, soft: true, full: true }), tc = torsoChart(shell), K = body.M.chest / 92, kh = body.girth(y.hip) / 100, pieces = [], trims = [], LR = f => ['L', 'R'].flatMap(f);
    const A = (x, q, back) => angOut(shell, q, Math.max(0.02, x), !!back), g = fit.gap / 2;
    // the top and bottom edges, by the angle from the centre front (0) to the centre back (PI)
    const yTop = a => a < 1.0 ? y.bust + 2.2 + 5.2 * Math.pow(Math.sin(PI / 2 * clamp(a / 0.5, 0, 1)), 1.3) - 2.6 * smooth(0.6, 1.0, a) : lerp(y.bust + 4.8, y.armpit - 5.5, smooth(1.0, 1.9, a)), yBot = a => y.hip + fit.low - 4.5 * Math.pow(Math.max(0, 1 - a / 0.55), 1.3) + 2.2 * smooth(0.3, 1.4, a) - 2.4 * smooth(1.9, 3, a);
    // the seams between the panels, as angles that close in on the middle at the waist
    const nip = q => 1 - 0.14 * Math.exp(-Math.pow((q - y.waist) / 9, 2)), S = [q => 0.012, q => 0.46 * nip(q), q => 1.02 * nip(q), q => 1.72, q => 2.36 + 0.06 * (1 - nip(q)), q => PI - A(g, q, true)];
    const names = ['Centre front', 'Side front', 'Side', 'Side back', 'Back'], NV = 60;
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) for (let k = 0; k < 5; k++) {
      const e = (f, end) => { let q = end ? y.bust + 4 : y.hip; for (let i = 0; i < 6; i++) q = (end ? yTop : yBot)(f(q)); return q; }, b0 = e(S[k], 0), b1 = e(S[k + 1], 0), t0 = e(S[k], 1), t1 = e(S[k + 1], 1);
      const side = (f, q0, q1) => v => { const q = lerp(q0, q1, v); return [sgn * f(q), q]; }, In = side(S[k], b0, t0), Out = side(S[k + 1], b1, t1), edge = (fn, q0, q1) => u => { const a = lerp(S[k](q0), S[k + 1](q1), u); return [sgn * a, u <= 0 ? q0 : u >= 1 ? q1 : fn(a)]; }, B = edge(yBot, b0, b1), T = edge(yTop, t0, t1), rv = f => u => f(1 - u);
      pieces.push({ id: `p${k}${s}`, name: `${names[k]} panel, ${sn}`, chart: tc, grain: sgn * (S[k](y.waist) + S[k + 1](y.waist)) / 2, nu: 16, nv: NV, B: sgn > 0 ? B : rv(B), T: sgn > 0 ? T : rv(T), L: sgn > 0 ? In : Out, R: sgn > 0 ? Out : In, segs: { in: [sgn > 0 ? 'L' : 'R', 0, 1], out: [sgn > 0 ? 'R' : 'L', 0, 1], top: ['T', 0, 1], bot: ['B', 0, 1] } });
    }
    const on = (a, q, d) => { const P = shell(a, q), n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
    // the wings at the hips: each is rooted along a line that climbs from the front to the side and comes down again behind
    const wings = [], wing = (id, name, dy, w, tilt, a0, a1) => { for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
      const root = t => { const a = lerp(a0, a1, t), q = y.waist - dy - 7.5 * Math.pow(Math.abs(2 * t - 1), 1.6) + 1.2 * (t - 0.5); return [a, q]; };
      const f = (t, u) => { const [a, q] = root(t), P = on(sgn * a, q, 0.35), n = outOf(P), W = w * kh * Math.pow(Math.sin(PI * t), 0.62), sx = sgn * Math.max(0, Math.sin(a)), dir = norm([n[0] * 0.5 + sx * 0.75, 0, n[2] * 0.8]); return [P[0] + dir[0] * W * u, P[1] + W * u * tilt + 0.9 * u * u * Math.sin(PI * t) + 0.12 * Math.sin(PI * u) * Math.sin(t * 40), P[2] + dir[2] * W * u]; };
      const wid = id + s, ch = { orient: -sgn, f }; wings.push(wid);
      pieces.push({ id: wid, name: `${name}, ${sn}`, chart: ch, grain: 0.5, nu: 60, nv: 10, B: lin([0, 0], [1, 0]), T: lin([0, 1], [1, 1]), L: lin([0, 0], [0, 1]), R: lin([1, 0], [1, 1]), segs: { root: ['B', 0, 1], edge: ['T', 0, 1] }, fold: ['l', 'r'] });
    } };
    wing('wingA', 'Upper hip wing', 3.2, fit.wing, 0.06, 0.34, 2.72); wing('wingB', 'Lower hip wing', 7.6, fit.wing * 1.12, -0.04, 0.42, 2.66);
    // the straps, and on each a pair of leaves that rise outwards from the shoulder
    const straps = [];
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
      const aS = 0.66, q0 = yTop(aS) - 1.2, xs = body.sect(y.shoulder).a * 0.6, onB = (x, q, back, d) => { const a = angOut(shell, q, x, back), P = shell(sgn * (back ? PI - a : a), q); return P; };
      let qc = y.shoulder; { let lo = y.armpit, hi = y.neck; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (shell(H, m)[0] > xs) lo = m; else hi = m; } qc = (lo + hi) / 2; }
      const x0 = sgn * shell(sgn * aS, q0)[0], aE = 2.05, q1 = yTop(aE) - 1.2, x1 = sgn * shell(sgn * aE, q1)[0], raw = [];
      for (let i = 0; i <= 14; i++) { const t = i / 15, q = lerp(q0, qc, t); raw.push(onB(lerp(x0, xs, Math.pow(t, 0.8)), q, false)); } raw.push(shell(sgn * H, qc)); for (let i = 1; i <= 14; i++) { const t = i / 14, q = lerp(qc, q1, t); raw.push(onB(lerp(xs, x1, Math.pow(t, 1.1)), q, true)); }
      const cz = shell(sgn * H, qc)[2], up = P => { const d = norm([P[0] * 0.25, 1.6 * smooth(qc - 9, qc, P[1]) * 12, (P[2] - cz) * 2.2]); return d; };
      const path = raw.map(P => { const n = up(P); return [0, 1, 2].map(k => P[k] + n[k] * 0.5); });
      pieces.push({ id: 'strap' + s, name: `Shoulder strap, ${sn}`, ribbon: true, width: 1.7, nv: 60, small: true, path, out: up, fab: { cloth: 'tricot', print: 'solid', colour: '#eef0f3' } }); straps.push('strap' + s);
      const at = t => { const f = clamp(t, 0, 1) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)); return lerp3(path[i], path[i + 1], f - i); };
      for (const [id, nm, t0, t1, w, rise] of [['leafA', 'Outer shoulder wing', 0.04, 0.8, 12.5, 0.22], ['leafB', 'Inner shoulder wing', 0.1, 0.74, 12.5, 0.62]]) {
        // the leaf's outer edge runs out to a tip that lies over the shoulder, and is cut short behind it
        const f = (t, u) => { const R = at(lerp(t0, t1, t)), W = w * K * Math.pow(Math.sin(PI * Math.pow(t, 1.25)), 0.75) * fit.leaf / 100, d = norm([sgn, rise, 0.1]), e = norm([-sgn * rise, 1, 0]); return [0, 1, 2].map(k => R[k] + d[k] * W * u + e[k] * 1.5 * Math.sin(PI * u) * Math.sin(PI * t) * 0.6 + (k === 1 ? 0.3 + 0.1 * Math.sin(u * 14) * Math.sin(PI * t) : 0)); };
        const lid = id + s; wings.push(lid);
        pieces.push({ id: lid, name: `${nm}, ${sn}`, chart: { orient: sgn, f }, grain: 0.5, nu: 44, nv: 10, B: lin([0, 0], [1, 0]), T: lin([0, 1], [1, 1]), L: lin([0, 0], [0, 1]), R: lin([1, 0], [1, 1]), segs: { root: ['B', 0, 1], edge: ['T', 0, 1] }, fold: ['l', 'r'] });
      }
    }
    // the zip up the front
    const zb = yBot(0) + 0.3, zt = yTop(0) - 0.2, zp = []; for (let i = 0; i <= 24; i++) { const P = shell(0, lerp(zb, zt, i / 24)); zp.push([0, P[1], P[2] + 0.35]); }
    pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', zipStyle: 'white', ribbon: true, width: 1.9, nv: 40, path: zp, out: () => [0, 0, 1] });
    trims.push({ ...button('pull', 'p0L', [0, zt - 0.4, zp[24][2] + 0.1], [0, 0, 1], 0.5, 'pull'), colour: '#d9dde2' });
    // the lacing: two flat laces from side to side, eyelets, and a bow with long ends at the waist
    const cord = { cloth: 'tricot', print: 'solid', colour: '#f2f3f5' }, rows = 13, qL0 = yBot(PI) + 1.4, qL1 = yTop(PI) - 1.3, laces = [], bk = (x, q, d) => { const a = A(Math.abs(x), q, true), P = shell(PI - Math.sign(x) * a, q), n = outOf(P); return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; };
    for (const sg of [1, -1]) { const path = []; for (let i = 0; i < rows; i++) { const q = lerp(qL0, qL1, i / (rows - 1)), sd = (i & 1 ? -1 : 1) * sg; path.push(bk(sd * (g + 0.9), q, 0.6)); if (i < rows - 1) { const q2 = lerp(qL0, qL1, (i + 0.5) / (rows - 1)), M = shell(PI, q2); path.push([0, q2, M[2] - 0.75 - ((i & 1) === (sg > 0 ? 0 : 1) ? 0.25 : 0)]); } }
      pieces.push({ id: 'lace' + (sg > 0 ? 'L' : 'R'), name: `Lace, ${sg > 0 ? 'left' : 'right'}`, ribbon: true, width: 0.65, nv: 150, small: true, fab: cord, path, out: () => [0, 0, -1] }); laces.push('lace' + (sg > 0 ? 'L' : 'R'));
      for (let i = 0; i < rows; i++) { const q = lerp(qL0, qL1, i / (rows - 1)), P = bk(sg * (g + 0.9), q, 0.2), n = norm([P[0] * 0.4, 0, P[2]]), id = `eye${sg > 0 ? 'L' : 'R'}${i}`; trims.push({ ...button(id, 'p4' + (sg > 0 ? 'L' : 'R'), [P[0] - n[0] * 0.2, P[1], P[2] - n[2] * 0.2], n, 0.36, 'ring'), colour: '#c9ced6' }); laces.push(id); } }
    { const q = y.waist + 1, z = shell(PI, q)[2] - 1.3, b = (x, dy, dz = 0) => [x, q + dy, z - dz]; let cv = [b(-1.6, -19, -0.6), b(-1.2, -12, 0), b(-0.2, 0, 0.2), b(-3.4, -3.4, 0.5), b(-3.9, -7.5, 0.5), b(-2.3, -6, 0.5), b(0, 0.1, 0.5), b(2.3, -6, 0.5), b(3.9, -7.5, 0.5), b(3.4, -3.4, 0.5), b(0.2, 0, 0.3), b(1.0, -11, 0), b(1.8, -17.5, -0.6)]; for (let k = 0; k < 2; k++) cv = cv.flatMap((p, i) => i === cv.length - 1 ? [p] : i === 0 ? [p, lerp3(p, cv[1], 0.75)] : [lerp3(p, cv[i + 1], 0.25), lerp3(p, cv[i + 1], 0.75)]); pieces.push({ id: 'bow', name: 'Lace bow', ribbon: true, width: 0.65, nv: 120, small: true, fab: cord, path: cv, out: () => [0, 0, -1] }); laces.push('bow'); }
    const pan = ['0', '1', '2', '3', '4'].flatMap(k => LR(s => ['p' + k + s])), ids = trims.filter(t => /^eye/.test(t.id)).map(t => t.id);
    const ops = [
      { name: 'Join the panels', machine: 'lock', seam: 'superimposed', bring: pan, joins: LR(s => [0, 1, 2, 3].map(k => J(`p${k}${s}.out`, `p${k + 1}${s}.in`, 0.2))), note: 'A corset is shaped by its seams alone: ten panels, each curved in at the waist, joined side by side. The foil is backed with a firm cotton, because it does not hold a shape by itself.' },
      { name: 'Stitch the bone channels', machine: 'lock', seam: 'topstitch', stitch: LR(s => [1, 2, 3, 4].map(k => ({ e: `p${k}${s}.in`, in: 0.55 }))), note: 'Each seam allowance is pressed to one side and stitched down, which makes a channel beside the seam. A flat plastic or steel bone goes into every one.' },
      { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip', 'pull'], joins: [], caught: ['p0L.in', 'p0R.in'], stitch: ['p0L.in', 'p0R.in'].map(e => ({ e, in: 1.2 })), note: 'An open-ended zip between the two front edges, with a bone on each side of it.' },
      { name: 'Wire and bind the wings', machine: 'lock', seam: 'topstitch', bring: wings, stitch: wings.map(w => ({ e: w + '.edge', in: 0.5 })), note: 'Each wing is two layers of foil with stiff foam between them and a wire sewn into the outer edge.' },
      { name: 'Sew the wings to the corset and the straps', machine: 'lock', seam: 'superimposed', lay: true, bring: straps, stitch: wings.filter(w => /^wing/.test(w)).map(w => ({ e: w + '.root', in: 0.3 })), caught: wings.map(w => w + '.root'), note: 'The hip wings are caught in a slanting seam that climbs from the front to the side and comes down again behind. The shoulder wings are sewn to the straps, one above the other.' },
      { name: 'Bind the top and the bottom', machine: 'lock', seam: 'hem', stitch: pan.flatMap(p => [p + '.top', p + '.bot']).map(e => ({ e, in: 0.45 })), caught: ['p4L.out', 'p4R.out'], note: 'A narrow strip of the foil is folded over both edges, shutting the bones in.' },
      { name: 'Attach the straps', machine: 'bartack', seam: 'bartack', tacks: straps.flatMap(i => [[i, 0.5, 0.02], [i, 0.5, 0.98]]), note: 'From the top of each cup over the shoulder to the top of the back.' },
      { name: 'Set the eyelets', machine: 'buttonsew', seam: 'button', bring: ids, note: 'Thirteen on each side of the open back. They are punched and pressed in, not sewn.' },
      { name: 'Lace up the back', machine: 'bartack', seam: 'bartack', bring: laces.filter(i => /^lace|^bow/.test(i)), tacks: [['laceL', 0.5, 0.02]], note: 'One flat lace, crossed from side to side all the way and pulled into a bow at the waist, which is where it is drawn tightest.' },
    ];
    return { pieces, trims, ops };
  }

