# Al-Jazari's Musical Boat: design

## Intent

The owner asked what computer-related devices existed before 1900 and picked "Al-Jazari's musical automata". This is a standalone simulation of the boat with automatic musicians from *The Book of Knowledge of Ingenious Mechanical Devices* (1206), Category II, Chapter 4. It shows what the book describes, not the popular "programmable robot band".

## Source

Donald R. Hill's 1974 translation, read in full for this chapter (archive.org full text, pp. 107-109, commentary p. 256). Units: span = 25 cm.

- Boat of very thin wood, 7 x 3 spans, decked. King under a dome at one end, chamberlain on his right, weapon-bearer on his left, slave with jug and goblet in front. Boon-companions left and right. Musicians on a platform at the other end, a sailor with the rudder behind them, an oarsman on each gunwale.
- The platform is a copper reservoir. It drips into a tipping bucket of 1/15 its capacity. About every half hour the bucket empties into its trough, then over a scoop-wheel at the right-hand end of a cross-wise axle, into the wheel's trough, through a narrow pipe into the whistle's vessel (same capacity as the bucket). The air driven out blows the whistle. A siphon empties the vessel into the hull. Water goes back to the reservoir the next day.
- Order from the left: flautist, tambourine, harpist, tambourine.
- Pegs press down a rod's bent end; the hand rises and falls. Tambourines: two pegs close together and one opposite, "two beats and one". Harpist: three pegs right, one left, fingers "over the strings but not touching them". The whistle is "shrill"; a copper flute is suggested for a better sound.
- It performs about fifteen times. Launched, it tilted and needed much weight in the bottom.
- Hill: the interval must lengthen as the reservoir falls, and no method is given for moving the sailors.

## Decisions

- Default pegs follow the book. Users can move them; the page says the book never mentions doing so and that "programmable" is a modern reading (Noel Sharkey).
- The harp is silent by default, with an option to let it sound. Option for the copper flute.
- Waiting is shortened by default; real time is available.
- Drain time is set so that 15 intervals average half an hour; the simulated intervals lengthen, as Hill notes.
- Own choices, stated on the page: reservoir smaller than the printed size (which would be as wide as the boat), wheel speed, 16 peg positions, costumes after the 1206 Topkapi drawing, the pool and courtyard.

## Approaches considered

- **3D boat plus an animated drawing in the manuscript's manner** (chosen): the scene and the mechanism each get a fitting view.
- 2D manuscript animation only: charming, but hides how the axle, rods and arms fit together.

## Anti-goals

Invented melodies, a playing harp presented as fact, games, automatic camera rotation.
