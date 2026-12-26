use super::space::pan_gains;
use crate::node::{flush, lfo, Beats, Ctx, Dsp, RATES};
use crate::smooth::Smoothed;

/// 2^x and log2 x with polynomials (a fifth of a cent, where pitch is concerned): these run for every sample of every note.
#[inline(always)]
fn quick_exp2(x: f32) -> f32 {
    let x = x.clamp(-120.0, 120.0);
    let n = x.floor();
    let f = x - n;
    f32::from_bits((((n as i32) + 127) as u32) << 23) * (1.0 + f * (0.693_147_2 + f * (0.240_153_6 + f * (0.055_826_3 + f * 0.010_872_9))))
}

#[inline(always)]
fn quick_log2(x: f32) -> f32 {
    let b = x.to_bits();
    let m = f32::from_bits((b & 0x7f_ffff) | 0x3f80_0000);
    let t = (m - 1.0) / (m + 1.0);
    let q = t * t;
    ((b >> 23) as i32 - 127) as f32 + t * (2.885_390_1 + q * (0.961_796_7 + q * (0.577_078 + q * (0.412_198_6 + q * 0.320_598_9))))
}

/// The first oscillator: 0 wave, 1 level, 2 semitones, 3 fall; the second: 4 wave, 5 level, 6 semitones, 7 fine, 8 fall.
pub const P_WAVE1: usize = 0;
pub const P_LEVEL1: usize = 1;
pub const P_SEMI1: usize = 2;
pub const P_FALL1: usize = 3;
pub const P_WAVE2: usize = 4;
pub const P_LEVEL2: usize = 5;
pub const P_SEMI2: usize = 6;
pub const P_FINE2: usize = 7;
pub const P_FALL2: usize = 8;
pub const P_NOISE: usize = 9;
pub const P_ATTACK: usize = 10;
pub const P_HOLD: usize = 11;
pub const P_RELEASE: usize = 12;
pub const P_CURVE: usize = 13;
pub const P_ARP1: usize = 14;
pub const P_ARP2: usize = 15;
pub const P_ARP_RATE: usize = 16;
pub const P_FILTER: usize = 17;
pub const P_CUTOFF: usize = 18;
pub const P_RESONANCE: usize = 19;
pub const P_LFO_WAVE: usize = 20;
pub const P_LFO_DEPTH: usize = 21;
pub const P_LFO_RATE: usize = 22;
pub const P_DRIVE: usize = 23;
pub const P_PAN: usize = 24;
pub const P_PAN_RATE: usize = 25;
pub const P_ECHO: usize = 26;
pub const P_ECHO_TIME: usize = 27;
pub const P_FEEDBACK: usize = 28;
pub const P_TEMPO: usize = 29;
pub const P_CTL_AMOUNT: usize = 30;
pub const P_CUT: usize = 31;
pub const P_LEVEL: usize = 32;

/// Notes that can ring at once; one more takes the place of the oldest.
const NOTES: usize = 10;
const MAX_ECHO_S: f32 = 3.0;
const LOG2_3: f32 = 1.584_962_5;
/// The filter and the place in the stereo picture are worked out this often.
const SLOW: usize = 8;
const SLIP_S: f32 = 0.002;

#[derive(Clone, Copy, Default)]
struct Note {
    on: bool,
    /// Seconds since it began, the pitch, how hard, and the phases.
    age: f32,
    hz: f32,
    vel: f32,
    ph: [f32; 2],
    /// Let go at this age and level ("Stops with the note").
    off: Option<(f32, f32)>,
    arp: f64,
}

/// Sound Box: one instrument after the small soft synths that fit into the 4 KB intros of the demoscene (4klang, Sonant,
/// SoundBox). Two oscillators whose pitch can fall with their own envelope, noise, an arpeggio out of one note, a filter
/// swept by an LFO in time with the song, a sine shaper, a pan that wanders, and an echo that bounces. Every note rings on
/// by itself while the next ones start, so one track makes a chord out of a tune. Slots: 0 Gate, 1 Velocity, 2 Pitch,
/// 3 Control (opens the filter). Outputs 0 Left, 1 Right, 2 Mono.
pub struct SoundBox {
    sr: f32,
    wave: [u32; 2],
    osc: [Smoothed; 2],
    semi: [f32; 2],
    fine: f32,
    fall: [f32; 2],
    noise: Smoothed,
    attack: f32,
    hold: f32,
    release: f32,
    curve: f32,
    arp: [f32; 2],
    arp_rate: usize,
    filter: u32,
    cutoff: Smoothed,
    res: Smoothed,
    lfo_wave: u32,
    lfo_depth: Smoothed,
    lfo_rate: usize,
    drive: Smoothed,
    pan: Smoothed,
    pan_rate: usize,
    echo: Smoothed,
    time: Smoothed,
    echo_beats: f32,
    feedback: Smoothed,
    tempo: f32,
    ctl_amount: f32,
    cut: bool,
    level: Smoothed,
    beats: Beats,
    notes: [Note; NOTES],
    gate: bool,
    ic: [f32; 2],
    /// the filter's coefficient and the two sides' gains, and how they change a sample
    slow: [f32; 3],
    slope: [f32; 3],
    buf: [Vec<f32>; 2],
    w: usize,
    lp: [f32; 2],
    hp: [f32; 2],
    rng: u32,
    last: f32,
    slip: f32,
}

