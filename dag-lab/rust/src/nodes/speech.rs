use crate::node::{flush, Ctx, Dsp};
use crate::smooth::Smoothed;

pub const P_MODE: usize = 0;
pub const P_PICK: usize = 1;
pub const P_FROM: usize = 2;
pub const P_HZ: usize = 3;
pub const P_MELODY: usize = 4;
pub const P_SPEED: usize = 5;
pub const P_SIZE: usize = 6;
pub const P_BREATH: usize = 7;
pub const P_BUZZ: usize = 8;
pub const P_CONSONANTS: usize = 9;
pub const P_GLIDE: usize = 10;
pub const P_VIBRATO: usize = 11;
pub const P_VIB_RATE: usize = 12;
pub const P_CTL_SIZE: usize = 13;
pub const P_LEVEL: usize = 14;
/// The words: how many codes there are, then the codes: a sound of `SOUNDS` + 1, 0 between two words, + `STRESS` on the
/// vowel a sung note rests on.
pub const P_ENDING: usize = 15;
pub const P_START: usize = 16;
pub const P_COUNT: usize = 17;
pub const P_CODES: usize = 18;
pub const MAX_CODES: usize = 1024;
pub const STRESS: u8 = 64;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Kind {
    Vowel,
    /// From the first sound to the second.
    Glide2,
    Semi,
    Nasal,
    Hiss,
    Stop,
    Breath,
    Rest,
}

struct Sound {
    kind: Kind,
    /// Seconds at speed 1.
    dur: f32,
    f: [f32; 3],
    /// Where a diphthong ends.
    to: [f32; 3],
    voiced: bool,
    /// Which noise (`NOISES`) and how loud.
    noise: usize,
    loud: f32,
}

const fn v(dur: f32, f1: f32, f2: f32, f3: f32) -> Sound {
    Sound { kind: Kind::Vowel, dur, f: [f1, f2, f3], to: [f1, f2, f3], voiced: true, noise: 0, loud: 0.0 }
}
const fn d(dur: f32, f: [f32; 3], to: [f32; 3]) -> Sound {
    Sound { kind: Kind::Glide2, dur, f, to, voiced: true, noise: 0, loud: 0.0 }
}
const fn c(kind: Kind, dur: f32, f: [f32; 3], voiced: bool, noise: usize, loud: f32) -> Sound {
    Sound { kind, dur, f, to: f, voiced, noise, loud }
}

/// The sounds of English, in the page's order (`PHONEMES`): formants rounded from the averages of Peterson & Barney
/// (1952) for men's vowels, the rest and the lengths after the tables of formant synthesizers of the 1980s.
/// For stops, hiss and nasals f[1] is where the second formant heads for and is mixed with the vowel next to it.
const SOUNDS: [Sound; 41] = [
    v(0.15, 280.0, 2280.0, 3000.0),                                       // 1 IY  see
    v(0.11, 395.0, 1990.0, 2550.0),                                       // 2 IH  sit
    v(0.12, 540.0, 1840.0, 2480.0),                                       // 3 EH  set
    v(0.16, 690.0, 1700.0, 2450.0),                                       // 4 AE  sat
    v(0.16, 730.0, 1100.0, 2450.0),                                       // 5 AA  father
    v(0.16, 570.0, 850.0, 2410.0),                                        // 6 AO  saw
    v(0.11, 440.0, 1020.0, 2240.0),                                       // 7 UH  put
    v(0.15, 305.0, 900.0, 2240.0),                                        // 8 UW  blue
    v(0.12, 640.0, 1190.0, 2400.0),                                       // 9 AH  up
    v(0.16, 480.0, 1330.0, 1680.0),                                       // 10 ER  bird
    v(0.075, 500.0, 1450.0, 2450.0),                                      // 11 AX  about
    d(0.19, [480.0, 1800.0, 2520.0], [320.0, 2200.0, 2700.0]),            // 12 EY  say
    d(0.21, [700.0, 1180.0, 2500.0], [370.0, 2050.0, 2600.0]),            // 13 AY  my
    d(0.22, [540.0, 870.0, 2400.0], [370.0, 1950.0, 2500.0]),             // 14 OY  boy
    d(0.21, [700.0, 1250.0, 2500.0], [400.0, 900.0, 2350.0]),             // 15 AW  now
    d(0.19, [540.0, 1050.0, 2350.0], [390.0, 830.0, 2300.0]),             // 16 OW  no
    c(Kind::Semi, 0.075, [290.0, 640.0, 2200.0], true, 0, 0.0),           // 17 W
    c(Kind::Semi, 0.065, [260.0, 2150.0, 3000.0], true, 0, 0.0),          // 18 Y
    c(Kind::Semi, 0.08, [320.0, 1080.0, 1450.0], true, 0, 0.0),           // 19 R
    c(Kind::Semi, 0.08, [330.0, 1080.0, 2800.0], true, 0, 0.0),           // 20 L
    c(Kind::Nasal, 0.08, [260.0, 950.0, 2200.0], true, 0, 0.0),           // 21 M
    c(Kind::Nasal, 0.075, [260.0, 1600.0, 2600.0], true, 0, 0.0),         // 22 N
    c(Kind::Nasal, 0.1, [260.0, 2100.0, 2700.0], true, 0, 0.0),           // 23 NG
    c(Kind::Hiss, 0.115, [320.0, 1550.0, 2600.0], false, 1, 0.34),        // 24 S
    c(Kind::Hiss, 0.09, [260.0, 1550.0, 2600.0], true, 1, 0.2),           // 25 Z
    c(Kind::Hiss, 0.12, [300.0, 1850.0, 2500.0], false, 2, 0.42),         // 26 SH
    c(Kind::Hiss, 0.09, [260.0, 1850.0, 2500.0], true, 2, 0.24),          // 27 ZH
    c(Kind::Hiss, 0.1, [340.0, 1000.0, 2150.0], false, 3, 0.14),          // 28 F
    c(Kind::Hiss, 0.065, [250.0, 1000.0, 2150.0], true, 3, 0.07),         // 29 V
    c(Kind::Hiss, 0.1, [320.0, 1350.0, 2550.0], false, 4, 0.11),          // 30 TH  think
    c(Kind::Hiss, 0.055, [270.0, 1350.0, 2550.0], true, 4, 0.05),         // 31 DH  this
    c(Kind::Breath, 0.065, [500.0, 1500.0, 2500.0], false, 0, 0.0),       // 32 HH
    c(Kind::Stop, 0.07, [220.0, 850.0, 2150.0], false, 5, 0.4),           // 33 P
    c(Kind::Stop, 0.06, [200.0, 850.0, 2150.0], true, 5, 0.25),           // 34 B
    c(Kind::Stop, 0.06, [220.0, 1750.0, 2650.0], false, 6, 0.6),          // 35 T
    c(Kind::Stop, 0.05, [200.0, 1750.0, 2650.0], true, 6, 0.34),          // 36 D
    c(Kind::Stop, 0.065, [220.0, 2000.0, 2300.0], false, 7, 0.6),         // 37 K
    c(Kind::Stop, 0.055, [200.0, 2000.0, 2300.0], true, 7, 0.36),         // 38 G
    c(Kind::Stop, 0.055, [220.0, 1800.0, 2500.0], false, 2, 0.5),         // 39 CH
    c(Kind::Stop, 0.045, [200.0, 1800.0, 2500.0], true, 2, 0.34),         // 40 JH
    c(Kind::Rest, 0.12, [500.0, 1500.0, 2500.0], false, 0, 0.0),          // 41 a pause
];
const K: usize = 37;
const G: usize = 38;
const NG: usize = 23;
const CH: usize = 39;
const JH: usize = 40;

