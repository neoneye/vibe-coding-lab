use super::adsr::Adsr;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_DETUNE: usize = 0;
pub const P_SIDES: usize = 1;
pub const P_WIDTH: usize = 2;
pub const P_OCTAVE: usize = 3;
pub const P_CUTOFF: usize = 4;
pub const P_RESONANCE: usize = 5;
pub const P_ENV_AMOUNT: usize = 6;
pub const P_ENV_DECAY: usize = 7;
pub const P_CTL_AMOUNT: usize = 8;
pub const P_DRIVE: usize = 9;
pub const P_GLIDE: usize = 10;
pub const P_ATTACK: usize = 11;
pub const P_LEVEL: usize = 15;

const SAWS: usize = 7;
/// Where the seven saws lie, the middle one in tune: uneven, so that no two beat at the same rate.
const SPREAD: [f32; SAWS] = [0.0, -0.177, 0.181, -0.572, 0.565, -1.0, 0.977];
const PLACE: [f32; SAWS] = [0.0, -0.35, 0.35, 0.7, -0.7, -1.0, 1.0];

/// Sandstorm: the lead of the trance records around 2000. Seven saws a little out of tune with one
/// another, each running freely, the lows under the note taken away so that the beating does not
/// rumble; a second row an octave up; a low-pass with an envelope; an envelope for short, hard notes.
/// Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value, opens the filter).
/// Outputs: 0 left, 1 right, 2 mono.
pub struct Sandstorm {
    sr: f32,
    detune: f32,
    sides: Smoothed,
    width: f32,
    octave: Smoothed,
    cutoff: Smoothed,
    res: Smoothed,
    env_amount: f32,
    env_decay: f32,
    ctl_amount: f32,
    drive: Smoothed,
    glide: f32,
    level: Smoothed,
    env: Adsr,
    hz: f32,
    fall: f32,
    phase: [[f32; SAWS]; 2],
    /// The high-pass under the note, and the low-pass: two stages for each side.
    hp: [[f32; 2]; 2],
    s: [[[f32; 2]; 2]; 2],
}

impl Sandstorm {
    pub fn new(sr: f32) -> Sandstorm {
        let mut rng = 0x2545_F491u32;
        let mut phase = [[0.0; SAWS]; 2];
        for p in phase.iter_mut().flatten() {
            rng = rng.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            *p = (rng >> 8) as f32 / (1 << 24) as f32;
        }
        Sandstorm {
            sr,
            detune: 22.0,
            sides: Smoothed::new(sr, 10.0).init(0.85),
            width: 0.9,
            octave: Smoothed::new(sr, 10.0).init(0.3),
            cutoff: Smoothed::new(sr, 10.0).init(5000.0),
            res: Smoothed::new(sr, 10.0).init(0.15),
            env_amount: 1.0,
            env_decay: 0.25,
            ctl_amount: 0.0,
            drive: Smoothed::new(sr, 10.0).init(1.0),
            glide: 0.0,
            level: Smoothed::new(sr, 10.0).init(0.5),
            env: Adsr::new(sr, 0.002, 0.25, 0.75, 0.12),
            hz: 0.0,
            fall: 0.0,
            phase,
            hp: [[0.0; 2]; 2],
            s: [[[0.0; 2]; 2]; 2],
        }
    }
}

/// A saw from −1 to 1 with its jump rounded over two samples.
#[inline]
fn saw(p: f32, inc: f32) -> f32 {
    let mut y = 2.0 * p - 1.0;
    if p < inc {
        let t = p / inc;
        y -= t + t - t * t - 1.0;
    } else if p > 1.0 - inc {
        let t = (p - 1.0) / inc;
        y -= t * t + t + t + 1.0;
    }
    y
}

fn soft(x: f32) -> f32 {
    x / (1.0 + x.abs())
}

