  // -------- three bodysuits whose backs are the point: one with a tall opening down the spine, one with a mesh back
  // and a zip up the front, and one with a racing back

  // The angle from the middle (front or back) at which the surface is x out, at height q. Like angX, for either side.
  const angOut = (shell, q, x, back) => { const H = PI / 2; if (shell(H, q)[0] <= x) return H; let lo = 0, hi = H; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (shell(back ? PI - m : m, q)[0] < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  SF.angOut = angOut;

  // Panels that come in left and right, or that lie on the back, are all drafted the same way: in "a", the angle away
  // from the centre line, with an inner edge (nearer the centre) and an outer one. place() lays such a draft on the
  // figure's left or right, front or back. (On the left front a runs with the chart's angle, on the right front against
  // it, and the other way round on the back; drafted straight in the chart, each case would be its own mirror image.)
  // edges: { name: ['in' | 'out' | 'B' | 'T', from, to] }, from and to counted from the centre outwards or from below.
  function place(side, back, d) {
    const left = side === 'L', run = left !== back, th = a => back ? (left ? PI - a : PI + a) : (left ? a : -a), m = f => s => { const r = f(s); return [th(r[0]), r[1]]; }, rv = f => s => f(1 - s);
    const segs = {}; for (const [k, [e, s0, s1]] of Object.entries(d.edges || {})) segs[k] = e === 'in' ? [run ? 'L' : 'R', s0, s1] : e === 'out' ? [run ? 'R' : 'L', s0, s1] : run ? [e, s0, s1] : [e, 1 - s1, 1 - s0];
    const { edges, inn, out, B, T, ...rest } = d;
    return { ...rest, grain: back ? PI : 0, B: run ? m(B) : rv(m(B)), T: run ? m(T) : rv(m(T)), L: m(run ? inn : out), R: m(run ? out : inn), segs };
  }
  // A boundary that runs through several stretches, each with its own curve: [[share of the edge, fn(0..1) → [a, q]], …].
  // Returns the curve and the fraction at which each stretch ends. n: how many mesh steps the edge has; the stretches then
  // end exactly on one, or the mesh would cut across the corner between them.
  function stretches(list, n) {
    const tot = list.reduce((s, l) => s + l[0], 0), at = [0]; for (const l of list) at.push(at[at.length - 1] + l[0] / tot);
    if (n) for (let i = 1; i < at.length - 1; i++) at[i] = Math.round(at[i] * n) / n;
    const seen = new Map();   // a mesh asks for the same points of its edge once for every column, and some take a search to find
    return { f: s => { let p = seen.get(s); if (!p) { let i = 0; while (i < list.length - 1 && s > at[i + 1]) i++; p = list[i][1](clamp((s - at[i]) / (at[i + 1] - at[i]), 0, 1)); seen.set(s, p); } return [p[0], p[1]]; }, at };
  }
  // Takes the one-piece back out of a suit and puts in two halves. Seams and stitch rows that named the back are handed
  // to the half whose edge it is now; the crotch and the neck belong to both.
  function halveBack(suit, halves) {
    const own = s => /L$/.test(s) ? ['backL.' + s] : /R$/.test(s) ? ['backR.' + s] : halves.some(h => h.segs[s]) ? ['backL.' + s, 'backR.' + s] : [], pair = e => e[0] === 'back' ? own(e[1]).map(t => t.split('.')) : [e];
    suit.pieces.splice(suit.pieces.findIndex(p => p.id === 'back'), 1, ...halves);
    for (const o of suit.ops) {
      if (o.joins) o.joins = o.joins.map(j => ({ ...j, a: j.a.flatMap(pair), b: j.b.flatMap(pair) }));
      if (o.stitch) o.stitch = o.stitch.flatMap(t => t.e && t.e.startsWith('back.') ? own(t.e.slice(5)).map(e => ({ ...t, e })) : [t]);
      if (o.bring) o.bring = o.bring.flatMap(b => b === 'back' ? ['backL', 'backR'] : [b]);
    }
    return suit;
  }

  // Long-sleeved bodysuit with a stand collar and a tall opening down the spine, from the collar almost to the waist.
  // The collar closes over the top of it with one button at the nape.
  function openback(body, fit) {
    const y = body.y, H = PI / 2, { shell } = swimChart(body, false), suit = rashsuit(body, { ...fit, neck: 1.4, zip: 0 }, { plain: true, collar: true, legF: 1.5, legRound: true });
    const old = suit.pieces.find(p => p.id === 'back'), yK = old.B(0)[1], yTop = old.T(0.5)[1], q0 = Math.min(y.waist + fit.low, yTop - 12), h = yTop - q0, tm = 0.4, W = fit.open / 2, Wt = Math.min(2.2, W * 0.4);
    // half the opening's width t of the way up it: a round bottom, widest below the middle, drawn in to the collar
    const half = t => t < tm ? W * Math.pow(Math.max(0, 1 - Math.pow(1 - t / tm, 2.3)), 1 / 2.3) : lerp(W, Wt, Math.pow((t - tm) / (1 - tm), 2.6));
    const inn = stretches([[q0 - yK, s => [0, lerp(yK, q0, s)]], [h, s => { const t = lerp(1 - Math.cos(PI / 2 * s), s, s), q = lerp(q0, yTop, t); return [angOut(shell, q, half(t), true), q]; }]], 120);   /* close steps at the bottom, where the edge turns */
    const s1 = inn.at[1], aT = inn.f(1)[0], own = s => Object.fromEntries(Object.entries(old.segs).filter(([k]) => k.endsWith(s))), seg = s => ({ ...own(s), cb: [s === 'L' ? 'R' : 'L', 0, s1], open: [s === 'L' ? 'R' : 'L', s1, 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] });
    const base = { chart: old.chart, grain: PI, nu: 14, nv: 120 }, top = u => { const c = old.T(u); return c; }, uT = 0.5 * (1 - aT / H);   // the neck edge of each half stops at the opening
    const L = { ...base, id: 'backL', name: 'Back, left', B: s => old.B(s / 2), T: s => top(s * uT), L: old.L, R: s => { const c = inn.f(s); return [PI - c[0], c[1]]; }, segs: seg('L') };
    const R = { ...base, id: 'backR', name: 'Back, right', B: s => old.B(0.5 + s / 2), T: s => top(1 - uT + s * uT), L: s => { const c = inn.f(s); return [PI + c[0], c[1]]; }, R: old.R, segs: seg('R') };
    // the corner where the opening meets the neck edge is one point of both
    const qN = top(uT)[1]; for (const [p, e] of [[L, 'R'], [R, 'L']]) { const f = p[e]; p[e] = s => { const c = f(s); return [c[0], c[1] + (qN - yTop) * smooth(0.9, 1, s)]; }; }
    halveBack(suit, [L, R]);
    const { ops, pieces, trims } = suit, find = re => ops.find(o => re.test(o.name)), drop = re => ops.splice(ops.findIndex(o => re.test(o.name)), 1);
    const col = pieces.find(p => p.id === 'collar');
    // the collar reaches down over the neck edges all the way round, and its two ends meet at the nape
    { const c0 = -PI + 0.005, c1 = PI - 0.005, bot = th => y.neck + 0.25 - 2.2 * Math.pow(Math.abs(Math.cos(th)), 1.1), top = th => y.neck + 2.9 - 0.9 * Math.pow(Math.max(0, Math.cos(th)), 2); Object.assign(col, { nu: 48, nv: 4, B: fnp(c0, c1, bot), T: fnp(c0, c1, top), L: lin([c0, bot(c0)], [c0, top(c0)]), R: lin([c1, bot(c1)], [c1, top(c1)]) }); }
    const cq = y.neck + 1.7, P = col.chart.f(PI, cq); trims.push(button('nape', 'collar', [P[0], P[1], P[2] - 0.5], [0, 0, -1], 0.6, 'dark'));
    ops.unshift({ name: 'Centre back seam below the opening', machine: 'overlock4', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb')], bring: ['backL', 'backR'], note: 'The two back halves are joined only from the crotch up to the bottom of the opening. Above that they stay apart, and the gap between them is the opening.' });
    drop(/elastic to legs/);
    Object.assign(find(/Turn the edges/), { name: 'Hem the legs and the wrists', stitch: ['front.legL', 'front.legR', 'backL.legL', 'backR.legR', 'sleeveL.wrist', 'sleeveR.wrist'].map(e => ({ e, in: 0.7, rows: 2 })), note: 'The edges are turned under and held by a coverstitch. Thin elastic is caught in the fold round the legs.' });
    ops.splice(ops.findIndex(o => /stand collar/.test(o.name)), 0, { name: 'Bind the back opening', machine: 'cover', seam: 'hem', stitch: ['backL.open', 'backR.open'].map(e => ({ e, in: 0.55 })), note: 'A narrow strip of the same cloth, cut a little shorter than the edge, is folded over it all the way round the opening and stitched down in one pass. Because the strip is shorter it pulls the edge in against the back, so it does not gape.' });
    Object.assign(find(/stand collar/), { caught: ['front.neck', 'backL.neck', 'backR.neck'], stitch: [{ e: 'collar.b', in: 0.4 }, { e: 'collar.t', in: 0.4 }], note: 'A folded band sewn round the neckline and topstitched along its upper edge. At the back it runs on past the neck edges and bridges the top of the opening.' });
    ops.push({ name: 'Button and loop at the nape', machine: 'buttonsew', seam: 'button', bring: ['nape'], caught: ['collar.l', 'collar.r'], note: 'The collar is open at the back, or the head would not go through it. One small button and an elastic loop close it, and that button is what holds the top of the opening together.' });
    return suit;
  }

  // Sleeveless bodysuit on a stand collar, zipped up the front, in two cloths. The front is a centre panel in a shiny
  // cloth between two side panels of see-through mesh; the back is the other way round, mesh down the middle and shiny
  // at the sides. The armholes are cut away to the neck and faced with a wide band.
  function meshzip(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), MESH = { cloth: 'net', print: 'fishnet4', colour: '#141416' }, BLACK = { cloth: 'tricot', print: 'solid', colour: '#141416' };
    const yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3.5, yT = y.neck - 0.3, aN = 1.12, neckF = a => yT - 1.2 * Math.pow(Math.cos(a), 1.5), neckB = a => yT - 0.7 * Math.pow(Math.cos(a), 2), yW = y.waist, bw = fit.band;
    const wide = q => shell(H, q)[0], pieces = [], ops = [];
    const pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, nu: 12, nv: 34, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    // one quarter of the suit, front or back: every line of it as a function of height, in angle from the centre
    const quarter = (back, expo, neck, fL, fW) => {
      const lc = legCurve(body, shell, y.crotch, yLeg, expo), yN = neck(aN), xN = shell(back ? PI - aN : aN, yN)[0], xU = wide(yU), t0 = lc(yK);
      // the armhole: from the collar down and out to the underarm, as seen from in front, hollowed a little
      const xE = q => lerp(xU, xN, Math.pow(frac(q, yU, yN), 0.86)), E = q => angOut(shell, q, xE(q), back);
      const slope = q => Math.hypot(1, (xE(q + 0.5) - xE(q - 0.5))), xI = q => Math.max(1.2, xE(q) - lerp(1, 0.78, frac(q, yU, yN)) * bw * slope(q)), I = q => angOut(shell, q, xI(q), back);
      // the band's inner edge meets the neckline nearer the middle, where the neckline is lower
      let qI = yN; for (let i = 0; i < 30; i++) qI = lerp(qI, neck(I(qI)), 0.6);
      // it ends above the underarm, where the armhole turns in under the arm
      let qA = yU; { let lo = yU, hi = yU + 8; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (xE(m) > xU * 0.93) lo = m; else hi = m; } qA = (lo + hi) / 2; }
      const under = a => { let lo = yU, hi = qA; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (E(m) > a) lo = m; else hi = m; } return (lo + hi) / 2; };   // the armhole below that, as a height for each angle
      // the seam between the two cloths: from the band in to the waist and out again to the leg opening
      let qL = y.crotch; { let lo = y.crotch, hi = yLeg; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (shell(back ? PI - lc(m) : lc(m), m)[0] < fL * wide(m)) lo = m; else hi = m; } qL = (lo + hi) / 2; }
      const fA = xI(qA) / wide(qA), xP = q => wide(q) * (q < yW ? lerp(fL, fW, smooth(qL, yW + 1, q)) : (s => lerp(lerp(fL, fW, smooth(qL, yW + 1, yW)), fA, s * s * (1.7 - 0.7 * s)))(frac(q, yW, qA)));
      const Pr = q => q <= qL ? lc(qL) : angOut(shell, q, xP(q), back);
      const side = stretches([[0.5 * (E(qA) - I(qA)) * 14, s => [lerp(I(qA), E(qA), s), qA]], [0.5 * (H - E(qA)) * 14 + 1e-3, s => { const a = lerp(E(qA), H, s); return [a, s <= 0 ? qA : s >= 1 ? yU : under(a)]; }]], 14);
      return { lc, t0, yN, E, I, qI, qA, qL, Pr, side, neck };
    };
    const F = quarter(false, 1.75, neckF, 0.6, 0.53), K = quarter(true, 1.7, neckB, 0.73, 0.55);
    const mid = Q => stretches([[Q.qL - yK, s => { const q = lerp(yK, Q.qL, s); return [Q.lc(q), q]; }], [Q.qA - Q.qL, s => { const q = lerp(Q.qL, Q.qA, s); return [Q.Pr(q), q]; }], [Q.qI - Q.qA, s => { const q = lerp(Q.qA, Q.qI, s); return [Q.I(q), q]; }]], 56);
    const yZ = lerp(y.crotch, y.waist, 0.56), mF = mid(F), mB = mid(K), qCF = neckF(0), cut = frac(yZ, yK, qCF);
    pair('front', 'Centre front', false, { nv: 56, inn: lin([0, yK], [0, qCF]), out: mF.f, B: lin([0, yK], [F.t0, yK]), T: fnp(0, F.I(F.qI), neckF), edges: { cf: ['in', 0, cut], zip: ['in', cut, 1], leg: ['out', 0, mF.at[1]], prin: ['out', mF.at[1], mF.at[2]], arm: ['out', mF.at[2], 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] } });
    { const f = mB.f, w = K.I(K.qI), P = s => [PI - f(s)[0], f(s)[1]], Q = s => [PI + f(s)[0], f(s)[1]], a = mB.at, sg = (e, s) => ({ ['leg' + s]: [e, 0, a[1]], ['prin' + s]: [e, a[1], a[2]], ['arm' + s]: [e, a[2], 1] });
      pieces.push({ id: 'backC', name: 'Centre back', chart: tc, grain: PI, nu: 26, nv: 56, fab: MESH, B: lin([PI - K.t0, yK], [PI + K.t0, yK]), T: fnp(PI - w, PI + w, th => neckB(th - PI)), L: P, R: Q, segs: { ...sg('L', 'L'), ...sg('R', 'R'), crotch: ['B', 0, 1], neck: ['T', 0, 1] } }); }
    for (const [id, name, back, Q, fab] of [['sideF', 'Side front', false, F, MESH], ['sideB', 'Side back', true, K, null]])
      pair(id, name, back, { nv: 44, nu: 14, ...(fab ? { fab } : {}), inn: s => { const q = lerp(Q.qL, Q.qA, s); return [Q.Pr(q), q]; }, out: fnq(() => H, yLeg, yU), B: s => { const q = lerp(Q.qL, yLeg, s); return [Q.lc(q), q]; }, T: Q.side.f, edges: { prin: ['in', 0, 1], side: ['out', 0, 1], leg: ['B', 0, 1], end: ['T', 0, Q.side.at[1]], under: ['T', Q.side.at[1], 1] } });
    for (const [id, name, back, Q] of [['bandF', 'Armhole band, front', false, F], ['bandB', 'Armhole band, back', true, K]])
      { const Io = q => Math.max(0.05, Q.I(q) - 0.3 / wide(q));   // it laps a little over the panel it is sewn to
      pair(id, name, back, { nv: 34, nu: 6, layer: 0.5, inn: fnq(Io, Q.qA, Q.qI), out: fnq(Q.E, Q.qA, Q.yN), B: lin([Io(Q.qA), Q.qA], [Q.E(Q.qA), Q.qA]), T: fnp(Io(Q.qI), aN, th => lerp(Q.neck(th), Q.qI, smooth(Io(Q.qI) + 0.06, Io(Q.qI), th))), edges: { in: ['in', 0, 1], arm: ['out', 0, 1], end: ['B', 0, 1], neck: ['T', 0, 1] } }); }
    // a strip of black elastic showing inside the back bands
    const inset = q => angOut(shell, q, Math.max(0.6, shell(PI - K.I(q), q)[0] - 1), true);
    { const qe = K.qI - 0.3; pair('tape', 'Black elastic, back', true, { nv: 24, nu: 2, layer: 0.9, small: true, fab: BLACK, inn: fnq(inset, K.qA, qe), out: fnq(K.I, K.qA, qe), B: lin([inset(K.qA), K.qA], [K.I(K.qA), K.qA]), T: lin([inset(qe), qe], [K.I(qe), qe]), edges: { in: ['in', 0, 1], out: ['out', 0, 1] } }); }
    // the crotch is lined in black, front and back; at the back it shows through the mesh
    const yG = y.crotch + 7, yGb = y.crotch + 2.2, lining = (id, name, c, Q, top) => { const g = fnq(q => Q.lc(q) * 0.96, yK, top), r = s => [c + g(s)[0], g(s)[1]], l = s => [c - g(s)[0], g(s)[1]]; pieces.push({ id, name, chart: tc, grain: c, nu: 8, nv: 10, layer: -0.4, fab: BLACK, B: lin(l(0), r(0)), T: lin(l(1), r(1)), L: l, R: r }); };
    lining('gusset', 'Gusset lining', 0, F, yG); lining('gussetB', 'Gusset lining, back', PI, K, yGb);
    // black binding round the legs and under the arms
    const binds = [], strip = (id, name, back, ed, w) => { const d = w / 14; pair(id, name, back, { nv: 34, nu: 3, layer: 0.8, small: true, fab: BLACK, ...ed(d) }); for (const s of ['L', 'R']) binds.push(id + s); };
    const legOf = Q => { const f = stretches([[Q.qL - yK, s => { const q = lerp(yK, Q.qL, s); return [Q.lc(q), q]; }], [yLeg - Q.qL, s => { const q = lerp(Q.qL, yLeg, s); return [Q.lc(q), q]; }]]).f; return f; };
    for (const [id, name, back, Q] of [['bindF', 'Leg binding, front', false, F], ['bindB', 'Leg binding, back', true, K]]) { const f = legOf(Q), w = 0.95;
      // the strip keeps its width measured square to the edge: level it is as deep as it is wide, upright it is as wide
      const inn = s => { const c = f(s), p = f(Math.max(0, s - 0.02)), n = f(Math.min(1, s + 0.02)), R = Math.max(6, wide(Math.max(y.crotch, c[1]))), dx = (n[0] - p[0]) * R * 0.8, dq = n[1] - p[1], l = Math.hypot(dx, dq) || 1; return [Math.max(0.02, c[0] - w * dq / l / R), c[1] + w * dx / l]; };
      strip(id, name, back, () => ({ full: { seg: 'edge', times: 0.97, w } /* cut as a straight strip, a little short, so the edge is drawn in */, inn, out: f, B: lin(inn(0), f(0)), T: lin(inn(1), f(1)), edges: { edge: ['out', 0, 1], sewn: ['in', 0, 1] } }), w); }
    { const f = s => F.side.f(lerp(F.side.at[1], 1, s)), w = 0.8; strip('bindU', 'Underarm binding', false, () => ({ nu: 14, nv: 3, rot: true, inn: lin([f(0)[0], f(0)[1] - w], f(0)), out: lin([f(1)[0], f(1)[1] - w], f(1)), B: s => [f(s)[0], f(s)[1] - w], T: f, edges: { edge: ['T', 0, 1], sewn: ['B', 0, 1] } }), w); }
    // collar, open at the front where the zip runs up through it, its front corners cut away in a small V
    const cs = torsoChart(SF.makeShell(body, { ease: 0.75, loose: 0 })), c0 = 0.014, c1 = TAU - 0.014, y1 = y.neck + 3.1, dip = th => { const a = Math.min(th, TAU - th); return 0.6 * Math.pow(Math.max(0, Math.cos(a)), 2) + 0.7 * Math.pow(1 - clamp(a / 0.55, 0, 1), 1.6); }, ytop = th => y1 - dip(th), ybot = th => y.neck + 0.35 - (Math.cos(th) > 0 ? 2.1 : 1.6) * Math.pow(Math.abs(Math.cos(th)), 1.1);
    pieces.push({ id: 'collar', name: 'Stand collar', chart: cs, grain: PI, nu: 48, nv: 4, layer: 1, rot: true, B: fnp(c0, c1, ybot), T: fnp(c0, c1, ytop), L: lin([c0, ybot(c0)], [c0, ytop(c0)]), R: lin([c1, ybot(c1)], [c1, ytop(c1)]) });
    // the zip, covered by the two edges it joins: all that shows is a thin black line
    const path = []; for (let i = 0; i <= 18; i++) { const q = lerp(yZ, y1 - 1.2, i / 18), A = shell(0, Math.min(q, y.neck + 2)), C = cs.f(0, q), z = lerp(A[2] + 0.28, C[2] + 0.42, smooth(y.neck - 2.5, y.neck - 0.6, q)); path.push([0, q, z]); }
    pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', hidden: true, ribbon: true, width: 0.5, nv: 40, path, out: () => [0, 0, 1] });
    const top = path[path.length - 1], trims = [{ ...button('pull', 'frontL', [0, top[1] - 0.6, top[2] + 0.1], [0, 0, 1], 0.42, 'pull'), colour: '#26262a' }];
    const LR = f => ['L', 'R'].flatMap(f), e = (id, seg, d = 0.5, rows = 1) => ['L', 'R'].map(s => ({ e: `${id}${s}.${seg}`, in: d, rows }));
    ops.push(
      { name: 'Centre front seam below the zip', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.cf', 'frontR.cf')], bring: ['frontL', 'frontR'], note: 'The two centre fronts are joined from the crotch up to the bottom of the zip.' },
      { name: 'Join the mesh sides to the centre front', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`front${s}.prin`, `sideF${s}.prin`, 0.3)]), note: 'A curved seam: in to the waist and out again. It does the work of darts, so the panels lie flat on the body without any. Net has too few threads to hold a narrow seam, so the overlock takes a full-width bite.' },
      { name: 'Join the side backs to the mesh back', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`backC.prin${s}`, `sideB${s}.prin`, 0.3)]), note: 'The same two cloths the other way round: mesh in the middle, shiny cloth at the sides.' },
      { name: 'Topstitch the panel seams', machine: 'cover', seam: 'topstitch', stitch: [...e('front', 'prin', 0.3, 2), ...e('sideB', 'prin', 0.3, 2)], note: 'The seam allowances are laid towards the shiny cloth, where they cannot be seen through the mesh, and held by two rows from the outside.' },
      { name: 'Stitch the elastic to the mesh back', machine: 'zigzag', thread: '#141416', seam: 'superimposed', lay: true, bring: ['tapeL', 'tapeR'], caught: LR(s => [`tape${s}.in`, `tape${s}.b`, `tape${s}.t`, `tape${s}.l`, `tape${s}.r`]), stitch: e('tape', 'in', 0.3), note: 'The slanting edges of the mesh carry the whole back. Black elastic is sewn along them so that they cannot stretch, and it stays visible inside the bands.' },
      { name: 'Sew on the armhole bands', machine: 'cover', seam: 'topstitch', joins: LR(s => [J(`bandF${s}.in`, `front${s}.arm`, 0.5), J(`bandF${s}.end`, `sideF${s}.end`, 0.5), J(`bandB${s}.in`, `backC.arm${s}`, 0.5), J(`bandB${s}.end`, `sideB${s}.end`, 0.5)]), note: 'Four wide bands run from the neck to the underarm. They are sewn on flat and topstitched with two rows beside the seam.' },
      { name: 'Baste in the crotch lining', machine: 'zigzag', thread: '#141416', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b', 'gussetB.l', 'gussetB.r', 'gussetB.b'], stitch: [{ e: 'gusset.t', in: 0.4 }, { e: 'gussetB.t', in: 0.3 }], note: 'A lining of black tricot inside the crotch, front and back. At the back it is what makes the mesh opaque there.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.crotch+frontR.crotch', 'backC.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`sideF${s}.side`, `sideB${s}.side`, 0.3)]), note: 'Mesh in front, shiny cloth behind: seen from the front, the mesh seems to run right round the side.' },
      { name: 'Hem the armholes', machine: 'cover', seam: 'hem', stitch: [...e('bandF', 'arm', 0.4), ...e('bandB', 'arm', 0.4), ...e('sideB', 'under', 0.4)], note: 'The outer edge of each band is turned under with thin elastic in the fold, so that the cut-away armhole holds to the body.' },
      { name: 'Attach the stand collar', machine: 'cover', seam: 'hem', bring: ['collar'], caught: ['collar.l', 'collar.r', 'backC.neck', ...LR(s => [`front${s}.neck`, `bandF${s}.neck`, `bandB${s}.neck`])], stitch: [{ e: 'collar.b', in: 0.35 }, { e: 'collar.t', in: 0.35 }], note: 'A folded band. Front, back and the four armhole bands all end in it, and between the bands, over the shoulders, it runs free. The zip goes up through it.' },
      { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip', 'pull'], stitch: [...e('front', 'zip', 0.35), { e: 'collar.l', in: 0.35 }, { e: 'collar.r', in: 0.35 }], note: 'A concealed zip: its teeth lie behind the folded edges, so only a thin dark line shows on the outside. The edges are rolled back by a special foot and sewn right beside the teeth. A zip tape does not stretch, so this is the one seam here sewn with a plain lockstitch.' },
      { name: 'Bind the legs and the underarms in black', machine: 'cover', thread: '#141416', seam: 'hem', bring: binds, joins: LR(s => [J(`bindF${s}.edge`, `front${s}.leg+sideF${s}.leg`, 0.6), J(`bindB${s}.edge`, `backC.leg${s}+sideB${s}.leg`, 0.6)]), stitch: [...binds.map(b => ({ e: b + '.sewn', in: 0.15 })), ...e('front', 'leg', 0.3), ...e('sideF', 'leg', 0.3), ...e('sideB', 'leg', 0.3), { e: 'backC.legL', in: 0.3 }, { e: 'backC.legR', in: 0.3 }, ...e('sideF', 'under', 0.3)], note: 'A strip of black tricot is folded over each raw edge and coverstitched down, so the edge shows as a black band. A folder on the machine wraps the strip round the edge as it is fed in.' },
    );
    return { pieces, trims, ops };
  }

  // Racing swimsuit with a fly back: two wide straps run in to a small yoke between the shoulder blades, and below it
  // the whole back is one round opening down to the waist. The back is two halves with a seam up the middle.
  // o.split: the back in four parts a side, each with its own fabric (see pearlracer), or a function that cuts it up (see racersuit); o.yoke: how far up the yoke reaches.
  function flyback(body, fit, o = {}) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), ST0 = { at: 0.6, x: 0.64, w: 3.4 };
    // a round scoop between the straps: level across each strap's end, then down the inside of it and round
    const scoopNeck = (T, sh) => { const tI = angOut(sh, T.yA, Math.max(3, body.sect(y.shoulder).a * ST0.x - ST0.w / 2), false); return th => T.yA - Math.max(2, fit.neck - 3) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(th) / tI), 2.4)), 1 / 1.7); };
    const suit = swimsuit(body, { ...fit, back: 8, zip: 0 }, { st: ST0, legF: 1.7, strapW: 3.4, nu: 40, neck: scoopNeck }), yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3, lc = legCurve(body, shell, y.crotch, yLeg, 1.35), t0 = lc(yK), ST = strapTop(body, shell, yU, ST0);
    const S = y.shoulder - y.crotch, q0 = Math.max(yLeg + 1.5, y.waist - fit.low), q1 = y.bust + (o.top ?? 0.6), qm = lerp(q0, q1, o.mid ?? 0.5), yY = lerp(q1, y.shoulder, o.yoke || 0.36), xY = 0.05 * body.M.chest + 0.3;
    const wide = q => shell(H, q)[0], big = fit.open / 100, NB = o.N || 2.5, open = ph => { const c = Math.cos(ph), s = Math.sin(ph), N = c < 0 ? o.NT || NB : NB, q = qm - (c < 0 ? q1 - qm : qm - q0) * Math.sign(c) * Math.pow(Math.abs(c), 2 / N), x = big * 0.95 * wide(q) * Math.pow(Math.abs(s), 2 / N); return [x < 0.05 ? 0 : angOut(shell, q, x, true), q]; };   // from the bottom of the opening (0) round the side to its top (π)
    const inn = stretches([[q0 - yK, s => [0, lerp(yK, q0, s)]], [q1 - q0, s => open(PI * s)], [yY - q1, s => [0, lerp(q1, yY, s)]]], 110);
    // the armhole: in under the arm, level at first, then up the side of the yoke
    const yC = yY + 2, arm = s => { const ph = PI / 2 * s, x = xY + (wide(yU) - xY) * (1 - Math.pow(Math.sin(ph), 0.9)), q = yU + (yC - yU) * (1 - Math.pow(Math.cos(ph), 0.9)); return [s <= 0 ? H : angOut(shell, q, x, true), q]; };
    const out = stretches([[yLeg - yK, s => { const q = lerp(yK, yLeg, s); return [lc(q), q]; }], [yU - yLeg, s => [H, lerp(yLeg, yU, s)]], [yC - yU, arm]], 110), aC = arm(1)[0];
    const half = { chart: foldChart(), nu: 26, nv: 110, inn: inn.f, out: out.f, B: lin([0, yK], [t0, yK]), T: s => [aC * s, lerp(yY, yC, s * s)] };
    // the neck edge is drawn in at the middle, in short folds that run down from it on to the yoke and out along the straps
    function foldChart() { const fold = f => (th, q) => { const P = f(th, q), a = Math.abs(th - PI); if (q < yY - 3.2 || Math.cos(th) > 0) return P; const n = outOf(P), r = 0.2 * smooth(yY - 3.2, yY, q) * smooth(0.02, 0.1, a) * Math.sin(a * 46 - 1); return [P[0] + n[0] * r, P[1], P[2] + n[2] * r]; }; return { ...tc, f: fold(tc.f), f0: tc.f0 }; }
    const seg = s => ({ ['leg' + s]: ['out', 0, out.at[1]], ['side' + s]: ['out', out.at[1], out.at[2]], ['arm' + s]: ['out', out.at[2], 1], cb: ['in', 0, inn.at[1]], open: ['in', inn.at[1], inn.at[2]], yoke: ['in', inn.at[2], 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] });
    if (o.split) (typeof o.split === 'function' ? o.split : splitBack)(suit, { y, H, shell, ST, yK, yLeg, yU, yY, yC, q0, q1, t0, lc, open, arm, aC, tc, scoopNeck, fabs: o.split });
    else halveBack(suit, ['L', 'R'].map(s => ({ ...place(s, true, { ...half, edges: seg(s) }), id: 'back' + s, name: `Back, ${s === 'L' ? 'left' : 'right'}` })));
    const { pieces, ops } = suit, find = re => ops.find(o => re.test(o.name));
    for (const [sgn, id, name] of [[1, 'strapL', 'Shoulder strap, left'], [-1, 'strapR', 'Shoulder strap, right']]) pieces.splice(pieces.findIndex(p => p.id === id), 1, wideStrap(body, shell, ST, sgn, id, name, 3.4, Math.max(1.6, xY - 1.9), yY - 1, 0.75, o.flush ? ST.yA - o.flush : null));
    if (o.straps) for (const id of ['strapL', 'strapR']) pieces.find(p => p.id === id).fab = o.straps;
    if (!o.split) ops.unshift({ name: 'Centre back seam', machine: 'overlock4', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb'), J('backL.yoke', 'backR.yoke')], bring: ['backL', 'backR'], note: 'The back is two halves, sewn together from the crotch up to the opening and again above it, at the yoke. The seam shapes the seat, which a back cut in one piece could not.' });
    const el = find(/Apply elastic/), hem = find(/Turn the edges/), open2 = ['L', 'R'].flatMap(s => o.split ? suit.pieces.filter(p => p.id.endsWith(s) && p.segs?.open).map(p => `${p.id}.open`) : [`back${s}.open`]);
    el.stitch = [...el.stitch.map(q => q.e), ...open2].map(q => ({ e: q, in: 0.3 })); hem.stitch.push(...open2.map(q => ({ e: q, in: 0.7, rows: 2 })));
    el.name = 'Apply elastic to every edge'; el.note = 'Narrow rubber tape is stretched and zigzagged to the inside of every opening. The round opening is the one that matters: its elastic is what holds the sides of the suit to the body.';
    Object.assign(find(/shoulder straps/), { name: 'Sew the straps to the yoke', tacks: ['strapL', 'strapR'].flatMap(t => [[t, 0.5, 0.065], [t, 0.5, 0.94]]), note: 'Each strap is a wide double band. It runs from the top corner of the front over the shoulder and slants in to the yoke between the shoulder blades. The neck edge between the two is drawn up on its elastic, which makes the small folds. Straps set this close together cannot slide off the shoulders, however the arms move.' });
    return suit;
  }

  // The back of such a suit cut in four parts on each side: a seat panel, the suit's own cloth round the side from the leg up to the
  // underarm, a band over the top of the opening, and above it the yoke that the straps go on from.
  function splitBack(suit, d) {
    const { H, yK, yLeg, yU, yY, yC, q0, t0, lc, open, arm, aC, tc, fabs } = d, pT = 0.36 * PI, pG = 0.66 * PI, sG = 0.34, NV = 80, qm = lerp(yK, yLeg, 0.6), PT = open(pT), PG = open(pG), A0 = arm(sG), sB = 0.6, B1 = arm(sB), yG = Math.max(d.q1 + 2.5, B1[1] - 1.1);
    const legAt = q => [lc(q), q], mix = (a, b) => s => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)], seam = s => { const a = legAt(qm), k = Math.sin(PI * s) * 0.05; return [lerp(a[0], PT[0], s) + k, lerp(a[1], PT[1], s)]; };   // bowed out a little, as it runs round the hip
    const seatR = stretches([[qm - yK, s => legAt(lerp(yK, qm, s))], [PT[1] - qm, seam]], NV), sideI = stretches([[PT[1] - qm, seam], [PG[1] - PT[1], s => open(lerp(pT, pG, s))]], NV), sideO = stretches([[yLeg - qm, s => legAt(lerp(qm, yLeg, s))], [yU - yLeg, s => [H, lerp(yLeg, yU, s)]], [8, s => arm(sG * s)]], NV);
    const bandI = stretches([[16, s => open(lerp(pG, PI, s))], [yG - d.q1, s => [0, lerp(d.q1, yG, s)]]], 60), bandO = s => arm(lerp(sG, sB, s)), P = [], mk = (s, id, name, fab, spec) => P.push({ ...place(s, true, { chart: tc, ...spec }), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}`, ...(fab ? { fab } : {}) });
    for (const s of ['L', 'R']) {
      mk(s, 'seat', 'Seat', fabs.seat, { nu: 26, nv: NV, inn: v => [0, lerp(yK, q0, v)], out: seatR.f, B: lin([0, yK], [t0, yK]), T: u => open(pT * u), edges: { cb: ['in', 0, 1], leg: ['out', 0, seatR.at[1]], seam: ['out', seatR.at[1], 1], crotch: ['B', 0, 1], open: ['T', 0, 1] } });
      mk(s, 'side', 'Side back', fabs.side, { nu: 20, nv: NV, inn: sideI.f, out: sideO.f, B: () => legAt(qm), T: mix(PG, A0), edges: { seam: ['in', 0, sideI.at[1]], open: ['in', sideI.at[1], 1], leg: ['out', 0, sideO.at[1]], side: ['out', sideO.at[1], sideO.at[2]], arm: ['out', sideO.at[2], 1], top: ['T', 0, 1] } });
      mk(s, 'band', 'Gold band', fabs.band, { nu: 14, nv: 60, inn: bandI.f, out: bandO, B: mix(PG, A0), T: u => mix([0, yG], B1)(u), edges: { open: ['in', 0, bandI.at[1]], cb: ['in', bandI.at[1], 1], arm: ['out', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
      mk(s, 'yoke', 'Yoke', fabs.yoke, { nu: 14, nv: 24, inn: v => [0, lerp(yG, yY, v)], out: v => arm(lerp(sB, 1, v)), B: mix([0, yG], B1), T: u => [aC * u, lerp(yY, yC, u * u)], edges: { cb: ['in', 0, 1], arm: ['out', 0, 1], bottom: ['B', 0, 1], neck: ['T', 0, 1] } });
    }
    const of = { leg: ['seat', 'side'], side: ['side'], arm: ['side', 'band', 'yoke'], crotch: ['seat'], neck: ['yoke'] }, own = e => { const m = /^(leg|side|arm)([LR])$/.exec(e); return m ? of[m[1]].map(p => `${p}${m[2]}.${m[1]}`) : ['L', 'R'].flatMap(s => of[e].map(p => `${p}${s}.${e}`)); };
    suit.pieces.splice(suit.pieces.findIndex(p => p.id === 'back'), 1, ...P);
    for (const q of suit.ops) { const pair = e => e[0] === 'back' ? own(e[1]).map(t => t.split('.')) : [e]; if (q.joins) q.joins = q.joins.map(j => ({ ...j, a: j.a.flatMap(pair), b: j.b.flatMap(pair) })); if (q.stitch) q.stitch = q.stitch.flatMap(t => t.e && t.e.startsWith('back.') ? own(t.e.slice(5)).map(e => ({ ...t, e })) : [t]); }
    const LR = f => ['L', 'R'].flatMap(f);
    suit.ops.unshift({ name: 'Centre back seams', machine: 'overlock4', seam: 'superimposed', joins: [J('seatL.cb', 'seatR.cb'), J('bandL.cb', 'bandR.cb'), J('yokeL.cb', 'yokeR.cb')], bring: P.map(p => p.id), note: 'The seat, the gold band and the yoke are each two halves, sewn together down the middle of the back.' },
      { name: 'Join the parts of the back', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`seat${s}.seam`, `side${s}.seam`, 0.3), J(`side${s}.top`, `band${s}.low`, 0.3), J(`band${s}.top`, `yoke${s}.bottom`, 0.3)]), stitch: LR(s => [{ e: `side${s}.seam`, in: 0.2 }, { e: `band${s}.low`, in: 0.2 }, { e: `yoke${s}.bottom`, in: 0.2 }]), note: 'The zebra seat goes between the two sides; the gold band is sewn to their upper ends, and the yoke to the top of the band. The upper edge of the seat is drawn up a little on its elastic, later on, which makes the small gathers in the middle.' });
  }

  // The pearl racer: a scooped front in pearl cloth with scrolls of gold sequins and two studs, and that back in zebra, pearl and gold.
  function pearlracer(body, fit) {
    const y = body.y, H = PI / 2, ZEBRA = { cloth: 'gloss', print: 'zebragrey', colour: '#dfe3ea' }, GOLD = { cloth: 'foil', print: 'solid', colour: '#d9ab3c' }, suit = flyback(body, fit, { yoke: 0.56, N: 2.1, straps: ZEBRA, split: { seat: ZEBRA, band: GOLD, yoke: ZEBRA } }), { pieces, ops } = suit, { shell } = swimChart(body);
    const front = pieces.find(p => p.id === 'front'), yA = front.T(1)[1], edgeAt = q => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (front.R(m)[1] < q) lo = m; else hi = m; } return front.R(lo)[0]; };
    const sc = sequinScrolls(body, shell, edgeAt, yA - 2.2), trims = suit.trims, yN = th => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (front.T(m)[0] < th) lo = m; else hi = m; } return front.T(lo)[1]; };
    pieces.push(...sc.pieces);
    for (const sgn of [1, -1]) { const a = 0.4 * front.T(1)[0], q = yN(a) - 2, P = shell(sgn * a, q), n = outOf(P); trims.push({ ...button('stud' + (sgn > 0 ? 'L' : 'R'), 'front', [P[0] + n[0] * 0.1, P[1], P[2] + n[2] * 0.1], n, 0.48, 'snap'), colour: '#6b5836' }); }
    ops.push(sc.op, { name: 'Set the studs', machine: null, seam: 'button', bring: ['studL', 'studR'], note: 'Two small dark studs are set through the cloth beside the neckline, over a scrap of tape on the inside so that they do not pull out.' });
    return suit;
  }

  // Racer-back swimsuit: a fly-back suit in three colours. The front has a black middle that narrows at the waist and runs down
  // between the legs, silver sides edged in blue, and a black panel round each hip; the back a silver seat, the black hips, the
  // silver sides and a black yoke. The straps are silver in front and black behind.
  function racersuit(body, fit) {
    const SILVER = { cloth: 'metallycra', print: 'solid', colour: '#b9bcc2' }, BLACK = null, BLUE = '#2b46d6', INK = '#17181c', LR = f => ['L', 'R'].flatMap(f), SN = { L: 'left', R: 'right' };
    const suit = flyback(body, fit, { flush: 1, top: 4.5, mid: 0.3, yoke: 0.42, N: 2.6, NT: 2, split: parts }), { pieces, ops } = suit;
    // each strap is silver in front and black behind, joined on top of the shoulder
    for (const s of ['L', 'R']) {
      const i = pieces.findIndex(p => p.id === 'strap' + s), p = pieces[i], k = p.path.reduce((m, c, n) => c[1] > p.path[m][1] ? n : m, 0);
      pieces.splice(i, 1, { ...p, id: 'strapF' + s, name: `Front strap, ${SN[s]}`, fab: SILVER, nv: 40, path: p.path.slice(0, k + 1) }, { ...p, id: 'strapB' + s, name: `Back strap, ${SN[s]}`, nv: 40, path: p.path.slice(k - 1).map((c, n) => n < 2 ? [c[0], c[1] + 0.06, c[2]] : c) });
    }
    const sew = ops.find(q => /straps to the yoke/.test(q.name)); sew.thread = INK; sew.bring = ['strapBL', 'strapBR']; sew.tacks = LR(s => [['strapB' + s, 0.5, 0.88]]); sew.note = 'Each strap is a wide double band. It slants in to the yoke between the shoulder blades and goes in under its top corner. Straps set this close together cannot slide off the shoulders, however the arms move.';
    ops.splice(ops.indexOf(sew), 0, { name: 'Join the straps at the shoulder', machine: 'overlock4', seam: 'superimposed', bring: LR(s => ['strapF' + s, 'strapB' + s]), joins: LR(s => [J(`strapF${s}.t`, `strapB${s}.b`, 0.2)]), note: 'Each strap is a silver half and a black half. The seam comes on top of the shoulder.' }, { name: 'Sew the straps to the front', machine: 'bartack', seam: 'bartack', tacks: LR(s => [['strapF' + s, 0.5, 0.05]]), note: 'The end of each strap lies on the top corner of the front.' });
    // silver edges are sewn in grey thread, black ones in black
    const dark = e => /^(front|hip|crotch|yoke)/.test(e);
    for (const re of [/Apply elastic/, /Turn the edges/]) { const q = ops.find(o => re.test(o.name)), k = q.stitch.filter(t => dark(t.e)); q.stitch = q.stitch.filter(t => !dark(t.e)); ops.splice(ops.indexOf(q) + 1, 0, { ...q, name: `${q.name}, in black`, thread: INK, bring: undefined, stitch: k, note: 'The same on the black panels, with black thread.' }); q.name += ', in grey'; }
    return suit;

    function parts(suit, d) {
      const { y, H, shell, ST, yK, yLeg, yU, yY, yC, q0, q1, t0, lc, open, arm, aC, tc, scoopNeck } = d, { pieces, ops } = suit, wide = q => shell(H, q)[0], mix = (a, b) => s => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
      const lcF = legCurve(body, shell, y.crotch, yLeg, 1.7), front = pieces.find(p => p.id === 'front'), tF0 = lcF(yK), mk = (s, back, id, name, fab, spec) => ({ ...place(s, back, { chart: tc, trueInset: true, ...spec }), id: id + s, name: `${name}, ${SN[s]}`, ...(fab ? { fab } : {}) });
      const yP = Math.max(yLeg + 5, q0 + 3);   // where the hip panel ends on the side seam
      // ---- the front. The seam beside the black middle, as the distance from the centre at each height: out over the bust, in to the waist, down to the leg
      const neck = scoopNeck(ST, shell, fit), qL = lerp(yK, yLeg, 0.36), xL = shell(lcF(qL), qL)[0], aT = 0.62 * ST.tF, qT = neck(aT), xT = shell(aT, qT)[0], yB = y.bust - 1;
      const knots = [[qL, xL], [y.waist, 0.6 * wide(y.waist)], [yB, 0.83 * wide(yB)], [qT, xT]], dL = (knots[1][1] - knots[0][1]) / (knots[1][0] - knots[0][0]), slope = [dL, dL, 0, (xT - knots[2][1]) / (qT - yB) * 1.15];
      const xM = q => { let i = 0; while (i < 2 && q > knots[i + 1][0]) i++; const [a, b] = [knots[i], knots[i + 1]], h = b[0] - a[0], u = clamp((q - a[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * h * slope[i] + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * h * slope[i + 1]; };
      const prin = s => { const q = lerp(qL, qT, s); return [s <= 0 ? lcF(qL) : s >= 1 ? aT : angOut(shell, q, xM(q), false), q]; }, legF = q => [lcF(q), q], qH = lerp(yK, yLeg, 0.66);
      const hipF = s => { const a = legF(qH); return [lerp(a[0], H, Math.pow(s, 1.15)), lerp(a[1], yP, Math.pow(s, 0.9))]; };   // the top edge of the black hip, from the leg round to the side
      const NV = 110, mid = stretches([[qL - yK, s => legF(lerp(yK, qL, s))], [qT - qL, prin]], NV), armF = q => [H - ST.armF(q), q];
      const C = stretches([[14, s => legF(lerp(qL, qH, s))], [16, hipF]], 30), out = stretches([[yU - yP, s => [H, lerp(yP, yU, s)]], [ST.yA - yU, s => armF(lerp(yU, ST.yA, s))]], 90);
      const M = { id: 'front', name: 'Centre front', chart: tc, trueInset: true, grain: 0, nu: 44, nv: NV, B: lin([-t0, yK], [t0, yK]), T: fnp(-aT, aT, neck), R: mid.f, L: s => { const p = mid.f(s); return [-p[0], p[1]]; }, segs: { crotch: ['B', 0, 1], neck: ['T', 0, 1], legL: ['R', 0, mid.at[1]], prinL: ['R', mid.at[1], 1], legR: ['L', 0, mid.at[1]], prinR: ['L', mid.at[1], 1] } };
      M.B = lin([-tF0, yK], [tF0, yK]);
      const P = [M];
      for (const s of ['L', 'R']) P.push(
        mk(s, false, 'sideF', 'Side front', SILVER, { nu: 30, nv: 90, inn: prin, out: out.f, B: C.f, T: u => { const a = lerp(aT, ST.tF, u); return [a, neck(a)]; }, edges: { prin: ['in', 0, 1], side: ['out', 0, out.at[1]], arm: ['out', out.at[1], 1], leg: ['B', 0, C.at[1]], hip: ['B', C.at[1], 1], neck: ['T', 0, 1] } }),
        mk(s, false, 'hipF', 'Hip, front', BLACK, { nu: 14, nv: 40, inn: hipF, out: v => legF(lerp(qH, yLeg, v)), B: () => legF(qH), T: u => [H, lerp(yP, yLeg, u)], edges: { top: ['in', 0, 1], leg: ['out', 0, 1], side: ['T', 0, 1] } }));
      pieces.splice(pieces.indexOf(front), 1, ...P);
      // ---- the back
      const legB = q => [lc(q), q], qC = lerp(yK, yLeg, 0.3), qS = lerp(yK, yLeg, 0.9), pT = 0.33 * PI, pG = 0.5 * PI, pS = 0.72 * PI, sG = 0.42, PT = open(pT), PG = open(pG), PS = open(pS), A0 = arm(sG), bow = (a, b, k) => s => [lerp(a[0], b[0], s) + k * Math.sin(PI * s), lerp(a[1], b[1], s)];
      const hipS = bow(legB(qS), PT, 0), hipB = bow(PG, [H, yP], 0), cut = mix(PS, A0);
      const tO = stretches([[qS - qC, v => legB(lerp(qC, qS, v))], [Math.hypot(PT[1] - qS, 10 * (lc(qS) - PT[0])), hipS]], 80), hI = stretches([[6, hipS], [6, s => open(lerp(pT, pG, s))]], 40), hO = stretches([[yLeg - qS, s => legB(lerp(qS, yLeg, s))], [yP - yLeg, s => [H, lerp(yLeg, yP, s)]]], 40);
      const sO = stretches([[yU - yP, s => [H, lerp(yP, yU, s)]], [9, s => arm(sG * s)]], 60), yI = stretches([[16, s => open(lerp(pS, PI, s))], [yY - q1, s => [0, lerp(q1, yY, s)]]], 70), B = [];
      const cr = fnq(q => lc(q), yK, qC);
      B.push({ id: 'crotch', name: 'Crotch, back', chart: tc, trueInset: true, grain: PI, nu: 10, nv: 12, B: lin([PI - t0, yK], [PI + t0, yK]), T: lin([PI - lc(qC), qC], [PI + lc(qC), qC]), L: s => [PI - cr(s)[0], cr(s)[1]], R: s => [PI + cr(s)[0], cr(s)[1]], segs: { crotch: ['B', 0, 1], topL: ['T', 0, 0.5], topR: ['T', 0.5, 1], legL: ['L', 0, 1], legR: ['R', 0, 1] } });
      for (const s of ['L', 'R']) B.push(
        mk(s, true, 'seat', 'Seat', SILVER, { nu: 26, nv: 80, inn: v => [0, lerp(qC, q0, v)], out: tO.f, B: u => [lc(qC) * u, qC], T: u => open(pT * u), edges: { cb: ['in', 0, 1], leg: ['out', 0, tO.at[1]], hip: ['out', tO.at[1], 1], crotch: ['B', 0, 1], open: ['T', 0, 1] } }),
        mk(s, true, 'hipB', 'Hip, back', BLACK, { nu: 14, nv: 40, inn: hI.f, out: hO.f, B: () => legB(qS), T: hipB, edges: { seat: ['in', 0, hI.at[1]], open: ['in', hI.at[1], 1], leg: ['out', 0, hO.at[1]], side: ['out', hO.at[1], 1], top: ['T', 0, 1] } }),
        mk(s, true, 'sideB', 'Side back', SILVER, { nu: 18, nv: 60, inn: v => open(lerp(pG, pS, v)), out: sO.f, B: hipB, T: cut, edges: { open: ['in', 0, 1], side: ['out', 0, sO.at[1]], arm: ['out', sO.at[1], 1], hip: ['B', 0, 1], top: ['T', 0, 1] } }),
        mk(s, true, 'yoke', 'Yoke', BLACK, { nu: 18, nv: 70, inn: yI.f, out: v => arm(lerp(sG, 1, v)), B: cut, T: u => [aC * u, lerp(yY, yC, u * u)], edges: { open: ['in', 0, yI.at[1]], cb: ['in', yI.at[1], 1], arm: ['out', 0, 1], low: ['B', 0, 1], neck: ['T', 0, 1] } }));
      pieces.splice(pieces.findIndex(p => p.id === 'back'), 1, ...B);
      // ---- narrow tapes over the seams
      const tape = colour => ({ layer: 0.7, small: true, fab: { cloth: 'tricot', print: 'solid', colour } }), w = 0.34, beside = k => t => { const v = lerp(0.012, 1, t), c = prin(v), p = prin(Math.max(0, v - 0.01)), n = prin(Math.min(1, v + 0.01)), R = wide(Math.max(y.crotch, c[1])), dx = (n[0] - p[0]) * R, dq = n[1] - p[1], l = Math.hypot(dx, dq) || 1; return [c[0] + k * w * dq / l / R, c[1] - k * w * dx / l]; };
      for (const s of ['L', 'R']) pieces.push(mk(s, false, 'line', 'Blue tape', null, { ...tape(BLUE), full: { seg: 'in', times: 1, w: 2 * w }, nu: 2, nv: 90, inn: beside(-1), out: beside(1), B: mix(beside(-1)(0), beside(1)(0)), T: mix(beside(-1)(1), beside(1)(1)), edges: { in: ['in', 0, 1], out: ['out', 0, 1] } }));
      const up = (id, name, colour, a, b) => { const x = (q, k) => [PI + k * angOut(shell, q, w, true), q]; pieces.push({ id, name, chart: tc, grain: PI, nu: 2, nv: 50, ...tape(colour), B: mix(x(a, -1), x(a, 1)), T: mix(x(b, -1), x(b, 1)), L: v => x(lerp(a, b, v), -1), R: v => x(lerp(a, b, v), 1), segs: {} }); };
      up('lineS', 'Black tape, seat', INK, qC, q0); up('lineY', 'Blue tape, yoke', BLUE, q1, yY);
      // ---- seams and stitching that named the one-piece front and back are handed to the panels whose edges they are now
      const own = { front: { leg: ['front.leg%', 'sideF%.leg', 'hipF%.leg'], side: ['hipF%.side', 'sideF%.side'], arm: ['sideF%.arm'], crotch: ['front.crotch'], neck: ['front.neck', 'sideFL.neck', 'sideFR.neck'] }, back: { leg: ['crotch.leg%', 'seat%.leg', 'hipB%.leg'], side: ['hipB%.side', 'sideB%.side'], arm: ['sideB%.arm', 'yoke%.arm'], crotch: ['crotch.crotch'], neck: ['yokeL.neck', 'yokeR.neck'] } };
      const of = (p, e) => { const m = /^(leg|side|arm)([LR])$/.exec(e); return m ? own[p][m[1]].map(t => t.replace(/%/g, m[2])) : own[p][e]; };
      for (const q of ops) {
        if (q.joins) q.joins = q.joins.flatMap(j => /^side/.test(j.a[0][1]) ? (s => [J(`sideF${s}.side`, `sideB${s}.side`, 0.3)])(j.a[0][1].slice(-1)) : [{ ...j, a: j.a.flatMap(e => own[e[0]] ? of(...e).map(t => t.split('.')) : [e]), b: j.b.flatMap(e => own[e[0]] ? of(...e).map(t => t.split('.')) : [e]) }]);
        if (q.stitch) q.stitch = q.stitch.flatMap(t => { const [p, e] = (t.e || '').split('.'); return own[p] ? of(p, e).map(e => ({ ...t, e })) : [t]; });
      }
      const sd = ops.findIndex(q => q.name === 'Side seams'); ops.splice(sd, 0, { name: 'Side seams of the hips', machine: 'overlock4', thread: INK, seam: 'superimposed', joins: LR(s => [J(`hipF${s}.side`, `hipB${s}.side`, 0.3)]), note: 'From the leg opening up to the top of the black panels.' });
      ops[sd + 1].note = 'From there up to the underarm, in grey thread.';
      ops.unshift(
        { name: 'Join the sides to the centre front', machine: 'overlock4', seam: 'superimposed', bring: ['front', 'sideFL', 'sideFR'], joins: LR(s => [J(`front.prin${s}`, `sideF${s}.prin`, 0.3)]), note: 'A curved seam: out over the bust, in to the waist and down to the leg. It shapes the front as darts would.' },
        { name: 'Sew the blue tape over the front seams', machine: 'cover', seam: 'topstitch', thread: BLUE, lay: true, bring: ['lineL', 'lineR'], caught: LR(s => ['out', 'b', 't'].map(e => `line${s}.${e}`)), joins: LR(s => [J(`line${s}.in`, `front.prin${s}`, 0.6)]), stitch: LR(s => [{ e: `line${s}.in`, in: 0.12 }, { e: `line${s}.out`, in: 0.12 }]), how: () => ['Lay the allowances of each front seam towards the black cloth and press them lightly under a cloth.', 'Lay the tape along the seam on the right side, its middle on the seam. It is a straight strip that stretches: pull it a little where it runs round the outside of a bend, and let it lie loose on the inside.', 'Sew down one edge and then the other, with a coverstitch or a narrow stretch stitch, both in the same direction so that the tape does not twist.'], note: 'A narrow stretch tape covers each seam and makes the blue line. It is bought by the metre; cut from cloth, it is a strip three times as wide, its long edges folded to the middle.' },
        { name: 'Join the hips to the front', machine: 'overlock4', seam: 'superimposed', bring: ['hipFL', 'hipFR'], joins: LR(s => [J(`hipF${s}.top`, `sideF${s}.hip`, 0.3)]), stitch: LR(s => [{ e: `sideF${s}.hip`, in: 0.25 }]), note: 'A black panel runs round each hip, above the leg opening.' },
        { name: 'Centre back seams', machine: 'overlock4', thread: INK, seam: 'superimposed', bring: ['seatL', 'seatR', 'yokeL', 'yokeR'], joins: [J('seatL.cb', 'seatR.cb'), J('yokeL.cb', 'yokeR.cb')], note: 'The seat and the yoke are each two halves, sewn together down the middle of the back.' },
        { name: 'Sew tape over the centre back seams', machine: 'cover', seam: 'topstitch', thread: INK, lay: true, bring: ['lineS', 'lineY'], caught: ['lineS', 'lineY'].flatMap(t => ['l', 'r', 'b', 't'].map(e => `${t}.${e}`)), stitch: ['lineS.l', 'lineS.r'].map(e => ({ e, in: 0.12 })), how: () => ['Lay the allowances of both seams to one side.', 'Lay the black tape along the seam of the seat and the short blue one along the seam of the yoke, on the right side, the middle of the tape on the seam.', 'Sew down both edges of each, in black on the seat and in blue on the yoke, both edges in the same direction.'], note: 'Black tape on the silver seat and, on the yoke, a short piece of the blue.' },
        { name: 'Join the parts of the back', machine: 'overlock4', seam: 'superimposed', bring: ['crotch', ...LR(s => ['hipB' + s, 'sideB' + s])], joins: [J('seatL.crotch+seatR.crotch', 'crotch.topL+crotch.topR', 0.3), ...LR(s => [J(`seat${s}.hip`, `hipB${s}.seat`, 0.3), J(`hipB${s}.top`, `sideB${s}.hip`, 0.3), J(`sideB${s}.top`, `yoke${s}.low`, 0.3)])], stitch: LR(s => [{ e: `seat${s}.hip`, in: 0.2 }, { e: `sideB${s}.hip`, in: 0.2 }, { e: `sideB${s}.top`, in: 0.2 }]), note: 'The hips go on the sides of the seat, the side backs on the hips, and the yoke joins the two side backs over the opening. The black piece under the crotch goes on last.' });
    }
  }

  // A shoulder strap that is wide enough to have to lie to the slope of the shoulder: from a front corner (strapTop) over
  // the crest and straight down the back to the point xEnd, yEnd. Both ends go in under the panels they are sewn to.
  function wideStrap(body, shell, ST, sgn, id, name, w, xEnd, yEnd, tuck = 0.75, flush = null) {   // flush: a height; the front end starts there, lying on the panel in line with it, instead of going in under it
    const H = PI / 2, sp = strapOver(body, shell, ST, sgn, id, name, w, 0.5, yEnd + 1), cr = sp.path.reduce((m, p) => p[1] > m[1] ? p : m), E = [cr[0], cr[1] - 0.4, cr[2]], front = sp.path.slice(0, sp.path.indexOf(cr) + 1).map(p => p.slice()).filter(p => flush === null || p[1] >= flush);
    const back = crestToBack(shell, E, sgn * xEnd, yEnd, 0.5); back.forEach((p, i) => { const u = (i + 1) / back.length, k = tuck * smooth(0.72, 0.95, u), n = outOf([p[0] * 0.4, 0, p[2]]); p[0] -= n[0] * k; p[2] -= n[2] * k; });
    if (flush === null) front.forEach(p => { const d = Math.hypot(p[0] - front[0][0], p[1] - front[0][1]), k = 0.6 * (1 - smooth(0.8, 2.2, d)), n = outOf(p); p[0] -= n[0] * k; p[2] -= n[2] * k; });
    // on the crest it faces square to the shoulder line, and from there it turns to face forwards or back
    const dx = (shell(H, E[1] + 0.4)[0] - shell(H, E[1] - 1.2)[0]) / 1.6, crest = norm([sgn, -dx, 0]);
    // a strap has no corners: the points are spaced evenly and eased, then lifted clear again where that let them sink
    const raw = [...front, ...back], cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1], raw[i]));
    let path = []; for (let i = 0; i <= 64; i++) { const d = cum[cum.length - 1] * i / 64; let k = 1; while (k < raw.length - 1 && cum[k] < d) k++; path.push(SF.vec.lerp3(raw[k - 1], raw[k], clamp((d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1), 0, 1))); }
    for (let n = 0; n < 10; n++) path = path.map((p, i) => i === 0 || i === 64 ? p : [0, 1, 2].map(c => 0.25 * path[i - 1][c] + 0.5 * p[c] + 0.25 * path[i + 1][c]));
    path = path.map(p => { const d = Math.abs(p[2] - E[2]), k = 0.5 * (1 - smooth(1.5, 6, d)); return [p[0] + crest[0] * k, p[1] + crest[1] * k, p[2]]; });
    return { ...sp, path, nv: 80, out: c => { const d = c[2] - E[2], t = smooth(0, 4.5, Math.abs(d)), fl = norm([c[0] * 0.02, 0.25, d < 0 ? -1 : 1]); return norm([lerp(crest[0], fl[0], t), lerp(crest[1], fl[1], t), lerp(crest[2], fl[2], t)]); } };
  }
  // A narrow strip along one long edge of a ribbon (a strap's binding): e = ±1 says which edge.
  function ribbonEdge(sp, e, id, name, w, fab) {
    const P = sp.path, path = P.map((p, i) => { const T = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])), O = norm(sp.out(p)), W = norm(cross(T, O)), k = e * (sp.width - w) / 2; return [0, 1, 2].map(c => p[c] + W[c] * k + O[c] * 0.1); });
    return { id, name, ribbon: true, width: w, nv: sp.nv, small: true, fab, out: sp.out, path };
  }
  // A binding along any edge of a panel: a strip of even width, measured square to the edge, lying just inside it. f gives
  // the edge, fn(0..1) → [angle, height]; inward is +1 if the panel lies on the left of the edge as it runs, else -1.
  function bindAlong(chart, f, inward, spec, w) {
    const R = s => { const P = (chart.f0 || chart.f)(...f(s)); return Math.max(3, Math.hypot(P[0], P[2])); }, at = s => {
      const a = f(Math.max(0, s - 0.012)), b = f(Math.min(1, s + 0.012)), c = f(s), r = R(s), dx = (b[0] - a[0]) * r, dq = b[1] - a[1], l = Math.hypot(dx, dq) || 1; return [c[0] - inward * dq / l * w / r, c[1] + inward * dx / l * w]; };
    // a panel's grid has to turn the same way as its chart: the strip runs along v, so the edge is its right side when the panel lies to the left
    const left = inward > 0 ? at : f, right = inward > 0 ? f : at;
    return { chart, grain: f(0.5)[0], nu: 3, nv: 44, layer: 1.1, small: true, full: { seg: 'edge', times: 0.98, w }, B: lin(left(0), right(0)), T: lin(left(1), right(1)), L: left, R: right, segs: { edge: [inward > 0 ? 'R' : 'L', 0, 1], sewn: [inward > 0 ? 'L' : 'R', 0, 1] }, ...spec };
  }

  // A tank swimsuit: wide straps, a scooped neck front and back, and a visible binding on every edge.
  // o.st: where the straps sit; o.legF, o.legB: how the leg openings curve; o.thong: the seat is cut away to a strip;
  // o.bind: { w, fab }; o.zip: 'black', a zip down the middle of the front; o.vee: the neck runs in to the zip in a V.
  function tanksuit(body, fit, o = {}) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), st = { at: 0.6, x: 0.6, w: 3, ...o.st }, ST = strapTop(body, shell, y.armpit - 3, st), yK = y.crotch - SWIM_U, yLeg = Math.min(y.waist - 1, y.hip + fit.leg), yU = y.armpit - 3, yA = ST.yA, pieces = [], trims = [], ops = [];
    const lcF = legCurve(body, shell, y.crotch, yLeg, o.legF || 1.8), t0 = lcF(yK), lcB0 = legCurve(body, shell, y.crotch, yLeg, o.legB || 0.95), wide = q => shell(H, q)[0];
    const legF = s => { const q = lerp(yK, yLeg, s); return [lcF(q), q]; };
    // the leg opening at the back. A thong leaves the side level, turns a round corner and runs down as a strip that narrows.
    const yT = yLeg - 1.5, xT = q => lerp(1.5, o.thong || 3, smooth(y.crotch + 3, yT, q)), turn = u => { const ph = PI / 2 * u, r = wide(yLeg), x0 = xT(yT - 7), c = Math.pow(Math.sin(ph), 0.8); return [lerp(x0, r, 1 - Math.pow(Math.cos(ph), 0.8)), lerp(yT - 7, yLeg, c)]; };
    const legB = o.thong ? stretches([[yT - 7 - yK, s => { const q = lerp(yK, yT - 7, s), a0 = t0, a1 = angOut(shell, q, xT(q), true); return [q < y.crotch + 3 ? lerp(a0, angOut(shell, y.crotch + 3, xT(y.crotch + 3), true), smooth(yK, y.crotch + 3, q)) : a1, q]; }], [12, s => { const [x, q] = turn(s); return [s >= 1 ? H : angOut(shell, q, x, true), q]; }]], 90).f : s => { const q = lerp(yK, yLeg, s); return [lcB0(q), q]; };
    // neck: level across the strap's end, then down the inside of the strap and round (or in to the middle as a V)
    const xIn = Math.max(2.5, body.sect(y.shoulder).a * st.x - st.w / 2), neckOf = (back, drop, e1, e2) => { const aI = angOut(shell, yA, xIn, back); return a => yA - drop * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, a / aI), e1)), 1 / e2); };
    const nF = o.vee ? neckOf(false, fit.neck, 1.25, 1.05) : neckOf(false, fit.neck, 2.4, 1.7), nB = neckOf(true, fit.back, o.squareBack ? 4.5 : 2.8, o.squareBack ? 2.2 : 1.8), aF = ST.tF, aB = ST.tB;
    const armF = s => { const q = lerp(yU, yA, s); return [H - ST.armF(q), q]; }, armB = s => { const q = lerp(yU, yA, s); return [H - ST.armB(q), q]; }, side = s => [H, lerp(yLeg, yU, s)], NV = 90;
    const outF = stretches([[yLeg - yK, legF], [yU - yLeg, side], [yA - yU, armF]], NV), outB = stretches([[o.thong ? yLeg - yK + 10 : yLeg - yK, legB], [yU - yLeg, side], [yA - yU, armB]], NV);
    const edges = O => ({ leg: ['out', 0, O.at[1]], side: ['out', O.at[1], O.at[2]], arm: ['out', O.at[2], 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] });
    const whole = (id, name, back, O, aT, n) => { const c = back ? PI : 0, R = s => [c + O.f(s)[0], O.f(s)[1]], L = s => [c - O.f(s)[0], O.f(s)[1]], sg = (e, s) => ({ ['leg' + s]: [e, 0, O.at[1]], ['side' + s]: [e, O.at[1], O.at[2]], ['arm' + s]: [e, O.at[2], 1] }); return { id, name, chart: tc, grain: c, nu: 44, nv: NV, B: lin([c - t0, yK], [c + t0, yK]), T: fnp(c - aT, c + aT, th => n(Math.abs(th - c))), L, R, segs: { ...sg('L', back ? 'L' : 'R'), ...sg('R', back ? 'R' : 'L'), crotch: ['B', 0, 1], neck: ['T', 0, 1] } }; };
    if (o.thong) {
      // The back of a thong is two halves. The neck edge is part of their inner edge: up the middle, then round the scoop to
      // the strap. (Drawn as one panel with the scoop along its top, the mesh between sagged out over the cut-away sides.)
      const qn = nB(0), aI = angOut(shell, yA, xIn, true), v0 = outB.at[1], v1 = outB.at[2], inn = v => v <= v0 ? [0, outB.f(v)[1]] : v <= v1 ? [0, lerp(yLeg, qn, (v - v0) / (v1 - v0))] : (s => { const a = aI * (1 - Math.pow(1 - s, 2.4)); return s >= 1 ? [aI, yA] : [a, nB(a)]; })((v - v1) / (1 - v1));
      for (const s of ['L', 'R']) pieces.push({ ...place(s, true, { chart: tc, nu: 24, nv: NV, inn, out: outB.f, B: lin([0, yK], [t0, yK]), T: lin([aI, yA], [aB, yA]), edges: { ...edges(outB), neck: ['in', v1, 1], cb: ['in', 0, v1], top: ['T', 0, 1] } }), id: 'back' + s, name: `Back, ${s === 'L' ? 'left' : 'right'}` });
    } else pieces.push(whole('back', 'Back', true, outB, aB, nB));
    const yZ0 = y.crotch + 3, yTop = nF(0), down = o.zip ? clamp(fit.down || 0, 0, yTop - yZ0 - 6) : 0, yS = yTop - down, gapAt = q => q <= yS || !down ? 0 : 0.42 * (q - yS), aG = down ? angOut(shell, yTop, gapAt(yTop), false) : 0;
    if (o.zip) {
      // where the zip is open the two edges fall apart, from the slider up
      const inn = stretches([[yZ0 - yK, s => [0, lerp(yK, yZ0, s)]], [yS - yZ0, s => [0, lerp(yZ0, yS, s)]], [Math.max(0.5, down), s => { const q = lerp(yS, yTop, s); return [down ? angOut(shell, q, gapAt(q), false) * (q > yS ? 1 : 0) : 0, q]; }]], NV);
      const nG = a => lerp(yTop, nF(a), smooth(aG, aG + 0.12, a));
      for (const s of ['L', 'R']) pieces.push({ ...place(s, false, { chart: tc, nu: 26, nv: NV, inn: inn.f, out: outF.f, B: lin([0, yK], [t0, yK]), T: fnp(aG, aF, nG), edges: { ...edges(outF), cf: ['in', 0, inn.at[1]], zip: ['in', inn.at[1], 1] } }), id: 'front' + s, name: `Front, ${s === 'L' ? 'left' : 'right'}` });
      const P = (a, q, d) => { const p = shell(a, q), n = outOf(p); return [p[0] + n[0] * d, p[1], p[2] + n[2] * d]; }, half = sgn => { const l = []; for (let i = 1; i <= 8; i++) { const q = lerp(yS, yTop - 0.1, i / 8); l.push(P(sgn * Math.max(0, angOut(shell, q, Math.max(0.01, gapAt(q)), false)), q, 0.42)); } return l; };
      const path = []; for (let i = 0; i <= 20; i++) path.push(P(0, lerp(yZ0, yS, i / 20), 0.45));
      pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', black: true, ribbon: true, width: 0.95, nv: 60, path: down ? [...path, ...half(1)] : path, out: c => [c[0] * 0.05, 0, 1] });
      if (down) pieces.push({ id: 'zipR', name: 'Zip tape, right', ribbon: true, width: 0.7, nv: 16, small: true, fab: { cloth: 'tricot', print: 'solid', colour: '#141416' }, path: [path[path.length - 1], ...half(-1)], out: c => [c[0] * 0.05, 0, 1] });
      const Z = P(0, yS - 0.5, 0.75); trims.push({ ...button('pull', 'frontL', [Z[0], Z[1], Z[2] - 0.2], [0, 0.05, 1], 0.5, 'pull'), colour: '#1c1c1f' });
    } else pieces.push(whole('front', 'Front', false, outF, aF, nF));
    const yG = y.crotch + 4.5, gs = fnq(q => lcF(q) * 0.9, yK, yG); pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.9, yK], [t0 * 0.9, yK]), T: lin([-lcF(yG) * 0.9, yG], [lcF(yG) * 0.9, yG]), L: mir(gs), R: gs });
    const xs = body.sect(y.shoulder).a * st.x, F = o.zip ? s => 'front' + s : () => 'front', K = (seg, s) => o.thong ? `back${s}.${seg}` : `back.${seg}${s}`, straps = [];
    for (const [sgn, s] of [[1, 'L'], [-1, 'R']]) { const sp = wideStrap(body, shell, ST, sgn, 'strap' + s, `Shoulder strap, ${s === 'L' ? 'left' : 'right'}`, st.w, xs, yA - 0.5, 0, yA - 0.5); pieces.push(sp); straps.push(sp); }
    // bindings: round the legs, the armholes and the neck, and on along both edges of the straps
    const B = o.bind, joins = [], bound = [], LR = ['L', 'R'], piece = (id, name, f, inward, to) => { pieces.push(bindAlong(tc, f, inward, { id, name, fab: B.fab, nv: /^bindLB/.test(id) && o.thong ? 130 : 44 }, B.w)); bound.push(id); joins.push(J(id + '.edge', to, 0.8)); };
    for (const s of LR) { const sg = s === 'L' ? 1 : -1, f = (g, back) => u => { const c = g(u); return [back ? PI - sg * c[0] : sg * c[0], c[1]]; }, side = s === 'L' ? 'left' : 'right', bk = s;
      piece('bindLF' + s, `Binding, front leg ${side}`, f(legF, false), sg, `${F(s)}.leg${o.zip ? '' : s}`); piece('bindLB' + s, `Binding, back leg ${side}`, f(legB, true), -sg, K('leg', bk));
      piece('bindAF' + s, `Binding, front armhole ${side}`, f(armF, false), sg, `${F(s)}.arm${o.zip ? '' : s}`); piece('bindAB' + s, `Binding, back armhole ${side}`, f(armB, true), -sg, K('arm', bk)); }
    const alongT = (a0, a1, n, c) => u => { const a = lerp(a0, a1, u); return [c + a, n(Math.abs(a))]; };
    if (o.zip) for (const s of LR) { const T = pieces.find(p => p.id === 'front' + s).T; piece('bindNF' + s, `Binding, front neck ${s === 'L' ? 'left' : 'right'}`, s === 'L' ? T : T, -1, `front${s}.neck`); } else piece('bindNF', 'Binding, front neck', alongT(-aF, aF, nF, 0), -1, 'front.neck');
    if (o.thong) for (const s of LR) { const p = pieces.find(q => q.id === 'back' + s), e = s === 'L' ? 'R' : 'L', v1 = p.segs.neck[1]; piece('bindNB' + s, `Binding, back neck ${s === 'L' ? 'left' : 'right'}`, u => p[e](lerp(v1, 1, u)), s === 'L' ? 1 : -1, `back${s}.neck`); } else piece('bindNB', 'Binding, back neck', alongT(-aB, aB, nB, PI), -1, 'back.neck');
    for (const id of bound) if (/^bindN/.test(id)) Object.assign(pieces.find(p => p.id === id), { nv: 90 });
    straps.forEach((sp, i) => { for (const e of [1, -1]) { const id = `bindS${LR[i]}${e > 0 ? 1 : 2}`; pieces.push(ribbonEdge(sp, e, id, `Binding, strap ${i ? 'right' : 'left'} ${e > 0 ? 1 : 2}`, B.w * 0.8, B.fab)); bound.push(id); } });
    const fr = o.zip ? ['frontL', 'frontR'] : ['front'], crotchF = fr.map(p => p + '.crotch').join('+'), sideJ = LR.map(s => J(`${F(s)}.side${o.zip ? '' : s}`, K('side', s), 0.2));
    if (o.thong) ops.push({ name: 'Centre back seam', machine: 'overlock4', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb')], stitch: [], bring: ['backL', 'backR'], note: 'The back is two halves, joined down the middle to the crotch. Cut away this far, it is little more than a strip there, and the seam lets that strip follow the body.' });
    if (o.zip) ops.push({ name: 'Centre front seam below the zip', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.cf', 'frontR.cf')], bring: fr, note: 'The two front halves are joined only at the very bottom. From there up to the neck the zip joins them.' },
      { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip', 'pull', ...(down ? ['zipR'] : [])], stitch: LR.flatMap(s => [{ e: `front${s}.zip`, in: 0.55 }]), note: `The zip runs from the neck nearly to the crotch. Each edge is faced with a strip of the cloth, the zip's tape is laid behind it, and a row of lockstitch close to the teeth goes through all of it. The facing keeps the stretch cloth from rippling along a zip that does not stretch.${down ? ' It is drawn partly open, with the slider a little way down.' : ''}` },
      { name: 'Topstitch the zip facing', machine: 'lock', seam: 'topstitch', stitch: LR.map(s => ({ e: `front${s}.zip`, in: 1.5 })), note: 'A second row, a finger\'s width out, holds the outer edge of the facing.' });
    ops.push({ name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b', 'gusset.t'], bring: [...fr, 'gusset'], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J(crotchF, o.thong ? 'backL.crotch+backR.crotch' : 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: sideJ, note: 'From the leg opening up to the armhole.' },
      { name: 'Attach the shoulder straps', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR'], caught: o.thong ? ['backL.top', 'backR.top'] : [], stitch: ['strapL', 'strapR'].flatMap(t => [{ p: t, uv: [[0.1, 0.015], [0.9, 0.015]] }, { p: t, uv: [[0.1, 0.985], [0.9, 0.985]] }]), note: 'Each strap carries the front and the back on over the shoulder. Clear elastic is caught in, so the straps do not grow in the water.' },
      { name: 'Bind every edge', machine: 'cover', seam: 'hem', bring: bound, joins, thread: B.thread, stitch: bound.map(b => /^bindS/.test(b) ? { e: b + '.l', in: 0.1 } : { e: b + '.sewn', in: 0.14 }), note: o.bindNote || 'A strip of contrasting cloth is folded over each raw edge by a folder on the machine and coverstitched down. It is cut a little shorter than the edge and stretched as it goes on, so the finished edge holds to the body.' });
    return { pieces, trims, ops };
  }

  // Lace-up swimsuit: the front is open in a deep, narrow V with a cord laced across it. Thin straps cross over the back
  // and run through a loop at each inner corner of the back, where they are tied to each other in a bow; below the bow
  // the back is open.
  function crosslace(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), st = { at: 0.82, x: 0.55, w: 1.3 }, ST = strapTop(body, shell, y.armpit - 3, st), yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3.5, yA = ST.yA, lcF = legCurve(body, shell, y.crotch, yLeg, 1.6), lcB = legCurve(body, shell, y.crotch, yLeg, 1.05), t0 = lcF(yK), wide = q => shell(H, q)[0], pieces = [], trims = [], NV = 130;
    const pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    const yV = Math.min(y.waist + fit.deep, y.bust - 3), yL = lerp(y.bust, yA, 0.5), xL = 0.045 * body.M.chest, xTop = body.sect(y.shoulder).a * st.x - st.w / 2, gap = q => q <= yV ? 0 : q <= yL ? xL * Math.pow((q - yV) / (yL - yV), 0.85) : lerp(xL, xTop, (q - yL) / (yA - yL)), aGap = q => gap(q) < 0.02 ? 0 : angOut(shell, q, gap(q), false);
    // the armhole: a straight line from the underarm up to the point, hollowed a little, as seen from in front
    const xs = body.sect(y.shoulder).a * st.x + st.w / 2, armF = s => { const q = lerp(yU, yA, s); return [s <= 0 ? H : angOut(shell, q, lerp(wide(yU), xs, Math.pow(s, 0.8)), false), q]; };
    const innF = stretches([[yV - yK, s => [0, lerp(yK, yV, s)]], [yL - yV, s => { const q = lerp(yV, yL, s); return [aGap(q), q]; }], [yA - yL, s => { const q = lerp(yL, yA, s); return [aGap(q), q]; }]], NV), outF = stretches([[yLeg - yK, s => { const q = lerp(yK, yLeg, s); return [lcF(q), q]; }], [yU - yLeg, s => [H, lerp(yLeg, yU, s)]], [yA - yU, armF]], NV);
    pair('front', 'Front', false, { nu: 26, nv: NV, inn: innF.f, out: outF.f, B: lin([0, yK], [t0, yK]), T: lin(innF.f(1), outF.f(1)), edges: { cf: ['in', 0, innF.at[1]], slit: ['in', innF.at[1], innF.at[2]], neck: ['in', innF.at[2], 1], leg: ['out', 0, outF.at[1]], side: ['out', outF.at[1], outF.at[2]], arm: ['out', outF.at[2], 1], crotch: ['B', 0, 1], top: ['T', 0, 1] } });
    // the back, in two halves: up the middle to the opening, out and round its lower edge, and in again along the slanting
    // lower edge of the wing to the loop. The wing's upper edge runs from the loop out to the underarm.
    const yO = Math.min(y.waist + fit.low, y.under - 3), yC = y.under + 0.3, xC = 0.1 * body.M.chest, yP = y.bust - 1.6, xP = 0.04 * body.M.chest, yQ = y.bust + 0.2, xQ = xP + 1.6;
    /* each stretch gets the share of the edge that the outer edge has at the same height; with rows that climb outwards more steeply than the opening's edge, the panel lapped over it */
    const oV = q => (q - yK) / (yU - yK + wide(yU) - xQ), innB = stretches([[oV(yO), s => [0, lerp(yK, yO, s)]], [oV(yC) - oV(yO) + 0.03, s => { const x = xC * s, q = lerp(yO, yC, s * s); return [x < 0.05 ? 0 : angOut(shell, q, x, true), q]; }], [1 - oV(yC) - 0.03, s => { const x = lerp(xC, xP, s), q = lerp(yC, yP, s); return [angOut(shell, q, x, true), q]; }]], NV);
    const armB = s => { const x = lerp(wide(yU), xQ, s), q = lerp(yU, yQ, 1 - Math.pow(1 - s, 1.8)); return [s <= 0 ? H : angOut(shell, q, x, true), q]; }, outB = stretches([[yLeg - yK, s => { const q = lerp(yK, yLeg, s); return [lcB(q), q]; }], [yU - yLeg, s => [H, lerp(yLeg, yU, s)]], [wide(yU) - xQ, armB]], NV);
    pair('back', 'Back', true, { nu: 26, nv: NV, inn: innB.f, out: outB.f, B: lin([0, yK], [t0, yK]), T: lin(innB.f(1), outB.f(1)), edges: { cb: ['in', 0, innB.at[1]], open: ['in', innB.at[1], 1], leg: ['out', 0, outB.at[1]], side: ['out', outB.at[1], outB.at[2]], arm: ['out', outB.at[2], 1], crotch: ['B', 0, 1], loop: ['T', 0, 1] } });
    const yG = y.crotch + 4.5, gs = fnq(q => lcF(q) * 0.9, yK, yG); pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.9, yK], [t0 * 0.9, yK]), T: lin([-lcF(yG) * 0.9, yG], [lcF(yG) * 0.9, yG]), L: mir(gs), R: gs });
    const P = (a, q, d = 0.6) => { const p = shell(a, q), n = outOf(p); return [p[0] + n[0] * d, p[1], p[2] + n[2] * d]; }, onF = (x, q, d) => P(Math.sign(x) * angOut(shell, q, Math.abs(x), false), q, d), onB = (x, q, d) => P(PI - Math.sign(x) * angOut(shell, q, Math.abs(x), true), q, d);
    const cord = { cloth: 'tricot', print: 'solid' }, METAL = { cloth: 'foil', print: 'solid', colour: '#6d655c' }, ids = [], tacks = [], N = 5;
    const rib = (id, name, width, path, o = {}) => { pieces.push({ id, name, ribbon: true, width, nv: o.nv || 60, small: true, path, ...o }); ids.push(id); };
    // two cords, laced like a shoe: each goes from side to side on its way up, the one over where the other goes under
    for (const sg of [1, -1]) { const s = sg > 0 ? 'L' : 'R', sn = sg > 0 ? 'left' : 'right', pts = [];
      for (let i = 0; i <= N; i++) { const q = lerp(yV + 1.2, yL - 0.4, i / N), sd = (i & 1 ? -1 : 1) * sg, x = gap(q) + 0.55; pts.push([sd * x, q]); }
      const path = [[0, pts[0][1] - 0.9, P(0, pts[0][1] - 0.9, 0.7)[2]]]; pts.forEach((c, i) => { const p = onF(c[0], c[1], 0.55); path.push(p); if (i < N) { const n = pts[i + 1], z = (p[2] + onF(n[0], n[1], 0.55)[2]) / 2 + ((i & 1) === (sg > 0 ? 0 : 1) ? 0.5 : 0); path.push([(c[0] + n[0]) / 2, (c[1] + n[1]) / 2, z]); } });
      rib('lace' + s, `Lacing cord, ${sn}`, 0.5, path, { fab: cord, nv: 90, out: () => [0, 0, 1] });
      // its end comes out of the top eyelet and hangs, with a metal tip
      const e = pts[N], sx = Math.sign(e[0]), hang = []; for (let i = 0; i <= 14; i++) { const t = i / 14, q = yL + 0.3 - t * 17.5; hang.push(onF(sx * (xL + 0.9 + 1.4 * Math.sin(t * 2.6) * 0.8), q, 0.8)); }
      rib('end' + s, `Cord end, ${sn}`, 0.5, [onF(e[0], e[1], 0.6), ...hang], { fab: cord, nv: 40, out: c => [c[0] * 0.2, 0, 1] });
      const H0 = hang[14], H1 = hang[13], d = norm(sub(H0, H1)); rib('tip' + s, `Cord tip, ${sn}`, 0.72, [[H0[0] - d[0] * 0.2, H0[1] - d[1] * 0.2, H0[2] + 0.12], [H0[0] + d[0] * 1.5, H0[1] + d[1] * 1.5, H0[2] + 0.12]], { fab: METAL, nv: 4, out: () => [0, 0, 1] });
    }
    // straps: from the point, over the shoulder, across the back to the loop on the other side
    for (const [sgn, s] of [[1, 'L'], [-1, 'R']]) { const a = angOut(shell, yQ, xQ - 0.6, true), sp = strapOver(body, shell, ST, sgn, 'strap' + s, `Cross-back strap, ${s === 'L' ? 'left' : 'right'}`, 0.8, -a, yQ - 0.3, sgn > 0 ? 0.35 : 0); pieces.push({ ...sp, fab: cord, nv: 90 }); ids.push('strap' + s); tacks.push(['strap' + s, 0.5, 0.02]);
      const Q = sp.path.reduce((m, p) => Math.abs(p[1] - yA - 0.6) < Math.abs(m[1] - yA - 0.6) && p[2] > 0 ? p : m, sp.path[0]), nQ = norm([0, 0.35, 1]); trims.push({ ...button('slide' + s, 'front' + s, [Q[0] + nQ[0] * 0.1, Q[1], Q[2] + nQ[2] * 0.1], nQ, 0.75, 'ring'), colour: '#8a837a' }); ids.push('slide' + s); }
    // the two ends, through the loops, tied in a bow in the middle of the back
    const yB = (yP + yQ) / 2, zB = P(PI, yB, 0.9)[2], b = (x, dy, dz = 0) => [x, yB + dy, zB - dz];
    rib('tieL', 'Strap end, left', 0.7, [onB(xQ, yQ, 0.7), onB(xP, yB, 0.75), b(1.4, 0, 0.1), b(0, 0.1, 0.2)], { fab: cord, out: () => [0, 0, -1] }); rib('tieR', 'Strap end, right', 0.7, [onB(-xQ, yQ, 0.7), onB(-xP, yB, 0.75), b(-1.4, 0, 0.1), b(0, 0.1, 0.25)], { fab: cord, out: () => [0, 0, -1] });
    const curl = [b(2.6, -11, -0.6), b(2, -8.5, -0.3), b(1.3, -4.5, 0), b(0.2, 0, 0.3), b(2.4, 1.1, 0.5), b(4.6, 1, 0.5), b(5.1, 0, 0.5), b(4, -0.9, 0.5), b(1.6, -0.4, 0.5), b(0, 0, 0.6), b(-1.8, 0.9, 0.5), b(-4, 1.2, 0.5), b(-5, 0.3, 0.5), b(-4.2, -0.7, 0.5), b(-1.8, -0.3, 0.5), b(-0.2, 0, 0.4), b(-0.4, -4, 0), b(-1.1, -7.5, -0.3), b(-0.4, -10, -0.5)];
    let cv = curl; for (let k = 0; k < 2; k++) cv = cv.flatMap((p, i) => i === cv.length - 1 ? [p] : i === 0 ? [p, SF.vec.lerp3(p, cv[1], 0.75)] : [SF.vec.lerp3(p, cv[i + 1], 0.25), SF.vec.lerp3(p, cv[i + 1], 0.75)]);
    rib('bow', 'Bow', 0.7, cv, { fab: cord, nv: 120, out: () => [0, 0, -1] });
    const LR = f => ['L', 'R'].flatMap(f), hem = [...LR(s => [`front${s}.leg`, `front${s}.slit`, `front${s}.neck`, `front${s}.arm`, `back${s}.leg`, `back${s}.arm`, `back${s}.open`])];
    const ops = [
      { name: 'Centre front and centre back seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.cf', 'frontR.cf'), J('backL.cb', 'backR.cb')], stitch: [], bring: ['frontL', 'frontR', 'backL', 'backR'], note: 'Front and back are each two halves. In front they are joined from the crotch up to the bottom of the lacing, at the back up to the opening.' },
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b', 'gusset.t'], bring: ['gusset'], note: 'A small lining panel inside the crotch. White swimwear is usually lined all over, because it turns see-through when wet; only the gusset is drawn.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.crotch+frontR.crotch', 'backL.crotch+backR.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`front${s}.side`, `back${s}.side`, 0.2)]), note: 'From the leg opening up to the armhole.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: hem.map(e => ({ e, in: 0.6 })), note: 'Every edge has narrow elastic inside and is folded under and stitched. Along the lacing the edge is faced, and small eyelets are worked through the facing.' },
      { name: 'Make the loops and the strap points', machine: 'bartack', seam: 'bartack', caught: LR(s => [`front${s}.top`, `back${s}.loop`]), tacks: LR(s => [[`back${s}`, s === 'L' ? 0.5 : 0.5, 0.985]]), note: 'The inner corner of each back half is folded over into a loop, and each front point round a metal slide. A bartack holds the fold.' },
      { name: 'Attach the straps', machine: 'bartack', seam: 'bartack', bring: ids.filter(i => /strap|slide|tie|bow/.test(i)), tacks, note: 'Each strap is a thin tube. It is tacked to its front point, goes over the shoulder, crosses the other strap on the back, runs through the loop on the far side, and the two ends are tied in a bow. Untying the bow loosens the straps and the back together.' },
      { name: 'Thread the lacing', machine: 'bartack', seam: 'bartack', bring: ids.filter(i => /lace|end|tip/.test(i)), tacks: [['laceL', 0.5, 0.03]], note: 'One cord, caught at its middle at the bottom of the V, is laced up through the eyelets in crosses. Its two ends come out at the top and hang, each with a metal tip crimped on so that it does not fray.' },
    ];
    return { pieces, trims, ops };
  }

  // Swimsuit in white with sheer insets: soft cups with a strip of open mesh along the neck and another along the
  // armhole, a band under the bust, a strip of mesh below it and mesh at both sides. The back is bare down to the waist
  // but for a narrow band, two straps and a bar between them.
  function meshinset(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), NET = { cloth: 'net', print: 'fishnet3' }, st = { at: 0.84, x: 0.52, w: 4.6 }, ST = strapTop(body, shell, y.armpit - 3, st), wide = q => shell(H, q)[0], yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3.5, yA = ST.yA, yUb = y.under + 1.2, yB0 = yUb - fit.band, yM0 = yB0 - fit.mesh, pieces = [];
    const lcF = legCurve(body, shell, y.crotch, yLeg, 1.6), lcB = legCurve(body, shell, y.crotch, yLeg, 1), t0 = lcF(yK);
    // gathers under the bust: the cup's lower edge is eased into the band
    const bt = body.bustTh, gath = f => (th, q) => { const P = f(th, q), k = 0.2 * smooth(yUb + 5.5, yUb + 0.5, q) * Math.exp(-Math.pow((Math.abs(th) - bt) / 0.5, 2)); if (k < 1e-3 || Math.cos(th) < 0) return P; const n = outOf(P), r = k * Math.sin(th * 52); return [P[0] + n[0] * r, P[1], P[2] + n[2] * r]; }, cc = { ...tc, f: gath(tc.f), f0: tc.f0 };
    const pair = (id, name, back, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, back, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    // lines of the bodice, as distances from the middle seen from in front: the V, and the armhole
    const xs = body.sect(y.shoulder).a * st.x, up = q => frac(q, yUb, yA), xV = q => lerp(0.25, xs - st.w / 2, Math.pow(up(q), 0.9)), xE = q => q <= yU ? 1e3 : lerp(wide(yU), xs + st.w / 2, Math.pow(frac(q, yU, yA), 0.62));
    const bn = 0.8, mw = q => lerp(fit.strip, 1.1, Math.pow(up(q), 0.8)), yS = yU + 1.2, grow = q => smooth(yS - 0.2, yS + 5, q), ab = q => lerp(0.25, 1.7, grow(q)), am = q => lerp(0.1, 0.95, grow(q));
    const A = x => q => angOut(shell, q, Math.max(0.05, x(q)), false), V0 = A(xV), V1 = A(q => xV(q) + bn), V2 = A(q => xV(q) + bn + mw(q)), E0 = A(xE), E1 = A(q => xE(q) - ab(q)), E2 = A(q => Math.max(xE(q) - ab(q) - am(q), xV(q) + bn + mw(q) + 0.3));
    const strip = (id, name, f0, f1, q0, q1, o = {}) => pair(id, name, false, { nu: 5, nv: 46, inn: fnq(f0, q0, q1), out: fnq(f1, q0, q1), B: lin([f0(q0), q0], [f1(q0), q0]), T: lin([f0(q1), q1], [f1(q1), q1]), ...o, edges: { in: ['in', 0, 1], out: ['out', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    strip('vbind', 'Neck band', V0, V1, yUb, yA, { layer: 0.3 }); strip('vmesh', 'Mesh strip, neck', V1, V2, yUb, yA, { fab: NET }); strip('amesh', 'Mesh strip, armhole', E2, E1, yS, yA, { fab: NET, nu: 4 }); strip('aband', 'Armhole band', E1, E0, yS, yA, { layer: 0.3 });
    const cup = stretches([[yU - yUb, s => [H, lerp(yUb, yU, s)]], [yS - yU, s => { const q = lerp(yU, yS, s); return [lerp(H, E2(yS), Math.pow(s, 0.5)), q]; }], [yA - yS, s => { const q = lerp(yS, yA, s); return [E2(q), q]; }]], 60);
    pair('cup', 'Cup', false, { chart: cc, nu: 44, nv: 60, inn: fnq(V2, yUb, yA), out: cup.f, B: lin([V2(yUb), yUb], [H, yUb]), T: lin([V2(yA), yA], [E2(yA), yA]), edges: { in: ['in', 0, 1], side: ['out', 0, cup.at[1]], under: ['out', cup.at[1], cup.at[2]], arm: ['out', cup.at[2], 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    const across = (id, name, q0, q1, o) => pieces.push({ id, name, chart: tc, grain: 0, nu: 40, nv: 8, B: lin([-H, q0], [H, q0]), T: lin([-H, q1], [H, q1]), L: lin([-H, q0], [-H, q1]), R: lin([H, q0], [H, q1]), segs: { sideR: ['L', 0, 1], sideL: ['R', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] }, ...o });
    across('ubBand', 'Under-bust band', yB0, yUb, {}); across('wmesh', 'Mesh strip, waist', yM0, yB0, { fab: NET });
    // below: a white middle, wider at the hip than at the waist, between two mesh sides
    const fL = 0.72, fW = 0.7; let qL = y.crotch; { let lo = y.crotch, hi = yLeg; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (shell(lcF(m), m)[0] < fL * wide(m)) lo = m; else hi = m; } qL = (lo + hi) / 2; }
    const seam = q => angOut(shell, q, lerp(shell(lcF(qL), qL)[0], fW * wide(yM0), frac(q, qL, yM0)), false), mid = stretches([[qL - yK, s => { const q = lerp(yK, qL, s); return [lcF(q), q]; }], [yM0 - qL, s => { const q = lerp(qL, yM0, s); return [q <= qL ? lcF(qL) : seam(q), q]; }]], 50), m1 = mid.f(1)[0];
    pieces.push({ id: 'front', name: 'Front', chart: tc, grain: 0, nu: 26, nv: 50, B: lin([-t0, yK], [t0, yK]), T: lin([-m1, yM0], [m1, yM0]), L: mir(mid.f), R: mid.f, segs: { legR: ['L', 0, mid.at[1]], prinR: ['L', mid.at[1], 1], legL: ['R', 0, mid.at[1]], prinL: ['R', mid.at[1], 1], crotch: ['B', 0, 1], top: ['T', 0, 1] } });
    pair('sideF', 'Mesh side', false, { fab: NET, nu: 14, nv: 34, inn: s => { const q = lerp(qL, yM0, s); return [q <= qL ? lcF(qL) : seam(q), q]; }, out: fnq(() => H, yLeg, yM0), B: s => { const q = lerp(qL, yLeg, s); return [lcF(q), q]; }, T: lin([m1, yM0], [H, yM0]), edges: { prin: ['in', 0, 1], side: ['out', 0, 1], leg: ['B', 0, 1], top: ['T', 0, 1] } });
    // the back: a bottom up to the waist, hollowed at its top edge, and a narrow band level with the under-bust band
    const yBt = yB0, dip = 5, lB = s => { const q = lerp(yK, yLeg, s); return [lcB(q), q]; }, oB = stretches([[yLeg - yK, lB], [yBt - yLeg, s => [H, lerp(yLeg, yBt, s)]]], 50);
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 34, nv: 50, B: lin([PI - t0, yK], [PI + t0, yK]), T: fnp(H, 3 * H, th => yBt - dip * Math.pow(Math.abs(Math.cos(th)), 1.4)), L: s => [PI - oB.f(s)[0], oB.f(s)[1]], R: s => [PI + oB.f(s)[0], oB.f(s)[1]], segs: { legL: ['L', 0, oB.at[1]], sideL: ['L', oB.at[1], 1], legR: ['R', 0, oB.at[1]], sideR: ['R', oB.at[1], 1], crotch: ['B', 0, 1], top: ['T', 0, 1] } });
    const bb0 = yUb - 1.6, bb1 = yUb + 1.6, bShell = { f: tc.f, f0: tc.f0, orient: 1, yq: true };
    pieces.push({ id: 'backBand', name: 'Back band', chart: bShell, grain: PI, nu: 40, nv: 4, layer: 0.6, rot: true, B: lin([H - 0.03, bb0], [3 * H + 0.03, bb0]), T: lin([H - 0.03, bb1], [3 * H + 0.03, bb1]), L: lin([H - 0.03, bb0], [H - 0.03, bb1]), R: lin([3 * H + 0.03, bb0], [3 * H + 0.03, bb1]), segs: { low: ['B', 0, 1], top: ['T', 0, 1], endL: ['L', 0, 1], endR: ['R', 0, 1] } });
    // where the band closes it is ruched into a short sleeve of cloth over the clasp
    { const P = shell(PI, yUb), z = P[2] - 0.75, ru = []; for (let i = 0; i <= 4; i++) ru.push(i); ru.forEach(i => { const x = -1.3 + i * 0.65; pieces.push({ id: 'ruche' + i, name: `Ruching ${i + 1}`, ribbon: true, width: 0.62, nv: 10, small: true, path: [[x, bb0 - 0.2, z + 0.3], [x, bb0 + 0.4, z - 0.15], [x, yUb, z - 0.3], [x, bb1 - 0.4, z - 0.15], [x, bb1 + 0.2, z + 0.3]], out: () => [x * 0.3, 0, -1] }); }); }
    const sw = 2.8, xEnd = 0.72 * wide(yUb), straps = []; for (const [sgn, s] of [[1, 'L'], [-1, 'R']]) { const sp = wideStrap(body, shell, ST, sgn, 'strap' + s, `Shoulder strap, ${s === 'L' ? 'left' : 'right'}`, 4.7, xEnd, bb1 - 0.8, 0.2, yA - 0.6); pieces.push({ ...sp, widthAt: t => lerp(4.7, sw, smooth(0.12, 0.45, t)) }); straps.push('strap' + s); }
    // the bar between the straps, across the top of the back
    { const L = pieces.find(p => p.id === 'strapL'), at = q => { const pts = L.path.filter(p => p[2] < 0); let b = pts[0]; for (const p of pts) if (Math.abs(p[1] - q) < Math.abs(b[1] - q)) b = p; return Math.abs(b[0]); }, q1 = y.shoulder - 0.6, q0 = q1 - 3, e = q => angOut(shell, q, at(q) - 0.3, true), ed = fnq(e, q0, q1);
      pieces.push({ id: 'bar', name: 'Bar between the straps', chart: tc, grain: PI, nu: 20, nv: 5, layer: 0.2, rot: true, B: lin([PI - e(q0), q0], [PI + e(q0), q0]), T: lin([PI - e(q1), q1], [PI + e(q1), q1]), L: s => [PI - ed(s)[0], ed(s)[1]], R: s => [PI + ed(s)[0], ed(s)[1]], segs: { low: ['B', 0, 1], top: ['T', 0, 1], endL: ['L', 0, 1], endR: ['R', 0, 1] } }); }
    const yG = y.crotch + 4.5, gs = fnq(q => lcF(q) * 0.9, yK, yG); pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.9, yK], [t0 * 0.9, yK]), T: lin([-lcF(yG) * 0.9, yG], [lcF(yG) * 0.9, yG]), L: mir(gs), R: gs });
    // binding round the legs, across the top of the back, and along the armhole under the arm
    const joins = [], bound = [], bind = (id, name, f, inward, to, o = {}) => { pieces.push(bindAlong(tc, f, inward, { id, name, ...o }, 0.8)); bound.push(id); if (to) joins.push(J(id + '.edge', to, 0.8)); };
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1, sn = s === 'L' ? 'left' : 'right';
      bind('bindF' + s, `Leg binding, front ${sn}`, u => { const q = lerp(yK, yLeg, u); return [sg * lcF(q), q]; }, sg, `front.leg${s}+sideF${s}.leg`); bind('bindB' + s, `Leg binding, back ${sn}`, u => { const c = lB(u); return [PI - sg * c[0], c[1]]; }, -sg, 'back.leg' + s); }
    bind('bindT', 'Binding, top of the back', u => { const th = lerp(H, 3 * H, u); return [th, yBt - dip * Math.pow(Math.abs(Math.cos(th)), 1.4)]; }, -1, 'back.top');
    const LR = f => ['L', 'R'].flatMap(f), top = s => ['vbind', 'vmesh', 'cup', 'amesh', 'aband'].map(p => `${p}${s}.top`);
    const ops = [
      { name: 'Join the neck strips to the cups', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`vbind${s}.out`, `vmesh${s}.in`, 0.3), J(`vmesh${s}.out`, `cup${s}.in`, 0.3)]), note: 'Each cup is built up in strips along the neck: a band of the white cloth, a strip of open mesh, then the cup itself. Mesh frays into its own holes, so every seam takes in a full row of cells.' },
      { name: 'Join the armhole strips to the cups', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`amesh${s}.in`, `cup${s}.arm`, 0.3), J(`aband${s}.in`, `amesh${s}.out`, 0.3)]), note: 'The same along the armhole: a narrow strip of mesh and a band outside it, starting at the underarm and widening towards the shoulder.' },
      { name: 'Join the band and the mesh strip', machine: 'overlock4', seam: 'superimposed', joins: [J('wmesh.top', 'ubBand.low')], bring: ['ubBand', 'wmesh'], note: 'A plain band under the bust, with wide elastic inside, carries the cups. Below it a strip of mesh goes right across.' },
      { name: 'Gather the cups on to the band', machine: 'overlock4', seam: 'superimposed', gather: true, joins: [J('vbindL.low+vmeshL.low+cupL.low+cupR.low+vmeshR.low+vbindR.low', 'ubBand.top', 0.6)], note: 'The lower edge of each cup is gathered a little below the fullest part of the bust. That takes the place of a dart.' },
      { name: 'Set the mesh sides to the front', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`sideF${s}.prin`, `front.prin${s}`, 0.3)]), note: 'The middle of the front is white and narrows from the hip to the waist; the mesh fills the sides.' },
      { name: 'Join the lower front to the mesh strip', machine: 'overlock4', seam: 'superimposed', joins: [J('sideFL.top+front.top+sideFR.top', 'wmesh.low', 0.4)], note: 'A level seam at the waist.' },
      { name: 'Topstitch the mesh seams', machine: 'cover', seam: 'topstitch', stitch: [{ e: 'front.prinL', in: 0.3 }, { e: 'front.prinR', in: 0.3 }, { e: 'front.top', in: 0.3 }, { e: 'ubBand.low', in: 0.3 }, { e: 'ubBand.top', in: 0.3 }, ...LR(s => [{ e: `cup${s}.in`, in: 0.25 }, { e: `cup${s}.arm`, in: 0.25 }])], note: 'The allowances are turned on to the white cloth, so they do not show through the mesh, and stitched down flat.' },
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, caught: ['gusset.l', 'gusset.r', 'gusset.b', 'gusset.t'], bring: ['gusset'], note: 'A small lining panel inside the crotch. Only the gusset is drawn; a white suit is usually lined throughout.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', joins: [J('front.crotch', 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`sideF${s}.side+wmesh.side${s}`, `back.side${s}`, 0.4)]), note: 'The back reaches only to the top of the waist mesh. Above that the side of the front is a finished edge, with elastic in it.' },
      { name: 'Attach the back band', machine: 'bartack', seam: 'bartack', bring: ['backBand', 'ruche0', 'ruche1', 'ruche2', 'ruche3', 'ruche4'], caught: ['backBand.endL', 'backBand.endR'], stitch: [{ e: 'backBand.low', in: 0.3 }, { e: 'backBand.top', in: 0.3 }], tacks: [['backBand', 0.02, 0.5], ['backBand', 0.98, 0.5]], note: 'A narrow double band carries on round the back from the band in front. It closes in the middle with a flat clasp, hidden under a short ruched sleeve of the cloth.' },
      { name: 'Attach the straps and the bar', machine: 'lock', seam: 'topstitch', bring: [...straps, 'bar'], caught: [...LR(top), 'bar.endL', 'bar.endR'], stitch: [...straps.flatMap(t => [{ p: t, uv: [[0.1, 0.02], [0.9, 0.02]] }, { p: t, uv: [[0.1, 0.97], [0.9, 0.97]] }]), { e: 'bar.low', in: 0.3 }, { e: 'bar.top', in: 0.3 }], note: 'Each strap takes in the whole top of its cup, strips and all, and runs over the shoulder and out to the back band. A bar across the top of the back joins the two, so they cannot slide off the shoulders.' },
      { name: 'Finish the neck and the armholes', machine: 'cover', seam: 'hem', stitch: LR(s => [{ e: `vbind${s}.in`, in: 0.3 }, { e: `aband${s}.out`, in: 0.3 }, { e: `cup${s}.under`, in: 0.3 }]), caught: LR(s => [`aband${s}.low`, `amesh${s}.low`, `ubBand.side${s}`, `cup${s}.side`]), note: 'The outer edges of the bands are turned under with narrow elastic in the fold.' },
      { name: 'Bind the legs and the top of the back', machine: 'cover', seam: 'hem', bring: bound, joins, stitch: bound.map(b => ({ e: b + '.sewn', in: 0.14 })), note: 'A strip of the white cloth is folded over each raw edge and coverstitched down.' },
    ];
    return { pieces, trims: [], ops };
  }