/// Noises: two band-passes each, (Hz, width in Hz, level). 7 (k, g) moves with the vowel next to it.
const NOISES: [[(f32, f32, f32); 2]; 8] = [
    [(1500.0, 1000.0, 0.0), (3000.0, 1000.0, 0.0)],
    [(5300.0, 1700.0, 0.8), (7800.0, 2400.0, 1.0)],
    [(2700.0, 700.0, 1.0), (4600.0, 1900.0, 0.6)],
    [(1500.0, 2200.0, 0.5), (7000.0, 5000.0, 0.8)],
    [(1800.0, 2000.0, 0.4), (6500.0, 4500.0, 0.9)],
    [(900.0, 900.0, 1.0), (2400.0, 2600.0, 0.4)],
    [(4300.0, 1600.0, 1.0), (6800.0, 2600.0, 0.6)],
    [(2000.0, 600.0, 1.0), (4200.0, 2000.0, 0.3)],
];

/// What the mouth does for a while.
#[derive(Clone, Copy)]
struct Part {
    dur: f32,
    f: [f32; 3],
    /// How wide the formants are, × the usual.
    wide: f32,
    /// How quickly the formants get there (seconds).
    slide: f32,
    voice: f32,
    air: f32,
    hiss: f32,
    noise: usize,
    noise_hz: f32,
    /// The noise begins at once (a burst).
    snap: bool,
    /// A sung note waits here until it ends.
    rests: bool,
    vowel: bool,
}

const REST: Part = Part {
    dur: 0.03,
    f: [500.0, 1500.0, 2500.0],
    wide: 1.0,
    slide: 0.012,
    voice: 0.0,
    air: 0.0,
    hiss: 0.0,
    noise: 0,
    noise_hz: 0.0,
    snap: false,
    rests: false,
    vowel: false,
};
const MAX_PARTS: usize = 64;
/// Samples between two moves of the mouth.
const STEP: usize = 16;
/// The fixed formants above the three that move: they keep the top of the voice as loud as a mouth does.
const UPPER: [(f32, f32); 5] = [(3500.0, 200.0), (4500.0, 250.0), (5500.0, 320.0), (6600.0, 420.0), (7800.0, 550.0)];
const FORMANTS: usize = 3 + UPPER.len();
/// The mouth is this far ahead of the voice (seconds): it heads for a sound before the sound begins.
const AHEAD: f32 = 0.022;
/// What is left of a word when the next one begins is said this fast, and takes at most `TAIL` seconds.
const TAIL: f32 = 0.07;

