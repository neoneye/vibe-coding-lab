// -------- frame loop
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const pr = renderer.getPixelRatio();
  if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { renderer.setSize(w, h, false); }
  const fit = (c, el) => { const a = el.clientWidth / el.clientHeight; if (a > 0 && a < Infinity && Math.abs(c.aspect - a) > 1e-6) { c.aspect = a; c.updateProjectionMatrix(); } };
  fit(camera, labels); if (S.stage === 5) fit(pcam, $('preview'));   // #labels is the part of the canvas the main view has
  if (mv && S.stage === 6) mv.resize();
}
// Moving to a pose. The whole figure and the garment on it are rebuilt for every in-between pose, which is slow, so
// the transition is timed by the clock: it always takes the same time and simply shows fewer steps on a slow machine.
let poseAnim = null;
const poseAsym = () => SF.POSE_R.some(d => S.M[d.key] !== undefined);   // is the right side posed on its own?
const poseNow = () => ({ ...Object.fromEntries(SF.POSE.map(d => [d.key, S.M[d.key] ?? d.def])), ...(poseAsym() ? Object.fromEntries(SF.POSE.map(d => [d.key + 'R', S.M[d.key + 'R'] ?? S.M[d.key] ?? d.def])) : {}), headTurn: S.headTurn, headNod: S.headNod });
function setPose(P) { for (const d of [...SF.POSE, ...SF.POSE_R]) if (d.key in P) S.M[d.key] = P[d.key]; if ('headTurn' in P) S.headTurn = P.headTurn; if ('headNod' in P) S.headNod = P.headNod; needBody = true; }
function poseTo(P) {
  if (!S.animPose || STILL) { poseAnim = null; setPose(P); saveSettings(); uiMeasures(); return; }
  poseAnim = { from: poseNow(), to: { ...poseNow(), ...P }, t0: performance.now(), dur: 1300 };
}
function stepPose() {
  const k = Math.min(1, (performance.now() - poseAnim.t0) / poseAnim.dur), e = k * k * (3 - 2 * k), P = {};
  for (const key of Object.keys(poseAnim.to)) P[key] = k >= 1 ? poseAnim.to[key] : poseAnim.from[key] + (poseAnim.to[key] - poseAnim.from[key]) * e;
  setPose(P);
  if (k >= 1) { poseAnim = null; uiMeasures(); }   // the sliders catch up once the figure has arrived
}
function tick(dt) {
  if (poseAnim) stepPose();
  rebuild();
  if (S.stage === 6 && S.playing) {
    const op = garment.ops[S.op], dur = (2.2 + Math.min(7, opLines[S.op].n * 0.012)) / S.lineSpeed;
    if (S.opT < 1) { S.opT = Math.min(1, S.opT + dt / dur); if (S.opT >= 1) { uiOps(); S.wait = 0.9 / S.lineSpeed + (op.machine ? 0 : 2.5); } }
    else if ((S.wait -= dt) <= 0) { if (S.op < garment.ops.length - 1) setOp(S.op + 1, 0); else { S.playing = false; uiPlay(); } }
  }
  movePieces(dt); showStitches();
  if ((S.stage === 7 || S.stage === 9 || S.stage < 5) && S.turn && !tween && !STILL) turnG.rotation.y += dt * 0.35;
  if (tween) { tween.t = Math.min(1, tween.t + dt / 0.9); const k = ease(tween.t); controls.target.lerpVectors(tween.t0, tween.t1, k); const a = tween.p0.clone().sub(tween.t0), b = tween.p1.clone().sub(tween.t1), sa = new THREE.Spherical().setFromVector3(a), sb = new THREE.Spherical().setFromVector3(b); let dth = sb.theta - sa.theta; dth -= TAU * Math.round(dth / TAU); sa.radius = lerp(sa.radius, sb.radius, k); sa.phi = lerp(sa.phi, sb.phi, k); sa.theta += dth * k; camera.position.setFromSpherical(sa).add(controls.target); if (tween.t >= 1) tween = null; }
  controls.update(); if (S.stage === 5) pcontrols.update();
  if (mv && S.stage === 6) { mv.tick(dt); const ph = mv.phase(); if ($('phText').textContent !== ph.text) $('phText').textContent = ph.text; }
}
function applyXray() {
  const on = S.xray && S.mode !== 'stand';
  if (skin.transparent !== on) { skin.transparent = on; skin.depthWrite = !on; skin.needsUpdate = true; }
  skin.opacity = on ? 0.16 : 1;
  figure.traverse(o => { if (o.userData.bone) o.visible = on; });
}
function render() {
  applyXray();
  // seen from below, the floor and everything standing in for it get out of the way
  const ground = (cam, studio) => {
    const under = cam.position.y < 1; backdrop.visible = studio && S.backdrop.style !== 'none'; floor.visible = !under && !backdrop.visible; blob.visible = !under && (studio || S.stage === 6) && !backdrop.visible;   // the backdrop stands wherever the figure is shown in the studio (not at the cutting table or the sewing line); its own floor replaces the plain one
    for (const o of figure.children) if (o.userData.floor) o.visible = !under && !backdrop.visible;   // on a backdrop the figure stands on the cloth itself, with no disc under it
    if (backdrop.visible && bdBake.dirty) bdBake.run();   // repaint the cloth only when a setting changed
  };
  turnG.updateMatrixWorld();
  const table = S.stage === 5, H = canvas.clientHeight, part = el => { const w = el.offsetWidth, h = el.offsetHeight, x = el.offsetLeft, y = H - el.offsetTop - h; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); };
  if (table) { renderer.setScissorTest(true); part(labels); }
  ground(camera, S.stage === 9 || S.stage === 7 || S.stage < 5); renderer.render(scene, camera);
  if (table) {
    ground(pcam, true); part($('preview')); asWorn(() => renderer.render(scene, pcam)); ground(camera, false);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, canvas.clientWidth, H);
  }
  flushDispose(); drawLabels();
  if (mv && S.stage === 6 && garment.ops[S.op].machine) mv.render();
}
const clock = new THREE.Clock();
// The picture is only drawn while it can be changing: for a few seconds after anything is touched, and for as long as
// something moves by itself (a rebuild, a pose or camera move, the turntable, the sewing line and its machine). At rest
// nothing is drawn at all, so an open page that nobody is using leaves the graphics card alone.
let awakeUntil = 0, drawn = 0;
const wake = (ms = 2500) => { awakeUntil = Math.max(awakeUntil, performance.now() + ms); };
for (const ev of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'input', 'change', 'click', 'touchstart', 'touchmove', 'touchend']) addEventListener(ev, () => wake(), { capture: true, passive: true });
addEventListener('pointermove', e => wake(e.buttons ? 2500 : 300), { capture: true, passive: true });   // a mouse merely passing over the page is not a reason to draw for long
for (const ev of ['resize', 'focus', 'pageshow', 'fullscreenchange']) addEventListener(ev, () => wake());
document.addEventListener('visibilitychange', () => wake());
function frame() {
  requestAnimationFrame(frame);
  if (STILL || needBody || needGarment || poseAnim || tween || S.stage === 6 || (S.turn && (S.stage === 7 || S.stage === 9 || S.stage < 5))) wake(1500);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (performance.now() > awakeUntil) return;
  resize(); tick(dt); render(); drawn++;
}
wake(5000);

