use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_CHORD: usize = 0;
pub const P_DECAY: usize = 1;
pub const P_BRIGHT: usize = 2;
pub const P_PICK: usize = 3;
pub const P_POSITION: usize = 4;
pub const P_PICKUP: usize = 5;
pub const P_MUTE: usize = 6;
pub const P_CTL_AMOUNT: usize = 7;
pub const P_VIBRATO: usize = 8;
pub const P_VIBRATO_RATE: usize = 9;
pub const P_VIBRATO_WAIT: usize = 10;
pub const P_SLIDE: usize = 11;
pub const P_SLIDE_TIME: usize = 12;
pub const P_STRUM: usize = 13;
pub const P_DETUNE: usize = 14;
pub const P_RELEASE: usize = 15;
pub const P_LEVEL: usize = 16;

/// Chords (param 0): one string, a fifth above it, a fifth and an octave, an octave, a fourth below the octave.
pub const CHORDS: [&[f32]; 5] = [&[0.0], &[0.0, 7.0], &[0.0, 7.0, 12.0], &[0.0, 12.0], &[0.0, 5.0, 12.0]];
const STRINGS: usize = 3;
const MIN_HZ: f32 = 25.0;
const EXC: usize = 4096;
/// How often what follows the pitch is worked out anew, in samples.
const EVERY: usize = 8;

struct StringLine {
    line: Vec<f32>,
    at: usize,
    /// The pick: what it puts into the string, sample by sample, and how far it has come (it waits while negative).
    exc: Vec<f32>,
    exc_len: usize,
    exc_at: isize,
    lp: f32,
    /// Worked out every few samples: the period, the loop's low-pass and its delay, what a round keeps.
    period: f32,
    a: f32,
    lag: f32,
    keep: f32,
    on: bool,
}

/// Guitar: up to three steel strings after Karplus and Strong, picked together as a power chord. Each is a
/// delay line one period long with a low-pass in it that follows the note, so low strings are not duller
/// than high ones. The hand on the bridge (palm mute) makes the low-pass darker and the note short; the
/// pick is a click with a little scrape, lacking what the pick's place on the string leaves out; the pickup
/// hears the string at one place and so lacks other overtones. The pitch is followed while the note rings,
/// so a slide in the track bends the string. No amplifier: put a Guitar Amp below.
/// Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value: palm mute).
pub struct Guitar {
    sr: f32,
    chord: usize,
    decay: f32,
    bright: f32,
    pick: f32,
    position: f32,
    pickup: f32,
    mute: f32,
    ctl_amount: f32,
    vibrato: f32,
    vibrato_rate: f32,
    vibrato_wait: f32,
    slide: f32,
    slide_time: f32,
    strum: f32,
    detune: f32,
    release: f32,
    level: Smoothed,
    strings: Vec<StringLine>,
    gate: bool,
    /// Seconds since the note began, and the vibrato's turn.
    age: f32,
    turn: f32,
    tick: usize,
    rng: u32,
}

impl Guitar {
    pub fn new(sr: f32) -> Guitar {
        let n = (sr / MIN_HZ) as usize + 8;
        Guitar {
            sr,
            chord: 0,
            decay: 4.0,
            bright: 0.6,
            pick: 0.6,
            position: 0.14,
            pickup: 0.12,
            mute: 0.0,
            ctl_amount: 1.0,
            vibrato: 0.0,
            vibrato_rate: 5.5,
            vibrato_wait: 0.3,
            slide: 0.0,
            slide_time: 0.06,
            strum: 4.0,
            detune: 4.0,
            release: 0.08,
            level: Smoothed::new(sr, 10.0).init(0.7),
            strings: (0..STRINGS)
                .map(|_| StringLine { line: vec![0.0; n], at: 0, exc: vec![0.0; EXC], exc_len: 0, exc_at: 0, lp: 0.0, period: 100.0, a: 1.0, lag: 0.0, keep: 0.0, on: false })
                .collect(),
            gate: false,
            age: 0.0,
            turn: 0.0,
            tick: 0,
            rng: 0x2545_F491,
        }
    }

    fn string_hz(&self, hz: f32, k: usize) -> f32 {
        let st = CHORDS[self.chord][k.min(CHORDS[self.chord].len() - 1)];
        // the strings of a chord are a hair apart, as no guitar is in tune with itself
        let cents = self.detune * [0.0, 1.0, -0.6][k];
        (hz * ((st + cents / 100.0) / 12.0).exp2()).clamp(MIN_HZ, 0.2 * self.sr)
    }

