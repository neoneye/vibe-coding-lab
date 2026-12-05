use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;
use std::sync::OnceLock;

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

/// The antiderivative of `shape(mode, ·)` (in f64: ADAA divides differences of it).
fn anti(mode: u32, x: f64) -> f64 {
    // ln cosh, robust for large |x|
    let lncosh = |v: f64| v.abs() + (-2.0 * v.abs()).exp().ln_1p() - std::f64::consts::LN_2;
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
#[inline]
fn shape_adaa(mode: u32, x0: f32, x1: f32) -> f32 {
    let d = x1 as f64 - x0 as f64;
    if d.abs() < 1e-5 {
        shape(mode, 0.5 * (x0 + x1))
    } else {
        let y = ((anti(mode, x1 as f64) - anti(mode, x0 as f64)) / d) as f32;
        if y.is_finite() {
            y.clamp(-1.0, 1.0)
        } else {
            0.0
        }
    }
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
/// dry, so turning Drive up changes the colour more than the loudness.
fn comp_table() -> &'static [[f32; MAX_DB + 1]; MODES as usize] {
    static T: OnceLock<[[f32; MAX_DB + 1]; MODES as usize]> = OnceLock::new();
    T.get_or_init(|| {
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
    })
}

fn comp(mode: u32, db: f32) -> f32 {
    let t = &comp_table()[mode.min(MODES - 1) as usize];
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
}

impl Distortion {
    pub fn new(sr: f32) -> Distortion {
        comp_table();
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
    fn shaped(&self, x0: f32, x1: f32, db: f32) -> f32 {
        let one = |m: u32| {
            let c = pre(m, db);
            shape_adaa(m, x0 * c, x1 * c) * comp(m, db)
        };
        let new = one(self.mode);
        if self.fade >= 1.0 {
            new
        } else {
            let old = one(self.prev_mode);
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
            let g = 10f32.powf(db / 20.0);
            // upsample (polyphase), shape, store for the decimator
            // newest sample at index up_at; the slice [up_at, up_at + PHASE_TAPS) runs newest → oldest
            self.up_at = (self.up_at + PHASE_TAPS - 1) % PHASE_TAPS;
            self.up_hist[self.up_at] = xi * g;
            self.up_hist[self.up_at + PHASE_TAPS] = xi * g;
            for p in 0..OS {
                let hist = &self.up_hist[self.up_at..self.up_at + PHASE_TAPS];
                let acc: f32 = self.poly[p].iter().zip(hist).map(|(a, b)| a * b).sum();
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
            let wet: f32 = self
                .h
                .iter()
                .zip(&self.dn_hist[base..base + TAPS])
                .map(|(a, b)| a * b)
                .sum();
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
                let k = (y * l).floor().clamp(-l, l - 1.0);
                y = (k + 0.5) / l;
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
