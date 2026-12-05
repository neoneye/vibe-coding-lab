use crate::node::{Ctx, Dsp};

/// Scales as semitones above the root: Chromatic, Major, Minor, Dorian, Harmonic minor,
/// Pentatonic major, Pentatonic minor, Blues, Whole tone.
pub const SCALES: [&[u8]; 9] = [
    &[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    &[0, 2, 4, 5, 7, 9, 11],
    &[0, 2, 3, 5, 7, 8, 10],
    &[0, 2, 3, 5, 7, 9, 10],
    &[0, 2, 3, 5, 7, 8, 11],
    &[0, 2, 4, 7, 9],
    &[0, 3, 5, 7, 10],
    &[0, 3, 5, 6, 7, 10],
    &[0, 2, 4, 6, 8, 10],
];
/// How far (semitones) the input must go past the midpoint to a neighbour before the note changes.
const HYSTERESIS: f32 = 0.15;
/// Crossfade time when a menu or Transpose changes while it plays.
const FADE_S: f32 = 0.010;

fn in_scale(k: i32, root: u32, scale: u32) -> bool {
    let pc = (k - root as i32).rem_euclid(12) as u8;
    SCALES[scale.min(8) as usize].contains(&pc)
}

/// The scale note (a whole MIDI number) nearest to `midi`; a tie goes up.
pub fn quantize(midi: f32, root: u32, scale: u32) -> f32 {
    let base = midi.floor() as i32;
    let mut best = base;
    let mut best_d = f32::INFINITY;
    for k in base - 6..=base + 7 {
        if in_scale(k, root, scale) {
            let d = (k as f32 - midi).abs();
            if d <= best_d {
                best = k;
                best_d = d;
            }
        }
    }
    best as f32
}

/// The scale notes just below and above note `k` (itself a scale note).
fn neighbours(k: i32, root: u32, scale: u32) -> (i32, i32) {
    let lo = (1..=12)
        .map(|d| k - d)
        .find(|&j| in_scale(j, root, scale))
        .unwrap_or(k - 12);
    let hi = (1..=12)
        .map(|d| k + d)
        .find(|&j| in_scale(j, root, scale))
        .unwrap_or(k + 12);
    (lo, hi)
}

fn midi_hz(m: f32) -> f32 {
    440.0 * ((m - 69.0) / 12.0).exp2()
}

/// Snaps a pitch to the nearest note of a scale. Params: 0 Input (0 Pitch in Hz, 1 Control
/// −1..1), 1 Root (0 = C .. 11 = B), 2 Scale (`SCALES` index), 3 Transpose (semitones, added
/// before snapping, so the output stays in the scale), 4 Octave and 5 Range (Control only: −1..1
/// spans Range octaves centred on the root in Octave; 0 → C4 with root C, octave 4).
/// A pitch at or below 0 Hz (Pitch mode) gives 0. The note holds until the input passes the
/// midpoint to a neighbour by `HYSTERESIS`, so a wobbling input doesn't chatter. A change of a
/// menu or Transpose while it plays glides from the last output to the new note over 10 ms.
pub struct Quantizer {
    sr: f32,
    control: bool,
    root: u32,
    scale: u32,
    transpose: f32,
    octave: f32,
    range: f32,
    /// The held note (MIDI), None when silent or after a change.
    cur: Option<i32>,
    last: f32,
    fade: f32,
    fade_from: f32,
    started: bool,
}

impl Quantizer {
    pub fn new(sr: f32) -> Quantizer {
        Quantizer {
            sr,
            control: false,
            root: 0,
            scale: 2,
            transpose: 0.0,
            octave: 4.0,
            range: 2.0,
            cur: None,
            last: 0.0,
            fade: 1.0,
            fade_from: 0.0,
            started: false,
        }
    }

    fn changed(&mut self) {
        self.cur = None;
        if self.started {
            self.fade_from = self.last;
            self.fade = 0.0;
        }
    }

    /// The output pitch (Hz) for input `x`, updating the held note.
    fn note(&mut self, x: f32) -> f32 {
        if !x.is_finite() || (!self.control && x <= 0.0) {
            self.cur = None;
            return 0.0;
        }
        let m = if self.control {
            12.0 * (self.octave + 1.0) + self.root as f32 + x.clamp(-1.0, 1.0) * 6.0 * self.range
        } else {
            69.0 + 12.0 * (x / 440.0).log2()
        } + self.transpose;
        if let Some(c) = self.cur {
            let (lo, hi) = neighbours(c, self.root, self.scale);
            let below = c as f32 - 0.5 * (c - lo) as f32 - HYSTERESIS;
            let above = c as f32 + 0.5 * (hi - c) as f32 + HYSTERESIS;
            if m >= below && m <= above {
                return midi_hz(c as f32);
            }
        }
        let k = quantize(m, self.root, self.scale) as i32;
        self.cur = Some(k);
        midi_hz(k as f32)
    }
}

impl Dsp for Quantizer {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        let r = value.round();
        match index {
            0 => {
                let c = r >= 1.0;
                if c != self.control {
                    self.control = c;
                    self.changed();
                }
            }
            1 => {
                let v = r.clamp(0.0, 11.0) as u32;
                if v != self.root {
                    self.root = v;
                    self.changed();
                }
            }
            2 => {
                let v = r.clamp(0.0, 8.0) as u32;
                if v != self.scale {
                    self.scale = v;
                    self.changed();
                }
            }
            3 => {
                let v = r.clamp(-24.0, 24.0);
                if v != self.transpose {
                    self.transpose = v;
                    self.changed();
                }
            }
            4 => {
                let v = r.clamp(0.0, 8.0);
                if v != self.octave {
                    self.octave = v;
                    self.changed();
                }
            }
            5 => {
                let v = value.clamp(1.0, 4.0);
                if v != self.range {
                    self.range = v;
                    self.changed();
                }
            }
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        self.started = true;
        let x = inputs[0];
        let out = &mut outputs[0];
        let inc = 1.0 / (FADE_S * self.sr);
        for i in 0..frames {
            let mut y = self.note(x[i]);
            if self.fade < 1.0 {
                self.fade = (self.fade + inc).min(1.0);
                y = self.fade_from + (y - self.fade_from) * self.fade;
            }
            self.last = y;
            out[i] = y;
        }
    }

    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.last]
    }
}

