use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Modes (param 0): Soft, Hard, Fold, Tube.
pub const MODES: u32 = 4;
/// Oversampling factor of the shaper.
const OS: usize = 4;
/// Linear-phase FIR used to upsample and to decimate (odd length; delay (TAPS−1)/2 at the
/// oversampled rate, so the two together delay by (TAPS−1)/OS = 32 samples).
const TAPS: usize = 129;
const PHASE_TAPS: usize = (TAPS + OS - 1) / OS;
const LATENCY: usize = (TAPS - 1) / OS;
/// Decimator history length (oversampled samples).
const DN: usize = TAPS + OS;
const FADE_S: f32 = 0.010;
/// Gain compensation table: drive in whole dB 0..=MAX_DB.
const MAX_DB: usize = 48;

/// The waveshaper, bounded to ±1 for any input. Soft: tanh. Hard: clip. Fold: a sine wavefolder.
/// Tube: tanh on the positive side, an earlier, lower ceiling (−0.625) on the negative side, so it
/// adds even harmonics.
#[inline]
pub fn shape(mode: u32, x: f32) -> f32 {
    if !x.is_finite() {
        return 0.0;
    }
    match mode {
        1 => x.clamp(-1.0, 1.0),
        2 => (std::f32::consts::FRAC_PI_2 * x).sin(),
        3 => {
            if x >= 0.0 {
                x.tanh()
            } else {
                (1.6 * x).tanh() / 1.6
            }
        }
        _ => x.tanh(),
    }
}

/// ln cosh, robust for large |x|.
fn lncosh_exact(v: f64) -> f64 {
    v.abs() + (-2.0 * v.abs()).exp().ln_1p() - std::f64::consts::LN_2
}

/// The same from a table of values and slopes with a cubic between them (off by less than 1e-9): the shaper asks for it
/// four times a sample, and a song has many Distortions.
#[inline]
fn lncosh(v: f64) -> f64 {
    const PER: f64 = 64.0;
    const END: f64 = 18.0; // beyond this the exponential is gone
    static TABLE: std::sync::OnceLock<Vec<(f64, f64)>> = std::sync::OnceLock::new();
    let v = v.abs();
    if v >= END - 0.1 {
        return v - std::f64::consts::LN_2;
    }
    let t = TABLE.get_or_init(|| (0..=(END * PER) as usize).map(|i| i as f64 / PER).map(|x| (lncosh_exact(x), x.tanh() / PER)).collect());
    let at = v * PER;
    let i = at as usize;
    let f = at - i as f64;
    let ((y0, m0), (y1, m1)) = (t[i], t[i + 1]);
    let (d, g) = (y1 - y0, 1.0 - f);
    y0 + f * (d + g * (g * (m0 - d) - f * (m1 - d)))
}

/// The antiderivative of `shape(mode, ·)` (in f64: ADAA divides differences of it).
fn anti(mode: u32, x: f64) -> f64 {
    match mode {
        1 => {
            if x.abs() <= 1.0 {
                0.5 * x * x
            } else {
                x.abs() - 0.5
            }
        }
        2 => -(2.0 / std::f64::consts::PI) * (std::f64::consts::FRAC_PI_2 * x).cos(),
        3 => {
            if x >= 0.0 {
                lncosh(x)
            } else {
                lncosh(1.6 * x) / (1.6 * 1.6)
            }
        }
        _ => lncosh(x),
    }
}

/// First-order antiderivative anti-aliasing: the shaper's mean over the segment from `x0` to `x1`.
/// `known` is the antiderivative at the last segment's end, which is this one's start.
#[inline]
fn shape_adaa(mode: u32, x0: f32, x1: f32, known: &mut Known) -> f32 {
    let d = x1 as f64 - x0 as f64;
    if d.abs() < 5e-5 {
        shape(mode, 0.5 * (x0 + x1))
    } else {
        let a0 = if known.mode == mode && known.x == x0 { known.a } else { anti(mode, x0 as f64) };
        let a1 = anti(mode, x1 as f64);
        *known = Known { mode, x: x1, a: a1 };
        let y = ((a1 - a0) / d) as f32;
        if y.is_finite() {
            y.clamp(-1.0, 1.0)
        } else {
            0.0
        }
    }
}

struct Known {
    mode: u32,
    x: f32,
    a: f64,
}

