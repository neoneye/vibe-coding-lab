# Colossus: the night shift

A machine of 2,400 valves in a room at night, which does the job on the page: every
count, printed line and lit lamp comes from the same run as the panel's text.

## The room
- Raw WebGL 2, no library. One static mesh cut into parts that are skipped when out of
  view; valves, rods, lamps, levers, cams and pulleys are instanced. Racks, bedstead,
  typewriter and lamp panel follow wartime and rebuild photographs by eye.
- The inside of each valve is traced in its fragment shader: orange cathode, violet
  argon in the 501 thyratrons. A thyratron is lit when its ring stands at that pin.
- Light: two pendants, a desk lamp and the window, shadow maps drawn only when something
  moved, a blurred floor reflection, smoke marched through the shadow maps, bloom, lens
  blur and three films. The picture is half to full size, whichever keeps up.
- Eleven places. Three never existed and say so: scores as rods, wheels on a bench, the
  message losing its cipher layer by layer.
- "Follow one character" goes from hole to photocell, delta, ring, adder, counter, lamps
  and typewriter with the values that `Colossus.trace` gives for that character.

## Shared code, with tests
- `beltPath` and `bedstead`: a taut loop over pulleys as long as the tape really is, ten
  characters to the inch plus the blank join. The lower wheels slide to take it up.
- `valveLayout`: 2,400 places, 501 of them thyratrons, 800 missing on a Mark 1.
- `trace` agrees with the count of the whole run.
- `makePuzzle` takes `stall` and `garble`. The defaults draw no extra random numbers, so
  a seed always stands for the same message.

## Choices
- The drawing stays as the plain look (V) and as the fallback without WebGL 2 or half
  float. The two looks show one machine state.
- Valve flicker is exaggerated and can be set to 0; the page says so.
- The curtain is a little open, for blue against the orange. The notice beside it
  disapproves.
- Jokes are about secrecy, forms and tea. Nobody is portrayed; there is a coat and a cap.

## Traps
- A camera move that is waiting for its fade must be replaced by the next one, or the
  picture stays at the old place under the new caption.
- The lens blur needs a soft edge in its own alpha, or sharp objects get a halo.
