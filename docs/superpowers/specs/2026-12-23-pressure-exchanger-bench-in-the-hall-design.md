# Pressure exchanger: a bench in the hall

The page shows the rotor that lets waste brine push fresh seawater up to membrane pressure.
Goal: a first-time visitor sees the two waters push each other, and sees why it is worth it.

## Picture

- A cut-open vessel on a wet stone bench in a desalination hall at sunset. Brine and seawater are two glowing colours.
- The rotor is one cylinder with a shader that traces a ray into the duct it hits: walls, core, ends and six steps through
  the water. The salt comes from a small float texture, one row per duct.
- Order of drawing: hall (half size, blurred), mirror image for the bench, machine, glare, tone curve. The hall is redrawn
  every sixth picture and the mirror image every third while the camera stands still.
- Six views: whole machine, ducts, brine end, turning with the rotor, the gap (1 unit = 10 µm), the plant.
- `V` or the button gives the plain picture. It is also the fallback without WebGL 2 or half-float targets (`?look=fail` tests it).

## Model

- `W.run` gives the steady figures from one duct. `Rig.Sim` follows every duct on its own, so that the rotor can be
  held back, stopped or fed unequal flows. Tests check that both agree when it runs untouched, and that salt balances.
- `W.run` takes `turn` (multiple of the natural speed) and `scratch` (µm). Without them its results are unchanged.
- `Bill.per` gives kWh per 1,000 litres without recovery, with a Pelton wheel, with this rotor, and the least possible.
- Pumps and spin-up run in the viewer's time, the water in slow-motion time.

## Sourced and guessed

- Sourced: start and stop order, stuck rotor, filtering, flow balance (PX S-series manual); mixing, leak, efficiency (PX Q400 white paper).
- Assumed: pump 88 %, motor 96 %, Pelton wheel 86 %; how long pumps and rotor take; pressure during start-up; a scratch 5 mm wide.
- Drawn by hand around the calculated average: ragged front, threads, specks. The hall is made up.

## Settings

Look settings travel as `z-…`, running settings as `r-…`, a design as `design=`, plus `mood=`, `view=`, `look=`.
They are kept in `pressure-exchanger-hall` in local storage. A link wins over what is stored.
