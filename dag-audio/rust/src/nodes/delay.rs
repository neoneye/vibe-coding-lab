use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

/// Note lengths for Sync (param 1), in beats: Off, 1/1, 1/2, 1/4, 1/4 dotted, 1/8, 1/8 dotted,
/// 1/8 triplet, 1/16.
pub(crate) const SYNC_BEATS: [f32; 9] = [0.0, 4.0, 2.0, 1.0, 1.5, 0.5, 0.75, 1.0 / 3.0, 0.25];
/// The longest delay: a whole note at 40 BPM (6 s) plus the largest Time mod depth (50 ms).
const MAX_S: f32 = 6.05;
/// Time glide: a one-pole toward the new time, its speed capped so the pitch bends by at most
/// ±25 % (the read point moves 0.75..1.25 samples a sample), like a tape machine.
const GLIDE_S: f64 = 0.08;
const MAX_SLOPE: f64 = 0.25;
/// A change the glide would take more than ~0.3 s to cover (over 75 ms), and every Sync menu change, crossfades
/// instead: a second read head at the new time fades in over `XFADE_S` (linear, so two in-phase heads never
/// overshoot), as the spec's menu switches do.
const JUMP_S: f64 = 0.075;
const XFADE_S: f32 = 0.01;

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
/// A small time change glides (pitch bends, never clicks); a big one or a Sync change crossfades. The feedback path saturates gently (tanh),
/// so any setting stays bounded. The buffer holds `MAX_S`, allocated here.
pub struct Delay {
    sr: f32,
    buf: Vec<f32>,
    w: usize,
    time_ms: f32,
    sync: u32,
    tempo: f32,
    /// Current (gliding) base delay in samples, f64 so a long glide reaches its target; None until the first block.
    cur: Option<f64>,
    /// During a crossfade: the old head's base delay, and the new head's weight 0..1.
    old: Option<f64>,
    xf: f32,
    xf_inc: f32,
    /// A Sync menu change waits for the next sample to crossfade.
    sync_jump: bool,
    feedback: Smoothed,
    tone: Smoothed,
    depth: Smoothed,
    mix: Smoothed,
    lp: f32,
    tone_c: (f32, f32),
    glide_k: f64,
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
            old: None,
            xf: 1.0,
            xf_inc: 1.0 / (XFADE_S * sr),
            sync_jump: false,
            feedback: Smoothed::new(sr, 10.0).init(0.4),
            tone: Smoothed::new(sr, 10.0).init(6000.0),
            depth: Smoothed::new(sr, 10.0).init(0.0),
            mix: Smoothed::new(sr, 10.0).init(0.35),
            lp: 0.0,
            tone_c: (0.0, 0.0),
            glide_k: 1.0 - (-1.0 / (GLIDE_S * sr as f64)).exp(),
        }
    }

    /// The base delay the knobs ask for, in samples.
    fn target(&self) -> f64 {
        let s = sync_seconds(self.sync, self.tempo).unwrap_or(self.time_ms * 0.001) as f64;
        (s * self.sr as f64).clamp(2.0, (self.buf.len() - 4) as f64)
    }

    /// 4-point Hermite read `d` samples behind the write point.
    #[inline]
    fn read(&self, d: f64) -> f32 {
        let n = self.buf.len();
        let pos = self.w as f64 - d;
        let fl = pos.floor();
        let f = (pos - fl) as f32;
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
            1 => {
                let sync = value.round().clamp(0.0, (SYNC_BEATS.len() - 1) as f32) as u32;
                if sync != self.sync {
                    self.sync = sync;
                    self.sync_jump = true;
                }
            }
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
        if self.cur.is_none() {
            self.sync_jump = false;
        }
        let mut cur = self.cur.unwrap_or(target);
        let max_d = (self.buf.len() - 4) as f64;
        let jump = JUMP_S * self.sr as f64;
        let n = self.buf.len();
        for i in 0..frames {
            let xi = if x[i].is_finite() { x[i] } else { 0.0 };
            if self.old.is_none() {
                if self.sync_jump || (target - cur).abs() > jump {
                    // a new head at the target fades in; the old one stays where it was
                    self.sync_jump = false;
                    self.old = Some(cur);
                    self.xf = 0.0;
                    cur = target;
                } else {
                    let diff = target - cur;
                    cur += (diff * self.glide_k).clamp(-MAX_SLOPE, MAX_SLOPE);
                    if (target - cur).abs() < 1e-6 {
                        cur = target;
                    }
                }
            }
            let depth = self.depth.next();
            let mv = if connected[1] && m[i].is_finite() { m[i] } else { 0.0 };
            let md = (mv * depth * 0.001 * self.sr) as f64;
            let mut wet = self.read((cur + md).clamp(2.0, max_d));
            if let Some(old) = self.old {
                self.xf = (self.xf + self.xf_inc).min(1.0);
                let w0 = self.read((old + md).clamp(2.0, max_d));
                wet = w0 + (wet - w0) * self.xf;
                if self.xf >= 1.0 {
                    self.old = None;
                }
            }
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
        vec![self.lp, self.cur.unwrap_or(0.0) as f32]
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

    /// A 440 Hz sine through a fully wet Delay; `change(d)` runs at block 1000 (2.67 s, so even a 2 s head reads
    /// the sine). Returns the wet output and the 440 Hz / 330 Hz magnitudes over 100..300 ms after the change.
    fn settle_after(time: f32, sync: f32, change: impl Fn(&mut dyn Dsp)) -> (Vec<f32>, f32, f32) {
        let n = 4 * SR as usize;
        let x = sine(SR, 440.0, 0.5, n);
        let mut d = delay(time, 0.0, 20000.0, 1.0);
        d.set_param(1, sync);
        let o = run_with(&mut d, &ctx(SR), &[Some(&x), None], n, 2, |b, d| {
            if b == 1000 {
                change(d);
            }
        });
        let w = &o[1][128000 + 4800..128000 + 14400];
        (o[1].clone(), mag(w, SR, 440.0), mag(w, SR, 330.0))
    }

    #[test]
    fn delay_sync_switch_settles() {
        // Sync 1/16 -> 1/2 at 120 BPM (125 ms -> 1 s): a menu switch crossfades in ~10 ms instead of gliding
        // for seconds with every echo detuned
        let (w, a440, a330) = settle_after(375.0, 8.0, |d| d.set_param(1, 2.0));
        assert!(
            a440 > 0.45 && a330 < 0.02,
            "100..300 ms after the switch: 440 Hz {a440}, 330 Hz {a330}"
        );
        assert!(max_step(&w[9600..]) <= 1.3 * max_step(&w[9600..20000]), "click");
    }

    #[test]
    fn delay_big_time_change_settles() {
        // Time 375 -> 2000 ms: far beyond what the tape glide covers in ~300 ms, so it crossfades
        let (w, a440, a330) = settle_after(375.0, 0.0, |d| d.set_param(0, 2000.0));
        assert!(
            a440 > 0.45 && a330 < 0.02,
            "100..300 ms after the change: 440 Hz {a440}, 330 Hz {a330}"
        );
        assert!(max_step(&w[9600..]) <= 1.3 * max_step(&w[9600..20000]), "click");
    }

    #[test]
    fn delay_small_time_change_glides() {
        // Time 100 -> 140 ms: the read point glides (pitch bends like tape), it does not jump or crossfade
        let x = sine(SR, 440.0, 0.5, 96000);
        let mut d = delay(100.0, 0.0, 20000.0, 1.0);
        let mut mid = Vec::new();
        run_with(&mut d, &ctx(SR), &[Some(&x), None], 96000, 2, |b, d| {
            if b == 100 {
                d.set_param(0, 140.0);
            }
            if (101..=110).contains(&b) {
                mid.push(d.state()[1]);
            }
        });
        let end = d.state()[1];
        assert!(mid.windows(2).all(|w| w[1] > w[0]), "glides up steadily: {mid:?}");
        assert!(mid[0] > 4800.0 && mid[0] < 5000.0, "starts near 100 ms: {}", mid[0]);
        assert!((end - 6720.0).abs() < 0.01, "arrives at 140 ms: {end}");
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