/// The sum of products, eight at a time so that it can be done four at once.
#[inline]
fn dot(a: &[f32], b: &[f32]) -> f32 {
    let mut acc = [0.0f32; 8];
    let (ca, cb) = (a.chunks_exact(8), b.chunks_exact(8));
    let rest: f32 = ca.remainder().iter().zip(cb.remainder()).map(|(x, y)| x * y).sum();
    for (x, y) in ca.zip(cb) {
        for k in 0..8 {
            acc[k] += x[k] * y[k];
        }
    }
    acc.iter().sum::<f32>() + rest
}

/// Fold counts half the Drive (dB): at full drive a sine folds about five times instead of sixty.
#[inline]
fn pre(mode: u32, db: f32) -> f32 {
    if mode == 2 {
        10f32.powf(-db / 40.0)
    } else {
        1.0
    }
}

/// comp[mode][db]: the gain that brings a 0.5-amplitude sine, driven by `db`, back to the RMS it had
/// dry, so turning Drive up changes the colour more than the loudness. Measured by `measure_comp_table`
/// (`dist_comp_table_is_precomputed` checks they agree); a const, so creating a Distortion does no work.
#[cfg(test)]
fn measure_comp_table() -> [[f32; MAX_DB + 1]; MODES as usize] {
    let mut t = [[1.0f32; MAX_DB + 1]; MODES as usize];
    let n = 2048;
    let dry = 0.5 / 2f64.sqrt();
    for (mode, row) in t.iter_mut().enumerate() {
        for (db, c) in row.iter_mut().enumerate() {
            let g = 10f64.powf(db as f64 / 20.0) * pre(mode as u32, db as f32) as f64;
            let mut sum = 0.0f64;
            for i in 0..n {
                let x = 0.5 * g * (2.0 * std::f64::consts::PI * (i as f64 + 0.5) / n as f64).sin();
                let y = shape(mode as u32, x as f32) as f64;
                sum += y * y;
            }
            let wet = (sum / n as f64).sqrt();
            *c = if wet > 1e-9 { (dry / wet) as f32 } else { 1.0 };
        }
    }
    t
}

#[rustfmt::skip]
const COMP: [[f32; MAX_DB + 1]; MODES as usize] = [
    [
        1.0610452, 0.959344, 0.87017727, 0.7922915, 0.7245614, 0.66596925, 0.6155867,
        0.572558, 0.5360855, 0.50541836, 0.47984514, 0.45869073, 0.44131753, 0.42713052,
        0.4155845, 0.40619177, 0.39852843, 0.39223757, 0.38702846, 0.38267142, 0.3789896,
        0.37584925, 0.37314945, 0.37081367, 0.36878267, 0.36700976, 0.36545727, 0.36409438,
        0.36289534, 0.36183867, 0.360906, 0.36008182, 0.35935265, 0.35870698, 0.3581348,
        0.35762736, 0.35717708, 0.35677734, 0.35642225, 0.35610673, 0.3558263, 0.3555769,
        0.3553551, 0.35515782, 0.35498226, 0.354826, 0.35468695, 0.35456312, 0.35445288,
    ],
    [
        1.0, 0.89125097, 0.7943282, 0.70794576, 0.63095737, 0.56234133, 0.5011872,
        0.46536344, 0.4439464, 0.42862242, 0.4169193, 0.40763706, 0.4000875, 0.39383733,
        0.38859293, 0.38414618, 0.38034716, 0.3770781, 0.37425202, 0.3717967, 0.36965612,
        0.36778462, 0.36614552, 0.36470383, 0.36343586, 0.36231777, 0.36133084, 0.36045924,
        0.35968804, 0.3590046, 0.35839722, 0.35786003, 0.35738352, 0.35696012, 0.35658866,
        0.35625026, 0.35595506, 0.35569382, 0.35545948, 0.35524836, 0.35505572, 0.3549014,
        0.3547547, 0.35461584, 0.35450977, 0.35439795, 0.3543086, 0.35423487, 0.35414213,
    ],
    [
        0.68810314, 0.65586376, 0.62588054, 0.5980709, 0.5723633, 0.5486976, 0.52702606,
        0.5073145, 0.48954412, 0.47371346, 0.45984137, 0.4479707, 0.43817303, 0.43055516,
        0.42526677, 0.42251006, 0.4225511, 0.42573124, 0.43247473, 0.44328237, 0.45868692,
        0.47911793, 0.50457364, 0.53394514, 0.56391996, 0.5880146, 0.5976637, 0.58719,
        0.5591209, 0.5228701, 0.48842216, 0.46250445, 0.44881752, 0.44959736, 0.4664877,
        0.49929082, 0.54013294, 0.5650909, 0.54918814, 0.5053419, 0.4680503, 0.45763725,
        0.48066467, 0.52820987, 0.55141497, 0.51181066, 0.46822172, 0.47169492, 0.5220328,
    ],
    [
        1.1033001, 1.0052433, 0.9197284, 0.8454202, 0.78110564, 0.72568184, 0.67814684,
        0.63759094, 0.60318816, 0.5741861, 0.54989547, 0.5296814, 0.5129567, 0.49918061,
        0.48786062, 0.47855675, 0.47088593, 0.46452457, 0.45920733, 0.45472306, 0.4509074,
        0.44763446, 0.4448079, 0.4423534, 0.44021285, 0.43833968, 0.43669605, 0.43525058,
        0.43397707, 0.43285328, 0.43186036, 0.43098202, 0.43020436, 0.42951527, 0.42890418,
        0.42836198, 0.42788061, 0.42745307, 0.42707318, 0.42673552, 0.42643526, 0.42616823,
        0.42593068, 0.42571932, 0.4255312, 0.42536378, 0.42521474, 0.42508203, 0.42496386,
    ],
];

