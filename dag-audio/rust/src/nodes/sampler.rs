use crate::node::{Ctx, Dsp, SampleData};
use crate::smooth::Smoothed;

/// 1: the sample plays to its end; 0: the end of the gate releases it.
pub const P_ONESHOT: usize = 0;
pub const P_TUNE: usize = 1;
pub const P_FINE: usize = 2;
pub const P_RELEASE: usize = 3;
pub const P_LEVEL: usize = 4;
/// Appended by the page: the id of the bank, and the sample number in it (0 = the one the note's
/// instrument names).
pub const P_BANK: usize = 5;
pub const P_NUMBER: usize = 6;

const BASE_HZ: f32 = 261.625_58;
/// Fade of a note cut by the next one, and of the last samples of a one-shot.
const CUT_MS: f32 = 2.0;
const END_FADE: f32 = 32.0;

#[derive(Clone, Copy, Default)]
struct Play {
    on: bool,
    number: u32,
    pos: f64,
    gain: f32,
    /// Gain lost per sample: 0 while held.
    fall: f32,
}

/// Plays samples of a Tracker's bank. Slots: 0 Gate, 1 Velocity, 2 Pitch (Hz, C4 = the sample's
/// own rate), 3 Instrument (its fraction × 256 is a start offset in 256 samples). Output 0: audio.
/// A new note starts the sample over while the old one fades out in 2 ms. Cubic interpolation.
pub struct Sampler {
    sr: f32,
    oneshot: bool,
    tune: f32,
    fine: f32,
    release_ms: f32,
    level: Smoothed,
    bank: u32,
    number: u32,
    gate: bool,
    vel: f32,
    /// The current note and the one it cut.
    plays: [Play; 2],
}

fn at(s: &SampleData, i: i64) -> f32 {
    let i = if s.loop_len > 0 && i >= (s.loop_start + s.loop_len) as i64 {
        s.loop_start as i64 + (i - s.loop_start as i64) % s.loop_len as i64
    } else {
        i
    };
    if i < 0 {
        0.0
    } else {
        s.pcm.get(i as usize).copied().unwrap_or(0.0)
    }
}

fn read(s: &SampleData, pos: f64) -> f32 {
    let i = pos.floor() as i64;
    let t = (pos - i as f64) as f32;
    let (a, b, c, d) = (at(s, i - 1), at(s, i), at(s, i + 1), at(s, i + 2));
    let c1 = 0.5 * (c - a);
    let c2 = a - 2.5 * b + 2.0 * c - 0.5 * d;
    let c3 = 0.5 * (d - a) + 1.5 * (b - c);
    ((c3 * t + c2) * t + c1) * t + b
}

impl Sampler {
    pub fn new(sr: f32) -> Sampler {
        Sampler {
            sr,
            oneshot: false,
            tune: 0.0,
            fine: 0.0,
            release_ms: 10.0,
            level: Smoothed::new(sr, 10.0).init(0.8),
            bank: u32::MAX,
            number: 0,
            gate: false,
            vel: 1.0,
            plays: [Play::default(); 2],
        }
    }
}

impl Play {
    fn next(&mut self, bank: &[SampleData], ratio: f32, sr: f32) -> f32 {
        if !self.on {
            return 0.0;
        }
        let Some(s) = bank.iter().find(|s| s.number == self.number) else {
            self.on = false;
            return 0.0;
        };
        let end = s.pcm.len() as f64;
        if s.loop_len > 0 {
            let stop = (s.loop_start + s.loop_len) as f64;
            if self.pos >= stop {
                self.pos = s.loop_start as f64 + (self.pos - s.loop_start as f64) % s.loop_len as f64;
            }
        } else if self.pos >= end {
            self.on = false;
            return 0.0;
        }
        let tail = if s.loop_len > 0 { 1.0 } else { ((end - self.pos) as f32 / END_FADE).min(1.0) };
        let y = read(s, self.pos) * self.gain * tail;
        self.pos += (ratio * s.rate / sr) as f64;
        self.gain -= self.fall;
        if self.gain <= 0.0 {
            self.on = false;
        }
        y
    }
}

