use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Operation indices (param 0): Add, Subtract, Multiply, Divide, Min, Max, Average, Length,
/// Difference, Modulo, Greater, Less, Power. Anything else is Multiply.
pub const OPS: u32 = 13;
const MULTIPLY: u32 = 2;
/// Crossfade time when the operation changes while audio runs.
const FADE_S: f32 = 0.010;

/// `op` applied to one pair of samples. Divide and Modulo by 0, and 0 to a power, give 0;
/// any non-finite result (NaN, ±∞) gives 0.
#[inline]
pub fn apply(op: u32, a: f32, b: f32) -> f32 {
    let r = match op {
        0 => a + b,
        1 => a - b,
        3 => {
            if b == 0.0 {
                0.0
            } else {
                a / b
            }
        }
        4 => a.min(b),
        5 => a.max(b),
        6 => 0.5 * (a + b),
        7 => a.hypot(b),
        8 => (a - b).abs(),
        9 => {
            if b == 0.0 {
                0.0
            } else {
                a - b * (a / b).floor()
            }
        }
        10 => (a > b) as u32 as f32,
        11 => (a < b) as u32 as f32,
        12 => {
            if a == 0.0 {
                0.0
            } else {
                a.signum() * a.abs().powf(b)
            }
        }
        _ => a * b,
    };
    if r.is_finite() {
        r
    } else {
        0.0
    }
}

/// Two inputs A and B, one output `op(A, B)`. B falls back to the smoothed B-value knob
/// when its slot is empty. Edits never click:
/// - an operation change crossfades old → new over `FADE_S`; a change arriving mid-fade
///   waits for the running fade and then fades on (the latest choice wins);
/// - plugging or unplugging B crossfades from the held last B value to the new source.
pub struct Math {
    sr: f32,
    op: u32,
    prev: u32,
    /// 0 → only `prev`, 1 → only `op` (no fade running).
    fade: f32,
    pending: Option<u32>,
    /// The first operation set snaps (a node starts AT its params).
    fresh: bool,
    b: Smoothed,
    /// B's connection on the last block; `None` before the first block (no fade then).
    b_was: Option<bool>,
    /// B value used on the last sample, and the source crossfade (1 = done).
    b_last: f32,
    b_hold: f32,
    b_fade: f32,
}

impl Math {
    pub fn new(sr: f32) -> Math {
        Math {
            sr,
            op: MULTIPLY,
            prev: MULTIPLY,
            fade: 1.0,
            pending: None,
            fresh: true,
            b: Smoothed::new(sr, 10.0).init(1.0),
            b_was: None,
            b_last: 1.0,
            b_hold: 1.0,
            b_fade: 1.0,
        }
    }

    fn start_fade(&mut self, op: u32) {
        if op != self.op {
            self.prev = self.op;
            self.op = op;
            self.fade = 0.0;
        }
    }
}

