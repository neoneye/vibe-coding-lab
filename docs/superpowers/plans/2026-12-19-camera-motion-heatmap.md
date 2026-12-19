# Camera Motion Heatmap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `camera-motion-heatmap/index.html`, a page that shows what changed across the last N (2–10) adjacent frames of a live camera, a video clip or a demo scene. It has seven heatmaps, one large plus live thumbnails of the others, in brightness, RGB or HSV channels.

**Architecture:**
- One self-contained HTML file. A plain `<script id="shared-code">` block holds the pure logic and its tests (`MotionCore`, `MotionTests`), run under node by `test.mjs`:
  - ring bookkeeping and timestamps
  - missed-frame counting
  - least-squares weights
  - HSV and channel maths
  - CPU reference versions of every map
  - percentile gain
  - camera constraints
  - canvas metrics
- A second `<script>` holds the WebGL2 renderer and the UI.
- Frames go into a GPU ring (`TEXTURE_2D_ARRAY`, RGBA8). One map shader computes any map from the ring.
- An in-browser parity test (`__mh.selfTest()`) checks the shader against the CPU reference on demo frames.

**Tech Stack:** WebGL2 (GLSL ES 3.00, `EXT_color_buffer_float`), `requestVideoFrameCallback`, `getUserMedia`, node for the tests. No libraries.

**Spec:** `docs/superpowers/specs/2026-12-19-camera-motion-heatmap-design.md`

## Global Constraints

- **A single self-contained `camera-motion-heatmap/index.html`.**
  - No libraries, no CDN.
  - `<meta name="description">` of at most ~160 characters.
  - `screenshot1.jpg` from the demo scene.
- **N is 2–10. Default N=5, map Change, channel Brightness.**
- **No skipping:**
  - Every delivered frame enters the ring.
  - Missed frames are counted and shown, never hidden.
  - The ring is cleared only on a seek, a backwards jump, a source change or a change of resolution. A Blur change re-blurs the held frames instead.
- **Maps, in key order 1–7:** Change, Speed, Acceleration, Trail, Significance, Appeared/vanished, Blink.
  - Acceleration and Significance need N≥3. Below that they are greyed out with a note.
  - Speed and Acceleration need a scalar channel. With RGB or HSV distance selected they show a note.
- **Channels:** Brightness (Rec. 709 luma), R, G, B, RGB distance, Hue, Saturation, Value, HSV distance.
- **Hue:**
  - Differences are circular (short way round, in [−0.5, 0.5] of a turn).
  - Change is weighted by saturation × value.
  - For fits, samples are unwrapped relative to the newest frame.
- **Fits use the true frame times,** in units of the median frame gap, centred.
- **Normalisation:**
  - Auto: 99.5th percentile of the map, from a 128×72 readback, smoothed with a time constant of 0.3 s.
  - Fixed gain: a slider.
  - Log: log(1 + k·x).
  - Significance is scaled in σ, with a range slider (default 0–6 σ).
- **Blur:** 0–4 px separable Gaussian (σ = radius / 2), applied before comparison.
- **Camera:**
  - **Prefer** switch:
    - *resolution*: `{width:{ideal:3840}, height:{ideal:2160}, frameRate:{ideal:60}}`
    - *frame rate*: `{frameRate:{ideal:120}, width:{ideal:1920}, height:{ideal:1080}}`
  - Device picker when there are more cameras than one.
  - Mirror toggle (display only).
  - Privacy note: "The video stays on your device. Nothing is recorded or sent."
- **Clip:** loops; playback rate 1×, ½×, ¼×; Step one frame while paused.
- **Layout:**
  - Large view plus a thumbnail strip of the seven maps. Click a thumbnail or press 1–7 to select.
  - Panel on the right, moving below the view under 760 px wide.
  - Status line: source · W×H · fps · missed · N · map · channel, plus a reason when the camera is faster than the screen.
  - Canvas backing store in device pixels.
- **Save PNG:** the large map at source resolution from a clean offscreen framebuffer, with no UI or loupe.
- **No game mechanics.** Verify in Chromium (Browser pane) and Firefox before committing (CLAUDE.md). Commit to `main` and push after each task, without asking.

## Review Focus

