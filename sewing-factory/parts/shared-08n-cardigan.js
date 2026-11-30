  // -------- a cropped cardigan, after the owner's reference photos

  // Close-fitting cropped cardigan in a fine rib: the T-shirt's neckline and armholes, with long sleeves that open out a little at
  // the wrist, a narrow ribbed neck band, buttons down the front and a deep ribbed welt at the hem.
  function cardigan(body, fit) {
    const y = body.y, H = PI / 2, base = SF.makeShell(body, { ease: fit.ease, loose: 0, soft: true }), { shell, chart: tc } = liftShoulder(body, { shell: base, chart: torsoChart(base) }, 0.2);
    const yB = y.waist + fit.crop, yHem = yB + fit.welt, yN = y.neck + 0.2, w = fit.band, RIB = { cloth: 'ribknit' }, NR = 150, d = 0.03, nk = fit.ease + 0.15;
    const inner = ringNeck(body, shell, nk, yN, fit.neck, 0.6), ring = ringNeck(body, shell, nk + w, yN, fit.neck + w * 1.05, 0.6 + w * 0.8), yT = ring.qS;
    const { cut, qc, yU, xs } = closeArmhole(body, shell, yHem, yT, NR), push = clearBody(body, SF.shoulderField(body), xs, yU);
    const fF = tankFill(shell, q => H - cut.F(q), ring.at, yHem, yT, yU, false), fB = tankFill(shell, q => H - cut.B(q), ring.at, yHem, yT, yU, true), part = (f, a, b) => (u, v) => f(lerp(a, b, u), v);
    const sideF = fnq(q => H - cut.F(q), yHem, yT), sideB = fnq(q => H + cut.B(q), yHem, yT), fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], edge = (e, s) => ({ ['side' + s]: [e, ...fr(yHem, yU)], ['arm' + s]: [e, ...fr(yU, qc)], ['sh' + s]: [e, ...fr(qc, yT)] });
    const K = { chart: tc, nv: NR, trueInset: 'square', unrollFrom: 0.5, push }, along = (f, u) => v => f(u, v), over = (f, v) => u => f(u, v);
    const fL = part(fF, 0.5 - d, 1), fR = part(fF, 0, 0.5 + d);   // the right front laps over the left, as on women's clothes
    const pieces = [
      { ...K, id: 'frontL', name: 'Front, left (buttons)', grain: 0, nu: 36, fill: fL, B: over(fL, 0), T: over(fL, 1), L: along(fL, 0), R: along(fL, 1), segs: { ...edge('R', 'L'), front: ['L', 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { ...K, id: 'frontR', name: 'Front, right (buttonholes)', grain: 0, nu: 36, layer: 0.5, fill: fR, B: over(fR, 0), T: over(fR, 1), L: along(fR, 0), R: along(fR, 1), segs: { ...edge('L', 'R'), front: ['R', 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { ...K, id: 'back', name: 'Back', grain: PI, nu: 64, fill: fB, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, ring.at), L: sideB, R: mir(sideB, PI), segs: { ...edge('L', 'L'), ...edge('R', 'R'), hem: ['B', 0, 1], neck: ['T', 0, 1] } },
    ];
    for (const sgn of [1, -1]) pieces.push(capSleeve(body, { sleeve: 3, rise: 0 }, { shell, cut, yU, qc, xs, sgn, off: 0.58 + 0.4 * (fit.ease - 0.6), long: { end: clamp(fit.sleeve, 24, body.armLen - 0.5), flare: fit.flare } }));
    // the welt: a deep rib round the hem, drawn in a little; it laps at the front like the body
    const ws = SF.makeShell(body, { ease: fit.ease + 0.05, loose: 0, soft: true }), ov = 2 * d * H, w0 = -ov / 2 - 0.02, w1 = TAU + ov / 2 + 0.02;
    for (const [id, name, a, b, l, r] of [['weltL', 'Ribbed welt, front left', w0, H, 'front', 'side'], ['weltB', 'Ribbed welt, back', H, 3 * H, 'sideL', 'sideR'], ['weltR', 'Ribbed welt, front right', 3 * H, w1, 'side', 'front']]) pieces.push({ id, name, chart: torsoChart(ws), grain: (a + b) / 2, nu: 48, nv: 12, layer: 0.3, fab: RIB, free: ['b'], trueInset: true, straightU: fit.welt, straightAt: 1, B: lin([a, yB], [b, yB]), T: lin([a, yHem], [b, yHem]), L: lin([a, yB], [a, yHem]), R: lin([b, yB], [b, yHem]), segs: { top: ['T', 0, 1], low: ['B', 0, 1], [l]: ['L', 0, 1], [r]: ['R', 0, 1] } });
    // the neck band
    const bs = SF.makeShell(body, { ease: fit.ease + 0.12, loose: 0, soft: true }), bc = liftShoulder(body, { shell: bs, chart: torsoChart(bs) }, 0.2).chart, bB = th => ring.at(th) - 0.35, bT = th => inner.at(th), n0 = -0.14, n1 = TAU + 0.14;
    pieces.push({ id: 'neckBand', name: 'Neck band', chart: bc, grain: PI, nu: 84, nv: 4, layer: 0.5, fab: { cloth: 'finerib' }, straightU: w, straightAt: 0, trueInset: true, B: fnp(n0, n1, bB), T: fnp(n0, n1, bT), L: lin([n0, bB(n0)], [n0, bT(n0)]), R: lin([n1, bB(n1)], [n1, bT(n1)]), segs: { sewn: ['B', 0, 1], top: ['T', 0, 1], endA: ['L', 0, 1], endB: ['R', 0, 1] } });
    // the front band: a strip of the cloth down the edge of the right front, over the welt as well
    const xb = 1.15, qT = ring.at(0) - 0.1, aB = q => SF.angOut(q < yHem ? ws : shell, q, xb, false), bSh = SF.makeShell(body, { ease: fit.ease + 0.1, loose: 0, soft: true });
    pieces.push({ id: 'frontBand', name: 'Front band', chart: torsoChart(bSh), grain: 0, nu: 4, nv: 60, layer: 1.6, B: lin([-aB(yB), yB], [aB(yB), yB]), T: lin([-aB(qT), qT], [aB(qT), qT]), L: fnq(q => -aB(q), yB, qT), R: fnq(aB, yB, qT), segs: { edge: ['R', 0, 1], sewn: ['L', 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] } });
    const trims = [], holes = [], nb = 9, q1 = (ring.at(0) + inner.at(0)) / 2, q0 = yB + 1.6;
    for (let i = 0; i < nb; i++) { const q = lerp(q1, q0, i / (nb - 1)), P = bSh(0, q); trims.push({ ...button('btn' + (i + 1), i ? 'frontBand' : 'neckBand', [0, P[1], P[2] + 0.5], [0, 0.0, 1], 0.6), colour: '#b9aca0' }); if (i) holes.push(['frontBand', 0.5, frac(q, yB, qT), 1]); }
    const ops = [
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.shL', 'back.shL', 0.3), J('frontR.shR', 'back.shR', 0.3)], bring: ['frontL', 'frontR', 'back'], note: 'The parts are knitted to shape, or cut from knitted panels as here. A strip of clear elastic is caught in each seam, so the shoulders keep their length.' },
      { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: [J('capL.cap', 'frontL.armL+back.armL', 0.3), J('capR.cap', 'frontR.armR+back.armR', 0.3)], bring: ['capL', 'capR'], note: 'The sleeves go in flat, while the sides are still open. The knit stretches into the armhole with no gathers.' },
      { name: 'Side and underarm seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.sideL', 'back.sideL', 0.15), J('frontR.sideR', 'back.sideR', 0.15), J('capL.underA', 'capL.underB'), J('capR.underA', 'capR.underB')], note: 'One run each side, from the hem to the wrist.' },
      { name: 'Join the welt', machine: 'overlock4', seam: 'superimposed', lay: true, joins: [J('weltL.side', 'weltB.sideL'), J('weltR.side', 'weltB.sideR')], bring: ['weltL', 'weltB', 'weltR'], note: 'The three pieces of the welt are joined at the sides into one long strip, open at the front.' },
      { name: 'Link on the welt', machine: 'overlock4', seam: 'superimposed', joins: [J('weltL.top', 'frontL.hem', 1), J('weltB.top', 'back.hem', 1), J('weltR.top', 'frontR.hem', 1)], note: 'A deep welt of two-by-two rib. Rib closes up like a concertina, so it draws the hem in to the waist without elastic. Its lower edge is the cast-on edge of the knitting and needs no hem.' },
      { name: 'Attach the neck band', machine: 'overlock4', seam: 'superimposed', lay: true, joins: [J('neckBand.sewn', 'frontL.neck+back.neck+frontR.neck', 1)], bring: ['neckBand'], note: 'A narrow ribbed band is sewn round the neckline, a little stretched, so that it lies flat.' },
      { name: 'Sew on the front band', machine: 'lock', seam: 'topstitch', lay: true, bring: ['frontBand'], stitch: [{ e: 'frontBand.edge', in: 0.15 }, { e: 'frontBand.sewn', in: 0.15 }, { e: 'frontL.front', in: 0.6 }, { e: 'frontR.front', in: 0.6 }, { e: 'weltL.front', in: 0.4 }, { e: 'weltR.front', in: 0.4 }], note: 'A strip of woven tape is laid inside each front edge, so that the knit does not stretch between the buttons, and the band is sewn down along both its sides. The edge of the left front is turned in over its tape.' },
      { name: 'Hem the sleeves', machine: 'cover', seam: 'hem', stitch: [{ e: 'capL.wrist', in: 1, rows: 2 }, { e: 'capR.wrist', in: 1, rows: 2 }], note: 'The sleeve ends are turned once and coverstitched.' },
      { name: 'Buttonholes', machine: 'buttonhole', seam: 'buttonhole', holes, note: 'Upright buttonholes down the front band. On a knit each is sewn over a scrap of tape, or it would stretch open.' },
      { name: 'Sew on the buttons', machine: 'buttonsew', seam: 'button', bring: trims.map(t => t.id), note: 'Nine small shell buttons, the top one on the neck band. Each has a second, flat button behind it on the inside, so that the pull does not come on the knit.' },
    ];
    return { pieces, trims, ops };
  }

