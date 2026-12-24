# DAG LAB: modules of light, a stage and a map of the song

The patch is still edited as blocks on a grid. What changes is how it looks and what one can see of the music.
The engine, the songs, the patches and the file format are not part of this.

## Picture

- One WebGL 2 canvas lies behind the page's labels, resize handles and output tabs. The camera has perspective, but the
  fronts of the modules lie in the plane that matches the page's pixels exactly. Clicking, dragging and scrolling stay
  the browser's work. The canvas is 96 px larger than the view on each side, since a scroll shows before the next picture.
- On the stage the camera moves to the side, and the labels follow with one `matrix3d` made from the same matrix.
- Four materials, eight themes (one light), seven backdrops. HDR target, bloom, tone curve.
- L is the plain look and K the stage. V is a note key.

## Light

- A note lights its Get Track and its Mod File. Every 45 ms (a setting) the light goes one row down, separately for each
  of up to eight voices. The brightest input gives most of the colour, and the part all inputs share is taken out,
  because added colours turn grey.
- The engine reports its place about 30 times a second. Rows in between are filled in; a jump lights only its new row.
- Clocks of Drum Machine, Step Sequencer and Keyboard loops are counted from the audio clock. A test compares the drum
  clock with the onsets in rendered sound. A clock started long before the page looked can be off by a part of a pass.
- Two analysers beside the engine's node give spectrum and waveform. The only message the look sends is the tracker's own
  `watch`, so that the place is reported with the tracker closed.

## What costs time

- Firefox drew blurred `text-shadow` on 96 labels again for every picture: about 30 pictures a second. Four hard shadows: 62.
- A CSS transition for the tail of the playing row painted the whole pattern again too. Set once a row instead: 100.
- Script time is about 0.5 ms a picture. If pictures come late, sharpness goes down in steps to half.
- The tracker's rows are the same elements as in the plain look, with colour classes.
- Without a worklet the sound is made on the page's own thread. Then the picture keeps to 30 a second and 62 % sharpness.
- Silent: slow lights for a minute, then no drawing at all.

## Simplified

- Level lights follow notes and not the sound of each module; the panel says so.
- Only one Mod File is followed: the one shown last in the tracker.
- Effects that change a note's timing (delay, arpeggio) don't change the light.
