// -------- start
try {
  initUI();
  setGarment(S.garment); S.op = +(Q.get('op') || 0); S.opT = +(Q.get('t') || 0);
  if (Q.get('cloth') || Q.get('print') || Q.get('colour')) S.fabric = { cloth: Q.get('cloth') || S.fabric.cloth, print: Q.get('print') || S.fabric.print, colour: Q.get('colour') ? '#' + Q.get('colour') : S.fabric.colour };
  for (const d of SF.GARMENTS[S.garment].fit) if (Q.has(d.key)) S.fit[d.key] = +Q.get(d.key);
  for (const d of [...SF.MEASURES, ...SF.BUST, ...SF.LEGS, ...SF.HEAD, ...SF.POSE, ...SF.POSE_R]) if (Q.has(d.key)) { S.M[d.key] = +Q.get(d.key); needBody = true; }
  for (const d of SF.HAIR) if (Q.has('hair' + d.key)) { S.hair[d.key] = +Q.get('hair' + d.key); needBody = true; }
  if (SF.HAIR_MIX[Q.get('hairmix')]) S.hair.mix = Q.get('hairmix');
  if (SF.HAIR_CUTS[Q.get('haircut')]) { S.hair.cut = Q.get('haircut'); needBody = true; }
  if (needBody) uiMeasures();
  if (STILL) $('mview').dataset.preserve = '1';
  try { mv = createMachineView($('mview')); } catch (e) { showErr(e); }
  resize(); rebuild(); setStage(S.stage, true); machineOpts();
  if (Q.has('sel')) select(Q.get('sel'));
  if (Q.has('rot')) turnG.rotation.y = +Q.get('rot');
  window.__sf = { get drawn() { return drawn; }, get headGeo() { return HEAD_GEO; }, wake, S, setStage, setOp, tick, render, rebuild, select, setFab, setGarment, saveImage, exportURL, viewURL, docModel, docMD, docJSON, docFile, get mv() { return mv; }, get garment() { return garment; }, camera, controls, turnG, resize };
  if (STILL) {
    for (let i = 0; i < 80; i++) tick(0.05);
    if (Q.has('cyc') && mv) mv.setCycle(+Q.get('cyc'));
    if (Q.has('ty')) controls.target.y = +Q.get('ty');
    if (Q.has('az')) { const a = +Q.get('az') * PI / 180, t = controls.target, d = camera.position.distanceTo(t) * (+(Q.get('zoom') || 1)), el = +(Q.get('el') || 12) * PI / 180; camera.position.set(t.x + d * Math.sin(a) * Math.cos(el), t.y + d * Math.sin(el), t.z + d * Math.cos(a) * Math.cos(el)); controls.update(); }
    resize(); render(); document.title = 'ready';
    if (Q.has('export')) { const im = new Image(); im.src = exportURL(); im.style.cssText = 'position:fixed;inset:0;height:100vh;z-index:99;background:#000'; document.body.appendChild(im); }
  } else frame();
} catch (e) { showErr(e); }
