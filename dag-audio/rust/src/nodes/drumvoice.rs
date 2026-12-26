use super::drums::voices::{Voice, VoiceKind};
use super::drums::VOICES;
use crate::node::{Ctx, Dsp};

pub const P_SOUND: usize = 0;
pub const P_MODEL: usize = 1;
pub const P_TUNE: usize = 2;
pub const P_DECAY: usize = 3;
pub const P_TONE: usize = 4;
pub const P_LEVEL: usize = 5;
/// The note moves the tuning (C4 = as tuned), up to an octave either way.
pub const P_FOLLOW: usize = 6;
/// The end of the gate cuts the sound (an open hat closed by the next note on its track).
pub const P_CUT: usize = 7;

/// One sound of the Drum Machine, hit by a trigger. Slots: 0 Trigger (a rising edge through 0.5),
/// 1 Velocity (full when empty), 2 Pitch (Hz). Output 0: audio.
pub struct DrumVoice {
    voices: [Voice; VOICES],
    sound: usize,
    knobs: [f32; 4],
    follow: bool,
    cut: bool,
    gate: bool,
}

impl DrumVoice {
    pub fn new(sr: f32) -> DrumVoice {
        DrumVoice {
            voices: std::array::from_fn(|k| Voice::new(VoiceKind::ALL[k], sr)),
            sound: 0,
            knobs: [0.0, 0.5, 0.5, 0.8],
            follow: false,
            cut: false,
            gate: false,
        }
    }

    fn apply(&mut self, shift: f32) {
        let [t, d, c, l] = self.knobs;
        for v in self.voices.iter_mut() {
            v.set_knobs(t + shift, d, c, l);
        }
    }
}

impl Dsp for DrumVoice {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_SOUND => self.sound = value.round().clamp(0.0, (VOICES - 1) as f32) as usize,
            P_MODEL => {
                for v in self.voices.iter_mut() {
                    v.set_model(value.round().clamp(0.0, 1.0) as u8);
                }
            }
            P_TUNE..=P_LEVEL => {
                self.knobs[index - P_TUNE] = value;
                self.apply(0.0);
            }
            P_FOLLOW => {
                self.follow = value >= 0.5;
                self.apply(0.0);
            }
            P_CUT => self.cut = value >= 0.5,
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            if g && !self.gate {
                if self.follow && connected[2] && inputs[2][i] > 0.0 {
                    self.apply(12.0 * (inputs[2][i] / 261.625_58).log2());
                }
                let vel = if connected[1] { inputs[1][i] } else { 1.0 };
                self.voices[self.sound].trigger(vel);
            } else if !g && self.gate && self.cut {
                self.voices[self.sound].choke();
            }
            self.gate = g;
            let mut y = 0.0;
            for (k, v) in self.voices.iter_mut().enumerate() {
                // a sound changed away from still rings out
                if k == self.sound || !v.is_silent() {
                    y += v.next();
                }
            }
            outputs[0][i] = y;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run};

    const SR: f32 = 48000.0;

    fn pulses(n: usize, at: &[usize], len: usize) -> Vec<f32> {
        (0..n).map(|i| if at.iter().any(|&a| i >= a && i < a + len) { 1.0 } else { 0.0 }).collect()
    }

    #[test]
    fn every_sound_answers_the_trigger_and_the_velocity() {
        let n = 24000;
        let gate = pulses(n, &[1000], 200);
        let half = vec![0.5; n];
        for k in 0..VOICES {
            let mut d = DrumVoice::new(SR);
            d.set_param(P_SOUND, k as f32);
            let loud = run(&mut d, SR, &[Some(&gate), None, None], n, 1).remove(0);
            assert!(loud[..1000].iter().all(|&x| x == 0.0), "sound {k} before the hit");
            assert!(rms(&loud[1000..9000]) > 0.003, "sound {k}: {}", rms(&loud[1000..9000]));
            let mut d = DrumVoice::new(SR);
            d.set_param(P_SOUND, k as f32);
            let soft = run(&mut d, SR, &[Some(&gate), Some(&half), None], n, 1).remove(0);
            let r = rms(&soft[1000..9000]) / rms(&loud[1000..9000]);
            assert!((0.3..0.8).contains(&r), "sound {k}: half velocity gives {r}");
        }
    }

    #[test]
    fn cut_ends_the_sound_with_the_gate() {
        let n = 24000;
        let gate = pulses(n, &[0], 4000);
        let go = |cut: f32| {
            let mut d = DrumVoice::new(SR);
            d.set_param(P_SOUND, 8.0);
            d.set_param(P_CUT, cut);
            rms(&run(&mut d, SR, &[Some(&gate), None, None], n, 1)[0][4500..12000])
        };
        assert!(go(0.0) > 1e-3);
        assert!(go(1.0) < 1e-6);
    }
}
