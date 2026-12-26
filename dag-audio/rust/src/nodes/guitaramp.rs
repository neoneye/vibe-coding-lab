use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_GAIN: usize = 0;
pub const P_TIGHT: usize = 1;
pub const P_BASS: usize = 2;
pub const P_MID: usize = 3;
pub const P_TREBLE: usize = 4;
pub const P_PRESENCE: usize = 5;
pub const P_CABINET: usize = 6;
pub const P_LEVEL: usize = 7;

const OS: usize = 4;
const TAPS: usize = 64;
const PER: usize = TAPS / OS;

#[derive(Clone, Copy, Default)]
struct Biquad {
    b: [f32; 3],
    a: [f32; 2],
    z: [f32; 2],
}

impl Biquad {
    fn run(&mut self, x: f32) -> f32 {
        let y = self.b[0] * x + self.z[0];
        self.z[0] = flush(self.b[1] * x - self.a[0] * y + self.z[1]);
        self.z[1] = flush(self.b[2] * x - self.a[1] * y);
        y
    }
    fn set(&mut self, b: [f32; 3], a: [f32; 3]) {
        self.b = [b[0] / a[0], b[1] / a[0], b[2] / a[0]];
        self.a = [a[1] / a[0], a[2] / a[0]];
    }
    /// After the Audio EQ Cookbook: 0 low-pass, 1 high-pass, 2 peak, 3 low shelf, 4 high shelf.
    fn design(&mut self, kind: u32, sr: f32, hz: f32, q: f32, db: f32) {
        let w = std::f32::consts::TAU * (hz / sr).min(0.45);
        let (c, s) = (w.cos(), w.sin());
        let alpha = s / (2.0 * q);
        let g = 10f32.powf(db / 40.0);
        match kind {
            0 => self.set([(1.0 - c) / 2.0, 1.0 - c, (1.0 - c) / 2.0], [1.0 + alpha, -2.0 * c, 1.0 - alpha]),
            1 => self.set([(1.0 + c) / 2.0, -(1.0 + c), (1.0 + c) / 2.0], [1.0 + alpha, -2.0 * c, 1.0 - alpha]),
            2 => self.set([1.0 + alpha * g, -2.0 * c, 1.0 - alpha * g], [1.0 + alpha / g, -2.0 * c, 1.0 - alpha / g]),
            _ => {
                let r = 2.0 * g.sqrt() * alpha;
                let k = if kind == 3 { 1.0 } else { -1.0 };
                self.set(
                    [g * ((g + 1.0) - k * (g - 1.0) * c + r), k * 2.0 * g * ((g - 1.0) - k * (g + 1.0) * c), g * ((g + 1.0) - k * (g - 1.0) * c - r)],
                    [(g + 1.0) + k * (g - 1.0) * c + r, -k * 2.0 * ((g - 1.0) + k * (g + 1.0) * c), (g + 1.0) + k * (g - 1.0) * c - r],
                );
            }
        }
    }
}

/// Guitar Amp: what a guitar is plugged into. The lows are thinned before the valves so that chords stay
/// apart (Tight), two valve stages one after the other clip the sound (Gain), four times oversampled; then
/// the tone knobs, and a speaker in a box: nothing under 80 Hz, a hump where the box rings, a peak where
/// the cone breaks up (Presence) and nothing much above 5 kHz. With Cabinet at 0 the speaker is left out.
pub struct GuitarAmp {
    sr: f32,
    gain: Smoothed,
    tight: f32,
    bass: f32,
    mid: f32,
    treble: f32,
    presence: f32,
    cabinet: Smoothed,
    level: Smoothed,
    dirty: bool,
    fir: [f32; TAPS],
    /// The last PER samples that came in, and the last TAPS oversampled ones that go out, newest first in turn.
    past_in: [f32; PER],
    in_at: usize,
    past_out: [f32; 2 * TAPS],
    out_at: usize,
    /// One-pole filters: the high-pass before the valves, between them a high-pass and a low-pass.
    pre_hp: f32,
    mid_hp: f32,
    mid_lp: f32,
    tone: [Biquad; 3],
    box_: [Biquad; 5],
}

