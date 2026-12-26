use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_CALL: usize = 0;
pub const P_SWEEP: usize = 1;
pub const P_LENGTH: usize = 2;
pub const P_WANDER: usize = 3;
pub const P_SIZE: usize = 4;
pub const P_THROAT: usize = 5;
pub const P_BUZZ: usize = 6;
pub const P_ROUGH: usize = 7;
pub const P_SECOND: usize = 8;
pub const P_BREATH: usize = 9;
pub const P_WARBLE: usize = 10;
pub const P_WARBLE_RATE: usize = 11;
pub const P_CTL_AMOUNT: usize = 12;
pub const P_ATTACK: usize = 13;
pub const P_RELEASE: usize = 14;
pub const P_LEVEL: usize = 15;

pub const CALLS: usize = 5;
/// A call: where its pitch is at a point of its length (octaves × Sweep beside the note), and how loud.
type Shape = [(f32, f32, f32); 7];
const SHAPES: [Shape; CALLS] = [
    // Moan: slides up to the note, rests there, sinks away
    [(0.0, -0.6, 0.5), (0.14, 0.0, 0.9), (0.4, 0.05, 1.0), (0.66, 0.0, 1.0), (0.86, -0.22, 0.8), (1.0, -0.7, 0.35), (1.0, -0.7, 0.35)],
    // Cry: leans on the note, then climbs and breaks off at the top
    [(0.0, -0.35, 0.4), (0.12, 0.0, 0.8), (0.45, 0.04, 0.9), (0.68, 0.45, 1.0), (0.84, 1.0, 1.0), (0.93, 0.95, 0.8), (1.0, 0.6, 0.2)],
    // Whoop: from far below up through the note
    [(0.0, -1.6, 0.5), (0.35, -1.2, 0.8), (0.62, -0.35, 1.0), (0.78, 0.0, 1.0), (0.9, 0.25, 0.9), (1.0, 0.7, 0.2), (1.0, 0.7, 0.2)],
    // Yodel: the voice flips up and back
    [(0.0, -0.1, 0.5), (0.1, 0.0, 1.0), (0.34, 0.0, 1.0), (0.37, 0.584_963, 0.85), (0.64, 0.6, 1.0), (0.68, 0.0, 0.9), (1.0, -0.12, 0.6)],
    // Creak: clicks that run together into a note and fall apart again, as a door does
    [(0.0, -3.2, 1.0), (0.2, -2.3, 1.0), (0.48, -0.5, 1.0), (0.6, 0.0, 1.0), (0.72, -0.3, 1.0), (0.9, -2.2, 1.0), (1.0, -3.4, 0.8)],
];

/// A resonance: a band-pass whose peak is 1.
#[derive(Default, Clone, Copy)]
struct Peak {
    s1: f32,
    s2: f32,
    g: f32,
    k: f32,
}

impl Peak {
    #[inline]
    fn next(&mut self, x: f32) -> f32 {
        let a = 1.0 / (1.0 + self.g * (self.g + self.k));
        let v1 = a * (self.s1 + self.g * (x - self.s2));
        let v2 = self.s2 + self.g * v1;
        self.s1 = flush(2.0 * v1 - self.s1);
        self.s2 = flush(2.0 * v2 - self.s2);
        self.k * v1
    }
}

/// One pair of vocal folds: a puff of air per cycle that closes faster than it opens.
#[derive(Default)]
struct Folds {
    phase: f32,
    odd: bool,
}

impl Folds {
    #[inline]
    fn next(&mut self, f: f32, buzz: f32, rough: f32) -> f32 {
        self.phase += f;
        if self.phase >= 1.0 {
            self.phase -= 1.0;
            self.odd = !self.odd;
        }
        // every other puff is weaker and later: the note an octave below shows through
        let (gain, late) = if self.odd { (1.0 - 0.75 * rough, 0.07 * rough) } else { (1.0, 0.0) };
        let p = self.phase - late;
        // open for at most 6 ms, so that slow puffs are clicks
        let open = (0.62f32).min(288.0 * f).max(12.0 * f).min(0.8);
        if p < 0.0 || p >= open {
            return 0.0;
        }
        let x = p / open;
        // rises as a half cosine, then falls the steeper the more buzz
        let top = 0.5 + 0.42 * buzz;
        let top = top.min(1.0 - 3.0 * f / open).max(0.3);
        let y = if x < top { 0.5 - 0.5 * (std::f32::consts::PI * x / top).cos() } else { 0.5 + 0.5 * (std::f32::consts::PI * (x - top) / (1.0 - top)).cos() };
        y * gain
    }
}

