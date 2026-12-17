use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_HORN: usize = 0;
pub const P_BREATH: usize = 1;
pub const P_REED: usize = 2;
pub const P_BODY: usize = 3;
pub const P_TONE: usize = 4;
pub const P_AIR: usize = 5;
pub const P_GROWL: usize = 6;
pub const P_VIBRATO: usize = 7;
pub const P_VIBRATO_RATE: usize = 8;
pub const P_VIBRATO_WAIT: usize = 9;
pub const P_SCOOP: usize = 10;
pub const P_SCOOP_TIME: usize = 11;
pub const P_FALL: usize = 12;
pub const P_TONGUE: usize = 13;
pub const P_CTL_AMOUNT: usize = 14;
pub const P_ATTACK: usize = 15;
pub const P_RELEASE: usize = 16;
pub const P_LEVEL: usize = 17;

/// A resonance: a band-pass whose peak is 1.
#[derive(Default, Clone, Copy)]
struct Peak {
    s1: f32,
    s2: f32,
    g: f32,
    k: f32,
}

impl Peak {
    fn tune(&mut self, hz: f32, q: f32, sr: f32) {
        self.g = (std::f32::consts::PI * (hz / sr).min(0.45)).tan();
        self.k = 1.0 / q;
    }
    #[inline]
    fn next(&mut self, x: f32) -> f32 {
        let a = 1.0 / (1.0 + self.g * (self.g + self.k));
        let v1 = a * (self.s1 + self.g * (x - self.s2));
        let v2 = self.s2 + self.g * v1;
        self.s1 = flush(2.0 * v1 - self.s1);
        self.s2 = flush(2.0 * v2 - self.s2);
        self.k * v1
    }
}

/// 0 to 1 with no corner in its slope at either end.
#[inline]
fn ramp(x: f32) -> f32 {
    let x = x.clamp(0.0, 1.0);
    x * x * x * (x * (6.0 * x - 15.0) + 10.0)
}

/// Saxophone. In a horn that widens like a cone the reed beats shut once a cycle, for a time that hardly depends on
/// the note: it is the time a wave needs to the tip that the cone lacks and back. So the sound is a train of pulses of a
/// fixed width, which is why a saxophone has the same formants on every note. More breath makes the edges of the pulse
/// steeper, so louder is brighter, not only louder. The bell lets the highs out better than the lows, mouthpiece and
/// throat add two resonances, and the breath hisses while the reed is open. The player adds scoops, a late vibrato, a growl (a
/// second note hummed into the horn) and falls. Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value: breath).
pub struct Sax {
    sr: f32,
    horn: Smoothed,
    breath: Smoothed,
    reed: Smoothed,
    body: Smoothed,
    tone: Smoothed,
    air: Smoothed,
    growl: Smoothed,
    vibrato: f32,
    vibrato_rate: f32,
    vibrato_wait: f32,
    scoop: f32,
    scoop_time: f32,
    fall: f32,
    tongue: f32,
    ctl_amount: f32,
    attack: f32,
    release: f32,
    level: Smoothed,
    gate: bool,
    vel: f32,
    /// What the lungs give (0..1), the same a little later (the reed answers late), and seconds since the note began and ended.
    blow: f32,
    late: f32,
    age: f32,
    gone: f32,
    phase: f32,
    vib_phase: f32,
    hum_phase: f32,
    hz: f32,
    /// Opens again after every new note that is slurred: the fingers move.
    fingers: f32,
    /// How much of the scoop this note gets: all of it at the start of a breath, a third later on.
    below: f32,
    drift: [f32; 2],
    noise_lp: f32,
    bell: f32,
    peaks: [Peak; 2],
    peaks_for: f32,
    lp: [f32; 2],
    dc: [f32; 2],
    uneven: [f32; 2],
    rng: u32,
}

