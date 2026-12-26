use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_TUNE: usize = 0;
pub const P_BEND: usize = 1;
pub const P_BEND_TIME: usize = 2;
pub const P_BODY: usize = 3;
pub const P_HOLD: usize = 4;
pub const P_DECAY: usize = 5;
pub const P_FOLD: usize = 6;
pub const P_RATIO: usize = 7;
pub const P_FM: usize = 8;
pub const P_NOISE: usize = 9;
pub const P_METAL: usize = 10;
pub const P_COLOUR: usize = 11;
pub const P_RESONANCE: usize = 12;
pub const P_FILTER: usize = 13;
pub const P_NOISE_DECAY: usize = 14;
pub const P_CLICK: usize = 15;
pub const P_BURSTS: usize = 16;
pub const P_SPACING: usize = 17;
pub const P_DRIVE: usize = 18;
pub const P_CTL_AMOUNT: usize = 19;
pub const P_LEVEL: usize = 20;

/// Squares that beat against each other like the metal sounds of old drum machines (ratios to the first).
const METAL: [f32; 6] = [1.0, 1.4471, 1.6170, 1.9265, 2.5028, 2.6637];
const METAL_HZ: f32 = 317.0;
const SLIP_S: f32 = 0.0015;

/// Drum Synth: one hit out of a sine whose pitch falls (with a second sine bending its phase, and a wave folder) and a
/// filtered noise that can turn into a cluster of squares, each with a decay of its own; a click at the start, and
/// noise bursts before the last one, as in a clap. Slots: 0 Gate, 1 Velocity, 2 Pitch (C4 plays it as tuned),
/// 3 Control (bends the pitch up).
pub struct Hit {
    sr: f32,
    tune: Smoothed,
    bend: f32,
    bend_time: f32,
    body: Smoothed,
    hold: f32,
    decay: f32,
    fold: Smoothed,
    ratio: f32,
    fm: f32,
    noise: Smoothed,
    metal: Smoothed,
    colour: Smoothed,
    res: f32,
    filter: u32,
    noise_decay: f32,
    click: f32,
    bursts: u32,
    spacing: f32,
    drive: Smoothed,
    ctl_amount: f32,
    level: Smoothed,
    gate: bool,
    vel: f32,
    /// Seconds since the hit; negative before the first one.
    age: f32,
    phase: f32,
    mod_phase: f32,
    cluster: [f32; 6],
    ic: [f32; 2],
    rng: u32,
    last: f32,
    slip: f32,
}

impl Hit {
    pub fn new(sr: f32) -> Hit {
        let s = |v: f32| Smoothed::new(sr, 5.0).init(v);
        Hit {
            sr,
            tune: s(55.0),
            bend: 2.0,
            bend_time: 0.04,
            body: s(1.0),
            hold: 0.02,
            decay: 0.3,
            fold: s(0.0),
            ratio: 1.6,
            fm: 0.0,
            noise: s(0.0),
            metal: s(0.0),
            colour: s(4000.0),
            res: 0.2,
            filter: 1,
            noise_decay: 0.12,
            click: 0.3,
            bursts: 1,
            spacing: 0.011,
            drive: s(1.0),
            ctl_amount: 0.0,
            level: s(0.8),
            gate: false,
            vel: 1.0,
            age: -1.0,
            phase: 0.0,
            mod_phase: 0.0,
            cluster: [0.0; 6],
            ic: [0.0; 2],
            rng: 0x2545_F491,
            last: 0.0,
            slip: 0.0,
        }
    }
}

#[inline]
fn soft(x: f32) -> f32 {
    let x = x.clamp(-3.0, 3.0);
    x * (27.0 + x * x) / (27.0 + 9.0 * x * x)
}

/// A fall of 60 dB in `t` seconds.
#[inline]
fn fall(age: f32, t: f32) -> f32 {
    if age <= 0.0 {
        1.0
    } else {
        (-6.9078 * age / t).exp()
    }
}