fn comp(mode: u32, db: f32) -> f32 {
    let t = &COMP[mode.min(MODES - 1) as usize];
    let d = db.clamp(0.0, MAX_DB as f32);
    let i = (d.floor() as usize).min(MAX_DB - 1);
    let f = d - i as f32;
    t[i] + (t[i + 1] - t[i]) * f
}

/// Kaiser-windowed sinc low-pass at `fc` cycles per (oversampled) sample, normalised to unity DC gain.
fn fir() -> [f32; TAPS] {
    fn i0(x: f64) -> f64 {
        let (mut sum, mut term, mut k) = (1.0, 1.0, 1.0);
        while term > 1e-12 * sum {
            term *= (x / (2.0 * k)) * (x / (2.0 * k));
            sum += term;
            k += 1.0;
        }
        sum
    }
    let (fc, beta) = (0.11f64, 7.5f64);
    let mid = (TAPS - 1) as f64 / 2.0;
    let mut h = [0.0f64; TAPS];
    for (i, v) in h.iter_mut().enumerate() {
        let t = i as f64 - mid;
        let sinc = if t == 0.0 {
            2.0 * fc
        } else {
            (2.0 * std::f64::consts::PI * fc * t).sin() / (std::f64::consts::PI * t)
        };
        let r = t / mid;
        *v = sinc * i0(beta * (1.0 - r * r).max(0.0).sqrt()) / i0(beta);
    }
    let sum: f64 = h.iter().sum();
    let mut out = [0.0f32; TAPS];
    for (o, v) in out.iter_mut().zip(h.iter()) {
        *o = (v / sum) as f32;
    }
    out
}

/// Waveshaping distortion. Params: 0 Mode (Soft, Hard, Fold, Tube), 1 Drive (dB, 0..48),
/// 2 Tone (low-pass Hz; 20000 = open), 3 Bits (1..16; 16 = off), 4 Downsample (1..32; 1 = off),
/// 5 Mix (dry 0 .. wet 1), 6 Level (dB).
/// Signal path: drive → 4× oversampled shaper (with first-order antiderivative anti-aliasing) → gain compensation → DC blocker → crusher (rate
/// hold, then bit quantiser) → tone → mix with the dry input (delayed to line up) → level.
/// The oversampling filters delay the output by `LATENCY` samples (0.67 ms at 48 kHz).
pub struct Distortion {
    sr: f32,
    mode: u32,
    prev_mode: u32,
    pending: Option<u32>,
    fade: f32,
    fresh: bool,
    drive: Smoothed,
    tone: Smoothed,
    mix: Smoothed,
    level: Smoothed,
    bits: u32,
    down: u32,
    h: [f32; TAPS],
    /// Polyphase upsampler taps: `poly[p][k] = h[OS·k + p]` (0 past the end).
    poly: [[f32; PHASE_TAPS]; OS],
    /// Base-rate history for the upsampler, mirrored (each sample written at `i` and
    /// `i + PHASE_TAPS`) so the newest PHASE_TAPS samples are one contiguous slice.
    up_hist: [f32; 2 * PHASE_TAPS],
    up_at: usize,
    /// Oversampled shaper output for the decimator, mirrored the same way (length DN).
    dn_hist: [f32; 2 * DN],
    dn_at: usize,
    dry: [f32; LATENCY + 1],
    dry_at: usize,
    dc_x: f32,
    dc_y: f32,
    dc_r: f32,
    hold: f32,
    count: u32,
    lp1: f32,
    lp2: f32,
    tone_c: (f32, f32),
    /// The previous oversampled shaper input (ADAA).
    x_prev: f32,
    known: Known,
    /// The drive as a factor, the shaper's gain before and after it, and the Drive and Mode they are for.
    g: f32,
    gains: (f32, f32),
    gains_for: (f32, u32),
}

