use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_DECAY: usize = 0;
pub const P_BRIGHT: usize = 1;
pub const P_POSITION: usize = 2;
pub const P_CTL_AMOUNT: usize = 3;
pub const P_RELEASE: usize = 4;
pub const P_LEVEL: usize = 5;

const MIN_HZ: f32 = 25.0;

/// Pluck: a string after Karplus and Strong. A burst of noise runs round a delay line one period
/// long and loses its highs on every round. Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's
/// 8xx value, brightens the pluck). Velocity also makes a pluck brighter.
pub struct Pluck {
    sr: f32,
    decay: f32,
    bright: f32,
    position: f32,
    ctl_amount: f32,
    release: f32,
    level: Smoothed,
    line: Vec<f32>,
    at: usize,
    /// The burst still to go in, its low-pass and its past (for the pick position's comb).
    burst: usize,
    burst_len: usize,
    soft: f32,
    tone: f32,
    noise: [f32; 256],
    strength: f32,
    damp: f32,
    gate: bool,
    rng: u32,
}

impl Pluck {
    pub fn new(sr: f32) -> Pluck {
        Pluck {
            sr,
            decay: 1.5,
            bright: 0.6,
            position: 0.2,
            ctl_amount: 0.0,
            release: 0.2,
            level: Smoothed::new(sr, 10.0).init(0.7),
            line: vec![0.0; (sr / MIN_HZ) as usize + 8],
            at: 0,
            burst: 0,
            burst_len: 1,
            soft: 0.0,
            tone: 0.5,
            noise: [0.0; 256],
            strength: 0.0,
            damp: 0.0,
            gate: false,
            rng: 0x6C07_8965,
        }
    }
    fn read(&self, back: f32) -> f32 {
        let n = self.line.len();
        let i = back as usize;
        let t = back - i as f32;
        let g = |k: usize| self.line[(self.at + 2 * n - k) % n];
        // cubic, so that the interpolation does not eat the highs of some notes more than of others
        let (a, b, c, d) = (g(i - 1), g(i), g(i + 1), g(i + 2));
        let c1 = 0.5 * (c - a);
        let c2 = a - 2.5 * b + 2.0 * c - 0.5 * d;
        let c3 = 0.5 * (d - a) + 1.5 * (b - c);
        ((c3 * t + c2) * t + c1) * t + b
    }
}

impl Dsp for Pluck {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_DECAY => self.decay = v.clamp(0.05, 10.0),
            P_BRIGHT => self.bright = v.clamp(0.0, 1.0),
            P_POSITION => self.position = v.clamp(0.02, 0.5),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 1.0),
            P_RELEASE => self.release = v.clamp(0.02, 10.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            let hz = if connected[2] { inputs[2][i] } else { 261.625_58 }.clamp(MIN_HZ, 0.2 * self.sr);
            let period = self.sr / hz;
            if g && !self.gate {
                let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                let b = (self.bright * (0.6 + 0.4 * vel) + self.ctl_amount * inputs[3][i]).clamp(0.0, 1.0);
                // the burst's low-pass, 400 Hz (soft thumb) to 16 kHz (hard pick)
                self.soft = 1.0 - (-std::f32::consts::TAU * 400.0 * (b * 5.3).exp2() / self.sr).exp();
                self.burst_len = period.ceil() as usize;
                self.burst = self.burst_len;
                self.strength = vel;
                self.tone = b;
                self.noise = [0.0; 256];
                self.damp = 0.0;
            }
            self.gate = g;
            let mut x = 0.0;
            if self.burst > 0 {
                self.rng ^= self.rng << 13;
                self.rng ^= self.rng >> 17;
                self.rng ^= self.rng << 5;
                let white = (self.rng >> 8) as f32 / (1 << 23) as f32 - 1.0;
                self.damp += self.soft * (white - self.damp);
                let k = self.burst_len - self.burst;
                self.noise[k & 255] = self.damp;
                let back = ((self.position * period) as usize).clamp(1, 255);
                let past = if k >= back { self.noise[(k - back) & 255] } else { 0.0 };
                // quiet when soft otherwise: a narrow band of noise carries less
                x = self.strength * (self.damp - past) * (0.55 / self.soft.sqrt()).min(2.2);
                self.burst -= 1;
            }
            let time = if g { self.decay } else { self.release.min(self.decay) };
            let loss = (0.001f32.ln() / (time * hz)).exp(); // −60 dB after `time`
            // averaging two rounds' neighbours: s = 0.5 is darkest, towards 0 the highs stay
            let s = 0.5 - 0.46 * self.tone;
            let back = period - s - 1.0; // the averaging delays by s samples, and `read(0)` is one sample old
            let y = loss * ((1.0 - s) * self.read(back) + s * self.read(back + 1.0));
            let n = self.line.len();
            let v = flush(y + x);
            self.at = (self.at + 1) % n;
            self.line[self.at] = v;
            outputs[0][i] = v * self.level.next();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn pluck(hz: f32, bright: f32, gate_len: usize, n: usize) -> Vec<f32> {
        let mut d = Pluck::new(SR);
        d.set_param(P_BRIGHT, bright);
        d.set_param(P_DECAY, 3.0);
        let gate: Vec<f32> = (0..n).map(|i| if i < gate_len { 1.0 } else { 0.0 }).collect();
        run(&mut d, SR, &[Some(&gate), None, Some(&vec![hz; n]), None], n, 1).remove(0)
    }

    #[test]
    fn in_tune() {
        for hz in [55.0, 220.0, 440.0, 1046.5, 2093.0] {
            let y = pluck(hz, 0.5, 60000, 60000);
            let x = &y[4000..52000];
            let cents = (-30..=30).map(|c| c as f32).max_by(|a, b| {
                let m = |c: f32| mag(x, SR, hz * (c / 1200.0).exp2());
                m(*a).total_cmp(&m(*b))
            });
            assert!(cents.unwrap().abs() <= 5.0, "{hz} Hz is off by {cents:?} cents");
        }
    }

    #[test]
    fn rings_dies_and_stays_in_bounds() {
        for hz in [30.0, 110.0, 440.0, 1760.0] {
            let y = pluck(hz, 1.0, 24000, 72000);
            assert!(y.iter().all(|v| v.abs() < 2.0));
            let (a, b) = (rms(&y[2000..8000]), rms(&y[64000..]));
            assert!(a > 0.02 && b < 0.01 * a, "{hz}: {a} then {b}");
        }
    }

    #[test]
    fn brightness_adds_highs() {
        let high = |b| {
            let (w, s) = spectrum(&pluck(220.0, b, 30000, 30000), SR);
            let e = |lo: f32, hi: f32| s[(lo / w) as usize..(hi / w) as usize].iter().map(|m| m * m).sum::<f32>();
            e(2000.0, 12000.0) / e(100.0, 2000.0)
        };
        assert!(high(1.0) > 8.0 * high(0.1));
    }
}
