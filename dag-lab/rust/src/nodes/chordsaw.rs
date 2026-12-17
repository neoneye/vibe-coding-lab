use super::adsr::Adsr;
use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_CHORD: usize = 0;
pub const P_KEY: usize = 1;
pub const P_SCALE: usize = 2;
pub const P_VOICING: usize = 3;
pub const P_DETUNE: usize = 4;
pub const P_CUTOFF: usize = 5;
pub const P_RESONANCE: usize = 6;
pub const P_ENV_AMOUNT: usize = 7;
pub const P_CTL_AMOUNT: usize = 8;
/// 9 attack, 10 decay, 11 sustain, 12 release.
pub const P_ATTACK: usize = 9;
pub const P_LEVEL: usize = 13;

/// Minor, Major, Dorian, Phrygian, Lydian, Mixolydian, Harmonic minor.
const SCALES: [[i32; 7]; 7] = [
    [0, 2, 3, 5, 7, 8, 10],
    [0, 2, 4, 5, 7, 9, 11],
    [0, 2, 3, 5, 7, 9, 10],
    [0, 1, 3, 5, 7, 8, 10],
    [0, 2, 4, 6, 7, 9, 11],
    [0, 2, 4, 5, 7, 9, 10],
    [0, 2, 3, 5, 7, 8, 11],
];
const MAX_NOTES: usize = 5;
const SAWS: usize = 7;
/// Places of the seven saws inside the detune width, uneven so that they never beat in step.
const SPREAD: [f32; SAWS] = [0.0, -1.0, 0.97, -0.61, 0.64, -0.23, 0.19];

/// Chord Saw: one note becomes a chord of detuned saws through its own envelope and low-pass. The
/// chord is built in thirds inside a key, so its quality follows from the root. Slots: 0 Gate,
/// 1 Velocity, 2 Pitch, 3 Control (a track's 8xx value, opens the filter).
pub struct ChordSaw {
    sr: f32,
    chord: u32,
    key: i32,
    scale: usize,
    voicing: u32,
    detune: Smoothed,
    cutoff: Smoothed,
    k: f32,
    env_amount: f32,
    ctl_amount: f32,
    env: Adsr,
    level: Smoothed,
    /// Pitch ratios of the chord's notes over the played one.
    ratios: [f32; MAX_NOTES],
    notes: usize,
    phase: [[f32; SAWS]; MAX_NOTES],
    ic1: f32,
    ic2: f32,
}

#[inline]
fn saw(t: f32, dt: f32) -> f32 {
    let b = if t < dt {
        let x = t / dt;
        x + x - x * x - 1.0
    } else if t > 1.0 - dt {
        let x = (t - 1.0) / dt;
        x * x + x + x + 1.0
    } else {
        0.0
    };
    2.0 * t - 1.0 - b
}

/// Semitones over the root, in thirds up the scale. A root outside the key counts as the scale note
/// below it.
pub fn chord_offsets(chord: u32, key: i32, scale: usize, voicing: u32, root: i32) -> ([i32; MAX_NOTES], usize) {
    let mut out = [0; MAX_NOTES];
    match chord {
        0 => return (out, 1),
        1 => {
            out[1] = 12;
            return (out, 2);
        }
        2 => {
            out[1] = 7;
            out[2] = 12;
            return (out, 3);
        }
        _ => {}
    }
    let s = &SCALES[scale.min(SCALES.len() - 1)];
    let pc = (root - key).rem_euclid(12);
    let degree = s.iter().rposition(|&x| x <= pc).unwrap_or(0);
    let n = chord.min(5) as usize; // 3 triad, 4 seventh, 5 ninth
    for (i, o) in out.iter_mut().enumerate().take(n) {
        let d = degree + 2 * i;
        *o = s[d % 7] + 12 * (d / 7) as i32 - s[degree];
        match voicing {
            1 if i == 1 || i == 3 => *o += 12, // open: the third and seventh an octave up
            2 => {
                // close: every note folded into G3..F#4, so chords move in small steps
                let m = root + *o;
                *o += 55 + (m - 55).rem_euclid(12) - m;
            }
            _ => {}
        }
    }
    (out, n)
}

impl ChordSaw {
    pub fn new(sr: f32) -> ChordSaw {
        // scattered start phases: seven saws in phase would sound as one loud one
        let mut phase = [[0.0; SAWS]; MAX_NOTES];
        let mut r = 0x2545_F491u32;
        for p in phase.iter_mut().flatten() {
            r ^= r << 13;
            r ^= r >> 17;
            r ^= r << 5;
            *p = (r >> 8) as f32 / (1 << 24) as f32;
        }
        ChordSaw {
            sr,
            chord: 3,
            key: 0,
            scale: 0,
            voicing: 0,
            detune: Smoothed::new(sr, 10.0).init(18.0),
            cutoff: Smoothed::new(sr, 10.0).init(6000.0),
            k: 1.3,
            env_amount: 0.0,
            ctl_amount: 0.0,
            env: Adsr::new(sr, 0.005, 0.3, 0.7, 0.2),
            level: Smoothed::new(sr, 10.0).init(0.5),
            ratios: [1.0; MAX_NOTES],
            notes: 1,
            phase,
            ic1: 0.0,
            ic2: 0.0,
        }
    }
}

