// The document, the wiring rule and everything else that doesn't need a browser.
// Used by the page and by test.mjs.
const Core = (() => {
  // ---- blocks -------------------------------------------------------------------------------
  // Number blocks run in the page, not in the image engine.
  const NUM = [
    { u: 60001, n: 'num_number', l: 'Number', d: 'One number with a name. Any slider can follow it, so one number can drive many blocks.', p: [
      { i: 1, n: 'Value', t: 'f', v: 50, lo: -100, hi: 100, x: 'The number. Its range is set by Lowest and Highest.' },
      { i: 2, n: 'Lowest', t: 'f', v: 0, lo: -1000, hi: 1000 },
      { i: 3, n: 'Highest', t: 'f', v: 100, lo: -1000, hi: 1000 }] },
    { u: 60002, n: 'num_op2', l: 'Calculate', d: 'Combines two numbers from the blocks above. With one block above, B is used as the second number.', p: [
      { i: 1, n: 'Operation', t: 'm', v: 1, m: [[1, 'A + B'], [2, 'A − B'], [3, 'A × B'], [4, 'A ÷ B'], [5, 'Smallest'], [6, 'Largest'], [7, 'A to the power B'], [8, 'Remainder'], [9, 'Average'], [10, 'Distance']] },
      { i: 2, n: 'B', t: 'f', v: 1, lo: -100, hi: 100 }] },
    { u: 60003, n: 'num_op1', l: 'Function', d: 'Changes the number from the block above.', p: [
      { i: 1, n: 'Operation', t: 'm', v: 1, m: [[1, 'x × 2'], [2, 'x ÷ 2'], [3, 'Negative'], [4, 'Square'], [5, 'Square root'], [6, 'Absolute'], [7, 'Round'], [8, 'Round down'], [9, 'Round up'], [10, 'Sine of degrees'], [11, 'Cosine of degrees'], [12, '100 − x'], [13, '1 ÷ x']] }] },
    { u: 60004, n: 'num_remap', l: 'Remap', d: 'Stretches a number from one range to another.', p: [
      { i: 1, n: 'From Low', t: 'f', v: 0, lo: -1000, hi: 1000 }, { i: 2, n: 'From High', t: 'f', v: 100, lo: -1000, hi: 1000 },
      { i: 3, n: 'To Low', t: 'f', v: 100, lo: -1000, hi: 1000 }, { i: 4, n: 'To High', t: 'f', v: 0, lo: -1000, hi: 1000 },
      { i: 5, n: 'Limit', t: 'm', v: 1, m: [[1, 'Stay inside the range'], [2, 'No limit']] }] },
    { u: 60005, n: 'num_random', l: 'Random', d: 'A number that looks random but stays the same until the seed changes.', p: [
      { i: 1, n: 'Seed', t: 'i', v: 1, lo: 0, hi: 1000 }, { i: 2, n: 'Lowest', t: 'f', v: 0, lo: -1000, hi: 1000 }, { i: 3, n: 'Highest', t: 'f', v: 100, lo: -1000, hi: 1000 }] },
  ];
  // The list on the left. Blocks marked old in the catalogue are only found by searching.
  const CATEGORIES = [
    ['Start with', 'gfx_photo gfx_solid gfx_gradient gfx_radial gfx_text gfx_perlin gfx_wave gfx_fractal'],
    ['Colour', 'gfx_autolevels gfx_levels gfx_curves gfx_gamma gfx_bias gfx_whitebalance gfx_balance gfx_film gfx_shadowlight gfx_dehaze gfx_hsvadjust gfx_selective gfx_ramp gfx_range gfx_invert gfx_tritone gfx_threshold gfx_solarize gfx_clamp gfx_extract gfx_match gfx_rgbcycle gfx_rgbleak gfx_grain gfx_palette gfx_colorblind gfx_daltonize'],
    ['Combine', 'gfx_mix gfx_clone gfx_corners gfx_blendmap gfx_join gfx_matte gfx_chromakey gfx_wand gfx_makealpha gfx_distancefromcolor gfx_filler'],
    ['Blur and sharpen', 'gfx_blur gfx_lensblur gfx_motionblur gfx_zoomblur gfx_blurmap gfx_medianblur gfx_denoise gfx_sharp gfx_clarity gfx_fourier gfx_heal gfx_matrix'],
    ['Size and place', 'gfx_fit gfx_resize gfx_seamcarve gfx_crop gfx_trim gfx_rotate gfx_transform gfx_shear gfx_offset gfx_slice gfx_repeat gfx_tiles gfx_maketile gfx_synth gfx_extracttexture'],
    ['Distort', 'gfx_deform gfx_wobble gfx_twirl gfx_lens gfx_kaleidoscope gfx_topolar gfx_frompolar gfx_droste gfx_globe gfx_cube gfx_tilt gfx_pagecurl gfx_reflex gfx_water gfx_glass gfx_droplets'],
    ['Light and edges', 'gfx_bumpmap gfx_light gfx_material gfx_chrome gfx_glassshape gfx_spot gfx_shadow gfx_bevel gfx_extrude gfx_bloom gfx_vignette gfx_rays gfx_neon gfx_lightning gfx_weather gfx_flare gfx_glowrect gfx_box gfx_disco gfx_outline gfx_outline2 gfx_canny gfx_thinning gfx_distance'],
    ['Print and paint', 'gfx_halftone gfx_dither gfx_engrave gfx_ink gfx_spiral gfx_ridges gfx_stipple gfx_pencil gfx_watercolor gfx_oil gfx_lowpoly gfx_mosaic gfx_tesserae gfx_stained gfx_quadtree gfx_circles gfx_strings gfx_stitch gfx_embroidery gfx_fur gfx_studs gfx_ascii gfx_papercut gfx_crumple gfx_edge'],
    ['Old screens', 'gfx_crt gfx_vhs gfx_glitch gfx_jpeg gfx_pixelsort gfx_interlace gfx_anaglyph gfx_stereogram'],
    ['Textures', 'gfx_field gfx_clouds gfx_stars gfx_galaxy gfx_wood gfx_marble gfx_brick gfx_cells gfx_cracks gfx_weave gfx_knit gfx_chainmail gfx_scales gfx_flow gfx_reaction gfx_leopard gfx_worley gfx_fire gfx_smoke gfx_caustics gfx_craters gfx_erosion gfx_contour gfx_voxel'],
    ['Patterns', 'gfx_starpattern gfx_penrose gfx_truchet gfx_blobs gfx_maze gfx_qr gfx_chaos gfx_flame gfx_snowflake gfx_dla gfx_quaternion gfx_city gfx_fault gfx_stripe gfx_randomstripe gfx_dot gfx_pattern gfx_cell1d gfx_randomcells gfx_gameoflife'],
    ['Look inside', 'gfx_histogram gfx_scope gfx_waveform gfx_hint gfx_arrow'],
    ['Vector shapes', 'path_shape path_gear path_spiro path_guilloche path_plant path_edit path_stripe path_quilt path_trace path_transform path_align path_soft path_warp path_rough path_dash path_style path_mix path_mount gfx_rasterize'],
    ['Mesh', 'mesh_grid mesh_plane mesh_flight mesh_transform mesh_tunnel mesh_twirl gfx_rendermesh'],
    ['Numbers', 'num_number num_op2 num_op1 num_remap num_random'],
    ['Wiring', 'meta_pass meta_inlet meta_outlet meta_select'],
  ].map(([t, n]) => [t, n.split(' ')]);
  const PASS = 10000, INLET = 10001, OUTLET = 10002, SELECT = 10003, PHOTO = 20036, TEXT = 20053;
  const defs = new Map();
  function setCatalog(list) {
    defs.clear();
    for (const d of [...list, ...NUM]) {
      const k = d.n.split('_')[0];
      defs.set(d.u, { ...d, kind: { gfx: 'bitmap', path: 'vector', mesh: 'mesh', meta: 'wiring', num: 'number' }[k] });
    }
  }
  const def = (b) => defs.get(typeof b === 'number' ? b : b.uid);
  const isNumber = (b) => b.uid >= 60000;

  // ---- document -----------------------------------------------------------------------------
  // { blocks: [{ id, uid, x, y, w, label?, p: { paramId: value }, k?: { paramId: { from, raw } } }], view: id }
  // p holds only the values that differ from the default; k links a parameter to a number block.
  function makeBlock(doc, uid, x, y, w = 3, p = {}) {
    const id = doc.blocks.reduce((m, b) => Math.max(m, b.id), 0) + 1;
    return { id, uid, x, y, w, p: { ...p } };
  }
  const find = (doc, id) => doc.blocks.find((b) => b.id === id);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const name = (b) => b.label || def(b).l;
  const get = (b, q) => (b.p[q.i] === undefined ? q.v : b.p[q.i]);

  function rows(doc) {
    const m = new Map();
    for (const b of doc.blocks) { if (!m.has(b.y)) m.set(b.y, []); m.get(b.y).push(b); }
    for (const r of m.values()) r.sort((a, b) => a.x - b.x);
    return m;
  }
  const touches = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
  /** The wiring rule: a block reads the blocks in the row above that it touches, left to right. */
  function producers(doc, b, r = rows(doc)) { return (r.get(b.y - 1) || []).filter((o) => touches(o, b)); }
  function consumers(doc, b, r = rows(doc)) { return (r.get(b.y + 1) || []).filter((o) => touches(o, b)); }

  function isFree(doc, rects, ignore = new Set()) {
    return rects.every((q) => q.x >= 0 && q.y >= 0 && q.w > 0 && !doc.blocks.some((b) => !ignore.has(b.id) && b.y === q.y && touches(b, q)));
  }

  const outletsNamed = (doc, s) => doc.blocks.filter((b) => b.uid === OUTLET && (b.p[1000] ?? 'unnamed link') === s);
  const inletsNamed = (doc, s) => doc.blocks.filter((b) => b.uid === INLET && (b.p[1000] ?? 'unnamed link') === s);
  /** Everything that feeds this block directly, through an inlet's link too. */
  function sources(doc, b, r) {
    if (b.uid === INLET) return outletsNamed(doc, b.p[1000] ?? 'unnamed link');
    return producers(doc, b, r);
  }
  function targets(doc, b, r) {
    if (b.uid === OUTLET) return inletsNamed(doc, b.p[1000] ?? 'unnamed link');
    return consumers(doc, b, r);
  }
  function reach(doc, start, next) {
    const r = rows(doc), seen = new Set([start.id]), todo = [start];
    while (todo.length) for (const o of next(doc, todo.pop(), r)) if (!seen.has(o.id)) { seen.add(o.id); todo.push(o); }
    return seen;
  }
  const upstream = (doc, b) => reach(doc, b, sources);
  const downstream = (doc, b) => reach(doc, b, targets);

  /** The blocks on the way from `from` to `to`, top to bottom; [] when `from` doesn't feed `to`. */
  function between(doc, from, to) {
    const down = downstream(doc, from);
    if (!down.has(to.id)) return [];
    const up = upstream(doc, to), r = rows(doc), out = [], state = new Map();
    const visit = (b) => {
      if (state.has(b.id)) return;
      state.set(b.id, 1);
      for (const s of sources(doc, b, r)) if (up.has(s.id) && down.has(s.id)) visit(s);
      out.push(b);
    };
    visit(to);
    return out;
  }

  /** Makes room below `at` and puts a block there. Other branches that would lose touch get a Pass block. */
  function insertBelow(doc, at, uid, p = {}) {
    const nb = makeBlock(doc, uid, at.x, at.y + 1, at.w, p);
    const r = rows(doc);
    if (!isFree(doc, [nb])) {
      const move = new Set(), todo = (r.get(at.y + 1) || []).filter((o) => touches(o, nb));
      while (todo.length) {
        const b = todo.pop();
        if (move.has(b.id)) continue;
        move.add(b.id);
        todo.push(...consumers(doc, b, r));
        for (const pr of producers(doc, b, r)) if (!move.has(pr.id) && pr.id !== at.id) todo.push(...consumers(doc, pr, r).filter((o) => !move.has(o.id)));
      }
      const fill = [];
      for (const b of doc.blocks) {
        if (move.has(b.id) || b.id === at.id) continue;
        if (consumers(doc, b, r).some((o) => move.has(o.id))) fill.push(b);
      }
      for (const b of doc.blocks) if (move.has(b.id)) b.y++;
      doc.blocks.push(nb);
      for (const b of fill) {
        const ps = makeBlock(doc, isNumber(b) ? 0 : PASS, b.x, b.y + 1, b.w);
        if (ps.uid && isFree(doc, [ps])) doc.blocks.push(ps);
      }
    } else doc.blocks.push(nb);
    return nb;
  }

  /**
   * Removes a block and moves what is below it up. Pass blocks that only bridged the row go too.
   * If other wiring would change, only the block is taken away and the gap stays; then it returns false.
   */
  function removeAndClose(doc, b) {
    const r = rows(doc), below = consumers(doc, b, r), above = producers(doc, b, r);
    const drop = new Set([b.id]), move = new Set(), todo = [...below];
    while (todo.length) {
      const c = todo.pop();
      if (move.has(c.id)) continue;
      move.add(c.id);
      todo.push(...consumers(doc, c, r));
      for (const s of producers(doc, c, r)) if (s.uid === PASS && !drop.has(s.id) && !move.has(s.id) && producers(doc, s, r).length === 1) { drop.add(s.id); todo.push(...consumers(doc, s, r)); }
    }
    for (const id of move) drop.delete(id);
    const next = { blocks: doc.blocks.filter((o) => !drop.has(o.id)).map((o) => (move.has(o.id) ? { ...o, y: o.y - 1 } : o)) };
    let ok = above.length > 0 && below.length > 0 && next.blocks.every((o) => !move.has(o.id) || isFree(next, [o], new Set([o.id])));
    if (ok) {
      const r2 = rows(next);
      const was = (o) => producers(doc, o, r).flatMap((s) => (drop.has(s.id) ? producers(doc, s, r) : [s])).map((s) => s.id);
      ok = next.blocks.every((o) => [...new Set(was(find(doc, o.id)))].join() === producers(next, o, r2).map((s) => s.id).join());
    }
    doc.blocks = ok ? next.blocks : doc.blocks.filter((o) => o.id !== b.id);
    return ok;
  }

  // ---- numbers ------------------------------------------------------------------------------
  function numberOf(doc, id, depth = 0) {
    const b = find(doc, id);
    if (!b || !isNumber(b) || depth > 60) return NaN;
    const P = (i) => param(doc, b, def(b).p.find((q) => q.i === i), depth + 1);
    const I = producers(doc, b).filter(isNumber).map((o) => numberOf(doc, o.id, depth + 1));
    if (b.uid === 60001) { const lo = Math.min(P(2), P(3)), hi = Math.max(P(2), P(3)); return Math.min(hi, Math.max(lo, P(1))); }
    if (b.uid === 60002) {
      const A = I[0], B = I.length > 1 ? I[1] : P(2);
      if (I.length > 2 && [1, 3, 5, 6, 9].includes(P(1))) {
        const f = { 1: (a, v) => a + v, 3: (a, v) => a * v, 5: Math.min, 6: Math.max, 9: (a, v) => a + v }[P(1)];
        const s = I.reduce((a, v) => f(a, v));
        return P(1) === 9 ? s / I.length : s;
      }
      return { 1: A + B, 2: A - B, 3: A * B, 4: A / B, 5: Math.min(A, B), 6: Math.max(A, B), 7: A ** B, 8: A - B * Math.floor(A / B), 9: (A + B) / 2, 10: Math.hypot(A, B) }[P(1)];
    }
    if (b.uid === 60003) {
      const x = I[0], r = x * Math.PI / 180;
      return { 1: x * 2, 2: x / 2, 3: -x, 4: x * x, 5: Math.sqrt(x), 6: Math.abs(x), 7: Math.round(x), 8: Math.floor(x), 9: Math.ceil(x), 10: Math.sin(r), 11: Math.cos(r), 12: 100 - x, 13: 1 / x }[P(1)];
    }
    if (b.uid === 60004) {
      const t = (I[0] - P(1)) / (P(2) - P(1));
      return P(3) + (P(4) - P(3)) * (P(5) === 1 ? Math.min(1, Math.max(0, t)) : t);
    }
    let h = Math.imul(P(1) ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
    return P(2) + (P(3) - P(2)) * ((h >>> 0) / 4294967296);
  }
  /** The value a parameter has now: its own, or the one of the number it follows. */
  function param(doc, b, q, depth = 0) {
    const l = b.k && b.k[q.i];
    if (!l || (q.t !== 'f' && q.t !== 'i')) return get(b, q);
    let v = numberOf(doc, l.from, depth);
    if (!Number.isFinite(v)) return get(b, q);
    const s = find(doc, l.from);
    if (!l.raw && s.uid === 60001) {
      const [lo, hi] = [2, 3].map((i) => param(doc, s, def(s).p.find((z) => z.i === i), depth + 1));
      if (hi !== lo) v = q.lo + (q.hi - q.lo) * (v - lo) / (hi - lo);
    }
    v = Math.min(q.hi, Math.max(q.lo, v));
    return q.t === 'i' ? Math.round(v) : v;
  }

  // ---- what to evaluate ---------------------------------------------------------------------
  const enc = new TextEncoder();
  /** Parameters as 32-bit words, see decode_params in the engine. */
  function encodeParams(doc, b) {
    const out = [], f = new Float32Array(1), i = new Int32Array(f.buffer);
    const F = (v) => { f[0] = v; out.push(i[0]); };
    for (const q of def(b).p) {
      const v = param(doc, b, q);
      if (q.t === 'f') { out.push(0); F(v); }
      else if (q.t === 'i') out.push(1, v | 0);
      else if (q.t === 'm') out.push(2, Math.max(0, q.m.findIndex((e) => e[0] === v)));
      else if (q.t === 'c') { out.push(3); v.forEach(F); }
      else {
        const s = enc.encode(String(v ?? ''));
        out.push(4, s.length);
        for (let j = 0; j < s.length; j += 4) out.push(s[j] | (s[j + 1] || 0) << 8 | (s[j + 2] || 0) << 16 | (s[j + 3] || 0) << 24);
      }
    }
    return out;
  }

  // Equal work gets an equal key, however the document came to be that way. That makes undo,
  // and going back to an earlier slider position, free.
  const keys = new Map();
  let nextKey = 1;
  function keyFor(s) { let k = keys.get(s); if (!k) { if (keys.size > 200000) keys.clear(); k = nextKey++; keys.set(s, k); } return k; }

  /** Resolves blocks to work: Map block id -> { key, uid, words, inputs: [key], text } or { error }. Pass, Inlet, Outlet and Select vanish. */
  function plan(doc, photoVersion = () => 0) {
    const r = rows(doc), done = new Map(), busy = new Set();
    const resolve = (b) => {
      if (done.has(b.id)) return done.get(b.id);
      if (busy.has(b.id)) return { error: `${name(b)} is part of a loop: an Inlet reads something that depends on it.` };
      busy.add(b.id);
      const v = work(b);
      busy.delete(b.id);
      done.set(b.id, v);
      return v;
    };
    const work = (b) => {
      if (isNumber(b)) return { number: true };
      const ps = producers(doc, b, r).filter((o) => !isNumber(o));
      if (b.uid === PASS || b.uid === OUTLET) return ps.length ? resolve(ps[0]) : { error: `${name(b)} needs a block above it.` };
      if (b.uid === INLET) {
        const s = b.p[1000] ?? 'unnamed link', o = outletsNamed(doc, s);
        if (o.length === 1) return resolve(o[0]);
        return { error: o.length ? `There are ${o.length} Outlets named “${s}”. Give each its own name.` : `No Outlet is named “${s}”.` };
      }
      if (b.uid === SELECT) {
        const n = param(doc, b, def(b).p[0]);
        if (!ps.length) return { error: 'Select needs up to 5 blocks above it.' };
        return ps[n] ? resolve(ps[n]) : { error: `Input ${n + 1} is chosen, but there ${ps.length === 1 ? 'is 1 input' : `are ${ps.length} inputs`}.` };
      }
      const inputs = [];
      for (const o of ps) {
        const v = resolve(o);
        if (v.error) return { error: v.waits ? v.error : `Waits for ${name(o)}: ${v.error}`, waits: true };
        inputs.push(v.key);
      }
      const words = encodeParams(doc, b);
      const node = { uid: b.uid, words, inputs };
      if (b.uid === PHOTO || b.uid === TEXT) node.text = def(b).p.map((q) => (q.t === 'm' ? q.m.findIndex((e) => e[0] === param(doc, b, q)) : param(doc, b, q)));
      if (b.uid === PHOTO && (!node.text[0] || node.text[0] === 'noname')) return { error: 'Choose a picture, or drop one on the page.' };
      node.key = keyFor(`${b.uid}|${words.join()}|${inputs.join()}|${b.uid === PHOTO ? photoVersion(node.text[0]) : ''}`);
      return node;
    };
    for (const b of doc.blocks) resolve(b);
    return done;
  }

  /** The work needed for some keys, inputs first. */
  function order(nodes, wanted) {
    const byKey = new Map();
    for (const v of nodes.values()) if (v.key) byKey.set(v.key, v);
    const out = [], seen = new Set();
    const visit = (k) => {
      if (seen.has(k)) return;
      seen.add(k);
      const n = byKey.get(k);
      if (!n) return;
      n.inputs.forEach(visit);
      out.push(n);
    };
    wanted.forEach(visit);
    return out;
  }

  // ---- files --------------------------------------------------------------------------------
  /** The results of a document: blocks that nothing reads, in reading order. */
  function ends(doc) {
    const r = rows(doc);
    return doc.blocks.filter((b) => b.uid !== OUTLET && !isNumber(b) && !consumers(doc, b, r).length).sort((a, b) => a.y - b.y || a.x - b.x);
  }
  /** From the property list of a .box1 file, already parsed into plain objects. */
  function fromBox1(root) {
    const doc = { blocks: [], view: 0 }, notes = [];
    for (const s of root.bricks || []) {
      const d = defs.get(s.brick_id);
      if (!d) { notes.push(`Unknown block ${s.brick_name || s.brick_id}`); continue; }
      const b = makeBlock(doc, s.brick_id, s.location_x | 0, s.location_y | 0, Math.max(1, s.location_width | 0));
      if (s.label) b.label = s.label;
      const seen = {};
      for (const e of s.parameters || []) {
        const q = d.p.find((z) => z.i === e.parameter_id);
        if (!q) continue;
        let v;
        if (q.t === 'f') v = e.value_float; else if (q.t === 'i') v = e.value_integer;
        else if (q.t === 'm') v = q.m.some((m) => m[0] === e.selected_item_id) ? e.selected_item_id : undefined;
        else if (q.t === 'c') v = e.value_red === undefined ? undefined : [e.value_red, e.value_green, e.value_blue, e.value_alpha].map((c) => Math.min(1, Math.max(0, c)));
        else if (q.t === 'font') v = e.value_font_name; else if (q.t === 'pic') v = (e.value_path || '').split('/').pop(); else v = e.value_string;
        if (v === undefined || v === null) continue;
        if (q.t === 'f' || q.t === 'i') v = Math.min(q.hi, Math.max(q.lo, v));
        seen[q.i] = v;
        if (JSON.stringify(v) !== JSON.stringify(q.v)) b.p[q.i] = v;
      }
      if (b.uid === TEXT && seen[1017] === undefined && (seen[1001] || seen[1002])) {
        const f = d.p.find((q) => q.i === 1001).m.find((m) => m[0] === (seen[1001] ?? 1033))[1], t = (seen[1002] ?? 1001) - 1000;
        b.p[1017] = f + ['', '-Bold', '-Italic', '-BoldItalic'][t];
      }
      if (b.uid === TEXT) { delete b.p[1001]; delete b.p[1002]; }
      if (isFree(doc, [b])) doc.blocks.push(b); else notes.push(`${name(b)} overlapped another block`);
    }
    const mx = Math.min(...doc.blocks.map((b) => b.x)), my = Math.min(...doc.blocks.map((b) => b.y));
    for (const b of doc.blocks) { b.x += 2 - mx; b.y += 2 - my; }
    const last = ends(doc).sort((a, b) => upstream(doc, b).size - upstream(doc, a).size);
    doc.view = (last[0] || doc.blocks[0] || { id: 0 }).id;
    return { doc, notes };
  }

  /** Checks a document from a file: unknown blocks, overlaps and odd values are dropped. */
  function clean(raw) {
    const doc = { blocks: [], view: 0 };
    for (const s of Array.isArray(raw?.blocks) ? raw.blocks : []) {
      const d = defs.get(s.uid);
      if (!d) continue;
      const b = { id: s.id | 0, uid: s.uid, x: s.x | 0, y: s.y | 0, w: Math.max(1, s.w | 0), p: {} };
      if (!b.id || find(doc, b.id) || !isFree(doc, [b])) continue;
      if (typeof s.label === 'string' && s.label) b.label = s.label.slice(0, 200);
      for (const q of d.p) {
        const v = s.p?.[q.i];
        if (v === undefined) continue;
        if (q.t === 'f' || q.t === 'i') { if (Number.isFinite(v)) b.p[q.i] = Math.min(q.hi, Math.max(q.lo, v)); }
        else if (q.t === 'm') { if (q.m.some((m) => m[0] === v)) b.p[q.i] = v; }
        else if (q.t === 'c') { if (Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)) b.p[q.i] = v.map((c) => Math.min(1, Math.max(0, c))); }
        else if (typeof v === 'string') b.p[q.i] = v;
      }
      if (s.k) for (const [i, l] of Object.entries(s.k)) if (Number.isInteger(l?.from) && d.p.some((q) => q.i === +i)) (b.k ||= {})[i] = { from: l.from, ...(l.raw ? { raw: true } : {}) };
      doc.blocks.push(b);
    }
    doc.view = find(doc, raw?.view) ? raw.view : (doc.blocks[doc.blocks.length - 1] || { id: 0 }).id;
    return doc;
  }

  return { NUM, CATEGORIES, PASS, INLET, OUTLET, SELECT, PHOTO, TEXT, defs, setCatalog, def, isNumber, makeBlock, find, clone, name, get, rows, touches, producers, consumers, sources, targets, isFree, upstream, downstream, ends, between, insertBelow, removeAndClose, numberOf, param, encodeParams, plan, order, fromBox1, clean };
})();