impl GuitarAmp {
    pub fn new(sr: f32) -> GuitarAmp {
        // a windowed sinc that passes what the page's rate can hold and stops what lies above it
        let mut fir = [0.0f32; TAPS];
        let mid = (TAPS - 1) as f64 / 2.0;
        let fc = 0.45 / OS as f64;
        let mut sum = 0.0;
        for (i, h) in fir.iter_mut().enumerate() {
            let t = i as f64 - mid;
            let sinc = if t.abs() < 1e-9 { 2.0 * fc } else { (std::f64::consts::TAU * fc * t).sin() / (std::f64::consts::PI * t) };
            let x = std::f64::consts::TAU * i as f64 / (TAPS - 1) as f64;
            let win = 0.42 - 0.5 * x.cos() + 0.08 * (2.0 * x).cos();
            *h = (sinc * win) as f32;
            sum += sinc * win;
        }
        for h in fir.iter_mut() {
            *h /= sum as f32;
        }
        GuitarAmp {
            sr,
            gain: Smoothed::new(sr, 20.0).init(30.0),
            tight: 120.0,
            bass: 0.5,
            mid: 0.5,
            treble: 0.5,
            presence: 0.5,
            cabinet: Smoothed::new(sr, 20.0).init(1.0),
            level: Smoothed::new(sr, 10.0).init(0.5),
            dirty: true,
            fir,
            past_in: [0.0; PER],
            in_at: 0,
            past_out: [0.0; 2 * TAPS],
            out_at: 0,
            pre_hp: 0.0,
            mid_hp: 0.0,
            mid_lp: 0.0,
            tone: [Biquad::default(); 3],
            box_: [Biquad::default(); 5],
        }
    }

    fn design(&mut self) {
        let sr = self.sr;
        self.tone[0].design(3, sr, 110.0, 0.7, 24.0 * (self.bass - 0.5));
        self.tone[1].design(2, sr, 650.0, 0.7, 24.0 * (self.mid - 0.5));
        self.tone[2].design(4, sr, 3200.0, 0.7, 24.0 * (self.treble - 0.5));
        self.box_[0].design(1, sr, 80.0, 0.9, 0.0);
        self.box_[1].design(2, sr, 115.0, 1.4, 4.0);
        self.box_[2].design(2, sr, 2600.0, 1.3, 10.0 * self.presence);
        self.box_[3].design(0, sr, 4800.0, 0.9, 0.0);
        self.box_[4].design(0, sr, 5600.0, 0.6, 0.0);
        self.dirty = false;
    }
}

/// A valve: soft above, an earlier and lower ceiling below, so it adds even overtones too.
#[inline]
fn valve(x: f32) -> f32 {
    if x >= 0.0 {
        x.tanh()
    } else {
        (1.5 * x).tanh() / 1.5
    }
}

