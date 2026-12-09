# Simple Car as a YouTube Playable

Notes from 2026-12-09 on what it would take to publish this game as a YouTube Playable. Nothing has been
changed in the game yet. The requirements below were read from YouTube's developer docs on that date; they
may have changed since, so re-read the source pages (listed at the end) before starting.

## Access comes first

Playables is not open for self-service upload. The docs call it early access / private preview, "by
invitation only".

1. Fill in the interest form linked from <https://developers.google.com/youtube/gaming/playables>.
2. If YouTube onboards the channel, a developer portal becomes available (needs channel manager permission).
3. Upload a ZIP with an entry point, test it through the portal's preview link, submit for review.
4. Publishing also needs an IARC age rating, a contact email, and thumbnails in several aspect ratios.

The code changes are small compared with this unknown, so send the form before porting anything.

## What YouTube requires

"MUST" and "SHOULD" are the docs' own words.

### Rendering and performance

- Standards-based web APIs. WebGL, Canvas and three.js are named as supported, so shaders are fine.
- WebGL2, WebGPU and wasm are not mentioned either way.
- Peak JavaScript heap MUST stay under 512 MB.
- No reproducible crashes. No FPS target is stated.
- SHOULD be loaded and interactive in under 5 seconds.

### Screen

- MUST be playable in every aspect ratio and adapt when the viewport changes. The docs' examples run from
  9:32 through 9:16, 1:1 and 16:9 to 32:9.
- SHOULD fill the viewport; otherwise MUST be centred with letterbox or pillarbox bars.
- MUST NOT lock orientation.
- MUST keep the game state when the window is resized.
- No minimum or maximum pixel size is stated.

### Input

- MUST support touch for all interactions.
- MUST support mouse for all interactions.
- SHOULD support keyboard for directional input.
- MUST NOT call `preventDefault()` on Esc. SHOULD let Esc close dialogs.
- Gamepad is not mentioned.

### Bundle and network

- Everything ships in one ZIP and is referenced by relative paths.
- The content security policy blocks CDN scripts and any external fetch. Google Fonts is the only third-party
  origin allowed. `blob:` and `data:` are allowed for scripts, workers, images and media.
- Loaded before `gameReady`: MUST be under 30 MiB, SHOULD be under 15 MiB.
- One file: MUST be under 30 MiB, SHOULD be under 512 KiB.
- Whole bundle: under 250 MiB, at most 8000 files.
- File names: letters, digits, `_`, `-`, `.` only.

### SDK

Load `<script src="https://www.youtube.com/game_api/v1"></script>` before any game code. It exposes `ytgame`.
When the page is served anywhere other than YouTube the SDK does nothing, and `ytgame.IN_PLAYABLES_ENV` is
false, so one build can serve both GitHub Pages and YouTube.

- `firstFrameReady()` MUST be called when the first frame (or a loading screen) is drawn.
- `gameReady()` MUST be called when the game accepts input, and not before. YouTube's spinner stays until then.
- `onPause` / `onResume`: MUST stop all execution (loop, music, rendering) on pause and resume only on
  resume. MUST NOT use the Page Visibility API for this.
- `isAudioEnabled()` / `onAudioEnabledChange()`: MUST follow YouTube's mute state. Sound MUST NOT play
  unexpectedly. SHOULD NOT have an overall in-game mute button; separate music and effects switches are allowed.
- `loadData()` / `saveData(string)`: MUST be the only way progress is saved. Max 3 MiB. `loadData()` must be
  awaited before the first `saveData()`. Old save versions must load without errors.
- `sendScore({value})` is optional.
- `getLanguage()` returns the user's language tag.

### Interface and content rules

- No clickable links to external sites.
- No in-game exit or quit button, no share prompts, no extra user agreement.
- No branding or logos in title, description or thumbnails.
- No off-platform ads or purchases. YouTube's own ads are available through the SDK and are optional.

## Where the game stands

Line numbers refer to `index.html` as of 2026-12-09.

| Area | Status | Detail |
|---|---|---|
| Rendering | OK | three.js on WebGL. |
| Bundle size | OK | About 7 MB in total, of which `music.mp3` is 6.8 MB. Over the 512 KiB "should" per file, under every "must". |
| Resize | Probably OK | A resize handler exists (line 1057). Tall portrait ratios such as 9:21 are untested. |
| Libraries | Needs work | three.js and planck are imported from jsdelivr (lines 1028–1029). They must be vendored into the ZIP. |
| Mouse | Needs work | The canvas ignores mouse presses (line 1566), so the booster needs Space or a finger. |
| Touch | Needs work | A finger on the canvas boosts, but the arrow-key controls (line 1557) have no touch or mouse equivalent. |
| Saves | Needs work | `localStorage` (lines 1368, 1371) must become `loadData`/`saveData` inside YouTube. |
| Pause | Needs work | The `visibilitychange` handler (line 1574) must be replaced by `onPause`/`onResume` inside YouTube. |
| Audio | Needs work | The M key mutes everything (line 1554). Sound must follow YouTube's audio state instead. |
| Fullscreen | Minor | The F key and its Esc handling (lines 1552–1553) are probably pointless inside YouTube's frame. |
| Page links | Check | The canonical link and preview tags in the head are not clickable, so likely fine. Check for visible links in the page. |
| Music rights | Check | The soundtrack was made with Suno. Confirm its licence covers distribution on YouTube, with ads. |

## Porting plan

1. **Input.** Decide the on-screen controls: mouse press on the canvas as booster, and buttons or screen
   zones for whatever the arrow keys do. This is the only step that changes how the game feels, and it would
   improve the GitHub Pages version on phones too.
2. **Platform layer.** One small object that wraps `ytgame` when `IN_PLAYABLES_ENV` is true and falls back to
   today's behaviour otherwise: save/load, pause/resume, audio enabled, ready calls.
3. **Vendoring.** A build script that copies `index.html`, inlines or copies three.js and planck with relative
   paths, adds the SDK script tag, and zips the result together with `music.mp3`. The repository page keeps its
   CDN imports.
4. **Layout pass** at 9:21, 9:16, 1:1, 16:9 and 21:9.
5. **Test** with YouTube's test suite, serving the build locally with the production CSP header applied
   through Chrome DevTools overrides.
6. **Portal.** Upload, preview on desktop web, mobile web, Android app and iOS app, then submit.

Steps 2 to 4 are roughly a day of work. Step 1 depends on how the controls should feel.

## Not yet read

The accessibility, localisation, privacy and trust-and-safety requirement pages, and the FAQ (which holds the
exceptions to the 250 MiB limit).

## Sources

- Overview and interest form: <https://developers.google.com/youtube/gaming/playables>
- Certification requirements index: <https://developers.google.com/youtube/gaming/playables/certification/requirements>
- Integration requirements: <https://developers.google.com/youtube/gaming/playables/certification/requirements_integration>
- Stability and performance: <https://developers.google.com/youtube/gaming/playables/certification/requirements_stability>
- Design: <https://developers.google.com/youtube/gaming/playables/certification/requirements_design>
- Monetization: <https://developers.google.com/youtube/gaming/playables/certification/requirements_monetization>
- SDK reference: <https://developers.google.com/youtube/gaming/playables/reference/sdk>
- Getting started: <https://developers.google.com/youtube/gaming/playables/reference/getting_started>
- Test suite guide (contains the CSP): <https://developers.google.com/youtube/gaming/playables/reference/test_suite_guide>
- Test suite: <https://developers.google.com/youtube/gaming/playables/test_suite>
- Developer portal: <https://developers.google.com/youtube/gaming/playables/developer_portal>
