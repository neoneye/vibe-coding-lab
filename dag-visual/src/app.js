(() => {
'use strict';
const C = Core, $ = (s, r = document) => r.querySelector(s);
C.setCatalog(JSON.parse($('#catalog').textContent));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MAC = /Mac/.test(navigator.platform);
const mod = (e) => (MAC ? e.metaKey : e.ctrlKey);

// ---- state ------------------------------------------------------------------------------------
let doc = { blocks: [], view: 0 }, sel = new Set(), docName = 'Untitled';
let undo = [], redo = [], saved = '[]';
const pics = new Map();                       // name -> { blob, ver, url? }
let picVer = 1, rowMode = 1, showAlpha = false, wipe = 0.5;
const one = () => { const id = [...sel].pop(); return id ? C.find(doc, id) : null; };
const viewed = () => C.find(doc, doc.view);

function toast(s, ms = 4500) { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms); }

/** Call after a change is finished: makes it one step of undo. */
function commit() {
  const s = JSON.stringify(doc.blocks);
  if (s !== saved) { undo.push(saved); if (undo.length > 300) undo.shift(); saved = s; redo = []; }
  keep();
  $('#b-undo').disabled = !undo.length; $('#b-redo').disabled = !redo.length;
}
function step(from, to) {
  commit();
  if (!from.length) return;
  to.push(saved);
  saved = from.pop();
  doc.blocks = JSON.parse(saved);
  sel = new Set([...sel].filter((id) => C.find(doc, id)));
  changed(true); keep();
  $('#b-undo').disabled = !undo.length; $('#b-redo').disabled = !redo.length;
}
/** Call after every change, also while a slider is moving. */
function changed(all = false) {
  if (!viewed() && doc.blocks.length) doc.view = (one() || doc.blocks[doc.blocks.length - 1]).id;
  nodes = C.plan(doc, (n) => pics.get(n)?.ver || 0);
  if (all) buildInspector(); else refreshInspector();
  $('#empty').hidden = doc.blocks.length > 0;
  schedule(); paint();
}
function select(ids, look) {
  sel = new Set(ids);
  if (look && sel.size) doc.view = [...sel].pop();
  buildInspector(); schedule(); paint(); keep();
}
function look(id) { doc.view = id; schedule(); paint(); keep(); }

// ---- keeping the document in the browser --------------------------------------------------------
const db = new Promise((ok) => { try { const r = indexedDB.open('dag-visual', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const store = async (mode, f) => { const d = await db; if (!d) return null; return new Promise((ok) => { try { const r = f(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } }); };
const usedPics = () => new Set(doc.blocks.filter((b) => b.uid === C.PHOTO).map((b) => b.p[1000]));
function keep() {
  clearTimeout(keep.t);
  keep.t = setTimeout(() => {
    const u = usedPics();
    store('readwrite', (s) => s.put({ doc: C.clone(doc), name: docName, pics: [...pics].filter(([n, p]) => u.has(n) && !p.builtin).map(([n, p]) => [n, p.blob]) }, 'now'));
  }, 400);
}

// ---- the engine ---------------------------------------------------------------------------------
let nodes = new Map(), worker = null, ready = false, busy = false, dirty = false, jobId = 0, waitingSince = 0;
const facts = new Map(), thumbs = new Map(), views = new Map();
const STRIP = 300, GRID = 120;
const keyOf = (id) => nodes.get(id)?.key;
function factOf(b) { const n = nodes.get(b.id); if (!n) return {}; return n.error ? { err: n.error, waits: n.waits } : facts.get(n.key) || {}; }
function problem(b) {
  const f = factOf(b);
  if (!f.err || !f.at) return f.err || '';
  const src = doc.blocks.find((o) => keyOf(o.id) === f.at);
  return src ? `Waits for ${C.name(src)}: ${f.err}` : f.err;
}
function startWorker() {
  const url = URL.createObjectURL(new Blob([$('#worker-code').textContent], { type: 'text/javascript' }));
  worker = new Worker(url);
  worker.onerror = (e) => toast(`The image engine stopped: ${e.message}`, 1e6);
  worker.onmessage = ({ data: m }) => {
    if (m.t === 'ready') { ready = true; showGpu(m.gpu); dirty = true; pump(); }
    else if (m.t === 'node') { facts.set(m.key, m); if (m.err) { refreshNotes(); drawView(); } paint(); }
    else if (m.t === 'view') {
      views.delete(m.key);
      views.set(m.key, { w: m.w, h: m.h, kind: m.kind, sub: m.sub, px: new Uint8ClampedArray(m.data) });
      while (views.size > 4) views.delete(views.keys().next().value);
      drawView();
    } else if (m.t === 'thumb') {
      const cv = el('canvas', { width: m.w, height: m.h });
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(m.data), m.w, m.h), 0, 0);
      const size = wantSize.get(m.key) || GRID;
      thumbs.delete(m.key); thumbs.set(m.key, { cv, size });
      if (thumbs.size > 500) { const now = new Set([...nodes.values()].map((n) => n.key)); for (const k of thumbs.keys()) { if (thumbs.size <= 400) break; if (!now.has(k)) thumbs.delete(k); } }
      paint(); paintStrip();
    } else if (m.t === 'mark') { busy = false; $('#state').textContent = `${Math.round(performance.now() - waitingSince)} ms`; paintStrip(); refreshNotes(); drawView(); pump(); }
    else if (m.t === 'gpu') { showGpu(m.on, m.why); if (!m.why) { facts.clear(); thumbs.clear(); views.clear(); busy = false; dirty = true; pump(); } }
    else if (m.t === 'done') idle = true;
  };
  const b64 = globalThis.ENGINE_WASM_BASE64, bin = atob(b64), a = new Uint8Array(bin.length);
  for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
  worker.postMessage({ t: 'init', wasm: a.buffer, gpu: useGpu, names: [...C.defs.values()].map((d) => [d.u, d.n]) }, [a.buffer]);
}
let idle = true, useGpu = true;
try { useGpu = localStorage.getItem('dag-visual-gpu') !== 'off'; } catch { /* no storage */ }
function showGpu(on, why) { useGpu = on; $('#b-gpu').setAttribute('aria-pressed', on); if (why) toast('The graphics card refused a shader, so the processor does everything now.'); }

const wantSize = new Map();
function schedule() { if (!dirty) { dirty = true; queueMicrotask(pump); } }
function chain() {
  const s = one(), v = viewed();
  if (!s || C.isNumber(s)) {
    if (!s || !v) return { ins: [], list: v ? C.between(doc, v, v) : [] };
    // A number: everything it drives, on the way to the viewed block.
    const first = doc.blocks.filter((b) => b.k && Object.values(b.k).some((l) => l.from === s.id || (C.find(doc, l.from) && C.upstream(doc, C.find(doc, l.from)).has(s.id))));
    const seen = new Set(), list = [];
    for (const b of first) for (const o of C.between(doc, b, v)) if (!seen.has(o.id)) { seen.add(o.id); list.push(o); }
    const topo = C.between(doc, v, v).length ? list.sort((a, b) => a.y - b.y) : list;
    return { ins: [], list: topo, driven: true };
  }
  const r = C.rows(doc), ins = C.sources(doc, s, r).filter((o) => !C.isNumber(o));
  let list = v ? C.between(doc, s, v) : [];
  let apart = false;
  if (!list.length) { apart = true; const d = C.downstream(doc, s); list = doc.blocks.filter((b) => d.has(b.id)).sort((a, b) => a.y - b.y || a.x - b.x).slice(0, 16); }
  return { ins, list, apart };
}
let compareWith = '';
function compareBlock() {
  const v = viewed();
  if (!v || !compareWith) return null;
  if (compareWith === 'sel') return one();
  const up = C.upstream(doc, v), r = C.rows(doc);
  const roots = doc.blocks.filter((b) => up.has(b.id) && !C.isNumber(b) && !C.sources(doc, b, r).filter((o) => !C.isNumber(o)).length);
  return roots.find((b) => b.uid === C.PHOTO) || roots.sort((a, b) => a.y - b.y || a.x - b.x)[0] || null;
}
function pump() {
  if (!ready || busy || !dirty) return;
  dirty = false;
  const urgent = [], later = [], asked = new Set();
  const want = (b, size, list) => {
    const k = b && keyOf(b.id);
    if (!k || asked.has(k)) return;
    const have = thumbs.get(k);
    if ((have && have.size >= size) || (facts.get(k)?.err)) return;
    asked.add(k); wantSize.set(k, size);
    list.push({ t: 'thumb', key: k, w: Math.round(size * 1.6), h: size, opaque: !showAlpha });
  };
  for (const b of [viewed(), compareBlock()]) { const k = b && keyOf(b.id); if (k && !views.has(k) && !facts.get(k)?.err && !urgent.some((w) => w.key === k)) urgent.push({ t: 'view', key: k }); }
  const c = chain();
  for (const b of [...c.list, ...c.ins]) want(b, STRIP, urgent);
  for (const b of doc.blocks) if (onScreen(b)) want(b, GRID, later);
  paintStrip();
  if (!urgent.length && !later.length) return;
  if (urgent.length) { busy = true; waitingSince = performance.now(); }
  const wants = [...urgent, ...(urgent.length ? [{ t: 'mark' }] : []), ...later];
  const s = one(), hold = s ? (nodes.get(s.id)?.inputs || []) : [];
  const list = C.order(nodes, [...new Set(wants.map((w) => w.key).filter(Boolean))]);
  worker.postMessage({ t: 'job', id: ++jobId, wants, hold, nodes: list.map(({ key, uid, words, inputs, text }) => ({ key, uid, words, inputs, text })) });
}

// ---- pictures -----------------------------------------------------------------------------------
function setPic(name, blob, builtin = false) {
  const ver = picVer++;
  pics.set(name, { blob, ver, builtin });
  worker.postMessage({ t: 'photo', name, blob });
}
const sameBlob = async (a, b) => { if (a.size !== b.size) return false; const [x, y] = (await Promise.all([a.arrayBuffer(), b.arrayBuffer()])).map((z) => new Uint8Array(z)); return x.every((v, i) => v === y[i]); };
/** Adds a picture. A block that already asks for this file name gets it; otherwise a Photo block is made. */
async function addPicture(blob, name, target, at) {
  name = (name || 'picture').split('/').pop();
  const waiting = doc.blocks.find((b) => b.uid === C.PHOTO && b.p[1000] === name && !pics.has(name));
  if (pics.has(name) && !(await sameBlob(pics.get(name).blob, blob))) {
    const m = /^(.*?)(\.[^.]*)?$/.exec(name); let i = 2;
    while (pics.has(`${m[1]} ${i}${m[2] || ''}`)) i++;
    name = `${m[1]} ${i}${m[2] || ''}`;
  }
  if (!pics.has(name)) setPic(name, blob);
  if (waiting && !target) select([waiting.id]);
  else if (target) { target.p[1000] = name; select([target.id]); }
  else {
    const spot = at && C.isFree(doc, [{ ...at, w: 4 }]) ? at : freeSpot(4);
    const b = C.makeBlock(doc, C.PHOTO, spot.x, spot.y, 4, { 1000: name, 1001: 1280 });
    doc.blocks.push(b);
    select([b.id], true); reveal(b);
  }
  changed(true); commit();
}

// ---- placing blocks -----------------------------------------------------------------------------
/** A place where a block of width w touches nothing, near the top right of the selection. */
function freeSpot(w, y = null) {
  const s = one(), y0 = y ?? (s ? Math.min(...doc.blocks.filter((b) => C.upstream(doc, s).has(b.id)).map((b) => b.y)) : 2);
  for (let x = s ? s.x + s.w + 1 : 2; ; x++) if (C.isFree(doc, [-1, 0, 1].map((d) => ({ x: Math.max(0, x - 1), y: Math.max(0, y0 + d), w: w + 2 })))) return { x, y: y0 };
}
function addBlock(uid, at = null) {
  const d = C.defs.get(uid), s = one(), wasView = s && doc.view === s.id;
  let b;
  if (at) {
    const on = doc.blocks.find((o) => o.y === at.y && at.x >= o.x && at.x < o.x + o.w);
    if (on && d.in?.[1] !== 0) b = C.insertBelow(doc, on, uid);
    else { b = C.makeBlock(doc, uid, at.x, at.y, at.w || 3); while (b.w > 1 && !C.isFree(doc, [b])) b.w--; if (!C.isFree(doc, [b])) return null; doc.blocks.push(b); }
  } else if (s && d.kind !== 'number' && !C.isNumber(s) && d.in[1] > 0) b = C.insertBelow(doc, s, uid);
  else if (s && d.kind === 'number' && C.isNumber(s) && uid !== 60001 && uid !== 60005) b = C.insertBelow(doc, s, uid);
  else if (s && d.kind !== 'number' && !C.isNumber(s) && d.in[1] === 0) {
    // A block that makes a picture goes right beside the selected one, so the two can feed the same block below.
    const x = s.x + s.w;
    b = C.makeBlock(doc, uid, x, s.y, 3);
    if (!C.isFree(doc, [b])) Object.assign(b, freeSpot(3, s.y));
    doc.blocks.push(b);
  } else { b = C.makeBlock(doc, uid, 0, 0, 3); Object.assign(b, freeSpot(3)); doc.blocks.push(b); }
  if ((d.n === 'meta_outlet' || d.n === 'meta_inlet')) b.p[1000] = nameLink(d.n);
  select([b.id], (wasView && !C.isNumber(b)) || doc.blocks.length === 1);
  changed(true); commit(); reveal(b);
  return b;
}
function nameLink(kind) {
  const outs = doc.blocks.filter((b) => b.uid === C.OUTLET).map((b) => b.p[1000]), ins = doc.blocks.filter((b) => b.uid === C.INLET).map((b) => b.p[1000]);
  const loose = kind === 'meta_inlet' ? outs[outs.length - 1] : ins.find((n) => n && !outs.includes(n));
  if (loose) return loose;
  let i = 1; while (outs.includes(`link ${i}`) || ins.includes(`link ${i}`)) i++;
  return `link ${i}`;
}
function remove(keepGap) {
  if (!sel.size) return;
  const ids = [...sel], first = C.find(doc, ids[0]);
  const next = ids.length === 1 ? C.producers(doc, first)[0] || C.consumers(doc, first)[0] : null;
  const wasView = ids.includes(doc.view);
  if (ids.length === 1 && !keepGap) C.removeAndClose(doc, first);
  else doc.blocks = doc.blocks.filter((b) => !sel.has(b.id));
  sel = new Set(next && C.find(doc, next.id) ? [next.id] : []);
  if (wasView && sel.size) doc.view = [...sel][0];
  changed(true); commit();
}
function pasteBlocks(list, at) {
  const mx = Math.min(...list.map((b) => b.x)), my = Math.min(...list.map((b) => b.y));
  const s = one();
  let base = at || (s ? { x: s.x + s.w + 1, y: my } : { x: mx, y: my });
  for (let t = 0; t < 400; t++) {
    const put = list.map((b) => ({ ...b, x: b.x - mx + base.x, y: b.y - my + base.y }));
    if (C.isFree(doc, put)) {
      const ids = new Map();
      for (const b of put) { const old = b.id, n = C.makeBlock(doc, b.uid, b.x, b.y, b.w, b.p); if (b.label) n.label = b.label; if (b.k) n.k = C.clone(b.k); ids.set(old, n.id); doc.blocks.push(n); }
      for (const id of ids.values()) { const b = C.find(doc, id); if (b.k) for (const [i, l] of Object.entries(b.k)) { if (ids.has(l.from)) l.from = ids.get(l.from); else if (!C.find(doc, l.from)) delete b.k[i]; } }
      select([...ids.values()]); changed(true); commit(); reveal(one());
      return;
    }
    base = { x: base.x + 1, y: base.y };
  }
}

// ---- the grid -----------------------------------------------------------------------------------
const gc = $('#grid'), g = gc.getContext('2d');
const cam = { x: -20, y: -20, z: 1 };
const RH = () => [30, 46, 70][rowMode], CW = 40;
const px = (b) => ({ x: (b.x * CW) * cam.z - cam.x, y: (b.y * RH()) * cam.z - cam.y, w: b.w * CW * cam.z, h: RH() * cam.z });
const cellAt = (mx, my) => ({ x: Math.floor((mx + cam.x) / (CW * cam.z)), y: Math.floor((my + cam.y) / (RH() * cam.z)) });
const onScreen = (b) => { const r = px(b); return r.x + r.w > -50 && r.y + r.h > -50 && r.x < gc.clientWidth + 50 && r.y < gc.clientHeight + 50; };
let drag = null, painting = false, preview = null;
function fit(cv) { const d = devicePixelRatio || 1, w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return d; }
function paint() { if (!painting) { painting = true; requestAnimationFrame(() => { painting = false; drawGrid(); }); } }
const FILL = { bitmap: '#d4d4d1', vector: '#c2d2e3', mesh: '#d6c8e1', wiring: '#b4b4b4', number: '#e6d9ae' };
const short = (v) => (Number.isFinite(v) ? String(+v.toFixed(Math.abs(v) < 10 ? 2 : 1)) : '–');
function clipText(s, w) { if (g.measureText(s).width <= w) return s; let n = s.length; while (n > 1 && g.measureText(s.slice(0, n) + '…').width > w) n--; return n > 1 ? s.slice(0, n) + '…' : ''; }
function drawBlock(b, r, look) {
  const z = cam.z, f = factOf(b), d = C.def(b), bad = f.err && !f.waits && !f.at;
  g.globalAlpha = look.ghost ? 0.75 : 1;
  g.fillStyle = look.bad ? '#d98b80' : FILL[d.kind];
  g.beginPath(); g.roundRect(r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5, 3 * z); g.fill();
  g.fillStyle = '#0003'; g.fillRect(r.x + 2, r.y + r.h - 2.5, r.w - 4, 1.5);
  const pad = 4 * z, th = r.h - 2 * pad, t = thumbs.get(keyOf(b.id));
  let left = r.x + pad;
  if (!C.isNumber(b)) {
    const tw = Math.min(r.w - 2 * pad, th * 1.25);
    if (t) {
      const k = Math.max(tw / t.cv.width, th / t.cv.height), sw = tw / k, sh = th / k;
      g.imageSmoothingQuality = 'high';
      if (showAlpha || d.kind !== 'bitmap') { g.fillStyle = '#8a8a8a'; g.fillRect(left, r.y + pad, tw, th); }
      g.drawImage(t.cv, (t.cv.width - sw) / 2, (t.cv.height - sh) / 2, sw, sh, left, r.y + pad, tw, th);
    } else { g.fillStyle = '#0002'; g.fillRect(left, r.y + pad, tw, th); }
    left += tw + 6 * z;
  }
  const room = r.x + r.w - pad - left - (doc.view === b.id ? 12 * z : 0);
  if (room > 12 * z) {
    g.fillStyle = f.err ? '#a11c0c' : '#1d1d1d';
    g.font = `${b.uid === C.PASS ? '' : '600 '}${12.5 * z}px system-ui, sans-serif`; g.textBaseline = 'middle';
    const two = rowMode > 0 && z > 0.6;
    g.fillText(clipText(C.name(b), room), left, r.y + r.h * (two ? 0.36 : 0.52));
    if (two) {
      g.font = `${11 * z}px system-ui, sans-serif`;
      g.fillStyle = bad ? '#a11c0c' : '#5c5c5a';
      const sub = C.isNumber(b) ? short(C.numberOf(doc, b.id)) : f.err ? (bad ? 'needs attention' : 'waits') : f.ms >= 0.5 && d.kind !== 'wiring' ? `${Math.round(f.ms)} ms` : '';
      g.fillText(clipText(sub, room), left, r.y + r.h * 0.68);
    }
  }
  if (bad) { g.fillStyle = '#d3301c'; g.beginPath(); g.moveTo(r.x + 1, r.y + 1); g.lineTo(r.x + 13 * z, r.y + 1); g.lineTo(r.x + 1, r.y + 13 * z); g.fill(); }
  if (doc.view === b.id) { const s = 5.5 * z, cx = r.x + r.w - pad - s, cy = r.y + r.h / 2; g.fillStyle = '#1c7a32'; g.beginPath(); g.moveTo(cx - s * 0.7, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx - s * 0.7, cy + s); g.fill(); }
  if (sel.has(b.id)) { g.strokeStyle = '#ffb52e'; g.lineWidth = 3; g.beginPath(); g.roundRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3, 3 * z); g.stroke(); }
  g.globalAlpha = 1;
}
function curve(a, b, color) {
  const A = px(a), B = px(b);
  g.strokeStyle = color; g.lineWidth = 2; g.setLineDash([5, 4]);
  g.beginPath();
  const side = A.x >= B.x + B.w ? 1 : A.x + A.w <= B.x ? -1 : 0;
  if (side) { // beside each other: from edge to edge, so the line keeps clear of the names
    const x0 = side > 0 ? A.x : A.x + A.w, x1 = side > 0 ? B.x + B.w : B.x, y0 = A.y + A.h / 2, y1 = B.y + B.h / 2, k = Math.max(20, Math.abs(x0 - x1) / 2) * side;
    g.moveTo(x0, y0); g.bezierCurveTo(x0 - k, y0, x1 + k, y1, x1, y1);
  } else { const x0 = A.x + A.w / 2, x1 = B.x + B.w / 2, y0 = A.y + A.h, y1 = B.y; g.moveTo(x0, y0); g.bezierCurveTo(x0, y0 + 40, x1, y1 - 40, x1, y1); }
  g.stroke(); g.setLineDash([]);
}
function drawGrid() {
  const dpr = fit(gc), W = gc.clientWidth, H = gc.clientHeight;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#3d3d3d'; g.fillRect(0, 0, W, H);
  const cw = CW * cam.z, rh = RH() * cam.z;
  g.strokeStyle = '#4a4a4a'; g.lineWidth = 1; g.beginPath();
  for (let x = Math.max(0, Math.ceil(cam.x / cw)) * cw - cam.x; x < W; x += cw) { g.moveTo(Math.round(x) + 0.5, Math.max(0, -cam.y)); g.lineTo(Math.round(x) + 0.5, H); }
  for (let y = Math.max(0, Math.ceil(cam.y / rh)) * rh - cam.y; y < H; y += rh) { g.moveTo(Math.max(0, -cam.x), Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); }
  g.stroke();
  const moving = drag && (drag.t === 'move' || drag.t === 'size') && drag.on ? drag : null;
  for (const b of doc.blocks) if (onScreen(b) && !(moving && !moving.copy && moving.ids.has(b.id))) drawBlock(b, px(b), {});
  // small triangles show what flows into what
  const r = C.rows(doc), s = one(), down = s ? C.downstream(doc, s) : new Set();
  if (!moving) for (const b of doc.blocks) for (const p of C.producers(doc, b, r)) {
    if (C.isNumber(p) !== C.isNumber(b)) continue;
    const x = ((Math.max(p.x, b.x) + Math.min(p.x + p.w, b.x + b.w)) / 2) * CW * cam.z - cam.x, y = b.y * rh - cam.y, k = 5 * cam.z;
    g.fillStyle = down.has(p.id) && down.has(b.id) ? '#e08f00' : '#4c4c4c';
    g.beginPath(); g.moveTo(x - k, y - k * 0.6); g.lineTo(x + k, y - k * 0.6); g.lineTo(x, y + k * 0.7); g.fill();
  }
  for (const b of doc.blocks) {
    if (b.k) for (const l of Object.values(b.k)) { const n = C.find(doc, l.from); if (n && (sel.has(n.id) || sel.has(b.id))) curve(n, b, '#e8d489'); }
    if (b.uid === C.INLET) for (const o of C.sources(doc, b, r)) if (sel.has(o.id) || sel.has(b.id)) curve(o, b, '#ffffff');
  }
  if (moving) for (const b of moving.now) drawBlock({ ...C.find(doc, b.id), ...b }, px(b), { ghost: true, bad: !moving.ok });
  if (drag?.t === 'lasso') { const x = Math.min(drag.x0, drag.x), y = Math.min(drag.y0, drag.y), w = Math.abs(drag.x - drag.x0), h = Math.abs(drag.y - drag.y0); g.fillStyle = '#ffb52e22'; g.strokeStyle = '#ffb52e'; g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); }
  if (preview) { const q = px(preview); g.fillStyle = preview.ok ? '#ffb52e55' : '#d3301c55'; g.fillRect(q.x, q.y, q.w, q.h); }
}
function reveal(b) {
  if (!b) return;
  const r = px(b), W = gc.clientWidth, H = gc.clientHeight, m = 30;
  if (r.x < m) cam.x += r.x - m; else if (r.x + r.w > W - m) cam.x += r.x + r.w - W + m;
  if (r.y < m) cam.y += r.y - m; else if (r.y + r.h > H - 60) cam.y += r.y + r.h - H + 60;
  paint();
}
function showAll() {
  if (!doc.blocks.length) { cam.x = cam.y = -20; cam.z = 1; paint(); return; }
  const x0 = Math.min(...doc.blocks.map((b) => b.x)) * CW, y0 = Math.min(...doc.blocks.map((b) => b.y)) * RH();
  const x1 = Math.max(...doc.blocks.map((b) => b.x + b.w)) * CW, y1 = Math.max(...doc.blocks.map((b) => b.y + 1)) * RH();
  const W = gc.clientWidth, H = gc.clientHeight;
  cam.z = clamp(Math.min((W - 50) / (x1 - x0), (H - 80) / (y1 - y0)), 0.25, 1.15);
  cam.x = (x0 + x1) / 2 * cam.z - W / 2;
  cam.y = Math.min(y0 * cam.z - 25, (y0 + y1) / 2 * cam.z - H / 2 + 10);
  if ((y1 - y0) * cam.z < H - 80) cam.y = y0 * cam.z - 25;
  schedule(); paint();
}
const hit = (mx, my) => { const c = cellAt(mx, my); return doc.blocks.find((b) => b.y === c.y && c.x >= b.x && c.x < b.x + b.w); };
const edge = (b, mx) => { const r = px(b), k = Math.min(8, r.w / 4); return mx < r.x + k ? -1 : mx > r.x + r.w - k ? 1 : 0; };
let space = false;
const pos = (e, cv) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

gc.addEventListener('pointerdown', (e) => {
  gc.focus({ preventScroll: true });
  const [mx, my] = pos(e, gc), b = hit(mx, my);
  gc.setPointerCapture(e.pointerId);
  if (e.button === 1 || space) { drag = { t: 'pan', x: mx, y: my }; return; }
  if (e.button !== 0) return;
  if (!b) { if (!e.shiftKey && sel.size) select([]); drag = { t: 'lasso', x0: mx, y0: my, x: mx, y: my, had: new Set(sel) }; return; }
  if (e.shiftKey) { const s = new Set(sel); if (s.has(b.id)) s.delete(b.id); else s.add(b.id); select(s); return; }
  if (!sel.has(b.id)) select([b.id]); else if (one() !== b) { sel.delete(b.id); sel.add(b.id); buildInspector(); schedule(); paint(); }
  const side = edge(b, mx);
  drag = side && !e.altKey ? { t: 'size', side, ids: new Set([b.id]), x: mx, y: my } : { t: 'move', ids: new Set(sel), x: mx, y: my, copy: e.altKey, only: b.id };
});
gc.addEventListener('pointermove', (e) => {
  const [mx, my] = pos(e, gc);
  if (!drag) { const b = hit(mx, my); gc.style.cursor = space ? 'grab' : b ? (edge(b, mx) ? 'ew-resize' : 'default') : 'crosshair'; if (b) hint(C.def(b), problem(b)); return; }
  if (drag.t === 'pan') { cam.x -= mx - drag.x; cam.y -= my - drag.y; drag.x = mx; drag.y = my; paint(); schedule(); return; }
  if (drag.t === 'lasso') {
    drag.x = mx; drag.y = my;
    const x0 = Math.min(drag.x0, mx), x1 = Math.max(drag.x0, mx), y0 = Math.min(drag.y0, my), y1 = Math.max(drag.y0, my);
    sel = new Set([...drag.had, ...doc.blocks.filter((b) => { const r = px(b); return r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0; }).map((b) => b.id)]);
    paint(); return;
  }
  if (!drag.on && Math.hypot(mx - drag.x, my - drag.y) < 5) return;
  drag.on = true;
  const dx = Math.round((mx - drag.x) / (CW * cam.z)), dy = Math.round((my - drag.y) / (RH() * cam.z));
  drag.now = doc.blocks.filter((b) => drag.ids.has(b.id)).map((b) => {
    if (drag.t === 'move') return { id: b.id, x: b.x + dx, y: b.y + dy, w: b.w };
    if (drag.side > 0) return { id: b.id, x: b.x, y: b.y, w: Math.max(1, b.w + dx) };
    const d = Math.min(b.w - 1, dx); return { id: b.id, x: b.x + d, y: b.y, w: b.w - d };
  });
  drag.ok = C.isFree(doc, drag.now, drag.copy ? new Set() : drag.ids);
  paint();
});
gc.addEventListener('pointerup', () => {
  const d = drag; drag = null;
  if (!d) return;
  if (d.t === 'lasso') { buildInspector(); schedule(); }
  if (d.on && d.ok) {
    if (d.copy) pasteBlocks(doc.blocks.filter((b) => d.ids.has(b.id)).map((b) => ({ ...C.clone(b) })), { x: Math.min(...d.now.map((b) => b.x)), y: Math.min(...d.now.map((b) => b.y)) });
    else { for (const n of d.now) Object.assign(C.find(doc, n.id), n); changed(); commit(); }
  } else if (!d.on && d.t === 'move' && d.ids.size > 1) select([d.only]);
  paint();
});
gc.addEventListener('pointercancel', () => { drag = null; paint(); });
gc.addEventListener('dblclick', (e) => {
  const [mx, my] = pos(e, gc), b = hit(mx, my);
  if (!b) quick(e.clientX, e.clientY, cellAt(mx, my));
  else if (!C.isNumber(b)) look(b.id);
});
gc.addEventListener('wheel', (e) => {
  e.preventDefault();
  const [mx, my] = pos(e, gc), k = e.deltaMode ? 24 : 1;
  if (e.ctrlKey || e.metaKey) { const z = clamp(cam.z * Math.exp(-e.deltaY * k * 0.004), 0.25, 3), f = z / cam.z; cam.x = (cam.x + mx) * f - mx; cam.y = (cam.y + my) * f - my; cam.z = z; }
  else { cam.x += (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; cam.y += (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; }
  paint(); schedule();
}, { passive: false });

// ---- the list of blocks ---------------------------------------------------------------------------
const CATS = C.CATEGORIES;
function hint(d, bad) { const h = $('#hint'); if (hint.d === d && hint.bad === bad) return; hint.d = d; hint.bad = bad; h.replaceChildren(el('b', { textContent: d.l }), bad || d.d); }
function find(q) {
  q = q.trim().toLowerCase();
  const all = [...C.defs.values()], score = (d) => { const l = d.l.toLowerCase(); return (l === q ? 0 : l.startsWith(q) ? 1 : l.includes(q) ? 2 : d.d.toLowerCase().includes(q) ? 3 : (CATS.find((c) => c[1].includes(d.n))?.[0].toLowerCase().includes(q) ? 4 : 9)) + (d.old ? 0.5 : 0); };
  return all.map((d) => [score(d), d]).filter((a) => a[0] < 9).sort((a, b) => a[0] - b[0] || a[1].l.localeCompare(b[1].l)).map((a) => a[1]);
}
function kindName(d) { return d.old ? `${d.l} (older)` : d.kind === 'vector' || d.kind === 'mesh' ? `${d.l} · ${d.kind}` : d.l; }
function blockButton(d) {
  const b = el('button', { textContent: d.l, className: d.kind });
  b.onpointerenter = () => hint(d); b.onfocus = () => hint(d);
  b.onpointerdown = (e) => {
    if (e.button) return;
    const gh = $('#ghost'), x0 = e.clientX, y0 = e.clientY; let on = false, cell = null;
    b.setPointerCapture(e.pointerId);
    const mv = (m) => {
      if (!on && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      on = true; gh.hidden = false; gh.textContent = d.l; gh.style.left = `${m.clientX + 10}px`; gh.style.top = `${m.clientY + 8}px`;
      const r = gc.getBoundingClientRect(), inside = m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom;
      cell = inside ? cellAt(m.clientX - r.left, m.clientY - r.top) : null;
      const onto = cell && hit(m.clientX - r.left, m.clientY - r.top);
      preview = cell && (onto ? { x: onto.x, y: onto.y + 0.8, w: onto.w, ok: true } : { ...cell, w: 3, ok: cell.x >= 0 && cell.y >= 0 });
      if (preview && !onto) while (preview.w > 1 && !C.isFree(doc, [preview])) preview.w--;
      paint();
    };
    const up = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; gh.hidden = true; preview = null; if (on) { b.dragged = true; setTimeout(() => { b.dragged = false; }); if (cell && cell.x >= 0 && cell.y >= 0) addBlock(d.u, cell); } paint(); };
    b.onpointermove = mv; b.onpointerup = up; b.onpointercancel = () => { on = false; up(); };
  };
  b.onclick = () => { if (!b.dragged) addBlock(d.u); };
  return b;
}
let openKinds = new Set(CATS.slice(0, 5).map((c) => c[0]));
function buildPalette() {
  const q = $('#find').value, box = $('#kinds');
  if (q.trim()) { box.replaceChildren(el('div', { className: 'items', style: 'grid-template-columns:1fr' }, ...find(q).map((d) => { const b = blockButton(d); b.textContent = kindName(d); return b; }))); return; }
  box.replaceChildren(...CATS.flatMap(([title, names]) => {
    const open = openKinds.has(title), items = el('div', { className: 'items', hidden: !open }, ...names.map((n) => [...C.defs.values()].find((d) => d.n === n)).filter(Boolean).map(blockButton));
    const t = el('button', { textContent: title, onclick: () => { if (openKinds.has(title)) openKinds.delete(title); else openKinds.add(title); items.hidden = !openKinds.has(title); t.setAttribute('aria-expanded', !items.hidden); } });
    t.setAttribute('aria-expanded', open);
    return [el('h2', {}, t), items];
  }));
}
$('#find').oninput = buildPalette;
$('#find').onkeydown = (e) => { if (e.key === 'Enter') { const d = find(e.target.value)[0]; if (d && e.target.value.trim()) { addBlock(d.u); e.target.value = ''; buildPalette(); gc.focus(); } } if (e.key === 'Escape') { e.target.value = ''; buildPalette(); gc.focus(); } };

function quick(x, y, cell) {
  const q = $('#quick'), inp = $('input', q), list = $('.list', q); let at = 0, found = [];
  const close = () => { q.hidden = true; removeEventListener('pointerdown', out, true); gc.focus(); };
  const out = (e) => { if (!q.contains(e.target)) close(); };
  const go = (d) => { close(); addBlock(d.u, cell); };
  const show = () => { found = (inp.value.trim() ? find(inp.value) : [...C.defs.values()].filter((d) => !d.old)).slice(0, 60); at = clamp(at, 0, Math.max(0, found.length - 1)); list.replaceChildren(...found.map((d, i) => el('button', { className: i === at ? 'on' : '', onclick: () => go(d) }, kindName(d), el('small', { textContent: d.d })))); $('.on', list)?.scrollIntoView({ block: 'nearest' }); };
  inp.value = ''; q.hidden = false; q.style.left = `${clamp(x, 8, innerWidth - 340)}px`; q.style.top = `${clamp(y, 8, innerHeight - 360)}px`;
  inp.oninput = () => { at = 0; show(); };
  inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'ArrowDown') { at++; show(); e.preventDefault(); } else if (e.key === 'ArrowUp') { at--; show(); e.preventDefault(); } else if (e.key === 'Enter') { if (found[at]) go(found[at]); e.preventDefault(); } else if (e.key === 'Escape' || e.key === 'Tab') { close(); e.preventDefault(); } };
  show(); inp.focus(); addEventListener('pointerdown', out, true);
}

// ---- settings -------------------------------------------------------------------------------------
let rowsShown = [], notesBox = null, inspecting = null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function setP(b, q, v) { if (same(v, q.v)) delete b.p[q.i]; else b.p[q.i] = v; changed(); }
function refreshInspector() { for (const r of rowsShown) r(); refreshNotes(); }
function refreshNotes() {
  const b = one();
  if (!b || !notesBox || inspecting !== b.id) return;
  const bad = problem(b), f = factOf(b), warn = !bad && f.warn, notes = [];
  if (bad) notes.push(el('div', { className: 'note bad', textContent: bad }));
  if (warn) notes.push(...warn.split('\n').map((s) => el('div', { className: 'note', textContent: s })));
  notesBox.replaceChildren(...notes);
}
function menu(x, y, items) {
  $('.menu')?.remove();
  const m = el('div', { className: 'pop menu' }, ...items.map(([t, f]) => el('button', { textContent: t, onclick: () => { m.remove(); f(); } })));
  document.body.append(m);
  m.style.left = `${clamp(x, 6, innerWidth - m.offsetWidth - 6)}px`; m.style.top = `${clamp(y, 6, innerHeight - m.offsetHeight - 6)}px`;
  const out = (e) => { if (!m.contains(e.target)) { m.remove(); removeEventListener('pointerdown', out, true); } };
  addEventListener('pointerdown', out, true);
}
function follow(b, q, e) {
  const l = b.k?.[q.i], list = doc.blocks.filter((o) => C.isNumber(o) && o.id !== b.id && !C.upstream(doc, o).has(b.id));
  const set = (from, raw) => { (b.k ||= {})[q.i] = raw ? { from, raw: true } : { from }; changed(true); commit(); };
  const items = [];
  if (l) items.push(['Stop following', () => { const v = C.param(doc, b, q); delete b.k[q.i]; if (!Object.keys(b.k).length) delete b.k; setP(b, q, v); changed(true); commit(); }]);
  if (l && C.find(doc, l.from)?.uid === 60001) items.push([l.raw ? 'Stretch the number to this slider\'s range' : 'Use the exact value of the number', () => set(l.from, !l.raw)]);
  for (const o of list) if (o.id !== l?.from) items.push([`Follow ${C.name(o)} (${short(C.numberOf(doc, o.id))})`, () => set(o.id)]);
  items.push(['Follow a new Number block', () => {
    const v = C.param(doc, b, q), mx = Math.max(...doc.blocks.map((o) => o.x + o.w)), my = Math.min(...doc.blocks.map((o) => o.y));
    const n = C.makeBlock(doc, 60001, mx + 1, my, 3, {}); while (!C.isFree(doc, [n])) n.y++;
    while (doc.blocks.some((o) => Math.abs(o.y - n.y) <= 1 && o.x < n.x + n.w + 1 && n.x < o.x + o.w + 1)) n.y += 2;
    n.label = q.n; n.p[1] = 100 * (v - q.lo) / (q.hi - q.lo); doc.blocks.push(n); set(n.id);
    toast(`A Number block called ${q.n} now moves this slider. Select it to change the value, or let other sliders follow it too.`, 6000);
  }]);
  menu(e.clientX, e.clientY, items);
}
function numberRow(b, q0) {
  // The slider of a Number block runs between its own Lowest and Highest.
  const own = b.uid === 60001 && q0.i === 1, end = (i) => C.param(doc, b, C.def(b).p.find((p) => p.i === i));
  const q = own ? { ...q0 } : q0;
  if (own) Object.defineProperties(q, { lo: { get: () => Math.min(end(2), end(3)) }, hi: { get: () => Math.max(end(2), end(3)) } });
  const S = () => q.hi - q.lo || 1, int = q.t === 'i';
  const lab = el('label', { textContent: q.n, title: q.x || '' }), num = el('input', { type: 'number', step: int ? 1 : 'any', min: q.lo, max: q.hi });
  num.setAttribute('aria-label', q.n);
  const fx = el('button', { className: 'follow', textContent: 'f', title: 'Let this slider follow a Number block', onclick: (e) => follow(b, q, e) });
  const bar = el('i'), knob = el('b'), sl = el('div', { className: 'slide', tabIndex: 0 }, bar, knob);
  sl.setAttribute('role', 'slider'); sl.setAttribute('aria-label', q.n); sl.setAttribute('aria-valuemin', q.lo); sl.setAttribute('aria-valuemax', q.hi);
  const row = el('div', { className: 'row' }, el('div', { className: 'cap' }, lab, fx, num), sl);
  const fed = () => !!(b.k?.[q.i] && Number.isFinite(C.numberOf(doc, b.k[q.i].from)));
  const zero = () => (q.lo < 0 && q.hi > 0 ? -q.lo / S() : 0);
  const show = () => {
    const v = C.param(doc, b, q), f = clamp((v - q.lo) / S(), 0, 1), on = fed();
    knob.style.left = `${f * 100}%`; bar.style.left = `${Math.min(f, zero()) * 100}%`; bar.style.width = `${Math.abs(f - zero()) * 100}%`;
    if (document.activeElement !== num) num.value = +v.toFixed(S() > 20 ? 1 : 3);
    num.disabled = on; sl.classList.toggle('fed', on); fx.classList.toggle('on', on);
    lab.textContent = on ? `${q.n} ← ${C.name(C.find(doc, b.k[q.i].from))}` : q.n;
    row.classList.toggle('changed', !on && b.p[q.i] !== undefined); sl.setAttribute('aria-valuenow', v);
  };
  const put = (v) => { v = clamp(v, q.lo, q.hi); setP(b, q, int ? Math.round(v) : +v.toPrecision(6)); };
  let last = 0, val = 0;
  sl.onpointerdown = (e) => { if (e.button || fed()) return; sl.setPointerCapture(e.pointerId); const r = sl.getBoundingClientRect(); val = e.shiftKey ? C.get(b, q) : q.lo + S() * (e.clientX - r.left) / r.width; last = e.clientX; put(val); sl.onpointermove = (m) => { val = clamp(m.shiftKey ? val + (m.clientX - last) / r.width * S() * 0.1 : q.lo + S() * (m.clientX - r.left) / r.width, q.lo, q.hi); last = m.clientX; put(val); }; };
  sl.onpointerup = sl.onpointercancel = () => { if (sl.onpointermove) { sl.onpointermove = null; commit(); } };
  sl.ondblclick = () => { if (!fed()) { setP(b, q, q.v); commit(); } };
  sl.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d && !fed()) { e.preventDefault(); e.stopPropagation(); put(C.get(b, q) + d * (int ? (e.shiftKey ? 1 : Math.max(1, Math.round(S() / 100))) : S() / (e.shiftKey ? 1000 : 100))); commit(); } };
  num.onchange = () => { if (num.value !== '') put(+num.value); num.blur(); show(); commit(); };
  num.onkeydown = (e) => { if (e.key === 'Enter') num.blur(); };
  rowsShown.push(show); show();
  return row;
}
const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
let picking = null;
function colorRow(b, q) {
  const inp = el('input', { type: 'color' }), al = el('input', { type: 'range', min: 0, max: 100, title: 'How solid the colour is' }), pk = el('button', { textContent: 'Pick', title: 'Take the colour from the picture on the right' });
  inp.setAttribute('aria-label', q.n); al.setAttribute('aria-label', `${q.n}, how solid`);
  const pct = el('span', { style: 'color:var(--dim)' }), row = el('div', { className: 'row' }, el('div', { className: 'cap' }, el('label', { textContent: q.n, title: q.x || '' }), pct), el('div', { className: 'pick' }, inp, al, pk));
  const show = () => { const c = C.get(b, q); inp.value = hex(c); al.value = c[3] * 100; pct.textContent = c[3] < 1 ? `${Math.round(c[3] * 100)} % solid` : ''; row.classList.toggle('changed', b.p[q.i] !== undefined); pk.setAttribute('aria-pressed', picking?.b === b.id && picking.q === q); };
  inp.oninput = () => { const h = inp.value; setP(b, q, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(C.get(b, q)[3])); };
  al.oninput = () => setP(b, q, [...C.get(b, q).slice(0, 3), al.value / 100]);
  inp.onchange = al.onchange = commit;
  pk.onclick = () => { picking = picking?.q === q ? null : { b: b.id, q, put: (c) => { setP(b, q, [...c, C.get(b, q)[3]]); picking = null; vc.style.cursor = ''; show(); commit(); } }; vc.style.cursor = picking ? 'crosshair' : ''; show(); };
  rowsShown.push(show); show();
  return row;
}
function listRow(b, q) {
  const small = q.m.length <= 4 && q.m.every((m) => m[1].length < 13) && q.m.reduce((n, m) => n + m[1].length, 0) < 32;
  let body, show;
  const row = el('div', { className: 'row' });
  if (small) {
    const bs = q.m.map(([v, t]) => el('button', { textContent: t === '-' ? 'None' : t, onclick: () => { setP(b, q, v); commit(); } }));
    body = el('div', { className: 'seg' }, ...bs);
    show = () => { bs.forEach((x, i) => x.setAttribute('aria-pressed', q.m[i][0] === C.get(b, q))); };
  } else {
    body = el('select', { onchange: () => { setP(b, q, +body.value); commit(); } }, ...q.m.map(([v, t]) => el('option', { value: v, textContent: t === '-' ? 'None' : t })));
    body.setAttribute('aria-label', q.n);
    show = () => { body.value = C.get(b, q); };
  }
  row.append(el('div', { className: 'cap' }, el('label', { textContent: q.n, title: q.x || '' })), body);
  const s2 = () => { show(); row.classList.toggle('changed', b.p[q.i] !== undefined); };
  rowsShown.push(s2); s2();
  return row;
}
function textRow(b, q) {
  const many = q.t === 's' && /Text|Kernel/.test(q.n), inp = el(many ? 'textarea' : 'input', many ? { rows: 3 } : { type: 'text' });
  if (q.t === 'font') inp.setAttribute('list', 'fonts');
  inp.setAttribute('aria-label', q.n);
  inp.oninput = () => setP(b, q, inp.value); inp.onchange = commit;
  const show = () => { if (document.activeElement !== inp) inp.value = C.get(b, q); };
  rowsShown.push(show); show();
  return el('div', { className: 'row' }, el('div', { className: 'cap' }, el('label', { textContent: q.n, title: q.x || '' })), inp);
}
function photoRow(b, q) {
  const s = el('select', { onchange: () => { if (s.value === '+') { s.value = C.get(b, q); askPicture(b); } else { setP(b, q, s.value); commit(); } } });
  s.setAttribute('aria-label', 'Picture');
  const show = () => { const cur = C.get(b, q), names = [...new Set([...pics.keys(), ...(cur !== q.v ? [cur] : [])])]; const sig = names.join('|') + cur; if (s.sig === sig) return; s.sig = sig; s.replaceChildren(...(cur === q.v ? [el('option', { value: q.v, textContent: 'none yet' })] : []), ...names.map((n) => el('option', { value: n, textContent: pics.has(n) ? n : `${n} (missing)` })), el('option', { value: '+', textContent: 'From this computer…' })); s.value = cur; };
  rowsShown.push(show); show();
  return el('div', { className: 'row' }, el('div', { className: 'cap' }, el('label', { textContent: 'Picture' })), s);
}
/** Corner points of a hand-drawn path. Double-click adds a point, Alt-click removes one. */
function pathRow(b, q) {
  const cv = el('canvas', { className: 'pathbox' }), c2 = cv.getContext('2d'); let pts = [], hold = null;
  const parse = () => { pts = []; for (const m of C.get(b, q).matchAll(/([MLCZ])\s*([^MLCZTS]*)/g)) { const n = (m[2].match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number); pts.push({ c: m[1], n }); } };
  const text = () => pts.map((p) => p.c + (p.n.length ? p.n.reduce((s, v, i) => s + (i ? (i % 2 ? ',' : ' ') : '') + v.toFixed(4), '') : '')).join(' ');
  const S = () => cv.clientWidth, X = (v) => (v + 1) / 2 * S(), Y = (v) => (1 - v) / 2 * S(), U = (x) => x / S() * 2 - 1, V = (y) => 1 - y / S() * 2;
  const draw = () => {
    const d = fit(cv); c2.setTransform(d, 0, 0, d, 0, 0); c2.clearRect(0, 0, S(), S());
    c2.strokeStyle = '#4a4a4a'; c2.beginPath(); for (const v of [-0.5, 0, 0.5]) { c2.moveTo(X(v), 0); c2.lineTo(X(v), S()); c2.moveTo(0, Y(v)); c2.lineTo(S(), Y(v)); } c2.stroke();
    c2.beginPath(); for (const { c, n } of pts) { if (c === 'M') c2.moveTo(X(n[0]), Y(n[1])); if (c === 'L') c2.lineTo(X(n[0]), Y(n[1])); if (c === 'C') c2.bezierCurveTo(X(n[0]), Y(n[1]), X(n[2]), Y(n[3]), X(n[4]), Y(n[5])); if (c === 'Z') c2.closePath(); }
    c2.fillStyle = '#7f9cba55'; c2.fill('evenodd'); c2.strokeStyle = '#c2d2e3'; c2.lineWidth = 1.5; c2.stroke();
    for (const { n } of pts) for (let i = 0; i < n.length; i += 2) { c2.fillStyle = n.length > 2 && i < 4 ? '#e8d489' : '#ffb52e'; c2.fillRect(X(n[i]) - 3.5, Y(n[i + 1]) - 3.5, 7, 7); }
  };
  const near = (x, y) => { let best = null, bd = 10; for (const p of pts) for (let i = 0; i < p.n.length; i += 2) { const d = Math.hypot(X(p.n[i]) - x, Y(p.n[i + 1]) - y); if (d < bd) { bd = d; best = { p, i }; } } return best; };
  cv.onpointerdown = (e) => { const [x, y] = pos(e, cv), h = near(x, y); if (!h) return; if (e.altKey) { if (h.p.c === 'L' && pts.filter((p) => p.c !== 'Z').length > 3) { pts.splice(pts.indexOf(h.p), 1); setP(b, q, text()); commit(); } return; } hold = h; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!hold) return; const [x, y] = pos(e, cv); hold.p.n[hold.i] = U(x); hold.p.n[hold.i + 1] = V(y); setP(b, q, text()); draw(); };
  cv.onpointerup = () => { if (hold) { hold = null; commit(); } };
  cv.ondblclick = (e) => {
    const [x, y] = pos(e, cv); let best = -1, bd = 1e9, start = null, prev = null;
    pts.forEach((p, i) => { const end = p.c === 'Z' ? start : p.n.slice(-2); if (p.c === 'M') start = end; else if (prev && end && p.c !== 'C') { const [ax, ay, bx, by] = [X(prev[0]), Y(prev[1]), X(end[0]), Y(end[1])], t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (Math.hypot(bx - ax, by - ay) ** 2 || 1), 0, 1), d = Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y); if (d < bd) { bd = d; best = i; } } prev = end; });
    if (best >= 0) { pts.splice(best, 0, { c: 'L', n: [U(x), V(y)] }); setP(b, q, text()); draw(); commit(); }
  };
  const show = () => { if (!hold) { parse(); draw(); } };
  rowsShown.push(show); requestAnimationFrame(show);
  return el('div', { className: 'row' }, el('div', { className: 'cap' }, el('label', { textContent: q.n })), cv, el('p', { style: 'margin:3px 0;color:var(--dim);font-size:12px', textContent: 'Drag the points. Double-click adds one, Alt-click removes one.' }));
}
function buildInspector() {
  const box = $('#inspector'), b = one(); rowsShown = []; notesBox = null; inspecting = b?.id; picking = null; vc.style.cursor = '';
  if (!b) { box.replaceChildren(el('header', {}, el('div', { className: 'name', textContent: 'Nothing selected' }), el('p', { textContent: 'Click a block to get its sliders.' }))); return; }
  const d = C.def(b);
  if (sel.size > 1) { box.replaceChildren(el('header', {}, el('div', { className: 'name', textContent: `${sel.size} blocks selected` }), el('p', { textContent: 'Drag to move them, hold Alt to drag a copy, or press Delete.' }))); return; }
  const nm = el('input', { type: 'text', value: b.label || '', placeholder: d.l, title: 'Your own name for this block' });
  nm.setAttribute('aria-label', 'Name'); nm.oninput = () => { if (nm.value.trim()) b.label = nm.value; else delete b.label; paint(); paintStrip(true); }; nm.onchange = commit;
  const acts = el('div', { className: 'acts' }), shown = d.p.filter((q) => !q.h);
  if (!C.isNumber(b)) acts.append(el('button', { textContent: 'Show', title: 'Show this block in the viewer (Enter)', onclick: () => look(b.id) }));
  if (shown.length) acts.append(el('button', { textContent: 'Reset', title: 'All settings back to their starting values', onclick: () => { b.p = b.uid === C.PHOTO ? { 1000: b.p[1000] } : {}; delete b.k; changed(true); commit(); } }),
    el('button', { textContent: 'Random', title: 'Try other settings', onclick: () => { randomise(b, shown); changed(true); commit(); } }));
  acts.append(el('button', { textContent: 'Delete', onclick: () => remove(false) }));
  notesBox = el('div');
  const make = { f: numberRow, i: numberRow, m: listRow, c: colorRow, s: textRow, font: textRow, path: pathRow, pic: photoRow };
  box.replaceChildren(el('header', {}, el('div', { className: 'name', textContent: d.l }), el('p', { textContent: d.d }), acts), notesBox, ...shown.map((q) => make[q.t](b, q)), el('div', { className: 'row' }, el('div', { className: 'cap' }, el('label', { textContent: 'Name' })), nm));
  box.scrollTop = 0;
  refreshNotes();
}
function randomise(b, list) {
  for (const q of list) {
    if (b.k?.[q.i]) continue;
    if (q.t === 'f' || q.t === 'i') {
      if (/^(size|width|height|down size|longest)/i.test(q.n) || /tile|align/i.test(q.n)) continue;
      const v = clamp(q.v + (Math.random() + Math.random() - 1) * 0.45 * (q.hi - q.lo), q.lo, q.hi); b.p[q.i] = q.t === 'i' ? Math.round(v) : +v.toPrecision(5);
    } else if (q.t === 'm' && Math.random() < 0.4 && !/anti|edge|align/i.test(q.n)) b.p[q.i] = q.m[Math.floor(Math.random() * q.m.length)][0];
    else if (q.t === 'c') b.p[q.i] = [Math.random(), Math.random(), Math.random(), q.v[3]];
  }
}