impl Dsp for ChordSaw {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_CHORD => self.chord = v.round().clamp(0.0, 5.0) as u32,
            P_KEY => self.key = v.round().clamp(0.0, 11.0) as i32,
            P_SCALE => self.scale = v.round().clamp(0.0, 6.0) as usize,
            P_VOICING => self.voicing = v.round().clamp(0.0, 2.0) as u32,
            P_DETUNE => self.detune.set_target(v.clamp(0.0, 100.0)),
            P_CUTOFF => self.cutoff.set_target(v.clamp(20.0, 20000.0)),
            P_RESONANCE => self.k = std::f32::consts::SQRT_2 * (1.0 - 0.95 * v.clamp(0.0, 1.0)),
            P_ENV_AMOUNT => self.env_amount = v.clamp(0.0, 8.0),
            P_CTL_AMOUNT => self.ctl_amount = v.clamp(0.0, 8.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 1.0)),
            i if (P_ATTACK..P_ATTACK + 4).contains(&i) => self.env.set(i - P_ATTACK, v),
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let detune = self.detune.value();
        let mut tune = [1.0f32; SAWS];
        for (t, s) in tune.iter_mut().zip(SPREAD) {
            *t = (s * detune / 1200.0).exp2();
        }
        let max_fc = 0.45 * self.sr;
        for i in 0..frames {
            self.detune.next();
            let cutoff = self.cutoff.next();
            let level = self.level.next();
            let hz = if connected[2] { inputs[2][i] } else { 261.625_58 };
            let vel = if connected[1] { inputs[1][i] } else { 1.0 };
            if self.env.trigger(inputs[0][i], vel) {
                let root = (69.0 + 12.0 * (hz.max(1.0) / 440.0).log2()).round() as i32;
                let (off, n) = chord_offsets(self.chord, self.key, self.scale, self.voicing, root);
                self.notes = n;
                for (r, o) in self.ratios.iter_mut().zip(off) {
                    *r = (o as f32 / 12.0).exp2();
                }
            }
            if self.env.idle() {
                self.ic1 = 0.0;
                self.ic2 = 0.0;
                outputs[0][i] = 0.0;
                continue;
            }
            let mut x = 0.0;
            for n in 0..self.notes {
                let base = (hz * self.ratios[n] / self.sr).clamp(0.0, 0.45);
                for (s, p) in self.phase[n].iter_mut().enumerate() {
                    let dt = base * tune[s];
                    *p += dt;
                    if *p >= 1.0 {
                        *p -= 1.0;
                    }
                    x += saw(*p, dt.max(1e-9));
                }
            }
            x *= 0.36 / (self.notes as f32).sqrt();
            let e = self.env.level();
            let fc = (cutoff * (self.env_amount * e + self.ctl_amount * inputs[3][i]).exp2()).clamp(20.0, max_fc);
            let g = (std::f32::consts::PI * fc / self.sr).tan();
            let a1 = 1.0 / (1.0 + g * (g + self.k));
            let v3 = x - self.ic2;
            let v1 = a1 * self.ic1 + g * a1 * v3;
            let v2 = self.ic2 + g * v1;
            self.ic1 = flush(2.0 * v1 - self.ic1);
            self.ic2 = flush(2.0 * v2 - self.ic2);
            outputs[0][i] = v2 * self.env.gain() * level;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{mag, rms, run};

    const SR: f32 = 48000.0;

    #[test]
    fn chords_stay_in_the_key() {
        let t = |root, voicing| {
            let (o, n) = chord_offsets(3, 9, 0, voicing, root); // A minor
            o[..n].iter().map(|x| root + x).collect::<Vec<_>>()
        };
        assert_eq!(t(57, 0), [57, 60, 64], "Am");
        assert_eq!(t(53, 0), [53, 57, 60], "F major");
        assert_eq!(t(59, 0), [59, 62, 65], "B diminished");
        assert_eq!(t(57, 1), [57, 72, 64], "open");
        assert!((36..72).all(|r| t(r, 2).iter().all(|m| (55..67).contains(m))), "close");
        let (o, n) = chord_offsets(5, 2, 1, 0, 50); // D in D major: Dmaj9
        assert_eq!(&o[..n], [0, 4, 7, 11, 14]);
    }

    #[test]
    fn sounds_the_chord_and_stops() {
        let mut d = ChordSaw::new(SR);
        for (i, v) in [(P_KEY, 9.0), (P_DETUNE, 0.0), (P_CUTOFF, 18000.0)] {
            d.set_param(i, v);
        }
        let n = 72000;
        let gate: Vec<f32> = (0..n).map(|i| if i < 36000 { 1.0 } else { 0.0 }).collect();
        let (vel, hz, ctl) = (vec![1.0; n], vec![220.0; n], vec![0.0; n]);
        let y = run(&mut d, SR, &[Some(&gate), Some(&vel), Some(&hz), Some(&ctl)], n, 1).remove(0);
        for f in [220.0, 261.63, 329.63] {
            assert!(mag(&y[8000..32000], SR, f) > 0.02, "{f}");
        }
        assert!(mag(&y[8000..32000], SR, 277.18) < 0.004, "no major third");
        assert!(y.iter().all(|v| v.is_finite() && v.abs() < 1.5));
        assert!(rms(&y[60000..]) < 1e-5);
    }

    #[test]
    fn control_opens_the_filter() {
        let top = |c: f32| {
            let mut d = ChordSaw::new(SR);
            for (i, v) in [(P_CUTOFF, 200.0), (P_CTL_AMOUNT, 5.0)] {
                d.set_param(i, v);
            }
            let n = 24000;
            let y = run(&mut d, SR, &[Some(&vec![1.0; n]), None, Some(&vec![220.0; n]), Some(&vec![c; n])], n, 1).remove(0);
            rms(&y.windows(2).map(|w| w[1] - w[0]).collect::<Vec<_>>())
        };
        assert!(top(1.0) > 5.0 * top(0.0));
    }
}
