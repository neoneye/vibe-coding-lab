use super::space::pan_gains;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_SIZE: usize = 0;
pub const P_DENSITY: usize = 1;
pub const P_BACK: usize = 2;
pub const P_SPRAY: usize = 3;
pub const P_PITCH: usize = 4;
pub const P_SCATTER: usize = 5;
pub const P_SCATTER_SHARE: usize = 6;
pub const P_REVERSE: usize = 7;
pub const P_SOFT: usize = 8;
pub const P_WIDTH: usize = 9;
pub const P_FREEZE: usize = 10;
pub const P_FEEDBACK: usize = 11;
pub const P_DRY: usize = 12;
pub const P_WET: usize = 13;

const SECONDS: f32 = 5.2;
const GRAINS: usize = 64;
const C4: f32 = 261.625_58;

#[derive(Clone, Copy, Default)]
struct Grain {
    on: bool,
    /// Where it reads (samples behind the write head would move, so this is an absolute place), and how fast.
    pos: f64,
    speed: f64,
    /// 0..1 through the grain.
    t: f32,
    dt: f32,
    gain: [f32; 2],
}

/// Grains: cuts what it has just heard into short grains and scatters them: up to 64 at once, each with a place in the
/// past, a pitch, a direction and a place between left and right of its own. Freeze, or a note in the second slot, stops
/// the recording, and the moment sounds on for as long as you like; the note also sets its pitch (C4 as recorded).
/// Slots: 0 Left, 1 Right, 2 Pitch of the note, 3 Gate of the note. Outputs 0 Left, 1 Right, 2 Mono.
pub struct Grains {
    sr: f32,
    size: f32,
    density: f32,
    back: f32,
    spray: f32,
    pitch: f32,
    scatter: u32,
    share: f32,
    reverse: f32,
    soft: f32,
    width: f32,
    freeze: bool,
    feedback: Smoothed,
    dry: Smoothed,
    wet: Smoothed,
    buf: [Vec<f32>; 2],
    w: usize,
    grains: [Grain; GRAINS],
    /// Samples until the next grain starts.
    wait: f32,
    rng: u32,
    last: [f32; 2],
    /// How much the recording moves: 1, or 0 once frozen.
    run: f32,
}

impl Grains {
    pub fn new(sr: f32) -> Grains {
        let n = ((SECONDS * sr) as usize).next_power_of_two();
        let s = |v: f32| Smoothed::new(sr, 15.0).init(v);
        Grains {
            sr,
            size: 0.09,
            density: 25.0,
            back: 0.12,
            spray: 0.06,
            pitch: 0.0,
            scatter: 0,
            share: 0.3,
            reverse: 0.0,
            soft: 1.0,
            width: 0.8,
            freeze: false,
            feedback: s(0.0),
            dry: s(1.0),
            wet: s(0.6),
            buf: [vec![0.0; n], vec![0.0; n]],
            w: 0,
            grains: [Grain::default(); GRAINS],
            wait: 0.0,
            rng: 0x9E37_79B9,
            last: [0.0; 2],
            run: 1.0,
        }
    }
    /// 0..1
    fn rnd(&mut self) -> f32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        (self.rng >> 8) as f32 / (1 << 24) as f32
    }
}