// Export from a clean canvas: fixed size, figure centred, no panel offsets.
function exportURL(W = 1400, H = 1800, type = 'image/png', rot0 = -0.45) {
  const pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2());
  const pos = camera.position.clone(), tg = controls.target.clone(), asp = camera.aspect, rot = turnG.rotation.y;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  const h = body.M.height; turnG.rotation.y = rot0; tableG.visible = false;
  // the pictures in the document are taken in the chosen studio: its backdrop, and no disc under the figure on one
  const bd = S.backdrop.style !== 'none', plates = figure.children.filter(o => o.userData.floor), was = [backdrop.visible, floor.visible, blob.visible, plates.map(o => o.visible)];
  backdrop.visible = bd; floor.visible = !bd; blob.visible = !bd; for (const o of plates) o.visible = !bd; if (bd && bdBake.dirty) bdBake.run();
  camera.position.set(0, h * 0.56, h * 2.25); camera.lookAt(0, h * 0.5, 0);
  turnG.updateMatrixWorld(); renderer.render(scene, camera);
  const url = type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL(type, 0.88);
  backdrop.visible = was[0]; floor.visible = was[1]; blob.visible = was[2]; plates.forEach((o, i) => { o.visible = was[3][i]; });
  tableG.visible = S.stage === 5; turnG.rotation.y = rot; renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false); camera.aspect = asp; camera.updateProjectionMatrix(); camera.position.copy(pos); controls.target.copy(tg); controls.update();
  return url;
}