/// Whale: a big animal that calls under water. One note is one call, which glides through a Shape of its own around the
/// note and is never quite the same twice. Folds puff into a throat of three resonances that opens as the pitch rises; they can
/// go rough (every other puff is weaker, so a voice an octave lower shows) and a second pair can sing against the first,
/// in the opposite direction, as humpbacks do. Slow puffs are clicks, so a call may begin as a creaking door and end
/// as a song. Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value, raises the pitch).
pub struct Whale {
    sr: f32,
    call: usize,
    sweep: f32,
    length: f32,
    wander: f32,
    size: Smoothed,
    throat: Smoothed,
    buzz: Smoothed,
    rough: Smoothed,
    second: Smoothed,
    breath: Smoothed,
    warble: f32,
    warble_rate: f32,
    ctl_amount: f32,
    attack: f32,
    release: f32,
    level: Smoothed,
    gate: bool,
    vel: f32,
    env: f32,
    /// Place in the call (0..1), and this call's own length, sweep and lean.
    at: f32,
    own: [f32; 3],
    /// Octaves beside the note and loudness, smoothed: the corners of a Shape are not heard.
    bend: f32,
    loud: f32,
    folds: [Folds; 2],
    warble_phase: f32,
    sway: [f32; 2],
    peaks: [Peak; 3],
    count: usize,
    dc: [f32; 2],
    lp: f32,
    rng: u32,
}

impl Whale {
    pub fn new(sr: f32) -> Whale {
        let s = |v: f32| Smoothed::new(sr, 20.0).init(v);
        Whale {
            sr,
            call: 0,
            sweep: 1.0,
            length: 2.4,
            wander: 0.3,
            size: s(0.6),
            throat: s(0.6),
            buzz: s(0.35),
            rough: s(0.0),
            second: s(0.0),
            breath: s(0.06),
            warble: 12.0,
            warble_rate: 3.2,
            ctl_amount: 0.0,
            attack: 0.12,
            release: 0.5,
            level: s(0.6),
            gate: false,
            vel: 1.0,
            env: 0.0,
            at: 0.0,
            own: [1.0, 1.0, 0.0],
            bend: 0.0,
            loud: 0.0,
            folds: [Folds::default(), Folds { phase: 0.4, odd: false }],
            warble_phase: 0.0,
            sway: [0.0; 2],
            peaks: [Peak::default(); 3],
            count: 0,
            dc: [0.0; 2],
            lp: 0.0,
            rng: 0x1F3D_5B79,
        }
    }
    #[inline]
    fn noise(&mut self) -> f32 {
        self.rng ^= self.rng << 13;
        self.rng ^= self.rng >> 17;
        self.rng ^= self.rng << 5;
        self.rng as i32 as f32 / 2_147_483_648.0
    }
    fn shape(&self, at: f32) -> (f32, f32) {
        let s = &SHAPES[self.call];
        for k in 0..s.len() - 1 {
            if at < s[k + 1].0 {
                let x = (at - s[k].0) / (s[k + 1].0 - s[k].0);
                let x = x * x * (3.0 - 2.0 * x);
                return (s[k].1 + x * (s[k + 1].1 - s[k].1), s[k].2 + x * (s[k + 1].2 - s[k].2));
            }
        }
        (s[6].1, s[6].2)
    }
}