    /// The pick's stroke for string k: a click and a little scrape through two low-passes, less its own
    /// echo from the pick's place on the string; as loud over one period whatever the note.
    fn strike(&mut self, hz: f32, vel: f32) {
        let count = CHORDS[self.chord].len();
        let hard = (self.pick * (0.55 + 0.45 * vel)).clamp(0.0, 1.0);
        let soft = 1.0 - (-std::f32::consts::TAU * 350.0 * (hard * 5.3).exp2() / self.sr).exp();
        for k in 0..STRINGS {
            let on = k < count;
            let f = self.string_hz(hz, k);
            let period = self.sr / f;
            let back = ((self.position * period) as usize).max(1);
            let len = ((period as usize) + back + 64).min(EXC);
            let s = &mut self.strings[k];
            // what still rings is stopped by the pick that touches the string
            for v in s.line.iter_mut() {
                *v *= 0.2;
            }
            s.on = on;
            if !on {
                s.exc_len = 0;
                continue;
            }
            let (mut l1, mut l2) = (0.0f32, 0.0f32);
            for n in 0..len {
                self.rng ^= self.rng << 13;
                self.rng ^= self.rng >> 17;
                self.rng ^= self.rng << 5;
                let white = (self.rng >> 8) as f32 / (1 << 23) as f32 - 1.0;
                let e = if n == 0 { 1.0 } else { 0.0 } + if n < back { 0.12 * white * (1.0 - n as f32 / back as f32) } else { 0.0 };
                l1 += soft * (e - l1);
                l2 += soft * (l1 - l2);
                s.exc[n] = l2;
            }
            for n in (back..len).rev() {
                s.exc[n] -= s.exc[n - back];
            }
            let rms = (s.exc[..len].iter().map(|v| v * v).sum::<f32>() / period).sqrt().max(1e-9);
            let peak = s.exc[..len].iter().fold(0.0f32, |m, v| m.max(v.abs())).max(1e-9);
            let gain = vel * (0.3 + 0.7 * vel) * (0.25 / rms).min(0.7 / peak) / (count as f32).sqrt();
            for v in s.exc[..len].iter_mut() {
                *v *= gain;
            }
            s.exc_len = len;
            s.exc_at = -((k as f32 * self.strum * 0.001 * self.sr) as isize);
        }
        self.age = 0.0;
    }
}

fn read(line: &[f32], at: usize, back: f32) -> f32 {
    let n = line.len();
    let i = back as usize;
    let t = back - i as f32;
    let g = |k: usize| line[(at + 2 * n - k) % n];
    let (a, b, c, d) = (g(i - 1), g(i), g(i + 1), g(i + 2));
    let c1 = 0.5 * (c - a);
    let c2 = a - 2.5 * b + 2.0 * c - 0.5 * d;
    let c3 = 0.5 * (d - a) + 1.5 * (b - c);
    ((c3 * t + c2) * t + c1) * t + b
}

