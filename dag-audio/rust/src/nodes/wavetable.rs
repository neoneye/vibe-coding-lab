use std::sync::OnceLock;

use super::adsr::Adsr;
use super::chordsaw::chord_offsets;
use crate::node::{flush, lfo, Beats, Ctx, Dsp, RATES};
use crate::smooth::Smoothed;

pub const P_TABLE: usize = 0;
pub const P_POSITION: usize = 1;
pub const P_ENV_POS: usize = 2;
pub const P_LFO_POS: usize = 3;
pub const P_CTL_POS: usize = 4;
pub const P_WARP_MODE: usize = 5;
pub const P_WARP: usize = 6;
pub const P_LFO_WARP: usize = 7;
pub const P_UNISON: usize = 8;
pub const P_DETUNE: usize = 9;
pub const P_WIDTH: usize = 10;
pub const P_SUB: usize = 11;
pub const P_CHORD: usize = 12;
pub const P_KEY: usize = 13;
pub const P_SCALE: usize = 14;
pub const P_VOICING: usize = 15;
pub const P_FILTER: usize = 16;
pub const P_CUTOFF: usize = 17;
pub const P_RESONANCE: usize = 18;
pub const P_DRIVE: usize = 19;
pub const P_ENV_AMOUNT: usize = 20;
pub const P_ENV_DECAY: usize = 21;
pub const P_LFO_CUT: usize = 22;
pub const P_CTL_AMOUNT: usize = 23;
pub const P_LFO_WAVE: usize = 24;
pub const P_LFO_RATE: usize = 25;
pub const P_TEMPO: usize = 26;
pub const P_GLIDE: usize = 27;
/// 28 attack, 29 decay, 30 sustain, 31 release.
pub const P_ATTACK: usize = 28;
pub const P_LEVEL: usize = 32;

pub const TABLES: usize = 6;
const FRAMES: usize = 8;
const LEN: usize = 2048;
/// The same frame with fewer overtones for every octave higher: 512, 256, … 1.
const MIPS: usize = 10;
const TOP: usize = LEN / 4;
const MAX_NOTES: usize = 5;
const UNISON: usize = 7;
/// Places of the unison voices in the detune width, uneven so that they never beat in step.
const SPREAD: [f32; UNISON] = [0.0, -1.0, 1.0, -0.58, 0.63, -0.27, 0.22];