1. **The camera gives a resolution other than the one asked for, or changes mode mid-stream** (rotation, another app taking it). The page should re-read the track settings, reallocate the ring at the new size, clear it, and show the new size. Test: `ringNeedsRealloc` in Task 1; resize handling in Task 4.
2. **Permission refused, no camera, or not a secure context.** The page should say why, and the demo scene keeps running. Test: Task 4, step 4 browser check.
3. **A clip that is portrait, odd-sized (e.g. 1081×607) or tiny.** It should letterbox correctly, with the probe and loupe mapping the cursor to the right source pixel. Test: `viewToSource` in Task 1.
4. **Dark or grey pixels in the Hue channel.** They should stay dark, not flicker. Test: `hueChange` weight cases in Task 2.
5. **Pausing, then changing N, map, channel, blur or normalisation.** The view should update from the frozen ring (no new frames needed), except a Blur change, which re-blurs the frozen raw ring. Test: Task 3, step 6 and Task 5, step 4 browser checks.

---

### Task 1: Page skeleton, test harness and ring bookkeeping

**Files:**
- Create: `camera-motion-heatmap/index.html` (skeleton, the `shared-code` block with `MotionCore` and `MotionTests`)
- Create: `camera-motion-heatmap/test.mjs` (a copy of `mirror/test.mjs`, calling `MotionCore.MotionTests.run()`)

**Interfaces:**
- Produces, on `MotionCore`:
  - `new FrameRing(capacity=10)`:
    - `.push(time, presentedFrames)` → `{slot, missed}`, where `missed` is the number of frames skipped since the previous push. It is 0 on the first push and when `presentedFrames` is undefined.
    - `.clear()`
    - `.count` (frames held, ≤ N in use)
    - `.slotsOldestFirst(n)` → array of slot indices
    - `.timesOldestFirst(n)` → seconds
    - `.missedTotal`
  - `frameUnits(times)` → times rescaled to units of the median gap and centred on their mean.
  - `lsqWeights(t)` → `{slope: Float32Array(n), accel: Float32Array(n)}`:
    - Σ slope[i]·f[i] = least-squares slope per frame unit.
    - Σ accel[i]·f[i] = 2·c₂ of the least-squares parabola.
    - `accel` is all zeros when n < 3.
  - `ringNeedsRealloc(cur, w, h)` → bool.
  - `viewToSource(px, py, view, srcW, srcH, mirror)` → `{x, y}` integer source pixel, or `null` outside the letterboxed image.
    - `view = {x, y, w, h}` in css px.
  - `fitCanvasMetrics(cssW, cssH, dpr)` → `{bw, bh, cssW, cssH}` (backing in device px).

- [ ] **Step 1: Write the failing tests in `MotionTests`**
  - `ring_missed`: `push(0, 1)`, `push(1/30, 2)`, `push(3/30, 4)` → missed 0, 0, 1; `missedTotal === 1`.
  - `ring_wrap`: 12 pushes into a capacity-10 ring; `slotsOldestFirst(5)` is the last five slots in order.
  - `lsq_even`: `t = frameUnits([0, 1, 2, 3, 4])`, `f = 3 + 2t` gives slope 2 and accel 0, both within 1e-6.
  - `lsq_gap`: `t = frameUnits([0, 1, 2, 4, 5])` (a missed frame), `f = 1 + 0.5t²` gives accel 1.0 within 1e-6.
  - `lsq_n2`: n=2, slope equals f₁ − f₀ for unit spacing.
  - `view_letterbox`: source 1081×607 in a view 800×800 at (0, 0):
    - the centre maps to (540, 303)
    - a point in the letterbox bar returns `null`
    - with mirror, x maps to 1080 − x
  - `realloc`: same size → false; different size → true.
- [ ] **Step 2: Run** `node camera-motion-heatmap/test.mjs`. Expected: FAIL (MotionCore incomplete).
- [ ] **Step 3: Implement the interfaces above.**
  - `lsqWeights` builds XᵀX for the basis [1, t] or [1, t, t²], inverts it (2×2 or 3×3 closed form), and returns the needed row of (XᵀX)⁻¹Xᵀ.
  - The page body so far: header, an empty `<canvas id="gl">` view area, a panel `<aside>`, and a status `<div>`, styled like `mirror/`.
- [ ] **Step 4: Run** `node camera-motion-heatmap/test.mjs`. Expected: `all tests passed`, exit 0.
- [ ] **Step 5: Commit and push** (`camera-motion-heatmap: ring, timestamps, least-squares weights`).

