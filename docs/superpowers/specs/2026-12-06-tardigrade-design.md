# Tardigrade: design notes

- **Date:** 2026-12-06.
- **Directory:** `tardigrade/`. It holds a single `index.html`, plus `test.mjs` and `screenshot1.jpg`.
- **Sister pages:** `silverfish/`, `centipede/`, `spider/`, `snake/`. They share the layout (species cards, panel of parameters) and a kinematic core in `<script id="shared-code">` tested by `node test.mjs`.

## What the owner asked for

- "now do a tardigrade simulator." This came right after the silverfish page, so it is the same kind of page: 3D, many parameters, grounded in reality.
- Asked a design question, the owner said "Just dive in". Everything below is my call.

## As built (my calls)

- **Seen as a biologist sees them.** The default is a microscope looking down. There are four looks:
  - **Bright field:** translucent body, dark outlines.
  - **DIC:** a relief pass that embosses the luminance difference along a 1.6-texel shear.
  - **SEM:** opaque grey, edge brightening, granular cuticle and noise; no inside organs.
  - **Natural colour:** a side view.
- **Cameras.** From above (microscope), from the side, three-quarter face, and free orbit.
- **Depth of field.**
  - On the microscope view: a focus slider in per cent of body height.
  - On the side and face views: weak.
  - In SEM: none, because an SEM has a large depth of field.
- **Non-uniform fog** (owner request, 2026-12-07: "add non-uniform fog").
  - Three.js fog chunks are replaced with a 6-step ray march through a layer of murky water 1.6 body lengths deep over the ground.
  - Its density is 3D noise: patches about 0.6 L across, flattened into layers, thinning with height, drifting slowly in animation time.
  - Under the microscope the ray crosses the whole layer, so patches of haze pass over the animal. In the side, face and free views the first half of the distance to the animal is clear, so the subject stays sharp and the far water fades into murk.
  - View sliders: **Fog in the water** (default 0.5) and **Fog patchiness** (0 is an even haze). URL parameters: `fog`, `patch`.
  - SEM has only the old even, faint falloff, because it works in a vacuum.
- **Scale bar.** The bar and the field-of-view width are given in µm.
- **Species.** Seven real ones:
  - *Hypsibius exemplaris*: the lab water bear, on agar with algae.
  - *Ramazzottius varieornatus*: brown, a fast tun-former, Dsup.
  - *Milnesium tardigradum* (and *M. inceptum*): a predator with papillae and the *Milnesium* claw.
  - *Paramacrobiotus richtersi*: white, lamellae, ornamented free eggs.
  - *Echiniscus testudo*: red plates, cirrus A, four separate claws.
  - *Batillipes* sp.: marine, sand, six toes, no tun.
  - *Acutuncus antarcticus*: the 30.5-year frozen record.
  - Each species has a card of facts and a `tol` block of survival numbers with sources.
- **Body.**
  - A follow-the-leader spine of 25 points with a bend limit per joint (6°). Turns are no tighter than about 0.7 body lengths, so nothing curls into a C.
  - A radius profile with segment bulges and transverse folds.
  - Four leg pairs. The fourth pair points backward.
  - Claws by type: double, *Milnesium*, separate, or digits with sucker discs.
  - Head parts:
    - a mouth ring, lamellae, papillae or a cone
    - stylets that protrude while feeding
    - a buccal tube, and a pharyngeal bulb with placoids
    - eyespots and cirri
  - Inside: a gut that greens and swells with food, a gonad with oocytes, and storage cells that drift.
  - There are about 45 parameters in the panel.
- **Solid bodies** (owner report, 2026-12-07: "the animals can go through each other.. they are not supposed to go through"). Each body is a row of discs, one per spine frame, as wide as the body there.
  - Steering looks 0.3 L ahead and turns away from the nearest disc of another animal within 0.7 L.
  - The head may not move into another body. It slides along the contact, or stops if sliding would also overlap.
  - Each step, animals that still overlap are moved apart as a whole (spine, frames and planted feet), half each, for up to 3 passes. Tuns and dead animals are pushed too.
  - Legs are not part of the collision, so a foot can still step on a neighbour.
- **Walking.** The gait follows Nirody et al. 2021, *PNAS*:
  - It is tetrapod-like, with a back-to-front swing wave on each side.
  - Swing time is constant, so stance shortens as speed rises.
  - Speed is about 0.4–0.75 body lengths/s.
  - On glass the claws fail to catch: grip is 0.12, and planted feet slide back.
  - On a soft gel the animal walks at 0.55× speed.
- **Places.** Each has its own texture and food:
  - moss leaf (cells 70 × 18 µm with chloroplasts)
  - agar with algae
  - marine sand with grains
  - glass slide
  - soft gel
- **Modes.**
  - **Walk:** stop and go with wandering.
  - **Feed:** approach an algal cell, push the stylets in, the cell empties and the gut fills.
  - **Moult and lay eggs:**
    - stylets expelled, then the simplex stage, then ecdysis
    - the exuvia stays behind with the legs and claws
    - eggs are laid in the exuvia or free, ornamented, depending on the species
    - stylets re-form afterwards
- **Drying (tun).**
  - The water film dries over a chosen time: 0.2, 1, 12 (the default) or 48 h.
  - A tun forms only if drying is slower than the species' `tunMin`.
  - Survival is 0.95 · smooth(tun completeness) · exp(−years / life).
  - Revival takes about 8 + 25·log10(1 + days)^1.6 minutes, so the longer the dry, the slower the wake-up. This follows the 2022 *M. inceptum* note.
  - A lab clock runs time-lapse while things are slow. Buttons skip 1 day, 1 year or 10 years.
- **Survival lab.** It applies the published experiment to the animals as they are now, active or tun. Each result line cites its source. Where nobody has measured something, the page says so instead of inventing a number.
  - **Heat:** Neves et al. 2020.
  - **Gamma rays:** Horikawa 2006 and Jönsson 2016, with LD50 per species; at 1000 Gy or more the animals survive but are sterile.
  - **Pressure:** Seki & Toyoshima 1998 and Ono 2008.
  - **Open space:** FOTON-M3, Jönsson 2008.
  - **Freezing:** Tsujimoto 2016. These numbers are rough and labelled as such.
  - **Impact:** Traspas & Burchell 2021, about 900 m/s and 1.14 GPa.
- **Not built.** Predation by *Milnesium* on other animals (text only), cryptobiosis types other than anhydrobiosis and freezing (text only), and males or mating.

## Testing

- `node tardigrade/test.mjs` runs 16 core tests:
  - presets and sizes
  - speed range and duty factor
  - the swing wave and planted claws
  - glass slip and gel speed
  - slow versus fast drying per species, and revival
  - the survival numbers, lethal doses and doomed tuns
  - moult and eggs, and feeding
  - ground clearance, and no NaN
  - crowds of 12 (four species, walk and feed) never overlap by more than a quarter of a body half-width and nobody gets stuck; drying tuns don't overlap
- `?selftest[&report=URL]` presses every control and every look. It runs every species in walk, feed and moult, dries a crowd of six into tuns, skips years, irradiates, revives, runs every exposure kind and reruns the core tests. It passes in headless Chrome and Firefox.
- **URL parameters for shots:** `species`, `scene`, `n`, `cam`, `look`, `zoom`, `focus`, `dof=0`, `seed`, `t`, `mode`, `dry=1`.
- **Helpers:**
  - `__tg.shot(w, h)` renders at a fixed size.
  - `__tg.pump(n, dt)` steps frames while the pane is hidden.
