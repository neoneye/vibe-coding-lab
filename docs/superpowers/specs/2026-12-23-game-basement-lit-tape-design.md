# Basement: a lit tape

**Goal.** The bunker as a place with real lamps, wet floors and people in it, seen
through a camcorder, at 60 frames a second in Firefox. The rules, map, story and
keys stay as they are.

## Decisions

- **Two pictures, one game.** *Lit* is the default; *Plain* is the 320 × 200
  raycaster. `V` switches at any moment. All rules live in `shared-code` and know
  nothing about the picture.
- **One pass instead of ten.** A full-window 2D canvas is slow to repaint in
  Firefox. Plain's layers are composited by one shader; the 2D version is only
  the fallback without WebGL 2.
- **Light.** Deferred, at most twenty lamps, one 512² shadow map each, three
  redrawn per frame. Bounced light is diffused over the floor plan (80 × 92
  texels) with doors as valves. That is not a measurement, and the page says so.
- **People** are distance fields → surface nets → sixteen bones. Small bright
  parts (medals, buttons, sash) are meshed on a finer grid of their own.
- **Own hands** are drawn at 0.36 scale near the lens so that walls never cut
  them, but lit as if they were at their true distance.
- **Title.** Five of the building's own cameras, a few seconds each, swaying a
  few degrees. Text sits low and left, the subject on the right.
- **Gore** stays as it was: a few dark drops and a fall. It can be turned off.
- **Sound.** Effects as before, plus quiet steps, boots from the side they are
  on, and a wordless mumble under captions. The music file and its plain audio
  element are untouched.
- **Standard difficulty** multiplies everything by exactly 1.

## Faults fixed on the way

- A guard's muzzle flash was cleared in the frame it was set.
- The objective could go backwards when things were found in another order.
- Keys stayed pressed after the window lost focus.
- Clock and vitality were printed over each other in the plain picture.
- No touch controls; no sound on an iPhone with the silent switch on.

## Lessons

- Adding up weighted `mat4`s in the vertex shader tore meshes apart on this
  machine's Metal driver, though the same sums were right on the CPU. Transform
  the vertex by each bone and add the vectors.
- Automatic resolution should follow the median frame, not the mean.