impl Dsp for Whale {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_CALL => self.call = v.round().clamp(0.0, (CALLS - 1) as f32) as usize,
            P_SWEEP => self.sweep = v.clamp(0.0, 3.0),
            P_LENGTH => self.length = v.clamp(0.05, 20.0),
            P_WANDER => self.wander = v.clamp(0.0, 1.0),
            P_SIZE => self.size.set_target(v.clamp(0.0, 1.0)),
            P_THROAT => self.throat.set_target(v.clamp(0.0, 1.0)),
            P_BUZZ => self.buzz.set_target(v.clamp(0.0, 1.0)),
            P_ROUGH => self.rough.set_target(v.clamp(0.0, 1.0)),
            P_SECOND => self.second.set_target(v.clamp(0.0, 1.0)),
            P_BREATH => self.breath.set_target(v.clamp(0.0, 1.0)),
            P_WARBLE => self.warble = v.clamp(0.0, 400.0),
            P_WARBLE_RATE => self.warble_rate = v.clamp(0.05, 30.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(-3.0, 3.0),
            P_ATTACK => self.attack = v.clamp(0.002, 10.0),
            P_RELEASE => self.release = v.clamp(0.005, 10.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let dt = 1.0 / self.sr;
        let toward = |s: f32| 1.0 - (-dt / s).exp();
        let (rise, sink, glide, slow) = (toward(self.attack * 0.45), toward(self.release * 0.3), toward((0.02 * self.length).clamp(0.003, 0.05)), toward(0.35));
        for i in 0..frames {
            let (size, throat, buzz, rough) = (self.size.next(), self.throat.next(), self.buzz.next(), self.rough.next());
            let (second, breath, level) = (self.second.next(), self.breath.next(), self.level.next());
            let on = inputs[0][i] >= 0.5;
            if on && !self.gate {
                self.vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.at = 0.0;
                let (a, b, c) = (self.noise(), self.noise(), self.noise());
                self.own = [(0.5 * self.wander * a).exp2(), 1.0 + 0.5 * self.wander * b, 0.06 * self.wander * c];
                if self.env < 1e-3 {
                    let (bend, loud) = self.shape(0.0);
                    self.bend = bend * self.sweep * self.own[1];
                    self.loud = loud;
                }
            }
            self.gate = on;
            self.env += if on { rise * (1.0 - self.env) } else { sink * (0.0 - self.env) };
            if !on && self.env < 1e-4 {
                self.env = 0.0;
                outputs[0][i] = 0.0;
                continue;
            }
            self.at = (self.at + dt / (self.length * self.own[0])).min(1.0);
            let (bend, loud) = self.shape(self.at);
            self.bend += glide * (bend * self.sweep * self.own[1] + self.own[2] - self.bend);
            self.loud += glide * (loud - self.loud);
            let (n, n2) = (self.noise(), self.noise());
            self.sway[0] = flush(self.sway[0] + slow * (n - self.sway[0]));
            self.sway[1] = flush(self.sway[1] + slow * (n2 - self.sway[1]));
            self.warble_phase = (self.warble_phase + self.warble_rate * (1.0 + 40.0 * self.sway[1]) * dt).fract();
            let wob = self.warble / 1200.0 * ((self.warble_phase * std::f32::consts::TAU).sin() + 40.0 * self.sway[0]);
            let hz = if connected[2] { inputs[2][i] } else { 130.812_79 }.clamp(5.0, 5000.0);
            let lift = self.bend + self.ctl_amount * inputs[3][i];
            let f = (hz * (lift + wob).exp2() * dt).clamp(1e-5, 0.1);

            let mut x = self.folds[0].next(f, buzz, rough);
            if second > 0.0 {
                let g = (hz * 1.498 * (wob - 0.6 * self.bend).exp2() * dt).clamp(1e-5, 0.1);
                x += 0.8 * second * self.folds[1].next(g, buzz, 0.3 * rough);
            }
            // air beside the folds
            x += breath * n * (0.3 + 0.7 * x);
            if self.count == 0 {
                // the throat: large animals sound lower; it opens as the pitch climbs, and slowly moves by itself
                let open = (0.55 * lift).clamp(-1.0, 1.6);
                let base = 1150.0 * (-2.6 * size).exp2();
                let vowel = 18.0 * self.sway[1];
                for (k, (ratio, follow)) in [(1.0, 1.0), (2.7 + vowel, 0.8), (5.9, 0.5)].iter().enumerate() {
                    let fc = base * ratio * (open * follow).exp2();
                    self.peaks[k].g = (std::f32::consts::PI * (fc * dt).clamp(0.0005, 0.4)).tan();
                    self.peaks[k].k = 1.0 / (1.2 + 9.0 * throat * throat);
                }
            }
            self.count = (self.count + 1) % 16;
            let lost = 1.0 - 0.75 * throat;
            let y = lost * 0.8 * x + (1.0 + 1.6 * throat) * (self.peaks[0].next(x) + 0.75 * self.peaks[1].next(x) + 0.45 * self.peaks[2].next(x));
            self.lp += 0.55 * (y - self.lp);
            let d = self.lp - self.dc[0] + 0.997 * self.dc[1];
            self.dc = [self.lp, flush(d)];
            outputs[0][i] = d * self.env * self.loud * (0.35 + 0.65 * self.vel) * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{max_step, rms, run, spectrum};

    const SR: f32 = 48000.0;

    fn call(set: &[(usize, f32)], hz: f32, secs: f32) -> Vec<f32> {
        let mut d = Whale::new(SR);
        for &(i, v) in [(P_WANDER, 0.0), (P_WARBLE, 0.0), (P_BREATH, 0.0)].iter().chain(set) {
            d.set_param(i, v);
        }
        let n = (secs * SR) as usize;
        run(&mut d, SR, &[Some(&vec![1.0; n]), None, Some(&vec![hz; n]), None], n, 1).remove(0)
    }
    /// The pitch near `t`, from the closest repeat within the octaves around `hz`.
    fn pitch(y: &[f32], t: f32, hz: f32) -> f32 {
        let (at, n) = ((t * SR) as usize, 3000);
        let (lo, hi) = ((SR / hz / 2.4) as usize, (SR / hz * 2.4) as usize);
        let score = |l: usize| {
            let (mut a, mut b, mut c) = (0.0, 0.0, 0.0);
            for i in at..at + n {
                a += y[i] * y[i + l];
                b += y[i] * y[i];
                c += y[i + l] * y[i + l];
            }
            a / (b * c).sqrt().max(1e-9)
        };
        let s: Vec<f32> = (lo..hi).map(score).collect();
        let best = s.iter().cloned().fold(-1.0, f32::max);
        let k = (1..s.len() - 1).find(|&k| s[k] > 0.97 * best && s[k] >= s[k - 1] && s[k] >= s[k + 1]).unwrap_or(0);
        SR / (lo + k) as f32
    }

    #[test]
    fn moan_rests_on_the_note_and_sinks() {
        let y = call(&[(P_CALL, 0.0), (P_LENGTH, 2.0)], 200.0, 2.2);
        let (rest, end) = (pitch(&y, 1.2, 200.0), pitch(&y, 1.85, 150.0));
        assert!((rest / 200.0 - 1.0).abs() < 0.03, "rests at {rest}");
        assert!(end < 150.0, "sinks to {end}");
    }

    #[test]
    fn cry_climbs_by_the_sweep() {
        let y = call(&[(P_CALL, 1.0), (P_LENGTH, 2.0), (P_SWEEP, 1.0)], 200.0, 2.2);
        let top = pitch(&y, 1.72, 390.0);
        assert!((top / 395.0 - 1.0).abs() < 0.05, "top {top}");
        let flat = call(&[(P_CALL, 1.0), (P_LENGTH, 2.0), (P_SWEEP, 0.0)], 200.0, 2.2);
        let top = pitch(&flat, 1.72, 200.0);
        assert!((top / 200.0 - 1.0).abs() < 0.02, "no sweep, no climb: {top}");
    }

    #[test]
    fn rough_shows_the_octave_below() {
        let low = |r: f32| {
            let (bin, s) = spectrum(&call(&[(P_SWEEP, 0.0), (P_LENGTH, 4.0), (P_ROUGH, r)], 220.0, 2.5)[48000..], SR);
            let at = |f: f32| (-4..=4).map(|k| s[((f / bin) as i32 + k) as usize]).fold(0.0, f32::max);
            at(110.0) / at(220.0)
        };
        assert!(low(0.0) < 0.02, "{}", low(0.0));
        assert!(low(0.8) > 0.15, "{}", low(0.8));
    }

    #[test]
    fn creak_begins_as_clicks() {
        let y = call(&[(P_CALL, 4.0), (P_LENGTH, 4.0), (P_ATTACK, 0.002)], 150.0, 1.0);
        // 150 Hz three octaves down is under 20 clicks a second: long gaps between them
        let part = &y[4000..40000];
        let peak = part.iter().fold(0.0f32, |a, v| a.max(v.abs()));
        let quiet = part.chunks(240).filter(|c| rms(c) < 0.05 * peak).count();
        assert!(quiet > 40, "{quiet} of 150 pieces are quiet");
    }

    #[test]
    fn every_setting_stays_bounded_and_smooth() {
        for call_ in 0..CALLS {
            for hz in [30.0, 110.0, 440.0, 1760.0] {
                for (a, b) in [(0.0, 1.0), (1.0, 0.0), (1.0, 1.0)] {
                    let y = call(&[(P_CALL, call_ as f32), (P_THROAT, a), (P_BUZZ, b), (P_ROUGH, 1.0), (P_SECOND, 1.0), (P_SWEEP, 2.0), (P_LEVEL, 1.0), (P_WARBLE, 300.0), (P_BREATH, 1.0)], hz, 3.0);
                    let peak = y.iter().fold(0.0f32, |m, v| m.max(v.abs()));
                    assert!(peak > 0.05 && peak < 4.0, "call {call_} at {hz}: peak {peak}");
                    assert!(max_step(&y[..50]) < 0.1, "starts with a click");
                }
            }
        }
    }
}
