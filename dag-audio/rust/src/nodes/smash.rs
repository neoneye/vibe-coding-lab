use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_ATTACK: usize = 0;
pub const P_BODY: usize = 1;
pub const P_SQUEEZE: usize = 2;
pub const P_DRIVE: usize = 3;
pub const P_CRUNCH: usize = 4;
pub const P_BOOM: usize = 5;
pub const P_BOOM_HZ: usize = 6;
pub const P_BOOM_DECAY: usize = 7;
pub const P_MIX: usize = 8;
pub const P_LEVEL: usize = 9;

/// The highs that Crunch distorts start here, and the lows that excite the Boom end here.
const CRUNCH_HZ: f32 = 2600.0;
const LOW_HZ: f32 = 140.0;

/// Smash: what a producer does to a drum bus, in one node. Two followers, a quick and a slow one, tell the start of a
/// hit from its tail, and Attack and Body turn each up or down; Squeeze adds a heavily compressed copy; Drive
/// saturates everything and Crunch only the highs; Boom rings a low tone under every hit. Slot 0 Audio.
pub struct Smash {
    sr: f32,
    attack: Smoothed,
    body: Smoothed,
    squeeze: Smoothed,
    drive: Smoothed,
    crunch: Smoothed,
    boom: Smoothed,
    boom_hz: f32,
    boom_decay: f32,
    mix: Smoothed,
    level: Smoothed,
    fast: f32,
    slow: f32,
    comp: f32,
    hp: f32,
    lp: f32,
    ring: [f32; 2],
    was: f32,
}

impl Smash {
    pub fn new(sr: f32) -> Smash {
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        Smash {
            sr,
            attack: s(0.0),
            body: s(0.0),
            squeeze: s(0.0),
            drive: s(1.0),
            crunch: s(0.0),
            boom: s(0.0),
            boom_hz: 50.0,
            boom_decay: 0.3,
            mix: s(1.0),
            level: s(1.0),
            fast: 0.0,
            slow: 0.0,
            comp: 0.0,
            hp: 0.0,
            lp: 0.0,
            ring: [0.0; 2],
            was: 0.0,
        }
    }
}

#[inline]
fn soft(x: f32) -> f32 {
    let x = x.clamp(-3.0, 3.0);
    x * (27.0 + x * x) / (27.0 + 9.0 * x * x)
}

