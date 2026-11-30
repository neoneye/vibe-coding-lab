  // -------- upper body block shared by shirt, dress, swimsuit
  // o.jacket: a short zip-front jacket on the same block (fronts, back, yoke, set-in sleeves, cuffs, collar).
  // Hosiery: one tube of net or lace per leg, from the ankle up, worn skin-tight. The foot of the stocking is not
  // a pattern piece here: the figure's own foot is shown in the stocking's cloth (legs.sock).
  // o.tights: the two tubes go up to the waist, are joined front and back through the crotch, and hang from an
  // elastic. Otherwise they are hold-ups that end on the thigh under a wide band of lace.
  function hosiery(body, fit, o = {}) {
    const y = body.y, yc = y.crotch, e = 0.18, yH = y.ankle;
    const shell = SF.makeShell(body, { ease: e, loose: 0, full: true });
    const legG = q => { const S = body.legSect(q); return { cx: S.cx, rx: S.rx + e, rz: S.rz + e, cz: S.cz, ease: e, sharp: 3, close: true, bell: 0 }; };
    const yTop = o.tights ? y.waist - 1.5 + (fit.rise || 0) : clamp(yc - (fit.top ?? 9), y.knee + 6, yc - 3), welt = o.tights ? 0 : fit.welt ?? 7.5;
    const net = o.nets ? { print: o.nets[Math.round(fit.net ?? 1)] } : null, pieces = [], ops = [], both = f => ['L', 'R'].map(f), sC = frac(yc, yH, yTop);
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', ch = lowerChart(body, shell, legG, sgn);
      pieces.push({ id: 'leg' + s, name: `Leg, ${side}`, chart: ch, grain: 0.5, nu: 44, nv: 64, ...(net ? { fab: net } : {}),
        B: lin([0, yH], [1, yH]), T: lin([0, yTop], [1, yTop]), L: lin([0, yH], [0, yTop]), R: lin([1, yH], [1, yTop]),
        segs: o.tights ? { inF: ['L', 0, sC], riseF: ['L', sC, 1], inB: ['R', 0, sC], riseB: ['R', sC, 1], foot: ['B', 0, 1], top: ['T', 0, 1] } : { inF: ['L', 0, 1], inB: ['R', 0, 1], foot: ['B', 0, 1], top: ['T', 0, 1] } });
      if (welt) pieces.push({ id: 'welt' + s, name: `Lace top, ${side}`, chart: ch, grain: 0.5, nu: 40, nv: 4, layer: 1, fab: o.welt, rot: true,
        B: lin([0, yTop - welt], [1, yTop - welt]), T: lin([0, yTop + 0.2], [1, yTop + 0.2]), L: lin([0, yTop - welt], [0, yTop + 0.2]), R: lin([1, yTop - welt], [1, yTop + 0.2]) });
    }
    ops.push({ name: 'Close each leg', machine: 'overlock4', seam: 'superimposed', joins: both(s => J(`leg${s}.inF`, `leg${s}.inB`, 0.3)), note: o.tights
      ? 'Fishnet is a warp-knitted net, made flat by the metre. Unlike sheer tights, which are knitted as seamless tubes, each leg is cut from the net and closed with a narrow overlock seam, here down the inside of the leg.'
      : 'Lace for stockings is knitted flat on a Raschel machine, pattern and net in one. Each leg is cut from it and closed with a narrow overlock seam; on many stockings that seam runs up the back of the leg, here it is on the inside.' });
    ops.push({ name: 'Close the toes', machine: 'overlock4', seam: 'superimposed', stitch: both(s => ({ e: `leg${s}.foot`, in: 0.2 })), note: 'The open end of each leg is seamed across the toes. The foot itself is not drafted here: the leg piece ends at the ankle, and the figure\'s foot is simply shown in the same cloth.' });
    if (o.tights) {
      const bs = SF.makeShell(body, { ease: e + 0.1, loose: 0 }), b0 = yTop - 0.3, b1 = yTop + 1.6;
      pieces.push({ id: 'band', name: 'Waist elastic', chart: torsoChart(bs), grain: 0, nu: 40, nv: 2, layer: 1, rot: true, fab: { print: 'solid' }, B: lin([-PI, b0], [PI, b0]), T: lin([-PI, b1], [PI, b1]), L: lin([-PI, b0], [-PI, b1]), R: lin([PI, b0], [PI, b1]) });
      ops.push({ name: 'Join the legs through the crotch', machine: 'overlock4', seam: 'superimposed', joins: [J('legL.riseF', 'legR.riseF'), J('legL.riseB', 'legR.riseB')], note: 'The two legs are joined in one U-shaped seam, from the waist at the front, down through the crotch and up to the waist at the back.' });
      ops.push({ name: 'Sew on the waist elastic', machine: 'overlock4', seam: 'elastic', bring: ['band'], stitch: [{ e: 'band.b', in: 0.3 }], note: 'A narrow elastic, cut shorter than the waist and stretched as it is sewn to the top edge. It is all that holds the tights up.' });
    } else {
      ops.push({ name: 'Sew on the lace tops', machine: 'zigzag', seam: 'elastic', bring: ['weltL', 'weltR'], stitch: both(s => ({ e: `welt${s}.b`, in: 0.3 })), note: 'A wide band of stretch lace is zigzagged to the top of each leg, a stitch that stretches with it. Hold-ups have one or two strips of silicone printed on the inside of this band; that grip on the skin is what keeps the stocking up.' });
    }
    return { pieces, trims: [], ops, legs: { hem: yH, loose: false, sock: true } };
  }

  function shirt(body, fit, o = {}) {
    // o.puffer: the jacket quilted, with a hood in place of the collar, optionally flaring to an A-line coat.
    // o.uniform: a uniform shirt, cut closer so it tucks into trousers, with a flapped pocket on each side of the chest,
    // and a strap on each shoulder.
    const jk = !!o.jacket, pf = !!o.puffer, un = !!o.uniform;
    const y = body.y, shell = SF.makeShell(body, { ease: fit.ease, loose: un ? 0.12 : 0.9, hangTop: y.armpit, ...(pf && fit.flare ? { flare: fit.flare * 0.004, flareTop: y.waist } : {}) });
    const tc = torsoChart(shell), H = PI / 2;
    const yHem = y.crotch + 2 - fit.length, big = Math.max(0, body.M.chest * 0.052 - 4.8), yU = y.armpit - 4 - 1.6 * big, yS = y.shoulder + 0.6, yT = y.neck + 0.2, W = 0.4 + 0.04 * big;   // a fuller arm needs a deeper, wider armhole
    const sc = sleeveScoop(body, shell, W, yU, yS, 0.2), ynF = neckOval(body, shell, yT, 5.5, 1.6), ynB = ynF, yY = yU + 0.62 * (yS - yU), ov = jk ? 0.012 : 0.085;   // a zip front meets edge to edge; a buttoned one laps over
    const pieces = [], trims = [];
    const sideF = fnq(q => H - sc(q), yHem, yT), fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)];
    const segsR = { side: ['R', ...fr(yHem, yU)], armhole: ['R', ...fr(yU, yS)], shoulder: ['R', ...fr(yS, yT)], placket: ['L', 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] };
    const segsL = { side: ['L', ...fr(yHem, yU)], armhole: ['L', ...fr(yU, yS)], shoulder: ['L', ...fr(yS, yT)], placket: ['R', 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] };
    pieces.push({ id: 'frontL', name: jk ? 'Front, left' : 'Front, left (buttonholes)', chart: tc, grain: 0, nu: 12, nv: 46, layer: 1, B: lin([-ov, yHem], [H, yHem]), T: fnp(-ov, H, ynF), L: lin([-ov, yHem], [-ov, ynF(ov)]), R: sideF, segs: segsR });
    pieces.push({ id: 'frontR', name: jk ? 'Front, right' : 'Front, right (buttons)', chart: tc, grain: 0, nu: 12, nv: 46, B: lin([-H, yHem], [ov, yHem]), T: fnp(-H, ov, ynF), L: mir(sideF), R: lin([ov, yHem], [ov, ynF(ov)]), segs: segsL });
    const sideB = fnq(q => H + sc(q), yHem, yY), fb = (a, b) => [frac(a, yHem, yY), frac(b, yHem, yY)];
    pieces.push({
      id: 'back', name: 'Back', chart: tc, grain: PI, nu: 20, nv: 40, B: lin([H, yHem], [3 * H, yHem]), T: lin([H + sc(yY), yY], [3 * H - sc(yY), yY]), L: sideB, R: mir(sideB, PI),
      segs: { sideL: ['L', ...fb(yHem, yU)], armholeL: ['L', ...fb(yU, yY)], sideR: ['R', ...fb(yHem, yU)], armholeR: ['R', ...fb(yU, yY)], hem: ['B', 0, 1], top: ['T', 0, 1] },
    });
    const sideY = fnq(q => H + sc(q), yY, yT), fy = (a, b) => [frac(a, yY, yT), frac(b, yY, yT)];
    pieces.push({
      id: 'yoke', name: 'Yoke', chart: tc, grain: PI, nu: 20, nv: 12, B: lin([H + sc(yY), yY], [3 * H - sc(yY), yY]), T: fnp(H, 3 * H, ynB), L: sideY, R: mir(sideY, PI), rot: !pf,   // a shirt yoke is cut across the grain; a quilted one keeps its channels level
      segs: { armholeL: ['L', ...fy(yY, yS)], shoulderL: ['L', ...fy(yS, yT)], armholeR: ['R', ...fy(yY, yS)], shoulderR: ['R', ...fy(yS, yT)], bottom: ['B', 0, 1], neck: ['T', 0, 1] },
    });
    const long = jk || fit.sleeve >= body.armLen - 9, cuffH = 6;   /* a jacket has cuffs at any sleeve length: its sewing steps always include them */
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', A = body.arms[sgn];
      const A0 = body.rest.arms[sgn], tOf = P => SF.vec.dot(SF.vec.sub(P, A0.S), A0.d);
      const tU = tOf(shell(sgn * H, yU)) + 1.5, tTop = Math.min(-0.5, tOf(shell(sgn * H, yS)));
      const tEnd = long ? body.armLen - cuffH + 1 : Math.max(tU + 4, fit.sleeve);
      const rg0 = t => body.armR(clamp(t, 0, body.armLen)) + lerp(1.7, long ? 1.5 : 1.9, clamp(t / tEnd, 0, 1)), rg = fitSleeve(body, shell, sc, yU, yS, sgn, rg0, tTop, tU);
      const ac = armChart(body, rg, sgn), cap = th => lerp(tTop, tU, (1 - Math.cos(th)) / 2);
      const hole = u => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); const P = shell(sgn * (H - 1.22 * sc(q) * Math.sign(Math.sin(a))), q), o = outOf(P); return [P[0] - o[0] * 0.12, P[1], P[2] - o[2] * 0.12]; };
      pieces.push({
        id: 'sleeve' + s, name: `Sleeve, ${side}`, chart: ac, grain: 0, nu: 22, nv: long ? 26 : 12, B: lin([-PI, tEnd], [PI, tEnd]), T: fnp(-PI, PI, cap), L: lin([-PI, tEnd], [-PI, tU]), R: lin([PI, tEnd], [PI, tU]),
        segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] }, weld: { fn: hole, fill: (u, k) => { const a = lerp(-PI, PI, u), q = lerp(yU, yS, (1 + Math.cos(a)) / 2); return shell(sgn * (H - k * sc(q) * Math.sign(Math.sin(a))), q); } /* the garment's surface inside the armhole: k = 1 is the armhole edge, 0 its middle line */, depth: long ? 0.4 : 0.8 },
      });
      if (long) {
        const rcW = Math.max(body.armR(body.armLen - 2) + 1.5, rg(tEnd) * TAU / (TAU + 0.5) * 0.975) /* long enough for the sleeve end it is sewn to: on an arm that tapers steeply to the wrist the sleeve end is much the larger, more than can be eased in */, rc = t => rcW, cc = armChart(body, rc, sgn), t0 = tEnd - 0.4, t1 = tEnd + cuffH - 0.4, a0 = -PI * 0.5, a1 = a0 + TAU + 0.5;
        pieces.push({ id: 'cuff' + s, name: `Cuff, ${side}`, chart: cc, grain: a0 + PI, nu: 22, nv: 3, layer: 1, rot: true, B: lin([a0, t1], [a1, t1]), T: lin([a0, t0], [a1, t0]), L: lin([a0, t1], [a0, t0]), R: lin([a1, t1], [a1, t0]) });
        const P = cc.f(a1 - 0.25, (t0 + t1) / 2), n = norm(SF.vec.sub(P, body.armPoint(sgn, 0, (t0 + t1) / 2, 0)));
        trims.push(button('cbtn' + s, 'cuff' + s, [P[0] + n[0] * 0.15, P[1] + n[1] * 0.15, P[2] + n[2] * 0.15], n, 0.55, jk ? 'tack' : un ? 'dark' : 'sewn'));
      }
    }
    // collar: a band standing up from the neckline that folds over and falls outside
    // a hood, worn down, is the same construction with a long fall at the back: it hangs behind the shoulders as a pouch
    const fall = pf ? th => 6 + 22 * Math.pow((1 - Math.cos(th)) / 2, 1.5) : th => 5.4 + 5 * Math.pow((1 + Math.cos(th)) / 2, 2.2);
    const collar = {
      orient: 1, f(th, s) {
        const yn = Math.cos(th) > 0 ? ynF(th) : ynB(th), B = shell(th, yn), k = Math.min(1, s / 0.4), rr = body.neckR + (pf ? 2.4 : 0.9);
        // the stand rises from the neckline to a ring that hugs the neck, lower at the front
        const ring = [rr * Math.sin(th), y.neck + 2.9 - 3.1 * Math.pow(Math.max(0, Math.cos(th)), 1.5), rr * Math.cos(th) + 0.4], h = norm([-B[0], 0, -B[2]]);
        const top = lerp3(B, ring, k * (2 - k));
        if (s <= 0.4) return top;
        const f = (s - 0.4) / 0.6, o = 0.7 * Math.sin(Math.min(1, f * 3) * PI / 2) + (pf ? 2.2 * Math.sin(Math.min(1, f * 2.2) * PI / 2) + 0.42 * fall(th) * f : 0.3 * fall(th) * f) /* a hood stands well clear of the quilted back */, d = fall(th) * Math.pow(f, 1.15) * 0.94 - 0.35 * Math.sin(Math.min(1, f * 3) * PI / 2);
        return [top[0] - h[0] * o, top[1] - d, top[2] - h[2] * o];
      },
    };
    // Worn, the fall lies on the garment, not in it. Where it meets the surface of the body pieces it goes on along that surface, down the
    // chest, the shoulder or the back, for as much of its width as is left. Its cut is unchanged.
    { const free = collar.f, gap = 0.75, runs = new Map(), rad = P => Math.hypot(P[0], P[2]); collar.f0 = free;
      const run = th => { if (runs.has(th)) return runs.get(th); const N = 48, pts = [], cum = [0]; for (let n = 0; n <= N; n++) { pts.push(free(th, 0.4 + 0.6 * n / N)); if (n) cum.push(cum[n - 1] + dist(pts[n - 1], pts[n])); }
        // the surface on this side of the neck, as a line from above the neckline down, standing off by the gap
        const line = []; for (let q = yT + 1; q > yT - 14; q -= 0.25) line.push(shell(th, q)); const off = line.map((P, n) => { const A = line[Math.max(0, n - 1)], B = line[Math.min(line.length - 1, n + 1)], dr = rad(B) - rad(A), dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1, r = rad(P) || 1, nr = -dy / l * gap, ny = dr / l * gap; return [P[0] + P[0] / r * nr, P[1] + ny, P[2] + P[2] / r * nr]; });
        const inside = P => { const r = rad(P); for (let n = 1; n < off.length; n++) if (off[n][1] <= P[1] && off[n - 1][1] >= P[1]) { const t = (off[n - 1][1] - P[1]) / ((off[n - 1][1] - off[n][1]) || 1); return r < lerp(rad(off[n - 1]), rad(off[n]), t); } return P[1] < off[off.length - 1][1]; };
        let c = 8; while (c <= N && !inside(pts[c])) c++;   // where the fall first meets it (never at the very fold)
        let hit = 0; if (c <= N) { let b = 1e9; off.forEach((P, n) => { const d = dist(P, pts[c]); if (d < b) { b = d; hit = n; } }); }
        const R = { N, pts, cum, off, c, hit }; runs.set(th, R); return R; };
      const along = (R, n) => { if (n <= R.c - 1 || R.c > R.N) return R.pts[n]; let left = R.cum[n] - R.cum[R.c - 1] - dist(R.pts[R.c - 1], R.off[R.hit]), k = R.hit; if (left <= 0) return lerp3(R.pts[R.c - 1], R.off[R.hit], clamp((R.cum[n] - R.cum[R.c - 1]) / (dist(R.pts[R.c - 1], R.off[R.hit]) || 1), 0, 1)); while (k + 1 < R.off.length) { const l = dist(R.off[k], R.off[k + 1]); if (left <= l) return lerp3(R.off[k], R.off[k + 1], left / (l || 1)); left -= l; k++; } return R.off[k]; };
      collar.f = (th, s) => {
        // the seam: the base of the stand is tucked in under the edge of the neckline, so nothing shows between the two
        if (s < 0.12) { const yn = Math.cos(th) > 0 ? ynF(th) : ynB(th), Q = shell(th, yn - 0.8), o = outOf(Q); return lerp3([Q[0] - o[0] * 0.15, Q[1], Q[2] - o[2] * 0.15], free(th, 0.12), s / 0.12); }
        if (pf || s <= 0.4) return free(th, s);   // a hood hangs free
        // evened out along the collar, where the fall meets the surface a little sooner on one line than on the next
        const x = clamp((s - 0.4) / 0.6, 0, 1) * 48, n = Math.min(47, Math.floor(x)), step = (TAU - 0.14) / 60, o = [0, 0, 0]; [1, 6, 15, 20, 15, 6, 1].forEach((w, i) => { const t = Math.round((clamp(th + (i - 3) * step, 0.07, TAU - 0.07) - 0.07) / step) * step + 0.07, R = run(t), P = lerp3(along(R, n), along(R, n + 1), x - n); for (let k = 0; k < 3; k++) o[k] += P[k] * w / 64; }); return o; }; }
    const c0 = 0.07, c1 = TAU - 0.07;
    pieces.push({ id: 'collar', name: pf ? 'Hood' : 'Collar', chart: collar, grain: PI, nu: 60, nv: pf ? 24 : 20, layer: pf ? 1.5 : 0, turned: 0.42, rot: !pf, B: lin([c0, 0], [c1, 0]), T: lin([c0, 1], [c1, 1]), L: lin([c0, 0], [c0, 1]), R: lin([c1, 0], [c1, 1]) });
    if (un) for (const sgn of [1, -1]) {
      const sd = sgn > 0 ? 'L' : 'R', side = sgn > 0 ? 'left' : 'right', t0 = sgn > 0 ? 0.3 : -0.95, t1 = sgn > 0 ? 0.95 : -0.3, tm = (t0 + t1) / 2, yP1 = y.bust + 5, yP0 = yP1 - 12.5, yF1 = yP1 + 0.9, yF0 = yF1 - 4.2;
      pieces.push({ id: 'pocket' + sd, name: `Chest pocket, ${side}`, chart: tc, grain: tm, nu: 6, nv: 6, layer: 2.2, B: u => [lerp(t0, t1, u), yP0 + 1.4 * Math.abs(2 * u - 1)], T: lin([t0, yP1], [t1, yP1]), L: lin([t0, yP0 + 1.4], [t0, yP1]), R: lin([t1, yP0 + 1.4], [t1, yP1]) });
      // the flap: its lower edge dips to a point in the middle, where the button sits
      pieces.push({ id: 'pocketFlap' + sd, name: `Pocket flap, ${side}`, chart: tc, grain: tm, nu: 10, nv: 4, layer: 2.9, B: u => [lerp(t0, t1, u), yF0 - 1.7 * Math.pow(1 - Math.abs(2 * u - 1), 0.8)], T: lin([t0, yF1], [t1, yF1]), L: lin([t0, yF0], [t0, yF1]), R: lin([t1, yF0], [t1, yF1]) });
      const Pb = shell(tm, yF0 + 0.1), nb2 = outOf(Pb); trims.push(button('pbtn' + sd, 'pocketFlap' + sd, [Pb[0] + nb2[0] * 0.7, Pb[1], Pb[2] + nb2[2] * 0.7], nb2, 0.62, 'steel'));
      const path = []; for (let i = 0; i <= 8; i++) { const Q = shell(sgn * H, lerp(y.shoulder + 0.2, lerp(y.shoulder, y.neck, 0.7), i / 8)); path.push([Q[0], Q[1] + 0.5, Q[2]]); }
      pieces.push({ id: 'epaulette' + sd, name: `Shoulder strap, ${side}`, ribbon: true, width: 3.4, nv: 16, small: true, path, out: () => [0, 1, 0] });
      const E = path[7]; trims.push(button('ebtn' + sd, 'epaulette' + sd, [E[0], E[1] + 0.25, E[2]], [0, 1, 0], 0.55, 'steel'));
    }
    if (!jk && !un) pieces.push({ id: 'pocket', name: 'Chest pocket', chart: tc, grain: 0.62, nu: 6, nv: 6, layer: 2.2, B: u => [lerp(0.3, 0.95, u), y.bust - 9.5 + 1.4 * Math.abs(2 * u - 1)], T: lin([0.3, y.bust + 3], [0.95, y.bust + 3]), L: lin([0.3, y.bust - 8.1], [0.3, y.bust + 3]), R: lin([0.95, y.bust - 8.1], [0.95, y.bust + 3]) });
    const holes = [], nb = 7, yb0 = ynF(0) - 2, yb1 = yHem + (un ? 7 : 13);
    for (let i = 0; i < (jk ? 0 : nb); i++) {
      const q = lerp(yb0, yb1, i / (nb - 1)), P = shell(0, q);
      trims.push(button('btn' + (i + 1), 'frontL', [P[0], P[1], P[2] + 0.45], [0, 0, 1], 0.55, un ? 'dark' : undefined));
      holes.push(['frontL', ov / (H + ov), frac(q, yHem, lerp(ynF(ov), yT, ov / (H + ov))), 1]);
    }
    const btns = trims.map(t => t.id);
    if (jk) {
      // open-ended front zip from hem to neck, and a slanted zip pocket on each front
      const zpath = []; for (let i = 0; i <= 10; i++) { const P = shell(0, lerp(yHem + 0.6, ynF(0) - 0.4, i / 10)); zpath.push([0, P[1], P[2] + 0.5]); }
      pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', ribbon: true, width: 2.6, nv: 30, path: zpath, out: () => [0, 0, 1] });
      const pockets = o.pockets !== false;
      if (pockets) for (const sgn of [1, -1]) {
        const pt = (th, q) => { const P = shell(sgn * th, q), n = outOf(P); return [P[0] + n[0] * 0.5, P[1], P[2] + n[2] * 0.5]; }, yp = pf ? y.hip + 6 : lerp(yHem, yU, 0.42);
        pieces.push({ id: 'pzip' + (sgn > 0 ? 'L' : 'R'), name: 'Pocket zip', kind: 'zip', ribbon: true, width: 1.6, nv: 8, path: [pt(0.5, yp + 5.5), pt(0.62, yp), pt(0.74, yp - 5.5)] });
      }
      const sides = ['L', 'R'];
      const ops = [
        { name: 'Set the pocket zips', machine: 'lock', seam: 'zip', bring: ['frontL', 'frontR', 'pzipL', 'pzipR'], note: 'A slot is cut in each front, the zip is laid behind it and stitched round with a zipper foot. Leather cannot be pinned (every hole is permanent), so the zip is held with double-sided tape while it is sewn.' },
        { name: 'Join the yoke to the back', machine: 'lock', seam: 'superimposed', joins: [J('yoke.bottom', 'back.top')], note: 'Leather is sewn on a lockstitch machine with a wedge-point needle, which cuts a slit instead of pushing fibres aside, and a roller or walking foot, because an ordinary presser foot sticks to the grain side. Stitches are long: short ones would perforate the skin like a stamp.' },
        { name: 'Shoulder seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.shoulder', 'yoke.shoulderL', 0.16), J('frontR.shoulder', 'yoke.shoulderR', 0.16)], note: 'The seam allowances are not pressed with an iron: they are glued open and hammered flat.' },
        { name: 'Attach the collar', machine: 'lock', seam: 'superimposed', stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.5 }, { e: 'collar.l', in: 0.5 }, { e: 'collar.r', in: 0.5 }], note: 'The collar is made up first, turned and topstitched, then sewn round the neckline.' },
        { name: 'Set in the sleeves', machine: 'lock', seam: 'superimposed', joins: [J('sleeveL.cap', 'frontL.armhole+yoke.armholeL+back.armholeL', 0.25), J('sleeveR.cap', 'frontR.armhole+yoke.armholeR+back.armholeR', 0.25)], note: 'Leather has almost no ease to work in, so the sleeve head is cut very close to the armhole length.' },
        { name: 'Close side and underarm seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.side', 'back.sideL'), J('frontR.side', 'back.sideR'), J('sleeveL.underA', 'sleeveL.underB'), J('sleeveR.underA', 'sleeveR.underB')], note: 'One run from the hem, up the side, through the armpit and down to the wrist. No overlock: leather does not fray.' },
        { name: 'Attach the cuffs', machine: 'lock', seam: 'topstitch', stitch: sides.map(s => [{ e: `cuff${s}.t`, in: 0.3 }, { e: `cuff${s}.b`, in: 0.5 }]).flat(), note: 'The sleeve end is enclosed in the cuff and topstitched.' },
        { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], stitch: [{ e: 'frontL.placket', in: 0.6 }, { e: 'frontR.placket', in: 0.6 }], note: 'An open-ended zip: one tape on each front edge, sewn from hem to collar with a zipper foot, then topstitched.' },
        { name: 'Turn up and stitch the hem', machine: 'lock', seam: 'hem', stitch: ['frontL.hem', 'frontR.hem', 'back.hem'].map(e => ({ e, in: 2 })), note: 'The hem is turned up once (leather is too thick to roll twice), glued and topstitched.' },
        { name: 'Press on the cuff snaps', machine: null, seam: 'button', bring: btns, note: 'Snap fasteners are not sewn. A press sets the two halves through a punched hole.' },
      ];
      if (!pockets) ops.shift();
      if (pf) {   // the same line with a quilted shell: the notes are about wadding, not leather
        const N = {
          'Set the pocket zips': 'A slot is cut through all the quilted layers of each front and bound, and the zip is stitched in behind it with a zipper foot.',
          'Join the yoke to the back': 'Quilted panels are bulky, so seams are sewn with a long stitch and a walking foot that feeds the top and bottom layers together; an ordinary foot pushes the top layer ahead and the channels stop lining up.',
          'Shoulder seams': 'The wadding is trimmed out of the seam allowances first, or the seam would be a hard ridge.',
          'Set in the sleeves': 'The quilting channels of sleeve and body are cut to meet at the armhole.',
          'Close side and underarm seams': 'One run from the hem, up the side, through the armpit and down to the wrist. The raw edges are bound or hidden behind the lining, because loose wadding sheds.',
          'Attach the cuffs': 'The sleeve end is gathered into the cuff. On many puffer jackets this is a knitted rib cuff, set inside the sleeve to keep the wind out.',
          'Turn up and stitch the hem': 'The shell is turned up over the lining and stitched; some have a drawcord in the hem channel.',
        };
        for (const q of ops) if (N[q.name]) q.note = N[q.name];
        const h = ops.find(q => q.name === 'Attach the collar'); h.name = 'Attach the hood'; h.note = 'The hood is made up first: two quilted halves joined over the crown, lined, then sewn round the neckline. It is shown worn down, hanging behind the shoulders.';
        ops.unshift({ name: 'Quilt the shell, wadding and lining', machine: 'lock', seam: 'topstitch', bring: ['frontL', 'frontR', 'back', 'yoke', 'sleeveL', 'sleeveR'], note: 'Each panel is a sandwich: outer shell, polyester wadding or down, lining. Rows of stitching through all three make the channels that stop the filling sliding to the bottom. In a factory a multi-needle quilting machine sews every row of a whole roll at once, before the panels are cut; a single lockstitch does one row at a time.' });
      }
      return { pieces, trims, ops };
    }
    const ops = [
      { name: 'Stitch the front plackets', machine: 'lock', seam: 'topstitch', stitch: [{ e: 'frontL.placket', in: 0.4 }, { e: 'frontL.placket', in: 3 }, { e: 'frontR.placket', in: 0.4 }, { e: 'frontR.placket', in: 3 }], note: 'The front edges are folded into a strip a few centimetres wide that will carry the buttons and buttonholes.' },
      { name: 'Sew on the chest pocket', machine: 'lock', seam: 'topstitch', stitch: ['pocket.l', 'pocket.b', 'pocket.r'].map(e => ({ e, in: 0.25 })), note: 'Done while the front is flat, edge-stitched a couple of millimetres from the fold.' },
      { name: 'Join the yoke to the back', machine: 'lock', seam: 'superimposed', joins: [J('yoke.bottom', 'back.top')], note: 'A shirt yoke is a double layer across the shoulders; the back is sandwiched between the two.' },
      { name: 'Shoulder seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.shoulder', 'yoke.shoulderL', 0.16), J('frontR.shoulder', 'yoke.shoulderR', 0.16)], note: 'The fronts join the yoke. The body is still open at the sides and can lie flat.' },
      { name: 'Attach the collar', machine: 'lock', seam: 'superimposed', stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.5 }, { e: 'collar.l', in: 0.5 }, { e: 'collar.r', in: 0.5 }], note: 'The collar is made up first (stitched, turned, topstitched), then its stand is sewn round the neckline.' },
      { name: 'Set in the sleeves', machine: 'safety5', seam: 'superimposed', joins: [J('sleeveL.cap', 'frontL.armhole+yoke.armholeL+back.armholeL', 0.25), J('sleeveR.cap', 'frontR.armhole+yoke.armholeR+back.armholeR', 0.25)], note: 'Sleeves go in flat, before the side seams are closed. The sleeve head is slightly longer than the armhole and is eased in.' },
      { name: 'Close side and underarm seams', machine: 'safety5', seam: 'superimposed', joins: [J('frontL.side', 'back.sideL'), J('frontR.side', 'back.sideR'), J('sleeveL.underA', 'sleeveL.underB'), J('sleeveR.underA', 'sleeveR.underB')], note: 'One continuous run from the hem, up the side, through the armpit and down to the wrist.' },
    ];
    if (long) ops.push({ name: 'Attach the cuffs', machine: 'lock', seam: 'topstitch', stitch: ['L', 'R'].map(s => [{ e: `cuff${s}.t`, in: 0.3 }, { e: `cuff${s}.b`, in: 0.5 }]).flat(), note: 'The sleeve end is pleated to fit and enclosed in the cuff.' });
    else ops.push({ name: 'Hem the sleeves', machine: 'lock', seam: 'hem', stitch: [{ e: 'sleeveL.wrist', in: 1.5 }, { e: 'sleeveR.wrist', in: 1.5 }], note: 'A turned and stitched hem.' });
    ops.push({ name: 'Hem the shirt', machine: 'lock', seam: 'hem', stitch: ['frontL.hem', 'frontR.hem', 'back.hem'].map(e => ({ e, in: 0.8 })), note: 'A narrow rolled hem, turned twice by a folder in front of the needle.' });
    if (un) {
      const pk = ops.findIndex(q => q.name === 'Sew on the chest pocket');
      ops.splice(pk, 1,
        { name: 'Sew on the chest pockets', machine: 'lock', seam: 'topstitch', stitch: ['L', 'R'].flatMap(d => [`pocket${d}.l`, `pocket${d}.b`, `pocket${d}.r`]).map(e => ({ e, in: 0.25 })), note: 'Done while the fronts are flat. Each pocket has a box pleat down its middle and is edge-stitched round three sides.' },
        { name: 'Sew on the pocket flaps', machine: 'lock', seam: 'topstitch', lay: true, stitch: ['L', 'R'].flatMap(d => [{ e: `pocketFlap${d}.t`, in: 0.2 }, { e: `pocketFlap${d}.t`, in: 0.8 }, { e: `pocketFlap${d}.l`, in: 0.25 }, { e: `pocketFlap${d}.b`, in: 0.25 }, { e: `pocketFlap${d}.r`, in: 0.25 }]), note: 'Each flap is made up first, two layers stitched round the shaped edge and turned. It is sewn on upside down above the pocket, folded down and stitched again, so its raw edge is shut inside.' });
      ops.push({ name: 'Sew on the shoulder straps', machine: 'lock', seam: 'topstitch', lay: true, bring: ['epauletteL', 'epauletteR'], note: 'A strap lies along each shoulder. Its outer end is caught in the sleeve seam; the pointed end towards the collar is held by a button.' });
    }
    ops.push({ name: 'Buttonholes', machine: 'buttonhole', seam: 'buttonhole', holes, note: 'The machine sews a zigzag bead up one side of the slot and down the other, bars the ends, then drops a knife to cut it.' });
    ops.push({ name: 'Sew on the buttons', machine: 'buttonsew', seam: 'button', bring: btns, note: 'A clamp holds the button and shifts it from hole to hole; a single-thread chainstitch does the rest in about a second.' });
    return { pieces, trims, ops };
  }

  function dress(body, fit, o = {}) {
    const sw = o.strap ?? 3.4;
    const y = body.y, H = PI / 2;
    const yW = y.waist, yHem = Math.max(6, yW - fit.length);
    const flare = Math.min(fit.flare * 0.0042, Math.max(0, (43 - body.M.hip / TAU - 2 - fit.ease) / (yW - yHem)));
    const shell = SF.makeShell(body, { ease: fit.ease, loose: o.tight ? 0.12 : 1, hangTop: y.waist, flare, flareTop: y.waist - 1, soft: true, full: !!o.tight });   // full: the hips' whole outline, not the pelvis rounding under to the crotch, or a close skirt caves in there   // tight: the skirt hugs the hips instead of hanging from them
    const tc = torsoChart(shell);
    const yU = y.armpit - 1.5, ST = strapTop(body, shell, yU, { at: 0.55, w: sw }), yT = ST.yA, rise = lerp(y.shoulder, y.neck, 0.72) - yT;
    const nF = ST.neckF(Math.max(1.5, fit.neck - rise)), nB = ST.neckB(1.8), ynF = th => nF(th), ynB = th => nB(th - PI);
    const pieces = [], fr = (a, b) => [frac(a, yW, yT), frac(b, yW, yT)];
    const sideF = fnq(q => H - ST.armF(q), yW, yT);
    pieces.push({ id: 'bodF', name: 'Bodice front', chart: tc, grain: 0, nu: 22, nv: 18, B: lin([-H, yW], [H, yW]), T: fnp(-ST.tF, ST.tF, ynF), L: mir(sideF), R: sideF,
      segs: { sideR: ['L', ...fr(yW, yU)], armR: ['L', ...fr(yU, yT)], sideL: ['R', ...fr(yW, yU)], armL: ['R', ...fr(yU, yT)], waist: ['B', 0, 1], neck: ['T', 0, 1] } });
    const sideB = fnq(q => H + ST.armB(q), yW, yT);
    pieces.push({ id: 'bodBL', name: 'Bodice back, left', chart: tc, grain: PI, nu: 12, nv: 18, B: lin([H, yW], [PI, yW]), T: fnp(PI - ST.tB, PI, ynB), L: sideB, R: lin([PI, yW], [PI, ynB(PI)]),
      segs: { side: ['L', ...fr(yW, yU)], arm: ['L', ...fr(yU, yT)], cb: ['R', 0, 1], waist: ['B', 0, 1], neck: ['T', 0, 1] } });
    pieces.push({ id: 'bodBR', name: 'Bodice back, right', chart: tc, grain: PI, nu: 12, nv: 18, B: lin([PI, yW], [3 * H, yW]), T: fnp(PI, PI + ST.tB, ynB), L: lin([PI, yW], [PI, ynB(PI)]), R: mir(sideB, PI),
      segs: { side: ['R', ...fr(yW, yU)], arm: ['R', ...fr(yU, yT)], cb: ['L', 0, 1], waist: ['B', 0, 1], neck: ['T', 0, 1] } });
    const sFab = o.trim || o.lace; pieces.push({ ...ST.strap(1, 'strapL', 'Shoulder strap, left', sw), ...(sFab ? { fab: sFab } : {}) }, { ...ST.strap(-1, 'strapR', 'Shoulder strap, right', sw), ...(sFab ? { fab: sFab } : {}) });
    const sk = (id, name, p0, p1, g, segs) => pieces.push({ id, name, chart: tc, grain: g, nu: p1 - p0 > 2 ? 22 : 12, nv: 22, B: lin([p0, yHem], [p1, yHem]), T: lin([p0, yW], [p1, yW]), L: lin([p0, yHem], [p0, yW]), R: lin([p1, yHem], [p1, yW]), segs: { hem: ['B', 0, 1], waist: ['T', 0, 1], ...segs } });
    sk('skF', 'Skirt front', -H, H, 0, { sideR: ['L', 0, 1], sideL: ['R', 0, 1] });
    sk('skBL', 'Skirt back, left', H, PI, PI, { side: ['L', 0, 1], cb: ['R', 0, 1] });
    sk('skBR', 'Skirt back, right', PI, 3 * H, PI, { side: ['R', 0, 1], cb: ['L', 0, 1] });
    const zTop = ynB(PI) - 0.5, zBot = Math.max(yHem + 4, y.hip - 2), zp = q => { const P = shell(PI, q); return [0, P[1], P[2] - 0.2]; };
    const zpath = []; for (let i = 0; i <= 8; i++) zpath.push(zp(lerp(zBot, zTop, i / 8)));
    pieces.push({ id: 'zip', name: 'Back zip', kind: 'zip', ribbon: true, width: 2.4, nv: 24, path: zpath, out: () => [0, 0, -1] });
    const zf = frac(zBot, yHem, yW);
    const ops = [
      { name: 'Overlock the raw edges', machine: 'overlock3', seam: 'edge', stitch: ['skF.sideL', 'skF.sideR', 'skBL.side', 'skBR.side', 'skBL.cb', 'skBR.cb', 'bodF.sideL', 'bodF.sideR', 'bodBL.side', 'bodBR.side'].map(e => ({ e, in: 0.2 })), note: 'Dress cloths fray easily. Every seam edge is trimmed and wrapped by a three-thread overlock first, so the seams can later be pressed open.' },
      { name: 'Finish neckline and armholes', machine: 'lock', seam: 'topstitch', stitch: ['bodF.neck', 'bodBL.neck', 'bodBR.neck', 'bodF.armL', 'bodF.armR', 'bodBL.arm', 'bodBR.arm'].map(e => ({ e, in: 0.5 })), note: 'A facing or bias binding encloses the curved edges; shown here as the row of stitching that holds it.' },
      { name: 'Waist seams', machine: 'lock', seam: 'superimposed', joins: [J('bodF.waist', 'skF.waist'), J('bodBL.waist', 'skBL.waist'), J('bodBR.waist', 'skBR.waist')], note: 'Bodice and skirt panels are joined in pairs while they are still flat.' },
      { name: 'Centre back seam below the zip', machine: 'lock', seam: 'superimposed', joins: [J('skBL.cb', 'skBR.cb')], stitch: [{ e: 'skBL.cb', s: [0, zf], in: 0.2 }], note: 'Sewn from the hem up to where the zip will end.' },
      { name: 'Set in the back zip', machine: 'lock', seam: 'zip', bring: ['zip'], joins: [J('bodBL.cb', 'bodBR.cb')], stitch: [{ e: 'bodBL.cb', in: 0.7 }, { e: 'bodBR.cb', in: 0.7 }, { e: 'skBL.cb', s: [zf, 1], in: 0.7 }, { e: 'skBR.cb', s: [zf, 1], in: 0.7 }], note: 'With a zipper foot the needle runs close beside the teeth, down one tape and up the other.' },
      { name: 'Side seams', machine: 'lock', seam: 'superimposed', joins: [J('bodF.sideL+skF.sideL', 'bodBL.side+skBL.side'), J('bodF.sideR+skF.sideR', 'bodBR.side+skBR.side')], note: 'One run from underarm to hem on each side closes the dress.' },
      { name: 'Attach the shoulder straps', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR'], tacks: [['strapL', 0.5, 0.03], ['strapL', 0.5, 0.97], ['strapR', 0.5, 0.03], ['strapR', 0.5, 0.97]], note: 'Each strap is a folded band of the dress cloth. Its ends are caught under the facing at the top corners of the bodice front and back and held by a bartack.' },
      { name: 'Hem', machine: 'lock', seam: 'hem', stitch: ['skF.hem', 'skBL.hem', 'skBR.hem'].map(e => ({ e, in: 2 })), note: 'A turned hem. Finer dresses use a blindstitch machine, whose curved needle catches only a thread of the outer cloth.' },
    ];
    if (o.trim) {   // contrast trim: the outer half of each cup, and a binding round the hem
      const ids = ['hemBind'];
      // Each cup panel lies round the outside of the breast: its inner edge drops from the strap down the outer curve of
      // the breast and hooks in under it; its outer edge is the armhole and the side seam.
      const q0 = y.under + 0.3, q1 = yT - 0.2, iTop = ST.tF - 0.07, inner = q => { const t = clamp((q - q0) / (q1 - q0), 0, 1); return iTop + 0.09 * Math.sin(PI * t) - 0.42 * Math.pow(1 - t, 4); }, outer = q => H - ST.armF(q) - 0.02;
      for (const sgn of [1, -1]) { const sd = sgn > 0 ? 'L' : 'R', m = f => sgn > 0 ? f : mir(f); ids.push('cup' + sd);
        const sp = { id: 'cup' + sd, name: `Cup panel, ${sgn > 0 ? 'left' : 'right'}`, chart: tc, grain: sgn * (ST.tF + H) / 2, nu: 10, nv: 18, layer: 1, fab: o.trim, B: m(lin([inner(q0), q0], [outer(q0), q0])), T: m(lin([inner(q1), q1], [outer(q1), q1])), L: m(fnq(inner, q0, q1)), R: m(fnq(outer, q0, q1)) };
        if (sgn < 0) { [sp.L, sp.R] = [sp.R, sp.L]; const Bq = sp.B, Tq = sp.T; sp.B = u => Bq(1 - u); sp.T = u => Tq(1 - u); }
        pieces.push(sp); }
      pieces.push({ id: 'hemBind', name: 'Hem binding', chart: tc, grain: 0, nu: 40, nv: 2, layer: 1.2, fab: o.trim, rot: true, B: lin([-PI, yHem - 0.2], [PI, yHem - 0.2]), T: lin([-PI, yHem + 1.5], [PI, yHem + 1.5]), L: lin([-PI, yHem - 0.2], [-PI, yHem + 1.5]), R: lin([PI, yHem - 0.2], [PI, yHem + 1.5]) });
      ops.push({ name: 'Stitch on the contrast trim', machine: 'cover', seam: 'hem', caught: ['cupL.r', 'cupR.l'], bring: ids, stitch: [{ e: 'cupL.b', in: 0.3 }, { e: 'cupR.b', in: 0.3 }, { e: 'cupL.l', in: 0.3 }, { e: 'cupR.r', in: 0.3 }, { e: 'hemBind.t', in: 0.3, rows: 2 }], note: 'The red cup panels, which lie round the outside of each breast, and the binding round the hem are cut from a second colour and coverstitched on, so the stitching stretches with the dress. The straps are made from the same red.' });
    }
    if (o.lace) {   // bands of lace laid round the dress: at the top edge, under the bust, a wide one at the waist, then evenly down to the hem
      const top = Math.min(ynF(0), yU) - 0.2, bands = [[top - 3, top], [y.under - 1.6, y.under + 0.6], [yW - 5.5, yW + 1.5]];
      for (let q = yW - 11.7; q - 3.4 > yHem + 6; q -= 9.6) bands.push([q - 3.4, q]);
      bands.push([yHem + 0.3, yHem + 3.6]);
      const ids = bands.map(([q0, q1], i) => { const id = 'lace' + (i + 1);
        pieces.push({ id, name: `Lace band ${i + 1}`, chart: tc, grain: 0, nu: 48, nv: 3, layer: 1.2, fab: o.lace, rot: true, B: lin([-PI, q0], [PI, q0]), T: lin([-PI, q1], [PI, q1]), L: lin([-PI, q0], [-PI, q1]), R: lin([PI, q0], [PI, q1]) }); return id; });
      ops.push({ name: 'Stitch on the lace bands', machine: 'lock', seam: 'topstitch', bring: ids, stitch: ids.flatMap(b => [{ e: b + '.t', in: 0.25 }, { e: b + '.b', in: 0.25 }]), note: 'Each band of lace is laid round the dress and stitched down along both edges. On the real dress the body between the bands is made of narrow overlapping tiers of jersey, and the top is a sheer yoke over the shoulders; here the tiers are a print on plain panels and the yoke is left out, with lace straps instead.' });
    }
    return { pieces, trims: [], ops };
  }

  // Points of a taut strap from the crest of the shoulder (E) straight down the back, as seen from behind, to the
  // point x = Tx at height yE, lying on the body and lifted d off it along the surface's own normal. (On top of the
  // shoulder that normal is mostly upwards; a sideways-only lift left the strap under the skin there, and stepping
  // the strap in the chart's angle made it turn along the shoulder.)
  function crestToBack(shell, E, Tx, yE, d) {
    const H = PI / 2, out = [];
    const onBack = (x, q) => { const ax = Math.abs(x), sx = x < 0 ? -1 : 1; if (shell(H, q)[0] <= ax) return shell(sx * H, q); let lo = 0, hi = H; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (shell(PI - m, q)[0] < ax) lo = m; else hi = m; } return shell(sx * (PI - (lo + hi) / 2), q); };
    const nrm = (x, q) => { const P = onBack(x, q), n = cross(sub(onBack(x + 0.4, q), P), sub(onBack(x, q - 0.4), P)), l = len(n); let v = l < 1e-4 ? [0, 1, -0.4] : n; if (v[1] * 0.5 - v[2] < 0) v = [-v[0], -v[1], -v[2]]; return norm(v); };
    // close together at the top, where the shoulder is nearly level and a small step down is a long one back: straight across it the strap went through the body
    for (let i = 1; i <= 30; i++) { const u = Math.pow(i / 30, 2.2), x = lerp(E[0], Tx, u), q = lerp(E[1], yE, u), P = onBack(x, q), n = nrm(x, q); out.push([P[0] + n[0] * d, P[1] + n[1] * d, P[2] + n[2] * d]); }
    return out;
  }

  // A strap from a front corner (strapTop) up over the crest of the shoulder and straight down the back to an anchor:
  // mT is the anchor's angle from the centre back (negative = across on the other side), yE its height.
  function strapOver(body, shell, ST, sgn, id, name, sw, mT, yE, extra = 0) {
      const y = body.y, H = PI / 2, S = ST.strap(sgn, id, name, sw), P0 = S.path; let n0 = 0; for (let i = 1; i < P0.length; i++) if (P0[i][1] > P0[n0][1]) n0 = i;
      // Down the back the strap is taut, so it runs straight (as seen from behind) from the top of the shoulder to its
      // anchor on the back edge, lying on the body. (Stepping it in the chart's angle made it turn along the shoulder.)
      // the crest of the shoulder at the strap's distance from the middle: the strap passes over it, not through it
      const xs = Math.abs(P0[n0][0]); let qlo = P0[n0][1] - 2, qhi = y.neck + 1; for (let k = 0; k < 22; k++) { const m = (qlo + qhi) / 2; if (shell(H, m)[0] > xs) qlo = m; else qhi = m; }
      const C = shell(sgn * H, qlo), keep = P0.slice(0, Math.max(1, n0 - 1)).filter(p => p[1] < C[1] - 0.6); keep.push([C[0], C[1] + 0.25, C[2] + 1.3], [C[0], C[1] + 0.5, C[2]]);
      const E = [C[0], C[1], C[2]], so = S.out, Tx = shell(sgn * (PI - mT), yE)[0];
      keep.push(...crestToBack(shell, E, Tx, yE, 0.55 + extra));
      for (let n = 0; n < 4; n++) for (let i = 1; i + 1 < keep.length; i++) if (dist(keep[i], C) < 6) { const a = keep[i - 1], b = keep[i + 1], t = dist(a, keep[i]) / ((dist(a, keep[i]) + dist(keep[i], b)) || 1), m = lerp3(a, b, t), q = lerp3(keep[i], m, 0.5); keep[i] = [q[0], Math.max(q[1], keep[i][1]), q[2]]; }   // no kink where the front part, the crest and the back part meet; never lower than it was
      return ({ ...S, nv: 90, path: keep, out: c => { const b = clamp((E[1] - c[1]) / 6, 0, 1), k = smooth(E[2] + 2.5, E[2] - 2, c[2]); if (k <= 0) return so(c); const B = norm([c[0] * b * 0.3, 1 - b, -1 - b]); return k >= 1 ? B : norm(lerp3(norm(so(c)), B, k)); } });   /* behind the shoulder top the strap faces up and back, and it turns to that on its way over */
  }

  // Slip dress: a close mini dress on thin straps. Front and back are one piece each from hem to top; the back is
  // cut low and straight. o.cross: the straps cross over the back. o.open: one side is left open from underarm to
  // hem and bridged by four thin straps.
  function slipdress(body, fit, o = {}) {
    const y = body.y, H = PI / 2, yHem = Math.max(y.knee + 4, y.waist - fit.length), shell = SF.makeShell(body, { ease: fit.ease, loose: 0.12, hangTop: y.waist, soft: true, full: true }), tc = torsoChart(shell);
    const sw = 1.0, yU = y.armpit - 3.5, ST = strapTop(body, shell, yU, { at: 0.34, x: 0.5, w: sw }), yT = ST.yA, nF = ST.neckF(fit.neck, 2.2), ynF = th => nF(th), gap = o.open ? 0.3 : 0;
    const hemZ = th => { const t = th * 5 / PI + 0.5; return yHem + 5 * (1 - 2 * Math.abs(t - Math.floor(t + 0.5))); };   /* o.points: the hem falls in points, lowest at each side seam and at the centres */
    const ff = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], sideF = fnq(q => H - ST.armF(q), yHem, yT), openF = fnq(q => Math.min(H - gap, H - ST.armF(q)), yHem, yT);
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: o.points ? 60 : 24, nv: 40, B: o.points ? fnp(-H, H, hemZ) : lin([-H, yHem], [H - gap, yHem]), T: fnp(-ST.tF, ST.tF, ynF), L: mir(sideF), R: openF, segs: { sideR: ['L', ...ff(yHem, yU)], armR: ['L', ...ff(yU, yT)], sideL: ['R', ...ff(yHem, yU)], armL: ['R', ...ff(yU, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'back', name: 'Back', chart: tc, grain: PI, nu: o.points ? 60 : 24, nv: 34, B: o.points ? fnp(H, 3 * H, hemZ) : lin([H + gap, yHem], [3 * H, yHem]), T: fnp(H + gap, 3 * H, th => yU - 1.2 * Math.pow(Math.cos(th - PI), 2)), L: lin([H + gap, yHem], [H + gap, yU]), R: lin([3 * H, yHem], [3 * H, yU]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } },
    ];
    for (const sgn of [1, -1]) {   // strap: up from the front corner, over the shoulder, and down the back to the top edge
      pieces.push(strapOver(body, shell, ST, sgn, 'strap' + (sgn > 0 ? 'L' : 'R'), `Shoulder strap, ${sgn > 0 ? 'left' : 'right'}`, sw, o.cross ? -0.42 : 0.5, yU - 0.6, o.cross && sgn > 0 ? 0.25 : 0));
    }
    const ties = [];
    if (o.open) for (const [i, q] of [yU - 0.7, y.waist + 5, y.hip + 3, Math.max(yHem + 5, y.hip - 9)].entries()) {   // four thin straps across the open side, the first right at its top under the arm
      const path = []; for (let k = 0; k <= 6; k++) { const P = shell(lerp(H - gap - 0.05, H + gap + 0.05, k / 6), q), n = outOf(P); path.push([P[0] + n[0] * 0.4, P[1], P[2] + n[2] * 0.4]); }
      ties.push('tie' + (i + 1)); pieces.push({ id: 'tie' + (i + 1), name: `Side strap ${i + 1}`, ribbon: true, width: 0.9, nv: 10, small: true, path });
    }
    const edge = ['front.neck', 'front.armL', 'front.armR', 'back.top', ...(o.open ? ['front.sideL', 'back.sideL'] : [])];
    const ops = [
      { name: o.open ? 'Side seam' : 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: o.open ? [J('front.sideR', 'back.sideR', 0.1)] : [J('front.sideL', 'back.sideL', 0.1), J('front.sideR', 'back.sideR', 0.1)], bring: ['front', 'back'], note: o.open ? 'Only one side is seamed. The other stays open from underarm to hem; its two edges will be finished and held together by the side straps.' : 'A slip dress is two pieces: one run down each side from underarm to hem closes it. The four-thread overlock stretches with the cloth.' },
      { name: 'Bind the top edges', machine: 'cover', seam: 'hem', stitch: edge.map(e => ({ e, in: 0.5, rows: 2 })), note: `Neckline, armholes and the low back ${o.open ? 'and both edges of the open side ' : ''}are bound with a narrow strip of the dress cloth fed through a folder and coverstitched in one pass.` },
      { name: 'Attach the shoulder straps', machine: 'bartack', seam: 'bartack', bring: ['strapL', 'strapR'], tacks: [['strapL', 0.5, 0.02], ['strapL', 0.5, 0.98], ['strapR', 0.5, 0.02], ['strapR', 0.5, 0.98]], note: o.cross ? 'Thin rouleau straps: a tube of the dress cloth turned right side out. Each runs from a front corner over the shoulder and crosses to the opposite side of the back, where a bartack holds it. The crossing keeps them from slipping off the shoulders.' : 'Thin rouleau straps: a tube of the dress cloth turned right side out, bartacked to the front corner and to the top of the back.' },
      ...(o.open ? [{ name: 'Bartack the side straps', machine: 'bartack', seam: 'bartack', bring: ties, tacks: ties.flatMap(t => [[t, 0.5, 0.08], [t, 0.5, 0.92]]), note: 'Three short straps of the same rouleau bridge the open side at the waist, the hip and the thigh. Each end is bartacked to the bound edge.' }] : []),
      { name: 'Hem', machine: 'cover', seam: 'hem', stitch: ['front.hem', 'back.hem'].map(e => ({ e, in: 1.2, rows: 2 })), note: 'A coverstitched hem, which stretches with the cloth.' },
    ];
    const trims = [];
    if (o.points) {   // metal mesh: nothing is sewn
      const notes = ['Metal mesh is not sewn. The side edges are joined by opening the rings along one edge with pliers, hooking them through the other, and closing them again.', 'The top edges need no binding: the edge is the last row of plates. Loose rings are closed.', 'The straps are lengths of curb chain, linked to the top corners of the front and crossed over the back.', 'The hem is cut in points by removing plates along a zigzag. On the real dress strips of mesh hang below each point as a fringe; that fringe is not modelled here.'];
      ops.forEach((q, i) => { q.note = notes[i]; q.machine = 'bartack'; q.seam = 'bartack'; q.selfEdged = true; if (q.stitch) { q.tacks = [['front', 0.5, 0.5], ['back', 0.5, 0.5]]; delete q.stitch; } });
    }
    return { pieces, trims, ops };
  }

  // Skirt: a fitted yoke band from the waist, and below it a skirt that flares away from the body. The flare is
  // extra cloth, so it cannot hang flat: it falls into waves (o.waves), is pressed into knife pleats (o.pleats),
  // or is gathered into two tiers of ruffle (o.tiers). o.vband: the yoke dips to a V at the centre front.
  // o.chain: no yoke at all; a straight panel of metal mesh hung low on the hips from a chain.
  function skirt(body, fit, o = {}) {
    const y = body.y, H = PI / 2, e = fit.ease ?? 0.5, band = o.chain ? 0 : (o.band ?? 8), yTop = y.waist + (fit.rise ?? 0), yY = yTop - band, L = fit.length, yHem = Math.max(y.knee + 2, yY - L);
    const shell = SF.makeShell(body, { ease: e, loose: 1, hangTop: yY, full: true }), tc = torsoChart(shell), k = (fit.flare ?? 0) / 100;
    const vF = th => o.vband ? o.vband * Math.exp(-Math.pow(th / 0.55, 2)) : 0, topF = th => yTop - vF(th), botF = th => yY - 0.8 * vF(th), CA = 0.95, dipB = th => { if (!o.chain) return 0; let t = ((th + PI) % TAU + TAU) % TAU - PI; t = Math.abs(t); return t <= CA ? 1.6 * (1 - Math.pow(t / CA, 2)) : 7 * Math.sin(PI * (t - CA) / (PI - CA)); };   /* o.chain: the top edge is highest where the chains hold it (the two front corners and the centre back) and sags between */
    const tri = t => 2 * Math.abs(t - Math.floor(t + 0.5));   // 0..1 triangle wave of period 1
    // the flared surface: out from the hanging shell by the flare, plus the folds the extra cloth falls into
    const flared = (kk, base, fold) => ({ orient: 1, yq: true, f: (th, q) => {
      const P = shell(th, q), n = outOf(P), d = Math.max(0, yY - q), r = base + kk * d + fold(th, d);
      return [P[0] + n[0] * r, q, P[2] + n[2] * r];
    } });
    const nW = o.waves || 12, wave = amp => (th, d) => amp * Math.pow(Math.min(1, d / Math.max(4, L)), 0.9) * (0.5 + 0.5 * Math.sin(nW * th + 0.7 * Math.sin(3 * th)));
    const nP = o.pleats || 0, pleat = (th, d) => (0.35 + 0.045 * d) * tri(nP * th / TAU);   // knife pleats: a sawtooth that opens towards the hem
    const gather = amp => (th, d) => amp * (0.35 + 0.65 * Math.min(1, d / 6)) * (0.5 + 0.5 * Math.sin(nW * 2 * th + 1.3 * Math.sin(5 * th)));   // gathers start full at the seam
    const pieces = [], trims = [], ops = [], nu = nP ? 110 : 56;
    const half = (id, name, chart, back, q0f, q1, extra = {}) => { const a = back ? H : -H, b = back ? 3 * H : H, top = typeof q0f === 'function' ? fnp(a, b, q0f) : lin([a, q0f], [b, q0f]), tL = typeof q0f === 'function' ? q0f(a) : q0f, tR = typeof q0f === 'function' ? q0f(b) : q0f;
      pieces.push({ id, name, chart, grain: back ? PI : 0, nu, nv: 16, B: lin([a, q1], [b, q1]), T: top, L: lin([a, q1], [a, tL]), R: lin([b, q1], [b, tR]), segs: { [back ? 'sideL' : 'sideR']: ['L', 0, 1], [back ? 'sideR' : 'sideL']: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] }, ...extra }); };
    if (band) {
      const yk = (id, name, back) => { const a = back ? H : -H, b = back ? 3 * H : H, tf = back ? () => yTop : topF, bf = back ? () => yY : botF;
        pieces.push({ id, name, chart: tc, grain: back ? PI : 0, nu: 30, nv: 6, B: fnp(a, b, bf), T: fnp(a, b, tf), L: lin([a, yY], [a, yTop]), R: lin([b, yY], [b, yTop]), segs: { [back ? 'sideL' : 'sideR']: ['L', 0, 1], [back ? 'sideR' : 'sideL']: ['R', 0, 1], bot: ['B', 0, 1], top: ['T', 0, 1] } }); };
      yk('yokeF', o.shirred ? 'Shirred waistband, front' : 'Yoke front', false); yk('yokeB', o.shirred ? 'Shirred waistband, back' : 'Yoke back', true);
      ops.push({ name: 'Side seams of the yoke', machine: 'overlock4', seam: 'superimposed', joins: [J('yokeF.sideL', 'yokeB.sideL', 0.1), J('yokeF.sideR', 'yokeB.sideR', 0.1)], bring: ['yokeF', 'yokeB'], note: o.shirred ? 'The waistband is a wide strip that will be shirred: rows of elastic thread sewn across it pull it in so it grips the waist without a zip.' : 'The yoke is the fitted part of the skirt: a shaped band that follows the waist and high hip. Because it is cut to the body, the fullness below can start lower down and the waist stays smooth.' });
      if (o.shirred) ops.push({ name: 'Shirr the waistband', machine: 'lock', seam: 'elastic', stitch: [0.2, 0.4, 0.6, 0.8].flatMap(v => ['yokeF', 'yokeB'].map(p => ({ p, uv: [[0.02, v], [0.98, v]] }))), note: 'Parallel rows of lockstitch with elastic thread wound on the bobbin. Each row draws the cloth up, and together they make a stretchy, puckered band. A little frill is left standing above the top row.' });
    }
    const top = band ? botF : th => yTop - dipB(th);
    if (o.tiers) {
      const yMid = yY - 0.5 * L, cu = flared(k * 1.1, 0.9, gather(1.5)), cl = flared(k * 0.9, 0.1, gather(1.7));
      half('lowF', 'Lower tier, front', cl, false, yMid + 3, yHem); half('lowB', 'Lower tier, back', cl, true, yMid + 3, yHem);
      half('upF', 'Upper tier, front', cu, false, top, yMid, { layer: 1 }); half('upB', 'Upper tier, back', cu, true, top, yMid, { layer: 1 });
      ops.push({ name: 'Side seams of the tiers', machine: 'overlock4', seam: 'superimposed', joins: [J('upF.sideL', 'upB.sideL', 0.2), J('upF.sideR', 'upB.sideR', 0.2), J('lowF.sideL', 'lowB.sideL', 0.2), J('lowF.sideR', 'lowB.sideR', 0.2)], bring: ['upF', 'upB', 'lowF', 'lowB'], note: 'Each tier is a strip about one and a half times as long as the edge it will be sewn to. Its ends are joined first, making two rings of cloth.' });
      ops.push({ name: 'Gather the upper tier on to the waistband', machine: 'overlock4', seam: 'elastic', joins: [J('yokeF.bot', 'upF.top', 0.5), J('yokeB.bot', 'upB.top', 0.5)], note: 'A gathering foot pushes the longer strip into small folds as it is sewn to the shorter edge. Those gathers are what make a ruffle stand out.' });
      ops.push({ name: 'Gather the lower tier on under the upper', machine: 'overlock4', seam: 'elastic', stitch: [{ e: 'lowF.top', in: 0.5 }, { e: 'lowB.top', in: 0.5 }], note: 'The lower tier is gathered on to a plain lining a few centimetres above the hem of the upper tier, so the upper ruffle overlaps and hides the seam.' });
      ops.push({ name: 'Hem both tiers', machine: 'overlock3', seam: 'edge', stitch: ['upF.hem', 'upB.hem', 'lowF.hem', 'lowB.hem'].map(s => ({ e: s, in: 0.2 })), note: 'A narrow rolled hem on a three-thread overlock: the edge is curled under and wrapped in thread, which keeps a ruffle light and lets it flutter.' });
    } else {
      const ch = o.chain ? flared(0.02, 0.15, () => 0) : flared(k, 0, nP ? pleat : wave(o.amp ?? 2.4));
      half('skF', o.chain ? 'Front panel' : 'Skirt front', ch, false, top, yHem); half('skB', o.chain ? 'Back panel' : 'Skirt back', ch, true, top, yHem);
      ops.push({ name: 'Side seams of the skirt', machine: o.chain ? 'bartack' : 'overlock4', seam: o.chain ? 'bartack' : 'superimposed', joins: [J('skF.sideL', 'skB.sideL', 0.2), J('skF.sideR', 'skB.sideR', 0.2)], bring: ['skF', 'skB'],
        note: o.chain ? 'Metal mesh is not sewn. The two panels are joined down each side by opening the rings along one edge with pliers, hooking them through the other edge, and closing them again.' : nP ? 'The skirt is cut as a long straight strip, hemmed first, then pleated: folded into knife pleats in a pleating machine and set with heat, so each fold stays sharp. Only then are its ends joined.' : 'The skirt is cut as a part of a ring: its top edge fits the yoke and its hem is much longer. That extra length cannot lie flat, so it falls into soft waves.' });
      if (band) ops.push({ name: nP ? 'Sew the pleated skirt to the yoke' : 'Sew the skirt to the yoke', machine: 'overlock4', seam: 'superimposed', joins: [J('yokeF.bot', 'skF.top', nP ? 0.5 : 0.12), J('yokeB.bot', 'skB.top', nP ? 0.5 : 0.12)], note: nP ? 'The pleats are stitched down flat along the top edge and that edge is sewn to the yoke. Below the seam they are free to open as the wearer moves.' : 'One seam round the high hip joins the flared skirt to the fitted yoke.' });
      ops.push({ name: 'Hem', machine: o.chain ? 'bartack' : 'cover', seam: o.chain ? 'bartack' : 'hem', selfEdged: !!o.chain, stitch: o.chain ? undefined : ['skF.hem', 'skB.hem'].map(s => ({ e: s, in: nP ? 1.5 : 0.8, rows: 2 })), tacks: o.chain ? [['skF', 0.5, 0.02], ['skB', 0.5, 0.02]] : undefined, note: o.chain ? 'The mesh needs no hem: its edge is simply the last row of plates. The corners are checked and any open rings closed.' : 'A narrow hem. On a flared skirt the hem is a long curve, so it is kept narrow or it would pucker.' });
    }
    if (o.chain) {
      // One chain: from the front panel's top corner on one side it rises over the hip, runs round the back resting on
      // the hips, and comes down to the other front corner. A short chain drops from its middle to the centre of the
      // back panel's top edge. So the skirt hangs from two points in front and one behind.
      const cs = SF.makeShell(body, { ease: 0.3, loose: 0, full: true }), a0 = CA, yC = Math.min(y.waist - 2, yTop + 8.5), ring = [], pt = (th, q, d = 0.35) => { const P = (q <= yTop + 0.5 ? shell : cs)(th, q), n = outOf(P); return [P[0] + n[0] * d, q, P[2] + n[2] * d]; };
      for (let i = 0; i <= 60; i++) { const th = lerp(a0, TAU - a0, i / 60), m = Math.min(th - a0, TAU - a0 - th), up = smooth(0, 0.8, m); ring.push(pt(th, lerp(yTop - 0.2, yC - 1.2 * Math.pow(Math.max(0, -Math.cos(th)), 2), up))); }   // sags a little at the centre back
      pieces.push({ id: 'chain', name: 'Hip chain', ribbon: true, width: 0.6, nv: 110, small: true, path: ring });
      const yB0 = yC - 1.2, yB1 = yTop - dipB(PI) - 0.3, drop = []; for (let i = 0; i <= 8; i++) drop.push(pt(PI, lerp(yB0, yB1, i / 8), 0.5));
      pieces.push({ id: 'drop', name: 'Back drop chain', ribbon: true, width: 0.6, nv: 16, small: true, path: drop, out: () => [0, 0, -1] });
      ops.push({ name: 'Link the panels to the hip chain', machine: 'bartack', seam: 'bartack', bring: ['chain', 'drop'], tacks: [['chain', 0.5, 0.01], ['chain', 0.5, 0.99], ['drop', 0.5, 0.95]], note: 'A fine chain rests on the hips. Its two ends are linked to the top corners of the front panel, and a short chain drops from its middle to the centre of the back panel. The skirt hangs from those three points: two in front, one behind. Between them the mesh sags under its own weight, which is why the back falls in a deep curve.' });
    } else if (!o.shirred) ops.push({ name: 'Elastic into the top edge', machine: 'cover', seam: 'hem', stitch: ['yokeF.top', 'yokeB.top'].map(s => ({ e: s, in: 1, rows: 2 })), note: 'The top of the yoke is folded over a band of elastic and coverstitched, so the skirt pulls on without a zip.' });
    return { pieces, trims, ops };
  }

  // A collar that stands up from the neckline, folds over and falls outside, longest at its front points.
  const foldCollar = (body, shell, ynF, ynB, frontFall) => ({ orient: 1, f(th, sv) {
    const y = body.y, fall = 4.6 + frontFall * Math.pow((1 + Math.cos(th)) / 2, 3), yn = Math.cos(th) > 0 ? ynF(th) : ynB(th), B = shell(th, yn), k = Math.min(1, sv / 0.4), rr = body.neckR + 0.9;
    const ring = [rr * Math.sin(th), Math.min(y.neck + 2.9 - 3.1 * Math.pow(Math.max(0, Math.cos(th)), 1.5), yn + 3), rr * Math.cos(th) + 0.4], top = lerp3(B, lerp3(B, ring, smooth(0.1, 0.6, Math.abs(th > PI ? TAU - th : th))), k * (2 - k)), h = norm([-B[0], 0, -B[2]]);
    if (sv <= 0.4) return top;
    const f = (sv - 0.4) / 0.6, o = 0.7 * Math.sin(Math.min(1, f * 3) * PI / 2) + 0.3 * fall * f, d = fall * Math.pow(f, 1.15) * 0.94 - 0.35 * Math.sin(Math.min(1, f * 3) * PI / 2);
    return [top[0] - h[0] * o, top[1] - d, top[2] - h[2] * o];
  } });

  // Tops that open down the centre front. o.kind: 'tube' is a strapless band with a zip; 'vest' is sleeveless with
  // shoulder seams, a stand collar and a zip; 'shirt' is the same body, longer, with a fold-over collar and snaps.
  function top(body, fit, o = {}) {   // o.pull (with kind 'vest'): stretch cloth, a one-piece front, a closed mock neck and no zip
    const y = body.y, H = PI / 2, e = fit.ease, tube = o.kind === 'tube', shirt = o.kind === 'shirt', shell = SF.makeShell(body, { ease: e, loose: 0.08, soft: true, full: true }), tc = torsoChart(shell);
    const yHem = Math.max(y.crotch + 3, y.waist + fit.crop), hemF = th => yHem - (o.point || 0) * Math.exp(-Math.pow(th / 0.45, 2)), pieces = [], trims = [], ops = [];
    let yTopC;   // top of the centre front opening
    if (tube) {
      const yT = y.bust + fit.top, topB = th => yT - 1.5 * Math.pow(Math.cos(th - PI), 2); yTopC = yT;
      pieces.push({ id: 'frontL', name: 'Front, left', chart: tc, grain: 0, nu: 14, nv: 14, B: fnp(0, H, hemF), T: lin([0, yT], [H, yT]), L: lin([0, hemF(0)], [0, yT]), R: lin([H, yHem], [H, yT]), segs: { cf: ['L', 0, 1], side: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
      pieces.push({ id: 'frontR', name: 'Front, right', chart: tc, grain: 0, nu: 14, nv: 14, B: fnp(-H, 0, hemF), T: lin([-H, yT], [0, yT]), L: lin([-H, yHem], [-H, yT]), R: lin([0, hemF(0)], [0, yT]), segs: { cf: ['R', 0, 1], side: ['L', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
      pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 26, nv: 14, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, topB), L: lin([H, yHem], [H, yT]), R: lin([3 * H, yHem], [3 * H, yT]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
      ops.push({ name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('frontL.side', 'back.sideL', 0.1), J('frontR.side', 'back.sideR', 0.1)], bring: ['frontL', 'frontR', 'back'], note: 'A tube top is a band round the chest: two fronts and a back, closed down each side. With no straps, only its fit holds it up, so it is cut smaller than the body and stretches on.' });
      ops.push({ name: 'Elastic into the top and bottom edges', machine: 'zigzag', seam: 'elastic', stitch: ['frontL.top', 'frontR.top', 'back.top', 'frontL.hem', 'frontR.hem', 'back.hem'].map(s => ({ e: s, in: 0.3, zig: true })), note: 'Clear elastic is zigzagged inside both edges. The top one often has a silicone gripper strip on its inner face, which is what stops a strapless top sliding down.' });
      ops.push({ name: 'Turn the edges and coverstitch', machine: 'cover', seam: 'hem', stitch: ['frontL.top', 'frontR.top', 'back.top', 'frontL.hem', 'frontR.hem', 'back.hem'].map(s => ({ e: s, in: 0.8, rows: 2 })), note: 'Each edge is folded over its elastic and held by a coverstitch.' });
    } else {
      const big = Math.max(0, body.M.chest * 0.052 - 4.8), yU = y.armpit - 3 - big, yS = y.shoulder + 0.1, yT = y.neck - 0.3, sc = roundScoop(0.44, yU, yS), ynF = neckFn(yT, fit.neck, shirt ? 3.5 : 1.6), ynB = neckFn(yT, 1.2, 2); yTopC = ynF(0);
      const fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], sideF = fnq(q => H - sc(q), yHem, yT), sideB = fnq(q => H + sc(q), yHem, yT), edge = sd => ({ side: [sd, ...fr(yHem, yU)], arm: [sd, ...fr(yU, yS)], sh: [sd, ...fr(yS, yT)] });
      const P = !!o.pull, fL = P ? 'front' : 'frontL', fR = P ? 'front' : 'frontR', sfx = (sd, k) => P ? k + sd : k, seam = P ? 'overlock4' : 'lock';
      if (P) pieces.push({ id: 'front', name: 'Front', chart: tc, grain: 0, nu: 28, nv: 34, B: fnp(-H, H, hemF), T: fnp(-H, H, ynF), L: mir(sideF), R: sideF, segs: { sideR: ['L', ...fr(yHem, yU)], armR: ['L', ...fr(yU, yS)], shR: ['L', ...fr(yS, yT)], sideL: ['R', ...fr(yHem, yU)], armL: ['R', ...fr(yU, yS)], shL: ['R', ...fr(yS, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] } });
      else {
      pieces.push({ id: 'frontL', name: 'Front, left', chart: tc, grain: 0, nu: 14, nv: 34, B: fnp(0, H, hemF), T: fnp(0, H, ynF), L: lin([0, hemF(0)], [0, ynF(0)]), R: sideF, segs: { cf: ['L', 0, 1], ...edge('R'), hem: ['B', 0, 1], neck: ['T', 0, 1] } });
      pieces.push({ id: 'frontR', name: 'Front, right', chart: tc, grain: 0, nu: 14, nv: 34, B: fnp(-H, 0, hemF), T: fnp(-H, 0, ynF), L: mir(sideF), R: lin([0, hemF(0)], [0, ynF(0)]), segs: { cf: ['R', 0, 1], ...edge('L'), hem: ['B', 0, 1], neck: ['T', 0, 1] } }); }
      pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 26, nv: 34, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, ynB), L: sideB, R: mir(sideB, PI), segs: { sideL: ['L', ...fr(yHem, yU)], armL: ['L', ...fr(yU, yS)], shL: ['L', ...fr(yS, yT)], sideR: ['R', ...fr(yHem, yU)], armR: ['R', ...fr(yU, yS)], shR: ['R', ...fr(yS, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] } });
      ops.push({ name: 'Shoulder seams', machine: seam, seam: 'superimposed', joins: [J(fL + '.' + sfx('L', 'sh'), 'back.shL', 0.3), J(fR + '.' + sfx('R', 'sh'), 'back.shR', 0.3)], bring: P ? ['front', 'back'] : ['frontL', 'frontR', 'back'], note: P ? 'Foil-coated stretch cloth is sewn on the overlock with a strip of clear elastic in the shoulder seam, and held with clips, not pins: a pin hole in the foil never closes.' : 'Coated cloth and faux leather are sewn with a long stitch and a roller or Teflon foot, because the surface drags under a metal one. Nothing is pinned: every needle hole stays for good.' });
      ops.push({ name: 'Side seams', machine: seam, seam: 'superimposed', joins: [J(fL + '.' + sfx('L', 'side'), 'back.sideL', 0.1), J(fR + '.' + sfx('R', 'side'), 'back.sideR', 0.1)], note: P ? 'From the armhole down to the hem, in one pass on the overlock.' : 'From the armhole down to the hem. The seam allowances are opened and glued or topstitched flat, since such cloth cannot be pressed with a hot iron.' });
      if (shirt) {
        const c0 = 0.2, c1 = TAU - 0.2;
        pieces.push({ id: 'collar', name: 'Collar', chart: foldCollar(body, shell, ynF, ynB, 3.6), grain: PI, nu: 40, nv: 8, layer: 1.5, turned: 0.42, rot: true, B: lin([c0, 0], [c1, 0]), T: lin([c0, 1], [c1, 1]), L: lin([c0, 0], [c0, 1]), R: lin([c1, 0], [c1, 1]) });
        ops.push({ name: 'Attach the collar', machine: 'lock', seam: 'superimposed', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.5 }, { e: 'collar.l', in: 0.5 }, { e: 'collar.r', in: 0.5 }], note: 'The collar is made up first (stitched, turned, topstitched), then sewn round the neckline.' });
      } else {
        const c0 = P ? 0 : 0.05, c1 = P ? TAU : TAU - 0.05, yc0 = y.neck - 0.6, yc1 = y.neck + (P ? 2.6 : 3.4);
        pieces.push({ id: 'collar', name: P ? 'Mock neck' : 'Stand collar', chart: torsoChart(SF.makeShell(body, { ease: 0.8, loose: 0 })), grain: PI, nu: 36, nv: 3, layer: 1, rot: true, B: lin([c0, yc0], [c1, yc0]), T: lin([c0, yc1], [c1, yc1]), L: lin([c0, yc0], [c0, yc1]), R: lin([c1, yc0], [c1, yc1]) });
        ops.push({ name: P ? 'Attach the mock neck' : 'Attach the stand collar', machine: seam, seam: 'superimposed', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.3 }], note: P ? 'A doubled band of the cloth, joined into a ring and cut a little shorter than the neckline, is stretched on and overlocked. It stands a couple of centimetres up the neck and needs no fastening: the cloth stretches over the head.' : 'A straight band, folded double, sewn round the neckline. It ends each side of the zip.' });
      }
      ops.push({ name: 'Finish the armholes', machine: P ? 'cover' : 'lock', seam: P ? 'hem' : 'topstitch', stitch: (P ? ['front.armL', 'front.armR', 'back.armL', 'back.armR'] : ['frontL.arm', 'frontR.arm', 'back.armL', 'back.armR']).map(s => ({ e: s, in: 0.6, ...(P ? { rows: 2 } : {}) })), note: P ? 'The armhole edges are turned in once and coverstitched, which stretches with the cloth.' : 'The armhole edges are turned in over a narrow facing and topstitched.' });
      ops.push({ name: 'Hem', machine: P ? 'cover' : 'lock', seam: 'hem', stitch: (P ? ['front.hem', 'back.hem'] : ['frontL.hem', 'frontR.hem', 'back.hem']).map(s => ({ e: s, in: 1.2, ...(P ? { rows: 2 } : {}) })), note: P ? 'A single turned hem, coverstitched.' : 'A single turned hem. Coated cloth does not fray, so the raw edge can stay inside.' });
    }
    if (shirt) {   // snap fasteners down the centre front
      const n = 6, q1 = yTopC - 2, q0 = yHem + 4, ids = [];
      for (let i = 0; i < n; i++) { const P = shell(0, lerp(q1, q0, i / (n - 1))); ids.push('snap' + (i + 1)); trims.push(button('snap' + (i + 1), 'frontL', [0, P[1], P[2] + 0.45], [0, 0, 1], 0.55, 'tack')); }
      ops.push({ name: 'Set the snap fasteners', machine: 'buttonsew', seam: 'button', bring: ids, stitch: ['frontL.cf', 'frontR.cf'].map(s => ({ e: s, in: 1.4 })), note: 'The front edges are turned back as a placket and stitched. Snap fasteners are not sewn: a press drives a pronged cap through the cloth and clinches it into the socket on one front and the stud on the other. They are shown here at the button station, the nearest machine on this line.' });
    } else if (!o.pull) {
      const path = []; for (let i = 0; i <= 14; i++) { const q = lerp(hemF(0) + 0.3, yTopC - 0.3, i / 14), P = shell(0, q); path.push([0, q, P[2] + 0.5]); }
      pieces.push({ id: 'zip', name: 'Front zip', kind: 'zip', ribbon: true, width: 2.4, nv: 30, path, out: () => [0, 0, 1] });
      ops.splice(tube ? 1 : 2, 0, { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zip'], joins: [J('frontL.cf', 'frontR.cf')], stitch: [{ e: 'frontL.cf', in: 0.7 }, { e: 'frontR.cf', in: 0.7 }], note: 'An open-ended zip with metal teeth, left exposed as decoration: one tape is sewn to each front edge with a zipper foot, so the top opens completely.' });
    }
    return { pieces, trims, ops };
  }

  // Crop top with a racer back: a scoop-necked front, a back that narrows to a tongue between the shoulder blades,
  // wide straps from the front corners over the shoulders to the top of the tongue, and a band round the hem.
  function croptop(body, fit) {
    const y = body.y, H = PI / 2, shell = SF.makeShell(body, { ease: 0.4, loose: 0, soft: true }), tc = torsoChart(shell), sw = 4;
    const yHem = Math.min(y.under - 1, y.waist + fit.crop), yU = y.armpit - 3, ST = strapTop(body, shell, yU, { at: 0.62, x: 0.56, w: sw }), yT = ST.yA, nF = ST.neckF(fit.neck, 2.2), ynF = th => nF(th), yJ = lerp(y.armpit, y.shoulder, 0.55);
    const ff = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], sideF = fnq(q => H - ST.armF(q), yHem, yT), topB = th => yU + (yJ - yU) * Math.exp(-Math.pow((th - PI) / 0.5, 2));
    const pieces = [
      { id: 'front', name: 'Front', chart: tc, grain: 0, nu: 24, nv: 20, B: lin([-H, yHem], [H, yHem]), T: fnp(-ST.tF, ST.tF, ynF), L: mir(sideF), R: sideF, segs: { sideR: ['L', ...ff(yHem, yU)], armR: ['L', ...ff(yU, yT)], sideL: ['R', ...ff(yHem, yU)], armL: ['R', ...ff(yU, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] } },
      { id: 'back', name: 'Racer back', chart: tc, grain: PI, nu: 36, nv: 20, B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, topB), L: lin([H, yHem], [H, yU]), R: lin([3 * H, yHem], [3 * H, yU]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } },
    ];
    for (const sgn of [1, -1]) pieces.push(strapOver(body, shell, ST, sgn, 'strap' + (sgn > 0 ? 'L' : 'R'), `Shoulder strap, ${sgn > 0 ? 'left' : 'right'}`, sw, 0.12, yJ - 1));
    const bs = SF.makeShell(body, { ease: 0.6, loose: 0, soft: true }), b0 = yHem - 0.4, b1 = yHem + 2.6;
    pieces.push({ id: 'band', name: 'Hem band', chart: torsoChart(bs), grain: PI, nu: 40, nv: 2, layer: 1.2, rot: true, B: lin([0, b0], [TAU, b0]), T: lin([0, b1], [TAU, b1]), L: lin([0, b0], [0, b1]), R: lin([TAU, b0], [TAU, b1]) });
    const edge = ['front.neck', 'front.armL', 'front.armR', 'back.top'];
    const ops = [
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.25), J('front.sideR', 'back.sideR', 0.25)], bring: ['front', 'back'], note: 'Glossy tricot stretches a great deal in both directions, so every seam is a four-thread overlock whose looped threads stretch with it.' },
      { name: 'Join the straps to the racer back', machine: 'overlock4', seam: 'superimposed', bring: ['strapL', 'strapR'], tacks: [['strapL', 0.5, 0.03], ['strapL', 0.5, 0.97], ['strapR', 0.5, 0.03], ['strapR', 0.5, 0.97]], note: 'Each strap runs from a front corner over the shoulder to the top of the back, where the two meet. A racer back leaves the shoulder blades free, which is why it is used for sports tops.' },
      { name: 'Bind the neck and armholes', machine: 'cover', seam: 'hem', stitch: edge.map(s => ({ e: s, in: 0.5, rows: 2 })), note: 'A narrow folded strip of the same cloth is fed through a binder and coverstitched round every curved edge in one pass.' },
      { name: 'Attach the hem band', machine: 'cover', seam: 'hem', bring: ['band'], stitch: [{ e: 'band.t', in: 0.3, rows: 2 }, { e: 'band.b', in: 0.3 }], note: 'A wide band of the cloth folded over elastic. It is cut shorter than the body edge and stretched on, so it grips under the bust.' },
    ];
    return { pieces, trims: [], ops };
  }

  // Halter dress: a square bib front that narrows from the waist to the chest, held up by a band of eyelet trim that
  // runs up each edge of the bib and round the neck. The back is bare to the waist. Below, a long A-line skirt with
  // two bands of the same eyelet trim.
  function halterdress(body, fit) {
    const y = body.y, H = PI / 2, yW = y.waist, yHem = Math.max(y.ankle + 3, yW - fit.length), LACE = { print: 'eyelet' };
    const flare = Math.min(fit.flare * 0.0042, Math.max(0, (46 - body.M.hip / TAU - 2 - fit.ease) / (yW - yHem)));
    const shell = SF.makeShell(body, { ease: fit.ease, loose: 1, hangTop: yW, flare, flareTop: yW - 1, soft: true }), tc = torsoChart(shell);
    const yS = yW + 5, yTb = y.bust + 9, tb = angX(shell, yTb, 8.2 * body.M.chest / 92), fb = (a, b) => [frac(a, yW, yTb), frac(b, yW, yTb)];
    const eTh = q => q <= yS ? H : lerp(H, tb, Math.pow(frac(q, yS, yTb), 0.8)), edge = fnq(eTh, yW, yTb), topB = th => lerp(yW + 0.6, yS, Math.pow(Math.min(1, Math.abs(th - PI) / H), 1.2));
    const pieces = [
      { id: 'bib', name: 'Bib front', chart: tc, grain: 0, nu: 22, nv: 24, B: lin([-H, yW], [H, yW]), T: lin([-tb, yTb], [tb, yTb]), L: mir(edge), R: edge, segs: { sideR: ['L', ...fb(yW, yS)], edgeR: ['L', ...fb(yS, yTb)], sideL: ['R', ...fb(yW, yS)], edgeL: ['R', ...fb(yS, yTb)], waist: ['B', 0, 1], top: ['T', 0, 1] } },
      { id: 'bodB', name: 'Back bodice', chart: tc, grain: PI, nu: 26, nv: 6, B: lin([H, yW], [3 * H, yW]), T: fnp(H, 3 * H, topB), L: lin([H, yW], [H, yS]), R: lin([3 * H, yW], [3 * H, yS]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], waist: ['B', 0, 1], top: ['T', 0, 1] } },
    ];
    const sk = (id, name, p0, p1, g, segs) => pieces.push({ id, name, chart: tc, grain: g, nu: 26, nv: 30, B: lin([p0, yHem], [p1, yHem]), T: lin([p0, yW], [p1, yW]), L: lin([p0, yHem], [p0, yW]), R: lin([p1, yHem], [p1, yW]), segs: { hem: ['B', 0, 1], waist: ['T', 0, 1], ...segs } });
    sk('skF', 'Skirt front', -H, H, 0, { sideR: ['L', 0, 1], sideL: ['R', 0, 1] }); sk('skB', 'Skirt back', H, 3 * H, PI, { sideL: ['L', 0, 1], sideR: ['R', 0, 1] });
    // eyelet trim: up each edge of the bib and on round the neck to the nape
    for (const sgn of [1, -1]) {
      const path = []; for (let i = 0; i <= 10; i++) { const q = lerp(yS - 1, yTb, i / 10), P = shell(sgn * (eTh(q) - 0.02), q), n = outOf(P); path.push([P[0] + n[0] * 0.45, q, P[2] + n[2] * 0.45]); }
      path.push(...haltPath(body, shell, sgn, tb, yTb + 1.6).slice(1));
      pieces.push({ id: 'trim' + (sgn > 0 ? 'L' : 'R'), name: `Eyelet trim and neck band, ${sgn > 0 ? 'left' : 'right'}`, ribbon: true, width: 2.4, nv: 50, small: true, fab: LACE, path });
    }
    { const path = []; for (let i = 0; i <= 24; i++) { const th = lerp(H, 3 * H, i / 24), P = shell(th, topB(th) - 0.3), n = outOf(P); path.push([P[0] + n[0] * 0.45, P[1], P[2] + n[2] * 0.45]); }
      pieces.push({ id: 'trimB', name: 'Eyelet trim, back', ribbon: true, width: 2.4, nv: 40, small: true, fab: LACE, path }); }
    const bandIds = [];
    for (const [id0, name0, q0, hgt] of [['bandA', 'Eyelet band, skirt', yHem + Math.min(24, (yW - yHem) * 0.3), 3.4], ['bandH', 'Eyelet band, hem', yHem - 0.2, 2.6]]) for (const [sfx, nm, p0, p1] of [['F', 'front', -H, H], ['B', 'back', H, 3 * H]]) { const id = id0 + sfx; bandIds.push(id);
      pieces.push({ id, name: `${name0}, ${nm}`, chart: tc, grain: (p0 + p1) / 2, nu: 28, nv: 2, layer: 1.2, fab: LACE, rot: true, B: lin([p0, q0], [p1, q0]), T: lin([p0, q0 + hgt], [p1, q0 + hgt]), L: lin([p0, q0], [p0, q0 + hgt]), R: lin([p1, q0], [p1, q0 + hgt]) }); }
    const zpath = []; for (let i = 0; i <= 10; i++) { const Q = shell(-H, lerp(y.hip - 4, yS - 0.5, i / 10)), n = outOf(Q); zpath.push([Q[0] + n[0] * 0.4, Q[1], Q[2] + n[2] * 0.4]); }
    pieces.push({ id: 'zip', name: 'Side zip', kind: 'zip', ribbon: true, width: 2, nv: 24, path: zpath });
    const ops = [
      { name: 'Overlock the raw edges', machine: 'overlock3', seam: 'edge', stitch: ['skF.sideL', 'skF.sideR', 'skB.sideL', 'skB.sideR', 'bib.sideL', 'bib.sideR', 'bodB.sideL', 'bodB.sideR'].map(e => ({ e, in: 0.2 })), note: 'Linen frays readily. Every seam edge is wrapped by a three-thread overlock before the seams are sewn, so they can be pressed open.' },
      { name: 'Waist seams', machine: 'lock', seam: 'superimposed', joins: [J('bib.waist', 'skF.waist', 0.12), J('bodB.waist', 'skB.waist', 0.12)], bring: ['bib', 'bodB', 'skF', 'skB'], note: 'The bib is sewn to the skirt front and the narrow back bodice to the skirt back, each pair while still flat.' },
      { name: 'Left side seam', machine: 'lock', seam: 'superimposed', joins: [J('bib.sideL+skF.sideL', 'bodB.sideL+skB.sideL', 0.1)], note: 'One side is closed from the bodice to the hem.' },
      { name: 'Right side seam with the zip', machine: 'lock', seam: 'zip', bring: ['zip'], joins: [J('bib.sideR+skF.sideR', 'bodB.sideR+skB.sideR', 0.1)], note: 'The other side takes an invisible zip from the bodice to the hip. With the back bare, there is no centre back seam to hide it in.' },
      { name: 'Sew on the eyelet trim and neck band', machine: 'lock', seam: 'topstitch', bring: ['trimL', 'trimR', 'trimB'], stitch: ['bib.edgeL', 'bib.edgeR', 'bodB.top'].map(e => ({ e, in: 0.4 })), tacks: [['trimL', 0.5, 0.98], ['trimR', 0.5, 0.98]], note: 'Eyelet trim (broderie anglaise) is a band of cloth with holes punched in it and each hole bound with embroidery. One length is stitched along each slanting edge of the bib and simply carries on past the top corner, round the neck, where the two ends fasten. That band is all that holds the bodice up. A third length edges the bare back.' },
      { name: 'Stitch the eyelet bands on to the skirt', machine: 'lock', seam: 'topstitch', caught: ['skF.hem', 'skB.hem'], bring: bandIds, stitch: bandIds.flatMap(b => [{ e: b + '.t', in: 0.2 }, { e: b + '.b', in: 0.2 }]), note: 'Two bands of the same trim go round the skirt, one a hand above the hem and one on it. On the real dress the skirt is cut through and the band inserted, so the holes are see-through; here it is laid on top.' },
      { name: 'Finish the top of the bib', machine: 'lock', seam: 'topstitch', stitch: [{ e: 'bib.top', in: 0.5 }], note: 'The straight top edge is turned over a facing and stitched.' },
    ];
    return { pieces, trims: [], ops };
  }