/// One period of a frame, before its overtones are limited.
fn draw(table: usize, frame: usize, out: &mut [f64; LEN]) {
    let x = frame as f64 / (FRAMES - 1) as f64;
    let tau = std::f64::consts::TAU;
    // a sum of sines, all starting together, so that two frames blend without holes
    let mut add = |amp: &dyn Fn(f64) -> f64| {
        for h in 1..=TOP {
            let a = amp(h as f64);
            if a.abs() < 1e-6 {
                continue;
            }
            // a rotation instead of a sine per sample
            let (s, c) = (tau * h as f64 / LEN as f64).sin_cos();
            let (mut re, mut im) = (0.0, 1.0);
            for o in out.iter_mut() {
                *o += a * re;
                let t = re * c + im * s;
                im = im * c - re * s;
                re = t;
            }
        }
    };
    let odd = |h: f64| h as usize % 2 == 1;
    match table {
        // analog: sine, triangle, hollow, saw, two saws an octave apart, square, narrow pulses
        0 => match frame {
            0 => add(&|h| if h == 1.0 { 1.0 } else { 0.0 }),
            1 => add(&|h| if odd(h) { 1.0 / (h * h) } else { 0.0 }),
            2 => add(&|h| 1.0 / h.powf(1.6)),
            3 => add(&|h| 1.0 / h),
            4 => add(&|h| if odd(h) { 1.0 / h } else { 1.9 / h }),
            5 => add(&|h| if odd(h) { 1.0 / h } else { 0.0 }),
            _ => {
                let w = if frame == 6 { 0.23 } else { 0.08 };
                add(&|h| (std::f64::consts::PI * h * w).sin().abs() / h)
            }
        },
        // a mouth: U O A E I with the formants of a voice that sings A2
        1 => {
            const F: [[f64; 3]; 5] = [[300.0, 870.0, 2240.0], [500.0, 840.0, 2410.0], [760.0, 1180.0, 2560.0], [500.0, 1840.0, 2520.0], [280.0, 2290.0, 3010.0]];
            let at = x * 4.0;
            let (j, t) = ((at as usize).min(3), at - (at as usize).min(3) as f64);
            let f: [f64; 3] = std::array::from_fn(|k| F[j][k] * (F[j + 1][k] / F[j][k]).powf(t));
            add(&|h| {
                let hz = 110.0 * h;
                let env: f64 = f.iter().zip([1.0, 0.75, 0.5]).map(|(f, g)| { let d = (hz - f) / (70.0 + 0.07 * f); g / (1.0 + d * d) }).sum();
                (env + 0.02) / h.powf(0.55)
            })
        }
        // growl: one sine bends the phase of another, more and more
        2 => {
            for (n, o) in out.iter_mut().enumerate() {
                let p = tau * n as f64 / LEN as f64;
                let i = 0.4 + 6.5 * x * x + 1.2 * x;
                let r = [1.0, 1.0, 2.0, 2.0, 3.0, 3.0, 4.0, 5.0][frame];
                *o = (1.6 * (p + i * (r * p).sin()).sin() + 0.5 * (p - 0.7 * i * (2.0 * p).cos()).sin()).tanh();
            }
        }
        // glass: a few overtones far apart
        3 => {
            let set = [[1, 2, 4, 7], [1, 3, 5, 9], [1, 3, 8, 11], [1, 4, 9, 13], [1, 5, 11, 16], [1, 6, 13, 21], [2, 7, 15, 24], [1, 8, 19, 31]][frame];
            add(&|h| set.iter().zip([1.0, 0.6, 0.45, 0.32]).map(|(s, g)| if h == *s as f64 { g } else { 0.0 }).sum())
        }
        // razor: a saw against a late copy of itself; moving through it is the sweep of a Reese bass
        4 => {
            let d = 0.012 + 0.2 * x * x + 0.05 * x;
            add(&|h| (std::f64::consts::PI * h * d).cos().abs().powf(1.4) / h.powf(0.82))
        }
        // bits: a sine in ever coarser steps, with the corners that gives
        _ => {
            let steps = [64.0, 24.0, 12.0, 8.0, 6.0, 4.0, 3.0, 2.0][frame];
            let hold = [64, 48, 32, 24, 16, 12, 10, 7][frame] as f64;
            for (n, o) in out.iter_mut().enumerate() {
                let p = (n as f64 / LEN as f64 * hold).floor() / hold;
                let y = (tau * p).sin() + 0.45 * x * (tau * 3.0 * p).sin();
                *o = (y * steps * 0.5).round() / (steps * 0.5);
            }
        }
    }
}

/// Iterative radix-2 FFT, in place.
fn fft(re: &mut [f64], im: &mut [f64], sign: f64) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let (ws, wc) = (sign * std::f64::consts::TAU / len as f64).sin_cos();
        for start in (0..n).step_by(len) {
            let (mut wr, mut wi) = (1.0, 0.0);
            for k in 0..len / 2 {
                let (a, b) = (start + k, start + k + len / 2);
                let (xr, xi) = (re[b] * wr - im[b] * wi, re[b] * wi + im[b] * wr);
                re[b] = re[a] - xr;
                im[b] = im[a] - xi;
                re[a] += xr;
                im[a] += xi;
                let t = wr * wc - wi * ws;
                wi = wr * ws + wi * wc;
                wr = t;
            }
        }
        len <<= 1;
    }
}