// ---- the strip -------------------------------------------------------------------------------------
let stripIds = '';
function paintStrip(force) {
  const c = chain(), box = $('#chain'), all = [...c.ins.map((b) => [b, true]), ...c.list.map((b) => [b, false])], sig = all.map(([b, i]) => b.id + (i ? 'i' : '')).join();
  if (force === true || sig !== stripIds) {
    stripIds = sig;
    box.replaceChildren(...all.map(([b, isIn]) => { const cv = el('canvas'), s = el('small'), e = el('button', { className: 'step' + (isIn ? ' in' : ''), title: isIn ? 'Input' : '', onclick: () => { select([b.id]); reveal(b); }, ondblclick: () => look(b.id) }, cv, s); e.id_ = b.id; return e; }));
  }
  let ms = 0;
  [...box.children].forEach((e, i) => {
    const [b, isIn] = all[i], k = keyOf(b.id), t = thumbs.get(k), f = factOf(b), cv = e.firstChild;
    e.classList.toggle('sel', !isIn && sel.has(b.id)); e.classList.toggle('view', b.id === doc.view); e.classList.toggle('bad', !!f.err);
    if (!isIn && f.ms) ms += f.ms;
    if (t && cv.shown !== t) { cv.shown = t; cv.width = t.cv.width; cv.height = t.cv.height; const x = cv.getContext('2d'); if (showAlpha) checker(x, cv.width, cv.height, 12); x.drawImage(t.cv, 0, 0); }
    if (f.err && cv.shown) { cv.shown = null; cv.width = 90; cv.height = 90; }
    const txt = `${C.name(b)}|${f.err ? '' : f.ms >= 0.5 ? Math.round(f.ms) + ' ms' : ''}`;
    if (e.txt !== txt) { e.txt = txt; const [n, m] = txt.split('|'); e.lastChild.replaceChildren(n + ' ', el('i', { textContent: m })); }
  });
  const s = one(), n = c.list.length;
  $('#chainname').textContent = !s ? 'The picture' : c.driven ? `What ${C.name(s)} changes` : n > 1 ? `Downstream of ${C.name(s)}` : C.name(s);
  $('#chaininfo').textContent = !n ? (s ? 'It drives nothing on the way to the picture.' : '') : c.apart && s ? `${C.name(s)} is not part of the picture on the right. ${n > 1 ? `${n} blocks depend on it.` : 'No other block depends on it.'}` : n > 1 ? `${n} blocks from here to the picture, ${Math.round(ms)} ms of work` : '';
}

