//! Input features are constructed before the target bit is revealed.
use ncm::{rng::Rng, F};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Task {
    Transition(u32),
    MinT1,
    MaxT1,
    Min,
    Max,
    Balance,
    MinBalance,
    MaxBalance,
    Count,
    Group(u8, u8), // first bit, length
    Bit(u8),
    Retry,
}

impl Task {
    pub fn target(self, byte: u8) -> F {
        match self {
            // Each differing pair counts once, in either direction, including wraparound.
            Self::Transition(k) => (byte ^ byte.rotate_left(k)).count_ones() as F / 8.,
            Self::MinT1 | Self::MaxT1 => Self::Transition(1).target(byte),
            Self::Balance | Self::MinBalance | Self::MaxBalance => {
                // A is the left nibble in binary notation, regardless of execution order.
                let a = (byte >> 4).count_ones() as F;
                let b = (byte & 0x0f).count_ones() as F;
                (a - b + 4.) / 8.
            }
            Self::Count | Self::Min | Self::Max => byte.count_ones() as F / 8.,
            Self::Group(start, len) => {
                ((byte >> start) & ((1 << len) - 1)).count_ones() as F / len as F
            }
            Self::Bit(k) => ((byte >> k) & 1) as F,
            Self::Retry => unreachable!("a retry is supervised by improvement, not a byte"),
        }
    }

    /// Number of count units represented by a full-scale prediction.
    pub(super) fn scale(self) -> F {
        match self {
            Self::Transition(_)
            | Self::MinT1
            | Self::MaxT1
            | Self::Count
            | Self::Min
            | Self::Max
            | Self::Balance
            | Self::MinBalance
            | Self::MaxBalance => 8.,
            Self::Group(_, len) => len as F,
            Self::Bit(_) | Self::Retry => 1.,
        }
    }

    fn rounded_count(self, prediction: F) -> F {
        let count = prediction * self.scale();
        match self {
            // Every rise has a matching fall in a circular sequence.
            Self::Transition(_) | Self::MinT1 | Self::MaxT1 => (count / 2.).round() * 2.,
            _ => count.round(),
        }
    }

    pub(super) fn is_bound(self) -> bool {
        matches!(
            self,
            Self::Min | Self::Max | Self::MinT1 | Self::MaxT1 | Self::MinBalance | Self::MaxBalance
        )
    }

    /// Weight on squared error for an emitted bound, shared with the KPI report.
    pub(super) fn bound_weight(self, error: F) -> F {
        match self {
            Self::Min | Self::MinT1 | Self::MinBalance if error < 0. => 4.,
            Self::Max | Self::MaxT1 | Self::MaxBalance if error > 0. => 4.,
            _ => 1.,
        }
    }

    /// d(loss)/d(logit). Min and Max use the simulator's asymmetric
    /// squared error. Other positions use binary cross-entropy.
    pub fn grad(self, p: F, target: F) -> F {
        let d = p - target;
        if self.is_bound() {
            2. * self.bound_weight(d) * d * p * (1. - p)
        } else {
            d
        }
    }
}

