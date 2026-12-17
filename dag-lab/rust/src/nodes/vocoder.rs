use super::space::pan_gains;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_BANDS: usize = 0;
pub const P_LOW: usize = 1;
pub const P_HIGH: usize = 2;
pub const P_SHARP: usize = 3;
pub const P_ATTACK: usize = 4;
pub const P_RELEASE: usize = 5;
pub const P_SHIFT: usize = 6;
pub const P_CLARITY: usize = 7;
pub const P_SIBILANCE: usize = 8;
pub const P_WIDTH: usize = 9;
pub const P_HOLD: usize = 10;
pub const P_VOICE: usize = 11;
pub const P_LEVEL: usize = 12;
pub const P_BRIGHT: usize = 13;

const MAX_BANDS: usize = 32;
/// Consonants are taken from the voice above here.
const HISS_HZ: f32 = 4200.0;

/// One band-pass per band, all of them side by side, so that four can be computed at once.
#[derive(Clone)]
struct Bank {
    a: [f32; MAX_BANDS],
    b: [f32; MAX_BANDS],
}

impl Bank {
    const ZERO: Bank = Bank { a: [0.0; MAX_BANDS], b: [0.0; MAX_BANDS] };
    /// x through every band: y = band-pass with a peak gain of 1.
    #[inline]
    fn next(&mut self, x: &[f32; MAX_BANDS], g: &[f32; MAX_BANDS], k: &[f32; MAX_BANDS], a1: &[f32; MAX_BANDS], y: &mut [f32; MAX_BANDS]) {
        for n in 0..MAX_BANDS {
            let v3 = x[n] - self.b[n];
            let v1 = a1[n] * (self.a[n] + g[n] * v3);
            let v2 = self.b[n] + g[n] * v1;
            self.a[n] = 2.0 * v1 - self.a[n];
            self.b[n] = 2.0 * v2 - self.b[n];
            y[n] = k[n] * v1;
        }
    }
    fn flush(&mut self) {
        for v in self.a.iter_mut().chain(self.b.iter_mut()) {
            *v = flush(*v);
        }
    }
}

/// Vocoder: lets a synth speak. The Voice is split into up to 32 bands and the loudness of each opens the same band of
/// the Carrier. Clarity evens the carrier's bands out first, so that a dark chord has the overtones to pronounce a word;
/// hiss (s, t, f) has no pitch and goes past the carrier. Hold keeps the vowel that is being spoken. Slots: 0 Carrier,
/// 1 Voice. Outputs 0 Left, 1 Right, 2 Mono: every other band leans to the other side.
pub struct Vocoder {
    sr: f32,
    bands: usize,
    low: f32,
    high: f32,
    sharp: f32,
    attack: f32,
    release: f32,
    shift: f32,
    clarity: f32,
    sibilance: Smoothed,
    width: f32,
    hold: bool,
    bright: f32,
    voice: Smoothed,
    level: Smoothed,
    fresh: bool,
    /// Filter coefficients of the voice's bands and of the carrier's (moved by Shift).
    vg: [f32; MAX_BANDS],
    va: [f32; MAX_BANDS],
    cg: [f32; MAX_BANDS],
    ca: [f32; MAX_BANDS],
    k: [f32; MAX_BANDS],
    side: [[f32; MAX_BANDS]; 2],
    voice_bank: [Bank; 2],
    carrier_bank: [Bank; 2],
    env: [f32; MAX_BANDS],
    ring: [f32; MAX_BANDS],
    /// Two high-passes of the voice for hiss, and how much hiss and how much tone there is.
    hiss: [[f32; 2]; 2],
    noisy: f32,
    tonal: f32,
    carrier_env: f32,
    rng: u32,
}