impl Distortion {
    pub fn new(sr: f32) -> Distortion {
        let h = fir();
        let mut poly = [[0.0f32; PHASE_TAPS]; OS];
        for (p, row) in poly.iter_mut().enumerate() {
            for (k, v) in row.iter_mut().enumerate() {
                *v = h.get(OS * k + p).copied().unwrap_or(0.0);
            }
        }
        Distortion {
            sr,
            mode: 0,
            prev_mode: 0,
            pending: None,
            fade: 1.0,
            fresh: true,
            drive: Smoothed::new(sr, 10.0).init(12.0),
            tone: Smoothed::new(sr, 10.0).init(8000.0),
            mix: Smoothed::new(sr, 10.0).init(1.0),
            level: Smoothed::new(sr, 10.0).init(1.0),
            bits: 16,
            down: 1,
            h,
            poly,
            up_hist: [0.0; 2 * PHASE_TAPS],
            up_at: 0,
            dn_hist: [0.0; 2 * DN],
            dn_at: 0,
            dry: [0.0; LATENCY + 1],
            dry_at: 0,
            dc_x: 0.0,
            dc_y: 0.0,
            dc_r: 1.0 - 2.0 * std::f32::consts::PI * 10.0 / sr,
            hold: 0.0,
            count: 0,
            lp1: 0.0,
            lp2: 0.0,
            tone_c: (0.0, 0.0),
            x_prev: 0.0,
            known: Known { mode: MODES, x: 0.0, a: 0.0 },
            g: 1.0,
            gains: (1.0, 1.0),
            gains_for: (-1.0, MODES),
        }
    }

    fn start_fade(&mut self, m: u32) {
        if m != self.mode {
            self.prev_mode = self.mode;
            self.mode = m;
            self.fade = 0.0;
        }
    }

    /// The shaped (oversampled) value for the segment `x0` → `x1` under the current crossfade.
    #[inline]
    fn shaped(&mut self, x0: f32, x1: f32, db: f32) -> f32 {
        let (c, k) = self.gains;
        let new = shape_adaa(self.mode, x0 * c, x1 * c, &mut self.known) * k;
        if self.fade >= 1.0 {
            new
        } else {
            let (m, mut fresh) = (self.prev_mode, Known { mode: MODES, x: 0.0, a: 0.0 });
            let c = pre(m, db);
            let old = shape_adaa(m, x0 * c, x1 * c, &mut fresh) * comp(m, db);
            old + (new - old) * self.fade
        }
    }
}

