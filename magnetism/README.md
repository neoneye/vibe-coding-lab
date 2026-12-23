# How magnetism works

A standalone explainer with four places to experiment. Open `index.html` in a
browser. The lit look of all benches and both views of the ferrofluid load
three.js from cdn.jsdelivr.net; without it (or without WebGL 2) the page shows
the plain drawings of the first two labs, and the readings of the others still
work. `V` or the Look buttons switch between Lit and Plain.

## The labs

1. **Fields and poles.** Place bar and horseshoe magnets (neodymium,
   samarium-cobalt, alnico, ferrite), electromagnets with or without an iron
   core, straight wires, soft iron, nickel or gadolinium, and compasses. Drag to
   move, drag the handle (or wheel, or R) to turn, Delete to remove. Field
   lines, iron filings, a needle grid, a strength map and the force on each
   magnet can be shown. A temperature slider from -200 to 900 °C weakens every
   material along its own curve, removes strength for good past its working
   limit, and switches it off at its Curie point. Up to 20,000 filings are
   pulled, held by friction, and stand up on the poles; Tap the table shakes
   them loose. "Let go" lets the magnets slide and snap together.
2. **Inside the metal.** A two-dimensional Ising lattice: ferromagnet,
   antiferromagnet or paramagnet, with temperature, coupling, applied field,
   field sweep (hysteresis loops) and non-magnetic dilution. The order is
   plotted against Onsager's exact curve. Hold the mouse on it for a magnet's
   tip (Shift turns it over); Quench freezes a scrambled lattice.
3. **Ferrofluid.** A dish of ferrofluid over a cylinder magnet, or between
   coils giving an even field. Magnet, fluid, dish, gravity and temperature are
   adjustable; the readout gives the field, the fluid's magnetisation, the
   magnetisation needed for spikes and their spacing. Up to five magnets, a
   turning ring, and a pulse (breath, heartbeat, four to the floor) with an
   optional soft beat, silent until switched on.
4. **Four things that look like tricks.** A magnet falling slowly through a
   copper pipe beside a steel slug; a magnet held over (or under) a cooled
   superconductor, and graphite over a chequerboard of magnets; text written in
   the grains of a hard disk, which heat and time can erase; and an office chair
   in front of an MRI scanner.

149 parameters in all, counting those of each kind of object. Each bench has a
Save picture button; the first three have Surprise me. Copy link puts all changed
settings in the address, and the page remembers them (except the table's
temperature, the sound and "let go").

## How it works

- Magnets are modelled by the magnetic charge on their pole faces (4 x 4 point
  poles per face); wires by the field of a long straight current. Soft pieces
  are magnetised along their length by the field of everything else, up to
  saturation.
- Strength against temperature follows Kuz'min's empirical form with one shape
  parameter per material, chosen to match the quoted loss per degree.
- The lattice is updated by the Metropolis rule.
- Ferrofluid: Langevin magnetisation; the Cowley-Rosensweig threshold and
  critical wavelength; a hydrostatic balance (magnetic pressure against weight,
  volume conserved) for where the fluid gathers; and a Swift-Hohenberg equation
  with a quadratic term, solved spectrally, for the spike pattern. The spikes
  are a pattern model driven by the computed instability, not a solution of the
  free-surface equations. The page says so in its last panel.
- Pulsing or moving magnets use a tabulated field of the cylinder magnet, within
  3 % of the full sum.
- Pipe: the currents driven in thin rings of the wall by the moving field, summed
  to a drag proportional to speed. Compared in the tests with Y. Levin, F. da
  Silveira & F. Rizzato, "Electromagnetic braking: a simple quantitative model"
  (American Journal of Physics 74, 2006, https://arxiv.org/abs/physics/0603270):
  measured 7.4, 6.4 and 7.2 cm/s for one, two and three magnets, here 6.0, 5.9
  and 7.0. A cut pipe keeps a quarter of the drag: a guess.
- Superconductor: a mirror image plus a frozen image, after A. A. Kordyuk,
  Journal of Applied Physics 83, 610 (1998); the magnet is one dipole and the
  strength of the images falls to zero at 92 K. Drawn five times slowed.
- Graphite: weak repulsion in the field gradient over the chequerboard; typical
  susceptibility and density.
- Disk: grains flip at a thermal rate set by their volume, so small ones forget.
- Scanner: a solenoid with one shielding coil; field and pull on the axis only.
  Its sizes and the chair's steel are choices of this page.

URL parameters: `?look=plain`, `?demo=pipe|lev|disk|mri`, and any parameter by its
key with the prefix `f_` (table), `i_` (lattice), `fl_` (fluid) or `d_` (fourth
bench), as Copy link writes them. For screenshots also `?scene=Four%20materials`, `?temp=330`,
`?showFilings`, `?showNeedles`, `?showHeat`, `?kind=antiferro`, `?itemp=1`,
`?isweeps=300`, `?pre=600` (run the ferrofluid that many steps before the first
frame), `?fl_<key>=value` for any ferrofluid parameter, `?still` (show the first
3D frame as an image).

## Tests

    node test.mjs

The physics and the parameter tables are in the `shared-code` script block. The
tests cover the material curves, the dipole far field, wire field, forces,
induced magnetisation, the Ising model against known results, the Langevin law,
the ferrofluid threshold and volume balance, the FFT and the pattern equation,
the three-dimensional field and its lines, the filings, the sliding magnets, the
pipe against the published measurements, levitation, the disk and the scanner.
`window.__mag` gives a browser script access to the settings and the benches.
