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
// nose with a rounded ridge and tip, closed lips, a chin and a jaw that narrows from the skull, and two plain ears. It is shaped once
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
    const nl = 0.5 * q.hNoseL, tip = 0.2 - nl, t = clamp((0.2 - y) / nl, 0, 1.3), nh = q.hNoseP * (y > 0.2 ? 0.025 * g(y, 0.2, 0.12) : (0.025 + 0.185 * Math.pow(t, 1.2)) * sm(tip - 0.17, tip + 0.06, y));   // the ridge grows to the tip and is then eased away under it, so the tip is round, not a point
    d += nh * Math.exp(-Math.pow(ax / ((0.078 + 0.052 * t) * q.hNoseW + Math.max(0, y - 0.2) * 0.8), 2.25)) + 0.042 * Math.min(1.3, q.hNoseP) * g(ax, 0.115 * q.hNoseW, 0.07 * q.hNoseW) * g(y, tip + 0.01, 0.075);   // the nose: a broad, round-topped ridge that grows to the tip and is cut under, and the wings beside it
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
// The two hands' fingers, thumb last: where each starts in the hand's frame (wrist at the origin, fingers along +y, the palm
// facing +x, the thumb towards +z), its splay, its lean, the lengths of its three bones, its thickness (for the natural hand
// one at each joint) and how far each joint is curled. A positive splay leans a finger towards the thumb, a negative one
// towards the little finger. Both hands are drawn from this, and so are the bones the x-ray shows inside them.
const HAND_D = PI / 180, deg = a => a.map(v => v * HAND_D), HAND_FINGERS = {
  jointed: [[[0.1, 9.55, 2.95], 5, 0, [3.5, 2.3, 1.9], 0.86, [10, 16, 9]], [[0.1, 9.85, 1.0], 1, 0, [3.9, 2.6, 2.0], 0.9, [12, 18, 10]], [[0.1, 9.6, -0.95], -3, 0, [3.6, 2.4, 1.95], 0.84, [15, 22, 12]], [[0.1, 8.9, -2.8], -8, 0, [2.8, 1.8, 1.7], 0.72, [18, 26, 14]], [[0.5, 1.5, 2.2], 46, 10, [4.9, 3.1, 2.6], 1.1, [0, 12, 16]]],
  natural: [[[0.05, 8.9, 2.9], 5, 0, [4.0, 2.4, 1.8], [0.94, 0.8, 0.7, 0.55], [10, 16, 9]], [[0, 9.2, 0.98], 1, 0, [4.4, 2.7, 1.95], [0.96, 0.83, 0.72, 0.56], [12, 18, 10]], [[0, 8.9, -0.95], -3, 0, [4.1, 2.5, 1.9], [0.92, 0.78, 0.68, 0.53], [15, 22, 12]], [[0.1, 8.1, -2.75], -8, 0, [3.3, 1.9, 1.6], [0.82, 0.68, 0.6, 0.46], [18, 26, 14]], [[0.55, 2.2, 1.7], 43, 10, [4.6, 3.1, 2.4], [1.35, 1.05, 0.95, 0.62], [0, 12, 16]]],
};
// The natural hand's bend at t cm along a finger: the curl of each joint is spread over some of the length on both sides.
const fingerDir = (lean, lens, bends) => t => { let a = lean, j = 0; for (let i = 0; i < lens.length; i++) { a += bends[i] * smooth(j - 0.9, j + 0.9, t); j += lens[i]; } return a; };
// The joints of one finger: its base and the far end of each bone, in the hand's frame.
function fingerJoints(kind, n) {
  const [base, yaw0, lean0, lens, , bends0] = HAND_FINGERS[kind][n], yaw = yaw0 * HAND_D, lean = lean0 * HAND_D, bends = deg(bends0), step = (p, a, L) => [p[0] + Math.sin(a) * L, p[1] + Math.cos(a) * Math.cos(yaw) * L, p[2] + Math.cos(a) * Math.sin(yaw) * L], dir = fingerDir(lean, lens, bends), out = [base]; let p = base, t = 0, a = lean;
  lens.forEach((L, i) => { if (kind === 'natural') for (let k = 0; k < 12; k++) { p = step(p, dir(t + L / 12 * (k + 0.5)), L / 12); } else { a += bends[i]; p = step(p, a, L); } t += L; out.push(p); });
  return out;
}
// Where a hand sits: its wrist, its axes and its scale (both hands are drawn 19.15 cm from the wrist to the tip of the middle
// finger, held flat). The arm's side axis points away from the body on both arms, so the palm is turned to face it; the right
// hand is the left one mirrored.
function handPlace(b, sgn) {
  const hp = b.armPoint(sgn, 0, b.armLen + 0.045 * b.M.height, 0), f = b.armFrame(sgn, b.armLen), kh = b.handLen / 19.15, yA = new THREE.Vector3(hp[0] - f.c[0], hp[1] - f.c[1], hp[2] - f.c[2]).normalize(), xA = new THREE.Vector3(...f.A.u).negate(), zA = new THREE.Vector3().crossVectors(xA, yA);
  return { kh, put: o => { o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA)); o.position.set(...f.c); o.scale.set(kh, kh, kh * sgn); return o; } };
}
// What the x-ray shows inside a hand: wrist bones, the five bones of the palm, and the finger bones between their joints.
// kind: 'natural' or 'jointed', or 'ellipsoid', whose hand has no fingers; the bones then lie straight and close together, inside it.
// robot: thick shells with a ball at each joint and a solid palm, in place of bones.
function handBones(kind, mat, robot) {
  const G = new THREE.Group(), add = (geo, p, s) => { const m = new THREE.Mesh(geo, mat); m.userData.keepGeo = true; m.position.set(...p); m.scale.set(...s); G.add(m); return m; }, knob = (p, r) => add(SPHERE, p, [r, r, r]);
  const bone = (a, c, ra, rc, gap) => {   // a shaft between two joints, thickened at both ends
    const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), d = C.clone().sub(A), L = d.length(); d.normalize(); const P = A.clone().addScaledVector(d, gap), len = L - 2 * gap, m = add(HAND_SEG, P.toArray(), [(ra + rc) / 2, len, (ra + rc) / 2]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    if (!robot) { knob(P.toArray(), ra * 1.25); knob(P.clone().addScaledVector(d, len).toArray(), rc * 1.2); }
  };
  if (!HAND_SEG) HAND_SEG = new THREE.CylinderGeometry(0.9, 1, 1, 16, 1).translate(0, 0.5, 0);
  const flat = kind === 'ellipsoid', k = flat ? 'jointed' : kind, sq = p => flat ? [0, p[1] * 0.83, p[2] * 0.55] : p;
  if (robot) add(SPHERE, sq([0.1, 5.2, 0.05]), [0.8, 4.1, flat ? 1.5 : 2.9]);
  else for (const [yy, zs] of [[0.35, [-1.25, -0.42, 0.42, 1.25]], [1.45, [-1.2, -0.4, 0.4, 1.2]]]) for (const z of zs) add(SPHERE, sq([0, yy, z]), [0.52, 0.58, flat ? 0.3 : 0.5]);
  for (let n = 0; n < 5; n++) {
    let J = fingerJoints(k, n); const spec = HAND_FINGERS[k][n], thin = i => Math.min(Array.isArray(spec[4]) ? spec[4][i] : spec[4] * Math.pow(0.9, i), 1);
    if (flat) { const [, , , lens] = spec; J = [J[0]]; lens.forEach(L => { const p = J[J.length - 1], a = n === 4 ? 0.5 : 0; J.push([0, p[1] + L * Math.cos(a), p[2] + L * Math.sin(a) * 0.4 - (n < 4 ? Math.sign(p[2]) * 0.35 : 0)]); }); }
    J = J.map(sq);
    const last = J.length - 1, tip = J[last - 1].map((c, i) => lerp(c, J[last][i], robot ? 0.86 : 0.82)); J[last] = tip;   // the flesh goes on past the last bone
    if (n < 4 && !robot) bone(sq([0, 2.0, [0.95, 0.35, -0.35, -0.95][n]]), J[0].map((c, i) => c + (i === 1 ? -0.1 : 0)), 0.36, 0.42, 0.12);
    for (let i = 0; i < last; i++) { const r = robot ? thin(i) * 0.72 : Math.min(0.4, thin(i + 1) * 0.5); bone(J[i], J[i + 1], r, r * 0.88, robot ? thin(i) * 0.5 : 0.1); if (robot) knob(J[i], thin(i) * 0.78); }
    if (robot) knob(J[last], thin(last) * 0.6);
  }
  return G;
}
// A hand with the bones of a real one: a palm, four fingers of three joints and a thumb of three, a little curled as a
// resting hand is. It is built in its own frame (wrist at the origin, fingers along +y, the palm facing +x, the thumb
// towards +z) 19.15 cm long, and scaled and placed by the caller. It is drawn as an artist's wooden
// hand is: each bone a separate piece with a ball between it and the next, and a ball at the wrist. The natural hand is smoothHand.
let HAND_PALM = null, HAND_SEG = null;
function handGroup(wristR, oval) {
  const G = new THREE.Group(), add = (geo, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, skin); m.userData.keepGeo = true; m.scale.set(sx, sy, sz); m.position.set(x, y, z); G.add(m); return m; };
  if (!HAND_PALM) HAND_PALM = gridGeo(28, 26, (u, v) => {   // the palm: flat, wider at the knuckles than at the wrist, thicker at the heel of the thumb
    /* counted round this way, the palm's faces look outwards; the other way they looked in, and from the back of the hand one saw into it */
    const ph = -TAU * u, c = Math.cos(ph), sn = Math.sin(ph), e = Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 6))), sq = (t, q) => Math.sign(t) * Math.pow(Math.abs(t), q);
    const yy = lerp(0.2, 9.9, v), w = lerp(2.9, sn < 0 ? 3.65 : 4.1, smooth(0, 0.75, v)) /* the edge of the hand below the little finger is in line with that finger; a palm as wide there as on the index side stood out past it */, th = lerp(1.55, 1.25, v) + 0.45 * Math.exp(-Math.pow((v - 0.3) / 0.25, 2)) * Math.max(0, c) * Math.max(0, sn);
    return [sq(c, 0.75) * th * e, yy - 0.5 * Math.pow(Math.abs(sn), 3) * (sn < 0 ? 1 : 0.2) * smooth(0.8, 1, v), sq(sn, 0.6) * w * e];
  }, true);
  if (!HAND_SEG) HAND_SEG = new THREE.CylinderGeometry(0.9, 1, 1, 16, 1).translate(0, 0.5, 0);   // one bone: unit long from its base, a little narrower at the far end
  add(HAND_PALM, 1, 1, 1, 0, 0, 0);
  add(SPHERE, wristR * oval[0], wristR * 0.9, wristR * oval[1], 0, -0.2, 0);   // the wrist
  // a chain of bones from a base point: each turns towards the palm by its own angle (about the hand's z axis)
  const chain = (base, yaw, lean, lens, r, bends) => {
    const P = new THREE.Group(); P.position.set(...base); P.rotation.set(0, 0, 0); P.rotateX(yaw); P.rotateZ(-lean); G.add(P); let at = P, rr = r;
    lens.forEach((L, i) => {
      const J = new THREE.Group(); J.rotation.z = -bends[i]; at.add(J);
      const ball = (rad) => { const m = new THREE.Mesh(SPHERE, skin); m.userData.keepGeo = true; m.scale.setScalar(rad); J.add(m); };
      const seg = new THREE.Mesh(HAND_SEG, skin); seg.userData.keepGeo = true;
      ball(rr); seg.scale.set(rr * 0.9, L - rr * 1.25, rr * 0.9); seg.position.y = rr * 0.72;   // a ball, then the bone, standing clear of the next ball
      J.add(seg);
      const nx = new THREE.Group(); nx.position.y = L; J.add(nx); at = nx; rr *= 0.9;
      if (i === lens.length - 1) { const tip = new THREE.Mesh(SPHERE, skin); tip.userData.keepGeo = true; tip.scale.set(rr * 0.9, rr * 1.25, rr * 0.9); nx.add(tip); tip.position.y = -rr * 0.5; }
    });
  };
  const of = n => { const [base, yaw, lean, lens, r, bends] = HAND_FINGERS.jointed[n]; chain(base, yaw * HAND_D, lean * HAND_D, lens, r, deg(bends)); };
  for (let n = 0; n < 4; n++) of(n);
  // thumb: its first bone starts inside the heel of the hand, near the wrist, and comes out through the side of the palm; the
  // ball of the thumb is a mound over it, so the thumb grows out of the hand and does not hang under it from a ball
  add(SPHERE, 1.2, 2.7, 1.55, 0.55, 3.3, 2.15).rotation.x = 0.5;
  of(4);
  return G;
}
// The natural hand: one continuous surface, not bones pushed together. The bones are round cones in the same frame as
// handGroup; they are melted into each other (a smooth minimum of their distances) and the surface is read off a grid
// (surface nets), once. The forearm's last HAND_CUFF cm are part of it, so there is no seam at the wrist either.
let HAND_SMOOTH = null; const HAND_CUFF = 16, HAND_R0 = 3;   // HAND_R0: the forearm's radius at the top of the kept copy
const handArmA = y => lerp(HAND_R0, 2.1, smooth(-16, 0.3, y)), handArmB = y => lerp(HAND_R0, 2.7, smooth(-16, 0.3, y));   // its half thickness and half width on down to the wrist
function smoothHandBase() {
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  // distance to a round cone from a to b, radii ra to rb (the radius is taken at the nearest point of the bone)
  const cone = (a, b, ra, rb) => { const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, dd = dx * dx + dy * dy + dz * dz; return (x, y, z) => { const px = x - ax, py = y - ay, pz = z - az; let t = (px * dx + py * dy + pz * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t; return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t); }; };
  // a finger is one bent line of short cones: the curl of each joint is spread over some of the length on both sides, so nothing swells or creases at a joint
  const finger = (base, yaw, lean, lens, rs, bends) => {
    const ends = lens.map((L, i) => lens.slice(0, i + 1).reduce((s, v) => s + v, 0)), T = ends[lens.length - 1], N = 22, rad = SF.pchip([0, 1.8, ...ends], [rs[0] * 0.6, rs[0] * 0.93, ...rs.slice(1)]) /* thinner where it starts inside the palm, or the knuckles swell */, dir = fingerDir(lean, lens, bends), out = [], mid = [0, 0, 0]; let p = base;
    for (let i = 0; i < N; i++) { const a = dir(T * (i + 0.5) / N), L = T / N, q = [p[0] + Math.sin(a) * L, p[1] + Math.cos(a) * Math.cos(yaw) * L, p[2] + Math.cos(a) * Math.sin(yaw) * L]; out.push(cone(p, q, rad(L * i), rad(L * (i + 1)))); p = q; if (i === N >> 1) for (let k = 0; k < 3; k++) mid[k] = q[k]; }
    const far = T / 2 + T / N + rs[0];   // no point of the finger is further than this from its middle, so most of the hand can be passed over
    return (x, y, z) => { const gap = Math.sqrt((x - mid[0]) ** 2 + (y - mid[1]) ** 2 + (z - mid[2]) ** 2) - far; if (gap > 2) return gap; let d = 1e9; for (const c of out) { const e = c(x, y, z); if (e < d) d = e; } return d; };
  };
  const F = HAND_FINGERS.natural.map(([base, yaw, lean, lens, rs, bends]) => finger(base, yaw * HAND_D, lean * HAND_D, lens, rs, deg(bends)));
  const palm = [cone([0, 1.6, 0.95], [0, 8.6, 2.8], 1.2, 0.95), cone([0, 1.6, 0.35], [0, 9.0, 0.95], 1.2, 0.97), cone([0, 1.6, -0.35], [0, 8.7, -0.95], 1.2, 0.93), cone([0.05, 1.6, -0.95], [0.1, 8.0, -2.65], 1.2, 0.84),
    cone([0.35, 2.4, 1.5], [0.6, 4.6, 2.6], 1.1, 1.05) /* ball of the thumb */, cone([0.35, 2.8, -1.5], [0.25, 5.2, -2.1], 0.95, 0.8) /* heel of the hand */];
  // the forearm and wrist: round at the top, narrowing and flattening to the wrist's oval over the whole of the lower forearm, as an arm does
  const wrist = (x, y, z) => { const u = smooth(-2, 3, y), in_ = smooth(-0.5, 7.5, y), a = lerp(lerp(handArmA(y), 1.45, u), 0.2, in_), b = lerp(lerp(handArmB(y), 2.45, u), 0.3, in_); return Math.max((Math.sqrt(x * x / (a * a) + z * z / (b * b)) - 1) * Math.min(a, b), y - 7); };   // and thinning out inside the palm, so it has no end to show
  const f = (x, y, z) => {
    if (y < -3) return wrist(x, y, z);   // nothing of the hand reaches this far up
    let d = palm[0](x, y, z); for (let i = 1; i < palm.length; i++) d = smin(d, palm[i](x, y, z), 1.0);
    d = smin(d, wrist(x, y, z), 1.6);
    let g = 1e9; for (let i = 0; i < 4; i++) g = Math.min(g, F[i](x, y, z));
    return smin(smin(d, g, 0.9), F[4](x, y, z), 1.4);
  };
  // the grid, in blocks: a block whose middle is further from the surface than its own half diagonal is left out
  const h = 0.2, B = 5, lo = [-4, -HAND_CUFF - 1, -5.2], n = [13, 39, 17].map(v => v * B), [nx, ny, nz] = n, at = (i, j, k) => i + (nx + 1) * (j + (ny + 1) * k);
  const V = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)).fill(9), done = new Uint8Array(V.length), vid = new Int32Array(V.length).fill(-1), idx = [], cells = []; let pos = [], nor = [];
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const c = f(lo[0] + (I + B / 2) * h, lo[1] + (J + B / 2) * h, lo[2] + (K + B / 2) * h); if (Math.abs(c) > B * h * 0.87 + 0.5) { if (c < 0) for (let k = K; k <= K + B; k++) for (let j = J; j <= J + B; j++) for (let i = I; i <= I + B; i++) if (!done[at(i, j, k)]) V[at(i, j, k)] = -9; continue; }
    for (let k = K; k <= K + B; k++) for (let j = J; j <= J + B; j++) for (let i = I; i <= I + B; i++) { const o = at(i, j, k); if (!done[o]) { done[o] = 1; V[o] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); } }
    cells.push([I, J, K]);
  }
  const C8 = [0, 1, 2, 3, 4, 5, 6, 7].map(q => [q & 1, (q >> 1) & 1, q >> 2]), E12 = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const each = fn => { for (const [I, J, K] of cells) for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) fn(i, j, k); };
  each((i, j, k) => {
    const v = C8.map(c => V[at(i + c[0], j + c[1], k + c[2])]); let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m++;
    if (m === 0 || m === 8) return;
    let s = [0, 0, 0], cnt = 0; for (const [a, b] of E12) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) s[q] += lerp(C8[a][q], C8[b][q], t); cnt++; }
    let p = [lo[0] + (i + s[0] / cnt) * h, lo[1] + (j + s[1] / cnt) * h, lo[2] + (k + s[2] / cnt) * h];
    { const e = 0.02, d = f(...p), G = [f(p[0] + e, p[1], p[2]) - d, f(p[0], p[1] + e, p[2]) - d, f(p[0], p[1], p[2] + e) - d], l = Math.hypot(...G) || 1; p = p.map((x, q) => x - G[q] / l * clamp(d, -h / 2, h / 2)); }   // onto the surface itself
    { const e = 0.05, G = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], l = Math.hypot(...G) || 1; nor.push(...G.map(v => v / l)); }   // shaded by the form itself, not by the triangles
    vid[at(i, j, k)] = pos.length / 3; pos.push(...p);
  });
  each((i, j, k) => {
    const a = V[at(i, j, k)] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const d = [0, 0, 0]; d[ax] = 1; if (a === (V[at(i + d[0], j + d[1], k + d[2])] < 0)) continue;
      const u = [0, 0, 0], w = [0, 0, 0]; u[(ax + 1) % 3] = 1; w[(ax + 2) % 3] = 1; if (i < u[0] + w[0] || j < u[1] + w[1] || k < u[2] + w[2]) continue;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([r, t]) => vid[at(i - u[0] * r - w[0] * t, j - u[1] * r - w[1] * t, k - u[2] * r - w[2] * t)]); if (q.some(x => x < 0)) continue;
      idx.push(...(a ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
    }
  });
  // the last unevenness is ironed out: each point moves to the middle of its neighbours, then a little more than back again so nothing
  // shrinks; the shading is averaged the same way
  const nb = Array.from({ length: pos.length / 3 }, () => new Set()); for (let o = 0; o < idx.length; o += 3) for (let q = 0; q < 3; q++) { nb[idx[o + q]].add(idx[o + (q + 1) % 3]); nb[idx[o + (q + 1) % 3]].add(idx[o + q]); }
  nb.forEach((set, v) => { nb[v] = [...set]; });
  const iron = (A, w) => { const B2 = A.slice(); nb.forEach((set, v) => { if (!set.length) return; for (let q = 0; q < 3; q++) { let m = 0; for (const u of set) m += A[3 * u + q]; B2[3 * v + q] = lerp(A[3 * v + q], m / set.length, w); } }); return B2; };
  for (let it = 0; it < 6; it++) pos = iron(iron(pos, 0.6), -0.63);
  for (let it = 0; it < 6; it++) nor = iron(nor, 0.6);
  for (let o = 0; o < pos.length; o += 3) {   // the forearm part: exactly round, and cut off level at the top
    const y = pos[o + 1], w = 1 - smooth(-15.9, -15.2, y), r = Math.hypot(pos[o], pos[o + 2]) || 1, s = lerp(1, HAND_R0 / r, w), R = [pos[o] / r, 0, pos[o + 2] / r]; pos[o] *= s; pos[o + 2] *= s; for (let q = 0; q < 3; q++) nor[o + q] = lerp(nor[o + q], R[q], w);
  }
  const keep = []; for (let o = 0; o < idx.length; o += 3) { if (idx.slice(o, o + 3).some(v => pos[3 * v + 1] > -HAND_CUFF)) keep.push(idx[o], idx[o + 1], idx[o + 2]); }
  for (let o = 1; o < pos.length; o += 3) if (pos[o] < -HAND_CUFF) pos[o] = -HAND_CUFF;
  return { pos, nor, idx: keep };
}
// the kept copy fitted to a figure's forearm: secOf(y) is the arm's half thickness and half width at y in the hand's frame (y < 0 is
// up the arm). ky shortens the forearm part where the arm is too short for it.
function smoothHand(secOf, ky) {
  const { pos, nor, idx } = HAND_SMOOTH || (HAND_SMOOTH = smoothHandBase()), p = Float32Array.from(pos), q = Float32Array.from(nor), g = new THREE.BufferGeometry();
  const fit = y => { const v = Math.min(y, 0), S2 = secOf(v * ky), k = smooth(-1, 5, y); return [lerp(S2[0] / handArmA(v), 1, k), lerp(S2[1] / handArmB(v), 1, k)]; };
  for (let o = 0; o < p.length; o += 3) {   // the normals follow the stretch
    const x = p[o], y = p[o + 1], z = p[o + 2], s = fit(y), hi = fit(y + 0.05), lo = fit(y - 0.05), k1 = y < 0 ? ky : 1; p[o] = x * s[0]; p[o + 1] = y * k1; p[o + 2] = z * s[1];
    const nx = nor[o] / s[0], nz = nor[o + 2] / s[1], n = [nx, (nor[o + 1] - (hi[0] - lo[0]) / 0.1 * x * nx - (hi[1] - lo[1]) / 0.1 * z * nz) / k1, nz], l = Math.hypot(...n) || 1; for (let k = 0; k < 3; k++) q[o + k] = n[k] / l;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setIndex(idx);
  return new THREE.Mesh(g, skin);
}
function ball(mat, sx, sy, sz, x, y, z) { const m = new THREE.Mesh(SPHERE, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.userData.keepGeo = true; return m; }