// ---- the viewer --------------------------------------------------------------------------------------
const vc = $('#view'), v2 = vc.getContext('2d');
const eye = { fit: true, z: 1, x: 0, y: 0 };
let shownView = null, viewHold = null;
function canvasOf(v) {
  const want = showAlpha ? 'a' : 'o';
  if (v.cv && v.mode === want) return v.cv;
  const cv = v.cv || el('canvas', { width: v.w, height: v.h }); v.cv = cv; v.mode = want;
  let d = v.px;
  if (!showAlpha && v.kind === 1) { d = v.px.slice(); const u = new Uint32Array(d.buffer); for (let i = 0; i < u.length; i++) u[i] |= 0xff000000; }
  cv.getContext('2d').putImageData(new ImageData(d, v.w, v.h), 0, 0);
  return cv;
}
const checks = new Map();
function checker(x, w, h, n) { let p = checks.get(n); if (!p) { const c = el('canvas', { width: 2 * n, height: 2 * n }), t = c.getContext('2d'); t.fillStyle = '#bdbdbd'; t.fillRect(0, 0, 2 * n, 2 * n); t.fillStyle = '#8f8f8f'; t.fillRect(0, 0, n, n); t.fillRect(n, n, n, n); p = x.createPattern(c, 'repeat'); checks.set(n, p); } x.fillStyle = p; x.fillRect(0, 0, w, h); }
function drawView() { if (!drawView.on) { drawView.on = true; requestAnimationFrame(() => { drawView.on = false; reallyDrawView(); }); } }
function place(v) {
  const W = vc.clientWidth, H = vc.clientHeight, d = devicePixelRatio || 1;
  if (eye.fit) { eye.z = Math.min((W - 24) / v.w, (H - 24) / v.h, 4); eye.x = (W - v.w * eye.z) / 2; eye.y = (H - v.h * eye.z) / 2; }
  return { x: Math.round(eye.x * d) / d, y: Math.round(eye.y * d) / d };
}
function showResults() {
  const l = C.ends(doc), i = l.findIndex((b) => b.id === doc.view);
  $('#results').hidden = l.length < 2;
  $('#f-result').textContent = i < 0 ? `${l.length} results` : `Result ${i + 1} of ${l.length}`;
}
function stepResult(d) {
  const l = C.ends(doc), i = l.findIndex((b) => b.id === doc.view), b = l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length];
  if (b) { select([b.id], true); reveal(b); }
}
$('#b-prev').onclick = () => stepResult(-1); $('#b-next').onclick = () => stepResult(1);
function reallyDrawView() {
  showResults();
  const d = fit(vc), W = vc.clientWidth, H = vc.clientHeight, b = viewed();
  const now = b && views.get(keyOf(b.id));
  if (now) shownView = now;
  const bad = b && problem(b);
  if (!b) shownView = null;
  const msg = $('#viewmsg'); msg.hidden = !bad; if (bad) msg.firstChild.textContent = `${C.name(b)}: ${bad}`;
  $('#viewname').textContent = b ? C.name(b) : 'No picture yet';
  v2.setTransform(d, 0, 0, d, 0, 0); v2.fillStyle = '#4b4b4b'; v2.fillRect(0, 0, W, H);
  const v = shownView;
  if (!v) { $('#f-size').textContent = ''; return; }
  const o = place(v), w = v.w * eye.z, h = v.h * eye.z;
  v2.save(); v2.translate(o.x, o.y);
  if (showAlpha || v.kind !== 1) checker(v2, w, h, 10);
  v2.imageSmoothingEnabled = eye.z * d < 2; v2.imageSmoothingQuality = 'high';
  if (bad) v2.globalAlpha = 0.35;
  v2.drawImage(canvasOf(v), 0, 0, w, h);
  const cb = compareBlock(), cv = cb && views.get(keyOf(cb.id));
  if (cv && cv !== v) {
    v2.save(); v2.beginPath(); v2.rect(0, 0, w * wipe, h); v2.clip();
    v2.fillStyle = '#4b4b4b'; v2.fillRect(0, 0, w, h); if (showAlpha) checker(v2, w, h, 10);
    const k = Math.min(w / cv.w, h / cv.h); v2.drawImage(canvasOf(cv), (w - cv.w * k) / 2, (h - cv.h * k) / 2, cv.w * k, cv.h * k); v2.restore();
    v2.globalAlpha = 1; v2.fillStyle = '#fff'; v2.fillRect(w * wipe - 1, 0, 2, h); v2.beginPath(); v2.arc(w * wipe, h / 2, 9, 0, 7); v2.fill(); v2.fillStyle = '#222'; v2.font = '11px system-ui'; v2.textAlign = 'center'; v2.textBaseline = 'middle'; v2.fillText('↔', w * wipe, h / 2);
    v2.textBaseline = 'top'; v2.font = '12px system-ui';
    const tag = (s, x, al) => { v2.textAlign = 'left'; const m = v2.measureText(s).width + 12, x0 = al ? x - m : x; v2.fillStyle = '#000a'; v2.fillRect(x0, 8, m, 20); v2.fillStyle = '#fff'; v2.fillText(s, x0 + 6, 12); };
    if (wipe > 0.2) tag(C.name(cb), 8, false); if (wipe < 0.8) tag(C.name(b), w - 8, true);
  }
  v2.restore();
  $('#f-size').textContent = v.kind === 1 ? `${v.w} × ${v.h} pixels` : v.kind === 2 ? `mesh of ${v.sub[0]} × ${v.sub[1]} points` : `vector shape, ${v.sub[0]} group${v.sub[0] === 1 ? '' : 's'}, ${v.sub[1]} segments`;
  $('#f-zoom').textContent = `${Math.round(eye.z * d * 100)} %`;
  $('#b-fit').setAttribute('aria-pressed', eye.fit);
}
function pixelAt(mx, my) { const v = shownView; if (!v) return null; const x = Math.floor((mx - eye.x) / eye.z), y = Math.floor((my - eye.y) / eye.z); if (x < 0 || y < 0 || x >= v.w || y >= v.h) return null; const i = (y * v.w + x) * 4; return { x, y, c: [...v.px.subarray(i, i + 4)] }; }
const wipeX = () => (shownView && compareBlock() ? eye.x + shownView.w * eye.z * wipe : -1e9);
vc.addEventListener('pointerdown', (e) => {
  const [mx, my] = pos(e, vc), p = pixelAt(mx, my);
  if (picking) { if (p) picking.put(p.c.slice(0, 3).map((v) => v / 255)); return; }
  vc.setPointerCapture(e.pointerId);
  viewHold = Math.abs(mx - wipeX()) < 12 ? { wipe: true } : { x: mx, y: my };
});
vc.addEventListener('pointermove', (e) => {
  const [mx, my] = pos(e, vc), p = pixelAt(mx, my), f = $('#f-pixel');
  f.replaceChildren(); if (p) f.append(el('span', { className: 'chip', style: `background:rgb(${p.c.slice(0, 3).join()})` }), `x ${p.x}, y ${p.y}: red ${p.c[0]}, green ${p.c[1]}, blue ${p.c[2]}, alpha ${p.c[3]}`);
  if (!viewHold) { vc.style.cursor = picking ? 'crosshair' : Math.abs(mx - wipeX()) < 12 ? 'ew-resize' : 'grab'; return; }
  if (viewHold.wipe) wipe = clamp((mx - eye.x) / (shownView.w * eye.z), 0, 1);
  else { eye.fit = false; eye.x += mx - viewHold.x; eye.y += my - viewHold.y; viewHold.x = mx; viewHold.y = my; }
  drawView();
});
vc.addEventListener('pointerup', () => { viewHold = null; });
vc.addEventListener('dblclick', () => { eye.fit = true; drawView(); });
vc.addEventListener('wheel', (e) => { e.preventDefault(); const [mx, my] = pos(e, vc), z = clamp(eye.z * Math.exp(-e.deltaY * (e.deltaMode ? 24 : 1) * (e.ctrlKey ? 0.01 : 0.0025)), 0.05, 40), f = z / eye.z; eye.fit = false; eye.x = mx - (mx - eye.x) * f; eye.y = my - (my - eye.y) * f; eye.z = z; drawView(); }, { passive: false });
$('#b-fit').onclick = () => { eye.fit = true; drawView(); };
$('#b-one').onclick = () => { if (!shownView) return; eye.fit = false; eye.z = 1 / (devicePixelRatio || 1); eye.x = (vc.clientWidth - shownView.w * eye.z) / 2; eye.y = (vc.clientHeight - shownView.h * eye.z) / 2; drawView(); };
$('#b-alpha').onclick = () => { showAlpha = !showAlpha; $('#b-alpha').setAttribute('aria-pressed', showAlpha); thumbs.clear(); changed(); drawView(); };
$('#compare').onchange = (e) => { compareWith = e.target.value; schedule(); drawView(); };
function download(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
const fileName = () => docName.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Untitled';
$('#b-png').onclick = () => { const b = viewed(), v = b && views.get(keyOf(b.id)); if (!v || problem(b)) return toast('There is no finished picture to save yet.'); canvasOf(v).toBlob((x) => download(x, `${fileName()}.png`), 'image/png'); };

// ---- documents ---------------------------------------------------------------------------------------
const toData = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
function fromData(s) { const m = /^data:([^;,]*);base64,(.*)$/s.exec(s); if (!m) return null; const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m[1] }); }
function openDoc(d, name, pick = 0) {
  commit(); doc = d; docName = name; $('#docname').value = name;
  const v = viewed(), up = v && C.upstream(doc, v), r = C.rows(doc);
  // Start with a block near the top selected, so its sliders have something to show downstream.
  const first = v && doc.blocks.filter((b) => up.has(b.id) && !C.isNumber(b) && !C.sources(doc, b, r).length).sort((a, b) => a.y - b.y || a.x - b.x)[0];
  sel = new Set(C.find(doc, pick) ? [pick] : first ? [first.id] : v ? [v.id] : []); undo = []; redo = []; saved = JSON.stringify(doc.blocks); eye.fit = true; shownView = null;
  changed(true); commit(); showAll();
}
async function save() {
  const u = usedPics(), p = {};
  for (const [n, q] of pics) if (u.has(n)) p[n] = await toData(q.blob);
  download(new Blob([JSON.stringify({ format: 'dag-visual', version: 1, name: docName, ...doc, pictures: p })], { type: 'application/json' }), `${fileName()}.json`);
}
function plist(n) { // a property list as plain objects
  if (n.tagName === 'dict') { const o = {}; for (let i = 0; i + 1 < n.children.length; i += 2) o[n.children[i].textContent] = plist(n.children[i + 1]); return o; }
  if (n.tagName === 'array') return [...n.children].map(plist);
  return n.tagName === 'integer' ? parseInt(n.textContent, 10) : n.tagName === 'real' ? parseFloat(n.textContent) : n.tagName === 'true' ? true : n.tagName === 'false' ? false : n.textContent;
}
async function openFile(f, target, at) {
  try {
    if (/^image\//.test(f.type)) return await addPicture(f, f.name, target, at);
    const text = await f.text(), base = f.name.replace(/\.[^.]*$/, '');
    if (/\.box1$/i.test(f.name) || text.startsWith('<?xml')) {
      const x = new DOMParser().parseFromString(text, 'text/xml').documentElement, { doc: d, notes } = C.fromBox1(plist(x.firstElementChild));
      if (!d.blocks.length) throw 0;
      openDoc(d, base);
      const miss = [...usedPics()].filter((n) => n && !pics.has(n));
      if (miss.length) notes.push(`Drop these pictures on the page to complete it: ${miss.join(', ')}`);
      if (notes.length) toast(notes.join('. '), 9000);
      return;
    }
    const o = JSON.parse(text);
    if (o.format !== 'dag-visual') throw 0;
    const d = C.clean(o), rename = {};
    for (const [n, s] of Object.entries(o.pictures || {})) {
      const blob = typeof s === 'string' && fromData(s); if (!blob) continue;
      let k = n, i = 2; while (pics.has(k) && !(await sameBlob(pics.get(k).blob, blob))) k = `${n} ${i++}`;
      if (!pics.has(k)) setPic(k, blob); rename[n] = k;
    }
    for (const b of d.blocks) if (b.uid === C.PHOTO && rename[b.p[1000]]) b.p[1000] = rename[b.p[1000]];
    openDoc(d, String(o.name || base).slice(0, 100));
  } catch (x) { if (x) console.error(x); toast(`${f.name} is not a picture or a document this page can read.`); }
}
function askFile(accept, then) { const f = $('#file'); f.accept = accept; f.value = ''; f.onchange = () => { if (f.files[0]) then(f.files[0]); }; f.click(); }
const askPicture = (target) => askFile('image/*', (f) => addPicture(f, f.name, target));
$('#b-photo').onclick = () => askPicture();
$('#b-open').onclick = () => askFile('image/*,.json,.box1', (f) => openFile(f));
$('#b-save').onclick = save;
$('#b-new').onclick = () => { if (doc.blocks.length > 2 && undo.length && !confirm('Start with an empty document? The blocks here are only kept if you saved them.')) return; openDoc({ blocks: [], view: 0 }, 'Untitled'); };
$('#b-undo').onclick = () => step(undo, redo); $('#b-redo').onclick = () => step(redo, undo);
$('#docname').onchange = (e) => { docName = e.target.value || 'Untitled'; keep(); };
$('#b-all').onclick = showAll;
$('#b-rows').onclick = () => { rowMode = (rowMode + 1) % 3; showAll(); };
for (const d of document.querySelectorAll('dialog')) { $('.close', d).onclick = () => d.close(); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); }
$('#b-gpu').onclick = () => { try { localStorage.setItem('dag-visual-gpu', useGpu ? 'off' : 'on'); } catch { /* no storage */ } worker.postMessage({ t: 'gpu', on: !useGpu }); };
$('#b-help').onclick = () => $('#help').showModal();
$('#b-examples').onclick = () => { $('#examples').showModal(); $('#examplefind').focus(); };
const EX = [];
async function unpackExamples() {
  // The list is readable; the documents themselves are packed, since there are many.
  const { list, docs } = JSON.parse($('#example-data').textContent);
  const raw = await new Response(new Blob([Uint8Array.from(atob(docs), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).json();
  EX.push(...list.map((e, i) => ({ ...e, doc: raw[i] })));
  const groups = [...new Set(EX.map((e) => e.group))].map((g) => {
    const cards = EX.filter((e) => e.group === g).map((e) => ({ e, node: el('button', { onclick: () => openExample(e) }, el('img', { src: e.thumb || '', alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: e.name }), e.text)) }));
    const box = el('section', {}, el('h3', { textContent: g }), el('div', { className: 'cards' }, ...cards.map((c) => c.node)));
    return { g, cards, box, chip: el('button', { textContent: `${g} ${cards.length}`, onclick: () => { $('#examplefind').value = ''; find(); box.scrollIntoView(); } }) };
  });
  const find = () => {
    const words = $('#examplefind').value.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const s of groups) {
      let m = 0;
      for (const { e, node } of s.cards) { const t = `${e.name} ${e.group} ${e.text} ${e.kinds ??= [...new Set(e.doc.blocks.map(C.name))].join(' ')}`.toLowerCase(); node.hidden = !words.every((w) => t.includes(w)); if (!node.hidden) m++; }
      s.box.hidden = !m; n += m;
    }
    $('#examplenone').hidden = n > 0;
  };
  $('#examplefind').oninput = find;
  $('#examplefind').placeholder = `Find among ${EX.length} examples, by name or by a block in them`;
  $('#examplegroups').append(...groups.map((s) => s.chip));
  $('#examplelist').append(...groups.map((s) => s.box));
}
function openExample(e) { if ($('#examples').open) $('#examples').close(); openDoc(C.clean(e.doc), e.name, e.pick); }

// ---- keys, clipboard, dropping -------------------------------------------------------------------------
const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range';
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const k = e.key.toLowerCase();
  if (mod(e) && k === 'z' && !typing(e)) { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); return; }
  if (mod(e) && k === 'y' && !typing(e)) { e.preventDefault(); step(redo, undo); return; }
  if (mod(e) && k === 's') { e.preventDefault(); save(); return; }
  if (typing(e)) return;
  if (mod(e) && k === 'a') { e.preventDefault(); select(doc.blocks.map((b) => b.id)); return; }
  if (mod(e) && k === 'd') { e.preventDefault(); if (sel.size) pasteBlocks(C.clone(doc.blocks.filter((b) => sel.has(b.id)))); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); remove(e.shiftKey); }
  else if (e.target !== gc && e.target !== document.body) return;
  else if (k === ' ') { space = true; gc.style.cursor = 'grab'; e.preventDefault(); }
  else if (k === 'enter') { if (one() && !C.isNumber(one())) look(one().id); }
  else if (k === 'escape') { if (drag) { drag = null; paint(); } else if (picking) buildInspector(); else select([]); }
  else if (k === 'tab' && e.target === gc && !e.shiftKey) { e.preventDefault(); const b = one(), r = gc.getBoundingClientRect(), q = b ? px(b) : { x: 60, y: 30, h: 0 }; quick(r.left + q.x, r.top + q.y + q.h + 4, null); }
  else if (k.startsWith('arrow')) {
    e.preventDefault(); const dx = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0, dy = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0;
    if (e.shiftKey) { const mv = doc.blocks.filter((b) => sel.has(b.id)).map((b) => ({ id: b.id, x: b.x + dx, y: b.y + dy, w: b.w })); if (mv.length && C.isFree(doc, mv, sel)) { for (const n of mv) Object.assign(C.find(doc, n.id), n); changed(); commit(); } return; }
    const s = one(); if (!s) { if (doc.blocks[0]) select([doc.blocks[0].id]); return; }
    const mid = s.x + s.w / 2, best = doc.blocks.filter((b) => b !== s && (dy ? Math.sign(b.y - s.y) === dy : b.y === s.y && Math.sign(b.x - s.x) === dx)).map((b) => [Math.abs(b.y - s.y) * 8 + Math.max(0, b.x - mid, mid - b.x - b.w), b]).sort((a, b) => a[0] - b[0])[0];
    if (best) { select([best[1].id]); reveal(best[1]); }
  }
});
addEventListener('keyup', (e) => { if (e.key === ' ') { space = false; gc.style.cursor = ''; } });
const copy = (e) => { if (typing(e) || !sel.size || String(getSelection())) return false; e.clipboardData.setData('text/plain', JSON.stringify({ format: 'dag-visual-blocks', blocks: doc.blocks.filter((b) => sel.has(b.id)) })); e.preventDefault(); return true; };
addEventListener('copy', copy);
addEventListener('cut', (e) => { if (copy(e)) remove(sel.size > 1); });
addEventListener('paste', (e) => {
  const f = [...e.clipboardData.files].find((x) => /^image\//.test(x.type));
  if (f) { e.preventDefault(); addPicture(f, f.name || 'pasted.png'); return; }
  if (typing(e)) return;
  try { const o = JSON.parse(e.clipboardData.getData('text/plain')); if (o.format === 'dag-visual-blocks') { const l = C.clean({ blocks: o.blocks }).blocks; if (l.length) pasteBlocks(l); } } catch { /* other text */ }
});
let over = 0;
addEventListener('dragenter', (e) => { if ([...e.dataTransfer.types].includes('Files')) { over++; $('#drop').hidden = false; } });
addEventListener('dragleave', () => { if (over && --over === 0) $('#drop').hidden = true; });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', async (e) => {
  e.preventDefault(); over = 0; $('#drop').hidden = true;
  const r = gc.getBoundingClientRect(), inGrid = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom, b = inGrid && hit(e.clientX - r.left, e.clientY - r.top);
  const cell = inGrid ? cellAt(e.clientX - r.left, e.clientY - r.top) : null, files = [...e.dataTransfer.files];
  for (const [i, f] of files.entries()) await openFile(f, b && b.uid === C.PHOTO && files.length === 1 ? b : null, i === 0 && cell && cell.x >= 0 && cell.y >= 0 ? cell : null);
});
$('#split').onpointerdown = (e) => { const s = e.currentTarget; s.setPointerCapture(e.pointerId); const w = $('#gridbox').offsetWidth, x = e.clientX; s.onpointermove = (m) => { $('#work').style.setProperty('--grid-w', `${clamp(w + m.clientX - x, 260, innerWidth - 800)}px`); }; s.onpointerup = () => { s.onpointermove = null; }; };
new ResizeObserver(() => { drawGrid(); reallyDrawView(); schedule(); }).observe($('#gridbox'));
new ResizeObserver(() => reallyDrawView()).observe($('#viewbox'));