### Task 2: CPU reference for channels and maps

**Files:**
- Modify: `camera-motion-heatmap/index.html` (`shared-code` block)

**Interfaces:**
- Consumes: `lsqWeights`, `frameUnits` (Task 1).
- Produces, on `MotionCore`:
  - `CHANNELS = ['luma','r','g','b','rgbdist','hue','sat','val','hsvdist']`
  - `MAPS = ['change','speed','accel','trail','signif','appear','blink']`
  - `rgbToHsv(r, g, b)` → `[h, s, v]`, each in 0..1.
  - `hueDelta(h1, h2)` → (h2 − h1) wrapped into [−0.5, 0.5].
  - `hueChange(a, b)`, where a and b are `[h, s, v]`: |hueDelta| · min(sₐ, s_b) · min(vₐ, v_b).
  - `pairDiff(rgbA, rgbB, ch)` → ≥0.
    - Distance channels are Euclidean in 0..1 units, divided by √3.
    - HSV distance uses hue as a circular 2D point (s·cos, s·sin) plus v.
  - `scalarSeries(rgbs, ch)` → array.
    - Hue is unwrapped relative to the newest frame.
    - Returns `null` for distance channels.
  - `mapValue(map, rgbs, times, p)` → number or `null` (not applicable).
    - `rgbs` is the per-frame `[r, g, b]` (0..1) of one pixel, oldest first.
    - `p = {fade, noiseFloor}`.
    - Definitions are the spec's table:
      - Change and Trail divide each pair by its gap in frame units.
      - Trail weights are `fade^(N−2−i)`, normalised by their sum.
      - Speed and Acceleration on Hue are multiplied by the mean s·v over the window.
      - Significance = (x_new − median(older)) / max(1.4826·MAD(older), noiseFloor). For distance channels it uses the distance from newest to the componentwise median, over the MAD of the older frames' distances to that median.
      - Appeared = x_new − median(older): signed for scalar channels, unsigned for distance channels.
      - Blink returns `null` (it is not a value map).
  - `percentile(values, p)`
  - `smoothGain(prev, target, dt, tau=0.3)`

- [ ] **Step 1: Write the failing tests**
  - `hsv_basic`: `rgbToHsv(1, 0, 0)` → [0, 1, 1]; `rgbToHsv(0, 0, 1)` → [2/3, 1, 1].
  - `hue_wrap`: `hueDelta(0.95, 0.05)` → +0.1 and `hueDelta(0.05, 0.95)` → −0.1 (within 1e-9).
  - `hue_grey_quiet`: `hueChange([0, 0, 0.5], [0.5, 0, 0.5])` → 0; `hueChange([0, 1, 0.02], [0.5, 1, 0.02])` < 0.011.
  - `change_n2`: rgbs [[0.2, 0.2, 0.2], [0.5, 0.5, 0.5]], luma → 0.3.
  - `speed_linear`: luma rising 0.1 per frame over N=5 → speed 0.1.
  - `accel_n2_null`: `mapValue('accel', two frames)` → `null`.
  - `signif_spike`: N=6, older lumas [0.5, 0.51, 0.49, 0.5, 0.5], newest 0.8, noiseFloor 0.002 → MAD is 0, so the floor applies → 150 (within 1e-6).
  - `trail_fade`: with fade 0.5, a change only in the newest pair outweighs a change only in the oldest pair.
  - `gap_change`: times [0, 1, 3] (in frames, gaps 1 and 2), luma 0.2 → 0.3 → 0.4 → Change = mean(0.1/1, 0.1/2) = 0.075.
  - `distance_speed_null`: `mapValue('speed', rgbs, t, p)` on `'rgbdist'` → `null`.
  - `pct`: `percentile([1..1000], 99.5)` → 995 (within ±1).
- [ ] **Step 2: Run** `node camera-motion-heatmap/test.mjs`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement the interfaces.** The median of up to 9 values uses a sort on a copy.
- [ ] **Step 4: Run** `node camera-motion-heatmap/test.mjs`. Expected: all pass.
- [ ] **Step 5: Commit and push** (`camera-motion-heatmap: channel and map reference`).

### Task 3: WebGL2 ring, demo scene, map shader and parity test

**Files:**
- Modify: `camera-motion-heatmap/index.html` (renderer script)

