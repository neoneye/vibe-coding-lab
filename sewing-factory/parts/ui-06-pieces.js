// -------- fabric textures
const texCache = new Map();
function fabKey(f) { return `${f.cloth}|${f.print}|${f.colour}`; }
// The demonstration cloth of The Dress: where the lamp falls on it, it takes the colours the overexposed 2015 photo
// gave (blue turns blue-white, black turns golden brown); in shade it keeps its own. Every cloth material carries the
// same small addition to its shader, switched by one number, so changing cloth never needs a new program.
const SUN_DIR = sun.position.clone().normalize();
function photoCloth(mat, cl) {
  mat.userData.uPhoto = { value: cl.photo ? 1 : 0 };
  mat.userData.uDuo = { value: new THREE.Color(cl.duo || '#000') }; mat.userData.uDuoK = { value: cl.duo ? 1 : 0 };   // duo: the colour the cloth turns where it is seen at a slant
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDuo = mat.userData.uDuo; sh.uniforms.uDuoK = mat.userData.uDuoK;
    sh.uniforms.uPhoto = mat.userData.uPhoto; sh.uniforms.uSun = { value: SUN_DIR };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPhoto;\nuniform vec3 uSun;\nuniform vec3 uDuo;\nuniform float uDuoK;')
      .replace('#include <lights_physical_fragment>', `if (uDuoK > 0.5) { float dk = abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb = mix(uDuo, diffuseColor.rgb, smoothstep(0.62, 0.985, dk)); }
#include <lights_physical_fragment>`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (uPhoto > 0.5) {
        vec3 pn = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        float pk = smoothstep(0.0, 0.34, dot(pn, normalize((viewMatrix * vec4(uSun, 0.0)).xyz)));
        float pd = smoothstep(0.03, 0.16, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
        float pl = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)) * 4.0, 0.0, 1.0);
        vec3 gold = mix(vec3(0.16, 0.10, 0.025), vec3(0.42, 0.29, 0.09), pl * 6.0 > 1.0 ? 1.0 : pl * 6.0);
        vec3 pale = mix(vec3(0.50, 0.55, 0.78), vec3(0.86, 0.88, 1.0), pl);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(gold, pale, pd), pk);
      }`);
  };
}
let sockMat = null;
function sockOpen() { const open = !!(sockMat.map && sockMat.map.userData.open); if (sockMat.transparent !== open) { sockMat.transparent = open; sockMat.depthWrite = !open; sockMat.alphaTest = open ? 0.04 : 0; sockMat.polygonOffset = open; sockMat.polygonOffsetFactor = -2; sockMat.polygonOffsetUnits = -2; sockMat.needsUpdate = true; } }
function fabTex(f) {
  const k = fabKey(f); if (texCache.has(k)) return texCache.get(k);
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  c.getContext('2d').putImageData(new ImageData(SF.fabricTile(f.cloth, f.print, f.colour, N), N, N), 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
  { const d = c.getContext('2d').getImageData(0, 0, N, N).data; let open = false; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 250) { open = true; break; } t.userData.open = open; }   // a net, lace or punched cloth: its holes are really holes
  texCache.set(k, t); if (texCache.size > 40) { const first = texCache.keys().next().value; texCache.get(first).dispose(); texCache.delete(first); }
  return t;
}
const zipTexs = {}, ZIPS = { metal: ['#22252b', '#b9b3a2'], black: ['#0d0d0f', '#3a3a40'], gold: ['#cfb48c', '#e8c35a'], white: ['#e4e7ec', '#b9bec6'], teal: ['#5b55c4', '#8fb6d8'], rose: ['#cf9384', '#e6c493'], silver: ['#141417', '#d9dce1'], redsilver: ['#b3201d', '#dcdfe4'] };   // the tape and the teeth: black is a black zip with plastic teeth, gold brass teeth on beige tape
function zipTexture(style) {
  const k = ZIPS[style] ? style : 'metal'; if (zipTexs[k]) return zipTexs[k];
  const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'), black = k === 'black';
  g.fillStyle = ZIPS[k][0]; g.fillRect(0, 0, 64, 32); g.fillStyle = ZIPS[k][1];
  for (let i = 0; i < 4; i++) { const wide = black || /silver/.test(k); g.fillRect(wide ? 18 : 24, i * 8 + 1, wide ? 16 : 10, 3); g.fillRect(30, i * 8 + 5, wide ? 16 : 10, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO; return zipTexs[k] = t;
}
const masks = {};
function maskTex(flip) {
  if (masks[flip]) return masks[flip];
  const M = SF.scrollMotif(), d = new Uint8Array(M.S * M.S * 4); for (let j = 0; j < M.S; j++) for (let i = 0; i < M.S; i++) { const k = 4 * (j * M.S + i); d[k] = d[k + 1] = d[k + 2] = 255 * M.cov[(M.S - 1 - j) * M.S + (flip ? M.S - 1 - i : i)]; d[k + 3] = 255; }   // the picture's first row is at the top
  const t = new THREE.DataTexture(d, M.S, M.S); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = MAX_ANISO; t.needsUpdate = true; return masks[flip] = t;
}
const fabOf = id => S.over[id] || (garment && garment.byId[id] && garment.byId[id].spec.fab ? { ...S.fabric, ...garment.byId[id].spec.fab } : S.fabric);   // a piece may come with its own print (the mesh panels)

// -------- pieces as meshes with three placements: table, floating, worn
function tableXZ(p, i) {
  const pl = marker.place[p.id];
  if (pl) return [TX0 + 12 + pl.along, -marker.width / 2 + pl.across];
  const Y = tray();
  return [TX0 + 12 + marker.length + 16 + p.h / 2 + Math.floor(i / Y.zipRows) * (Y.zipLen + 6), -marker.width / 2 + 12 + (i % Y.zipRows) * 9];   // trims tray
}
// The tray beside the cloth: zips in columns, and after them the buttons and other small parts in columns.
function tray() {
  const z = garment.pieces.filter(p => p.spec.kind === 'zip'), zipLen = Math.max(0, ...z.map(p => p.h)), zipRows = Math.max(1, Math.floor((marker.width - 24) / 9) + 1), zipW = z.length ? Math.ceil(z.length / zipRows) * (zipLen + 6) : 0, rows = Math.floor((marker.width - 24) / 5) + 1;
  return { zipLen, zipRows, zipW, rows, w: zipW + Math.ceil(garment.trims.length / rows) * 5 };
}
const shoulderSurf = {};   // per side: the skin surface from the shoulder on to the arm, set when the figure is built
function buildPieces() {
  for (const o of objs) if (o.worn) pendingDispose.push(o.worn);
  retire(cloth); objs = []; trimObjs = []; opLines = [];
  const firstOp = id => { const i = garment.ops.findIndex(o => o.used.includes(id)); return i < 0 ? 0 : i; };
  let nZip = 0;
  garment.pieces.forEach((p, n) => {
    const W = p.nu + 1, N = W * (p.nv + 1), zip = p.spec.kind === 'zip';
    const T = new Float32Array(N * 3), F = new Float32Array(N * 3), uv = new Float32Array(N * 2);
    const [tx, tz] = tableXZ(p, zip ? nZip++ : 0);
    // exploded frame: keep the piece upright and facing away from the body
    const fr = p.frame; let nh = [fr.n[0], 0, fr.n[2]]; if (Math.hypot(nh[0], nh[2]) < 0.2) nh = [fr.c[0], 0, fr.c[2] || 1]; nh = SF.vec.norm(nh);
    let ax, ay;
    if (Math.abs(fr.ey[1]) >= Math.abs(fr.ex[1])) { ay = [0, Math.sign(fr.ey[1]) || 1, 0]; ax = SF.vec.cross(ay, nh); }
    else { ax = [0, Math.sign(fr.ex[1]) || 1, 0]; ay = SF.vec.cross(nh, ax); }
    const D = 30 + 9 * Math.max(0, p.spec.layer || 0) + (p.spec.ribbon ? 8 : 0), half = Math.max(Math.abs(ax[1]) * p.w, Math.abs(ay[1]) * p.h) / 2;
    const c = [fr.c[0] + nh[0] * D, Math.max(fr.c[1], half + 4), fr.c[2] + nh[2] * D];
    for (let k = 0; k < N; k++) {
      const X = p.flat[2 * k], Y = p.flat[2 * k + 1], uX = p.worn ? p.worn.flat[2 * k] : X, uY = p.worn ? p.worn.flat[2 * k + 1] : Y;   /* a piece cut wider than it is worn keeps the scale of its cloth on the figure */
      T[3 * k] = tx + Y; T[3 * k + 1] = TY + 0.5 + 0.01 * n - turnG.position.y; T[3 * k + 2] = tz + X;   // the figure's group moves up and down with heels and stance; the table does not
      for (let a = 0; a < 3; a++) F[3 * k + a] = c[a] + ax[a] * X + ay[a] * Y;
      uv[2 * k] = zip || p.spec.place ? (X / p.w + 0.5) : uX / SF.TILE_CM; uv[2 * k + 1] = zip ? Y / 1.6 : p.spec.place ? Y / p.h + 0.5 : uY / SF.TILE_CM;   /* place: a placement print, one picture across the whole piece */
    }
    const idx = [];
    for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) { const a = j * W + i, b = a + 1, cc = a + W, d = cc + 1; idx.push(a, b, d, a, d, cc); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const f = fabOf(p.id), cl = SF.CLOTHS[f.cloth];
    const mat = zip ? new THREE.MeshStandardMaterial({ ...(p.spec.hidden ? { color: p.spec.zipColour || '#121215' } : { map: zipTexture(p.spec.zipStyle || (p.spec.black ? 'black' : 'metal')) }), roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide })
      : new THREE.MeshPhysicalMaterial({ iridescence: cl.irid || 0, iridescenceIOR: cl.metal ? 1.6 : 2.3, iridescenceThicknessRange: cl.metal ? [240, 520] : [250, 620], iridescenceThicknessMap: cl.irid && (!cl.metal || cl.flat) ? iridMap() : null, map: fabTex(f), roughness: cl.rough, metalness: cl.metal || 0, envMap: clothEnv(cl), envMapIntensity: 1.3, normalMap: clothRelief(cl), normalScale: FOIL_N, side: THREE.DoubleSide });
    if (p.spec.mask) mat.alphaMap = maskTex(p.spec.flip);   // a motif that is cut out along its own outline
    if (!zip) { photoCloth(mat, cl); clothGlow(mat, cl); }
    const mesh = new THREE.Mesh(g, mat); mesh.userData.piece = p.id; cloth.add(mesh);
    const o = { p, mesh, T, F, W: p.pos, f: 0, w: 0, tf: 0, tw: 0, first: firstOp(p.id), dirty: true, decor: null };
    if (!zip) o.decor = buildDecor(p, tx, tz, n);
    // The hidden top of a set-in sleeve. The pattern piece ends at the armhole seam, which at rest lies round the
    // root of the arm; above it the arm is buried in the shoulder. Swing the arm forward or up and that buried part
    // comes out ahead of the seam, bare. On a real garment the sleeve head and the stretched bodice cover it, so a
    // close tube in the sleeve's own cloth is kept on the top of the arm, with a ball over the shoulder joint. It is
    // inside the sleeve at rest and only shows where the arm has moved out from under the seam.
    if (p.spec.weld && /^sleeve[LR]$/.test(p.id)) {
      const sgn = p.id.endsWith('L') ? 1 : -1, b = body, tEnd = p.spec.B(0)[1], tUa = p.spec.T(0)[1], tW = tUa + (p.spec.weld.depth || 0.45) * (tEnd - tUa),
        // It reaches a little past the part of the sleeve that is eased across to the armhole (up to 40 % of a jacket's
        // sleeve): with the arm swung and bent, that part can cut inside the arm as far down as the elbow.
        t1 = Math.min(Math.max(0.36 * b.armLen, tW + 4), tEnd - 1.5) /* never past the end of a short sleeve */, liner = new THREE.Group(), off = p.spec.weld.over ? 0.18 /* under a close sleeve, which lies 0.4 cm off the arm */ : 0.33;
      // over the shoulder: the skin's own surface there (it swells past the arm's plain radius over the deltoid), a little proud of it
      if (shoulderSurf[sgn]) liner.add(new THREE.Mesh(gridGeo(28, 22, (u, v) => { const P = shoulderSurf[sgn](sgn > 0 ? TAU * u : -TAU * u, v), c = b.armFrame(sgn, lerp(-3.5, 13, v)).c, d = [P[0] - c[0], P[1] - c[1], P[2] - c[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; return [P[0] + d[0] / l * off, P[1] + d[1] / l * off, P[2] + d[2] / l * off]; }, true), mat));
      // and on down the upper arm
      if (t1 > 12.5) liner.add(new THREE.Mesh(gridGeo(24, 16, (u, v) => { const t = lerp(12.5, t1, v); return b.armPoint(sgn, (sgn > 0 ? u : 1 - u) * TAU, t, b.armR(Math.min(b.armLen, Math.max(0, t))) + off); }, true), mat));
      const ball = new THREE.Mesh(new THREE.SphereGeometry((b.armR(0) + 0.2) * (p.spec.weld.ball || 1), 24, 16), mat); ball.position.set(...b.armFrame(sgn, 0).c); liner.add(ball);
      // and the armhole itself is closed with a patch of the same cloth, lying just under the bodice's own surface.
      // Without it the shoulder showed as a sliver between the bodice edge and the sleeve when the arm moved.
      if (p.spec.weld.fill) liner.add(new THREE.Mesh(gridGeo(48, 6, (u, v) => { const P = p.spec.weld.fill(u, lerp(1.08, 0, v)), l = Math.hypot(P[0], P[2]) || 1, k = 1 - (p.spec.weld.over ? 0.3 : 0.12) / l; return [P[0] * k, P[1] - (p.spec.weld.over ? 0.3 : 0), P[2] * k]; }, true), mat));
      liner.visible = false; cloth.add(liner); o.liner = liner;
    }
    if (p.spec.liner) { const l = new THREE.Group(); for (const [fn, a, b, round] of p.spec.liner) l.add(new THREE.Mesh(gridGeo(a, b, fn, round), mat)); l.visible = false; cloth.add(l); o.liner = l; }   // the same for a sleeve that brings its own
    objs.push(o);
  });
  // 'heart': a flat heart of glass stones, lying on the cloth
  const heartGeo = r => { const h = new THREE.Shape(); h.moveTo(0, r); h.bezierCurveTo(-r * 1.55, r * 0.05, -r * 0.85, -r * 1.05, 0, -r * 0.4); h.bezierCurveTo(r * 0.85, -r * 1.05, r * 1.55, r * 0.05, 0, r); return new THREE.ExtrudeGeometry(h, { depth: 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2); };
  // an open heart of round wire
  const heartRingGeo = r => { const pts = []; for (let i = 0; i < 48; i++) { const a = TAU * i / 48, x = 16 * Math.pow(Math.sin(a), 3), yy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); pts.push(new THREE.Vector3(x / 16 * r, 0, -(yy + 2.5) / 16 * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r * 0.13, 8, true); };
  garment.trims.forEach((t, i) => {
    const heartRing = t.style === 'heartring', ring = t.style === 'ring', wings = t.style === 'wings', heart = t.style === 'heart', tack = t.style === 'pull' || t.style === 'snap' || t.style === 'buckle' || ring || wings || heart || heartRing || t.style === 'tack', m = new THREE.Mesh(heart ? heartGeo(t.r) : heartRing ? heartRingGeo(t.r) : ring ? new THREE.TorusGeometry(t.r * 0.86, t.r * 0.14, 10, 40).rotateX(Math.PI / 2) : wings ? new THREE.BoxGeometry(t.r * 0.5, 0.16, t.r * 0.32) : new THREE.CylinderGeometry(t.r, t.r * 1.06, 0.26, 24), new THREE.MeshStandardMaterial({ color: t.colour ? t.colour : ring ? '#d9b25c' : wings || heart ? '#e6eaf0' : tack ? '#b87a4a' : t.style === 'dark' ? '#1a1a1c' : t.style === 'red' ? '#7a2226' : t.style === 'steel' ? '#d5d8dd' : '#f1eee6', roughness: heart ? 0.22 : tack ? 0.35 : t.style === 'steel' ? 0.3 : 0.5, metalness: wings ? 0.25 : heart ? 0.1 : tack ? 0.9 : t.style === 'steel' ? 0.35 : 0 }));
    if (ring || t.style === 'tack') { m.material.envMap = metalEnv(); m.material.envMapIntensity = ring ? 1.5 : 1.1; if (ring) m.material.roughness = 0.24; }   // polished metal has to have something to reflect
    if (wings) for (const sg of [1, -1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(t.r * 0.95, 0.12, t.r * 0.2), m.material); w.position.set(sg * t.r * 0.62, 0, -t.r * 0.1); w.rotation.y = sg * 0.22; m.add(w); }   /* 'wings': a small bar with a swept wing each side; 'dark': a black sewn button */   /* 'ring': an open metal ring, not a solid disc */
    if (t.style === 'ball') { m.geometry.dispose(); m.geometry = new THREE.SphereGeometry(t.r, 24, 16); m.material = new THREE.MeshStandardMaterial({ color: t.colour || '#a9abb2', roughness: 0.22, metalness: 0.95, envMap: metalEnv(), envMapIntensity: 1.2 }); }   /* 'ball': a polished metal ball */
    if (t.style === 'pull') { m.geometry.dispose(); m.geometry = new THREE.BoxGeometry(t.r, 0.34, t.r * 1.5); m.material = new THREE.MeshStandardMaterial({ color: t.colour || '#cfc7b2', roughness: 0.35, metalness: 0.6, envMap: metalEnv(), envMapIntensity: 1.1 }); const tab = new THREE.Mesh(new THREE.BoxGeometry(t.r * 0.95, 0.12, t.r * 2.4), m.material); const hang = !t.dir && t.n[2] < -0.5 ? -1 : 1; /* on the back the trim is turned the other way up */ tab.position.set(0, 0.2, hang * t.r * 1.9); tab.rotation.x = hang * 0.06; m.add(tab); }   /* 'pull': a zip slider with its tab hanging down */
    if (t.style === 'snap') { m.geometry.dispose(); m.geometry = new THREE.SphereGeometry(t.r, 24, 12, 0, TAU, 0, PI / 2).scale(1, 0.45, 1); m.material = new THREE.MeshStandardMaterial({ color: t.colour || '#cfd2d8', roughness: 0.28, metalness: 0.95, envMap: metalEnv(), envMapIntensity: 1.2 }); }   /* 'snap': the polished cap of a press stud */
    if (t.style === 'buckle') { m.geometry.dispose(); m.geometry = new THREE.BoxGeometry(t.r * 2, 0.3, 0.45).translate(0, 0, -t.r * 0.78); m.material = new THREE.MeshStandardMaterial({ color: t.colour || '#c9ccd2', roughness: 0.3, metalness: 0.95, envMap: metalEnv(), envMapIntensity: 1.2 }); for (const [w, d, x, z] of [[2 * t.r, 0.45, 0, 0.78 * t.r], [0.45, 1.56 * t.r, t.r * 0.95, 0], [0.45, 1.56 * t.r, -t.r * 0.95, 0], [0.3, 1.7 * t.r, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), m.material); b.position.set(x, w === 0.3 ? 0.25 : 0, z); m.add(b); } }   /* 'buckle': a square frame with a prong */
    if (ring) {   // each lace ends in a loop round the ring's rim, so it can be seen to hold on to it
      m.userData.knots = [];
      for (const sg of [1, -1]) { const id = 'bridge' + (sg > 0 ? 'L' : 'R'); if (!garment.byId[id]) continue;
        const k = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.14 + 0.09, 0.1, 8, 20), new THREE.MeshStandardMaterial({ color: fabOf(id).colour, roughness: 0.6 })); k.scale.z = 3; k.position.set(sg * t.r * 0.86, 0, 0); m.add(k); m.userData.knots.push([k, id]); }
    }
    if (!tack) for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.13, t.r * 0.13, 0.3, 8), dark); h.position.set(dx * t.r * 0.28, 0, dz * t.r * 0.28); m.add(h); }
    cloth.add(m);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...t.n).normalize());
    if (t.dir) { const Y = new THREE.Vector3(...t.n).normalize(), Z = new THREE.Vector3(...t.dir); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.length() > 1e-3) { Z.normalize(); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Y, Z), Y, Z)); } }   // dir: which way along the cloth it points (the tab of a slider)
    const Y = tray(), [tx, tz] = [TX0 + 12 + marker.length + 18 + Y.zipW + Math.floor(i / Y.rows) * 5, -marker.width / 2 + 14 + (i % Y.rows) * 5];
    trimObjs.push({ t, mesh: m, q, T: [tx, TY + 0.6 - turnG.position.y, tz], W: t.pos, F: [t.pos[0] + t.n[0] * 34, t.pos[1] + t.n[1] * 34, t.pos[2] + t.n[2] * 34], f: 0, w: 0, tf: 0, tw: 0, first: firstOp(t.id), dirty: true });
  });
  buildStitches();
}
const lineMat = (color, dashed) => dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.9, gapSize: 0.6 }) : new THREE.LineBasicMaterial({ color });
function buildDecor(p, tx, tz, n) {
  const G = new THREE.Group(), y = TY + 0.62 + 0.01 * n, V = c => new THREE.Vector3(tx + c[1], y, tz + c[0]);
  const out = p.outline(), cut = SF.offsetOutline(out, 1);
  const a = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(cut.map(V)), lineMat('#11141a')); G.add(a);
  if (!p.spec.ribbon) { const s = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(out.map(V)), lineMat('#ffffff', true)); s.computeLineDistances(); G.add(s); }
  if (p.h > 8 && p.w > 3) {   // grain arrow, along the cloth length
    const L = Math.min(p.h * 0.5, 30), c0 = p.flatAt(0.5, 0.5), h = Math.min(2, p.w * 0.2);
    const pts = [[c0[0], c0[1] - L / 2], [c0[0], c0[1] + L / 2], [c0[0] - h, c0[1] + L / 2 - h * 1.4], [c0[0], c0[1] + L / 2], [c0[0] + h, c0[1] + L / 2 - h * 1.4], [c0[0], c0[1] - L / 2], [c0[0] - h, c0[1] - L / 2 + h * 1.4], [c0[0], c0[1] - L / 2], [c0[0] + h, c0[1] - L / 2 + h * 1.4]];
    const seg = []; for (let i = 0; i + 1 < pts.length; i += (i === 0 ? 1 : 2)) seg.push(V(pts[i]), V(pts[i + 1]));
    G.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), lineMat('#ffffff')));
  }
  const c = p.flatAt(0.5, 0.5); G.userData.label = new THREE.Vector3(tx + c[1], y, tz + c[0]);
  tableG.add(G); return G;
}

// -------- stitching drawn on the garment
const lineMats = [];
function buildStitches() {
  lineMats.length = 0;
  const V = SF.vec;
  garment.ops.forEach(op => {
    const seg = [], add = (a, b) => seg.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    const lift = (pid, u, v, h = garment.byId[pid].spec.layer < 0 ? -0.1 : 0.12 /* a lining's own rows stay under the cloth over it */) => { const p = garment.byId[pid], P = p.at(u, v), n = p.norAt(u, v); return [P[0] + n[0] * h, P[1] + n[1] * h, P[2] + n[2] * h]; };
    for (const ln of op.lines) {
      const pts = ln.uv.map(c => lift(ln.piece, c[0], c[1]));
      // walk the polyline laying stitches of 0.34 cm with a small gap
      const SL = ln.zig ? 0.3 : 0.34, GAP = ln.zig ? 0 : 0.11; let i = 0, t = 0, cur = pts[0], k = 0, side = 1;
      const adv = d => { while (i < pts.length - 1) { const l = V.dist(pts[i], pts[i + 1]); if (t + d <= l) { t += d; return V.lerp3(pts[i], pts[i + 1], t / l); } d -= l - t; i++; t = 0; } return null; };
      const p0 = garment.byId[ln.piece];
      for (;;) {
        let nx = adv(SL); if (!nx) break;
        if (ln.zig) { const c = ln.uv[Math.min(i, ln.uv.length - 1)], n = p0.norAt(c[0], c[1]), tg = V.norm(V.sub(pts[Math.min(i + 1, pts.length - 1)], pts[i])), w = V.cross(n, tg); side = -side; nx = [nx[0] + w[0] * 0.22 * side, nx[1] + w[1] * 0.22 * side, nx[2] + w[2] * 0.22 * side]; }
        add(cur, nx); k++;
        const g = GAP ? adv(GAP) : nx; if (!g) break; cur = ln.zig ? nx : g;
      }
    }
    const slits = [];
    for (const m of op.marks) {
      const p = garment.byId[m.piece], P = lift(m.piece, m.u, m.v, m.len ? 0.5 : 0.3), du = V.norm(V.sub(p.at(Math.min(1, m.u + 0.05), m.v), p.at(Math.max(0, m.u - 0.05), m.v))), dv = V.norm(V.sub(p.at(m.u, Math.min(1, m.v + 0.05)), p.at(m.u, Math.max(0, m.v - 0.05))));
      const mk = (a, b, d) => [P[0] + du[0] * a + dv[0] * b, P[1] + du[1] * a + dv[1] * b + (d || 0), P[2] + du[2] * a + dv[2] * b];
      if (m.type === 'tack') { for (let j = 0; j < 9; j++) { const x = -0.5 + j / 8; add(mk(x, j % 2 ? 0.1 : -0.1), mk(x + 0.125, j % 2 ? -0.1 : 0.1)); } }
      else { const L = m.len || 0.9, W = L / 0.9;
        /* a hole cut across lies level, whatever the slant of the piece's own lines */
        if (!m.vertical) { const h = Math.hypot(du[0], du[2]) || 1; du[0] /= h; du[1] = 0; du[2] /= h; }
        const along = m.vertical ? (s, o) => mk(o, s) : (s, o) => mk(s, o); for (let j = 0; j < 12; j++) { const s = -L + 2 * L * j / 12; for (const o of [-0.13 * W, 0.13 * W]) add(along(s, o - 0.06), along(s + L / 6, o + 0.06)); } add(along(-L, -0.2 * W), along(-L, 0.2 * W)); add(along(L, -0.2 * W), along(L, 0.2 * W));
        /* a long hole also shows its cut: a dark slot between the two beads */
        if (m.len) { const a = along(-L + 0.08, 0), b = along(L - 0.08, 0); slits.push(a[0], a[1], a[2], b[0], b[1], b[2]); } }
    }
    const geo = new LineSegmentsGeometry(); geo.setPositions(seg.length ? seg : [0, 0, 0, 0, 0, 0]);
    const mat = new LineMaterial({ color: op.thread || S.thread, linewidth: 0.17, worldUnits: true }); mat.userData.own = op.thread; lineMats.push(mat);   /* op.thread: a seam sewn in a thread of its own, whatever the garment's */
    const mesh = new LineSegments2(geo, mat); mesh.frustumCulled = false; cloth.add(mesh);
    if (slits.length) { const sg = new LineSegmentsGeometry(); sg.setPositions(slits); const sm = new LineSegments2(sg, new LineMaterial({ color: '#0d0606', linewidth: 0.2, worldUnits: true })); sm.frustumCulled = false; sm.renderOrder = 1; mesh.add(sm); }
    opLines.push({ mesh, geo, n: seg.length / 6, seg, shown: -1 });
  });
}
const head = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); head.userData.keepGeo = true; head.visible = false; turnG.add(head);

// -------- table
function buildTable() {
  for (const o of [...tableG.children]) { tableG.remove(o); o.traverse(c => { if (c.geometry) pendingDispose.push(c.geometry); if (c.material) pendingDispose.push(c.material); }); }
  const tw = tray().w, L = marker.length + 36 + (tw ? tw + 14 : 0), W = marker.width + 24, cx = TX0 + L / 2;
  const top = new THREE.Mesh(new THREE.BoxGeometry(L, 4, W), new THREE.MeshStandardMaterial({ color: '#7d6a52', roughness: 0.7 })); top.position.set(cx, TY - 2.2, 0); tableG.add(top);
  const lay = new THREE.Mesh(new THREE.PlaneGeometry(marker.length + 24, marker.width), new THREE.MeshStandardMaterial({ color: '#cfc8b8', roughness: 1 })); lay.rotation.x = -PI / 2; lay.position.set(TX0 + 12 + marker.length / 2, TY + 0.1, 0); tableG.add(lay);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(5, TY - 4, 5), dark); leg.position.set(cx + sx * (L / 2 - 8), (TY - 4) / 2, sz * (W / 2 - 8)); tableG.add(leg); }
}

// -------- placements over time
function targets() {
  const set = (o) => {
    if (S.stage === 5 || (S.stage === 1 && !S.dress)) { o.tf = 0; o.tw = 0; }
    else if (S.stage >= 7 || S.stage < 5 || o.first <= S.op) { o.tf = 1; o.tw = 1; }   // on the Model, Pose, Shoes and Cloth pages the garment is worn, as on the Finished page
    else { o.tf = 1; o.tw = 0; }
  };
  objs.forEach(set); trimObjs.forEach(set);
}
const selfGlow = o => o.p.spec.kind !== 'zip' && (SF.CLOTHS[fabOf(o.p.id).cloth] || {}).glow ? 0xffffff : 0;   // a cloth that shines by itself
// The garment as worn, for the preview beside the cutting table: every piece, button and row of stitching is put on the
// figure, draw() is called, and all of it goes back to the table. The cloth is the pieces' own, so the preview wears
// whatever the table shows; only the tint of a chosen piece is left out, so that its colour is seen as it is.
function asWorn(draw) {
  const back = [], show = (o, v) => { const was = o.visible; back.push(() => { o.visible = was; }); o.visible = v; };
  for (const o of objs) {
    if (!o.worn) {
      const own = o.mesh.geometry, g = o.worn = new THREE.BufferGeometry(); g.setIndex(own.index); g.setAttribute('uv', own.attributes.uv);
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(o.W), 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    }
    const own = o.mesh.geometry; back.push(() => { o.mesh.geometry = own; }); o.mesh.geometry = o.worn;
    const em = o.p.id === S.sel && o.mesh.material.emissive; if (em) { const was = em.getHex(); back.push(() => em.setHex(was)); em.setHex(selfGlow(o)); }
    if (o.liner) show(o.liner, true);
    if (o.decor) show(o.decor, false);
  }
  for (const o of trimObjs) { const at = o.mesh.position.clone(), q = o.mesh.quaternion.clone(); back.push(() => { o.mesh.position.copy(at); o.mesh.quaternion.copy(q); }); o.mesh.position.set(...o.W); o.mesh.quaternion.copy(o.q); }
  opLines.forEach((L, i) => { const n = garment.ops[i].foldedBy ? 0 : L.n, was = L.geo.instanceCount; back.push(() => { L.geo.instanceCount = was; }); L.geo.instanceCount = n; show(L.mesh, n > 0); });
  show(tableG, false); show(figure, true); show(cloth, true); show(head, false);
  draw();
  for (const f of back) f();
}
const ease = t => t * t * (3 - 2 * t);
function movePieces(dt) {
  const step = (o, k) => {
    const f0 = o.f, w0 = o.w;
    if (o.tw < o.w) o.w = Math.max(o.tw, o.w - dt * k); else if (o.tf < o.f && o.w <= 0) o.f = Math.max(o.tf, o.f - dt * k);
    if (o.tf > o.f) o.f = Math.min(o.tf, o.f + dt * k); else if (o.tw > o.w && o.f >= 1) o.w = Math.min(o.tw, o.w + dt * k);
    return o.dirty || f0 !== o.f || w0 !== o.w;
  };
  for (const o of objs) {
    const moved = step(o, 1.1); if (o.liner) o.liner.visible = o.w >= 1 && o.f >= 1;   /* only once the sleeve is on the arm */
    if (!moved) continue; o.dirty = false;
    const a = o.mesh.geometry.attributes.position.array, f = ease(o.f), w = ease(o.w), T = o.T, F = o.F, W = o.W, lift = Math.sin(PI * o.f) * 26;
    for (let k = 0; k < a.length; k++) a[k] = lerp(lerp(T[k], F[k], f), W[k], w) + (k % 3 === 1 ? lift : 0);
    o.mesh.geometry.attributes.position.needsUpdate = true; o.mesh.geometry.computeVertexNormals(); o.mesh.geometry.computeBoundingSphere();
  }
  // pieces still waiting for their operation are ghosted, so they do not hide the work
  for (const o of objs) {
    const sheer = o.p.spec.kind === 'zip' ? 1 : (SF.CLOTHS[fabOf(o.p.id).cloth] || {}).sheer || 1, op = (S.stage === 6 ? lerp(0.34, 1, ease(o.w)) : 1) * sheer, m = o.mesh.material, open = !!(m.map && m.map.userData.open) || !!m.alphaMap;   /* a sheer cloth is drawn half see-through; a cloth with holes shows whatever is behind them */
    { const t = op < 1 || open; if (m.transparent !== t) { m.transparent = t; m.depthWrite = !t || !!(SF.CLOTHS[fabOf(o.p.id).cloth] || {}).layered; /* layered: fine cloth in many folds, which has to hide its own far side */ m.needsUpdate = true; } if (m.opacity !== op) m.opacity = op; if (m.alphaTest !== (open ? 0.04 : 0)) { m.alphaTest = open ? 0.04 : 0; m.needsUpdate = true; } o.mesh.renderOrder = t ? 2 : 0; }
  }
  for (const o of trimObjs) {
    if (!step(o, 1.1)) continue; o.dirty = false;
    const f = ease(o.f), w = ease(o.w);
    o.mesh.position.set(lerp(lerp(o.T[0], o.F[0], f), o.W[0], w), lerp(lerp(o.T[1], o.F[1], f), o.W[1], w) + Math.sin(PI * o.f) * 26, lerp(lerp(o.T[2], o.F[2], f), o.W[2], w));
    o.mesh.quaternion.slerpQuaternions(new THREE.Quaternion(), o.q, f);
  }
}
function showStitches() {
  head.visible = false;
  opLines.forEach((L, i) => {
    let r = 0;
    if (S.stage >= 7 || (S.stage > 1 && S.stage < 5) || (S.stage === 1 && S.dress)) r = 1;
    else if (S.stage === 6) r = i < S.op ? 1 : i === S.op ? clamp((S.opT - 0.3) / 0.7, 0, 1) : 0;
    const fold = garment.ops[i].foldedBy; if (fold && (S.stage !== 6 || S.op >= fold)) r = 0;   // a row that a later turn of the edge has hidden
    const n = Math.round(L.n * r);
    if (n !== L.shown) { L.geo.instanceCount = n; L.shown = n; }
    L.mesh.visible = n > 0;
    if (S.stage === 6 && i === S.op && r > 0 && r < 1 && n > 0) { const k = (n - 1) * 6; head.position.set(L.seg[k + 3], L.seg[k + 4], L.seg[k + 5]); head.visible = true; }
  });
}

// -------- cameras
let tween = null;
function camFor(stage, asp = camera.aspect) {
  const H = body.M.height, far = Math.max(1, 0.78 / asp) * Math.max(1, H / 190);   /* a very tall figure is looked at from further off, so it still fits */
  if (stage === 5) { const len = marker.length + 34, cx = TX0 + 12 + len / 2 - 4, cz = -marker.width / 2 + marker.used / 2, d = Math.max(len / asp, marker.used + 26) * 1.78 + 40; return { pos: [cx - 0.001, TY + d, cz + d * 0.2], target: [cx, TY, cz] }; }
  if (stage === 6) return { pos: [150 * far, H * 0.66, 330 * far], target: [0, H * 0.5, 0] };
  return { pos: [70 * far, H * 0.6, 390 * far], target: [0, H * 0.5, 0] };
}
// Face the seam being sewn: look at the middle of the operation's stitching from a three-quarter angle.
function camForOp(i) {
  const L = opLines[i], H = body.M.height, far = Math.max(1, 0.78 / camera.aspect);
  if (!L || L.n < 1) return camFor(6);
  let cx = 0, cy = 0, cz = 0; for (let k = 0; k < L.seg.length; k += 3) { cx += L.seg[k]; cy += L.seg[k + 1]; cz += L.seg[k + 2]; }
  const n = L.seg.length / 3; cx /= n; cy /= n; cz /= n;
  const cur = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  let az = Math.hypot(cx, cz) > 3 ? Math.atan2(cx, cz) + 0.35 : cur;
  const ty = lerp(H * 0.5, cy, 0.45), d = 1.95 * H * far, el = 0.2;
  return { pos: [d * Math.sin(az) * Math.cos(el), ty + d * Math.sin(el), d * Math.cos(az) * Math.cos(el)], target: [0, ty, 0] };
}
function flyTo(dst, now) {
  if (now) { camera.position.set(...dst.pos); controls.target.set(...dst.target); controls.update(); tween = null; return; }
  tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...dst.pos), t1: new THREE.Vector3(...dst.target) };
}

// -------- labels (HTML over the canvas)
const labels = $('labels'), v3 = new THREE.Vector3();
function putLabel(i, text, world, cls) {
  let d = labels.children[i]; if (!d) { d = document.createElement('div'); labels.appendChild(d); }
  v3.copy(world).project(camera);
  const vis = v3.z < 1 && Math.abs(v3.x) < 0.98 && Math.abs(v3.y) < 0.96;
  const x = (v3.x + 1) / 2 * labels.clientWidth, y = (1 - v3.y) / 2 * labels.clientHeight, hw = text.length * 3.1 + 8;
  const clash = vis && placed.some(b => Math.abs(b[0] - x) < b[2] + hw && Math.abs(b[1] - y) < 19);
  d.style.display = vis && !clash ? '' : 'none'; if (!vis || clash) return;
  placed.push([x, y, hw]);
  if (d.textContent !== text) d.textContent = text; d.className = cls || '';
  d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px';
}
const placed = [];
function drawLabels() {
  placed.length = 0; let n = 0; const w = new THREE.Vector3();
  if (S.stage === 1) {
    const b = body, M = b.M, side = (yy, t) => { const p = b.torso(-PI / 2, yy); w.set(p[0] - 9, yy, p[2]).applyMatrix4(turnG.matrixWorld); putLabel(n++, t, w, 'tape'); };
    side(b.y.bust, `${M.bust ? 'Bust' : 'Chest'} ${M.chest} cm`); side(b.y.waist, `Waist ${M.waist} cm`); side(b.y.hip, `Hip ${M.hip} cm`);
    if (S.mode !== 'stand') {
    w.set(0, M.height + 6, 0); putLabel(n++, `Height ${M.height} cm`, w);
    w.set(0, b.y.crotch / 2, 0).applyMatrix4(turnG.matrixWorld); putLabel(n++, `Inside leg ${Math.round(b.y.crotch)} cm`, w);
    const hp = b.armPoint(1, 0, b.armLen / 2, b.armR(b.armLen / 2) + 7); w.set(...hp).applyMatrix4(turnG.matrixWorld); putLabel(n++, `Arm ${M.arm} cm`, w);
    }
    w.set(-M.shoulder / 2 - 16, b.y.shoulder + 5, 0).applyMatrix4(turnG.matrixWorld); putLabel(n++, `Shoulders ${M.shoulder} cm`, w);
  } else if (S.stage === 5) {
    for (const o of objs) if (o.decor && !o.p.spec.small && o.p.w * o.p.h > 60) putLabel(n++, o.p.name, o.decor.userData.label);
  }
  while (labels.children.length > n) labels.lastChild.remove();
}

// -------- machine view
function fabForMachine(op) {
  const ids = op.used.filter(id => garment.byId[id] && garment.byId[id].spec.kind !== 'zip');
  return [fabTex(fabOf(ids[0] || garment.pieces[0].id)), fabTex(fabOf(ids[1] || ids[0] || garment.pieces[0].id))];
}
const ROLE = { needle: 'needle thread', needle2: 'second needle thread', bobbin: 'bobbin thread', looper: 'looper thread', looper2: 'second looper thread', upperLooper: 'upper looper thread', lowerLooper: 'lower looper thread', chainNeedle: 'chainstitch needle thread', chainLooper: 'chainstitch looper thread' };
function syncMachine() {
  if (S.stage !== 6 || !garment) return;
  const op = garment.ops[S.op], M = op.machine && SF.MACHINES[op.machine];
  $('nomachine').style.display = M ? 'none' : 'flex'; $('mcap').style.display = M ? '' : 'none';
  $('opnote').textContent = `Step ${op.n} of ${garment.ops.length}. ${op.note}`;
  if (!M) { $('mtitle').textContent = 'No sewing machine'; $('msub').textContent = ''; $('nomachine').textContent = op.note; return; }
  $('mtitle').textContent = `${M.name} · stitch class ${M.stitch}`; $('msub').textContent = `${M.blurb} Seam: ${(SF.SEAMS[op.seam].name || op.seam).toLowerCase()}.`;
  const lg = $('legend'); lg.innerHTML = '';
  if ($('teach').checked) for (const t of SF.stitchThreads(op.machine, {})) { const s = document.createElement('span'); s.innerHTML = `<i style="background:${t.teach}"></i>${ROLE[t.role] || t.role}`; lg.appendChild(s); }
  if (mv) { const [a, b] = fabForMachine(op); mv.setOperation({ machine: op.machine, seam: op.seam, texTop: a, texBottom: b, threadColor: S.thread, stitchLen: 2.5 }); }
}
function machineOpts() { if (mv) mv.setOptions({ speed: +$('mspeed').value, cutaway: $('cutaway').checked, seeThrough: $('see').checked, below: $('below').checked, teachColours: $('teach').checked }); $('mspeedV').textContent = (+$('mspeed').value).toFixed(1); }

// -------- rebuilds
let needBody = true, needGarment = true;
// Trousers that go into the boots: only how they are worn changes, the flat pieces stay as drafted.
function tuckIn() {
  if (!bootTuck[1] && !bootTuck[-1]) return;
  for (const p of garment.pieces) { if (!(p.spec.chart && p.spec.chart.f0)) continue;
    const fn = bootTuck[p.pos[0] < 0 ? -1 : 1], yMax = Math.max(body.y.knee + 14, body.y.knee * 1.3, (fn && fn.top || 0) + 2); if (!fn) continue;
    for (let k = 0; k < p.pos.length; k += 3) if (p.pos[k + 1] < yMax) { const Q = fn([p.pos[k], p.pos[k + 1], p.pos[k + 2]]); p.pos[k] = Q[0]; p.pos[k + 1] = Q[1]; p.pos[k + 2] = Q[2]; } }
  for (const t of garment.trims) { const fn = bootTuck[t.pos[0] < 0 ? -1 : 1]; if (fn && t.pos[1] < body.y.knee) t.pos = fn(t.pos); }
}
function rebuild() {
  const fresh = needBody;
  if (needBody) { saveSettings(); body = SF.makeBody(S.mode === 'stand' ? { ...S.M, ...Object.fromEntries(SF.POSE.map(d => [d.key, d.def])), ...Object.fromEntries(SF.POSE_R.map(d => [d.key, undefined])) } : S.M);   // a dress form has no limbs to pose
    needBody = false; needGarment = true; }   // the figure is built after the garment: its boots depend on the trouser legs
  if (fresh && $('legsOut')) $('legsOut').textContent = `Girths now: thigh ${Math.round(body.legGirth(body.yMidThigh))} cm, knee ${Math.round(body.legGirth(body.y.knee))} cm, calf ${Math.round(body.legGirth(body.y.calf))} cm, ankle ${Math.round(body.legGirth(body.y.ankle))} cm.`;
  if (needGarment) {
    needGarment = false;
    garment = SF.buildGarment(S.garment, body, S.fit); marker = SF.makeMarker(garment.pieces);
    buildFigure();   // after the garment: stand or hanging rail, and how much of a boot shows, depend on it
    tuckIn();
    const keep = objs.map(o => [o.p.id, o.f, o.w]), keepT = trimObjs.map(o => [o.t.id, o.f, o.w]);
    buildTable(); buildPieces();
    S.op = clamp(S.op, 0, garment.ops.length - 1);
    targets();
    for (const o of objs) { const k = keep.find(e => e[0] === o.p.id); if (k) { o.f = k[1]; o.w = k[2]; } else { o.f = o.tf; o.w = o.tw; } }
    for (const o of trimObjs) { const k = keepT.find(e => e[0] === o.t.id); if (k) { o.f = k[1]; o.w = k[2]; } else { o.f = o.tf; o.w = o.tw; } }
    if (S.sel && !garment.byId[S.sel]) S.sel = null;
    uiGarment(); syncMachine();
  }
}
function retexture() {
  if (sockMat && garment && garment.byId.legL) { const was = !!(sockMat.map && sockMat.map.userData.open); sockMat.map = fabTex(fabOf('legL')); sockOpen(); if (was !== sockMat.map.userData.open) needBody = true; }   // a change between solid and open cloth changes how the foot is built
  for (const o of objs) if (o.p.spec.kind !== 'zip') { const f = fabOf(o.p.id); o.mesh.material.map = fabTex(f); o.mesh.material.roughness = SF.CLOTHS[f.cloth].rough; if (o.mesh.material.userData.uPhoto) { o.mesh.material.userData.uPhoto.value = SF.CLOTHS[f.cloth].photo ? 1 : 0; o.mesh.material.userData.uDuo.value.set(SF.CLOTHS[f.cloth].duo || '#000'); o.mesh.material.userData.uDuoK.value = SF.CLOTHS[f.cloth].duo ? 1 : 0; } o.mesh.material.metalness = SF.CLOTHS[f.cloth].metal || 0; o.mesh.material.iridescence = SF.CLOTHS[f.cloth].irid || 0; o.mesh.material.iridescenceThicknessMap = SF.CLOTHS[f.cloth].irid && (!SF.CLOTHS[f.cloth].metal || SF.CLOTHS[f.cloth].flat) ? iridMap() : null; o.mesh.material.iridescenceIOR = SF.CLOTHS[f.cloth].metal ? 1.6 : 2.3; o.mesh.material.envMap = clothEnv(SF.CLOTHS[f.cloth]); o.mesh.material.normalMap = clothRelief(SF.CLOTHS[f.cloth]); clothGlow(o.mesh.material, SF.CLOTHS[f.cloth]); o.mesh.material.needsUpdate = true; }
  for (const m of lineMats) m.color.set(m.userData.own || S.thread);
  for (const o of trimObjs) for (const [k, id] of o.mesh.userData.knots || []) k.material.color.set(fabOf(id).colour);
  syncMachine(); uiFabric();
}

