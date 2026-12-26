//! Synthesized drum voices after the analog drum-machine recipes, two models per voice:
//! model 0 "808" (bridged-T style resonators, six-square metal, long booms) and model 1 "909"
//! (punchier pitch sweeps, clicks, noisier snare, noise + metallic partials for hats).
//!
//! A `Voice` runs up to three hits ("cores") so a retrigger cross-fades the old tail out over
//! 4 ms instead of resetting it; a choke fades every hit over 5 ms. Knobs are smoothed per
//! sample (10 ms) and the coefficient sets are refreshed every 16 samples while they move; a
//! model change applies from the next hit (a ringing hit finishes on its own model). Level is
//! applied here (smoothed): `next()` is the voice × velocity × Level. No allocation after `new`.

use crate::node::flush;
use crate::smooth::Smoothed;
use std::f32::consts::{PI, TAU};

/// The eleven voices in Drum Machine order k (output 1 + k, params 9 + 4k ..).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum VoiceKind {
    Kick,
    Snare,
    LowTom,
    MidTom,
    HighTom,
    Rim,
    Clap,
    ClosedHat,
    OpenHat,
    Cymbal,
    Cowbell,
}

impl VoiceKind {
    pub const ALL: [VoiceKind; 11] = [
        VoiceKind::Kick,
        VoiceKind::Snare,
        VoiceKind::LowTom,
        VoiceKind::MidTom,
        VoiceKind::HighTom,
        VoiceKind::Rim,
        VoiceKind::Clap,
        VoiceKind::ClosedHat,
        VoiceKind::OpenHat,
        VoiceKind::Cymbal,
        VoiceKind::Cowbell,
    ];
}

/// Hits that can sound at once in one voice (the new one plus up to two fading tails).
const CORES: usize = 3;
/// Coefficient refresh interval in samples while knobs move.
const CTRL: u32 = 16;
const RETIRE_MS: f32 = 4.0;
const CHOKE_MS: f32 = 5.0;
const KNOB_MS: f32 = 10.0;
/// A hit stops (output exactly 0) once its envelopes × velocity fall below this.
const OFF_BELOW: f32 = 1e-6;
/// ... but never before this many seconds (the clap's bursts are still to come).
const OFF_AFTER_S: f32 = 0.06;
const CLAP_BURSTS: u32 = 4;
/// Below this envelope level (−60 dB) a hit's tail decays faster (`TAIL_S` time constant).
const TAIL_BELOW: f32 = 1e-3;
const TAIL_S: f32 = 0.05;
/// Filter settling before a metal hit (hats, cymbal), seconds.
const WARM_S: f32 = 0.0015;

/// The 808 metal: six square oscillators (Hz), shared by the hats and the cymbal.
const METAL_808: [f32; 6] = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
/// Inharmonic square ratios for the 909-model metal (× a base frequency).
const METAL_909: [f32; 6] = [2.0, 3.0, 4.16, 5.43, 6.79, 8.21];

/// Coefficients of a Simper/Cytomic TPT state-variable filter (see nodes/filter.rs).
#[derive(Clone, Copy, Default)]
struct SvfC {
    k: f32,
    a1: f32,
    a2: f32,
    a3: f32,
}

fn svfc(fc: f32, q: f32, sr: f32) -> SvfC {
    let fc = fc.clamp(10.0, 0.45 * sr);
    let g = (PI * fc / sr).tan();
    let k = 1.0 / q;
    let a1 = 1.0 / (1.0 + g * (g + k));
    let a2 = g * a1;
    SvfC { k, a1, a2, a3: g * a2 }
}

#[derive(Clone, Copy, Default)]
struct Svf {
    ic1: f32,
    ic2: f32,
}

impl Svf {
    /// Returns (low-pass, band-pass normalised to unity peak gain, high-pass).
    #[inline]
    fn tick(&mut self, c: &SvfC, x: f32) -> (f32, f32, f32) {
        let v3 = x - self.ic2;
        let v1 = c.a1 * self.ic1 + c.a2 * v3;
        let v2 = self.ic2 + c.a2 * self.ic1 + c.a3 * v3;
        self.ic1 = flush(2.0 * v1 - self.ic1);
        self.ic2 = flush(2.0 * v2 - self.ic2);
        (v2, c.k * v1, x - c.k * v1 - v2)
    }
}