impl Dsp for Hit {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_TUNE => self.tune.set_target(v.clamp(20.0, 4000.0)),
            P_BEND => self.bend = v.clamp(0.0, 6.0),
            P_BEND_TIME => self.bend_time = v.clamp(0.002, 2.0),
            P_BODY => self.body.set_target(v.clamp(0.0, 1.0)),
            P_HOLD => self.hold = v.clamp(0.0, 0.5),
            P_DECAY => self.decay = v.clamp(0.01, 6.0),
            P_FOLD => self.fold.set_target(v.clamp(0.0, 1.0)),
            P_RATIO => self.ratio = v.clamp(0.1, 16.0),
            P_FM => self.fm = v.clamp(0.0, 12.0),
            P_NOISE => self.noise.set_target(v.clamp(0.0, 1.0)),
            P_METAL => self.metal.set_target(v.clamp(0.0, 1.0)),
            P_COLOUR => self.colour.set_target(v.clamp(60.0, 18000.0)),
            P_RESONANCE => self.res = v.clamp(0.0, 1.0),
            P_FILTER => self.filter = v.round().clamp(0.0, 2.0) as u32,
            P_NOISE_DECAY => self.noise_decay = v.clamp(0.005, 6.0),
            P_CLICK => self.click = v.clamp(0.0, 1.0),
            P_BURSTS => self.bursts = v.round().clamp(1.0, 8.0) as u32,
            P_SPACING => self.spacing = v.clamp(1.0, 100.0) * 0.001,
            P_DRIVE => self.drive.set_target(10f32.powf(v.clamp(0.0, 36.0) / 20.0)),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 4.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let cap = 0.45 * self.sr;
        let slip_keep = (-dt / SLIP_S).exp();
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            if g && !self.gate {
                self.vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.age = 0.0;
                self.phase = 0.0;
                self.mod_phase = 0.0;
                // what still rings goes out in a moment instead of stopping dead
                self.slip += self.last;
            }
            self.gate = g;
            let (tune, body, fold, noise) = (self.tune.next(), self.body.next(), self.fold.next(), self.noise.next());
            let (metal, colour, drive, level) = (self.metal.next(), self.colour.next(), self.drive.next(), self.level.next());
            if self.age < 0.0 {
                outputs[0][i] = 0.0;
                continue;
            }
            let t = self.age;
            self.age += dt;
            let note = if connected[2] && inputs[2][i] > 0.0 { inputs[2][i] / 261.625_58 } else { 1.0 };
            let up = if self.ctl_amount > 0.0 { self.ctl_amount * inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
            let hz = (tune * note * (up + self.bend * (-t / self.bend_time).exp()).exp2()).min(cap);
            // body
            let eb = fall(t - self.hold, self.decay);
            let mut x = 0.0;
            if body > 0.0 && eb > 1e-5 {
                self.phase = (self.phase + hz * dt).fract();
                self.mod_phase = (self.mod_phase + (hz * self.ratio).min(cap) * dt).fract();
                let m = self.fm * (0.3 + 0.7 * self.vel) * eb * eb;
                let s = (std::f32::consts::TAU * self.phase + m * (std::f32::consts::TAU * self.mod_phase).sin()).sin();
                // the folder: the wave is pushed past 1 and comes back
                let s = if fold > 0.0 { let k = 1.0 + 4.0 * fold * (0.3 + 0.7 * eb); (std::f32::consts::FRAC_PI_2 * k * s).sin() * fold + s * (1.0 - fold) } else { s };
                x += body * eb * s;
            }
            // noise: the bursts, then the tail
            let en = {
                let last = (self.bursts - 1) as f32 * self.spacing;
                if t < last {
                    let k = (t / self.spacing).fract();
                    (-5.0 * k).exp()
                } else {
                    fall(t - last, self.noise_decay)
                }
            };
            self.rng ^= self.rng << 13;
            self.rng ^= self.rng >> 17;
            self.rng ^= self.rng << 5;
            let white = self.rng as i32 as f32 / 2_147_483_648.0;
            if noise > 0.0 && en > 1e-5 {
                let mut n = white;
                if metal > 0.0 {
                    let mut c = 0.0;
                    let base = METAL_HZ * note * tune / 55.0 * up.exp2();
                    for (p, r) in self.cluster.iter_mut().zip(METAL) {
                        *p = (*p + (base * r).min(cap) * dt).fract();
                        c += if *p < 0.5 { 1.0 } else { -1.0 };
                    }
                    n += metal * (0.45 * c - n);
                }
                // harder hits are brighter
                let g1 = (std::f32::consts::PI * (colour * (0.6 + 0.4 * self.vel)).min(cap) * dt).tan();
                let k = 2.0 - 1.9 * self.res;
                let a1 = 1.0 / (1.0 + g1 * (g1 + k));
                let v3 = n - self.ic[1];
                let v1 = a1 * (self.ic[0] + g1 * v3);
                let v2 = self.ic[1] + g1 * v1;
                self.ic = [flush(2.0 * v1 - self.ic[0]), flush(2.0 * v2 - self.ic[1])];
                let f = match self.filter {
                    0 => v2,
                    1 => k.max(0.5) * v1,
                    _ => n - k * v1 - v2,
                };
                x += noise * en * f;
            }
            if self.click > 0.0 && t < 0.012 {
                x += self.click * (-t / 0.0012).exp() * (0.6 * white + 0.8 * (1.0 - t / 0.0006).max(0.0));
            }
            // louder into the curve, and back by less than that
            let y = if drive > 1.0 { soft(x * drive) / soft(drive.min(3.0)) * 0.9 } else { x };
            self.slip *= slip_keep;
            let out = y * self.vel * level;
            self.last = out + self.slip;
            outputs[0][i] = flush(self.last);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run};

