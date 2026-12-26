use crate::node::{Beats, Ctx, Dsp, RATES};
use crate::smooth::Smoothed;

pub const P_DEPTH: usize = 0;
pub const P_RATE: usize = 1;
pub const P_HOLD: usize = 2;
pub const P_RELEASE: usize = 3;
pub const P_CURVE: usize = 4;
pub const P_TEMPO: usize = 5;
pub const P_LEVEL: usize = 6;

/// The way down takes this long, so that a duck never clicks.
const DOWN_S: f32 = 0.004;

/// Pump: pushes a stereo sound down at every beat and lets it come back, what a compressor with the kick in its side chain
/// does, without the kick. It follows the song's beat, or a Trigger. Slots: 0 Left, 1 Right, 2 Trigger (a rising edge
/// through 0.5). Outputs 0 Left, 1 Right, 2 Mono, 3 the gain itself.
pub struct Pump {
    sr: f32,
    depth: Smoothed,
    rate: usize,
    hold: f32,
    release: f32,
    curve: f32,
    tempo: f32,
    level: Smoothed,
    beats: Beats,
    /// Which beat it is, and the seconds since the last push.
    cell: i64,
    age: f32,
    gate: bool,
    gain: f32,
}

impl Pump {
    pub fn new(sr: f32) -> Pump {
        Pump {
            sr,
            depth: Smoothed::new(sr, 10.0).init(0.8),
            rate: 5,
            hold: 0.02,
            release: 0.28,
            curve: 1.5,
            tempo: 120.0,
            level: Smoothed::new(sr, 10.0).init(1.0),
            beats: Beats::default(),
            cell: i64::MIN,
            age: 1e3,
            gate: false,
            gain: 1.0,
        }
    }
}

impl Dsp for Pump {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_DEPTH => self.depth.set_target(v.clamp(0.0, 1.0)),
            P_RATE => self.rate = v.round().clamp(0.0, (RATES.len() - 1) as f32) as usize,
            P_HOLD => self.hold = v.clamp(0.0, 1000.0) * 0.001,
            P_RELEASE => self.release = v.clamp(5.0, 4000.0) * 0.001,
            P_CURVE => self.curve = v.clamp(0.2, 5.0),
            P_TEMPO => self.tempo = v.clamp(40.0, 300.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 2.0)),
            _ => {}
        }
    }

    fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let (at, step) = self.beats.block(ctx, self.tempo, frames);
        let (len, down) = (RATES[self.rate], 1.0 - (-3.0 / (DOWN_S * self.sr)).exp());
        for i in 0..frames {
            if connected[2] {
                let g = inputs[2][i] >= 0.5;
                if g && !self.gate {
                    self.age = 0.0;
                }
                self.gate = g;
            } else {
                // a hair early, so that rounding never moves a push to the other side of the beat
                let cell = ((at + step * (i as f64 + 0.5)) / len).floor() as i64;
                if cell != self.cell {
                    self.cell = cell;
                    self.age = 0.0;
                }
            }
            let x = ((self.age - self.hold) / self.release).clamp(0.0, 1.0);
            self.age += 1.0 / self.sr;
            // slow at first and slow at the end, as a compressor lets go
            let back = if x >= 1.0 { 1.0 } else { (x * x * (3.0 - 2.0 * x)).powf(self.curve) };
            let want = 1.0 - self.depth.next() * (1.0 - back);
            self.gain += (want - self.gain) * if want < self.gain { down } else { 0.05 };
            let g = self.gain * self.level.next();
            outputs[0][i] = inputs[0][i] * g;
            outputs[1][i] = inputs[1][i] * g;
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
            outputs[3][i] = self.gain;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{ctx, max_step, run, run_with, BLOCK};
    use crate::node::Clock;

    const SR: f32 = 48000.0;

    #[test]
    fn ducks_on_every_beat_of_its_own_tempo_and_comes_back() {
        let mut d = Pump::new(SR);
        d.set_param(P_DEPTH, 1.0);
        let x = vec![1.0; 96000];
        let o = run(&mut d, SR, &[Some(&x), Some(&x), None], 96000, 4);
        for beat in 0..4 {
            let at = beat * 24000;
            assert!(o[0][at + 700] < 0.05, "{beat}: {}", o[0][at + 700]);
            assert!(o[0][at + 20000] > 0.98, "{beat}: {}", o[0][at + 20000]);
        }
        assert!(max_step(&o[0]) < 0.03, "{}", max_step(&o[0]));
        d.set_param(P_DEPTH, 0.0);
        let o = run(&mut d, SR, &[Some(&x), Some(&x), None], 96000, 4);
        assert!(o[0][9000..].iter().all(|v| (v - 1.0).abs() < 1e-3));
    }

    #[test]
    fn a_trigger_takes_over_and_the_song_sets_the_beat() {
        let x = vec![1.0; 48000];
        let trig: Vec<f32> = (0..48000).map(|i| if (10000..12000).contains(&i) { 1.0 } else { 0.0 }).collect();
        let o = run(&mut Pump::new(SR), SR, &[Some(&x), Some(&x), Some(&trig)], 48000, 4);
        assert!(o[0][9999] == 1.0 && o[0][10700] < 0.25 && o[0][30000] > 0.98);
        // a song at 90 BPM that is a quarter of a beat past one: the next push is three quarters of a beat away
        let c = ctx(SR);
        let step = 90.0 / 60.0 / SR as f64;
        let o = run_with(&mut Pump::new(SR), &c, &[Some(&x), Some(&x), None], 48000, 4, |b, _| {
            c.clock.set(Clock { beat: 1.25 + step * (b * BLOCK) as f64, step })
        });
        assert!(o[0][23900] > 0.98 && o[0][24700] < 0.25, "{} {}", o[0][23900], o[0][24700]);
    }
}