impl Dsp for Distortion {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            0 => {
                let m = value.round().clamp(0.0, (MODES - 1) as f32) as u32;
                if self.fresh {
                    self.mode = m;
                    self.prev_mode = m;
                    self.fresh = false;
                } else if self.fade < 1.0 {
                    self.pending = Some(m);
                } else {
                    self.start_fade(m);
                }
            }
            1 => self.drive.set_target(value.clamp(0.0, MAX_DB as f32)),
            2 => self.tone.set_target(value.clamp(500.0, 20000.0)),
            3 => self.bits = value.round().clamp(1.0, 16.0) as u32,
            4 => self.down = value.round().clamp(1.0, 32.0) as u32,
            5 => self.mix.set_target(value.clamp(0.0, 1.0)),
            6 => self.level.set_target(10f32.powf(value.clamp(-24.0, 6.0) / 20.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let x = inputs[0];
        let out = &mut outputs[0];
        let fade_inc = 1.0 / (FADE_S * self.sr);
        for i in 0..frames {
            let xi = if x[i].is_finite() { x[i] } else { 0.0 };
            let db = self.drive.next();
            if (db, self.mode) != self.gains_for {
                self.gains_for = (db, self.mode);
                self.gains = (pre(self.mode, db), comp(self.mode, db));
                self.g = 10f32.powf(db / 20.0);
            }
            let g = self.g;
            // upsample (polyphase), shape, store for the decimator
            // newest sample at index up_at; the slice [up_at, up_at + PHASE_TAPS) runs newest → oldest
            self.up_at = (self.up_at + PHASE_TAPS - 1) % PHASE_TAPS;
            self.up_hist[self.up_at] = xi * g;
            self.up_hist[self.up_at + PHASE_TAPS] = xi * g;
            for p in 0..OS {
                let acc = dot(&self.poly[p], &self.up_hist[self.up_at..self.up_at + PHASE_TAPS]);
                let u = OS as f32 * acc;
                let y = self.shaped(self.x_prev, u, db);
                self.x_prev = u;
                self.dn_at = (self.dn_at + DN - 1) % DN;
                self.dn_hist[self.dn_at] = y;
                self.dn_hist[self.dn_at + DN] = y;
            }
            if self.fade < 1.0 {
                self.fade = (self.fade + fade_inc).min(1.0);
                if self.fade >= 1.0 {
                    if let Some(m) = self.pending.take() {
                        self.start_fade(m);
                    }
                }
            }
            // decimate: the filter output at the first of this sample's four oversampled points
            // (the newest is this sample's last oversampled point; the first is OS − 1 older)
            let base = self.dn_at + OS - 1;
            let wet = dot(&self.h, &self.dn_hist[base..base + TAPS]);
            // DC blocker
            let dc = wet - self.dc_x + self.dc_r * self.dc_y;
            self.dc_x = wet;
            self.dc_y = flush(dc);
            let mut y = dc;
            // crusher: sample-rate hold, then bits
            if self.down > 1 {
                if self.count == 0 {
                    self.hold = y;
                }
                self.count = (self.count + 1) % self.down;
                y = self.hold;
            } else {
                self.count = 0;
            }
            if self.bits < 16 {
                let l = (1u32 << (self.bits - 1)) as f32;
                // mid-tread: 0 is a level, so silence stays silent
                y = (y * l).round().clamp(-l, l - 1.0) / l;
            }
            // tone: two one-pole low-passes (12 dB/oct); open at 20 kHz
            let fc = self.tone.next();
            if fc < 19999.0 {
                if fc != self.tone_c.0 {
                    let w = (std::f32::consts::PI * fc / self.sr).tan();
                    self.tone_c = (fc, w / (1.0 + w));
                }
                let a = self.tone_c.1;
                self.lp1 = flush(self.lp1 + a * (y - self.lp1));
                self.lp2 = flush(self.lp2 + a * (self.lp1 - self.lp2));
                y = self.lp2;
            } else {
                self.lp1 = y;
                self.lp2 = y;
            }
            // dry, delayed by the oversampling latency
            self.dry_at = (self.dry_at + 1) % (LATENCY + 1);
            let dry = self.dry[self.dry_at];
            self.dry[self.dry_at] = xi;
            let m = self.mix.next();
            let v = (dry + (y - dry) * m) * self.level.next();
            out[i] = if v.is_finite() { v } else { 0.0 };
        }
    }

    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.dc_y, self.lp1, self.lp2]
    }
}

#[cfg(test)]
mod tests {
    use super::{shape, Distortion};
    use crate::node::Dsp;
    use crate::nodes::testkit::{ctx, max_step, rms, run, run_with, sine, spectrum};

    const SR: f32 = 48000.0;

    /// Params: mode, drive dB, tone, bits, down, mix, level.
    fn dist(mode: f32, drive: f32) -> Distortion {
        let mut d = Distortion::new(SR);
        for (i, v) in [mode, drive, 20000.0, 16.0, 1.0, 1.0, 0.0].iter().enumerate() {
            d.set_param(i, *v);
        }
        d
    }

