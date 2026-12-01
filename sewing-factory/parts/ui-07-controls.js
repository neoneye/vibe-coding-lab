// -------- UI
function slider(parent, d, get, set) {
  const l = document.createElement('label'); l.className = 'sl';
  const fmt = v => (d.step < 1 ? (+v).toFixed(1) : String(+v)) + (d.unit ? ' ' + d.unit : ' cm');
  l.innerHTML = `<span>${d.label}</span><span class="val"></span><input type="range" min="${d.min}" max="${d.max}" step="${d.step}">`;
  const inp = l.querySelector('input'), val = l.querySelector('.val'); inp.value = get(); val.textContent = fmt(inp.value);
  inp.addEventListener('input', () => { set(+inp.value); val.textContent = fmt(inp.value); });
  parent.appendChild(l); return inp;
}
function uiMeasures() {
  const f = $('forms'); f.innerHTML = '';
  const cur = SF.FORMS[S.form], sz = $('sizes'); sz.innerHTML = '';
  const pick = (el, key, names) => { for (const name of names) { const b = document.createElement('button'), k = Object.keys(SF.FORMS).find(i => SF.FORMS[i][key] === name && Object.entries({ sex: cur.sex, size: cur.size, [key]: name }).every(([a, v]) => SF.FORMS[i][a] === v)) || Object.keys(SF.FORMS).find(i => SF.FORMS[i][key] === name), F = SF.FORMS[k]; b.textContent = name; b.title = F.std; b.className = cur[key] === name ? 'on' : ''; b.onclick = () => { const pose = Object.fromEntries([...SF.POSE, ...SF.POSE_R].filter(d => S.M[d.key] !== undefined).map(d => [d.key, S.M[d.key]])); S.form = k; S.M = { ...F, ...pose }; needBody = true; uiMeasures(); }; el.appendChild(b); } };
  const ppl = $('people'); ppl.innerHTML = '';
  pick(f, 'sex', ['Woman', 'Man']); pick(sz, 'size', ['Medium', 'Large']); pick(ppl, 'size', Object.values(SF.FORMS).filter(F => F.person && F.sex === cur.sex).map(F => F.size));
  $('peopleNote').textContent = cur.person ? cur.name + ': ' + cur.std + '.' : '';
  const md = $('modes'); md.innerHTML = '';
  for (const [k, name] of [['figure', 'Full figure'], ['stand', 'Dress form on a stand']]) { const b = document.createElement('button'); b.textContent = name; b.className = S.mode === k ? 'on' : ''; b.onclick = () => { S.mode = k; needBody = true; uiMeasures(); }; md.appendChild(b); }
  $('modeNote').textContent = S.mode === 'stand' ? 'A tailor\u2019s dress form: torso only. Trousers and swimwear need the crotch free, so for those the form hangs from a rail instead of standing on its pole. Sleeves and trouser legs hang empty.' : '';
  const m = $('measures'); m.innerHTML = '';
  // Randomize and Reset for one section. Random values are rounded to the slider's step. `around` and `spread` keep a
  // value near a starting point (a share of the slider's range); without them it is drawn from the whole range.
  const F0 = SF.FORMS[S.form], rnd = (d, around, spread) => { const span = d.max - d.min, v = around === undefined ? d.min + Math.random() * span : around + (Math.random() * 2 - 1) * spread * span; return +(Math.round(Math.min(d.max, Math.max(d.min, v)) / d.step) * d.step).toFixed(3); };
  const rr = (el, onRandom, onReset) => { const r = document.createElement('div'); r.className = 'row'; r.style.marginTop = '4px'; for (const [name, fn, tip] of [['Randomize', onRandom, 'Random values for the sliders in this section'], ['Reset', onReset, 'Back to the starting values of this section']]) { const b = document.createElement('button'); b.textContent = name; b.title = tip; b.onclick = () => { fn(); needBody = true; saveSettings(); uiMeasures(); }; r.appendChild(b); } el.appendChild(r); };
  // the body measurements stay within about a fifth of their range of the chosen figure, so the result is still a plausible body
  rr(m, () => { for (const d of SF.MEASURES) S.M[d.key] = rnd(d, F0[d.key], 0.2); }, () => { for (const d of SF.MEASURES) S.M[d.key] = F0[d.key]; });
  $('poseCard').style.display = S.mode === 'stand' ? 'none' : ''; $('poseNone').style.display = S.mode === 'stand' ? '' : 'none';
  const pp = $('poseP'), pz = $('poses'); pp.innerHTML = ''; pz.innerHTML = '';
  // Pose buttons: Randomize, Reset and the presets all go through poseTo, which either jumps to the new pose or, with
  // Animated on, moves to it over a second or so.
  { const r = document.createElement('div'); r.className = 'row'; r.style.marginTop = '4px';
    const btn = (name, tip, fn) => { const b = document.createElement('button'); b.textContent = name; b.title = tip; b.onclick = fn; r.appendChild(b); return b; };
    // With "Left and right separately" on, the right side has its own four settings (the keys with an R); off, they
    // are cleared and the right side follows the left.
    const asym = poseAsym(), both = f => ({ ...Object.fromEntries(SF.POSE.map(d => [d.key, f(d)])), ...(asym ? Object.fromEntries(SF.POSE.map(d => [d.key + 'R', f(d)])) : {}) });
    btn('Randomize', asym ? 'A random pose, each side on its own' : 'A random pose', () => poseTo({ ...both(d => rnd(d)), headTurn: rnd({ min: -70, max: 70, step: 1 }), headNod: rnd({ min: -25, max: 25, step: 1 }) }));
    btn('Reset', 'Back to the relaxed pose', () => poseTo({ ...both(d => d.def), headTurn: 0, headNod: 0 }));
    const an = btn('Animated', 'Move to a new pose gradually instead of jumping to it', () => { S.animPose = !S.animPose; an.className = S.animPose ? 'on' : ''; saveSettings(); }); an.className = S.animPose ? 'on' : '';
    const sp = btn('Left and right separately', 'Pose each arm and each leg on its own. Off: the right side mirrors the left.', () => {
      poseAnim = null;
      if (poseAsym()) for (const d of SF.POSE_R) delete S.M[d.key]; else for (const d of SF.POSE) S.M[d.key + 'R'] = S.M[d.key] ?? d.def;
      needBody = true; saveSettings(); uiMeasures();
    }); sp.className = asym ? 'on' : '';
    pp.appendChild(r);
    for (const [name, P] of Object.entries(SF.POSES)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => poseTo({ ...P, ...(asym ? Object.fromEntries(Object.entries(P).map(([k, v]) => [k + 'R', v])) : {}), headTurn: S.headTurn, headNod: S.headNod }); pz.appendChild(b); }
    // touching a slider stops a transition in progress
    for (const d of SF.POSE) {
      if (!asym) { slider(pp, d, () => S.M[d.key] ?? d.def, v => { poseAnim = null; S.M[d.key] = v; needBody = true; }); continue; }
      slider(pp, { ...d, label: SF.POSE_SIDE[d.key][0] }, () => S.M[d.key] ?? d.def, v => { poseAnim = null; S.M[d.key] = v; needBody = true; });
      slider(pp, { ...d, label: SF.POSE_SIDE[d.key][1] }, () => S.M[d.key + 'R'] ?? S.M[d.key] ?? d.def, v => { poseAnim = null; S.M[d.key + 'R'] = v; needBody = true; });
    }
  }
  slider(pp, { label: 'Head turn', min: -70, max: 70, step: 1, unit: '°' }, () => S.headTurn, v => { poseAnim = null; S.headTurn = v; needBody = true; });
  slider(pp, { label: 'Head nod', min: -25, max: 25, step: 1, unit: '°' }, () => S.headNod, v => { poseAnim = null; S.headNod = v; needBody = true; });
  const lp = $('legsP'); lp.innerHTML = '';
  rr(lp, () => { for (const d of SF.LEGS) S.M[d.key] = rnd(d); }, () => { for (const d of SF.LEGS) S.M[d.key] = F0[d.key] ?? d.def; });
  for (const d of SF.LEGS) slider(lp, d, () => S.M[d.key] ?? d.def, v => { S.M[d.key] = v; needBody = true; });
  const bp = $('bustP'); bp.innerHTML = '';
  rr(bp, () => { for (const d of SF.BUST) S.M[d.key] = rnd(d); }, () => { for (const d of SF.BUST) S.M[d.key] = F0[d.key] ?? d.def; });
  for (const d of SF.BUST) slider(bp, d, () => S.M[d.key] ?? d.def, v => { S.M[d.key] = v; needBody = true; });
  for (const d of SF.MEASURES) slider(m, d, () => S.M[d.key], v => { S.M[d.key] = v; needBody = true; });
  // Hands: three ways to draw them.
  { const hm = $('handModes'); hm.innerHTML = ''; for (const [id, label] of [['ellipsoid', 'Ellipsoids'], ['jointed', 'Ball joints'], ['natural', 'Natural']]) { const bt = document.createElement('button'); bt.textContent = label; bt.className = S.hands === id ? 'on' : ''; bt.onclick = () => { S.hands = id; needBody = true; saveSettings(); uiMeasures(); }; hm.appendChild(bt); } }
  // Skin: the finishes, then the colour and the sliders. These act on the one shared material, so nothing is rebuilt.
  { const top = $('skinTop'), st = $('skinStyles'), P = $('skinP'); top.innerHTML = ''; st.innerHTML = ''; P.innerHTML = ''; applySkin();
    rr(top, () => { const ids = Object.keys(SKINS), any = a => a[Math.floor(Math.random() * a.length)], base = SKINS[any(ids)]; S.skin.c = base.c; S.skin.metal = Math.random() < 0.35 ? 100 : 0; S.skin.gloss = S.skin.metal ? 55 + Math.round(Math.random() * 42) : Math.round(Math.random() * 80); S.skin.refl = S.skin.metal ? 90 + Math.round(Math.random() * 60) : Math.round(Math.random() * 90); S.skin.lacquer = S.skin.metal || Math.random() < 0.5 ? 0 : Math.round(Math.random() * 100); },
      () => { S.skin = skinOf(S.skin.style); });
    for (const [id, k] of Object.entries(SKINS)) { const bt = document.createElement('button'); bt.textContent = k.name; bt.className = S.skin.style === id ? 'on' : ''; bt.onclick = () => { S.skin = skinOf(id); saveSettings(); uiMeasures(); }; st.appendChild(bt); }
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '8px'; const sp = document.createElement('span'); sp.textContent = 'Colour'; const inp = document.createElement('input'); inp.type = 'color'; inp.value = S.skin.c; inp.oninput = () => { S.skin.c = inp.value; applySkin(); saveSettings(); }; row.append(sp, inp); P.appendChild(row);
    for (const d of SKIN_SLIDERS) slider(P, d, () => S.skin[d.key], v => { S.skin[d.key] = v; applySkin(); saveSettings(); });
  }
  // Hair: a row of styles, then the colours, how the two are used, and the sliders. Hairless shows none of them.
  const hs0 = $('hairStyles'), hrP = $('hairP'); hs0.innerHTML = ''; hrP.innerHTML = ''; $('hairTop').innerHTML = '';
  for (const [id, st] of Object.entries(SF.HAIR_STYLES)) { const bt = document.createElement('button'); bt.textContent = st.name; bt.className = S.hair.style === id ? 'on' : ''; bt.onclick = () => { S.hair = hairOf(id); needBody = true; saveSettings(); uiMeasures(); }; hs0.appendChild(bt); }
  // Randomize draws a style to wear if the figure is hairless, then colours, their use, and the sliders; Reset goes back to the chosen style as it comes.
  const HAIR_COLOURS = ['#17130f', '#2b1d14', '#4b2a17', '#6f4124', '#8a6746', '#b08a55', '#d9bf8a', '#ead6a8', '#a3401f', '#c9c5bf', '#f0668a', '#3f6fb0'];
  rr($('hairTop'), () => {
    const ids = Object.keys(SF.HAIR_STYLES).filter(id => id !== 'none'), any = a => a[Math.floor(Math.random() * a.length)];
    if (S.hair.style === 'none') S.hair = hairOf(any(ids));
    S.hair.c1 = any(HAIR_COLOURS); S.hair.c2 = any(HAIR_COLOURS); S.hair.mix = any(Object.keys(SF.HAIR_MIX));
    for (const d of SF.HAIR) S.hair[d.key] = rnd(d);
  }, () => { S.hair = hairOf(S.hair.style); });
  if (S.hair.style !== 'none') {
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '8px';
    for (const [k, label] of [['c1', 'Colour'], ['c2', 'Second colour']]) { const sp = document.createElement('span'); sp.textContent = label; if (k === 'c2') sp.style.marginLeft = '10px'; const inp = document.createElement('input'); inp.type = 'color'; inp.value = S.hair[k]; inp.oninput = () => { S.hair[k] = inp.value; needBody = true; saveSettings(); }; row.append(sp, inp); }
    hrP.appendChild(row);
    /* how the hair is worn */
    { const cw = document.createElement('div'); cw.className = 'seg'; cw.style.marginTop = '8px'; for (const [id, label] of Object.entries(SF.HAIR_CUTS)) { const bt = document.createElement('button'); bt.textContent = label; bt.className = (S.hair.cut || 'loose') === id ? 'on' : ''; bt.onclick = () => { S.hair.cut = id; needBody = true; saveSettings(); uiMeasures(); }; cw.appendChild(bt); } hrP.appendChild(cw); }
    const mx = document.createElement('div'); mx.className = 'seg'; mx.style.marginTop = '8px';
    for (const [id, label] of Object.entries(SF.HAIR_MIX)) { const bt = document.createElement('button'); bt.textContent = label; bt.className = S.hair.mix === id ? 'on' : ''; bt.onclick = () => { S.hair.mix = id; needBody = true; saveSettings(); uiMeasures(); }; mx.appendChild(bt); }
    hrP.appendChild(mx);
    for (const d of SF.HAIR) slider(hrP, d, () => S.hair[d.key], v => { S.hair[d.key] = v; needBody = true; saveSettings(); });
  }
  const hp = $('headP'); hp.innerHTML = '';   // random heads stay near the sculpt: a draw from the whole of every range is a caricature
  rr(hp, () => { for (const d of SF.HEAD) S.M[d.key] = rnd(d, F0[d.key] ?? d.def, 0.22); }, () => { for (const d of SF.HEAD) S.M[d.key] = F0[d.key] ?? d.def; });
  for (const d of SF.HEAD) slider(hp, d, () => S.M[d.key] ?? d.def, v => { S.M[d.key] = v; needBody = true; });
}
function setGarment(id) {
  S.garment = id; const G = SF.GARMENTS[id]; S.fit = SF.defaultFit(id); S.over = {}; S.sel = null; S.op = 0; S.opT = 0; S.playing = false;
  S.fabric = { cloth: G.cloth, print: G.print, colour: G.colour }; S.thread = G.thread; needGarment = true; needBody = true;   // the figure too: some garments come with something worn on the head
  paintCats(); paintLab();
}
// Cloth → Categories: the garments by what they are and by what they are made of, all of it text. A group's garments are listed when it
// is first opened. The groups the chosen garment is in are marked.
let catIds = null;   // the garments of the group last picked from, which the arrow keys step through
function paintCats() { for (const d of $('cats').querySelectorAll('details')) { d.classList.toggle('has', d._ids.includes(S.garment)); for (const b of d.querySelectorAll('button')) b.className = b.dataset.g === S.garment ? 'on' : ''; } }
function setCat(on) { S.cat = on; document.body.dataset.cat = on ? '1' : '0'; for (const b of $('subtC').children) if (S.stage === 4 && +b.dataset.s === 4) b.className = !!b.dataset.cat === on ? 'on' : ''; }
// Cloth → Lab: the garment's name and, if it came out of Randomize, what is different from its design
function paintLab(L) {
  const el = $('labNote'); el.innerHTML = ''; if (!SF.GARMENTS[S.garment]) return;
  const h = document.createElement('b'); h.textContent = SF.GARMENTS[S.garment].name; el.append(h); if (!L) return;
  const p = document.createElement('p'), n = L.changes.length; p.textContent = `${n ? n + (n === 1 ? ' change' : ' changes') + ' from its design' : 'As designed'}, ${L.fabrics} ${L.fabrics === 1 ? 'fabric' : 'fabrics'}.`; el.append(p);
  if (n) { const ul = document.createElement('ul'); const lines = new Map(); for (const c of L.changes) { const t = c.kind === 'piece' ? `${c.name}: another fabric` : c.kind === 'fit' ? c.name : c.name[0].toUpperCase() + c.name.slice(1) + (c.to ? ': ' + c.to : ''); lines.set(t, (lines.get(t) || 0) + 1); } for (const [t, k] of lines) { const li = document.createElement('li'); li.textContent = k > 1 ? `${t} (×${k})` : t; ul.append(li); } el.append(ul); }
}
function uiCats() {
  for (const sec of SF.categories()) { const h = document.createElement('h2'); h.textContent = sec.name; $('cats').appendChild(h);
    for (const g of sec.groups) { const d = document.createElement('details'), s = document.createElement('summary'), a = document.createElement('span'), n = document.createElement('span'); a.textContent = g.name; n.textContent = g.ids.length; s.append(a, n); d.append(s); d._ids = g.ids;
      d.ontoggle = () => { if (!d.open || d.children.length > 1) return; const box = document.createElement('div'); box.className = 'seg'; for (const id of g.ids) { const b = document.createElement('button'); b.textContent = SF.GARMENTS[id].name; b.dataset.g = id; b.onclick = () => { catIds = g.ids; setGarment(id); }; box.appendChild(b); } d.append(box); paintCats(); };
      $('cats').appendChild(d); } }
  paintCats();
}
function uiGarment() {
  const G = garment.G, fit = $('fit'); fit.innerHTML = ''; $('fitTitle').textContent = G.name + ' fit';
  // Randomize and Reset for the fit: every slider anywhere in its range, every either-or option at random
  { const r = document.createElement('div'); r.className = 'row'; r.style.marginTop = '4px';
    const btn = (name, tip, fn) => { const b = document.createElement('button'); b.textContent = name; b.title = tip; b.onclick = () => { fn(); S.op = 0; S.opT = 0; needGarment = true; uiGarment(); }; r.appendChild(b); };
    btn('Randomize', 'Random values for this garment\u2019s fit', () => { for (const d of G.fit) S.fit[d.key] = d.choices ? Math.floor(Math.random() * d.choices.length) : +(Math.round((d.min + Math.random() * (d.max - d.min)) / d.step) * d.step).toFixed(3); });
    btn('Reset', 'Back to this garment\u2019s usual fit', () => { S.fit = SF.defaultFit(S.garment); });
    fit.appendChild(r); }
  for (const d of G.fit) {
    if (!d.choices) { slider(fit, d, () => S.fit[d.key] ?? d.def, v => { S.fit[d.key] = v; needGarment = true; }); continue; }
    // an either-or option: a row of buttons instead of a slider
    const row = document.createElement('div'); row.className = 'row'; row.innerHTML = `<span>${d.label}</span>`;
    d.choices.forEach((name, i) => { const b = document.createElement('button'); b.textContent = name; b.className = (S.fit[d.key] ?? d.def) === i ? 'on' : ''; b.onclick = () => { S.fit[d.key] = i; S.op = 0; S.opT = 0; needGarment = true; for (const c of row.querySelectorAll('button')) c.className = c === b ? 'on' : ''; }; row.appendChild(b); });
    fit.appendChild(row);
  }
  $('marker').innerHTML = `Cloth 150 cm wide · marker length <b>${Math.round(marker.length)} cm</b> · ${garment.pieces.filter(p => p.spec.kind !== 'zip').length} pieces · cloth used by the pieces <b>${Math.round(marker.efficiency * 100)} %</b>`;
  const ul = $('pieceList'); ul.innerHTML = '';
  for (const p of garment.pieces) if (p.spec.kind !== 'zip') { const li = document.createElement('li'); li.className = S.sel === p.id ? 'on' : ''; li.innerHTML = `<span>${p.name}</span><span>${Math.round(p.w)} × ${Math.round(p.h)} cm</span>`; li.onclick = () => select(S.sel === p.id ? null : p.id); ul.appendChild(li); }
  const ol = $('ops'); ol.innerHTML = '';
  garment.ops.forEach((op, i) => { const li = document.createElement('li'), M = op.machine && SF.MACHINES[op.machine]; li.innerHTML = `<span class="num">${op.n}</span><span>${op.name}</span><span class="mc"><b>${M ? M.name : 'Button press'}</b>${M ? ' · ' + M.stitch : ''}</span>`; li.onclick = () => { setOp(i, 0); S.playing = true; uiPlay(); }; ol.appendChild(li); });
  const kinds = [...new Set(garment.ops.map(o => o.machine && SF.MACHINES[o.machine].name).filter(Boolean))];
  $('summary').innerHTML = `<b>${G.name}</b>: ${garment.pieces.filter(p => p.spec.kind !== 'zip').length} cut pieces, ${garment.ops.length} operations on ${kinds.length} kinds of machine (${kinds.join(', ').toLowerCase()}).`;
  uiFabric(); uiOps();
}
function uiOps() {
  [...$('ops').children].forEach((li, i) => { li.className = (i === S.op ? 'on ' : '') + (i < S.op || (i === S.op && S.opT >= 1) ? 'done' : ''); });
  const li = $('ops').children[S.op]; if (li && S.stage === 6 && li.scrollIntoView && !STILL) li.scrollIntoView({ block: 'nearest' });
}
function uiPlay() { $('play').textContent = S.playing ? '❚❚ Pause' : '▶ Play'; }
const swatch = {};
function uiFabric() {
  const G = SF.GARMENTS[S.garment], f = S.sel ? fabOf(S.sel) : S.fabric, sel = $('cloth'), gn = G.name.toLowerCase(), agn = /s$/.test(gn) ? gn : 'a ' + gn;
  $('target').innerHTML = S.sel ? `Applies to <b>${garment.byId[S.sel].name}</b> only.` : 'Applies to the whole garment. Click a piece on the table to change only that piece.';
  $('allBtn').disabled = !S.sel && !Object.keys(S.over).length; $('allBtn').textContent = S.sel ? 'Back to whole garment' : 'Clear per-piece fabrics';
  sel.innerHTML = '';
  const grp = (label, ids) => { const g = document.createElement('optgroup'); g.label = label; for (const id of ids) { const o = document.createElement('option'); o.value = id; o.textContent = SF.CLOTHS[id].name; o.selected = id === f.cloth; g.appendChild(o); } sel.appendChild(g); };
  grp(`Usual for ${agn}`, G.usual); grp('Unusual for this garment', Object.keys(SF.CLOTHS).filter(id => !G.usual.includes(id)));
  const C = SF.CLOTHS[f.cloth];
  $('clothNote').textContent = `${C.kind === 'knit' ? 'Knit' : 'Woven'}, about ${C.weight} g/m², ${C.stretch ? 'stretches ' + C.stretch + ' %' : 'no stretch'}. ${C.note}`;
  const pr = $('prints');
  if (!pr.children.length) for (const [id, P] of Object.entries(SF.PRINTS)) { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = c.height = 72; b.append(c, P.name); b.dataset.p = id; b.onclick = () => setFab({ print: id, ...(P.ground ? { colour: P.ground } : {}) }); pr.appendChild(b); swatch[id] = c; }
  for (const b of pr.children) {
    b.className = b.dataset.p === f.print ? 'on' : '';
    const key = f.cloth + '|' + (SF.PRINTS[b.dataset.p].ground || f.colour); if (b.dataset.k === key) continue; b.dataset.k = key;
    swatch[b.dataset.p].getContext('2d').putImageData(new ImageData(SF.fabricTile(f.cloth, b.dataset.p, SF.PRINTS[b.dataset.p].ground || f.colour, 72), 72, 72), 0, 0);
  }
  $('colour').value = f.colour; $('thread').value = S.thread;
  // suitability note
  const n = $('note'); let msg = '';
  const all = [S.fabric, ...Object.values(S.over)], swim = G.stretch[0] < 1;
  if (swim) { const bad = all.find(x => SF.CLOTHS[x.cloth].stretch < 40); if (bad) msg = `${SF.CLOTHS[bad.cloth].name} does not stretch enough. ${/s$/.test(gn) ? 'These ' + gn + ' are' : 'This ' + gn + ' is'} cut ${Math.round((1 - G.stretch[0]) * 100)} % narrower than the body and relies on the cloth stretching to fit; a factory would not cut it from this.`; }
  else { const knit = all.find(x => SF.CLOTHS[x.cloth].kind === 'knit'); const odd = all.find(x => !G.usual.includes(x.cloth));
    if (knit) msg = `${SF.CLOTHS[knit.cloth].name} is a stretch knit. Factories sew knits with overlock and coverstitch machines, because the plain lockstitch seams used for ${/s$/.test(gn) ? 'these ' + gn : 'this ' + gn} would snap when the cloth stretches.`;
    else if (odd) msg = `${SF.CLOTHS[odd.cloth].name} is an unusual choice for ${agn}, but it can be sewn with the same machines.`; }
  n.style.display = msg ? 'block' : 'none'; n.textContent = msg;
}
function setFab(patch) {
  if (S.sel) S.over[S.sel] = { ...fabOf(S.sel), ...patch }; else { S.fabric = { ...S.fabric, ...patch }; S.over = {}; }
  retexture();
}
function select(id) {
  S.sel = id;
  for (const o of objs) if (o.mesh.material.emissive) { o.mesh.material.emissive.set(o.p.id === id ? '#5a3c00' : selfGlow(o)); }
  [...$('pieceList').children].forEach(li => (li.className = id && li.firstChild.textContent === garment.byId[id].name ? 'on' : ''));
  uiFabric();
}
// The camera is kept when switching tabs. Tabs fall into three views: the figure (Model, Pose, Shoes, Lab, Finished),
// the cutting table (Customize) and the sewing line (Sew). Within a view the camera is left alone; each view
// remembers where it was left and comes back to it. The preview beside the table is the figure's view, so
// it opens as the figure was left. The table view is forgotten when the garment changes, since its
// pieces are then laid out differently, and the sewing line always turns to face the seam being sewn.
const camMem = {}, viewOf = s => s === 5 ? 'table' : s === 6 ? 'sew' : 'figure';
function setStage(s, now) {
  const prev = S.stage;
  if (!now && garment && !tween) camMem[viewOf(prev)] = { pos: camera.position.toArray(), target: controls.target.toArray(), g: S.garment };
  if (prev === 5 && s !== 5 && !now && garment) camMem.figure = { pos: pcam.position.toArray(), target: pcontrols.target.toArray() };   // the preview is the figure's view: turned on Customize, it stays turned
  S.stage = s; document.body.dataset.stage = s;
  for (const b of $('steps').children) b.className = +b.dataset.s === s || ((s === 6 || s === 8) && +b.dataset.s === 7) || (s === 5 && +b.dataset.s === 4) ? 'on' : '';   // Sew is a subtab of Finished, Customize of Cloth
  for (const b of [...$('subt').children, ...$('subtC').children]) b.className = +b.dataset.s === s && (s !== 4 || !!b.dataset.cat === !!S.cat) ? 'on' : '';
  if (s !== 5 && S.sel) select(null);
  if (s === 6) { S.playing = !STILL && !Q.has('op'); uiPlay(); }
  tapes.visible = s === 1; tableG.visible = s === 5; cloth.visible = s > 1 || S.dress; figure.visible = blob.visible = s !== 5;
  for (const o of objs) if (o.decor) o.decor.visible = s === 5 || (s === 1 && !S.dress);
  resize(); targets();
  if (garment) {
    const v = viewOf(s), m = camMem[v];
    if (now || v !== viewOf(prev)) flyTo(v === 'sew' ? camForOp(S.op) : m && (v !== 'table' || m.g === S.garment) ? m : camFor(s), now);
    if (s === 5 && prev !== 5 || s === 5 && now) { const p = camMem.figure || camFor(4, Math.max(0.55, pcam.aspect) / 0.55 * 0.78); pcam.position.set(...p.pos); pcontrols.target.set(...p.target); pcontrols.update(); }
    syncMachine(); uiOps();
  }
  if (s !== 7 && s !== 9 && s >= 5) turnG.rotation.y = 0;
  if (s === 8) showDoc();
}
function setOp(i, t) { S.op = clamp(i, 0, garment.ops.length - 1); S.opT = t; S.wait = 0; targets(); syncMachine(); uiOps(); if (S.stage === 6) flyTo(camForOp(S.op)); }