impl Sax {
    pub fn new(sr: f32) -> Sax {
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        Sax {
            sr,
            horn: s(0.55),
            breath: s(0.65),
            reed: s(0.5),
            body: s(0.5),
            tone: s(3600.0),
            air: s(0.2),
            growl: s(0.0),
            vibrato: 22.0,
            vibrato_rate: 5.2,
            vibrato_wait: 0.35,
            scoop: 0.5,
            scoop_time: 0.07,
            fall: 0.0,
            tongue: 0.4,
            ctl_amount: 0.0,
            attack: 0.035,
            release: 0.12,
            level: s(0.6),
            gate: false,
            vel: 1.0,
            blow: 0.0,
            late: 0.0,
            age: 0.0,
            gone: 0.0,
            phase: 0.0,
            vib_phase: 0.0,
            hum_phase: 0.0,
            hz: 0.0,
            fingers: 1.0,
            below: 1.0,
            drift: [0.0; 2],
            noise_lp: 0.0,
            bell: 0.0,
            peaks: [Peak::default(); 2],
            peaks_for: -1.0,
            lp: [0.0; 2],
            dc: [0.0; 2],
            uneven: [0.0; 2],
            rng: 0x2545_F491,
        }
    }
    #[inline]
    fn noise(&mut self) -> f32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        self.rng as i32 as f32 / 2_147_483_648.0
    }
}