/// All tables, made once, by the first Wavetable node: [table][frame][mip][sample].
fn tables() -> &'static [f32] {
    static T: OnceLock<Vec<f32>> = OnceLock::new();
    T.get_or_init(|| {
        let mut out = vec![0.0f32; TABLES * FRAMES * MIPS * LEN];
        for t in 0..TABLES {
            for f in 0..FRAMES {
                let mut x = Box::new([0.0f64; LEN]);
                draw(t, f, &mut x);
                let (mut re, mut im) = (x.to_vec(), vec![0.0; LEN]);
                fft(&mut re, &mut im, -1.0);
                // equally loud, as RMS of the frame without its DC
                let power: f64 = (1..=TOP).map(|h| re[h] * re[h] + im[h] * im[h]).sum::<f64>() * 2.0 / (LEN * LEN) as f64;
                let gain = 0.42 / power.sqrt().max(1e-9) / LEN as f64;
                // two octaves at a time: one as the real part, one as the imaginary part of the same transform
                for m in (0..MIPS).step_by(2) {
                    let (mut a, mut b) = (vec![0.0; LEN], vec![0.0; LEN]);
                    for (k, h) in [(0, TOP >> m), (1, TOP >> (m + 1))] {
                        for n in 1..=h {
                            // the last overtones fade, so that a cut spectrum does not ring
                            let g = gain * if n * 8 > h * 7 && h > 8 { 1.0 - (n * 8 - h * 7) as f64 / h as f64 * 0.7 } else { 1.0 };
                            let (r, i) = (re[n] * g, im[n] * g);
                            if k == 0 {
                                a[n] += r;
                                b[n] += i;
                                a[LEN - n] += r;
                                b[LEN - n] -= i;
                            } else {
                                a[n] -= i;
                                b[n] += r;
                                a[LEN - n] += i;
                                b[LEN - n] += r;
                            }
                        }
                    }
                    fft(&mut a, &mut b, 1.0);
                    let at = ((t * FRAMES + f) * MIPS + m) * LEN;
                    for n in 0..LEN {
                        out[at + n] = a[n] as f32;
                        out[at + LEN + n] = b[n] as f32;
                    }
                }
            }
        }
        out
    })
}

/// Wavetable: reads its wave out of a table of eight that blend into each other, and everything can move the place in
/// it: the note's envelope, an LFO in time with the song, the Control value. A warp bends the reading itself, up to seven
/// detuned copies spread over the stereo field, and one note can be a whole chord of the key. Slots: 0 Gate, 1 Velocity,
/// 2 Pitch, 3 Control. Outputs 0 Left, 1 Right, 2 Mono.
pub struct Wavetable {
    sr: f32,
    data: &'static [f32],
    table: usize,
    position: Smoothed,
    env_pos: f32,
    lfo_pos: f32,
    ctl_pos: f32,
    warp_mode: u32,
    warp: Smoothed,
    lfo_warp: f32,
    unison: usize,
    detune: f32,
    width: f32,
    sub: Smoothed,
    chord: u32,
    key: i32,
    scale: usize,
    voicing: u32,
    filter: u32,
    cutoff: Smoothed,
    res: Smoothed,
    drive: Smoothed,
    env_amount: f32,
    env_decay: f32,
    lfo_cut: f32,
    ctl_amount: f32,
    lfo_wave: u32,
    lfo_rate: usize,
    tempo: f32,
    glide: f32,
    env: Adsr,
    level: Smoothed,
    beats: Beats,
    ratios: [f32; MAX_NOTES],
    notes: usize,
    phase: [[f32; UNISON]; MAX_NOTES],
    sub_phase: f32,
    /// The pitch heard (gliding), and the envelope that falls from 1 to 0.
    hz: f32,
    fall: f32,
    s: [[[f32; 2]; 2]; 2],
}

