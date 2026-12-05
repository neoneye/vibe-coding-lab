use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Note lengths for Sync (param 1), in beats: Off, 1/1, 1/2, 1/4, 1/4 dotted, 1/8, 1/8 dotted,
/// 1/8 triplet, 1/16.
const SYNC_BEATS: [f32; 9] = [0.0, 4.0, 2.0, 1.0, 1.5, 0.5, 0.75, 1.0 / 3.0, 0.25];
/// The longest delay: a whole note at 40 BPM (6 s) plus the largest Time mod depth (50 ms).
const MAX_S: f32 = 6.05;
/// Time glide: a one-pole toward the new time, its speed capped so the pitch bends by at most
/// ±25 % (the read point moves 0.75..1.25 samples a sample), like a tape machine.
const GLIDE_S: f32 = 0.08;
const MAX_SLOPE: f32 = 0.25;

/// A synced delay time in seconds; None for Off (or an unknown index).
pub fn sync_seconds(sync: u32, tempo: f32) -> Option<f32> {
    match SYNC_BEATS.get(sync as usize) {
        Some(&b) if b > 0.0 => Some(b * 60.0 / tempo.clamp(40.0, 300.0)),
        _ => None,
    }
}

/// A tape-style echo. Slots: 0 Audio, 1 Time mod (adds `input × mod depth` ms to the time, for
/// chorus and flanger). Outputs: 0 Mix (dry·(1 − mix) + wet·mix), 1 Wet. Params: 0 Time (ms),
/// 1 Sync (`SYNC_BEATS`; Off uses Time), 2 Tempo (BPM, for Sync), 3 Feedback (0..0.95), 4 Tone
/// (low-pass in the feedback path; 20000 Hz = open), 5 Mod depth (ms), 6 Mix.
/// A time change glides (pitch bends, never clicks). The feedback path saturates gently (tanh),
/// so any setting stays bounded. The buffer holds `MAX_S`, allocated here.
pub struct Delay {
    sr: f32,
    buf: Vec<f32>,
    w: usize,
    time_ms: f32,
    sync: u32,
    tempo: f32,
    /// Current (gliding) base delay in samples; None until the first block.
    cur: Option<f32>,
    feedback: Smoothed,
    tone: Smoothed,
    depth: Smoothed,
    mix: Smoothed,
    lp: f32,
    tone_c: (f32, f32),
    glide_k: f32,
}

impl Delay {
    pub fn new(sr: f32) -> Delay {
        let len = (MAX_S * sr).ceil() as usize + 4;
        Delay {
            sr,
            buf: vec![0.0; len],
            w: 0,
            time_ms: 375.0,
            sync: 0,
            tempo: 120.0,
            cur: None,
            feedback: Smoothed::new(sr, 10.0).init(0.4),
            tone: Smoothed::new(sr, 10.0).init(6000.0),
            depth: Smoothed::new(sr, 10.0).init(0.0),
            mix: Smoothed::new(sr, 10.0).init(0.35),
            lp: 0.0,
            tone_c: (0.0, 0.0),
            glide_k: 1.0 - (-1.0 / (GLIDE_S * sr)).exp(),
        }
    }

    /// The base delay the knobs ask for, in samples.
    fn target(&self) -> f32 {
        let s = sync_seconds(self.sync, self.tempo).unwrap_or(self.time_ms * 0.001);
        (s * self.sr).clamp(1.0, (self.buf.len() - 4) as f32)
    }

    /// 4-point Hermite read `d` samples behind the write point.
    #[inline]
    fn read(&self, d: f32) -> f32 {
        let n = self.buf.len();
        let pos = self.w as f32 - d;
        let fl = pos.floor();
        let f = pos - fl;
        let i = (fl as i64).rem_euclid(n as i64) as usize;
        let at = |k: isize| self.buf[(i as isize + k).rem_euclid(n as isize) as usize];
        let (ym1, y0, y1, y2) = (at(-1), at(0), at(1), at(2));
        let c1 = 0.5 * (y1 - ym1);
        let c2 = ym1 - 2.5 * y0 + 2.0 * y1 - 0.5 * y2;
        let c3 = 0.5 * (y2 - ym1) + 1.5 * (y0 - y1);
        ((c3 * f + c2) * f + c1) * f + y0
    }
}