/// Speech: says the words written on the page, one per note. A formant synthesizer as in the voices of the 1980s: a buzz
/// like that of the vocal cords through eight resonances of the mouth, and hiss for the consonants. Spoken, a word takes
/// its own time; sung, the note rests on the vowel as long as it lasts and the end of the word follows it.
/// Slots: 0 Gate, 1 Velocity, 2 Pitch, 3 Instrument (its fraction × 256 is the number of a word, from effect 9),
/// 4 Control. Output 0: audio.
pub struct Speech {
    sr: f32,
    sings: bool,
    by_note: bool,
    own: bool,
    hz: f32,
    melody: f32,
    speed: f32,
    size: f32,
    breath: f32,
    buzz: f32,
    consonants: f32,
    glide: f32,
    vibrato: f32,
    vib_rate: f32,
    ctl_size: f32,
    level: Smoothed,
    codes: Vec<u8>,
    count: usize,
    next_word: usize,

    parts: [Part; MAX_PARTS],
    n: usize,
    at: usize,
    t: f32,
    /// The word that begins once the one before has been swallowed, and how much faster that goes.
    waiting: Option<usize>,
    rush: f32,
    /// How softly a word ends, 0 to 1, and the part its note rests on: what comes after that is the ending.
    ending: f32,
    /// How softly a word begins, 0 to 1: the sounds before its vowel.
    start: f32,
    rest_at: usize,
    gate: bool,
    vel: f32,
    age: f32,

    phase: f32,
    cur_hz: f32,
    vib: f32,
    rng: u32,
    /// Two one-poles in a row on each formant and on the widths.
    f: [[f32; 4]; 2],
    voice: f32,
    air: f32,
    hiss: f32,
    coef: [[f32; 3]; FORMANTS],
    y: [[f32; 2]; FORMANTS],
    noise: [[f32; 2]; 2],
    ng: [(f32, f32, f32); 2],
    tilt: f32,
    count_step: usize,
    last_size: f32,
}

impl Speech {
    pub fn new(sr: f32) -> Speech {
        Speech {
            sr,
            sings: true,
            by_note: false,
            own: false,
            hz: 110.0,
            melody: 3.0,
            speed: 1.0,
            size: 0.0,
            breath: 0.1,
            buzz: 0.6,
            consonants: 1.0,
            glide: 0.03,
            vibrato: 0.0,
            vib_rate: 5.5,
            ctl_size: 0.0,
            level: Smoothed::new(sr, 10.0).init(0.8),
            codes: vec![0; MAX_CODES],
            count: 0,
            next_word: 0,
            parts: [REST; MAX_PARTS],
            n: 0,
            at: 0,
            t: 0.0,
            waiting: None,
            rush: 1.0,
            ending: 0.0,
            start: 0.0,
            rest_at: MAX_PARTS,
            gate: false,
            vel: 0.0,
            age: 0.0,
            phase: 0.0,
            cur_hz: 110.0,
            vib: 0.0,
            rng: 0x1234_5679,
            f: [[500.0, 1500.0, 2500.0, 1.0]; 2],
            voice: 0.0,
            air: 0.0,
            hiss: 0.0,
            coef: [[0.0; 3]; FORMANTS],
            y: [[0.0; 2]; FORMANTS],
            noise: [[0.0; 2]; 2],
            ng: [(0.1, 1.0, 0.0); 2],
            tilt: 0.0,
            count_step: 0,
            last_size: f32::NAN,
        }
    }

    fn words(&self) -> usize {
        let c = &self.codes[..self.count];
        (0..c.len()).filter(|&i| c[i] != 0 && (i == 0 || c[i - 1] == 0)).count()
    }

    /// Where word w (from 0) begins and ends in `codes`.
    fn word(&self, w: usize) -> Option<(usize, usize)> {
        let c = &self.codes[..self.count];
        let from = (0..c.len()).filter(|&i| c[i] != 0 && (i == 0 || c[i - 1] == 0)).nth(w)?;
        let to = (from..c.len()).find(|&i| c[i] == 0).unwrap_or(c.len());
        Some((from, to))
    }

    fn push(&mut self, p: Part) {
        if self.n < MAX_PARTS {
            self.parts[self.n] = p;
            self.n += 1;
        }
    }

