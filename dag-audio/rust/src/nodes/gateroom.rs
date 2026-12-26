use crate::node::{flush, Ctx, Dsp};
use crate::engine::MAX_FRAMES;
use crate::smooth::Smoothed;

pub const P_LENGTH: usize = 0;
pub const P_SHAPE: usize = 1;
pub const P_PREDELAY: usize = 2;
pub const P_TONE: usize = 3;
pub const P_LOW_CUT: usize = 4;
pub const P_WIDTH: usize = 5;
pub const P_DRY: usize = 6;
pub const P_WET: usize = 7;

const TAPS: usize = 144;
const MAX_LENGTH_S: f32 = 1.2;
const MAX_PRE_S: f32 = 0.2;
/// Two short all-passes per side fill the gaps between the taps.
const SMEAR: [[f32; 2]; 2] = [[113.0, 277.0], [131.0, 251.0]];
/// A new length or shape is faded to in this many steps.
const FADE: f32 = 1200.0;

#[derive(Clone)]
struct Taps {
    /// Delay in samples and gain, per side.
    at: [Vec<(u32, f32)>; 2],
}

/// Gated Room: the burst of room that stops dead, from the drums of the 1980s. The room is a list of echoes at random
/// times with random signs, so its outline can be drawn freely: flat and then cut (Shape 0), rising towards the
/// cut (−1, a reversed room) or falling like a real one (+1). Slots: 0 Left, 1 Right. Outputs 0 Left, 1 Right, 2 Mono.
pub struct GateRoom {
    sr: f32,
    length: f32,
    shape: f32,
    pre: f32,
    tone: f32,
    low_cut: f32,
    width: Smoothed,
    dry: Smoothed,
    room: Smoothed,
    buf: [Vec<f32>; 2],
    w: usize,
    smear: [[Vec<f32>; 2]; 2],
    now: Taps,
    next: Taps,
    /// 1 = settled on `now`.
    fade: f32,
    dirty: bool,
    lp: [f32; 2],
    hp: [f32; 2],
    wet: [Vec<f32>; 2],
    other: [Vec<f32>; 2],
}

impl GateRoom {
    pub fn new(sr: f32) -> GateRoom {
        let len = (((MAX_LENGTH_S + MAX_PRE_S) * sr) as usize + 64).next_power_of_two();
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        let mut g = GateRoom {
            sr,
            length: 0.22,
            shape: 0.0,
            pre: 0.0,
            tone: 7000.0,
            low_cut: 150.0,
            width: s(1.0),
            dry: s(1.0),
            room: s(0.6),
            buf: [vec![0.0; len], vec![0.0; len]],
            w: 0,
            smear: std::array::from_fn(|c| std::array::from_fn(|k| vec![0.0; (SMEAR[c][k] * sr / 48000.0) as usize])),
            now: Taps { at: [vec![(1, 0.0); TAPS], vec![(1, 0.0); TAPS]] },
            next: Taps { at: [vec![(1, 0.0); TAPS], vec![(1, 0.0); TAPS]] },
            fade: 1.0,
            dirty: true,
            lp: [0.0; 2],
            hp: [0.0; 2],
            wet: std::array::from_fn(|_| vec![0.0; MAX_FRAMES]),
            other: std::array::from_fn(|_| vec![0.0; MAX_FRAMES]),
        };
        g.draw();
        g.now = g.next.clone();
        g
    }

    /// Fills `next` for the current length and shape. The random numbers are the same every time, so the room keeps
    /// its character while its outline moves.
    fn draw(&mut self) {
        for c in 0..2 {
            let mut rng = [0x9E37_79B9u32, 0x7F4A_7C15][c];
            let mut sum = 0.0;
            for k in 0..TAPS {
                rng ^= rng << 13;
                rng ^= rng >> 17;
                rng ^= rng << 5;
                let jitter = (rng >> 8) as f32 / 16_777_216.0;
                let u = (k as f32 + jitter) / TAPS as f32;
                let sign = if rng & 1 == 0 { 1.0 } else { -1.0 };
                let outline = if self.shape < 0.0 { (6.0 * self.shape * (1.0 - u)).exp() } else { (-6.0 * self.shape * u).exp() };
                // the last few echoes round the edge, or the cut would click
                let edge = ((1.0 - u) * 30.0).min(1.0);
                let g = sign * outline * edge;
                sum += g * g;
                self.next.at[c][k] = (1 + (self.pre * self.sr + u * self.length * self.sr) as u32, g);
            }
            let norm = 1.0 / sum.sqrt().max(1e-6);
            for t in self.next.at[c].iter_mut() {
                t.1 *= norm;
            }
        }
    }
}

/// The echoes of `buf` (a ring) for the samples from `first` on.
fn sum(taps: &[(u32, f32)], buf: &[f32], first: usize, out: &mut [f32]) {
    out.fill(0.0);
    let mask = buf.len() - 1;
    for &(d, g) in taps {
        let from = first.wrapping_sub(d as usize) & mask;
        let n = out.len().min(buf.len() - from);
        let (a, b) = out.split_at_mut(n);
        for (o, x) in a.iter_mut().zip(&buf[from..]) {
            *o += g * x;
        }
        for (o, x) in b.iter_mut().zip(buf) {
            *o += g * x;
        }
    }
}

