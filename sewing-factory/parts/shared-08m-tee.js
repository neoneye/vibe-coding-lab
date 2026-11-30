  // -------- a T-shirt with cap sleeves that lie close over the shoulder, after the owner's reference photos

  // Close-fitting T-shirt: a crew neck with a narrow band, armholes cut in to the shoulder's end, and short set-in sleeves.
  // The sleeve lies on the skin's own rounded shoulder (SF.shoulderField), in whatever pose the arm is, so it has no
  // square corner at the top; and the skin of the armpit below it stays as it is with bare arms.
  function captee(body, fit) {
    const y = body.y, H = PI / 2, base = SF.makeShell(body, { ease: fit.ease, loose: 0, soft: true }), { shell, chart: tc } = liftShoulder(body, { shell: base, chart: torsoChart(base) }, 0.2);
    const yHem = Math.max(y.crotch + 3, y.waist - fit.length), yN = y.neck + 0.2, w = fit.band, nk = Math.max(0.6, fit.ease + 0.1);
    const inner = ringNeck(body, shell, nk, yN, fit.neck, 0.8), ring = ringNeck(body, shell, nk + w, yN, fit.neck + w * 1.05, 0.8 + w * 0.8), yT = ring.qS, NR = 170;
    const { cut, qc, yU, xs } = closeArmhole(body, shell, yHem, yT, NR);
    const fill = (F, back) => tankFill(shell, q => H - F(q), ring.at, yHem, yT, yU, back), sideF = fnq(q => H - cut.F(q), yHem, yT), sideB = fnq(q => H + cut.B(q), yHem, yT);
    const fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], sg = (a, b) => ({ ['side' + a]: ['L', ...fr(yHem, yU)], ['arm' + a]: ['L', ...fr(yU, qc)], ['sh' + a]: ['L', ...fr(qc, yT)], ['side' + b]: ['R', ...fr(yHem, yU)], ['arm' + b]: ['R', ...fr(yU, qc)], ['sh' + b]: ['R', ...fr(qc, yT)], hem: ['B', 0, 1], neck: ['T', 0, 1] });
    const K = { chart: tc, nu: 64, nv: NR, trueInset: 'square', unrollFrom: 0.5, push: clearBody(body, SF.shoulderField(body), xs, yU) };
    const pieces = [
      { ...K, id: 'front', name: 'Front', grain: 0, fill: fill(cut.F, false), B: lin([-H, yHem], [H, yHem]), T: fnp(-H, H, ring.at), L: mir(sideF), R: sideF, segs: sg('R', 'L') },
      { ...K, id: 'back', name: 'Back', grain: PI, fill: fill(cut.B, true), B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, ring.at), L: sideB, R: mir(sideB, PI), segs: sg('L', 'R') },
    ];
    for (const sgn of [1, -1]) pieces.push(capSleeve(body, fit, { shell, cut, yU, qc, xs, sgn }));
    // the neck band: between two ovals, lying on the shoulders
    const bs = SF.makeShell(body, { ease: fit.ease + 0.12, loose: 0, soft: true }), bc = liftShoulder(body, { shell: bs, chart: torsoChart(bs) }, 0.2).chart, bB = th => ring.at(th) - 0.35, bT = th => inner.at(th);
    pieces.push({ id: 'neckBand', name: 'Neck band', chart: bc, grain: 0, nu: 72, nv: 4, layer: 0.2, straightU: w, straightAt: 0, doubled: true, trueInset: true, fold: ['t'], B: fnp(-PI, PI, bB), T: fnp(-PI, PI, bT), L: lin([-PI, bB(PI)], [-PI, bT(PI)]), R: lin([PI, bB(PI)], [PI, bT(PI)]), segs: { sewn: ['B', 0, 1], endA: ['L', 0, 1], endB: ['R', 0, 1] } });
    const ops = [
      { name: 'Shoulder seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.shL', 'back.shL', 0.3), J('front.shR', 'back.shR', 0.3)], bring: ['front', 'back'], note: 'A strip of clear elastic is caught in each seam, so the shoulders keep their length.' },
      { name: 'Close the neck band', machine: 'overlock4', seam: 'superimposed', lay: true, joins: [J('neckBand.endA', 'neckBand.endB')], bring: ['neckBand'], note: 'The band is a strip of the same cloth, joined into a ring; the join goes at the back.' },
      { name: 'Attach the neck band', machine: 'overlock4', seam: 'superimposed', joins: [J('neckBand.sewn', 'front.neck+back.neck', 1)], stitch: [{ e: 'neckBand.sewn', in: 0.1 }], note: 'The ring is folded along its length and stretched on round the neckline, edges level, with the overlock. Keep the band a little tighter than the neckline while sewing, so that it turns up and lies flat.' },
      { name: 'Set in the sleeves', machine: 'overlock4', seam: 'superimposed', joins: [J('capL.cap', 'front.armL+back.armL', 0.3), J('capR.cap', 'front.armR+back.armR', 0.3)], bring: ['capL', 'capR'], note: 'The short sleeves are set in flat, while the sides are still open. They stretch into the armhole with no gathers.' },
      { name: 'Side and underarm seams', machine: 'overlock4', seam: 'superimposed', joins: [J('front.sideL', 'back.sideL', 0.15), J('front.sideR', 'back.sideR', 0.15), J('capL.underA', 'capL.underB'), J('capR.underA', 'capR.underB')], note: 'One run each side, from the hem to the end of the sleeve.' },
      { name: 'Hem the shirt and the sleeves', machine: 'cover', seam: 'hem', stitch: [{ e: 'front.hem', in: 1.6, rows: 2 }, { e: 'back.hem', in: 1.6, rows: 2 }, { e: 'capL.wrist', in: 1.2, rows: 2 }, { e: 'capR.wrist', in: 1.2, rows: 2 }], note: 'A single turned hem held by a coverstitch: two rows outside, a looper thread over the raw edge inside.' },
    ];
    return { pieces, trims: [], ops };
  }

  // The armhole for such a sleeve: big enough to go round the arm, for a thick arm lower and further in. xs: how far out it lies.
  function closeArmhole(body, shell, yHem, yT, NR) {
    const y = body.y, H = PI / 2, V = SF.vec, A1 = body.rest.arms[1]; let yU = y.armpit - 1.6, share = 0.84, cut = null;
    for (let n = 0; n < 12; n++) {
      cut = cutArm(body, shell, share, yU, yHem, yT, NR, 9, true); const t = V.dot(V.sub(shell(H, yU), A1.S), A1.d), need = TAU * (body.armR(clamp(t, 0, body.armLen)) + 0.5); let L = 0;
      for (const F of [q => H - cut.F(q), q => H + cut.B(q)]) { let p = null; for (let i = 0; i <= 60; i++) { const q = lerp(yU, cut.qc, i / 60), P = shell(i === 60 ? H : F(q), q); if (p) L += dist(P, p); p = P; } }
      if (L > 1.12 * need) break; yU -= 0.6; if (n > 3) share -= 0.025;
    }
    return { cut, qc: cut.qc, yU, xs: shell(H, cut.qc)[0] };
  }

  // Moves P out of the skin of the shoulder, `off` outside it, along the skin's own way out. In the armpit, where arm and side
  // face each other, there is no way out: a sleeve only keeps off the arm there, and what is not a sleeve stays where it is.
  function clearOf(F, sgn, P0, off, sleeve) {
    const V = SF.vec; let P = P0, open = 0, M = 0;
    for (let i = 0; i < 24; i++) {
      const T = F.torso(P), A = F.arm(sgn, P); if (!i) { open = smooth(-0.75, -0.2, V.dot(T.n, A.n)); open = lerp(1, open, F.hang[sgn]); M = sleeve ? lerp(1.2, lerp(9, 5, F.hang[sgn]), open) : lerp(6, 2.5, F.hang[sgn]); }
      const k = F.width(sgn, T, A), hh = k < 0.02 ? 0 : Math.max(0, k - Math.abs(T.d - A.d)) / k, join = Math.min(T.d, A.d) - hh * hh * k / 4, g = off - (sleeve ? lerp(A.d, join, open) : join); if (g < 0.01) break;
      const w = (sleeve ? open : 1) * clamp(0.5 + 0.5 * (A.d - T.d) / Math.max(0.6, k), 0, 1), n = [0, 1, 2].map(c => A.n[c] + (T.n[c] - A.n[c]) * w); const l = Math.max(0.3, V.len(n)); P = P.map((x, c) => x + n[c] / l * Math.min(1, g));
    }
    const D = V.sub(P, P0), m = V.len(D); if (m < 1e-6) return P0;
    const m1 = (m > 0.6 * M ? M * (0.6 + 0.4 * Math.tanh((m - 0.6 * M) / (0.4 * M))) : m) * (sleeve ? 1 : open);
    return P0.map((x, c) => x + D[c] * m1 / m);
  }
  // The same for the body of the shirt, near the armholes. Where an arm held forward comes out through the front, the armhole's
  // edge, xs out from the middle, is first drawn in round the root of the arm, on the side of the chest, and what lies between
  // it and the chest is pushed together.
  const clearBody = (body, F, xs, yU) => {
    const broad = 1 - smooth(2.5, 5, body.sect(yU).a - xs);   // not on a broad chest, which the arm hardly comes out of
    const aside = (P, sgn) => {
      const A = body.arms[sgn], k = broad * smooth(0.15, 0.7, A.d[2]) * smooth(0.5, 3.5, P[2]); if (k <= 0) return P;
      const t = (P[2] - A.S[2]) / A.d[2], ey = (P[1] - A.S[1] - A.d[1] * t) * A.d[2] / Math.hypot(A.d[1], A.d[2]), R = F.rArm(sgn, Math.max(0, t)) + 1.2; if (Math.abs(ey) >= R) return P;
      const X = sgn * P[0], xc = xs - (xs - sgn * (A.S[0] + A.d[0] * t) + R) * Math.sqrt(1 - (ey / R) ** 2), a0 = xc - 4; if (X <= a0) return P;
      return [sgn * lerp(X, a0 + 4 * (X - a0) / (Math.max(xs, X) - a0), k), P[1], P[2]];
    };
    return P => { const sgn = P[0] >= 0 ? 1 : -1; if (P[1] < F.y0 + 4 || P[1] > F.yTop) return P; const Q = aside(P, sgn), A = F.arm(sgn, Q); if (A.d > F.K + 1) return Q; const h = F.hang[sgn], w = smooth(yU - lerp(7, -1, h), yU + lerp(-1, 4.5, h), Q[1]); /* under a hanging arm only what is in front of it and behind it */ return w > 0 ? SF.vec.lerp3(Q, clearOf(F, sgn, Q, 0.35, false), w) : Q; };
  };

  // The sleeve. Across it runs the angle round the arm (0 on top), along it t, the distance down the arm. Worn, each line down it
  // goes from the armhole's edge to the hem, turning about a middle line from the armhole's centre to the arm's, and is moved
  // out until it clears the skin.
  function capSleeve(body, fit, { shell, cut, yU, qc, xs, sgn, long, off = 0.55 }) {   // long: the sleeve goes on down the arm, to this far along it, as a tube; off: its room
    const H = PI / 2, s = sgn > 0 ? 'L' : 'R', V = SF.vec, NH = 90;
    // the armhole's edge, front and back, from the underarm to the top, divided by its length
    const half = F => { const pts = [], L = [0]; for (let i = 0; i <= NH; i++) { const u = i / NH, q = lerp(yU, qc, u); pts.push(shell(sgn * F(q), q)); if (i) L.push(L[i - 1] + dist(pts[i], pts[i - 1])); } return { pts, L }; };
    const edges = [half(q => q >= qc - 1e-6 ? H : H - cut.F(q)), half(q => q >= qc - 1e-6 ? H : H + cut.B(q))];
    const hole = a => { const E = edges[a >= 0 ? 0 : 1], want = (1 - Math.abs(a) / PI) * E.L[NH]; let i = 0; while (i < NH - 1 && E.L[i + 1] < want) i++; return V.lerp3(E.pts[i], E.pts[i + 1], clamp((want - E.L[i]) / (E.L[i + 1] - E.L[i] || 1), 0, 1)); };
    const holeL = edges[0].L[NH] + edges[1].L[NH];
    // the flat sleeve: as wide as the arm and its room at the underarm, its head as high as it must be to be as long as the armhole
    const A0 = body.rest.arms[sgn], tU = V.dot(V.sub(shell(sgn * H, yU), A0.S), A0.d) + 0.6, r = t => body.armR(clamp(t, 0, body.armLen)) + 0.8, len = h => { let L = 0, p = null; for (let i = 0; i <= 64; i++) { const a = lerp(-PI, PI, i / 64), P = [r(tU) * 1.04 * a, -h * (1 + Math.cos(a)) / 2]; if (p) L += Math.hypot(P[0] - p[0], P[1] - p[1]); p = P; } return L; };
    let lo = 2, hi = 34; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (len(m) < holeL * 1.02) lo = m; else hi = m; }
    const F0 = SF.shoulderField({ ...body, arms: body.rest.arms }); let tOut = 0; for (let t = 0; t < 0.45 * body.armLen; t += 0.5) if (F0.torso([0, 1, 2].map(i => A0.S[i] + A0.d[i] * t + A0.u[i] * F0.rArm(sgn, t))).d < 0.3) tOut = t + 2.5;   // on a broad chest the arm only comes out of it a good way down, and the sleeve has to reach further than that
    const h = (lo + hi) / 2, tEnd = a => long ? Math.max(tOut, tU) + 3 : clamp(Math.max(tOut > 3 ? tOut : 0, tU) + fit.sleeve - (tOut > 3 ? 0 : Math.min(fit.rise, h + fit.sleeve - 4)) * (1 + Math.cos(a)) / 2, 2, body.armLen - 1), cap = a => tU - h * (1 + Math.cos(a)) / 2;
    const surf = (B, lift) => {
      const F = SF.shoulderField(B), A = B.arms[sgn], Hs = new Map(), holeAt = a => { let P = Hs.get(a); if (!P) Hs.set(a, P = lift(hole(a))); return P; };
      let C1 = [0, 0, 0]; for (let i = 0; i < 48; i++) { const Q = holeAt(lerp(-PI, PI, (i + 0.5) / 48)); C1 = C1.map((x, c) => x + Q[c] / 48); }
      const at = (a, t) => [0, 1, 2].map(i => A.S[i] + A.d[i] * t), C0 = at(0, tEnd(H)), hemAt = a => { const c = Math.cos(a), n = Math.sin(a), t = tEnd(a), M = at(a, t); return M.map((x, i) => x + (A.u[i] * c + A.w[i] * n) * (F.rArm(sgn, t) + off)); };
      const memo = new Map();
      return (a, t) => {
        const k = a + '|' + t; if (memo.has(k)) return memo.get(k);
        const v = clamp((t - cap(a)) / (tEnd(a) - cap(a)), 0, 1), P1 = holeAt(a), P0 = hemAt(a), C = V.lerp3(C1, C0, v), D1 = V.sub(P1, C1), D0 = V.sub(P0, C0), l1 = V.len(D1), l0 = V.len(D0);
        const d = V.norm(V.lerp3(D1.map(x => x / l1), D0.map(x => x / l0), v)); let P = [0, 1, 2].map(i => C[i] + d[i] * lerp(l1, l0, v));
        const deep = F.hang[sgn] * smooth(0.6, 0.95, -Math.cos(a)), Q = deep < 1 ? clearOf(F, sgn, P, 0.5 * Math.min(1, 6 * v + 0.75), true) : P; P = deep > 0 ? V.lerp3(Q, P, deep) : Q;   // the part right under a hanging arm is out of sight, and stays there
        if (v <= 0) P = P1;
        memo.set(k, P); return P;
      };
    };
    const rest = { ...body, arms: body.rest.arms }, way = B => { const lift = SF.shoulderPush(B, () => false), clear = clearBody(B, SF.shoulderField(B), xs, yU); return P => lift(clear(P)); }, g = surf(body, way(body)), g0 = surf(rest, way(rest)), tM = tEnd(PI), tube = t => Math.max(F0.rArm(sgn, t), body.armR(clamp(t, 0, body.armLen))) + off + (long ? long.flare : 0) * smooth(long ? long.end - 12 : 0, long ? long.end : 1, t), f = (a, t) => long && t > tM ? body.armPoint(sgn, a, t, tube(t)) : g(a, t), f0 = (a, t) => long && t > tM ? body.rest.point(sgn, a, t, tube(t)) : g0(a, t), tLast = long ? () => long.end : tEnd;
    const flat = (a, t) => body.rest.point(sgn, a, t, t <= tU || !long ? r(tU) * 1.04 : lerp(r(tU) * 1.04, tube(t), smooth(tU, tM + 2, t)));
    // An arm held far forward comes out through the front, ahead of the seam. A lining of the same cloth lies on the skin
    // there, round the arm under the sleeve, to just above the hem.
    const F = SF.shoulderField(body), A = body.arms[sgn], vC = 0.26, liner = (u, v) => {
      const a = (sgn > 0 ? u : 1 - u) * TAU, al = a > PI ? a - TAU : a, t = v <= vC ? 0 : Math.max(1, tEnd(al) - 0.9) * (v - vC) / (1 - vC), ps = v < vC ? H * v / vC : H, c = Math.cos(al), n = Math.sin(al), w = [0, 1, 2].map(i => A.u[i] * c + A.w[i] * n), r0 = F.rArm(sgn, t, Math.abs(n));
      const P = [0, 1, 2].map(i => A.S[i] + A.d[i] * t + (w[i] * Math.sin(ps) - A.d[i] * Math.cos(ps)) * (r0 + 0.16)); return F.torso(P).d < -1.6 ? P : clearOf(F, sgn, P, 0.16, false);
    };
    return { id: 'cap' + s, liner: [[liner, 56, 34, true]], name: `Sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: { orient: sgn, face: -sgn, flipY: true, yq: true, f, f0, flat }, grain: 0, nu: 64, nv: long ? 110 : 30, trueInset: true, push: P => P, B: fnp(-PI, PI, tLast), T: fnp(-PI, PI, cap), L: lin([-PI, tLast(PI)], [-PI, tU]), R: lin([PI, tLast(PI)], [PI, tU]), segs: { cap: ['T', 0, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] } };
  }

