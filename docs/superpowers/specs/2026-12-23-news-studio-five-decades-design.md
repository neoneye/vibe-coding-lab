# News Studio: five decades of studios

A robot television bulletin. The page keeps five era packs of graphics (198x to 202x) and
puts a lit 3D studio behind them.

## Two looks
- **Studio** (default): sets, lamps, floor reflections, depth of field and a picture fault per era.
- **Plain**: the same bulletin with flat light. `V` toggles; it is also the fallback without
  WebGL 2 or half-float drawing. Plain has no floor, sports desk, map or gallery shots.

## Picture chain
1. `shoot()` draws one camera: shadows, planar mirror (floor or desk), 4x MSAA half-float
   picture, ambient occlusion, bokeh, bloom, tone curve on the brightest channel.
2. `studioSource()` makes the picture of the shot on air: backgrounds, keyed weather
   presenter, double box, cards. 2D graphics are layers that are painted only when their key changes.
3. `airCompose()` runs the transition and adds captions, ticker, logo and subtitles.
4. `airOut()` applies the fault and the tube glass.

Small monitors take turns, one every fourth frame. Shadows are redrawn every second frame. The
ticker text is one long strip that slides, because repainting it cost Firefox about 4 ms a frame.
The picture shrinks to 0.5 (0.6 on a phone) when frames take too long.

## Rules (shared code, tested in Node)
`NL` holds sliders, choices, presets, the running order, mishaps, subtitles, blinking, glances,
address handling and the layout of picture and monitors. `HM` decodes robot links. `NS` holds the
eras, stories, transitions and the entrance.

## Faults
Camera tube lag, weak aerial signal, tape dropouts, interlace, chroma key fringe, early HD
sharpening, LED wall moire, digital blocks and a slow stream. The mechanism follows the equipment;
the strength is set by eye.

## Decisions
- Breaking news is always something very small, reported with full equipment.
- Mishaps happen now and then by themselves, or from a button. The count of minutes since the last
  incident in the gallery is always 0.
- Everyone is a robot. The station, names, stories and weather map are invented.
- The robot builder is a copy inside the page; the page needs no other folder.
- Review addresses: `?shot`, `era`, `story`, `t`, `bare`, `walk`, `from` + `tp`, `mishap` + `mt`,
  `q` (keeps the full resolution), `nogl2` (shows the fallback).
