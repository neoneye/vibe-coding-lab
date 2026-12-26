use super::space::pan_gains;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_RAIN: usize = 0;
pub const P_HISS: usize = 1;
pub const P_HISS_TONE: usize = 2;
pub const P_DROPS: usize = 3;
pub const P_DROP_TONE: usize = 4;
pub const P_DROP_RING: usize = 5;
pub const P_GUSTS: usize = 6;
pub const P_GUST_TIME: usize = 7;
pub const P_THUNDER: usize = 8;
pub const P_THUNDER_TONE: usize = 9;
pub const P_THUNDER_TAIL: usize = 10;
pub const P_WIDTH: usize = 11;
pub const P_LEVEL: usize = 12;

/// Drops that can ring at once; a further one takes the place of the oldest.
const DROPS: usize = 20;
/// Claps that follow a lightning, each from another part of the channel.
const CLAPS: usize = 7;

#[derive(Clone, Copy, Default)]
struct Drop {
    /// Sine and cosine of a fading oscillator, and what turns and fades it.
    s: f32,
    c: f32,
    turn: (f32, f32),
    fade: f32,
    /// The bubble that a drop leaves shrinks, so its note climbs.
    climb: (f32, f32),
    gain: [f32; 2],
}

/// Rain: falls for as long as it is on the grid. Hiss is the rain far away, Drops are the ones beside you, each a short
/// note of its own with its own place and a climb at the end; gusts move both. A note on its input is a flash of lightning: a
/// clap (by velocity), then several more from farther up, rolling into each other. Slots: 0 Gate, 1 Velocity, 2 Pitch (not used),
/// 3 Control (a track's 8xx value, adds rain). Outputs 0 Left, 1 Right, 2 Mono.
pub struct Rain {
    sr: f32,
    rain: Smoothed,
    hiss: Smoothed,
    hiss_tone: f32,
    drops: Smoothed,
    drop_tone: f32,
    drop_ring: f32,
    gusts: f32,
    gust_time: f32,
    thunder: Smoothed,
    thunder_tone: f32,
    thunder_tail: f32,
    width: Smoothed,
    level: Smoothed,
    ring: [Drop; DROPS],
    oldest: usize,
    gust: [f32; 2],
    far: [[f32; 3]; 2],
    gate: bool,
    /// Seconds since the flash, its strength, and the claps as (start, strength, pan, fading rate).
    since: f32,
    flash: f32,
    claps: [(f32, f32, f32, f32); CLAPS],
    roll: [[f32; 3]; 2],
    rng: u32,
}

impl Rain {
    pub fn new(sr: f32) -> Rain {
        let s = |v: f32| Smoothed::new(sr, 30.0).init(v);
        Rain {
            sr,
            rain: s(0.5),
            hiss: s(0.5),
            hiss_tone: 3200.0,
            drops: s(0.5),
            drop_tone: 1600.0,
            drop_ring: 0.018,
            gusts: 0.4,
            gust_time: 5.0,
            thunder: s(0.8),
            thunder_tone: 140.0,
            thunder_tail: 5.0,
            width: s(1.0),
            level: s(0.6),
            ring: [Drop::default(); DROPS],
            oldest: 0,
            gust: [0.0; 2],
            far: [[0.0; 3]; 2],
            gate: false,
            since: 1e9,
            flash: 0.0,
            claps: [(0.0, 0.0, 0.0, 1.0); CLAPS],
            roll: [[0.0; 3]; 2],
            rng: 0x6D2B_79F5,
        }
    }
    #[inline]
    fn noise(&mut self) -> f32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        self.rng as i32 as f32 / 2_147_483_648.0
    }
    fn land(&mut self) {
        let (a, b, c, d) = (self.noise(), self.noise(), self.noise(), self.noise());
        // few are large, most are small; small ones sound higher
        let size = (1.0 + a) * 0.5;
        let size = size * size * size;
        let hz = (self.drop_tone * (1.1 * b + 0.9 * (0.4 - size)).exp2()).clamp(60.0, 0.35 * self.sr);
        let ring = self.drop_ring * (0.5 + size) * (0.6 * c).exp2();
        let w = std::f32::consts::TAU * hz / self.sr;
        let up = w * (0.5 + 0.5 * c) * 0.5 / (ring * self.sr);
        let (l, r) = pan_gains(d);
        let g = 0.12 + 0.75 * size;
        self.ring[self.oldest] = Drop {
            s: 0.0,
            c: 1.0,
            turn: w.sin_cos(),
            fade: (-1.0 / (ring * self.sr)).exp(),
            climb: up.sin_cos(),
            gain: [g * l, g * r],
        };
        self.oldest = (self.oldest + 1) % DROPS;
    }
}

