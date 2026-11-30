  // -------- shorts and a brief after the owner's reference photos: suede shorts with zip pockets, high-waisted
  // faux-leather shorts, and a high-waisted brief with mesh panels

  // Fly-free shorts that close with a concealed zip in the left side seam, on the block of the knit shorts.
  // o.panels: the front is cut in two on each side, and the pocket opens in that seam; o.zipPockets: a zipped pocket on each
  // half of the back; o.dart: darts in the back, this long; o.hem: depth of the hem, o.hemRows, o.hemThread; o.bandStitch: the
  // waistband is topstitched along both edges; o.folds: creases that fan out from the crotch.
  function sidezipshorts(body, fit, o = {}) {
    const y = body.y, H = PI / 2, yc = y.crotch, base = trousers(body, fit, { knit: true, ...o }), { trims, legs } = base, get = id => base.pieces.find(p => p.id === id);
    const bandP = get('band'), yTop = bandP.B(0)[1] + 0.4, bandTop = bandP.T(0)[1], yH = get('frontL').L(0)[1], pieces = [], LR = f => ['L', 'R'].flatMap(f), K = clamp(body.girth(y.hip) / 100, 0.85, 1.35), pulls = [];
    // creases: a few soft ridges from the crotch out across the thigh, as tight coated cloth always has there
    const crease = f => (p, q) => {
      const P = f(p, q); if (p <= 0.02 || p >= 0.46) return P;
      const x = p * 2 * 15 * K, A = 0.24 * smooth(1, 4, x) * smooth(14 * K, 7 * K, x); let r = 0; if (A < 0.01) return P;
      for (const [c, m, w] of [[-2.4, 0.02, 0.6], [0.2, 0.16, 0.7], [2.9, 0.3, 0.8], [5.8, 0.42, 0.9]]) { const d = (q - yc - c - m * x) / w; r += Math.exp(-d * d) - 0.6 * Math.exp(-(d + 1.7) * (d + 1.7)); }
      const g = 1 + A * r / Math.max(4, Math.hypot(P[0], P[2])); return [P[0] * g, P[1], P[2] * g];
    };
    const m1 = yTop - 1.4, m0 = Math.max(yH + 5, yTop - 12.5), pan = [];   // the two ends of the pocket's mouth
    for (const p of base.pieces) {
      const s = p.id.slice(-1);
      if (p.id === 'band') {   // a ring that opens at the left side
        const q0 = yTop - 0.4; pieces.push({ ...p, name: 'Waistband', grain: H + PI, nu: 56, nv: 4, B: lin([H + 0.004, q0], [H + TAU - 0.004, q0]), T: lin([H + 0.004, bandTop], [H + TAU - 0.004, bandTop]), L: lin([H + 0.004, q0], [H + 0.004, bandTop]), R: lin([H + TAU - 0.004, q0], [H + TAU - 0.004, bandTop]) }); continue;
      }
      if (/^front/.test(p.id) && o.panels) {
        // the seam runs straight down, a little in from the side as seen from in front (worked out once for each height)
        const f0 = p.chart.f0, e1 = yTop, e0 = yH, N = 48, tab = [...Array(N + 1)].map((_, i) => { const q = lerp(e0, e1, i / N), X = Math.abs(f0(0.5, q)[0]) - 1.9 * K; let lo = 0.2, hi = 0.5; for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (Math.abs(f0(m, q)[0]) < X) lo = m; else hi = m; } return (lo + hi) / 2; });
        for (let n = 0; n < 12; n++) for (let i = 1; i < N; i++) tab[i] = 0.25 * tab[i - 1] + 0.5 * tab[i] + 0.25 * tab[i + 1];
        const pS = q => { const f = clamp((q - e0) / (e1 - e0), 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return lerp(tab[i], tab[i + 1], f - i); }, at = (a, b) => u => p.B(lerp(a, b, u)), top = (a, b) => u => p.T(lerp(a, b, u)), u0 = pS(e0) / 0.5, u1 = pS(e1) / 0.5, ed = q => frac(q, e0, e1), seam = v => { const q = lerp(e0, e1, v); return [pS(q), q]; };
        const lift = f => (a, q) => { const P = f(a, q), k = 0.32 * smooth(pS(q) - 0.035, pS(q), a) * smooth(m0, m0 + 2.5, q) * smooth(m1, m1 - 2.5, q); const l = Math.hypot(P[0], P[2]) || 1; return [P[0] * (1 + k / l), P[1], P[2] * (1 + k / l)]; };   // the mouth of the pocket stands a little open
        const mouth = { pan: ['R', 0, ed(m0)], mouth: ['R', ed(m0), ed(m1)], panTop: ['R', ed(m1), 1] };
        pieces.push({ ...p, nu: 18, chart: { ...p.chart, f: lift(p.chart.f) }, B: at(0, u0), T: top(0, u1), R: seam, segs: { inseam: p.segs.inseam, rise: p.segs.rise, hem: ['B', 0, 1], waist: ['T', 0, 1], ...mouth } });
        pieces.push({ ...p, id: 'side' + s, name: `Side front, ${s === 'L' ? 'left' : 'right'}`, grain: 0.43, nu: 10, B: at(u0, 1), T: top(u1, 1), L: seam, R: p.R, segs: { side: ['R', 0, 1], hem: ['B', 0, 1], waist: ['T', 0, 1], pan: ['L', 0, ed(m0)], mouth: ['L', ed(m0), ed(m1)], panTop: ['L', ed(m1), 1] } });
        continue;
      }
      pieces.push(o.folds && /^(front|back)/.test(p.id) ? { ...p, chart: { ...p.chart, f: crease(p.chart.f) } } : p);
    }
    // places on the back, given as centimetres from the seat seam seen from behind
    const onBack = (s, x, q) => { const ch = get('back' + s).chart, sg = s === 'L' ? 1 : -1; let lo = 0.5, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sg * ch.f0(m, q)[0] > x) lo = m; else hi = m; } return (lo + hi) / 2; };
    const xD = 8.4 * K, zx0 = 3.4 * K, zx1 = 13.6 * K, slope = 0.16, zq = x => yTop - 6.6 - slope * (x - zx0), dartRows = [], welts = [], zips = [];
    for (const s of ['L', 'R']) {
      const ch = get('back' + s).chart, bk = get('back' + s), v = q => frac(q, yH, yTop), uOf = p => (p - 0.5) / 0.5, dEnd = o.zipPockets ? zq(xD) + 0.9 : yTop - o.dart;
      dartRows.push({ p: 'back' + s, uv: [0, 0.33, 0.66, 1].map(t => { const q = lerp(dEnd, yTop, t); return [uOf(onBack(s, xD, q)), v(q)]; }) });
      if (!o.zipPockets) continue;
      const nm = s === 'L' ? 'left' : 'right', hw = 0.85;
      // the strip of lining cloth the zip is sewn to, showing as a frame round it
      const fr = (x, d) => { const q = zq(x) + d; return [onBack(s, x, q), q]; };
      pieces.push({ id: 'welt' + s, name: `Zip pocket frame, ${nm}`, chart: ch, grain: 0.75, nu: 16, nv: 3, layer: 0.7, small: true, fab: o.zipPockets, B: t => fr(lerp(zx1, zx0, t), -hw), T: t => fr(lerp(zx1, zx0, t), hw), L: t => fr(zx1, lerp(-hw, hw, t)), R: t => fr(zx0, lerp(-hw, hw, t)) }); welts.push('welt' + s);
      const nrm = (p, q) => { const n = norm(cross(sub(ch.f(p + 0.01, q), ch.f(p - 0.01, q)), sub(ch.f(p, q + 0.6), ch.f(p, q - 0.6)))); return n[2] > 0 ? n.map(c => -c) : n; }, path = []; let nMid = [0, 0, -1];
      for (let i = 0; i <= 14; i++) { const x = lerp(zx0 + 0.5, zx1 - 0.5, i / 14), q = zq(x), p = onBack(s, x, q), P = ch.f(p, q), n = nrm(p, q); if (i === 7) nMid = n; path.push([0, 1, 2].map(c => P[c] + n[c] * 0.42)); }
      pieces.push({ id: 'pzip' + s, name: `Pocket zip, ${nm}`, kind: 'zip', zipStyle: 'gold', ribbon: true, width: 1.35, nv: 18, path, out: () => nMid }); zips.push('pzip' + s);
      const Q = path[1]; trims.push({ ...button('ppull' + s, 'back' + s, [Q[0] + nMid[0] * 0.1, Q[1], Q[2] + nMid[2] * 0.1], nMid, 0.42, 'pull'), colour: '#c9a552' }); pulls.push('ppull' + s);
    }
    // the concealed zip: all that shows is a fine line down the top of the left side seam, and the pull
    { const shB = SF.makeShell(body, { ease: fit.ease + 0.1, loose: 0 }), ch = get('backL').chart, zB = Math.max(yc + 3, bandTop - 16), path = []; for (let i = 0; i <= 16; i++) { const q = lerp(zB, bandTop - 0.4, i / 16), t = smooth(yTop - 0.8, yTop, q), A = ch.f(0.5, Math.min(q, yTop)), C = shB(H, q), P = [lerp(A[0] + 0.12, C[0] + 0.5, t), q, lerp(A[2], C[2], t)]; path.push(P); }
      pieces.push({ id: 'zip', name: 'Side zip', kind: 'zip', hidden: true, zipColour: o.zipColour, ribbon: true, width: 0.35, nv: 30, path, out: () => [1, 0, 0] }); const T = path[16]; trims.push({ ...button('pull', 'band', [T[0] + 0.05, T[1] - 0.5, T[2]], [1, 0, 0], 0.4, 'pull'), colour: o.pullColour }); }
    const front = s => o.panels ? [`front${s}.hem`, `side${s}.hem`] : [`front${s}.hem`], hems = LR(s => [...front(s), `back${s}.hem`]), sideOf = s => o.panels ? `side${s}.side` : `front${s}.side`, all = LR(s => [`front${s}`, ...(o.panels ? ['side' + s] : []), `back${s}`]);
    const ops = [
      { name: 'Sew the darts in the back', machine: 'lock', seam: 'superimposed', lay: true, bring: ['backL', 'backR'], stitch: dartRows, note: `One dart on each half of the back takes the width of the hips in to the waist. It is sewn from the edge to a point${o.zipPockets ? ', which here ends in the zip pocket' : ''}. Thick cloth is slit open along the dart and glued flat.` },
      ...(o.zipPockets ? [{ name: 'Set in the zip pockets', machine: 'lock', seam: 'topstitch', bring: [...welts, ...zips, ...pulls], caught: welts.flatMap(w => ['l', 'r', 't', 'b'].map(e => `${w}.${e}`)), stitch: welts.flatMap(w => ['l', 'r', 't', 'b'].map(e => ({ e: `${w}.${e}`, in: 0.14 }))), note: 'A slit is cut for each pocket and framed like a letterbox with a strip of lining, so that no raw edge shows. The zip, with its brass teeth left bare, is laid behind the frame and the two are stitched together all round.' }] : []),
      ...(o.panels ? [{ name: 'Join the front panels and leave the pockets open', machine: 'lock', seam: 'superimposed', bring: ['frontL', 'frontR', 'sideL', 'sideR'], joins: LR(s => [J(`front${s}.pan`, `side${s}.pan`, 0.2), J(`front${s}.panTop`, `side${s}.panTop`, 0.2)]), caught: LR(s => [`front${s}.mouth`, `side${s}.mouth`]), note: 'The seam between the front and the side front is left open for a hand’s width. The pocket bag hangs inside, and the edge of the front is faced and stitched back so that the mouth keeps its shape. The bag itself is not modelled.' },
        { name: 'Stitch the pocket mouths', machine: 'lock', seam: 'topstitch', stitch: LR(s => [{ e: `front${s}.mouth`, in: 0.15 }]), note: 'A single row close to the edge, through the facing.' }] : []),
      { name: 'Centre front and centre back seams', machine: 'lock', seam: 'superimposed', bring: o.panels ? [] : ['frontL', 'frontR'], joins: [J('frontL.rise', 'frontR.rise'), J('backL.seat', 'backR.seat')], note: o.seamNote || 'There is no fly: both are plain seams from the waist to the crotch.' },
      { name: 'Inside leg seam', machine: 'lock', seam: 'superimposed', joins: LR(s => [J(`front${s}.inseam`, `back${s}.inseam`, 0.25)]), note: 'One run from hem to hem through the crotch.' },
      { name: 'Side seams', machine: 'lock', seam: 'superimposed', joins: LR(s => [J(sideOf(s), `back${s}.side`, 0.2)]), note: 'The right one from the waist to the hem. On the left the top is left open for the zip; it is drawn here as one seam with the zip laid on it.' },
      { name: 'Attach the waistband', machine: 'lock', seam: 'elastic', bring: ['band'], stitch: [{ e: 'band.b', in: 0.35 }, ...(o.bandStitch ? [{ e: 'band.t', in: 0.25 }] : [])], note: o.bandStitch ? 'A straight double band with its ends at the left side, topstitched along both edges.' : 'A flat, shaped band with a facing inside and its ends at the left side. No stitching shows on it.' },
      { name: 'Set the concealed zip into the left side', machine: 'lock', seam: 'topstitch', bring: ['zip', 'pull'], caught: ['band.l', 'band.r'], tacks: [['zip', 0.5, 0.03]], note: 'The teeth of a concealed zip roll back behind the two folded edges as it is sewn with a special foot, right up through the waistband. Only a fine line and the pull show.' },
      { name: 'Hem the legs', machine: 'lock', ...(o.hemThread ? { thread: o.hemThread } : {}), seam: 'hem', stitch: hems.map(e => ({ e, in: o.hem, ...(o.hemRows ? { rows: o.hemRows } : {}) })), note: o.hemNote },
    ];
    return { pieces, trims, ops, legs };
  }

  // High-waisted brief: a black middle and black hips, with a panel of see-through mesh on each side of the front between.
  function meshbrief(body, fit) {
    const y = body.y, H = PI / 2, { shell, chart: tc } = swimChart(body), MESH = { cloth: 'tulle', print: 'solid' }, yK = y.crotch - SWIM_U, yW = y.waist + fit.rise, yLeg = Math.min(yW - 4, y.hip + fit.leg), pieces = [];
    const lcF = legCurve(body, shell, y.crotch, yLeg, 1.25, true), lcB = legCurve(body, shell, y.crotch, yLeg, 0.82, true), t0 = lcF(yK), wide = q => shell(H, q)[0];
    const sec = q => frac(q, y.crotch, yW), X1 = q => lerp(0.64, 0.5, sec(q)), X2 = q => lerp(0.955, 0.9, sec(q)), A = f => q => Math.max(0.2, angOut(shell, q, f(q) * wide(q), false)), A1 = A(X1), A2 = A(X2);
    const cross = Af => { let lo = yK + 1, hi = yLeg; for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (lcF(m) < Af(m)) lo = m; else hi = m; } return (lo + hi) / 2; }, q1 = cross(A1), q2 = Math.max(q1 + 0.8, cross(A2));
    const leg = (a, b) => s => { const q = lerp(a, b, s); return [lcF(q), q]; }, line = (Af, a) => s => { const q = lerp(a, yW, s); return [s <= 0 ? lcF(a) : lerp(lcF(a), Af(q), smooth(a, a + 1.5, q)), q]; };
    const L1 = stretches([[1, line(A1, q1)]]).f, L2 = stretches([[1, line(A2, q2)]]).f, mid = stretches([[q1 - yK, leg(yK, q1)], [yW - q1, L1]], 60), m1 = L1(1)[0], m2 = L2(1)[0];
    pieces.push({ id: 'front', name: 'Front', chart: tc, grain: 0, nu: 28, nv: 60, B: lin([-t0, yK], [t0, yK]), T: lin([-m1, yW], [m1, yW]), L: mir(mid.f), R: mid.f, segs: { legR: ['L', 0, mid.at[1]], prinR: ['L', mid.at[1], 1], legL: ['R', 0, mid.at[1]], prinL: ['R', mid.at[1], 1], crotch: ['B', 0, 1], waist: ['T', 0, 1] } });
    const pair = (id, name, d) => { for (const s of ['L', 'R']) pieces.push({ chart: tc, ...place(s, false, d), id: id + s, name: `${name}, ${s === 'L' ? 'left' : 'right'}` }); };
    pair('mesh', 'Mesh panel', { fab: MESH, nu: 14, nv: 34, inn: L1, out: L2, B: leg(q1, q2), T: lin([m1, yW], [m2, yW]), edges: { in: ['in', 0, 1], out: ['out', 0, 1], leg: ['B', 0, 1], waist: ['T', 0, 1] } });
    pair('hip', 'Hip panel', { nu: 8, nv: 34, inn: L2, out: lin([H, yLeg], [H, yW]), B: leg(q2, yLeg), T: lin([m2, yW], [H, yW]), edges: { in: ['in', 0, 1], side: ['out', 0, 1], leg: ['B', 0, 1], waist: ['T', 0, 1] } });
    const oB = stretches([[yLeg - yK, s => { const q = lerp(yK, yLeg, s); return [lcB(q), q]; }], [yW - yLeg, s => [H, lerp(yLeg, yW, s)]]], 60);
    pieces.push({ id: 'back', name: 'Back', chart: tc, grain: PI, nu: 40, nv: 60, B: lin([PI - t0, yK], [PI + t0, yK]), T: lin([H, yW], [3 * H, yW]), L: s => [PI - oB.f(s)[0], oB.f(s)[1]], R: s => [PI + oB.f(s)[0], oB.f(s)[1]], segs: { legL: ['L', 0, oB.at[1]], sideL: ['L', oB.at[1], 1], legR: ['R', 0, oB.at[1]], sideR: ['R', oB.at[1], 1], crotch: ['B', 0, 1], waist: ['T', 0, 1] } });
    const yG = Math.min(y.crotch + 2.2, q1 - 0.5), gs = fnq(q => lcF(q) * 0.94, yK, yG); pieces.push({ id: 'gusset', name: 'Gusset lining', chart: tc, grain: 0, nu: 6, nv: 8, layer: -0.4, B: lin([-t0 * 0.94, yK], [t0 * 0.94, yK]), T: lin([-lcF(yG) * 0.94, yG], [lcF(yG) * 0.94, yG]), L: mir(gs), R: gs });
    // a narrow elastic binding round the legs and the waist
    const bound = [], joins = [], bind = (id, name, f, inward, to) => { pieces.push({ ...bindAlong(tc, f, inward, { id, name, layer: 0.45 }, 0.65), nv: 60 }); bound.push(id); joins.push(J(id + '.edge', to, 0.8)); };
    for (const [sg, s, sn] of [[1, 'L', 'left'], [-1, 'R', 'right']]) { bind('bindF' + s, `Leg binding, front ${sn}`, u => { const q = lerp(yK, yLeg, u); return [sg * lcF(q), q]; }, sg, `front.leg${s}+mesh${s}.leg+hip${s}.leg`); bind('bindB' + s, `Leg binding, back ${sn}`, u => { const q = lerp(yK, yLeg, u); return [PI - sg * lcB(q), q]; }, -sg, 'back.leg' + s); }
    bind('bindWF', 'Waist binding, front', u => [lerp(-H, H, u), yW], -1, 'hipR.waist+meshR.waist+front.waist+meshL.waist+hipL.waist'); bind('bindWB', 'Waist binding, back', u => [lerp(H, 3 * H, u), yW], -1, 'back.waist');
    const LR = f => ['L', 'R'].flatMap(f), ops = [
      { name: 'Join the mesh panels to the front', machine: 'overlock4', seam: 'superimposed', bring: ['front', 'meshL', 'meshR'], joins: LR(s => [J(`mesh${s}.in`, `front.prin${s}`, 0.3)]), note: 'Fine stretch mesh is sewn with a narrow four-thread overlock and a ball-point needle, which parts the threads instead of cutting them.' },
      { name: 'Join the hip panels to the mesh', machine: 'overlock4', seam: 'superimposed', bring: ['hipL', 'hipR'], joins: LR(s => [J(`hip${s}.in`, `mesh${s}.out`, 0.3)]), note: 'The black cloth of the back carries on round the hip to the edge of the mesh.' },
      { name: 'Flatten the panel seams', machine: 'cover', seam: 'topstitch', stitch: LR(s => [{ e: `front.prin${s}`, in: 0.3 }, { e: `hip${s}.in`, in: 0.3 }]), note: 'The allowances are laid on to the black cloth, where they do not show through, and held by a coverstitch.' },
      { name: 'Baste the gusset lining to the front', machine: 'zigzag', seam: 'superimposed', lay: true, bring: ['gusset'], caught: ['gusset.l', 'gusset.r', 'gusset.b'], stitch: [{ e: 'gusset.t', in: 0.4 }], note: 'A small lining panel inside the crotch. Zigzag, because any straight lockstitch would snap when the cloth stretches.' },
      { name: 'Crotch seam', machine: 'overlock4', seam: 'superimposed', bring: ['back'], joins: [J('front.crotch', 'back.crotch')], note: 'The four-thread overlock is the standard seam for stretch cloth: its looped threads stretch with the fabric.' },
      { name: 'Side seams', machine: 'overlock4', seam: 'superimposed', joins: LR(s => [J(`hip${s}.side`, `back.side${s}`, 0.3)]), note: 'From the leg to the waist.' },
      { name: 'Bind the legs and the waist', machine: 'cover', seam: 'hem', bring: bound, joins, stitch: bound.map(b => ({ e: b + '.sewn', in: 0.12 })), note: 'A narrow, shiny folded elastic is wrapped over each raw edge and stitched through in one pass, stretched a little so that it draws the edge in.' },
    ];
    return { pieces, trims: [], ops };
  }