impl SoundBox {
    pub fn new(sr: f32) -> SoundBox {
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        let n = ((MAX_ECHO_S * sr) as usize + 8).next_power_of_two();
        SoundBox {
            sr,
            wave: [2, 2],
            osc: [s(0.7), s(0.7)],
            semi: [0.0, 0.0],
            fine: 8.0,
            fall: [0.0; 2],
            noise: s(0.0),
            attack: 0.004,
            hold: 0.1,
            release: 0.6,
            curve: 2.0,
            arp: [0.0; 2],
            arp_rate: 10,
            filter: 0,
            cutoff: s(3000.0),
            res: s(0.2),
            lfo_wave: 0,
            lfo_depth: s(0.0),
            lfo_rate: 3,
            drive: s(1.0),
            pan: s(0.0),
            pan_rate: 3,
            echo: s(0.25),
            time: Smoothed::new(sr, 60.0).init(0.375 * sr),
            echo_beats: 0.75,
            feedback: s(0.4),
            tempo: 120.0,
            ctl_amount: 0.0,
            cut: false,
            level: s(0.5),
            beats: Beats::default(),
            notes: [Note::default(); NOTES],
            gate: false,
            ic: [0.0; 2],
            slow: [0.0; 3],
            slope: [0.0; 3],
            buf: [vec![0.0; n], vec![0.0; n]],
            w: 0,
            lp: [0.0; 2],
            hp: [0.0; 2],
            rng: 0x1D87_2B41,
            last: 0.0,
            slip: 0.0,
        }
    }
}

/// The step of a saw or square at phase 0, rounded over one sample on either side.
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

#[inline]
fn wave(w: u32, t: f32, dt: f32) -> f32 {
    match w {
        0 => (std::f32::consts::TAU * t).sin(),
        1 => {
            let half = if t < 0.5 { t + 0.5 } else { t - 0.5 };
            (if t < 0.5 { 1.0 } else { -1.0 }) + blep(t, dt) - blep(half, dt)
        }
        2 => 2.0 * t - 1.0 - blep(t, dt),
        _ => 1.0 - 4.0 * ((t + 0.25).fract() - 0.5).abs(),
    }
}

