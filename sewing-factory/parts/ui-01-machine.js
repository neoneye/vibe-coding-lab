import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
// ---- m1_machine.js : sewing-machine close-up (needs THREE, OrbitControls, SF from p4_stitch.js) ----
// Scene axes (mm): X = across the seam (operator's right), Y = up, Z = towards the operator.
// A stitch point [x,y,z] from SF.stitchThreads maps to (X=y, Y=z, Z=x); the cloth feeds towards -Z.
function createMachineView(canvas) {
  const TM = SF.TIMING, TAU = Math.PI * 2;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const THREAD_R = 0.35, RADIAL = 7;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!canvas.dataset.preserve });
  renderer.setClearColor(0x15171c, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.12; controls.minDistance = 25; controls.maxDistance = 420;
  let userMoved = false; controls.addEventListener('start', () => { userMoved = true; });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-40, 90, 70); scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfd0ff, 0.9); fill.position.set(50, -70, 40); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5); rim.position.set(-30, -40, -60); scene.add(rim);

  // ---------- materials ----------
  const M = {
    steel: new THREE.MeshStandardMaterial({ color: 0xc3c8d0, metalness: 0.35, roughness: 0.38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x4a4f59, metalness: 0.3, roughness: 0.5 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 0.35, roughness: 0.4 }),
    body: new THREE.MeshStandardMaterial({ color: 0xd9d6cb, metalness: 0.05, roughness: 0.6 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xaeb4bd, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide }),
    bed: new THREE.MeshStandardMaterial({ color: 0x8d939d, metalness: 0.2, roughness: 0.6, side: THREE.DoubleSide }),
    black: new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.8 }),
    dogs: new THREE.MeshStandardMaterial({ color: 0x4a4f59, metalness: 0.3, roughness: 0.5 }),
    knife: new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 0.5, roughness: 0.25 }),
    button: new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.45, side: THREE.DoubleSide }),
    elastic: new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.9, side: THREE.DoubleSide }),
    tape: new THREE.MeshStandardMaterial({ color: 0x2c3140, roughness: 0.9, side: THREE.DoubleSide }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xc9a253, metalness: 0.4, roughness: 0.4 }),
    clothTop: new THREE.MeshStandardMaterial({ color: 0xa9adb5, roughness: 0.92, side: THREE.DoubleSide }),
    clothBottom: new THREE.MeshStandardMaterial({ color: 0x8b9099, roughness: 0.92, side: THREE.DoubleSide }),
  };
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.6); // cutaway: keep what lies behind the needle
  renderer.localClippingEnabled = true;
  const ghostable = [M.plate, M.bed];
  const clothMats = [M.clothTop, M.clothBottom, M.elastic, M.tape];
  const cutMats = [M.plate, M.bed, M.clothTop, M.clothBottom, M.elastic, M.tape, M.teeth];
  const threadMats = {};
  function threadMat(role) {
    if (!threadMats[role]) threadMats[role] = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.DoubleSide });
    return threadMats[role];
  }

  // ---------- tube with preallocated buffers (formed stitches and live threads) ----------
  class Tube {
    constructor(maxPts, material) {
      this.max = maxPts;
      this.pos = new Float32Array(maxPts * RADIAL * 3); this.nor = new Float32Array(maxPts * RADIAL * 3);
      const idx = new Uint32Array((maxPts - 1) * RADIAL * 6); let q = 0;
      for (let i = 0; i < maxPts - 1; i++) for (let j = 0; j < RADIAL; j++) {
        const a = i * RADIAL + j, b = i * RADIAL + (j + 1) % RADIAL, c = a + RADIAL, d = b + RADIAL;
        idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
      }
      const g = this.geometry = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false;
      this.count = 0;
    }
    update(pts, radius) {
      const n = Math.min(pts.length, this.max), T = _t, N = _n, B = _b, P = this.pos, Q = this.nor;
      if (n < 2) { this.geometry.setDrawRange(0, 0); this.count = 0; return; }
      N.set(0.31, 0.9, 0.3);
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
        T.subVectors(b, a); if (T.lengthSq() < 1e-12) T.set(0, 0, 1); T.normalize();
        N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-8) { N.set(T.y, T.z, T.x); N.addScaledVector(T, -N.dot(T)); } N.normalize();
        B.crossVectors(T, N);
        for (let j = 0; j < RADIAL; j++) {
          const an = j / RADIAL * TAU, cs = Math.cos(an), sn = Math.sin(an), o = (i * RADIAL + j) * 3;
          const nx = N.x * cs + B.x * sn, ny = N.y * cs + B.y * sn, nz = N.z * cs + B.z * sn;
          Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; P[o] = p.x + nx * radius; P[o + 1] = p.y + ny * radius; P[o + 2] = p.z + nz * radius;
        }
      }
      this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.normal.needsUpdate = true;
      this.geometry.setDrawRange(0, (n - 1) * RADIAL * 6); this.count = n;
    }
    dispose() { this.geometry.dispose(); }
  }
  const _t = V(0, 0, 0), _n = V(0, 0, 0), _b = V(0, 0, 0);
  // Catmull-Rom through control points; `per` samples per span.
  function smoothPts(ctrl, per, out) {
    out = out || []; out.length = 0;
    const n = ctrl.length; if (n < 2) return out;
    for (let i = 0; i < n - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(n - 1, i + 2)];
      for (let s = 0; s < per; s++) {
        const t = s / per, t2 = t * t, t3 = t2 * t;
        const a = -0.5 * t3 + t2 - 0.5 * t, b = 1.5 * t3 - 2.5 * t2 + 1, c = -1.5 * t3 + 2 * t2 + 0.5 * t, d = 0.5 * t3 - 0.5 * t2;
        out.push(V(a * p0.x + b * p1.x + c * p2.x + d * p3.x, a * p0.y + b * p1.y + c * p2.y + d * p3.y, a * p0.z + b * p1.z + c * p2.z + d * p3.z));
      }
    }
    out.push(ctrl[n - 1].clone());
    return out;
  }
  const S2V = (p) => V(p[1], p[2], p[0]); // stitch [x,y,z] → scene

  // ---------- small mesh helpers ----------
  const trash = []; // disposed after the next render
  function box(w, h, d, mat, x, y, z, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m;
  }
  function cyl(r, h, mat, x, y, z, parent, axis, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 20), mat);
    if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2;
    m.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(m); return m;
  }
  function staticTube(ctrl, radius, mat, parent, per) {
    const pts = smoothPts(ctrl, per || 6), tb = new Tube(pts.length, mat); tb.update(pts, radius); if (parent) parent.add(tb.mesh); return tb.mesh;
  }
  function disposeTree(obj) {
    obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    if (obj.parent) obj.parent.remove(obj);
  }
  function retire(obj) { if (!obj) return; if (obj.parent) obj.parent.remove(obj); trash.push(obj); }

  // ---------- state ----------
  const opt = { speed: 1.2, paused: false, cutaway: false, seeThrough: false, below: false, teachColours: true };
  const op = { machine: 'lock', seam: 'superimposed', texTop: null, texBottom: null, threadColor: '#e8e2d0', stitchLen: 2.5 };
  let total = 0;            // machine time in stitches
  let R = null;             // current rig (built by setOperation)
  let ownTex = [];          // texture clones owned by this view

  // ---------- cloth ----------
  const Z_FAR = -80, Z_NEAR = 56, KNIFE_Z = 5.5;
  function clothMaterialFor(kind) {
    return kind === 'elastic' ? M.elastic : kind === 'tape' ? M.tape : kind === 'bottom' ? M.clothBottom : M.clothTop;
  }
  function plyProfileAt(rig, ply, z) {
    let pts = ply.pts;
    if (ply.flat) { const f = smooth(7, 20, z); if (f > 0) pts = pts.map((p, i) => [lerp(p[0], ply.flat[i][0], f), lerp(p[1], ply.flat[i][1], f)]); }
    if (rig.family === 'overlock' && rig.edge !== null && pts.length === 2 && z > KNIFE_Z)
      pts = pts.map(p => (p[0] >= rig.edge - 0.4 ? [p[0] + 2.6, p[1]] : p));
    return pts;
  }
  function buildPly(rig, ply) {
    const tile = (SF.TILE_CM || 10) * 10, stations = [];
    if (rig.pattern) stations.push(Z_FAR, Z_NEAR); else for (let z = Z_FAR; z <= Z_NEAR + 0.01; z += 2) stations.push(z);
    const m = ply.pts.length, ring = 2 * m, pos = [], uv = [], idx = [];
    stations.forEach((z) => {
      const pts = plyProfileAt(rig, ply, z), top = [], bot = [], us = [];
      let u = pts[0][0];
      for (let i = 0; i < m; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        let nx = -ty, ny = tx; if (i > 0) u += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * Math.sign(pts[m - 1][0] - pts[0][0] || 1);
        const h = ply.th / 2 - 0.02;
        top.push([pts[i][0] + nx * h, pts[i][1] + ny * h]); bot.push([pts[i][0] - nx * h, pts[i][1] - ny * h]); us.push(u / tile);
      }
      for (let i = 0; i < m; i++) { pos.push(top[i][0], top[i][1], z); uv.push(us[i], z / tile); }
      for (let i = m - 1; i >= 0; i--) { pos.push(bot[i][0], bot[i][1], z); uv.push(us[i], z / tile); }
    });
    for (let s = 0; s < stations.length - 1; s++) for (let i = 0; i < ring; i++) {
      const a = s * ring + i, b = s * ring + (i + 1) % ring, c = a + ring, d = b + ring;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, clothMaterialFor(ply.mat)); mesh.renderOrder = 2;
    return mesh;
  }
  function buildCloth(rig) {
    const grp = new THREE.Group(); rig.cloth = grp; rig.root.add(grp);
    const prof = rig.profile;
    if (rig.seam === 'felled') { // upstream of the folder the two plies are still flat and apart
      const a = prof.plies[0].pts, b = prof.plies[1].pts, bx = a[1][0], ax = b[1][0];
      prof.plies[0].flat = [[a[0][0], 2.6], [bx, 2.6], [bx + 2.5, 2.6], [bx + 5, 2.6], [bx + 7.6, 2.6]];
      prof.plies[1].flat = [[b[0][0], -0.9], [ax, -0.9], [ax - 2.5, -0.9], [ax - 5, -0.9], [ax - 7.6, -0.9]];
    }
    prof.plies.forEach(p => grp.add(buildPly(rig, p)));
    if (prof.teethY !== undefined) { // zip chain: teeth on the tape beside the needle
      const n = 60, pitch = 1.5, g = new THREE.BoxGeometry(2.2, 1.3, 0.85);
      const im = new THREE.InstancedMesh(g, M.teeth, n), mt = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { mt.makeTranslation(prof.teethY + (i % 2 ? 0.35 : -0.35), 0.15, Z_FAR + 2 + i * pitch); im.setMatrixAt(i, mt); }
      rig.teeth = im; rig.teethPitch = pitch * 2; grp.add(im);
    }
    if (rig.machine === 'buttonsew') { // a real little four-hole button
      const d = 1.5, sh = new THREE.Shape(); sh.absarc(0, 0, 5.5, 0, TAU, false);
      [[-d, -d], [-d, d], [d, -d], [d, d]].forEach(([x, y]) => { const h = new THREE.Path(); h.absarc(x, y, 0.75, 0, TAU, true); sh.holes.push(h); });
      const g = new THREE.ExtrudeGeometry(sh, { depth: 2.0, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2, curveSegments: 28 });
      const b = new THREE.Mesh(g, M.button); b.rotation.x = -Math.PI / 2; b.position.y = prof.t + 0.3; // extrude axis → +Y
      const rimG = new THREE.TorusGeometry(4.4, 0.45, 8, 36), rimM = new THREE.Mesh(rimG, M.button); rimM.rotation.x = Math.PI / 2; rimM.position.y = prof.t + 2.55;
      grp.add(b, rimM); rig.buttonTop = prof.t + 2.6;
    }
    if (rig.machine === 'buttonhole') { // the cut slot (shown once the knife has dropped)
      rig.slot = box(0.5, prof.t * 2 + 0.06, 11.2, M.black, 0, 0, 0, grp); rig.slot.visible = false; rig.slot.renderOrder = 3;
    }
  }

  // ---------- formed stitches ----------
  const N_INST = 20;
  function buildStitches(rig) {
    const sopts = { stitchLen: rig.L, t: rig.t, r: 0.3, buttonTop: rig.buttonTop };
    const grp = new THREE.Group(); rig.stitches = grp; rig.root.add(grp);
    rig.roles = [];
    if (rig.pattern) {
      const holes = SF.patternHoles(rig.machine, sopts); rig.holes = holes; rig.nStitch = holes.length - 1;
      let lists;
      if (rig.machine === 'buttonsew') lists = { needle: SF.chain101Segments(holes.concat([holes[holes.length - 2]]), sopts) };
      else { const s = SF.lockSegments(holes, sopts); lists = { needle: s.map(x => x.needle), bobbin: s.map(x => x.bobbin) }; }
      rig.pat = {}; rig.patTubes = [];
      Object.keys(lists).forEach(role => {
        const ctrl = lists[role].map(seg => seg.map(S2V)); rig.pat[role] = ctrl; rig.roles.push(role);
        const pts = []; let per = 0;
        ctrl.forEach((c, i) => { const s = smoothPts(c, 3); if (i < ctrl.length - 1) s.pop(); per = per || s.length; pts.push(...s); });
        const tb = new Tube(pts.length, threadMat(role)); tb.update(pts, THREAD_R); tb.per = per; tb.nSeg = ctrl.length;
        grp.add(tb.mesh); rig.patTubes.push(tb);
      });
    } else {
      const segs = SF.stitchSegments(rig.machine, Object.assign({ edge: rig.edge }, sopts));
      rig.cyc = segs.length; rig.step = rig.L / rig.cyc; rig.segs = segs.map(list => { const o = {}; list.forEach(t => { o[t.role] = t.points.map(S2V); }); return o; });
      rig.inst = [];
      segs.forEach((list, j) => list.forEach(t => {
        if (j === 0) rig.roles.push(t.role);
        const pts = smoothPts(rig.segs[j][t.role], 4), tb = new Tube(pts.length, threadMat(t.role)); tb.update(pts, THREAD_R);
        const im = new THREE.InstancedMesh(tb.geometry, threadMat(t.role), N_INST); im.frustumCulled = false; im.count = 0;
        grp.add(im); rig.inst.push({ im, j });
      }));
    }
  }
  const _m4 = new THREE.Matrix4();
  // Control points of stitch k (hole k → k+1) for a role, in machine coordinates for the current cloth offset.
  function stitchCtrl(rig, k, role, from, to) {
    let src, dx = rig.clothX, dz = rig.clothZ;
    if (rig.pattern) { src = rig.pat[role][k]; }
    else { const j = ((k % rig.cyc) + rig.cyc) % rig.cyc; src = rig.segs[j][role]; dz += (k - j) * rig.step; }
    const out = [];
    if (!src) return out;
    to = to === undefined ? src.length : (to < 0 ? src.length + to : to);
    for (let i = from || 0; i < to; i++) out.push(V(src[i].x + dx, src[i].y, src[i].z + dz));
    return out;
  }
  function updateStitches(rig, n, allDone) {
    rig.stitches.position.set(rig.pattern ? rig.clothX : 0, 0, rig.pattern ? rig.clothZ : 0);
    if (rig.pattern) {
      rig.patTubes.forEach(tb => {
        const lag = rig.machine === 'buttonsew' ? 2 : 1;
        const shown = allDone ? tb.nSeg : Math.max(0, Math.min(tb.nSeg, n - lag));
        tb.geometry.setDrawRange(0, Math.max(0, shown * tb.per - (shown === tb.nSeg ? 1 : 0)) * RADIAL * 6);
      });
      return;
    }
    rig.inst.forEach(({ im, j }) => {
      let c = 0;
      for (let k = n - 2; k >= 0 && c < N_INST; k--) {
        if (k % rig.cyc !== j) continue;
        const z = (k - j) * rig.step + rig.clothZ; if (z < Z_FAR - 4) break;
        _m4.makeTranslation(0, 0, z); im.setMatrixAt(c++, _m4);
      }
      im.count = c; im.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- machine parts ----------
  const HOOK_R = 6.2, EYE_UP = 3.0, NEEDLE_LOW = -7.5, NEEDLE_HIGH = 11;
  function buildNeedleBar(rig) {
    const nb = new THREE.Group(); rig.nb = nb; rig.upper.add(nb);
    const xs = rig.needles, mid = (xs[0] + xs[xs.length - 1]) / 2;
    xs.forEach(x => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 14), M.steel); tip.rotation.x = Math.PI; tip.position.set(x, 1.3, 0); nb.add(tip);
      cyl(0.45, 8, M.steel, x, 6.6, 0, nb, 'y', 14); cyl(0.8, 3.4, M.steel, x, 12.2, 0, nb, 'y', 14);
      box(0.3, 1.25, 1.0, M.black, x, EYE_UP, 0, nb);                         // the eye
      box(0.16, 5, 0.5, M.dark, x, EYE_UP + 3.5, 0.42, nb);                      // long groove
    });
    box(Math.max(4, xs[xs.length - 1] - xs[0] + 4), 4, 4, M.dark, mid, 15.5, 0, nb);  // needle clamp
    cyl(0.5, 1.6, M.brass, mid + 2.4, 15.5, 0.6, nb, 'x', 10);                    // clamp screw
    cyl(1.6, 40, M.steel, mid, 37, 0, nb, 'y', 20);                            // needle bar
    rig.barX = mid;
  }
  function buildHead(rig) {
    const g = rig.upper;
    box(70, 26, 22, M.body, rig.barX + 30, 37, -3, g);                         // arm/head casting
    box(1.2, 24, 20, M.dark, rig.barX - 5.6, 37, -3, g);                       // face plate
    cyl(2.4, 3, M.body, rig.barX, 23, 0, g, 'y');                              // needle-bar bushing
    rig.takePivot = V(rig.barX + 7, 31, 8.6);
    const tk = new THREE.Group(); tk.position.copy(rig.takePivot); g.add(tk); rig.take = tk;
    box(8, 1.3, 0.9, M.steel, -3.6, 0, 0, tk); cyl(1.4, 1.2, M.dark, 0, 0, 0, tk, 'z');
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.3, 8, 16), M.steel); eyelet.position.set(-7.6, 0, 0); tk.add(eyelet);
    cyl(2.6, 1.0, M.steel, rig.barX + 17, 29, 8.6, g, 'z'); cyl(1.9, 1.0, M.steel, rig.barX + 17, 29, 9.7, g, 'z'); cyl(0.6, 4, M.dark, rig.barX + 17, 29, 9.5, g, 'z'); // tension discs
    const gd = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.25, 8, 14), M.steel); gd.position.set(rig.barX + 2, 23.0, 8.9); g.add(gd);
    rig.guideFix = V(rig.barX + 2, 23.0, 8.9); rig.tension = V(rig.barX + 17, 31.4, 9.2); rig.spool = V(rig.barX + 24, 80, 2);
  }
  function buildFoot(rig) {
    const f = new THREE.Group(); rig.foot = f; rig.upper.add(f); f.position.y = rig.t;
    const xs = rig.needles, x0 = xs[0] - 2.6, x1 = xs[xs.length - 1] + 2.6, sw = rig.swing ? rig.swing / 2 + 0.5 : 0;
    const toe = (x, w) => {
      box(w, 1.1, 13, M.steel, x, 0.57, -1.5, f);
      const up = box(w, 1.0, 4.2, M.steel, x, 1.25, 6.7, f); up.rotation.x = -0.42;
    };
    const right = !(rig.family === 'overlock' || rig.seam === 'zip');
    toe(x0 - sw, 2.3); if (right) toe(x1 + sw, 2.3);
    const xr = right ? x1 + sw + 1.15 : xs[xs.length - 1] + 1.0, xl = x0 - sw - 1.15;
    box(xr - xl, 1.1, 3.6, M.steel, (xl + xr) / 2, 0.57, -6.2, f);            // heel bridge behind the needle
    box(3, 6.5, 3, M.steel, rig.barX, 4.2, -5.6, f);                           // shank
    cyl(1.3, 26, M.steel, rig.barX, 20, -5.6, f, 'y');                         // presser bar
    if (rig.family === 'overlock') box(0.7, 0.5, 6, M.steel, rig.edge - 0.9, 0.3, -2.4, f); // stitch finger
  }
  function rectPath(x0, x1, z0, z1) { const p = new THREE.Path(); p.moveTo(x0, z0); p.lineTo(x0, z1); p.lineTo(x1, z1); p.lineTo(x1, z0); p.closePath(); return p; }
  function buildBed(rig) {
    const g = rig.lower, xs = rig.needles, nL = xs[0], nR = xs[xs.length - 1], sw = rig.swing ? rig.swing / 2 : 0;
    const over = rig.family === 'overlock', arm = rig.machine === 'felled';
    const px0 = arm ? nL - 8 : nL - 15, px1 = over ? rig.edge + 0.7 : arm ? nR + 8 : nR + 15, pz0 = -22, pz1 = arm ? Z_NEAR + 6 : 15;
    const sh = new THREE.Shape(); sh.moveTo(px0, pz0); sh.lineTo(px1, pz0); sh.lineTo(px1, pz1); sh.lineTo(px0, pz1); sh.closePath();
    sh.holes.push(rectPath(nL - 0.9 - sw, nR + 0.9 + sw, -0.9, 0.9));
    rig.slots = [];
    if (!rig.pattern) {
      const sl = [[nL - 3.3 - sw, -10, 6]]; if (!over) sl.push([nR + 3.3 + sw, -10, 6]); else sl.push([nR + 1.9, -10, -2.6]);
      sl.push([(nL + nR) / 2, -10, -2.6]);
      if (nR - nL > 3.5) sl.push([(nL + nR) / 2, 2.4, 6]);
      sl.forEach(([x, z0, z1]) => { sh.holes.push(rectPath(x - 0.85, x + 0.85, z0, z1)); rig.slots.push([x, z0, z1]); });
    }
    const pg = new THREE.ExtrudeGeometry(sh, { depth: 1.0, bevelEnabled: false });
    const plate = new THREE.Mesh(pg, M.plate); plate.rotation.x = Math.PI / 2; g.add(plate);
    if (arm) { // feed-off-the-arm: a narrow cylinder arm under the plate
      const r = (px1 - px0) / 2, len = pz1 - pz0;
      const cg = new THREE.CylinderGeometry(r, r, len, 28, 1, false, -Math.PI / 2, Math.PI);
      const c = new THREE.Mesh(cg, M.bed); c.rotation.x = Math.PI / 2; c.position.set((px0 + px1) / 2, -1.0, (pz0 + pz1) / 2); g.add(c);
    } else {
      const bs = new THREE.Shape(), bx0 = -70, bx1 = over ? px1 : 90, bz0 = -60, bz1 = 42;
      bs.moveTo(bx0, bz0); bs.lineTo(bx1, bz0); bs.lineTo(bx1, bz1); bs.lineTo(bx0, bz1); bs.closePath();
      if (over) { bs.holes.push(rectPath(px0, px1 - 0.01, pz0, pz1)); } else bs.holes.push(rectPath(px0, px1, pz0, pz1));
      const bg = new THREE.ExtrudeGeometry(bs, { depth: 3.0, bevelEnabled: false });
      const bed = new THREE.Mesh(bg, M.bed); bed.rotation.x = Math.PI / 2; g.add(bed);
    }
    if (rig.slots.length) { // four-motion feed dogs
      const d = new THREE.Group(); rig.dogs = d; g.add(d);
      rig.slots.forEach(([x, z0, z1]) => {
        const len = z1 - z0 - 3.2, zc = (z0 + z1) / 2;
        box(1.3, 2.4, len, M.dogs, x, -1.2, zc, d);
        for (let z = zc - len / 2 + 0.45; z < zc + len / 2 - 0.2; z += 0.9) { const t = box(1.3, 0.55, 0.55, M.dogs, x, 0, z, d); t.rotation.x = Math.PI / 4; }
      });
      box(nR - nL + 9 + 2 * sw, 1.6, 3, M.dogs, (nL + nR) / 2, -3.2, -7, d);
    }
  }
  function buildHook(rig) {
    const g = rig.lower, cy = rig.hookCy = -(HOOK_R + 3.2);
    const h = new THREE.Group(); h.position.set(0, cy, 0); g.add(h); rig.hook = h;
    const rimG = new THREE.CylinderGeometry(HOOK_R, HOOK_R, 3.6, 44, 1, true, -4.5 - Math.PI / 2, 4.5); rimG.rotateZ(-Math.PI / 2);
    const rimM = new THREE.MeshStandardMaterial({ color: 0xd6dae0, metalness: 0.4, roughness: 0.3, side: THREE.DoubleSide });
    const rim = new THREE.Mesh(rimG, rimM); rim.position.x = 2.5; h.add(rim); rig.ownMats.push(rimM);
    const pt = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 10), M.brass); pt.rotation.x = Math.PI / 2; pt.position.set(0.75, HOOK_R - 0.25, 1.2); h.add(pt); // hook point, leading in +Z at the top
    cyl(HOOK_R, 0.7, M.steel, 4.65, 0, 0, h, 'x', 44); cyl(1.6, 40, M.dark, 25, 0, 0, h, 'x');
    box(0.5, 2.2, 2.2, M.dark, 4.2, HOOK_R - 2, 0, h); // a mark on the back plate so the rotation reads
    // bobbin case (does not rotate) with the bobbin inside
    cyl(4.7, 2.6, M.brass, 2.3, cy, 0, g, 'x', 36);
    const bob = cyl(3.5, 0.5, threadMat('bobbin'), 0.95, cy, 0, g, 'x', 30); bob.userData.keep = true;
    cyl(1.0, 0.7, M.dark, 0.8, cy, 0, g, 'x', 16); box(0.5, 1.0, 5.4, M.steel, 0.82, cy, 0, g);
    rig.bobbinExit = V(2.3, cy + 4.75, 0.9);
  }
  function looperBlade(parent, dirSign, mat) {
    const g = new THREE.Group(); parent.add(g);
    const c = [V(0, 0, 0), V(3 * dirSign, -0.15, 0), V(7 * dirSign, -0.7, 0), V(10 * dirSign, -3, 0), V(10.6 * dirSign, -9, 0)];
    staticTube(c, 0.6, mat || M.steel, g, 6);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), M.black); e.position.set(0.9 * dirSign, 0, 0); e.scale.set(1.4, 0.6, 1.3); g.add(e);
    return g;
  }
  function buildChainLoopers(rig, needleXs, single) {
    const lp = new THREE.Group(); rig.lower.add(lp); rig.lp = lp;
    rig.lpY = -3.3; rig.lpZ = -0.95;
    rig.lpX = single ? [needleXs[0]] : needleXs.slice();           // tip X of each blade when the carrier is at 0
    rig.lpRet = (single ? needleXs[needleXs.length - 1] - needleXs[0] : 0) + 5.0; rig.lpAdv = -3.2;
    rig.lpX.forEach(x => { const b = looperBlade(lp, 1); b.position.x = x; });
    lp.position.set(0, rig.lpY, rig.lpZ);
    rig.lpGuide = V(needleXs[needleXs.length - 1] + 22, -16, -1);
  }
  function buildOverlock(rig, nx) {
    const g = rig.lower, E = rig.edge;
    const ll = new THREE.Group(); g.add(ll); rig.ll = ll; looperBlade(ll, -1); ll.position.set(0, -3.3, -0.95);
    rig.llRet = nx - 5.5; rig.llAdv = E + 1.6; rig.llGuide = V(nx - 24, -15, -1);
    rig.ulTube = new Tube(40, M.steel); g.add(rig.ulTube.mesh);
    rig.ulBase = V(E + 9, -15, 1.0); rig.ulDown = V(E + 3.4, -5.5, 1.0); rig.ulMid = V(E + 3.6, rig.t * 2 + 3.6, 1.0); rig.ulUp = V(nx + 1.3, rig.t * 2 + 2.4, 1.0);
    rig.ulGuide = V(E + 22, -14, 1.5);
    box(1.2, 5, 6, M.dark, E + 1.35, -2.6, KNIFE_Z, g);                           // fixed lower knife
    const k = new THREE.Group(); rig.upper.add(k); rig.knife = k;                // moving upper knife
    box(0.5, 9, 5.5, M.knife, E + 0.48, 4.5, KNIFE_Z, k); box(2.4, 5, 4, M.dark, E + 1.6, 11, KNIFE_Z, k);
  }
  function buildFolder(rig) {
    const g = rig.upper, a = rig.needles[0] - 1.6, b = rig.needles[1] + 1.6, t = rig.t;
    const strip = (pts) => { // thin metal scroll, extruded along Z
      const sh = new THREE.Shape(), th = 0.35, L = [], Rr = [];
      pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)]; let tx = r[0] - q[0], ty = r[1] - q[1]; const l = Math.hypot(tx, ty); tx /= l; ty /= l; L.push([p[0] - ty * th, p[1] + tx * th]); Rr.push([p[0] + ty * th, p[1] - tx * th]); });
      L.concat(Rr.reverse()).forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false }), M.knife); m.position.z = 9.5; g.add(m);
    };
    strip([[a - 6, t + 2.1], [b + 0.6, t + 2.1], [b + 2.2, t + 1.2], [b + 2.4, 0.3], [b + 1.4, -0.4], [b - 2, -0.5]]);
    strip([[b + 6, -t + 0.05], [a - 0.6, -t + 0.05], [a - 2.0, -t + 0.6], [a - 2.2, 0.6], [a - 1.3, 1.3], [a + 2, 1.4]]);
    box(2, 9, 2, M.dark, b + 4.5, t + 6.4, 16, g); // folder bracket
  }
  function buildClamp(rig) {
    const c = new THREE.Group(); rig.clampG = c; rig.root.add(c); const y = rig.t + 0.8, mat = M.steel;
    const frame = (hx, hz, w) => {
      box(2 * hx + 2 * w, 1.6, w, mat, 0, y, hz + w / 2, c); box(2 * hx + 2 * w, 1.6, w, mat, 0, y, -hz - w / 2, c);
      box(w, 1.6, 2 * hz, mat, hx + w / 2, y, 0, c); box(w, 1.6, 2 * hz, mat, -hx - w / 2, y, 0, c);
      box(4, 1.6, 30, M.dark, 0, y + 1.6, -hz - 15, c);
    };
    if (rig.machine === 'bartack') frame(6.2, 2.6, 1.8);
    else if (rig.machine === 'buttonhole') {
      frame(3.4, 8.6, 1.8);
      const k = new THREE.Group(); rig.upper.add(k); rig.bhKnife = k; rig.bhKnifeZ = -13;
      box(0.45, 9, 11, M.knife, 0, 4.5, 0, k); box(3, 14, 5, M.dark, 0, 16, 0, k); k.position.set(0, 12, rig.bhKnifeZ);
    } else { // button clamp: two jaws holding the button
      const yb = rig.t + 1.4;
      [-1, 1].forEach(s => { box(1.6, 2.2, 9, mat, s * 6.5, yb, -0.5, c); box(1.6, 1.6, 24, M.dark, s * 6.5, yb + 1.2, -16, c); });
      box(14.6, 1.6, 3, M.dark, 0, yb + 1.2, -28, c);
    }
  }

  // ---------- rig assembly ----------
  const PAUSE = 5; // clamp machines: stitches' worth of time stopped between patterns
  function buildRig() {
    if (R) { retire(R.root); R.tubes.forEach(t => trash.push(t)); R.ownMats.forEach(m => trash.push(m)); }
    const mdef = SF.MACHINES[op.machine] ? op.machine : 'lock', seam = SF.SEAMS[op.seam] ? op.seam : 'superimposed';
    const g = SF.machineGeom(mdef), prof = SF.seamProfile(seam, mdef);
    const rig = R = {
      machine: mdef, seam, family: SF.MACHINES[mdef].family, phases: SF.MACHINES[mdef].phases,
      needles: g.needles.slice(), edge: g.edge, swing: g.swing || 0, pattern: !!g.pattern,
      L: Math.max(0.8, +op.stitchLen || 2.5), t: prof.t, profile: prof, clothX: 0, clothZ: 0, tubes: [], live: {}, ownMats: [],
      root: new THREE.Group(), upper: new THREE.Group(), lower: new THREE.Group(),
    };
    scene.add(rig.root); rig.root.add(rig.upper, rig.lower); rig.lower.position.y = -rig.t;
    buildCloth(rig); buildStitches(rig);
    buildNeedleBar(rig); buildHead(rig); buildBed(rig);
    if (rig.pattern) buildClamp(rig); else buildFoot(rig);
    if (rig.family === 'hook') buildHook(rig);
    else if (rig.family === 'looper') buildChainLoopers(rig, rig.needles, mdef === 'cover');
    else { buildOverlock(rig, rig.needles[rig.needles.length - 1 === 1 && mdef === 'safety5' ? 1 : 0]); if (mdef === 'safety5') buildChainLoopers(rig, [rig.needles[0]], false); }
    if (mdef === 'felled') buildFolder(rig);
    rig.ovNeedle = mdef === 'safety5' ? 1 : 0; // which needle the overedge loopers work with
    const liveRoles = rig.roles.slice();
    liveRoles.forEach(role => { const tb = new Tube(260, threadMat(role)); rig.live[role] = tb; rig.root.add(tb.mesh); rig.tubes.push(tb); });
    if (rig.ulTube) rig.tubes.push(rig.ulTube);
    if (rig.patTubes) rig.patTubes.forEach(t => rig.tubes.push(t));
    applyLook();
  }
  function setTex(mat, tex, grey) {
    if (mat.map) { ownTex.splice(ownTex.indexOf(mat.map), 1); trash.push(mat.map); mat.map = null; }
    if (tex) { const c = tex.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true; mat.map = c; ownTex.push(c); mat.color.set(0xffffff); }
    else mat.color.set(grey);
    mat.needsUpdate = true;
  }
  function applyLook() {
    const ghost = opt.cutaway || opt.below;
    ghostable.forEach(m => { m.transparent = ghost; m.opacity = ghost ? 0.11 : 1; m.depthWrite = !ghost; m.needsUpdate = true; });
    clothMats.forEach(m => { m.transparent = opt.seeThrough; m.opacity = opt.seeThrough ? 0.3 : 1; m.depthWrite = !opt.seeThrough; m.needsUpdate = true; });
    M.dogs.transparent = opt.below; M.dogs.opacity = opt.below ? 0.22 : 1; M.dogs.depthWrite = !opt.below; M.dogs.needsUpdate = true;
    cutMats.forEach(m => { m.clippingPlanes = opt.cutaway ? [cutPlane] : null; m.needsUpdate = true; });
    Object.keys(threadMats).forEach(role => threadMats[role].color.set(opt.teachColours ? (SF.TEACH_COLOURS[role] || '#ffffff') : op.threadColor));
  }
  function placeCamera() {
    if (!R) return;
    const xs = R.needles, cx = (xs[0] + (R.edge !== null ? R.edge : xs[xs.length - 1])) / 2;
    const aspect = camera.aspect || 1, dist = (opt.cutaway && !opt.below ? 62 : 66) / Math.min(1, aspect * 0.95);
    const d = opt.below ? V(-0.50, -0.56, 0.70) : opt.cutaway ? V(-0.50, 0.20, 0.84) : V(-0.52, 0.50, 0.74); d.normalize();
    controls.target.set(cx, opt.below ? -3 : opt.cutaway ? -1 : 4, opt.cutaway ? 0 : -2.5);
    camera.position.copy(controls.target).addScaledVector(d, dist);
    camera.up.set(0, 1, 0); camera.lookAt(controls.target);
  }

  // ---------- kinematics ----------
  const P = { n: 0, c: 0, done: false, u: 0 };
  function splitTime() {
    const r = R; let n, c, done = false, u = 0;
    if (r.pattern) {
      const nh = r.holes.length, period = nh + PAUSE, tt = ((total % period) + period) % period;
      n = Math.floor(tt); c = tt - n;
      if (n >= nh) { done = true; u = (tt - nh) / PAUSE; n = nh; c = 0.72; }
    } else { n = Math.floor(total); c = total - n; }
    P.n = n; P.c = c; P.done = done; P.u = u;
  }
  const tipYAt = (c) => 0.75 - 8.25 * Math.cos(TAU * (c - 0.25));
  const sxOf = (r, n) => (r.swing ? (n % 2 ? r.swing / 2 : -r.swing / 2) : 0);
  function holeXZ(r, n, out) { // machine position of hole n (needle index 0 line)
    if (r.pattern) { const h = r.holes[Math.min(n, r.holes.length - 1)]; out.x = h[1] + r.clothX; out.z = h[0] + r.clothZ; }
    else { out.x = sxOf(r, n); out.z = n * r.step + r.clothZ; }
    return out;
  }
  const _h = { x: 0, z: 0 }, _ctrl = [], _pts = [];
  function pose() {
    const r = R; splitTime();
    const n = P.n, c = P.c, f = smooth(TM.feed0, TM.feed1, c), tipY = tipYAt(c);
    r.tipY = tipY; r.f = f;
    // cloth offset
    if (r.pattern) {
      const H = r.holes, a = H[Math.min(n, H.length - 1)], b = H[Math.min(n + 1, H.length - 1)];
      let x = -lerp(a[1], b[1], P.done ? 0 : f), z = -lerp(a[0], b[0], P.done ? 0 : f);
      if (P.done) {
        const tz = r.bhKnife ? r.bhKnifeZ : z, tx = r.bhKnife ? 0 : x, go = smooth(0.05, 0.25, P.u), back = smooth(0.85, 1, P.u);
        x = lerp(lerp(x, tx, go), -H[0][1], back); z = lerp(lerp(z, tz, go), -H[0][0], back);
        if (r.bhKnife) { const dn = smooth(0.28, 0.42, P.u) * (1 - smooth(0.5, 0.66, P.u)); r.bhKnife.position.y = lerp(12, -r.t - 0.4, dn); r.slot.visible = P.u > 0.42; }
      } else if (r.bhKnife) { r.bhKnife.position.y = 12; r.slot.visible = false; }
      r.clothX = x; r.clothZ = z; r.cloth.position.set(x, 0, z); r.clampG.position.set(x, P.done ? 2.5 * smooth(0.66, 0.8, P.u) * (1 - smooth(0.9, 1, P.u)) : 0, z);
    } else {
      r.clothZ = -(n + f) * r.step;
      const tile = (SF.TILE_CM || 10) * 10, off = (-r.clothZ / tile) % 1;
      if (M.clothTop.map) M.clothTop.map.offset.y = off; if (M.clothBottom.map) M.clothBottom.map.offset.y = off;
      if (r.teeth) r.teeth.position.z = -(((-r.clothZ) % r.teethPitch));
    }
    // needle bar (with zigzag swing), take-up, foot, feed dogs
    const sw = r.swing ? lerp(sxOf(r, n), sxOf(r, n + 1), smooth(0.6, 0.95, c)) : 0;
    r.nbX = sw; r.nb.position.set(sw, tipY, 0);
    const ta = 0.72 * -Math.cos(TAU * (c - 0.2)); r.take.rotation.z = -ta;
    r.takeEye = V(r.takePivot.x - 7.6 * Math.cos(ta), r.takePivot.y + 7.6 * Math.sin(ta), r.takePivot.z);
    if (r.dogs) {
      const rise = smooth(0.68, 0.74, c) * (1 - smooth(0.95, 1, c));
      r.dogs.position.set(0, lerp(-0.95, -0.12, rise), c < 0.6 ? -r.step * (1 - smooth(0.05, 0.5, c)) : -r.step * f);
    }
    if (r.hook) r.hook.rotation.x = 2 * TAU * (c - TM.catch);
    if (r.lp) { const a = c < 0.2 ? 1 - smooth(0.02, 0.2, c) : smooth(0.28, 0.45, c); r.lpA = a; r.lp.position.x = lerp(r.lpRet, r.lpAdv, a); r.lp.position.z = r.lpZ; }
    if (r.ll) {
      const a = c < 0.14 ? 1 - smooth(0.0, 0.14, c) : smooth(0.28, 0.5, c); r.ll.position.x = lerp(r.llRet, r.llAdv, a);
      const b = c < 0.16 ? 1 - smooth(0.05, 0.16, c) : smooth(0.42, 0.68, c); r.ulA = b;
      r.ulTip = ulPoint(r, b);
      _ctrl.length = 0; _ctrl.push(r.ulTip, ulPoint(r, b * 0.66), ulPoint(r, b * 0.33), r.ulDown.clone(), r.ulBase.clone());
      r.ulTube.update(smoothPts(_ctrl, 6, _pts), 0.6);
      r.knife.position.y = lerp(2.2, -r.t - 0.7, 0.5 - 0.5 * Math.cos(TAU * (c - 0.1)));
    }
    updateStitches(r, n, P.done);
    liveThreads(r, n, c);
  }
  function ulPoint(r, a) { // upper looper tip path in lower-group coordinates
    const b = 1 - a, o = V(0, 0, 0);
    o.addScaledVector(r.ulDown, b * b).addScaledVector(r.ulMid, 2 * a * b).addScaledVector(r.ulUp, a * a); return o;
  }

  // ---------- live threads ----------
  function liveThreads(r, n, c) {
    const t = r.t, lowY = -t, hide = P.done && P.u > 0.08;
    const isChain1 = r.machine === 'buttonsew';
    r.needles.forEach((ny, i) => {
      const role = i === 0 ? 'needle' : 'needle2', tb = r.live[role]; if (!tb) return;
      const nx = ny + r.nbX, eye = V(nx, r.tipY + EYE_UP, 0), ctrl = [];
      holeXZ(r, n, _h); const hx = r.pattern ? _h.x : nx - (r.swing ? r.nbX - sxOf(r, n) : 0), hz = _h.z;
      const btn = isChain1 ? r.buttonTop : 0;
      if (isChain1) { if (n >= 2 && n - 2 < r.pat.needle.length) ctrl.push(...stitchCtrl(r, n - 2, 'needle')); if (n >= 1 && n - 1 < r.pat.needle.length) ctrl.push(...stitchCtrl(r, n - 1, 'needle', 1, 3)); }
      else if (n >= 1) ctrl.push(...stitchCtrl(r, n - 1, role, 0, 6));
      if (!ctrl.length) ctrl.push(V(hx - 1.5, t + 0.3, hz - 9), V(hx - 0.5, t + 0.3, hz - 4));
      const topY = isChain1 ? btn : ctrl[ctrl.length - 1].y;
      const Ht = V(hx, topY, hz), Hb = V(hx, lowY - 0.25, hz), below = eye.y < topY - 0.2;
      const caught = c >= TM.catch && !hide;
      if (hide) { ctrl.push(Ht, V(hx, t + 4, hz + 1)); tb.update(smoothPts(ctrl, 4, _pts), THREAD_R); return; } // trimmed
      if (!caught) {
        if (below) {
          const bu = smooth(TM.loop, TM.catch, c);
          ctrl.push(V(hx, topY, hz + 0.35), V(nx, (topY + eye.y) / 2, 0.5), V(nx, eye.y + 0.3, 0.45), V(nx + 0.2 + 1.5 * bu, eye.y - 0.2, -0.1), V(nx + 0.9 * bu, eye.y + 1.6, -0.5), V(nx, Math.min(topY, eye.y + 4), -0.5), V(hx, topY + 0.3, hz - 0.4));
        } else ctrl.push(eye);
      } else {
        let loop;
        if (r.family === 'hook') {
          const u = clamp01((c - TM.catch) / (0.72 - TM.catch)), th = u * TAU, s = 1 - smooth(0.78, 1, u), Rl = 5.6, cyW = lowY + r.hookCy;
          const qy = lerp(-0.15, cyW + Rl * Math.cos(th), s), qz = lerp(hz, Rl * Math.sin(th), s);
          loop = [Hb, V(lerp(hx, 0.3, s), qy, qz), V(lerp(hx, 4.0, s), qy, qz), V(hx, lowY - 0.25, hz - 0.01)];
          if (s < 0.02) loop = [V(hx, -0.15, hz)];
        } else {
          const ov = r.family === 'overlock' && i === r.ovNeedle || (r.family === 'overlock' && r.machine === 'overlock4');
          const qy = lowY - 3.3, qz = -0.95, s = isChain1 ? 1 : 1 - 0.8 * smooth(TM.feed0 + 0.04, 0.99, c);
          const by = lerp(-(t + 1.14), qy - 0.8, s), bz = lerp(hz, qz, s), w = ov ? 0.25 : 0.6;
          loop = [Hb, V(hx - (ov ? 0.55 : 0.15) * s, by, bz + w), V(hx + (ov ? 0.55 : 0.15) * s, by, bz - w), V(hx, lowY - 0.25, hz - 0.01)];
        }
        ctrl.push(Ht, ...loop);
        if (below) ctrl.push(V(nx, eye.y - 0.1, -0.3), eye, V(hx, topY + 0.3, hz - 0.3)); else ctrl.push(V(hx, topY, hz - 0.05), eye);
      }
      const gx = i * 1.3;
      ctrl.push(V(nx, r.tipY + 15.5, 2.3), V(r.guideFix.x + gx, r.guideFix.y, r.guideFix.z), V(r.takeEye.x, r.takeEye.y + gx * 0.4, r.takeEye.z + 0.4 + gx * 0.2),
        V(r.tension.x + gx, r.tension.y, r.tension.z), V(r.spool.x + gx * 3, r.spool.y, r.spool.z));
      tb.update(polyMix(ctrl, _pts), THREAD_R);
    });
    const feedTail = (role, tail, catchAt) => {
      const tb = r.live[role]; if (!tb) return;
      const ctrl = [];
      if (n >= 1 && !hide) { const full = c >= catchAt; ctrl.push(...stitchCtrl(r, n - 1, role, 0, full ? undefined : -1)); }
      if (hide) { tb.update(ctrl, THREAD_R); return; }
      ctrl.push(...tail); tb.update(polyMix(ctrl, _pts), THREAD_R);
    };
    if (r.live.bobbin) {
      const tb = r.live.bobbin, ctrl = [];
      if (n >= 1 && !(P.done && P.u > 0.08)) ctrl.push(...stitchCtrl(r, n - 1, 'bobbin', 0, 6));
      holeXZ(r, n, _h); const hx = r.pattern ? _h.x : sxOf(r, n), hz = _h.z;
      if (!hide) {
        if (c >= 0.72) ctrl.push(V(hx - 0.15, lowY - 0.2, hz), V(hx, 0.15, hz), V(hx + 0.15, lowY - 0.2, hz + 0.05)); else ctrl.push(V(hx, lowY - 0.3, hz));
        ctrl.push(V(r.bobbinExit.x * 0.5 + hx * 0.5, lowY - 1.4, r.bobbinExit.z * 0.6 + hz * 0.4), V(r.bobbinExit.x, r.bobbinExit.y + lowY, r.bobbinExit.z));
      }
      tb.update(polyMix(ctrl, _pts), THREAD_R);
    }
    if (r.lp && !isChain1) r.lpX.forEach((x0, i) => {
      const role = i === 0 ? 'looper' : 'looper2', tx = r.lp.position.x + x0, y = lowY + r.lpY, z = r.lpZ;
      feedTail(role, [V(tx + 0.9, y, z), V(tx + 7, y - 0.75, z + 0.3), V(tx + 10.2, y - 3.4, z + 0.3), V(tx + 10.7, y - 9, z), V(r.lpGuide.x, r.lpGuide.y, r.lpGuide.z)], TM.catch + 0.1);
    });
    if (r.ll) {
      const tx = r.ll.position.x, y = lowY - 3.3, z = -0.95;
      feedTail('lowerLooper', [V(tx - 0.9, y, z), V(tx - 7, y - 0.75, z + 0.3), V(tx - 10.2, y - 3.4, z + 0.3), V(tx - 10.7, y - 9, z), r.llGuide.clone()], TM.catch + 0.1);
      const w = (p) => V(p.x, p.y + lowY, p.z);
      feedTail('upperLooper', [w(r.ulTip), w(ulPoint(r, r.ulA * 0.5)), w(r.ulDown), w(r.ulBase), r.ulGuide.clone()], 2);
    }
  }
  // Smooth a control polygon but keep long straight runs straight (thread under tension).
  function polyMix(ctrl, out) { return smoothPts(ctrl, 4, out); }

  // ---------- public API ----------
  function flushTrash() {
    while (trash.length) { const o = trash.pop(); if (o.isObject3D) disposeTree(o); else if (o.dispose) o.dispose(); }
  }
  function phaseIndex(c) { const ph = R.phases; let i = 0; for (let k = 0; k < ph.length; k++) if (c + 1e-9 >= ph[k].at) i = k; return i; }
  const api = {
    setOperation(o) {
      const prevMachine = op.machine;
      Object.assign(op, o || {});
      if (!op.threadColor) op.threadColor = '#e8e2d0';
      setTex(M.clothTop, op.texTop || null, 0xa9adb5); setTex(M.clothBottom, op.texBottom || op.texTop || null, 0x8b9099);
      buildRig();
      if (!userMoved || prevMachine !== op.machine) { userMoved = false; placeCamera(); }
    },
    setOptions(o) {
      if (!o) return;
      const wasBelow = opt.below, wasCut = opt.cutaway;
      for (const k in o) if (k in opt && o[k] !== undefined) opt[k] = o[k];
      opt.speed = Math.min(8, Math.max(0.2, +opt.speed || 1.2));
      applyLook();
      if (wasBelow !== opt.below || wasCut !== opt.cutaway) { userMoved = false; placeCamera(); }
    },
    tick(dt) { if (!opt.paused && R) total += Math.min(0.25, Math.max(0, dt)) * opt.speed; },
    render() {
      if (!R) return;
      pose(); controls.update(); renderer.render(scene, camera); flushTrash();
    },
    resize() {
      const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
      renderer.setPixelRatio(Math.min(3, window.devicePixelRatio || 1)); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      if (!userMoved) placeCamera();
    },
    phase() {
      if (!R) return { index: 0, text: '', cycle: 0 };
      splitTime();
      if (P.done) return { index: R.phases.length - 1, cycle: 0.999, text: R.machine === 'buttonhole' ? 'The machine stops. The knife drops between the two beads and cuts the slot; then the clamp lifts.' : 'The machine stops by itself, the threads are trimmed and the clamp lifts for the next piece.' };
      const i = phaseIndex(P.c); return { index: i, text: R.phases[i].text, cycle: P.c };
    },
    stepPhase(dir) {
      if (!R) return;
      opt.paused = true;
      const base = Math.floor(total), c = total - base, ph = R.phases, i = phaseIndex(c);
      if (dir >= 0) total = i + 1 < ph.length ? base + ph[i + 1].at : base + 1;
      else if (c > ph[i].at + 1e-4) total = base + ph[i].at;
      else if (i > 0) total = base + ph[i - 1].at;
      else total = Math.max(0, base - 1 + ph[ph.length - 1].at);
      total += 1e-6;
    },
    setCycle(v) { total = Math.max(0, +v || 0); },
    stitchCount() { return Math.floor(total); },
    dispose() {
      if (R) { retire(R.root); R.tubes.forEach(t => t.dispose()); R.ownMats.forEach(m => m.dispose()); R = null; }
      flushTrash(); ownTex.forEach(t => t.dispose()); ownTex = [];
      Object.values(M).forEach(m => m.dispose()); Object.values(threadMats).forEach(m => m.dispose());
      controls.dispose(); renderer.dispose();
    },
    _debug: { scene, camera, controls, renderer, get rig() { return R; } },
  };
  api.resize(); api.setOperation({});
  return api;
}
// ============================================================ the page: scene, mannequin, cutting table, assembly, controls
const $ = id => document.getElementById(id);
function showErr(err) { const e = $('err'); e.style.display = 'block'; e.textContent = 'Error: ' + (err && err.stack ? err.stack : err); console.error(err); }
window.addEventListener('error', e => showErr(e.error || e.message));
window.addEventListener('unhandledrejection', e => showErr(e.reason));
const Q = new URLSearchParams(location.search);
const { lerp, clamp, smooth, PI, TAU } = SF;
const TY = 86, TX0 = 105;                      // table height, near end of the table