impl Dsp for Rain {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_RAIN => self.rain.set_target(v.clamp(0.0, 1.0)),
            P_HISS => self.hiss.set_target(v.clamp(0.0, 1.0)),
            P_HISS_TONE => self.hiss_tone = v.clamp(200.0, 12000.0),
            P_DROPS => self.drops.set_target(v.clamp(0.0, 1.0)),
            P_DROP_TONE => self.drop_tone = v.clamp(100.0, 8000.0),
            P_DROP_RING => self.drop_ring = v.clamp(1.0, 400.0) * 0.001,
            P_GUSTS => self.gusts = v.clamp(0.0, 1.0),
            P_GUST_TIME => self.gust_time = v.clamp(0.2, 30.0),
            P_THUNDER => self.thunder.set_target(v.clamp(0.0, 1.0)),
            P_THUNDER_TONE => self.thunder_tone = v.clamp(40.0, 1000.0),
            P_THUNDER_TAIL => self.thunder_tail = v.clamp(0.3, 20.0),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let pole = |hz: f32| 1.0 - (-std::f32::consts::TAU * (hz * dt).min(0.45)).exp();
        let (top, low) = (pole(2.2 * self.hiss_tone), pole(0.45 * self.hiss_tone));
        let sway = 1.0 - (-dt / (0.25 * self.gust_time)).exp();
        // slower noise is weaker noise: this brings the gusts back to about ±1
        let lift = 1.75 * (2.0 / sway).sqrt();
        for i in 0..frames {
            let (rain, hiss, drops, thunder) = (self.rain.next(), self.hiss.next(), self.drops.next(), self.thunder.next());
            let (width, level) = (self.width.next(), self.level.next());
            let on = connected[0] && inputs[0][i] >= 0.5;
            if on && !self.gate {
                self.flash = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.since = 0.0;
                for k in 0..CLAPS {
                    let (a, b, c) = (self.noise(), self.noise(), self.noise());
                    let at = if k == 0 { 0.0 } else { self.thunder_tail * (0.06 + 0.1 * (k as f32 + 0.8 * a)) };
                    let much = if k == 0 { 1.0 } else { (0.6 + 0.3 * b) * (-0.36 * k as f32).exp() };
                    self.claps[k] = (at, much, 0.8 * c, if k == 0 { 0.16 } else { 0.3 + 0.12 * k as f32 });
                }
            }
            self.gate = on;
            let n = [self.noise(), self.noise()];
            for c in 0..2 {
                self.gust[c] = flush(self.gust[c] + sway * (lift * n[c] - self.gust[c]));
            }
            let (g0, g1) = (self.gust[0].clamp(-2.5, 2.5), self.gust[1].clamp(-2.5, 2.5));
            let blow = [self.gusts * (g0 + 0.5 * g1), self.gusts * (g0 - 0.5 * g1)];
            let much = (rain + inputs[3][i]).clamp(0.0, 1.0);
            let mut out = [0.0; 2];

            // far away: noise between two slopes
            for c in 0..2 {
                let f = &mut self.far[c];
                f[0] += top * (n[c] - f[0]);
                f[1] += top * (f[0] - f[1]);
                f[2] += low * (f[1] - f[2]);
                out[c] += 1.5 * hiss * much.powf(0.7) * (0.9 * blow[c]).exp2() * (f[1] - f[2]);
            }
            // beside you: up to 150 a second
            let chance = 150.0 * much * much * (1.2 * blow[0]).exp2() * dt;
            if much > 0.0 && 0.5 * (1.0 + self.noise()) < chance {
                self.land();
            }
            for d in self.ring.iter_mut() {
                if d.fade == 0.0 {
                    continue;
                }
                let (ts, tc) = d.turn;
                let (s, c) = (d.s * tc + d.c * ts, d.c * tc - d.s * ts);
                d.s = s * d.fade;
                d.c = c * d.fade;
                let (us, uc) = d.climb;
                let (a, b) = (ts * uc + tc * us * 0.02, tc * uc - ts * us * 0.02);
                // kept at length 1, or rounding would make a long drop grow
                let g = 1.5 - 0.5 * (a * a + b * b);
                d.turn = (a * g, b * g);
                if d.s.abs() + d.c.abs() < 1e-5 {
                    d.fade = 0.0;
                }
                out[0] += drops * d.gain[0] * s;
                out[1] += drops * d.gain[1] * s;
            }
            // thunder: bursts of noise that grow darker with the distance they come from
            self.since += dt;
            if self.since < 2.2 * self.thunder_tail {
                let mut push = [0.0; 2];
                let mut sharp = 0.0f32;
                for &(at, much, pan, rate) in &self.claps {
                    let t = self.since - at;
                    if t > 0.0 {
                        let e = much * (t * 60.0).min(1.0) * (-t * 4.6 / (rate * self.thunder_tail)).exp();
                        push[0] += e * (1.0 - pan * 0.7);
                        push[1] += e * (1.0 + pan * 0.7);
                        sharp = sharp.max(e * (-t * 5.0).exp());
                    }
                }
                let end = ((2.2 * self.thunder_tail - self.since) * 4.0).min(1.0);
                let a = pole(self.thunder_tone * (1.0 + 14.0 * sharp * self.flash));
                let hp = pole(26.0);
                // the rumble flutters, as if it came over rooftops
                let flutter = 1.0 + 0.5 * (g0 - g1).clamp(-1.5, 1.5);
                for c in 0..2 {
                    let r = &mut self.roll[c];
                    r[0] += a * (n[c] - r[0]);
                    r[1] += a * (r[0] - r[1]);
                    r[2] += hp * (r[1] - r[2]);
                    let x = (r[1] - r[2]) * push[c] * self.flash * flutter * end * (1.0 / a).sqrt() * 2.4;
                    out[c] += thunder * x / (1.0 + 0.5 * x.abs());
                }
            }
            let mid = 0.5 * (out[0] + out[1]);
            let l = level * (mid + width * (out[0] - mid));
            let r = level * (mid + width * (out[1] - mid));
            outputs[0][i] = l;
            outputs[1][i] = r;
            outputs[2][i] = 0.5 * (l + r);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn fall(set: &[(usize, f32)], secs: f32, flash: Option<f32>) -> Vec<Vec<f32>> {
        let mut d = Rain::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let n = (secs * SR) as usize;
        let gate: Vec<f32> = (0..n).map(|i| if (4800..9600).contains(&i) { 1.0 } else { 0.0 }).collect();
        let vel = vec![flash.unwrap_or(0.0); n];
        run(&mut d, SR, &[flash.map(|_| &gate[..]), flash.map(|_| &vel[..]), None, None], n, 3)
    }

    #[test]
    fn no_rain_no_sound() {
        assert_eq!(rms(&fall(&[(P_RAIN, 0.0)], 1.0, None)[0]), 0.0);
    }

    #[test]
    fn more_rain_is_louder_and_denser() {
        let set = |v: f32| [(P_RAIN, v), (P_GUSTS, 0.0)];
        let (a, b) = (rms(&fall(&set(0.2), 4.0, None)[0]), rms(&fall(&set(0.9), 4.0, None)[0]));
        assert!(b > 2.0 * a && b < 0.5, "{a} {b}");
    }

    #[test]
    fn is_wide_and_can_be_narrow() {
        let o = fall(&[(P_WIDTH, 1.0)], 3.0, None);
        let dot: f32 = o[0].iter().zip(&o[1]).map(|(a, b)| a * b).sum::<f32>() / (rms(&o[0]) * rms(&o[1]) * o[0].len() as f32);
        assert!(dot.abs() < 0.6, "{dot}");
        let o = fall(&[(P_WIDTH, 0.0)], 1.0, None);
        assert!(o[0].iter().zip(&o[1]).all(|(a, b)| (a - b).abs() < 1e-6));
    }

    #[test]
    fn a_note_is_thunder() {
        let o = fall(&[(P_RAIN, 0.0), (P_THUNDER_TAIL, 4.0)], 10.0, Some(1.0));
        let at = |t: f32| rms(&o[0][(t * SR) as usize..((t + 0.4) * SR) as usize]);
        assert!(at(0.1) > 0.04, "clap {}", at(0.1));
        assert!(at(2.0) > 0.01 && at(2.0) < at(0.1), "rolls on {}", at(2.0));
        assert!(at(9.4) == 0.0, "ends {}", at(9.4));
        let (bin, s) = spectrum(&o[0][48000..], SR);
        let sum = |a: f32, b: f32| s[(a / bin) as usize..(b / bin) as usize].iter().map(|v| v * v).sum::<f32>();
        assert!(sum(25.0, 400.0) > 8.0 * sum(400.0, 8000.0), "the roll is low");
        assert!(o.concat().iter().all(|v| v.abs() < 2.0));
    }

    #[test]
    fn gusts_move_it() {
        let o = fall(&[(P_GUSTS, 1.0), (P_GUST_TIME, 1.5), (P_DROPS, 0.0)], 20.0, None);
        let parts: Vec<f32> = o[0].chunks(24000).map(rms).collect();
        let (lo, hi) = parts.iter().fold((9.0f32, 0.0f32), |(a, b), v| (a.min(*v), b.max(*v)));
        assert!(hi > 1.6 * lo && hi < 12.0 * lo, "{lo} to {hi}");
    }

    #[test]
    fn stays_bounded_while_everything_moves() {
        let mut d = Rain::new(SR);
        let mut peak = 0.0f32;
        for k in 0..400 {
            for p in 0..13 {
                let (lo, hi) = [(0.0, 1.0), (0.0, 1.0), (200.0, 12000.0), (0.0, 1.0), (100.0, 8000.0), (1.0, 400.0), (0.0, 1.0), (0.2, 30.0), (0.0, 1.0), (40.0, 1000.0), (0.3, 20.0), (0.0, 1.0), (0.0, 1.0)][p];
                d.set_param(p, lo + (hi - lo) * (((k * 7 + p * 5) % 11) as f32 / 10.0));
            }
            let gate = vec![if k % 9 == 0 { 1.0 } else { 0.0 }; 4800];
            let o = run(&mut d, SR, &[Some(&gate), None, None, None], 4800, 3);
            let m = o.concat().iter().fold(0.0f32, |m, v| m.max(v.abs()));
            peak = peak.max(m);
        }
        assert!(peak > 0.1 && peak < 6.0, "{peak}");
    }
}
