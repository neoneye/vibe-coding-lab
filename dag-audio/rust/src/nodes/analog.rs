use super::adsr::Adsr;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_WAVE: usize = 0;
pub const P_WIDTH: usize = 1;
pub const P_PWM: usize = 2;
pub const P_PWM_RATE: usize = 3;
pub const P_SYNC: usize = 4;
pub const P_SYNC_ENV: usize = 5;
pub const P_INTERVAL: usize = 6;
pub const P_DETUNE: usize = 7;
pub const P_SECOND: usize = 8;
pub const P_SUB: usize = 9;
pub const P_NOISE: usize = 10;
pub const P_CUTOFF: usize = 11;
pub const P_RESONANCE: usize = 12;
pub const P_DRIVE: usize = 13;
pub const P_ENV_AMOUNT: usize = 14;
pub const P_ENV_DECAY: usize = 15;
pub const P_CTL_AMOUNT: usize = 16;
pub const P_VIBRATO: usize = 17;
pub const P_VIBRATO_RATE: usize = 18;
/// 19 attack, 20 decay, 21 sustain, 22 release.
pub const P_ATTACK: usize = 19;
pub const P_LEVEL: usize = 23;
pub const P_ENV_ATTACK: usize = 24;

const SAW: u32 = 0;
const PULSE: u32 = 1;
const TRIANGLE: u32 = 2;
const SYNC: u32 = 3;
/// The vibrato waits this long after a note starts, then takes as long again to reach its depth.
const VIBRATO_WAIT_S: f32 = 0.22;

/// One band-limited oscillator. Every jump of the wave is spread over the two samples around it
/// (PolyBLEP), wherever it falls between them, so it runs one sample late.
#[derive(Default)]
struct Osc {
    phase: f32,
    /// The oscillator that Sync resets, and the pulse's state.
    slave: f32,
    high: bool,
    prev: f32,
    fix: f32,
}

impl Osc {
    /// A jump of height `h` that happened `d` samples before this one (0 <= d < 1).
    #[inline]
    fn jump(&mut self, h: f32, d: f32, now: &mut f32) {
        self.fix += h * 0.5 * d * d;
        *now -= h * 0.5 * (1.0 - d) * (1.0 - d);
    }

    #[inline]
    fn next(&mut self, wave: u32, dt: f32, width: f32, ratio: f32) -> f32 {
        let mut now = 0.0;
        self.phase += dt;
        let wrapped = self.phase >= 1.0;
        let mut since = 0.0;
        if wrapped {
            self.phase -= 1.0;
            since = (self.phase / dt).min(0.999);
        }
        let y = match wave {
            SAW => {
                if wrapped {
                    self.jump(-2.0, since, &mut now);
                }
                2.0 * self.phase - 1.0
            }
            PULSE => {
                if wrapped && !self.high {
                    self.high = true;
                    self.jump(2.0, since, &mut now);
                }
                if self.high && self.phase >= width {
                    self.high = false;
                    self.jump(-2.0, ((self.phase - width) / dt).clamp(0.0, 0.999), &mut now);
                }
                (if self.high { 1.0 } else { -1.0 }) - (2.0 * width - 1.0)
            }
            TRIANGLE => 1.0 - 4.0 * (self.phase - 0.5).abs(),
            _ => {
                let sdt = (dt * ratio).min(0.45);
                if wrapped {
                    // up to the reset, the reset itself, then on from it
                    self.slave += sdt * (1.0 - since);
                    if self.slave >= 1.0 {
                        self.slave -= 1.0;
                        self.jump(-2.0, (since + self.slave / sdt).min(0.999), &mut now);
                    }
                    self.jump(-2.0 * self.slave, since, &mut now);
                    self.slave = sdt * since;
                } else {
                    self.slave += sdt;
                    if self.slave >= 1.0 {
                        self.slave -= 1.0;
                        self.jump(-2.0, (self.slave / sdt).min(0.999), &mut now);
                    }
                }
                2.0 * self.slave - 1.0
            }
        };
        let out = self.prev + self.fix;
        self.prev = y + now;
        self.fix = 0.0;
        out
    }
}

/// tanh close enough for a filter, and cheap.
#[inline]
fn soft(x: f32) -> f32 {
    let x = x.clamp(-3.0, 3.0);
    x * (27.0 + x * x) / (27.0 + 9.0 * x * x)
}

