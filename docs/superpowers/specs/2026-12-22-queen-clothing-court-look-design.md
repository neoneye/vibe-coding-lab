# Queen Clothing: the palace look

A second look for the simulator: the queen stands in a panelled room, attended by a Mistress of the Robes who
has been dead for some time. Eras, sliders, year morph, X-ray, gallery and share links are the same as on the
plain stage. V switches, and the choice is remembered.

## Decisions

- **One gown model, two looks.** Both read the same parameters and the same silhouette functions, so a share link
  gives the same gown in either.
- **Only what changed is rebuilt.** Each part of the queen records which parameters it reads, and is rebuilt when
  one of those changes. While a slider moves, heavy cloth is built coarser, and at full detail once it stops.
- **The X-ray is made on demand,** since the skeleton, corset and hoops are costly and mostly unseen.
- **She stands still.** The turntable is still in the motion list, but has to be chosen.
- **The household can be sent away** (H, or the button), leaving the gown and the room.
- **Fallback:** if the palace can't be made, the page shows the plain stage.

## Measured, sourced and invented

- **Measured on the model:** width, waist and ruff in the table of what the gown is like to live in.
- **Rough estimates:** cloth area and weight, from the surface and a typical weight per material. The number of
  dressers is a guess.
- **Sourced:** the "True story" for each era. Where a story is disputed, the page says so.
  - Acts of Apparel: tudorhistory.org/glossaries/s/sumptuary_law.html, rmg.co.uk/stories/topics/tudor-fashion
  - Venetian ceruse: en.wikipedia.org/wiki/Venetian_ceruse
  - Ship hairstyles: en.wikipedia.org/wiki/French_frigate_Belle_Poule_(1766)
  - Crinoline fires: mollybrown.org/death-by-crinoline, allthatsinteresting.com/crinoline
  - Trailing skirts and germs: PMC8723496, PMC5187191
  - Weighted hems: interviews with Stewart Parvin in Marie Claire and Woman & Home
- **Invented:** everything the Mistress says, the mouse, the pug and the ambassador.

## The jokes

Deadpan and not gory. The Mistress has a remark for what stands out about a gown. The queen's own frame on the
wall holds a note, "Back in five minutes". The wheel farthingale serves lunch out of reach, a mouse lives in the
pouf, a very tall pouf launches a ship, the pug sleeps on any long train, and the X-ray finds a missing ambassador
under a wide skirt.

## A fault worth remembering

Contact shading at half resolution drew faint lines across pale cloth. Its samples fell exactly between two
pixels of the depth map, so the surface direction flipped from row to row. Moving each sample to a pixel centre
cured it.