impl Dsp for Sampler {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_ONESHOT => self.oneshot = value >= 0.5,
            P_TUNE => self.tune = value.clamp(-48.0, 48.0),
            P_FINE => self.fine = value.clamp(-100.0, 100.0),
            P_RELEASE => self.release_ms = value.clamp(CUT_MS, 10000.0),
            P_LEVEL => self.level.set_target(value.clamp(0.0, 2.0)),
            P_BANK => self.bank = value.max(0.0) as u32,
            P_NUMBER => self.number = value.round().clamp(0.0, 31.0) as u32,
            _ => {}
        }
    }

    fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let empty: &[SampleData] = &[];
        let bank = ctx.banks.iter().find(|(id, _)| *id == self.bank).map_or(empty, |(_, b)| &b[..]);
        let tune = ((self.tune + self.fine / 100.0) / 12.0).exp2();
        let cut = 1.0 / (CUT_MS * 0.001 * self.sr);
        let ramp = 1.0 / (0.004 * self.sr);
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            let v = if connected[1] { inputs[1][i] } else { 1.0 };
            if g && !self.gate {
                let old = self.plays[0];
                if old.on {
                    // the old note keeps its loudness while it fades, whatever the new one's is
                    let keep = if v > 1e-3 { old.gain * (self.vel / v).min(4.0) } else { 0.0 };
                    self.plays[1] = Play { gain: keep, fall: keep.max(1e-6) * cut, ..old };
                }
                let inst = inputs[3][i].max(0.0);
                let number = if self.number > 0 { self.number } else { inst as u32 };
                let offset = (inst.fract() as f64 * 256.0).round() * 256.0;
                self.plays[0] = Play { on: true, number, pos: offset, gain: 1.0, fall: 0.0 };
                self.vel = v;
            } else if !g && self.gate && !self.oneshot {
                self.plays[0].fall = 1.0 / (self.release_ms * 0.001 * self.sr);
            }
            self.gate = g;
            self.vel += (v - self.vel).clamp(-ramp, ramp);
            let hz = if connected[2] { inputs[2][i] } else { BASE_HZ };
            let ratio = (hz / BASE_HZ * tune).clamp(0.0, 64.0);
            let y = self.plays[0].next(bank, ratio, self.sr) + self.plays[1].next(bank, ratio, self.sr);
            outputs[0][i] = y * self.vel * self.level.next();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{ctx, mag, max_step, rms, run_with, sine};

    const SR: f32 = 48000.0;

    fn bank() -> Ctx {
        let mut c = ctx(SR);
        let s = |number, n, loop_len| SampleData {
            number,
            rate: 24000.0,
            loop_start: 0,
            loop_len,
            pcm: sine(24000.0, 300.0, 0.5, n),
        };
        c.banks.push((3, vec![s(1, 2400, 0), s(2, 800, 800)]));
        c
    }

    fn sampler(number: f32) -> Sampler {
        let mut s = Sampler::new(SR);
        s.set_param(P_LEVEL, 1.0);
        s.set_param(P_BANK, 3.0);
        s.set_param(P_NUMBER, number);
        s.level = Smoothed::new(SR, 10.0).init(1.0);
        s
    }

    fn play(s: &mut Sampler, gate: &[f32], vel: Option<&[f32]>, hz: f32, inst: f32) -> Vec<f32> {
        let n = gate.len();
        let (p, k) = (vec![hz; n], vec![inst; n]);
        run_with(s, &bank(), &[Some(gate), vel, Some(&p), Some(&k)], n, 1, |_, _| {}).remove(0)
    }

    #[test]
    fn pitch_loop_and_end() {
        let on = vec![1.0; 24000];
        let one = play(&mut sampler(1.0), &on, None, BASE_HZ, 0.0);
        assert!(mag(&one[..4096], SR, 300.0) > 0.4);
        assert!(one[4801..].iter().all(|&x| x == 0.0), "a sample without a loop ends");
        let octave = play(&mut sampler(2.0), &on, None, BASE_HZ * 2.0, 0.0);
        assert!(mag(&octave[12000..20000], SR, 600.0) > 0.45, "looped, an octave up");
        let by_inst = play(&mut sampler(0.0), &on, None, BASE_HZ * 2.0, 2.0);
        assert_eq!(by_inst, octave, "number 0 follows the note's instrument");
        assert!(play(&mut sampler(9.0), &on, None, BASE_HZ, 0.0).iter().all(|&x| x == 0.0), "no such sample");
    }

    #[test]
    fn release_oneshot_and_no_clicks() {
        let n = 12000;
        let gate: Vec<f32> = (0..n).map(|i| if i < 1000 || (3000..3777).contains(&i) || i > 3777 { 1.0 } else { 0.0 }).collect();
        let vel: Vec<f32> = (0..n).map(|i| if i < 3777 { 1.0 } else { 0.4 }).collect();
        let held = play(&mut sampler(2.0), &gate, Some(&vel), BASE_HZ, 0.0);
        assert!(rms(&held[1600..2900]) == 0.0, "released");
        let steady = max_step(&sine(SR, 300.0, 0.5, 4800));
        assert!(max_step(&held) < 3.0 * steady, "{} vs {steady}", max_step(&held));
        let mut s = sampler(1.0);
        s.set_param(P_ONESHOT, 1.0);
        let shot = play(&mut s, &gate, None, BASE_HZ, 0.0);
        assert!(rms(&shot[1600..2900]) > 0.3, "one-shot plays through");
    }

    #[test]
    fn offset_starts_inside() {
        let on = vec![1.0; 6000];
        let o = play(&mut sampler(1.0), &on, None, BASE_HZ, 1.0 + 4.0 / 256.0);
        let len = o.iter().rposition(|&x| x != 0.0).unwrap_or(0);
        assert!((len as i64 - (2400 - 1024) * 2).abs() < 8, "{len}");
    }
}