impl Dsp for Math {
    fn set_param(&mut self, index: usize, value: f32) {
        match index {
            0 => {
                let v = if value.is_finite() {
                    value.round()
                } else {
                    MULTIPLY as f32
                };
                let op = if v >= 0.0 && v < OPS as f32 { v as u32 } else { MULTIPLY };
                if self.fresh {
                    self.fresh = false;
                    self.op = op;
                    self.prev = op;
                } else if self.fade < 1.0 {
                    self.pending = Some(op);
                } else {
                    self.start_fade(op);
                }
            }
            1 => self.b.set_target(if value.is_finite() { value } else { 0.0 }),
            _ => {}
        }
    }
    fn glides_on_plug(&self, slot: usize) -> bool {
        slot == 1
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let b_in = connected[1];
        if self.b_was.is_some_and(|w| w != b_in) {
            self.b_hold = self.b_last;
            self.b_fade = 0.0;
        }
        self.b_was = Some(b_in);
        let step = 1.0 / (FADE_S * self.sr);
        for i in 0..frames {
            let knob = self.b.next();
            let a = inputs[0][i];
            let mut b = if b_in { inputs[1][i] } else { knob };
            if self.b_fade < 1.0 {
                self.b_fade = (self.b_fade + step).min(1.0);
                b = self.b_hold + (b - self.b_hold) * self.b_fade;
            }
            self.b_last = b;
            if self.fade >= 1.0 {
                if let Some(p) = self.pending.take() {
                    self.start_fade(p);
                }
            }
            let y = if self.fade >= 1.0 {
                apply(self.op, a, b)
            } else {
                self.fade = (self.fade + step).min(1.0);
                let t = self.fade;
                (1.0 - t) * apply(self.prev, a, b) + t * apply(self.op, a, b)
            };
            outputs[0][i] = flush(y);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{apply, Math};
    use crate::node::{Ctx, Dsp};

    /// The Shared-names formulas, in f64, written independently of `apply`.
    fn reference(op: u32, a: f64, b: f64) -> f64 {
        let r = match op {
            0 => a + b,
            1 => a - b,
            3 => {
                if b == 0.0 {
                    0.0
                } else {
                    a / b
                }
            }
            4 => a.min(b),
            5 => a.max(b),
            6 => (a + b) / 2.0,
            7 => (a * a + b * b).sqrt(),
            8 => (a - b).abs(),
            9 => {
                if b == 0.0 {
                    0.0
                } else {
                    a - b * (a / b).floor()
                }
            }
            10 => (a > b) as u32 as f64,
            11 => (a < b) as u32 as f64,
            12 => {
                if a == 0.0 {
                    0.0
                } else {
                    a.signum() * a.abs().powf(b)
                }
            }
            _ => a * b,
        };
        if r.is_finite() {
            r
        } else {
            0.0
        }
    }

    #[test]
    fn apply_table() {
        let av = [-3.0f32, -0.5, 0.0, 0.5, 2.0];
        let bv = [-2.0f32, -0.5, 0.0, 0.5, 3.0];
        for op in 0..13u32 {
            for &a in &av {
                for &b in &bv {
                    let got = apply(op, a, b) as f64;
                    let want = reference(op, a as f64, b as f64);
                    let tol = 1e-6 * want.abs().max(1.0);
                    assert!((got - want).abs() <= tol, "op {op} a {a} b {b}: got {got}, want {want}");
                }
            }
        }
        assert_eq!(apply(3, 1.0, 0.0), 0.0);
        assert_eq!(apply(9, -1.0, 3.0), 2.0);
        assert_eq!(apply(9, 1.0, 0.0), 0.0);
        assert_eq!(apply(12, 0.0, -1.0), 0.0);
        assert!((apply(12, -8.0, 1.0 / 3.0) + 2.0).abs() < 1e-5);
        assert_eq!(apply(10, 1.0, 1.0), 0.0);
        assert_eq!(apply(11, 0.0, 1.0), 1.0);
    }

    #[test]
    fn non_finite_is_zero() {
        assert_eq!(apply(2, f32::MAX, 10.0), 0.0);
        assert_eq!(apply(12, 1e30, 10.0), 0.0);
        assert_eq!(apply(0, f32::NAN, 1.0), 0.0);
        assert_eq!(apply(3, 1.0, 1e-45), 0.0, "1 / smallest subnormal overflows to ∞ → 0");
    }

    #[test]
    fn unknown_op_is_multiply() {
        assert_eq!(apply(99, 2.0, 3.0), 6.0);
    }

    struct Rig {
        m: Math,
        ctx: Ctx,
        out: Vec<Vec<f32>>,
    }

    impl Rig {
        fn new(sr: f32, op: f32, b: f32) -> Rig {
            let mut m = Math::new(sr);
            m.set_param(0, op);
            m.set_param(1, b);
            Rig {
                m,
                ctx: Ctx {
                    sr,
                    events: Vec::new(),
                    loops: Vec::new(),
                    loops_gen: 0,
                    mic: Vec::new(),
                    songs: Vec::new(),
                    banks: Vec::new(),
                    clock: Default::default(),
                },
                out: vec![vec![0.0; 128]],
            }
        }
        /// One block of `a`/`b` (B connected iff `b_on`); appends the output to `to`.
        fn block(&mut self, a: &[f32], b: &[f32], b_on: bool, to: &mut Vec<f32>) {
            let n = a.len();
            let zero = vec![0.0f32; n];
            let bs: &[f32] = if b_on { b } else { &zero };
            self.m.process(&self.ctx, &[a, bs], &[true, b_on], &mut self.out, n);
            to.extend_from_slice(&self.out[0][..n]);
        }
    }

    fn sine(sr: f32, f: f32, amp: f32, start: usize, n: usize) -> Vec<f32> {
        (start..start + n)
            .map(|i| amp * (2.0 * std::f32::consts::PI * f * i as f32 / sr).sin())
            .collect()
    }

    fn max_step(x: &[f32]) -> f32 {
        x.windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max)
    }

    #[test]
    fn b_unplug_uses_knob() {
        let sr = 48000.0;
        let mut r = Rig::new(sr, 0.0, 2.0); // Add, knob 2
        let a = vec![1.0f32; 128];
        let b = vec![5.0f32; 128];
        let mut y = Vec::new();
        for _ in 0..20 {
            r.block(&a, &b, true, &mut y);
        }
        assert!((y[y.len() - 1] - 6.0).abs() < 1e-6, "B connected: 1 + 5");
        let cut = y.len();
        for _ in 0..20 {
            r.block(&a, &b, false, &mut y);
        }
        let after = &y[cut - 1..];
        assert!(max_step(after) <= 0.05, "unplugging B steps by {}", max_step(after));
        let at20ms = cut + (0.020 * sr) as usize;
        assert!(
            (y[at20ms] - 3.0).abs() < 1e-3,
            "1 + knob 2 within 20 ms, got {}",
            y[at20ms]
        );
    }

    #[test]
    fn knob_smoothed() {
        let sr = 48000.0;
        let mut r = Rig::new(sr, 2.0, 1.0); // Multiply, knob 1
        let a = vec![1.0f32; 128];
        let mut y = Vec::new();
        for _ in 0..4 {
            r.block(&a, &a, false, &mut y);
        }
        r.m.set_param(1, 2.0);
        for _ in 0..40 {
            r.block(&a, &a, false, &mut y);
        }
        assert!(max_step(&y) < 0.01, "knob move steps by {}", max_step(&y));
        assert!((y[y.len() - 1] - 2.0).abs() < 1e-4);
    }

    /// Renders `blocks` blocks of the two test sines through a fixed op, or switching to
    /// `to` (block index, op) on the way; B connected.
    fn render_sines(sr: f32, op: f32, switches: &[(usize, f32)], blocks: usize) -> Vec<f32> {
        let mut r = Rig::new(sr, op, 1.0);
        let mut y = Vec::new();
        for k in 0..blocks {
            for &(at, to) in switches {
                if at == k {
                    r.m.set_param(0, to);
                }
            }
            let a = sine(sr, 220.0, 0.9, k * 128, 128);
            let b = sine(sr, 330.0, 0.8, k * 128, 128);
            r.block(&a, &b, true, &mut y);
        }
        y
    }

    fn rms(x: &[f32]) -> f32 {
        (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
    }

    #[test]
    fn op_switch_no_step() {
        for &sr in &[44100.0f32, 48000.0, 96000.0] {
            let blocks = (0.2 * sr / 128.0) as usize;
            let s1 = blocks / 3;
            let s2 = 2 * blocks / 3;
            let y = render_sines(sr, 2.0, &[(s1, 5.0), (s2, 1.0)], blocks);
            let ops = [2.0f32, 5.0, 1.0];
            let fixed: Vec<Vec<f32>> = ops.iter().map(|&o| render_sines(sr, o, &[], blocks)).collect();
            let natural = fixed.iter().map(|f| max_step(f)).fold(0.0, f32::max);
            assert!(
                max_step(&y) <= 1.2 * natural,
                "{sr}: switch steps {} vs natural {natural}",
                max_step(&y)
            );
            let w = (0.001 * sr) as usize;
            for start in (0..y.len() - w).step_by(w / 2) {
                let lim = fixed.iter().map(|f| rms(&f[start..start + w])).fold(0.0, f32::max);
                let got = rms(&y[start..start + w]);
                assert!(got <= 1.1 * lim + 1e-4, "{sr}: RMS {got} > {lim} at {start}");
            }
            for (k, &(at, _)) in [(s1, 5.0f32), (s2, 1.0)].iter().enumerate() {
                let from = at * 128 + (0.010 * sr).ceil() as usize;
                let to = if k == 0 { s2 * 128 } else { y.len() };
                assert_eq!(
                    &y[from..to],
                    &fixed[k + 1][from..to],
                    "{sr}: switch {k} not done within 10 ms"
                );
            }
        }
    }

    #[test]
    fn switch_during_fade_no_step() {
        let sr = 48000.0;
        let blocks = 200;
        let y = render_sines(sr, 2.0, &[(50, 5.0), (51, 1.0), (52, 7.0)], blocks);
        let natural = [2.0f32, 5.0, 1.0, 7.0]
            .iter()
            .map(|&o| max_step(&render_sines(sr, o, &[], blocks)))
            .fold(0.0, f32::max);
        assert!(
            max_step(&y) <= 1.2 * natural,
            "rapid switches step {} vs {natural}",
            max_step(&y)
        );
        let fixed = render_sines(sr, 7.0, &[], blocks);
        let from = 52 * 128 + 2 * (0.010 * sr) as usize;
        assert_eq!(&y[from..], &fixed[from..], "the last op wins");
    }

    #[test]
    fn first_op_snaps() {
        // A node starts AT its params: the engine's first set_param must not fade in from Multiply.
        let sr = 48000.0;
        let mut r = Rig::new(sr, 3.0, 1.0);
        let a = vec![6.0f32; 128];
        let b = vec![3.0f32; 128];
        let mut y = Vec::new();
        r.block(&a, &b, true, &mut y);
        assert!(y.iter().all(|&v| v == 2.0), "first sample {}", y[0]);
    }

    #[test]
    fn b_plug_no_step() {
        let sr = 48000.0;
        let mut r = Rig::new(sr, 0.0, 2.0); // Add, knob 2
        let a = vec![1.0f32; 128];
        let b = vec![5.0f32; 128];
        let mut y = Vec::new();
        for _ in 0..10 {
            r.block(&a, &b, false, &mut y);
        }
        for _ in 0..10 {
            r.block(&a, &b, true, &mut y);
        }
        assert!(max_step(&y) <= 0.05, "plugging B steps by {}", max_step(&y));
        assert!((y[y.len() - 1] - 6.0).abs() < 1e-6);
    }

    #[test]
    fn per_voice_independent() {
        let sr = 48000.0;
        let a = sine(sr, 100.0, 0.5, 0, 128);
        let b = sine(sr, 150.0, 0.5, 0, 128);
        let mut v0 = Rig::new(sr, 2.0, 1.0);
        let mut v1 = Rig::new(sr, 2.0, 1.0);
        let mut reference = Rig::new(sr, 2.0, 1.0);
        let (mut y0, mut y1, mut yr) = (Vec::new(), Vec::new(), Vec::new());
        for k in 0..40 {
            if k == 10 {
                v0.m.set_param(0, 0.0);
            }
            v0.block(&b, &a, true, &mut y0);
            v1.block(&a, &b, true, &mut y1);
            reference.block(&a, &b, true, &mut yr);
        }
        assert_eq!(y1, yr);
        assert_ne!(y0, yr);
    }
}