impl Wavetable {
    pub fn new(sr: f32) -> Wavetable {
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        let mut phase = [[0.0; UNISON]; MAX_NOTES];
        let mut r = 0x6D2B_79F5u32;
        for p in phase.iter_mut().flatten() {
            r ^= r << 13;
            r ^= r >> 17;
            r ^= r << 5;
            *p = (r >> 8) as f32 / (1 << 24) as f32;
        }
        Wavetable {
            sr,
            data: tables(),
            table: 0,
            position: s(0.4),
            env_pos: 0.0,
            lfo_pos: 0.0,
            ctl_pos: 0.0,
            warp_mode: 0,
            warp: s(0.0),
            lfo_warp: 0.0,
            unison: 3,
            detune: 14.0,
            width: 0.8,
            sub: s(0.0),
            chord: 0,
            key: 0,
            scale: 0,
            voicing: 0,
            filter: 0,
            cutoff: s(6000.0),
            res: s(0.15),
            drive: s(1.0),
            env_amount: 0.0,
            env_decay: 0.3,
            lfo_cut: 0.0,
            ctl_amount: 0.0,
            lfo_wave: 0,
            lfo_rate: 5,
            tempo: 120.0,
            glide: 0.0,
            env: Adsr::new(sr, 0.005, 0.3, 0.8, 0.2),
            level: s(0.5),
            beats: Beats::default(),
            ratios: [1.0; MAX_NOTES],
            notes: 1,
            phase,
            sub_phase: 0.0,
            hz: 0.0,
            fall: 0.0,
            s: [[[0.0; 2]; 2]; 2],
        }
    }
}

#[inline]
fn soft(x: f32) -> f32 {
    let x = x.clamp(-3.0, 3.0);
    x * (27.0 + x * x) / (27.0 + 9.0 * x * x)
}

