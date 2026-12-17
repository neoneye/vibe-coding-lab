# DAG LAB: three longer songs and the nodes they need

Asked for: three tracks of about four minutes in the spirit of demoscene music, and 3-5 new synth building blocks for them.
Original music only; nothing is taken from the demos that were named as inspiration.

## Nodes (engine codes 23-27)

A Mod File is at most 40 cells wide and a node at least 3, so a song has room for about 13 sounds. A voice made of
oscillator, envelope and amp takes 6 cells or more. The new voices therefore take a whole note in one slot and hold their envelope.

- Chord Saw: one track, one chord. Chords are built in thirds inside a key, which frees the two tracks a triad used to cost.
- FM Voice: bass, bells, metal, hollow leads.
- Pluck: Karplus-Strong string.
- Vowel and Phaser: effects.
- Effect 8 (Control): a fifth output of the Mod File and Get Track, so that a pattern can open a filter or move a vowel.
  MAX_SLOTS went from 4 to 5 for it. Older patches sound exactly as before (compared sample by sample).

## Songs

Written in `PROJECTS` with `arrange`: parts by letter, sections by name, the order as words such as `C:xhkabupl`. Every
position is those parts written over each other. A part that stops gets a note-off at the start of the next pattern, or its
last note would be held through it.

| Song | Tempo | Key | Positions | Length |
|---|---|---|---|---|
| Low Orbit | 125 | C minor, last choruses D minor | 31 | 3:58 |
| Concrete | 138 | D minor | 35 | 4:04 |
| Liquid Chrome | 128 | G dorian | 32 | 4:00 |

`test.mjs` plays each one through: positions in order, peak below the limiter's ceiling, no silent position.
