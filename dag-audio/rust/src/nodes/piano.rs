use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_DECAY: usize = 0;
pub const P_BRIGHT: usize = 1;
pub const P_HARD: usize = 2;
pub const P_STIFF: usize = 3;
pub const P_DETUNE: usize = 4;
pub const P_KNOCK: usize = 5;
pub const P_CTL_AMOUNT: usize = 6;
pub const P_RELEASE: usize = 7;
pub const P_LEVEL: usize = 8;

const PARTIALS: usize = 28;
const STRINGS: usize = 2;

/// Piano: a hammer on two strings. Each overtone of each string is a sine that dies away by itself,
/// the high ones sooner and a little sharp, as stiff strings are; the two strings are a hair out of
/// tune, so the note swells and thins as a piano's does; the hammer is a short knock, harder and
/// brighter the harder the key is hit. The note rings until the key is let go.
/// Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value, a brighter hammer).
pub struct Piano {
    sr: f32,
    decay: f32,
    bright: f32,
    hard: f32,
    stiff: f32,
    detune: f32,
    knock: f32,
    ctl_amount: f32,
    release: f32,
    level: Smoothed,
    /// Each sine as a point that turns: (x, y), its turn (cos, sin) and what it keeps per sample.
    osc: [[[f32; 2]; PARTIALS]; STRINGS],
    turn: [[[f32; 2]; PARTIALS]; STRINGS],
    keep: [[f32; PARTIALS]; STRINGS],
    n: usize,
    /// The damper: 1 while the key is down.
    damp: f32,
    gate: bool,
    /// What still sounded when the next note began, faded out over a few milliseconds.
    last: f32,
    tail: f32,
    thump: f32,
    thump_lp: [f32; 2],
    thump_hz: f32,
    rng: u32,
}

impl Piano {
    pub fn new(sr: f32) -> Piano {
        Piano {
            sr,
            decay: 8.0,
            bright: 0.5,
            hard: 0.6,
            stiff: 0.5,
            detune: 3.0,
            knock: 0.3,
            ctl_amount: 0.0,
            release: 0.25,
            level: Smoothed::new(sr, 10.0).init(0.7),
            osc: [[[0.0; 2]; PARTIALS]; STRINGS],
            turn: [[[1.0, 0.0]; PARTIALS]; STRINGS],
            keep: [[0.0; PARTIALS]; STRINGS],
            n: 0,
            damp: 0.0,
            gate: false,
            last: 0.0,
            tail: 0.0,
            thump: 0.0,
            thump_lp: [0.0; 2],
            thump_hz: 400.0,
            rng: 0x9E37_79B9,
        }
    }

    fn strike(&mut self, hz: f32, vel: f32, ctl: f32) {
        let tau = std::f32::consts::TAU;
        // how bright the hammer is: 0 felt, 1 wood
        let b = (self.bright * (1.0 - self.hard * (1.0 - vel)) + self.ctl_amount * ctl).clamp(0.0, 1.0);
        // stiffness: the overtones of short, thick strings are sharper
        let stiff = 0.00035 * self.stiff * self.stiff * 4.0 * (hz / 261.63).max(0.25).powf(1.4);
        // the hammer leaves out what it cannot follow: above this the overtones fall off steeply
        let top = hz.max(60.0) * (2.5 + 22.0 * b * b);
        // low strings ring longer
        let long = self.decay * (261.63 / hz).clamp(0.12, 8.0).powf(0.55);
        let mut sum = 0.0;
        self.n = 0;
        for k in 0..PARTIALS {
            let no = (k + 1) as f32;
            let f = hz * no * (1.0 + stiff * no * no).sqrt();
            if f > 0.45 * self.sr {
                break;
            }
            self.n = k + 1;
            // struck at an eighth of its length, the string has little of every eighth overtone
            let amp = (std::f32::consts::PI * no / 8.0).sin().abs().max(0.12) / no.powf(1.0 + 0.9 * (1.0 - b)) / (1.0 + (f / top).powi(4)).sqrt();
            sum += amp;
            let t60 = long / (1.0 + 0.32 * (no - 1.0) + 0.02 * (no - 1.0) * (no - 1.0)) / (1.0 + (f / 5000.0).powi(2));
            for s in 0..STRINGS {
                // the second string: a little sharp, a little shorter-lived, and it starts the other way round
                let off = if s == 0 { -0.5 } else { 0.5 } * self.detune * (1.0 + 0.08 * no);
                let w = tau * f * (off / 1200.0).exp2() / self.sr;
                self.turn[s][k] = [w.cos(), w.sin()];
                self.keep[s][k] = (0.001f32.ln() / (t60.max(0.02) * if s == 0 { 1.0 } else { 0.55 } * self.sr)).exp();
                // each begins at zero, so that the stroke itself does not click
                self.osc[s][k] = [if s == 0 { amp } else { 0.7 * amp }, 0.0];
            }
        }
        let norm = vel * (0.35 + 0.65 * vel) * 0.55 / sum.max(1e-6);
        for s in 0..STRINGS {
            for k in 0..self.n {
                self.osc[s][k][0] *= norm;
            }
        }
        self.thump = self.knock * vel * vel * 0.5;
        self.thump_hz = (2.5 * hz).clamp(150.0, 1800.0) * (1.0 + b);
        self.damp = 1.0;
    }
}