**Interfaces:**
- Consumes: `FrameRing`, `lsqWeights`, `frameUnits`, `mapValue`, `CHANNELS`, `MAPS`.
- Produces a `Renderer` object (`R`):
  - `R.alloc(w, h)` allocates:
    - the raw ring: `TEXTURE_2D_ARRAY`, RGBA8, 10 layers
    - the small ring: a 1/8-size copy, filled by `blitFramebuffer` from each new layer
    - a blurred ring, allocated only while Blur > 0
  - `R.pushFrame(source)`, where source is an `HTMLVideoElement` or `{demoFrame: k}`:
    - uploads with `texSubImage3D`, or renders the demo scene into the next layer
    - blurs the new layer into the blurred ring (when Blur > 0)
    - copies it down into the small ring
  - `R.reblurAll()` re-blurs every layer, used when Blur changes, including while paused.
  - `R.drawMap(target, {map, ch, n, slots, w, gain, thresh, logK, norm, cmap, overlay, overlayMode, blinkPhase, mirror})`:
    - `target` is `{fb, x, y, w, h, small:bool}`; `w` is the weights.
    - The uniforms are `slots[10]`, `slope[10]`, `accel[10]`, `trailW[10]`, `gapInv[9]`, `n`, `mapId`, `chId`, `noiseFloor`.
  - `R.drawRaw(fbFloat, opts)` writes the unnormalised map value to an `RGBA16F` target (`EXT_color_buffer_float`).
  - `window.__mh.selfTest()` → `{ok, maxErr, perMap}`:
    - renders 6 demo frames at 64×36
    - reads back the ring (`readPixels` per layer)
    - computes `mapValue` on the CPU per pixel, for every map × channel the map supports
    - compares with `drawRaw` read back; `ok` if maxErr < 2e-3
- Demo scene (`demoFrame(k)`, 1920×1080, 60 fps clock, t = k/60):
  - three dots moving right at 2, 8 and 30 px/frame
  - a dot whose x follows a sine (it speeds up and slows down)
  - a square that cycles hue at constant brightness and saturation
  - a square that blinks on and off every 20 frames
  - grey background with hash noise (σ ≈ 1.5/255) that changes per frame

- [ ] **Step 1: Add `__mh.selfTest()` first, with an empty `drawRaw`.** Run it in the Browser pane: start `static` (`preview_start {name: "static"}`), go to `/camera-motion-heatmap/`, then run `javascript_tool: __mh.selfTest()`. Expected: `ok: false`.
- [ ] **Step 2: Implement `alloc`, `pushFrame` (demo only), `reblurAll`, the map shader and `drawRaw`/`drawMap`.**
  - GLSL in `highp`.
  - The median uses a fixed-size insertion sort guarded by `i < n`.
  - The hue code mirrors `hueDelta` / `hueChange`.
  - Colour maps are built-in polynomial approximations of inferno and viridis, greyscale, and red/blue diverging centred on 0.
- [ ] **Step 3: Run `__mh.selfTest()`.** Expected: `ok: true`, every `perMap` entry with maxErr < 2e-3.
- [ ] **Step 4: Draw the large view in a rAF loop on the demo scene** (demo frames advance once per rAF). Screenshot: the dots leave the expected marks in Change, and Speed shows signed red/blue at the leading and trailing edges.
- [ ] **Step 5: Run** `node camera-motion-heatmap/test.mjs` again (still passes).
- [ ] **Step 6: Pause check.**
  - Through `__mh`, pause, then set N to 3, the map to Significance and the channel to Hue.
  - Read back the large map's centre pixel and check that it changes.
  - Then set Blur to 3 while paused and check that the map is still non-empty (re-blurred from the raw ring).
- [ ] **Step 7: Commit and push** (`camera-motion-heatmap: WebGL2 ring, demo scene, map shader with CPU parity`).

### Task 4: Sources — camera, clip and the frame loop

**Files:**
- Modify: `camera-motion-heatmap/index.html`