    #[test]
    fn dist_table_is_ln_cosh() {
        for i in 0..40000 {
            let x = -20.0 + i as f64 * 0.001003;
            let (a, b) = (super::lncosh(x), super::lncosh_exact(x));
            assert!((a - b).abs() < 1e-9, "{x}: {a} {b}");
        }
    }

    #[test]
    fn dist_shapes_bounded() {
        for mode in 0..4u32 {
            let mut x = -1000.0f32;
            while x <= 1000.0 {
                let y = shape(mode, x);
                assert!(y.is_finite() && y.abs() <= 1.0001, "mode {mode} x {x} -> {y}");
                x += 0.37;
            }
        }
    }

    #[test]
    fn dist_drive_sweep_level() {
        let x = sine(SR, 220.0, 0.5, 24000);
        for mode in 0..4 {
            let at = |db: f32| rms(&run(&mut dist(mode as f32, db), SR, &[Some(&x)], x.len(), 1)[0][4800..]);
            let r0 = at(0.0);
            for db in [12.0, 24.0, 36.0, 48.0] {
                let r = at(db);
                let rel = 20.0 * (r / r0).log10();
                assert!(rel.abs() <= 3.0, "mode {mode} drive {db}: {rel:+.1} dB vs drive 0");
            }
        }
    }

    #[test]
    fn dist_drive_sweep_no_click() {
        let x = sine(SR, 220.0, 0.5, 48000);
        let steady = max_step(&run(&mut dist(0.0, 48.0), SR, &[Some(&x)], x.len(), 1)[0][4800..]);
        let mut d = dist(0.0, 0.0);
        let y = &run_with(&mut d, &ctx(SR), &[Some(&x)], x.len(), 1, |b, d| {
            d.set_param(1, (48.0 * b as f32 / 375.0).min(48.0))
        })[0];
        assert!(
            max_step(&y[100..]) <= 1.2 * steady,
            "sweep step {} vs steady {}",
            max_step(&y[100..]),
            steady
        );
    }

    #[test]
    fn dist_aliasing() {
        // Hard clip of a 5100 Hz sine at 24 dB drive. Harmonics k·5100 below 24 kHz are wanted; anything else
        // is aliasing. Without oversampling the strongest alias measured about −27 dB.
        let x = sine(SR, 5100.0, 0.5, 48000);
        let alias = |y: &[f32]| {
            let (bw, m) = spectrum(y, SR);
            let fund = m[(5100.0 / bw).round() as usize];
            let mut worst = (0.0f32, 0.0f32);
            for (k, v) in m.iter().enumerate() {
                let f = k as f32 * bw;
                let near = (1..=4).any(|h| (f - 5100.0 * h as f32).abs() <= 30.0) || f < 30.0;
                if !near && *v > worst.0 {
                    worst = (*v, f);
                }
            }
            (20.0 * (worst.0 / fund).log10(), worst.1)
        };
        // the same clip without oversampling, for comparison
        let g = 10f32.powf(24.0 / 20.0);
        let naive: Vec<f32> = x.iter().map(|v| shape(1, v * g)).collect();
        let (nd, nf) = alias(&naive[4800..]);
        let y = &run(&mut dist(1.0, 24.0), SR, &[Some(&x)], x.len(), 1)[0];
        let (db, f) = alias(&y[4800..]);
        println!("alias: oversampled {db:.1} dB at {f:.0} Hz, naive {nd:.1} dB at {nf:.0} Hz");
        assert!(
            db <= -45.0 && db <= nd - 15.0,
            "strongest alias {db:.1} dB at {f:.0} Hz (naive {nd:.1} dB)"
        );
    }

    #[test]
    fn dist_crusher() {
        // bits 4: a slow ramp takes at most 16 levels
        let ramp: Vec<f32> = (0..48000).map(|i| -1.0 + 2.0 * i as f32 / 48000.0).collect();
        let mut d = dist(1.0, 0.0);
        d.set_param(3, 4.0);
        let y = &run(&mut d, SR, &[Some(&ramp)], ramp.len(), 1)[0];
        let mut lv: Vec<i64> = y[200..].iter().map(|v| (v * 1e5).round() as i64).collect();
        lv.sort();
        lv.dedup();
        assert!(lv.len() <= 16, "{} levels", lv.len());
        // down 8: the output holds runs of 8 samples (Tone at 20000 Hz is open: no filter)
        let x = sine(SR, 300.0, 0.5, 4800);
        let mut d = dist(1.0, 0.0);
        d.set_param(4, 8.0);
        let y = &run(&mut d, SR, &[Some(&x)], x.len(), 1)[0];
        let big: Vec<usize> = (1..y.len()).filter(|&i| (y[i] - y[i - 1]).abs() > 0.01).collect();
        let off_grid = big.windows(2).filter(|w| (w[1] - w[0]) % 8 != 0).count();
        assert!(off_grid == 0, "{off_grid} steps off the 8-sample grid");
    }