impl Dsp for Piano {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_DECAY => self.decay = v.clamp(0.2, 30.0),
            P_BRIGHT => self.bright = v.clamp(0.0, 1.0),
            P_HARD => self.hard = v.clamp(0.0, 1.0),
            P_STIFF => self.stiff = v.clamp(0.0, 1.0),
            P_DETUNE => self.detune = v.clamp(0.0, 30.0),
            P_KNOCK => self.knock = v.clamp(0.0, 1.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 1.0),
            P_RELEASE => self.release = v.clamp(0.02, 10.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let damper = (0.001f32.ln() / (self.release * self.sr)).exp();
        let fade = (0.001f32.ln() / (0.006 * self.sr)).exp();
        let knock = (0.001f32.ln() / (0.03 * self.sr)).exp();
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            if g && !self.gate {
                let hz = if connected[2] { inputs[2][i] } else { 261.625_58 }.clamp(20.0, 0.2 * self.sr);
                let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                let ctl = if connected[3] { inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
                self.tail = self.last;
                self.strike(hz, vel, ctl);
            }
            self.gate = g;
            if !g {
                self.damp *= damper;
            }
            let level = self.level.next();
            if self.damp < 1e-5 && self.tail.abs() < 1e-6 {
                (self.damp, self.n, self.last, self.tail, self.thump) = (0.0, 0, 0.0, 0.0, 0.0);
                outputs[0][i] = 0.0;
                continue;
            }
            let mut y = 0.0;
            for s in 0..STRINGS {
                for k in 0..self.n {
                    let [x0, y0] = self.osc[s][k];
                    let ([c, si], keep) = (self.turn[s][k], self.keep[s][k]);
                    let (x1, y1) = (keep * (c * x0 - si * y0), keep * (si * x0 + c * y0));
                    self.osc[s][k] = [flush(x1), flush(y1)];
                    y += y1;
                }
            }
            // the hammer's knock: noise through a low-pass, gone in a few hundredths of a second
            if self.thump > 1e-5 {
                self.rng ^= self.rng << 13;
                self.rng ^= self.rng >> 17;
                self.rng ^= self.rng << 5;
                let white = self.rng as i32 as f32 / 2_147_483_648.0;
                let a = 1.0 - (-std::f32::consts::TAU * self.thump_hz / self.sr).exp();
                self.thump_lp[0] += a * (white * self.thump - self.thump_lp[0]);
                self.thump_lp[1] += a * (self.thump_lp[0] - self.thump_lp[1]);
                self.thump *= knock;
                y += self.thump_lp[1];
            }
            y *= self.damp;
            self.last = y;
            self.tail = flush(self.tail * fade);
            outputs[0][i] = (y + self.tail) * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, max_step, rms, run};

    const SR: f32 = 48000.0;

    fn play(hz: f32, vel: f32, params: &[(usize, f32)], gate: usize, n: usize) -> Vec<f32> {
        let mut d = Piano::new(SR);
        for &(p, v) in [(P_LEVEL, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let g: Vec<f32> = (0..n).map(|i| if i < gate { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), Some(&vec![vel; n]), Some(&vec![hz; n]), None], n, 1).remove(0);
        assert!(o.iter().all(|v| v.is_finite() && v.abs() < 2.0));
        o
    }

    #[test]
    fn a_note_is_in_tune_dies_away_and_stops_when_the_key_is_let_go() {
        let n = 96000;
        let o = play(220.0, 1.0, &[(P_KNOCK, 0.0)], n, n);
        let at = |x: &[f32]| (2100..2300).max_by(|&a, &b| mag(x, SR, a as f32 * 0.1).total_cmp(&mag(x, SR, b as f32 * 0.1))).unwrap() as f32 * 0.1;
        assert!((at(&o[2000..26000]) - 220.0).abs() < 1.0, "{}", at(&o[2000..26000]));
        assert!(rms(&o[..12000]) > 0.05 && rms(&o[72000..]) < 0.6 * rms(&o[..12000]) && rms(&o[72000..]) > 0.01, "{} {}", rms(&o[..12000]), rms(&o[72000..]));
        // the high overtones go first
        let ratio = |x: &[f32]| mag(x, SR, 1320.0) / mag(x, SR, 220.0);
        assert!(ratio(&o[72000..]) < 0.5 * ratio(&o[..12000]), "{} {}", ratio(&o[72000..]), ratio(&o[..12000]));
        let short = play(220.0, 1.0, &[], 12000, n);
        assert!(rms(&short[48000..]) < 1e-3, "{}", rms(&short[48000..]));
    }

    #[test]
    fn a_hard_stroke_is_brighter_and_stiff_strings_are_sharp_above() {
        let n = 24000;
        let ratio = |x: &[f32]| (5..12).map(|k| mag(&x[..12000], SR, 220.0 * k as f32)).sum::<f32>() / mag(&x[..12000], SR, 220.0);
        let (soft, hard) = (play(220.0, 0.2, &[(P_KNOCK, 0.0), (P_STIFF, 0.0)], n, n), play(220.0, 1.0, &[(P_KNOCK, 0.0), (P_STIFF, 0.0)], n, n));
        assert!(ratio(&hard) > 1.5 * ratio(&soft) && rms(&hard) > 2.0 * rms(&soft), "{} {}", ratio(&hard), ratio(&soft));
        // the tenth overtone of a stiff string lies above ten times the note
        let stiff = play(220.0, 1.0, &[(P_KNOCK, 0.0), (P_STIFF, 1.0), (P_DETUNE, 0.0), (P_BRIGHT, 1.0)], n, n);
        let top = (2200..2330).max_by(|&a, &b| mag(&stiff[..12000], SR, a as f32).total_cmp(&mag(&stiff[..12000], SR, b as f32))).unwrap();
        assert!(top > 2215, "{top}");
    }

    #[test]
    fn two_strings_beat_and_a_new_note_over_an_old_one_does_not_click() {
        // 12 cents apart at 220 Hz: the loudness comes and goes every two thirds of a second
        let n = 96000;
        let o = play(220.0, 1.0, &[(P_KNOCK, 0.0), (P_DETUNE, 12.0), (P_DECAY, 30.0)], n, n);
        let parts: Vec<f32> = (0..16).map(|k| rms(&o[k * 6000..(k + 1) * 6000])).collect();
        assert!((1..15).any(|k| parts[k] < 0.8 * parts[k - 1] && parts[k] < 0.8 * parts[k + 1]), "{parts:?}");
        let mut d = Piano::new(SR);
        d.set_param(P_KNOCK, 0.0);
        let g: Vec<f32> = (0..24000).map(|i| if i % 6000 < 5990 { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), None, Some(&vec![110.0; 24000]), None], 24000, 1).remove(0);
        assert!(max_step(&o) < 0.12, "{}", max_step(&o));
    }
}
