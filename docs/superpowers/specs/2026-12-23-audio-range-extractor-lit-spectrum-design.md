# Audio range extractor: waveform and spectrum in the colours of pitch

A tool: a sound file goes in, the chosen range comes out sample for sample. The picture serves the cut.

## Layout
- The sound on the left (overview, ruler, kept parts, wave, spectrum, flags), the two edge cards under it, saving on the
  right. At 1440x900 every step is in the first window. On a phone the same order in one column.
- It opens on a sound computed in the page and labelled as a demonstration. No AudioContext exists before a click.

## Picture
- One colour key for both halves: red low, violet high, on a logarithmic scale of frequency (OKLCH, even lightness).
  The wave takes its colour from the energy-weighted middle of the spectrum of each block of 1024 samples.
- Wave: pale core = RMS, outer body = every peak. Finished layers are cached; dragging an edge only recombines them.
- Spectrum: tiles of 128 columns at power-of-two hops, computed a few milliseconds per frame on the page, kept, and shown
  over the stretched earlier picture until they are ready. Two channels share one complex transform.
- Playhead and hover line are elements over the canvas. Nothing runs at rest.
- `V` gives the flat waveform in one colour. Dark and light page.

## Exactness
- `encodeWav` with the options at rest copies samples and nothing else; the tests hold CRCs of whole files.
- The page says beside the button whether the file is an exact copy, only rounded, or changed, and by what. After saving
  an unedited range it reads the WAV back and compares it with the samples in memory.
- Decoded FLAC and AIFF count as exact only when every sample lies on the grid of the file's bit depth.

## Several ranges
- The range is either free or linked to one part of the list; a linked range edits its part, a new drag frees it.
- Fades, level, format and channels hold for all parts. Saving gives a ZIP (stored, no compression) or one joined WAV.
- "Find sounds": threshold below the loudest peak, shortest gap, margin. Searching again replaces found parts only.
- Markers are read from and, when asked, written to cue points of a WAV.

## Simplified or guessed
- Far zoomed out a spectrum column takes at most three short samplings of its time; the page says so.
- The night garden, melody and radio are synthetic; the owl, gate and bell are sketches from general knowledge, not recordings.
