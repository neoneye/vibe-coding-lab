  // -------- a cropped shiny bomber and a printed satin shirt, after the owner's reference photos

  // The uniform's stand collar reaches well down under the neckline; on these two it starts at the base of the neck, so it stands and does not flare.
  function lowCollar(c, y) { const B0 = c.B(0), B1 = c.B(1), T0 = c.T(0), T1 = c.T(1), q = y.neck - 0.9; c.B = lin([B0[0], q], [B1[0], q]); c.L = lin([B0[0], q], T0); c.R = lin([B1[0], q], T1); c.nu = 60; c.nv = 6; }

  // Cropped bomber: the zip-front sheath block cut roomy and short, with a stand collar, full sleeves, and a band of shirred elastic
  // round the hem and each wrist, on to which the cloth is gathered.
  function bomber(body, fit) {
    const y = body.y, H = PI / 2, hB = 4.2, yHem = Math.max(y.hip, y.waist - 2 + fit.crop), big = Math.max(0, body.M.chest * 0.052 - 4.8);
    const g = qipao(body, { ease: fit.ease, length: y.waist - yHem, sleeve: fit.sleeve }, { uni: { front: 'zip', collarH: 2.6, closed: false } }), P = id => g.pieces.find(p => p.id === id);
    // the body blouses over the band: gathers rise from it and die out half way up
    const yR = Math.min(13, Math.max(5, y.armpit - 4.5 - 1.6 * big - yHem)), rise = q => Math.pow(smooth(yHem + yR, yHem + 0.5, q), 1.4), mid = th => smooth(0.04, 0.2, Math.abs(Math.atan2(Math.sin(th), Math.cos(th)))), gat = (th, q) => mid(th) * (0.34 * Math.sin(6 * th + 0.16 * q + 2 * Math.sin(2 * th)) * Math.sin(0.21 * q + 3 * th) + 0.2 * Math.sin(11 * th - 0.22 * q + Math.sin(0.3 * q))) * smooth(yHem, yHem + 8, q) * smooth(y.shoulder + 1, y.shoulder - 7, q) * (1 - smooth(0.75, 1.1, Math.abs(Math.atan2(Math.sin(th), Math.abs(Math.cos(th))))) * smooth(y.armpit - 12, y.armpit - 5, q)) + (0.35 + 0.65 * mid(th)) * rise(q) * (0.55 + 0.5 * Math.sin(th * 34 + 1.6 * Math.sin(5 * th)) + 0.25 * Math.sin(th * 61 + 2 * Math.sin(3 * th))) + 0.5 * smooth(yHem, yHem + 3, q) * smooth(yHem + yR, yHem + 0.3 * yR, q);
    for (const id of ['front', 'back']) { const p = P(id); p.chart = folded(p.chart, gat); p.nu = 96; p.nv = 66; }
    for (const s of ['L', 'R']) { const p = P('sleeve' + s), f = p.chart.f, t1 = p.B(0)[1], sgn = p.chart.orient; p.nu = 72; p.nv = 64; p.weld = { ...p.weld, depth: 0.42 };   /* a roomy sleeve: it opens out to the armhole over a good length, not in a sudden lip */
      // puffed above the cuff, with gathers running up from it and a few creases across the elbow
      p.chart = { ...p.chart, f0: f, f: (th, t) => { const Q = f(th, t), C = body.armPoint(sgn, th, t, 0), v = norm(sub(Q, C)), d = t1 - t, k = smooth(16, 0.5, d), r = 1.5 * Math.pow(Math.sin(PI * clamp(d / 15, 0, 1)), 0.8) * smooth(0, 2, d) + 0.34 * k * Math.sin(th * 17 + Math.sin(3 * th)) - 0.5 * smooth(2.5, 0, d) + (0.9 + 0.35 * big) * smooth(30, 8, t) * smooth(-4, 3, t) + 0.2 * smooth(8, 14, t) * Math.sin(t * 0.85 + 1.6 * Math.sin(th + t * 0.11)); return [Q[0] + v[0] * r, Q[1] + v[1] * r, Q[2] + v[2] * r]; } }; }
    lowCollar(P('collar'), y);
    // the bands: shirred, so their surface is a row of small puffs
    const puff = (th, q, lo, hi) => 0.13 * Math.sin(th * 92) * Math.sin(PI * clamp((q - lo) / (hi - lo), 0.02, 0.98)) + 0.16 * Math.abs(Math.sin(2 * PI * (q - lo) / (hi - lo)));
    const bs = SF.makeShell(body, { ease: Math.min(fit.ease, 1.1), loose: 0, full: true }), y0 = yHem - hB + 0.3, y1 = yHem + 0.5, bc = folded(torsoChart(bs), (th, q) => puff(th, q, y0, y1)), c0 = 0.012, c1 = TAU - 0.012;
    g.pieces.push({ id: 'band', name: 'Elastic hem band', chart: bc, grain: PI, nu: 280, nv: 10, layer: 1, rot: true, B: lin([c0, y0], [c1, y0]), T: lin([c0, y1], [c1, y1]), L: lin([c0, y0], [c0, y1]), R: lin([c1, y0], [c1, y1]) });
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) { const t1 = P('sleeve' + s).B(0)[1], t0 = t1 - 0.6, tE = Math.min(t1 + 3.2, body.armLen - 0.3), rc = t => body.armR(clamp(t, 0, body.armLen)) + 0.9, base = armChart(body, rc, sgn), ch = { ...base, f0: base.f, f: (th, t) => { const Q = base.f(th, t), C = body.armPoint(sgn, th, t, 0), v = norm(sub(Q, C)), r = 0.1 * Math.sin(th * 26) + 0.14 * Math.abs(Math.sin(2 * PI * (t - t0) / (tE - t0))); return [Q[0] + v[0] * r, Q[1] + v[1] * r, Q[2] + v[2] * r]; } };
      g.pieces.push({ id: 'cuff' + s, name: `Elastic cuff, ${sn}`, chart: ch, grain: 0, nu: 110, nv: 8, layer: 0.6, rot: true, B: lin([-PI, tE], [PI, tE]), T: lin([-PI, t0], [PI, t0]), L: lin([-PI, tE], [-PI, t0]), R: lin([PI, tE], [PI, t0]) }); }
    // the zip runs on down through the band
    const z = P('zip'); z.zipStyle = 'teal'; z.width = 1.7; for (const q of z.path) q[2] += 0.25; { const Q = bs(0, y0 + 0.3); g.pieces.push({ id: 'zipBand', name: 'Front zip, through the hem band', kind: 'zip', zipStyle: 'teal', ribbon: true, width: 1.7, nv: 8, path: [[0, Q[1], Q[2] + 0.9], [0, y1, Q[2] + 1.05], z.path[0]], out: () => [0, 0, 1] }); }
    for (const q of g.ops) { if (/^Hem the skirt/.test(q.name)) q.drop = true; if (/Set in the front zip/.test(q.name)) { q.bring = ['zip', 'zipBand']; q.note = 'The front is slashed down the centre and an open-ended zip is set into the slash and on down through the hem band. Here the front is one piece and the zip is laid on it.'; } if (/Overlock the raw edges/.test(q.name)) q.note = 'Coated cloth does not fray, but its cut edges curl; a three-thread overlock keeps them flat.'; }
    g.ops = g.ops.filter(q => !q.drop); const zi = g.ops.findIndex(q => /Set in the front zip/.test(q.name));
    g.ops.splice(zi, 0,
      { name: 'Close the cuffs and gather the sleeves into them', machine: 'overlock4', seam: 'elastic', bring: ['cuffL', 'cuffR'], joins: ['L', 'R'].flatMap(s => [J(`cuff${s}.l`, `cuff${s}.r`, 0.2), J(`cuff${s}.t`, `sleeve${s}.wrist`, 0.5)]), caught: ['cuffL.b', 'cuffR.b'], note: 'Each cuff is a folded strip over two rows of elastic. Pulled out flat it is as long as the sleeve end; let go, it draws the sleeve in and puckers up itself.' },
      { name: 'Gather the body into the hem band', machine: 'overlock4', seam: 'elastic', bring: ['band'], joins: [J('band.t', 'front.hem+back.hem', 0.5)], caught: ['band.b', 'band.l', 'band.r'], note: 'The same at the hem: a wide folded band with two rows of elastic, stretched as it is sewn on, so the jacket blouses over it.' });
    return g;
  }

  // Fitted satin shirt with a stand collar and a zip down the front; the body is printed to shape, the sleeves are sheer, and the
  // collar and the deep cuffs are in a dense flower print.
  function satinshirt(body, fit) {
    const y = body.y, g = qipao(body, { ease: fit.ease, length: y.waist - y.hip + fit.length, sleeve: fit.sleeve }, { uni: { front: 'zip', collarH: 2.8 } }), P = id => g.pieces.find(p => p.id === id), DENSE = { print: 'mintdense' };
    Object.assign(P('front'), { fab: { print: 'mintfront' }, place: true, nu: 34, nv: 60 }); Object.assign(P('back'), { fab: { print: 'mintback' }, place: true, nu: 34, nv: 60 });
    P('collar').fab = DENSE; lowCollar(P('collar'), y); P('zip').zipStyle = 'gold'; P('zip').width = 1.5;
    for (const [sgn, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) { const p = P('sleeve' + s), f = p.chart.f, t1 = p.B(0)[1]; p.fab = { cloth: 'tulle', print: 'mintspray' }; p.nu = 48; p.nv = 50;
      // a soft, slightly full sleeve, gathered a little into the cuff
      p.chart = { ...p.chart, f0: f, f: (th, t) => { const Q = f(th, t), C = body.armPoint(sgn, th, t, 0), v = norm(sub(Q, C)), d = t1 - t, r = fit.full * Math.pow(Math.sin(PI * clamp(d / 20, 0, 1)), 1.2) + 0.16 * smooth(9, 0.5, d) * Math.sin(th * 13 + Math.sin(2 * th)) - 0.2 * smooth(1.5, 0, d) + 0.12 * smooth(9, 14, t) * Math.sin(t * 0.7 + 1.4 * Math.sin(th)); return [Q[0] + v[0] * r, Q[1] + v[1] * r, Q[2] + v[2] * r]; } };
      const t0 = t1 - 0.4, tE = Math.min(t1 + 6.5, body.armLen - 0.2), r0 = body.armR(clamp(t1, 0, body.armLen)) + 0.75, cc = armChart(body, t => Math.max(r0 - 0.06 * (t - t1), body.armR(clamp(t, 0, body.armLen)) + 0.55), sgn);
      g.pieces.push({ id: 'cuff' + s, name: `Cuff, ${sn}`, chart: cc, grain: 0, nu: 40, nv: 8, layer: 0.6, fab: DENSE, B: lin([-PI, tE], [PI, tE]), T: lin([-PI, t0], [PI, t0]), L: lin([-PI, tE], [-PI, t0]), R: lin([PI, tE], [PI, t0]) }); }
    for (const q of g.ops) { if (/^Hem the skirt/.test(q.name)) { q.name = 'Hem the shirt'; q.stitch = q.stitch.filter(t => !/sleeve/.test(t.e)); } if (/Set in the sleeves/.test(q.name)) q.note = 'Sheer sleeves, set in with a narrow seam that is trimmed and overlocked, because it shows through.'; if (/Set in the front zip/.test(q.name)) q.note = 'The front is slashed down the centre from the neck to the hem and a brass zip is set into the slash with a zipper foot, between the two printed borders. Here the front is one piece and the zip is laid on it.'; }
    const zi = g.ops.findIndex(q => /Hem the shirt/.test(q.name));
    g.ops.splice(zi, 0, { name: 'Gather the sleeves into the cuffs', machine: 'lock', seam: 'elastic', bring: ['cuffL', 'cuffR'], joins: ['L', 'R'].flatMap(s => [J(`cuff${s}.l`, `cuff${s}.r`, 0.2), J(`cuff${s}.t`, `sleeve${s}.wrist`, 0.5)]), stitch: ['L', 'R'].flatMap(s => [{ e: `cuff${s}.t`, in: 0.2 }, { e: `cuff${s}.b`, in: 0.3 }]), note: 'A deep, stiffened cuff in the dense flower print. The sheer sleeve is gathered a little as it goes in.' });
    return g;
  }

