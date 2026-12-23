# Magnetism: lit benches

Four benches on one page, each a small lit scene, with the plain drawings one key (`V`) away.

## Goals

- The first look should make a visitor want to touch it: magnets on a table, light for field
  lines, filings that stand up on the poles.
- The numbers beside each scene come from the same calculation as the picture.
- What is sourced, simplified and guessed is written on the page.

## Benches

1. Field table: bar magnets, horseshoes, windings, wires, iron, brass compasses. Field lines are
   traced in three dimensions and drawn as ribbons facing the eye, warm at the north pole and cold at
   the south. Filings have friction, stick to surfaces and hop when the table is tapped.
   Magnets can be let go. Heat glows, liquid nitrogen leaves frost.
2. Lattice: one tile, arrow or pillar per atom. Regions pointing up are lifted. Atoms glow after a
   flip, so the Curie point lights the whole slab. A magnet's tip writes domains.
3. Ferrofluid: the surface is a height field on the graphics card; every pixel follows mirrored
   rays to other spikes, the dish or the room. Several magnets, a ring, a pulse, five sets of lamps.
4. Demonstrations: pipe, levitation, hard disk, scanner and chair.

## Decisions

- Subjects never turn by themselves. Dragging the empty table, or the scene, turns the view.
- Tone curve works on the brightest channel, so that reds and blues do not wash out.
- Field-line ribbons blend by maximum: bundles of lines stay coloured instead of burning white.
- Scenes at rest are not redrawn. While something moves the resolution is at most 1.5 times CSS
  pixels and follows the frame time; the picture at rest is drawn at full resolution.
- The ferrofluid's pattern steps have a time budget per frame on the lit bench.
- The plain drawing opens without filings and the lit table with 12,000, until the visitor chooses.
- The chair is held until the visitor lets go. The poster counts days since the last chair.
- Sound is a soft low beat, off by default and never remembered.
- Without WebGL 2 or three.js: plain look, the look buttons and the fourth stage hidden.

## Known limits

- The magnets on the table keep their middles in one plane, and filings do not pull on each other.
- Spike shape is a drawing choice; threshold and spacing are computed.
- The graphite, superconductor and disk figures are typical values, not data of one sample.
