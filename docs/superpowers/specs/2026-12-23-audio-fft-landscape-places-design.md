# FFT landscape: places, finder and long view

A page for hunting a faint noise in a house. The measurement comes first; the
landscape makes it readable from across the room.

## Rules

- The engine (FFT, detector, replay filter, WAV) is one piece of pure code.
  Drawing reads from it and never writes to it.
- No microphone and no sound until a button is pressed. The opening sound is
  computed in the page and labelled on the picture.
- Every tool is within one click or one short scroll: sources and replay above
  the landscape, readings and settings beside it, flat views below it.

## Drawing

- Heights, filter weights and levels go into one ring texture, a row per time
  step. Passes: smoothing (kept tones left out), drawn height, light from kept
  tones, sun shadow and occlusion, half-size reflection, scene, bloom, tone map.
- Six places share those passes: mountains, city (one box per cell), sea, glass
  and paper (one sheet per few rows), lava. "Plain" is a separate small renderer
  and also the fallback when floating-point targets are missing.
- Sun and moon are drawn in screen space so that they stay round. A far shore is
  the horizon, so there is always a sky.
- Labels are plain 2D text over the picture and step aside for each other.
- Resolution follows the frame time. Drawing stops when the landscape is out of
  view. Saved images are always full size.

## Tools

- Finder: large level, trend over three seconds, a zero to compare with, note,
  mains multiple, wavelength, usual causes.
- Long view: 512 columns of frequency, loudest averaged level per second, merged
  in pairs when full, so memory stays fixed.
- File scan: the recording is read in slices through the same analyser.
- Seven invented demo rooms, also used by the tests.

## Known limits

- Causes named by the finder are hints. Levels are relative to full scale.
- A tone detector judges the window on screen. The log cannot be recomputed for
  another watch band afterwards; the long view shows the band's past level.
