use super::ensemble::read;
use crate::node::{Ctx, Dsp};

pub const P_MODE: usize = 0;
pub const P_TEMPO: usize = 1;
pub const P_FALL: usize = 2;

const KEEP_S: f32 = 5.0;
/// C4 repeats a sixteenth; an octave up halves it.
const BASE_HZ: f32 = 261.625_58;
const FADE_IN_S: f32 = 0.0007;
const FADE_OUT_S: f32 = 0.0025;
const SWITCH_S: f32 = 0.003;

/// Glitch: lets the sound through until a note comes. While the note is held it catches the slice
/// that begins there and repeats it, C4 a sixteenth at Tempo, every octave up half of that, so high
/// notes turn the slice into a tone. Modes: 0 repeat, 1 every second repeat backwards, 2 tape stop
/// (the sound slows down to a halt over that length). Slots: 0 Audio, 1 Pitch (Hz), 2 Gate; without a
/// gate a pitch over 8 Hz counts as held.
pub struct Glitch {
    sr: f32,
    mode: u32,
    tempo: f32,
    fall: f32,
    buf: Vec<f32>,
    w: usize,
    on: bool,
    /// Samples since the note began, since the running repeat began, its length and number.
    t: usize,
    at: usize,
    len: usize,
    turn: u32,
    /// 0 the live sound, 1 the slice.
    blend: f32,
    last: f32,
    /// What was heard, and the step a new note over a held one would make: it fades out.
    heard: f32,
    slip: f32,
}

impl Glitch {
    pub fn new(sr: f32) -> Glitch {
        Glitch {
            sr,
            mode: 0,
            tempo: 120.0,
            fall: 0.0,
            buf: vec![0.0; ((KEEP_S * sr) as usize).next_power_of_two()],
            w: 0,
            on: false,
            t: 0,
            at: 0,
            len: 1,
            turn: 0,
            blend: 0.0,
            last: 0.0,
            heard: 0.0,
            slip: 0.0,
        }
    }
    fn slice(&self, hz: f32) -> usize {
        let s = 15.0 / self.tempo * BASE_HZ / hz.clamp(8.0, 8000.0);
        ((s * self.sr) as usize).clamp(16, (KEEP_S * 0.9 * self.sr) as usize)
    }
}