function initUI() {
  // shoes: worn on the full figure at every stage; there is nothing to cut or sew
  const paintShoes = () => { for (const c of $('shoes').querySelectorAll('button')) c.className = c.dataset.shoe === S.shoe ? 'on' : ''; };
  for (const [id, sh] of Object.entries(SHOES)) { const b = document.createElement('button'); b.textContent = sh.name; b.dataset.shoe = id; b.onclick = () => { S.shoe = id; needBody = true; paintShoes(); uiMeasures(); }; $('shoes').appendChild(b); }
  if (!SHOES[S.shoe]) S.shoe = 'none'; paintShoes();
  uiCats(); if (Q.get('tab') === 'categories') setCat(true);
  for (const b of [...$('steps').children, ...$('subt').children, ...$('subtC').children]) b.onclick = () => { if (b.parentNode === $('subtC') && +b.dataset.s === 4) setCat(!!b.dataset.cat); setStage(+b.dataset.s); };
  $('exHtml').onclick = () => saveText(`sewing-factory-${S.garment}.html`, docFile(false), 'text/html');
  $('exMd').onclick = () => saveText(`sewing-factory-${S.garment}.md`, docMD(docModel()), 'text/markdown');
  $('exJson').onclick = () => saveText(`sewing-factory-${S.garment}.json`, docJSON(docModel()), 'application/json');
  $('exPrint').onclick = () => { const w = window.open(URL.createObjectURL(new Blob([docFile(true)], { type: 'text/html' })), '_blank'); if (!w) saveText(`sewing-factory-${S.garment}.html`, docFile(false), 'text/html'); };
  const anyOf = a => a[Math.floor(Math.random() * a.length)];
  // On Cloth → Categories the left and right arrow keys step through the group the garment was picked from, wrapping round at the ends.
  window.addEventListener('keydown', e => {
    if (S.stage !== 4 || !S.cat || !catIds || !catIds.includes(S.garment) || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    const i = catIds.indexOf(S.garment), id = catIds[(i + (e.key === 'ArrowRight' ? 1 : -1) + catIds.length) % catIds.length];
    e.preventDefault(); setGarment(id);
    const b = $('cats').querySelector(`details[open] [data-g="${id}"]`); if (b) b.scrollIntoView({ block: 'nearest' });
  });
  // On Cloth → Lab the space bar is Randomize, whatever has the focus (a slider just moved, or the tab just clicked, which it would
  // otherwise press again: a button is pressed as the key comes up).
  const labSpace = e => S.stage === 4 && !S.cat && e.key === ' ' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
  window.addEventListener('keydown', e => { if (labSpace(e)) { e.preventDefault(); if (!e.repeat) $('rndType').click(); } });
  window.addEventListener('keyup', e => { if (labSpace(e)) e.preventDefault(); });
  // F fills the screen with the view alone: no header, no panel. Esc (or F again) brings them back. The browser's own
  // fullscreen is asked for as well; where it is refused, the view still takes the whole window.
  const wasBare = document.body.classList.contains('bare'); let full = false;
  const setFull = on => { if (on === full) return; full = on; document.body.classList.toggle('bare', on || wasBare);
    try { if (on && !document.fullscreenElement) { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* the window is filled all the same */ }
    resize(); requestAnimationFrame(resize); };
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); setFull(!full); } else if (e.key === 'Escape' && full) { e.preventDefault(); setFull(false); }
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && full) setFull(false); else resize(); });   /* Esc in the browser's fullscreen never reaches the page as a key */
  // Customize: a random cloth, print and colour. About half the time the print is plain, so the cloth itself shows.
  const anyFab = not => { const print = Math.random() < 0.45 ? 'solid' : anyOf(Object.keys(SF.PRINTS).filter(p => p !== 'solid' && !SF.PRINTS[p].place)), c = new THREE.Color().setHSL(Math.random(), 0.35 + 0.5 * Math.random(), 0.3 + 0.4 * Math.random(), THREE.SRGBColorSpace);
    return { cloth: anyOf(Object.keys(SF.CLOTHS).filter(id => id !== not)), print, colour: SF.PRINTS[print].ground || '#' + c.getHexString(THREE.SRGBColorSpace) }; };
  // A fabric for every piece (zips keep their own look). alike: the left and the right piece of a pair share one.
  const eachPiece = (g, alike, fab) => { S.over = {}; const of = {}; for (const p of g.pieces) if (p.spec.kind !== 'zip') { const k = alike ? p.id.replace(/[LR](?=\d*$)/, '') : p.id; S.over[p.id] = of[k] = of[k] || fab(p); } };
  // Lab: another garment, never the one already chosen (SF.labLook). It starts as designed. The temperature T sets how far each change
  // goes: at 0 there are none; at 1 every fit slider lands anywhere in its range and every piece may get its own random fabric. In
  // between, each slider moves a share T of the way to a random value, each either-or option and each part of the fabric (cloth,
  // print, thread) is re-drawn with probability T, and the colour is mixed T of the way to a random one. The other three settings
  // are limits. The far right of the two counts is no limit.
  const LAB = [
    { key: 'temp', label: 'Temperature', min: 0, max: 1, step: 0.05, tip: 'How far each change goes, and how likely it is. 0: the garment as designed. 1: as different as it can be.', fmt: v => v.toFixed(2) },
    { key: 'changes', label: 'Mutations, at most', min: 0, max: LAB_MAX.changes, step: 1, tip: 'How many things may differ from the garment as designed: a fit setting, its cloth, print, colour or thread, or the fabric of one piece', fmt: v => v >= LAB_MAX.changes ? 'no limit' : String(v) },
    { key: 'fabrics', label: 'Fabrics, at most', min: 1, max: LAB_MAX.fabrics, step: 1, tip: 'How many different fabrics the garment may be made of. A garment that needs more by design is passed over.', fmt: v => v >= LAB_MAX.fabrics ? 'no limit' : String(v) },
    { key: 'misfit', label: 'Incompatible fabrics', min: 0, max: 1, step: 0.05, tip: 'How badly a cloth may suit the garment. 0: only its usual cloths. Further right come cloths of another weight or transparency, then ones that stretch too little or are the wrong kind for its seams. 1: any cloth.', fmt: v => v <= 0 ? 'none' : v >= 1 ? 'any cloth' : v.toFixed(2) },
  ];
  for (const d of LAB) { const l = document.createElement('label'); l.className = 'sl'; l.title = d.tip; l.innerHTML = `<span>${d.label}</span><span class="val"></span><input type="range" id="lab-${d.key}" min="${d.min}" max="${d.max}" step="${d.step}">`;
    const inp = l.querySelector('input'), val = l.querySelector('.val'); inp.value = S.lab[d.key]; val.textContent = d.fmt(S.lab[d.key]); inp.oninput = () => { S.lab[d.key] = +inp.value; val.textContent = d.fmt(S.lab[d.key]); saveSettings(); }; $('labP').append(l); }
  $('rndType').onclick = () => {
    const lim = k => S.lab[k] >= LAB_MAX[k] ? Infinity : S.lab[k], L = SF.labPick(S.garment, body, { temp: S.lab.temp, misfit: S.lab.misfit, fabrics: lim('fabrics'), changes: lim('changes') }); if (!L) return;
    setGarment(L.id); S.fit = L.fit; S.fabric = L.fabric; S.over = L.over; S.thread = L.thread; paintLab(L);
  };
  // one fabric for the whole garment
  $('rndFab').onclick = () => { if (S.sel) select(null); setFab(anyFab(S.fabric.cloth)); };
  // a different fabric for every piece (zips keep their own look)
  $('rndEach').onclick = () => { if (S.sel) select(null); eachPiece(garment, false, anyFab); retexture(); };
  $('rndPair').onclick = () => { if (S.sel) select(null); eachPiece(garment, true, anyFab); retexture(); };
  $('cloth').onchange = e => setFab({ cloth: e.target.value });
  $('colour').oninput = e => setFab({ colour: e.target.value });
  const th = e => { S.thread = e.target.value; retexture(); }; $('thread').oninput = th;
  $('dress').checked = S.dress; $('dress').onchange = e => { S.dress = e.target.checked; needBody = true; if (S.stage === 1) setStage(1); };
  $('allBtn').onclick = () => { if (S.sel) select(null); else { S.over = {}; retexture(); } };
  $('play').onclick = () => { if (!S.playing && S.op === garment.ops.length - 1 && S.opT >= 1) setOp(0, 0); S.playing = !S.playing; uiPlay(); };
  $('prev').onclick = () => { S.playing = false; uiPlay(); setOp(S.opT > 0.05 ? S.op : S.op - 1, 0); };
  $('next').onclick = () => { S.playing = false; uiPlay(); if (S.opT < 1) { S.opT = 1; uiOps(); } else setOp(S.op + 1, 0); };
  $('restart').onclick = () => { setOp(0, 0); S.playing = true; uiPlay(); };
  $('lineSpeed').oninput = e => { S.lineSpeed = +e.target.value; $('lineSpeedV').textContent = S.lineSpeed.toFixed(2) + '×'; }; $('lineSpeedV').textContent = '1.00×';
  for (const id of ['mspeed', 'cutaway', 'see', 'below']) $(id).oninput = machineOpts;
  $('teach').oninput = () => { machineOpts(); syncMachine(); };
  $('phPrev').onclick = () => mv && mv.stepPhase(-1); $('phNext').onclick = () => mv && mv.stepPhase(1); $('phRun').onclick = () => mv && mv.setOptions({ paused: false });
  const paintXk = () => { $('xkBones').className = S.xrayKind === 'bones' ? 'on' : ''; $('xkRobot').className = S.xrayKind === 'robot' ? 'on' : ''; };
  for (const [id, kind] of [['xkBones', 'bones'], ['xkRobot', 'robot']]) $(id).onclick = () => { S.xrayKind = kind; S.xray = true; $('xray').checked = true; needBody = true; paintXk(); };
  paintXk();
  $('xray').checked = S.xray; $('xray').oninput = e => { S.xray = e.target.checked; };
  $('turn').oninput = e => (S.turn = e.target.checked);
  $('save').onclick = saveImage;
  // Studio backdrop: a row of backdrops, then three colours, the sliders and a button for another pattern of the same kind.
  const uiBackdrop = () => {
    const st = $('bdStyles'), P = $('bdP'); st.innerHTML = ''; P.innerHTML = ''; applyBackdrop();
    for (const [id, b] of Object.entries(BACKDROPS)) { const bt = document.createElement('button'); bt.textContent = b.name; bt.className = S.backdrop.style === id ? 'on' : ''; bt.onclick = () => { S.backdrop = backdropOf(id); saveSettings(); uiBackdrop(); }; st.appendChild(bt); }
    if (S.backdrop.style === 'none') return;
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '8px'; row.style.flexWrap = 'wrap';
    for (const [k, label] of [['a', 'Cloth'], ['b', 'Mottle'], ['g', 'Light']]) { const pair = document.createElement('label'); pair.style.cssText = 'display:inline-flex;align-items:center;gap:6px;white-space:nowrap;margin-right:10px'; pair.textContent = label; const inp = document.createElement('input'); inp.type = 'color'; inp.value = S.backdrop[k]; inp.oninput = () => { S.backdrop[k] = inp.value; applyBackdrop(); saveSettings(); }; pair.appendChild(inp); row.appendChild(pair); }   // each name stays with its swatch when the row wraps
    P.appendChild(row);
    for (const d of BD_SLIDERS) slider(P, d, () => S.backdrop[d.key], v => { S.backdrop[d.key] = v; applyBackdrop(); saveSettings(); });
    const r2 = document.createElement('div'); r2.className = 'row'; r2.style.marginTop = '6px'; const nb = document.createElement('button'); nb.textContent = 'New pattern'; nb.title = 'Another mottling of the same kind'; nb.onclick = () => { S.backdrop.seed = 1 + Math.floor(Math.random() * 9999); applyBackdrop(); saveSettings(); }; r2.appendChild(nb); P.appendChild(r2);
  };
  uiBackdrop();
  // click a piece on the table
  let down = null;
  canvas.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || S.stage !== 5) return;
    const r = labels.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
    const hit = ray.intersectObjects(objs.filter(o => o.p.spec.kind !== 'zip').map(o => o.mesh), false)[0];
    select(hit ? (S.sel === hit.object.userData.piece ? null : hit.object.userData.piece) : null);
  });
  uiMeasures();
}

