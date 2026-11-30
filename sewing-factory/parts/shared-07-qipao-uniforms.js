  function qipao(body, fit, o = {}) {   // o.v: a plain long-sleeved sheath with a V neck and no collar; o.boat: a wide shallow neck instead of the V; o.backDrop: how low the back is scooped; o.bell: sleeves that flare to the wrist by this many cm; o.notes: its own step notes
    // o.uni: a uniform. Long sleeves, a closure down the centre front (uni.front: 'zip', 'placket' or 'buttons') and trims:
    // uni.collarIn (a dark lining that shows above the collar), uni.panels (two stitched chest panels), uni.epaulettes,
    // uni.belt, uni.tapes (name tapes on the chest: 1 or 2), uni.patch (a badge on the left sleeve), uni.flare (the skirt
    // widens to the hem by this share).
    const U = o.uni, long = o.v || U, y = body.y, H = PI / 2, yHem = Math.max(6, y.waist - fit.length), base = SF.makeShell(body, { ease: fit.ease, loose: 0.12, hangTop: y.waist, full: true });
    const xs = body.sect(y.shoulder).a;
    // uni.pads: shoulder pads, this many cm thick at the shoulder point. They lift the cloth most at the point and not at all
    // beside the neck, so the shoulder line runs nearly level and ends in a square corner, and they carry it a little wider.
    const pad = P => { const t = smooth(xs * 0.3, xs * 0.92, Math.abs(P[0])) * smooth(y.shoulder - 8, y.shoulder - 1, P[1]); return t <= 0 ? P : [P[0] * (1 + 0.035 * t), P[1] + U.pads * t, P[2]]; };
    const shell = U && U.flare ? (th, q) => { const P = base(th, q), k = 1 + U.flare * clamp((y.waist - 2 - q) / (y.waist - 2 - yHem), 0, 1); return [P[0] * k, P[1], P[2] * k]; } : U && U.pads ? (th, q) => pad(base(th, q)) : base, tc = torsoChart(shell);
    let vkT = null;   /* the V edge of uni.vk, solved once */
    const big = Math.max(0, body.M.chest * 0.052 - 4.8), yU = y.armpit - 3.5 - 1.6 * big, yS = y.shoulder + 0.6, yT = y.neck + 0.2, sc = sleeveScoop(body, shell, 0.4 + 0.04 * big, yU, yS),   // a fuller arm needs a deeper, wider armhole
      ynF = U && U.vneck ? (th => { const a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))), vw = U.vw || 0.6 /* uni.vw: how far round the neck the V's top corners lie */, t = a / vw; if (U.vk) { /* uni.vk = [how far from the centre the V's edge meets the collar, in cm]: seen from the front the edge is one straight line from there to the point, so its place on the surface is solved at each height */
          if (!vkT) { const N = 48, qP = yT - 0.4 - U.vneck, qE = yT - 0.4, ce = Math.cos(0.3), se = Math.sin(0.3), hOf = P => P[1] * ce - P[2] * se /* height as seen from a little above, which is how the figure is mostly looked at */, hP = hOf(shell(0, qP)), hE = hOf(shell(0.3, qE)); vkT = []; let last = 0; for (let i = 0; i <= N; i++) { const q = lerp(qP, qE, i / N); let lo = 0, hi = 0.9; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2, P = shell(m, q); if (Math.abs(P[0]) < U.vk[0] * clamp((hOf(P) - hP) / (hE - hP), 0, 1)) lo = m; else hi = m; } last = Math.max(last, (lo + hi) / 2); vkT.push([last, q]); } }
          const N = vkT.length - 1; if (a >= vkT[N][0]) return vkT[N][1];
          let n = 1; while (n < N && vkT[n][0] < a) n++; const A = vkT[n - 1], B = vkT[n]; return lerp(A[1], B[1], clamp((a - A[0]) / Math.max(1e-6, B[0] - A[0]), 0, 1)); } return yT - 0.4 - U.vneck * Math.pow(Math.max(0, 1 - t), 1.12); }) /* uni.vneck: the fronts part in a V this deep below the neck, its two edges nearly straight from the sides of the neck to the point; the collar stands round the back and sides only */ : o.v && !o.boat ? neckFn(yT, fit.neck, 10) : neckFn(yT, U || o.mock ? 0.5 : 2.2, 1.5),   /* a uniform's neckline sits right up under the collar, so no skin shows between them */
      ynB = neckFn(yT, o.backDrop ?? 1.0, o.backDrop ? 1.1 : 2);
    const fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], sg = (a, b) => ({ ['side' + a]: ['L', ...fr(yHem, yU)], ['arm' + a]: ['L', ...fr(yU, yS)], ['sh' + a]: ['L', ...fr(yS, yT)], ['side' + b]: ['R', ...fr(yHem, yU)], ['arm' + b]: ['R', ...fr(yU, yS)], ['sh' + b]: ['R', ...fr(yS, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] });
    const sideF = fnq(q => H - sc(q), yHem, yT), sideB = fnq(q => H + sc(q), yHem, yT);
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: 22, nv: 44, B: o.hemPoint ? fnp(-H, H, th => yHem - o.hemPoint * Math.pow(Math.max(0, 1 - Math.abs(th) / 0.95), 1.2)) /* o.hemPoint: the front hem dips to a point at the centre, by this many cm */ : lin([-H, yHem], [H, yHem]), T: fnp(-H, H, ynF), L: mir(sideF), R: sideF, segs: sg('R', 'L') },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: 22, nv: 44, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, ynB), L: sideB, R: mir(sideB, PI), segs: sg('L', 'R') },
    ];
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d);
      const tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS))), tEnd = Math.min(tU + fit.sleeve, body.armLen - 1.5);
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + (o.v ? lerp(1.9, 0.7, smooth(1, 20, t)) : U ? lerp(1.7, U.cuffs ? 1.9 : 0.9, smooth(1, 22, t)) : 1.6) + (o.bell || 0) * Math.pow(smooth(o.bellLast ? tEnd - o.bellLast : 16, tEnd, t), 1.5) /* o.bellLast: the flare is only in the last so many cm, at the cuff */, rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU), ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);
      const hole = u => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); const P = shell(sgn * (H - 1.22 * sc(q) * Math.sign(Math.sin(a))), q), n = outOf(P); return [P[0] + n[0] * 0.5, P[1], P[2] + n[2] * 0.5]; };
      pieces.push({ id: 'sleeve' + s, name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: ac, grain: 0, nu: 22, nv: long ? 26 : 12, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); } /* the garment's surface inside the armhole: k = 1 is the armhole edge, 0 its middle line */, depth: long ? 0.16 : 0.5 } });   /* depth is a share of the sleeve's length */
      /* U.cuffs: a turned-back cuff of that depth. It is sewn to the sleeve end and folded up over the sleeve, so it meets the sleeve at the fold and stands a little off it higher up. */
      if (U && U.cuffs) { const t1 = tEnd + 0.12, t0 = tEnd - U.cuffs, rc = t => rg(Math.min(t, tEnd)) + 0.12 + 0.3 * smooth(tEnd, tEnd - 0.45, t) + 0.06 * clamp((tEnd - t) / U.cuffs, 0, 1);   /* pressed flat: a sharp fold, then barely a leather's thickness off the sleeve */
        pieces.push({ id: 'cuff' + s, name: `Turned-back cuff, ${sgn > 0 ? 'left' : 'right'}`, chart: armChart(body, rc, sgn), grain: 0, nu: 22, nv: 6, B: lin([-PI, t1], [PI, t1]), T: lin([-PI, t0], [PI, t0]), L: lin([-PI, t1], [-PI, t0]), R: lin([PI, t1], [PI, t0]) }); }
      if (U && U.patch && sgn > 0) { const t0 = tU + 4.5, t1 = tU + 11, w = 0.52, pc = armChart(body, t => rg(t) + 0.35, sgn), bow = (p0, d) => u => [p0 + d * Math.sin(PI * u), lerp(t1, t0, u)];
        pieces.push({ id: 'patch', name: 'Sleeve badge', chart: pc, grain: 0, nu: 8, nv: 8, fab: U.patch, small: true, B: lin([-w, t1], [w, t1]), T: lin([-w, t0], [w, t0]), L: bow(-w, -0.12), R: bow(w, 0.12) }); }
    }
    // o.mock: a low, closed band round the neck on the V-less form; o.noZip: stretch cloth, so no side zip; o.under: a bandeau of this fabric worn under the garment
    const c0 = U && U.vneck ? (U.vk ? (ynF(0), vkT[vkT.length - 1][0]) : U.vw ? U.vw : 0.72) : o.mock || (U && U.closed) ? 0 : 0.06, c1 = U && U.vneck ? TAU - (U.vk ? (ynF(0), vkT[vkT.length - 1][0]) : U.vw ? U.vw : 0.72) : o.mock || (U && U.closed) ? TAU : TAU - 0.06, yc0 = y.neck - (U || o.mock ? 2 : 0.6), yc1 = y.neck + (U && U.collarH ? U.collarH /* uni.collarH: how far the collar stands above the base of the neck */ : o.rib ? 0.5 : o.mock ? 2 : 3);   /* o.rib: the band is a flat rib in this fabric, lying round the base of the neck */
    const cSl = U && U.vw ? 0.3 : 0;   /* with the narrow V the collar's two ends lean apart, carrying the V's edges on up to the collar's top */
    if (U && U.hood) {   // uni.hood: a hood worn up in place of the collar, a loose shell round the head that is open round the face
      const hs = (body.M.head ?? 100) / 100, hr = (body.M.height - y.chin) / 2, hc = [0, y.chin - 1.5 + (hr * 0.98 + 1.5) * hs, 0.3 + 0.5 * hs], R3 = [hr * 0.76 * hs + 3, hr * 1.04 * hs + 2.8, hr * 0.9 * hs + 3];
      const ball3 = (th, lat) => [hc[0] + R3[0] * Math.cos(lat) * Math.sin(th), hc[1] + R3[1] * Math.sin(lat), hc[2] + R3[2] * Math.cos(lat) * Math.cos(th)];
      const hood = { orient: 1, f(th, sv) { const B = shell(th, Math.cos(th) > 0 ? ynF(th) : ynB(th)); if (sv <= 0.24) return lerp3(B, ball3(th, -0.8), smooth(0, 0.24, sv)); return ball3(th, lerp(-0.8, PI / 2, (sv - 0.24) / 0.76)); } };
      const open = sv => 0.05 + 1.0 * smooth(0.16, 0.34, sv) * (1 - smooth(0.66, 0.84, sv));
      pieces.push({ id: 'hood', name: 'Hood', chart: hood, grain: PI, nu: 44, nv: 30, layer: 0.6, B: lin([open(0), 0], [TAU - open(0), 0]), T: lin([open(1), 1], [TAU - open(1), 1]), L: sv => [open(sv), sv], R: sv => [TAU - open(sv), sv] });
    }
    if ((!o.v || o.mock) && !(U && U.hood)) pieces.push({ id: 'collar', name: o.rib ? 'Neck rib' : o.mock ? 'Mock neck' : 'Mandarin collar', ...(o.rib ? { fab: o.rib } : {}), chart: (cs => U && U.vw ? torsoChart((th, q) => lerp3(shell(th, q), cs(th, q), smooth(yc0 + 0.3, yc0 + 3, q))) /* with the narrow V the collar's foot stands on the jacket itself and only its top closes in on the neck, so its ends carry the V's edges straight on up */ : torsoChart(cs))(SF.makeShell(body, { ease: o.rib ? Math.max(0.8, (fit.ease || 0.8) + 0.25) : 0.8, loose: 0 })), grain: PI, nu: 36, nv: U && U.vw ? 8 : 3, layer: 1, rot: true, B: lin([c0, yc0], [c1, yc0]), T: lin([c0 + cSl, yc1], [c1 - cSl, yc1]), L: lin([c0, yc0], [c0 + cSl, yc1]), R: lin([c1, yc0], [c1 - cSl, yc1]) });
    const P = shell(0.02, y.neck - 1.2), trims = long ? [] : [button('knot', 'front', [P[0], P[1], P[2] + 0.5], [0, 0, 1], 0.7, 'sewn')];
    const extra = [], btns = [], lift = (th, q, d) => { const Q = shell(th, q), n = outOf(Q); return [Q[0] + n[0] * d, Q[1], Q[2] + n[2] * d]; };
    let btnQ = [], plTop = null;   /* the heights of a single column of front buttons, for the buttonholes */
    let zipV0 = 0.02;   /* how far up the front the zip starts, as a share of its height */
    if (U) {
      const yN = ynF(0) - 0.3;
      if (U.front === 'zip') { const zp = [], zEnd = U.zipTo ? Math.max(yHem + 2, U.zipTo) : yHem + 2; zipV0 = clamp((zEnd - yHem) / Math.max(1, ynF(0) - yHem), 0.02, 0.9); for (let i = 0; i <= 16; i++) { const Q = shell(0, lerp(zEnd, yN, i / 16)); zp.push([0, Q[1], Q[2] + 0.5]); } pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', ribbon: true, width: 2.2, nv: 40, path: zp, out: () => [0, 0, 1] }); }
      else { const a = q => angX(shell, q, U.buttons && U.buttons.cols === 2 ? (U.buttons.gap || 4.5) + 2.2 : 1.7), e = fnq(a, yHem, yN);
        // With a V neck the fronts lap: the wearer's right front lies on top, and its edge is the V's own edge carried on
        // across the centre and down beside the buttons. So this strip is higher on that side and lower on the other.
        const yL = U.vneck ? Math.min(ynF(-a(yN)) - 0.3, yN + 3) /* with a steep V the overlap's top is kept shallow, or it would climb far up one edge of the V and hide it */ : yN, yR = U.vneck ? 2 * yN - yL : yN;
        plTop = u => lerp(yL, yR, u);
        pieces.push({ id: 'placket', name: U.vneck ? 'Front overlap' : 'Front placket', chart: tc, grain: 0, nu: 4, nv: 44, layer: 0.6, B: lin([-a(yHem), yHem], [a(yHem), yHem]), T: lin([-a(yL), yL], [a(yR), yR]), L: mir(fnq(a, yHem, yL)), R: fnq(a, yHem, yR) }); }
      if (U.front === 'buttons') {   // uni.buttons: { n, cols, q0, q1, r, style, gap }: how many in each column, one or two columns, from which height to which, their size and kind, and how far apart the two columns are
        const Bn = U.buttons, qs = Bn && Bn.qs ? Bn.qs /* buttons.qs: their heights given one by one */ : Bn ? Array.from({ length: Bn.n }, (_, i) => lerp(Bn.q0, Bn.q1, Bn.n > 1 ? i / (Bn.n - 1) : 0)) : [y.neck - 3.2, y.bust + 1, y.waist + 1, y.waist - (y.waist - yHem) * 0.45];
        if (!(Bn && Bn.cols === 2)) btnQ = qs;
        for (const sg of Bn && Bn.cols === 2 ? [1, -1] : [0]) qs.forEach((q, i) => { const Q = sg ? lift(sg * angX(shell, q, Bn.gap || 4.5), q, 0.75) : (() => { const C = shell(0, q); return [0, C[1], C[2] + 0.75]; })(), id = 'btn' + (sg < 0 ? 'R' : sg > 0 ? 'L' : '') + (i + 1); btns.push(id); trims.push(button(id, sg ? 'front' : 'placket', Q, [0, 0, 1], Bn ? Bn.r : 0.8, Bn ? Bn.style : 'dark')); });
      }
      if (U.collarIn) { pieces.push({ id: 'collarIn', name: 'Collar lining', chart: torsoChart(SF.makeShell(body, { ease: 0.45, loose: 0 })), grain: PI, nu: 36, nv: 3, layer: 0.5, rot: true, fab: U.collarIn, B: lin([0, yc0], [TAU, yc0]), T: lin([0, yc1 + 0.9], [TAU, yc1 + 0.9]), L: lin([0, yc0], [0, yc1 + 0.9]), R: lin([TAU, yc0], [TAU, yc1 + 0.9]) }); extra.push('collarIn'); }
      if (U.panels) for (const sgn of [1, -1]) { const id = 'panel' + (sgn > 0 ? 'L' : 'R'), a0 = sgn > 0 ? 0.13 : -0.8, a1 = sgn > 0 ? 0.8 : -0.13, q0 = y.under - 2.5, q1 = y.bust + 5.5;
        pieces.push({ id, name: `Chest panel, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: (a0 + a1) / 2, nu: 10, nv: 10, layer: 0.6, B: lin([a0, q0], [a1, q0]), T: lin([a0, q1], [a1, q1]), L: lin([a0, q0], [a0, q1]), R: lin([a1, q0], [a1, q1]) }); extra.push(id); }
      if (U.tapes) for (const sgn of U.tapes > 1 ? [1, -1] : [1]) { const id = 'tape' + (sgn > 0 ? 'L' : 'R'), a0 = sgn > 0 ? 0.2 : -0.66, a1 = sgn > 0 ? 0.66 : -0.2, q0 = y.bust + 5.2, q1 = q0 + 1.3;
        pieces.push({ id, name: `Name tape, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: (a0 + a1) / 2, nu: 6, nv: 2, layer: 0.7, small: true, fab: U.dark, B: lin([a0, q0], [a1, q0]), T: lin([a0, q1], [a1, q1]), L: lin([a0, q0], [a0, q1]), R: lin([a1, q0], [a1, q1]) }); extra.push(id); }
      if (U.epaulettes) for (const sgn of [1, -1]) { const id = 'epaulette' + (sgn > 0 ? 'L' : 'R'), path = []; for (let i = 0; i <= 8; i++) { const Q = shell(sgn * H, lerp(y.shoulder + 0.2, lerp(y.shoulder, y.neck, 0.78), i / 8)); path.push([Q[0], Q[1] + 0.55, Q[2]]); }
        pieces.push({ id, name: `Epaulette, ${sgn > 0 ? 'left' : 'right'}`, ribbon: true, width: U.epaulettes, nv: 16, small: true, fab: U.dark, path, out: () => [0, 1, 0] }); extra.push(id); }
      if (U.belt) { const path = []; for (let i = 0; i <= 64; i++) path.push(lift(-PI + TAU * i / 64, y.waist, 0.8)); pieces.push({ id: 'belt', name: 'Belt', ribbon: true, width: U.belt, nv: 96, small: true, fab: U.dark, path }); extra.push('belt');
        const Q = lift(0, y.waist, 1.1); trims.push(button('buckle', 'belt', Q, [0, 0, 1], 1.7, 'tack')); extra.push('buckle'); }
      if (U.patch) extra.push('patch');
    }
    const zb = y.hip - 2, zpath = []; for (let i = 0; i <= 10; i++) { const Q = shell(-H, lerp(zb, yU - 1, i / 10)), n = outOf(Q); zpath.push([Q[0] + n[0] * 0.4, Q[1], Q[2] + n[2] * 0.4]); }
    if (o.under) { const q0 = y.under - 1, q1 = y.bust + 5.5; pieces.push({ id: 'bandeau', name: 'Bandeau', chart: torsoChart(SF.makeShell(body, { ease: 0.4, loose: 0 })), grain: PI, nu: 40, nv: 6, layer: -0.1, rot: true, fab: o.under, B: lin([0, q0], [TAU, q0]), T: lin([0, q1], [TAU, q1]), L: lin([0, q0], [0, q1]), R: lin([TAU, q0], [TAU, q1]) }); }
    if (!U && !o.noZip) pieces.push({ id: 'zip', name: 'Side zip', kind: 'zip', ribbon: true, width: 2, nv: 24, path: zpath });
    const ops = [
      { name: 'Overlock the raw edges', machine: 'overlock3', seam: 'edge', stitch: ['front.sideL', 'front.sideR', 'back.sideL', 'back.sideR'].map(e => ({ e, in: 0.2 })), note: 'Satin frays badly. Every seam edge is trimmed and wrapped by a three-thread overlock before the seams are sewn.' },
      { name: 'Shoulder seams', machine: 'lock', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], bring: ['front', 'back'], note: 'A plain lockstitch seam with a fine needle; satin shows every needle mark, so nothing is unpicked.' },
      { name: 'Attach the mandarin collar', machine: 'lock', seam: 'superimposed', stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.3 }], note: 'A stiffened band standing up round the neck, its front corners rounded, meeting edge to edge at the throat.' },
      { name: 'Set in the sleeves', machine: 'lock', seam: 'superimposed', joins: [J('sleeveL.cap', 'front.armL+back.armL', 0.3), J('sleeveR.cap', 'front.armR+back.armR', 0.3)], note: 'Short cap sleeves, set in flat.' },
      { name: 'Left side and underarm seam', machine: 'lock', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.1), J('sleeveL.underA', 'sleeveL.underB')], note: 'One side is closed from hem to sleeve end. A traditional qipao leaves the lower part of this seam open as a slit; here it is closed.' },
      { name: 'Right side seam with the zip', machine: 'lock', seam: 'zip', bring: ['zip'], joins: [J('front.sideR', 'back.sideR', 0.1), J('sleeveR.underA', 'sleeveR.underB')], note: 'The other side takes an invisible zip from hip to underarm, sewn with a zipper foot. It replaces the row of knot buttons a hand-made qipao closes with.' },
      { name: 'Hem the skirt and sleeves', machine: 'lock', seam: 'hem', stitch: ['front.hem', 'back.hem', 'sleeveL.wrist', 'sleeveR.wrist'].map(e => ({ e, in: 1 })), note: 'A narrow turned hem.' },
      { name: 'Sew on the knot button', machine: 'buttonsew', seam: 'button', bring: ['knot'], note: 'A single knotted button and loop close the collar at the throat.' },
    ];
    // Front and back can be cut as lengthwise panels (see the comments inside). `which`: the pieces to cut; `inside`: plain
    // seams, pressed open and topstitched (otherwise the seams stand on the outside); `openFront`: the centre front is the
    // garment's opening, so the two centre panels are not joined there.
    const cutPanels = (keep, which = ['front', 'back'], inside = false, openFront = false, line = null, shAt = 0.5) => {   /* shAt: where along the shoulder the seam ends, 0 at the sleeve, 1 at the neck */   // line: the seam's own course, as [share of the width in from the side, share of the height] points
        // Front and back really are four panels each: a centre and a side panel on each side, cut along the lines the seams
        // follow. Each is a part of the one-piece front or back, so the four fit together exactly and can each take their own cloth.
        const vU = frac(yU, yHem, yT), vSh = frac(yS, yHem, yT), vS = lerp(vSh, 1, shAt), K = typeof line === 'function' ? null : line ? line.map(([u, v]) => [u, v * vS]) : [[0.31, 0], [0.3, 0.45 * vS], [0.22, 0.77 * vS], [0, vS]], kk = 0.8;
        const cu = v => { if (!K) return line(v, vS);   /* line may also be a function of the height, for a seam that is not a fixed share of the width */
          let n = 1; while (n < K.length - 1 && K[n][1] < v) n++; const A = K[n - 1], B = K[n]; return lerp(A[0], B[0], clamp((v - A[1]) / (B[1] - A[1]), 0, 1)); };
        /* uni.backSlit: the centre back seam is left open over a stretch, and its two edges stand apart there */
        const slitU = U && U.backSlit ? v => { const q = lerp(yHem, yT, v), [q0, q1] = U.backSlit.q; if (q <= q0 || q >= q1) return 0; const P = shell(PI, q), w = Math.max(0.2, H - sc(q)); return 0.5 * (U.backSlit.gap * Math.pow(Math.sin(PI * (q - q0) / (q1 - q0)), 0.6) / Math.hypot(P[0], P[2])) / w; } : null;
        const veeOn = !!(U && U.vk);   /* read here, because inside the panel maker U is the left-right mirror, not the options */
        const split = (pid, word, low, grain) => {   // low: which side of the wearer lies at the low-u edge of this piece
          const fp = pieces.find(p => p.id === pid), c00 = fp.B(0), c10 = fp.B(1), c01 = fp.T(0), c11 = fp.T(1);
          const F = (u, v) => { const b = fp.B(u), t = fp.T(u), l = fp.L(v), r = fp.R(v); return [0, 1].map(k => (1 - v) * b[k] + v * t[k] + (1 - u) * l[k] + u * r[k] - ((1 - u) * (1 - v) * c00[k] + u * (1 - v) * c10[k] + (1 - u) * v * c01[k] + u * v * c11[k])); };
          const mk = sg => { const U = u => sg > 0 ? u : 1 - u, s = sg > 0 ? low : (low === 'R' ? 'L' : 'R'), side2 = s === 'R' ? 'right' : 'left', a = sg > 0 ? 'L' : 'R', bq = sg > 0 ? 'R' : 'L';
            const oB = t => F(U(lerp(0, cu(0), t)), 0), oE = v => F(U(0), v * vS), oC = v => F(U(cu(v * vS)), v * vS), oT = () => F(U(0), vS);
            const iB = t => F(U(lerp(cu(0), 0.5, t)), 0), iT = t => F(U(lerp(0, 0.5, t)), 1), iC = t => t < kk ? F(U(cu(t / kk * vS)), t / kk * vS) : F(U(0), lerp(vS, 1, (t - kk) / (1 - kk))), iM = shAt === 0.5 ? v => F(0.5, v) : t => { const vv = t < kk ? t / kk * vS : lerp(vS, 1, (t - kk) / (1 - kk)); return F(U(0.5 - (pid === 'back' && slitU ? slitU(vv) : 0)), vv); } /* the centre edge keeps level with the cut edge, so the panel is not sheared when the seam ends high on the shoulder */, rev = f => t => f(1 - t);
            /* A deep, narrow V cannot be the panel's top edge: a patch with that for a top folds over itself below it. So with uni.vk the
               V's edge is part of the panel's centre edge (centre front up to the point, then on up the V), and only the level stretch of
               the neck from the V's corner to the seam is its top. */
            const vee = pid === 'front' && veeOn && !K, vTop = vee ? (ynF(0), vkT[vkT.length - 1][0]) : 0, tP = 0.54;
            const uV = vee ? (() => { let lo = 0, hi = 0.5; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (Math.abs(fp.T(m)[0]) > vTop) lo = m; else hi = m; } return (lo + hi) / 2; })() : 0;
            const vT = t => F(U(lerp(0, uV, t)), 1), vM = t => t < tP ? F(0.5, t / tP) : F(U(lerp(0.5, uV, (t - tP) / (1 - tP))), 1);
            return [{ id: pid + s + 'o', name: `${word} side panel, ${side2}`, chart: tc, grain, nu: 8, nv: K ? 40 : 132, B: sg > 0 ? oB : rev(oB), T: oT, [a]: oE, [bq]: oC, segs: { ['side' + s]: [a, 0, vU / vS], ['arm' + s]: [a, vU / vS, vSh / vS], ['sh' + s]: [a, vSh / vS, 1], in: [bq, 0, 1], hem: ['B', 0, 1] } },
              vee ? { id: pid + s + 'i', name: `${word} centre panel, ${side2}`, chart: tc, grain, nu: 28, nv: 165, B: sg > 0 ? iB : rev(iB), T: sg > 0 ? vT : rev(vT), [a]: iC, [bq]: vM, segs: { in: [a, 0, kk], ['sh' + s]: [a, kk, 1], cf: [bq, 0, tP], vee: [bq, tP, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] } }
              : { id: pid + s + 'i', name: `${word} centre panel, ${side2}`, chart: tc, grain, nu: K ? 10 : 28, nv: K ? 44 : 165 /* a seam that turns sharply near the shoulder needs rows close enough to follow it, and the two panels' rows must meet: 165 × 0.8 = 132 */, B: sg > 0 ? iB : rev(iB), T: sg > 0 ? iT : rev(iT), [a]: iC, [bq]: iM, segs: { in: [a, 0, kk], ['sh' + s]: [a, kk, 1], cf: [bq, 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] } }]; };
          pieces.splice(pieces.indexOf(fp), 1, ...mk(1), ...mk(-1));
        };
        if (which.includes('front')) split('front', 'Front', 'R', 0); if (which.includes('back')) split('back', 'Back', 'L', PI);
        const MAP = { sideR: ['Ro'], armR: ['Ro'], shR: ['Ro', 'Ri'], sideL: ['Lo'], armL: ['Lo'], shL: ['Lo', 'Li'], hem: ['Ro', 'Ri', 'Li', 'Lo'], neck: ['Ri', 'Li'] }, four = pid => ['Ro', 'Ri', 'Li', 'Lo'].map(x => pid + x), cut2 = e => which.includes(e[0]);
        const mv = e => cut2(e) && MAP[e[1]] ? MAP[e[1]].map(x => [e[0] + x, e[1]]) : [e];
        for (const q of keep) {
          if (q.joins) for (const jn of q.joins) { jn.a = jn.a.flatMap(mv); jn.b = jn.b.flatMap(mv); }
          if (q.stitch) q.stitch = q.stitch.flatMap(st => st.e && cut2(st.e.split('.')) ? mv(st.e.split('.')).map(e => ({ ...st, e: e.join('.') })) : [st]);
          if (q.bring) q.bring = q.bring.flatMap(x => which.includes(x) ? four(x) : [x]);
        }
        if (inside) keep.splice(1, 0, { name: 'Join the panels', machine: 'lock', seam: 'superimposed', bring: which.flatMap(four), joins: which.flatMap(p => [J(p + 'Ro.in', p + 'Ri.in', 0.2), J(p + 'Lo.in', p + 'Li.in', 0.2), ...(openFront && p === 'front' ? [] : [J(p + 'Ri.cf', p + 'Li.cf', 0.2)])]), stitch: which.flatMap(p => [p + 'Ro.in', p + 'Ri.in', p + 'Lo.in', p + 'Li.in']).map(e => ({ e, in: 0.45 })), note: 'Each front is cut as two lengthwise panels, a centre and a side panel, along a line from the shoulder over the fullest part of the bust to the hem. That seam does the shaping a dart would: the two edges are cut to different curves and sewn together. It is pressed open and topstitched on both sides, which also holds the allowances flat.' });
        else keep.splice(1, 0, { name: 'Join the panels, seams outside', machine: 'overlock3', seam: 'edge', bring: [...four('front'), ...four('back')], joins: ['front', 'back'].flatMap(p => [J(p + 'Ro.in', p + 'Ri.in', 0.2), J(p + 'Lo.in', p + 'Li.in', 0.2), J(p + 'Ri.cf', p + 'Li.cf', 0.2)]), stitch: ['front', 'back'].flatMap(p => [p + 'Ro.in', p + 'Lo.in', p + 'Ri.cf']).map(e => ({ e, in: 0.15, zig: true })), note: 'The front is cut as four lengthwise panels, a centre and a side panel each side, and the back the same way. They are joined wrong sides together on the overlock, so the seam allowances, wrapped in contrast thread, stand on the outside. The cloth is stretched as it is fed, which makes each ridge ripple.' });
    };
    if (U) {
      const keep = ops.filter(q => !/knot/.test(q.name)), set = (name, patch) => Object.assign(keep.find(q => q.name === name), patch);
      set('Overlock the raw edges', { note: 'Every seam edge is trimmed and wrapped by a three-thread overlock before the seams are sewn, so the cloth cannot fray inside the garment.' });
      set('Shoulder seams', { note: 'A plain lockstitch seam, pressed open.' });
      if (U.hood) set('Attach the mandarin collar', { name: 'Attach the hood', bring: ['hood'], stitch: [{ e: 'hood.b', in: 0.4 }, { e: 'hood.l', in: 0.5 }, { e: 'hood.r', in: 0.5 }], note: 'The hood is made up first, two halves joined over the crown, then sewn round the neckline. Its face edge is bound. It is shown worn up.' });
      else set('Attach the mandarin collar', { name: 'Attach the stand collar', note: `A stiffened band standing up round the neck, open at the throat.${U.collarIn ? ' A lining of dark cloth is cut a little taller than the collar, so a narrow dark rim shows above its edge.' : ''}`, ...(U.collarIn ? { bring: ['collarIn'] } : {}) });
      set('Set in the sleeves', { note: (fit.sleeve >= body.armLen - 12 ? 'Long close sleeves' : fit.sleeve >= body.armLen * 0.38 ? 'Three-quarter sleeves' : 'Short sleeves') + ', set in flat.' });
      set('Left side and underarm seam', { note: 'One side is closed from hem to wrist.' });
      set('Right side seam with the zip', { name: 'Right side and underarm seam', seam: 'superimposed', bring: [], note: 'The other side is closed the same way. The garment opens down the front, so neither side seam needs a zip.' });
      keep.push(U.front === 'zip' ? { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], ...(pieces.some(p => p.id === 'front') ? { stitch: [-0.02, 0.02].map(du => ({ p: 'front', uv: [[0.5 + du, zipV0], [0.5 + du, 0.985]] })) } : {}), note: 'The front is slashed down the centre from the neck to the hem and a zip is set into the slash with a zipper foot. Here the front is one piece and the zip is laid on it.' }
        : { name: U.front === 'buttons' ? 'Make the front placket' : 'Make the hidden placket', machine: 'lock', seam: 'superimposed', lay: true, bring: ['placket'], stitch: [{ e: 'placket.l', in: 0.3 }, { e: 'placket.r', in: 0.3 }], note: U.front === 'buttons' ? 'A doubled strip down the centre front, topstitched along both edges. It carries the buttonholes; the buttons sit on the edge under it. Here the front is one piece and the placket is laid on it.' : 'A doubled strip down the centre front, topstitched along both edges. The closure is hidden behind it, so the front shows no buttons or zip at all. Here the front is one piece and the placket is laid on it.' });
      if (btns.length) keep.push({ name: 'Sew on the buttons', machine: 'buttonsew', seam: 'button', bring: btns, note: 'A single-thread chainstitch through the holes, about 16 stitches for each button, then the thread is cut.' });
      if (extra.length) keep.push({ name: 'Attach the trims', machine: 'lock', seam: 'topstitch', bring: extra, stitch: U.panels ? ['panelL', 'panelR'].flatMap(p => ['l', 'r', 'b', 't'].map(e => ({ e: p + '.' + e, in: 0.35 }))) : [],
        note: [U.panels ? 'A flat panel is topstitched on each side of the chest, its edges turned under.' : '', U.epaulettes ? 'A dark strap lies along each shoulder, stitched down at the neck end and at the shoulder point.' : '', U.tapes ? 'A woven tape is stitched to the chest above the bust.' : '', U.patch ? 'A badge is stitched to the upper sleeve.' : '', U.belt ? 'The belt is separate: it is worn over the finished garment and closes with a buckle.' : ''].filter(Boolean).join(' ') });
      if (U.vneck) { const pl = keep.find(q => /placket/.test(q.name)); if (pl) Object.assign(pl, { name: 'Lap the fronts', stitch: [{ e: 'placket.r', in: 0.3 }, { e: 'placket.r', in: 0.9 }, { e: 'placket.t', in: 0.3 }], caught: [...(pl.caught || []), 'placket.l'], note: 'The fronts do not meet edge to edge: the right front is cut wider and laps over the left, so its edge lies beside the buttons, not on them. That edge is the V of the neck carried on across the centre and down to the hem; it is turned in over a facing and topstitched twice. The left front runs on behind it and carries the buttons. Here the fronts are cut to the centre and the overlap is laid on as its own strip.' }); }
      /* a uniform's collar is open at the front: its two short ends are turned in and stitched shut with the collar itself */
      { const co = keep.find(q => /collar/i.test(q.name)); if (co && pieces.some(q => q.id === 'collar')) co.caught = [...new Set([...(co.caught || []), 'collar.l', 'collar.r'])]; }
      if (U.cuffs) { const hem = keep.findIndex(q => (q.stitch || []).some(t => /^sleeve[LR]\.wrist$/.test(t.e || t)));
        if (hem >= 0) { const q = keep[hem]; q.stitch = q.stitch.filter(t => !/^sleeve[LR]\.wrist$/.test(t.e || t)); if (/sleeves/.test(q.name)) { q.name = 'Hem the jacket'; } }
        keep.splice(hem < 0 ? keep.length : hem + 1, 0, { name: 'Make the cuffs and turn them back', machine: 'lock', seam: 'superimposed', bring: ['cuffL', 'cuffR'], joins: ['L', 'R'].flatMap(c => [J(`cuff${c}.l`, `cuff${c}.r`), J(`cuff${c}.b`, `sleeve${c}.wrist`, 0.2)]), stitch: ['L', 'R'].map(c => ({ e: `cuff${c}.t`, in: 0.4 })), note: 'Each cuff is a band closed into a ring, faced, and sewn to the end of the sleeve with its right side against the sleeve\'s inside. Folded up, it lies on the outside of the sleeve with its right side showing, and the seam is hidden in the fold. A row of stitching holds its free edge.' }); }
      if (U.vneck && btnQ.length && plTop) {   // a buttonhole for each button, cut across the overlap: a pull on the front then draws the button to the end of its hole, not out of it
        const top = plTop(0.1), at = keep.findIndex(q => /Sew on the buttons/.test(q.name));
        keep.splice(at < 0 ? keep.length : at, 0, { name: 'Buttonholes', machine: 'buttonhole', seam: 'buttonhole', holes: btnQ.map(q => ['placket', 0.1, clamp((q - yHem) / (top - yHem), 0.02, 0.98), 0, 1.5]), note: 'The holes lie across the overlap, each starting at its button and running back from the front edge. A buttonhole cut this way holds a close-fitting jacket shut: the strain on the front pulls the button to the end of the hole. The machine sews a dense bead round the slot and a knife cuts it; in leather the bead is sewn with a longer stitch, so the holes do not perforate the skin.' }); }
      if (U.princess) { const fLow = [[0.36, 0], [0.385, 0.3], [0.4, 0.46], [0.408, 0.58], [0.385, 0.68], [0.3, 0.8], [0.14, 0.93], [0, 1]];
        /* With a V neck the seam turns at the height of the V's point and from there runs parallel to the V's edge, up to the shoulder. */
        const yJ = U.seamAt ? yT - U.seamAt /* uni.seamAt: how far below the neck the front seam turns towards the shoulder */ : U.vneck ? ynF(0) - 0.3 - U.vneck * 0.3 : 0, fV = (v, vS) => { const q = lerp(yHem, yT, v), w = Math.max(0.2, H - sc(q)), s = v / vS, lo = t => { let n = 1; while (n < 4 && fLow[n][1] < t) n++; const A = fLow[n - 1], B = fLow[Math.min(n, 3)]; return lerp(A[0], B[0], clamp((t - A[1]) / Math.max(1e-6, B[1] - A[1]), 0, 1)); };
          const sJ = frac(yJ, yHem, yT) / vS, aJ = (1 - 2 * lo(Math.min(s, sJ))) * Math.max(0.2, H - sc(Math.min(q, yJ))), a = aJ + Math.max(0, q - yJ) * 0.87 * (U.seamLean || U.vw || 0.6) / U.vneck * smooth(yJ - 2, yJ + 4, q);
          return clamp(0.5 * (1 - a / w), 0.02, 0.5) * (1 - smooth(0.95, 1, s)); };
        if (U.vneck) cutPanels(keep, ['front'], true, true, fV, U.seamSh || 0.97); else cutPanels(keep, ['front'], true, true, fLow);   /* nearly straight up from the hem, close beside the buttons, over the bust point, then out to the shoulder */ const pl = keep.find(q => /placket|Lap the fronts/.test(q.name)); if (pl) { pl.caught = [...(pl.caught || []), 'frontRi.cf', 'frontLi.cf']; if (U.vk) pl.stitch = [...(pl.stitch || []), { e: 'frontRi.vee', in: 0.35 }, { e: 'frontLi.vee', in: 0.35 }]; }
        /* uni.backSeams: the back in four panels too, so it carries three seams: one down the centre and one each side, from the shoulder to the hem */
        const bsD = 0.5 * Math.abs(shell(H, y.waist)[0]);   /* how far each back side seam lies from the centre back: half of the half-width at the waist */
        if (U.backSeams) { const fr = keep.find(q => q.name === 'Join the panels'); if (fr) fr.name = 'Join the front panels';
          /* each side seam keeps one distance from the centre back all the way up, so the three seams run parallel; only at the very top does it turn onto the shoulder */
          cutPanels(keep, ['back'], true, false, (v, vS) => { const q = lerp(yHem, yT, v), w = Math.max(0.2, H - sc(q)), s = v / vS, half = Math.max(4, Math.abs(shell(H, Math.min(q, yU))[0])), a = Math.asin(clamp(bsD / half, 0, 0.95)), u = 0.5 * (1 - a / w); return Math.max(0, u) * (1 - smooth(0.975, 1, s)); }, 0.97);
          const bk = keep.find(q => q.name === 'Join the panels'); if (bk) { bk.name = 'Join the back panels'; bk.stitch = [...bk.stitch, { e: 'backRi.cf', in: 0.45 }, { e: 'backLi.cf', in: 0.45 }];
            bk.note = 'The back is cut as four lengthwise panels. The centre back seam is curved in at the waist and out again over the seat; the seam each side runs from the shoulder over the shoulder blade to the hem. Together they shape the back to the body with no darts. Each seam is pressed open and topstitched on both sides.'; }
          if (U.backSlit) { const [q0, q1] = U.backSlit.q, rB = q => { const P = shell(PI, q); return Math.hypot(P[0], P[2]); }, aw = (d, q) => d / rB(q), wU = 2.6, hT = 2, wT = 1.15;
            pieces.push({ id: 'slitUnder', name: 'Back opening underlay', chart: tc, grain: PI, nu: 6, nv: 30, layer: -0.9, small: true, fab: { colour: '#571a1d' } /* it lies in the shadow of the opening */, B: lin([PI - aw(wU, q0), q0 - 2], [PI + aw(wU, q0), q0 - 2]), T: lin([PI - aw(wU, q1), q1 + 2], [PI + aw(wU, q1), q1 + 2]), L: fnq(q => PI - aw(wU, q), q0 - 2, q1 + 2), R: fnq(q => PI + aw(wU, q), q0 - 2, q1 + 2) });
            /* an arrowhead at each end of the opening: a small triangle of the same leather, its point away from the opening */
            for (const [id, name, qb, dir] of [['slitTop', 'Arrowhead patch, upper', q1 - 0.3, 1], ['slitBot', 'Arrowhead patch, lower', q0 + 0.3, -1]]) { const qa = qb + dir * hT, a = aw(wT, qb), base = lin([PI - a, qb], [PI + a, qb]), tip = () => [PI, qa];
              pieces.push({ id, name, chart: tc, grain: PI, nu: 4, nv: 6, layer: 1.1, small: true, B: dir > 0 ? base : tip, T: dir > 0 ? tip : base, L: dir > 0 ? lin([PI - a, qb], [PI, qa]) : lin([PI, qa], [PI - a, qb]), R: dir > 0 ? lin([PI + a, qb], [PI, qa]) : lin([PI, qa], [PI + a, qb]), segs: { base: [dir > 0 ? 'B' : 'T', 0, 1], l: ['L', 0, 1], r: ['R', 0, 1] } }); }
            const at = keep.findIndex(q => q.name === 'Join the back panels');
            keep.splice(at + 1, 0, { name: 'Face the back opening', machine: 'lock', seam: 'topstitch', lay: true, bring: ['slitUnder', 'slitTop', 'slitBot'], caught: ['slitUnder.t', 'slitUnder.b', 'slitUnder.l', 'slitUnder.r'], stitch: ['slitTop', 'slitBot'].flatMap(id => ['base', 'l', 'r'].map(e => ({ e: `${id}.${e}`, in: 0.18 }))), note: 'The centre back seam is left open from below the collar to the middle of the back. A strip of the same leather is sewn behind the opening to the seam allowances, so the gap shows leather, not the wearer. A small triangle is stitched over each end of the opening: a seam that simply stops is where a garment tears, and the patch spreads the strain.' }); } } }   // uni.princess: each front in two panels; the centre front edges are shut in the placket
      return { pieces, trims, ops: keep };
    }
    if (o.v) {
      const notes = { 'Overlock the raw edges': 'Coated cloth does not fray, but its cut edges curl; an overlock keeps them flat so the seams can be pressed open with a cool iron and a cloth.', 'Shoulder seams': 'A plain lockstitch with a longer stitch than usual: every needle hole in a coated cloth is permanent, and holes too close together tear like a perforation.', 'Set in the sleeves': 'Long close sleeves, set in flat.', 'Left side and underarm seam': 'One side is closed from hem to wrist.', 'Right side seam with the zip': 'The other side takes an invisible zip from hip to underarm, sewn with a zipper foot.', 'Hem the skirt and sleeves': 'A narrow turned hem, stitched once. The V neckline is turned and stitched the same way over a strip of stay tape so it cannot stretch.' };
      const keep = ops.filter(q => !(o.mock ? /knot/ : /collar|knot/).test(q.name)); for (const q of keep) { if (notes[q.name]) q.note = notes[q.name]; if (o.notes && o.notes[q.name]) q.note = o.notes[q.name]; }
      if (!o.mock) keep[keep.length - 1].stitch.push({ e: 'front.neck', in: 0.6 }, { e: 'back.neck', in: 0.6 });
      if (o.rib) Object.assign(keep.find(q => /collar/.test(q.name)), { name: 'Attach the neck rib', machine: 'overlock4', note: 'A doubled strip of rib knit, cut a little shorter than the neckline, is joined into a ring, stretched on and overlocked. It lies flat round the base of the neck.' });
      else if (o.mock) Object.assign(keep.find(q => /collar/.test(q.name)), { name: 'Attach the mock neck', machine: 'overlock4', note: 'A doubled band of the mesh, cut a little shorter than the neckline, is stretched on and overlocked. It stands a couple of centimetres up the neck and closes without any fastening, because the mesh stretches over the head.' });
      if (o.noZip) Object.assign(keep.find(q => /with the zip/.test(q.name)), { name: 'Right side and underarm seam', seam: 'superimposed', bring: [], note: 'The other side is closed the same way. The cloth stretches, so the garment pulls on over the head and needs no zip.' });
      if (o.outSeams) cutPanels(keep);   // o.outSeams: the panel seams are sewn wrong sides together, so their overlocked edges stand on the outside as wavy ridges
      if (o.under) keep.push({ name: 'Make the bandeau', machine: 'overlock4', seam: 'superimposed', bring: ['bandeau'], joins: [J('bandeau.l', 'bandeau.r')], stitch: [{ e: 'bandeau.t', in: 0.4 }, { e: 'bandeau.b', in: 0.4 }], note: 'A separate tube of opaque stretch cloth, closed with one seam and turned at both edges over narrow elastic. It is worn under the mesh top and is not sewn to it; it shows through the sheer cloth.' });
      return { pieces, trims, ops: keep };
    }
    return { pieces, trims, ops };
  }

  // Two-piece crew uniform: a hip-length jacket with a stand collar, a hidden front placket and two chest panels,
  // worn over slim pull-on trousers. The jacket is the uniform form of the sheath above, cut off at the hip.
  function crewsuit(body, fit) {
    const DARK = { cloth: 'jersey', print: 'solid', colour: '#17171a' };
    const top = qipao(body, { length: fit.jacket, sleeve: 62, ease: fit.ease }, { uni: { front: 'placket', collarIn: DARK, panels: true, dark: DARK, pads: fit.pads } });
    const low = trousers(body, { length: fit.length, rise: 1, ease: 0.9 }, { knit: true, high: true, close: true, long: true });
    for (const p of top.pieces) if (p.id === 'front' || p.id === 'back') p.name = 'Jacket ' + p.name.toLowerCase();
    for (const q of top.ops) if (q.name === 'Hem the skirt and sleeves') q.name = 'Hem the jacket and sleeves';
    return { pieces: [...low.pieces, ...top.pieces], trims: [...(low.trims || []), ...top.trims], ops: [...low.ops, ...top.ops], legs: low.legs };
  }

  // Two-piece prison uniform: a loose hip-length jacket buttoned down the front, over loose pull-on trousers. Both are
  // cut from the same striped cloth.
  function stripesuit(body, fit) {
    const top = qipao(body, { length: fit.jacket, sleeve: 62, ease: fit.ease }, { uni: { front: 'buttons', buttons: { n: 5, cols: 1, q0: body.y.neck - 3.5, q1: body.y.waist - fit.jacket + 5, r: 0.75, style: 'dark' } } });
    const low = trousers(body, { length: fit.length, rise: 1, ease: 1.8, hem: fit.hem }, { knit: true, high: true, long: true, wide: true });
    for (const p of top.pieces) if (p.id === 'front' || p.id === 'back') p.name = 'Jacket ' + p.name.toLowerCase();
    for (const q of top.ops) if (q.name === 'Hem the skirt and sleeves') q.name = 'Hem the jacket and sleeves';
    return { pieces: [...low.pieces, ...top.pieces], trims: [...(low.trims || []), ...top.trims], ops: [...low.ops, ...top.ops], legs: low.legs };
  }

  // Patrol uniform: a long-sleeved uniform shirt tucked into straight trousers of the same cloth. Shirt and trousers
  // are built by their own builders; the trousers' fronts are renamed, because both have a left and a right front.
  function patrol(body, fit) {
    const y = body.y, low = trousers(body, { length: fit.length, rise: -1.5, ease: fit.ease + 1.1, hem: fit.hem }, { high: true, long: true, loops: true });
    const top = shirt(body, { length: y.crotch + 2 - (y.waist - 6), sleeve: 70, ease: fit.ease }, { uniform: true });
    const map = { frontL: 'legFrontL', frontR: 'legFrontR' }, ren = v => typeof v === 'string' ? v.split('+').map(t => { const [id, ...r] = t.split('.'); return [map[id] || id, ...r].join('.'); }).join('+') : Array.isArray(v) ? v.map(ren) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'name' || k === 'note' || k === 'machine' || k === 'seam' || typeof x === 'function' ? x : ren(x)])) : v;
    for (const p of low.pieces) { if (map[p.id]) { p.id = map[p.id]; p.name = 'Trouser ' + p.name.toLowerCase(); } else if (/^back/.test(p.id)) p.name = 'Trouser ' + p.name.toLowerCase(); }
    low.ops = low.ops.map(ren); low.trims = (low.trims || []).map(ren).map(t => t.type === 'button' ? { ...t, style: 'dark' } : t);
    for (const p of top.pieces) if (/^(front|back)/.test(p.id)) p.name = 'Shirt ' + p.name.toLowerCase();
    return { pieces: [...low.pieces, ...top.pieces], trims: [...low.trims, ...top.trims], ops: [...top.ops, ...low.ops], legs: low.legs };
  }

  // Long colour-blocked dress: a close sleeveless sheath from neck to calf in four lengthwise panels (centre front,
  // centre back and a contrast panel down each side), with a contrast band at the neck.
  function longdress(body, fit) {
    const y = body.y, H = PI / 2, yHem = Math.max(y.ankle + 4, y.waist - fit.length), shell = SF.makeShell(body, { ease: fit.ease, loose: 0.12, hangTop: y.waist, full: true, soft: true }), tc = torsoChart(shell);
    const DARK = { colour: '#17171a' }, a = 0.98, sw = 3, yC = y.armpit + 0.5, yLow = y.armpit - 3.5;
    // The armhole is cut in from the top of the side panel, in one round curve, up to the top of the shoulder close by the neck;
    // there front and back are joined in a short seam. A black band of one width lies along the whole of it, the underarm too.
    const yN = y.neck - 0.5, wideH = q => shell(H, q)[0], xF = shell(a, yC)[0], xB = shell(PI - a, yC)[0], xs = Math.min(body.sect(y.neck).a + sw + 1.1, body.sect(y.shoulder).a * 0.62, xF - 1, xB - 1); let qc = yC + 4; { let lo = yC + 4, hi = yN - 0.2; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (wideH(m) > xs) lo = m; else hi = m; } qc = (lo + hi) / 2; }
    const armE = (x0, back) => q => { if (q <= yC) return a; if (q >= qc) return H; const t = (q - yC) / (qc - yC); return angOut(shell, q, lerp(x0, xs, 1 - Math.pow(1 - t, 2.1)), back); }, gF = armE(xF, false), gB = armE(xB, true), eF = fnq(gF, yHem, yN), eB = fnq(q => PI - gB(q), yHem, yN);
    const NV = armRows(frac(qc, yHem, yN), 110, 126);
    const fr = (p, q) => [frac(p, yHem, yN), frac(q, yHem, yN)], sg = (l, r) => ({ ['panel' + l]: ['L', ...fr(yHem, yC)], ['arm' + l]: ['L', ...fr(yC, qc)], ['sh' + l]: ['L', ...fr(qc, yN)], ['panel' + r]: ['R', ...fr(yHem, yC)], ['arm' + r]: ['R', ...fr(yC, qc)], ['sh' + r]: ['R', ...fr(qc, yN)], hem: ['B', 0, 1], neck: ['T', 0, 1] });
    const pieces = [
      { id: 'front', name: 'Centre front', chart: tc, grain: 0, nu: 34, nv: NV, B: lin([-a, yHem], [a, yHem]), T: lin([-H, yN], [H, yN]), L: mir(eF), R: eF, segs: sg('R', 'L') },
      { id: 'back', name: 'Centre back', chart: tc, grain: PI, nu: 34, nv: NV, B: lin([PI - a, yHem], [PI + a, yHem]), T: lin([H, yN], [3 * H, yN]), L: eB, R: mir(eB, PI), segs: sg('L', 'R') },
    ];
    // The band: its edges are the armhole's own outline and the line sw further out, measured square to it on the body.
    const f0 = tc.f0 || tc.f, armRing = (sgn, sd) => {
      const raw = []; for (let k = 0; k <= 40; k++) { const th = lerp(H, a, k / 40); raw.push([th, yC - (yC - yLow) * Math.sin(PI * (th - a) / (PI - 2 * a))]); }
      for (let k = 1; k <= 120; k++) { const q = lerp(yC, qc, 1 - Math.pow(1 - k / 120, 2)); raw.push([gF(q), q]); }
      for (let k = 119; k >= 0; k--) { const q = lerp(yC, qc, 1 - Math.pow(1 - k / 120, 2)); raw.push([PI - gB(q), q]); }
      for (let k = 1; k <= 40; k++) { const th = lerp(PI - a, H, k / 40); raw.push([th, yC - (yC - yLow) * Math.sin(PI * (th - a) / (PI - 2 * a))]); }
      const even = (pts, n) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + dist(f0(...pts[i - 1]), f0(...pts[i]))); const out = []; let i = 0; for (let k = 0; k < n; k++) { const t = L[L.length - 1] * k / n; while (L[i + 1] < t) i++; const u = (t - L[i]) / (L[i + 1] - L[i] || 1); out.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]); } return out; };
      const N = 160, soft = (c, n) => { for (let k = 0; k < n; k++) c = c.map((p, i) => { const b = c[(i + N - 1) % N], d = c[(i + 1) % N]; return [p[0] / 2 + (b[0] + d[0]) / 4, p[1] / 2 + (b[1] + d[1]) / 4]; }); return c; };
      const loop = soft(even(raw, N), 6), step = (c, d, m) => { const e = 1e-3; return c.map((p, i) => { const b = c[(i + N - 1) % N], n = c[(i + 1) % N], t1 = n[0] - b[0], t2 = n[1] - b[1], A0 = f0(p[0] - e, p[1]), A1 = f0(p[0] + e, p[1]), B0 = f0(p[0], p[1] - e * 10), B1 = f0(p[0], p[1] + e * 10), A = [0, 1, 2].map(x => (A1[x] - A0[x]) / (2 * e)), B = [0, 1, 2].map(x => (B1[x] - B0[x]) / (20 * e)), E = dot(A, A), F = dot(A, B), G = dot(B, B), l = Math.sqrt(Math.max(1e-6, (E * G - F * F) * (E * t1 * t1 + 2 * F * t1 * t2 + G * t2 * t2))); return [p[0] - (F * t1 + G * t2) / l * d / m, p[1] + (E * t1 + F * t2) / l * d / m]; }); };
      const off = d => { let c = loop; const m = Math.max(1, Math.ceil(Math.abs(d) / 0.5)); for (let k = 0; k < m; k++) c = soft(step(c, d, m), 2); return c; };
      const at = c => v => { const x = (clamp(v, 0, 1) * N), i = Math.floor(x) % N, n = (i + 1) % N, u = x - Math.floor(x); return [sgn * lerp(c[i][0], c[n][0], u), lerp(c[i][1], c[n][1], u)]; };
      const hole = at(off(-0.12)), outer = at(off(sw)), L = sgn > 0 ? outer : hole, R = sgn > 0 ? hole : outer;
      return { id: 'band' + sd, name: `Armhole band, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: sgn * H, nu: 4, nv: N, layer: 0.6, fab: DARK, full: { seg: 'edge', times: 0.97, w: sw }, B: lin(L(0), R(0)), T: lin(L(1), R(1)), L, R, segs: { edge: [sgn > 0 ? 'R' : 'L', 0, 1], sewn: [sgn > 0 ? 'L' : 'R', 0, 1] } };
    };
    for (const sgn of [1, -1]) { const sd = sgn > 0 ? 'L' : 'R', t0 = sgn > 0 ? a : -(PI - a), t1 = sgn > 0 ? PI - a : -a;
      const slitH = Math.min(fit.slit ?? 0, (y.hip - 6) - yHem), slitW = 0.2, slit = th => yHem + Math.max(0, slitH) * Math.pow(Math.max(0, 1 - Math.abs(th - (t0 + t1) / 2) / slitW), 0.8);   /* a tall narrow slit up the middle of the side panel */
      const top = th => yC - (yC - yLow) * Math.sin(PI * clamp((th - t0) / (t1 - t0), 0, 1));   /* the underarm dips in a U */
      pieces.push({ id: 'side' + sd, name: `Side panel, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: sgn * H, nu: 32, nv: 50, fab: DARK, B: slitH > 0.5 ? fnp(t0, t1, slit) : lin([t0, yHem], [t1, yHem]), T: fnp(t0, t1, top), L: lin([t0, yHem], [t0, yC]), R: lin([t1, yHem], [t1, yC]), segs: { [sgn > 0 ? 'f' : 'b']: ['L', 0, 1], [sgn > 0 ? 'b' : 'f']: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
      pieces.push(armRing(sgn, sd));
    }
    pieces.push({ id: 'neckBand', name: 'Neck band', chart: torsoChart(SF.makeShell(body, { ease: fit.ease + 0.2, loose: 0, soft: true })), grain: 0, nu: 48, nv: 3, layer: 1, rot: true, fab: DARK, B: lin([-PI, y.neck - 0.9], [PI, y.neck - 0.9]), T: lin([-PI, y.neck + 0.7], [PI, y.neck + 0.7]), L: lin([-PI, y.neck - 0.9], [-PI, y.neck + 0.7]), R: lin([PI, y.neck - 0.9], [PI, y.neck + 0.7]) });
    const ops = [
      { name: 'Join the side panels to the centre front', machine: 'overlock4', seam: 'superimposed', joins: [J('sideL.f', 'front.panelL'), J('sideR.f', 'front.panelR')], bring: ['front', 'sideL', 'sideR'], note: 'Colour blocking is done in the cutting room: the side panels are simply cut from a second roll. Here the two colours are joined in long lengthwise seams, which also shape the dress in at the waist.' },
      { name: 'Join the side panels to the centre back', machine: 'overlock4', seam: 'superimposed', joins: [J('sideL.b', 'back.panelL'), J('sideR.b', 'back.panelR')], note: 'The same seam on the other edge of each side panel closes the dress into a tube.' },
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], note: 'Two short seams on top of the shoulders, from the neck to the armholes.' },
      { name: 'Attach the neck band', machine: 'cover', seam: 'hem', stitch: [{ e: 'neckBand.b', in: 0.3, rows: 2 }], note: 'A folded band of the contrast cloth, cut a little shorter than the neckline and stretched on so it lies flat.' },
      { name: 'Close the armhole bands', machine: 'overlock4', seam: 'superimposed', lay: true, joins: [J('bandL.b', 'bandL.t'), J('bandR.b', 'bandR.t')], note: 'Each band is a strip of the contrast cloth, joined into a ring; the join goes under the arm.' },
      { name: 'Attach the armhole bands', machine: 'cover', seam: 'hem', bring: ['bandL', 'bandR'], joins: ['L', 'R'].map(d => J(`band${d}.edge`, `front.arm${d}+back.arm${d}+side${d}.top`, 0.8)), stitch: ['bandL.edge', 'bandR.edge', 'bandL.sewn', 'bandR.sewn'].map(e => ({ e, in: 0.3 })), note: 'One band of the contrast cloth, the same width all the way, is stretched on round each armhole: up the front, over the shoulder by the neck, down the back and under the arm, where it runs into the side panel.' },
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['front.hem', 'back.hem', 'sideL.hem', 'sideR.hem'].map(e => ({ e, in: 1.5, rows: 2 })), note: 'A coverstitched hem, which stretches with the knit. It runs up and round each side slit, so the slit edges are turned and stitched in the same pass.' },
    ];
    return { pieces, trims: [], ops };
  }

