  // -------- three bodysuits whose backs are the point: one with a tall opening down the spine, one with a mesh back
  // and a zip up the front, and one with a racing back

  // The angle from the middle (front or back) at which the surface is x out, at height q. Like angX, for either side.
  const angOut = (shell, q, x, back) => { const H = PI / 2; if (shell(H, q)[0] <= x) return H; let lo = 0, hi = H; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (shell(back ? PI - m : m, q)[0] < x) lo = m; else hi = m; } return (lo + hi) / 2; };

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
    return { f: s => { let i = 0; while (i < list.length - 1 && s > at[i + 1]) i++; return list[i][1](clamp((s - at[i]) / (at[i + 1] - at[i]), 0, 1)); }, at };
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
  function flyback(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), ST0 = { at: 0.6, x: 0.64, w: 3.4 };
    // a round scoop between the straps: level across each strap's end, then down the inside of it and round
    const scoopNeck = (T, sh) => { const tI = angOut(sh, T.yA, Math.max(3, body.sect(y.shoulder).a * ST0.x - ST0.w / 2), false); return th => T.yA - Math.max(2, fit.neck - 3) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(th) / tI), 2.4)), 1 / 1.7); };
    const suit = swimsuit(body, { ...fit, back: 8, zip: 0 }, { st: ST0, legF: 1.7, strapW: 3.4, nu: 40, neck: scoopNeck }), yK = y.crotch - SWIM_U, yLeg = y.hip + fit.leg, yU = y.armpit - 3, lc = legCurve(body, shell, y.crotch, yLeg, 1.35), t0 = lc(yK), ST = strapTop(body, shell, yU, ST0);
    const S = y.shoulder - y.crotch, q0 = Math.max(yLeg + 1.5, y.waist - fit.low), q1 = y.bust + 0.6, qm = (q0 + q1) / 2, hh = (q1 - q0) / 2, yY = lerp(q1, y.shoulder, 0.36), xY = 0.05 * body.M.chest + 0.3;
    const wide = q => shell(H, q)[0], big = fit.open / 100, N = 2.5, open = ph => { const c = Math.cos(ph), s = Math.sin(ph), q = qm - hh * Math.sign(c) * Math.pow(Math.abs(c), 2 / N), x = big * 0.95 * wide(q) * Math.pow(Math.abs(s), 2 / N); return [x < 0.05 ? 0 : angOut(shell, q, x, true), q]; };   // from the bottom of the opening (0) round the side to its top (π)
    const inn = stretches([[q0 - yK, s => [0, lerp(yK, q0, s)]], [q1 - q0, s => open(PI * s)], [yY - q1, s => [0, lerp(q1, yY, s)]]], 110);
    // the armhole: in under the arm, level at first, then up the side of the yoke
    const yC = yY + 2, arm = s => { const ph = PI / 2 * s, x = xY + (wide(yU) - xY) * (1 - Math.pow(Math.sin(ph), 0.9)), q = yU + (yC - yU) * (1 - Math.pow(Math.cos(ph), 0.9)); return [s <= 0 ? H : angOut(shell, q, x, true), q]; };
    const out = stretches([[yLeg - yK, s => { const q = lerp(yK, yLeg, s); return [lc(q), q]; }], [yU - yLeg, s => [H, lerp(yLeg, yU, s)]], [yC - yU, arm]], 110), aC = arm(1)[0];
    const half = { chart: foldChart(), nu: 26, nv: 110, inn: inn.f, out: out.f, B: lin([0, yK], [t0, yK]), T: s => [aC * s, lerp(yY, yC, s * s)] };
    // the neck edge is drawn in at the middle, in short folds that run down from it on to the yoke and out along the straps
    function foldChart() { const fold = f => (th, q) => { const P = f(th, q), a = Math.abs(th - PI); if (q < yY - 3.2 || Math.cos(th) > 0) return P; const n = outOf(P), r = 0.2 * smooth(yY - 3.2, yY, q) * smooth(0.02, 0.1, a) * Math.sin(a * 46 - 1); return [P[0] + n[0] * r, P[1], P[2] + n[2] * r]; }; return { ...tc, f: fold(tc.f), f0: tc.f0 }; }
    const seg = s => ({ ['leg' + s]: ['out', 0, out.at[1]], ['side' + s]: ['out', out.at[1], out.at[2]], ['arm' + s]: ['out', out.at[2], 1], cb: ['in', 0, inn.at[1]], open: ['in', inn.at[1], inn.at[2]], yoke: ['in', inn.at[2], 1], crotch: ['B', 0, 1], neck: ['T', 0, 1] });
    halveBack(suit, ['L', 'R'].map(s => ({ ...place(s, true, { ...half, edges: seg(s) }), id: 'back' + s, name: `Back, ${s === 'L' ? 'left' : 'right'}` })));
    const { pieces, ops } = suit, find = re => ops.find(o => re.test(o.name));
    for (const [sgn, id, name] of [[1, 'strapL', 'Shoulder strap, left'], [-1, 'strapR', 'Shoulder strap, right']]) {
      const sp = strapOver(body, shell, ST, sgn, id, name, 3.4, 0.5, yY), cr = sp.path.reduce((m, p) => p[1] > m[1] ? p : m), xs = Math.abs(cr[0]), E = [cr[0], cr[1] - 0.4, cr[2]], front = sp.path.slice(0, sp.path.indexOf(cr) + 1);
      // it comes down the back in line with the side of the yoke, and its end goes in under the yoke's neck edge
      const xEnd = Math.max(1.6, xY - 1.9), back = crestToBack(shell, E, sgn * xEnd, yY - 1, 0.5); back.forEach((p, i) => { const u = (i + 1) / back.length, k = 0.75 * smooth(0.72, 0.95, u), n = outOf([p[0] * 0.4, 0, p[2]]); p[0] -= n[0] * k; p[2] -= n[2] * k; });
      // wide as it is, it has to lie to the slope of the shoulder: on the crest it faces square to the shoulder line, and from there it turns to face forwards or back
      const dx = (shell(H, E[1] + 0.4)[0] - shell(H, E[1] - 1.2)[0]) / 1.6, crest = norm([sgn, -dx, 0]);
      front.forEach(p => { const d = Math.hypot(p[0] - front[0][0], p[1] - front[0][1]), k = 0.6 * (1 - smooth(0.8, 2.2, d)), n = outOf(p); p[0] -= n[0] * k; p[2] -= n[2] * k; });   // the front end likewise
      // a strap has no corners: the points are spaced evenly and eased, then lifted clear again where that let them sink
      const raw = [...front, ...back], cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1], raw[i]));
      let path = []; for (let i = 0; i <= 64; i++) { const d = cum[cum.length - 1] * i / 64; let k = 1; while (k < raw.length - 1 && cum[k] < d) k++; path.push(SF.vec.lerp3(raw[k - 1], raw[k], clamp((d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1), 0, 1))); }
      for (let n = 0; n < 10; n++) path = path.map((p, i) => i === 0 || i === 64 ? p : [0, 1, 2].map(c => 0.25 * path[i - 1][c] + 0.5 * p[c] + 0.25 * path[i + 1][c]));
      path = path.map(p => { const d = Math.abs(p[2] - E[2]), k = 0.5 * (1 - smooth(1.5, 6, d)); return [p[0] + crest[0] * k, p[1] + crest[1] * k, p[2]]; });
      pieces.splice(pieces.findIndex(p => p.id === id), 1, { ...sp, path, nv: 80, out: c => { const d = c[2] - E[2], t = smooth(0, 4.5, Math.abs(d)), fl = norm([c[0] * 0.02, 0.25, d < 0 ? -1 : 1]); return norm([lerp(crest[0], fl[0], t), lerp(crest[1], fl[1], t), lerp(crest[2], fl[2], t)]); } });
    }
    ops.unshift({ name: 'Centre back seam', machine: 'overlock4', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb'), J('backL.yoke', 'backR.yoke')], bring: ['backL', 'backR'], note: 'The back is two halves, sewn together from the crotch up to the opening and again above it, at the yoke. The seam shapes the seat, which a back cut in one piece could not.' });
    const el = find(/Apply elastic/), hem = find(/Turn the edges/), open2 = ['backL.open', 'backR.open'];
    el.stitch = [...el.stitch.map(q => q.e), ...open2].map(q => ({ e: q, in: 0.3 })); hem.stitch.push(...open2.map(q => ({ e: q, in: 0.7, rows: 2 })));
    el.name = 'Apply elastic to every edge'; el.note = 'Narrow rubber tape is stretched and zigzagged to the inside of every opening. The round opening is the one that matters: its elastic is what holds the sides of the suit to the body.';
    Object.assign(find(/shoulder straps/), { name: 'Sew the straps to the yoke', tacks: ['strapL', 'strapR'].flatMap(t => [[t, 0.5, 0.065], [t, 0.5, 0.94]]), note: 'Each strap is a wide double band. It runs from the top corner of the front over the shoulder and slants in to the yoke between the shoulder blades. The neck edge between the two is drawn up on its elastic, which makes the small folds. Straps set this close together cannot slide off the shoulders, however the arms move.' });
    return suit;
  }