impl Dsp for SoundBox {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        let rate = || v.round().clamp(0.0, (RATES.len() - 1) as f32) as usize;
        match index {
            P_WAVE1 => self.wave[0] = v.round().clamp(0.0, 3.0) as u32,
            P_WAVE2 => self.wave[1] = v.round().clamp(0.0, 3.0) as u32,
            P_LEVEL1 => self.osc[0].set_target(v.clamp(0.0, 1.0)),
            P_LEVEL2 => self.osc[1].set_target(v.clamp(0.0, 1.0)),
            P_SEMI1 => self.semi[0] = v.round().clamp(-48.0, 48.0),
            P_SEMI2 => self.semi[1] = v.round().clamp(-48.0, 48.0),
            P_FINE2 => self.fine = v.clamp(-100.0, 100.0),
            P_FALL1 => self.fall[0] = v.clamp(0.0, 8.0),
            P_FALL2 => self.fall[1] = v.clamp(0.0, 8.0),
            P_NOISE => self.noise.set_target(v.clamp(0.0, 1.0)),
            P_ATTACK => self.attack = v.clamp(0.001, 10.0),
            P_HOLD => self.hold = v.clamp(0.0, 10.0),
            P_RELEASE => self.release = v.clamp(0.005, 20.0),
            P_CURVE => self.curve = v.clamp(0.0, 8.0),
            P_ARP1 => self.arp[0] = v.round().clamp(-24.0, 24.0),
            P_ARP2 => self.arp[1] = v.round().clamp(-24.0, 24.0),
            P_ARP_RATE => self.arp_rate = rate(),
            P_FILTER => self.filter = v.round().clamp(0.0, 3.0) as u32,
            P_CUTOFF => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            P_RESONANCE => self.res.set_target(v.clamp(0.0, 1.0)),
            P_LFO_WAVE => self.lfo_wave = v.round().clamp(0.0, 3.0) as u32,
            P_LFO_DEPTH => self.lfo_depth.set_target(v.clamp(0.0, 6.0)),
            P_LFO_RATE => self.lfo_rate = rate(),
            P_DRIVE => self.drive.set_target(10f32.powf(v.clamp(0.0, 36.0) / 20.0)),
            P_PAN => self.pan.set_target(v.clamp(0.0, 1.0)),
            P_PAN_RATE => self.pan_rate = rate(),
            P_ECHO => self.echo.set_target(v.clamp(0.0, 1.0)),
            P_ECHO_TIME => self.echo_beats = RATES[rate()] as f32,
            P_FEEDBACK => self.feedback.set_target(v.clamp(0.0, 0.95)),
            P_TEMPO => self.tempo = v.clamp(40.0, 300.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 8.0),
            P_CUT => self.cut = v >= 0.5,
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let (at, step) = self.beats.block(ctx, self.tempo, frames);
        let tune = [(self.semi[0] / 12.0).exp2(), ((self.semi[1] + self.fine / 100.0) / 12.0).exp2()];
        let arp = [1.0, (self.arp[0] / 12.0).exp2(), (self.arp[1] / 12.0).exp2()];
        // an arpeggio of two notes when only one is set
        let arp_len = if self.arp[1] != 0.0 { 3 } else if self.arp[0] != 0.0 { 2 } else { 1 };
        let arp_step = step / RATES[self.arp_rate];
        self.time.set_target((self.echo_beats / step as f32).clamp(64.0, MAX_ECHO_S * self.sr));
        let (lp, hp) = (1.0 - (-std::f32::consts::TAU * 5200.0 * dt).exp(), 1.0 - (-std::f32::consts::TAU * 180.0 * dt).exp());
        let slip_keep = (-dt / SLIP_S).exp();
        let (end, mask) = (self.attack + self.hold, self.buf[0].len() - 1);
        for i in 0..frames {
            let g = inputs[0][i] >= 0.5;
            let hz = if connected[2] { inputs[2][i].clamp(1.0, 0.45 * self.sr) } else { 261.625_58 };
            let vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
            if g && !self.gate {
                // a free place, or the note that has rung the longest
                let k = (0..NOTES).find(|&k| !self.notes[k].on).unwrap_or_else(|| {
                    (0..NOTES).fold(0, |a, b| if self.notes[b].age > self.notes[a].age { b } else { a })
                });
                if self.notes[k].on {
                    self.slip += self.last * 0.5;
                }
                self.notes[k] = Note { on: true, hz, vel, ..Note::default() };
            }
            let ending = self.cut && self.gate && !g;
            self.gate = g;
            let (o1, o2, noise) = (self.osc[0].next(), self.osc[1].next(), self.noise.next());
            let mut x = 0.0;
            // slides and vibrato move the note that is held
            let newest = (0..NOTES).filter(|&k| self.notes[k].on).fold(None, |a: Option<usize>, b| if a.map_or(true, |a| self.notes[b].age < self.notes[a].age) { Some(b) } else { a });
            for (k, n) in self.notes.iter_mut().enumerate() {
                if !n.on {
                    continue;
                }
                if g && newest == Some(k) {
                    n.hz = hz;
                    n.vel += (vel - n.vel) * 0.01;
                }
                // rises, holds, then falls along a curve that bends as 3^(−curve·x) does in SoundBox
                let body = |age: f32| {
                    if age < self.attack {
                        age / self.attack
                    } else if age < end {
                        1.0
                    } else {
                        let x = ((age - end) / self.release).min(1.0);
                        (1.0 - x) * quick_exp2(-LOG2_3 * self.curve * x)
                    }
                };
                let mut e = body(n.age);
                if let Some((t, was)) = n.off {
                    let x = ((n.age - t) / self.release.min(0.4)).min(1.0);
                    e = e.min(was) * (1.0 - x) * (1.0 - x);
                } else if ending && newest == Some(k) {
                    n.off = Some((n.age, e));
                }
                if (n.age > end && e <= 1e-5) || n.age > end + self.release {
                    n.on = false;
                    continue;
                }
                let note = n.hz * arp[(n.arp as usize) % arp_len];
                n.arp += arp_step;
                n.age += dt;
                let mut y = 0.0;
                for (c, (amp, fall)) in [(o1, self.fall[0]), (o2, self.fall[1])].into_iter().enumerate() {
                    if amp > 0.0 {
                        let f = note * tune[c] * if fall > 0.0 { quick_exp2(fall * quick_log2(e.max(1e-4))) } else { 1.0 };
                        let d = (f * dt).clamp(1e-7, 0.45);
                        n.ph[c] += d;
                        if n.ph[c] >= 1.0 {
                            n.ph[c] -= 1.0;
                        }
                        y += amp * wave(self.wave[c], n.ph[c], d);
                    }
                }
                if noise > 0.0 {
                    self.rng ^= self.rng << 13;
                    self.rng ^= self.rng >> 17;
                    self.rng ^= self.rng << 5;
                    y += noise * (self.rng as i32 as f32 / 2_147_483_648.0);
                }
                x += y * e * n.vel;
            }
            x *= 0.55;
            self.last = x;
            self.slip *= slip_keep;
            x += self.slip;
            // the filter breathes with the song
            let beat = at + step * i as f64;
            let turn = |rate: usize| (beat / RATES[rate]).rem_euclid(1.0) as f32;
            let (depth, cutoff, pan) = (self.lfo_depth.next(), self.cutoff.next(), self.pan.next());
            // worked out every eighth sample, and gone over to in a line
            if i % SLOW == 0 {
                let mut open = self.ctl_amount * if connected[3] { inputs[3][i].clamp(0.0, 1.0) } else { 0.0 };
                if depth > 0.0 {
                    open += depth * lfo(self.lfo_wave, turn(self.lfo_rate));
                }
                let fc = (cutoff * open.exp2()).clamp(20.0, 0.42 * self.sr);
                let (gl, gr) = if pan > 0.0 { pan_gains(pan * (std::f32::consts::TAU * turn(self.pan_rate)).sin()) } else { (1.0, 1.0) };
                let to = [(std::f32::consts::PI * fc * dt).tan(), gl, gr];
                if self.slow[0] == 0.0 {
                    self.slow = to;
                }
                self.slope = std::array::from_fn(|k| (to[k] - self.slow[k]) / SLOW as f32);
            }
            for (v, d) in self.slow.iter_mut().zip(self.slope) {
                *v += d;
            }
            let [gg, gl, gr] = self.slow;
            let k = 1.8 * (1.0 - 0.95 * self.res.next());
            let a = 1.0 / (1.0 + gg * (gg + k));
            let v3 = x - self.ic[1];
            let v1 = a * self.ic[0] + gg * a * v3;
            let v2 = self.ic[1] + gg * v1;
            self.ic[0] = flush((2.0 * v1 - self.ic[0]).clamp(-6.0, 6.0));
            self.ic[1] = flush((2.0 * v2 - self.ic[1]).clamp(-6.0, 6.0));
            let mut y = match self.filter {
                0 => v2,
                1 => x - k * v1 - v2,
                2 => k.max(0.35) * v1,
                _ => x - k * v1,
            };
            // the shaper of those synths: a sine that folds its peaks to a flat top
            let d = self.drive.next();
            if d > 1.0 {
                y = (1.3 * d * y).clamp(-std::f32::consts::FRAC_PI_2, std::f32::consts::FRAC_PI_2).sin() / d.powf(0.62);
            }
            let level = self.level.next();
            y *= level;
            // echo: left, right, left
            let late = self.time.next();
            let mut e = [super::ensemble::read(&self.buf[0], self.w.wrapping_sub(1), late.max(3.0)), super::ensemble::read(&self.buf[1], self.w.wrapping_sub(1), late.max(3.0))];
            for c in 0..2 {
                self.lp[c] = flush(self.lp[c] + lp * (e[c] - self.lp[c]));
                self.hp[c] = flush(self.hp[c] + hp * (self.lp[c] - self.hp[c]));
                e[c] = self.lp[c] - self.hp[c];
            }
            let fb = self.feedback.next();
            self.buf[0][self.w & mask] = y + fb * e[1];
            self.buf[1][self.w & mask] = e[0] * if fb > 0.0 { fb.sqrt() } else { 0.0 };
            self.w = self.w.wrapping_add(1);
            let echo = self.echo.next();
            outputs[0][i] = y * gl + echo * e[0];
            outputs[1][i] = y * gr + echo * e[1];
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quick_powers_are_close() {
        for k in 1..400 {
            let x = k as f32 * 0.05 - 10.0;
            assert!((quick_exp2(x) / x.exp2() - 1.0).abs() < 2e-4, "2^{x}");
            let y = k as f32 * 0.0025;
            assert!((quick_log2(y) - y.log2()).abs() < 2e-4, "log2 {y}");
        }
    }

    use crate::nodes::testkit::{mag, rms, run};

    const SR: f32 = 48000.0;

    fn gate(hits: &[usize], len: usize, n: usize) -> Vec<f32> {
        (0..n).map(|i| if hits.iter().any(|&h| i >= h && i < h + len) { 1.0 } else { 0.0 }).collect()
    }

    fn dry() -> SoundBox {
        let mut d = SoundBox::new(SR);
        for (p, v) in [(P_WAVE1, 0.0), (P_LEVEL2, 0.0), (P_ECHO, 0.0), (P_CUTOFF, 18000.0), (P_HOLD, 0.2), (P_RELEASE, 1.0), (P_LEVEL, 1.0)] {
            d.set_param(p, v);
        }
        d
    }

    #[test]
    fn a_note_rings_on_under_the_next_one() {
        let n = 48000;
        let g = gate(&[0, 12000], 6000, n);
        let hz: Vec<f32> = (0..n).map(|i| if i < 12000 { 440.0 } else { 660.0 }).collect();
        let late = |cut: f32| {
            let mut d = dry();
            d.set_param(P_CUT, cut);
            let o = run(&mut d, SR, &[Some(&g), None, Some(&hz), None], n, 3);
            assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 2.0));
            (mag(&o[2][14000..22000], SR, 440.0), mag(&o[2][14000..22000], SR, 660.0))
        };
        let (a, b) = late(0.0);
        assert!(a > 0.05 && b > 0.1, "both sound: {a} {b}");
        let (a, _) = late(1.0);
        assert!(a < 0.2 * b, "the first one stopped with its gate: {a}");
    }

