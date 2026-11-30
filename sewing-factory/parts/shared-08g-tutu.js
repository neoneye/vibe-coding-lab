  // -------- tulle skirt with a frilled hem, after the owner's reference photos

  // A pull-on skirt: a wide elastic waistband, three gathered tiers of tulle that stand out from the body, and a hem thick with
  // frills, over a second, shorter layer that carries more frills and holds the whole thing out. Every tier and frill is a straight
  // strip, gathered on to the edge above it, so each ring of cloth is longer than the one before.
  function tutuskirt(body, fit) {
    const y = body.y, H = PI / 2, band = 7.5, yTop = y.waist + (fit.rise ?? 2), yY = yTop - band, L = fit.length, O = L * 0.8 * (fit.puff ?? 100) / 100;
    const shell = SF.makeShell(body, { ease: 0.5, loose: 1, hangTop: yY, full: true }), TULLE = { cloth: 'softtulle' }, UNDER = { cloth: 'tricot' };
    // the skirt's profile: s = 0 at the waistband, 1 at the hem; k shares out how far it stands out, lo lowers it
    const prof = (th, s, k = 1) => { const q = yY - L * Math.pow(s, 1.04), P = shell(th, q), n = outOf(P), r = k * O * Math.pow(s, 0.93); return [P[0] + n[0] * r, q, P[2] + n[2] * r]; };
    const frame = (th, s, k) => { const a = prof(th, Math.max(0, s - 0.02), k), b = prof(th, s + 0.02, k), P = prof(th, s, k), e = norm(sub(b, a)), o = outOf(P), c = [o[2], 0, -o[0]], n = norm(cross(c, e)); if (dot(n, [o[0], 0.6, o[2]]) < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } return { P, e, n, c }; };
    const add = (P, ...v) => { const Q = P.slice(); for (const [d, k] of v) for (let x = 0; x < 3; x++) Q[x] += d[x] * k; return Q; };
    const pieces = [];
    // one ring of cloth in n strips, the first starting at the left side and going round by the front: u runs across a strip from its lower edge to its upper one, v along it
    const names = { 2: ['front', 'back'], 4: ['front left', 'front right', 'back right', 'back left'] }, rings = {};
    const ring = (id, name, n, f, nv, nu, full, extra) => {
      rings[id] = [];
      for (let k = 0; k < n; k++) {
        const t0 = H - TAU * k / n, t1 = H - TAU * (k + 1) / n, pid = id + (k + 1); rings[id].push(pid);
        pieces.push({ id: pid, name: `${name}, ${names[n][k]}`, chart: { orient: 1, f0: (th, q) => [60 * Math.sin(th), q * 10, 60 * Math.cos(th)], f }, grain: (t0 + t1) / 2, nu, nv: Math.round(nv / n), full: { seg: 'top', ...full }, L: lin([t0, 0], [t1, 0]), R: lin([t0, 1], [t1, 1]), B: lin([t0, 0], [t0, 1]), T: lin([t1, 0], [t1, 1]), segs: { hem: ['L', 0, 1], top: ['R', 0, 1], endA: ['B', 0, 1], endB: ['T', 0, 1] }, ...extra });
      }
    };
    const ends = id => rings[id].map((p, k, a) => J(p + '.endB', a[(k + 1) % a.length] + '.endA', 0.2));
    // Irregular folds: the phase wanders round the ring, so some folds are broad and some narrow, and every one has its own depth.
    const wander = (th, ph) => 1.5 * Math.sin(5 * th + ph) + 0.9 * Math.sin(11 * th + 2.3 * ph) + 0.6 * Math.sin(17 * th + 3.1 * ph), depth = (th, ph) => 0.72 + 0.2 * Math.sin(9 * th + 1.7 * ph) + 0.16 * Math.sin(23 * th + 2.9 * ph);
    // a gathered tier between s0 and s1: it springs out just under its seam into about N folds and is drawn in again at the next one
    const tier = (id, name, s0, s1, N, amp, ph, k, full, extra, last) => ring(id, name, 2, (th, q) => {
      const t = 1 - q, s = lerp(s0, s1, t), F = frame(th, s, k), up = Math.pow(1 - Math.pow(1 - t, 2.4), 0.8), hold = last ? 1 : 1 - 0.85 * smooth(0.5, 1, t);
      const g = N * th + ph + wander(th, ph) + 0.6 * t * Math.sin(8 * th + ph), d = 0.5 + 0.5 * Math.sin(g), fine = Math.sin(2 * g + 1.3 * Math.sin(7 * th)) * Math.pow(1 - t, 3) * smooth(0, 0.06, t);
      const r = amp * depth(th, ph) * up * hold * (0.25 + 1.1 * Math.pow(d, 0.65)) + 0.2 * fine;
      return add(F.P, [F.n, r], [F.c, -13 / N * up * hold * Math.sin(2 * g)]);
    }, N * 11, 16, full, extra);
    // a frill: one edge lies along the skirt at s, the free one snakes to and fro; the whole leans up or down by b, more in some places than others, which bunches it into rosettes
    const W = 5.6, frill = (id, name, s, k, b, N, ph, inn, full) => ring(id, name, 4, (th, q) => {
      const u = 1 - q, M = 23, cl = Math.sin(M * th + 2 * ph + 1.2 * Math.sin(5 * th + ph)), F = frame(th, s + 0.02 * Math.sin(9 * th + ph), k), be = b + 0.42 * cl + 0.22 * Math.sin(7 * th + ph), cs = Math.cos(be), sn = Math.sin(be), g = N * th + ph + wander(th, ph), A = 1.35 * (1 + 0.3 * Math.sin(13 * th + 3 * ph));
      const w = W * (1 + 0.12 * Math.sin(17 * th + ph) + 0.1 * Math.sin(g + 1)), dir = [0, 1, 2].map(x => cs * F.e[x] + sn * F.n[x]), per = [0, 1, 2].map(x => -sn * F.e[x] + cs * F.n[x]), m = Math.pow(u, 0.8), curl = 0.7 * u * u * Math.sin(g * 0.5 + ph);
      return add(F.P, [F.n, -inn + 0.5 * cl], [dir, w * u], [per, A * m * Math.sin(g) + curl], [F.c, -38 / N * m * Math.sin(2 * g) + 0.5 * u * Math.cos(M * th)]);
    }, N * 11, 5, full, { free: ['hem'] });
    // the second layer, which nobody sees but which holds the skirt out
    tier('slip', 'Underskirt', 0, 0.92, 36, 0.8, 0.4, 0.86, { times: 2 }, { fab: UNDER, layer: -1 }, true);
    tier('one', 'First tier', 0, 0.35, 46, 1.7, 0.3, 1, { times: 1.6 }, { fab: TULLE });
    tier('two', 'Second tier', 0.35, 0.7, 68, 2.1, 1.3, 1, { times: 1.5 }, { fab: TULLE });
    tier('three', 'Third tier', 0.7, 1, 92, 1.8, 2.6, 1, { times: 1.3 }, { fab: TULLE }, true);
    const rows = [['frillA', 'Frill 1', 0.83, 1, 1.15, 132, 0.3, -1.3, 'three'], ['frillB', 'Frill 2', 0.89, 1, 0.8, 144, 1.7, -1.1, 'three'], ['frillC', 'Frill 3', 0.94, 1, 0.4, 150, 2.9, -0.8, 'three'], ['frillD', 'Frill 4', 0.98, 1, 0, 150, 4.6, -0.4, 'three'], ['frillE', 'Frill 5, under the hem', 0.96, 0.95, -0.5, 138, 4.1, 0.2, 'slip'], ['frillF', 'Frill 6, under the hem', 0.95, 0.87, -0.95, 126, 5.2, 0.6, 'slip']], OUT = 4;
    for (const [id, name, s, k, b, N, ph, inn, to] of rows) frill(id, name, s, k, b, N, ph, inn, { times: /slip/.test(to) ? 1.9 : 1.6, w: W });
    const bs = SF.makeShell(body, { ease: 0.5, loose: 0, full: true });
    for (const [h, t0, t1, w] of [['1', -H, H, 'front'], ['2', H, 3 * H, 'back']]) pieces.unshift({ id: 'band' + h, name: `Elastic waistband, ${w}`, chart: torsoChart(bs), grain: (t0 + t1) / 2, nu: 40, nv: 8, layer: 1, fab: { cloth: 'jersey' }, B: lin([t0, yY - 0.3], [t1, yY - 0.3]), T: lin([t0, yTop], [t1, yTop]), L: lin([t0, yY - 0.3], [t0, yTop]), R: lin([t1, yY - 0.3], [t1, yTop]), segs: { [h === '1' ? 'sideR' : 'sideL']: ['L', 0, 1], [h === '1' ? 'sideL' : 'sideR']: ['R', 0, 1] }, fold: ['t'] });
    const H2 = ['1', '2'], fr = rows.map(r => r[0]), tiers = ['one', 'two', 'three', 'slip'], gath = (id, to) => H2.map((h, k) => J(`${id}${2 * k + 1}.top+${id}${2 * k + 2}.top`, `${to}${h}.hem`, 0.5)), all = ids => ids.flatMap(i => rings[i]);
    const ops = [
      { name: 'Join the strips into rings', machine: 'overlock4', seam: 'superimposed', bring: all(tiers), joins: tiers.flatMap(ends), note: 'Each tier is a plain straight strip. Its two halves are joined end to end first, so that all the gathering is done in the round.' },
      { name: 'Gather the third tier on to the second', machine: 'overlock4', seam: 'elastic', joins: H2.map(h => J(`two${h}.hem`, `three${h}.top`, 0.5)), note: 'A gathering foot pushes the longer strip into small folds as it is sewn to the shorter edge. The ridge of the seam shows through the tulle as a thin line.' },
      { name: 'Gather the second tier on to the first', machine: 'overlock4', seam: 'elastic', joins: H2.map(h => J(`one${h}.hem`, `two${h}.top`, 0.5)), note: 'The same again. Every seam is about one and a half times as long as the one above it, and that is what makes the skirt stand out like a lampshade.' },
      { name: 'Gather on the frills of the outer layer', machine: 'overlock4', seam: 'elastic', bring: all(fr.slice(0, OUT)), joins: fr.slice(0, OUT).flatMap(f => gath(f, 'three')), note: 'The frills are narrow strips, much longer than the edge they go on. Four rows lie close together, so they push each other upright and bunch into rosettes. Their free edges are left as cut: tulle does not fray.' },
      { name: 'Gather on the frills of the underskirt', machine: 'overlock4', seam: 'elastic', bring: all(fr.slice(OUT)), joins: fr.slice(OUT).flatMap(f => gath(f, 'slip')), note: 'Two more rows under the hem hold the outer layer up and out.' },
      { name: 'Close the ends of the frills', machine: 'overlock4', seam: 'superimposed', stitch: [], joins: fr.flatMap(ends), note: 'Short seams that nobody will find among the folds.' },
      { name: 'Join the waistband into a ring', machine: 'overlock4', seam: 'superimposed', bring: ['band1', 'band2'], stitch: [], joins: [J('band1.sideL', 'band2.sideL', 0.1), J('band1.sideR', 'band2.sideR', 0.1)], note: 'The waistband is a wide folded strip of knit with elastic inside.' },
      { name: 'Sew the skirt and the underskirt to the waistband', machine: 'overlock4', seam: 'elastic', joins: H2.flatMap(h => [J(`band${h}.b`, `one${h}.top`, 0.5), J(`band${h}.b`, `slip${h}.top`, 0.5)]), note: 'Both layers are gathered on to the lower edge of the band in one seam, while it is stretched.' },
    ];
    return { pieces, trims: [], ops };
  }