impl Dsp for GuitarAmp {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_GAIN => self.gain.set_target(v.clamp(0.0, 60.0)),
            P_TIGHT => self.tight = v.clamp(20.0, 1000.0),
            P_BASS => (self.bass, self.dirty) = (v.clamp(0.0, 1.0), true),
            P_MID => (self.mid, self.dirty) = (v.clamp(0.0, 1.0), true),
            P_TREBLE => (self.treble, self.dirty) = (v.clamp(0.0, 1.0), true),
            P_PRESENCE => (self.presence, self.dirty) = (v.clamp(0.0, 1.0), true),
            P_CABINET => self.cabinet.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        if self.dirty {
            self.design();
        }
        let fast = self.sr * OS as f32;
        let tight = 1.0 - (-std::f32::consts::TAU * self.tight / self.sr).exp();
        let hp = 1.0 - (-std::f32::consts::TAU * 30.0 / fast).exp();
        let lp = 1.0 - (-std::f32::consts::TAU * 7000.0 / fast).exp();
        for i in 0..frames {
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            self.pre_hp = flush(self.pre_hp + tight * (x - self.pre_hp));
            let db = self.gain.next();
            // most of the gain before the first valve, the rest before the second
            let (g1, g2) = (10f32.powf(0.6 * db / 20.0), 10f32.powf(0.4 * db / 20.0));
            self.in_at = (self.in_at + PER - 1) % PER;
            self.past_in[self.in_at] = x - self.pre_hp;
            for p in 0..OS {
                let mut u = 0.0;
                for k in 0..PER {
                    u += self.fir[p + OS * k] * self.past_in[(self.in_at + k) % PER];
                }
                let v = valve(g1 * OS as f32 * u);
                self.mid_hp = flush(self.mid_hp + hp * (v - self.mid_hp));
                self.mid_lp = flush(self.mid_lp + lp * (v - self.mid_hp - self.mid_lp));
                let w = (g2 * self.mid_lp).tanh();
                self.out_at = (self.out_at + TAPS - 1) % TAPS;
                self.past_out[self.out_at] = w;
                self.past_out[self.out_at + TAPS] = w;
            }
            let mut y = 0.0;
            for k in 0..TAPS {
                y += self.fir[k] * self.past_out[self.out_at + k];
            }
            for b in self.tone.iter_mut() {
                y = b.run(y);
            }
            let mut boxed = y;
            for b in self.box_.iter_mut() {
                boxed = b.run(boxed);
            }
            let c = self.cabinet.next();
            outputs[0][i] = (y + c * (boxed - y)) * self.level.next();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    fn amp(x: &[f32], params: &[(usize, f32)]) -> Vec<f32> {
        let mut d = GuitarAmp::new(SR);
        for &(p, v) in [(P_LEVEL, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let o = run(&mut d, SR, &[Some(x)], x.len(), 1).remove(0);
        assert!(o.iter().all(|v| v.is_finite() && v.abs() < 8.0));
        o[x.len() / 2..].to_vec()
    }

    #[test]
    fn with_no_gain_and_no_speaker_it_is_the_sound_that_came_in() {
        let x = sine(SR, 1000.0, 0.05, 24000);
        let o = amp(&x, &[(P_GAIN, 0.0), (P_CABINET, 0.0), (P_TIGHT, 20.0)]);
        assert!((rms(&o) / rms(&x) - 1.0).abs() < 0.05, "{}", rms(&o) / rms(&x));
        assert!(mag(&o, SR, 3000.0) < 0.01 * mag(&o, SR, 1000.0));
    }

    #[test]
    fn gain_adds_overtones_and_keeps_within_bounds() {
        let x = sine(SR, 220.0, 0.2, 24000);
        let over = |g: f32| {
            let o = amp(&x, &[(P_GAIN, g), (P_CABINET, 0.0)]);
            ((2..9).map(|k| mag(&o, SR, 220.0 * k as f32)).sum::<f32>() / mag(&o, SR, 220.0), o.iter().fold(0.0f32, |m, v| m.max(v.abs())))
        };
        let ((clean, _), (crunch, _), (lead, top)) = (over(0.0), over(20.0), over(50.0));
        assert!(crunch > 5.0 * clean && lead > 1.3 * crunch, "{clean} {crunch} {lead}");
        assert!(top < 1.6, "{top}");
        // the even overtones are there: the valve is not the same up and down
        let o = amp(&x, &[(P_GAIN, 20.0), (P_CABINET, 0.0)]);
        assert!(mag(&o, SR, 440.0) > 0.02 * mag(&o, SR, 220.0), "{}", mag(&o, SR, 440.0) / mag(&o, SR, 220.0));
    }

    #[test]
    fn a_high_note_driven_hard_does_not_fold_back_as_notes_that_are_not_there() {
        // 5 kHz clipped: its overtones lie at 10, 15, 20 kHz; folded back, the fifth (25 kHz) would land on 23 kHz and the seventh on 13 kHz
        let x = sine(SR, 5000.0, 0.5, 24000);
        let o = amp(&x, &[(P_GAIN, 40.0), (P_CABINET, 0.0)]);
        for f in [13000.0, 3000.0, 7000.0, 1000.0] {
            assert!(mag(&o, SR, f) < 0.01 * mag(&o, SR, 5000.0), "{f}: {}", mag(&o, SR, f) / mag(&o, SR, 5000.0));
        }
    }

    #[test]
    fn the_speaker_takes_the_fizz_and_the_knobs_turn_what_they_say() {
        let x: Vec<f32> = sine(SR, 110.0, 0.3, 24000);
        let fizz = |o: &[f32]| (60..90).map(|k| mag(o, SR, 110.0 * k as f32)).sum::<f32>() / mag(o, SR, 330.0);
        let (bare, boxed) = (amp(&x, &[(P_GAIN, 40.0), (P_CABINET, 0.0)]), amp(&x, &[(P_GAIN, 40.0)]));
        assert!(fizz(&boxed) < 0.25 * fizz(&bare), "{} {}", fizz(&boxed), fizz(&bare));
        let knob = |p: usize, f: f32| {
            let x = sine(SR, f, 0.02, 24000);
            let at = |v: f32| rms(&amp(&x, &[(P_GAIN, 0.0), (P_CABINET, 0.0), (P_TIGHT, 20.0), (p, v)]));
            at(1.0) / at(0.0)
        };
        assert!(knob(P_BASS, 60.0) > 6.0 && knob(P_MID, 650.0) > 6.0 && knob(P_TREBLE, 8000.0) > 6.0, "{} {} {}", knob(P_BASS, 60.0), knob(P_MID, 650.0), knob(P_TREBLE, 8000.0));
        assert!(knob(P_BASS, 3000.0) < 1.3 && knob(P_TREBLE, 100.0) < 1.3);
        // Tight thins the lows before the valves
        let low = sine(SR, 60.0, 0.02, 24000);
        let at = |t: f32| rms(&amp(&low, &[(P_GAIN, 0.0), (P_CABINET, 0.0), (P_TIGHT, t)]));
        assert!(at(600.0) < 0.2 * at(20.0), "{} {}", at(600.0), at(20.0));
    }
}