    /// Writes down what the mouth does for word w.
    fn begin(&mut self, w: usize) {
        (self.n, self.at, self.t, self.rush, self.waiting) = (0, 0, 0.0, 1.0, None);
        let Some((from, to)) = self.word(w) else { return };
        let sound = |s: &Speech, i: usize| SOUNDS.get((s.codes[i] & (STRESS - 1)) as usize - 1);
        let code = |s: &Speech, i: usize| (s.codes[i] & (STRESS - 1)) as usize;
        let is_vowel = |k: Kind| matches!(k, Kind::Vowel | Kind::Glide2);
        // the vowel a note rests on: the stressed one, else the first
        let (mut vs, mut many) = ([0usize; 32], 0);
        for i in from..to {
            if many < vs.len() && sound(self, i).map_or(false, |x| is_vowel(x.kind)) {
                vs[many] = i;
                many += 1;
            }
        }
        let vs = &vs[..many];
        let main = vs.iter().copied().find(|&i| self.codes[i] & STRESS != 0).or(vs.first().copied());
        for i in from..to {
            let Some(s) = sound(self, i) else { continue };
            let last = i + 1 == to;
            let after = if last { None } else { sound(self, i + 1) };
            let before = if i == from { None } else { sound(self, i - 1) };
            // the vowel this consonant leans on: the next one, or the one before
            let near = vs
                .iter()
                .copied()
                .find(|&j| j > i)
                .map(|j| sound(self, j).unwrap().f)
                .or_else(|| vs.iter().rev().copied().find(|&j| j < i).map(|j| sound(self, j).unwrap().to))
                .unwrap_or([500.0, 1500.0, 2500.0]);
            let no = code(self, i);
            let part = Part { f: s.f, ..REST };
            match s.kind {
                Kind::Vowel | Kind::Glide2 => {
                    let mut dur = s.dur;
                    if last {
                        dur *= 1.35;
                    } else if after.map_or(false, |a| !a.voiced && a.kind != Kind::Rest) {
                        dur *= 0.82;
                    }
                    let rests = main == Some(i);
                    if !rests && vs.len() > 1 {
                        dur *= 0.8;
                    }
                    let slide = if before.map_or(false, |b| b.kind == Kind::Semi) { 0.02 } else { 0.013 };
                    let p = Part { voice: 1.0, vowel: true, slide, ..part };
                    if s.kind == Kind::Glide2 {
                        self.push(Part { dur: 0.45 * dur, rests, ..p });
                        self.push(Part { dur: 0.55 * dur, f: s.to, slide: 0.034, ..p });
                    } else {
                        self.push(Part { dur, rests, ..p });
                    }
                }
                Kind::Semi => self.push(Part { dur: s.dur, voice: 0.7, slide: 0.016, ..part }),
                Kind::Nasal => {
                    let f2 = if no == NG { s.f[1] } else { 0.75 * s.f[1] + 0.25 * near[1] };
                    self.push(Part { dur: if last { 1.3 * s.dur } else { s.dur }, f: [s.f[0], f2, s.f[2]], voice: 0.5, wide: 2.4, slide: 0.007, ..part })
                }
                Kind::Breath => self.push(Part { dur: s.dur, f: near, air: 0.55, wide: 1.6, ..part }),
                Kind::Hiss => {
                    let f2 = 0.65 * s.f[1] + 0.35 * near[1];
                    let dur = if last { 1.15 * s.dur } else { s.dur };
                    self.push(Part { dur, f: [s.f[0], f2, s.f[2]], voice: if s.voiced { 0.3 } else { 0.0 }, hiss: s.loud, noise: s.noise, wide: 1.5, ..part })
                }
                Kind::Stop => {
                    let velar = no == K || no == G;
                    let f2 = if velar { (1.05 * near[1] + 150.0).clamp(1000.0, 2500.0) } else { 0.65 * s.f[1] + 0.35 * near[1] };
                    let f3 = if velar { (f2 + 350.0).max(2000.0) } else { s.f[2] };
                    let p = Part { f: [s.f[0], f2, f3], noise: s.noise, noise_hz: if velar { f2 } else { 0.0 }, ..part };
                    // the first sound of a word needs no silence before it
                    let shut = if i == from { 0.012 } else { s.dur };
                    self.push(Part { dur: shut, voice: if s.voiced { 0.16 } else { 0.0 }, slide: 0.008, ..p });
                    let hisses = no == CH || no == JH;
                    let burst = if hisses { if s.voiced { 0.05 } else { 0.075 } } else if s.voiced { 0.01 } else if velar { 0.024 } else { 0.016 };
                    let loud = if last { 0.75 * s.loud } else { s.loud };
                    self.push(Part { dur: burst, hiss: loud, snap: true, voice: if s.voiced { 0.2 } else { 0.0 }, ..p });
                    // breath between the burst and the vowel; none after an s
                    let hissed = before.map_or(false, |b| b.kind == Kind::Hiss && !b.voiced);
                    if !s.voiced && !hisses && !hissed {
                        let into = after.map_or(p.f, |a| if matches!(a.kind, Kind::Vowel | Kind::Glide2 | Kind::Semi) { a.f } else { p.f });
                        let air = if after.is_some() { 0.45 } else { 0.2 };
                        self.push(Part { dur: if after.is_some() { 0.035 } else { 0.03 }, f: into, air, wide: 1.6, slide: 0.016, ..part });
                    }
                }
                Kind::Rest => self.push(Part { dur: s.dur, ..part }),
            }
        }
        if main.is_none() && self.n > 0 {
            // "sh": the note rests on the hiss
            let k = (0..self.n).rev().find(|&k| self.parts[k].hiss > 0.0 || self.parts[k].voice > 0.0).unwrap_or(self.n - 1);
            self.parts[k].rests = self.parts[k].dur > 0.06;
        }
        self.rest_at = (0..self.n).find(|&k| self.parts[k].rests).unwrap_or(MAX_PARTS);
    }