pub const FLOAT_STREAM: u32 = 1 << 16;
const MIN_T1: u32 = 1 << 17;
const MAX_T1: u32 = 1 << 18;
const BALANCE: u32 = 1 << 19;
const MIN_BALANCE: u32 = 1 << 20;
const MAX_BALANCE: u32 = 1 << 21;
const OPTIONAL_COUNTS: usize = 4 + 1 + 6; // T1–T4, balance and six bounds
pub const MAX_AUX: usize = OPTIONAL_COUNTS + 4; // split counts
pub const MAX_ITEMS: usize = OPTIONAL_COUNTS + 1 + 8; // Count and eight bits

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum ExtraOrder {
    Disabled,
    Pool(usize),
    Reshuffle,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum BitOrder {
    Ascending,
    EitherDirection,
    Seeded,
    Reshuffle,
}

pub struct Layout {
    pub float_stream: bool,
    /// Indices into the canonical tasks and metrics, in execution order.
    pub order: Vec<usize>,
    pub tasks: Vec<Task>,
    /// Canonical Min and Max slots, in T1, ones, balance order when enabled.
    pub intervals: Vec<(usize, usize)>,
    /// Input ID for each task in display order, followed by optional Retry.
    pub positions: Vec<usize>,
    pub aux: usize,
    pub retry: bool,
    pub split: bool,
}

impl Layout {
    pub fn new(flags: u32, shuffle: bool, seed: u64) -> Self {
        use Task::*;
        // Bit 8 enables split counts. Bits 9..15 choose one child at
        // each of the seven internal nodes of the binary partition.
        let split = flags & 256 != 0;
        let side = |node: u8| ((flags >> (9 + node)) & 1) as u8;
        let mut tasks: Vec<_> = [
            (1, Transition(1)),
            (2, Transition(2)),
            (4, Transition(3)),
            (8, Transition(4)),
            (MIN_T1, MinT1),
            (MAX_T1, MaxT1),
            (16, Min),
            (32, Max),
            (BALANCE, Balance),
            (MIN_BALANCE, MinBalance),
            (MAX_BALANCE, MaxBalance),
            (64, Count),
        ]
        .into_iter()
        .filter_map(|(mask, task)| (flags & mask != 0 && !(split && task == Count)).then_some(task))
        .collect();
        if split {
            tasks.extend([
                Count,
                Group(4 * side(0), 4),
                Group(2 * side(1), 2),
                Group(4 + 2 * side(2), 2),
            ]);
        }
        let aux = tasks.len();
        let slot = |task| tasks.iter().position(|&t| t == task);
        let intervals = [(MinT1, MaxT1), (Min, Max), (MinBalance, MaxBalance)]
            .into_iter()
            .filter_map(|(min, max)| Some((slot(min)?, slot(max)?)))
            .collect();
        if split {
            tasks.extend((0..4).map(|pair| Bit(2 * pair + side(3 + pair))));
        } else {
            tasks.extend((0..8).map(Bit));
        }
        let retry = flags & 128 != 0;
        let mut positions: Vec<_> = (0..tasks.len() + retry as usize).collect();
        if shuffle {
            // Separate seeds keep the bit order stable when extras change.
            // Retry is a separate control and keeps its final ID.
            let (high, bits) = positions[..tasks.len()].split_at_mut(aux);
            for (group, group_seed) in [(high, seed ^ 23), (bits, seed)] {
                let mut rng = Rng::new(group_seed);
                for i in (1..group.len()).rev() {
                    group.swap(i, rng.below(i + 1));
                }
            }
        }
        let float_stream = flags & FLOAT_STREAM != 0;
        let mut order: Vec<_> = (0..tasks.len()).collect();
        if float_stream && shuffle {
            // The seeded permutation assigns execution steps to tasks.
            // Keep each task's original input ID as it moves between steps.
            order.sort_unstable_by_key(|&i| positions[i]);
            for (id, position) in positions.iter_mut().enumerate() {
                *position = id;
            }
        }
        Self {
            float_stream,
            order,
            tasks,
            intervals,
            positions,
            aux,
            retry,
            split,
        }
    }

    /// The first choice is the model's seeded order. Keep the same choices
    /// when the pool grows, and cap it at the number of possible permutations.
    pub(super) fn extra_orders(&self, seed: u64) -> Vec<Vec<usize>> {
        let mut pool = vec![self.order[..self.aux].to_vec()];
        let limit = match self.aux {
            0 | 1 => 1,
            2 => 2,
            _ => 4,
        };
        let mut rng = Rng::new(seed ^ 47);
        while pool.len() < limit {
            let mut next = pool[0].clone();
            for i in (1..next.len()).rev() {
                next.swap(i, rng.below(i + 1));
            }
            if !pool.contains(&next) {
                pool.push(next);
            }
        }
        pool
    }

    /// Enumerate Fisher–Yates choices in a seeded, scrambled order. Each swap
    /// consumes one digit of the visit number (radices n, n-1, ..., 2).
    /// The random offset depends only on the excerpt and preceding choices,
    /// so the first digit that differs always produces a different swap.
    /// Only groups set to Reshuffle participate in the permutation cycle.
    pub(super) fn chunk_order(
        &self,
        seed: u64,
        start: usize,
        mut visit: u64,
        shuffle_extras: bool,
        shuffle_bits: bool,
    ) -> Vec<usize> {
        let mut order = self.order.clone();
        let (high, bits) = order.split_at_mut(self.aux);
        let mut rng = Rng::new(seed ^ 43);
        rng = Rng::new(rng.next_u64() ^ start as u64);
        for (group, enabled) in [(bits, shuffle_bits), (high, shuffle_extras)] {
            if !enabled {
                continue;
            }
            for n in (2..=group.len()).rev() {
                let digit = (visit % n as u64) as usize;
                visit /= n as u64;
                let choice = (rng.below(n) + digit) % n;
                group.swap(n - 1, choice);
                rng = Rng::new(rng.next_u64() ^ choice as u64);
            }
        }
        order
    }

    /// Recover the missing member of a pair using only the model's estimates
    /// and the chosen binary output. Keep fractional counts until the last step.
    pub fn partner(&self, hints: &[F], k: u8, chosen: u8) -> u8 {
        (self.pair_count(hints, k) - chosen as F >= 0.5) as u8
    }

    pub(super) fn pair_count(&self, hints: &[F], k: u8) -> F {
        let base = self.aux - 4;
        let child = |index: usize, parent: F| {
            let Task::Group(start, len) = self.tasks[base + index] else {
                unreachable!()
            };
            let count = hints[base + index] * len as F;
            if (start..start + len).contains(&k) {
                count
            } else {
                parent - count
            }
        };
        let half = child(1, hints[base] * 8.);
        child(2 + (k / 4) as usize, half)
    }

    /// Commit a completed pair together, always in low-to-high bit order.
    pub fn feedback_bits(&self, k: u8) -> std::ops::RangeInclusive<u8> {
        if self.split {
            (k & !1)..=(k | 1)
        } else {
            k..=k
        }
    }
}

/// Each five consecutive updates in a cycle use all rates exactly once.
/// Keep the permutation independent of chunk selection and per-bit noise.
pub struct NoiseCycle {
    rng: Rng,
    rates: [F; 5],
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

    pub fn next_rate(&mut self) -> F {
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
#[derive(Clone)]
pub struct FeedbackNoise {
    rng: Rng,
    pub rate: F,
}

impl FeedbackNoise {
    pub fn new(seed: u64, rate: F) -> Self {
        Self {
            rng: Rng::new(seed),
            rate,
        }
    }

    /// Replace a selected scalar with the same task computed on a random byte.
    pub fn scalar(&mut self, task: Task, value: F) -> F {
        let selected = self.rng.uniform() < self.rate;
        let byte = (self.rng.next_u32() >> 24) as u8;
        if selected {
            task.target(byte)
        } else {
            value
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

/// History only. Targets, written bits and auxiliary values stay independent.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BitFeedback {
    /// True bit during training, sampled bit during generation.
    Original,
    Probability,
    Rounded,
}

impl BitFeedback {
    pub(crate) fn value(self, task: Task, original: F, logit: F) -> F {
        if !matches!(task, Task::Bit(_)) {
            return original;
        }
        match self {
            Self::Original => original,
            Self::Probability => sigmoid(logit),
            Self::Rounded => sigmoid(logit).round(),
        }
    }
}

#[derive(Default, Clone, Copy, Debug, PartialEq)]
pub struct History {
    /// Most recent scalar first. Centered so empty history contributes zero.
    pub floats: [F; MAX_ITEMS],
    pub recent: u8,
    pub prefix: u8,
}

impl History {
    pub fn push_float(&mut self, value: F) {
        self.floats.copy_within(..MAX_ITEMS - 1, 1);
        self.floats[0] = 2. * value - 1.;
    }

    pub fn feed(
        &mut self,
        layout: &Layout,
        byte: u8,
        task: Task,
        value: F,
        noise: &mut FeedbackNoise,
    ) {
        if layout.float_stream {
            self.push_float(noise.scalar(task, value));
        } else if let Task::Bit(k) = task {
            self.observe(layout, byte, k, noise);
        }
    }

    pub fn observe(&mut self, layout: &Layout, byte: u8, k: u8, noise: &mut FeedbackNoise) {
        for j in layout.feedback_bits(k) {
            self.push(noise.apply((byte >> j) & 1), j);
        }
    }

    pub fn push(&mut self, bit: u8, k: u8) {
        self.recent = (self.recent << 1) | bit;
        self.prefix |= bit << k;
        if k == 7 {
            self.prefix = 0;
        }
    }
}

pub fn sigmoid(z: F) -> F {
    1. / (1. + (-z).exp())
}

pub const LIMIT: usize = 3;

pub fn gate_target(old: F, new: F, target: F, attempt: usize) -> (F, F) {
    let gain = (old - target).powi(2) - (new - target).powi(2);
    let scale = gain.abs() + 0.02 * attempt as F;
    (gain.max(0.) / scale, scale)
}

#[derive(Default)]
pub struct Misses {
    pub count: usize,
    pub distance: F,
    pub penalty: F,
}

#[derive(Default)]
pub struct Interval {
    pub width_sum: F,
    pub covered: usize,
}

#[derive(Default)]
pub struct Stats {
    pub full_bytes: usize,
    pub bits: usize,
    pub correct: usize,
    pub inferred_correct: usize,
    pub loss: F,
    pub errors: [F; MAX_AUX],
    /// For each auxiliary count, predictions below and above target after rounding.
    pub rounded_misses: [[usize; 2]; MAX_AUX],
    /// Canonical output index × undershoot, overshoot. Exact predictions add no loss.
    pub bounds: [[Misses; 2]; MAX_AUX],
    pub intervals: [Interval; 3],
    pub retries: usize,
    pub random: usize,
}

impl Stats {
    pub(super) fn record_intervals(&mut self, layout: &Layout, byte: u8, hints: &[F]) {
        for (&(i, j), interval) in layout.intervals.iter().zip(&mut self.intervals) {
            let (a, b) = (hints[i], hints[j]);
            let task = layout.tasks[i];
            let target = task.target(byte);
            interval.width_sum += (a - b).abs() * task.scale();
            interval.covered += (a.min(b) <= target && target <= a.max(b)) as usize;
        }
    }

    pub fn record(&mut self, layout: &Layout, i: usize, logit: F, byte: u8, hints: &[F]) {
        let target = layout.tasks[i].target(byte);
        if let Task::Bit(k) = layout.tasks[i] {
            let predicted = (logit > 0.) as u8;
            self.bits += 1;
            self.correct += (predicted == target as u8) as usize;
            self.loss += logit.max(0.) - target * logit + (-logit.abs()).exp().ln_1p();
            if layout.split {
                let inferred = layout.partner(hints, k, predicted);
                let hit = (inferred == ((byte >> (k ^ 1)) & 1)) as usize;
                self.bits += 1;
                self.correct += hit;
                self.inferred_correct += hit;
            }
        } else {
            let task = layout.tasks[i];
            let prediction = sigmoid(logit);
            let error = prediction - target;
            let rounded = task.rounded_count(prediction);
            let actual = target * task.scale();
            if rounded != actual {
                self.rounded_misses[i][(rounded > actual) as usize] += 1;
            }
            self.errors[i] += error.abs();
            if task.is_bound() && error != 0. {
                let misses = &mut self.bounds[i][(error > 0.) as usize];
                misses.count += 1;
                misses.distance += task.scale() * error.abs();
                misses.penalty += task.bound_weight(error) * error * error;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn intervals_use_unrounded_predictions_in_either_order() {
        let flags = MIN_T1 | MAX_T1 | 16 | 32 | MIN_BALANCE | MAX_BALANCE;
        let layout = Layout::new(FLOAT_STREAM | flags, true, 42);
        let mut stats = Stats::default();
        // 0x33 has four transitions, four ones and zero balance, all normalized to 0.5.
        stats.record_intervals(&layout, 0x33, &[0.625, 0.375, 0.5, 0.5, 0.51, 0.54]);
        stats.record_intervals(&layout, 0x33, &[0.75, 0.5, 0.125, 0.25, 0.5, 0.625]);
        let [t1, ones, balance] = stats.intervals;
        assert_eq!((t1.width_sum, t1.covered), (4., 2));
        assert_eq!((ones.width_sum, ones.covered), (1., 1));
        assert_eq!(balance.covered, 1);
        assert!((balance.width_sum - 1.24).abs() < 1e-6);
        let sparse = Layout::new(MIN_T1 | 32 | MIN_BALANCE | MAX_BALANCE, false, 42);
        assert_eq!(sparse.intervals, [(2, 3)]);
    }

    #[test]
    fn rounded_counts_use_the_output_scale() {
        let layout = Layout::new(0x141, false, 42);
        let mut stats = Stats::default();
        for i in 0..layout.aux {
            // sigmoid(0.5) ≈ 0.622. Alternating bits give T1=8 and half the bits set.
            stats.record(&layout, i, 0.5, 0x55, &[]);
        }
        assert_eq!(stats.rounded_misses[0], [1, 0]); // 4 of 8 transitions
        assert_eq!(stats.rounded_misses[1], [0, 1]); // 5 vs 4 ones
        assert_eq!(stats.rounded_misses[2], [0, 0]); // 2 of 4
        assert_eq!(stats.rounded_misses[3], [0, 0]); // 1 of 2
        let single = Layout::new(1, false, 42);
        stats.record(&single, 0, 0., 0xff, &[]);
        assert_eq!(stats.rounded_misses[0], [1, 1]);
    }

    #[test]
    fn balance_uses_left_minus_right_and_asymmetric_bounds() {
        let flags = BALANCE | MIN_BALANCE | MAX_BALANCE;
        let layout = Layout::new(FLOAT_STREAM | flags, true, 42);
        let tasks = [Task::Balance, Task::MinBalance, Task::MaxBalance];
        assert_eq!(&layout.tasks[..layout.aux], &tasks);
        for byte in 0..=255u8 {
            let difference = (0..8)
                .filter(|i| byte & (1 << i) != 0)
                .map(|i| if i >= 4 { 1 } else { -1 })
                .sum::<i32>();
            for task in tasks {
                assert_eq!(task.target(byte) * 8. - 4., difference as F);
                assert_eq!(task.grad(0.5, 0.5), 0.);
            }
        }
        assert_eq!(Task::Balance.target(0xf0), 1.);
        assert_eq!(Task::Balance.target(0x0f), 0.);
        let mut stats = Stats::default();
        for (i, task) in tasks.into_iter().enumerate() {
            // Predict a tie against differences +1, 0 and −1.
            for byte in [0x10, 0x11, 0x01] {
                stats.record(&layout, i, 0., byte, &[]);
            }
            assert_eq!(stats.rounded_misses[i], [1, 1]);
            assert_eq!(stats.errors[i], 0.25);
            if task == Task::Balance {
                assert!(!task.is_bound());
                continue;
            }
            let [under, over] = &stats.bounds[i];
            assert_eq!((under.count, over.count), (1, 1));
            assert_eq!((under.distance, over.distance), (1., 1.));
            let (low, high) = if task == Task::MinBalance {
                (4., 1.)
            } else {
                (1., 4.)
            };
            assert_eq!(under.penalty, low / 64.);
            assert_eq!(over.penalty, high / 64.);
            assert_eq!(task.grad(0.5, 0.625), -low / 16.);
            assert_eq!(task.grad(0.5, 0.375), high / 16.);
        }
    }

    #[test]
    fn t1_bounds_share_the_target_and_reverse_the_penalty() {
        let layout = Layout::new(FLOAT_STREAM | MIN_T1 | MAX_T1, true, 42);
        assert_eq!(&layout.tasks[..layout.aux], &[Task::MinT1, Task::MaxT1]);
        for byte in 0..=255 {
            for task in [Task::MinT1, Task::MaxT1] {
                assert_eq!(task.target(byte), Task::Transition(1).target(byte));
            }
        }
        let mut stats = Stats::default();
        for (i, task) in [Task::MinT1, Task::MaxT1].into_iter().enumerate() {
            assert_eq!(task.grad(0.5, 0.5), 0.);
            // Predict four transitions against six, four and two.
            for byte in [0b00010101, 0b00000101, 0b00000001] {
                stats.record(&layout, i, 0., byte, &[]);
            }
            let [under, over] = &stats.bounds[i];
            assert_eq!((under.count, over.count), (1, 1));
            assert_eq!((under.distance, over.distance), (2., 2.));
            let (low, high) = if i == 0 { (4., 1.) } else { (1., 4.) };
            assert_eq!(under.penalty, low / 16.);
            assert_eq!(over.penalty, high / 16.);
            assert_eq!(task.grad(0.5, 0.75), -low / 8.);
            assert_eq!(task.grad(0.5, 0.25), high / 8.);
        }
    }

    #[test]
    fn bound_reports_separate_directions_and_ignore_exact_hits() {
        let layout = Layout::new(FLOAT_STREAM | 48, true, 42);
        let mut stats = Stats::default();
        for i in 0..2 {
            // A prediction of four ones against five, four, then three ones.
            for byte in [31, 15, 7] {
                stats.record(&layout, i, 0., byte, &[]);
            }
            let [under, over] = &stats.bounds[i];
            assert_eq!((under.count, over.count), (1, 1));
            assert_eq!((under.distance, over.distance), (1., 1.));
            assert_eq!(under.penalty, if i == 0 { 4. } else { 1. } / 64.);
            assert_eq!(over.penalty, if i == 0 { 1. } else { 4. } / 64.);
            assert_eq!(stats.errors[i], 0.25);
        }
    }
}
