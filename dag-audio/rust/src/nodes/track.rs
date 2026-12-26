use crate::node::{Ctx, Dsp};

/// 0 Track and 1 Tracks: the page wires the right tracks from them; ignored here.
pub const P_INST: usize = 2;
pub const P_TRANSPOSE: usize = 3;

/// Get Track: one track of a Tracker per voice. Slots and outputs: 0 Pitch (Hz), 1 Gate,
/// 2 Velocity, 3 Instrument, 4 Control; output 5 is the pitch while the gate is on and 0 otherwise, a note in
/// one signal (Glitch). With an instrument picked it answers only that instrument's notes:
/// another one on the track closes the gate, while the other outputs keep their last values so
/// the released note rings out unchanged.
pub struct GetTrack {
    inst: u32,
    ratio: f32,
    active: bool,
    last_gate: f32,
    held: [f32; 4],
}

impl GetTrack {
    pub fn new() -> GetTrack {
        GetTrack { inst: 0, ratio: 1.0, active: false, last_gate: 0.0, held: [261.625_58, 0.0, 0.0, 0.0] }
    }
}

impl Dsp for GetTrack {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            P_INST => self.inst = value.round().clamp(0.0, 31.0) as u32,
            P_TRANSPOSE => self.ratio = (value.round().clamp(-48.0, 48.0) / 12.0).exp2(),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        for i in 0..frames {
            let g = inputs[1][i];
            let number = inputs[3][i].max(0.0) as u32;
            let mine = self.inst == 0 || number == self.inst;
            if !mine {
                self.active = false;
            } else if g >= 0.5 && self.last_gate < 0.5 {
                self.active = true;
            }
            self.last_gate = g;
            if self.active {
                self.held = [inputs[0][i] * self.ratio, inputs[2][i], inputs[3][i], inputs[4][i]];
            }
            outputs[0][i] = self.held[0];
            outputs[1][i] = if self.active { g } else { 0.0 };
            outputs[2][i] = self.held[1];
            outputs[3][i] = self.held[2];
            outputs[4][i] = self.held[3];
            outputs[5][i] = if outputs[1][i] >= 0.5 { self.held[0] } else { 0.0 };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::run;

    #[test]
    fn picks_one_instrument_and_holds_its_pitch() {
        let n = 400;
        let part = |i: usize| i / 100;
        let pitch: Vec<f32> = (0..n).map(|i| [100.0, 200.0, 300.0, 400.0][part(i)]).collect();
        let gate: Vec<f32> = (0..n).map(|i| if i % 100 == 0 && i > 0 { 0.0 } else { 1.0 }).collect();
        let vel: Vec<f32> = (0..n).map(|i| [0.25, 0.5, 0.75, 1.0][part(i)]).collect();
        let inst: Vec<f32> = (0..n).map(|i| [1.0, 2.0, 1.5, 2.0][part(i)]).collect();
        let ctl = vel.clone();
        let ins = [Some(&pitch[..]), Some(&gate[..]), Some(&vel[..]), Some(&inst[..]), Some(&ctl[..])];
        let mut d = GetTrack::new();
        d.set_param(P_INST, 1.0);
        d.set_param(P_TRANSPOSE, 12.0);
        let o = run(&mut d, 48000.0, &ins, n, 6);
        assert_eq!((o[0][50], o[1][50], o[2][50]), (200.0, 1.0, 0.25));
        assert_eq!((o[0][100], o[1][100], o[0][150], o[1][150], o[2][150]), (200.0, 0.0, 200.0, 0.0, 0.25));
        assert_eq!((o[0][250], o[1][250], o[3][250]), (600.0, 1.0, 1.5));
        assert_eq!(o[1][350], 0.0);
        assert_eq!((o[4][50], o[4][150], o[4][250]), (0.25, 0.25, 0.75));
        assert_eq!((o[5][50], o[5][150], o[5][250]), (200.0, 0.0, 600.0));
        let all = run(&mut GetTrack::new(), 48000.0, &ins, n, 6);
        assert_eq!(all[1], gate);
        assert_eq!(all[0], pitch);
    }
}
