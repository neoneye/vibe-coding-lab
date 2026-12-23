# Solvay conference 1927: the print on a desk

## Goal
A page about one photograph that is worth an evening. The 29 people are real, so the picture stays as it is in the file. Everything else, the light, the things around it and what can be asked of it, is around the picture.

## Rules
- Nobody is animated, relit, aged or redrawn. Filters lay a dark sheet with soft holes over the print. The loupe magnifies without distortion.
- Facts are looked up, with the sources on the page. Exact quotations are short. Guesses (sides in the argument, the split of the last two days, the date of the picture) are called guesses.
- The desk objects are made up, and the page says so.

## Drawing
- World unit: the width of the photograph. Camera: centre and CSS pixels per unit.
- The desk (wood or marble, leather, mount, lamp, loupe, dice, pen, watch, coffee, croissant, papers, film tin) is a distance field seen from above. It is ray-marched into a texture: a coarse one for the whole desk, and a sharp one of the view when the camera has rested for 170 ms, in strips and with 3 or 4 shifted passes for smooth edges.
- Each frame then only puts together desk, photograph, dark sheet, rings, threads and loupe. Nothing is drawn while nothing changes.
- The dice are repainted through a small scissor rectangle.
- Names are HTML buttons placed with a greedy search that keeps them off lit faces and off each other.

## Experiment
Two slits behind a first screen that can move. The screen has a bell-shaped uncertainty of place, sigma. The two paths kick it differently by h/lambda * a/D1; the overlap of the two kicked states is the contrast of the fringes, and gives the best chance to name the slit. Asking the screen for its place instead sorts the hits into two sets of fringes. The movement is drawn far too large, and the real speed is given as a number.

## Fallbacks
- No WebGL2 or a lost context: the plain page, with circles, tooltip, three modes, Wikipedia links and the list of names. `V` shows it at any time.
- Photograph missing: a numbered seating plan on the mount.
