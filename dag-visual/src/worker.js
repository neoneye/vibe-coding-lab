// Runs the image engine away from the page, so sliders stay smooth while pictures are made.
// The page sends jobs; a newer job replaces the one being worked on.
(() => {
  let wasmModule = null, X = null;            // the engine
  const cache = new Map();                    // key -> { h, kind, w, h2, bytes, ms, warn, used } or { err }
  let bytesHeld = 0, clock = 0, BUDGET = 900e6;
  const photos = new Map();                   // name -> Blob
  let job = null;
  const post = (m, t) => self.postMessage(m, t || []);
  const tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

  async function boot() {
    X = (await WebAssembly.instantiate(wasmModule, {})).exports;
    for (const k of cache.keys()) Gpu.forget(k);
    cache.clear();
    bytesHeld = 0;
  }
  const bytes = (p, n) => new Uint8Array(X.memory.buffer, p, n);
  const message = () => new TextDecoder().decode(bytes(X.message_ptr(), X.message_len()));
  function info(h) { const [kind, w, h2, ptr, n] = new Int32Array(X.memory.buffer, X.info(h), 8); return { kind, w, h2, ptr: ptr >>> 0, bytes: n >>> 0 }; }

  function drop(key) {
    const e = cache.get(key);
    if (e && e.h) { X.release(e.h); bytesHeld -= e.bytes; Gpu.forget(key); }
    cache.delete(key);
  }
  /** Lets go of the results that were used longest ago, but not of those in `keep`. */
  function trim(keep) {
    if (bytesHeld <= BUDGET) return;
    const old = [...cache].filter(([k, e]) => e.h && !keep.has(k)).sort((a, b) => a[1].used - b[1].used);
    for (const [k] of old) { if (bytesHeld <= BUDGET * 0.8) break; drop(k); }
  }

  /** Copies pixels made by the browser into the engine. */
  function putPixels(data, w, h) {
    const b = X.new_bitmap(w, h), i = info(b);
    bytes(i.ptr, i.bytes).set(data);
    return b;
  }

  // ---- blocks that need the browser -----------------------------------------------------------
  const FAMILY = { TrebuchetMS: 'Trebuchet MS', 'Times-Roman': 'Times', TimesNewRomanPS: 'Times New Roman', GillSans: 'Gill Sans', CourierNewPS: 'Courier New', ArialRoundedMTBold: 'Arial Rounded MT Bold', 'Arial-Black': 'Arial Black', 'Apple-Chancery': 'Apple Chancery', 'Share-TechMono': 'Share Tech Mono', MonaLisaSolidITCTT: 'Mona Lisa Solid ITC TT' };
  // what to use where a font is missing, by a word in its name
  const INSTEAD = [[/mono|courier|monaco|menlo|consol/i, 'Menlo, "Courier New", "DejaVu Sans Mono", monospace'], [/calligraphy|chancery|script|cursive/i, '"Apple Chancery", "Lucida Calligraphy", cursive'], [/impact|black|heavy|haettensch/i, 'Impact, "Arial Black", sans-serif'], [/bank ?gothic|copperplate/i, 'Copperplate, "Copperplate Gothic Bold", fantasy'], [/times|didot|cochin|baskerville|palatino|garamond|schoolbook|georgia|serif|rockwell|bodoni/i, 'Georgia, "Times New Roman", serif'], [/helvetica|arial|gothic|univers/i, 'Helvetica, Arial, "Liberation Sans", sans-serif']];
  /** A CSS font for a name such as Futura-CondensedExtraBold or "Trebuchet MS-Bold". */
  function cssFont(name, size) {
    const m = /^(.*?)(?:-([A-Za-z]+))?$/.exec(name), whole = FAMILY[name], st = whole ? '' : (m[2] || '');
    const fam = whole || FAMILY[m[1]] || (m[2] ? m[1] : name).replace(/([a-z])MT$/, '$1').replace(/([a-z])([A-Z])/g, '$1 $2');
    const weight = /Heavy|Black/i.test(st) ? 900 : /ExtraBold/i.test(st) ? 800 : /Bold/i.test(st) ? 700 : /Medium/i.test(st) ? 500 : /Light|Thin/i.test(st) ? 300 : 400;
    const rest = INSTEAD.find(([r]) => r.test(fam))?.[1] || '"Trebuchet MS", "DejaVu Sans", sans-serif';
    return `${/Italic|Oblique/i.test(st) ? 'italic ' : ''}${weight} ${/Condensed/i.test(st) ? 'condensed ' : ''}${size}px "${fam}", ${rest}`;
  }
  const map = (v, a, b, c, d) => c + (d - c) * (v - a) / (b - a);
  const css = (c) => `rgba(${c.slice(0, 3).map((v) => Math.round(v * 255)).join()},${c[3]})`;

  const known = new Set();
  /** Firefox looks up an installed font in the background, and draws with another one until it is found. */
  async function fontReady(name) {
    const fam = /px ("[^"]+")/.exec(cssFont(name, 100))?.[1];
    if (!fam || known.has(fam) || !/Firefox/.test(navigator.userAgent)) return;
    // the font is there when it no longer matters which one comes second. Each try needs a new canvas.
    const width = (second) => { const g = new OffscreenCanvas(8, 8).getContext('2d'); g.font = `100px ${fam}, ${second}`; return g.measureText('mmmiiiWW').width; };
    const end = performance.now() + 400;
    while (width('monospace') !== width('serif') && performance.now() < end) await new Promise((r) => setTimeout(r, 8));
    known.add(fam);
  }

  function letters(P, below) {
    const [text, , , font, size, cx, cy, color, , shadow, blur, dir, displace, shadowColor, rotate, zoom, padding, kern, , spacing, align, aspect, flip, smooth] = P;
    const scale = 16 ** (zoom * 0.01);
    const g0 = new OffscreenCanvas(8, 8).getContext('2d');
    const setup = (g) => { g.font = cssFont(font, size); g.letterSpacing = `${16 ** ((kern + 100) * 0.005) * 10 - 40}px`; g.fontKerning = 'none'; g.textBaseline = 'alphabetic'; };
    setup(g0);
    const lines = String(text).split('\n'), ms = lines.map((l) => g0.measureText(l));
    // Line heights as on a Mac: whole numbers, and some old fonts get a fifth more.
    const up = Math.round(ms[0].fontBoundingBoxAscent ?? size * 0.94), dn = Math.round(ms[0].fontBoundingBoxDescent ?? size * 0.24);
    const gap = /^(Arial-|ArialMT)/.test(font) ? 0.033 : /^Futura/.test(font) ? 0.03 : /^Didot/.test(font) ? 0.026 : /^Copperplate/.test(font) ? 0.02 : 0;
    const line = /^(Times-|Times$|Helvetica-|Helvetica$|Courier-|Courier$)/.test(font) ? Math.round(size * 1.2) : /^Palatino/.test(font) ? Math.round((up + dn) * 1.2) : up + dn + Math.round(size * gap);
    const step = line * Math.max(5, spacing) * 0.01;
    const w = Math.max(1, ...ms.map((m) => m.width)), h = step * lines.length;
    const pct = map(aspect, -100, 100, 0.1, 0.9), rad = (1 - Math.cos(pct * Math.PI)) / 2 * Math.PI / 2;
    const ax = Math.cos(rad) * Math.SQRT2, ay = Math.sin(rad) * Math.SQRT2;
    const a = rotate * Math.PI / 180, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
    const size1 = (v, i) => Math.min(4000, Math.max(20, Math.ceil(v * scale) + 2 * Math.round(padding), i));
    const W = size1(w * ax * c + h * ay * s, below ? below.w : 0), H = size1(w * ax * s + h * ay * c, below ? below.h2 : 0);
    const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
    setup(g);
    if (shadow === 0) {
      const d = dir * Math.PI / 180;
      g.shadowColor = css(shadowColor); g.shadowBlur = blur;
      g.shadowOffsetX = Math.cos(d) * displace; g.shadowOffsetY = -Math.sin(d) * displace;
    }
    g.translate(map(cx, -100, 100, 0, W), map(cy, -100, 100, 0, H));
    g.scale(scale, scale);
    g.rotate(-a);
    g.scale(ax * (flip & 1 ? -1 : 1), ay * (flip & 2 ? -1 : 1));
    g.fillStyle = css(color);
    lines.forEach((l, i) => g.fillText(l, -w / 2 + (w - ms[i].width) * (align === 1 ? 0.5 : align === 2 ? 1 : 0), -h / 2 + step * (i + 1) - dn));
    const px = g.getImageData(0, 0, W, H).data;
    if (smooth === 1) for (let i = 3; i < px.length; i += 4) px[i] = px[i] < 128 ? 0 : 255;
    return putPixels(px, W, H);
  }

  async function photo(P) {
    const blob = photos.get(P[0]);
    if (!blob) throw `The picture “${P[0]}” isn't in this document. Drop it on the page, or choose another.`;
    let im;
    try { im = await createImageBitmap(blob); } catch { throw `The browser can't read “${P[0]}” as a picture.`; }
    const longest = Math.max(im.width, im.height), k = Math.min(1, Math.max(1, P[1]) / longest);
    const w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
    const a = P[2] * Math.PI / 180, s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
    const W = Math.min(4096, Math.max(1, Math.round(w * c + h * s))), H = Math.min(4096, Math.max(1, Math.round(w * s + h * c)));
    // Halving first keeps a strongly reduced photo from shimmering.
    let src = im, sw = im.width, sh = im.height;
    while (sw > 2 * w && sh > 2 * h) {
      sw = Math.ceil(sw / 2); sh = Math.ceil(sh / 2);
      const t = new OffscreenCanvas(sw, sh);
      t.getContext('2d').drawImage(src, 0, 0, sw, sh);
      src = t;
    }
    const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
    if (P[2] % 90 !== 0) { g.fillStyle = css(P[3]); g.fillRect(0, 0, W, H); }
    g.imageSmoothingQuality = 'high';
    g.translate(W / 2, H / 2);
    g.rotate(-a);
    g.drawImage(src, -w / 2, -h / 2, w, h);
    im.close();
    return putPixels(g.getImageData(0, 0, W, H).data, W, H);
  }

  // ---- evaluation -------------------------------------------------------------------------------
  function runBlock(uid, handles, words) {
    const n = handles.length + words.length, p = X.scratch(n), m = new Int32Array(X.memory.buffer, p, n);
    m.set(handles);
    m.set(words, handles.length);
    return X.eval(uid, handles.length, words.length);
  }

  const names = new Map();                    // uid -> name, for the shader versions
  function useGpu(n, ins) {
    if (!Gpu.on || !names.has(n.uid)) return 0;
    try {
      const r = Gpu.run(names.get(n.uid), n.words, ins.map((key) => { const e = cache.get(key); return { key, w: e.w, h: e.h2, kind: e.kind, data: () => { const i = info(e.h); return bytes(i.ptr, i.bytes); } }; }), 4096);
      if (!r) return 0;
      const b = X.new_bitmap(r.w, r.h), i = info(b);
      r.read(bytes(i.ptr, i.bytes));
      onGpu = true;
      gpuWarn = r.warn || '';
      return b;
    } catch (x) { console.error(x); Gpu.set(false); post({ t: 'gpu', on: false, why: String(x.message || x) }); return 0; }
  }
  let onGpu = false, gpuWarn = '';

  /** Makes sure the result for a key is there. Returns null when a newer job has taken over. */
  async function ensure(key, j) {
    let e = cache.get(key);
    if (e) { e.used = ++clock; return e; }
    const n = j.nodes.get(key), ins = [];
    for (const k of n.inputs) {
      const v = await ensure(k, j);
      if (!v) return null;
      if (v.err) { e = { err: v.err, at: v.at || k }; cache.set(key, e); post({ t: 'node', key, ...e }); return e; }
      ins.push(k);
    }
    if (n.uid === 20053) await fontReady(n.text[3]);
    await tick();
    if (j !== job) return null;
    const keep = new Set([...ins, ...j.hold]);
    trim(keep);
    // Trimming, or a restarted engine, may have taken an input away.
    if (ins.some((k) => !cache.get(k)?.h)) return ensure(key, j);
    const t0 = performance.now();
    const hs = ins.map((k) => cache.get(k).h);
    let h = 0, err = '', extra = 0;
    onGpu = false;
    try {
      if (n.uid === 20036) { h = await photo(n.text); if (j !== job) { X.release(h); return null; } }
      else {
        if (n.uid === 20053) { extra = letters(n.text, ins.length ? cache.get(ins[0]) : null); hs.splice(1, 9, extra); }
        h = useGpu(n, ins) || runBlock(n.uid, hs, n.words);
        if (!h) err = message() || 'Something went wrong in this block.';
      }
    } catch (x) {
      if (typeof x === 'string') err = x;
      else {
        // The engine stopped. Start a fresh one, and remember which block did it.
        console.error(x);
        await boot();
        extra = 0;
        err = x instanceof RangeError || /memory/i.test(x.message) ? 'Out of memory. Try a smaller picture.' : 'This block can\'t cope with these settings. Try others.';
      }
    }
    if (extra) X.release(extra);
    const ms = performance.now() - t0;
    if (err) e = { err, ms };
    else {
      const i = info(h);
      drop(key);
      e = { h, kind: i.kind, w: i.w, h2: i.h2, bytes: i.bytes + 5000, ms, gpu: onGpu, warn: onGpu ? gpuWarn : n.uid === 20036 ? '' : message(), used: ++clock };
      bytesHeld += e.bytes;
    }
    cache.set(key, e);
    post({ t: 'node', key, err: e.err, ms, warn: e.warn, gpu: e.gpu, kind: e.kind, w: e.w, h: e.h2 });
    return e;
  }

  function picture(e, w, h, opaque) {
    const own = w === 0 && e.kind === 1, p = own ? e.h : X.picture(e.h, w, h, opaque ? 1 : 0), i = info(p);
    const data = bytes(i.ptr, i.bytes).slice();
    if (!own) X.release(p);
    return { w: i.w, h: i.h2, data: data.buffer };
  }

  async function run(j) {
    for (const w of j.wants) {
      if (j !== job) return;
      if (w.t === 'mark') { post({ t: 'mark', id: j.id, name: w.name }); continue; }
      try {
        const e = await ensure(w.key, j);
        if (!e) return;
        if (!e.err) { const p = picture(e, w.t === 'view' ? 0 : w.w, w.h, w.opaque); post({ t: w.t, key: w.key, kind: e.kind, sub: [e.w, e.h2], ...p }, [p.data]); }
      } catch (x) { console.error(x); await boot(); }
      if (w.t !== 'view') await tick();
    }
    if (j === job) { post({ t: 'done', id: j.id, held: bytesHeld }); warmUp(); }
  }
  let warming = 0;
  /** While nothing else is wanted, gets the shaders ready one by one. */
  function warmUp() {
    clearTimeout(warming);
    const seen = job;
    warming = setTimeout(() => { try { if (seen === job && Gpu.warm()) warmUp(); } catch (x) { console.error(x); Gpu.set(false); post({ t: 'gpu', on: false, why: String(x.message || x) }); } }, 120);
  }

  self.onmessage = async ({ data: m }) => {
    if (m.t === 'init') {
      wasmModule = await WebAssembly.compile(m.wasm);
      await boot();
      if (m.budget) BUDGET = m.budget;
      for (const [u, n] of m.names) if (Gpu.names.includes(n)) names.set(u, n);
      Gpu.set(m.gpu);
      post({ t: 'ready', gpu: Gpu.on });
    } else if (m.t === 'gpu') {
      job = null;
      Gpu.set(m.on);
      for (const k of [...cache.keys()]) drop(k);
      post({ t: 'gpu', on: Gpu.on });
    } else if (m.t === 'photo') {
      photos.set(m.name, m.blob);
    } else if (m.t === 'job') {
      job = { id: m.id, wants: m.wants, nodes: new Map(m.nodes.map((n) => [n.key, n])), hold: new Set(m.hold || []) };
      run(job);
    }
  };
})();
