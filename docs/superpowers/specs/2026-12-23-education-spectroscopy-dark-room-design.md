# Spectroscopy: the dark room

An explainer about spectra should show light. Each chapter opens with a lit picture that
is driven by the same state and the same code as the plots below it. The words, data and
numbers of the chapters do not depend on the pictures.

## Pictures

| Place | Shows | Computed | Drawn by hand |
|---|---|---|---|
| top of the page | lamp, slit, prism or grating, fan, wall | angles, colours, slit blur | room, smoke, glass reflections |
| 1 Light | street at night, or a table with fruit | surface colours = lamp x reflectance | shapes, reflectance curves |
| 2 Splitting | the lab's own spectroscope | angles for its glass, grating, slit | as above |
| 3 Fingerprints | burner in front of a lamp, the Sun or nothing | flame colour, wall spectrum | flame shape |
| 4 Hydrogen | rungs as rings; a star with its spectrum | ring height = energy; star colour | ring sizes, surface, line depth scale |
| 5 Redshift | a wave from a galaxy to a mirror | wavelength 1 + z times longer on arrival | sizes, distances |
| 6 Instrument | detector chip | counts per column, shared among 20 rows | carrier, light sheets |
| 7 Mystery | the suspect of the chosen hypothesis | colour of the line at the source | all the rest |
| History | 22 milestones as places | the same functions | the settings |

What is exaggerated has a slider and says so: a prism fan can be drawn wider, and dark
lines can be drawn wider than they are.

## How it works

- `SpecLight` (in the shared code, with tests) turns a source into a table of colours by
  angle, a lamp and a reflectance into a colour, and a redshift into a wave.
- `Painter`: one WebGL 2 context for all pictures. Half-float target, 16 jittered frames
  averaged, bloom, tone curve, then copied into the 2D canvas of the chapter.
- `Stage`: paints only what is on screen. One picture moves at a time, the others stand
  still once finished. Still pictures are painted in bands, one per frame.
- For the bench, the table and the street, geometry and its distance are averaged once
  and kept. Only air, smoke and fire are repainted. This is what makes them fast enough.
- `V` or the button in the bar switches to the plain figures. Without WebGL 2 or
  half-float targets the page starts plain and has no button. `?look=plain` and
  `?look=room` choose directly.

## Traps

- Grain that changes from frame to frame hides small differences when a test compares
  pictures. A finished picture therefore has fixed grain.
- An average of exposures needs the same settings in each of them: a change in the middle
  restarts it, after the picture on the way is shown, or dragging a slider shows nothing.
