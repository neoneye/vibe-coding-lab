  // -------- a check dress in tiers with puff sleeves, after the owner's reference photos

  // Midi dress: a bodice in two halves with a small slit and a bow at the neckline, gathered on to a wide shirred waist; short puff
  // sleeves whose elasticated upper edge is the side of the square neckline; and a skirt of five tiers, each gathered on to the one
  // above it under a strip of ladder lace.
  function tierdress(body, fit) {
    const y = body.y, H = PI / 2, K = body.M.chest / 92, V = SF.vec, close = SF.makeShell(body, { ease: 0.6, loose: 0, soft: true }), pieces = [], TRIM = { cloth: 'poplin', print: 'ladderlace', colour: '#6a6472' };
    const yW = y.waist + 0.5, yB = yW + fit.shirr, L = fit.length, hang = SF.makeShell(body, { ease: 0.5, loose: 1, hangTop: yW, full: true }), k = fit.flare / 100;
    // ---- the skirt. s: 0 at the waist, 1 at the hem
    const broad = (th, s) => 3.6 * Math.pow(s, 1.2) * (0.5 + 0.5 * Math.sin(8 * th + 0.9 * Math.sin(3 * th) + 0.5)) + 1.1 * s * (0.5 + 0.5 * Math.sin(15 * th + 1.3 * Math.sin(4 * th))), skirtAt = (th, s, r) => { const q = yW - L * s, P = hang(th, q), n = outOf(P), d = 0.3 + k * L * s + broad(th, s) + r; return [P[0] + n[0] * d, q, P[2] + n[2] * d]; };
    const rings = {}, ring = (id, name, f, nv, nu, full, extra = {}) => { rings[id] = []; for (const [h, t0, t1, w] of [[1, H, -H, 'front'], [2, -H, -3 * H, 'back']]) { rings[id].push(id + h); pieces.push({ id: id + h, name: `${name}, ${w}`, chart: { orient: 1, face: extra.face ?? 1, f0: (th, q) => [50 * Math.sin(th), q * 10, 50 * Math.cos(th)], f }, grain: (t0 + t1) / 2, nu, nv, ...(full ? { full: { seg: 'top', ...full } } : {}), L: lin([t0, 0], [t1, 0]), R: lin([t0, 1], [t1, 1]), B: lin([t0, 0], [t0, 1]), T: lin([t1, 0], [t1, 1]), segs: { hem: ['L', 0, 1], top: ['R', 0, 1], endA: ['B', 0, 1], endB: ['T', 0, 1] }, ...extra }); } };
    const ends = id => [J(`${id}1.endB`, `${id}2.endA`, 0.2), J(`${id}2.endB`, `${id}1.endA`, 0.2)], S = [0, 0.3, 0.5, 0.68, 0.85, 1], names = ['First', 'Second', 'Third', 'Fourth', 'Fifth'], push = legPush(body);
    const tierF = i => (th, q) => { const t = 1 - q, N = 44 + 14 * i, ph = 1.3 * i, g = N * th + ph + 1.4 * Math.sin(5 * th + ph) + 0.8 * Math.sin(11 * th), up = Math.pow(smooth(0, 0.16, t), 0.8), amp = (0.55 + 0.08 * i) * up * lerp(1, 0.55, t), P = skirtAt(th, lerp(S[i], S[i + 1], t), 0.35 * up + amp * Math.pow(0.5 + 0.5 * Math.sin(g), 0.8) + 0.12 * Math.sin(2 * g) * (1 - t)); return push ? push(P) : P; };
    for (let i = 0; i < 5; i++) ring('tier' + (i + 1), `${names[i]} tier`, tierF(i), 170 + 16 * i, 14, { times: i ? 1.2 : 1.5, w: L * (S[i + 1] - S[i]) });
    const laces = []; for (let i = 1; i < 5; i++) for (const [h, t0, t1, w] of [[1, H, -H, 'front'], [2, -H, -3 * H, 'back']]) { const path = []; for (let n = 0; n <= 90; n++) { const th = lerp(t0, t1, n / 90), P = skirtAt(th, S[i] - 0.011, 1.05); path.push(P); } laces.push(`lace${i}${h}`); pieces.push({ id: `lace${i}${h}`, name: `Ladder lace ${i}, ${w}`, ribbon: true, width: 1.3, nv: 120, small: true, fab: TRIM, path, ...(push ? { push } : {}) }); }
    // ---- the shirred waist: rows of small puffs between the rows of elastic
    const nR = Math.max(3, Math.round(fit.shirr / 1.15)), rowAt = q => (q - yW) / (yB - yW) * nR, wc = { orient: 1, yq: true, f0: close, f: (th, q) => { const P = close(th, q), n = outOf(P), f = rowAt(q), v = f - Math.floor(f), r = Math.floor(f), d = 0.15 + 0.3 * Math.sin(PI * clamp(v, 0, 1)) * (0.55 + 0.45 * Math.sin(70 * th + 2.1 * r + 1.2 * Math.sin(9 * th + r))); return [P[0] + n[0] * d, q, P[2] + n[2] * d]; } };
    for (const [id, name, a, b, l, r] of [['waistF', 'Shirred waist, front', -H, H, 'sideR', 'sideL'], ['waistB', 'Shirred waist, back', H, 3 * H, 'sideL', 'sideR']]) pieces.push({ id, name, chart: wc, grain: (a + b) / 2, nu: 170, nv: nR * 5, layer: 0.6, B: lin([a, yW], [b, yW]), T: lin([a, yB], [b, yB]), L: lin([a, yW], [a, yB]), R: lin([b, yW], [b, yB]), segs: { low: ['B', 0, 1], top: ['T', 0, 1], [l]: ['L', 0, 1], [r]: ['R', 0, 1] } });
    const heading = (id, name, q0, dir) => ring(id, name, (th, q) => { const t = 1 - q, P = close(th, q0 + dir * 1.0 * t), n = outOf(P), d = 0.55 + (0.5 + 0.45 * Math.sin(66 * th + 1.5 * Math.sin(7 * th))) * t; return [P[0] + n[0] * d, P[1], P[2] + n[2] * d]; }, 200, 4, { times: 1.6, w: 1 }, { small: true, free: ['hem'], face: dir > 0 ? -1 : 1 });
    heading('frillU', 'Heading above the waist', yB - 0.15, 1); heading('frillD', 'Heading below the waist', yW + 0.15, -1);
    // ---- the bodice
    const yS = y.armpit - 2.2, yC = y.armpit + 4.6, qN = y.armpit + 3 - fit.neck, qK = qN - 4.5, xF = 10.2 * K, xK = 9.4 * K, F0 = SF.shoulderField(body), bodyPush = clearBody(body, F0, 13 * K, yS);
    const bsh = (th, q) => { const P = close(th, q), n = outOf(P), w = smooth(yB + 8, yB, q), d = 0.1 + w * (0.35 + 0.3 * Math.sin(38 * th + 1.5 * Math.sin(6 * th))); return [P[0] + n[0] * d, q, P[2] + n[2] * d]; }, bc = { orient: 1, yq: true, f0: close, f: bsh };
    const wide = close(H, yS)[0], xO = (x, top) => q => lerp(wide, x, 1 - Math.pow(1 - frac(q, yS, top), 2)), aO = back => { const top = back ? yC - 0.4 : yC, f = xO(back ? xK : xF, top); return q => q <= yS ? H : SF.angOut(close, q, f(q), back); }, oF = aO(false), oB = aO(true), xI = q => q <= qK ? 0 : 0.95 * Math.sin(PI * Math.min(1, 0.92 * frac(q, qK, qN))), aI = q => q <= qK ? 0 : SF.angOut(close, q, xI(q), false), xTop = xI(qN), fi = (a, b) => [frac(a, yB, qN), frac(b, yB, qN)], fo = (a, b) => [frac(a, yB, yC), frac(b, yB, yC)];
    const neckF = u => { const x = lerp(xTop, xF, u), q = lerp(qN, yC, 0.35 * u + 0.65 * u * u); return [SF.angOut(close, q, x, false), q]; };
    for (const [s, sn] of [['L', 'left'], ['R', 'right']]) pieces.push({ ...place(s, false, { chart: bc, nu: 44, nv: 90, inn: fnq(aI, yB, qN), out: fnq(oF, yB, yC), B: lin([0, yB], [H, yB]), T: neckF, edges: { cf: ['in', ...fi(yB, qK)], slit: ['in', ...fi(qK, qN)], side: ['out', ...fo(yB, yS)], arm: ['out', ...fo(yS, yC)], waist: ['B', 0, 1], neck: ['T', 0, 1] } }), id: 'bod' + s, name: `Bodice front, ${sn}`, push: bodyPush });
    const yK = yC - 0.4, aK = oB(yK), sB = fnq(q => PI - oB(q), yB, yK), fb = (a, b) => [frac(a, yB, yK), frac(b, yB, yK)];
    pieces.push({ id: 'bodB', name: 'Bodice back', chart: bc, grain: PI, nu: 84, nv: 90, push: bodyPush, B: lin([H, yB], [3 * H, yB]), T: fnp(PI - aK, PI + aK, th => yK - 1.4 * (1 - Math.pow((th - PI) / aK, 2))), L: sB, R: mir(sB, PI), segs: { sideL: ['L', ...fb(yB, yS)], armL: ['L', ...fb(yS, yK)], sideR: ['R', ...fb(yB, yS)], armR: ['R', ...fb(yS, yK)], waist: ['B', 0, 1], neck: ['T', 0, 1] } });
    // ---- the puff sleeves
    for (const sgn of [1, -1]) pieces.push(puffSleeve(body, fit, { close, sgn, yS, yC, yK, oF, oB, xF, xK, xN: (xF + xK) / 2 + 1.6 * K, way: clearBody }));
    const kn = close(0, qN), bow = tapeBow('bow', 'Bow', [0, kn[1] - 0.3, kn[2] + 0.2], 0.8, 3.4, 11, 1.5, q => close(0.12, q)[2] - close(0, qN)[2]); pieces.push(...bow);
    const sd = ['L', 'R'], tiers = [1, 2, 3, 4, 5].map(i => 'tier' + i), H2 = [1, 2], cuffs = ['puffL', 'puffR'];
    const ops = [
      { name: 'Centre front seam, up to the slit', machine: 'lock', seam: 'superimposed', joins: [J('bodL.cf', 'bodR.cf')], bring: ['bodL', 'bodR'], note: 'The two halves are joined up the middle to a few centimetres below the neckline.' },
      { name: 'Face the slit and the neckline', machine: 'lock', seam: 'hem', stitch: [...sd.flatMap(s => [{ e: `bod${s}.slit`, in: 0.3 }, { e: `bod${s}.neck`, in: 0.8 }]), { e: 'bodB.neck', in: 0.8 }], note: 'The edge is turned over a narrow casing. Two tapes of the same cloth come out of it at the slit.' },
      { name: 'Side seams of the bodice and the waist', machine: 'safety5', seam: 'superimposed', joins: [...sd.map(s => J(`bod${s}.side`, `bodB.side${s}`, 0.3)), J('waistF.sideL', 'waistB.sideL', 0.2), J('waistF.sideR', 'waistB.sideR', 0.2)], bring: ['bodB', 'waistF', 'waistB'], note: 'A five-thread safety stitch seams and neatens in one pass.' },
      { name: 'Close the sleeves', machine: 'safety5', seam: 'superimposed', joins: cuffs.map(c => J(c + '.underA', c + '.underB')), bring: cuffs, note: 'A short underarm seam makes each sleeve a ring.' },
      { name: 'Gather the sleeves into the armholes', machine: 'overlock4', seam: 'elastic', joins: sd.map(s => J(`puff${s}.capB`, `bodB.arm${s}`, 1)).concat(sd.map(s => J(`puff${s}.capF`, `bod${s}.arm`, 1))), note: 'The sleeve is cut much wider than the armhole and gathered into it between the front corner of the neckline, under the arm, and the back corner.' },
      { name: 'Elastic into the tops and the ends of the sleeves', machine: 'zigzag', seam: 'elastic', stitch: sd.flatMap(s => [{ e: `puff${s}.over`, in: 0.5, zig: true }, { e: `puff${s}.wrist`, in: 1.1 }]), note: 'Across the top of the shoulder the sleeve is its own neckline: a narrow casing with elastic. At the arm the elastic is sewn a centimetre above the edge, which leaves a small frill.' },
      { name: 'Shirr the waist', machine: 'lock', seam: 'elastic', stitch: Array.from({ length: nR + 1 }, (_, i) => clamp(i / nR, 0.01, 0.99)).flatMap(v => ['waistF', 'waistB'].map(p => ({ p, uv: [[0.01, v], [0.99, v]] }))), note: 'Rows of lockstitch with elastic thread wound on the bobbin, about a centimetre apart. Each row draws the cloth up, and together they make a band that fits without a zip.' },
      { name: 'Gather the bodice on to the waist', machine: 'overlock4', seam: 'elastic', joins: [J('waistF.top', 'bodL.waist+bodR.waist', 1), J('waistB.top', 'bodB.waist', 1)], note: 'The lower edge of the bodice is gathered under the bust.' },
      { name: 'Join the strips of the tiers into rings', machine: 'safety5', seam: 'superimposed', joins: tiers.flatMap(ends), bring: tiers.flatMap(t => rings[t]), note: 'Each tier is a straight strip across the cloth. Its halves are joined end to end first, so that all the gathering is done in the round.' },
      ...[1, 2, 3, 4].map(i => ({ name: `Gather the ${names[i].toLowerCase()} tier on to the ${names[i - 1].toLowerCase()}`, machine: 'overlock4', seam: 'elastic', joins: H2.map(h => J(`tier${i}${h}.hem`, `tier${i + 1}${h}.top`, 0.6)), note: i === 1 ? 'A gathering foot pushes the longer strip into small folds as it is sewn to the shorter edge. Above the seam three pin tucks are sewn across each tier.' : 'The same again: every tier is about a fifth longer than the one above it.' })),
      { name: 'Sew the ladder lace over the seams', machine: 'lock', seam: 'topstitch', lay: true, bring: laces, stitch: laces.flatMap(l => [{ e: l + '.l', in: 0.15 }, { e: l + '.r', in: 0.15 }]), note: 'A narrow strip of ladder lace covers each seam and is sewn down along both edges.' },
      { name: 'Gather the skirt on to the waist', machine: 'overlock4', seam: 'elastic', joins: [J('waistF.low', 'tier11.top', 1), J('waistB.low', 'tier12.top', 1)], note: 'The first tier is gathered on to the lower edge of the shirred band, which is held stretched.' },
      { name: 'Gather on the headings', machine: 'lock', seam: 'elastic', bring: [...rings.frillU, ...rings.frillD], joins: [...ends('frillU'), ...ends('frillD'), J('waistF.top', 'frillU1.top', 1), J('waistB.top', 'frillU2.top', 1), J('waistF.low', 'frillD1.top', 1), J('waistB.low', 'frillD2.top', 1)], stitch: [...rings.frillU, ...rings.frillD].map(i => ({ e: i + '.top', in: 0.1 })), note: 'A tiny frill stands above and below the shirring. Its free edge has a rolled hem.' },
      { name: 'Tie the bow', machine: null, seam: 'button', bring: bow.map(p => p.id), note: 'The two tapes at the neckline are tied.' },
      { name: 'Hem', machine: 'lock', seam: 'hem', stitch: rings.tier5.map(i => ({ e: i + '.hem', in: 1 })), note: 'A narrow double hem round the last tier.' },
    ];
    return { pieces, trims: [], ops };
  }

  // A short puff sleeve. Its upper edge runs up the back armhole from the underarm to a corner, free over the shoulder to the front
  // corner, and down the front armhole; its lower edge is drawn in round the arm. Between the two it stands out. Across it runs the
  // angle round the arm (0 on top), along it t from the upper edge (0) to the frill's edge (1).
  function puffSleeve(body, fit, { close, sgn, yS, yC, yK, oF, oB, xF, xK, xN, way }) {
    const H = PI / 2, s = sgn > 0 ? 'L' : 'R', V = SF.vec, A0 = 0.95, n0 = 60;
    const line = pts => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + dist(pts[i], pts[i - 1])); return u => { const d = clamp(u, 0, 1) * L[L.length - 1]; let i = 0; while (i < pts.length - 2 && L[i + 1] < d) i++; return V.lerp3(pts[i], pts[i + 1], clamp((d - L[i]) / (L[i + 1] - L[i] || 1), 0, 1)); }; };
    const armF = [], armB = [], over = []; for (let i = 0; i <= n0; i++) { const q = lerp(yS, yC, i / n0), r = lerp(yS, yK, i / n0); armF.push(close(sgn * oF(q), q)); armB.push(close(sgn * (PI - oB(r)), r)); }
    // over the shoulder: up the front at a distance from the middle that grows a little to the crest, and down the back
    let lo = yC, hi = body.y.neck + 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (close(H, m)[0] > xN) lo = m; else hi = m; } const qc = lo, up = (x0, q0, back) => { const pts = []; for (let i = 0; i <= 30; i++) { const u = 1 - Math.pow(1 - i / 30, 2), q = lerp(q0, qc, u), x = lerp(x0, xN, Math.pow(i / 30, 0.8)), a = SF.angOut(close, q, x, back), P = close(sgn * (back ? PI - a : a), q); pts.push([P[0], P[1] + 0.35 * u, P[2]]); } return pts; };
    over.push(...up(xK, yK, true), ...up(xF, yC, false).reverse());
    const lF = line(armF), lB = line(armB), lO = line(over), hole = a => Math.abs(a) <= A0 ? lO((a + A0) / (2 * A0)) : a > 0 ? lF((PI - a) / (PI - A0)) : lB((PI + a) / (PI - A0));
    const J0 = body.rest.arms[sgn], tU = V.dot(V.sub(close(sgn * H, yS), J0.S), J0.d), tEnd = tU + fit.sleeve, N = 26;
    const surf = B => {
      const F = SF.shoulderField(B), A = B.arms[sgn], lift = SF.shoulderPush(B, () => false), clear = way(B, F, 13 * body.M.chest / 92, yS), Hs = new Map(), holeAt = a => { let P = Hs.get(a); if (!P) Hs.set(a, P = lift(clear(hole(a)))); return P; };
      let C1 = [0, 0, 0]; for (let i = 0; i < 48; i++) { const Q = holeAt(lerp(-PI, PI, (i + 0.5) / 48)); C1 = C1.map((x, c) => x + Q[c] / 48); }
      const at = t => [0, 1, 2].map(i => A.S[i] + A.d[i] * t), dirAt = a => [0, 1, 2].map(i => A.u[i] * Math.cos(a) + A.w[i] * Math.sin(a)), memo = new Map();
      return (a, t) => {
        const key = a + '|' + t; if (memo.has(key)) return memo.get(key);
        const g = Math.sin(N * a + 1.2 * Math.sin(3 * a)), tE = tEnd - 3.2 * (1 + Math.cos(a)) / 2, w = dirAt(a); let P;
        if (t > 0.9) { const f = (t - 0.9) / 0.1, M = at(tE + 1.3 * f), r = F.rArm(sgn, tE) + 0.55 + 0.75 * f * (0.6 + 0.6 * g); P = M.map((x, i) => x + w[i] * r); }   // the frill below the elastic
        else { const v = t / 0.9, P1 = holeAt(a), C0 = at(tE), P0 = C0.map((x, i) => x + w[i] * (F.rArm(sgn, tE) + 0.55)), C = V.lerp3(C1, C0, v), D1 = V.sub(P1, C1), D0 = V.sub(P0, C0), l1 = V.len(D1), l0 = V.len(D0), d = V.norm(V.lerp3(D1.map(x => x / l1), D0.map(x => x / l0), v));
          const b = Math.pow(Math.sin(PI * Math.pow(v, 0.85)), 0.65), k = fit.puff * (0.3 + 0.7 * (1 + Math.cos(a)) / 2), top = smooth(1.2, 0.3, Math.abs(a)); P = C.map((x, i) => x + d[i] * (lerp(l1, l0, v) + b * (k + 0.45 * g)) + (i === 1 ? top * 0.35 * k * b * (1 - v) : 0));
          const deep = F.hang[sgn] * smooth(0.6, 0.95, -Math.cos(a)), Q = deep < 1 ? clearOf(F, sgn, P, 0.5, true) : P; P = deep > 0 ? V.lerp3(Q, P, deep) : Q; if (v <= 0) P = P1; }
        memo.set(key, P); return P;
      };
    };
    const rest = { ...body, arms: body.rest.arms }, R = (body.armR(tU) + 0.8) * 1.55, h = 15, f = surf(body), f0 = surf(rest);
    // the pattern: wide, with a rounded head; its top is cut straight where it goes over the shoulder
    const len = tU * 0.9 + fit.sleeve + fit.puff * 1.6, flat = (a, t) => [R * a, -(t * (len - 6 * (1 - (1 + Math.cos(a)) / 2)) + 6 * (1 - (1 + Math.cos(a)) / 2)), 0];
    const ua = (PI - A0) / TAU;
    return { id: 'puff' + s, name: `Puff sleeve, ${sgn > 0 ? 'left' : 'right'}`, chart: { orient: sgn, face: -sgn, flipY: true, yq: true, f, f0, flat }, flatPart: (a, t) => { const P = flat(a, t); return [-sgn * P[0], P[1]]; }, grain: 0, nu: 130, nv: 40, trueInset: true, push: P => P, B: lin([-PI, 1], [PI, 1]), T: lin([-PI, 0], [PI, 0]), L: lin([-PI, 1], [-PI, 0]), R: lin([PI, 1], [PI, 0]), segs: { capB: ['T', 0, ua], over: ['T', ua, 1 - ua], capF: ['T', 1 - ua, 1], underA: ['L', 0, 1], underB: ['R', 0, 1], wrist: ['B', 0, 1] } };
  }

