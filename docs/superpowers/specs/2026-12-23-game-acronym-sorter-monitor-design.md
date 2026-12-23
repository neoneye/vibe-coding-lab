# Acronym Sorter: a factory on a glowing monitor

An arcade game as a demo crew of 1987 would have liked it, played on a monitor in a
dark bedroom, by someone who should be asleep.

## Rules

- `Game` holds the rules and nothing else: crates, wagons on a chain, points, lives,
  levels. It runs at 60 ticks a second whatever the screen does.
- Classic is the reference. Its scores and wagon positions are written into the tests.
  Tour, rush, endless and relaxed change what ends a shift, not how a crate falls.
- Wagon size, pull and chain can be changed. Such a shift is practice and stays off
  the table, as does relaxed. Both leave the high score alone.
- A few words fit two baskets (CD is an audio disc and a data disc). Both are right.
- A shift number repeats the same crates.

## The picture

- 384 x 272 dots in the 16 colours, drawn in plain JavaScript into an array of colour
  numbers. The test therefore draws every screen without a browser.
- Messages lie behind the crates, so that nothing falls unseen.
- The room is a distance field, marched once per view into five float targets: colour,
  light from six parts of the tube, lamp, window, reflection of the tube. Each frame
  only multiplies them with the picture of the moment. The desk follows the game's
  colours at the price of one full-screen pass.
- The camera shifts and does not turn, so leaning in is an exact crop of the plane.
- The joystick is drawn in three poses and blended.
- A paused shift draws nothing after the afterglow has died.
- Without WebGL2 or float targets the page is the plain drawing, on the same rules.

## The game around it

- Loading screen, title that plays by itself, picker, hall of fame per mode with three
  initials, a pink slip that lists the words that went wrong.
- After a mistake the answer is shown in the banner, or the shift stops for it.
- Accessibility: shapes as well as colours, large letters, no flash by default, less
  movement when the system asks for it, keys, mouse, touch and gamepad.

## Sourced and invented

- Colours: the Colodore palette file of the VICE emulator. Eight sprites a line and the
  demo tricks: Wikipedia and the Plus/4 encyclopedia.
- Words: most computing terms compared with Wikipedia's lists; the everyday ones are
  general knowledge. The origins of BNC and XLR are disputed.
- The tube (bend, scan lines, stripes, afterglow) is tuned by eye. The factory and its
  staff policy are invented.
