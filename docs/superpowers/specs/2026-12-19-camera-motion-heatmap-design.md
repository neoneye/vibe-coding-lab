# Camera motion heatmap — design

Date: 2026-12-19
Folder: `camera-motion-heatmap/` (name is my call)

## Intent

A standalone page that shows what moved or changed across the last N
adjacent frames of a live camera or a loaded video clip. It is an
inspection tool. The owner wants to look closely at change in ordinary,
well-lit scenes that move in real time, the way an astronomer compares
frames to spot what is new, but **not** for dark scenes or the night sky.

The owner's key requirements:

- N runs from 2 to 10. N=2 compares two adjacent frames and normalises the
  difference. N≥3 analyses all N adjacent frames together ("momentum")
  and shows several heatmaps of what changes.
- **No simple diff between two frames far apart.** Every frame in the
  window is used.
- The best camera resolution and the highest frame rate the camera gives,
  so the processing runs in shaders.
- Colour changes can be measured in HSV as well as RGB.
- Many parameters for inspecting things.

## Goals

- Live camera and video file (picker and drag-and-drop) as sources, with
  the same analysis for both.
- A ring of the last N frames kept on the GPU (WebGL2 `TEXTURE_2D_ARRAY`
  or N textures), with every heatmap computed by a fragment shader at
  source resolution.
- Analyse every frame and say so: a status line with the resolution and
  frame rate actually delivered, and a count of frames the page missed.
- Inspection tools: pause, single-frame step, a pixel probe, a zoom
  loupe and PNG export.

## Non-goals

- Direction of motion (optical flow / hue = direction). That may come
  later as a second step.
- Frame-exact decoding of clips with WebCodecs. Missed frames are counted
  and avoided by slowing playback instead (approach A, below).
- Temporal binning, long exposures or the night sky.
- Recording or exporting video.
- Scores, game mechanics or play modes.

## Anti-goals (failure even if it works)

- Silently skipping frames. If a frame is missed, the counter shows it.
- Maps dominated by sensor noise, so the whole image flickers and
  real change is lost. The noise threshold, blur and Significance map
  exist to prevent this.
- A UI that stutters at 4K. The analysis stays on the GPU. Readback is
  limited to the probe and to a small, downsampled image for
  normalisation.

## Approaches

- **A. WebGL2 fragment shaders plus `requestVideoFrameCallback`
  (chosen by the owner).** The camera and a clip go through the same
  path. Each new frame is uploaded into the ring. Missed clip frames are
  detected from gaps in `presentedFrames` and counted. Playback can be
  slowed to ½× or ¼×, or stepped one frame at a time. No libraries;
  works in Firefox, Chromium and Safari.
- B. Like A, plus WebCodecs and an MP4 demuxer to decode every frame of
  a clip exactly. More code, an extra library, MP4/WebM only. Kept as a
  possible later addition.
- C. WebGPU compute. Not needed for this workload, and its support in
  Firefox (the owner's default browser) is less settled.

## Sources

**Camera**
- `getUserMedia` asks for the most the camera can do. A **Prefer** switch
  chooses between *resolution* (ideal 3840×2160, then frame rate) and
  *frame rate* (ideal 120/60 fps, then resolution).
- A device picker appears when more than one camera exists.
- `track.getSettings()` feeds the status line.
- A display-only mirror toggle. It does not change the analysis.
- A note that the video stays on the device and nothing is sent.

**Video file**
- Picked or dropped onto the page. Loops.
- Playback rate: 1×, ½×, ¼×.
- Missed frames are counted from `presentedFrames` gaps in the
  `requestVideoFrameCallback` metadata.
- While paused, **Step** moves one frame forward. The frame duration is
  estimated from `mediaTime` deltas.
- Seeking or jumping backwards clears the ring, because the frames are
  no longer adjacent. The window refills over the next N frames, and the
  page says so.

**Missed frames inside the window** (my call)
- Each ring slot keeps its frame's timestamp (`mediaTime`, or
  `captureTime` / `expectedDisplayTime` for the camera).
- Speed and Acceleration are fitted against the true times rather than
  evenly spaced indices. The least-squares coefficients are computed on
  the CPU each frame and passed in as uniforms. Change and Trail divide
  each pair's difference by its gap, in frame durations.
- The probe graph draws a gap where a frame is missing, and the status
  line counts it.
- The ring is cleared only on a seek or a jump backwards. A camera that
  drops frames now and then doesn't keep refilling the window.

**Camera faster than the screen** (my call)
- `requestVideoFrameCallback` delivers at most one frame per screen
  refresh. A 120 fps camera on a 60 Hz screen therefore misses every
  other frame.
- The status line then says why ("camera 120 fps > screen 60 Hz").
- On a ProMotion (120 Hz) Mac with a 30/60 fps webcam this doesn't
  happen.
- No second capture path (`MediaStreamTrackProcessor`), so camera and
  clip keep one path that works the same in Firefox.

**Demo scene** (my call)
- A synthetic scene drawn by a shader: moving dots at several speeds, a
  patch that changes hue only, one that speeds up and slows down, and
  added sensor noise.
- It is used when there is no camera or permission is refused, for the
  gallery screenshot, and for headless verification. It runs at a fixed,
  steppable frame clock.

## The analysis

Every frame becomes one sample per pixel, taken from the chosen
**channel**:

