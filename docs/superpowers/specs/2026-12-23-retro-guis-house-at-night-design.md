# Retro GUIs: a house at night

Six rooms in a cutaway house, one computer of 1996 in each. The visitor clicks a room,
flies to the desk and works on the machine there.

## The desktop on the tube

- The desktops are ordinary page elements. Seated, the working desktop lies exactly over
  the glass in the 3D picture. The camera is a fixed rectangle at the plane of the glass
  with a movable eye behind it, so looking around moves the room but never the glass.
- The scale of a desktop is a whole number of device pixels per desktop pixel, so the pixel
  fonts stay sharp. "Lean in" chooses the largest scale that leaves about 516 x 385 pixels.
- Seen from across the room, a tube shows a photograph of the desktop: its elements are
  written into an SVG image and drawn on a canvas, with a small painter as a fallback.
- Every machine has its own screen, windows and timers, and stays as it was left.

## Light

- WebGL2 without a library. On opening, a path tracer computes light for every corner point
  of the rooms: three bounces, 220 passes, about 0.3 s. Lamp, tube, window and sign are kept
  apart, so their brightness and colour can change without computing again.
- The average colour of a desktop lights its room.

## Story

- The clues and the key are in the machines' files. The case file collects them by
  matching the text that appears on a screen, and "Where next?" gives one hint.
- Tests check that every entry can be read somewhere and every hint leads on.

## Views

- Opening: the whole house (two columns on a tall window). `#host` or `?open=` starts
  seated, `?bare` fills the window with a desktop, `?view=all|desk|full` chooses a view,
  `?plain` shows only the screens.
- V: only the desktops, with no 3D at all. Also used when WebGL2 with float targets is
  missing or its context is lost. F: desktop over the whole window. Small windows always
  fill the window when seated.

## Cost

The house is drawn 30 times a second when nothing moves, 11 times when seated, and not at
all under a full window or in a hidden tab. The resolution drops to 60 % when frames are
slow and rises again later.

## Guessed or simplified

The rooms, the monitors and the programs added for the story are invented. The look of
each desktop is redrawn from memory.
