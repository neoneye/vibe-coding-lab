use super::adsr::Adsr;
use crate::node::{Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_RATIO: usize = 0;
pub const P_INDEX: usize = 1;
pub const P_INDEX_DECAY: usize = 2;
pub const P_INDEX_SUSTAIN: usize = 3;
pub const P_FEEDBACK: usize = 4;
pub const P_CTL_AMOUNT: usize = 5;
pub const P_OCTAVE: usize = 6;
pub const P_SUB: usize = 7;
/// 8 attack, 9 decay, 10 sustain, 11 release.
pub const P_ATTACK: usize = 8;
pub const P_LEVEL: usize = 12;

/// FM Voice: one sine bends the phase of another. The modulator runs at `ratio` times the note, its
/// depth (the index) starts high and falls to a share of itself, and it can feed back into itself
/// towards a saw and then noise. Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value,
/// adds to the index), 4 Index mod (adds Control amount × its value).
pub struct Fm {
    sr: f32,
    ratio: f32,
    index: Smoothed,
    index_decay: f32,
    index_sustain: f32,
    feedback: Smoothed,
    ctl_amount: f32,
    octave: f32,
    sub: Smoothed,
    env: Adsr,
    level: Smoothed,
    /// The falling part of the index, 1 at the note's start.
    drop: f32,
    carrier: f32,
    modulator: f32,
    low: f32,
    last: [f32; 2],
}

#[inline]
fn sin1(p: f32) -> f32 {
    (p * std::f32::consts::TAU).sin()
}

impl Fm {
    pub fn new(sr: f32) -> Fm {
        Fm {
            sr,
            ratio: 1.0,
            index: Smoothed::new(sr, 10.0).init(3.0),
            index_decay: 0.3,
            index_sustain: 0.2,
            feedback: Smoothed::new(sr, 10.0).init(0.0),
            ctl_amount: 0.0,
            octave: 1.0,
            sub: Smoothed::new(sr, 10.0).init(0.0),
            env: Adsr::new(sr, 0.002, 0.5, 0.5, 0.2),
            level: Smoothed::new(sr, 10.0).init(0.5),
            drop: 0.0,
            carrier: 0.0,
            modulator: 0.0,
            low: 0.0,
            last: [0.0; 2],
        }
    }
}

impl Dsp for Fm {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_RATIO => self.ratio = v.clamp(0.1, 16.0),
            P_INDEX => self.index.set_target(v.clamp(0.0, 16.0)),
            P_INDEX_DECAY => self.index_decay = v.clamp(0.001, 5.0),
            P_INDEX_SUSTAIN => self.index_sustain = v.clamp(0.0, 1.0),
            P_FEEDBACK => self.feedback.set_target(v.clamp(0.0, 1.0)),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 16.0),
            P_OCTAVE => self.octave = v.round().clamp(-4.0, 4.0).exp2(),
            P_SUB => self.sub.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            i if (P_ATTACK..P_ATTACK + 4).contains(&i) => self.env.set(i - P_ATTACK, v),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let fall = (0.01f32.ln() / (self.index_decay * self.sr)).exp();
        for i in 0..frames {
            let (index, fb, sub, level) = (self.index.next(), self.feedback.next(), self.sub.next(), self.level.next());
            let vel = if connected[1] { inputs[1][i] } else { 1.0 };
            let hz = if connected[2] { inputs[2][i] } else { 261.625_58 } * self.octave;
            if self.env.trigger(inputs[0][i], vel) {
                self.drop = 1.0;
                if self.env.level() < 0.01 {
                    // every struck note alike; a note over a ringing one runs on, without a click
                    self.carrier = 0.0;
                    self.modulator = 0.0;
                    self.low = 0.0;
                    self.last = [0.0; 2];
                }
            }
            if self.env.idle() {
                outputs[0][i] = 0.0;
                continue;
            }
            self.drop *= fall;
            let f = (hz / self.sr).clamp(0.0, 0.45);
            let fm = f * self.ratio;
            // Sidebands reach about (index + 1.5) modulator steps from the carrier: the index is held
            // below what would fold over the top.
            let room = if fm > 0.0 { ((0.46 - f) / fm - 1.5).max(0.0) } else { 0.0 };
            let ctl = inputs[3][i] + inputs[4][i];
            let shape = self.index_sustain + (1.0 - self.index_sustain) * self.drop;
            let idx = (index * shape + self.ctl_amount * ctl).clamp(0.0, room.min(24.0));
            let m = sin1(self.modulator + fb * 0.12 * (self.last[0] + self.last[1]));
            self.last = [m, self.last[0]];
            let y = sin1(self.carrier + idx / std::f32::consts::TAU * m) + sub * sin1(self.low);
            self.carrier = (self.carrier + f).fract();
            self.modulator = (self.modulator + fm).fract();
            self.low = (self.low + 0.5 * f).fract();
            outputs[0][i] = y * self.env.gain() * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn held(set: &[(usize, f32)], hz: f32) -> Vec<f32> {
        let mut d = Fm::new(SR);
        for &(i, v) in [(P_INDEX_SUSTAIN, 1.0), (10, 1.0), (P_LEVEL, 1.0)].iter().chain(set) {
            d.set_param(i, v);
        }
        let n = 48000;
        run(&mut d, SR, &[Some(&vec![1.0; n]), None, Some(&vec![hz; n]), None, None], n, 1).remove(0)
    }

    #[test]
    fn sidebands_follow_the_bessel_functions() {
        let y = held(&[(P_INDEX, 1.5), (P_RATIO, 2.0)], 1000.0);
        // J0(1.5) = 0.5118 at the carrier; at 3 kHz J1, at 5 kHz J2, folded ones add: 1−2 → −1, 1−4 → −3 kHz
        let (j0, j1, j2) = (0.5118, 0.5579, 0.2321);
        assert!((mag(&y[4800..], SR, 1000.0) - (j0 + j1)).abs() < 0.01);
        assert!((mag(&y[4800..], SR, 3000.0) - (j1 - j2)).abs() < 0.01, "{}", mag(&y[4800..], SR, 3000.0));
    }

    #[test]
    fn high_notes_do_not_fold_over() {
        let y = held(&[(P_INDEX, 16.0), (P_RATIO, 3.5)], 2093.0);
        let (w, s) = spectrum(&y[8000..], SR);
        // 2093 Hz and steps of 7325.5 Hz: everything else is alias
        let peak = s.iter().cloned().fold(0.0, f32::max);
        for (i, m) in s.iter().enumerate().take((20000.0 / w) as usize) {
            let f = i as f32 * w;
            let near = (-4..4).any(|k| ((2093.0 + k as f32 * 7325.5).abs() - f).abs() < 40.0);
            assert!(near || *m < 0.03 * peak, "{f} Hz {m} of {peak}");
        }
    }

    #[test]
    fn index_falls_and_the_note_ends() {
        let mut d = Fm::new(SR);
        for (i, v) in [(P_INDEX, 8.0), (P_INDEX_DECAY, 0.2), (P_INDEX_SUSTAIN, 0.0), (10, 1.0)] {
            d.set_param(i, v);
        }
        let n = 72000;
        let gate: Vec<f32> = (0..n).map(|i| if i < 36000 { 1.0 } else { 0.0 }).collect();
        let y = run(&mut d, SR, &[Some(&gate), None, Some(&vec![220.0; n]), None, None], n, 1).remove(0);
        let edge = |x: &[f32]| rms(&x.windows(2).map(|w| w[1] - w[0]).collect::<Vec<_>>());
        assert!(edge(&y[200..1200]) > 2.0 * edge(&y[24000..25000]));
        assert!(y[64000..].iter().all(|&v| v == 0.0));
    }
}
