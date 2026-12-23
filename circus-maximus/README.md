# Circus Maximus

`index.html` is a 3D rebuild of the Circus Maximus about AD 103, with chariot
races, four roles, seven race days and the same valley in 1998. This file says
how it is put together, what is still open and what was simplified on purpose.
Design notes: `docs/superpowers/specs/2026-10-14-circus-maximus-design.md` and
`docs/superpowers/specs/2026-12-23-circus-maximus-evening-games-design.md`.

## Two looks

- **Grand** (the default): own shaders in WebGL2, a sun placed by hour and
  date, weather, about 145,000 people, sculpted horses and drivers, ten
  cameras. It starts in the middle of an earlier race.
- **Plain**: three.js standard materials and a painted crowd of about 86,000.
  `V` switches. Graphics cards that cannot draw into half-float pictures get
  this one only.

Address parameters: every control of the grand look by name, for instance
`?cam=seat&hour=9.5&weather=mist&look=plain&race=caesar`. "Copy link" writes
them. Settings are kept in `localStorage`.

## Known issues

- **Sound has not been listened to.** It has only been checked with a level
  meter. The crowd, hooves, trumpets, thunder and 1998 traffic may need tuning
  by ear.
- **Up close**, faces are simple and the crowd in the middle distance consists
  of small lit pictures of the sculpted figures; the change from one to the
  other can be seen if you look for it.
- **Loose horses** after a wreck run through other teams.
- **Touch:** two fingers on the same button, lifting one releases it.
- From a camera down on the sand the then/now slider is switched off, because
  today's ground lies about 6 m higher.
- The plain look: soft picture at deep zoom, a faint fog crease along the
  cube-face seams, hard-edged crowd figures, box-shaped ruins in 1998.

## Simplifications chosen on purpose

- One building for every race day: the Trajanic circus. Caesar's (46 BC) and
  Totila's (AD 549) games are shown in a circus they never saw; only the
  obelisks change.
- Awnings over the circus and games by torchlight there are guesses.
- All four faction colours race on every day.
- Wrecks are dragged to the outer wall 1.5 s after a crash instead of staying
  in the lane. Without this, AI races averaged 12 crashes.
- Teams of 2, 3 or 6 horses run as fast as teams of 4.
- A driver who has stood still for 20 s after the winner is home is led off,
  so that the day can go on.
- The finish line is placed in front of the Aventine stands for the view.
  The early rule that drivers kept to their lanes is left out, and the angled
  starting gates are not modelled.
- The racing is a game, not a measured simulation, and the 1998 view is
  reconstructed from photographs, not surveyed (both stated in the "About"
  panel).

## Testing

```sh
node circus-maximus/test.mjs
```

The browser page has a debug handle, `window.__circus`: `setG(name, value)`
sets a control, `still(dt)` draws one frame and `shot()` lays a still over the
canvas. Headless virtual time freezes the audio clock, so check sound in a real
browser.
