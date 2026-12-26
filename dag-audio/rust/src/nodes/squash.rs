use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_AMOUNT: usize = 0;
pub const P_UP: usize = 1;
pub const P_DOWN: usize = 2;
pub const P_TIME: usize = 3;
/// 4 low, 5 middle, 6 high (dB).
pub const P_LOW: usize = 4;
pub const P_LOW_HZ: usize = 7;
pub const P_HIGH_HZ: usize = 8;
pub const P_WIDTH: usize = 9;
pub const P_LEVEL: usize = 10;

const BANDS: usize = 3;
/// Every band is pulled towards this level (RMS), from above and from below.
const TARGET_DB: [f32; BANDS] = [-21.0, -24.0, -29.0];
/// Up to this much is added to what is quiet, and silence stays silent.
const MAX_UP_DB: f32 = 30.0;
const FLOOR_DB: f32 = -62.0;

#[derive(Clone, Copy, Default)]
struct Split {
    s: [[f32; 2]; 2],
}

impl Split {
    /// Splits x into (low, rest), 12 dB an octave, so that their sum is all-pass: low + rest keeps the level everywhere.
    #[inline]
    fn next(&mut self, x: f32, g: f32) -> (f32, f32) {
        let k = 2.0;
        let a = 1.0 / (1.0 + g * (g + k));
        let s = &mut self.s[0];
        let v3 = x - s[1];
        let v1 = a * s[0] + g * a * v3;
        let v2 = s[1] + g * v1;
        s[0] = flush(2.0 * v1 - s[0]);
        s[1] = flush(2.0 * v2 - s[1]);
        (v2, v2 + k * v1 - x)
    }
}

/// Squash: a stereo compressor in three bands that works both ways: loud parts of a band come down and quiet parts come
/// up, towards one level. Little of it makes a mix dense, a lot of it makes every breath and tail of a synth jump
/// out. Slots: 0 Left, 1 Right. Outputs 0 Left, 1 Right, 2 Mono.
pub struct Squash {
    sr: f32,
    amount: Smoothed,
    up: f32,
    down: f32,
    time: f32,
    band: [Smoothed; BANDS],
    low_hz: f32,
    high_hz: f32,
    width: Smoothed,
    level: Smoothed,
    split: [[Split; 2]; 2],
    power: [f32; BANDS],
    gain_db: [f32; BANDS],
}

impl Squash {
    pub fn new(sr: f32) -> Squash {
        let s = |v: f32| Smoothed::new(sr, 15.0).init(v);
        Squash {
            sr,
            amount: s(0.5),
            up: 0.6,
            down: 0.7,
            time: 1.0,
            band: std::array::from_fn(|_| s(1.0)),
            low_hz: 130.0,
            high_hz: 2600.0,
            width: s(1.0),
            level: s(1.0),
            split: [[Split::default(); 2]; 2],
            power: [0.0; BANDS],
            gain_db: [0.0; BANDS],
        }
    }
}

impl Dsp for Squash {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_AMOUNT => self.amount.set_target(v.clamp(0.0, 1.0)),
            P_UP => self.up = v.clamp(0.0, 1.0),
            P_DOWN => self.down = v.clamp(0.0, 1.0),
            P_TIME => self.time = v.clamp(0.1, 10.0),
            i if (P_LOW..P_LOW + BANDS).contains(&i) => self.band[i - P_LOW].set_target(10f32.powf(v.clamp(-24.0, 12.0) / 20.0)),
            P_LOW_HZ => self.low_hz = v.clamp(40.0, 800.0),
            P_HIGH_HZ => self.high_hz = v.clamp(800.0, 12000.0),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 2.0)),
            P_LEVEL => self.level.set_target(10f32.powf(v.clamp(-24.0, 12.0) / 20.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let tan = |hz: f32| (std::f32::consts::PI * (hz / self.sr).min(0.45)).tan();
        let (g_low, g_high) = (tan(self.low_hz), tan(self.high_hz));
        let pole = |ms: f32| 1.0 - (-1000.0 / (ms * self.time * self.sr)).exp();
        // low notes are slow: their band takes its time, or it would follow the wave itself
        let mean = [pole(22.0), pole(9.0), pole(4.0)];
        let (attack, release) = ([pole(28.0), pole(12.0), pole(5.0)], [pole(170.0), pole(120.0), pole(80.0)]);
        for i in 0..frames {
            let amount = self.amount.next();
            let mut b = [[0.0f32; BANDS]; 2];
            for c in 0..2 {
                let x = if inputs[c][i].is_finite() { inputs[c][i] } else { 0.0 };
                let (low, rest) = self.split[c][0].next(x, g_low);
                let (mid, high) = self.split[c][1].next(rest, g_high);
                b[c] = [low, mid, high];
            }
            let mut y = [0.0f32; 2];
            for n in 0..BANDS {
                let p = 0.5 * (b[0][n] * b[0][n] + b[1][n] * b[1][n]);
                self.power[n] = flush(self.power[n] + mean[n] * (p - self.power[n]));
                // the logarithm every fourth sample is enough
                if i & 3 == 0 {
                    let db = 10.0 * (self.power[n] + 1e-12).log10();
                    let off = TARGET_DB[n] - db;
                    let want = if off < 0.0 {
                        0.85 * self.down * off
                    } else {
                        // fades out towards the floor, so that hiss and silence are left alone
                        let alive = ((db - FLOOR_DB) / 14.0).clamp(0.0, 1.0);
                        (0.7 * self.up * off).min(MAX_UP_DB) * alive
                    };
                    let d = want - self.gain_db[n];
                    self.gain_db[n] += d * (4.0 * if d < 0.0 { attack[n] } else { release[n] }).min(1.0);
                }
                let g = (self.gain_db[n] * amount * 0.166_096_4).exp2() * self.band[n].next();
                y[0] += b[0][n] * g;
                y[1] += b[1][n] * g;
            }
            let (mid, side) = (0.5 * (y[0] + y[1]), 0.5 * (y[0] - y[1]) * self.width.next());
            let level = self.level.next();
            outputs[0][i] = (mid + side) * level;
            outputs[1][i] = (mid - side) * level;
            outputs[2][i] = mid * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    fn through(amount: f32, hz: f32, amp: f32) -> f32 {
        let mut d = Squash::new(SR);
        d.set_param(P_AMOUNT, amount);
        let x = sine(SR, hz, amp, 96000);
        let o = run(&mut d, SR, &[Some(&x), Some(&x)], 96000, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 4.0));
        mag(&o[0][48000..], SR, hz)
    }

    #[test]
    fn at_0_the_bands_add_up_to_the_input() {
        for hz in [50.0, 130.0, 400.0, 2600.0, 9000.0] {
            let g = through(0.0, hz, 0.3) / 0.3;
            assert!((g - 1.0).abs() < 0.03, "{hz} Hz: {g}");
        }
    }

    #[test]
    fn loud_comes_down_quiet_comes_up_and_silence_stays() {
        for hz in [60.0, 600.0, 8000.0] {
            let (loud, quiet) = (through(1.0, hz, 0.7), through(1.0, hz, 0.02));
            assert!(loud < 0.45 && quiet > 0.03, "{hz} Hz: {loud} {quiet}");
        }
        assert!(through(1.0, 600.0, 1e-4) < 2e-4, "a whisper below the floor is left alone");
        let o = run(&mut Squash::new(SR), SR, &[None, None], 4800, 3);
        assert_eq!(rms(&o[0]), 0.0);
    }
}