#[cfg(test)]
mod tests {
    use super::{quantize, Quantizer, SCALES};
    use crate::node::Dsp;
    use crate::nodes::testkit::{ctx, max_step, run, run_with};

    const SR: f32 = 48000.0;

    fn hz(m: f32) -> f32 {
        440.0 * 2f32.powf((m - 69.0) / 12.0)
    }

    fn q(params: &[(usize, f32)]) -> Quantizer {
        let mut n = Quantizer::new(SR);
        for &(i, v) in params {
            n.set_param(i, v);
        }
        n
    }

    fn in_scale(m: f32, root: u32, scale: u32) -> bool {
        let pc = ((m.round() as i32 - root as i32).rem_euclid(12)) as u8;
        (m - m.round()).abs() < 1e-4 && SCALES[scale as usize].contains(&pc)
    }

    #[test]
    fn quant_scales_table() {
        let want: [&[u8]; 9] = [
            &[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
            &[0, 2, 4, 5, 7, 9, 11],
            &[0, 2, 3, 5, 7, 8, 10],
            &[0, 2, 3, 5, 7, 9, 10],
            &[0, 2, 3, 5, 7, 8, 11],
            &[0, 2, 4, 7, 9],
            &[0, 3, 5, 7, 10],
            &[0, 3, 5, 6, 7, 10],
            &[0, 2, 4, 6, 8, 10],
        ];
        assert_eq!(SCALES.len(), 9);
        for (s, w) in SCALES.iter().zip(want.iter()) {
            assert_eq!(s, w);
        }
    }

    #[test]
    fn quant_table() {
        for scale in 0..9u32 {
            for root in [0u32, 7] {
                let mut m = 40.0f32;
                while m <= 80.0 {
                    let r = quantize(m, root, scale);
                    assert!(in_scale(r, root, scale), "scale {scale} root {root} in {m} -> {r}");
                    // no scale note is closer
                    for k in 30..=90 {
                        let c = k as f32;
                        if in_scale(c, root, scale) {
                            assert!(
                                (c - m).abs() >= (r - m).abs() - 1e-4,
                                "scale {scale} root {root} in {m}: {r} but {c} closer"
                            );
                        }
                    }
                    m += 0.25;
                }
            }
        }
        // ties go up: 61 between 60 and 62 in C major
        assert_eq!(quantize(61.0, 0, 1), 62.0);
    }

    #[test]
    fn quant_hz_mode() {
        let x = vec![445.0f32; 4800];
        let y = &run(&mut q(&[(2, 1.0)]), SR, &[Some(&x)], 4800, 1)[0];
        assert!((y[4799] - 440.0).abs() < 0.01, "{}", y[4799]);
        for bad in [0.0f32, -5.0, f32::NAN] {
            let x = vec![bad; 480];
            let y = &run(&mut q(&[(2, 1.0)]), SR, &[Some(&x)], 480, 1)[0];
            assert!(y.iter().all(|v| *v == 0.0), "input {bad}");
        }
    }

    #[test]
    fn quant_control_mode() {
        // Control, root C, C minor, octave 4, range 2
        let cases = [(-1.0f32, 48.0f32), (0.0, 60.0), (1.0, 72.0)];
        for (x, m) in cases {
            let xs = vec![x; 480];
            let y = &run(
                &mut q(&[(0, 1.0), (2, 2.0), (4, 4.0), (5, 2.0)]),
                SR,
                &[Some(&xs)],
                480,
                1,
            )[0];
            assert!((y[479] - hz(m)).abs() < 0.01, "x {x}: {} vs {}", y[479], hz(m));
        }
        // in between: always a scale note
        for k in 0..41 {
            let x = -1.0 + k as f32 * 0.05;
            let xs = vec![x; 480];
            let y = &run(
                &mut q(&[(0, 1.0), (2, 2.0), (4, 4.0), (5, 2.0)]),
                SR,
                &[Some(&xs)],
                480,
                1,
            )[0];
            let m = 69.0 + 12.0 * (y[479] / 440.0).log2();
            assert!(in_scale(m, 0, 2), "x {x} -> midi {m}");
        }
    }

    #[test]
    fn quant_transpose_before_snap() {
        // C major, transpose +1: E4 (64) + 1 = 65 = F4, in scale
        let x = vec![hz(64.0); 480];
        let y = &run(&mut q(&[(2, 1.0), (3, 1.0)]), SR, &[Some(&x)], 480, 1)[0];
        assert!((y[479] - hz(65.0)).abs() < 0.01);
        // C4 + 1 = 61 → snaps to D (ties up), never C#
        let x = vec![hz(60.0); 480];
        let y = &run(&mut q(&[(2, 1.0), (3, 1.0)]), SR, &[Some(&x)], 480, 1)[0];
        assert!((y[479] - hz(62.0)).abs() < 0.01);
    }

    #[test]
    fn quant_hysteresis() {
        // C major: E (64) and F (65) meet at 64.5; wobble ±0.05 semitone around it at 7 Hz for 1 s
        let x: Vec<f32> = (0..48000)
            .map(|i| hz(64.5 + 0.05 * (2.0 * std::f32::consts::PI * 7.0 * i as f32 / SR).sin()))
            .collect();
        let y = &run(&mut q(&[(2, 1.0)]), SR, &[Some(&x)], 48000, 1)[0];
        let changes = (1..y.len()).filter(|&i| (y[i] - y[i - 1]).abs() > 0.5).count();
        assert!(changes <= 1, "{changes} note changes");
    }

    #[test]
    fn quant_scale_switch_crossfades() {
        // steady C#4: Chromatic gives C#, Major gives D; switch at block 20
        let x = vec![hz(61.0); 9600];
        let mut n = q(&[(2, 0.0)]);
        let y = &run_with(&mut n, &ctx(SR), &[Some(&x)], 9600, 1, |b, d| {
            if b == 20 {
                d.set_param(2, 1.0);
            }
        })[0];
        let at = 20 * 128;
        assert!((y[at - 1] - hz(61.0)).abs() < 0.01);
        assert!(
            (y[at + 480] - hz(62.0)).abs() < 0.01,
            "not there after 10 ms: {}",
            y[at + 480]
        );
        for i in at..at + 600 {
            assert!(
                y[i] >= y[i - 1] - 1e-4 && y[i] <= hz(62.0) + 1e-3,
                "not a monotone glide at {i}"
            );
        }
        assert!(max_step(&y[at..at + 600]) < 0.2, "steps {}", max_step(&y[at..at + 600]));
    }
}