/// Analog Voice: two oscillators (saw, pulse with a moving width, triangle, or a saw that a hidden
/// oscillator at the note's pitch keeps resetting), a square an octave below and a blend towards noise, through a
/// four-stage ladder low-pass that saturates. The filter has an envelope of its own (a rise of Env attack, then a
/// fall of Env decay), and a vibrato comes in late, as a player's would. Slots: 0 Gate, 1 Velocity, 2 Pitch,
/// 3 Control (a track's 8xx value, opens the filter).
pub struct Analog {
    sr: f32,
    wave: u32,
    width: Smoothed,
    pwm: f32,
    pwm_rate: f32,
    sync: Smoothed,
    sync_env: f32,
    interval: f32,
    detune: f32,
    second: Smoothed,
    sub: Smoothed,
    noise: Smoothed,
    cutoff: Smoothed,
    k: Smoothed,
    drive: Smoothed,
    env_amount: f32,
    env_decay: f32,
    env_attack: f32,
    ctl_amount: f32,
    vibrato: f32,
    vibrato_rate: f32,
    env: Adsr,
    level: Smoothed,
    a: Osc,
    b: Osc,
    c: Osc,
    pwm_phase: f32,
    vib_phase: f32,
    /// Seconds since the note began, and the filter envelope (1 at the start).
    age: f32,
    fall: f32,
    /// The way up to it, 0..1.
    swell: f32,
    s: [f32; 4],
    rng: u32,
}

impl Analog {
    pub fn new(sr: f32) -> Analog {
        Analog {
            sr,
            wave: SAW,
            width: Smoothed::new(sr, 10.0).init(0.5),
            pwm: 0.0,
            pwm_rate: 0.6,
            sync: Smoothed::new(sr, 10.0).init(2.0),
            sync_env: 0.0,
            interval: 1.0,
            detune: 1.0,
            second: Smoothed::new(sr, 10.0).init(0.8),
            sub: Smoothed::new(sr, 10.0).init(0.0),
            noise: Smoothed::new(sr, 10.0).init(0.0),
            cutoff: Smoothed::new(sr, 10.0).init(2000.0),
            k: Smoothed::new(sr, 10.0).init(0.8),
            drive: Smoothed::new(sr, 10.0).init(1.0),
            env_amount: 2.0,
            env_decay: 0.3,
            env_attack: 0.0,
            ctl_amount: 0.0,
            vibrato: 0.0,
            vibrato_rate: 5.5,
            env: Adsr::new(sr, 0.004, 0.4, 0.7, 0.2),
            level: Smoothed::new(sr, 10.0).init(0.5),
            a: Osc { phase: 0.13, ..Osc::default() },
            b: Osc { phase: 0.59, ..Osc::default() },
            c: Osc { phase: 0.31, ..Osc::default() },
            pwm_phase: 0.0,
            vib_phase: 0.0,
            age: 0.0,
            fall: 0.0,
            swell: 1.0,
            s: [0.0; 4],
            rng: 0x1234_5677,
        }
    }
}

