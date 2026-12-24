# Camera Pose Synth: the stage

The page is a synthesizer played with the arms. The stage view shows the player as a figure on a concert stage and shows the sound as light. The plain view (`V`, or `?plain`) is the flat drawing, and it is also what a browser without WebGL 2 or half-float targets gets.

## Decisions

- The page opens on a drawn player, silent, and asks for neither camera nor sound. The camera starts only from its button.
- The camera picture is never altered. On the stage it sits in a corner; a click on it opens it large. Nothing leaves the computer. The pose model is loaded from a CDN when the camera or a video file is chosen.
- The figure takes only directions from the pose and keeps its own proportions, so it never becomes a portrait of the person.
- Everything that is lit follows a real signal: the staffs carry the two waveforms, the backgrounds show the spectrum or the waveform, the beams follow the arms and the level.
- While the sound is off, `Sketch` computes the voices, their modulation and the filter so that the picture still shows what would be heard. Echo, reverb and drums are left out of that picture.
- With the default settings the voices, levels and effects are those of the plain instrument: extra voices, echo, drone and drive start at zero.
- An instrument preset takes back what the preset before it brought along (beat, drums, scale), but not what the visitor changed.
- The view never turns by itself.

## Parts

- `shared-code`: `PoseSynth` (mapping, scales, waves), `PlayLogic` (gestures, loops, games), `StageLogic` (figure, dances, beats, spectrum, links). Tested by `test.mjs`.
- `StageShapes`: the figures, the audience and the furniture, meshed from distance functions when the page opens.
- `Stage`: raw WebGL 2. Multisampled half-float target, planar reflection in the floor, bloom, tone map. The resolution adapts to the frame time.
- The page module: Web Audio graph, camera, controls, settings and the loop.

## Measured, simplified, guessed

- Measured by the page: arm angles, notes, spectrum, arm travel (in meters of an average body).
- From the literature, written down from memory and not looked up again: the vowel formants, average men's values as in Peterson and Barney (1952).
- Simplified: the beams are cones without real scattering; the contact shadows are fifteen capsules.
- Guessed: the levels of the wind voice and the drum kits, and the behaviour of the audience, one of whom is asleep.

## Traps

- An animation frame can carry a time slightly before the click that started something. Clamp the time since the start.
- To test whether a control does anything, compare two pictures at the same clock and first measure how much two equal settings differ.