    #[test]
    fn dist_crusher_silence_is_zero() {
        // a crusher with a zero level: silence stays silent at every Bits (a mid-rise one sits at 0.5/2^(bits-1))
        for bits in [1.0f32, 2.0, 4.0, 8.0, 15.0] {
            let mut d = dist(0.0, 12.0);
            d.set_param(3, bits);
            let y = &run(&mut d, SR, &[None], 4800, 1)[0];
            assert!(y.iter().all(|v| *v == 0.0), "Bits {bits}: {}", y[4000]);
        }
    }

    #[test]
    fn dist_comp_table_is_precomputed() {
        // the level-compensation table is a const (no 400k-sample measurement on the audio thread when the first
        // Distortion is created); it must equal the measurement
        let m = super::measure_comp_table();
        for mode in 0..super::MODES as usize {
            for db in 0..=super::MAX_DB {
                assert_eq!(super::COMP[mode][db], m[mode][db], "mode {mode}, {db} dB");
            }
        }
    }

    #[test]
    fn dist_tube_no_dc() {
        let x = sine(SR, 220.0, 0.5, 48000 + 4800);
        let y = &run(&mut dist(3.0, 24.0), SR, &[Some(&x)], x.len(), 1)[0];
        let mean: f64 = y[4800..].iter().map(|v| *v as f64).sum::<f64>() / 48000.0;
        assert!(mean.abs() < 1e-3, "DC {mean}");
    }

    #[test]
    fn dist_tube_even_harmonics() {
        let x = sine(SR, 200.0, 0.5, 48000);
        let y = &run(&mut dist(3.0, 24.0), SR, &[Some(&x)], x.len(), 1)[0];
        let (bw, m) = spectrum(&y[4800..], SR);
        let at = |f: f32| m[(f / bw).round() as usize];
        assert!(
            at(400.0) >= 0.02 * at(200.0),
            "2nd {} vs fundamental {}",
            at(400.0),
            at(200.0)
        );
    }

    #[test]
    fn dist_mode_switch_no_step() {
        let x = sine(SR, 220.0, 0.5, 24000);
        let nat0 = max_step(&run(&mut dist(0.0, 12.0), SR, &[Some(&x)], x.len(), 1)[0][4800..]);
        let nat2 = max_step(&run(&mut dist(2.0, 12.0), SR, &[Some(&x)], x.len(), 1)[0][4800..]);
        let mut d = dist(0.0, 12.0);
        let y = &run_with(&mut d, &ctx(SR), &[Some(&x)], x.len(), 1, |b, d| {
            if b == 80 {
                d.set_param(0, 2.0);
            }
        })[0];
        assert!(
            max_step(&y[4800..]) <= 1.2 * nat0.max(nat2),
            "switch step {} vs {}",
            max_step(&y[4800..]),
            nat0.max(nat2)
        );
    }

    #[test]
    fn dist_mix_dry_aligned() {
        // mix 0 is the dry signal itself (delayed to line up with the wet path), so a half mix doesn't comb-filter
        let x = sine(SR, 3000.0, 0.5, 24000);
        let mut d = dist(0.0, 0.0);
        d.set_param(5, 0.0);
        let dry = &run(&mut d, SR, &[Some(&x)], x.len(), 1)[0];
        assert!((rms(&dry[4800..]) - rms(&x[4800..])).abs() < 0.005);
        let mut d = dist(1.0, 0.0); // Hard at 0 dB on a 0.5 sine: no clipping, wet ≈ dry
        d.set_param(5, 0.5);
        let half = &run(&mut d, SR, &[Some(&x)], x.len(), 1)[0];
        assert!(
            rms(&half[4800..]) > 0.95 * rms(&x[4800..]),
            "comb filtering: {} vs {}",
            rms(&half[4800..]),
            rms(&x[4800..])
        );
    }
}
