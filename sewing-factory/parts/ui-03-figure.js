// -------- geometry helpers
function gridGeo(nu, nv, fn, closeU) {
  const W = nu + 1, pos = new Float32Array(W * (nv + 1) * 3), idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv), k = 3 * (j * W + i); pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2]; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c); }
  const uv = new Float32Array(W * (nv + 1) * 2); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { uv[2 * (j * W + i)] = i / nu; uv[2 * (j * W + i) + 1] = j / nv; }   // for the few surfaces that carry a print (shoes)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closeU) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
// Several grid meshes as one mesh (the links of a chain), so they cost one draw.
function mergeGrid(gs) {
  let nV = 0, nI = 0; for (const g of gs) { nV += g.attributes.position.count; nI += g.index.count; }
  const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), idx = new Uint32Array(nI); let v = 0, i = 0;
  for (const g of gs) { pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3); uv.set(g.attributes.uv.array, v * 2); const a = g.index.array; for (let k = 0; k < a.length; k++) idx[i + k] = a[k] + v; v += g.attributes.position.count; i += a.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}
const skin = new THREE.MeshPhysicalMaterial({ color: '#d8d0c3', roughness: 0.82, metalness: 0 }); skin.userData.shared = true;
// The mannequin's finish, as shop mannequins come: matt ivory, flesh tones, plain white, grey or black, lacquered, or
// plated metal. A finish is a starting point: its colour and sliders can be changed. Nothing here is meant as real skin.
const SKINS = {
  ivory: { name: 'Matt ivory', c: '#d8d0c3', gloss: 19, metal: 0, refl: 0, lacquer: 0 },
  fair: { name: 'Fair', c: '#eccdb8', gloss: 30, metal: 0, refl: 20, lacquer: 0 },
  tan: { name: 'Tan', c: '#c99a76', gloss: 30, metal: 0, refl: 20, lacquer: 0 },
  brown: { name: 'Brown', c: '#8d5a3c', gloss: 32, metal: 0, refl: 20, lacquer: 0 },
  deep: { name: 'Deep brown', c: '#4f2f20', gloss: 36, metal: 0, refl: 25, lacquer: 0 },
  white: { name: 'White', c: '#f5f3ef', gloss: 40, metal: 0, refl: 30, lacquer: 15 },
  grey: { name: 'Grey', c: '#8b8b8b', gloss: 28, metal: 0, refl: 20, lacquer: 0 },
  black: { name: 'Gloss black', c: '#141414', gloss: 70, metal: 0, refl: 90, lacquer: 80 },
  chrome: { name: 'Chrome', c: '#e9ecef', gloss: 96, metal: 100, refl: 120, lacquer: 0 },
  gold: { name: 'Gold', c: '#e3b65a', gloss: 90, metal: 100, refl: 115, lacquer: 0 },
  rose: { name: 'Rose gold', c: '#dc9f8c', gloss: 90, metal: 100, refl: 115, lacquer: 0 },
  bronze: { name: 'Brushed bronze', c: '#9a683c', gloss: 62, metal: 100, refl: 110, lacquer: 0 },
  gunmetal: { name: 'Gunmetal', c: '#565a60', gloss: 84, metal: 100, refl: 120, lacquer: 0 },
};
const SKIN_SLIDERS = [
  { key: 'gloss', label: 'Gloss', min: 0, max: 100, step: 1, unit: '%' }, { key: 'metal', label: 'Metal', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'refl', label: 'Reflections of the studio', min: 0, max: 200, step: 1, unit: '%' }, { key: 'lacquer', label: 'Clear lacquer', min: 0, max: 100, step: 1, unit: '%' },
];
const skinOf = id => ({ style: id, ...SKINS[id], name: undefined });
S.skin = skinOf(SKINS[Q.get('skin')] ? Q.get('skin') : 'ivory');
if (!STILL) try { const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null'), k = o && o.skin; if (k && !Q.has('skin') && SKINS[k.style]) { const h = skinOf(k.style); for (const d of SKIN_SLIDERS) if (typeof k[d.key] === 'number' && k[d.key] >= d.min && k[d.key] <= d.max) h[d.key] = k[d.key]; if (/^#[0-9a-f]{6}$/i.test(k.c || '')) h.c = k.c; S.skin = h; } } catch (e) { /* no storage */ }
// What a polished mannequin mirrors: a studio of a few broad soft lights and a bright ceiling. (The trims' own
// surroundings have narrow strip lights for hard glints; round a limb those repeat as pinstripes.)
let _skinEnv = null;
function skinEnv() {
  if (_skinEnv) return _skinEnv;
  const W = 128, H = 64, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = j / (H - 1), u = i / W, box = Math.pow(Math.max(0, Math.cos(TAU * (u * 2 + 0.08))), 3) * Math.exp(-Math.pow((v - 0.6) / 0.2, 2)), side = Math.pow(Math.max(0, Math.cos(TAU * (u + 0.3))), 8) * Math.exp(-Math.pow((v - 0.5) / 0.28, 2));
    const L = Math.min(255, 44 + 120 * Math.pow(v, 1.3) + 200 * box + 140 * side), k = 4 * (j * W + i);
    d[k] = L; d[k + 1] = L; d[k + 2] = Math.min(255, L * 1.03); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer); _skinEnv = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  return _skinEnv;
}
function applySkin() {
  const K = S.skin, env = K.refl > 0 ? skinEnv() : null;
  skin.color.set(K.c); skin.roughness = 1 - 0.95 * K.gloss / 100; skin.metalness = K.metal / 100; skin.clearcoat = K.lacquer / 100; skin.clearcoatRoughness = 0.12; skin.envMapIntensity = K.refl / 100;
  if (skin.envMap !== env) { skin.envMap = env; skin.needsUpdate = true; }   // with no reflections the finish is lit by the lamps alone, as the plain mannequin always was
}
const dark = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.6, metalness: 0.3 }); dark.userData.shared = true;
const SPHERE = new THREE.SphereGeometry(1, 28, 18);
// The head, sculpted as one smooth surface like a shop mannequin's: hollow eye sockets with no eyes in them, a brow, a
// nose with a sharp tip, closed lips, a chin and a jaw that narrows from the skull, and two plain ears. It is shaped once
// for a head of half-height 1 and scaled to the figure, so the sliders do not rebuild it.
let HEAD_GEO = null, EAR_GEO = null, HEAD_KEY = '', HEAD_QKEY = '', HEAD_BASE = null;
function headMesh(hr, hy, neck, q) {
  const g = (v, c, w) => Math.exp(-Math.pow((v - c) / w, 2)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Under the skull and jaw the surface is drawn down along the neck, the more the nearer it lies to the neck, so the
  // head runs into the neck through a hollow curve and not a crease. The neck stands still while the head nods, so the
  // neck's line is taken as the head sees it: neck = { r: its radius, p: a point on its axis, nod } in half-heights.
  // q: the Head sliders as shares of the sculpt (1 = as drawn). A change there redoes the sculpt itself.
  const qKey = SF.HEAD.map(d => q[d.key]).join();
  if (qKey !== HEAD_QKEY) { HEAD_QKEY = qKey; HEAD_BASE = null; if (HEAD_GEO) { pendingDispose.push(HEAD_GEO); HEAD_GEO = null; } }
  const key = [neck.r.toFixed(3), neck.p.map(v => v.toFixed(3)), neck.nod.toFixed(1)].join();
  if (HEAD_GEO && key !== HEAD_KEY) { pendingDispose.push(HEAD_GEO); HEAD_GEO = null; }
  HEAD_KEY = key;
  const na = [0, Math.cos(neck.nod * PI / 180), Math.sin(neck.nod * PI / 180)];
  const pulled = [];   // for each point in turn: how far it was drawn down (0 to 1) and which way the neck's surface faces there
  const skirt = P => {
    const k = sm(-0.2, -0.55, P[1]); if (!k) { pulled.push(null); return P; }
    const qx = P[0] - neck.p[0], qy = P[1] - neck.p[1], qz = P[2] - neck.p[2], h = qy * na[1] + qz * na[2], rho = Math.hypot(qx, qy - h * na[1], qz - h * na[2]);
    const w = k * Math.pow(1 - clamp((rho - neck.r) / 0.4, 0, 1), 2.2), d = 0.34 * q.hNeck * w, rx = qx, ry = qy - h * na[1], rz = qz - h * na[2];
    const zc = -ry * na[2] + rz * na[1], bb = zc > 0 ? 0.95 : 1.05, nz = zc / (bb * bb), nl = Math.hypot(rx, nz) || 1;   // the neck is a little deeper behind than in front, and faces accordingly
    pulled.push(rho > 1e-4 ? [w * Math.min(1, q.hNeck), rx / nl, -na[2] * nz / nl, na[1] * nz / nl] : null);
    return [P[0], P[1] - d * na[1], P[2] - d * na[2]];
  };
  // The sculpted points are kept, so a nod only has to redo the cheap part: drawing the underside down the neck.
  let n = 0; const kept = HEAD_BASE, base = kept || [];
  if (!HEAD_GEO) HEAD_GEO = gridGeo(200, 240, (u, v) => {
    if (kept) return skirt(kept[n++]);
    const th = -TAU * u, ph = PI * v, dx = Math.sin(ph) * Math.sin(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.cos(th);
    const ce = 2 + 0.6 * q.hCrown, sq = dy > 0 ? Math.pow(1 - Math.pow(dy, ce), 1 / ce) / Math.max(1e-6, Math.sin(ph)) : 1;   // a fuller, squarer cranium than an egg
    let x = 0.76 * q.hW * dx * sq, y = 1.04 * dy, z = 0.9 * q.hD * dz * sq;
    x *= 1 - 0.17 * q.hJaw * sm(0.25, -1, y);                                  // the face narrows from the skull to the chin
    if (dz < 0) z *= 1 - 0.2 * sm(0.1, -0.9, y) * sm(0, -0.6, dz);       // the back of the skull curves in to the nape
    z += 0.15 * q.hChinF * sm(-0.15, -0.9, y);                                     // the jaw sits forward of the skull's own curve
    y += 0.28 * q.hNape * sm(0.2, -0.9, dz) * sm(-0.2, -1.04, y);                // and the skull ends well above the chin at the back, where the neck goes in
    const F = sm(-0.15, 0.45, dz), ax = Math.abs(x), ae = ax / q.hEyeD;   // ae: the same, as the eyes are set
    const brow = 0.2 - 0.45 * Math.pow(ae - 0.24, 2);                    // the brow line, arched
    let d = -0.13 * q.hSock * sm(0.03, 0.2, ae) * (1 - sm(0.26, 0.7, ae)) * Math.pow(Math.sin(PI * Math.pow(clamp((brow - y) / 0.66, 0, 1), 0.62)), 2);   // eye sockets: a sharp brow above, easing out into the cheek below
    d += 0.03 * q.hBrow * g(y, 0.24, 0.1) * g(ae, 0.26, 0.32);                    // brow
    d += 0.02 * q.hCheek * g(ax, 0.5, 0.15) * g(y, -0.12, 0.15);                   // cheekbones
    const nl = 0.5 * q.hNoseL, tip = 0.2 - nl, t = clamp((0.2 - y) / nl, 0, 1.3), nh = q.hNoseP * (y > 0.2 ? 0.025 * g(y, 0.2, 0.12) : (0.025 + 0.185 * Math.pow(t, 1.2)) * sm(tip - 0.13, tip + 0.04, y));   // the ridge grows to the tip and is then eased away under it, so the tip is round, not a point
    d += nh * g(x, 0, (0.045 + 0.05 * t) * q.hNoseW + Math.max(0, y - 0.2) * 0.8) + 0.06 * Math.min(1.3, q.hNoseP) * g(ax, 0.09 * q.hNoseW, 0.05 * q.hNoseW) * g(y, tip, 0.05);   // the nose: a ridge that grows to the tip and is cut under, and the wings beside it
    const lip = g(x, 0, 0.13 * q.hMouthW), ml = -0.545 * q.hMouthY - 0.25 * x * x;                 // the line of the mouth, its corners a touch lower
    d += 0.04 * g(y, ml - 0.015, 0.2) * g(x, 0, 0.28) + q.hLips * (0.03 * g(y, ml + 0.052, 0.045) * lip * (1 - 0.25 * g(x, 0, 0.035)) + 0.036 * g(y, ml - 0.066, 0.056) * lip) - 0.02 * g(y, ml, 0.024) * Math.exp(-Math.pow(x / (0.15 * q.hMouthW), 2));   // the mouth: two lips and the line between them
    d += 0.05 * q.hChin * g(y, -0.88, 0.12) * g(x, 0, 0.2) - 0.02 * g(y, -0.71, 0.05) * g(x, 0, 0.15);   // chin, and the hollow under the lower lip
    const P = [x, y, z + F * d]; base.push(P); return skirt(P);
  }, true);
  if (!kept && base.length) HEAD_BASE = base;
  // Where the head has been drawn down onto the neck it is shaded as the neck is, facing straight out from the neck's
  // line, and the more so the further down it was drawn. The two surfaces still meet at an angle, but the light no
  // longer breaks there, which is what shows as a hard line on a polished finish.
  if (pulled.length) { const N = HEAD_GEO.attributes.normal; for (let k = 0; k < pulled.length && k < N.count; k++) { const u = pulled[k]; if (!u) continue; const t = sm(0.1, 0.5, u[0]), x = lerp(N.getX(k), u[1], t), y = lerp(N.getY(k), u[2], t), z = lerp(N.getZ(k), u[3], t), l = Math.hypot(x, y, z) || 1; N.setXYZ(k, x / l, y / l, z / l); } N.needsUpdate = true; }
  if (!EAR_GEO) EAR_GEO = gridGeo(28, 24, (u, v) => {
    const th = -TAU * u, ph = PI * v, dx = Math.sin(ph) * Math.sin(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.cos(th);
    const x = 0.032 * dx * (dx > 0 ? 1 - 0.75 * g(dy, 0.1, 0.55) * g(dz, 0, 0.5) : 1);   // the outer face is dished, which leaves a rim round it
    const r = Math.pow(1 - Math.pow(Math.abs(dy), 2.8), 1 / 2.8) / Math.max(1e-6, Math.sin(ph));                 // a rounded top, not a point
    return [x * 1.2 * r, 0.22 * dy, 0.125 * dz * r * (0.72 + 0.28 * sm(-1, 0.1, dy))];                      // narrower at the lobe
  }, true);
  const m = new THREE.Mesh(HEAD_GEO, skin); m.userData.keepGeo = true; m.scale.setScalar(hr); m.position.set(0, hy, 0.5);
  // each ear leans back at the top and stands off the head at its rear edge, so its dished face looks forward and out; the far one is the same shape turned half round, so its tilt is turned too
  for (const sx of [1, -1]) { const e = new THREE.Mesh(EAR_GEO, skin); e.userData.keepGeo = true; e.scale.setScalar(q.hEar); e.position.set(sx * (0.75 * q.hW - 0.03 * (1 - q.hEar)), -0.06, -0.08 * q.hD); e.rotation.set(sx * -0.2, (sx > 0 ? 0 : PI) - sx * q.hEarA * PI / 180, -0.06, 'YXZ'); m.add(e); }
  return m;
}
// Hair. Each lock is a ribbon that starts on the scalp, is combed away from a centre parting and then hangs: at every
// step it turns a little further down, and where it would enter the head, the neck or the body it is laid on the
// surface instead. Curl bends the hanging lock into waves and, further up the slider, ringlets, which also take up
// length and stand the hair off the head. Under the locks a cap in the hair's colour covers the scalp.
let HAIR_MAT = null;
function hairMat() {
  if (HAIR_MAT) return HAIR_MAT;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < 128; x++) { const v = Math.round(255 * (0.62 + 0.38 * rnd())), end = 256 * (0.74 + 0.26 * rnd()); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, end); }   // strands of uneven shade that end at uneven lengths
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping;
  HAIR_MAT = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }); HAIR_MAT.userData.shared = true;
  return HAIR_MAT;
}
// Hair combed flat back and knotted low on the back of the head. It is the scalp's own surface, a little proud of it
// and shaded strand by strand; the strands run from the middle of the forehead over and round the head to the knot,
// which leaves a parting up the middle in front. The knot is a rope of hair wound on itself.
let SLICK_MAT = null;
function slickHair(H, o) {
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const { hr, hy } = o, NU = 200, NV = 240, W = NU + 1, base = HEAD_BASE, vol = H.vol / 100, sc = 1.022 + 0.05 * vol;
  const c1 = new THREE.Color(H.c1), c2 = new THREE.Color(H.c2), tmp = new THREE.Color(), hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const above = P => { const a = Math.atan2(Math.abs(P[0]), P[2]); return P[1] - lerp(lerp(0.6, -0.02, sm(0.75, 1.45, a)), -0.42, sm(1.5, 2.5, a)); };
  // where the knot sits: the point of the head furthest back and a little down
  let kb = 0, bd = -1e9; for (let k = 0; k < base.length; k++) { const P = base[k], d = -0.34 * P[1] - 0.94 * P[2] - 0.3 * Math.abs(P[0]); if (d > bd) { bd = d; kb = k; } }
  const Bp = base[kb], al = Math.hypot(Bp[0], Bp[1], Bp[2]) || 1, ax = [0, Bp[1] / al, Bp[2] / al];
  // two directions across that axis; the strands are counted round it, starting from straight down the face, where there is no hair
  const f = [0, -0.5, 1], fd = f[1] * ax[1] + f[2] * ax[2], e1 = [0, -(f[1] - fd * ax[1]), -(f[2] - fd * ax[2])], l1 = Math.hypot(e1[1], e1[2]) || 1; e1[1] /= l1; e1[2] /= l1;
  const e2 = [ax[1] * e1[2] - ax[2] * e1[1], 0, 0];
  const n = base.length, cp = new Float32Array(n * 3), cc = new Float32Array(n * 4), cu = new Float32Array(n * 2), ci = [], inR = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const P = base[k], ab = above(P), l = Math.hypot(P[0], P[1], P[2]) || 1;
    const phi = Math.atan2(P[0] * e2[0], P[1] * e1[1] + P[2] * e1[2]), ang = Math.acos(clamp((P[1] * ax[1] + P[2] * ax[2]) / l, -1, 1));
    cp[3 * k] = P[0] * sc; cp[3 * k + 1] = P[1] * sc; cp[3 * k + 2] = P[2] * sc; inR[k] = ab > -0.06 ? 1 : 0;
    cu[2 * k] = phi / TAU * 9; cu[2 * k + 1] = 0.08 + 0.5 * ang / PI;
    const lock = Math.floor((phi / TAU + 0.5) * 150), st = H.mix === 'streaks' ? 0.6 * sm(0.62, 0.9, hash(lock)) : H.mix === 'split' && P[0] > 0 ? 1 : 0;   /* streaks are fine lighter strands among the rest, not bands */
    tmp.copy(c1).lerp(c2, st); if (H.mix === 'tips') tmp.lerp(c2, sm(1.0, 0.25, ang));
    tmp.multiplyScalar(0.93 + 0.1 * hash(lock + 91) + 0.04 * Math.sin(phi * 9));
    // the parting: a narrow line of scalp from the hairline to the crown
    const part = (1 - sm(0.008, 0.03, Math.abs(P[0]))) * sm(-0.25, 0.1, P[2]) * sm(0.5, 0.62, P[1]); if (part > 0) tmp.lerp(new THREE.Color('#ecdcc6'), 0.7 * part);
    cc[4 * k] = tmp.r; cc[4 * k + 1] = tmp.g; cc[4 * k + 2] = tmp.b; cc[4 * k + 3] = clamp(0.5 + ab * 14, 0, 1); }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (inR[a] && inR[b] && inR[c] && inR[d]) ci.push(a, b, d, a, d, c); }
  const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cap.setAttribute('color', new THREE.BufferAttribute(cc, 4)); cap.setAttribute('uv', new THREE.BufferAttribute(cu, 2)); cap.setIndex(ci); cap.computeVertexNormals();
  if (!SLICK_MAT) { SLICK_MAT = new THREE.MeshStandardMaterial({ map: hairMat().map, vertexColors: true, alphaTest: 0.5, roughness: 0.34, metalness: 0, envMap: skinEnv(), envMapIntensity: 0.35 }); SLICK_MAT.userData.shared = true; }
  const G = new THREE.Group(); G.scale.setScalar(hr); G.position.set(0, hy, 0.5); G.add(new THREE.Mesh(cap, SLICK_MAT));
  // the knot: too short a cut cannot be tied, and under a hood it is tucked away
  if (H.len >= 9 && !o.hooded) { const sB = lerp(0.62, 1.3, sm(9, 70, H.len)), R = 0.14 * sB, tube = 0.1 * sB;
    const kn = new THREE.TorusKnotGeometry(R, tube, 140, 12, 2, 3), P = kn.attributes.position, U = kn.attributes.uv, col = new Float32Array(P.count * 3);
    for (let k = 0; k < P.count; k++) { const along = U.getX(k), round = U.getY(k), lock = Math.floor(round * 12), st = H.mix === 'streaks' ? 0.6 * sm(0.62, 0.9, hash(lock + 7)) : H.mix === 'tips' ? 1 : 0;
      tmp.copy(c1).lerp(c2, st).multiplyScalar(0.84 + 0.14 * hash(lock + 33)); col[3 * k] = tmp.r; col[3 * k + 1] = tmp.g; col[3 * k + 2] = tmp.b; U.setXY(k, round * 3 + along * 5, 0.3); }
    kn.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const knot = new THREE.Mesh(kn, SLICK_MAT); knot.scale.set(1, 1, 0.75);
    knot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(ax[0], ax[1], ax[2])); knot.position.set(Bp[0] * sc + ax[0] * tube * 0.35, Bp[1] * sc + ax[1] * tube * 0.35, Bp[2] * sc + ax[2] * tube * 0.35); G.add(knot);
    const core = new THREE.SphereGeometry(R * 0.9, 20, 14), cc2 = new Float32Array(core.attributes.position.count * 3); tmp.copy(c1).multiplyScalar(0.7); for (let k = 0; k < cc2.length; k += 3) { cc2[k] = tmp.r; cc2[k + 1] = tmp.g; cc2[k + 2] = tmp.b; }
    core.setAttribute('color', new THREE.BufferAttribute(cc2, 3)); const cm = new THREE.Mesh(core, SLICK_MAT); cm.scale.set(1, 1, 0.5); cm.quaternion.copy(knot.quaternion); cm.position.copy(knot.position); G.add(cm); }
  return { cap: G, locks: new THREE.Mesh(new THREE.BufferGeometry(), hairMat()) };
}
function buildHair(H, o) {   // H: the hair settings; o: { hr, hy, hs, pos, quat, hq, bodyAt(th, y), yTop, yLow, hooded }
  if (H.cut === 'slick') return slickHair(H, o);
  const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let sd = 20261128; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const { hr, hy, hs, hq } = o, NU = 200, NV = 240, W = NU + 1, base = HEAD_BASE, curl = H.curl / 100, vol = H.vol / 100;
  const c1 = new THREE.Color(H.c1), c2 = new THREE.Color(H.c2), tmp = new THREE.Color();
  // where hair grows: above a hairline that runs from the forehead down in front of the ear and round to the nape
  const above = P => { const a = Math.atan2(Math.abs(P[0]), P[2]); return P[1] - lerp(lerp(0.6, -0.02, sm(0.75, 1.45, a)), -0.42, sm(1.5, 2.5, a)); }, grows = P => above(P) > 0;
  // the scalp cap
  const cap = new THREE.BufferGeometry(), cp = new Float32Array(base.length * 3), cc = new Float32Array(base.length * 4), ci = [], inR = new Uint8Array(base.length);
  for (let k = 0; k < base.length; k++) { const P = base[k]; const ab = above(P); cp[3 * k] = P[0] * 1.02; cp[3 * k + 1] = P[1] * 1.02; cp[3 * k + 2] = P[2] * 1.02; inR[k] = ab > -0.06 ? 1 : 0; tmp.copy(H.mix === 'split' && P[0] > 0 ? c2 : c1).multiplyScalar(0.8); cc[4 * k] = tmp.r; cc[4 * k + 1] = tmp.g; cc[4 * k + 2] = tmp.b; cc[4 * k + 3] = clamp(0.5 + ab * 14, 0, 1); }   // the fourth value fades the cap out at the hairline, so its edge is a smooth line and not the steps of the mesh
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (inR[a] && inR[b] && inR[c] && inR[d]) ci.push(a, b, d, a, d, c); }
  cap.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cap.setAttribute('color', new THREE.BufferAttribute(cc, 4)); cap.setIndex(ci); cap.computeVertexNormals();
  const capMesh = new THREE.Mesh(cap, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, alphaTest: 0.5 })); capMesh.scale.setScalar(hr); capMesh.position.set(0, hy, 0.5);
  // head space <-> the figure's space
  const qi = o.quat.clone().invert(), V = new THREE.Vector3(), ctr = new THREE.Vector3(0, hy, 0.5);
  const out = P => V.set(P[0] * hr, P[1] * hr + hy, P[2] * hr + 0.5).multiplyScalar(hs).applyQuaternion(o.quat).add(o.pos);
  const A = 0.76 * hq.hW + 0.05, B = 1.04, C = 0.9 * hq.hD;
  const pos = [], col = [], uv = [], idx = [];
  const amp = 3.2 * curl * (1 - 0.7 * curl), lam = lerp(17, 2.4, Math.pow(curl, 0.7)), ramp = lerp(10, 1.2, curl), shrink = 1 / Math.sqrt(1 + Math.pow(TAU * amp * 0.7 / lam, 2));
  const kg = 0.5 - 0.24 * vol, ds = Math.max(H.len / 110, Math.min(Math.max(1, H.len / 46), lam / 7)), wide = 1.5 + 0.5 * vol;
  const N = 1700, t = new THREE.Vector3(), n = new THREE.Vector3(), bn = new THREE.Vector3(), p = new THREE.Vector3(), v = new THREE.Vector3(), prev = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3(), hc = out([0, 0, 0]).clone();
  for (let k = 0; k < N; k++) {
    const dy = 1 - 2 * (k + 0.5) / N, rr = Math.sqrt(1 - dy * dy), al = k * 2.399963, dx = rr * Math.cos(al), dz = rr * Math.sin(al);
    const j = Math.round(Math.acos(dy) / PI * NV), i = Math.round((((-Math.atan2(dx, dz) / TAU) % 1) + 1) % 1 * NU), P = base[j * W + i];
    const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd();
    if (!P || !grows(P)) continue;
    const side = Math.abs(P[0]) < 0.05 ? (r1 < 0.5 ? -1 : 1) : Math.sign(P[0]), off = 0.3 + (3.2 * vol + 1.2 * curl) * Math.pow(r2, 1.4);
    const two = H.mix === 'split' ? side > 0 : H.mix === 'streaks' ? r3 < 0.28 : false, shade = 0.94 + 0.12 * r4;
    p.copy(out(P)); n.set(P[0] / (A * A), P[1] / (B * B), P[2] / (C * C)).normalize().applyQuaternion(o.quat);
    const fr = sm(-0.45, 0.15, P[2]); v.set(side * (0.15 + 0.75 * fr), -0.35, -0.25 - 0.8 * (1 - fr)).applyQuaternion(o.quat);   // combed sideways from the parting in front, straight back and down behind the crown v.addScaledVector(n, -v.dot(n)).normalize(); p.addScaledVector(n, 0.15);
    const L = H.len * (0.82 + 0.18 * r5) * shrink, steps = Math.max(2, Math.ceil(L / ds)), path = [p.clone()];
    for (let m = 0; m < steps; m++) {
      prev.copy(p); v.y -= kg * ds; v.normalize(); p.addScaledVector(v, ds);
      q.copy(p).sub(o.pos).divideScalar(hs).applyQuaternion(qi).sub(ctr).divideScalar(hr);   // against the head, a little off it
      { const keep = 0.66 * A * sm(0, 0.3, q.z) * sm(0.7, 0.45, q.y); if (Math.abs(q.x) < keep) q.x = side * keep; }   // the face stays clear: hair that would fall across it is held to the side, as a curtain beside the cheek
      const a2 = A + off / hr, b2 = B + off / hr, c2e = C + off / hr, e = Math.sqrt(q.x * q.x / (a2 * a2) + q.y * q.y / (b2 * b2) + q.z * q.z / (c2e * c2e));
      const moved = e < 1 || q.z > 0; if (e < 1) q.multiplyScalar(1 / e); if (moved) { p.copy(q).multiplyScalar(hr).add(ctr).applyQuaternion(o.quat).multiplyScalar(hs).add(o.pos); }
      if (p.y < o.yTop) { const r = Math.hypot(p.x, p.z), R = o.bodyAt(Math.atan2(p.x, p.z), p.y) + 0.7 + off; if (r < R) { if (r < 1e-3) p.z = -R; else { p.x *= R / r; p.z *= R / r; } } }   // against the neck, shoulders and body
      v.copy(p).sub(prev); const l = v.length(); if (l < 1e-4) v.set(0, -1, 0); else v.multiplyScalar(1 / l);
      path.push(p.clone());
    }
    const ph = TAU * (r1 * curl * curl + 0.15 * r3), i0 = pos.length / 3, u0 = Math.floor(r4 * 4) / 4;
    for (let m = 0; m < path.length; m++) {
      const a = path[Math.max(0, m - 1)], b = path[Math.min(path.length - 1, m + 1)], c = path[m], sLen = m * ds, f = m / (path.length - 1);
      t.copy(b).sub(a).normalize(); n.set(c.x, c.y - Math.min(c.y, hc.y), c.z - hc.z * sm(hc.y - 2 * hr, hc.y - hr, c.y)).normalize(); bn.crossVectors(t, n).normalize(); n.crossVectors(bn, t).normalize();
      const psi = TAU * sLen / lam + ph, am = amp * sm(0, ramp, sLen), tw = 0;
      q.copy(c).addScaledVector(bn, am * 0.9 * Math.cos(psi)).addScaledVector(n, am * lerp(0.2, 0.6, sm(0.4, 0.8, curl)) * (1 + Math.sin(psi)));   // waves swing mostly sideways; ringlets also come out and in
      w.copy(bn).multiplyScalar(Math.cos(tw)).addScaledVector(n, Math.sin(tw)).multiplyScalar(0.5 * wide * (1 - 0.6 * sm(0.8, 1, f)));
      pos.push(q.x - w.x, q.y - w.y, q.z - w.z, q.x + w.x, q.y + w.y, q.z + w.z);
      tmp.copy(two ? c2 : c1); if (H.mix === 'tips') tmp.lerp(c2, sm(0.35, 0.8, f)); tmp.multiplyScalar(shade);
      col.push(tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b); uv.push(u0, f, u0 + 0.25, f);
      if (m) { const e0 = i0 + 2 * (m - 1); idx.push(e0, e0 + 1, e0 + 3, e0, e0 + 3, e0 + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { cap: capMesh, locks: new THREE.Mesh(g, hairMat()) };
}
// A hand with the bones of a real one: a palm, four fingers of three joints and a thumb of three, a little curled as a
// resting hand is. It is built in its own frame (wrist at the origin, fingers along +y, the palm facing +x, the thumb
// towards +z) for a figure 168 cm tall, and scaled and placed by the caller. `joints` draws it as an artist's wooden
// hand does: each bone a separate piece with a ball between it and the next, and a ball at the wrist. Without it the
// bones run into each other and no joint shows.
let HAND_PALM = null, HAND_SEG = null;
function handGroup(joints, wristR) {
  const G = new THREE.Group(), add = (geo, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, skin); m.userData.keepGeo = true; m.scale.set(sx, sy, sz); m.position.set(x, y, z); G.add(m); return m; };
  if (!HAND_PALM) HAND_PALM = gridGeo(28, 26, (u, v) => {   // the palm: flat, wider at the knuckles than at the wrist, thicker at the heel of the thumb
    /* counted round this way, the palm's faces look outwards; the other way they looked in, and from the back of the hand one saw into it */
    const ph = -TAU * u, c = Math.cos(ph), sn = Math.sin(ph), e = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 6))), sq = (t, q) => Math.sign(t) * Math.pow(Math.abs(t), q);
    const yy = lerp(0.2, 9.9, v), w = lerp(2.9, sn < 0 ? 3.65 : 4.1, smooth(0, 0.75, v)) /* the edge of the hand below the little finger is in line with that finger; a palm as wide there as on the index side stood out past it */, th = lerp(1.55, 1.25, v) + 0.45 * Math.exp(-Math.pow((v - 0.3) / 0.25, 2)) * Math.max(0, c) * Math.max(0, sn);
    return [sq(c, 0.75) * th * e, yy - 0.5 * Math.pow(Math.abs(sn), 3) * (sn < 0 ? 1 : 0.2) * smooth(0.8, 1, v), sq(sn, 0.6) * w * e];
  }, true);
  if (!HAND_SEG) HAND_SEG = new THREE.CylinderGeometry(0.9, 1, 1, 16, 1).translate(0, 0.5, 0);   // one bone: unit long from its base, a little narrower at the far end
  add(HAND_PALM, 1, 1, 1, 0, 0, 0);
  add(SPHERE, wristR * (joints ? 1.0 : 0.98), wristR * (joints ? 0.9 : 1.3), wristR * (joints ? 1.0 : 0.98), 0, joints ? -0.2 : 0.3, 0);   // the wrist
  // a chain of bones from a base point: each turns towards the palm by its own angle (about the hand's z axis)
  const chain = (base, yaw, lean, lens, r, bends) => {
    const P = new THREE.Group(); P.position.set(...base); P.rotation.set(0, 0, 0); P.rotateX(yaw); P.rotateZ(-lean); G.add(P); let at = P, rr = r;
    lens.forEach((L, i) => {
      const J = new THREE.Group(); J.rotation.z = -bends[i]; at.add(J);
      const ball = (rad) => { const m = new THREE.Mesh(SPHERE, skin); m.userData.keepGeo = true; m.scale.setScalar(rad); J.add(m); };
      const seg = new THREE.Mesh(HAND_SEG, skin); seg.userData.keepGeo = true;
      if (joints) { ball(rr * 1.0); seg.scale.set(rr * 0.9, L - rr * 1.25, rr * 0.9); seg.position.y = rr * 0.72; }   // a ball, then the bone, standing clear of the next ball
      else { ball(rr * 1.02); seg.scale.set(rr, L, rr); }
      J.add(seg);
      const nx = new THREE.Group(); nx.position.y = L; J.add(nx); at = nx; rr *= 0.9;
      if (i === lens.length - 1) { const tip = new THREE.Mesh(SPHERE, skin); tip.userData.keepGeo = true; tip.scale.set(rr * (joints ? 0.9 : 1), rr * 1.25, rr * (joints ? 0.9 : 1)); nx.add(tip); if (joints) tip.position.y = -rr * 0.5; }
    });
  };
  const D = PI / 180;
  // A positive first angle leans a bone towards the thumb's side of the hand (+z), a negative one towards the little finger's.
  // fingers: where each starts on the palm, its splay, its three bones, its thickness, and how far each joint is curled
  chain([0.1, 9.55, 2.95], 5 * D, 0, [3.5, 2.3, 1.9], 0.86, [10 * D, 16 * D, 9 * D]);     // index
  chain([0.1, 9.85, 1.0], 1 * D, 0, [3.9, 2.6, 2.0], 0.9, [12 * D, 18 * D, 10 * D]);       // middle
  chain([0.1, 9.6, -0.95], -3 * D, 0, [3.6, 2.4, 1.95], 0.84, [15 * D, 22 * D, 12 * D]);     // ring
  chain([0.1, 8.9, -2.8], -8 * D, 0, [2.8, 1.8, 1.7], 0.72, [18 * D, 26 * D, 14 * D]);       // little
  // thumb: its first bone starts inside the heel of the hand, near the wrist, and comes out through the side of the palm; the
  // ball of the thumb is a mound over it, so the thumb grows out of the hand and does not hang under it from a ball
  add(SPHERE, 1.2, 2.7, 1.55, 0.55, 3.3, 2.15).rotation.x = 0.5;
  chain([0.5, 1.5, 2.2], 46 * D, 10 * D, [4.9, 3.1, 2.6], 1.1, [0, 12 * D, 16 * D]);
  return G;
}
function ball(mat, sx, sy, sz, x, y, z) { const m = new THREE.Mesh(SPHERE, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.userData.keepGeo = true; return m; }