impl Dsp for Wavetable {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_TABLE => self.table = v.round().clamp(0.0, (TABLES - 1) as f32) as usize,
            P_POSITION => self.position.set_target(v.clamp(0.0, 1.0)),
            P_ENV_POS => self.env_pos = v.clamp(-1.0, 1.0),
            P_LFO_POS => self.lfo_pos = v.clamp(0.0, 1.0),
            P_CTL_POS => self.ctl_pos = v.clamp(-1.0, 1.0),
            P_WARP_MODE => self.warp_mode = v.round().clamp(0.0, 4.0) as u32,
            P_WARP => self.warp.set_target(v.clamp(0.0, 1.0)),
            P_LFO_WARP => self.lfo_warp = v.clamp(0.0, 1.0),
            P_UNISON => self.unison = v.round().clamp(1.0, UNISON as f32) as usize,
            P_DETUNE => self.detune = v.clamp(0.0, 100.0),
            P_WIDTH => self.width = v.clamp(0.0, 1.0),
            P_SUB => self.sub.set_target(v.clamp(0.0, 1.0)),
            P_CHORD => self.chord = v.round().clamp(0.0, 5.0) as u32,
            P_KEY => self.key = v.round().clamp(0.0, 11.0) as i32,
            P_SCALE => self.scale = v.round().clamp(0.0, 6.0) as usize,
            P_VOICING => self.voicing = v.round().clamp(0.0, 2.0) as u32,
            P_FILTER => self.filter = v.round().clamp(0.0, 2.0) as u32,
            P_CUTOFF => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            P_RESONANCE => self.res.set_target(v.clamp(0.0, 1.0)),
            P_DRIVE => self.drive.set_target(10f32.powf(v.clamp(0.0, 36.0) / 20.0)),
            P_ENV_AMOUNT => self.env_amount = v.clamp(0.0, 8.0),
            P_ENV_DECAY => self.env_decay = v.clamp(0.005, 10.0),
            P_LFO_CUT => self.lfo_cut = v.clamp(0.0, 6.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 8.0),
            P_LFO_WAVE => self.lfo_wave = v.round().clamp(0.0, 3.0) as u32,
            P_LFO_RATE => self.lfo_rate = v.round().clamp(0.0, (RATES.len() - 1) as f32) as usize,
            P_TEMPO => self.tempo = v.clamp(40.0, 300.0),
            P_GLIDE => self.glide = v.clamp(0.0, 2000.0) * 0.001,
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            i if (P_ATTACK..P_ATTACK + 4).contains(&i) => self.env.set(i - P_ATTACK, v),
            _ => {}
        }
    }

    fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let (at, step) = self.beats.block(ctx, self.tempo, frames);
        let falling = (0.01f32.ln() / (self.env_decay * self.sr)).exp();
        let slide = if self.glide > 0.0 { 1.0 - (-3.0 / (self.glide * self.sr)).exp() } else { 1.0 };
        let n_uni = self.unison;
        let mut tune = [1.0f32; UNISON];
        let mut side = [[1.0f32; 2]; UNISON];
        for u in 0..n_uni {
            let place = if n_uni == 1 { 0.0 } else if n_uni == 2 { [-0.6, 0.6][u] } else { SPREAD[u] };
            tune[u] = (place * self.detune / 1200.0).exp2();
            let (l, r) = super::space::pan_gains(place * self.width);
            side[u] = [l, r];
        }
        for i in 0..frames {
            let (position, warp, sub) = (self.position.next(), self.warp.next(), self.sub.next());
            let (cutoff, res, drive, level) = (self.cutoff.next(), self.res.next(), self.drive.next(), self.level.next());
            let hz = if connected[2] { inputs[2][i].clamp(1.0, 0.45 * self.sr) } else { 261.625_58 };
            let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
            if self.env.trigger(inputs[0][i], vel) {
                let root = (69.0 + 12.0 * (hz / 440.0).log2()).round() as i32;
                let (off, n) = chord_offsets(self.chord, self.key, self.scale, self.voicing, root);
                self.notes = n;
                for (r, o) in self.ratios.iter_mut().zip(off) {
                    *r = (o as f32 / 12.0).exp2();
                }
                self.fall = 1.0;
                if self.hz == 0.0 {
                    self.hz = hz;
                }
            }
            self.fall = flush(self.fall * falling);
            if self.env.idle() {
                self.s = [[[0.0; 2]; 2]; 2];
                self.hz = 0.0;
                for o in outputs.iter_mut().take(3) {
                    o[i] = 0.0;
                }
                continue;
            }
            self.hz = if slide >= 1.0 { hz } else { self.hz * (hz / self.hz).powf(slide) };
            let turn = lfo(self.lfo_wave, ((at + step * i as f64) / RATES[self.lfo_rate]).rem_euclid(1.0) as f32);
            let ctl = if connected[3] { inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
            let place = (position + self.env_pos * self.fall + self.lfo_pos * 0.5 * turn + self.ctl_pos * ctl).clamp(0.0, 1.0) * (FRAMES - 1) as f32;
            let fa = (place as usize).min(FRAMES - 2);
            let blend = place - fa as f32;
            let w = (warp + self.lfo_warp * 0.5 * turn).clamp(0.0, 1.0);
            // a warp reads parts of the wave faster, so it needs fewer overtones
            let (ratio, fast) = match self.warp_mode {
                0 => (1.0, 1.0),
                1 => (0.5 + 0.46 * w, 0.5 / (0.5 - 0.46 * w)),
                2 => ((3.0 * w).exp2(), (3.0 * w).exp2()),
                3 => (1.0 + 3.0 * w, 1.0 + 3.0 * w),
                _ => (0.9 * w, 1.0 + 5.6 * w),
            };
            let (mut l, mut r) = (0.0f32, 0.0f32);
            for n in 0..self.notes {
                let base = self.hz * self.ratios[n] * dt;
                // overtones up to 0.7 of the sample rate: what folds back stays above 14 kHz
                let top = 0.7 / (base * fast).max(1e-6);
                let mip = if top >= TOP as f32 { 0 } else { ((TOP as f32 / top).log2().ceil() as usize).min(MIPS - 1) };
                let a = ((self.table * FRAMES + fa) * MIPS + mip) * LEN;
                let (ta, tb) = (&self.data[a..a + LEN], &self.data[a + MIPS * LEN..a + (MIPS + 1) * LEN]);
                for u in 0..n_uni {
                    let mut p = self.phase[n][u] + (base * tune[u]).min(0.45);
                    if p >= 1.0 {
                        p -= 1.0;
                    }
                    self.phase[n][u] = p;
                    let (q, win) = match self.warp_mode {
                        0 => (p, 1.0),
                        1 => (if p < ratio { 0.5 * p / ratio } else { 0.5 + 0.5 * (p - ratio) / (1.0 - ratio) }, 1.0),
                        // the jump back to the start happens in silence
                        2 => ((p * ratio).fract(), if w > 0.0 { let e = ((1.0 - p) * 12.0).min(1.0); let s = (p * 40.0).min(1.0); e * s + (1.0 - (w * 8.0).min(1.0)) * (1.0 - e * s) } else { 1.0 }),
                        3 => { let t = (p * ratio) % 2.0; (if t < 1.0 { t } else { 2.0 - t }, 1.0) }
                        _ => ((p + ratio * 0.5 * (std::f32::consts::TAU * p).sin()).rem_euclid(1.0), 1.0),
                    };
                    let x = q * LEN as f32;
                    let k = x as usize & (LEN - 1);
                    let (t, k1) = (x - x.floor(), (k + 1) & (LEN - 1));
                    let ya = ta[k] + t * (ta[k1] - ta[k]);
                    let yb = tb[k] + t * (tb[k1] - tb[k]);
                    let y = (ya + blend * (yb - ya)) * win;
                    l += y * side[u][0];
                    r += y * side[u][1];
                }
            }
            let norm = 0.8 / ((self.notes * n_uni) as f32).sqrt();
            let mut ch = [l * norm, r * norm];
            let open = self.env_amount * self.fall + self.lfo_cut * turn + self.ctl_amount * ctl;
            let fc = (cutoff * open.exp2()).clamp(20.0, 0.42 * self.sr);
            let g = (std::f32::consts::PI * fc * dt).tan();
            let k = [1.848, 0.765 * (1.0 - 0.94 * res)];
            for (c, x) in ch.iter_mut().enumerate() {
                if drive > 1.0 {
                    *x = soft(*x * drive) / drive.powf(0.55);
                }
                for (s, k) in self.s[c].iter_mut().zip(k) {
                    let a = 1.0 / (1.0 + g * (g + k));
                    let v3 = *x - s[1];
                    let v1 = a * s[0] + g * a * v3;
                    let v2 = s[1] + g * v1;
                    s[0] = flush((2.0 * v1 - s[0]).clamp(-6.0, 6.0));
                    s[1] = flush((2.0 * v2 - s[1]).clamp(-6.0, 6.0));
                    *x = match self.filter {
                        0 => v2,
                        1 => k.max(0.5) * v1,
                        _ => *x - k * v1 - v2,
                    };
                }
            }
            if sub > 0.0 {
                self.sub_phase = (self.sub_phase + self.hz * dt).fract();
                let s = sub * 0.75 * (std::f32::consts::TAU * self.sub_phase).sin();
                ch[0] += s;
                ch[1] += s;
            }
            let amp = self.env.gain() * level;
            outputs[0][i] = ch[0] * amp;
            outputs[1][i] = ch[1] * amp;
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, max_step, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn play(hz: f32, params: &[(usize, f32)], n: usize) -> Vec<Vec<f32>> {
        let mut d = Wavetable::new(SR);
        for &(p, v) in [(P_UNISON, 1.0), (P_CUTOFF, 20000.0), (P_RESONANCE, 0.0), (P_LEVEL, 1.0), (P_ATTACK + 2, 1.0)].iter().chain(params) {
            d.set_param(p, v);
        }
        let o = run(&mut d, SR, &[Some(&vec![1.0; n]), None, Some(&vec![hz; n]), None], n, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 8.0));
        o
    }

    #[test]
    fn the_first_frames_are_the_waves_they_say() {
        let s = play(440.0, &[(P_POSITION, 0.0)], 24000).remove(2);
        assert!(mag(&s[8000..], SR, 440.0) > 0.4 && mag(&s[8000..], SR, 880.0) < 1e-3, "sine");
        let s = play(440.0, &[(P_POSITION, 3.0 / 7.0)], 24000).remove(2);
        let (a, b, c) = (mag(&s[8000..], SR, 440.0), mag(&s[8000..], SR, 880.0), mag(&s[8000..], SR, 1320.0));
        assert!((b / a - 0.5).abs() < 0.02 && (c / a - 1.0 / 3.0).abs() < 0.02, "saw {a} {b} {c}");
    }

    #[test]
    fn every_frame_is_loud_and_high_notes_do_not_fold() {
        for t in 0..TABLES {
            for f in 0..FRAMES {
                let at = [(P_TABLE, t as f32), (P_POSITION, f as f32 / 7.0)];
                let low = play(110.0, &at, 12000).remove(2);
                let r = rms(&low[2000..]);
                assert!(r > 0.2 && r < 0.45, "table {t} frame {f}: {r}");
                // 2637 Hz: anything that is no overtone below 14 kHz is an alias
                let (bin, m) = spectrum(&play(2637.0, &at, 34000).remove(2)[1000..], SR);
                let worst = (1..(14000.0 / bin) as usize)
                    .filter(|&k| { let h = k as f32 * bin / 2637.0; (h - h.round()).abs() * 2637.0 > 60.0 })
                    .fold(0.0f32, |w, k| w.max(m[k]));
                assert!(worst < 0.004, "table {t} frame {f}: {worst}");
            }
        }
    }

    #[test]
    fn warps_stay_bounded_and_without_jumps_at_rest() {
        for mode in 0..5 {
            let still = play(110.0, &[(P_WARP_MODE, mode as f32), (P_POSITION, 0.0)], 12000).remove(2);
            assert!(max_step(&still[1000..]) < 0.03, "mode {mode}: {}", max_step(&still[1000..]));
            let bent = play(110.0, &[(P_WARP_MODE, mode as f32), (P_WARP, 0.8), (P_LFO_WARP, 1.0), (P_POSITION, 0.0)], 48000).remove(2);
            let over = mag(&bent[20000..], SR, 330.0) + mag(&bent[20000..], SR, 220.0) + mag(&bent[20000..], SR, 550.0);
            assert_eq!(over > 0.02, mode > 0, "mode {mode}: {over}");
        }
    }

    #[test]
    fn unison_is_wide_and_a_chord_comes_from_one_note() {
        let o = play(220.0, &[(P_UNISON, 7.0), (P_WIDTH, 1.0), (P_POSITION, 0.43)], 48000);
        let d: Vec<f32> = o[0].iter().zip(&o[1]).map(|(l, r)| l - r).collect();
        assert!(rms(&d[8000..]) > 0.3 * rms(&o[2][8000..]));
        let o = play(220.0, &[(P_CHORD, 3.0), (P_KEY, 9.0), (P_POSITION, 0.0)], 24000).remove(2);
        for hz in [220.0, 261.63, 329.63] {
            assert!(mag(&o[4000..], SR, hz) > 0.15, "{hz}");
        }
        assert_eq!(play(220.0, &[], 2000)[0], play(220.0, &[], 2000)[1], "one voice is in the middle");
    }
}