/// Per-sample multiplier of an exponential decay with time constant `tau` seconds.
fn kd(tau: f32, sr: f32) -> f32 {
    (-1.0 / (tau * sr).max(1e-3)).exp()
}

/// One-pole low-pass coefficient for cutoff `fc`.
fn op_coef(fc: f32, sr: f32) -> f32 {
    1.0 - (-TAU * fc.min(0.45 * sr) / sr).exp()
}

/// Decay knob (0..1, 0.5 = archetype) → time multiplier `2^((d − 0.5)·span)`.
fn dm(decay: f32, span: f32) -> f32 {
    ((decay - 0.5) * span).exp2()
}

#[inline]
fn blep(t: f32, dt: f32) -> f32 {
    if t < dt {
        let x = t / dt;
        x + x - x * x - 1.0
    } else if t > 1.0 - dt {
        let x = (t - 1.0) / dt;
        x * x + x + x + 1.0
    } else {
        0.0
    }
}

/// PolyBLEP square, rising edge at phase 0, falling at 0.5.
#[inline]
fn square(t: f32, dt: f32) -> f32 {
    let naive = if t < 0.5 { 1.0 } else { -1.0 };
    let t2 = t + 0.5;
    let t2 = if t2 >= 1.0 { t2 - 1.0 } else { t2 };
    naive + blep(t, dt) - blep(t2, dt)
}

#[inline]
fn wrap(p: f32) -> f32 {
    if p >= 1.0 {
        p - p.floor()
    } else {
        p
    }
}

#[inline]
fn shape(x: f32, drive: f32) -> f32 {
    if drive > 0.0 {
        (drive * x).tanh() / drive.tanh()
    } else {
        x
    }
}

/// One model's coefficient set for a voice at given knobs. Field meaning depends on the kind
/// (see `Core::tick`); unused fields stay 0.
#[derive(Clone, Copy, Default)]
struct Coefs {
    /// Oscillator increments (cycles per sample).
    inc: [f32; 6],
    /// Pitch-envelope depths (frequency × (1 + Σ pd·penv)) and per-sample multipliers.
    pd: [f32; 2],
    pk: [f32; 2],
    /// Amplitude-envelope per-sample multipliers.
    dk: [f32; 4],
    /// Component gains.
    g: [f32; 4],
    sv: [SvfC; 4],
    /// One-pole coefficient (a low-pass, or the low-pass inside a high-pass).
    op: f32,
    /// tanh drive (0 = clean).
    drive: f32,
    /// Noise share of the hat/cymbal source (909 model).
    noise: f32,
    /// Clap burst spacing (samples) and burst attack increment per sample.
    spacing: u32,
    atk: f32,
    /// Noise scale `sqrt(sr / 48 kHz)`: the same noise density (and filtered level) at every rate.
    ns: f32,
    /// Above 50 kHz the noise is band-limited (Butterworth low-pass at 20 kHz, flat below), so
    /// it has the same audible band as at 48 kHz and no ultrasonic peaks.
    nlp: Option<SvfC>,
    /// Two-pole (2 × one-pole) low-pass on the hat/cymbal source at ~16 kHz: the circuit's
    /// bandwidth, so the high-passed square edges do not grow into spikes at high rates.
    mlp: f32,
}

