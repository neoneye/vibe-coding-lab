# The Antikythera Mechanism

The machine in bronze: 67 wheels with real teeth, their pins and slots, the
engraved dials and a crank to turn it all. Drag the crank or pick a date, and
watch it work:

- **The front Cosmos:** zodiac, Egyptian calendar, and rings for the Sun, the
  Moon and the five planets. A ring of light round it holds the real sky.
- **The back calendar and eclipse dials:** the Metonic and Saros spirals, with
  the Games, Callippic and Exeligmos dials.
- **The gearing:** drawn apart along its axis, or closed up in a wooden case.
  Click any wheel to follow its train from the crank to its dial.

Ten stops lead round the machine: the 223-tooth wheel, the Moon's pin and slot,
Venus and her pin disk, Mars running backwards, the eclipse wheel, what was
really found. It can stand in a workshop at night, on a terrace by the sea, on
the sea bed, in a museum or in X-rays, polished or two thousand years old.

A table compares every pointer with the real sky for the same date. It shows
how well the Greek model worked, and how it drifts once it has been set. Two
sliders make the wheels worse, as hand-cut wheels are: off centre, and with play
between the teeth.

Below the machine are both faces as flat drawings, the notes and the sources.

Keys: space runs and stops, the arrows step a day (with Shift a month), `E` goes
to the next eclipse, `H` hides the controls, `V` shows the drawn dials and a
plain 3D view of the gearing.

Open `index.html` in a browser. Three.js loads from jsDelivr; the rest of the
page is self-contained.

## Where the numbers come from

- **Surviving gearing:** Freeth et al., Nature 2006 and 2008, as compiled by
  S. Shambaugh. This covers the crank, the Main Drive Wheel b1 (223), the
  Moon train with its pin-and-slot lunar anomaly (axes 1.1 mm apart, pin
  9.6 mm out, ±6.5°), and the Metonic, Games, Callippic, Saros and Exeligmos
  trains. Pitch radii are the CT measurements in Table S8 of Freeth et al.
  2021.
- **Front Cosmos:** Freeth et al., *A Model of the Cosmos in the ancient Greek
  Antikythera Mechanism*, Scientific Reports 2021. This gives the period
  relations (Venus 289/462 and Saturn 427/442 from the inscriptions), the
  gear trains of Fig. 3, the pin geometry of Table S9, the ring display, and
  the Dragon Hand for the nodes, which the authors call hypothetical.
- **Errors of the wheels:** Edmunds's estimates and the simulation by Szigety and
  Arenas, arXiv 2504.00327 (2025).
- **The star calendar on the front plate:** M. Anastasiou, PoS(Antikythera &
  SKA)029.
- **The sky:** JPL / Standish approximate elements (3000 BC–AD 3000),
  Meeus's lunar theory, and ΔT from Espenak & Meeus.

## What is this page's own

These choices are the page's, and each is labelled on the page:

- the year of 365.25 days per turn of b1;
- the arbor positions, placed so that meshing wheels stand exactly their two radii
  apart and nothing collides, and the order of the wheels from front to back;
- the crank handle, the wooden case, the rods between the plates, and every room;
- the true Sun's eccentricity, taken from Hipparchus;
- the Moon phase, computed directly instead of through its two unmodelled
  gears;
- where the intercalary months fall on the Metonic spiral;
- the Saros eclipse glyphs, marked by a simple node-distance rule.

## Tests

```bash
node test.mjs
```

The engine lives in the `<script id="shared-code">` block of `index.html`, and
`test.mjs` runs its 31 tests under Node. They check that:

- every tooth count reproduces its published cycle: the sidereal month, the
  Metonic, Games and Callippic cycles, the Saros and Exeligmos, the apsides
  and the nodes;
- every planetary train reproduces its period relation;
- the lunar anomaly reaches ±6.5°;
- Venus and Mercury reach their maximum elongations;
- Mars goes retrograde;
- the calendar conversions are right;
- the ephemeris agrees with J2000 positions;
- the mechanism matches the sky exactly at calibration, and stays within the
  expected error for a century on either side of it;
- meshing wheels stand at the right distance, with teeth in gaps, and no two
  wheels run through each other;
- wheels off centre put the Moon out by about as much as Edmunds estimated.