impl Vocoder {
    pub fn new(sr: f32) -> Vocoder {
        let s = |v: f32| Smoothed::new(sr, 10.0).init(v);
        Vocoder {
            sr,
            bands: 24,
            low: 110.0,
            high: 7200.0,
            sharp: 0.5,
            attack: 1.5,
            release: 12.0,
            shift: 0.0,
            clarity: 0.6,
            sibilance: s(0.7),
            width: 0.6,
            hold: false,
            bright: 0.5,
            voice: s(0.0),
            level: s(1.0),
            fresh: true,
            vg: [0.0; MAX_BANDS],
            va: [0.0; MAX_BANDS],
            cg: [0.0; MAX_BANDS],
            ca: [0.0; MAX_BANDS],
            k: [0.0; MAX_BANDS],
            side: [[0.0; MAX_BANDS]; 2],
            voice_bank: [Bank::ZERO, Bank::ZERO],
            carrier_bank: [Bank::ZERO, Bank::ZERO],
            env: [0.0; MAX_BANDS],
            ring: [0.0; MAX_BANDS],
            hiss: [[0.0; 2]; 2],
            noisy: 0.0,
            tonal: 0.0,
            carrier_env: 0.0,
            rng: 0x3C6E_F372,
        }
    }

    fn tune(&mut self) {
        let (low, high) = (self.low, self.high.min(0.42 * self.sr));
        let each = (high / low).powf(1.0 / (self.bands - 1) as f32);
        // two filters in a row per band; a band is as wide as its step, or narrower
        let q = (each.sqrt() / (each - 1.0)) * (0.55 + 1.1 * self.sharp);
        let up = (self.shift / 12.0).exp2();
        for n in 0..MAX_BANDS {
            if n >= self.bands {
                (self.vg[n], self.va[n], self.cg[n], self.ca[n], self.k[n]) = (0.0, 0.0, 0.0, 0.0, 0.0);
                self.env[n] = 0.0;
                continue;
            }
            let hz = low * each.powi(n as i32);
            let k = 1.0 / q;
            let g = |hz: f32| (std::f32::consts::PI * (hz / self.sr).min(0.45)).tan();
            self.k[n] = k;
            self.vg[n] = g(hz);
            self.va[n] = 1.0 / (1.0 + self.vg[n] * (self.vg[n] + k));
            self.cg[n] = g((hz * up).min(0.42 * self.sr));
            self.ca[n] = 1.0 / (1.0 + self.cg[n] * (self.cg[n] + k));
            // the lowest bands stay in the middle
            let lean = if hz < 220.0 { 0.0 } else if n % 2 == 0 { -1.0 } else { 1.0 };
            let (l, r) = pan_gains(lean * self.width);
            // two neighbours are half a turn apart where they meet: turned over, they add up there instead of cancelling
            let sign = if n % 2 == 0 { 1.0 } else { -1.0 };
            // a voice and a saw both lose their top as they go up, and together they lose it twice: give some back
            let sign = sign * (hz / 600.0).powf(self.bright).clamp(0.5, 6.0);
            self.side[0][n] = sign * l;
            self.side[1][n] = sign * r;
        }
        self.fresh = false;
    }
}

