//! Test helpers shared by the node unit tests: drive one `Dsp` in blocks of 128 frames.
use crate::node::{Ctx, Dsp};

pub const BLOCK: usize = 128;

pub fn ctx(sr: f32) -> Ctx {
    Ctx {
        sr,
        events: Vec::new(),
        loops: Vec::new(),
        loops_gen: 0,
        mic: Vec::new(),
        songs: Vec::new(),
        banks: Vec::new(),
        clock: Default::default(),
    }
}

/// Runs `d` over `inputs` (one Vec per slot, all the same length; `None` = empty slot) in
/// blocks of `BLOCK`, calling `each(block_index, d)` before every block. Returns `nouts` outputs.
pub fn run_with(
    d: &mut dyn Dsp,
    ctx: &Ctx,
    inputs: &[Option<&[f32]>],
    frames: usize,
    nouts: usize,
    mut each: impl FnMut(usize, &mut dyn Dsp),
) -> Vec<Vec<f32>> {
    let zero = vec![0.0f32; BLOCK];
    let connected: Vec<bool> = inputs.iter().map(|i| i.is_some()).collect();
    let mut outs = vec![vec![0.0f32; BLOCK]; nouts];
    let mut got = vec![Vec::with_capacity(frames); nouts];
    let mut at = 0;
    let mut b = 0;
    while at < frames {
        let n = BLOCK.min(frames - at);
        each(b, d);
        let ins: Vec<&[f32]> = inputs
            .iter()
            .map(|i| i.map_or(&zero[..n], |x| &x[at..at + n]))
            .collect();
        d.process(ctx, &ins, &connected, &mut outs, n);
        for (g, o) in got.iter_mut().zip(&outs) {
            g.extend_from_slice(&o[..n]);
        }
        at += n;
        b += 1;
    }
    got
}

pub fn run(d: &mut dyn Dsp, sr: f32, inputs: &[Option<&[f32]>], frames: usize, nouts: usize) -> Vec<Vec<f32>> {
    run_with(d, &ctx(sr), inputs, frames, nouts, |_, _| {})
}

pub fn sine(sr: f32, f: f32, amp: f32, n: usize) -> Vec<f32> {
    (0..n)
        .map(|i| amp * (2.0 * std::f64::consts::PI * f as f64 * i as f64 / sr as f64).sin() as f32)
        .collect()
}

pub fn max_step(x: &[f32]) -> f32 {
    x.windows(2).map(|w| (w[1] - w[0]).abs()).fold(0.0, f32::max)
}

pub fn rms(x: &[f32]) -> f32 {
    (x.iter().map(|v| (*v as f64) * (*v as f64)).sum::<f64>() / x.len().max(1) as f64).sqrt() as f32
}

/// Magnitude of the DFT bin at `f` Hz (amplitude of a sine at f), Hann-windowed.
pub fn mag(x: &[f32], sr: f32, f: f32) -> f32 {
    let n = x.len();
    let (mut re, mut im, mut wsum) = (0.0f64, 0.0f64, 0.0f64);
    for (i, v) in x.iter().enumerate() {
        let w = 0.5 - 0.5 * (2.0 * std::f64::consts::PI * i as f64 / n as f64).cos();
        let ph = 2.0 * std::f64::consts::PI * f as f64 * i as f64 / sr as f64;
        re += *v as f64 * w * ph.cos();
        im += *v as f64 * w * ph.sin();
        wsum += w;
    }
    (2.0 * (re * re + im * im).sqrt() / wsum) as f32
}

/// Hann-windowed magnitude spectrum of the first 2^k samples of `x` (k the largest that fits),
/// scaled so a sine of amplitude a reads ≈ a at its bin. Returns (bin width in Hz, magnitudes).
pub fn spectrum(x: &[f32], sr: f32) -> (f32, Vec<f32>) {
    let mut n = 1usize;
    while n * 2 <= x.len() {
        n *= 2;
    }
    let mut re: Vec<f64> = Vec::with_capacity(n);
    let mut wsum = 0.0;
    for (i, v) in x.iter().take(n).enumerate() {
        let w = 0.5 - 0.5 * (2.0 * std::f64::consts::PI * i as f64 / n as f64).cos();
        wsum += w;
        re.push(*v as f64 * w);
    }
    let mut im = vec![0.0f64; n];
    // iterative radix-2 FFT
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
        let ang = -2.0 * std::f64::consts::PI / len as f64;
        for start in (0..n).step_by(len) {
            for k in 0..len / 2 {
                let (wr, wi) = ((ang * k as f64).cos(), (ang * k as f64).sin());
                let (a, b) = (start + k, start + k + len / 2);
                let (xr, xi) = (re[b] * wr - im[b] * wi, re[b] * wi + im[b] * wr);
                re[b] = re[a] - xr;
                im[b] = im[a] - xi;
                re[a] += xr;
                im[a] += xi;
            }
        }
        len <<= 1;
    }
    let mags = (0..n / 2)
        .map(|k| (2.0 * (re[k] * re[k] + im[k] * im[k]).sqrt() / wsum) as f32)
        .collect();
    (sr / n as f32, mags)
}
