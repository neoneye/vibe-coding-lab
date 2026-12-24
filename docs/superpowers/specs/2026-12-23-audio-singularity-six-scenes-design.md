# Audio Singularity: six lit scenes

Folder: `audio-singularity/`. The instrument itself is described in
`2026-08-03-audio-singularity-design.md`; this note covers its pictures.

## Idea

Each preset is one scene, and every scene is a plain function of the same clock `x`. Playing,
scrubbing and running backwards therefore show the same thing. "All six together" puts the cases
side by side on one clock, which is the point of the page.

| Scene | What carries the shape |
|---|---|
| Black holes | bent light, a gas ring, orbit from the chirp's own law (separation by Kepler) |
| Ball | a long exposure of the arcs, a brass inlay at every impact |
| Disk | the rim's highest point leaves a screw thread whose turns crowd together |
| City | towers along a hyperbolic curve, a dotted forecast, an off switch |
| Wall | the wave train arrives in space, so its shock front is seen coming |
| Lake | a lantern whose arrival is rounded off by epsilon |

## Parts

- **Shared code** holds the motion (`impactPhase`, `impactX`, `ballHeight`, `diskTilt`, `turns`,
  `softLanding`), the three clocks, six more presets, the extra effects and the score's spectrum.
- **Extra colour** (swing, thump, room, muffle, crumble) is skipped when all is off, so the six
  original presets render the same samples. A test compares them.
- **Score**: a worker renders the whole run silently with the same engine and returns its spectrum.
  Without a worker the page does it in short turns.
- **Renderer**: WebGL 2, one fragment shader per scene, half-float target, blurs for the glow.
  Moving pictures lower their resolution when frames come late (never under 0.5) and try upwards on
  a timer. A stopped clock gives twelve smoothed samples and then no work at all.
- The opening is a silent run of the picture. No audio context exists before a click.
- `V` shows the plain page. It is also the fallback without WebGL 2 (`?nogl` forces it).

## Decisions

- The end of a run fades out. A pause holds the note, which can be switched off.
- A preset, a link or "Surprise me" may change the picture until the next choice; only the visitor's
  own changes are stored. A link cannot switch the limiter off.
- Simplified: light bending adds two single holes, the gas is an addition, the orbit is slowed (the
  factor is shown), the disk goes round once per six knocks, building heights are compressed.