    #[test]
    fn the_arpeggio_plays_three_notes_out_of_one() {
        let n = 48000;
        let g = gate(&[0], n, n);
        let hz = vec![440.0; n];
        let mut d = dry();
        for (p, v) in [(P_ARP1, 4.0), (P_ARP2, 7.0), (P_ARP_RATE, 5.0), (P_HOLD, 2.0)] {
            d.set_param(p, v);
        }
        let o = run(&mut d, SR, &[Some(&g), None, Some(&hz), None], n, 3).remove(2);
        // 120 BPM: a note lasts 24000 samples
        assert!(mag(&o[2000..22000], SR, 440.0) > 0.2 && mag(&o[2000..22000], SR, 554.37) < 0.02);
        assert!(mag(&o[26000..46000], SR, 554.37) > 0.2 && mag(&o[26000..46000], SR, 440.0) < 0.02);
    }

    #[test]
    fn the_echo_bounces_from_left_to_right() {
        let n = 72000;
        let g = gate(&[0], 2000, n);
        let mut d = dry();
        for (p, v) in [(P_HOLD, 0.02), (P_RELEASE, 0.05), (P_ECHO, 1.0), (P_FEEDBACK, 0.6), (P_ECHO_TIME, 5.0)] {
            d.set_param(p, v);
        }
        let o = run(&mut d, SR, &[Some(&g), None, None, None], n, 3);
        let at = |c: usize, t: usize| rms(&o[c][t..t + 3000]);
        assert!(at(0, 24000) > 5.0 * at(1, 24000), "first left");
        assert!(at(1, 48000) > 5.0 * at(0, 48000), "then right: {} {}", at(1, 48000), at(0, 48000));
    }

    #[test]
    fn bounded_with_everything_turned_up() {
        let n = 96000;
        let g = gate(&(0..40).map(|k| k * 2400).collect::<Vec<_>>(), 1200, n);
        let hz: Vec<f32> = (0..n).map(|i| [55.0, 220.0, 880.0, 3520.0][i / 2400 % 4]).collect();
        let mut d = SoundBox::new(SR);
        for (p, v) in [(P_LEVEL1, 1.0), (P_LEVEL2, 1.0), (P_NOISE, 1.0), (P_FALL1, 2.0), (P_RESONANCE, 1.0), (P_LFO_DEPTH, 6.0), (P_DRIVE, 36.0), (P_PAN, 1.0), (P_ECHO, 1.0), (P_FEEDBACK, 0.95), (P_RELEASE, 5.0), (P_LEVEL, 1.0)] {
            d.set_param(p, v);
        }
        let o = run(&mut d, SR, &[Some(&g), None, Some(&hz), None], n, 3);
        assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 16.0), "{}", o.iter().flatten().fold(0.0f32, |m, v| m.max(v.abs())));
    }
}