**Interfaces:**
- Consumes: `FrameRing`, `ringNeedsRealloc`, `R.alloc`, `R.pushFrame`.
- Produces:
  - `MotionCore.cameraConstraints(prefer, deviceId)` → a constraints object, as in Global Constraints. It is tested in `MotionTests` as `cam_constraints`, which checks the two exact objects plus `deviceId: {exact}` when given.
  - `MotionCore.statusText(s)` → string, tested as `status_text`:
    - `{source:'camera', w:3840, h:2160, fps:30, missed:0, n:5, map:'signif', ch:'luma'}` → `"Camera · 3840×2160 · 30.0 fps · 0 missed · N=5 · Significance · Brightness"`.
    - With `screenHz: 60, camFps: 120`, it appends `" · camera 120 fps > screen 60 Hz"`.
  - `Sources.useCamera()`, `Sources.useFile(file)`, `Sources.useDemo()`, `Sources.step()`, `Sources.setRate(r)`, `Sources.pause(bool)`.
  - One `onFrame(now, meta)` path through `video.requestVideoFrameCallback`:
    - pushes `meta.mediaTime` (clip) or `meta.captureTime ?? meta.expectedDisplayTime` (camera, seconds)
    - reads `meta.presentedFrames` and calls `R.pushFrame`
  - `video.seeking`, or a `mediaTime` lower than the last, calls `ring.clear()` and the status line shows "refilling".
  - `meta.width/height` or `track.getSettings()` changes trigger `ringNeedsRealloc` → `R.alloc` and `ring.clear()`.
  - Measured fps is the median gap over the last 30 frames. Screen Hz is measured from rAF over 1 s.