    /// The part that is played `ahead` seconds from now.
    fn part(&self, ahead: f32, held: bool) -> Option<&Part> {
        let (mut k, mut t) = (self.at, self.t + ahead * self.speed * self.rush);
        while k < self.n && t >= self.parts[k].dur {
            if held && self.parts[k].rests {
                return Some(&self.parts[k]);
            }
            t -= self.parts[k].dur;
            k += 1;
        }
        (k < self.n).then(|| &self.parts[k])
    }

    /// One move of the mouth, every `STEP` samples.
    fn step(&mut self, size: f32) {
        let dt = STEP as f32 / self.sr;
        let held = self.sings && self.gate && self.waiting.is_none();
        self.t += dt * self.speed * self.rush;
        while self.at < self.n && self.t >= self.parts[self.at].dur {
            if held && self.parts[self.at].rests {
                self.t = self.parts[self.at].dur;
                break;
            }
            self.t -= self.parts[self.at].dur;
            self.at += 1;
        }
        if self.at >= self.n {
            if let Some(w) = self.waiting {
                self.begin(w);
            }
        }
        // the mouth
        let ahead = AHEAD / self.speed.max(0.6);
        let (to, slide, wide) = match self.part(ahead, held) {
            Some(p) => (p.f, p.slide, p.wide),
            None => ([self.f[1][0], self.f[1][1], self.f[1][2]], 0.02, self.f[1][3]),
        };
        let g = 1.0 - (-dt / (slide / self.speed.clamp(0.7, 1.6))).exp();
        for k in 0..4 {
            let want = if k < 3 { to[k] } else { wide };
            self.f[0][k] += g * (want - self.f[0][k]);
            self.f[1][k] += g * (self.f[0][k] - self.f[1][k]);
        }
        let tau = std::f32::consts::TAU;
        let up = (size / 12.0).exp2();
        let w = self.f[1][3];
        for k in 0..3 {
            let hz = (self.f[1][k] * up).clamp(90.0, 0.45 * self.sr);
            let bw = [55.0, 80.0, 130.0][k] * w * (1.0 + 0.6 * self.breath) * up;
            self.coef[k] = resonance(hz, bw, self.sr);
        }
        if size != self.last_size {
            self.last_size = size;
            for (k, (hz, bw)) in UPPER.iter().enumerate() {
                self.coef[3 + k] = resonance((hz * up).min(0.45 * self.sr), bw * up, self.sr);
            }
        }
        // the noise: where it is now, not where the mouth is going
        if let Some(p) = self.part(0.0, held).copied() {
            if p.hiss > 0.0 {
                for k in 0..2 {
                    let (hz, bw, gain) = NOISES[p.noise][k];
                    let hz = if k == 0 && p.noise_hz > 0.0 { p.noise_hz } else { hz };
                    let hz = (hz * (0.5 * size / 12.0).exp2()).min(0.4 * self.sr);
                    self.ng[k] = ((tau * 0.5 * hz / self.sr).tan(), bw / hz, gain);
                }
            }
        }
    }
}

/// A resonance that passes 0 Hz unchanged: y = a x + b y1 + c y2.
fn resonance(hz: f32, bw: f32, sr: f32) -> [f32; 3] {
    let r = (-std::f32::consts::PI * bw / sr).exp();
    let c = -r * r;
    let b = 2.0 * r * (std::f32::consts::TAU * hz / sr).cos();
    [1.0 - b - c, b, c]
}

impl Dsp for Speech {
    fn set_param(&mut self, index: usize, v: f32) {
        if !v.is_finite() {
            return;
        }
        match index {
            P_MODE => self.sings = v >= 0.5,
            P_PICK => self.by_note = v >= 0.5,
            P_FROM => self.own = v >= 0.5,
            P_HZ => self.hz = v.clamp(30.0, 800.0),
            P_MELODY => self.melody = v.clamp(0.0, 12.0),
            P_SPEED => self.speed = v.clamp(0.25, 4.0),
            P_SIZE => self.size = v.clamp(-12.0, 12.0),
            P_BREATH => self.breath = v.clamp(0.0, 1.0),
            P_BUZZ => self.buzz = v.clamp(0.0, 1.0),
            P_CONSONANTS => self.consonants = v.clamp(0.0, 2.0),
            P_GLIDE => self.glide = v.clamp(0.0, 1000.0) * 0.001,
            P_VIBRATO => self.vibrato = v.clamp(0.0, 2.0),
            P_VIB_RATE => self.vib_rate = v.clamp(0.1, 12.0),
            P_CTL_SIZE => self.ctl_size = v.clamp(-12.0, 12.0),
            P_LEVEL => self.level.set_target(v.clamp(0.0, 4.0)),
            P_ENDING => self.ending = v.clamp(0.0, 1.0),
            P_START => self.start = v.clamp(0.0, 1.0),
            P_COUNT => self.count = v.clamp(0.0, MAX_CODES as f32) as usize,
            k if k >= P_CODES && k - P_CODES < MAX_CODES => {
                let c = v.clamp(0.0, 127.0) as u8;
                self.codes[k - P_CODES] = if (c & (STRESS - 1)) as usize > SOUNDS.len() { 0 } else if c & (STRESS - 1) == 0 { 0 } else { c };
            }
            _ => {}
        }
    }

