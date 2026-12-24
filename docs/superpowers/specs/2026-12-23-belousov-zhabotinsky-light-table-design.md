# Belousov–Zhabotinsky: dishes on a light table, and deep layers

The reaction in a dish as one sees it in a laboratory: a glowing dish in a dark room, on a
light table covered by a black card.

## Three simulations, one model

- **Flat dish**: two-variable Oregonator on up to 1024² cells.
- **Several dishes**: the same grid divided into 2×2 to 4×4 discs. Each tile has its own
  (ε, f, q, φ) from a small table; discs never touch, so each runs as it would alone (tested).
- **Deep vessel**: the same equations with a third direction. Slices lie side by side in one
  texture (about 1 million cells, one draw per step). Starts are phase fields around a
  filament: straight, twisted, corkscrew, ring, linked rings, trefoil.

Each shader has a CPU twin in `shared-code`; `__bz.selftest()` compares them.

## Picture

One full-screen ray tracer. Glass by marching a rounded ring, liquid by nine samples along
the refracted ray (absorption adds up, so waves have depth), room and lamps as a function of
direction, objects by distance fields inside boxes. The deep vessel is a volume march with
stored gradients. Then lens blur, glow, tone curve and edge smoothing. Resolution follows the
frame time, between 0.5 and 1.

The coloured picture has its own absorbances and a steeper step from red to blue than the
plain picture. The ruler is true to the scale of the dish; other objects are not.

## Decisions

- The opening shows the fixed-catalyst dish, some minutes old. Links with settings start at
  time zero.
- Every control of the plain picture works on the light table and sits in the same panel.
- Blue light switches the catalyst to ruthenium, the only one here that glows.
- Bubbles do not touch the chemistry unless asked to start waves.
- Running out of fuel is bromate that decays, which raises ε.

## Limits

- No fluid flow. "Drag" shifts the pattern along the stroke.
- Deep vessels take only the wire and the wipe; walls, projected light, pacemakers and the
  electric field are for flat dishes.
- Absorbances, brightness, bubble rules and presets are chosen by eye.