    const SR: f32 = 48000.0;

    fn hit(set: &[(usize, f32)], secs: f32, pitch: f32) -> Vec<f32> {
        let mut d = Hit::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let n = (secs * SR) as usize;
        let gate: Vec<f32> = (0..n).map(|i| if i < 2000 { 1.0 } else { 0.0 }).collect();
        let p = vec![pitch; n];
        run(&mut d, SR, &[Some(&gate), None, Some(&p), None], n, 1).remove(0)
    }
    fn hz(x: &[f32]) -> f32 {
        let ups: Vec<usize> = (1..x.len()).filter(|&i| x[i - 1] < 0.0 && x[i] >= 0.0).collect();
        SR * (ups.len() - 1) as f32 / (ups[ups.len() - 1] - ups[0]) as f32
    }

    #[test]
    fn falls_to_its_pitch_and_follows_the_note() {
        let set = [(P_TUNE, 80.0), (P_BEND, 3.0), (P_BEND_TIME, 0.02), (P_DECAY, 3.0), (P_CLICK, 0.0)];
        let x = hit(&set, 1.0, 261.625_58);
        assert!(hz(&x[0..700]) > 200.0, "starts high: {}", hz(&x[0..700]));
        assert!((hz(&x[12000..40000]) - 80.0).abs() < 1.0);
        let y = hit(&set, 1.0, 523.251_16);
        assert!((hz(&y[12000..40000]) - 160.0).abs() < 2.0);
    }

    #[test]
    fn noise_goes_through_its_filter_and_claps_in_bursts() {
        let low = hit(&[(P_BODY, 0.0), (P_NOISE, 1.0), (P_FILTER, 0.0), (P_COLOUR, 300.0), (P_NOISE_DECAY, 2.0), (P_CLICK, 0.0)], 0.5, 261.6);
        let high = hit(&[(P_BODY, 0.0), (P_NOISE, 1.0), (P_FILTER, 2.0), (P_COLOUR, 8000.0), (P_NOISE_DECAY, 2.0), (P_CLICK, 0.0)], 0.5, 261.6);
        let rough = |x: &[f32]| rms(&x.windows(2).map(|w| w[1] - w[0]).collect::<Vec<_>>()) / rms(x);
        assert!(rough(&high) > 10.0 * rough(&low));
        let clap = hit(&[(P_BODY, 0.0), (P_NOISE, 1.0), (P_BURSTS, 4.0), (P_SPACING, 12.0), (P_NOISE_DECAY, 0.1), (P_CLICK, 0.0)], 0.3, 261.6);
        let at = |ms: f32| rms(&clap[(ms * 48.0) as usize..((ms + 2.0) * 48.0) as usize]);
        for k in 1..4 {
            assert!(at(12.0 * k as f32) > 4.0 * at(12.0 * k as f32 - 2.5), "burst {k}");
        }
    }

    #[test]
    fn bounded_and_clean_at_the_extremes() {
        let all = [(P_TUNE, 4000.0), (P_BEND, 6.0), (P_FOLD, 1.0), (P_FM, 12.0), (P_RATIO, 16.0), (P_NOISE, 1.0), (P_METAL, 1.0), (P_RESONANCE, 1.0), (P_DRIVE, 36.0), (P_DECAY, 6.0), (P_NOISE_DECAY, 6.0), (P_CLICK, 1.0), (P_LEVEL, 1.0)];
        let x = hit(&all, 1.0, 1000.0);
        assert!(x.iter().all(|v| v.is_finite() && v.abs() < 2.5));
        // a hit on top of a ringing one does not jump
        let mut d = Hit::new(SR);
        for (i, v) in [(P_DECAY, 6.0), (P_BEND, 0.0), (P_CLICK, 0.0)] {
            d.set_param(i, v);
        }
        let gate: Vec<f32> = (0..9600).map(|i| if i % 4701 < 2000 { 1.0 } else { 0.0 }).collect();
        let y = run(&mut d, SR, &[Some(&gate), None, None, None], gate.len(), 1).remove(0);
        let jump = y[4600..4800].windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max);
        assert!(jump < 0.03, "{jump}");
    }
}