impl Dsp for Sandstorm {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_DETUNE => self.detune = v.clamp(0.0, 100.0),
            P_SIDES => self.sides.set_target(v.clamp(0.0, 1.0)),
            P_WIDTH => self.width = v.clamp(0.0, 1.0),
            P_OCTAVE => self.octave.set_target(v.clamp(0.0, 1.0)),
            P_CUTOFF => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            P_RESONANCE => self.res.set_target(v.clamp(0.0, 1.0)),
            P_ENV_AMOUNT => self.env_amount = v.clamp(0.0, 8.0),
            P_ENV_DECAY => self.env_decay = v.clamp(0.005, 10.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 8.0),
            P_DRIVE => self.drive.set_target((v.clamp(0.0, 36.0) / 20.0 * std::f32::consts::LN_10).exp()),
            P_GLIDE => self.glide = v.clamp(0.0, 2000.0) * 0.001,
            i if (P_ATTACK..P_ATTACK + 4).contains(&i) => self.env.set(i - P_ATTACK, v),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let falling = (0.01f32.ln() / (self.env_decay * self.sr)).exp();
        let slide = if self.glide > 0.0 { 1.0 - (-3.0 / (self.glide * self.sr)).exp() } else { 1.0 };
        let mut tune = [1.0f32; SAWS];
        let mut side = [[1.0f32; 2]; SAWS];
        for u in 0..SAWS {
            tune[u] = (SPREAD[u] * self.detune / 1200.0).exp2();
            let (l, r) = super::space::pan_gains(PLACE[u] * self.width);
            side[u] = [l, r];
        }
        for i in 0..frames {
            let (sides, octave) = (self.sides.next(), self.octave.next());
            let (cutoff, res, drive, level) = (self.cutoff.next(), self.res.next(), self.drive.next(), self.level.next());
            let hz = if connected[2] { inputs[2][i].clamp(1.0, 0.2 * self.sr) } else { 261.625_58 };
            let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
            if self.env.trigger(inputs[0][i], vel) {
                self.fall = 1.0;
                if self.hz == 0.0 {
                    self.hz = hz;
                }
            }
            self.fall = flush(self.fall * falling);
            if self.env.idle() {
                (self.hp, self.s, self.hz) = ([[0.0; 2]; 2], [[[0.0; 2]; 2]; 2], 0.0);
                for o in outputs.iter_mut().take(3) {
                    o[i] = 0.0;
                }
                continue;
            }
            self.hz = if slide >= 1.0 { hz } else { self.hz * (hz / self.hz).powf(slide) };
            let (mut l, mut r) = (0.0f32, 0.0f32);
            for (row, gain) in [(0usize, 1.0f32), (1, octave)] {
                if gain <= 0.0 && row == 1 {
                    continue;
                }
                let base = self.hz * dt * if row == 1 { 2.0 } else { 1.0 };
                for u in 0..SAWS {
                    let inc = (base * tune[u]).min(0.45);
                    let mut p = self.phase[row][u] + inc;
                    if p >= 1.0 {
                        p -= 1.0;
                    }
                    self.phase[row][u] = p;
                    let y = saw(p, inc) * gain * if u == 0 { 1.0 } else { sides };
                    l += y * side[u][0];
                    r += y * side[u][1];
                }
            }
            let norm = 0.62 / (1.0 + 6.0 * sides * sides).sqrt() / (1.0 + octave * octave).sqrt();
            let mut ch = [l * norm, r * norm];
            let ctl = if connected[3] { inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
            let fc = (cutoff * (self.env_amount * self.fall + self.ctl_amount * ctl).exp2()).clamp(20.0, 0.42 * self.sr);
            let g = (std::f32::consts::PI * fc * dt).tan();
            let k = [1.848, 0.765 * (1.0 - 0.94 * res)];
            // nothing under the note: the saws beat there, and that only rumbles
            let low = 1.0 - (-std::f32::consts::TAU * 0.45 * self.hz * dt).exp();
            for (c, x) in ch.iter_mut().enumerate() {
                for h in self.hp[c].iter_mut() {
                    *h = flush(*h + low * (*x - *h));
                    *x -= *h;
                }
                if drive > 1.0 {
                    *x = soft(*x * drive) / drive.powf(0.55);
                }
                for (s, k) in self.s[c].iter_mut().zip(k) {
                    let a = 1.0 / (1.0 + g * (g + k));
                    let v3 = *x - s[1];
                    let v1 = a * s[0] + g * a * v3;
                    let v2 = s[1] + g * v1;
                    s[0] = flush((2.0 * v1 - s[0]).clamp(-6.0, 6.0));
                    s[1] = flush((2.0 * v2 - s[1]).clamp(-6.0, 6.0));
                    *x = v2;
                }
            }
            let amp = self.env.gain() * level;
            outputs[0][i] = ch[0] * amp;
            outputs[1][i] = ch[1] * amp;
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run};

    const SR: f32 = 48000.0;

    fn play(hz: f32, params: &[(usize, f32)], gate: usize, n: usize) -> Vec<Vec<f32>> {
        let mut d = Sandstorm::new(SR);
        for &(p, v) in [(P_CUTOFF, 20000.0), (P_ENV_AMOUNT, 0.0), (P_LEVEL, 1.0), (P_ATTACK + 2, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let g: Vec<f32> = (0..n).map(|i| if i < gate { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), None, Some(&vec![hz; n]), None], n, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 4.0));
        o
    }

    #[test]
    fn one_saw_has_every_overtone_and_seven_spread_round_the_note() {
        // without the sides: a saw, its overtones falling as 1/n, the note itself a little less for the high-pass under it
        let o = play(220.0, &[(P_SIDES, 0.0), (P_OCTAVE, 0.0)], 48000, 48000).remove(2);
        let (a1, a2, a3) = (mag(&o[8000..], SR, 220.0), mag(&o[8000..], SR, 440.0), mag(&o[8000..], SR, 660.0));
        assert!(a1 > 0.1 && (a2 / a1 - 0.57).abs() < 0.12 && (a3 / a1 - 0.39).abs() < 0.1, "{a1} {a2} {a3}");
        // with them: energy beside the note, 25 cents off, where one saw has none
        let beside = |o: &[f32]| mag(&o[8000..], SR, 220.0 * (25.0f32 / 1200.0).exp2());
        let wide = play(220.0, &[(P_DETUNE, 25.0), (P_OCTAVE, 0.0)], 48000, 48000).remove(2);
        assert!(beside(&wide) > 4.0 * beside(&o), "{} {}", beside(&wide), beside(&o));
    }

    #[test]
    fn it_is_wide_has_no_rumble_and_a_short_note_ends() {
        let o = play(110.0, &[(P_DETUNE, 40.0)], 24000, 48000);
        let side: Vec<f32> = o[0].iter().zip(&o[1]).map(|(l, r)| l - r).collect();
        assert!(rms(&side[4000..24000]) > 0.2 * rms(&o[2][4000..24000]), "wide");
        let mono = play(110.0, &[(P_DETUNE, 40.0), (P_WIDTH, 0.0)], 24000, 48000);
        assert!(mono[0][4000..24000].iter().zip(&mono[1][4000..24000]).all(|(l, r)| (l - r).abs() < 1e-5), "mono");
        // the saws beat a few times a second: nothing of that is left at 10 Hz
        assert!(mag(&o[2][4000..24000], SR, 10.0) < 0.02 * mag(&o[2][4000..24000], SR, 110.0), "rumble");
        assert!(rms(&o[2][40000..]) < 1e-4, "{}", rms(&o[2][40000..]));
    }

    #[test]
    fn the_filter_closes_and_the_octave_adds_a_row_above() {
        let open = play(220.0, &[], 24000, 24000).remove(2);
        let shut = play(220.0, &[(P_CUTOFF, 500.0)], 24000, 24000).remove(2);
        let high = |o: &[f32]| mag(&o[8000..], SR, 2200.0);
        assert!(high(&shut) < 0.05 * high(&open), "{} {}", high(&shut), high(&open));
        // an odd overtone of the octave is not an overtone of the note
        let plain = play(220.0, &[(P_SIDES, 0.0), (P_OCTAVE, 0.0)], 24000, 24000).remove(2);
        let both = play(220.0, &[(P_SIDES, 0.0), (P_OCTAVE, 1.0)], 24000, 24000).remove(2);
        let ratio = |o: &[f32]| mag(&o[8000..], SR, 440.0) / mag(&o[8000..], SR, 220.0);
        assert!(ratio(&both) > 1.5 * ratio(&plain), "{} {}", ratio(&both), ratio(&plain));
    }
}
