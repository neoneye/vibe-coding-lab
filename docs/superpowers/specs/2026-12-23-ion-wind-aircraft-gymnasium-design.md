# Ion-Wind Aircraft: the gymnasium

A lit hall above the diagrams, in which the glider of 2018 crosses 60 m in silence.

## Goal

The diagrams explain why ion wind lifts anything. The hall shows what it would be like to
stand there: a thin violet glow along four wires, pushed air, sparks when the voltage is too
high, and a cat for scale. Both run on the same model, so a slider in one place moves the
other. The page without the hall is a switch away (`V`).

## Decisions

- **One model.** Voltage, gap and mass are shared. The hall adds a flight: a point mass with
  a lift-to-drag ratio of 10, a gentle autopilot and a ceiling of 4 m. It is tested in
  `test.mjs` together with the thruster.
- **A crossing has an end.** At 60 m the glider flies into a net, the power is cut, and the
  net lets it down onto mats at about 1 m/s. Then the picture fades to the next launch. The
  readout keeps the flight as a result ("60 m, 12.5 s") and shows the sinking as it happens.
  The camera stays on the near side of the net.
- **The drone gets the size the model asks for**: rows one gap apart, side squared = wire
  times gap. At the glider's working point that is 2.8 m for 2.5 kg.
- **Humidity is a guess**, and the page says so. Literature disagrees about current and
  thrust, so those stay; only the sparkover voltage falls, by up to a quarter. The plain
  page has no humidity slider and always uses dry air.
- **Exaggerated on purpose:** the brightness of the corona, the size of the ions, and the
  pace of ions (about 1/3000) and of the air close to the wire.
- **No logos.** The aircraft, the hall, the signs and the cat are drawings of a type.
- **The cat is a cat**: skull, muzzle, body and tail are distance functions turned into a
  mesh, ears and eyelids are separate shells, short fur is combed back and down. It follows
  the aircraft with its head, and between flights it looks at the visitor.
- The turntable is off until switched on. The camera follows the aircraft.

## How it is drawn

Raw WebGL2, no library. An HDR scene with 4x multisampling; a shadow map of the hall that is
drawn only when the sun moves, and a small one that follows the aircraft; a half-size mirror
image for the varnished floor; a quarter-size pass for light in the dusty air; bloom; depth
of field in the last pass. Corona brushes are marched through boxes round the wires at half
size. Ions and air are functions of a seed and the clock, so nothing is stored per particle.

- A streamer is thinner than a march step close up, so tufts are made wider than real ones
  and the march is limited to the part of the wire in focus.
- The resolution follows the frame time, from 100 % down to 50 %.
- Nothing is drawn while paused, scrolled out of view or in a background tab.
- Without WebGL 2 or half-float targets the page shows the diagrams and one line about it.

## Addresses

`?look=plain`, `?scene=dark` (first, dark, wire, spark, damp, twin, none, drone, big, moon,
cat), and every setting by its name in the query or after `#`. `?nogl` shows the fallback.