impl Dsp for Guitar {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_CHORD => self.chord = (v.round().max(0.0) as usize).min(CHORDS.len() - 1),
            P_DECAY => self.decay = v.clamp(0.1, 30.0),
            P_BRIGHT => self.bright = v.clamp(0.0, 1.0),
            P_PICK => self.pick = v.clamp(0.0, 1.0),
            P_POSITION => self.position = v.clamp(0.03, 0.5),
            P_PICKUP => self.pickup = v.clamp(0.04, 0.5),
            P_MUTE => self.mute = v.clamp(0.0, 1.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(-1.0, 1.0),
            P_VIBRATO => self.vibrato = v.clamp(0.0, 200.0),
            P_VIBRATO_RATE => self.vibrato_rate = v.clamp(0.1, 12.0),
            P_VIBRATO_WAIT => self.vibrato_wait = v.clamp(0.0, 4.0),
            P_SLIDE => self.slide = v.clamp(0.0, 12.0),
            P_SLIDE_TIME => self.slide_time = v.clamp(0.005, 2.0),
            P_STRUM => self.strum = v.clamp(0.0, 60.0),
            P_DETUNE => self.detune = v.clamp(0.0, 30.0),
            P_RELEASE => self.release = v.clamp(0.01, 10.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let tau = std::f32::consts::TAU;
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            let hz = if connected[2] { inputs[2][i] } else { 110.0 }.clamp(MIN_HZ, 0.2 * self.sr);
            if g && !self.gate {
                let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.strike(hz, vel);
                self.tick = 0;
            }
            self.gate = g;
            if self.tick == 0 {
                let ctl = if connected[3] { inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
                let m = (self.mute + self.ctl_amount * ctl).clamp(0.0, 1.0);
                // the finger slides up to the note, and shakes it once it has been held a while
                let below = self.slide * (1.0 - self.age / self.slide_time).max(0.0).powi(2);
                let shake = self.vibrato * ((self.age - self.vibrato_wait) / self.vibrato_wait.max(0.05)).clamp(0.0, 1.0) * self.turn.sin();
                let bend = ((shake / 100.0 - below) / 12.0).exp2();
                let b = self.bright * (1.0 - 0.9 * m);
                for k in 0..STRINGS {
                    let f = (self.string_hz(hz, k) * bend).clamp(MIN_HZ, 0.2 * self.sr);
                    let w = tau * f / self.sr;
                    // the low-pass lets through so many overtones: 1.5 under the hand, 45 on an open bright string
                    let a = (1.0 - (-w * (1.5 + 44.0 * b * b)).exp()).min(0.98);
                    let (re, im) = (1.0 - (1.0 - a) * w.cos(), (1.0 - a) * w.sin());
                    let time = if g { self.decay * (110.0 / f).clamp(0.2, 4.0).powf(0.35) * 0.03f32.powf(m) } else { self.release };
                    let s = &mut self.strings[k];
                    s.period = self.sr / f;
                    s.a = a;
                    s.lag = im.atan2(re) / w;
                    // the note itself dies in `time`; what the low-pass takes from it is given back, but never more than all
                    s.keep = ((0.001f32.ln() / (time * f)).exp() * (re * re + im * im).sqrt() / a).min(0.9997);
                }
            }
            self.tick = (self.tick + 1) % EVERY;
            self.age += 1.0 / self.sr;
            self.turn = (self.turn + tau * self.vibrato_rate / self.sr) % tau;
            let mut y = 0.0;
            for s in self.strings.iter_mut() {
                if !s.on {
                    continue;
                }
                let mut x = 0.0;
                if s.exc_at < s.exc_len as isize {
                    if s.exc_at >= 0 {
                        x = s.exc[s.exc_at as usize];
                    }
                    s.exc_at += 1;
                }
                let back = (s.period - s.lag - 1.0).max(2.0);
                s.lp += s.a * (read(&s.line, s.at, back) - s.lp);
                s.lp = flush(s.lp);
                let v = flush(s.keep * s.lp + x);
                let n = s.line.len();
                s.at = (s.at + 1) % n;
                s.line[s.at] = v;
                // the pickup: the string where it lies under it, which is the wave and its echo from the bridge
                let near = (self.pickup * s.period).max(1.0);
                let (j, t) = (near as usize, near.fract());
                let past = (1.0 - t) * s.line[(s.at + 2 * n - j) % n] + t * s.line[(s.at + 2 * n - j - 1) % n];
                y += (v - past) / (2.0 * (std::f32::consts::PI * self.pickup).sin());
            }
            outputs[0][i] = y * self.level.next();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run};

    const SR: f32 = 48000.0;

    fn play(hz: &[f32], ctl: f32, params: &[(usize, f32)], gate: usize) -> Vec<f32> {
        let n = hz.len();
        let mut d = Guitar::new(SR);
        for &(p, v) in [(P_LEVEL, 1.0), (P_DETUNE, 0.0), (P_STRUM, 0.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let g: Vec<f32> = (0..n).map(|i| if i < gate { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), Some(&vec![1.0; n]), Some(hz), Some(&vec![ctl; n])], n, 1).remove(0);
        assert!(o.iter().all(|v| v.is_finite() && v.abs() < 3.0), "{}", o.iter().fold(0.0f32, |m, v| m.max(v.abs())));
        o
    }

    fn loudest(x: &[f32], from: f32, to: f32) -> f32 {
        let steps = ((to - from) / 0.25) as usize;
        (0..steps).map(|k| from + 0.25 * k as f32).max_by(|&a, &b| mag(x, SR, a).total_cmp(&mag(x, SR, b))).unwrap()
    }

    #[test]
    fn a_string_is_in_tune_high_and_low_and_rings_until_it_is_let_go() {
        for hz in [82.41f32, 220.0, 659.26] {
            let o = play(&vec![hz; 48000], 0.0, &[], 48000);
            let at = loudest(&o[4000..40000], hz * 0.97, hz * 1.03);
            assert!((at / hz - 1.0).abs() < 0.004, "{hz}: {at}");
            // the note itself is still there after most of a second, though the pick's brightness has gone
            assert!(rms(&o[..12000]) > 0.05 && mag(&o[36000..], SR, at) > 0.07 * mag(&o[..12000], SR, at), "{hz}: {} {}", rms(&o[..12000]), mag(&o[36000..], SR, at) / mag(&o[..12000], SR, at));
        }
        let o = play(&vec![110.0; 48000], 0.0, &[], 12000);
        assert!(rms(&o[30000..]) < 2e-3, "{}", rms(&o[30000..]));
    }

    #[test]
    fn the_hand_on_the_bridge_makes_a_note_short_and_dull() {
        let (open, muted) = (play(&vec![82.41; 48000], 0.0, &[], 48000), play(&vec![82.41; 48000], 1.0, &[], 48000));
        assert!(rms(&muted[24000..]) < 0.05 * rms(&open[24000..]), "{} {}", rms(&muted[24000..]), rms(&open[24000..]));
        let high = |x: &[f32]| (8..20).map(|k| mag(&x[2400..9600], SR, 82.41 * k as f32)).sum::<f32>() / mag(&x[2400..9600], SR, 82.41);
        assert!(high(&muted) < 0.3 * high(&open), "{} {}", high(&muted), high(&open));
        // and it is still the same note
        let at = loudest(&muted[1000..9000], 78.0, 87.0);
        assert!((at / 82.41 - 1.0).abs() < 0.02, "{at}");
        // the knob does what the track's control does
        let knob = play(&vec![82.41; 48000], 0.0, &[(P_MUTE, 1.0)], 48000);
        assert!(rms(&knob[24000..]) < 0.05 * rms(&open[24000..]));
    }

    #[test]
    fn a_power_chord_has_its_fifth_and_its_octave() {
        let one = play(&vec![110.0; 24000], 0.0, &[], 24000);
        let three = play(&vec![110.0; 24000], 0.0, &[(P_CHORD, 2.0)], 24000);
        let fifth = 110.0 * (7.0f32 / 12.0).exp2();
        assert!(mag(&three[2000..], SR, fifth) > 0.3 * mag(&three[2000..], SR, 110.0), "{} {}", mag(&three[2000..], SR, fifth), mag(&three[2000..], SR, 110.0));
        assert!(mag(&one[2000..], SR, fifth) < 0.05 * mag(&one[2000..], SR, 110.0));
        assert!(mag(&three[2000..], SR, 220.0) > 1.3 * mag(&one[2000..], SR, 220.0) * mag(&three[2000..], SR, 110.0) / mag(&one[2000..], SR, 110.0));
    }

    #[test]
    fn the_string_follows_a_slide_and_shakes_under_the_finger() {
        // the track slides a tone up while the note rings: the string goes with it, and nothing is picked anew
        let hz: Vec<f32> = (0..48000).map(|i| 110.0 * ((i as f32 / 24000.0).min(1.0) * 2.0 / 12.0).exp2()).collect();
        let o = play(&hz, 0.0, &[], 48000);
        let at = loudest(&o[30000..46000], 115.0, 130.0);
        assert!((at / 123.47 - 1.0).abs() < 0.006, "{at}");
        // vibrato: the note is spread over more than its own place
        let (still, shaken) = (play(&vec![220.0; 48000], 0.0, &[], 48000), play(&vec![220.0; 48000], 0.0, &[(P_VIBRATO, 60.0), (P_VIBRATO_WAIT, 0.1)], 48000));
        let off = |x: &[f32]| mag(&x[14000..46000], SR, 226.0) / mag(&x[14000..46000], SR, 220.0);
        assert!(off(&shaken) > 5.0 * off(&still), "{} {}", off(&shaken), off(&still));
        // a slide in: the note begins below
        let slid = play(&vec![220.0; 24000], 0.0, &[(P_SLIDE, 2.0), (P_SLIDE_TIME, 0.5)], 24000);
        assert!(loudest(&slid[..6000], 190.0, 225.0) < 214.0, "{}", loudest(&slid[..6000], 190.0, 225.0));
    }

    #[test]
    fn a_hard_pick_is_brighter_and_a_note_picked_again_starts_anew() {
        let high = |x: &[f32]| (6..16).map(|k| mag(&x[..9600], SR, 110.0 * k as f32)).sum::<f32>() / mag(&x[..9600], SR, 110.0);
        let (soft, hard) = (play(&vec![110.0; 12000], 0.0, &[(P_PICK, 0.1)], 12000), play(&vec![110.0; 12000], 0.0, &[(P_PICK, 1.0)], 12000));
        assert!(high(&hard) > 2.0 * high(&soft), "{} {}", high(&hard), high(&soft));
        let mut d = Guitar::new(SR);
        d.set_param(P_LEVEL, 1.0);
        let g: Vec<f32> = (0..48000).map(|i| if i % 6000 < 5900 { 1.0 } else { 0.0 }).collect();
        let o = run(&mut d, SR, &[Some(&g), None, Some(&vec![110.0; 48000]), None], 48000, 1).remove(0);
        // eight strokes are no louder than one: the pick stops what rang
        assert!(o.iter().all(|v| v.is_finite()) && rms(&o[42000..]) < 1.5 * rms(&o[..6000]), "{} {}", rms(&o[42000..]), rms(&o[..6000]));
    }
}
