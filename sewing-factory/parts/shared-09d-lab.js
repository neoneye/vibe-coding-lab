  // -------- the Lab: another garment at random, starting from its design and changed as far as the settings let it

  // How badly a cloth suits a garment, 0 to 1. 0: one of the garment's usual cloths, or the one the piece has by design. Any other
  // is rated by what would go wrong: too little stretch for a garment that is cut smaller than the body, a knit where the seams
  // are plain lockstitch, and a weight or a transparency far from the design's. piece: the cloth a piece has by design.
  SF.misfit = function (id, G, piece = G.cloth) {
    if (id === piece || (G.usual.includes(piece) && G.usual.includes(id))) return 0;
    const C = SF.CLOTHS[id], D = SF.CLOTHS[piece], need = G.stretch[0] < 1 ? Math.min(40, D.stretch) : 0, lack = need ? Math.max(0, need - C.stretch) / need : 0;
    const knit = D.kind !== 'knit' && C.kind === 'knit' ? SF.clamp(C.stretch / 60, 0.3, 1) * 0.8 : 0, weight = Math.min(1, Math.abs(Math.log(C.weight / D.weight)) / Math.log(8)), sheer = Math.abs((C.sheer || 1) - (D.sheer || 1));
    return SF.clamp(0.1 + 0.55 * Math.max(lack, knit) + 0.3 * weight + 0.3 * sheer, 0, 1);
  };
  // The fabrics of a garment as it is made up: { key: fabric }. What tells two fabrics apart is cloth, print and colour. Zips keep
  // their own look and do not count.
  SF.fabKey = f => `${f.cloth}|${f.print}|${f.colour}`.toLowerCase();
  SF.pieceFab = (p, fabric, over) => over[p.id] || (p.spec.fab ? { ...fabric, ...p.spec.fab } : fabric);
  SF.fabricsUsed = (g, fabric, over) => new Map(g.pieces.filter(p => p.spec.kind !== 'zip').map(p => { const f = SF.pieceFab(p, fabric, over); return [SF.fabKey(f), f]; }));

  // colours are mixed in linear light
  const lin1 = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4), srgb1 = v => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055, hex = c => '#' + c.map(v => Math.round(255 * SF.clamp(v, 0, 1)).toString(16).padStart(2, '0')).join('');
  const mixHex = (a, b, t) => { const A = SF.hexRgb(a), B = SF.hexRgb(b); return hex(A.map((v, i) => srgb1(SF.lerp(lin1(v / 255), lin1(B[i] / 255), t)))); }, hsl = (h, s, l) => hex([0, 8, 4].map(n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }));

  // o: temp (0…1: how far each change goes and how likely it is), misfit (0…1: how unsuitable a cloth may be), fabrics and changes
  // (at most so many; Infinity: no limit). Returns { id, fit, fabric, thread, over, changes }, where changes names every difference
  // from the garment as designed, or null if the garment has more fabrics than that by design.
  SF.labLook = function (id, body, o, rnd = Math.random) {
    const G = SF.GARMENTS[id], T = o.temp, hit = () => rnd() < T, any = a => a[Math.floor(rnd() * a.length)], fabric0 = { cloth: G.cloth, print: G.print, colour: G.colour }, fit0 = SF.defaultFit(id);
    const anyCloth = own => any(Object.keys(SF.CLOTHS).filter(c => SF.misfit(c, G, own) <= o.misfit)), anyPrint = () => rnd() < 0.45 ? 'solid' : any(Object.keys(SF.PRINTS).filter(p => p !== 'solid' && !SF.PRINTS[p].place)), anyColour = () => hsl(rnd(), 0.35 + 0.5 * rnd(), 0.3 + 0.4 * rnd());
    const blend = base => { const print = hit() ? anyPrint() : base.print; return { cloth: hit() ? anyCloth(base.cloth) : base.cloth, print, colour: mixHex(base.colour, SF.PRINTS[print].ground || anyColour(), T) }; };
    const all = [], same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
    if (T > 0) {
      for (const d of G.fit) { const v = d.choices ? (hit() ? Math.floor(rnd() * d.choices.length) : d.def) : +(Math.round(SF.lerp(d.def, d.min + rnd() * (d.max - d.min), T) / d.step) * d.step).toFixed(3); if (v !== d.def) all.push({ kind: 'fit', name: d.label, key: d.key, v }); }
      const f = blend(fabric0), th = hit() ? (rnd() < 0.5 ? f.colour : anyColour()) : G.thread;
      for (const [key, name] of [['cloth', 'cloth'], ['print', 'print'], ['colour', 'colour']]) if (!same(f[key], fabric0[key])) all.push({ kind: 'fabric', name, key, v: f[key] });
      if (!same(th, G.thread)) all.push({ kind: 'thread', name: 'thread', v: th });
    }
    const apart = rnd() < T * T, alike = rnd() < 0.5; let g = null; const draft = fit => SF.buildGarment(id, body, fit);
    if (apart || o.fabrics < Infinity) g = draft(fit0);
    if (o.fabrics < Infinity && SF.fabricsUsed(g, fabric0, {}).size > o.fabrics) return null;
    if (apart) { const by = new Map(); for (const p of g.pieces) if (p.spec.kind !== 'zip') { const k = alike ? p.id.replace(/[LR](?=\d*$)/, '') : p.id; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
      for (const ps of by.values()) { const own = SF.pieceFab(ps[0], fabric0, {}); all.push({ kind: 'piece', name: ps[0].name.replace(ps.length > 1 ? /, (left|right)\b.*$/ : /$^/, ''), ids: ps.map(p => p.id), own, fresh: blend(own), pick: rnd() }); } }
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    let kept = all.slice(0, o.changes === Infinity ? all.length : o.changes);
    // a fit the garment cannot be drafted with: its usual fit
    const fitOf = ks => ({ ...fit0, ...Object.fromEntries(ks.filter(c => c.kind === 'fit').map(c => [c.key, c.v])) });
    if (kept.some(c => c.kind === 'fit') || !g) try { g = draft(fitOf(kept)); } catch (e) { kept = kept.filter(c => c.kind !== 'fit'); g = draft(fit0); }
    // The fabrics. A piece gets a new one while there is room for another; after that it can only take one the garment already has.
    const make = () => {
      const fabric = { ...fabric0 }, over = {}, done = new Set();
      for (const c of kept) if (c.kind === 'fabric') fabric[c.key] = c.v;
      for (const c of kept) if (c.kind === 'piece') { const ps = c.ids.map(i => g.byId[i]).filter(Boolean); if (!ps.length) { done.add(c); continue; }
        const now = SF.pieceFab(ps[0], fabric, over), give = f => { for (const p of ps) over[p.id] = f; }; give(c.fresh);
        if (SF.fabricsUsed(g, fabric, over).size > o.fabrics) { for (const p of ps) delete over[p.id]; const pool = [...SF.fabricsUsed(g, fabric, over).values()].filter(f => SF.fabKey(f) !== SF.fabKey(now) && SF.misfit(f.cloth, G, c.own.cloth) <= o.misfit); if (pool.length) give({ ...pool[Math.floor(c.pick * pool.length)] }); else { done.add(c); continue; } }
        if (SF.fabKey(SF.pieceFab(ps[0], fabric, over)) === SF.fabKey(now)) { for (const p of ps) delete over[p.id]; done.add(c); } }
      return { fabric, over, done };
    };
    let m = make();
    while (SF.fabricsUsed(g, m.fabric, m.over).size > o.fabrics) { const i = kept.map(c => c.kind === 'piece' || c.kind === 'fabric').lastIndexOf(true); if (i < 0) break; kept.splice(i, 1); m = make(); }
    kept = kept.filter(c => !m.done.has(c));
    const th = kept.find(c => c.kind === 'thread'), order = { fit: 0, fabric: 1, thread: 2, piece: 3 };
    return { id, fit: fitOf(kept), fabric: m.fabric, over: m.over, thread: th ? th.v : G.thread, fabrics: SF.fabricsUsed(g, m.fabric, m.over).size,
      changes: kept.slice().sort((a, b) => order[a.kind] - order[b.kind]).map(c => ({ kind: c.kind, name: c.name, to: c.kind === 'fabric' && c.key === 'cloth' ? SF.CLOTHS[c.v].name : c.kind === 'fabric' && c.key === 'print' ? SF.PRINTS[c.v].name : '' })) };
  };

  // A garment other than this one, with a look from labLook. Garments with too many fabrics of their own are passed over.
  SF.labPick = function (not, body, o, rnd = Math.random) {
    const ids = Object.keys(SF.GARMENTS).filter(g => g !== not); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    for (const id of ids) { if (SF.fabricsOf(id).length > o.fabrics) continue; const L = SF.labLook(id, body, o, rnd); if (L) return L; }
    return null;
  };

