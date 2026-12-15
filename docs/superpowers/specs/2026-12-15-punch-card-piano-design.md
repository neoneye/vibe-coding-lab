# Punch Card Piano: design

## Intent

A standalone page that simulates an automatic piano played by punched cards. The owner remembered such pianos from cowboy films and asked what the first ones were. Offered a hand-cranked cardboard-book piano or a saloon paper-roll piano, the owner picked the **cardboard book piano**.

Success: someone turns the crank, sees a lever rise into a hole and a hammer come free, and understands how the card plays the tune.

## Approaches considered

- **Cardboard book piano, 3D with a 2D cutaway** (chosen). Every step is mechanical and visible.
- **Saloon paper-roll piano.** The film look, but suction does the work, so the mechanism is mostly hidden.

## The real machine

Modelled on Giovanni Racca's *Piano Melodico* (Bologna, patent 1886, shown 1888).

From sources (mus-col.com object 38728, MMD 2018-06-07, pianomelodico.com, storiaememoriadibologna.it and the pages found with it):
- Folded cardboard passes between a rubberised driving roller and a wooden pressure roller, over one reading lever per note.
- A lever pressed down by card blocks its hammer. A lever that has entered a hole leaves its hammer free.
- A swinging bar carries the hammers, so a free hammer strikes again and again: everything is played tremolo.
- With no card in place, every hammer strikes.
- One handle lifts the dampers, another moves the hammers nearer to or farther from the strings (volume).
- 48-note model = four octaves; 73-note model = six octaves, card 46.3 cm wide. Small grand-piano case.

Reconstructed for this page, and labelled so there: lever and hammer geometry, gear train (10 strokes per crank turn, 5 mm of card per stroke), compass F2–E6, card leaf length 18 cm, hole pitch 6.1 mm (from 46.3 cm / 73 notes), direction of travel.

## The page

- 3D piano (three.js): card unfolding from a rear stack, reader, hammers, strings, dampers, gears, crank, card folding into a front tray. Views: whole, reader, hammers, gears. The crank can be dragged.
- Cutaway of one note, driven by the same kinematics.
- Card editor: click to punch or patch; the tune plays what is on the card. Changes are kept per tune in localStorage.
- Five public-domain tunes, arranged for this page.
- History and an explicit "known / reconstructed" list.

## Non-goals and anti-goals

- No scores or game mechanics. No turntable rotation. No claim that the tunes or gear ratios are Racca's.

## Core rule

`cells[note][stroke]` is the card. At stroke `s`, hammer `n` strikes if the card is out or `cells[n][s]` is punched. Sound, 3D, cutaway and editor all read that one table.
