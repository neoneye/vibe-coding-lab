  // Catsuit (jumpsuit): the leggings and a long-sleeved, high-necked bodice joined by a waist seam, with a stand
  // collar and a zip down the front or the back. Skin-tight from neck to ankle.
  function catsuit(body, fit, o = {}) {
    const GOLD = { cloth: 'foil', print: 'solid', colour: '#d9ab3c' }, gold = [];   // o.gold: gold panels and giant shoulder pieces on top
    // o.sleeveless: round armholes and no sleeves; o.noCollar; o.neckF, o.neckK, o.neckB: how deep the front and back necklines are; o.neckOut: an oval neckline, this much wider than the neck; o.cutIn (with neckOut): armholes cut in, this share of the shoulder is left, o.corner: how high their round corner is; o.front, o.back: fabrics of the bodice pieces
    const y = body.y, H = PI / 2, yW = y.waist, SC = swimChart(body, !!o.sleeveless), { shell, chart: tc } = o.cutIn ? liftShoulder(body, SC, 0.25) : SC;
    const low = trousers(body, { length: fit.length, rise: 2.5, ease: 0.4 }, { knit: true, high: true, close: true, long: true });   // rise 2.5 puts the top edge exactly on the waist
    const pieces = low.pieces.filter(p => p.id !== 'band'), lowOps = low.ops.filter(q => !/waistband/.test(q.name));
    const yU = y.armpit - 3.5, yS = y.shoulder + (o.sleeveless ? 0.1 : 0.6), yN = y.neck + 0.2, ring = o.neckOut !== undefined ? ringNeck(body, shell, o.neckOut, yN, o.neckF, o.neckB) : null, yT = ring ? ring.qS : yN, sc = o.sleeveless ? roundScoop(0.44, yU, yS) : sleeveScoop(body, shell, 0.4, yU, yS), ynF = ring ? ring.at : neckFn(yT, o.neckF ?? 1.4, o.neckK ?? 1.5), ynB = ring ? ring.at : neckFn(yT, o.neckB ?? 1.0, 2);
    const cut = o.cutIn ? cutArm(body, shell, o.cutIn, yU, yW, yT, 140, o.corner, true) : null, yA = cut ? cut.qc : yS, scF = cut ? cut.F : sc, scB = cut ? cut.B : sc, fill = (F, back) => tankFill(shell, q => H - F(q), ring.at, yW, yT, yU, back);
    const fr = (a, b) => [frac(a, yW, yT), frac(b, yW, yT)], sg = (a, b) => ({ ['side' + a]: ['L', ...fr(yW, yU)], ['arm' + a]: ['L', ...fr(yU, yA)], ['sh' + a]: ['L', ...fr(yA, yT)], ['side' + b]: ['R', ...fr(yW, yU)], ['arm' + b]: ['R', ...fr(yU, yA)], ['sh' + b]: ['R', ...fr(yA, yT)], waist: ['B', 0, 1], neck: ['T', 0, 1] });
    const sideF = fnq(q => H - scF(q), yW, yT), sideB = fnq(q => H + scB(q), yW, yT), rows = cut ? cut.NR : o.sleeveless ? 26 : armRows(frac(yS, yW, yT), 56, 72);
    pieces.push({ id: 'front', name: 'Bodice front', chart: tc, grain: 0, nu: cut ? 64 : 22, nv: rows, ...(cut ? { trueInset: 'square', unrollFrom: 0.5, fill: fill(scF, false) } : {}), ...(o.front ? { fab: o.front, place: true } : {}), B: lin([-H, yW], [H, yW]), T: fnp(-H, H, ynF), L: mir(sideF), R: sideF, segs: sg('R', 'L') });
    pieces.push({ id: 'back', name: 'Bodice back', chart: tc, grain: PI, nu: cut ? 64 : 22, nv: rows, ...(cut ? { trueInset: 'square', unrollFrom: 0.5, fill: fill(scB, true) } : {}), ...(o.back ? { fab: o.back, place: true } : {}), B: lin([H, yW], [3 * H, yW]), T: fnp(H, 3 * H, ynB), L: sideB, R: mir(sideB, PI), segs: sg('L', 'R') });
    if (!o.sleeveless) for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d);
      const tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = clamp(fit.sleeve, tU + 4, body.armLen - 1);
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(2.7, 0.45, smooth(1, 17, t)), rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);
      const hole = closeHole(shell, sc, yU, yS, sgn);
      pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: ac, grain: 0, nu: 44, nv: 40, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); } /* the garment's surface inside the armhole: k = 1 is the armhole edge, 0 its middle line */, depth: 0.16, ball: 0.8, over: headOver(body, shell, sc, yU, yS, sgn) } });
      if (o.badge && sgn > 0) { const t0 = tU + 4.5, t1 = tU + 11, w = 0.6, pc = armChart(body, t => rg(t) + 0.3, sgn), bow = (p0, d) => u => [p0 + d * Math.sin(PI * u), lerp(t1, t0, u)];
        pieces.push({ id: 'patch', name: 'Sleeve badge', chart: pc, grain: 0, nu: 8, nv: 8, fab: o.badge, small: true, B: lin([-w, t1], [w, t1]), T: lin([-w, t0], [w, t0]), L: bow(-w, -0.14), R: bow(w, 0.14) }); }
      if (o.gold) {
        // cuff: a wide gold band on the forearm
        const t0 = tEnd - 12, t1 = tEnd - 3; gold.push('cuff' + s);
        pieces.push({ id: 'cuff' + s, name: `Gold cuff, ${sgn > 0 ? 'left' : 'right'}`, chart: armChart(body, t => rg(t) + 0.45, sgn), grain: 0, nu: 22, nv: 4, fab: GOLD, B: lin([-PI, t1], [PI, t1]), T: lin([-PI, t0], [PI, t0]), L: lin([-PI, t1], [-PI, t0]), R: lin([PI, t1], [PI, t0]) });
        // bust panel
        const a0 = sgn > 0 ? 0.07 : -0.82, a1 = sgn > 0 ? 0.82 : -0.07, q0 = y.under - 0.5, q1 = y.bust + 7.5; gold.push('gold' + s);
        pieces.push({ id: 'gold' + s, name: `Gold bust panel, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: (a0 + a1) / 2, nu: 10, nv: 10, layer: 1, fab: GOLD, B: lin([a0, q0], [a1, q0]), T: u => [lerp(a0, a1, u), q1 - 5 * Math.abs(sgn > 0 ? 1 - u : u) * 0 - 4.5 * (sgn > 0 ? 1 - u : u) * 0 - 5 * (sgn > 0 ? Math.max(0, 0.5 - u) : Math.max(0, u - 0.5))], L: lin([a0, q0], [a0, sgn > 0 ? q1 - 2.5 : q1]), R: lin([a1, q0], [a1, sgn > 0 ? q1 : q1 - 2.5]) });
        // the giant shoulder piece: a ribbed shell arching over the shoulder, far wider than the shoulder itself
        // It sits on the shoulder: its inner part lies on the body, from beside the neck out to the shoulder tip and
        // a hand's width down the front and the back; only beyond the tip does it stand free, flaring out as a wing.
        const C = shell(sgn * H, y.shoulder), xT = sgn * C[0], qS = 0.44;
        const yAt = x => { let lo = y.shoulder - 1, hi = y.neck; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (sgn * shell(sgn * H, m)[0] > x) lo = m; else hi = m; } return lo; };   // height of the shoulder line where it is x out from the middle
        const pc = { orient: sgn, f: (p, q) => {
          const t = Math.max(0, (q - qS) / (1 - qS)), yy = yAt(lerp(xT - 9.5, xT - 0.3, Math.min(1, q / qS))), B = shell(sgn * (H - p * 1.05), yy - 10 * p * p), n = outOf(B), lift = 1.1 + 0.6 * Math.sin(q * PI * 12);
          return [B[0] + n[0] * lift + sgn * 14 * t, B[1] + 0.6 + 0.5 * Math.sin(q * PI * 12) * (1 - p * p * 0.6) + (5.5 * t * (1 - 1.05 * t) + 2.2 * t) * (1 - 0.5 * p * p), C[2] + (B[2] + n[2] * lift - C[2]) * (1 + 0.25 * t)];
        } };
        pieces.push({ id: 'pauldron' + s, name: `Shoulder piece, ${sgn > 0 ? 'left' : 'right'}`, chart: pc, grain: 0, nu: 18, nv: 56, fab: GOLD, B: lin([-1, 0], [1, 0]), T: lin([-1, 1], [1, 1]), L: lin([-1, 0], [-1, 1]), R: lin([1, 0], [1, 1]) });
      }
    }
    if (o.gold) {
      gold.push('goldBand', 'belt');
      pieces.push({ id: 'goldBand', name: 'Gold under-bust band', chart: tc, grain: 0, nu: 24, nv: 2, layer: 1.2, fab: GOLD, rot: true, B: lin([-0.95, y.under - 4], [0.95, y.under - 4]), T: lin([-0.95, y.under - 0.8], [0.95, y.under - 0.8]), L: lin([-0.95, y.under - 4], [-0.95, y.under - 0.8]), R: lin([0.95, y.under - 4], [0.95, y.under - 0.8]) });
      pieces.push({ id: 'belt', name: 'Gold belt', chart: tc, grain: 0, nu: 40, nv: 2, layer: 1.2, fab: GOLD, rot: true, B: lin([-PI, yW - 0.5], [PI, yW - 0.5]), T: lin([-PI, yW + 2.6], [PI, yW + 2.6]), L: lin([-PI, yW - 0.5], [-PI, yW + 2.6]), R: lin([PI, yW - 0.5], [PI, yW + 2.6]) });
    }
    // stand collar: a straight band round the neck; it opens where the zip is
    const zf = (fit.zip | 0) === 1, c0 = zf ? 0.05 : -PI + 0.05, c1 = zf ? TAU - 0.05 : PI - 0.05, yc0 = y.neck - 0.6, yc1 = y.neck + 3;
    if (!o.noCollar) pieces.push({ id: 'collar', name: 'Stand collar', chart: torsoChart(SF.makeShell(body, { ease: 0.7, loose: 0 })), grain: zf ? PI : 0, nu: 36, nv: 3, layer: 1, rot: true, B: lin([c0, yc0], [c1, yc0]), T: lin([c0, yc1], [c1, yc1]), L: lin([c0, yc0], [c0, yc1]), R: lin([c1, yc0], [c1, yc1]) });
    // The zip goes all the way down and round: from the collar down the centre, through the crotch and up the other
    // side to the waist, so the suit opens completely. It lies along the centre seams of bodice and legs.
    let Z = null;
    // o.shortZip: the zip stops short of the crotch: from the collar down the centre front or back to this share of the
    // way from the waist to the crotch. The crotch is then closed, and gets the small diamond gusset that leggings have there.
    const short = o.shortZip && (fit.zip | 0) > 0, noThrough = short || !(fit.zip | 0);
    if (noThrough && o.shortZip) {
      const yc = y.crotch, zc = (bk, q) => body.lower(1, bk ? 1 : 0, q)[2], a = zc(false, yc + 0.5) + 1.5, c = zc(true, yc + 0.5) - 1.5;
      const gf = (px, q) => { if (q < 0.35) { const t = q / 0.35, yy = lerp(yc + 5, yc + 0.5, t); return [px, yy, zc(false, yy) + lerp(0.6, 1.5, t)]; }
        if (q < 0.65) { const t = (q - 0.35) / 0.3; return [px, lerp(yc + 0.5, yc - 4.2, Math.sin(PI * t)), lerp(a, c, t)]; }
        const t = (q - 0.65) / 0.35, yy = lerp(yc + 0.5, yc + 4, t); return [px, yy, zc(true, yy) - lerp(1.5, 0.6, t)]; };
      const wd = u => 0.3 + 1.9 * Math.sin(PI * u);
      pieces.push({ id: 'gusset', name: 'Crotch gusset', chart: { orient: 1, face: -1, f: gf }, grain: 0, nu: 6, nv: 30, small: true, push: P => P, B: lin([-0.3, 0], [0.3, 0]), T: lin([-0.3, 1], [0.3, 1]), L: u => [-wd(u), u], R: u => [wd(u), u] });
    }
    if (short) {
      const back = (fit.zip | 0) === 2, sg = back ? -1 : 1, path = [], yTop = (back ? ynB(PI) : ynF(0)) - 0.3, yEnd = lerp(yW, y.crotch, o.shortZip === true ? 0.3 : o.shortZip);
      for (let i = 0; i <= 12; i++) { const P = shell(back ? PI : 0, lerp(yTop, yW, i / 12)); path.push([0, P[1], P[2] + sg * 0.55]); }
      for (let i = 1; i <= 8; i++) { const q = lerp(yW, yEnd, i / 8); path.push([0, q, body.lower(1, back ? 1 : 0, q)[2] + sg * lerp(0.55, 1.1, i / 8)]); }
      Z = { piece: { id: 'zip', name: back ? 'Back zip' : 'Front zip', kind: 'zip', ribbon: true, width: 2.4, nv: 44, path, out: () => [0, 0, sg] },
        op: { name: back ? 'Set in the back zip' : 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], stitch: [-0.035, 0.035].map(du => ({ p: back ? 'back' : 'front', uv: [[0.5 + du, 0.01], [0.5 + du, 0.985]] })), note: `A zip from the collar down the centre ${back ? 'back' : 'front'}, ending ${o.shortZip < 0.05 ? 'at the waist seam' : 'above the crotch'}. It is set in with a zipper foot and a plain lockstitch, because zip tape does not stretch. Below it the centre seam is closed.` } };
      pieces.push(Z.piece);
    } else if (fit.zip | 0) {
      const back = (fit.zip | 0) === 2, sg = back ? -1 : 1, yc = y.crotch, path = [], add = (P, n, d = 0.55) => path.push([P[0] + n[0] * d, P[1] + n[1] * d, P[2] + n[2] * d]);
      const yTop = (back ? ynB(PI) : ynF(0)) - 0.3, mid = (bk, q) => { const P = body.lower(1, bk ? 1 : 0, q); return [0, q, P[2]]; };   // the body's own centre line below the waist
      for (let i = 0; i <= 12; i++) { const P = shell(back ? PI : 0, lerp(yTop, yW, i / 12)); add([0, P[1], P[2]], [0, 0, sg]); }
      for (let i = 1; i <= 14; i++) add(mid(back, lerp(yW, yc + 0.5, i / 14)), [0, 0, sg], lerp(0.55, 1.5, i / 14));   // further off the body lower down: the tight cloth sits proud of it there, deepest in the cleft
      const a = mid(back, yc + 0.5), c = mid(!back, yc + 0.5), yUnder = yc - 4.2;
      for (let i = 1; i < 8; i++) { const t = i / 8; add([0, lerp(yc + 0.5, yUnder, Math.sin(PI * t)), lerp(a[2], c[2], t)], [0, -Math.sin(PI * t), sg * Math.cos(PI * t)]); }
      for (let i = 0; i <= 14; i++) add(mid(!back, lerp(yc + 0.5, yW - 1, i / 14)), [0, 0, -sg], lerp(1.5, 0.9, i / 14));
      const out = P => P[1] < yc + 0.2 ? [0, -1, 0] : [0, 0, (P[2] >= (a[2] + c[2]) / 2) === !back ? sg : -sg], id = back ? 'back' : 'front', row = du => ({ p: id, uv: [[0.5 + du, 0.01], [0.5 + du, 0.985]] });
      Z = {
        piece: { id: 'zip', name: 'Through zip', kind: 'zip', ribbon: true, width: 2.4, nv: 90, path, out: P => { const front = P[2] > (a[2] + c[2]) / 2; return P[1] < yc - 1.5 ? [0, -1, 0] : [0, 0, front ? 1 : -1]; } },
        op: { name: 'Set in the through zip', machine: 'lock', seam: 'zip', bring: ['zip'], stitch: [row(-0.035), row(0.035)],
          note: `One long two-way zip runs from the collar down the centre ${back ? 'back' : 'front'}, through the crotch and up the centre ${back ? 'front' : 'back'} to the waist, so the whole suit opens. It is set into the centre seams with a zipper foot and a plain lockstitch, because zip tape does not stretch. The legs are sewn first and the centre seams left open for it.` },
      };
      pieces.push(Z.piece);
    }
    const ops = [
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], bring: ['front', 'back'], note: 'Stretch cloth is sewn on the overlock, whose looped threads give with it. If the cloth has a coating, its surface drags under the foot: feed it with a roller foot or a strip of tissue, and use clips, because every pin hole stays.' },
      { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: [J('sleeveL.cap', 'front.armL+back.armL', 0.3), J('sleeveR.cap', 'front.armR+back.armR', 0.3)], note: 'The sleeves go in flat while the sides are still open.' },
      { name: 'Close side and underarm seams of the bodice', machine: 'overlock4', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.1), J('front.sideR', 'back.sideR', 0.1), J('sleeveL.underA', 'sleeveL.underB'), J('sleeveR.underA', 'sleeveR.underB')], note: 'One run from the waist, through the armpit and down to the wrist.' },
      ...lowOps,
      { name: 'Waist seam', machine: 'overlock4', seam: 'superimposed', joins: [J('front.waist', 'frontR.waist+frontL.waist', 0.2), J('back.waist', 'backL.top+backR.top', 0.2)], note: 'The finished bodice and the finished legs are two tubes; they are joined in one seam round the waist, with clear elastic caught in so it cannot stretch out.' },
      { name: 'Attach the stand collar', machine: 'cover', seam: 'hem', stitch: [{ e: 'collar.b', in: 0.4, rows: 2 }, { e: 'collar.t', in: 0.4 }], note: 'A folded band sewn round the neckline and coverstitched down.' },
      ...(Z ? [Z.op] : []),
      ...(noThrough && o.shortZip ? [{ name: 'Set in the crotch gusset', machine: 'overlock4', seam: 'superimposed', bring: ['gusset'], stitch: [{ e: 'gusset.l', in: 0.2 }, { e: 'gusset.r', in: 0.2 }], note: 'A small diamond of the cloth is set in where the four leg seams meet. It spreads the strain over four short seams and not one point, so the suit does not split there when the wearer bends.' }] : []),
      { name: 'Coverstitch the wrists', machine: 'cover', seam: 'hem', stitch: ['sleeveL.wrist', 'sleeveR.wrist'].map(e => ({ e, in: 0.7, rows: 2 })), note: 'The sleeve ends are turned once and coverstitched, like the leg hems.' },
    ];
    if (o.noCollar) ops.splice(ops.findIndex(q => q.name === 'Attach the stand collar'), 1, { name: 'Finish the neckline', machine: 'cover', seam: 'hem', stitch: ['front.neck', 'back.neck'].map(e => ({ e, in: 0.6, rows: 2 })), note: 'The neckline is turned once over narrow elastic and coverstitched.' });
    if (o.sleeveless) {
      const sl = p => /^sleeve/.test(p[0]);
      for (let i = ops.length - 1; i >= 0; i--) { const q = ops[i]; if (q.joins) q.joins = q.joins.filter(j => !j.a.concat(j.b).some(sl)); if (/Set in the sleeves|Coverstitch the wrists/.test(q.name)) ops.splice(i, 1); }
      ops.push({ name: 'Finish the armholes', machine: 'cover', seam: 'hem', stitch: ['front.armL', 'front.armR', 'back.armL', 'back.armR'].map(e => ({ e, in: 0.6, rows: 2 })), note: 'Each armhole is turned once over narrow elastic and coverstitched, like the leg hems.' });
    }
    if (o.gold) {
      ops.push({ name: 'Topstitch the gold panels', machine: 'lock', seam: 'topstitch', lay: true, bring: gold, stitch: gold.map(id => ['t', 'b', 'l', 'r'].map(e => ({ e: `${id}.${e}`, in: 0.3 }))).flat(), note: 'Bust panels, band, belt and cuffs are cut from gold foil cloth, their edges turned under, and stitched flat on top of the black suit. On a factory line they would go on while each panel is still flat; they are shown last here so the suit can be seen first.' });
      ops.push({ name: 'Attach the shoulder pieces', machine: 'bartack', seam: 'bartack', bring: ['pauldronL', 'pauldronR'], tacks: [['pauldronL', 0.5, 0.06], ['pauldronL', 0.5, 0.5], ['pauldronR', 0.5, 0.06], ['pauldronR', 0.5, 0.5]], note: 'Each shoulder piece is a stiff shell: gold cloth over shaped foam, with rows of stitching forming the ribs. It is made up separately and bartacked to the shoulder seam and the top of the sleeve.' });
    }
    if (o.legPanels) {   // each front leg is cut in two along one bowed curve from the side seam, a hand's width under the waist, in and down to the crotch: a centre panel and an outer panel
      const yc = y.crotch;
      for (const sd of ['L', 'R']) {
        const sp = pieces.find(p => p.id === 'front' + sd), top0 = sp.T(0)[1], topS = sp.T(1)[1], yH0 = sp.L(0)[1], yHs = sp.R(0)[1], waist = sp.T;
        const yE = yc - 1.2, qS = lerp(topS, yc, 0.25), cf = sp.chart.f0 || sp.chart.f, xAt = (pp, q) => Math.abs(cf(pp, q)[0]),
          // The seam is drawn by where it should be seen from the front: xf is how far out it lies, from the centre line (0) to the side seam (1), at each height.
          // The chart's own coordinate will not do, because near the crotch a wide span of it is folded away between the legs.
          tab = (() => { const N = 48, t = [];
            for (let k = 0; k <= N; k++) { const u = k / N, q = lerp(yE, qS, u), xf = 0.12 + 0.5 * u + 0.38 * Math.pow(u, 4), xt = lerp(xAt(0, q), xAt(0.5, q), xf);
              let lo = 0, hi = 0.5; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (xAt(m, q) < xt) lo = m; else hi = m; } t.push((lo + hi) / 2); }
            t[0] = 0; t[N] = 0.5; const up = t.slice(), dn = t.slice(); for (let k = 1; k <= N; k++) up[k] = Math.max(up[k], up[k - 1]); for (let k = N - 1; k >= 0; k--) dn[k] = Math.min(dn[k], dn[k + 1]);
            for (let k = 0; k <= N; k++) t[k] = 0.2 * up[k] + 0.8 * dn[k];   /* never doubling back, or the panel would fold over itself: between the two ways of straightening it out */
            for (let pass = 0; pass < 6; pass++) for (let k = 1; k < N; k++) t[k] = (t[k - 1] + 2 * t[k] + t[k + 1]) / 4;
            return t; })(),
          curve = u => { const N = tab.length - 1, f = clamp(u, 0, 1) * N, k = Math.min(N - 1, Math.floor(f)); return [lerp(tab[k], tab[k + 1], f - k), lerp(yE, qS, u)]; }, sR = frac(yc, yE, top0);
        pieces.splice(pieces.indexOf(sp) + 1, 0, { id: 'panel' + sd, name: `Centre front panel, ${sd === 'L' ? 'left' : 'right'}`, chart: sp.chart, grain: 0.1, nu: 22, nv: 26, L: lin([0, yE], [0, top0]), T: waist, R: lin([0.5, qS], [0.5, topS]), B: curve, segs: { inseam: ['L', 0, sR], rise: ['L', sR, 1], waist: ['T', 0, 1], side: ['R', 0, 1], curve: ['B', 0, 1] } });
        Object.assign(sp, { name: `Outer front leg, ${sd === 'L' ? 'left' : 'right'}`, L: lin([0, yH0], [0, yE]), T: curve, R: lin([0.5, yHs], [0.5, qS]), segs: { inseam: ['L', 0, 1], curve: ['T', 0, 1], side: ['R', 0, 1], hem: ['B', 0, 1] } });
      }
      const move = e => !/^front[LR]$/.test(e[0]) ? [e] : e[1] === 'rise' || e[1] === 'waist' ? [['panel' + e[0].slice(-1), e[1]]] : e[1] === 'inseam' || e[1] === 'side' ? [e, ['panel' + e[0].slice(-1), e[1]]] : [e];
      for (const q of ops) { if (q.joins) for (const jn of q.joins) { jn.a = jn.a.flatMap(move); jn.b = jn.b.flatMap(move); }
        if (q.bring) for (const sd of ['L', 'R']) if (q.bring.includes('front' + sd) && !q.bring.includes('panel' + sd)) q.bring.push('panel' + sd); }
      ops.splice(ops.findIndex(q => /rise seams/.test(q.name)), 0, { name: 'Join the centre panels to the outer legs', machine: 'overlock4', seam: 'superimposed', bring: ['frontL', 'panelL', 'frontR', 'panelR'], joins: [J('panelL.curve', 'frontL.curve', 0.2), J('panelR.curve', 'frontR.curve', 0.2)], note: 'Each front leg is cut as two pieces: a centre panel under the waist and an outer panel round the thigh. They are joined along one bowed curve from the side seam, a little way under the waist, in and down to the crotch. It is also where a contrast colour can meet the main one.' });
    }
    const trims = [];
    if (o.badge) {   // crew insignia: a small metal wing on the left chest and a woven badge on the left sleeve
      const P = shell(0.5, y.bust + 6.5), n = outOf(P); trims.push(button('wings', 'front', [P[0] + n[0] * 0.3, P[1], P[2] + n[2] * 0.3], [0, 0, 1], 2.1, 'wings'));
      ops.push({ name: 'Attach the insignia', machine: 'lock', seam: 'superimposed', bring: ['wings', 'patch'], note: 'A woven badge is stitched to the upper left sleeve, and a small metal wing is pinned through the cloth of the left chest.' });
    }
    return { pieces, trims, ops, legs: low.legs };
  }

  // Hazmat suit: a loose one-piece coverall with a hood worn up, elasticated at wrists, ankles and round the face,
  // and a zip down the front. Bodice and legs are joined at the waist.
  function hazmat(body, fit) {
    const y = body.y, H = PI / 2, yW = y.waist, e = fit.ease, shell = SF.makeShell(body, { ease: e, loose: 0.55, hangTop: y.armpit }), tc = torsoChart(shell);
    const low = trousers(body, { length: 100, rise: 2.5, ease: e, hem: fit.hem }, { knit: true, high: true, long: true });
    const pieces = low.pieces.filter(p => p.id !== 'band'), lowOps = low.ops.filter(q => !/waistband/.test(q.name));
    const yU = y.armpit - 4.5, yS = y.shoulder + 0.6, yT = y.neck + 0.2, sc = sleeveScoop(body, shell, 0.42, yU, yS), ynF = neckFn(yT, 3, 1.5), ynB = neckFn(yT, 1.2, 2);
    const fr = (a, b) => [frac(a, yW, yT), frac(b, yW, yT)], sg = (a, b) => ({ ['side' + a]: ['L', ...fr(yW, yU)], ['arm' + a]: ['L', ...fr(yU, yS)], ['sh' + a]: ['L', ...fr(yS, yT)], ['side' + b]: ['R', ...fr(yW, yU)], ['arm' + b]: ['R', ...fr(yU, yS)], ['sh' + b]: ['R', ...fr(yS, yT)], waist: ['B', 0, 1], neck: ['T', 0, 1] });
    const sideF = fnq(q => H - sc(q), yW, yT), sideB = fnq(q => H + sc(q), yW, yT);
    pieces.push({ id: 'front', name: 'Bodice front', chart: tc, grain: 0, nu: 22, nv: 26, B: lin([-H, yW], [H, yW]), T: fnp(-H, H, ynF), L: mir(sideF), R: sideF, segs: sg('R', 'L') });
    pieces.push({ id: 'back', name: 'Bodice back', chart: tc, grain: PI, nu: 22, nv: 26, B: lin([H, yW], [3 * H, yW]), T: fnp(H, 3 * H, ynB), L: sideB, R: mir(sideB, PI), segs: sg('L', 'R') });
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d);
      const tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = body.armLen - 1.5;
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(3, 2.2, clamp(t / tEnd, 0, 1)) * (1 - 0.45 * smooth(tEnd - 5, tEnd, t)), rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);   // gathered in at the wrist
      const hole = u => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); const P = shell(sgn * (H - 1.22 * sc(q) * Math.sign(Math.sin(a))), q), n = outOf(P); return [P[0] - n[0] * 0.12, P[1], P[2] - n[2] * 0.12]; };
      pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: ac, grain: 0, nu: 22, nv: 26, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); } /* the garment's surface inside the armhole: k = 1 is the armhole edge, 0 its middle line */, depth: 0.4 } });
    }
    // hood, worn up: from the neckline it rises to a loose shell round the head, open only round the face
    const hs = (body.M.head ?? 100) / 100, hr = (body.M.height - y.chin) / 2, hc = [0, y.chin - 1.5 + (hr * 0.98 + 1.5) * hs, 0.3 + 0.5 * hs], R3 = [hr * 0.76 * hs + 2.6, hr * 1.04 * hs + 2.4, hr * 0.9 * hs + 2.6];
    const ball3 = (th, lat) => [hc[0] + R3[0] * Math.cos(lat) * Math.sin(th), hc[1] + R3[1] * Math.sin(lat), hc[2] + R3[2] * Math.cos(lat) * Math.cos(th)];
    const hood = { orient: 1, f(th, sv) { const B = shell(th, Math.cos(th) > 0 ? ynF(th) : ynB(th)); if (sv <= 0.24) return lerp3(B, ball3(th, -0.8), smooth(0, 0.24, sv)); return ball3(th, lerp(-0.8, PI / 2, (sv - 0.24) / 0.76)); } };
    const open = sv => 0.04 + 0.92 * smooth(0.2, 0.36, sv) * (1 - smooth(0.62, 0.8, sv));   // half-width of the face opening, in radians round the head
    pieces.push({ id: 'hood', name: 'Hood', chart: hood, grain: PI, nu: 44, nv: 30, layer: 0.6, B: lin([open(0), 0], [TAU - open(0), 0]), T: lin([open(1), 1], [TAU - open(1), 1]), L: sv => [open(sv), sv], R: sv => [TAU - open(sv), sv] });
    const Z = swimZip(1, body, shell, ynF, ynB, yW, yW + 1.5); pieces.push(Z.piece);
    const ops = [
      { name: 'Shoulder seams', machine: 'safety5', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], bring: ['front', 'back'], note: 'A chemical suit is only as tight as its seams. They are sewn first, as here, and then sealed: a strip of the same coating is welded over every row of stitching with hot air, because each needle hole is a leak.' },
      { name: 'Set in the sleeves', machine: 'safety5', seam: 'superimposed', joins: [J('sleeveL.cap', 'front.armL+back.armL', 0.3), J('sleeveR.cap', 'front.armR+back.armR', 0.3)], note: 'The sleeves go in flat while the sides are still open. The suit is cut loose everywhere, so it can be pulled on over clothes and boots.' },
      { name: 'Close side and underarm seams of the bodice', machine: 'safety5', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.1), J('front.sideR', 'back.sideR', 0.1), J('sleeveL.underA', 'sleeveL.underB'), J('sleeveR.underA', 'sleeveR.underB')], note: 'One run from the waist, through the armpit and down to the wrist.' },
      ...lowOps,
      { name: 'Waist seam with elastic', machine: 'overlock4', seam: 'elastic', joins: [J('front.waist', 'frontR.waist+frontL.waist', 0.45), J('back.waist', 'backL.top+backR.top', 0.45)], note: 'The loose bodice is gathered on to the legs with elastic in the seam, which keeps the suit from riding up when the wearer bends.' },
      { name: 'Attach the hood', machine: 'safety5', seam: 'superimposed', bring: ['hood'], stitch: [{ e: 'hood.b', in: 0.4 }], note: 'The hood is sewn round the neckline. It is worn up, over the straps of the respirator.' },
      Z.op,
      { name: 'Elasticate the wrists and the face opening', machine: 'zigzag', seam: 'elastic', stitch: ['sleeveL.wrist', 'sleeveR.wrist', 'hood.l', 'hood.r'].map(e => ({ e, in: 0.4, zig: true })), note: 'Elastic is zigzagged into the wrists and round the face opening so they close on the gloves and on the mask. The gaps that remain are sealed with tape when the suit is put on.' },
    ];
    return { pieces, trims: [], ops, legs: low.legs };
  }

  // Qipao (cheongsam): a close sheath with a stand collar and short set-in sleeves. Bodice and skirt are one
  // front and one back from hem to neck, closed down one side.
  // Plunge halter dress: a close skirt up to a seam under the bust, and above it two gathered bodice halves that meet
  // only at that seam, part into a deep V, and narrow into ties knotted in a bow behind the neck. The back is bare
  // above the seam.
  function plungedress(body, fit, o = {}) {   // o.cross: each bodice half crosses over the chest to the other side of the neck
    const y = body.y, H = PI / 2, yE = y.under - 0.6, yHem = Math.max(6, y.waist - fit.length), yTb = o.cross ? y.neck - 3 : y.bust + 9;   /* crossed halves run right up to the side of the neck, so only the bow is left of the ties */
    const shell = SF.makeShell(body, { ease: fit.ease, loose: 0.12, hangTop: y.waist, soft: true, full: true }), tc = torsoChart(shell), tb = angX(shell, yTb, (o.cross ? 6 : 8.2) * body.M.chest / 92);
    const fold = (P, th, q) => { const n = outOf(P), r = 0.24 * smooth(yTb - 2, yE + 2, q) * (0.5 + 0.5 * Math.sin(th * 46)); return [P[0] + n[0] * r, P[1], P[2] + n[2] * r]; };   // gathers: fine folds that fan up from the seam and die out towards the neck
    const gc = { orient: 1, yq: true, f: (th, q) => fold(tc.f(th, q), th, q), f0: (th, q) => fold((tc.f0 || tc.f)(th, q), th, q) };
    const fr = q => frac(q, yE, yTb), inner = q => o.cross ? lerp(0.42, -tb - 0.16, Math.pow(fr(q), 0.65)) : 0.02 + (tb - 0.13) * Math.pow(fr(q), 1.15), outer = q => o.cross ? lerp(H, -tb + 0.16, Math.pow(fr(q), 1.25)) : lerp(H, tb + 0.13, Math.pow(fr(q), 1.1));
    const pieces = [], sk = (id, name, p0, p1, g, segs) => pieces.push({ id, name, chart: tc, grain: g, nu: 24, nv: 26, B: lin([p0, yHem], [p1, yHem]), T: lin([p0, yE], [p1, yE]), L: lin([p0, yHem], [p0, yE]), R: lin([p1, yHem], [p1, yE]), segs: { hem: ['B', 0, 1], top: ['T', 0, 1], ...segs } });
    sk('skF', 'Skirt front', -H, H, 0, { sideR: ['L', 0, 1], sideL: ['R', 0, 1] }); sk('skB', 'Skirt back', H, 3 * H, PI, { sideL: ['L', 0, 1], sideR: ['R', 0, 1] });
    for (const sgn of [1, -1]) {
      const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', m = f => sgn > 0 ? f : mir(f);
      const sp = { id: 'bod' + sd, name: `Bodice, ${side}`, chart: gc, grain: sgn * tb, nu: 46, nv: 22, layer: o.cross && sgn < 0 ? 1.1 : 0.5, B: m(lin([inner(yE), yE - 0.4], [outer(yE), yE - 0.4])), T: m(lin([inner(yTb), yTb], [outer(yTb), yTb])), L: m(fnq(inner, yE - 0.4, yTb)), R: m(fnq(outer, yE - 0.4, yTb)) };
      if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); }
      pieces.push(sp);
      const sx = o.cross ? -sgn : sgn, path = haltPath(body, shell, sx, tb, yTb), N = path[path.length - 1], zN = N[2];   // up beside the neck to the nape, a bow there, and long ends down the back
      path.push([N[0] + sx * 3, N[1] + 1.6, zN - 1.1], [N[0] + sx * 6, N[1] + 0.6, zN - 1.3], [N[0] + sx * 3.2, N[1] - 0.8, zN - 1.3], [N[0] + sx * 0.5, N[1] - 0.3, zN - 1.5], [N[0] + sx * 1.4, N[1] - 8, zN - 1.2], [N[0] + sx * 1.9, N[1] - 17, zN - 1.6]);
      pieces.push({ id: 'tie' + sd, name: `Neck tie, ${side}`, ribbon: true, width: 3.2, nv: 70, small: true, path, out: P => P[2] < zN - 0.9 ? [0, 0, -1] : [P[0], 0, P[2]] });
    }
    const zpath = []; for (let i = 0; i <= 10; i++) { const P = shell(PI, lerp(y.hip - 2, yE - 0.4, i / 10)); zpath.push([0, P[1], P[2] - 0.25]); }
    pieces.push({ id: 'zip', name: 'Back zip', kind: 'zip', ribbon: true, width: 2.2, nv: 24, path: zpath, out: () => [0, 0, -1] });
    const ops = [
      { name: 'Gather the bodice halves', machine: 'lock', seam: 'superimposed', bring: ['bodL', 'bodR'], stitch: [{ e: 'bodL.b', in: 0.5 }, { e: 'bodR.b', in: 0.5 }], note: 'Each bodice half is cut much wider at the bottom than the seam it goes into. A row of long stitches along that edge is drawn up, which gathers the cloth into the folds that fan up over the bust.' },
      { name: 'Sew the bodice to the skirt', machine: 'lock', seam: 'superimposed', bring: ['skF'], stitch: [{ e: 'skF.top', in: 0.4 }], note: 'The two gathered halves are set side by side into the top edge of the skirt front, meeting at the centre. Above that seam they are not joined to each other at all: that is the plunge.' },
      { name: 'Side seams', machine: 'lock', seam: 'superimposed', bring: ['skB'], joins: [J('skF.sideL', 'skB.sideL', 0.1), J('skF.sideR', 'skB.sideR', 0.1)], note: 'One run each side from the hem up to the seam under the bust, where the back ends.' },
      { name: 'Set in the back zip', machine: 'lock', seam: 'zip', bring: ['zip'], note: 'The skirt back is slashed down the centre from its top edge to the hip and an invisible zip is set in with a zipper foot. Here the back is one piece and the zip is laid on it.' },
      { name: 'Finish the edges', machine: 'lock', seam: 'hem', stitch: ['skF.hem', 'skB.hem', 'skB.top', 'bodL.l', 'bodL.r', 'bodR.l', 'bodR.r'].map(e => ({ e, in: 0.6 })), note: 'A narrow turned hem at the bottom, along the top of the bare back, and up both edges of each bodice half.' },
      { name: 'Attach the neck ties', machine: 'bartack', seam: 'bartack', caught: ['bodL.t', 'bodR.t'], bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.02], ['tieR', 0.5, 0.02]], note: 'Each bodice half narrows into a long band of the same cloth. The wearer knots the two in a bow behind the neck, and the ends hang down the bare back. That bow is all that holds the bodice up.' },
    ];
    return { pieces, trims: [], ops };
  }

  // Halter crop top: a front that narrows from the side seams up to the neck, a band round the back, and two ties
  // knotted behind the neck. o.high: the front runs right up to the base of the neck. o.gather: the front is
  // gathered into the neck, in folds that fan down from it. o.backH: height of the back band in cm (a narrow one
  // is a tie; the default reaches the underarm).
  function haltertop(body, fit, o = {}) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), base = torsoChart(shell);
    const yHem = Math.min(y.under - 1, y.waist + fit.crop), yS = Math.min(y.armpit - 3, yHem + (o.backH || 99)), yTb = o.high ? y.neck - 2.2 : y.bust + 10, tb = angX(shell, yTb, (o.high ? 4.6 : 6.5) * body.M.chest / 92);
    const fold = (P, th, q) => { const n = outOf(P), r = 0.22 * smooth(yHem + 3, yTb - 1, q) * (0.5 + 0.5 * Math.sin(th * 44)); return [P[0] + n[0] * r, P[1], P[2] + n[2] * r]; };
    const tc = o.gather ? { orient: 1, yq: true, f: (th, q) => fold(base.f(th, q), th, q), f0: (th, q) => fold((base.f0 || base.f)(th, q), th, q) } : base;
    const eTh = q => q <= yS ? H : lerp(H, tb, Math.pow(frac(q, yS, yTb), 0.75)), edge = fnq(eTh, yHem, yTb), fb = (a, b) => [frac(a, yHem, yTb), frac(b, yHem, yTb)];
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: o.gather ? 60 : 24, nv: 26, B: lin([-H, yHem], [H, yHem]), T: lin([-tb, yTb], [tb, yTb]), L: mir(edge), R: edge, segs: { sideR: ['L', ...fb(yHem, yS)], edgeR: ['L', ...fb(yS, yTb)], sideL: ['R', ...fb(yHem, yS)], edgeL: ['R', ...fb(yS, yTb)], hem: ['B', 0, 1], top: ['T', 0, 1] } },
      { id: 'back', name: yS - yHem < 5 ? 'Back tie' : 'Back band', chart: base, grain: PI, nu: 30, nv: 6, B: lin([H, yHem], [3 * H, yHem]), T: lin([H, yS], [3 * H, yS]), L: lin([H, yHem], [H, yS]), R: lin([3 * H, yHem], [3 * H, yS]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } },
    ];
    for (const sgn of [1, -1]) { const path = haltPath(body, shell, sgn, tb * 0.8, yTb), N = path[path.length - 1], zN = N[2];
      path.push([N[0] + sgn * 2.6, N[1] + 1.3, zN - 1], [N[0] + sgn * 5, N[1] + 0.5, zN - 1.2], [N[0] + sgn * 2.7, N[1] - 0.7, zN - 1.2], [N[0] + sgn * 0.4, N[1] - 0.3, zN - 1.4], [N[0] + sgn * 1.3, N[1] - 5, zN - 1.1], [N[0] + sgn * 1.9, N[1] - 11, zN - 0.9]);
      pieces.push({ id: 'tie' + (sgn > 0 ? 'L' : 'R'), name: `Neck tie, ${sgn > 0 ? 'left' : 'right'}`, ribbon: true, width: 1, nv: 60, small: true, fab: { print: 'solid' }, path, out: P => P[2] < zN - 0.8 ? [0, 0, -1] : [P[0], 0, P[2]] }); }
    if (o.meshW) {   // one strip of open mesh down the centre front, the same width in centimetres all the way up; the front is cut in two halves that it joins
      const a = q => Math.min(angX(shell, q, o.meshW / 2), eTh(q) - 0.03), e = fnq(a, yHem, yTb), a0 = a(yHem), a1 = a(yTb);
      pieces.splice(0, 1,
        { id: 'frontL', name: 'Front, left', chart: tc, grain: 0, nu: 14, nv: 26, B: lin([a0, yHem], [H, yHem]), T: lin([a1, yTb], [tb, yTb]), L: e, R: edge, segs: { in: ['L', 0, 1], sideL: ['R', ...fb(yHem, yS)], edgeL: ['R', ...fb(yS, yTb)], hem: ['B', 0, 1], top: ['T', 0, 1] } },
        { id: 'frontR', name: 'Front, right', chart: tc, grain: 0, nu: 14, nv: 26, B: lin([-H, yHem], [-a0, yHem]), T: lin([-tb, yTb], [-a1, yTb]), L: mir(edge), R: mir(e), segs: { in: ['R', 0, 1], sideR: ['L', ...fb(yHem, yS)], edgeR: ['L', ...fb(yS, yTb)], hem: ['B', 0, 1], top: ['T', 0, 1] } },
        { id: 'mesh', name: 'Mesh strip', chart: tc, grain: 0, nu: 8, nv: 26, fab: { print: 'mesh' }, B: lin([-a0, yHem], [a0, yHem]), T: lin([-a1, yTb], [a1, yTb]), L: mir(e), R: e, segs: { inR: ['L', 0, 1], inL: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    }
    const FL = o.meshW ? 'frontL' : 'front', FR = o.meshW ? 'frontR' : 'front', edges = o.meshW ? ['frontL.edgeL', 'frontR.edgeR', 'frontL.top', 'frontR.top', 'mesh.top', 'frontL.hem', 'frontR.hem', 'mesh.hem', 'back.hem', 'back.top'] : ['front.edgeL', 'front.edgeR', 'front.top', 'front.hem', 'back.hem', 'back.top'];
    const ops = [
      ...(o.meshW ? [{ name: 'Set in the mesh strip', machine: 'cover', seam: 'hem', bring: ['frontL', 'frontR', 'mesh'], joins: [J('frontL.in', 'mesh.inL', 0.1), J('frontR.in', 'mesh.inR', 0.1)], note: 'The front is cut as two halves, and a strip of open mesh is set between them with a flat coverstitch, so the two seams lie smooth against the skin.' }] : []),
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', bring: [...new Set([FL, FR]), 'back'], joins: [J(FL + '.sideL', 'back.sideL', 0.15), J(FR + '.sideR', 'back.sideR', 0.15)], note: 'The front is joined to the back at each side. The four-thread overlock stretches with the cloth.' },
      { name: 'Apply elastic to the edges', machine: 'zigzag', seam: 'elastic', stitch: edges.map(e => ({ e, in: 0.25, zig: true })), note: o.gather ? 'Elastic along the slanting edges and the hem keeps the top snug. The top edge is cut wider than the neck and gathered up as it is finished, which makes the folds that fan down the front.' : 'Narrow elastic is stretched slightly and zigzagged to the inside of every edge, so the top grips the body.' },
      { name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: edges.map(e => ({ e, in: 0.7, rows: 2 })), note: 'The elasticated edge is folded under and held by a coverstitch.' },
      { name: 'Attach the neck ties', machine: 'bartack', seam: 'bartack', caught: ['bodL.t', 'bodR.t'], bring: ['tieL', 'tieR'], tacks: [['tieL', 0.5, 0.02], ['tieR', 0.5, 0.02]], note: 'A narrow tube of the cloth is bartacked to each top corner of the front. The wearer knots the two behind the neck; that knot holds the top up.' },
    ];
    return { pieces, trims: [], ops };
  }