impl Dsp for Grains {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_SIZE => self.size = v.clamp(5.0, 1500.0) * 0.001,
            P_DENSITY => self.density = v.clamp(0.5, 300.0),
            P_BACK => self.back = v.clamp(0.0, 4000.0) * 0.001,
            P_SPRAY => self.spray = v.clamp(0.0, 3000.0) * 0.001,
            P_PITCH => self.pitch = v.clamp(-36.0, 36.0),
            P_SCATTER => self.scatter = v.round().clamp(0.0, 4.0) as u32,
            P_SCATTER_SHARE => self.share = v.clamp(0.0, 1.0),
            P_REVERSE => self.reverse = v.clamp(0.0, 1.0),
            P_SOFT => self.soft = v.clamp(0.0, 1.0),
            P_WIDTH => self.width = v.clamp(0.0, 1.0),
            P_FREEZE => self.freeze = v >= 0.5,
            P_FEEDBACK => self.feedback.set_target(v.clamp(0.0, 0.95)),
            P_DRY => self.dry.set_target(v.clamp(0.0, 1.0)),
            P_WET => self.wet.set_target(v.clamp(0.0, 2.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let len = self.buf[0].len();
        let mask = len - 1;
        let longest = (len - 64) as f32;
        for i in 0..frames {
            let held = connected[2] && (if connected[3] { inputs[3][i] } else { inputs[2][i] }) >= 0.5;
            let frozen = self.freeze || held;
            self.run = (self.run + if frozen { -0.004 } else { 0.004 }).clamp(0.0, 1.0);
            let x = [0, 1].map(|c| if inputs[c][i].is_finite() { inputs[c][i] } else { 0.0 });
            let fb = self.feedback.next();
            if self.run > 0.0 {
                // what the grains play goes back in, bent before it can run away
                for c in 0..2 {
                    let y = x[c] * self.run + fb * self.last[c];
                    self.buf[c][self.w] = flush(if y.abs() > 0.8 { (0.8 + 0.4 * ((y.abs() - 0.8) / 0.4).tanh()).copysign(y) } else { y });
                }
                self.w = (self.w + 1) & mask;
            }
            self.wait -= 1.0;
            if self.wait <= 0.0 {
                // not quite regular: regular grains hum at their own rate
                self.wait += self.sr / self.density * (0.55 + 0.9 * self.rnd());
                if let Some(k) = (0..GRAINS).find(|&k| !self.grains[k].on) {
                    let note = if held && connected[2] && inputs[2][i] > 8.0 { 12.0 * (inputs[2][i] / C4).log2() } else { 0.0 };
                    let pick = self.rnd();
                    let set: &[f32] = match self.scatter {
                        0 => &[0.0],
                        1 => &[12.0, -12.0],
                        2 => &[12.0, 7.0, 19.0, -5.0],
                        3 => &[12.0, 24.0, 36.0],
                        _ => &[-0.18, 0.17, 0.09, -0.11],
                    };
                    let mut semis = self.pitch + note;
                    if self.rnd() < self.share {
                        semis += set[(pick * set.len() as f32) as usize % set.len()];
                    }
                    let mut speed = (semis / 12.0).exp2();
                    let n = (self.size * self.sr * (0.8 + 0.4 * self.rnd())).max(32.0);
                    // far enough back that a fast grain does not overtake the recording, near enough to stay inside it
                    let ahead = n * speed;
                    let mut back = (self.back + self.spray * self.rnd()) * self.sr;
                    let turn = self.rnd() < self.reverse;
                    if turn {
                        back = back.clamp(8.0, (longest - ahead).max(8.0));
                        speed = -speed;
                    } else {
                        back = back.clamp(0.0, (longest - n).max(0.0)) + (ahead - n * if frozen { 0.0 } else { 1.0 }).max(0.0) + 8.0;
                        back = back.min(longest);
                    }
                    let pan = (2.0 * self.rnd() - 1.0) * self.width;
                    let (l, r) = pan_gains(pan);
                    self.grains[k] = Grain {
                        on: true,
                        pos: (self.w as f64 - back as f64).rem_euclid(len as f64),
                        speed: speed as f64,
                        t: 0.0,
                        dt: 1.0 / n,
                        gain: [l, r],
                    };
                }
            }
            let mut y = [0.0f32; 2];
            // a window between a hump and a block with short ramps
            let edge = 0.5 * self.soft + 0.02;
            for g in self.grains.iter_mut().filter(|g| g.on) {
                let d = (g.t.min(1.0 - g.t) / edge).clamp(0.0, 1.0);
                let win = d * d * (3.0 - 2.0 * d);
                let k = g.pos as usize;
                let t = (g.pos - k as f64) as f32;
                let (a, b) = (k & mask, (k + 1) & mask);
                for c in 0..2 {
                    let s = self.buf[c][a] + t * (self.buf[c][b] - self.buf[c][a]);
                    y[c] += s * win * g.gain[c];
                }
                g.pos += g.speed;
                if g.pos < 0.0 {
                    g.pos += len as f64;
                } else if g.pos >= len as f64 {
                    g.pos -= len as f64;
                }
                g.t += g.dt;
                g.on = g.t < 1.0;
            }
            // as loud with many grains as with few
            let over = (self.density * self.size * (1.0 - 0.5 * self.soft)).max(0.6);
            let norm = 0.9 / over.sqrt();
            let (dry, wet) = (self.dry.next(), self.wet.next());
            for c in 0..2 {
                self.last[c] = y[c] * norm;
                outputs[c][i] = x[c] * dry + self.last[c] * wet;
            }
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    fn wet(params: &[(usize, f32)]) -> Grains {
        let mut d = Grains::new(SR);
        for &(p, v) in [(P_DRY, 0.0), (P_WET, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        d
    }

    #[test]
    fn grains_keep_the_pitch_or_move_it() {
        let x = sine(SR, 440.0, 0.4, 96000);
        let o = run(&mut wet(&[(P_DENSITY, 60.0)]), SR, &[Some(&x), Some(&x), None, None], 96000, 3);
        let at = |o: &[f32], hz: f32| (0..9).map(|k| mag(&o[24000 + 8000 * k..32000 + 8000 * k], SR, hz)).sum::<f32>() / 9.0;
        assert!(at(&o[2], 440.0) > 0.03 && at(&o[2], 880.0) < 0.01, "{} {}", at(&o[2], 440.0), at(&o[2], 880.0));
        let o = run(&mut wet(&[(P_DENSITY, 60.0), (P_PITCH, 12.0)]), SR, &[Some(&x), Some(&x), None, None], 96000, 3);
        assert!(at(&o[2], 880.0) > 0.03 && at(&o[2], 440.0) < 0.01, "{} {}", at(&o[2], 440.0), at(&o[2], 880.0));
        let d: Vec<f32> = o[0].iter().zip(&o[1]).map(|(l, r)| l - r).collect();
        assert!(rms(&d[24000..]) > 0.02, "spread over left and right");
    }

    #[test]
    fn a_note_holds_the_moment_and_plays_it() {
        // half a second of a tone, then silence; the note begins before it ends
        let n = 144000;
        let x: Vec<f32> = sine(SR, 440.0, 0.5, n).into_iter().enumerate().map(|(i, v)| if i < 24000 { v } else { 0.0 }).collect();
        let hz = vec![C4 * 2.0; n];
        let g: Vec<f32> = (0..n).map(|i| if (23000..120000).contains(&i) { 1.0 } else { 0.0 }).collect();
        let o = run(&mut wet(&[(P_DENSITY, 60.0)]), SR, &[Some(&x), Some(&x), Some(&hz), Some(&g)], n, 3);
        assert!(rms(&o[2][90000..110000]) > 0.05, "{}", rms(&o[2][90000..110000]));
        assert!(mag(&o[2][100000..108000], SR, 880.0) > mag(&o[2][100000..108000], SR, 440.0));
        assert!(rms(&o[2][136000..]) < 0.01, "and lets go: {}", rms(&o[2][136000..]));
    }

    #[test]
    fn bounded_with_feedback_reverse_and_the_largest_grains() {
        let x = sine(SR, 220.0, 0.9, 192000);
        let o = run(&mut wet(&[(P_DENSITY, 300.0), (P_SIZE, 1500.0), (P_FEEDBACK, 0.95), (P_REVERSE, 0.5), (P_SCATTER, 3.0), (P_SCATTER_SHARE, 1.0), (P_WET, 2.0)]), SR, &[Some(&x), Some(&x), None, None], 192000, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 8.0), "{}", o.iter().flatten().fold(0.0f32, |m, v| m.max(v.abs())));
    }
}
