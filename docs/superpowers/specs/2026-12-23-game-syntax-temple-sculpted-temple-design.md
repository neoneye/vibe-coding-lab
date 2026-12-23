# Syntax Temple: the sculpted temple, crypts and workshop

The rules engine, the twelve rooms, the map and the save format are fixed. Everything here is around them.

## Picture
- The Windows 3.x window stays as the frame; the game area inside it is the lit part. `V` changes to the plain tiles.
- The picture must say what the program does. Running words glow and are clamped with gold, walls sink when not STOP, floor signs mark YOU / WIN / DEATH / SINK. Torches are lamps only, and the help says that they are not FIRE.
- Raw WebGL 2. Shapes are signed distance functions meshed once at load and drawn as instances. Up to 14 point lights; shadows and contact shade are marched through a height map of the room seen from above.
- Lit air is a picture of its own at a quarter of the size, because it is smooth and was a third of the frame time.
- Eight places, one per theme of rooms. The map is a height field with fog as a stack of cloud sheets and a time of day.
- Resolution starts at 2.6 million pixels at most, drops when frames are late and rises again when there is time.
- Settings that only change rooms are hidden on the map, and the other way round.

## Crypts
- Twelve more rooms (ids 12 to 23), each unlocked by the temple above it. They never gate the map.
- A crypt uses only properties, joining words and tests that its temple or an earlier one has taught.
- Word strips that must not be touched are sealed by a full row of wall. The solver was used to find and remove short cuts around the intended idea.
- Eleven recorded solutions are shortest, by complete search. The twelfth (39 moves) replays to a win but was not proven shortest.

## Help
- Written hint first, then the next move, then a demonstration. A demonstration does not count as solving.
- The solver mirrors `step()` on packed 16-bit positions and treats equal things that changed places as the same position. It runs in slices so the page stays responsive. Tests compare it with the game's engine turn by turn.

## Workshop
- A room is its rows of characters, a name and a place. The link holds all of it, so nothing is stored elsewhere.
- Rooms from links are never recorded as solved, and names are only ever shown as text.

## Sound
- Off until switched on. Short synthesised sounds, one per kind of event.
