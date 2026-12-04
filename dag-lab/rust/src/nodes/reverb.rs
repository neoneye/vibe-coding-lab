use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

const LINES: usize = 8;
/// Mutually prime delay lengths in samples at 48 kHz (scaled by sample rate and size).
const BASE: [f32; LINES] = [1087.0, 1283.0, 1471.0, 1663.0, 1877.0, 2069.0, 2281.0, 2467.0];
/// Size 0..1 maps to delay-length scale 0.6..1.4.
const SCALE_MIN: f32 = 0.6;
const SCALE_SPAN: f32 = 0.8;
const MAX_PREDELAY_MS: f32 = 200.0;
const RT_MIN: f32 = 0.3;
/// log2(10 s / 0.3 s): size 0..1 maps to RT60 0.3..10 s exponentially.
const RT_OCTAVES: f32 = 5.0589;
/// 60 dB as a power of two: 10^-3 = 2^-9.9658.
const LOG2_1000: f32 = 9.965_784;

struct Line {
    buf: Vec<f32>,
    mask: usize,
    w: usize,
    lp: f32,
    /// Allpass-interpolator state.
    ap: f32,
    /// 48 kHz length in seconds (sample-rate independent).
    base_sec: f32,
    sign: f32,
}

impl Line {
    /// Fractional read with a first-order allpass (Thiran) interpolator: unlike linear
    /// interpolation it has unity gain at every frequency, so a fractional delay does
    /// not shorten the reverb time (which would make RT depend on the sample rate).
    #[inline]
    fn read(&mut self, delay: f32) -> f32 {
        let d = delay.max(2.0);
        let di = (d - 0.5) as usize;
        let fr = d - di as f32; // 0.5..1.5
        let eta = (1.0 - fr) / (1.0 + fr);
        let a = self.buf[self.w.wrapping_sub(di) & self.mask];
        let b = self.buf[self.w.wrapping_sub(di + 1) & self.mask];
        let y = flush(eta * a + b - eta * self.ap);
        self.ap = y;
        y
    }
}

/// Mono FDN reverb: 8 delay lines, Householder feedback matrix, one-pole damping in
/// every loop, predelay line. Size sets both the delay-length scale (0.6..1.4) and the
/// feedback gain so that RT60 runs 0.3 s (size 0) to 10 s (size 1), measured before
/// damping (damping shortens high-frequency decay further). All memory is allocated in
/// `new` for the largest size; `process` does not allocate.
pub struct Reverb {
    sr: f32,
    lines: Vec<Line>,
    pre: Vec<f32>,
    pre_mask: usize,
    pre_w: usize,
    size: Smoothed,
    damping: Smoothed,
    predelay: Smoothed,
    mix: Smoothed,
}

fn pow2_at_least(n: usize) -> usize {
    n.next_power_of_two()
}

impl Reverb {
    pub fn new(sr: f32) -> Reverb {
        let k = sr / 48000.0;
        let max_scale = SCALE_MIN + SCALE_SPAN;
        let lines = (0..LINES)
            .map(|i| {
                let max_len = (BASE[i] * k * max_scale) as usize + 6;
                let n = pow2_at_least(max_len);
                Line {
                    buf: vec![0.0; n],
                    mask: n - 1,
                    w: 0,
                    lp: 0.0,
                    ap: 0.0,
                    base_sec: BASE[i] / 48000.0,
                    sign: if i % 2 == 0 { 1.0 } else { -1.0 },
                }
            })
            .collect();
        let pn = pow2_at_least((MAX_PREDELAY_MS * 0.001 * sr) as usize + 4);
        Reverb {
            sr,
            lines,
            pre: vec![0.0; pn],
            pre_mask: pn - 1,
            pre_w: 0,
            // size glides slowly: delay lengths change smoothly (no clicks)
            size: Smoothed::new(sr, 50.0).init(0.6),
            damping: Smoothed::new(sr, 10.0).init(0.4),
            predelay: Smoothed::new(sr, 20.0).init(20.0),
            mix: Smoothed::new(sr, 10.0).init(0.3),
        }
    }
}

impl Dsp for Reverb {
    fn set_param(&mut self, index: usize, v: f32) {
        match index {
            0 => self.size.set_target(v.clamp(0.0, 1.0)),
            1 => self.damping.set_target(v.clamp(0.0, 1.0)),
            2 => self.predelay.set_target(v.clamp(0.0, MAX_PREDELAY_MS)),
            3 => self.mix.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }
    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let k = self.sr / 48000.0;
        let mut v = [0.0f32; LINES];
        for i in 0..frames {
            let size = self.size.next();
            let damp = self.damping.next() * 0.85;
            let pre_samples = self.predelay.next() * 0.001 * self.sr;
            let mix = self.mix.next();
            let scale = SCALE_MIN + SCALE_SPAN * size;
            let rt_inv = (-size * RT_OCTAVES).exp2() / RT_MIN; // 1 / RT60 seconds
            // the slot buffer, not `connected`: an input being disconnected is still fading out
            let dry = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };

            // predelay
            self.pre[self.pre_w] = flush(dry);
            let d = pre_samples.max(0.0);
            let di = d as usize;
            let fr = d - di as f32;
            let a = self.pre[self.pre_w.wrapping_sub(di) & self.pre_mask];
            let b = self.pre[self.pre_w.wrapping_sub(di + 1) & self.pre_mask];
            let x = a + (b - a) * fr;
            self.pre_w = (self.pre_w + 1) & self.pre_mask;

            // read, attenuate to the RT60 gain, damp
            let mut sum = 0.0;
            let mut wet = 0.0;
            for (n, l) in self.lines.iter_mut().enumerate() {
                let len_sec = l.base_sec * scale;
                let g = (-LOG2_1000 * len_sec * rt_inv).exp2();
                let y = l.read(len_sec * 48000.0 * k) * g;
                l.lp = flush(y + (l.lp - y) * damp);
                v[n] = l.lp;
                sum += l.lp;
                wet += l.lp * l.sign;
            }
            // Householder feedback: v - (2/N) sum(v); input injected with alternating sign
            let h = sum * (2.0 / LINES as f32);
            for (n, l) in self.lines.iter_mut().enumerate() {
                let w = l.w;
                l.buf[w] = flush(v[n] - h + x * 0.35 * l.sign);
                l.w = (w + 1) & l.mask;
            }
            let wet = wet * 0.35;
            outputs[0][i] = dry * (1.0 - mix) + wet * mix;
            outputs[1][i] = wet;
        }
    }
    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        let mut v: Vec<f32> = self.pre.clone();
        for l in &self.lines {
            v.push(l.lp);
            v.push(l.ap);
            v.extend_from_slice(&l.buf);
        }
        v
    }
}
