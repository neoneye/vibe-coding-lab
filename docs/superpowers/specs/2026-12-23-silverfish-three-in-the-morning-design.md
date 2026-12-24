# Silverfish: three in the morning

The animals are seen through a macro lens at night, in the places they live in. `V`
switches to a plain, evenly lit view of the same simulation; `L` switches the lamp on.

## Parts

- **Simulation** (`shared-code`, `SilverfishCore`): body chain, tripod gait, hiding, jumping
  and crowds in millimetres. Things lying about (`clutter`), crowding and the eating of paper
  (`makeGraze`, `graze`, `eatenArea`) live here too, so `node silverfish/test.mjs` covers them.
- **Picture** (`macro-night`, `MacroNight`): one three.js scene. Instanced plates, legs and
  tubes, posed from a float texture in the vertex shader; two levels of detail by distance.
- **Page**: controls, moments, link, saved settings, cameras.

## Light and materials

- Scales are drawn one by one from their size in mm: tilt, ribs, edge, worn patches, and the
  colours of a thin film at 640, 535 and 450 nm. The layered skin below them, which gives
  most of the real shine, is stood in for by rough metal.
- Lamps per place, chosen in `MOODS`: night light and window, moon, torch, candle, embers,
  sunset, cabinet lamp. One shadow map, a small environment map per mood.
- The wet floor is a real second drawing of the scene from below, at half size.
- Haze is lit along the line of sight at quarter size, with shadows in it.
- Lens: circle of confusion from distance, 48-tap blur, bloom, grain, slight fish-eye.

## Decisions

- Eight places; the cellar and the museum drawer are extra. Nine moments with a caption.
- The camera's eye is a body (`moveEye`): it keeps 0.1 body lengths from every solid drawn and
  slides along or climbs over what is in the way. `followCam` picks a side from which head,
  middle and tail show; an animal lost under a cover is left for one in the open, and if all
  are in hiding the camera looks in under the edge. Free orbiting only gets the first part.
- Reference cubes and spheres belong to the plain view, and can be switched on at night.
- Eating is sped up very much. Grazed holes only grow.
- Resolution falls to half, in steps, when frames are slow; a saved picture is drawn in full.
- Without WebGL 2 float targets the plain view is used, the controls that need the lens are
  hidden, and a line says why.

## Guessed

Leg proportions, running speeds, scale sizes per species, gathering, lamp colours and all
furniture. Head outline, fringe and colours were drawn by eye after photographs.