impl Dsp for Vocoder {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_BANDS => self.bands = v.round().clamp(4.0, MAX_BANDS as f32) as usize,
            P_LOW => self.low = v.clamp(50.0, 800.0),
            P_HIGH => self.high = v.clamp(1500.0, 16000.0),
            P_SHARP => self.sharp = v.clamp(0.0, 1.0),
            P_ATTACK => self.attack = v.clamp(0.2, 500.0),
            P_RELEASE => self.release = v.clamp(2.0, 5000.0),
            P_SHIFT => self.shift = v.clamp(-24.0, 24.0),
            P_CLARITY => self.clarity = v.clamp(0.0, 1.0),
            P_SIBILANCE => self.sibilance.set_target(v.clamp(0.0, 2.0)),
            P_WIDTH => self.width = v.clamp(0.0, 1.0),
            P_HOLD => self.hold = v >= 0.5,
            P_VOICE => self.voice.set_target(v.clamp(0.0, 1.0)),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 4.0)),
            P_BRIGHT => self.bright = v.clamp(0.0, 1.0),
            _ => {}
        }
        if matches!(index, P_BANDS | P_LOW | P_HIGH | P_SHARP | P_SHIFT | P_WIDTH | P_BRIGHT) {
            self.fresh = true;
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], _connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        if self.fresh {
            self.tune();
        }
        let pole = |ms: f32| 1.0 - (-1000.0 / (ms * self.sr)).exp();
        let (up, down) = (pole(self.attack), pole(self.release));
        let (slow, quick, mid) = (pole(30.0), pole(1.5), pole(9.0));
        let g = (std::f32::consts::PI * HISS_HZ / self.sr).tan();
        let hp = (g, 1.0 / (1.0 + g * (g + 1.2)));
        let n = self.bands;
        // the more bands, the less of the sound is in each
        let scale = 21.0 * (n as f32 / 20.0).powf(0.35);
        let tilt = 1.0 - self.clarity;
        for i in 0..frames {
            let c = if inputs[0][i].is_finite() { inputs[0][i] } else { 0.0 };
            let v = if inputs[1][i].is_finite() { inputs[1][i] } else { 0.0 };
            // hiss: two high-passes of 12 dB per octave in a row
            let mut h = v;
            for s in self.hiss.iter_mut() {
                let v3 = h - s[1];
                let v1 = hp.1 * (s[0] + hp.0 * v3);
                let v2 = s[1] + hp.0 * v1;
                s[0] = flush(2.0 * v1 - s[0]);
                s[1] = flush(2.0 * v2 - s[1]);
                h -= 1.2 * v1 + v2;
            }
            self.noisy = flush(self.noisy + (h.abs() - self.noisy) * if h.abs() > self.noisy { quick } else { mid });
            self.tonal = flush(self.tonal + ((v - h).abs() - self.tonal) * mid);
            let hissing = (self.noisy / (self.noisy + 0.55 * self.tonal + 1e-4) * 1.9 - 0.7).clamp(0.0, 1.0);
            self.rng ^= self.rng << 13;
            self.rng ^= self.rng >> 17;
            self.rng ^= self.rng << 5;
            let white = self.rng as i32 as f32 / 2_147_483_648.0;
            self.carrier_env = flush(self.carrier_env + (c.abs() - self.carrier_env) * slow);
            // where the voice only hisses the carrier does too, so that the bands have something to let through
            let sib = self.sibilance.next();
            let cx = c + white * hissing * sib.min(1.0) * 1.6 * self.carrier_env;
            let (xv, xc) = ([v; MAX_BANDS], [cx; MAX_BANDS]);
            let (mut a, mut b) = ([0.0; MAX_BANDS], [0.0; MAX_BANDS]);
            self.voice_bank[0].next(&xv, &self.vg, &self.k, &self.va, &mut a);
            self.voice_bank[1].next(&a, &self.vg, &self.k, &self.va, &mut b);
            if !self.hold {
                for m in 0..MAX_BANDS {
                    let l = b[m].abs();
                    self.env[m] += (l - self.env[m]) * if l > self.env[m] { up } else { down };
                }
            }
            self.carrier_bank[0].next(&xc, &self.cg, &self.k, &self.ca, &mut a);
            self.carrier_bank[1].next(&a, &self.cg, &self.k, &self.ca, &mut b);
            for m in 0..MAX_BANDS {
                self.ring[m] += (b[m].abs() - self.ring[m]) * slow;
            }
            let (mut l, mut r) = (0.0, 0.0);
            // a band with little in it is turned up to what the carrier has on average; one without anything is not
            let even = 0.22 * self.carrier_env;
            for m in 0..n {
                let want = (even + 1e-5) / (self.ring[m] + 0.035 * even + 1e-5);
                let y = b[m] * self.env[m] * (tilt + self.clarity * want.min(24.0));
                l += y * self.side[0][m];
                r += y * self.side[1][m];
            }
            if i & 31 == 0 {
                self.voice_bank.iter_mut().chain(self.carrier_bank.iter_mut()).for_each(Bank::flush);
                for e in self.env.iter_mut().chain(self.ring.iter_mut()) {
                    *e = flush(*e);
                }
            }
            let (dry, level) = (self.voice.next(), self.level.next());
            // the hiss itself, only while there is a carrier to speak with
            let past = 1.0 * sib * hissing * h * (self.carrier_env * 30.0).min(1.0) + dry * v;
            outputs[0][i] = (scale * l + past) * level;
            outputs[1][i] = (scale * r + past) * level;
            outputs[2][i] = 0.5 * (outputs[0][i] + outputs[1][i]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run, sine};

    const SR: f32 = 48000.0;

    /// Sixteen overtones of 110 Hz, equally loud.
    fn buzz(n: usize) -> Vec<f32> {
        (1..=40).map(|h| sine(SR, 110.0 * h as f32, 0.04, n)).fold(vec![0.0; n], |a, b| a.iter().zip(&b).map(|(x, y)| x + y).collect())
    }

    #[test]
    fn the_voice_opens_the_carriers_bands() {
        let n = 48000;
        let c = buzz(n);
        for hz in [330.0, 1100.0, 2750.0] {
            let v = sine(SR, hz, 0.3, n);
            let o = run(&mut Vocoder::new(SR), SR, &[Some(&c), Some(&v)], n, 3).remove(2);
            let near = mag(&o[24000..], SR, hz);
            for far in [220.0, 660.0, 1870.0, 4180.0] {
                if (far / hz as f32).log2().abs() > 0.9 {
                    assert!(near > 8.0 * mag(&o[24000..], SR, far), "{hz}: {near}, {far}: {}", mag(&o[24000..], SR, far));
                }
            }
        }
        let silent = run(&mut Vocoder::new(SR), SR, &[Some(&c), None], n, 3);
        assert!(rms(&silent[0][4800..]) < 1e-4, "no voice, no sound");
        let alone = run(&mut Vocoder::new(SR), SR, &[None, Some(&sine(SR, 6000.0, 0.3, n))], n, 3);
        assert!(rms(&alone[0][4800..]) < 1e-3, "no carrier, no sound: {}", rms(&alone[0][4800..]));
    }

    #[test]
    fn hold_keeps_the_vowel_and_shift_moves_it() {
        let n = 96000;
        let c = buzz(n);
        let v: Vec<f32> = sine(SR, 1100.0, 0.3, n).into_iter().enumerate().map(|(i, x)| if i < 48000 { x } else { 0.0 }).collect();
        let mut d = Vocoder::new(SR);
        let o = crate::nodes::testkit::run_with(&mut d, &crate::nodes::testkit::ctx(SR), &[Some(&c), Some(&v)], n, 3, |b, d| if b == 370 { d.set_param(P_HOLD, 1.0) }).remove(2);
        let (held, before) = (mag(&o[72000..], SR, 1100.0), mag(&o[24000..47000], SR, 1100.0));
        assert!(held > 0.7 * before, "{held} {before}");
        let mut d = Vocoder::new(SR);
        d.set_param(P_SHIFT, 12.0);
        let o = run(&mut d, SR, &[Some(&c), Some(&v[..48000])], 48000, 3).remove(2);
        let all: Vec<f32> = (1..=40).map(|h| mag(&o[24000..], SR, 110.0 * h as f32)).collect();
        assert!(all[19] > 8.0 * all[9], "{all:?}");
    }

    #[test]
    fn bounded_with_every_setting_at_its_end() {
        let n = 24000;
        let (c, v) = (buzz(n), buzz(n));
        for bands in [4.0, 13.0, 32.0] {
            for x in [0.0, 1.0] {
                let mut d = Vocoder::new(SR);
                for (p, v) in [(P_BANDS, bands), (P_SHARP, x), (P_CLARITY, x), (P_SIBILANCE, 2.0 * x), (P_SHIFT, 24.0 * x), (P_WIDTH, x)] {
                    d.set_param(p, v);
                }
                let o = run(&mut d, SR, &[Some(&c), Some(&v)], n, 3);
                assert!(o.iter().flatten().all(|v| v.is_finite() && v.abs() < 60.0));
            }
        }
    }
}