impl Dsp for Delay {
    fn set_param(&mut self, index: usize, value: f32) {
        if !value.is_finite() {
            return;
        }
        match index {
            0 => self.time_ms = value.clamp(1.0, 2000.0),
            1 => self.sync = value.round().clamp(0.0, (SYNC_BEATS.len() - 1) as f32) as u32,
            2 => self.tempo = value.clamp(40.0, 300.0),
            3 => self.feedback.set_target(value.clamp(0.0, 0.95)),
            4 => self.tone.set_target(value.clamp(500.0, 20000.0)),
            5 => self.depth.set_target(value.clamp(0.0, 50.0)),
            6 => self.mix.set_target(value.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let (x, m) = (inputs[0], inputs[1]);
        let target = self.target();
        let mut cur = self.cur.unwrap_or(target);
        let max_d = (self.buf.len() - 4) as f32;
        let n = self.buf.len();
        for i in 0..frames {
            let xi = if x[i].is_finite() { x[i] } else { 0.0 };
            let diff = target - cur;
            cur += (diff * self.glide_k).clamp(-MAX_SLOPE, MAX_SLOPE);
            if (target - cur).abs() < 1e-4 {
                cur = target;
            }
            let depth = self.depth.next();
            let mv = if connected[1] && m[i].is_finite() { m[i] } else { 0.0 };
            let d = (cur + mv * depth * 0.001 * self.sr).clamp(1.0, max_d);
            let wet = self.read(d);
            // feedback: tone low-pass (open at 20 kHz), gentle saturation
            let fc = self.tone.next();
            let fb_in = if fc < 19999.0 {
                if fc != self.tone_c.0 {
                    let g = (std::f32::consts::PI * fc / self.sr).tan();
                    self.tone_c = (fc, g / (1.0 + g));
                }
                self.lp = flush(self.lp + self.tone_c.1 * (wet - self.lp));
                self.lp
            } else {
                self.lp = wet;
                wet
            };
            let fb = self.feedback.next() * fb_in.tanh();
            let v = xi + fb;
            self.buf[self.w] = if v.is_finite() { flush(v) } else { 0.0 };
            self.w = (self.w + 1) % n;
            let mix = self.mix.next();
            outputs[0][i] = xi + (wet - xi) * mix;
            outputs[1][i] = wet;
        }
        self.cur = Some(cur);
    }

    #[cfg(test)]
    fn state(&self) -> Vec<f32> {
        vec![self.lp, self.cur.unwrap_or(0.0)]
    }
}

#[cfg(test)]
mod tests {
    use super::{sync_seconds, Delay};
    use crate::node::Dsp;
    use crate::nodes::testkit::{ctx, mag, max_step, run, run_with, sine};

    const SR: f32 = 48000.0;

    /// Params: time ms, sync, tempo, feedback, tone, mod depth, mix.
    fn delay(time: f32, feedback: f32, tone: f32, mix: f32) -> Delay {
        let mut d = Delay::new(SR);
        for (i, v) in [time, 0.0, 120.0, feedback, tone, 0.0, mix].iter().enumerate() {
            d.set_param(i, *v);
        }
        d
    }

    fn impulse(at: usize, amp: f32, n: usize) -> Vec<f32> {
        let mut x = vec![0.0f32; n];
        x[at] = amp;
        x
    }

    fn argmax(x: &[f32]) -> usize {
        (0..x.len()).max_by(|&a, &b| x[a].abs().total_cmp(&x[b].abs())).unwrap()
    }

    #[test]
    fn delay_echo_time() {
        let x = impulse(1000, 0.5, 24000);
        let o = run(&mut delay(250.0, 0.0, 20000.0, 0.3), SR, &[Some(&x), None], x.len(), 2);
        let (mix, wet) = (&o[0], &o[1]);
        assert_eq!(argmax(&wet[..]), 13000, "echo at {}", argmax(wet));
        assert!((wet[13000] - 0.5).abs() < 1e-4);
        for i in 0..x.len() {
            let want = x[i] * 0.7 + wet[i] * 0.3;
            assert!((mix[i] - want).abs() < 1e-5, "Mix at {i}: {} vs {want}", mix[i]);
        }
    }

    #[test]
    fn delay_sync_times() {
        assert_eq!(sync_seconds(0, 120.0), None);
        assert!((sync_seconds(5, 120.0).unwrap() - 0.25).abs() < 1e-6);
        assert!((sync_seconds(1, 40.0).unwrap() - 6.0).abs() < 1e-6);
        assert!((sync_seconds(7, 90.0).unwrap() - 0.22222).abs() < 1e-4);
        assert!((sync_seconds(4, 120.0).unwrap() - 0.75).abs() < 1e-6);
        // a whole note at 40 BPM is not cut short: the echo arrives after 6 s
        let n = (6.2 * SR) as usize;
        let x = impulse(100, 0.5, n);
        let mut d = delay(375.0, 0.0, 20000.0, 1.0);
        d.set_param(1, 1.0);
        d.set_param(2, 40.0);
        let wet = &run(&mut d, SR, &[Some(&x), None], n, 2)[1];
        assert_eq!(argmax(wet), 100 + 288000);
    }

    #[test]
    fn delay_feedback_decay() {
        let x = impulse(100, 0.1, 48000);
        let wet = &run(&mut delay(100.0, 0.5, 20000.0, 1.0), SR, &[Some(&x), None], x.len(), 2)[1];
        let peaks: Vec<f32> = (1..6).map(|k| wet[100 + 4800 * k].abs()).collect();
        for w in peaks.windows(2) {
            let r = w[1] / w[0];
            assert!((r - 0.5).abs() <= 0.03, "echo ratio {r}");
        }
    }

    #[test]
    fn delay_tone_darkens() {
        // white noise burst, echoes 100 ms apart: echo 2 has passed the Tone filter once
        let mut x = vec![0.0f32; 24000];
        let mut s = 12345u32;
        for v in x.iter_mut().take(1024) {
            s ^= s << 13;
            s ^= s >> 17;
            s ^= s << 5;
            *v = (s as f32 / u32::MAX as f32 - 0.5) * 0.4;
        }
        let wet = &run(&mut delay(100.0, 0.9, 1000.0, 1.0), SR, &[Some(&x), None], x.len(), 2)[1];
        let e1 = mag(&wet[4800..4800 + 1024], SR, 8000.0);
        let e2 = mag(&wet[9600..9600 + 1024], SR, 8000.0);
        assert!(e2 < 0.3 * e1, "8 kHz: echo 1 {e1}, echo 2 {e2}");
    }

    #[test]
    fn delay_feedback_bounded() {
        let n = 60 * SR as usize;
        let mut x = vec![0.0f32; n];
        let mut s = 777u32;
        for v in x.iter_mut() {
            s ^= s << 13;
            s ^= s >> 17;
            s ^= s << 5;
            *v = (s as f32 / u32::MAX as f32 * 2.0 - 1.0) * 0.9;
        }
        let o = run(&mut delay(30.0, 0.95, 20000.0, 1.0), SR, &[Some(&x), None], n, 2);
        for out in &o {
            assert!(out.iter().all(|v| v.is_finite()));
            let peak = out.iter().fold(0.0f32, |m, v| m.max(v.abs()));
            assert!(peak <= 4.0, "peak {peak}");
        }
    }

    #[test]
    fn delay_time_glide_no_click() {
        let x = sine(SR, 440.0, 0.5, 96000);
        let wet = |o: &Vec<Vec<f32>>| o[1].clone();
        let steady = max_step(
            &wet(&run(
                &mut delay(100.0, 0.0, 20000.0, 1.0),
                SR,
                &[Some(&x), None],
                x.len(),
                2,
            ))[9600..],
        );
        let mut d = delay(100.0, 0.0, 20000.0, 1.0);
        let o = run_with(&mut d, &ctx(SR), &[Some(&x), None], x.len(), 2, |b, d| {
            if b == 100 {
                d.set_param(0, 400.0);
            }
            if b == 500 {
                d.set_param(0, 120.0);
            }
        });
        let w = wet(&o);
        assert!(
            max_step(&w[9600..]) <= 1.3 * steady,
            "glide step {} vs steady {}",
            max_step(&w[9600..]),
            steady
        );
    }

    #[test]
    fn delay_time_mod() {
        // impulses every 3000 samples; Time 50 ms, Time mod = 1 Hz sine, depth 5 ms: echoes land 45..55 ms later
        let n = 2 * SR as usize + 4800;
        let mut x = vec![0.0f32; n];
        for k in 0..32 {
            x[1000 + 3000 * k] = 0.5;
        }
        let m = sine(SR, 1.0, 1.0, n);
        let mut d = delay(50.0, 0.0, 20000.0, 1.0);
        d.set_param(5, 5.0);
        let wet = &run(&mut d, SR, &[Some(&x), Some(&m)], n, 2)[1];
        let (mut lo, mut hi) = (f32::MAX, f32::MIN);
        for k in 0..32 {
            let t = 1000 + 3000 * k;
            let win = &wet[t + 2000..(t + 2900).min(n)];
            let ms = (argmax(win) + 2000) as f32 / SR * 1000.0;
            lo = lo.min(ms);
            hi = hi.max(ms);
        }
        assert!(
            lo >= 44.8 && lo <= 45.2 && hi >= 54.8 && hi <= 55.2,
            "echo times {lo:.2}..{hi:.2} ms"
        );
    }
}