    fn process(&mut self, _ctx: &Ctx, inputs: &[&[f32]], connected: &[bool], outputs: &mut [Vec<f32>], frames: usize) {
        let sr = self.sr;
        let pole = |s: f32| 1.0 - (-1.0 / (s * sr)).exp();
        let (soft, crisp, snap) = (pole(0.007), pole(0.005), pole(0.0006));
        let glide = if self.glide > 0.0005 { pole(self.glide * 0.4) } else { 1.0 };
        let own = pole(0.03);
        // a soft ending: the vowel dies away slowly, and the sounds after it come in gently and stay quiet
        let (fade, gentle) = (pole(0.007 + 0.11 * self.ending), pole(0.0006 + 0.008 * self.ending));
        // a soft start: the hiss and the bursts before the vowel come in gently and stay quiet
        let mild = pole(0.0006 + 0.012 * self.start);
        for i in 0..frames {
            let on = inputs[0][i] >= 0.5;
            let pitch = if connected[2] && inputs[2][i] > 8.0 { inputs[2][i].min(4000.0) } else { self.hz };
            if on && !self.gate {
                let words = self.words();
                let frac = if connected[3] { (inputs[3][i].max(0.0).fract() * 256.0).round() as usize } else { 0 };
                let w = if words == 0 {
                    0
                } else if self.by_note {
                    // C3 is the first word
                    (12.0 * (pitch / 130.812_78).log2()).round().rem_euclid(words as f32) as usize
                } else if frac > 0 {
                    (frac - 1) % words
                } else {
                    self.next_word % words
                };
                self.next_word = w + 1;
                self.vel = if connected[1] { inputs[1][i].clamp(0.0, 1.0) } else { 1.0 };
                self.age = 0.0;
                // swallow what is left of the word before: its vowel ends here, its last sounds are hurried
                while self.at < self.n && self.parts[self.at].vowel {
                    self.at += 1;
                    self.t = 0.0;
                }
                let left: f32 = self.parts[self.at.min(self.n)..self.n].iter().map(|p| p.dur).sum::<f32>() - self.t;
                if self.at < self.n && left > 0.0 && words > 0 {
                    self.waiting = Some(w);
                    self.rush = (left / self.speed / TAIL).max(1.0);
                } else {
                    self.begin(w);
                    if !self.sounding() {
                        self.cur_hz = if self.own { self.hz } else { pitch };
                    }
                }
            }
            self.gate = on;
            if self.count_step == 0 {
                let size = self.size + if connected[4] { self.ctl_size * inputs[4][i].clamp(0.0, 1.0) } else { 0.0 };
                self.step(if size.is_finite() { size } else { self.size });
            }
            self.count_step = (self.count_step + 1) % STEP;
            let held = self.sings && self.gate && self.waiting.is_none();
            let now = self.part(0.0, held).copied().unwrap_or(REST);

            // pitch: the note's, or its own with a fall through the word and a lift on the vowel
            let dt = 1.0 / self.sr;
            self.age += dt;
            let want = if self.own {
                let lift = if now.vowel && now.rests { 0.6 } else { 0.0 } - 1.3 * (self.age * self.speed).min(1.0);
                self.hz * (self.melody * lift / 12.0).exp2()
            } else {
                pitch
            };
            self.cur_hz += (want - self.cur_hz) * if self.own { own } else { glide };
            self.vib = (self.vib + self.vib_rate * dt).fract();
            let sway = self.vibrato * (std::f32::consts::TAU * self.vib).sin() * ((self.age - 0.15) * 3.0).clamp(0.0, 1.0);
            let hz = self.cur_hz * if sway != 0.0 { (sway / 12.0).exp2() } else { 1.0 };
            let inc = (hz / self.sr).min(0.4);

            // the cords: flow rises and falls while they are open, and stops at once when they close
            self.phase += inc;
            if self.phase >= 1.0 {
                self.phase -= 1.0;
            }
            let open = 0.72 - 0.3 * self.buzz;
            let p = self.phase;
            let mut glottis = if p < open {
                let u = p / open;
                u * (2.0 - 3.0 * u)
            } else {
                0.0
            };
            // the step from −1 to 0 at the closing, rounded over two samples
            let since = p - open;
            if since >= 0.0 && since < inc {
                let t = since / inc;
                glottis += -0.5 * (1.0 - t) * (1.0 - t);
            } else if since < 0.0 && since > -inc {
                let t = 1.0 + since / inc;
                glottis += 0.5 * t * t;
            }
            self.rng ^= self.rng << 13;
            self.rng ^= self.rng >> 17;
            self.rng ^= self.rng << 5;
            let white = self.rng as i32 as f32 / 2_147_483_648.0;

            // the word is ending: its note is over and no other word has begun
            let ending = self.ending > 0.0 && self.waiting.is_none() && self.at > self.rest_at;
            let starting = self.start > 0.0 && self.at < self.rest_at && self.rest_at < MAX_PARTS;
            let quiet = if ending { 1.0 - 0.75 * self.ending } else if starting { 1.0 - 0.8 * self.start } else { 1.0 };
            self.voice += (now.voice - self.voice) * if ending && now.voice < self.voice { fade } else { soft };
            self.air += (quiet * now.air - self.air) * soft;
            self.hiss += (quiet * now.hiss - self.hiss) * if now.snap && now.hiss > self.hiss { if ending { gentle } else if starting { mild } else { snap } } else if starting && now.hiss > self.hiss { mild.min(crisp) } else { crisp };

            // breath goes through the mouth with the voice, louder while the cords are open
            let puffs = if self.voice > 0.05 { if p < open { 1.0 } else { 0.35 } } else { 1.0 };
            let breath = self.breath * self.breath;
            let x = self.voice * (1.0 - breath) * glottis + 0.4 * white * (self.air + self.voice * puffs * (0.05 * self.breath + 0.8 * breath));
            // a softer buzz has less top
            let k = 1.0 - 0.72 * (1.0 - self.buzz);
            self.tilt = flush(self.tilt + k * (x - self.tilt));
            let mut y = self.tilt;
            for (c, s) in self.coef.iter().zip(self.y.iter_mut()) {
                let o = c[0] * y + c[1] * s[0] + c[2] * s[1];
                s[1] = s[0];
                s[0] = flush(o);
                y = o;
            }
            let mut h = 0.0;
            if self.hiss > 1e-5 {
                // a voiced hiss comes in puffs
                let n = white * self.hiss * if now.voice > 0.0 && p >= open { 0.45 } else { 1.0 };
                for (s, (g, k, gain)) in self.noise.iter_mut().zip(&self.ng) {
                    let a1 = 1.0 / (1.0 + g * (g + k));
                    let v1 = a1 * (s[0] + g * (n - s[1]));
                    let v2 = s[1] + g * v1;
                    s[0] = flush(2.0 * v1 - s[0]);
                    s[1] = flush(2.0 * v2 - s[1]);
                    h += gain * k * v1;
                }
            }
            outputs[0][i] = (0.3 * y + 1.0 * self.consonants * h) * self.vel * self.level.next();
        }
    }
}

