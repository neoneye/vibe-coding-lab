  // -------- leather jackets and trousers, after the owner's reference photos: two biker jackets with lapels, a red jacket full
  // of zips with metal mesh on its shoulders, and slim trousers with seams across the legs

  // What the three jackets share: a straight, roomy body hung from the chest, the T-shirt's armholes, and sleeves of two parts.
  // fit: ease, sleeve. o: yHem (front and sides), drop (how much lower the back hangs in the middle), neck, neckB (how deep the
  // neckline is cut in front and behind), room (how far it stands off the neck).
  function jacketBlock(body, fit, o) {
    const y = body.y, H = PI / 2, V = SF.vec, base = SF.makeShell(body, { ease: fit.ease, loose: 0.8, hangTop: y.armpit, soft: true }), { shell, chart: tc } = liftShoulder(body, { shell: base, chart: torsoChart(base) }, 0.7);
    const yHem = o.yHem, ring = ringNeck(body, shell, fit.ease + (o.room ?? 0.6), y.neck + 0.2, o.neck, o.neckB ?? 1.2), yT = ring.qS, NR = 150;
    const { cut, qc, yU, xs } = closeArmhole(body, shell, yHem, yT, NR), push = clearBody(body, SF.shoulderField(body), xs, yU);
    const fF = tankFill(shell, q => H - cut.F(q), ring.at, yHem, yT, yU, false), fB0 = tankFill(shell, q => H - cut.B(q), ring.at, yHem, yT, yU, true);
    // the back's hem hangs lower in the middle
    const yW = yHem + 16, fB = o.drop ? (u, v) => { const [a, q] = fB0(u, v), k = clamp((yW - q) / (yW - yHem), 0, 1); return [a, q - o.drop * k * k * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a - PI) / H, 2.6)), 1.1)]; } : fB0;
    const fr = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], edge = (e, s) => ({ ['side' + s]: [e, ...fr(yHem, yU)], ['arm' + s]: [e, ...fr(yU, qc)], ['sh' + s]: [e, ...fr(qc, yT)] });
    const K = { chart: tc, nv: NR, trueInset: 'square', unrollFrom: 0.5, push };
    // a place given by how far out it lies seen from the front (or behind) and its height, d off the cloth; and the way out there
    const ang = (x, q, back) => { const a = angAt(shell, q, x, back); return back ? PI - a : a; };
    const on = (x, q, d = 0, back = false) => { const P = shell(ang(x, q, back), q); if (!d) return P; const n = nrm(x, q, back); return [P[0] + n[0] * d, P[1] + n[1] * d, P[2] + n[2] * d]; };
    const nrm = (x, q, back = false) => { const a = ang(x, q, back), A = shell(a - 0.03, q), B = shell(a + 0.03, q), C = shell(a, q - 0.6), D = shell(a, q + 0.6), n = norm(cross(sub(B, A), sub(D, C))), P = shell(a, q); return n[0] * P[0] + n[2] * P[2] < 0 ? [-n[0], -n[1], -n[2]] : n; };
    const headCh = back => ({ orient: back ? -1 : 1, yq: true, f: (x, q) => on(x, q, 0, back) });
    // where on a piece, given by its filling, the point (x, q) is
    const grids = new Map(), uvOf = (fill, x, q, nu, u0 = 0, u1 = 1) => {   // nu: the piece's columns. Its mesh is laid out once; the point is looked up in it
      let G = grids.get(fill); if (!G) { const i0 = Math.round(u0 * nu), i1 = Math.round(u1 * nu), W = i1 - i0 + 1, X = new Float64Array(W * (NR + 1)), Y = new Float64Array(W * (NR + 1)); for (let j = 0; j <= NR; j++) for (let i = 0; i < W; i++) { const c = fill((i0 + i) / nu, j / NR), P = shell(c[0], c[1]); X[j * W + i] = P[0]; Y[j * W + i] = P[1]; } grids.set(fill, G = { i0, W, X, Y }); }
      const { i0, W, X, Y } = G; let best = 1e9, at = 0;
      for (let j = 0; j < NR; j++) for (let i = 0; i + 1 < W; i++) { const k = j * W + i, d = Math.abs(X[k] - x) + Math.abs(Y[k] - q); if (d < best) { best = d; at = k; }
        if (d > 12) continue; const x00 = X[k], x10 = X[k + 1], x01 = X[k + W], x11 = X[k + W + 1], y00 = Y[k], y10 = Y[k + 1], y01 = Y[k + W], y11 = Y[k + W + 1]; if (x < Math.min(x00, x10, x01, x11) || x > Math.max(x00, x10, x01, x11) || q < Math.min(y00, y10, y01, y11) || q > Math.max(y00, y10, y01, y11)) continue;
        let a = 0.5, b = 0.5; for (let n = 0; n < 8; n++) { const ex = lerp(lerp(x00, x10, a), lerp(x01, x11, a), b) - x, ey = lerp(lerp(y00, y10, a), lerp(y01, y11, a), b) - q, ax = lerp(x10 - x00, x11 - x01, b), ay = lerp(y10 - y00, y11 - y01, b), bx = lerp(x01 - x00, x11 - x10, a), by = lerp(y01 - y00, y11 - y10, a), det = ax * by - ay * bx; if (Math.abs(det) < 1e-9) break; a -= (ex * by - ey * bx) / det; b -= (ax * ey - ay * ex) / det; }
        if (a > -0.02 && a < 1.02 && b > -0.02 && b < 1.02) return [(i0 + i + clamp(a, 0, 1)) / nu, (j + clamp(b, 0, 1)) / NR]; }
      return [(i0 + at % W) / nu, Math.floor(at / W) / NR]; };
    // Sleeves of two parts, as leather ones are: an upper and an under sleeve, sewn together along the front of the arm and along the
    // back of it. a1, a2: where on the arm those seams are (0 is on top, a half turn the underarm, in front counted positive).
    const [a1, a2] = o.seams || [-1.5, 2.25], names = o.sleeveNames || ['Upper sleeve', 'Under sleeve'], t1 = clamp(fit.sleeve, 24, body.armLen - 0.5), sleeves = [], TWO = {};
    for (const sgn of [1, -1]) {
      const s = sgn > 0 ? 'L' : 'R', sn = sgn > 0 ? 'left' : 'right', w = capSleeve(body, { sleeve: 3, rise: 0 }, { shell, cut, yU, qc, xs, sgn, off: 0.55 + 0.42 * (fit.ease - 0.6), long: { end: t1, flare: o.cuffRoom ?? 0.4 } }), c = w.chart;
      const turn = f => (a, t) => f(a > PI ? a - TAU : a, t), cap = a => w.T(clamp(((a > PI ? a - TAU : a) + PI) / TAU, 0, 1))[1], g = turn(c.f), wave = o.wave && o.wave(t1), long = o.long && o.long(t1), dA = body.rest.arms[sgn].d;
      // wave: how far the cloth stands off in folds; long: how much longer than the arm it is cut, down to there
      const ch = { ...c, f: wave ? (a, t) => { const P = g(a, t), r = wave(a > PI ? a - TAU : a, t); if (r < 1e-3) return P; const n = norm(sub(P, body.armPoint(sgn, a, clamp(t, 0, body.armLen), 0))); return [P[0] + n[0] * r, P[1] + n[1] * r, P[2] + n[2] * r]; } : g, f0: turn(c.f0), flat: long ? (a, t) => { const P = c.flat(a, t), e = long(t); return [P[0] + dA[0] * e, P[1] + dA[1] * e, P[2] + dA[2] * e]; } : turn(c.flat), ...(long ? { yq: false } : {}) };
      const part = (id, name, a, b, nu, more) => ({ ...w, liner: undefined, ...more, id, name, chart: ch, nu, grain: (a + b) / 2, B: lin([a, t1], [b, t1]), T: fnp(a, b, cap), L: lin([a, t1], [a, cap(a)]), R: lin([b, t1], [b, cap(b)]), segs: { cap: ['T', 0, 1], back: [a === a1 ? 'L' : 'R', 0, 1], fore: [a === a1 ? 'R' : 'L', 0, 1], wrist: ['B', 0, 1] } });
      sleeves.push(part('cap' + s, `${names[0]}, ${sn}`, a1, a2, 44, { liner: w.liner, ...(o.wave ? { nv: 200 } : {}) }), part('under' + s, `${names[1]}, ${sn}`, a2, TAU + a1, o.wave ? 44 : 30, o.wave ? { nv: 200 } : {})); TWO[s] = { f: ch.f, f0: ch.f0, t1, cap };
    }
    // a point of the sleeve, d off it
    const arm = (sgn, a, t, d = 0) => { const P = TWO[sgn > 0 ? 'L' : 'R'].f(a, t); if (!d) return P; const C = body.armPoint(sgn, a, t, 0), n = norm(sub(P, C)); return [P[0] + n[0] * d, P[1] + n[1] * d, P[2] + n[2] * d]; };
    // how long a line down or round the sleeve is at rest, given as a list of [angle, distance]
    const armLen0 = (sgn, pts) => { const f = TWO[sgn > 0 ? 'L' : 'R'].f0, P = pts.map(p => f(...p)); let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i - 1], P[i]); return L; };
    const zips = [], steps = l => { const n = Math.max(3, Math.ceil(l / 0.4)); return [...Array(n + 1)].map((_, i) => i / n); };   // close enough that the columns of the piece, which bend where the lapel begins, do not pull the row aside
    // A zip laid on the front or the back, from A to B (each [x, height]). Its tab hangs at B's end or, pull: 0, at A's.
    const zip = (id, A, B, z = {}) => {
      const n = 12, back = !!z.back, path = [], d = z.d ?? 0.42; for (let i = 0; i <= n; i++) path.push(on(lerp(A[0], B[0], i / n), lerp(A[1], B[1], i / n) + (z.bow || 0) * Math.sin(PI * i / n), d, back));
      const m = nrm((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, back), e = z.pull === 0 ? 0 : n, P = path[e], Q = path[e ? n - 2 : 2];
      zips.push({ id, piece: { id, name: z.name || 'Pocket zip', kind: 'zip', zipStyle: z.style || 'silver', ribbon: true, width: z.w || 1.4, nv: 16, small: true, path, out: () => m }, pull: z.pull === false ? null : { ...button('p' + id, id, [P[0] - m[0] * 0.2, P[1] - m[1] * 0.2, P[2] - m[2] * 0.2], m, z.r || 0.34, 'pull'), colour: '#c9ccd2', dir: z.hang ? [0, -1, 0] : norm(sub(Q, P)) }, ends: [A, B], back });
    };
    // the two rows of stitching that hold such a zip, on the piece p
    const rows = (p, fill, z, nu, u0, u1) => { const [A, B] = z.ends, l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l * 0.85, ny = (B[0] - A[0]) / l * 0.85; return [1, -1].map(k => ({ p, fine: true, uv: steps(l).map(t => uvOf(fill, lerp(A[0], B[0], t) + k * nx, lerp(A[1], B[1], t) + k * ny, nu, u0, u1)) })); };
    return { y, H, shell, tc, ring, yHem, yT, cut, qc, yU, xs, push, fF, fB, K, edge, fr, on, nrm, headCh, uvOf, steps, sleeves, arm, armLen0, t1, a1, a2, zip, zips, rows, NR };
  }
  // the back in parts: everything below the line yoke(x), and the yoke above it. halves: a seam down the middle below it.
  function jacketBack(B, { yoke, waist, halves }) {   // waist(x): another seam across, low down
    const { shell, tc, fB, K, edge, yHem, yT, yU, qc } = B, e = q => frac(q, yHem, yT), cutAt = line => { const memo = new Map(); return u => { if (memo.has(u)) return memo.get(u); let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, c = fB(u, m), P = shell(c[0], c[1]); if (P[1] < line(Math.abs(P[0]))) lo = m; else hi = m; } memo.set(u, lo); return lo; }; };
    const c1 = waist ? cutAt(waist) : () => 0, c2 = yoke ? cutAt(yoke) : () => 1, out = [], vW = c1(0), vY = c2(0);
    // the part between two such lines, v0 and v1 of the whole at the side edge, and what there is of side, armhole and shoulder on it
    const sides = (g, s, v0, v1) => Object.fromEntries(Object.entries({ ['side' + s]: [0, e(yU)], ['arm' + s]: [e(yU), e(qc)], ['sh' + s]: [e(qc), 1] }).map(([k, [a, b]]) => [k, [g, clamp((a - v0) / (v1 - v0), 0, 1), clamp((b - v0) / (v1 - v0), 0, 1)]]).filter(([, r]) => r[2] - r[1] > 1e-4));
    const mk = (id, name, g0, g1, v0, v1, a, b, unroll, B0, T0, half) => { const f = (u, v) => { const U = lerp(a, b, u); return fB(U, lerp(g0(U), g1(U), v)); }; out.push({ ...K, id, name, chart: tc, grain: PI, nu: half ? 32 : 64, nv: Math.max(6, Math.round(B.NR * (v1 - v0))), unrollFrom: unroll, fill: f, B: u => f(u, 0), T: u => f(u, 1), L: v => f(0, v), R: v => f(1, v),
      segs: { ...(a === 0 ? sides('L', 'L', v0, v1) : {}), ...(b === 1 ? sides('R', 'R', v0, v1) : {}), ...(half ? { cb: [a === 0 ? 'R' : 'L', 0, 1] } : {}), [B0]: ['B', 0, 1], [T0]: ['T', 0, 1] } }); };
    const top = yoke ? 'top' : 'neck', bot = waist ? 'low' : 'hem', un = yoke ? 0.6 : 0.5;
    if (halves) { mk('backL', 'Back, left', c1, c2, vW, vY, 0, 0.5, un, bot, top, true); mk('backR', 'Back, right', c1, c2, vW, vY, 0.5, 1, un, bot, top, true); } else mk('back', 'Back', c1, c2, vW, vY, 0, 1, un, bot, top, false);
    if (waist) mk('backLow', 'Back waist', () => 0, c1, 0, vW, 0, 1, 1, 'hem', 'top', false);
    if (yoke) mk('yoke', 'Back yoke', c2, () => 1, vY, 1, 0, 1, 0.02, 'bottom', 'neck', false);
    return { pieces: out };
  }
  // A front that hangs open, with a lapel turned back on it. Places are counted in cm outwards from the middle on the front's own side.
  // edge(q): where its edge runs, up to the height qb where the lapel begins to turn; xn: where the fold of the lapel meets the
  // neckline; tip: the lapel's corner, where it lies on the chest. The lapel is cut in one with the front, so on the flat piece it is
  // folded out again, across the line of the fold.
  function lapelFront(B, sgn, { id, name, edge, qb, xn, tip, layer = 0, bow = 0 }) {
    const { shell, fF, yHem, yT, K, on, ring } = B, uf = 16 / 52, vb = frac(qb, yHem, yT), eb = edge(qb);
    // the fold, as a straight line from the edge at qb to the neckline, seen from the front
    let qn = yT, thN = 0; { let lo = 0, hi = PI / 2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (shell(m, ring.at(m))[0] < xn) lo = m; else hi = m; } thN = lo; qn = shell(lo, ring.at(lo))[1]; }
    const roll = Q => lerp(eb, xn, (Q - qb) / (qn - qb)), at = (s, v) => { const c = fF((1 + s) / 2, v); return [c, shell(c[0], c[1])]; }, inner = (P, v) => v <= vb ? edge(P[1]) : roll(P[1]), memo = new Map();
    // where along the row v the edge, or the fold, is
    const s0 = v => { if (memo.has(v)) return memo.get(v); let lo = -0.6, hi = 0.97; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2, P = at(m, v)[1]; if (P[0] < inner(P, v)) lo = m; else hi = m; } memo.set(v, lo); return lo; };
    const foldAt = v => at(s0(v), v)[1], strip = v => 0.9 * smooth(vb, vb - 0.16, v), stripS = v => { const a = s0(v), w = strip(v); if (w <= 0) return a; const x0 = at(a, v)[1][0]; let lo = a, hi = a + 0.3; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (at(m, v)[1][0] < x0 + w) lo = m; else hi = m; } return lo; };
    // the lapel as it lies on the chest: a = 0 at its outer edge, 1 at the fold
    const lay = (a, v) => { const t = clamp((v - vb) / (1 - vb), 0, 1), F = foldAt(Math.max(v, vb)), E = [lerp(eb, tip[0], t), lerp(qb, tip[1], t) - bow * Math.sin(PI * t)]; return [lerp(E[0], F[0], a), lerp(E[1], F[1], a), F]; };
    const open = (a, v) => { const [x, q, F] = lay(a, v), dx = xn - eb, dy = qn - qb, l = dx * dx + dy * dy, k = ((x - eb) * dx + (q - qb) * dy) / l, fx = eb + k * dx, fy = qb + k * dy; return [2 * fx - x, 2 * fy - q, F]; };
    const CODE = 100, ch = {
      orient: 1, yq: true, code: CODE,
      f: (p, q) => { if (p < 50) return shell(p, q); const a = clamp(p - CODE, 0, 1), [x, Q] = lay(a, q), [,, F] = lay(a, q), w = Math.hypot(F[0] - x, F[1] - Q), k = 1 - Math.exp(-w / 0.8), P = on(sgn * x, Q, 0.12 + 0.75 * k); return P; },
      f0: (p, q) => { if (p < 50) return shell(p, q); const [x, Q, F] = open(clamp(p - CODE, 0, 1), q); return [sgn * x, Q, F[2]]; },
    };
    const gen = (u, v) => { if (u >= uf - 1e-9) { const s = lerp(stripS(v), 1, (u - uf) / (1 - uf)), c = at(s, v)[0]; return [sgn * c[0], c[1]]; }
      if (v >= vb) return [CODE + u / uf, v]; const a = s0(v), c = at(lerp(a, stripS(v), u / uf), v)[0]; return [sgn * c[0], c[1]]; };
    const fill = sgn > 0 ? gen : (u, v) => gen(1 - u, v), I = sgn > 0 ? 'L' : 'R', O = sgn > 0 ? 'R' : 'L', s = sgn > 0 ? 'L' : 'R', g = 0.5 * sgn;
    const Xof = (p, q) => { let X = 0, pr = shell(g, q); for (let k = 1; k <= 12; k++) { const c = shell(lerp(g, p, k / 12), q); X += dist(pr, c); pr = c; } return X * Math.sign(p - g); };
    const flatPart = (p, q) => { if (p < 50) return [Xof(p, q), q]; const [x, Q] = open(clamp(p - CODE, 0, 1), q), Qc = Math.min(Q, qn), xr = roll(Qc), th = sgn * angAt(shell, Qc, xr); return [Xof(th, Qc) + sgn * (x - xr), Q]; };
    const seg = (a, b) => sgn > 0 ? [a, b] : [1 - a, 1 - b], t = (a, b) => sgn > 0 ? ['T', a, b] : ['T', 1 - b, 1 - a];
    const body = (u, v) => gen(Math.max(uf, u), v), piece = { ...K, id, name, chart: ch, grain: g, nu: 52, layer, fill, flatPart, turnedAt: (u, v) => v > vb && (sgn > 0 ? u < uf - 1e-6 : u > 1 - uf + 1e-6), B: u => fill(u, 0), T: u => fill(u, 1), L: v => fill(0, v), R: v => fill(1, v),
      segs: { ...B.edge(O, s), edge: [I, 0, vb], lapel: [I, vb, 1], gorge: t(0, uf), neck: t(uf, 1), hem: ['B', 0, 1] } };
    // rows of stitching and zips are placed on the front itself, not on the lapel
    return { piece, vb, uf, qn, thN, gen: (u, v) => fill(u, v), bodyFill: fill, u0: sgn > 0 ? uf : 0, u1: sgn > 0 ? 1 : 1 - uf, lay: (a, v, d = 0.9) => { const [x, q] = lay(a, v); return on(sgn * x, q, d); }, nrmAt: (a, v) => { const [x, q] = lay(a, v); return B.nrm(sgn * x, q); }, roll, edgeP: (v, d = 0.35) => { if (v <= vb) { const P = foldAt(v); return on(sgn * (P[0] - 0.1), P[1], d); } const [x, q] = lay(-0.02, v); return on(sgn * x, q, d * 0.6 + 0.75 * Math.min(1, 8 * (v - vb))); } };
  }
  // The collar of such a jacket: a stand round the neck from the fold of one lapel to that of the other, and a wide fall that lies on
  // the shoulders, with its two points out on the chest. tip: [x, height] of a point; side, back: how wide it is there; up: the fall
  // is not turned down behind but stands out round the neck.
  function lapelCollar(body, B, { th0, tip, side, back, up = 0, stand = 2.6 }) {
    const { shell, ring, y, H } = B, SS = 0.3, qAt = th => ring.at(th), foldTh = th => Math.abs(((th + PI) % TAU + TAU) % TAU - PI), rr = body.neckR + 1.5;
    const xN = shell(H, B.yT)[0]; let qs = y.armpit, hi = B.yT; for (let i = 0; i < 30; i++) { const m = (qs + hi) / 2; if (shell(H, m)[0] > xN + side) qs = m; else hi = m; }
    const aT = angAt(shell, tip[1], tip[0]), qE = B.yT - back, surf = (th, q, d) => { const P = shell(th, q), A = shell(th - 0.04, q), C = shell(th + 0.04, q), D = shell(th, q - 0.5), E = shell(th, q + 0.5); let n = norm(cross(sub(C, A), sub(E, D))); if (n[0] * P[0] + n[2] * P[2] < 0) n = n.map(x => -x); if (n[1] < 0) n = norm([n[0], 0, n[2]]); return [P[0] + n[0] * d, P[1] + n[1] * d, P[2] + n[2] * d]; };
    const half = (t, s) => {   // t: the angle from the front, th0 to a half turn
      const N = shell(t, qAt(t) - 0.25), k0 = smooth(th0, th0 + 0.9, t), R0 = [rr * Math.sin(t), y.neck + stand * lerp(0.2, 1, smooth(0.6, 2.4, t)), rr * Math.cos(t) + 0.3], N1 = [N[0], N[1] + 0.9, N[2] + 0.35], R = lerp3(N1, R0, k0);
      if (s <= SS) { const k = s / SS; return lerp3(N, R, k * (2 - k)); }
      const l = clamp((t - th0) / (H - th0), 0, 1), m = clamp((t - H) / (PI - H), 0, 1), e = t <= H ? [lerp(aT, H, l), lerp(tip[1], qs, Math.pow(l, 0.75))] : [t, lerp(qs, qE, smooth(0, 1, m))];
      const w = (s - SS) / (1 - SS), Q = surf(lerp(t, e[0], w), lerp(qAt(t) - 0.5, e[1], w), 1.15 + 0.25 * w), k = 1 - Math.pow(1 - w, 2.4); let P = lerp3(R, Q, k); const n = norm([P[0], 0, P[2]]), b = 0.5 * Math.sin(PI * Math.min(1, 1.7 * w)) * (1 - 0.6 * w); P = [P[0] + n[0] * b, P[1] + 0.5 * b, P[2] + n[2] * b];
      if (up) { const g = up * smooth(0.95, 2.1, t), U = [R[0] + n[0] * (5.5 * w + 1.2 * w * w), R[1] + lerp(7.5, 5.5, smooth(2.2, 3.1, t) < 0.5 ? 0.2 : 0) * w - 1.2 * w * w, R[2] + n[2] * (5.5 * w + 1.2 * w * w)]; P = lerp3(P, U, g); }
      return P; };
    const f = (th, s) => { const t = foldTh(th), P = half(Math.max(th0, t), s), k = (((th + PI) % TAU + TAU) % TAU - PI) < 0 ? -1 : 1; return [k * P[0], P[1], P[2]]; }, c0 = th0, c1 = TAU - th0;
    return { id: 'collar', name: 'Collar', chart: { orient: 1, f }, grain: PI, nu: 84, nv: 26, layer: 0, turned: up ? undefined : SS + 0.04, rot: true, trueInset: true, B: lin([c0, 0], [c1, 0]), T: lin([c0, 1], [c1, 1]), L: lin([c0, 0], [c0, 1]), R: lin([c1, 0], [c1, 1]) };
  }
  const LEATHER_NOTE = 'Leather is sewn on a lockstitch machine with a wedge-point needle, which cuts a slit and does not push fibres aside, and a walking foot. It is clipped or taped, never pinned: every hole is permanent.';
  const sidesOf = f => ['L', 'R'].flatMap(f);
  // Laces criss-crossed over a side seam, through eyelets in front of it and behind, with two ends hanging. ys: the heights of the holes.
  function sideLaces(B, body, ys, wide, tail, tipped) {
    const { shell, H } = B, pieces = [], trims = [];
    for (const sgn of [1, -1]) { const s = sgn > 0 ? 'L' : 'R', pt = (k, q, d) => { const x = wide, P = shell(H, q), a = Math.atan2(x, P[0]), Q = shell(sgn * (H - k * a), q), n = norm([Q[0], 0, Q[2]]); return [Q[0] + n[0] * d, q, Q[2] + n[2] * d]; };
      ys.forEach((q, i) => { for (const k of [1, -1]) { const P = pt(k, q, 0.25), n = norm([P[0], 0, P[2]]); trims.push({ ...button(`eye${s}${i}${k > 0 ? 'f' : 'b'}`, k > 0 ? 'front' + s : 'side' + s, P, n, 0.5, 'ring'), colour: '#c9ccd2' }); } });
      [[1, 0], [-1, 1]].forEach(([k0, m]) => { const path = []; ys.forEach((q, i) => { const k = k0 * (i % 2 ? -1 : 1); path.push(pt(k, q, 0.95)); if (i + 1 < ys.length) for (const t of [0.25, 0.5, 0.75]) path.push(pt(lerp(k, -k, t), lerp(q, ys[i + 1], t), 1.0 + (t === 0.5 ? 0.3 * m : 0))); });
        const last = ys.length - 1, k = k0 * (last % 2 ? -1 : 1), e = path[path.length - 1], q0 = ys[last]; for (const [t, d, dq] of [[0.6, 1.5, -0.8], [0.45, 1.9, -tail * 0.4], [0.7, 1.6, -tail * 0.75], [0.6, 1.4, -tail - 2 * m]]) path.push(pt(k * t, Math.max(q0 + dq, B.yHem - 14), d));
        pieces.push({ id: `lace${s}${m + 1}`, name: 'Side lace', ribbon: true, width: 0.45, fab: { colour: '#0b0b0c' }, nv: 90, small: true, path, out: P => norm([P[0], 0, P[2]]) }); }); }
    return { pieces, trims };
  }
  // A zip up the back seam of a sleeve from the wrist, and its slider.
  function wristZips(B, len, style) {
    const pieces = [], trims = [];
    for (const sgn of [1, -1]) { const s = sgn > 0 ? 'L' : 'R', path = [], n = 12; for (let i = 0; i <= n; i++) path.push(B.arm(sgn, B.a1, lerp(B.t1 - 0.2, B.t1 - len, i / n), 0.32)); const out = P => { let b = 1e9, m = [0, 0, -1]; for (let i = 0; i <= n; i++) { const t = lerp(B.t1, B.t1 - len, i / n), A = B.arm(sgn, B.a1, t), d = dist(A, P); if (d < b) { b = d; m = norm(sub(B.arm(sgn, B.a1, t, 1), A)); } } return m; };
      pieces.push({ id: 'wzip' + s, name: 'Sleeve zip', kind: 'zip', zipStyle: style, ribbon: true, width: 1.5, nv: 16, small: true, path, out, cut: B.armLen0(sgn, path.map((_, i) => [B.a1, lerp(B.t1 - 0.2, B.t1 - len, i / n)])) }); const P = path[n - 1], m = out(P); trims.push({ ...button('pwzip' + s, 'wzip' + s, [P[0] - m[0] * 0.2, P[1] - m[1] * 0.2, P[2] - m[2] * 0.2], m, 0.36, 'pull'), colour: '#c9ccd2', dir: norm(sub(path[n - 4], path[n])) }); }
    return { pieces, trims };
  }

  // The two biker jackets. Both hang open: the left front's zip runs down its edge, the right front's is set in a hand's width from
  // the edge, so that closed the left front laps over the right. o.two: the second of them, shorter lapels and a round pocket.
  function bikerjacket(body, fit, o = {}) {
    const y = body.y, two = !!o.two, kx = clamp(body.M.shoulder / 45, 0.8, 1.25), yHem = y.waist - fit.length, B = jacketBlock(body, fit, { yHem, drop: fit.tail, neck: 3.2, neckB: 0.9 }), { shell, tc, on, headCh, yU, yT, H } = B, ky = (yT - yHem) / 56;
    const up = d => yT - d * ky, X = v => v * kx, xMax = B.xs - 0.8, trims = [], small = [];
    // the fronts
    const lap = fit.open / 2, qbL = up(two ? 20 : 27), tipX = Math.min(X(two ? 14.5 : 17), xMax), tip = [tipX, up(two ? 8.2 : 8.8)], xn = B.shell(H, yT)[0] * 0.8, yTop = x => { let lo = y.armpit, hi = yT; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (shell(H, m)[0] > x) lo = m; else hi = m; } return lo; };   /* the height of the shoulder, x out from the middle */
    const sway = two ? q => lerp(X(2), X(4.6), smooth(qbL, yHem, q)) : () => 0;   // the second jacket's edges meet a little to the wearer's right of the middle
    const eL = q => -sway(q) + lap * lerp(0.35, 1, smooth(qbL + 6, yHem, q)) + (two ? 0 : 0.4), eR = q => sway(q) + lap * lerp(0.35, 1, smooth(qbL + 6, yHem, q)) + (two ? 0 : 1);
    const FL = lapelFront(B, 1, { id: 'frontL', name: 'Front, left', edge: eL, qb: qbL, xn, tip, layer: 0.6, bow: two ? 0.6 : 1 }), FR = lapelFront(B, -1, { id: 'frontR', name: 'Front, right', edge: eR, qb: two ? qbL + 0.5 : qbL + 1, xn, tip, bow: two ? 0.6 : 1 });
    const fills = { frontL: FL, frontR: FR }, front = (id, x, q) => uvOfFront(fills[id], x, q), uvOfFront = (F, x, q) => B.uvOf(F.bodyFill, x, q, 52, F.u0, F.u1);
    const round = P => { for (let n = 0; n < 3; n++) P = P.flatMap((A, i) => i + 1 < P.length ? [...(i ? [] : [A]), [lerp(A[0], P[i + 1][0], i ? 0.25 : 0.4), lerp(A[1], P[i + 1][1], i ? 0.25 : 0.4)], ...(i + 2 < P.length ? [[lerp(A[0], P[i + 1][0], 0.75), lerp(A[1], P[i + 1][1], 0.75)]] : [P[i + 1]])] : []); return P; };
    const path = (id, pts) => ({ p: id, fine: true, uv: pts.flatMap((P, i) => i ? B.steps(Math.hypot(P[0] - pts[i - 1][0], P[1] - pts[i - 1][1])).slice(1).map(t => front(id, lerp(pts[i - 1][0], P[0], t), lerp(pts[i - 1][1], P[1], t))) : [front(id, ...P)]) });
    // the back: a yoke, two halves or one piece under it
    const yk = two ? x => up(15.5) - 1.9 * Math.pow(x / X(17), 2) : x => up(14) + 2.6 * Math.sin(clamp(x / X(11), 0, 1) * PI / 2) - 1.4 * smooth(X(9), X(18), x);
    const yBelt = yHem + (two ? 3.4 : 4.2), back = jacketBack(B, { yoke: yk, halves: !two, waist: two ? () => yBelt + 8 : null }), bk = two ? ['back', 'back'] : ['backL', 'backR'], hemB = two ? ['backLow.hem'] : ['backL.hem', 'backR.hem'], sideB = s => two ? `back.side${s}+backLow.side${s}` : `back${s}.side${s}`;
    const cx = Math.min(X(two ? 15 : 17.5), xMax);
    const collar = lapelCollar(body, B, { th0: FL.thN, tip: [cx, yTop(cx) - (two ? 3.2 : 3.6)], side: X(two ? 7 : 8.6), back: two ? 5.4 : 6.2, up: 0, stand: two ? 2.8 : 3.4 });
    const pieces = [FL.piece, FR.piece, ...back.pieces, ...B.sleeves, collar];
    // the main zip: one half down the left edge, the other set into the right front
    const zL = [], vTop = two ? lerp(FL.vb, 1, 0.94) : lerp(FL.vb, 1, 0.16); for (let i = 0; i <= 40; i++) zL.push(FL.edgeP(lerp(0.03, vTop, i / 40), 0.5));
    small.push({ id: 'zipL', name: 'Front zip, left half', kind: 'zip', zipStyle: 'silver', ribbon: true, width: 1.2, nv: 60, path: zL, out: P => norm([P[0] * 0.5, 0.25, P[2]]) });
    const zx = q => lerp(X(two ? 11 : 10), X(two ? 12.6 : 13.6), smooth(yHem, up(12), q)), zTop = up(two ? 10.5 : 12.5), zR = []; for (let i = 0; i <= 40; i++) { const q = lerp(yHem + 1.2, zTop, i / 40); zR.push(on(-zx(q), q, 0.36)); }
    small.push({ id: 'zipR', name: 'Front zip, right half', kind: 'zip', zipStyle: 'silver', ribbon: true, width: 1.5, nv: 60, path: zR, out: P => norm([P[0], 0, P[2]]) });
    { const P = zR[1], n = norm([P[0], 0, P[2]]); trims.push({ ...button('pullM', 'zipR', P, n, 0.55, 'pull'), colour: '#c9ccd2', dir: [0, -1, 0] }); }
    // pocket zips
    const L = [], R = [];   // on the left front, on the right front
    if (two) { B.zip('pzip1', [X(6.5), up(13.4)], [Math.min(X(17), xMax), up(12.9)], { name: 'Chest pocket zip' }); B.zip('pzip2', [X(6.4), up(21)], [X(6.4), up(37)], { name: 'Breast pocket zip' }); B.zip('pzip3', [-X(13), up(34.5)], [-X(15.2), up(28)], { name: 'Hand pocket zip', pull: 0 }); L.push('pzip1', 'pzip2'); R.push('pzip3'); }
    else { B.zip('pzip1', [X(8.2), up(33)], [X(14.4), up(21.5)], { name: 'Breast pocket zip', hang: true }); B.zip('pzip2', [X(16.2), up(43)], [X(15.4), up(27)], { name: 'Hand pocket zip', hang: true }); L.push('pzip1', 'pzip2'); }
    const zipOf = Object.fromEntries(B.zips.map(z => [z.id, z]));
    for (const z of B.zips) { small.push(z.piece); trims.push(z.pull); }
    const zipRows = ids => ids.flatMap(i => { const F = L.includes(i) ? FL : FR; return B.rows(F === FL ? 'frontL' : 'frontR', F.bodyFill, zipOf[i], 52, F.u0, F.u1); });
    // the pocket with a flap
    const hc = headCh(false), pk = (id, name, x0, x1, q0, q1, r, layer) => ({ id, name, chart: hc, grain: (x0 + x1) / 2, nu: 18, nv: 14, layer, push: B.push, B: u => { const x = lerp(x0, x1, u), d = Math.max(0, Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2 - r)); return [x, q0 + r - Math.sqrt(Math.max(0, r * r - d * d))]; }, T: lin([x0, q1], [x1, q1]), L: lin([x0, q0 + r], [x0, q1]), R: lin([x1, q0 + r], [x1, q1]) });
    const snap = (id, host, P, n, r = 0.62) => trims.push({ ...button(id, host, [P[0] - n[0] * 0.25, P[1] - n[1] * 0.25, P[2] - n[2] * 0.25], n, r, 'snap'), colour: '#cfd2d8' });
    if (two) { const x0 = X(8.8), x1 = X(16.4), q1 = up(30.5); pieces.push(pk('pocket', 'Round pocket', x0, x1, up(42), q1 - 0.6, 3.2, 1.6), pk('pocketFlap', 'Pocket flap', x0 - 0.25, x1 + 0.25, q1 - 5.6, q1, 2.4, 2.4)); const xm = (x0 + x1) / 2; snap('snapP', 'pocketFlap', on(xm, q1 - 4.2, 1.1), B.nrm(xm, q1 - 4.2)); }
    else { const x0 = X(7.6), x1 = X(13.8), q1 = up(38.2), xm = (x0 + x1) / 2; pieces.push({ id: 'pocketFlap', name: 'Pocket flap', chart: hc, grain: xm, nu: 16, nv: 8, layer: 1.6, push: B.push, B: u => [lerp(x0, x1, u), q1 - 3.6 - 1.6 * (1 - Math.abs(2 * u - 1))], T: lin([x0, q1], [x1, q1]), L: lin([x0, q1 - 3.6], [x0, q1]), R: lin([x1, q1 - 3.6], [x1, q1]) }); snap('snapP', 'pocketFlap', on(xm, q1 - 3.9, 0.8), B.nrm(xm, q1 - 3.9)); }
    // snaps on the lapels, the collar's points and the hem tabs
    for (const [F, s, sg] of [[FL, 'L', 1], [FR, 'R', -1]]) { snap('snapLapel' + s, 'front' + s, F.lay(0.17, 0.945, 1.05), F.nrmAt(0.17, 0.945)); }
    const ct = [1, -1].map(sg => { const P = collar.chart.f(sg > 0 ? collar.B(0)[0] + 0.03 : collar.B(1)[0] - 0.03, 0.9); return [sg, P]; }); for (const [sg, P] of ct) snap('snapCollar' + (sg > 0 ? 'L' : 'R'), 'collar', [P[0], P[1] + 0.1, P[2] + 0.25], norm([sg * 0.25, 0.75, 0.6]), 0.58);
    { const q = yHem + 2.4, a = on(eL(q) + 2, q, 0.7), b = on(-(eR(q) + 2), q, 0.45); snap('snapHemL', 'frontL', a, B.nrm(eL(q) + 2, q)); snap('snapHemR', 'frontR', b, B.nrm(-(eR(q) + 2), q)); }
    // the belt: fixed round the back, through two loops, its two ends hanging at the front
    const bw = 4.2, b0 = yHem + (two ? 3.4 : 4.2), bs = (th, q) => { const P = shell(th, q), n = norm([P[0], 0, P[2]]); return [P[0] + n[0] * 0.55, P[1], P[2] + n[2] * 0.55]; }, xb = X(two ? 9.5 : 11.5), aB = angAt(shell, b0 + bw / 2, xb), bc = torsoChart(bs);
    pieces.push({ id: 'belt', name: 'Belt', chart: bc, grain: PI, nu: 72, nv: 4, layer: 1, rot: true, B: lin([aB, b0], [TAU - aB, b0]), T: lin([aB, b0 + bw], [TAU - aB, b0 + bw]), L: lin([aB, b0], [aB, b0 + bw]), R: lin([TAU - aB, b0], [TAU - aB, b0 + bw]) });
    const hang = (sg, id, name, len, lean) => { const q = b0 + bw / 2, P = (x, qq, d) => on(sg * x, Math.max(qq, yHem + 0.5), d).map((v, i) => i === 1 ? qq : v); const pts = [P(xb + 2.2, q, 1.15), P(xb + 0.4, q + 0.2, 1.35), P(xb - 1, q - 0.6, 1.75), P(xb - 1.6 - lean * 0.15, q - 4, 1.6), P(xb - 1.8 - lean * 0.5, q - len * 0.6, 1.5), P(xb - 1.6 - lean, q - len, 1.4)]; small.push({ id, name, ribbon: true, width: bw - 0.6, nv: 40, small: true, path: pts, out: () => norm([sg * 0.25, 0, 1]) }); return pts; };
    const endL = hang(1, 'beltEndL', 'Belt end with the buckle', two ? 15 : 14, -2), endR = hang(-1, 'beltEndR', 'Belt end with holes', two ? 19 : 22, two ? -4 : 3);
    { const P = endL[endL.length - 1], n = norm([0.25, 0, 1]); trims.push({ ...button('buckle', 'beltEndL', [P[0], P[1] - 0.6, P[2] + 0.1], n, 2.6, 'buckle'), colour: '#c9ccd2', dir: [0, -1, 0] }); }
    for (let i = 0; i < 4; i++) { const t = 0.35 + 0.16 * i, k = t * 5, a = Math.floor(k), P = lerp3(endR[a], endR[a + 1], k - a), n = norm([-0.25, 0, 1]); trims.push({ ...button('hole' + i, 'beltEndR', [P[0] - n[0] * 0.2, P[1], P[2] - n[2] * 0.2], n, 0.42, 'ring'), colour: '#c9ccd2' }); }
    const loopAt = X(8), loops = []; for (const sg of [1, -1]) { const id = 'loop' + (sg > 0 ? 'L' : 'R'), q = b0 + bw / 2, P = (qq, d) => on(sg * loopAt, qq, d, true); loops.push(id); small.push({ id, name: 'Belt loop', ribbon: true, width: 2.4, nv: 10, small: true, path: [P(q + 3.4, 0.4), P(q + 2.4, 1.25), P(q, 1.35), P(q - 2.4, 1.25), P(q - 3.4, 0.4)], out: () => [0, 0, -1] }); const S = P(q + 0.3, 1.6); snap('snapLoop' + (sg > 0 ? 'L' : 'R'), id, S, [0, 0, -1]); }
    for (const [id, sg] of [['loopFL', 1], ['loopFR', -1]]) { const q = b0 + bw / 2, P = (qq, d) => on(sg * (xb + 1.4), qq, d); loops.push(id); small.push({ id, name: 'Belt loop', ribbon: true, width: 1.8, nv: 10, small: true, path: [P(q + 3.2, 0.4), P(q + 2.3, 1.35), P(q, 1.5), P(q - 2.3, 1.35), P(q - 3.2, 0.4)], out: () => norm([sg * 0.4, 0, 1]) }); }
    // laces at the sides, zips at the wrists
    const ys = []; for (let i = 0; i < (two ? 4 : 5); i++) ys.push(lerp(Math.min(yU - 4, yHem + (two ? 26 : 25)), b0 + bw + 2, i / (two ? 3 : 4)));
    const lace = sideLaces(B, body, ys, two ? 1.3 : 1.7, two ? 12 : 17), wz = wristZips(B, 13, 'silver'); for (const t of lace.trims) t.host = /^side/.test(t.host) ? (two ? 'back' : t.host.replace('side', 'back')) : t.host;
    pieces.push(...small, ...lace.pieces, ...wz.pieces); trims.push(...lace.trims, ...wz.trims);
    if (two) { const tabs = [['pullM', 2.2, 8], ['ppzip1', 1.2, 4.6], ['ppzip2', 1.2, 4.6], ['ppzip3', 1.1, 5]]; for (const [tid, w, len] of tabs) { const t = trims.find(q => q.id === tid), P = t.pos, n = t.n, d = 0.3; pieces.push({ id: 'tab' + tid, name: 'Leather zip pull', ribbon: true, width: 0.9, nv: 8, small: true, fab: { colour: '#7a4526' }, path: [0, 0.35, 0.7, 1].map(k => [P[0] + n[0] * d * 1.6 + 0.5 * k * k, P[1] - 1.2 - len * k, P[2] + n[2] * d * (1.6 - 0.4 * k)]), out: () => n }); } }
    const armB = s => `cap${s}.cap+under${s}.cap`, hole = s => `front${s}.arm${s}+yoke.arm${s}+${bk[s === 'L' ? 0 : 1]}.arm${s}`;
    const dPocket = two ? [path('frontL', round([[X(4.6), up(18.6)], [X(4.6), up(39)], [X(8), up(43.6)], [X(13), up(44.8)], [X(17.4), up(40)], [X(17.8), up(32)], [X(16.4), up(23)], [X(12), up(17.6)], [X(5), up(17)]]))] : [];
    const ops = [
      { name: 'Set the pocket zips', machine: 'lock', seam: 'zip', bring: ['frontL', 'frontR', ...L, ...R, ...B.zips.map(z => z.pull.id)], stitch: zipRows([...L, ...R]), note: 'A slot is cut in the front and bound with narrow strips of leather; the zip is laid behind it and stitched round with a zipper foot.' },
      two ? { name: 'Sew on the round pocket and its panel', machine: 'lock', seam: 'topstitch', lay: true, bring: ['pocket', 'pocketFlap'], stitch: [...dPocket, ...['pocket.l', 'pocket.b', 'pocket.r'].map(e => ({ e, in: 0.3 })), ...['pocketFlap.t', 'pocketFlap.l', 'pocketFlap.b', 'pocketFlap.r'].map(e => ({ e, in: 0.3 }))], note: 'A big D-shaped panel is stitched to the inside of the left front as a pocket bag, which shows as a single row outside. The small pocket with the round foot goes on top of it, and its flap above.' }
        : { name: 'Sew on the pocket flap', machine: 'lock', seam: 'topstitch', lay: true, bring: ['pocketFlap'], stitch: ['pocketFlap.t', 'pocketFlap.l', 'pocketFlap.b', 'pocketFlap.r'].map(e => ({ e, in: 0.3 })), note: 'The pocket under it is a slot with the bag inside. The pointed flap is made up double, turned and stitched on over the slot.' },
      { name: 'Set in the right half of the front zip', machine: 'lock', seam: 'topstitch', lay: true, bring: ['zipR', 'pullM'], stitch: [path('frontR', [0, 0.25, 0.5, 0.75, 1].map(t => { const q = lerp(yHem + 1.2, zTop, t); return [-zx(q) - 0.9, q]; })), path('frontR', [0, 0.25, 0.5, 0.75, 1].map(t => { const q = lerp(yHem + 1.2, zTop, t); return [-zx(q) + 0.9, q]; }))], note: 'An open-ended zip in two halves. This half is set into the right front, a hand\'s width in from its edge: the flap of leather that is left keeps the wind out behind the closed zip.' },
      ...(two ? [] : [{ name: 'Centre back seam', machine: 'lock', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb')], note: LEATHER_NOTE }]),
      { name: two ? 'Join the yoke and the waist to the back' : 'Join the yoke to the back', machine: 'lock', seam: 'superimposed', joins: two ? [J('yoke.bottom', 'back.top'), J('backLow.top', 'back.low')] : [J('yoke.bottom', 'backL.top+backR.top')], stitch: [{ e: 'yoke.bottom', in: 0.3 }, ...(two ? [{ e: 'backLow.top', in: 0.3 }] : [{ e: 'backL.cb', in: 0.3 }])], note: two ? LEATHER_NOTE : 'The yoke dips to a point at the middle of the back. The seam is turned up and topstitched.' },
      { name: 'Shoulder seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.shL', 'yoke.shL', 0.3), J('frontR.shR', 'yoke.shR', 0.3)], note: 'The allowances are not pressed with an iron: they are glued open and hammered flat.' },
      { name: 'Join the sleeve parts', machine: 'lock', seam: 'superimposed', joins: sidesOf(s => [J(`cap${s}.back`, `under${s}.back`, 0.3)]), stitch: sidesOf(s => [{ e: `cap${s}.back`, in: 0.3 }]), note: 'The back seam of each sleeve is sewn first, down to where the zip begins, and topstitched.' },
      { name: 'Set the sleeve zips', machine: 'lock', seam: 'topstitch', lay: true, bring: ['wzipL', 'wzipR', 'pwzipL', 'pwzipR'], stitch: sidesOf(s => [{ p: 'cap' + s, uv: [[0.04, 0], [0.04, 0.22]] }, { p: 'under' + s, uv: [[0.95, 0], [0.95, 0.22]] }]), note: 'A short zip closes the last of the back seam, so that the cuff goes over a glove or under it.' },
      { name: 'Set in the sleeves', machine: 'lock', seam: 'superimposed', joins: sidesOf(s => [J(armB(s), hole(s), 0.3)]), note: 'Leather has almost no ease to work in, so the sleeve head is cut very close to the armhole\'s length.' },
      { name: 'Close the side and sleeve seams', machine: 'lock', seam: 'superimposed', joins: sidesOf(s => [J(`front${s}.side${s}`, sideB(s)), J(`cap${s}.fore`, `under${s}.fore`, 0.3)]), note: 'On the real jacket the sides are left open above the belt, with a gusset behind, and drawn together with the laces; here the seam is shown closed under them.' },
      { name: 'Attach the collar', machine: 'lock', seam: 'superimposed', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.5 }, { e: 'collar.l', in: 0.5 }, { e: 'collar.r', in: 0.5 }], caught: ['frontL.gorge', 'frontR.gorge'], note: 'The collar is made up double, turned and topstitched, and sewn round the neckline from the fold of one lapel to that of the other.' },
      { name: 'Set the left half of the zip and finish the front edges', machine: 'lock', seam: 'topstitch', lay: true, bring: ['zipL'], stitch: sidesOf(s => [{ e: `front${s}.edge`, in: 0.5, s: [0, 0.94] }, { e: `front${s}.lapel`, in: 0.5, s: [0.04, 1] }, { e: `front${s}.gorge`, in: 0.5 }]), note: 'The other half of the zip is sewn along the edge of the left front. Each front is faced with a strip cut to the same edge, which is what shows when the lapel is turned back; the edge is turned and topstitched.' },
      { name: 'Turn up and stitch the hem', machine: 'lock', seam: 'hem', stitch: [...['frontL.hem', 'frontR.hem', ...hemB].map(e => ({ e, in: 1.2 })), ...sidesOf(s => [{ e: `cap${s}.wrist`, in: 1 }, { e: `under${s}.wrist`, in: 1 }])], note: 'Turned up once (leather is too thick to roll twice), glued and topstitched. The back hangs lower, to cover the rider\'s back.' },
      { name: 'Sew on the belt and its loops', machine: 'lock', seam: 'topstitch', lay: true, bring: ['belt', 'beltEndL', 'beltEndR', ...loops, 'buckle', 'hole0', 'hole1', 'hole2', 'hole3'], stitch: [{ e: 'belt.t', in: 0.3 }, { e: 'belt.b', in: 0.3 }], note: 'The belt is a strip folded double and stitched along both edges, sewn down at the sides. Its ends hang free: one has the buckle, the other the holes.' },
      ...(two ? [{ name: 'Tie on the leather zip pulls', machine: null, seam: 'button', bring: ['tabpullM', 'tabppzip1', 'tabppzip2', 'tabppzip3'], note: 'A slit strip of the same hide, its brown flesh side showing, is looped through each slider.' }] : []),
      { name: 'Set the eyelets and thread the laces', machine: null, seam: 'button', bring: [...lace.trims.map(t => t.id), ...lace.pieces.map(p => p.id)], note: 'Metal eyelets are pressed through punched holes on both sides of each side seam, and a round leather lace is threaded through them crosswise. It takes the jacket in or lets it out.' },
      { name: 'Press on the snaps', machine: null, seam: 'button', bring: trims.filter(t => t.style === 'snap').map(t => t.id), note: 'Snap fasteners are not sewn: a press sets the two halves through a punched hole. They hold the lapels, the points of the collar, the flap and the hem.' },
    ];
    return { pieces, trims, ops };
  }

  // The red jacket: open down the front, with a tall stand collar, a deep band at the hem, metal mesh laid on the shoulders, zips
  // all over, sleeves that can be zipped off and are far too long, drawn up by elastic along their outer seam.
  function zipjacket(body, fit) {
    const y = body.y, kx = clamp(body.M.shoulder / 46, 0.8, 1.25), hB = 6.6, yB = y.waist - fit.length, yHem = yB + hB, tC = Math.max(40, Math.min(fit.sleeve, body.armLen - 3.2)), L0 = body.armLen;
    const wave = t1 => (a, t) => { const d = t - 0.36 * L0; if (d <= 0) return 0; const k = smooth(0, 7, d) * smooth(-0.5, 1.6, t1 - t), s = Math.exp(-Math.pow(a / 0.6, 2)), w = 0.5 + 0.5 * Math.sin(0.9 * d + 2.3 * Math.sin(0.31 * d)), p1 = 3.1 * d + 1.4 * Math.sin(0.8 * d) + 0.9 * Math.abs(a), p2 = 1.15 * d + 1.6 * a + 1.5 * Math.sin(0.45 * d + 1.1 * a), p3 = 1.7 * d - 1.9 * a + 1.2 * Math.sin(0.6 * d - 0.8 * a);   /* close, sharp gathers along the seam; away from it a few of them run on as longer, slanting folds and fork */
      return k * (0.3 + s * (0.25 + 0.5 * w) * Math.pow(0.5 + 0.5 * Math.sin(p1), 1.3) + (0.55 + 0.35 * s) * (0.45 * Math.pow(0.5 + 0.5 * Math.sin(p2), 2) + 0.4 * Math.pow(0.5 + 0.5 * Math.sin(p3), 2)) * smooth(0, 10, d)); };
    const B = jacketBlock(body, { ...fit, sleeve: tC }, { yHem, drop: 0, neck: 2.2, neckB: 0.8, room: -0.2, seams: [0, PI], sleeveNames: ['Front sleeve', 'Back sleeve'], wave, long: t1 => t => fit.ruche / 100 * Math.max(0, t - 0.36 * L0), cuffRoom: 0.7 }), { shell, tc, on, nrm, headCh, yT, yU, H, ring, uvOf } = B, trims = [], small = [], SIL = 'redsilver';
    const up = d => yT - d * (yT - yHem) / 51, X = v => Math.min(v * kx, B.xs - 1.2), gap = q => lerp(fit.open / 2, fit.open / 2 * 0.8, smooth(yT - 12, yT, q));
    const yTop = x => { let lo = y.armpit, hi = yT; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (shell(H, m)[0] > x) lo = m; else hi = m; } return lo; };
    // the fronts, up to their edges
    const pieces = [], fillOf = {};
    for (const sgn of [1, -1]) { const s = sgn > 0 ? 'L' : 'R', at = (k, v) => { const c = B.fF((1 + k) / 2, v); return [c, shell(c[0], c[1])]; }, memo = new Map(), s0 = v => { if (memo.has(v)) return memo.get(v); let lo = -0.1, hi = 0.9; for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2, P = at(m, v)[1]; if (P[0] < gap(P[1])) lo = m; else hi = m; } memo.set(v, lo); return lo; };
      const gen = (u, v) => { const c = at(lerp(s0(v), 1, u), v)[0]; return [sgn * c[0], c[1]]; }, fill = sgn > 0 ? gen : (u, v) => gen(1 - u, v); fillOf['front' + s] = fill;
      pieces.push({ ...B.K, id: 'front' + s, name: `Front, ${sgn > 0 ? 'left' : 'right'}`, grain: sgn * 0.5, nu: 40, layer: 0.2, fill, B: u => fill(u, 0), T: u => fill(u, 1), L: v => fill(0, v), R: v => fill(1, v), segs: { ...B.edge(sgn > 0 ? 'R' : 'L', s), edge: [sgn > 0 ? 'L' : 'R', 0, 1], hem: ['B', 0, 1], neck: ['T', 0, 1] } }); }
    const back = jacketBack(B, { halves: true }); pieces.push(...back.pieces, ...B.sleeves);
    for (const s of ['L', 'R']) fillOf['back' + s] = (u, v) => B.fB(s === 'L' ? u / 2 : 0.5 + u / 2, v);
    const place2 = (id, pts) => ({ p: id, fine: true, uv: pts.flatMap((P, i) => i ? B.steps(Math.hypot(P[0] - pts[i - 1][0], P[1] - pts[i - 1][1])).slice(1).map(t => uvOf(fillOf[id], lerp(pts[i - 1][0], P[0], t), lerp(pts[i - 1][1], P[1], t), 40)) : [uvOf(fillOf[id], ...P, 40)]) });
    // the hem band, from edge to edge, and the collar
    const bs = (th, q) => { const P = shell(th, q), n = norm([P[0], 0, P[2]]); return [P[0] + n[0] * 0.15, P[1], P[2] + n[2] * 0.15]; }, aG = angAt(shell, yHem, gap(yHem)), bc = torsoChart(bs), b0 = yB, b1 = yHem + 0.4;
    pieces.push({ id: 'hemBand', name: 'Hem band', chart: bc, grain: PI, nu: 96, nv: 10, layer: 1, rot: true, B: lin([aG, b0], [TAU - aG, b0]), T: lin([aG, b1], [TAU - aG, b1]), L: lin([aG, b0], [aG, b1]), R: lin([TAU - aG, b0], [TAU - aG, b1]) });
    const hC = fit.collar, rr = body.neckR + 2.1, th0 = (() => { let lo = 0, hi = 1.4; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (shell(m, ring.at(m))[0] < gap(yT)) lo = m; else hi = m; } return lo; })();
    const stand = (th, v) => { const N = shell(th, ring.at(th) - 0.2), c = Math.cos(th), top = [rr * Math.sin(th), Math.max(N[1] + 0.72 * hC, y.neck + hC * 0.82 - 1.6 * Math.max(0, c)), rr * c * (c > 0 ? 1.06 : 1) + (c > 0 ? 1.7 : 0.3)], k = 1 - Math.pow(1 - v, 1.35), o = norm([N[0], 0, N[2]]), m = -0.25 * Math.sin(PI * v); return [lerp(N[0], top[0], k) + o[0] * m, lerp(N[1], top[1], v), lerp(N[2], top[2], k) + o[2] * m]; };
    const cEnd = v => th0 + 0.16 * v * v;
    pieces.push({ id: 'collar', name: 'Stand collar', chart: { orient: 1, f: stand }, grain: PI, nu: 84, nv: 14, layer: 0.5, rot: true, B: lin([th0, 0], [TAU - th0, 0]), T: lin([cEnd(1), 1], [TAU - cEnd(1), 1]), L: v => [cEnd(v), v], R: v => [TAU - cEnd(v), v] });
    { const path = [], n = 60, z0 = th0 + 0.32; for (let i = 0; i <= n; i++) { const th = lerp(z0, TAU - z0, i / n), P = stand(th, 0.5), o = norm([P[0], 0, P[2]]); path.push([P[0] + o[0] * 0.42, P[1], P[2] + o[2] * 0.42]); } small.push({ id: 'zipC', name: 'Collar zip', kind: 'zip', zipStyle: SIL, ribbon: true, width: 1.3, nv: 90, path }); const P = path[1], m = norm([P[0], 0, P[2]]); trims.push({ ...button('pzipC', 'zipC', P, m, 0.34, 'pull'), colour: '#c9ccd2', dir: [0, -1, 0.1] }); }
    // the front zip, one half down each edge
    for (const sgn of [1, -1]) { const path = []; for (let i = 0; i <= 50; i++) { const q = lerp(yB + 0.3, yT - 1, i / 50); let x = gap(Math.max(q, yHem)) + 0.05, qq = q; const P = on(sgn * x, qq, q < yHem + 0.5 ? 0.75 : 0.42); path.push(P); } const top = shell(th0, ring.at(th0))[1] - 0.2; small.push({ id: sgn > 0 ? 'zipL' : 'zipR', name: `Front zip, ${sgn > 0 ? 'left' : 'right'} half`, kind: 'zip', zipStyle: SIL, ribbon: true, width: 1.15, nv: 70, path: path.filter(P => P[1] < top), out: P => norm([P[0] * 0.5, 0.1, P[2]]) }); }
    { const z = small.find(p => p.id === 'zipR').path[0]; trims.push({ ...button('pullM', 'zipR', [z[0], z[1], z[2] + 0.1], [0, 0, 1], 0.5, 'pull'), colour: '#c9ccd2', dir: [0, -1, 0] }); }
    // the zips on the body
    const F = [['L', 8.7, 6.2, 18, 15.2], ['L', 9, 10.2, 17.6, 19.4], ['L', 10, 14.6, 18.4, 26], ['L', 18.6, 34, 18.4, 46.5], ['R', 8.7, 6.2, 17.8, 16], ['R', 9.6, 14.8, 18, 26.2], ['R', 18, 34, 17.4, 46.5], ['R', 16.6, 34, 16.2, 41], ['R', 14.6, 34, 14.4, 41.2]], K2 = [['L', 5.8, 9, 16.2, 17.2], ['L', 3.4, 42.4, 17.2, 41.4], ['R', 7.4, 5, 16.6, 15], ['R', 6.8, 9.2, 15.6, 19.2], ['R', 5.8, 13.4, 14.6, 23.6], ['R', 5.2, 28, 5.2, 43]];
    F.forEach(([s, x0, d0, x1, d1], i) => { const k = s === 'L' ? 1 : -1; B.zip('fz' + (i + 1), [k * X(x0), up(d0)], [k * X(x1), up(d1)], { pull: 0, style: SIL, name: 'Front zip pocket' }); });
    K2.forEach(([s, x0, d0, x1, d1], i) => { const k = s === 'L' ? 1 : -1; B.zip('bz' + (i + 1), [k * X(x0), up(d0)], [k * X(x1), up(d1)], { pull: 0, style: SIL, back: true, name: 'Back zip pocket' }); });
    const bodyZips = B.zips.slice(), yb = (b0 + b1) / 2, bz = [];
    [[1, 9, 18.2, false], [-1, 9, 18.2, false], [1, 6, 16, true], [-1, 6, 16, true]].forEach(([k, xa, xb, bk], i) => { B.zip('wz' + (i + 1), [k * X(xa), yb - 0.2], [k * X(xb), yb + 0.2], { pull: 0, style: SIL, back: bk, name: 'Hem band zip', d: 0.85 }); bz.push('wz' + (i + 1)); });
    for (const z of B.zips) { small.push(z.piece); trims.push(z.pull); }
    const rowsOf = list => list.flatMap(z => { const id = (z.back ? 'back' : 'front') + (z.ends[0][0] > 0 ? 'L' : 'R'); return B.rows(id, fillOf[id], z, z.back ? 32 : 40, 0, 1); });
    // zips round the armholes and on the sleeves
    const ringZ = [], armZ = [];
    const outArm = (sgn, path, nn) => P => { let b = 1e9, m = [0, 0, 1]; path.forEach((Q, i) => { const d = dist(Q, P); if (d < b) { b = d; m = nn[i]; } }); return m; };
    for (const sgn of [1, -1]) { const s = sgn > 0 ? 'L' : 'R', capT = a => { const p = B.sleeves.find(q => q.id === 'cap' + s); return a >= 0 ? p.T(clamp(a / PI, 0, 1))[1] : p.T(clamp(-a / PI, 0, 1))[1]; }, mk = (id, name, n, at) => { const path = [], nn = []; for (let i = 0; i <= n; i++) { const [a, t] = at(i / n), A = B.arm(sgn, a, t), O = B.arm(sgn, a, t, 1); nn.push(norm(sub(O, A))); path.push(B.arm(sgn, a, t, 0.45)); } small.push({ id, name, kind: 'zip', zipStyle: SIL, ribbon: true, width: 1.25, nv: 2 * n, small: true, path, cut: B.armLen0(sgn, path.map((_, i) => at(i / n))), out: outArm(sgn, path, nn) }); return [path, nn]; };
      mk('az' + s, 'Armhole zip', 48, t => { const a = lerp(-2.75, 2.75, t); return [a, capT(a) + 1.1]; }); ringZ.push('az' + s);
      for (const [j, name, a0, t0, a1, t1] of [[1, 'Upper arm zip', 0.45, 0.4, 1.9, 0.43], [2, 'Forearm zip', 0.55, 0.62, 1.45, 0.86]]) { const id = 'sz' + s + j, [path, nn] = mk(id, name, 18, t => [lerp(a0, a1, t), lerp(t0, t1, t) * L0]); armZ.push(id); const P = path[0]; trims.push({ ...button('p' + id, id, P, nn[0], 0.32, 'pull'), colour: '#c9ccd2', dir: norm(sub(path[2], path[0])) }); } }
    // metal mesh on the shoulders: laid on the leather, a strip of which is left along the shoulder seam and along the armhole
    const MESH = { cloth: 'ringmesh', colour: '#c4c7cd' }, xb = B.xs - 1.9, xa = Math.min(shell(H, yT)[0] + 0.1, xb - 5), mesh = [];
    for (const bk of [false, true]) for (const sgn of [1, -1]) { const id = (bk ? 'meshB' : 'meshF') + (sgn > 0 ? 'L' : 'R'), A = [sgn * xa, yTop(xa) - (bk ? 0.9 : 1.7)], Bp = [sgn * xb, yTop(xb) - (bk ? 1.4 : 2.1)], C = [sgn * (xb - 0.5), yTop(xb) - (bk ? 10.5 : 13)], D = [sgn * (xa - (bk ? 0.6 : 0.1)), A[1] - (bk ? 1.6 : 3.4)], flip = (sgn > 0) !== bk, p2 = (P, Q, t, b = 0) => [lerp(P[0], Q[0], t), lerp(P[1], Q[1], t) + b * Math.sin(PI * t)];
      const lo = t => p2(D, C, t, 0.7), hi = t => p2(A, Bp, t); mesh.push(id);
      pieces.push({ id, name: `Metal mesh, ${bk ? 'back' : 'front'} ${sgn > 0 ? 'left' : 'right'}`, chart: headCh(bk), grain: (A[0] + Bp[0]) / 2, nu: 30, nv: 24, layer: 1, fab: MESH, push: B.push, B: u => lo(sgn > 0 ? u : 1 - u), T: u => hi(sgn > 0 ? u : 1 - u), L: v => sgn > 0 ? p2(D, A, v) : p2(C, Bp, v), R: v => sgn > 0 ? p2(C, Bp, v) : p2(D, A, v) }); }
    // the elastic cuffs
    for (const sgn of [1, -1]) { const s = sgn > 0 ? 'L' : 'R', t0 = B.t1 - 0.4, tE = Math.min(B.t1 + 3, body.armLen + 0.3), base = armChart(body, t => body.armR(clamp(t, 0, body.armLen)) + 0.95, sgn), ch = { ...base, f0: base.f, f: (a, t) => { const Q = base.f(a, t), C = body.armPoint(sgn, a, t, 0), v = norm(sub(Q, C)), r = 0.16 * Math.sin(a * 24) + 0.2 * Math.abs(Math.sin(PI * (t - t0) / (tE - t0))); return [Q[0] + v[0] * r, Q[1] + v[1] * r, Q[2] + v[2] * r]; } };
      pieces.push({ id: 'elastic' + s, name: `Elastic cuff, ${sgn > 0 ? 'left' : 'right'}`, chart: ch, grain: 0, nu: 110, nv: 8, layer: 0.5, rot: true, B: lin([-PI, tE], [PI, tE]), T: lin([-PI, t0], [PI, t0]), L: lin([-PI, tE], [-PI, t0]), R: lin([PI, tE], [PI, t0]) }); }
    // snaps down the fronts
    for (const sgn of [1, -1]) for (let i = 0; i < 5; i++) { const q = lerp(up(5.5), yHem + 4, i / 4), x = gap(q) + 2.6, P = on(sgn * x, q, 0.25), n = nrm(sgn * x, q); trims.push({ ...button(`snap${sgn > 0 ? 'L' : 'R'}${i + 1}`, sgn > 0 ? 'frontL' : 'frontR', [P[0] - n[0] * 0.25, P[1] - n[1] * 0.25, P[2] - n[2] * 0.25], n, 0.52, 'snap'), colour: '#cfd2d8' }); }
    pieces.push(...small);
    const pulls = list => list.map(i => 'p' + i), plk = sg => place2(sg > 0 ? 'frontL' : 'frontR', [0.02, 0.97].map(t => { const q = lerp(yHem, yT - 5, t); return [sg * (gap(q) + 5.2), q]; }));
    const ops = [
      { name: 'Centre back seam', machine: 'lock', seam: 'superimposed', joins: [J('backL.cb', 'backR.cb')], stitch: [{ e: 'backL.cb', in: 0.3 }], note: LEATHER_NOTE },
      { name: 'Set the zips into the fronts and the back', machine: 'lock', seam: 'zip', bring: ['frontL', 'frontR', 'backL', 'backR', ...bodyZips.map(z => z.id), ...pulls(bodyZips.map(z => z.id))], stitch: rowsOf(bodyZips), note: `${bodyZips.length} zips, all alike and all in slots: the slot is cut and bound, the zip taped behind it and stitched round. Only a few of them open into a pocket.` },
      { name: 'Lay on the metal mesh', machine: 'lock', seam: 'topstitch', lay: true, bring: mesh, stitch: mesh.flatMap(id => ['b', 't', 'l', 'r'].map(e => ({ e: `${id}.${e}`, in: 0.25 }))), note: 'Fine ring mesh, cut with snips, is laid over the leather, which shows through it. Its edges are shut under narrow strips of the same leather. The needle goes between the rings by hand-wheel.' },
      { name: 'Shoulder seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.shL', 'backL.shL', 0.3), J('frontR.shR', 'backR.shR', 0.3)], note: 'The allowances are glued open and hammered flat.' },
      { name: 'Side seams', machine: 'lock', seam: 'superimposed', joins: sidesOf(s => [J(`front${s}.side${s}`, `back${s}.side${s}`)]), note: 'The sides are closed before the sleeves go in, because the sleeves are zipped on, not sewn.' },
      { name: 'Set the zips into the sleeves', machine: 'lock', seam: 'topstitch', lay: true, bring: [...armZ, ...pulls(armZ)], stitch: [], note: 'Two on each sleeve, set like those on the body while the front half of the sleeve is flat.' },
      { name: 'Gather and join the outer sleeve seams', machine: 'lock', seam: 'superimposed', gather: true, joins: sidesOf(s => [J(`cap${s}.back`, `under${s}.back`, 0.4)]), note: 'Both halves are cut about a third longer than the arm. A strip of elastic is stretched to their full length along the outer seam, from above the elbow to the wrist, and sewn in; let go, it draws the sleeve up into folds.' },
      { name: 'Close the sleeves', machine: 'lock', seam: 'superimposed', joins: sidesOf(s => [J(`cap${s}.fore`, `under${s}.fore`, 0.4)]), note: 'The inside seam of each sleeve, from the armhole to the wrist.' },
      { name: 'Gather the sleeves into the elastic cuffs', machine: 'lock', seam: 'elastic', bring: ['elasticL', 'elasticR'], joins: sidesOf(s => [J(`elastic${s}.l`, `elastic${s}.r`, 0.2), J(`elastic${s}.t`, `cap${s}.wrist+under${s}.wrist`, 0.5)]), caught: ['elasticL.b', 'elasticR.b'], note: 'A folded strip with elastic in it.' },
      { name: 'Join the sleeves with zips', machine: 'lock', seam: 'superimposed', bring: ringZ, joins: sidesOf(s => [J(`cap${s}.cap+under${s}.cap`, `front${s}.arm${s}+back${s}.arm${s}`, 0.3)]), note: 'An open-ended zip runs round each armhole, one tape sewn to the body and the other to the sleeve, so that the sleeves come off and the jacket is a vest. On the figure the seam is drawn closed, with the zip lying on it.' },
      { name: 'Join the hem band', machine: 'lock', seam: 'superimposed', bring: ['hemBand'], joins: [J('hemBand.t', 'frontL.hem+backL.hem+backR.hem+frontR.hem', 1)], stitch: [{ e: 'hemBand.t', in: 0.3 }, { e: 'hemBand.b', in: 0.5 }], note: 'The doubled band is joined to the bottom of the jacket and topstitched.' },
      { name: 'Set the zips into the hem band', machine: 'lock', seam: 'topstitch', lay: true, bring: [...bz, ...pulls(bz)], stitch: [], note: 'Four zips in the band, two in front and two behind; on the real line they go in before the band is sewn on, while it is flat.' },
      { name: 'Attach the collar', machine: 'lock', seam: 'superimposed', bring: ['collar'], stitch: [{ e: 'collar.b', in: 0.3 }, { e: 'collar.t', in: 0.4 }, { e: 'collar.l', in: 0.4 }, { e: 'collar.r', in: 0.4 }], note: 'The stand is made up double with a zip round it, turned and topstitched, and sewn round the neckline.' },
      { name: 'Set the collar zip', machine: 'lock', seam: 'topstitch', lay: true, bring: ['zipC', 'pzipC'], stitch: [], note: 'It runs right round the stand, halfway up.' },
      { name: 'Set in the front zip', machine: 'lock', seam: 'zip', bring: ['zipL', 'zipR', 'pullM'], stitch: [{ e: 'frontL.edge', in: 0.7 }, { e: 'frontR.edge', in: 0.7 }], note: 'An open-ended zip: one tape on each front edge, from the bottom of the band to the foot of the collar.' },
      { name: 'Stitch the front facings', machine: 'lock', seam: 'topstitch', stitch: [plk(1), plk(-1), { e: 'hemBand.l', in: 0.6 }, { e: 'hemBand.r', in: 0.6 }], note: 'A strip of leather inside each front, held by a row a hand\'s width from the edge, carries the snaps.' },
      { name: 'Press on the snaps', machine: null, seam: 'button', bring: trims.filter(t => t.style === 'snap').map(t => t.id), note: 'Set by a press through a punched hole.' },
    ];
    return { pieces, trims, ops };
  }

  // Slim five-pocket leather trousers. Each leg is in three lengths: one slanting seam crosses the thigh and another lies below
  // the knee, both higher on the outside. A zip opens the bottom of the outside seam.
  function riderpants(body, fit) {
    const y = body.y, g = trousers(body, { length: fit.length, hem: fit.hem, ease: fit.ease }, { denim: true, long: true }), yH = g.legs.hem, yc = y.crotch, c1 = p => lerp(yc - 13, yc - 5, (1 - Math.cos(TAU * p)) / 2), c2 = p => lerp(y.knee - 13, y.knee - 8, (1 - Math.cos(TAU * p)) / 2), sides = ['L', 'R'], out = [];
    for (const p of g.pieces) { const m = /^(front|back)([LR])$/.exec(p.id); if (!m) { out.push(p); continue; }
      const fr = m[1] === 'front', s = m[2], p0 = p.B(0)[0], p1 = p.B(1)[0], T = p.T, top = u => T(u)[1], S = (id, name, lo, hi, n, segs) => { const P = u => lerp(p0, p1, u); out.push({ ...p, id, name, nv: n, B: u => [P(u), lo(P(u), u)], T: u => [P(u), hi(P(u), u)], L: v => [p0, lerp(lo(p0, 0), hi(p0, 0), v)], R: v => [p1, lerp(lo(p1, 1), hi(p1, 1), v)], segs }); };
      const inS = fr ? 'L' : 'R', outS = fr ? 'R' : 'L', hemQ = () => yH, t0 = fr ? top(0) : top(1), pi = fr ? 0 : 1, sC = frac(yc, c1(pi), t0), side = fr ? 'left' : 'left', nm = `${fr ? 'Front' : 'Back'}`, sn = s === 'L' ? 'left' : 'right';
      S(p.id, `${nm} thigh, ${sn}`, c1, (q, u) => top(u), Math.round(p.nv * 0.5), { inseam: [inS, 0, sC], [fr ? 'rise' : 'seat']: [inS, sC, 1], side: [outS, 0, 1], low: ['B', 0, 1], [fr ? 'waist' : 'top']: ['T', 0, 1] });
      S(p.id.replace(s, 'Knee' + s), `${nm} knee, ${sn}`, c2, c1, Math.round(p.nv * 0.45), { inseam: [inS, 0, 1], side: [outS, 0, 1], low: ['B', 0, 1], top: ['T', 0, 1] });
      S(p.id.replace(s, 'Shin' + s), `${nm} shin, ${sn}`, hemQ, c2, Math.round(p.nv * 0.45), { inseam: [inS, 0, 1], side: [outS, 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] }); }
    // the zips at the ankles
    const trims = (g.trims || []).map(t => t.type === 'button' ? { ...t, style: 'snap', colour: '#d8dade' } : t), zs = [], zT = Math.min(yH + fit.zip, y.knee - 14);
    for (const s of sides) { const ch = out.find(p => p.id === 'frontShin' + s).chart, path = [], pz = 0.5, at = (q, d) => { const P = ch.f(pz, q), A = ch.f(pz - 0.02, q), C = ch.f(pz + 0.02, q), sg = s === 'L' ? 1 : -1, t = sub(C, A), n = norm([t[2] * sg, 0, -t[0] * sg]), o = n[0] * sg < 0 ? n.map(x => -x) : n; return [[P[0] + o[0] * d, P[1], P[2] + o[2] * d], o]; };
      for (let i = 0; i <= 16; i++) path.push(at(lerp(yH + 0.4, zT, i / 16), 0.4)[0]); const o0 = at(lerp(yH, zT, 0.5), 0)[1]; out.push({ id: 'azip' + s, name: 'Ankle zip', kind: 'zip', zipStyle: 'silver', ribbon: true, width: 1.4, nv: 24, small: true, path, out: () => o0 }); const [P, o] = at(zT - 0.4, 0.3); trims.push({ ...button('pazip' + s, 'azip' + s, P, o, 0.36, 'pull'), colour: '#c9ccd2', dir: [0, -1, 0] }); zs.push('azip' + s); }
    const parts = (a, s) => `${a}Shin${s}.inseam+${a}Knee${s}.inseam+${a}${s}.inseam`, sideOf = (a, s) => `${a}Shin${s}.side+${a}Knee${s}.side+${a}${s}.side`, scoop = [[0.55, 1], [0.56, 0.95], [0.61, 0.88], [0.7, 0.82], [0.83, 0.785], [1, 0.77]], coin = [[0.86, 0.995], [0.86, 0.84], [0.97, 0.835]];
    const ops = g.ops.filter(q => q.seam !== 'edge');
    const at = n => ops.find(q => n.test(q.name));
    at(/Inside leg/).joins = sides.map(s => J(parts('front', s), parts('back', s), 0.2)); at(/Side seams/).joins = sides.map(s => J(sideOf('front', s), `${sideOf('back', s)}+yoke${s}.side`, 0.2)); at(/Side seams/).note = 'From the waist to the top of the ankle zip.';
    const hem = at(/^Hem the legs/); hem.stitch = sides.flatMap(s => ['front', 'back'].map(a => ({ e: `${a}Shin${s}.hem`, in: 1.4 }))); hem.note = 'Turned up once, glued and topstitched.';
    const fly = at(/Set the zip into the fly/); fly.stitch = fly.stitch.map(st => ({ ...st, rows: 1, uv: st.uv.map(([u, v]) => { const q = lerp(yH, g.pieces.find(p => p.id === 'frontL').T(0)[1], v), p = out.find(k => k.id === 'frontL'), a = p.B(u)[1], b = p.T(u)[1]; return [u, frac(q, a, b)]; }) }));
    ops.unshift({ name: 'Join the three lengths of each leg', machine: 'lock', seam: 'superimposed', bring: out.filter(p => /^(front|back)/.test(p.id)).map(p => p.id), joins: sides.flatMap(s => ['front', 'back'].flatMap(a => [J(`${a}${s}.low`, `${a}Knee${s}.top`), J(`${a}Knee${s}.low`, `${a}Shin${s}.top`)])), stitch: sides.flatMap(s => ['front', 'back'].flatMap(a => [{ e: `${a}Knee${s}.top`, in: 0.25 }, { e: `${a}Shin${s}.top`, in: 0.25 }, { e: `${a}${s}.low`, in: 0.25 }, { e: `${a}Knee${s}.low`, in: 0.25 }])), note: 'A hide is seldom long enough for a whole leg, so leather trousers are pieced. Here two slanting seams do it, one across the thigh and one below the knee, which also let the knee bend. Both are topstitched on both sides.' },
      { name: 'Topstitch the front pockets', machine: 'lock', seam: 'topstitch', stitch: sides.flatMap(s => [{ p: 'front' + s, uv: scoop, rows: 2 }, ...(s === 'R' ? [{ p: 'front' + s, uv: coin }] : [])]), note: 'The curved openings are faced and topstitched with two rows; the bags hang inside. A small pocket sits in the right one.' });
    const hi = ops.indexOf(hem); ops.splice(hi, 0, { name: 'Set the ankle zips', machine: 'lock', seam: 'topstitch', lay: true, bring: [...zs, ...zs.map(i => 'p' + i)], stitch: sides.flatMap(s => [{ p: 'frontShin' + s, uv: [[0.93, 0], [0.93, frac(zT, yH, c2(0.5))]] }, { p: 'backShin' + s, uv: [[0.07, 0], [0.07, frac(zT, yH, c2(0.5))]] }]), note: 'The bottom of each side seam is left open and a zip set into it, with a lining flap behind, so that the slim leg goes on over the foot and over a boot.' });
    for (const q of ops) if (/^(overlock[34]|safety5|felled)$/.test(q.machine || '') && /superimposed|felled/.test(q.seam)) { q.machine = 'lock'; q.seam = 'superimposed'; q.note = /Side seams/.test(q.name) ? q.note : 'A plain lockstitched seam with a longer stitch (3 to 3.5 mm). Its allowances are glued open and topstitched down; leather does not fray, so nothing is overlocked.'; }
    const btn = ops.find(q => /tack button/.test(q.name)); if (btn) { btn.name = 'Press on the snap'; btn.note = 'A press sets the snap through a punched hole.'; }
    return { pieces: out, trims, ops, legs: g.legs };
  }
