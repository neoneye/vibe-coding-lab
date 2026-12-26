use super::ensemble::read;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_TUNE: usize = 0;
pub const P_FEEDBACK: usize = 1;
pub const P_DAMP: usize = 2;
pub const P_RATE: usize = 3;
pub const P_DEPTH: usize = 4;
pub const P_SPREAD: usize = 5;
pub const P_MIX: usize = 6;

const LOWEST_HZ: f32 = 12.0;

/// Comb: a delay as short as one period of a note, fed back into itself. Tuned by a note it makes drums ring like a
/// string or a pipe; with a slow sweep and no note it is a flanger. Negative feedback leaves the odd harmonics only.
/// Left and right are tuned apart by Spread and swept in opposite phase. Slots: 0 Audio, 1 Pitch (Tune when empty).
/// Outputs 0 Left, 1 Right, 2 Mono.
pub struct Comb {
    sr: f32,
    tune: Smoothed,
    feedback: Smoothed,
    damp: f32,
    rate: f32,
    depth: Smoothed,
    spread: Smoothed,
    mix: Smoothed,
    buf: [Vec<f32>; 2],
    w: usize,
    lp: [f32; 2],
    dc: [[f32; 2]; 2],
    phase: f32,
    glide: f32,
}

impl Comb {
    pub fn new(sr: f32) -> Comb {
        let len = ((sr / LOWEST_HZ) as usize * 2 + 16).next_power_of_two();
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        Comb {
            sr,
            tune: s(110.0),
            feedback: s(0.7),
            damp: 6000.0,
            rate: 0.2,
            depth: s(0.0),
            spread: s(6.0),
            mix: s(0.5),
            buf: [vec![0.0; len], vec![0.0; len]],
            w: 0,
            lp: [0.0; 2],
            dc: [[0.0; 2]; 2],
            phase: 0.0,
            glide: 0.0,
        }
    }
}

#[inline]
fn soft(x: f32) -> f32 {
    let x = x.clamp(-3.0, 3.0);
    x * (27.0 + x * x) / (27.0 + 9.0 * x * x)
}

impl Dsp for Comb {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_TUNE => self.tune.set_target(v.clamp(20.0, 5000.0)),
            P_FEEDBACK => self.feedback.set_target(v.clamp(-0.99, 0.99)),
            P_DAMP => self.damp = v.clamp(200.0, 20000.0),
            P_RATE => self.rate = v.clamp(0.01, 20.0),
            P_DEPTH => self.depth.set_target(v.clamp(0.0, 3.0)),
            P_SPREAD => self.spread.set_target(v.clamp(0.0, 100.0)),
            P_MIX => self.mix.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let mask = self.buf[0].len() - 1;
        let lp = 1.0 - (-std::f32::consts::TAU * (self.damp / self.sr).min(0.45)).exp();
        // the loop's low-pass is late by about this much, which would flatten the note
        let late = (1.0 - lp) / lp;
        let glide = 1.0 - (-1.0 / (0.006 * self.sr)).exp();
        for i in 0..frames {
            let x = inputs[0][i];
            let x = if x.is_finite() { x } else { 0.0 };
            let tune = self.tune.next();
            let hz = if connected[1] && inputs[1][i] >= LOWEST_HZ { inputs[1][i] } else if connected[1] && self.glide > 0.0 { self.glide } else { tune };
            self.glide = if self.glide == 0.0 { hz } else { self.glide + (hz - self.glide) * glide };
            self.phase = (self.phase + self.rate / self.sr).fract();
            let sweep = self.depth.next() * (std::f32::consts::TAU * self.phase).sin();
            let (fb, spread, mix) = (self.feedback.next(), self.spread.next() / 2400.0, self.mix.next());
            self.w = (self.w + 1) & mask;
            let mut out = [0.0; 2];
            for c in 0..2 {
                let s = if c == 0 { sweep - spread } else { -sweep + spread };
                let f = (self.glide * s.exp2()).clamp(LOWEST_HZ, self.sr * 0.2);
                let d = (self.sr / f - late).clamp(2.0, mask as f32 - 8.0);
                // what is written now is one sample old when it is read
                let y = read(&self.buf[c], self.w, d.max(2.0));
                self.lp[c] = flush(self.lp[c] + lp * (y - self.lp[c]));
                let back = self.lp[c];
                // no DC round the loop
                let v = back - self.dc[c][0] + 0.9995 * self.dc[c][1];
                self.dc[c] = [back, flush(v)];
                self.buf[c][self.w] = flush(soft((x + fb * v) * 0.5) * 2.0);
                out[c] = x + mix * (self.buf[c][self.w] * (1.0 - 0.45 * fb.abs()) + back * (1.0 - fb.abs()) - x);
            }
            outputs[0][i] = out[0];
            outputs[1][i] = out[1];
            outputs[2][i] = 0.5 * (out[0] + out[1]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run};

    const SR: f32 = 48000.0;

    fn click(set: &[(usize, f32)], pitch: Option<f32>) -> Vec<Vec<f32>> {
        let mut d = Comb::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let mut x = vec![0.0; 48000];
        x[100] = 1.0;
        let p = pitch.map(|h| vec![h; 48000]);
        run(&mut d, SR, &[Some(&x), p.as_deref()], x.len(), 3)
    }
    /// Period in samples by the best match of the sound with itself.
    fn period(x: &[f32], lo: usize, hi: usize) -> usize {
        (lo..hi).max_by(|&a, &b| {
            let c = |d: usize| x[4000..20000].iter().zip(&x[4000 + d..20000 + d]).map(|(p, q)| p * q).sum::<f32>();
            c(a).partial_cmp(&c(b)).unwrap()
        }).unwrap()
    }

    #[test]
    fn rings_at_the_note_or_its_own_tuning() {
        let set = [(P_FEEDBACK, 0.97), (P_SPREAD, 0.0), (P_MIX, 1.0), (P_DAMP, 5000.0), (P_TUNE, 200.0)];
        let o = click(&set, None);
        assert!((period(&o[0], 150, 330) as f32 - 240.0).abs() <= 2.0, "{}", period(&o[0], 150, 330));
        let o = click(&set, Some(300.0));
        assert!((period(&o[0], 110, 200) as f32 - 160.0).abs() <= 2.0, "{}", period(&o[0], 110, 200));
        assert!(rms(&o[0][40000..]) < 0.5 * rms(&o[0][2000..8000]));
    }

    #[test]
    fn stays_bounded_and_sweeps() {
        let mut d = Comb::new(SR);
        for (i, v) in [(P_FEEDBACK, 0.99), (P_DEPTH, 3.0), (P_RATE, 5.0), (P_MIX, 1.0), (P_DAMP, 20000.0), (P_SPREAD, 100.0)] {
            d.set_param(i, v);
        }
        let x: Vec<f32> = (0..96000).map(|i| (i as f32 * 0.05).sin()).collect();
        let o = run(&mut d, SR, &[Some(&x), None], x.len(), 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 8.0));
        let z = click(&[(P_MIX, 0.0)], None);
        assert!((z[0][100] - 1.0).abs() < 1e-5 && rms(&z[0][200..]) < 1e-6);
    }
}
