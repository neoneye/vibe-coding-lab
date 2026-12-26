use super::delay::SYNC_BEATS;
use super::ensemble::read;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const SOURCES: usize = 4;
/// 0..4 levels, 4..8 pans.
pub const P_LEVEL: usize = 0;
pub const P_PAN: usize = 4;
pub const P_SYNC: usize = 8;
pub const P_TEMPO: usize = 9;
pub const P_FEEDBACK: usize = 10;
pub const P_ECHO: usize = 11;
pub const P_SIZE: usize = 12;
pub const P_TONE: usize = 13;
pub const P_REVERB: usize = 14;

const LINES: usize = 8;
/// Loop lengths in samples at 48 kHz, primes spread over an octave and a half.
const LENGTHS: [f32; LINES] = [1433.0, 1777.0, 2131.0, 2503.0, 2903.0, 3307.0, 3761.0, 4217.0];
/// The input smears through these first, so that a hit comes back as a wash and not as a rattle.
const SMEAR: [[f32; 4]; 2] = [[229.0, 173.0, 613.0, 449.0], [241.0, 163.0, 587.0, 467.0]];
const MAX_ECHO_S: f32 = 6.0;
/// Echo and hall are cut below this: low notes keep the middle to themselves.
const LOW_CUT_HZ: f32 = 190.0;

/// Where a mono or stereo source lands: 1 in both ears in the middle, √2 in one at the side.
#[inline]
pub(crate) fn pan_gains(pan: f32) -> (f32, f32) {
    let a = (pan.clamp(-1.0, 1.0) + 1.0) * std::f32::consts::FRAC_PI_4;
    (std::f32::consts::SQRT_2 * a.cos(), std::f32::consts::SQRT_2 * a.sin())
}

struct Ring {
    buf: Vec<f32>,
    w: usize,
}

impl Ring {
    fn new(len: usize) -> Ring {
        Ring { buf: vec![0.0; (len + 8).next_power_of_two()], w: 0 }
    }
    #[inline]
    fn push(&mut self, x: f32) {
        self.w = (self.w + 1) & (self.buf.len() - 1);
        self.buf[self.w] = flush(x);
    }
    /// `d` samples before the last one pushed.
    #[inline]
    fn back(&self, d: usize) -> f32 {
        self.buf[self.w.wrapping_sub(d) & (self.buf.len() - 1)]
    }
    #[inline]
    fn read(&self, d: f32) -> f32 {
        read(&self.buf, self.w, d.max(2.0))
    }
}

/// Space: mixes up to four signals, sends them through an echo that bounces from side to side and
/// both through a stereo hall. Slots: left and right of four sources (a mono source feeds both).
/// Outputs 0 Left, 1 Right, 2 Mono.
pub struct Space {
    sr: f32,
    level: [Smoothed; SOURCES],
    pan: [[Smoothed; 2]; SOURCES],
    sync: usize,
    tempo: f32,
    time: Smoothed,
    feedback: Smoothed,
    echo: Smoothed,
    reverb: Smoothed,
    tone: f32,
    size: f32,
    echo_l: Ring,
    echo_r: Ring,
    echo_lp: [f32; 2],
    echo_hp: [f32; 2],
    smear: [[Ring; 4]; 2],
    lines: [Ring; LINES],
    damp: [f32; LINES],
    wet_hp: [f32; 2],
    phase: f32,
}

impl Space {
    pub fn new(sr: f32) -> Space {
        let k = sr / 48000.0;
        let mut s = Space {
            sr,
            level: std::array::from_fn(|_| Smoothed::new(sr, 10.0).init(1.0)),
            pan: std::array::from_fn(|_| std::array::from_fn(|_| Smoothed::new(sr, 10.0).init(1.0))),
            sync: 6,
            tempo: 120.0,
            time: Smoothed::new(sr, 60.0).init(0.375 * sr),
            feedback: Smoothed::new(sr, 10.0).init(0.4),
            echo: Smoothed::new(sr, 10.0).init(0.25),
            reverb: Smoothed::new(sr, 10.0).init(0.25),
            tone: 5000.0,
            size: 0.5,
            echo_l: Ring::new((MAX_ECHO_S * sr) as usize),
            echo_r: Ring::new((MAX_ECHO_S * sr) as usize),
            echo_lp: [0.0; 2],
            echo_hp: [0.0; 2],
            smear: std::array::from_fn(|c| std::array::from_fn(|i| Ring::new((SMEAR[c][i] * k) as usize))),
            lines: std::array::from_fn(|i| Ring::new((LENGTHS[i] * k) as usize + 64)),
            damp: [0.0; LINES],
            wet_hp: [0.0; 2],
            phase: 0.0,
        };
        s.retime();
        s
    }
    fn retime(&mut self) {
        let beats = SYNC_BEATS[self.sync];
        self.time.set_target((beats * 60.0 / self.tempo).clamp(0.001, MAX_ECHO_S) * self.sr);
    }
}