- Brightness (Rec. 709 luma), R, G or B.
- RGB distance (Euclidean, for the difference-based maps).
- Hue, saturation or value (HSV).
- HSV distance.

Hue is circular. Its differences take the short way round the colour
wheel. A hue change is weighted by saturation × value (my call), because
hue is meaningless on grey or dark pixels and would otherwise light up
with noise there. For slope and curvature fits, the hue samples are
unwrapped relative to the newest frame. Distance channels feed only the
maps built from frame-to-frame differences. The fitted maps (Speed,
Acceleration) need a scalar channel and say so when a distance channel
is selected.

An optional **Blur** (radius 0–4 px, separable Gaussian) is applied to
each frame before comparison.

**Maps**, over the N frames f₀ (oldest) … f_{N−1} (newest):

| Map | Definition | N |
|---|---|---|
| Change | mean of \|f_{i+1} − f_i\| over neighbours; at N=2 exactly \|f₁ − f₀\| | ≥2 |
| Speed | least-squares slope of f over i (per frame), centred t; signed | ≥2 |
| Acceleration | quadratic coefficient of a least-squares parabola; signed | ≥3 |
| Trail | Σ wⁱ \|f_{i+1} − f_i\|, newer pairs weighted more; **Fade** sets the decay | ≥2 |
| Significance | (f_newest − median(older)) / max(1.4826·MAD(older), noise floor) | ≥3 |
| Appeared / vanished | f_newest − median(older), diverging red/blue | ≥2 |
| Blink | alternates newest and oldest frame at a set rate | ≥2 |

At N=2, Speed is the signed difference, and the Significance map is
greyed out with a note.

**Normalisation** ("the differences get normalised"):
- **Auto:** divide by a high percentile (default 99.5 %) of the map. The
  percentile is computed from a small, downsampled readback and smoothed
  over time so the gain doesn't pump.
- **Fixed gain:** a slider.
- **Log:** log(1 + k·x).
- Significance uses σ units directly. Its scale is a σ range.

**Threshold:** values below it show as zero. It is in channel units, or
in σ for Significance.

**Colour maps:** greyscale, inferno-like and viridis-like for unsigned
maps; red/blue diverging for signed maps (Speed, Acceleration,
Appeared/vanished). Each map chooses a sensible default.

**Overlay:** heatmap alone, or laid over the greyscale or colour video
with an opacity slider.

## Inspection

- **Pause / Step.** For the camera, Pause freezes the ring and the
  display.
- **Pixel probe.** Hovering or tapping shows that pixel's N samples as a
  small graph in the chosen channel, plus the map's value there. It reads
  back only that pixel's column from the ring.
- **Loupe.** A nearest-neighbour zoom (2×–16×) of the area around the
  cursor, so single pixels can be seen at 4K.
- **Save PNG.** Renders the current view (map and overlay as set) at
  source resolution into a clean offscreen framebuffer, with no UI and no
  loupe, and the subject centred and uncropped (CLAUDE.md).
- **Status line:** source, actual resolution, measured fps, frames
  missed, N, map, channel.

## Layout

The owner chose **one large map plus a strip of live thumbnails**:

- The large view shows the selected map at source resolution. The
  probe, the loupe and Save PNG all use the large view.
- A strip below it shows every other map, live and small. Clicking a
  thumbnail makes it the large map.
- Thumbnails are rendered into a small framebuffer (about 1/8 of the
  source, sampled from a downsampled copy of the ring, my call), so
  they add little GPU load at 4K.
- Thumbnails that don't apply at the current N (Acceleration and
  Significance at N=2) are greyed out with a note.
- Number keys 1–7 also switch maps.

```
┌──────────────────────────────────────┬───────────────┐
│                                      │ Source  N     │
│        large map + overlay           │ Channel  σ    │
│                    ┌────┐            │ Norm  Blur    │
│                    │loupe│ probe ▁▃▇ │ Overlay  Cmap │
│                    └────┘            │ ⏸ ⏭  Save PNG │
├──────┬──────┬──────┬──────┬──────┬──────┬──────┬─────┤
│Change│Speed │Accel │Trail │ Sig  │ +/−  │Blink │     │
├──────┴──────┴──────┴──────┴──────┴──────┴──────┴─────┤
│ 3840×2160 · 30.0 fps · 0 missed · N=5 · Significance  │
└──────────────────────────────────────────────────────┘
```

- On narrow screens the panel moves below the view.
- The canvas backing store is sized in device pixels (retina).

## Constraints

- A single self-contained `index.html`. No libraries are needed.
- A `<meta name="description">` of at most about 160 characters.
- A `screenshot1.*` taken from the demo scene.
- Added to `gallery-tags.yaml` (`camera`, plus a tool-like tag if one
  exists), to the README, and through `python3 build_gallery.py`.
- Verified in the Browser pane (Chromium) and in Firefox: layout,
  overlapping labels, margins, and a centred PNG export.
- The camera needs https or localhost. The page explains this when
  `getUserMedia` is missing.
- Memory: 10 frames at 3840×2160 in RGBA8 is about 330 MB of GPU memory.
  The ring keeps each sample's colour as RGBA8, so changing the channel
  needs no refill.

## Left to the builder

- Exact UI controls and defaults (default N=5, map Change, channel
  Brightness).
- The demo scene's details.
- The percentile readback size and the gain smoothing.
- Debug hooks for headless shots: `window.__mh` with `step()` and
  setters, following the repo's synchronous-step pattern for screenshots.
