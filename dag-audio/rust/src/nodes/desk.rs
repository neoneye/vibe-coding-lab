use super::space::pan_gains;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const CHANNELS: usize = 8;
/// 0..8 levels, 8..16 pans.
pub const P_LEVEL: usize = 0;
pub const P_PAN: usize = 8;
pub const P_GLUE: usize = 16;
pub const P_WIDTH: usize = 17;
pub const P_VOLUME: usize = 18;

const FADE_IN_MS: f32 = 20.0;
/// Peaks bend over from here towards just under the limiter's ceiling, so the limiter rarely has to duck.
const KNEE: f32 = 0.62;
const TOP: f32 = 0.885;
/// Width leaves everything below this alone.
const BASS_HZ: f32 = 140.0;

/// Desk: a mixer for eight mono or stereo signals that plays on the speakers, as an Output does. Glue
/// is a slow compressor on the sum, the same for both sides; Width scales what differs between them.
/// Slots: left and right of eight channels (a mono source feeds both). Outputs 0 Left, 1 Right.
pub struct Desk {
    sr: f32,
    level: [Smoothed; CHANNELS],
    pan: [[Smoothed; 2]; CHANNELS],
    glue: f32,
    width: Smoothed,
    volume: Smoothed,
    fade: f32,
    side_low: f32,
    det_low: [f32; 2],
    power: f32,
    red: f32,
}

impl Desk {
    pub fn new(sr: f32) -> Desk {
        Desk {
            sr,
            level: std::array::from_fn(|_| Smoothed::new(sr, 10.0).init(1.0)),
            pan: std::array::from_fn(|_| std::array::from_fn(|_| Smoothed::new(sr, 10.0).init(1.0))),
            glue: 0.3,
            width: Smoothed::new(sr, 10.0).init(1.0),
            volume: Smoothed::new(sr, 10.0).init(0.7),
            fade: 0.0,
            side_low: 0.0,
            det_low: [0.0; 2],
            power: 0.0,
            red: 0.0,
        }
    }
}

#[inline]
fn round_off(x: f32) -> f32 {
    let a = x.abs();
    if a <= KNEE {
        return x;
    }
    let room = TOP - KNEE;
    (KNEE + room * ((a - KNEE) / room).tanh()).copysign(x)
}

impl Dsp for Desk {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            i if i < P_PAN => self.level[i].set_target(v.clamp(0.0, 2.0)),
            i if i < P_GLUE => {
                let (l, r) = pan_gains(v);
                self.pan[i - P_PAN][0].set_target(l);
                self.pan[i - P_PAN][1].set_target(r);
            }
            P_GLUE => self.glue = v.clamp(0.0, 1.0),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 2.0)),
            P_VOLUME => self.volume.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let pole = |ms: f32| 1.0 - (-1000.0 / (ms * self.sr)).exp();
        let lp = |hz: f32| 1.0 - (-std::f32::consts::TAU * hz / self.sr).exp();
        let (bass, det, mean, attack, release) = (lp(BASS_HZ), lp(90.0), pole(12.0), pole(18.0), pole(160.0));
        // dB of RMS where it begins, and what it takes off above; a loud mix keeps its level
        let (threshold, slope) = (-14.0 - 10.0 * self.glue, 0.6 * self.glue);
        let makeup = slope * (-12.0 - threshold);
        for i in 0..frames {
            let (mut l, mut r) = (0.0, 0.0);
            for c in 0..CHANNELS {
                let g = self.level[c].next();
                l += g * self.pan[c][0].next() * inputs[2 * c][i];
                r += g * self.pan[c][1].next() * inputs[2 * c + 1][i];
            }
            if !(l.is_finite() && r.is_finite()) {
                l = 0.0;
                r = 0.0;
            }
            let (mid, mut side) = (0.5 * (l + r), 0.5 * (l - r));
            self.side_low = flush(self.side_low + bass * (side - self.side_low));
            side = self.side_low + (side - self.side_low) * self.width.next();
            l = mid + side;
            r = mid - side;
            // the kick's lowest part does not push the rest down
            let mut p = 0.0;
            for (c, x) in [l, r].into_iter().enumerate() {
                self.det_low[c] = flush(self.det_low[c] + det * (x - self.det_low[c]));
                p += (x - self.det_low[c]) * (x - self.det_low[c]);
            }
            self.power = flush(self.power + mean * (0.5 * p - self.power));
            let over = 10.0 * (self.power + 1e-9).log10() - threshold;
            let want = slope * over.max(0.0);
            self.red += (want - self.red) * if want > self.red { attack } else { release };
            let gain = 10f32.powf((makeup - self.red) * 0.05);
            self.fade = (self.fade + 1000.0 / (FADE_IN_MS * self.sr)).min(1.0);
            let g = gain * self.volume.next() * self.fade;
            outputs[0][i] = round_off(l * g);
            outputs[1][i] = round_off(r * g);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    fn one(set: &[(usize, f32)], l: &[f32], r: &[f32]) -> Vec<Vec<f32>> {
        let mut d = Desk::new(SR);
        for &(i, v) in [(P_VOLUME, 1.0), (P_GLUE, 0.0)].iter().chain(set) {
            d.set_param(i, v);
        }
        let mut ins = vec![None; 16];
        ins[0] = Some(l);
        ins[1] = Some(r);
        run(&mut d, SR, &ins, l.len(), 2)
    }

    #[test]
    fn middle_is_unchanged_and_pan_moves_it() {
        let x = sine(SR, 1000.0, 0.3, 24000);
        let o = one(&[], &x, &x);
        assert!((mag(&o[0][8000..], SR, 1000.0) - 0.3).abs() < 0.002);
        assert_eq!(o[0], o[1]);
        let o = one(&[(P_PAN, 1.0)], &x, &x);
        assert!(rms(&o[0]) < 1e-6 && rms(&o[1]) > 0.28);
    }

    #[test]
    fn width_spares_the_bass_and_peaks_round_off() {
        let (a, z) = (sine(SR, 2000.0, 0.3, 48000), vec![0.0; 48000]);
        let o = one(&[(P_WIDTH, 0.0)], &a, &z);
        assert!((rms(&o[0][9000..]) / rms(&o[1][9000..]) - 1.0).abs() < 0.2, "one side becomes both");
        let hot = sine(SR, 100.0, 4.0, 48000);
        let o = one(&[], &hot, &hot);
        let top = o[0].iter().fold(0.0f32, |m, v| m.max(v.abs()));
        assert!(top > 0.8 && top <= TOP, "{top}");
    }

    #[test]
    fn glue_evens_out_levels() {
        let level = |amp: f32, glue: f32| {
            let x = sine(SR, 1000.0, amp, 96000);
            rms(&one(&[(P_GLUE, glue)], &x, &x)[0][48000..])
        };
        assert!((level(0.5, 0.0) / level(0.1, 0.0) - 5.0).abs() < 0.05);
        assert!(level(0.5, 1.0) / level(0.1, 1.0) < 3.0);
    }
}
