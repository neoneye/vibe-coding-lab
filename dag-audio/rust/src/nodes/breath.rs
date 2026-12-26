use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_SIZE: usize = 0;
pub const P_AIR: usize = 1;
pub const P_THROAT: usize = 2;
pub const P_RATTLE: usize = 3;
pub const P_RATTLE_RATE: usize = 4;
pub const P_CHEST: usize = 5;
pub const P_ATTACK: usize = 6;
pub const P_RELEASE: usize = 7;
pub const P_LEVEL: usize = 8;

const EVERY: usize = 16;
/// Where a throat rings while it breathes out, and while it breathes in (Hz, for a creature the size of a person).
const OUT: [f32; 3] = [430.0, 1250.0, 2500.0];
const IN: [f32; 3] = [760.0, 1900.0, 3400.0];

#[derive(Clone, Copy, Default)]
struct Band {
    g: f32,
    k: f32,
    s1: f32,
    s2: f32,
}

impl Band {
    fn tune(&mut self, sr: f32, hz: f32, q: f32) {
        self.g = (std::f32::consts::PI * hz.clamp(20.0, 0.45 * sr) / sr).tan();
        self.k = 1.0 / q;
    }
    /// A band-pass, as loud at its middle whatever its width.
    fn run(&mut self, x: f32) -> f32 {
        let (g, k) = (self.g, self.k);
        let v1 = (g * (x - self.s2) + self.s1) / (1.0 + g * (g + k));
        let v2 = self.s2 + g * v1;
        self.s1 = flush(2.0 * v1 - self.s1);
        self.s2 = flush(2.0 * v2 - self.s2);
        k * v1
    }
}

/// Breath: something alive that breathes close to the microphone. A note is one breath, as long as the note:
/// air through a throat, which is noise through three resonances that lie higher and thinner while it breathes
/// in (the track's Control above the middle) and lower, falling, while it breathes out. Low notes are large
/// creatures. Rattle is the purr in the throat, a flutter of so many beats a second that also knocks in the chest.
/// Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (8xx: 0 breathes out, 80 and above breathes in).
pub struct Breath {
    sr: f32,
    size: f32,
    air: f32,
    throat: f32,
    rattle: f32,
    rattle_rate: f32,
    chest: f32,
    attack: f32,
    release: f32,
    level: Smoothed,
    gate: bool,
    env: f32,
    vel: f32,
    /// 1 while breathing in, gliding; seconds since the breath began; the note's size.
    inward: f32,
    into: f32,
    age: f32,
    scale: f32,
    bands: [Band; 3],
    body: Band,
    hiss: f32,
    /// The purr: where in its beat, how long this beat is, and how open the throat is now.
    beat: f32,
    beat_len: f32,
    open: f32,
    wander: f32,
    wander_to: f32,
    tick: usize,
    rng: u32,
}

impl Breath {
    pub fn new(sr: f32) -> Breath {
        Breath {
            sr,
            size: 0.5,
            air: 0.4,
            throat: 0.6,
            rattle: 0.3,
            rattle_rate: 26.0,
            chest: 0.3,
            attack: 0.5,
            release: 0.8,
            level: Smoothed::new(sr, 10.0).init(0.7),
            gate: false,
            env: 0.0,
            vel: 1.0,
            inward: 0.0,
            into: 0.0,
            age: 0.0,
            scale: 1.0,
            bands: [Band::default(); 3],
            body: Band::default(),
            hiss: 0.0,
            beat: 0.0,
            beat_len: 1.0,
            open: 1.0,
            wander: 1.0,
            wander_to: 1.0,
            tick: 0,
            rng: 0x1F12_3BB5,
        }
    }
    fn white(&mut self) -> f32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        (self.rng >> 8) as f32 / (1 << 23) as f32 - 1.0
    }
}

