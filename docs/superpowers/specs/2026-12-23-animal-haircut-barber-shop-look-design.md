# Animal Haircut: the barber shop

A second way to draw `animal-haircut/`: a barber shop at night called "Just a Little Off the Top", where the animal stands
on a grooming table and the other customers have been waiting for some time. The plain look stays. `V`, two buttons at the
top of the panel and `?look=plain` switch.

## Decisions

- **Look, not mode.** Tools, cuts, fleece weight, undo, snapshots and split view are the same code in both looks. No scores.
- **The haircut survives the switch.** The two looks have their own bodies. `HC.nearest` finds the closest vertex of the
  other body and `HC.carryOver` gives each strand the same share of its full length; undo steps and snapshots go along.
- **Separate and optional.** The look lives in `<script id="shop-look">`. If it cannot be made, the page warns in the console
  and draws the plain look.
- **Black humour can be switched off.** Without it the shop has empty chairs, honest prices and no captions.
- **Dark, but nobody is hurt.** The jokes are about vanity, waiting and jumpers. Cutting never draws blood.
- **Nothing turns by itself.** Eyes, ears and jaws move; the camera does not.

## Who is there

- **The animal** looks at the pointer, chews, blinks, shivers when shorn and says what it thinks. Each species has its own
  lines, spoken at the first cut, at 22, 48, 72 and 93 % of the fleece, near the head, and on undo, regrow and so on.
- **Number 47**, a skeleton with a magazine from 1987. **Number 48**, a wolf in somebody else's fleece, who lowers the
  newspaper when a sheep is shorn. Both answer when clicked.
- **The offcut**, a hairball with eyes that grows with the weight of what was cut, until the floor is swept.
- **The room:** jumpers named after customers, Gerald's three portraits, a jar of ear tips, a sign that counts the days since
  the last ear, and a mirror that can show the animal as it was.

## How it is drawn

- **Bodies.** Signed distance shapes with thighs, hocks and jaws, using the same region names as the plain bodies, so every
  cut and brush works unchanged. Nose, chin, ears, eyelids and hooves are pieces of their own.
- **Fleece.** Shells, as in the plain look, moved by the same formula, because picking repeats that formula on the CPU. Strands
  gather in locks. Light on a strand follows its direction; the lamp's shadow map is read inside the fur; short stubble shows
  the skin. The outermost shell is drawn first, so that hidden ones are skipped.
- **Mirror.** A second camera behind the glass, with a quarter of the shells.
- **Shadow.** The fleece throws the shadow of one closed hull at about three quarters of its length.
- **Clippings.** They pile up on a height grid and roll off steep heaps.
- **Speed.** When frames are slow, resolution goes first (to 60 %), then shells, then resolution again (to 45 %).

## Traps

- Ambient occlusion that darkens red more than green made white wool green.
- Strands thinner than a pixel turn into dots along the outline. Thicker strands, and tips that fade where the shell is seen
  edge-on, read as hair.

## Measured and guessed

Fleece weight is length × area × 6 kg/m³, a density chosen so that a full llama shear gives about 3 kg. Body shapes, lengths
and colours are modelled by eye. The shop is decoration.