- [ ] **Step 1: Write the failing tests** `cam_constraints` and `status_text`.
- [ ] **Step 2: Run** `node camera-motion-heatmap/test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the two functions, then `Sources`:
  - Source buttons (Camera, Open clip…, Demo), drag-and-drop onto the view, the Prefer switch, the device `<select>` (filled after permission from `enumerateDevices`), Mirror, the rate `<select>`, and Pause / Step.
  - Error overlays as in `colorblind/` (not secure, denied, not found), each keeping the demo running.
  - Step while a clip is paused: `video.currentTime += 1/fps`, and the rVFC callback pushes the frame.
  - Step on the demo pushes `demoFrame(k+1)`.
  - Step on the camera is disabled.
- [ ] **Step 4: Run the tests** (pass). **Browser check in the Browser pane** (http, `static`):
  - The demo runs with 0 missed.
  - Open a clip: record 3 s of the demo canvas with `canvas.captureStream()` + `MediaRecorder` into a WebM Blob in the pane, and load it through `Sources.useFile`.
  - Rate ½× shows 0 missed.
  - Seek clears the ring.
  - Camera: the pane may not grant it. If it is refused, check that the denial overlay appears and the demo keeps running, and say in the hand-back that the live camera is untested.
- [ ] **Step 5: Commit and push** (`camera-motion-heatmap: camera, clip and demo sources, missed-frame status`).

### Task 5: Panel controls, normalisation and thumbnail strip

**Files:**
- Modify: `camera-motion-heatmap/index.html`

**Interfaces:**
- Consumes: `R.drawMap`, `R.drawRaw`, `percentile`, `smoothGain`, `MAPS`, `CHANNELS`.
- Produces:
  - Panel controls with the exact ranges:
    - N: 2–10
    - Channel `<select>` (labels: Brightness, Red, Green, Blue, RGB distance, Hue, Saturation, Value, HSV distance)
    - Normalisation: Auto / Fixed / Log
    - Gain: 1–200, log slider
    - Log k: 1–100
    - Threshold: 0–0.2, or 0–6 σ for Significance
    - Noise floor: 0.5–10 /255
    - Significance range: 1–20 σ, default 6
    - Blur: 0–4 px
    - Fade: 0.3–1.0, default 0.7
    - Colour map: Auto / Greyscale / Inferno / Viridis / Diverging
    - Overlay: Map only / Over grey / Over colour, with opacity 0–1, default 0.75
    - Blink rate: 1–8 Hz, default 2
  - Auto gain per map:
    - Each frame, round-robin one map: `drawRaw` at 128×72 → `readPixels` → `percentile(|v|, 99.5)`.
    - `gain[map] = smoothGain(...)`.
  - Thumbnail strip:
    - The canvas covers the view plus the strip.
    - The strip is drawn with `small: true` viewports sampling the small ring.
    - DOM labels sit over each thumbnail; the selected one is outlined.
    - Greyed-out thumbnails carry their note ("needs N ≥ 3", "needs one channel").
    - Clicking a thumbnail or pressing 1–7 selects that map.

- [ ] **Step 1: Implement the controls and the strip.**
- [ ] **Step 2: Browser check:**
  - For every map × the Brightness, Hue and RGB distance channels on the demo, read the large view and check it isn't uniformly black or saturated.
  - Save a contact sheet of the seven maps (the toDataURL grid recipe) and look at it.
- [ ] **Step 3: Layout check:**
  - `resize_window` to 1600×1000, 1024×768 and mobile.
  - No overlapping labels, no horizontal overflow (`scrollWidth` vs `documentElement.clientWidth`), and the strip readable.
- [ ] **Step 4: Pause check:** while paused, change Normalisation and Threshold and check that the large map updates.
- [ ] **Step 5: Commit and push** (`camera-motion-heatmap: controls, auto gain, thumbnail strip`).

### Task 6: Probe, loupe, Save PNG and status line

**Files:**
- Modify: `camera-motion-heatmap/index.html`

**Interfaces:**
- Consumes: `viewToSource`, `statusText`, `FrameRing.timesOldestFirst`, `R.drawMap`.
- Produces:
  - **Probe:**
    - On pointer move or tap, `viewToSource` picks the source pixel.
    - At most once per frame, read that pixel from each ring layer in use (`framebufferTextureLayer` + 1×1 `readPixels`).
    - Draw a sparkline (2D canvas, about 220×70 css px) of the selected channel against the true times, with a visible break at gaps over 1.5 frame units.
    - Print the map's value there (computed by `mapValue` on the CPU, which is the reference).
    - Hidden when the cursor leaves the image.
  - **Loupe:**
    - A 2D canvas, about 200×200 css px, near the cursor, kept inside the view.
    - Draws the large map's neighbourhood nearest-neighbour by copying from the GL canvas; with `preserveDrawingBuffer: false`, copy right after drawing in the same frame.
    - Zoom 2–16×, set with the wheel while the loupe is shown; toggled with `L`.
  - **Save PNG:**
    - Render `drawMap` at the source W×H into an offscreen RGBA8 framebuffer.
    - `readPixels`, flip rows, put the result on a 2D canvas, then `toBlob('image/png')`.
    - The file is `motion-<map>-<channel>-N<n>.png`.
  - **Status line** from `statusText`, updated twice a second.

- [ ] **Step 1: Add a `MotionTests` case** `png_flip`: a pure `flipRows(u8, w, h)` turns a 2×2 RGBA pattern upside down. Run it and expect a FAIL, then implement it and expect a PASS.
- [ ] **Step 2: Implement** the probe, loupe, PNG export and status line.
- [ ] **Step 3: Browser check:**
  - Hover the 8 px/frame dot's path: the sparkline shows a step.
  - Use `__mh.savePngDataURL()` (debug hook, same code path) on the demo. Decode it, check it is 1920×1080, and check by reading a pixel that the demo's centre square sits at the centre (no panel offset).
  - Look at the image.
- [ ] **Step 4: Commit and push** (`camera-motion-heatmap: probe, loupe, PNG export, status line`).

### Task 7: Firefox, gallery and README

**Files:**
- Modify: `camera-motion-heatmap/index.html` (`<meta name="description">`)
- Create: `camera-motion-heatmap/screenshot1.jpg`
- Modify: `gallery-tags.yaml` (`camera-motion-heatmap: camera, tool`)
- Modify: `README.md` (an entry next to the other camera pages)
- Regenerated by `python3 build_gallery.py`: the gallery index, the canonical/preview tags in the page, and `sitemap.xml`

- [ ] **Step 1: Firefox behaviour check.** Use the headless Firefox harness from memory: a `no-store` Python server and a harness page that iframes the page and POSTs a JSON report. The page must report:
  - `__mh.selfTest().ok === true`
  - 120 demo frames pushed with 0 missed
  - every map rendering non-empty
  - `savePngDataURL()` 1920×1080

  Then take a Firefox layout screenshot at 1600×1000 and check for overlaps and margins.
- [ ] **Step 2: Make `screenshot1.jpg`** (1600×1000, demo scene, Speed map, Inferno over grey) with the Browser pane upload recipe, and look at it.
- [ ] **Step 3: Write the description and README entry.** Then:
  - Run `python3 build_gallery.py` and expect no warning for this folder.
  - Run `node camera-motion-heatmap/test.mjs` and expect a pass.
- [ ] **Step 4: Commit and push** (`camera-motion-heatmap: gallery, README, screenshot`).