impl Dsp for Space {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            i if i < P_PAN => self.level[i].set_target(v.clamp(0.0, 2.0)),
            i if i < P_SYNC => {
                let (l, r) = pan_gains(v);
                self.pan[i - P_PAN][0].set_target(l);
                self.pan[i - P_PAN][1].set_target(r);
            }
            P_SYNC => {
                self.sync = v.round().clamp(1.0, (SYNC_BEATS.len() - 1) as f32) as usize;
                self.retime();
            }
            P_TEMPO => {
                self.tempo = v.clamp(40.0, 300.0);
                self.retime();
            }
            P_FEEDBACK => self.feedback.set_target(v.clamp(0.0, 0.95)),
            P_ECHO => self.echo.set_target(v.clamp(0.0, 1.0)),
            P_SIZE => self.size = v.clamp(0.0, 1.0),
            P_TONE => self.tone = v.clamp(500.0, 20000.0),
            P_REVERB => self.reverb.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let k = self.sr / 48000.0;
        let pole = |hz: f32| 1.0 - (-std::f32::consts::TAU * (hz / self.sr).min(0.45)).exp();
        let (lp, hp) = (pole(self.tone), pole(LOW_CUT_HZ));
        // 0.4 s to 12.8 s until a sound in the hall has fallen by 60 dB
        let rt = 0.4 * (5.0 * self.size).exp2();
        let keep: [f32; LINES] = std::array::from_fn(|i| 10f32.powf(-3.0 * LENGTHS[i] / 48000.0 / rt));
        for i in 0..frames {
            let (mut l, mut r) = (0.0, 0.0);
            for s in 0..SOURCES {
                let g = self.level[s].next();
                l += g * self.pan[s][0].next() * inputs[2 * s][i];
                r += g * self.pan[s][1].next() * inputs[2 * s + 1][i];
            }
            if !(l.is_finite() && r.is_finite()) {
                l = 0.0;
                r = 0.0;
            }
            // echo: into the left, across to the right, back to the left
            let (time, fb) = (self.time.next(), self.feedback.next());
            let mut e = [self.echo_l.read(time - 1.0), self.echo_r.read(time - 1.0)];
            for (c, x) in e.iter_mut().enumerate() {
                self.echo_lp[c] = flush(self.echo_lp[c] + lp * (*x - self.echo_lp[c]));
                self.echo_hp[c] = flush(self.echo_hp[c] + hp * (self.echo_lp[c] - self.echo_hp[c]));
                *x = self.echo_lp[c] - self.echo_hp[c];
            }
            let into = 0.5 * (l + r);
            self.echo_l.push(into + fb * e[1]);
            self.echo_r.push(e[0]);
            let echo = self.echo.next();
            let (el, er) = (e[0] * echo, e[1] * echo);
            // hall
            let mut d = [l + el, r + er];
            for (c, x) in d.iter_mut().enumerate() {
                for (n, a) in self.smear[c].iter_mut().enumerate() {
                    let g = if n < 2 { 0.72 } else { 0.6 };
                    let late = a.back((SMEAR[c][n] * k) as usize);
                    let v = *x - g * late;
                    a.push(v);
                    *x = late + g * v;
                }
            }
            self.phase = (self.phase + 0.31 / self.sr).fract();
            let turn = (self.phase * std::f32::consts::TAU).sin_cos();
            let wob = [turn.0, -turn.1, turn.1, -turn.0];
            let mut v = [0.0f32; LINES];
            for (n, y) in v.iter_mut().enumerate() {
                let len = LENGTHS[n] * k;
                // half of the lines breathe, so that no tone of the hall stands still
                let x = if n % 2 == 0 { self.lines[n].read(len + 9.0 * k * wob[n / 2]) } else { self.lines[n].back(len as usize) };
                self.damp[n] = flush(self.damp[n] + lp * (x * keep[n] - self.damp[n]));
                *y = self.damp[n];
            }
            let wl = v[0] - v[2] + v[4] - v[6] + 0.5 * (v[1] - v[7]);
            let wr = v[1] - v[3] + v[5] - v[7] + 0.5 * (v[0] - v[6]);
            // Hadamard matrix of order 8
            for step in [1usize, 2, 4] {
                for n in 0..LINES {
                    if n & step == 0 {
                        let (a, b) = (v[n], v[n + step]);
                        v[n] = a + b;
                        v[n + step] = a - b;
                    }
                }
            }
            for (n, line) in self.lines.iter_mut().enumerate() {
                let sign = if n & 2 == 0 { 0.4 } else { -0.4 };
                line.push(v[n] * 0.353_553_4 + sign * d[n % 2]);
            }
            let wet = self.reverb.next();
            let mut out = [l + el, r + er];
            for (c, (o, w)) in out.iter_mut().zip([wl, wr]).enumerate() {
                self.wet_hp[c] = flush(self.wet_hp[c] + hp * (w - self.wet_hp[c]));
                *o += wet * 0.8 * (w - self.wet_hp[c]);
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

    /// A short 1 kHz blip into source 1, both sides.
    fn blip(set: &[(usize, f32)], secs: f32) -> Vec<Vec<f32>> {
        let mut d = Space::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let n = (secs * SR) as usize;
        let x: Vec<f32> = (0..n).map(|i| if i < 480 { 0.5 * (i as f32 * 0.1309).sin() } else { 0.0 }).collect();
        run(&mut d, SR, &[Some(&x), Some(&x), None, None, None, None, None, None], n, 3)
    }

    #[test]
    fn echo_bounces_left_then_right() {
        let o = blip(&[(P_SYNC, 5.0), (P_TEMPO, 120.0), (P_REVERB, 0.0), (P_ECHO, 1.0), (P_FEEDBACK, 0.5)], 1.2);
        let at = |c: usize, t: f32| rms(&o[c][(t * SR) as usize..((t + 0.02) * SR) as usize]);
        assert!(at(0, 0.25) > 0.05 && at(1, 0.25) < 1e-4, "first left {} {}", at(0, 0.25), at(1, 0.25));
        assert!(at(1, 0.5) > 0.05 && at(0, 0.5) < 1e-3, "then right {} {}", at(1, 0.5), at(0, 0.5));
        assert!((at(0, 0.75) / at(0, 0.25) - 0.5).abs() < 0.12, "then left again, quieter");
    }

    #[test]
    fn hall_decays_in_its_time_and_is_wide() {
        // size 0.5: 2.26 s for 60 dB
        let o = blip(&[(P_ECHO, 0.0), (P_REVERB, 1.0), (P_SIZE, 0.5), (P_TONE, 20000.0)], 4.0);
        let db = |c: usize, t: f32| 20.0 * rms(&o[c][(t * SR) as usize..((t + 0.2) * SR) as usize]).log10();
        let fall = db(0, 0.5) - db(0, 1.5);
        assert!((fall - 60.0 / 2.26).abs() < 5.0, "{fall} dB in a second");
        let (l, r) = (&o[0][24000..72000], &o[1][24000..72000]);
        let dot: f32 = l.iter().zip(r).map(|(a, b)| a * b).sum::<f32>() / (rms(l) * rms(r) * l.len() as f32);
        assert!(dot.abs() < 0.35, "correlation {dot}");
    }

    #[test]
    fn stays_bounded_at_the_extremes_and_pans() {
        let mut d = Space::new(SR);
        for (i, v) in [(P_FEEDBACK, 0.95), (P_SIZE, 1.0), (P_REVERB, 1.0), (P_ECHO, 1.0), (P_SYNC, 8.0), (P_TEMPO, 300.0), (P_TONE, 20000.0)] {
            d.set_param(i, v);
        }
        let x: Vec<f32> = (0..480000).map(|i| if i < 240000 { (i as f32 * 0.03).sin() } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&x), Some(&x), None, None, None, None, None, None], x.len(), 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 40.0));
        assert!(rms(&o[0][470000..]) < rms(&o[0][230000..240000]));
        let o = blip(&[(P_ECHO, 0.0), (P_REVERB, 0.0), (P_PAN, -1.0)], 0.1);
        assert!(rms(&o[0]) > 0.1 && rms(&o[1]) < 1e-6);
    }
}