impl Speech {
    /// Something can still be heard.
    fn sounding(&self) -> bool {
        self.voice + self.air + self.hiss > 0.01
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::nodes::testkit::{ctx, mag, rms, run, run_with};

    const SR: f32 = 48000.0;

    fn says(codes: &[u8], params: &[(usize, f32)]) -> Speech {
        let mut d = Speech::new(SR);
        for &(p, v) in params {
            d.set_param(p, v);
        }
        d.set_param(P_COUNT, codes.len() as f32);
        for (i, c) in codes.iter().enumerate() {
            d.set_param(P_CODES + i, *c as f32);
        }
        d
    }
    fn gate(on: &[(usize, usize)], n: usize) -> Vec<f32> {
        (0..n).map(|i| if on.iter().any(|&(a, b)| (a..b).contains(&i)) { 1.0 } else { 0.0 }).collect()
    }

    #[test]
    fn vowels_have_their_formants() {
        let n = 48000;
        let hz = vec![100.0; n];
        let g = gate(&[(0, n)], n);
        for (code, f1, f2) in [(1u8, 300.0, 2300.0), (5, 700.0, 1100.0), (8, 300.0, 900.0)] {
            let o = run(&mut says(&[code], &[]), SR, &[Some(&g), None, Some(&hz), None, None], n, 1).remove(0);
            let x = &o[24000..];
            let top = |from: usize, to: usize| (from..to).max_by(|&a, &b| mag(x, SR, 100.0 * a as f32).total_cmp(&mag(x, SR, 100.0 * b as f32))).unwrap() as f32 * 100.0;
            assert!((top(1, 10) - f1).abs() <= 100.0, "{code}: first formant at {}", top(1, 10));
            let split = if f2 > 1500.0 { 14 } else if f1 < 500.0 { 6 } else { 9 };
            assert!((top(split, 28) - f2).abs() <= 150.0, "{code}: second formant at {}", top(split, 28));
        }
    }

    #[test]
    fn a_sung_note_rests_on_its_vowel_and_a_spoken_word_does_not() {
        // "see" for a second
        let n = 72000;
        let g = gate(&[(0, 48000)], n);
        let ins = [Some(&g[..]), None, None, None, None];
        let o = run(&mut says(&[24, 1], &[]), SR, &ins, n, 1).remove(0);
        assert!(rms(&o[40000..47000]) > 0.02 && rms(&o[60000..]) < 1e-3, "{} {}", rms(&o[40000..47000]), rms(&o[60000..]));
        let o = run(&mut says(&[24, 1], &[(P_MODE, 0.0)]), SR, &ins, n, 1).remove(0);
        assert!(rms(&o[8000..14000]) > 0.02 && rms(&o[40000..47000]) < 1e-3);
        // the s hisses: more above 4 kHz than below 1 kHz
        let (hi, lo) = ([4800.0, 5500.0, 6500.0, 7500.0].map(|f| mag(&o[500..4500], SR, f)), [300.0, 500.0, 800.0].map(|f| mag(&o[500..4500], SR, f)));
        assert!(hi.iter().sum::<f32>() > 3.0 * lo.iter().sum::<f32>(), "{hi:?} {lo:?}");
    }

    #[test]
    fn a_soft_ending_fades_the_vowel_and_quietens_the_last_sounds() {
        // "ee" and "ees", each sung for half a second
        let n = 72000;
        let g = gate(&[(0, 24000)], n);
        let ins = [Some(&g[..]), None, None, None, None];
        let sung = |codes: &[u8], ending: f32| run(&mut says(codes, &[(P_ENDING, ending)]), SR, &ins, n, 1).remove(0);
        let (hard, soft) = (sung(&[1], 0.0), sung(&[1], 1.0));
        assert_eq!(hard[..24000], soft[..24000], "the same until the note ends");
        // 40 ms after the note the hard one is gone and the soft one still sounds; a second after, it is silent too
        assert!(rms(&hard[25900..26400]) < 0.02 * rms(&hard[20000..24000]) && rms(&soft[25900..26400]) > 0.2 * rms(&soft[20000..24000]), "{} {}", rms(&hard[25900..26400]), rms(&soft[25900..26400]));
        assert!(rms(&soft[68000..]) < 1e-3, "{}", rms(&soft[68000..]));
        let (hard, soft) = (sung(&[1, 24], 0.0), sung(&[1, 24], 1.0));
        let hiss = |o: &[f32]| [5500.0, 6500.0, 7500.0].map(|f| mag(&o[24000..36000], SR, f)).iter().sum::<f32>();
        assert!(hiss(&soft) < 0.4 * hiss(&hard) && hiss(&soft) > 0.05 * hiss(&hard), "{} {}", hiss(&soft), hiss(&hard));
    }

    #[test]
    fn a_soft_start_quietens_what_comes_before_the_vowel() {
        // "see", sung for half a second
        let n = 36000;
        let g = gate(&[(0, 24000)], n);
        let ins = [Some(&g[..]), None, None, None, None];
        let sung = |start: f32| run(&mut says(&[24, 1], &[(P_START, start)]), SR, &ins, n, 1).remove(0);
        let (hard, soft) = (sung(0.0), sung(1.0));
        let hiss = |o: &[f32]| [5500.0, 6500.0, 7500.0].map(|f| mag(&o[..6000], SR, f)).iter().sum::<f32>();
        assert!(hiss(&soft) < 0.35 * hiss(&hard) && hiss(&soft) > 0.03 * hiss(&hard), "{} {}", hiss(&soft), hiss(&hard));
        // the vowel itself is as loud as it was
        assert!((rms(&soft[16000..24000]) / rms(&hard[16000..24000]) - 1.0).abs() < 0.05);
    }

    #[test]
    fn each_note_says_the_next_word_and_effect_9_picks_one() {
        // "ee", "ah"
        let n = 96000;
        let g = gate(&[(0, 20000), (24000, 44000), (48000, 68000), (72000, 92000)], n);
        let inst: Vec<f32> = (0..n).map(|i| if i >= 72000 { 1.0 + 2.0 / 256.0 } else { 1.0 }).collect();
        let hz = vec![100.0; n];
        let o = run(&mut says(&[1, 0, 5], &[]), SR, &[Some(&g), None, Some(&hz), Some(&inst), None], n, 1).remove(0);
        let open = |at: usize| mag(&o[at..at + 9600], SR, 700.0) > mag(&o[at..at + 9600], SR, 300.0);
        assert!(!open(9600) && open(24000 + 9600) && !open(48000 + 9600) && open(72000 + 9600));
    }

    #[test]
    fn bounded_for_every_sound_every_text_and_every_setting() {
        let mut d = says(&[], &[(P_LEVEL, 1.0)]);
        let n = 128 * 60;
        let mut rng = 7u32;
        let mut rnd = || {
            rng = rng.wrapping_mul(1664525).wrapping_add(1013904223);
            (rng >> 8) as f32 / (1 << 24) as f32
        };
        for round in 0..60 {
            let codes: Vec<u8> = (0..40).map(|_| (rnd() * 42.0) as u8 + if rnd() < 0.2 { 64 } else { 0 }).collect();
            d.set_param(P_COUNT, codes.len() as f32);
            codes.iter().enumerate().for_each(|(i, c)| d.set_param(P_CODES + i, *c as f32));
            for (p, lo, hi) in [(P_MODE, 0.0, 1.0), (P_PICK, 0.0, 1.0), (P_FROM, 0.0, 1.0), (P_SPEED, 0.25, 4.0), (P_SIZE, -12.0, 12.0), (P_BREATH, 0.0, 1.0), (P_BUZZ, 0.0, 1.0), (P_VIBRATO, 0.0, 2.0), (P_ENDING, 0.0, 1.0), (P_START, 0.0, 1.0)] {
                d.set_param(p, lo + (hi - lo) * rnd());
            }
            let g: Vec<f32> = (0..n).map(|i| if (i / 1500) % 2 == round % 2 { 1.0 } else { 0.0 }).collect();
            let hz = vec![30.0 + 900.0 * rnd(); n];
            let o = run_with(&mut d, &ctx(SR), &[Some(&g), None, Some(&hz), None, None], n, 1, |_, _| {}).remove(0);
            let peak = o.iter().fold(0.0f32, |m, v| m.max(v.abs()));
            assert!(o.iter().all(|v| v.is_finite()) && peak < 6.0, "round {round}: {peak}");
        }
    }
}
