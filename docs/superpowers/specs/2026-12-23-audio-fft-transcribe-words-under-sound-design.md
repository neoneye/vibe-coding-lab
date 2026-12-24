# audio-fft-transcribe: words set under the sound

A tool page: a spectrogram of a voice with what was said set beneath it on the same time axis.

## Decisions
- **Opening.** A sentence spoken by a small formant synthesiser in the page, with its words and phonetic signs. The strip above the picture says that the sound is computed and that nothing was recognised. No microphone, no AudioContext and no sound before a click.
- **Three sources.** Microphone (`getUserMedia`, then the browser's speech recognition), sound files (decoded in the page, words typed by hand), and the synthetic voice (six examples or any typed sentence).
- **Speech recognition** is the browser's. Lines, times, language default and restarts follow one rule in `Transcript.onResult`. The page says before the start that some browsers send the sound to a service; "Only on this device" sets `processLocally` and never falls back to a service. If a language pack is missing, a button asks the browser for it.
- **Word places.** Recognition gives no times. A phrase is spread over the stretches of speech heard since the last phrase, longer words getting more time. The page calls this an estimate; words can be dragged, stretched and corrected.
- **Picture.** Samples are kept, so slice length, window, scale and range can be changed afterwards. Columns go to a ring texture 4096 wide (R16F, decibels); the shader maps levels to colours and treats them as height for light, shadow and glow. The mirrored picture under the zero line is the ground on which the words stand.
- **Plain view** (`V`): the last ten seconds, 0 to 8 kHz in rainbow colours, from an `AnalyserNode` with 2048 samples and smoothing 0.3; for sounds that are not live the same bytes are computed by `ByteAnalyser`. Columns are placed by time, so ten seconds are ten seconds at any screen rate.
- **Without WebGL 2** the same view is painted on a 2D canvas, colours only; the light controls are hidden.

## Measured, simplified, guessed
- Spectrogram, level (0 dB = full-scale tone), pitch (YIN) and formants (linear prediction, order 12) are computed. Nothing is calibrated.
- Vowels of the voice: Peterson and Barney 1952, averages for men. Consonants, lengths, melody and spelling rules are rules of thumb.

## Checks
`node audio-fft-transcribe/test.mjs`: transform and analyser against slow formulas, transcript over random recognition results, tone levels and frequencies for all windows, sharpening, pitch and formants of synthesised vowels, word placing, word layout without overlaps, export formats.
