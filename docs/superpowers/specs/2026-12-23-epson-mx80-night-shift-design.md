# Epson MX-80: the printer on a desk in 1983

## Goal

A printer you can nearly smell: aged plastic under a lamp, a head that flies with its cable,
nine pins at work in close-up, and paper that folds itself behind the desk. The printed page
stays correct dot for dot.

## Parts

- **Engine** (`shared-code`, tested by `test.mjs`): bytes to ESC/P state to jobs and strikes.
  The same block holds the documents, the dither for pictures and the path of the paper.
- **Ink**: `stamps()` turns strikes into marks in inches. The page, the loupe, the PNG export
  and the 3D paper all draw this one list, so they cannot disagree.
- **Paper in 3D**: `paperPath` and `drape` give a point in space for each inch of paper:
  tractor, platen, rack, drop, pile with a fold at every perforation. Sheets are bent meshes.
  Ink goes to one 216-dpi texture per page, plus a sharp window where the camera looks.
- **Look**: three.js, loaded on demand. Own post steps: ambient occlusion, depth of field,
  glow and tone curve. Five rooms share one desk; the museum has its own set.
- **Plain drawing**: the flat page with the SVG printer. `V` switches. It takes over when
  WebGL 2 or three.js is missing, and the settings of the desk are then hidden.

## Decisions

- Something is on the paper at once: a resignation letter, still being printed, silently.
- Sound starts with the first print the visitor asks for.
- The camera never moves by itself. In Head and Pins it follows the carriage.
- In Pins, the head and ribbon fade away so the wires, pins and dots are visible.
- Faults act on the mechanism (feed, pin, pass, tilt), not on the finished picture.
- Humidity, wear, stains and aging change how marks and paper look, never where a dot lands.
- Fanfold curl is limited so the paper keeps its length; a test checks it.

## Cost

- Nothing moving: smoke and dust, 20 pictures a second. With both at zero: the cursor, two a second.
- Shadows are drawn again only when the carriage or paper moves.
- Resolution falls when pictures come too slowly and returns only at rest.

## Sourced

Size, speed, pitch and head life: MX-80 technical manual. Date and price: Wikipedia.
The case, gears, inner head and ribbon life are drawn from general knowledge. The page says so.