fn coefs(kind: VoiceKind, model: u8, tune: f32, decay: f32, tone: f32, sr: f32) -> Coefs {
    use VoiceKind::*;
    let r = (tune / 12.0).exp2();
    let m909 = model == 1;
    let mut c = Coefs {
        ns: (sr / 48000.0).sqrt(),
        nlp: if sr > 50000.0 {
            Some(svfc(20000.0, std::f32::consts::FRAC_1_SQRT_2, sr))
        } else {
            None
        },
        mlp: op_coef(16000.0, sr),
        ..Coefs::default()
    };
    match kind {
        Kick => {
            if !m909 {
                // bridged-T boom: a sine pinged down from ~2× its pitch, long decay; Tone opens the
                // low-pass on the trigger click
                c.inc[0] = 50.0 * r / sr;
                c.pd = [1.0, 0.0];
                c.pk = [kd(0.008, sr), 0.0];
                c.dk[0] = kd(0.21 * dm(decay, 3.2), sr);
                c.dk[1] = kd(0.0007, sr);
                c.op = op_coef(1200.0 * (tone * 2.5).exp2(), sr);
                c.g = [0.92, 0.3 + 0.8 * tone, 0.0, 0.0];
            } else {
                // punch: a fast and a slow pitch sweep from ~5.5× down, rounded-square body,
                // high-passed noise click (Tone = attack)
                c.inc[0] = 53.0 * r / sr;
                c.pd = [3.6, 0.9];
                c.pk = [kd(0.0035, sr), kd(0.03, sr)];
                c.dk[0] = kd(0.095 * dm(decay, 3.0), sr);
                c.dk[1] = kd(0.0018, sr);
                c.op = op_coef(1800.0, sr);
                c.drive = 1.7;
                c.g = [0.8, 0.08 + 0.5 * tone, 0.0, 0.0];
            }
        }
        Snare => {
            // two tuned body oscillators + "snappy" noise; Tone trades body for snap
            let body = 1.3 - 0.6 * tone;
            let snap = 0.4 + 1.2 * tone;
            let d = dm(decay, 3.0);
            if !m909 {
                c.inc = [180.0 * r / sr, 330.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.dk = [kd(0.05 * d.sqrt(), sr), kd(0.028 * d.sqrt(), sr), kd(0.07 * d, sr), 0.0];
                c.sv[0] = svfc(1800.0, 0.7, sr);
                c.op = op_coef(9000.0, sr);
                c.g = [0.4 * body, 0.26 * body, 0.44 * snap, 0.0];
            } else {
                c.inc = [190.0 * r / sr, 340.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.pd = [0.3, 0.0];
                c.pk = [kd(0.012, sr), 0.0];
                c.dk = [kd(0.04 * d.sqrt(), sr), kd(0.024 * d.sqrt(), sr), kd(0.09 * d, sr), 0.0];
                c.sv[0] = svfc(8000.0, 0.7, sr);
                c.op = op_coef(450.0, sr);
                c.drive = 1.4;
                c.g = [0.3 * body, 0.21 * body, 0.4 * snap, 0.0];
            }
        }
        LowTom | MidTom | HighTom => {
            let i = match kind {
                LowTom => 0,
                MidTom => 1,
                _ => 2,
            };
            let d = dm(decay, 2.6);
            if !m909 {
                let f = [90.0, 128.0, 175.0][i] * r;
                c.inc[0] = f / sr;
                c.pd = [0.25, 0.0];
                c.pk = [kd(0.04, sr), 0.0];
                c.dk = [kd([0.17, 0.14, 0.12][i] * d, sr), kd(0.02, sr), 0.0, 0.0];
                c.sv[0] = svfc(f * 7.0, 0.8, sr);
                c.g = [0.88, 0.5 * tone, 0.0, 0.0];
            } else {
                let f = [100.0, 145.0, 200.0][i] * r;
                c.inc[0] = f / sr;
                c.pd = [0.6, 0.0];
                c.pk = [kd(0.03, sr), 0.0];
                c.dk = [kd([0.17, 0.15, 0.13][i] * d, sr), kd(0.035, sr), 0.0, 0.0];
                c.sv[0] = svfc(f * 6.0, 0.9, sr);
                c.drive = 1.4;
                c.g = [0.8, 0.15 + 0.6 * tone, 0.0, 0.0];
            }
        }
        Rim => {
            // two resonant partials, very short, driven into a clack and high-passed
            let d = dm(decay, 2.0);
            if !m909 {
                c.inc = [1720.0 * r / sr, 480.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.dk = [kd(0.0045 * d, sr), kd(0.007 * d, sr), 0.0, 0.0];
                c.g = [0.6 * (0.5 + tone), 0.5, 0.0, 0.75];
                c.drive = 2.2;
                c.op = op_coef(300.0, sr);
            } else {
                c.inc = [1120.0 * r / sr, 2550.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.dk = [kd(0.006 * d, sr), kd(0.0035 * d, sr), kd(0.0012, sr), 0.0];
                c.sv[0] = svfc(4000.0, 0.7, sr);
                c.g = [0.55, 0.45 * (0.5 + tone), 0.5, 0.7];
                c.drive = 2.0;
                c.op = op_coef(400.0, sr);
            }
        }
        Clap => {
            // band-passed noise: three quick bursts, then a fourth that opens the reverberant tail
            let f = ((tone - 0.5) * 1.4).exp2();
            let d = dm(decay, 3.0);
            c.atk = 1.0 / (0.0003 * sr);
            if !m909 {
                c.sv[0] = svfc(1050.0 * f, 1.6, sr);
                c.spacing = (0.0095 * sr) as u32;
                c.dk = [kd(0.0025, sr), kd(0.075 * d, sr), 0.0, 0.0];
                c.g = [2.0, 1.1, 0.0, 0.0];
            } else {
                c.sv[0] = svfc(1250.0 * f, 1.3, sr);
                c.sv[1] = svfc(3000.0 * f, 0.7, sr);
                // the sheen stops at ~11 kHz (no white noise up to Nyquist; the same at every rate)
                c.sv[2] = svfc(11000.0, std::f32::consts::FRAC_1_SQRT_2, sr);
                c.spacing = (0.008 * sr) as u32;
                c.dk = [kd(0.002, sr), kd(0.095 * d, sr), 0.0, 0.0];
                c.g = [1.5, 0.85, 0.27, 0.0];
            }
        }
        ClosedHat | OpenHat | Cymbal => {
            let f = ((tone - 0.5) * 1.2).exp2();
            if !m909 {
                for i in 0..6 {
                    c.inc[i] = METAL_808[i] * r / sr;
                }
            } else {
                for i in 0..6 {
                    c.inc[i] = METAL_909[i] * 47.0 * r / sr;
                }
                c.noise = 0.5;
            }
            match kind {
                ClosedHat | OpenHat => {
                    let tau = match (kind, m909) {
                        (ClosedHat, false) => 0.011 * dm(decay, 2.0),
                        (ClosedHat, true) => 0.014 * dm(decay, 2.0),
                        (_, false) => 0.11 * dm(decay, 3.0),
                        (_, true) => 0.16 * dm(decay, 3.0),
                    };
                    c.dk[0] = kd(tau, sr);
                    if !m909 {
                        c.sv[0] = svfc(7100.0 * f, 1.4, sr);
                        c.sv[1] = svfc(6500.0 * f, 0.7, sr);
                        c.g[0] = if kind == ClosedHat { 6.0 } else { 4.2 };
                    } else {
                        c.sv[0] = svfc(10000.0 * f, 0.9, sr);
                        c.sv[1] = svfc(7500.0 * f, 0.7, sr);
                        c.g[0] = if kind == ClosedHat { 2.0 } else { 1.5 };
                    }
                }
                _ => {
                    // a lower band with a shorter envelope and a high band that rings long;
                    // Tone balances them
                    let d = dm(decay, 2.6);
                    if !m909 {
                        c.sv[0] = svfc(3440.0, 1.5, sr);
                        c.sv[3] = svfc(1800.0, std::f32::consts::FRAC_1_SQRT_2, sr);
                        c.sv[1] = svfc(7100.0, 1.4, sr);
                        c.sv[2] = svfc(5500.0 * f, 0.7, sr);
                        c.dk = [kd(0.09 * d, sr), kd(0.42 * d, sr), 0.0, 0.0];
                        c.g = [1.6 * (1.2 - 0.8 * tone), 2.6 * (0.5 + tone), 0.0, 0.0];
                    } else {
                        c.sv[0] = svfc(6500.0, 1.2, sr);
                        c.sv[3] = svfc(2500.0, std::f32::consts::FRAC_1_SQRT_2, sr);
                        c.sv[1] = svfc(10000.0, 0.9, sr);
                        c.sv[2] = svfc(7000.0 * f, 0.7, sr);
                        c.dk = [kd(0.04 * d, sr), kd(0.55 * d, sr), 0.0, 0.0];
                        c.g = [1.2 * (1.2 - 0.8 * tone), 1.6 * (0.5 + tone), 0.0, 0.0];
                    }
                }
            }
        }
        Cowbell => {
            // two squares through a two-stage VCA and a band-pass
            let f = ((tone - 0.5) * 1.2).exp2();
            let d = dm(decay, 2.5);
            if !m909 {
                c.inc = [540.0 * r / sr, 800.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.dk = [kd(0.008, sr), kd(0.065 * d, sr), 0.0, 0.0];
                c.sv[0] = svfc(2640.0 * r * f, 0.9, sr);
                c.g = [0.65, 0.35, 0.85, 0.06];
            } else {
                c.inc = [587.0 * r / sr, 845.0 * r / sr, 0.0, 0.0, 0.0, 0.0];
                c.dk = [kd(0.006, sr), kd(0.05 * d, sr), 0.0, 0.0];
                c.sv[0] = svfc(2200.0 * r * f, 0.9, sr);
                c.g = [0.7, 0.3, 0.85, 0.08];
            }
        }
    }
    c
}

/// One hit in flight.
#[derive(Clone, Copy)]
struct Core {
    active: bool,
    model: u8,
    vel: f32,
    /// Velocity-dependent brightness (kick click, snare snap).
    bright: f32,
    t: u32,
    fade: f32,
    fade_step: f32,
    ph: [f32; 6],
    env: [f32; 4],
    penv: [f32; 2],
    rng: u32,
    sv: [Svf; 4],
    op: f32,
    nz: Svf,
    mz: [f32; 2],
    atk: f32,
    bursts: u32,
}

impl Core {
    fn idle(rng: u32) -> Core {
        Core {
            active: false,
            model: 0,
            vel: 0.0,
            bright: 1.0,
            t: 0,
            fade: 1.0,
            fade_step: 0.0,
            ph: [0.0; 6],
            env: [0.0; 4],
            penv: [0.0; 2],
            rng,
            sv: [Svf::default(); 4],
            op: 0.0,
            nz: Svf::default(),
            mz: [0.0; 2],
            atk: 1.0,
            bursts: 0,
        }
    }

    /// Noise as the voices use it: rate-normalised and band-limited (see `Coefs::ns`, `nlp`).
    #[inline]
    fn wnoise(&mut self, c: &Coefs) -> f32 {
        let n = self.noise() * c.ns;
        match &c.nlp {
            Some(lp) => self.nz.tick(lp, n).0,
            None => n,
        }
    }

    #[inline]
    fn noise(&mut self) -> f32 {
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = x;
        (x as i32) as f32 * (1.0 / 2_147_483_648.0)
    }

    fn start(&mut self, kind: VoiceKind, model: u8, vel: f32, c: &Coefs, warm: u32) {
        use VoiceKind::*;
        *self = Core::idle(self.rng);
        self.active = true;
        self.model = model;
        self.vel = vel;
        self.bright = match kind {
            Kick => 0.6 + 0.4 * vel,
            Snare => 0.85 + 0.15 * vel,
            _ => 1.0,
        };
        self.penv = [1.0, 1.0];
        match kind {
            Clap => {}
            ClosedHat | OpenHat | Cymbal => {
                // free-running analog oscillators: every hit catches them at another phase
                for i in 0..6 {
                    self.ph[i] = self.noise() * 0.5 + 0.5;
                }
                // the metal and its filters run all the time on the real circuit and only the VCA
                // opens: settle the filters first so a hit does not start on their step response
                for _ in 0..warm {
                    self.tick(kind, c);
                }
                self.t = 0;
                self.penv = [1.0, 1.0];
                self.env = [1.0; 4];
            }
            _ => self.env = [1.0; 4],
        }
    }

    /// The raw voice signal for one sample (before velocity and fade).
    #[inline]
    fn tick(&mut self, kind: VoiceKind, c: &Coefs) -> f32 {
        use VoiceKind::*;
        let m909 = self.model == 1;
        let e = self.env;
        for i in 0..4 {
            self.env[i] = flush(e[i] * c.dk[i]);
        }
        let p = self.penv;
        self.penv = [flush(p[0] * c.pk[0]), flush(p[1] * c.pk[1])];
        let pitch = 1.0 + c.pd[0] * p[0] + c.pd[1] * p[1];
        match kind {
            Kick => {
                let s = (self.ph[0] * TAU).sin();
                self.ph[0] = wrap(self.ph[0] + c.inc[0] * pitch);
                let body = shape(s * e[0], c.drive);
                let n = self.wnoise(c) * e[1];
                self.op = flush(self.op + c.op * (n - self.op));
                let click = if m909 { n - self.op } else { self.op };
                c.g[0] * body + c.g[1] * self.bright * click
            }
            Snare => {
                let s0 = (self.ph[0] * TAU).sin();
                let s1 = (self.ph[1] * TAU).sin();
                self.ph[0] = wrap(self.ph[0] + c.inc[0] * pitch);
                self.ph[1] = wrap(self.ph[1] + c.inc[1] * pitch);
                let body = shape(c.g[0] * s0 * e[0] + c.g[1] * s1 * e[1], c.drive);
                let n = self.wnoise(c);
                let snap = if m909 {
                    let (lp, _, _) = self.sv[0].tick(&c.sv[0], n);
                    self.op = flush(self.op + c.op * (lp - self.op));
                    lp - self.op
                } else {
                    let (_, _, hp) = self.sv[0].tick(&c.sv[0], n);
                    self.op = flush(self.op + c.op * (hp - self.op));
                    self.op
                };
                body + c.g[2] * self.bright * snap * e[2]
            }
            LowTom | MidTom | HighTom => {
                let s = (self.ph[0] * TAU).sin();
                self.ph[0] = wrap(self.ph[0] + c.inc[0] * pitch);
                let n = self.wnoise(c);
                let (_, bp, _) = self.sv[0].tick(&c.sv[0], n);
                c.g[0] * shape(s * e[0], c.drive) + c.g[1] * bp * e[1]
            }
            Rim => {
                let s0 = (self.ph[0] * TAU).sin();
                let s1 = (self.ph[1] * TAU).sin();
                self.ph[0] = wrap(self.ph[0] + c.inc[0]);
                self.ph[1] = wrap(self.ph[1] + c.inc[1]);
                let mut x = c.g[0] * s0 * e[0] + c.g[1] * s1 * e[1];
                if m909 {
                    let n = self.wnoise(c) * e[2];
                    let (_, _, hp) = self.sv[0].tick(&c.sv[0], n);
                    x += c.g[2] * hp;
                }
                let y = shape(x, c.drive);
                self.op = flush(self.op + c.op * (y - self.op));
                c.g[3] * (y - self.op)
            }
            Clap => {
                if self.bursts < CLAP_BURSTS && self.t >= self.bursts * c.spacing {
                    self.bursts += 1;
                    self.atk = 0.0;
                }
                let last = self.bursts == CLAP_BURSTS;
                if self.atk < 1.0 {
                    // attack: undo this sample's decay and ramp up from where the envelope is
                    self.atk = (self.atk + c.atk).min(1.0);
                    self.env[0] = e[0].max(self.atk);
                    self.env[1] = if last { e[1].max(self.atk) } else { 0.0 };
                }
                let amp = c.g[0] * e[0] + c.g[1] * e[1];
                let n = self.wnoise(c);
                let (_, bp, _) = self.sv[0].tick(&c.sv[0], n);
                let mut y = bp * amp;
                if m909 {
                    let (_, _, hp) = self.sv[1].tick(&c.sv[1], n);
                    let (sheen, _, _) = self.sv[2].tick(&c.sv[2], hp);
                    y += c.g[2] * sheen * amp;
                }
                y
            }
            ClosedHat | OpenHat | Cymbal => {
                let mut m = 0.0;
                for i in 0..6 {
                    m += square(self.ph[i], c.inc[i]);
                    self.ph[i] = wrap(self.ph[i] + c.inc[i]);
                }
                m *= 1.0 / 6.0;
                let src = if c.noise > 0.0 {
                    c.noise * self.wnoise(c) + (1.0 - c.noise) * m
                } else {
                    m
                };
                self.mz[0] = flush(self.mz[0] + c.mlp * (src - self.mz[0]));
                self.mz[1] = flush(self.mz[1] + c.mlp * (self.mz[0] - self.mz[1]));
                let src = self.mz[1];
                if kind == Cymbal {
                    // the low band is high-passed too: a cymbal has no body below ~2 kHz
                    let (_, lo, _) = self.sv[0].tick(&c.sv[0], src);
                    let (_, _, lo) = self.sv[3].tick(&c.sv[3], lo);
                    let (_, hi, _) = self.sv[1].tick(&c.sv[1], src);
                    let (_, _, hh) = self.sv[2].tick(&c.sv[2], hi);
                    c.g[0] * lo * e[0] + c.g[1] * hh * e[1]
                } else {
                    let (_, b, _) = self.sv[0].tick(&c.sv[0], src);
                    let (_, _, h) = self.sv[1].tick(&c.sv[1], b);
                    c.g[0] * h * e[0]
                }
            }
            Cowbell => {
                let m = 0.5 * (square(self.ph[0], c.inc[0]) + square(self.ph[1], c.inc[1]));
                self.ph[0] = wrap(self.ph[0] + c.inc[0]);
                self.ph[1] = wrap(self.ph[1] + c.inc[1]);
                let x = m * (c.g[0] * e[0] + c.g[1] * e[1]);
                let (_, bp, _) = self.sv[0].tick(&c.sv[0], x);
                c.g[2] * bp + c.g[3] * x
            }
        }
    }

    /// One output sample of this hit (velocity and fade applied); retires the hit when done.
    #[inline]
    fn step(&mut self, kind: VoiceKind, c: &Coefs, off_after: u32, tail_k: f32) -> f32 {
        let raw = self.tick(kind, c);
        if !raw.is_finite() {
            self.stop();
            return 0.0;
        }
        let y = raw * self.vel * self.fade;
        if self.fade_step > 0.0 {
            self.fade -= self.fade_step;
            if self.fade <= 0.0 {
                self.stop();
                return y;
            }
        }
        self.t = self.t.saturating_add(1);
        if self.t > off_after {
            let e = self.env;
            let top = e[0].max(e[1]).max(e[2]).max(e[3]);
            if top * self.vel * self.fade < OFF_BELOW {
                self.stop();
            } else if top < TAIL_BELOW {
                // below −60 dB the tail ends within ~0.6 s instead of trailing on for seconds
                for v in self.env.iter_mut() {
                    *v *= tail_k;
                }
            }
        }
        y
    }

    fn stop(&mut self) {
        *self = Core::idle(self.rng);
    }
}

/// One drum voice (see the module docs).
pub struct Voice {
    kind: VoiceKind,
    model: u8,
    tune: Smoothed,
    decay: Smoothed,
    tone: Smoothed,
    level: Smoothed,
    /// The (tune, decay, tone) the coefficient sets were computed for.
    knobs: [f32; 3],
    coefs: [Coefs; 2],
    ctr: u32,
    cores: [Core; CORES],
    sr: f32,
    retire_step: f32,
    choke_step: f32,
    off_after: u32,
    tail_k: f32,
    warm: u32,
}

impl Voice {
    pub fn new(kind: VoiceKind, sr: f32) -> Voice {
        let k = VoiceKind::ALL.iter().position(|&v| v == kind).unwrap_or(0) as u32;
        let mut cores = [Core::idle(1); CORES];
        for (i, c) in cores.iter_mut().enumerate() {
            // deterministic, distinct per voice and per core, never 0
            c.rng = (0x9E37_79B9u32 ^ (k + 1).wrapping_mul(0x85EB_CA6B) ^ (i as u32 + 1).wrapping_mul(0xC2B2_AE35)) | 1;
        }
        let knobs = [0.0, 0.5, 0.5];
        Voice {
            kind,
            model: 0,
            tune: Smoothed::new(sr, KNOB_MS).init(knobs[0]),
            decay: Smoothed::new(sr, KNOB_MS).init(knobs[1]),
            tone: Smoothed::new(sr, KNOB_MS).init(knobs[2]),
            level: Smoothed::new(sr, KNOB_MS).init(0.8),
            knobs,
            coefs: [coefs(kind, 0, 0.0, 0.5, 0.5, sr), coefs(kind, 1, 0.0, 0.5, 0.5, sr)],
            ctr: 0,
            cores,
            sr,
            retire_step: 1.0 / (RETIRE_MS * 0.001 * sr),
            choke_step: 1.0 / (CHOKE_MS * 0.001 * sr),
            off_after: (OFF_AFTER_S * sr) as u32,
            tail_k: kd(TAIL_S, sr),
            warm: (WARM_S * sr) as u32,
        }
    }

    /// Starts a hit at `velocity` (0..1); a sounding hit fades out over 4 ms underneath.
    pub fn trigger(&mut self, velocity: f32) {
        if velocity.is_nan() || velocity <= 0.0 {
            return;
        }
        let vel = velocity.min(1.0);
        self.refresh();
        // a free core if there is one; if all three are busy (three hits within 4 ms, which the
        // sequencer never produces) the most-faded one (lowest `fade`) is restarted, a hard cut of
        // whatever it still sounds
        let mut pick = 0;
        let mut best = f32::INFINITY;
        for (i, c) in self.cores.iter_mut().enumerate() {
            if c.active {
                c.fade_step = c.fade_step.max(self.retire_step);
                if c.fade < best {
                    best = c.fade;
                    pick = i;
                }
            } else if best > -1.0 {
                best = -1.0;
                pick = i;
            }
        }
        let c = &self.coefs[self.model as usize];
        self.cores[pick].start(self.kind, self.model, vel, c, self.warm);
    }

    /// 0 = 808, 1 = 909; applies from the next hit.
    pub fn set_model(&mut self, model: u8) {
        self.model = model.min(1);
    }

    /// Tune −12..12 semitones, Decay and Tone 0..1 (0.5 = the archetype), Level 0..1. Smoothed.
    pub fn set_knobs(&mut self, tune: f32, decay: f32, tone: f32, level: f32) {
        if tune.is_finite() {
            self.tune.set_target(tune.clamp(-12.0, 12.0));
        }
        if decay.is_finite() {
            self.decay.set_target(decay.clamp(0.0, 1.0));
        }
        if tone.is_finite() {
            self.tone.set_target(tone.clamp(0.0, 1.0));
        }
        if level.is_finite() {
            self.level.set_target(level.clamp(0.0, 1.0));
        }
    }

    /// Fades every sounding hit out over 5 ms (the closed hat cutting the open hat).
    pub fn choke(&mut self) {
        for c in self.cores.iter_mut().filter(|c| c.active) {
            c.fade_step = c.fade_step.max(self.choke_step);
        }
    }

    pub fn is_silent(&self) -> bool {
        !self.cores.iter().any(|c| c.active)
    }

    /// Recomputes both models' coefficients if the smoothed knobs moved.
    fn refresh(&mut self) {
        let k = [self.tune.value(), self.decay.value(), self.tone.value()];
        if k != self.knobs {
            self.knobs = k;
            for m in 0..2 {
                self.coefs[m] = coefs(self.kind, m as u8, k[0], k[1], k[2], self.sr);
            }
        }
        self.ctr = CTRL;
    }

    /// One output sample: Σ hits × velocity × Level.
    #[allow(clippy::should_implement_trait)]
    pub fn next(&mut self) -> f32 {
        self.tune.next();
        self.decay.next();
        self.tone.next();
        let lv = self.level.next();
        if self.ctr == 0 {
            self.refresh();
        }
        self.ctr -= 1;
        let mut sum = 0.0;
        for core in self.cores.iter_mut() {
            if core.active {
                sum += core.step(self.kind, &self.coefs[core.model as usize], self.off_after, self.tail_k);
            }
        }
        let y = sum * lv;
        if y.is_finite() {
            y
        } else {
            for c in self.cores.iter_mut() {
                c.stop();
            }
            0.0
        }
    }
}