impl Dsp for Breath {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_SIZE => self.size = v.clamp(0.0, 1.0),
            P_AIR => self.air = v.clamp(0.0, 1.0),
            P_THROAT => self.throat = v.clamp(0.0, 1.0),
            P_RATTLE => self.rattle = v.clamp(0.0, 1.0),
            P_RATTLE_RATE => self.rattle_rate = v.clamp(4.0, 80.0),
            P_CHEST => self.chest = v.clamp(0.0, 1.0),
            P_ATTACK => self.attack = v.clamp(0.01, 8.0),
            P_RELEASE => self.release = v.clamp(0.01, 8.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let (up, down) = (1.0 - (-1.0 / (0.35 * self.attack * self.sr)).exp(), 1.0 - (-1.0 / (0.35 * self.release * self.sr)).exp());
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            if g && !self.gate {
                let hz = if connected[2] { inputs[2][i] } else { 130.81 }.clamp(20.0, 4000.0);
                self.vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.into = if connected[3] && inputs[3][i] >= 0.5 { 1.0 } else { 0.0 };
                // an octave lower is a throat half again as long; Size goes from a cat to something very large
                self.scale = (hz / 130.81).powf(0.6) * (1.2 - 2.0 * self.size).exp2();
                self.age = 0.0;
            }
            self.gate = g;
            self.env += if g { up } else { down } * (if g { 1.0 } else { 0.0 } - self.env);
            let level = self.level.next();
            if self.env < 1e-5 && !g {
                self.env = 0.0;
                outputs[0][i] = 0.0;
                continue;
            }
            if self.tick == 0 {
                self.inward += 0.02 * (self.into - self.inward);
                // breathing out, the throat closes as the breath runs out; breathing in, it opens
                let drift = 1.0 + (0.15 * self.inward - 0.22 * (1.0 - self.inward)) * (self.age / 2.0).min(1.0);
                let q = 1.5 + 5.0 * self.throat;
                for k in 0..3 {
                    let hz = (OUT[k] + (IN[k] - OUT[k]) * self.inward) * self.scale * drift;
                    self.bands[k].tune(self.sr, hz, q * (1.0 + 0.3 * k as f32));
                }
                self.body.tune(self.sr, 95.0 * self.scale.sqrt(), 5.0);
                if self.white() > 0.8 {
                    self.wander_to = 1.0 + 0.25 * self.white();
                }
                self.wander += 0.004 * (self.wander_to - self.wander);
            }
            self.tick = (self.tick + 1) % EVERY;
            self.age += 1.0 / self.sr;
            // the purr: the throat shuts and springs open so many times a second, never quite evenly
            self.beat += 1.0;
            let mut knock = 0.0;
            if self.beat >= self.beat_len {
                self.beat = 0.0;
                self.beat_len = self.sr / self.rattle_rate * (1.0 + 0.2 * self.white());
                knock = 1.0;
            }
            let x = self.beat / self.beat_len;
            let pulse = (-5.0 * x).exp() + 0.25;
            let depth = self.rattle * (1.0 - 0.6 * self.inward);
            self.open += 0.02 * ((1.0 - depth + depth * pulse.min(1.0)) - self.open);
            let n = self.white();
            self.hiss += 0.35 * (n - self.hiss);
            let high = n - self.hiss;
            let mut y = 0.0;
            for (k, b) in self.bands.iter_mut().enumerate() {
                y += [1.0, 0.45, 0.15 + 0.3 * self.air][k] * b.run(n);
            }
            // the thinner air of a breath drawn in, and the hiss of any breath
            y = y * (1.0 - 0.3 * self.inward) + high * self.air * (0.05 + 0.1 * self.inward);
            let thump = self.body.run(knock * 6.0 + 0.3 * n) * self.chest * depth * 3.0;
            let e = self.env * self.env * (3.0 - 2.0 * self.env);
            outputs[0][i] = (y * self.open * self.wander + thump) * e * self.vel * 0.8 * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run};

    const SR: f32 = 48000.0;

    fn breathe(hz: f32, ctl: f32, params: &[(usize, f32)], gate: usize, n: usize) -> Vec<f32> {
        let mut d = Breath::new(SR);
        for &(p, v) in [(P_LEVEL, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let g: Vec<f32> = (0..n).map(|i| if i < gate { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), Some(&vec![1.0; n]), Some(&vec![hz; n]), Some(&vec![ctl; n])], n, 1).remove(0);
        assert!(o.iter().all(|v| v.is_finite() && v.abs() < 2.0), "{}", o.iter().fold(0.0f32, |m, v| m.max(v.abs())));
        o
    }

    /// How much lies above 600 Hz against what lies below: the height of a few bands against a few low ones.
    fn bright(x: &[f32]) -> f32 {
        let sum = |a: usize, b: usize| (a..b).map(|k| mag(x, SR, 100.0 * k as f32).powi(2)).sum::<f32>();
        sum(6, 60) / sum(2, 6)
    }

    #[test]
    fn a_breath_comes_and_goes_with_the_note_and_does_not_click() {
        let o = breathe(130.81, 0.0, &[(P_RATTLE, 0.0)], 48000, 144000);
        let (first, full, after, gone) = (rms(&o[..2400]), rms(&o[36000..48000]), rms(&o[52000..60000]), rms(&o[130000..]));
        assert!(full > 0.03 && full < 0.4, "{full}");
        assert!(first < 0.1 * full && after < full && after > 0.02 * full && gone < 1e-4, "{first} {full} {after} {gone}");
    }

    #[test]
    fn breathing_in_is_thinner_than_breathing_out_and_a_large_creature_is_lower() {
        let (out, inn) = (breathe(130.81, 0.0, &[(P_RATTLE, 0.0)], 48000, 48000), breathe(130.81, 1.0, &[(P_RATTLE, 0.0)], 48000, 48000));
        assert!(bright(&inn[24000..]) > 2.0 * bright(&out[24000..]), "{} {}", bright(&inn[24000..]), bright(&out[24000..]));
        let (small, large) = (breathe(130.81, 0.0, &[(P_RATTLE, 0.0), (P_SIZE, 0.1)], 48000, 48000), breathe(130.81, 0.0, &[(P_RATTLE, 0.0), (P_SIZE, 0.9)], 48000, 48000));
        assert!(bright(&small[24000..]) > 3.0 * bright(&large[24000..]), "{} {}", bright(&small[24000..]), bright(&large[24000..]));
        let low = breathe(65.4, 0.0, &[(P_RATTLE, 0.0)], 48000, 48000);
        assert!(bright(&out[24000..]) > 1.5 * bright(&low[24000..]));
    }

    #[test]
    fn the_rattle_beats_at_its_rate() {
        // the loudness goes up and down 20 times a second
        let beat = |r: f32| {
            let o = breathe(130.81, 0.0, &[(P_RATTLE, r), (P_RATTLE_RATE, 20.0), (P_CHEST, 0.0)], 96000, 96000);
            let loud: Vec<f32> = o[24000..].chunks(48).map(rms).collect();
            let mean = loud.iter().sum::<f32>() / loud.len() as f32;
            let centred: Vec<f32> = loud.iter().map(|v| v - mean).collect();
            (17..24).map(|f| mag(&centred, 1000.0, f as f32)).fold(0.0f32, f32::max) / mean
        };
        assert!(beat(1.0) > 3.0 * beat(0.0), "{} {}", beat(1.0), beat(0.0));
    }
}
