# Bat echolocation: the night wood

One living picture at the top of the page shows the main idea: a call goes out, and the world
appears where its echoes come back. The explanation, figures, numbers and sources follow below it.

## Decisions

- **Two looks.** Night is the picture and lit figures; Plain (`V` or the button) is the page with
  flat drawings. Plain is also the fallback without WebGL 2 or floating-point colour buffers, and
  when the graphics context is lost.
- **One clock.** Flight, wingbeats and sound are slowed by the same factor (40 by default), so the
  distance the bat covers between call and echo is right. Wind, water and stray insects are not.
- **Waves** are shells as thick as the call is long, coloured by pitch. Their crests are drawn 20
  times too far apart, because the real ones (7 mm) would be too fine to see.
- **Dots** are 640,000 sample points on the surfaces. A dot lights when the echo is back and louder
  than 6 dB. Counted: spreading both ways, air absorption, angle, beam width, loss per material and
  what hides behind what. Not counted: diffraction and second echoes.
- **Places** follow the animal: wood, treetops, pond, cave, street, canyon, sea.
- **The hunt** is a seeded simulation, so a link repeats the same flight.
- **The player, clearing, range, Doppler and hearing figures** stay in place with the same data.
  Animal, what to play and the method are also under the picture, in step with the player.
- **Sound** starts only on a click. The picture's own sound is off until ticked, and is the same
  synthesised call expanded by the picture's factor.

## Guessed

Loss per material, the insects' chances to escape, faces, fur and markings, and all scenery.

## Speed

The picture is drawn at 1 to 0.5 of the screen's resolution, chosen from the frame time, with a
retry upwards after a slow spell. Nothing is drawn when it is paused, out of view or plain.
Rounded corners on a canvas that changes every frame cost Firefox most of its frame rate, so the
lit clearing has square ones.

## Tests

`node bat-echolocation/test.mjs` runs the call and detector tests and those of the picture: bone
lengths over a wingbeat, echo levels, flight phases, and links.
