  // -------- a see-through beach dress, after the owner's reference photos

  // A bow tied of narrow tape at a point: two loops and two long ends that hang down. P: the knot, out: the way it faces.
  function tapeBow(id, name, P, w, loop, tail, spread = 1, zAt = () => 0) {
    const out = [], at = (x, yy, z) => [P[0] + x, P[1] + yy, P[2] + z];
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
      const lp = []; for (let i = 0; i <= 16; i++) { const a = TAU * i / 16; lp.push(at(sgn * loop * 0.55 * (1 - Math.cos(a)) * 0.9, -loop * 0.42 * (1 - Math.cos(a)) * 0.55 + loop * 0.34 * Math.sin(a) * sgn * 0 + loop * 0.3 * Math.sin(a), 0.5 + 0.35 * Math.sin(a / 2))); }
      out.push({ id: id + 'Loop' + s, name: `${name}, ${sn} loop`, ribbon: true, width: w, nv: 24, small: true, out: () => [0, 0, 1], path: lp });
      const tl = []; for (let i = 0; i <= 14; i++) { const t = i / 14; tl.push(at(sgn * spread * (0.5 + 1.6 * t) * Math.min(1, 6 * t), -tail * (sgn > 0 ? 1 : 0.9) * t, 0.6 + 0.3 * Math.sin(PI * t) + Math.max(0, zAt(P[1] - tail * t)))); }
      out.push({ id: id + 'End' + s, name: `${name}, ${sn} end`, ribbon: true, width: w, nv: 24, small: true, out: () => [0, 0, 1], path: tl });
    }
    return out;
  }

  // Long halter dress in a thin shimmering voile: the front is cut in two halves, joined below a small keyhole, and narrows to
  // cords that tie behind the neck; the back is low. From the bust it hangs free of the body and opens out to the hem.
  function sheerhalter(body, fit) {
    const y = body.y, H = PI / 2, K = body.M.chest / 92, yHem = Math.max(y.ankle + 3, y.waist - fit.length), hang0 = SF.makeShell(body, { ease: 1, loose: 1, hangTop: y.bust, flare: fit.flare * 0.0026, flareTop: y.waist + 6, soft: true, full: true }), close = SF.makeShell(body, { ease: 0.55, loose: 0, soft: true, full: true });
    const yT = y.armpit + 6, yS = y.armpit - fit.side, qN = y.bust + 9 - fit.neck, qK = qN - fit.key, yBk = y.waist + fit.back;
    // the edges are held close to the body, and below them the cloth swings out into folds
    const topOf = th => { const b = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))); return b > H ? lerp(yBk, yS, Math.pow((PI - b) / H, 1.7)) : lerp(y.bust + 5, yS, smooth(0.5, H, b)); };
    const shell = (th, q) => { const t = topOf(th), k = smooth(t, t - 16, q), A = k < 1 ? close(th, q) : null, G = hang0(th, q), d = Math.max(0, t - q), n = outOf(G), r = fit.waves * Math.pow(Math.min(1, d / 95), 1.15) * (0.5 + 0.5 * Math.sin(9 * th + 1.1 * Math.sin(3 * th + 0.4)) + 0.35 * Math.sin(17 * th + 2)) * 1.2, Q = [G[0] + n[0] * r, G[1], G[2] + n[2] * r]; return A ? lerp3(A, Q, k) : Q; };
    const tc = { ...torsoChart(shell), f0: hang0 }, wide = q => shell(H, q)[0], xT = 8.2 * K, wT = 1.5;
    const xI = q => q <= qK ? 0 : q <= qN ? 1.25 * Math.pow(Math.sin(PI * Math.pow(frac(q, qK, qN), 0.8)), 0.8) : xT * Math.pow(frac(q, qN, yT), 0.78), xO = q => q <= yS ? 1e9 : lerp(wide(yS), xT + wT, 1 - Math.pow(1 - frac(q, yS, yT), 1.7));
    const aI = q => { const x = xI(q); return x < 1e-6 ? 0 : SF.angOut(shell, q, x, false); }, aO = q => q <= yS ? H : SF.angOut(shell, q, xO(q), false), f = (a, b) => [frac(a, yHem, yT), frac(b, yHem, yT)], pieces = [], push = legPush(body);
    for (const [s, sn] of [['L', 'left'], ['R', 'right']]) pieces.push({ ...place(s, false, { chart: tc, nu: 46, nv: 150, inn: fnq(aI, yHem, yT), out: fnq(aO, yHem, yT), B: lin([0, yHem], [H, yHem]), T: lin([aI(yT), yT], [aO(yT), yT]), edges: { cf: ['in', ...f(yHem, qK)], key: ['in', ...f(qK, qN)], neck: ['in', ...f(qN, yT)], side: ['out', ...f(yHem, yS)], arm: ['out', ...f(yS, yT)], hem: ['B', 0, 1], top: ['T', 0, 1] } }), id: 'front' + s, name: `Front, ${sn}`, ...(push ? { push } : {}) });
    const topB = th => lerp(yBk, yS, Math.pow(Math.abs(th - PI) / H, 1.7));
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 92, nv: 110, ...(push ? { push } : {}), B: lin([H, yHem], [3 * H, yHem]), T: fnp(H, 3 * H, topB), L: lin([H, yHem], [H, yS]), R: lin([3 * H, yHem], [3 * H, yS]), segs: { sideL: ['L', 0, 1], sideR: ['R', 0, 1], hem: ['B', 0, 1], top: ['T', 0, 1] } });
    const cords = [], aT = SF.angOut(close, yT, xT + wT / 2, false);
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) {
      pieces.push({ id: 'cord' + s, name: `Neck cord, ${sn}`, ribbon: true, width: 0.7, nv: 60, small: true, path: haltPath(body, close, sgn, aT, yT) });
      const p = []; for (let i = 0; i <= 20; i++) { const t = i / 20, q = lerp(y.neck - 1.5, yBk + 6, t), x = sgn * (0.5 + 2.6 * t), P = close(sgn * (PI - SF.angOut(close, q, Math.abs(x), true)), q), n = outOf(P); p.push([P[0] + n[0] * 0.7, P[1], P[2] + n[2] * 0.7]); }
      pieces.push({ id: 'tail' + s, name: `Cord end at the back, ${sn}`, ribbon: true, width: 0.7, nv: 40, small: true, path: p }); cords.push('cord' + s, 'tail' + s);
    }
    const kn = shell(0, qN), bow = tapeBow('bow', 'Bow', [0, kn[1], kn[2]], 0.7, 4.2, 15); pieces.push(...bow);
    const sides = ['L', 'R'];
    const ops = [
      { name: 'Centre front seam, up to the keyhole', machine: 'lock', seam: 'superimposed', joins: [J('frontL.cf', 'frontR.cf')], bring: ['frontL', 'frontR'], note: 'A French seam: sewn once with the wrong sides together, trimmed, turned, and sewn again, so that no raw edge shows through the thin cloth.' },
      { name: 'Side seams', machine: 'lock', seam: 'superimposed', joins: [J('frontL.side', 'back.sideL', 0.3), J('frontR.side', 'back.sideR', 0.3)], bring: ['back'], note: 'French seams again, from the hem to the low armhole.' },
      { name: 'Bind the neckline and the keyhole', machine: 'lock', seam: 'hem', stitch: sides.flatMap(s => [{ e: `front${s}.key`, in: 0.35 }, { e: `front${s}.neck`, in: 0.4 }]), note: 'A narrow bias strip of the same cloth is wrapped round the edge. At the top of the keyhole its ends run on as the two tapes of the bow.' },
      { name: 'Turn the armholes and the back', machine: 'lock', seam: 'hem', stitch: [...sides.map(s => ({ e: `front${s}.arm`, in: 0.4 })), { e: 'back.top', in: 0.4 }], note: 'A very narrow rolled hem.' },
      { name: 'Attach the cords', machine: 'bartack', seam: 'bartack', bring: cords, caught: ['frontL.top', 'frontR.top'], tacks: [...sides.map(s => ['cord' + s, 0.5, 0.03]), ...sides.map(s => ['tail' + s, 0.5, 0.03])], note: 'Each corner is gathered into the end of a cord. The cords tie behind the neck, and their long ends hang down the back.' },
      { name: 'Tie the bow', machine: null, seam: 'button', bring: bow.map(p => p.id), note: 'The two tapes at the top of the keyhole are tied in a small bow.' },
      { name: 'Hem', machine: 'lock', seam: 'hem', stitch: ['frontL.hem', 'frontR.hem', 'back.hem'].map(e => ({ e, in: 1 })), note: 'A narrow double hem. In cloth this thin the turn shows as a darker line.' },
    ];
    return { pieces, trims: [], ops };
  }