impl Dsp for Sax {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_HORN => self.horn.set_target(v.clamp(0.0, 1.0)),
            P_BREATH => self.breath.set_target(v.clamp(0.0, 1.0)),
            P_REED => self.reed.set_target(v.clamp(0.0, 1.0)),
            P_BODY => self.body.set_target(v.clamp(0.0, 1.0)),
            P_TONE => self.tone.set_target(v.clamp(300.0, 20000.0)),
            P_AIR => self.air.set_target(v.clamp(0.0, 1.0)),
            P_GROWL => self.growl.set_target(v.clamp(0.0, 1.0)),
            P_VIBRATO => self.vibrato = v.clamp(0.0, 200.0),
            P_VIBRATO_RATE => self.vibrato_rate = v.clamp(0.1, 12.0),
            P_VIBRATO_WAIT => self.vibrato_wait = v.clamp(0.0, 4.0),
            P_SCOOP => self.scoop = v.clamp(0.0, 12.0),
            P_SCOOP_TIME => self.scoop_time = v.clamp(0.005, 2.0),
            P_FALL => self.fall = v.clamp(0.0, 12.0),
            P_TONGUE => self.tongue = v.clamp(0.0, 1.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(-1.0, 1.0),
            P_ATTACK => self.attack = v.clamp(0.002, 4.0),
            P_RELEASE => self.release = v.clamp(0.005, 6.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let toward = |s: f32| 1.0 - (-dt / s).exp();
        let (rise, sink, soon, finger) = (toward(self.attack * 0.45), toward(self.release * 0.2), toward(0.012), toward(0.014));
        let wander = [toward(0.09), toward(0.025)];
        for i in 0..frames {
            let (horn, breath, reed, body) = (self.horn.next(), self.breath.next(), self.reed.next(), self.body.next());
            let (tone, air, growl, level) = (self.tone.next(), self.air.next(), self.growl.next(), self.level.next());
            let on = inputs[0][i] >= 0.5;
            if on && !self.gate {
                self.vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                if self.blow < 0.02 {
                    self.vib_phase = 0.0;
                    self.below = 1.0;
                } else {
                    self.below = 0.35;
                    // the tongue touches the reed between two notes of one breath
                    self.fingers = self.fingers.min(0.75 - 0.6 * self.tongue);
                }
                self.age = 0.0;
                self.gone = 0.0;
            }
            self.gate = on;
            self.blow += if on { rise * (1.0 - self.blow) } else { sink * (0.0 - self.blow) };
            self.late += soon * (self.blow - self.late);
            if !on && self.blow < 1e-4 && self.late < 1e-4 {
                self.blow = 0.0;
                self.late = 0.0;
                self.hz = 0.0;
                self.lp = [0.0; 2];
                outputs[0][i] = 0.0;
                continue;
            }
            self.age += dt;
            if !on {
                self.gone += dt;
            }
            let hz = if connected[2] { inputs[2][i] } else { 261.625_58 }.clamp(20.0, 4000.0);
            if self.hz > 0.0 && (hz / self.hz - 1.0).abs() > 0.04 && self.age > 0.01 {
                self.fingers = 0.45;
            }
            self.hz = hz;
            self.fingers += finger * (1.0 - self.fingers);

            // pitch, in semitones beside the note
            let n = self.noise();
            for (d, w) in self.drift.iter_mut().zip(wander) {
                *d = flush(*d + w * (n - *d));
            }
            self.vib_phase = (self.vib_phase + self.vibrato_rate * dt).fract();
            let deep = ((self.age - self.vibrato_wait) / 0.45).clamp(0.0, 1.0) * self.vibrato;
            let vib = (self.vib_phase * std::f32::consts::TAU).sin();
            let mut st = 0.01 * deep * vib + 1.6 * self.drift[0];
            if self.scoop > 0.0 {
                st -= self.scoop * self.below * (-self.age * 2.2 / self.scoop_time).exp();
            }
            if !on {
                st -= self.fall * (self.gone / self.release * 1.4).min(1.0);
            }
            let f = (hz * dt * (st / 12.0).exp2()).clamp(1e-5, 0.2);
            self.phase += f;
            if self.phase >= 1.0 {
                self.phase -= 1.0;
                // no two beats of a reed are alike
                self.uneven = [self.noise(), self.noise()];
            }

            // how hard it is blown: 0 a whisper, 1 as loud as it goes
            let push = (breath * (0.3 + 0.7 * self.vel) + self.ctl_amount * inputs[3][i]).clamp(0.03, 1.0);
            self.hum_phase = (self.hum_phase + f * 0.4931 + 11.0 * dt).fract();
            let hum = (self.hum_phase * std::f32::consts::TAU).sin() + 9.0 * self.drift[1];
            let force = (push * self.late * self.fingers * (1.0 + 0.004 * deep * vib + 2.2 * self.drift[0]) * (1.0 - growl * 0.36 * (1.0 + hum))).clamp(0.0, 1.0);

            // the pulse: width and edges in seconds, held within the cycle
            let width = (0.000_34 * (4.6 * horn).powf(0.9).max(1.0) * (1.0 + 0.25 * growl * hum * push + 0.05 * self.uneven[0])).max(2.0 * dt);
            let w = (width * self.sr * f).clamp(0.02, 0.42);
            let soft = 0.0016 * (0.55 + horn) * (-(2.0 + 2.6 * reed) * force).exp();
            let shut = (soft * self.sr * f).clamp(3.0 * f, 0.42);
            let open = (1.9 * soft * self.sr * f).clamp(4.0 * f, 0.9 - w - 0.3 * shut);
            let p = self.phase;
            let pulse = ramp(p / shut) - ramp((p - w - 0.5 * shut) / open) - (w + 0.5 * open);
            // the same beat seen from the side of the mouthpiece fills the gaps that a pure pulse would have
            let w2 = 0.55 * w;
            let side = ramp(p / shut) - ramp((p - w2 - 0.5 * shut) / open) - (w2 + 0.5 * open);
            let y = (pulse + 0.4 * side) * (1.0 + 0.05 * self.uneven[1]);

            // breath that hisses past the open reed
            let n2 = self.noise();
            self.noise_lp += 0.35 * (n2 - self.noise_lp);
            let hiss = (n2 - self.noise_lp) * air * (0.35 * self.blow.sqrt() * (1.0 - 0.6 * force) + 0.5 * force) * (0.55 - 0.45 * pulse);
            let tongue = if self.age < 0.03 { self.tongue * self.vel * 0.5 * n2 * (1.0 - self.age / 0.03) } else { 0.0 };

            let x = y * force.powf(0.85) + 0.35 * (hiss + tongue);
            // the bell: below its cutoff the horn keeps the sound to itself
            if i % 16 == 0 {
                let size = (1.0 - 0.75 * horn).max(0.2);
                if (size - self.peaks_for).abs() > 1e-4 {
                    self.peaks_for = size;
                    self.peaks[0].tune(420.0 + 1150.0 * size, 2.6, self.sr);
                    self.peaks[1].tune(1500.0 + 2300.0 * size, 3.2, self.sr);
                }
            }
            let cut = std::f32::consts::TAU * (1500.0 - 1150.0 * horn) * dt;
            self.bell = flush(self.bell + cut * (x - self.bell));
            let mut y = x - 0.82 * self.bell;
            let (r0, r1) = (self.peaks[0].next(y), self.peaks[1].next(y));
            y += body * (2.2 * r0 + (0.8 + 1.8 * force) * r1);
            // Tone, opened by the breath
            let fc = (tone * (0.35 + 0.65 * force)).min(0.45 * self.sr);
            let a = 1.0 - (-std::f32::consts::TAU * fc * dt).exp();
            self.lp[0] = flush(self.lp[0] + a * (y - self.lp[0]));
            self.lp[1] = flush(self.lp[1] + a * (self.lp[0] - self.lp[1]));
            let z = self.lp[1];
            let d = z - self.dc[0] + 0.9985 * self.dc[1];
            self.dc = [z, flush(d)];
            let y = d * 1.6 * (250.0 / hz).powf(0.4).min(1.6);
            // the hardest notes press against the mouthpiece
            outputs[0][i] = level * y / (1.0 + 0.16 * y * y).sqrt();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, max_step, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn note(set: &[(usize, f32)], hz: f32, vel: f32, secs: f32) -> Vec<f32> {
        let mut d = Sax::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        let n = (secs * SR) as usize;
        run(&mut d, SR, &[Some(&vec![1.0; n]), Some(&vec![vel; n]), Some(&vec![hz; n]), None], n, 1).remove(0)
    }
    /// The pitch near `hz`: the repeat that fits best, to half a cent.
    fn cents(y: &[f32], hz: f32) -> f32 {
        let at = |c: f32| {
            let f = hz * (c / 1200.0).exp2();
            (1..=5).map(|k| mag(y, SR, f * k as f32).powi(2)).sum::<f32>()
        };
        (-40..=40).map(|c| c as f32 * 0.5).max_by(|a, b| at(*a).total_cmp(&at(*b))).unwrap()
    }
    /// Power above 1.5 kHz over all of it.
    fn bright(y: &[f32]) -> f32 {
        let (bin, s) = spectrum(y, SR);
        let sum = |a: f32, b: f32| s[(a / bin) as usize..(b / bin) as usize].iter().map(|v| v * v).sum::<f32>();
        sum(1500.0, 16000.0) / sum(60.0, 16000.0)
    }

    #[test]
    fn is_in_tune() {
        for hz in [73.42, 138.59, 261.63, 440.0, 830.6, 1318.5] {
            let c = cents(&note(&[(P_VIBRATO, 0.0), (P_AIR, 0.0)], hz, 0.8, 1.5)[24000..], hz);
            assert!(c.abs() < 4.0, "{hz} Hz is {c} cents off");
        }
    }

    #[test]
    fn harder_is_louder_and_brighter() {
        for hz in [138.59, 311.13, 622.25] {
            let y: Vec<Vec<f32>> = [0.15, 0.5, 1.0].iter().map(|v| note(&[(P_AIR, 0.0), (P_BREATH, 1.0)], hz, *v, 1.0)[24000..].to_vec()).collect();
            let (r, b): (Vec<f32>, Vec<f32>) = y.iter().map(|y| (rms(y), bright(y))).unzip();
            assert!(r[0] < r[1] && r[1] < r[2], "{hz}: level {r:?}");
            assert!(b[0] < b[1] && b[1] < b[2], "{hz}: brightness {b:?}");
            assert!(r[2] < 0.6, "{hz}: {}", r[2]);
        }
    }

    #[test]
    fn has_even_harmonics_like_a_cone() {
        // a clarinet, a straight tube, would lack the second one
        let y = note(&[(P_VIBRATO, 0.0)], 233.08, 0.8, 1.0);
        let (one, two) = (mag(&y[24000..], SR, 233.08), mag(&y[24000..], SR, 466.16));
        assert!(two > 0.5 * one, "{one} {two}");
    }

    #[test]
    fn scoops_up_and_falls_off() {
        let y = note(&[(P_SCOOP, 5.0), (P_SCOOP_TIME, 1.0), (P_VIBRATO, 0.0)], 440.0, 1.0, 3.0);
        let near = |y: &[f32], f: f32| mag(y, SR, f);
        assert!(near(&y[6000..12000], 440.0 * (-3.5f32 / 12.0).exp2()) > 2.0 * near(&y[6000..12000], 440.0));
        assert!(near(&y[96000..], 440.0) > 0.03);
        let mut d = Sax::new(SR);
        for (i, v) in [(P_FALL, 12.0), (P_RELEASE, 1.0), (P_VIBRATO, 0.0)] {
            d.set_param(i, v);
        }
        let gate: Vec<f32> = (0..144000).map(|i| if i < 48000 { 1.0 } else { 0.0 }).collect();
        let y = run(&mut d, SR, &[Some(&gate), None, Some(&vec![440.0; 144000]), None], 144000, 1).remove(0);
        let part = &y[48000 + 9000..48000 + 15000];
        assert!(near(part, 440.0 * (-4.2f32 / 12.0).exp2()) > 2.0 * near(part, 440.0), "on the way down");
        assert!(y[140000..].iter().all(|v| *v == 0.0), "then silent");
    }

    #[test]
    fn slurs_and_starts_without_clicks() {
        let n = 48000;
        let gate: Vec<f32> = (0..n).map(|i| if i % 12000 < 11000 { 1.0 } else { 0.0 }).collect();
        let hz: Vec<f32> = (0..n).map(|i| [220.0, 330.0, 293.0, 440.0][i / 6000 % 4]).collect();
        for set in [[(P_GROWL, 0.0), (P_BREATH, 1.0)], [(P_GROWL, 1.0), (P_BREATH, 1.0)]] {
            let mut d = Sax::new(SR);
            for (i, v) in set {
                d.set_param(i, v);
            }
            d.set_param(P_AIR, 0.0);
            d.set_param(P_TONGUE, 0.0);
            let y = run(&mut d, SR, &[Some(&gate), None, Some(&hz), None], n, 1).remove(0);
            assert!(max_step(&y) < 0.4 && y.iter().all(|v| v.abs() < 1.5), "{}", max_step(&y));
            assert!(max_step(&y[..200]) < 0.02, "starts with a click");
        }
    }

    #[test]
    fn every_corner_is_bounded() {
        for k in 0..64u32 {
            let b = |n: u32| (k >> n & 1) as f32;
            let set = [(P_HORN, b(0)), (P_REED, b(1)), (P_BODY, b(2)), (P_GROWL, b(3)), (P_AIR, b(4)), (P_BREATH, b(5)), (P_TONE, 20000.0), (P_LEVEL, 1.0), (P_VIBRATO, 200.0)];
            for hz in [30.0, 400.0, 3500.0] {
                let y = note(&set, hz, 1.0, 0.3);
                let peak = y.iter().fold(0.0f32, |m, v| m.max(v.abs()));
                assert!(peak > 0.003 && peak < 2.6, "corner {k} at {hz}: {peak}");
            }
        }
    }
}
