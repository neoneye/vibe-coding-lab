# FFT landscape

A spectrum analyser that shows the last ten seconds of sound as a 3D landscape
(frequency across, time into the distance, loudness as height), finds tones
that persist, logs when they come and go, and replays the captured sound with
everything else turned down. Open `index.html` in a browser. It is one file,
uses no libraries and sends nothing over the network.

It was made to hunt a faint noise near 5 kHz in a house that comes and goes.

## What it does

- **Sources.** Microphone (echo cancellation, noise suppression and automatic
  gain are switched off, since noise suppression removes exactly the steady
  tones being looked for), an audio file, or a sound computed in the page. The
  page opens with that computed sound, says so on the picture, asks for no
  microphone and is silent until a play button is pressed. There are seven demo
  rooms: a tone that comes and goes, a refrigerator, a charger, a mosquito, a
  smoke alarm with a low battery, an old television, and all of them at once.
- **Files.** A recording runs through the analyser in real time, can be moved
  through with a slider, or is scanned whole into the log and the long view.
- **Landscape.** The last seconds of sound (3 to 60) as mountains by a moonlit
  lake, a city at night, a sea, sheets of glass, sheets of paper or lava. What
  the replay filter keeps glows and lights its surroundings. Hour, light,
  mist, weather, reflection and grain can be set. The heights are the measured
  levels; "Calm the ground" smooths the noise floor in the picture only. The
  place "Plain" (key V) draws the same numbers as a bare surface, ridge lines
  or both. Drag to turn, pinch or Ctrl+scroll to zoom. Below it a flat spectrogram pair (as captured,
  and after the replay filter), the current spectrum with average, peak, usual
  level and detection threshold, and a long log of the watch band.
- **Persistent tones.** Each frequency is compared with the median of its
  neighbours, so broad noise does not count. A frequency that stands out for a
  set share of the window is listed with its frequency (to a fraction of a
  bin), level, prominence and presence. Clicks are too wide and voices move
  too much to qualify.
- **Unusual sounds.** The page also learns the usual quiet level of every
  frequency; anything well above it is unusual. A whine that never stops is
  persistent but not unusual; a tone that switches on is both.
- **Watch band.** One band (5 kHz by default; click the spectrogram or a tone
  to move it) is logged second by second for up to twelve hours, with a list
  of when a tone started and how long it lasted, saved as CSV. When a tone
  starts in the band the page keeps a capture of the window for later.
- **Finder.** For walking about with the page in your hand: the level of the
  watch band in large figures, louder or quieter than a moment ago, the
  difference from a zero you set, the nearest note, whether the frequency is a
  multiple of the mains, the wavelength, and what usually sounds like that.
- **Long view.** A spectrogram of the whole session on the time axis of the
  watch band log. It keeps the loudest averaged level of every second; over
  hours, neighbouring moments are merged and the louder one is kept. Click it
  to move the watch band.
- **Replay.** A short-time Fourier filter turns the kept part up and the rest
  down, brings the result to full level, and plays it, looping, at any speed
  from a quarter to double. Original and filtered can be saved as WAV; the
  landscape as a 2400 × 1500 PNG.

82 parameters in seven groups (replay, detector, watch band, analysis, place
and light, landscape, input) and eight presets. "Copy link" makes an address
with the current settings; it holds no sound.

Keys: V place or plain, F freeze, P play filtered, O play original, S stop,
K keep this window, W picture only, Esc back.

## Limits

Levels are dB below digital full scale, not sound pressure. Laptop and phone
microphones are uneven and weak at high frequencies, and a tone can come from
the microphone or computer electronics instead of the air: if it does not
change as you move about, suspect the equipment. Nothing above half the sample
rate is visible. The detector's thresholds are this page's definitions and are
all adjustable. The causes named by the finder are general knowledge, a hint
and not a diagnosis. The demo rooms are invented, not recorded. Rock, windows,
waves, snow and the hills behind are decoration and say nothing about the
sound. The places need WebGL 2 with floating-point pictures; without them the
page draws the plain surface. Real microphone use and touch were not tested by
a person when the page was written; the microphone path was run with a
computed sound in place of a microphone.

## Tests and review aids

`node test.mjs` runs the engine tests embedded in the page (FFT against the
definition, window calibration, the detector on the demo signal, the replay
filter, WAV encoding, parameters, the demo rooms, the long view, the finder's
arithmetic and the settings link).

URL parameters: `?preset=<name>`, `?p_<key>=<value>` for any parameter,
`?pump=<seconds>` of demo sound analysed at load, `?freeze`, `?snap` (lays the
exported PNG over the landscape), `?src=mic` (asks for the microphone at once).
`window.__fft` exposes the state, `pump()`, `frame()`, `freeze()`, `play()` and
`exportPNG()`.