impl Dsp for GateRoom {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_LENGTH => {
                self.length = v.clamp(10.0, 1000.0 * MAX_LENGTH_S) * 0.001;
                self.dirty = true;
            }
            P_SHAPE => {
                self.shape = v.clamp(-1.0, 1.0);
                self.dirty = true;
            }
            P_PREDELAY => {
                self.pre = v.clamp(0.0, 1000.0 * MAX_PRE_S) * 0.001;
                self.dirty = true;
            }
            P_TONE => self.tone = v.clamp(300.0, 20000.0),
            P_LOW_CUT => self.low_cut = v.clamp(20.0, 4000.0),
            P_WIDTH => self.width.set_target(v.clamp(0.0, 1.0)),
            P_DRY => self.dry.set_target(v.clamp(0.0, 1.0)),
            P_WET => self.room.set_target(v.clamp(0.0, 2.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        if self.dirty && self.fade >= 1.0 {
            self.draw();
            self.dirty = false;
            self.fade = 0.0;
        }
        let pole = |hz: f32| 1.0 - (-std::f32::consts::TAU * (hz / self.sr).min(0.45)).exp();
        let (lp, hp) = (pole(self.tone), pole(self.low_cut));
        let mask = self.buf[0].len() - 1;
        let start = self.w;
        let mixing = self.fade < 1.0;
        for c in 0..2 {
            let mut w = start;
            for &x in &inputs[c][..frames] {
                w = (w + 1) & mask;
                let mut x = if x.is_finite() { x } else { 0.0 };
                for (k, line) in self.smear[c].iter_mut().enumerate() {
                    let at = w % line.len();
                    let late = line[at];
                    let g = [0.62, 0.55][k];
                    let v = flush(x - g * late);
                    line[at] = v;
                    x = late + g * v;
                }
                self.buf[c][w] = x;
            }
            // echo by echo over the whole block, which is much quicker than sample by sample
            sum(&self.now.at[c], &self.buf[c], start + 1, &mut self.wet[c][..frames]);
            if mixing {
                sum(&self.next.at[c], &self.buf[c], start + 1, &mut self.other[c][..frames]);
            }
        }
        self.w = (start + frames) & mask;
        for i in 0..frames {
            let mut wet = [0.0; 2];
            for c in 0..2 {
                let y = if mixing { self.other[c][i] * self.fade + self.wet[c][i] * (1.0 - self.fade) } else { self.wet[c][i] };
                self.lp[c] = flush(self.lp[c] + lp * (y - self.lp[c]));
                self.hp[c] = flush(self.hp[c] + hp * (self.lp[c] - self.hp[c]));
                wet[c] = self.lp[c] - self.hp[c];
            }
            if mixing && self.fade < 1.0 {
                self.fade = (self.fade + 1.0 / FADE).min(1.0);
            }
            let (wd, dry, g) = (self.width.next(), self.dry.next(), self.room.next());
            let mid = 0.5 * (wet[0] + wet[1]);
            let l = dry * inputs[0][i] + g * (mid + wd * (wet[0] - mid));
            let r = dry * inputs[1][i] + g * (mid + wd * (wet[1] - mid));
            outputs[0][i] = l;
            outputs[1][i] = r;
            outputs[2][i] = 0.5 * (l + r);
        }
        if mixing && self.fade >= 1.0 {
            std::mem::swap(&mut self.now, &mut self.next);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{rms, run};

    const SR: f32 = 48000.0;

    /// A 5 ms burst of noise after 0.1 s, the wet part only.
    fn burst(set: &[(usize, f32)]) -> Vec<Vec<f32>> {
        let mut d = GateRoom::new(SR);
        for &(i, v) in set {
            d.set_param(i, v);
        }
        d.set_param(P_DRY, 0.0);
        d.set_param(P_WET, 1.0);
        let mut s = 1u32;
        let x: Vec<f32> = (0..48000)
            .map(|i| {
                s = s.wrapping_mul(1664525).wrapping_add(1013904223);
                if (4800..5040).contains(&i) { s as i32 as f32 / 2.2e9 } else { 0.0 }
            })
            .collect();
        run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3)
    }
    fn at(x: &[f32], ms: f32) -> f32 {
        rms(&x[4800 + (ms * 48.0) as usize..4800 + ((ms + 30.0) * 48.0) as usize])
    }

    #[test]
    fn stops_dead_after_its_length() {
        let o = burst(&[(P_LENGTH, 250.0)]);
        let (early, late, after) = (at(&o[0], 30.0), at(&o[0], 190.0), at(&o[0], 290.0));
        assert!((early / late).abs() < 2.0 && late / early < 2.0, "flat: {early} {late}");
        assert!(after < 0.03 * late, "cut: {after} after {late}");
        let dot: f32 = o[0].iter().zip(&o[1]).map(|(a, b)| a * b).sum::<f32>() / (rms(&o[0]) * rms(&o[1]) * 48000.0);
        assert!(dot.abs() < 0.35, "wide: {dot}");
    }

    #[test]
    fn shape_turns_it_round() {
        let rev = burst(&[(P_LENGTH, 300.0), (P_SHAPE, -1.0)]);
        let fwd = burst(&[(P_LENGTH, 300.0), (P_SHAPE, 1.0)]);
        assert!(at(&rev[0], 240.0) > 8.0 * at(&rev[0], 10.0));
        assert!(at(&fwd[0], 10.0) > 8.0 * at(&fwd[0], 240.0));
    }

    #[test]
    fn moves_without_clicks() {
        let mut d = GateRoom::new(SR);
        d.set_param(P_DRY, 0.0);
        let x: Vec<f32> = (0..48000).map(|i| 0.5 * (i as f32 * 0.02).sin()).collect();
        let y0 = run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3).remove(0);
        let still = y0[20000..].windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max);
        d.set_param(P_LENGTH, 900.0);
        d.set_param(P_SHAPE, -0.7);
        let y = run(&mut d, SR, &[Some(&x), Some(&x)], x.len(), 3).remove(0);
        let moved = y[1..].windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max);
        assert!(moved < 4.0 * still + 0.02, "{moved} against {still}");
        assert!(y.iter().all(|v| v.is_finite()));
    }
}