// ---- start ------------------------------------------------------------------------------------------------
const FONTS = ['TrebuchetMS-Bold', 'TrebuchetMS', 'ArialMT', 'Arial-BoldMT', 'Arial-Black', 'ArialRoundedMTBold', 'Helvetica', 'HelveticaNeue-Light', 'Verdana-Bold', 'Impact', 'Georgia', 'Georgia-Bold', 'Times-Roman', 'Times-Italic', 'Didot', 'Cochin', 'Optima-Regular', 'GillSans', 'Copperplate', 'CourierNewPS-BoldMT', 'Courier', 'Monaco', 'AmericanTypewriter', 'MarkerFelt-Wide', 'ComicSansMS'];
$('#fonts').append(...FONTS.map((f) => el('option', { value: f })));
const n = [...C.defs.values()];
$('#facts').textContent = `There are ${n.filter((d) => !d.old).length} kinds of block in the list, and ${n.filter((d) => d.old).length} variants that only the search finds. Pictures have 8 bits per channel and are at most 4096 pixels on a side. Colours are mixed as the numbers in the file, not as light, which is what most picture tools did for decades: a blur between red and green gets a little too dark. The blocks are written in Rust and compiled to WebAssembly. Eleven of the slowest, such as Blur, Perlin and Kaleido, also exist as shaders, which the graphics card runs when the picture is large enough to gain from it. Both give the same picture, apart from rounding and a few pixels where a colour jumps; the Graphics card button switches the shaders off. In Text and Photo the browser draws the letters and reads the file. Letters can therefore look different on another computer. The three sample pictures are computer renders from other pages of this lab, not photographs.`;
$('#b-undo').disabled = $('#b-redo').disabled = true;
startWorker();
const SAMPLES = JSON.parse($('#sample-pictures').textContent);
for (const [name, data] of Object.entries(SAMPLES)) setPic(name, fromData(data), true);
buildPalette(); buildInspector(); hint({ l: 'Blocks', d: 'Click one to put it under the selected block, or drag it to where you want it.' });
const started = (async () => {
  await unpackExamples();
  const h = new URLSearchParams(location.hash.slice(1)).get('example'), named = h && EX.find((e) => e.name.toLowerCase() === h.toLowerCase());
  const last = named || h ? null : await store('readonly', (s) => s.get('now'));
  if (last?.doc?.blocks?.length) { for (const [nm, b] of last.pics || []) if (!pics.has(nm)) setPic(nm, b); openDoc(C.clean(last.doc), last.name || 'Untitled'); }
  else if (named || EX[0]) openExample(named || EX[0]);
  else changed(true);
})();
// For tests in the browser console.
globalThis.dag = { started, get doc() { return doc; }, get busy() { return busy || dirty; }, get idle() { return idle; }, views, thumbs, facts, C, openDoc, openFile, openExample, addBlock, select, look, changed, commit, problem, keyOf, cellRect: (n) => { const b = doc.blocks.find((o) => C.name(o) === n), r = px(b); return [r.x, r.y, r.w, r.h]; }, setPic, pics, EX, get sel() { return sel; }, canvasOf };
})();