impl Dsp for Smash {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_ATTACK => self.attack.set_target(v.clamp(-1.0, 1.0)),
            P_BODY => self.body.set_target(v.clamp(-1.0, 1.0)),
            P_SQUEEZE => self.squeeze.set_target(v.clamp(0.0, 1.0)),
            P_DRIVE => self.drive.set_target(10f32.powf(v.clamp(0.0, 36.0) / 20.0)),
            P_CRUNCH => self.crunch.set_target(v.clamp(0.0, 1.0)),
            P_BOOM => self.boom.set_target(v.clamp(0.0, 1.0)),
            P_BOOM_HZ => self.boom_hz = v.clamp(25.0, 200.0),
            P_BOOM_DECAY => self.boom_decay = v.clamp(0.03, 3.0),
            P_MIX => self.mix.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(10f32.powf(v.clamp(-24.0, 12.0) / 20.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let pole = |s: f32| 1.0 - (-1.0 / (s * self.sr)).exp();
        let (up_fast, up_slow, down) = (pole(0.0006), pole(0.018), pole(0.06));
        let (sq_up, sq_down) = (pole(0.002), pole(0.09));
        let lowpass = |hz: f32| 1.0 - (-std::f32::consts::TAU * hz / self.sr).exp();
        let (chp, clp) = (lowpass(CRUNCH_HZ), lowpass(LOW_HZ));
        // a ringing two-pole
        let r = (-6.9078 / (self.boom_decay * self.sr)).exp();
        let w = std::f32::consts::TAU * self.boom_hz / self.sr;
        let (b1, b2, gain) = (2.0 * r * w.cos(), -r * r, w.sin());
        for i in 0..frames {
            let x = inputs[0][i];
            let x = if x.is_finite() { x } else { 0.0 };
            let a = x.abs();
            self.fast = flush(self.fast + (a - self.fast) * if a > self.fast { up_fast } else { down });
            self.slow = flush(self.slow + (a - self.slow) * if a > self.slow { up_slow } else { down });
            // 1 at the first moment of a hit, 0 once the slow follower has caught up
            let start = if self.fast > 1e-5 { ((self.fast - self.slow) / self.fast).clamp(0.0, 1.0) } else { 0.0 };
            let db = 14.0 * self.attack.next() * start + 16.0 * self.body.next() * (1.0 - start);
            let mut y = x * (db * 0.166_096_4).exp2();
            // the copy with its peaks pressed flat to about −12 dB
            let sq = self.squeeze.next();
            let l = y.abs();
            self.comp = flush(self.comp + (l - self.comp) * if l > self.comp { sq_up } else { sq_down });
            if sq > 0.0 {
                y += sq * y * (0.25 / self.comp.max(0.012) - 0.0).min(12.0) * 0.8;
            }
            // highs
            let cr = self.crunch.next();
            self.hp = flush(self.hp + chp * (y - self.hp));
            if cr > 0.0 {
                let h = y - self.hp;
                y += cr * (0.5 * soft(h * 9.0) - 0.4 * h);
            }
            let dr = self.drive.next();
            if dr > 1.0 {
                y = soft(y * dr) / soft(dr.min(3.0)) * dr.powf(-0.12);
            }
            // the onset of a hit's lows sets the tone ringing
            self.lp = flush(self.lp + clp * (x - self.lp));
            let bm = self.boom.next();
            let push = start * self.lp;
            let v = flush(push * gain * 1.6 + b1 * self.ring[0] + b2 * self.ring[1]);
            self.ring = [v, self.ring[0]];
            y += bm * 1.5 * soft(v * 0.7);
            let m = self.mix.next();
            self.was = (x + (y - x) * m) * self.level.next();
            outputs[0][i] = self.was;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run};

    const SR: f32 = 48000.0;

    /// A hit: 200 Hz that jumps in and decays.
    fn smash(set: &[(usize, f32)]) -> (Vec<f32>, Vec<f32>) {
        let x: Vec<f32> = (0..48000).map(|i| if i < 4800 { 0.0 } else { let t = (i - 4800) as f32 / SR; 0.5 * (-t * 12.0).exp() * (t * 1256.6).cos() }).collect();
        let mut d = Smash::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let y = run(&mut d, SR, &[Some(&x)], x.len(), 1).remove(0);
        (x, y)
    }

    #[test]
    fn does_nothing_at_its_defaults() {
        let (x, y) = smash(&[]);
        assert!(x.iter().zip(&y).all(|(a, b)| (a - b).abs() < 1e-5));
    }

    #[test]
    fn attack_lifts_the_start_and_body_the_tail() {
        let part = |v: &[f32]| (rms(&v[4800..5000]), rms(&v[12000..20000]));
        let (a0, t0) = part(&smash(&[]).1);
        let (a1, t1) = part(&smash(&[(P_ATTACK, 1.0)]).1);
        let (a2, t2) = part(&smash(&[(P_BODY, 1.0)]).1);
        assert!(a1 / a0 > 1.8 && (t1 / t0 - 1.0).abs() < 0.25, "attack {} {}", a1 / a0, t1 / t0);
        assert!(t2 / t0 > 3.0 && a2 / a0 < 2.2, "body {} {}", t2 / t0, a2 / a0);
        let (_, t3) = part(&smash(&[(P_SQUEEZE, 1.0)]).1);
        assert!(t3 / t0 > 2.0, "squeeze lifts the tail {}", t3 / t0);
    }

    #[test]
    fn boom_rings_at_its_pitch_and_stops() {
        let (_, dry) = smash(&[]);
        let (_, y) = smash(&[(P_BOOM, 1.0), (P_BOOM_HZ, 50.0), (P_BOOM_DECAY, 0.5)]);
        let d: Vec<f32> = y.iter().zip(&dry).map(|(a, b)| a - b).collect();
        let w = &d[7000..17000];
        let ups = (1..w.len()).filter(|&i| w[i - 1] < 0.0 && w[i] >= 0.0).count();
        assert!((9..=12).contains(&ups), "{ups} periods in 0.21 s");
        assert!(rms(w) > 0.02 && rms(&d[40000..]) < 0.02 * rms(w), "{} then {}", rms(w), rms(&d[40000..]));
        let all: Vec<(usize, f32)> = vec![(0, 1.0), (1, 1.0), (2, 1.0), (3, 36.0), (4, 1.0), (5, 1.0), (6, 25.0), (7, 3.0), (9, 12.0)];
        assert!(smash(&all).1.iter().all(|v| v.is_finite() && v.abs() < 12.0));
    }
}
