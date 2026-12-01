// ============================================================ tests
(() => {
  const forms = () => Object.entries(SF.FORMS).map(([k, f]) => [k, f]);
  const extremes = () => {
    const out = [];
    for (const [k, f] of forms()) {
      out.push([k + ' default', f]);
      const lo = { ...f }, hi = { ...f };
      for (const m of [...SF.MEASURES, ...SF.BUST, ...SF.LEGS]) { lo[m.key] = m.min; hi[m.key] = m.max; }
      out.push([k + ' smallest', lo], [k + ' largest', hi]);
    }
    return out;
  };
  SewTests.add('body: tape girths equal the measurements', () => {
    for (const [label, M] of extremes()) {
      const b = SF.makeBody(M);
      assertNear(b.girth(b.y.bust), M.chest, 0.5, label + ' chest');
      assertNear(b.girth(b.y.waist), M.waist, 0.5, label + ' waist');
      assertNear(b.girth(b.y.hip), M.hip, 0.5, label + ' hip');
      assert(b.y.crotch < b.y.hip && b.y.hip < b.y.waist && b.y.waist < b.y.bust && b.y.bust < b.y.armpit && b.y.armpit < b.y.shoulder && b.y.shoulder < b.y.neck, label + ' level order');
    }
  });
  SewTests.add('body: bust parameters move the bust without changing the bust girth', () => {
    const F = SF.FORMS.w, a = SF.makeBody(F), b = SF.makeBody({ ...F, bust: 7, bustDist: 22, bustHeight: 3, bustSpread: 130, bustLow: 8 });
    assertNear(b.girth(b.y.bust), F.chest, 0.5, 'girth kept'); assertNear(b.y.bust - a.y.bust, 3, 1e-9, 'height');
    assert(b.bustTh > a.bustTh, 'wider apart'); assertNear(b.bump(b.bustTh, b.y.bust), 7, 1e-9, 'projection at the bust point'); assert(b.bump(b.bustTh, b.y.bust - 6) > a.bump(a.bustTh, a.y.bust - 6) * 2, 'fuller below');
    assertNear(a.girth(a.y.under), F.chest * F.underRatio / 100, 0.5, 'under-bust girth');
  });
  SewTests.add('body: the bust is the same whichever way the angle is counted', () => {
    const b = SF.makeBody(SF.FORMS.w), p = b.torso(-b.bustTh, b.y.bust), q = b.torso(2 * Math.PI - b.bustTh, b.y.bust);
    assertNear(p[0], q[0], 1e-9); assertNear(p[2], q[2], 1e-9); assert(b.bump(2 * Math.PI - b.bustTh, b.y.bust) > 3, 'right breast at 2π − θ');
  });
  SewTests.add('pose: moving the arms and feet never changes a cut piece', () => {
    const F = SF.FORMS.w, a = SF.makeBody(F), b = SF.makeBody({ ...F, armOut: 86, armFwd: 40, elbow: 90, stance: 100 });
    for (const [i, id] of SewTests.garments().entries()) {
      if (!SewTests.mine(i)) continue;
      const ga = SF.buildGarment(id, a, {}), gb = SF.buildGarment(id, b, {});
      for (const p of ga.pieces) { const q = gb.byId[p.id]; assertNear(q.w, p.w, 0.05, `${id} ${p.id} width`); assertNear(q.h, p.h, 0.05, `${id} ${p.id} height`); assertNear(q.area, p.area, 0.5 + p.area * 0.002, `${id} ${p.id} area`); }
    }
    const h0 = a.armPoint(1, 0, a.armLen), h1 = b.armPoint(1, 0, b.armLen);
    assert(h1[1] > h0[1] + 20 && h1[2] > h0[2] + 10, 'the hand goes up and forwards'); const S0 = a.legSect(a.y.ankle), k0 = [S0.cx, a.y.ankle, S0.cz], k1 = b.poseLeg(1, k0), piv = [a.pivX, a.y.crotch + 8];
    assertNear(2 * (k1[0] - k0[0]), F.inseam, 0.5, 'feet one inside-leg length further apart at 100 %');
    assertNear(Math.hypot(k1[0] - piv[0], k1[1] - piv[1]), Math.hypot(k0[0] - piv[0], k0[1] - piv[1]), 1e-6, 'the leg keeps its length');
    assert(b.hipDrop > 5 && a.hipDrop === 0, 'the hips come down');
  }, true);
  SewTests.add('body: the arm tapes at its measurement from the shoulder point, and the arm span is about the height', () => {
    for (const [id, F] of Object.entries(SF.FORMS)) {
      const b = SF.makeBody({ ...F, armOut: 0, armFwd: 0, elbow: 0 }), w = b.armFrame(1, b.armLen).c, s = [F.shoulder / 2, b.y.shoulder];
      assertNear(s[1] - w[1], F.arm, 0.01, `${id}: shoulder point to wrist, arm hanging`);
      const t = SF.makeBody({ ...F, armOut: 90, armFwd: 0, elbow: 0 }), span = 2 * (t.armFrame(1, t.armLen).c[0] + t.handLen) / F.height;
      const hi = F.handK > 1.5 ? 1.2 : 1.08; assert(span > 0.96 && span < hi, `${id}: arm span ${span.toFixed(3)} of the height`);
    }
  });
  SewTests.add('body: buttocks and leg girths follow their parameters, and the hip girth is kept', () => {
    const F = SF.FORMS.w, a = SF.makeBody(F), b = SF.makeBody({ ...F, seat: 6, thigh: 130, calf: 80 });
    assertNear(b.girth(b.y.hip), F.hip, 0.5, 'hip girth kept'); assertNear(b.seat(Math.PI - 0.46, b.seatY), 6, 1e-9, 'cheek projection');
    assert(b.seat(Math.PI, b.seatY) < 2, 'a cleft between the cheeks'); assertNear(b.seat(-(Math.PI - 0.46), b.seatY), 6, 1e-9, 'both cheeks'); assert(b.legBack(0.75, b.y.crotch - 2) > 2 && b.legBack(0.25, b.y.crotch - 2) === 0, 'the cheek runs on to the back of the thigh only');
    assertNear(b.legGirth(b.yMidThigh) / a.legGirth(a.yMidThigh), 1.3, 0.01, 'thigh'); assertNear(b.legGirth(b.y.calf) / a.legGirth(a.y.calf), 0.8, 0.01, 'calf');
    const ja = SF.buildGarment('jeans', a, {}), jb = SF.buildGarment('jeans', b, {});
    const across = g => { const A = g.byId.frontL.flatAt(0, 0.6), B = g.byId.frontL.flatAt(1, 0.6); return Math.abs(B[0] - A[0]); };   /* halfway up the thigh: the whole width of the piece is that of its fork */
    assert(across(jb) > across(ja) + 5 && jb.byId.frontL.w > ja.byId.frontL.w + 1, 'wider thighs make a wider trouser leg');
  });
  SewTests.add('swimwear: front and back meet under the crotch, with no gap', () => {
    const figs = Object.values(SF.FORMS).concat(Object.values(SF.EXTREMES), [{ ...SF.FORMS.w, inseam: 96 }, { ...SF.FORMS.m, height: 171, inseam: 77.3 }]);   // the last two put the crotch line off the half-centimetre grid
    for (const [f, M] of figs.entries()) for (const [id, fr, bk] of [['swimsuit', 'front', 'back'], ['bikini', 'botF', 'botB']]) {
      const g = SF.buildGarment(id, SF.makeBody(M), {}), a = g.byId[fr], b = g.byId[bk];
      for (const u of [0, 0.25, 0.5, 0.75, 1]) { const p = a.at(u, 0), q = b.at(1 - u, 0); assert(Math.abs(p[2] - q[2]) < 0.15 && Math.abs(p[0] - q[0]) < 0.15 && Math.abs(p[1] - q[1]) < 0.15, `${id} on ${f}: crotch edges ${(p[2] - q[2]).toFixed(1)} cm apart at u=${u}`); }
    }
  });
  SewTests.add('body: the thighs leave the asked gap and never run into each other; shoulders are as wide as asked', () => {
    const b = SF.makeBody(SF.FORMS.w), S = b.legSect(b.y.crotch);
    assertNear(2 * (S.cx - S.rx), 0.08 * 2 * b.sect(b.y.crotch, true).a, 1e-6, 'gap at the top of the thighs');
    for (const M of [{ ...SF.FORMS.w, gap: 0, thigh: 150, knee: 150, calf: 150 }, { ...SF.FORMS.wl, gap: 0 }, SF.EXTREMES.ag, SF.FORMS.ml]) {
      const c = SF.makeBody(M);
      for (let yy = 0; yy <= c.y.crotch; yy += 1) { const T = c.legSect(yy); assert(T.cx - T.rx >= -1e-9, `legs overlap at ${yy}`); }
    }
    assertNear(b.torso(Math.PI / 2, b.y.shoulder)[0], SF.FORMS.w.shoulder / 2 - 1, 1e-6, 'shoulder point');
  });
  SewTests.add('pchip: passes through keys without overshoot', () => {
    const f = SF.pchip([0, 1, 2, 3], [0, 1, 1, 5]);
    assertNear(f(1), 1, 1e-9); assertNear(f(2), 1, 1e-9);
    for (let x = 1; x <= 2; x += 0.1) assertNear(f(x), 1, 1e-9, 'flat between equal keys');
  });
  // Every garment on every default and extreme figure. Built once and shared by the tests that walk them all:
  // with sixty-odd garments, rebuilding the set for each test took most of the suite's time.
  let _all = null;
  const each = fn => {
    if (!_all) { _all = []; const ids = SewTests.garments(); for (const [fi, [label, M]] of extremes().entries()) { const b = SF.makeBody(M); for (const [gi, id] of ids.entries()) { if (!SewTests.mine(fi * ids.length + gi)) continue; let g = null, err = null; try { g = SF.buildGarment(id, b, {}); } catch (e) { err = e; } _all.push([g, `${id} on ${label}`, err]); } } }
    for (const [g, label, err] of _all) { if (err) throw new Error(`${label}: ${err.message}`); fn(g, label); }
  };
  SewTests.add('garments: pieces are finite with positive area, at default and extreme sizes', () => each((g, label) => {
    assert(g.pieces.length >= 3, label + ' piece count');
    for (const p of g.pieces) {
      for (const v of p.pos) assert(Number.isFinite(v), `${label} ${p.id} worn position`);
      for (const v of p.flat) assert(Number.isFinite(v), `${label} ${p.id} flat position`);
      for (const v of p.nor) assert(Number.isFinite(v), `${label} ${p.id} normal`);
      assert(p.area > 1, `${label} ${p.id} area ${p.area}`);
      assert(p.w < 260 && p.h < 260, `${label} ${p.id} size ${p.w}×${p.h}`);
    }
  }), true);
  SewTests.add('garments: every piece and trim is used by an operation; every operation has a known machine', () => each((g, label) => {
    const used = new Set(g.ops.flatMap(o => o.used));
    for (const p of g.pieces) assert(used.has(p.id), `${label}: piece ${p.id} is never sewn`);
    for (const t of g.trims) assert(used.has(t.id), `${label}: trim ${t.id} is never attached`);
    for (const o of g.ops) { assert(o.machine === null || SF.MACHINES[o.machine], `${label}: ${o.name}`); assert(o.note && o.name, label + ' text'); assert(SF.SEAMS[o.seam], `${label}: seam ${o.seam}`); }
  }), true);
  SewTests.add('garments: seam walk — joined edges have matching flat lengths', () => each((g, label) => {
    for (const o of g.ops) for (const j of o.joins || []) {
      const [a, b] = SF.seamWalk(g, j), tol = j.tol ?? 0.07;
      assert(Math.abs(a - b) <= tol * Math.max(a, b) + 0.6, `${label}: ${o.name}: ${a.toFixed(1)} vs ${b.toFixed(1)} cm`);
    }
  }), true);
  SewTests.add('garments: widths follow the body (jeans waistband ≈ low-waist girth, swimsuit is cut smaller than the body)', () => {
    const b = SF.makeBody(SF.FORMS.w), j = SF.buildGarment('jeans', b, {}), s = SF.buildGarment('swimsuit', b, {});
    const band = j.byId.band, g = b.girth(b.y.waist - 3);
    assert(band.h > g && band.h < g + 22 && band.w < 6, `band ${band.h} for girth ${g}`);
    const hipW = 2 * s.byId.front.w;   // front is about half the hip girth at its widest
    assert(hipW < SF.FORMS.w.hip, `swimsuit front ${s.byId.front.w} should be under half the hip`);
  });
  SewTests.add('garments: bigger hips make a wider trouser leg piece', () => {
    const a = SF.buildGarment('jeans', SF.makeBody(SF.FORMS.w), {}), b = SF.buildGarment('jeans', SF.makeBody({ ...SF.FORMS.w, hip: 115 }), {});
    assert(b.byId.backL.w > a.byId.backL.w + 2, `${a.byId.backL.w} → ${b.byId.backL.w}`);
  });
  SewTests.add('marker: pieces fit the cloth width and efficiency is plausible', () => each((g, label) => {
    const m = SF.makeMarker(g.pieces);
    assert(m.efficiency > 0.04 && m.efficiency < 1, `${label} efficiency ${m.efficiency}`);
    for (const p of g.pieces) if (m.place[p.id]) assert(m.place[p.id].across + p.w / 2 <= m.width + 1e-6, `${label} ${p.id} off the cloth`);
  }), true);
  SewTests.add('fabric: every print tile wraps left-right and top-bottom', () => {
    const S = 128;
    for (const pr of Object.keys(SF.PRINTS)) {
      if (SF.PRINTS[pr].place) continue;   // a placement print is one picture for a whole piece and is never repeated
      const t = SF.fabricTile('satin', pr, '#c04060', S); let edge = 0, mid = 0;
      for (let k = 0; k < S; k++) for (let c = 0; c < 3; c++) {
        edge += Math.abs(t[4 * (k * S) + c] - t[4 * (k * S + S - 1) + c]) + Math.abs(t[4 * k + c] - t[4 * ((S - 1) * S + k) + c]);
        mid += Math.abs(t[4 * (k * S + 40) + c] - t[4 * (k * S + 41) + c]) + Math.abs(t[4 * (40 * S + k) + c] - t[4 * (41 * S + k) + c]);
      }
      assert(edge <= 2.5 * mid + 14 * S * 3, `${pr}: edge ${edge} vs interior ${mid}`);
    }
  });
  SewTests.add('legs: a garment with trouser legs below the knee tells the boots about them', () => {
    const b = SF.makeBody({ ...SF.FORMS.w });
    for (const [i, id] of SewTests.garments().entries()) { if (!SewTests.mine(i)) continue;
      const g = SF.buildGarment(id, b, {}); let lo = 999; for (const p of g.pieces) if (Object.keys(p.spec.segs || {}).some(k => /^inseam/.test(k))) for (let k = 1; k < p.pos.length; k += 3) lo = Math.min(lo, p.pos[k]);
      if (lo < b.y.knee) assert(g.legs && g.legs.sect, `${id}: its legs end ${lo.toFixed(0)} cm from the floor, but it returns no legs, so a boot would not take them in`); }
  }, true);
  SewTests.add('sleeves: the outside of a sleeve and of a cuff is the side away from the arm, where their stitches are drawn', () => {
    const b = SF.makeBody({ ...SF.FORMS.w }), V = SF.vec;
    for (const [i, id] of SewTests.garments().entries()) { if (!SewTests.mine(i)) continue;
      for (const p of SF.buildGarment(id, b, {}).pieces) { if (!/^(sleeve|cuff|cap|puff|wrist)[LR]$/.test(p.id) || p.spec.ribbon) continue;
        let out = 0, n = 0;
        for (let u = 0.1; u < 0.95; u += 0.1) for (let v = 0.1; v < 0.6; v += 0.1) { const P = p.at(u, v), sgn = P[0] > 0 ? 1 : -1, A = b.arms[sgn], d = V.sub(P, A.S), t = V.dot(d, A.d); if (Math.abs(P[0]) < b.M.shoulder / 4 || t < 4 || Math.sqrt(V.dot(d, d) - t * t) > 13) continue /* a cuff of a trouser leg, say */; n++; if (V.dot(p.norAt(u, v), [0, 1, 2].map(k => d[k] - A.d[k] * t)) > 0) out++; }
        if (n > 8) assert(out > 0.7 * n, `${id}: ${p.id} faces inwards (${out} of ${n})`); } }
  }, true);
  SewTests.add('lab: no more changes, fabrics or unsuitable cloths than the settings allow, and nothing changes that is not listed', () => {
    const b = SF.makeBody({ ...SF.FORMS.w });
    for (const [i, id] of SewTests.garments().entries()) { if (!SewTests.mine(i)) continue;
      const G = SF.GARMENTS[id], rnd = (n => () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648)(i + 7), f0 = { cloth: G.cloth, print: G.print, colour: G.colour }, fit0 = SF.defaultFit(id), g0 = SF.buildGarment(id, b, {}), own = SF.fabricsUsed(g0, f0, {}).size;
      for (const o of [{ temp: 1, misfit: 0, fabrics: own, changes: 3 }, { temp: 1, misfit: 0.4, fabrics: own + 1, changes: Infinity }, { temp: 1, misfit: 1, fabrics: Infinity, changes: 0 }, { temp: 0, misfit: 1, fabrics: Infinity, changes: Infinity }]) {
        const L = SF.labLook(id, b, o, rnd), tag = `${id} ${JSON.stringify(o)}`; assert(L, `${tag}: no look`);
        const g = SF.buildGarment(id, b, L.fit), fits = Object.keys(fit0).filter(k => L.fit[k] !== fit0[k]).length, fabs = ['cloth', 'print', 'colour'].filter(k => L.fabric[k] !== f0[k]).length, n = L.changes.length;
        assert(n <= o.changes, `${tag}: ${n} changes`); if (o.temp === 0) assert(n === 0, `${tag}: ${n} changes at 0`);
        const by = k => L.changes.filter(c => c.kind === k).length; assert(by('fit') === fits && by('fabric') === fabs && by('thread') === (L.thread !== G.thread ? 1 : 0) && (by('piece') > 0) === (Object.keys(L.over).length > 0), `${tag}: the list of changes is not what changed`);
        assert(SF.fabricsUsed(g, L.fabric, L.over).size <= o.fabrics, `${tag}: ${SF.fabricsUsed(g, L.fabric, L.over).size} fabrics`);
        assert(SF.misfit(L.fabric.cloth, G) <= o.misfit, `${tag}: ${L.fabric.cloth} does not suit it`);
        for (const [pid, f] of Object.entries(L.over)) { const p = g.byId[pid]; if (p) assert(SF.misfit(f.cloth, G, SF.pieceFab(p, f0, {}).cloth) <= o.misfit, `${tag}: ${pid} in ${f.cloth}`); } } }
    assert(SF.labLook('tutu', b, { temp: 1, misfit: 1, fabrics: 1, changes: 5 }) === null, 'a garment of several fabrics is passed over when only one is allowed');
  }, true);
  SewTests.add('categories: every garment is in a product group, every texture in a texture group, and the table of fabrics is right', () => {
    const all = Object.keys(SF.GARMENTS), listed = new Set(SF.PRODUCTS.flatMap(g => g.ids)), cl = new Set(SF.TEXTURES.flatMap(t => t.cloths)), pr = new Set(SF.TEXTURES.flatMap(t => t.prints));
    for (const id of all) assert(listed.has(id), `${id} is in no product group`);
    for (const id of listed) assert(SF.GARMENTS[id], `product group names an unknown garment, ${id}`);
    for (const c of Object.keys(SF.CLOTHS)) assert(cl.has(c), `cloth ${c} is in no texture group`); for (const c of cl) assert(SF.CLOTHS[c], `unknown cloth ${c}`);
    for (const p of Object.keys(SF.PRINTS)) assert(p === 'solid' || pr.has(p), `print ${p} is in no texture group`); for (const p of pr) assert(SF.PRINTS[p], `unknown print ${p}`);
    const b = SF.makeBody({ ...SF.FORMS.w });
    for (const [i, id] of SewTests.garments().entries()) { if (!SewTests.mine(i)) continue;
      const G = SF.GARMENTS[id], g = SF.buildGarment(id, b, {}), has = [...new Set(g.pieces.filter(p => p.spec.kind !== 'zip').map(p => { const f = { cloth: G.cloth, print: G.print, ...(p.spec.fab || {}) }; return f.cloth + '/' + f.print; }))].sort().join(' ');
      assert(has === SF.fabricsOf(id).map(f => f.join('/')).sort().join(' '), `${id}: FABRICS in shared-09c-categories.js should say '${has}'`); }
  }, true);
  SewTests.add('fabric: every cloth has a weave, and swim tricot is the stretchy one', () => {
    for (const [id, c] of Object.entries(SF.CLOTHS)) { const t = SF.fabricTile(id, 'solid', '#808080', 32); assert(t.length === 32 * 32 * 4 && (t[3] === 255 || c.weave === 'rings' /* the one cloth with holes of its own */), id); assert(c.name && c.note && c.thread, id); }
    assert(SF.CLOTHS.tricot.stretch > 40 && SF.CLOTHS.denim.stretch === 0);
    for (const g of Object.values(SF.GARMENTS)) { assert(SF.CLOTHS[g.cloth] && SF.PRINTS[g.print], g.name); for (const u of g.usual) assert(SF.CLOTHS[u], g.name + ' ' + u); }
  });
  SewTests.add('stitches: every machine forms a continuous repeat with the right number of threads', () => {
    const want = { lock: 2, zigzag: 2, bartack: 2, buttonhole: 2, buttonsew: 1, felled: 4, overlock3: 3, overlock4: 4, safety5: 5, cover: 3 };
    for (const [id, n] of Object.entries(want)) {
      const M = SF.MACHINES[id]; assert(M && M.name && M.stitch && M.blurb && M.phases.length >= 3, id + ' description');
      for (let i = 1; i < M.phases.length; i++) assert(M.phases[i].at > M.phases[i - 1].at, id + ' phases ascend');
      const L = 2.5, th = SF.stitchThreads(id, { stitchLen: L });
      assert(th.length === n, `${id}: ${th.length} threads, expected ${n}`);
      for (const t of th) {
        assert(/^#[0-9a-f]{6}$/i.test(t.teach), id + ' teach colour');
        for (const p of t.points) for (const v of p) assert(Number.isFinite(v), id + ' finite');
        const a = t.points[0], b = t.points[t.points.length - 1];
        assertNear(a[0], 0, 1e-6, `${id} ${t.role} starts at x = 0`); assertNear(b[0], L, 1e-6, `${id} ${t.role} ends at x = L`);
        assertNear(a[1], b[1], 1e-6, `${id} ${t.role} y continuous`); assertNear(a[2], b[2], 1e-6, `${id} ${t.role} z continuous`);
      }
    }
  });
  SewTests.add('audit: every check has a verdict, a collar is drafted to its neckline, seams are trued, and no garment is held', () => {
    const ids = SewTests.garments(), r = SF.auditSweep(undefined, undefined, ids, i => SewTests.mine(i)); let want = 0; for (let i = 0; i < ids.length * Object.keys(SF.FORMS).length; i++) if (SewTests.mine(i)) want++;
    if (r.broken.length) throw new Error(r.broken.slice(0, 3).join('; '));
    if (r.builds !== want) throw new Error('not every garment was audited');
    // 30 of 488 were held when the sweep was first run (2026-11-28); truing the seams brought it to none.
    if (r.held.length) throw new Error(`${r.held.length} garments are on hold: ${r.held.join(', ')}`);
    if (r.counts.fault) throw new Error(`${r.counts.fault} faults`);
    if (r.open.length) throw new Error(`${r.open.length} edges have no construction: ${r.open.slice(0, 6).join(', ')}`);
    const g = SF.buildGarment('uniformbelt', SF.makeBody({ ...SF.FORMS.w }), {}), neck = SF.audit(g, () => SF.CLOTHS.poplin || {}).checks.find(c => c.kind === 'neck');
    if (!neck || neck.fit !== 'pass') throw new Error('the collar does not match the neckline it is sewn to');
    // an unverified check is never a pass: a garment with one cannot be ready
    const j = SF.buildGarment('crossdress', SF.makeBody({ ...SF.FORMS.w }), {}), A = SF.audit(j, () => ({}));
    if (A.counts.unverified && A.status === 'ready') throw new Error('an unverified check was counted as a pass');
  }, true);
  SewTests.add('audit: a part that a step calls for and nobody has drafted is found; one given by size is listed', () => {
    const g = SF.buildGarment('riderpants', SF.makeBody({ ...SF.FORMS.m }), {}), A = SF.audit(g, () => SF.CLOTHS.nappa);
    for (const n of ['Fly facing', 'Pocket bag, folded in two', 'Flap behind the ankle zip']) assert(A.parts.some(q => q.name === n && q.w > 3 && q.h > 3), n + ' is not listed');
    if (A.status !== 'ready') throw new Error('the trousers should be ready, not ' + A.status);
    const z = A.checks.filter(c => c.kind === 'zip'); assert(z.length === 3 && z.every(c => c.verdict === 'pass' && c.zip < 25), 'every zip is checked on its own');
    for (const o of g.ops) delete o.parts; const B = SF.audit(g, () => SF.CLOTHS.nappa); assert(B.status === 'review' && B.checks.some(c => c.kind === 'part' && /pocket bag/.test(c.name)), 'a missing pocket bag is not found');
  });
  SewTests.add('audit: garments broken on purpose are caught (a seam that does not match, a collar too long, a hem nobody sews)', () => {
    const body = SF.makeBody({ ...SF.FORMS.w }), cloth = () => SF.CLOTHS.poplin || {}, fresh = id => SF.buildGarment(id, body, {});
    const ok = SF.audit(fresh('zebraleggings'), cloth); if (ok.status !== 'ready' || ok.coverage.open.length) throw new Error(`the leggings should be ready as drafted, not ${ok.status}`);
    if (!ok.checks.some(c => c.kind === 'waist' && c.a)) throw new Error('the waistband is not checked against the waist it is sewn to');
    // a side seam made a tenth longer on one piece only
    const a = fresh('uniformbelt'); SF.warpEdge(a.byId.back, 'sideL', a.byId.back.edgeLen('sideL') * 1.1); const A = SF.audit(a, cloth);
    if (A.status !== 'hold' || !A.checks.some(c => c.fit === 'fault' && c.a.items.concat(c.b.items).some(x => x.id === 'back' && x.seg === 'sideL'))) throw new Error('a side seam 10 % too long was not reported as a fault');
    // a collar a third longer than its neckline
    const b = fresh('uniformbelt'); SF.warpEdge(b.byId.collar, 'b', b.byId.collar.edgeLen('b') * 1.3); const B = SF.audit(b, cloth);
    if (B.status !== 'hold' || !B.checks.some(c => c.kind === 'neck' && c.fit === 'fault')) throw new Error('a collar 30 % too long was not reported as a fault');
    // the hem step left out: every seam still passes, but the hems are edges nobody sews
    const c = fresh('zebraleggings'); c.ops = c.ops.filter(o => o.seam !== 'hem'); const C = SF.audit(c, cloth);
    if (C.counts.fault || C.status === 'ready' || !C.coverage.open.length) throw new Error('a garment with its hem step removed still came out ready');
    // the waistband step left out: the band and the waist it goes on are both left over
    const d = fresh('zebraleggings'); d.ops = d.ops.filter(o => !/waistband/i.test(o.name)); const D = SF.audit(d, cloth);
    if (D.status === 'ready' || !D.coverage.open.some(e => e.id === 'band')) throw new Error('a garment with its waistband step removed still came out ready');
  });
  SewTests.add('offsetOutline: a square grows by the allowance', () => {
    const o = SF.offsetOutline([[0, 0], [10, 0], [10, 10], [0, 10]], 1);
    assertNear(o[0][0], -Math.SQRT1_2, 1e-6); assertNear(o[2][1], 10 + Math.SQRT1_2, 1e-6);
  });
})();
