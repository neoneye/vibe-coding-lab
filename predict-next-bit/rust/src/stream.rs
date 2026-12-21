//! Input features are constructed before the target bit is revealed.
use ncm::rng::Rng;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Task {
    Transition(u32),
    Min,
    Max,
    Count,
    Bit(u8),
    Retry,
}

impl Task {
    pub fn target(self, byte: u8) -> f32 {
        match self {
            Self::Transition(k) => (byte ^ byte.rotate_left(k)).count_ones() as f32 / 8.,
            Self::Count | Self::Min | Self::Max => byte.count_ones() as f32 / 8.,
            Self::Bit(k) => ((byte >> k) & 1) as f32,
            Self::Retry => unreachable!("a retry is supervised by improvement, not a byte"),
        }
    }

    /// d(loss)/d(logit). Min and Max use the simulator's asymmetric
    /// squared error. Other positions use binary cross-entropy.
    pub fn grad(self, p: f32, target: f32) -> f32 {
        let d = p - target;
        match self {
            Self::Min | Self::Max => {
                let costly = if self == Self::Min { d < 0. } else { d > 0. };
                (if costly { 8. } else { 2. }) * d * p * (1. - p)
            }
            _ => d,
        }
    }
}

pub struct Layout {
    pub tasks: Vec<Task>,
    pub positions: Vec<usize>,
    pub aux: usize,
    pub retry: bool,
}

impl Layout {
    pub fn new(flags: u32, shuffle: bool, seed: u64) -> Self {
        use Task::*;
        let mut tasks: Vec<_> = [
            Transition(1),
            Transition(2),
            Transition(3),
            Transition(4),
            Min,
            Max,
            Count,
        ]
        .into_iter()
        .enumerate()
        .filter(|(i, _)| flags & (1 << i) != 0)
        .map(|(_, t)| t)
        .collect();
        let aux = tasks.len();
        tasks.extend((0..8).map(Bit));
        let retry = flags & 128 != 0;
        let mut positions: Vec<_> = (0..tasks.len() + retry as usize).collect();
        if shuffle {
            let mut rng = Rng::new(seed);
            for i in (1..positions.len()).rev() {
                positions.swap(i, rng.below(i + 1));
            }
        }
        Self {
            tasks,
            positions,
            aux,
            retry,
        }
    }
}

/// Each five consecutive updates in a cycle use all rates exactly once.
/// Keep the permutation independent of chunk selection and per-bit noise.
pub struct NoiseCycle {
    rng: Rng,
    rates: [f32; 5],
    remaining: usize,
}

impl NoiseCycle {
    pub fn new(seed: u64) -> Self {
        Self {
            rng: Rng::new(seed),
            rates: [0.01, 0.02, 0.04, 0.08, 0.16],
            remaining: 0,
        }
    }

    pub fn next_rate(&mut self) -> f32 {
        if self.remaining == 0 {
            self.remaining = self.rates.len();
        }
        let i = self.rng.below(self.remaining);
        self.remaining -= 1;
        self.rates.swap(i, self.remaining);
        self.rates[self.remaining]
    }
}

/// Randomize a bit once as it enters history. A separate stream keeps the
/// noise pattern independent of model, retries, chunk selection and sampling.
pub struct FeedbackNoise {
    rng: Rng,
    pub rate: f32,
}

impl FeedbackNoise {
    pub fn new(seed: u64, rate: f32) -> Self {
        Self {
            rng: Rng::new(seed),
            rate,
        }
    }

    pub fn apply(&mut self, bit: u8) -> u8 {
        // Fixed draws per bit also keep the sequence aligned across rate changes.
        let selected = self.rng.uniform() < self.rate;
        let replacement = (self.rng.next_u32() >> 31) as u8;
        if selected {
            replacement
        } else {
            bit
        }
    }
}

#[derive(Default, Clone, Copy, Debug, PartialEq)]
pub struct History {
    pub recent: u8,
    pub prefix: u8,
}

impl History {
    pub fn push(&mut self, bit: u8, k: u8) {
        self.recent = (self.recent << 1) | bit;
        self.prefix |= bit << k;
        if k == 7 {
            self.prefix = 0;
        }
    }
}

pub fn sigmoid(z: f32) -> f32 {
    1. / (1. + (-z).exp())
}

pub const LIMIT: usize = 3;

pub fn gate_target(old: f32, new: f32, target: f32, attempt: usize) -> (f32, f32) {
    let gain = (old - target).powi(2) - (new - target).powi(2);
    let scale = gain.abs() + 0.02 * attempt as f32;
    (gain.max(0.) / scale, scale)
}

#[derive(Default)]
pub struct Stats {
    pub bits: usize,
    pub correct: usize,
    pub loss: f32,
    pub errors: [f32; 7],
    pub retries: usize,
    pub random: usize,
}

impl Stats {
    pub fn record(&mut self, layout: &Layout, i: usize, logit: f32, target: f32) {
        if i < layout.aux {
            self.errors[i] += (sigmoid(logit) - target).abs();
        } else {
            self.bits += 1;
            self.correct += ((logit > 0.) == (target > 0.)) as usize;
            self.loss += logit.max(0.) - target * logit + (-logit.abs()).exp().ln_1p();
        }
    }
}