impl Dsp for Analog {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_WAVE => self.wave = v.round().clamp(0.0, 3.0) as u32,
            P_WIDTH => self.width.set_target(v.clamp(0.05, 0.95)),
            P_PWM => self.pwm = v.clamp(0.0, 0.45),
            P_PWM_RATE => self.pwm_rate = v.clamp(0.01, 20.0),
            P_SYNC => self.sync.set_target(v.clamp(1.0, 12.0)),
            P_SYNC_ENV => self.sync_env = v.clamp(0.0, 4.0),
            P_INTERVAL => self.interval = (v.round().clamp(-24.0, 24.0) / 12.0).exp2(),
            P_DETUNE => self.detune = (v.clamp(0.0, 100.0) / 1200.0).exp2(),
            P_SECOND => self.second.set_target(v.clamp(0.0, 1.0)),
            P_SUB => self.sub.set_target(v.clamp(0.0, 1.0)),
            P_NOISE => self.noise.set_target(v.clamp(0.0, 1.0)),
            P_CUTOFF => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            P_RESONANCE => self.k.set_target(4.1 * v.clamp(0.0, 1.0)),
            P_DRIVE => self.drive.set_target(10f32.powf(v.clamp(0.0, 36.0) / 20.0)),
            P_ENV_AMOUNT => self.env_amount = v.clamp(0.0, 8.0),
            P_ENV_DECAY => self.env_decay = v.clamp(0.001, 10.0),
            P_ENV_ATTACK => self.env_attack = v.clamp(0.0, 10.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 8.0),
            P_VIBRATO => self.vibrato = v.clamp(0.0, 200.0),
            P_VIBRATO_RATE => self.vibrato_rate = v.clamp(0.1, 20.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            i if (P_ATTACK..P_ATTACK + 4).contains(&i) => self.env.set(i - P_ATTACK, v),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt_s = 1.0 / self.sr;
        let falling = (0.01f32.ln() / (self.env_decay * self.sr)).exp();
        let max_fc = 0.42 * self.sr;
        // the two oscillators lie either side of the note
        let (down, up) = (1.0 / self.detune.sqrt(), self.detune.sqrt() * self.interval);
        for i in 0..frames {
            let (width, sync, second) = (self.width.next(), self.sync.next(), self.second.next());
            let (sub, noise, cutoff) = (self.sub.next(), self.noise.next(), self.cutoff.next());
            let (k, drive, level) = (self.k.next(), self.drive.next(), self.level.next());
            let vel = if connected[1] { inputs[1][i] } else { 1.0 };
            let hz = if connected[2] { inputs[2][i] } else { 261.625_58 };
            if self.env.trigger(inputs[0][i], vel) {
                // a new note over a ringing one starts from where the filter is
                self.swell = if self.env_attack > 0.0 { self.swell * self.fall } else { 1.0 };
                self.fall = 1.0;
                self.age = 0.0;
                self.vib_phase = 0.0;
            }
            if self.env.idle() {
                self.s = [0.0; 4];
                self.fall = 0.0;
                outputs[0][i] = 0.0;
                continue;
            }
            if self.swell < 1.0 {
                self.swell = (self.swell + dt_s / self.env_attack.max(1e-4)).min(1.0);
            } else {
                self.fall *= falling;
            }
            let turned = self.swell * self.fall;
            self.age += dt_s;
            self.pwm_phase = (self.pwm_phase + self.pwm_rate * dt_s).fract();
            let mut f = hz * dt_s;
            if self.vibrato > 0.0 {
                let depth = ((self.age - VIBRATO_WAIT_S) / VIBRATO_WAIT_S).clamp(0.0, 1.0);
                self.vib_phase = (self.vib_phase + self.vibrato_rate * dt_s).fract();
                f *= (self.vibrato / 1200.0 * depth * (self.vib_phase * std::f32::consts::TAU).sin()).exp2();
            }
            let f = f.clamp(1e-7, 0.4);
            let turn = (self.pwm_phase * std::f32::consts::TAU).sin_cos();
            let w = |x: f32| (width + self.pwm * x).clamp(0.04, 0.96);
            let (wa, wb) = (w(turn.0), w(turn.1));
            let ratio = if self.wave == SYNC { (sync * (self.sync_env * turned).exp2()).clamp(1.0, 24.0) } else { 1.0 };
            let mut x = self.a.next(self.wave, f * down, wa, ratio);
            if second > 0.0 {
                x += second * self.b.next(self.wave, (f * up).min(0.4), wb, ratio);
            }
            if sub > 0.0 {
                x += sub * self.c.next(PULSE, 0.5 * f, 0.5, 1.0);
            }
            if noise > 0.0 {
                self.rng ^= self.rng << 13;
                self.rng ^= self.rng >> 17;
                self.rng ^= self.rng << 5;
                x += noise * (1.7 * (self.rng as i32 as f32 / 2_147_483_648.0) - x);
            }
            // ladder: four one-pole stages in a loop, solved without a delay in it, the loop's input saturated
            let fc = (cutoff * (self.env_amount * turned + self.ctl_amount * inputs[3][i]).exp2()).clamp(20.0, max_fc);
            let g = (std::f32::consts::PI * fc * dt_s).tan();
            let g1 = 1.0 / (1.0 + g);
            let h = g * g1;
            let [s0, s1, s2, s3] = self.s;
            let state = g1 * (h * h * h * s0 + h * h * s1 + h * s2 + s3);
            // resonance takes the lows away in a ladder; half of that is given back
            let u = (0.42 * drive * x * (1.0 + 0.5 * k) - k * state) / (1.0 + k * h * h * h * h);
            let mut y = soft(u);
            for s in self.s.iter_mut() {
                let v = (y - *s) * h;
                let low = v + *s;
                *s = flush(low + v);
                y = low;
            }
            outputs[0][i] = y * self.env.gain() * level * 1.3;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn held(set: &[(usize, f32)], hz: f32, n: usize) -> Vec<f32> {
        let mut d = Analog::new(SR);
        for &(i, v) in [(P_SECOND, 0.0), (P_CUTOFF, 20000.0), (P_ENV_AMOUNT, 0.0), (P_RESONANCE, 0.0), (21, 1.0), (P_LEVEL, 1.0)].iter().chain(set) {
            d.set_param(i, v);
        }
        run(&mut d, SR, &[Some(&vec![1.0; n]), None, Some(&vec![hz; n]), None], n, 1).remove(0)
    }

    /// The loudest partial that is no multiple of `hz`, over the loudest of all.
    fn alias(y: &[f32], hz: f32) -> f32 {
        let (bin, s) = spectrum(y, SR);
        let peak = s.iter().cloned().fold(0.0, f32::max);
        let off = s.iter().enumerate().filter(|(i, _)| {
            let h = *i as f32 * bin / hz;
            (h - h.round()).abs() * hz > 30.0 && *i as f32 * bin > 40.0 && (*i as f32 * bin) < 15000.0
        });
        off.map(|(_, m)| *m).fold(0.0, f32::max) / peak
    }

    #[test]
    fn waves_are_in_tune_and_clean() {
        for wave in 0..4 {
            let set = [(P_WAVE, wave as f32), (P_SYNC, 2.63), (P_WIDTH, 0.3)];
            let y = held(&set, 1318.51, 40000);
            let a = alias(&y[4000..], 1318.51);
            assert!(a < 0.02, "wave {wave}: alias {a}");
            assert!(mag(&y[4000..], SR, 1318.51) > 0.02, "wave {wave}");
            assert!(y.iter().all(|v| v.is_finite() && v.abs() < 2.0));
        }
    }

    #[test]
    fn sync_moves_the_formant_not_the_note() {
        let top = |ratio: f32| {
            let y = held(&[(P_WAVE, 3.0), (P_SYNC, ratio)], 220.0, 48000);
            (1..24).max_by(|a, b| mag(&y[8000..], SR, 220.0 * *a as f32).total_cmp(&mag(&y[8000..], SR, 220.0 * *b as f32))).unwrap()
        };
        assert!((2..=4).contains(&top(3.0)), "{}", top(3.0));
        assert!((6..=8).contains(&top(7.0)), "{}", top(7.0));
    }

    #[test]
    fn ladder_falls_24_db_an_octave_and_sings() {
        let level = |hz: f32| mag(&held(&[(P_WAVE, 2.0), (P_CUTOFF, 500.0)], hz, 48000)[8000..], SR, hz);
        let drop = 20.0 * (level(2000.0) / level(4000.0)).log10();
        assert!((22.0..26.0).contains(&drop), "{drop} dB");
        // full resonance on a quiet, low note: the filter's own tone near the cutoff
        let y = held(&[(P_WAVE, 2.0), (P_CUTOFF, 1000.0), (P_RESONANCE, 1.0)], 30.0, 48000);
        let (bin, s) = spectrum(&y[8000..], SR);
        let hi = s.iter().enumerate().skip((500.0 / bin) as usize).max_by(|a, b| a.1.total_cmp(b.1)).unwrap();
        assert!((hi.0 as f32 * bin - 1000.0).abs() < 120.0 && *hi.1 > 0.03, "{} Hz {}", hi.0 as f32 * bin, hi.1);
        let hot = held(&[(P_RESONANCE, 1.0), (P_DRIVE, 36.0), (P_SUB, 1.0), (P_NOISE, 1.0), (P_SECOND, 1.0)], 55.0, 48000);
        assert!(hot.iter().all(|v| v.is_finite() && v.abs() < 4.0));
    }

    #[test]
    fn vibrato_comes_late_and_the_note_ends() {
        let mut d = Analog::new(SR);
        for (i, v) in [(P_WAVE, 2.0), (P_SECOND, 0.0), (P_VIBRATO, 50.0), (P_CUTOFF, 20000.0), (P_ENV_AMOUNT, 0.0)] {
            d.set_param(i, v);
        }
        let n = 96000;
        let gate: Vec<f32> = (0..n).map(|i| if i < 60000 { 1.0 } else { 0.0 }).collect();
        let y = run(&mut d, SR, &[Some(&gate), None, Some(&vec![440.0; n]), None], n, 1).remove(0);
        let side = |x: &[f32]| mag(x, SR, 445.5) + mag(x, SR, 434.5);
        assert!(side(&y[30000..58000]) > 8.0 * side(&y[500..9500]).min(0.01));
        assert!(rms(&y[85000..]) < 1e-4);
    }

    #[test]
    fn env_attack_opens_the_filter_slowly() {
        let y = held(&[(P_CUTOFF, 200.0), (P_ENV_AMOUNT, 5.0), (P_ENV_ATTACK, 1.0), (P_ENV_DECAY, 2.0)], 110.0, 144000);
        let high = |from: usize| mag(&y[from..from + 4800], SR, 1980.0);
        assert!(high(0) < 0.1 * high(44000), "{} {}", high(0), high(44000));
        assert!(high(130000) < 0.2 * high(44000), "{} {}", high(130000), high(44000));
    }
}
