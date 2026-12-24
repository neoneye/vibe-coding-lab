# DAG LAB: Greetings, a song inspired by four demo groups

A song for the Projects menu that takes inspiration from farbrausch, Kewlers, Loonies and ASD. The tune, notes and
sounds are its own; nothing is transcribed or sampled.

## Idea

One tune in four manners, all over the same chords, so that they can be played on top of one another in the finale.
What stands for each group is a loose impression, not an analysis of their music:

| Positions | Manner | Sound |
|---|---|---|
| 00-05 | Loonies | few parts, clear and cool: one short Sound Box note in threes and fives against the bar |
| 06-11 | farbrausch | a kick on every beat, a talking wavetable bass, pumped chords whose filter opens |
| 12-17 | Kewlers | swing (speed 7 and 5), an acid line, chopped ninth chords through a phaser, a sliding solo |
| 18-23 | ASD | piano alone, then guitars at half speed, then a broken beat |
| 24-27 | all four at once | |
| 28-32 | a breath, then the chorus again a minor third higher | |
| 33-34 | the crystal and the piano | |

130 BPM, C sharp minor, ending in E minor. 16 tracks, 102 nodes, about 140 moving knobs, no change to the engine.

## Mixing

- Mixed by measurement: loudness and octave bands for every position, each of the eight buses alone, compared with
  Particle Choir. Nobody had listened to it when it was published.
- No stock Drum Voice; no ringing bells; hats go through a low-pass.
- Drums reach the Desk with peaks of at most about 1.2 times its level. The attack of the two Smash nodes is low, because kick and
  snare land on the same row.
- Every build-up is 3 to 7 dB quieter than the entry it leads to, with one silent beat before the entry.
- A curve that holds (`!`) keeps its value until the next point, so a change needs a point at its own start.
