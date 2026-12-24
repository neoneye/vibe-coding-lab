# Wi-Fi: the house in the evening

The page shows how Wi-Fi shares one radio channel. The simulation of the 802.11 rules (steps of 1 µs) is the
subject; the picture is a cut-open house in winter, drawn with raw WebGL2.

## Four views of the same simulation

- **Conversation**: each transmission is a ring of light that widens from the sender, coloured by frame type and
  dimmed by the walls it passes. The brightness of a ring comes from the log of the simulation, so a gap in the
  timeline is a gap between rings. Ring speed and spacing are drawing choices, not physics.
- **Signal**: strength on the floor as paint, mist or height, from distance and wall loss, with a line at -82 dBm.
- **Real waves**: the 2D wave equation on 1600 x 960 cells of 1.6 cm, 4th order in space. Wall absorption is set
  from ITU-R P.2040. The wave can be stretched so that it is visible, and the page states by how much.
- **Best place**: 48 x 28 router positions scored for floor coverage, worst corner or total speed.

`V` or "Plain plan" shows the flat plan. It is also the fallback without WebGL2 or float buffers.

## Structure

- `<script id="shared-code">`: `WF` (rooms, radio, simulation, best place, link format, help-line diagnosis) and
  `WFTests`, run by `node wifi/test.mjs`. With all extras off, the simulation gives the same event totals as the
  basic rules in the tests ("golden" totals per room).
- `HM` builds meshes, `HOUSE` turns a plan into shell and furniture, `VIEW3D` renders, the last script is the page.
- Lighting: a height map of the house gives shadows per lamp and a coarse grid of bounced light. Both are worked
  out again only when a lamp, wall or the time of day changes.

## Extras and what they change

Repeater by radio or cable, a neighbour on an own channel, microwave oven, the cat (3 dB), furniture that blocks,
channel width, router power, clutter exponent, packets per turn, first random wait.

## Limits

- Signal strength has no reflections; only "Real waves" does, and it does not feed back into the simulation.
- The adjacent-channel loss, the oven's reach and the cat are guesses, and the page says so.
- Room for 13 nodes, 16 radio layers, 90 walls.