impl Dsp for Glitch {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_MODE => self.mode = v.round().clamp(0.0, 2.0) as u32,
            P_TEMPO => self.tempo = v.clamp(32.0, 300.0),
            P_FALL => self.fall = v.clamp(-12.0, 12.0),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let mask = self.buf.len() - 1;
        let (fin, fout) = (FADE_IN_S * self.sr, FADE_OUT_S * self.sr);
        for i in 0..frames {
            let x = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            self.w = (self.w + 1) & mask;
            self.buf[self.w] = x;
            let hz = inputs[1][i];
            let on = if connected[2] { inputs[2][i] >= 0.5 } else { hz >= 8.0 };
            if on && !self.on {
                self.t = 0;
                self.at = 0;
                self.turn = 0;
                self.len = self.slice(hz);
                self.slip = if self.blend > 0.0 { self.heard - x } else { 0.0 };
            }
            self.on = on;
            let mut wet = self.last;
            if on {
                if self.mode == 2 {
                    let total = self.len as f32;
                    let t = (self.t as f32).min(total);
                    // a steady brake: the tape has gone this far
                    let gone = t - t * t / (2.0 * total);
                    let behind = self.t as f32 - gone;
                    let end = ((total - t) / (0.15 * total)).min(1.0);
                    wet = if self.t >= self.len || behind > mask as f32 - 8.0 { 0.0 } else { end * read(&self.buf, self.w, behind.max(2.0)) };
                } else if self.turn > 0 {
                    let len = self.len as f32;
                    let mut p = self.at as f32 * (self.turn as f32 * self.fall / 12.0).exp2() % len;
                    if self.mode == 1 && self.turn % 2 == 1 {
                        p = len - 1.0 - p;
                    }
                    let edge = (self.at as f32 / fin).min((len - self.at as f32) / fout).min(1.0);
                    let behind = self.t as f32 - p;
                    wet = if behind > mask as f32 - 8.0 { 0.0 } else { edge * read(&self.buf, self.w, behind.max(2.0)) };
                } else {
                    wet = x * ((self.len - self.at) as f32 / fout).min(1.0);
                }
                self.t += 1;
                self.at += 1;
                if self.mode != 2 && self.at >= self.len {
                    // a slide to another pitch takes effect here, on the same slice of sound
                    self.at = 0;
                    self.turn += 1;
                    self.len = self.slice(hz);
                }
            }
            self.last = wet;
            let step = 1.0 / (SWITCH_S * self.sr);
            self.blend = if on { 1.0 } else { (self.blend - step).max(0.0) };
            self.slip *= 1.0 - 4.0 * step;
            self.heard = if self.blend > 0.0 { x + (wet - x) * self.blend + self.slip } else { x };
            outputs[0][i] = self.heard;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{max_step, rms, run, sine};

    const SR: f32 = 48000.0;

    /// Audio counts up in 1/48000 steps; the note is held from 0.25 s to 0.75 s.
    fn ramp(mode: f32, hz: f32) -> Vec<f32> {
        let mut d = Glitch::new(SR);
        d.set_param(P_MODE, mode);
        let x: Vec<f32> = (0..48000).map(|i| i as f32 / 48000.0).collect();
        let g: Vec<f32> = (0..48000).map(|i| if (12000..36000).contains(&i) { 1.0 } else { 0.0 }).collect();
        run(&mut d, SR, &[Some(&x), Some(&vec![hz; 48000]), Some(&g)], 48000, 1).remove(0)
    }

    #[test]
    fn repeats_the_slice_the_note_began_on() {
        let y = ramp(0.0, BASE_HZ); // a sixteenth at 120 BPM: 6000 samples
        let at = |i: usize| (y[i] * 48000.0).round() as i32;
        assert_eq!((at(5000), at(12500), at(17000)), (5000, 12500, 17000), "live, and the slice itself");
        assert_eq!((at(18500), at(24500), at(35000)), (12500, 12500, 17000), "then again and again");
        assert_eq!(at(40000), 40000, "live after the note");
        let y = ramp(0.0, 2.0 * BASE_HZ);
        assert_eq!((y[15500] * 48000.0).round(), 12500.0, "an octave up: half as long");
        let y = ramp(1.0, BASE_HZ);
        assert_eq!((y[18500] * 48000.0).round(), 17499.0, "backwards");
    }

    #[test]
    fn tape_stop_slows_to_silence() {
        let mut d = Glitch::new(SR);
        d.set_param(P_MODE, 2.0);
        let x = sine(SR, 1000.0, 0.5, 48000);
        let y = run(&mut d, SR, &[Some(&x), Some(&vec![0.5 * BASE_HZ; 48000]), None], 48000, 1).remove(0);
        let ups = |r: std::ops::Range<usize>| y[r].windows(2).filter(|w| w[0] < 0.0 && w[1] >= 0.0).count();
        assert!(ups(0..2400) > 2 * ups(7200..9600), "{} {}", ups(0..2400), ups(7200..9600));
        assert!(rms(&y[12100..]) < 1e-6);
    }

    #[test]
    fn does_not_click() {
        let mut d = Glitch::new(SR);
        let x = sine(SR, 200.0, 0.5, 48000);
        let hz: Vec<f32> = (0..48000).map(|i| if i % 9000 < 4500 { 3.3 * BASE_HZ } else { 0.0 }).collect();
        let y = run(&mut d, SR, &[Some(&x), Some(&hz), None], 48000, 1).remove(0);
        assert!(max_step(&y) < 0.06, "{}", max_step(&y));
        let y = run(&mut Glitch::new(SR), SR, &[Some(&x), None, None], 48000, 1).remove(0);
        assert_eq!(y, x, "nothing without a note");
    }
}
