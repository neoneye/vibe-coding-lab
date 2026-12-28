mod alphabet;
mod concept;
mod forward;
mod rotary;
mod stream;
mod transformer;
#[cfg(target_arch = "wasm32")]
mod wasm;
use forward::Forward;
use ncm::{
    param::{clip_grad_norm, count, zero_grad, AdamW, Param, Params},
    rng::Rng,
    F,
};
use std::collections::HashMap;
use stream::{sigmoid, FeedbackNoise, History, NoiseCycle};
pub use stream::{BitFeedback, BitOrder, ExtraOrder, Layout, Stats, Task, FLOAT_STREAM};
use transformer::Transformer;

const MAX_WIDTH: usize = 96;
const MAX_BYTES: usize = 32;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Architecture {
    Forward,
    Transformer,
    Looped,
    Ncm,
}

#[derive(Clone, Copy)]
pub struct Config {
    pub arch: Architecture,
    pub width: usize,
    pub depth: usize,
    pub bytes: usize,
    pub threshold: F,
    pub memory_rate: F,
    pub heads: usize,
    pub rope_2d: bool,
    pub weight_decay: F,
    pub seed: u64,
    pub flags: u32,
    pub shuffle: bool,
    pub extra_order: ExtraOrder,
    pub bit_order: BitOrder,
    pub explore: F,
    pub training_feedback: BitFeedback,
    pub predicted_counts: bool,
    pub generation_feedback: BitFeedback,
    pub training_noise: F,
    pub cycle_noise: bool,
    pub random_padding: bool,
    pub generation_noise: F,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            arch: Architecture::Transformer,
            width: 32,
            depth: 2,
            bytes: 16,
            threshold: 2.5,
            memory_rate: 0.3,
            heads: 2,
            rope_2d: false,
            weight_decay: 0.01,
            seed: 42,
            flags: 0,
            shuffle: true,
            extra_order: ExtraOrder::Pool(1),
            bit_order: BitOrder::Seeded,
            explore: 0.1,
            training_feedback: BitFeedback::Original,
            predicted_counts: false,
            generation_feedback: BitFeedback::Original,
            training_noise: 0.05,
            cycle_noise: false,
            random_padding: false,
            generation_noise: 0.,
        }
    }
}

/// A short first byte is never represented by a zero-padded training target.
/// Complete bytes share one execution order for the whole training pass.
struct Chunk<'a> {
    complete: &'a [u8],
    order: &'a [usize],
    partial: u8,
    keep: u8,
    first_order: Vec<usize>,
}

impl<'a> Chunk<'a> {
    fn new(bytes: &'a [u8], layout: &Layout, keep: u8, order: &'a [usize]) -> Self {
        let mut chunk = Self {
            complete: bytes,
            order,
            partial: 0,
            keep,
            first_order: Vec::new(),
        };
        if keep < 8 {
            chunk.partial = bytes[0] & ((1 << keep) - 1);
            chunk.complete = &bytes[1..];
            if !layout.split {
                chunk.first_order.extend(
                    order
                        .iter()
                        .copied()
                        .filter(|&i| matches!(layout.tasks[i], Task::Bit(k) if k < keep)),
                );
            }
        }
        chunk
    }

    fn examples(&self) -> impl Iterator<Item = (u8, &[usize])> {
        let first =
            (!self.first_order.is_empty()).then_some((self.partial, self.first_order.as_slice()));
        first
            .into_iter()
            .chain(self.complete.iter().map(|&byte| (byte, self.order)))
    }

    /// Split mode has no independent output for every bit. Use the retained bits
    /// as context only, without inventing a missing partner or whole-byte counts.
    fn prime(
        &self,
        layout: &Layout,
        noise: &mut FeedbackNoise,
        mut step: impl FnMut(History, usize),
    ) -> History {
        let mut h = History::default();
        if layout.split && self.keep < 8 {
            for k in 0..self.keep {
                step(h, layout.aux + (k / 2) as usize);
                let bit = noise.apply((self.partial >> k) & 1);
                if layout.float_stream {
                    h.push_float(bit as F);
                } else {
                    h.push(bit, k);
                }
            }
            h.prefix = 0;
        }
        h
    }
}

struct Training<'a> {
    stats: &'a mut Stats,
    feedback: BitFeedback,
    predicted_counts: bool,
    target: F,
    scale: F,
    rng: &'a mut Rng,
    explore: F,
}

impl Training<'_> {
    fn feedback_value(&self, task: Task, z: F) -> F {
        if self.predicted_counts && !matches!(task, Task::Bit(_)) {
            sigmoid(z)
        } else {
            self.feedback.value(task, self.target, z)
        }
    }

    /// Keep predictions in canonical slots regardless of the order within each group.
    fn byte(
        &mut self,
        layout: &Layout,
        byte: u8,
        order: &[usize],
        mut predict: impl FnMut(&mut Self, usize, &[F]) -> F,
    ) {
        let mut logits = [0.; stream::MAX_ITEMS];
        let mut hints = [0.; stream::MAX_AUX];
        for &i in order {
            self.target = layout.tasks[i].target(byte);
            let known = if layout.float_stream || order.len() != layout.tasks.len() {
                0
            } else {
                i.min(layout.aux)
            };
            logits[i] = predict(self, i, &hints[..known]);
            if i < layout.aux {
                hints[i] = sigmoid(logits[i]);
            }
        }
        for &i in order {
            self.stats.record(layout, i, logits[i], byte, &hints);
        }
        if order.len() == layout.tasks.len() {
            self.stats.record_intervals(layout, byte, &hints);
        }
    }

    fn accept(&mut self, again: bool) -> bool {
        if !again && self.rng.uniform() >= self.explore {
            return false;
        }
        self.stats.random += (!again) as usize;
        self.stats.retries += 1;
        true
    }
}

enum Model {
    Forward(Forward),
    Attention(Box<Transformer>),
    Concept(Box<concept::Concept>),
}
impl Model {
    fn new(layout: &Layout, c: &Config) -> Self {
        let mut rng = Rng::new(c.seed);
        match c.arch {
            Architecture::Forward => Self::Forward(Forward::new(layout, c, &mut rng)),
            Architecture::Ncm => {
                Self::Concept(Box::new(concept::Concept::new(layout, c, &mut rng)))
            }
            _ => Self::Attention(Box::new(Transformer::new(layout, c, &mut rng))),
        }
    }

    fn params(&mut self) -> &mut dyn Params {
        match self {
            Self::Forward(m) => m,
            Self::Attention(m) => m.as_mut(),
            Self::Concept(m) => m.as_mut(),
        }
    }
}

#[derive(Clone, Default)]
struct Context {
    plan: concept::Plan,
    h: History,
    memory: Vec<F>,
    caches: transformer::DecoderCache,
}

// A compact copy lets the existing clipping and AdamW code operate on just
// the selected weights. Frozen weights and both of their moments stay intact.
struct Selection {
    indices: Vec<Vec<usize>>,
    tensors: Vec<Param>,
}

impl Selection {
    fn new(model: &mut dyn Params, mut mask: &[u8], group: u8) -> Self {
        let mut indices = Vec::new();
        let mut tensors = Vec::new();
        model.visit(&mut |p| {
            let (flags, rest) = mask.split_at(p.w.len());
            mask = rest;
            let active: Vec<_> = (0..flags.len()).filter(|&i| flags[i] == group).collect();
            tensors.push(Param::from_vec(vec![0.; active.len()], p.decay));
            indices.push(active);
        });
        Self { indices, tensors }
    }

    fn step(&mut self, model: &mut dyn Params, optimizer: &mut AdamW, lr: F) -> bool {
        let mut parts = self.indices.iter().zip(&mut self.tensors);
        model.visit(&mut |p| {
            let (indices, t) = parts.next().unwrap();
            for (j, &i) in indices.iter().enumerate() {
                t.w[j] = p.w[i];
                t.g[j] = p.g[i];
                t.m[j] = p.m[i];
                t.v[j] = p.v[i];
            }
        });
        if !clip_grad_norm(&mut self.tensors, 1.).is_finite() {
            return false;
        }
        optimizer.step(&mut self.tensors, lr);
        let mut parts = self.indices.iter().zip(&self.tensors);
        model.visit(&mut |p| {
            let (indices, t) = parts.next().unwrap();
            for (j, &i) in indices.iter().enumerate() {
                p.w[i] = t.w[j];
                p.m[i] = t.m[j];
                p.v[i] = t.v[j];
            }
        });
        true
    }
}

struct TrainingMask {
    primary: Selection,
    secondary: Option<Selection>,
    start: u32,
    phase_steps: u32,
}

impl TrainingMask {
    fn active(&mut self, step: u32) -> &mut Selection {
        if let Some(secondary) = &mut self.secondary {
            if (step - self.start) / self.phase_steps % 2 == 1 {
                return secondary;
            }
        }
        &mut self.primary
    }
}

pub struct Session {
    model: Model,
    optimizer: AdamW,
    selection: Option<TrainingMask>,
    pub layout: Layout,
    pub params: usize,
    config: Config,
    corpus: Vec<u8>,
    alphabet: Vec<u8>,
    chunks: Rng,
    // Only visited excerpts need a counter. Generation always uses layout.order.
    visits: HashMap<(usize, usize, bool, bool), u64>,
    extra_orders: Vec<Vec<usize>>,
    extra_rng: Rng,
    direction_rng: Rng,
    padding: Rng,
    retry_rng: Rng,
    noise: FeedbackNoise,
    cycle: NoiseCycle,
}

impl Session {
    fn validate(c: Config) -> Result<(), &'static str> {
        if c.random_padding && c.bytes < 2 {
            return Err("Random padding needs at least two bytes per chunk.");
        }
        let max_depth = match c.arch {
            Architecture::Forward => 16,
            Architecture::Transformer | Architecture::Looped | Architecture::Ncm => 6,
        };
        if !(8..=MAX_WIDTH).contains(&c.width)
            || !c.width.is_multiple_of(4)
            || !(1..=max_depth).contains(&c.depth)
            || !(1..=MAX_BYTES).contains(&c.bytes)
            || !(0.0..=1.0).contains(&c.explore)
            || !(0.0..=1.0).contains(&c.training_noise)
            || !(0.0..=1.0).contains(&c.generation_noise)
        {
            return Err("Check training data, dimensions, retry rate or noise rate.");
        }
        if c.arch == Architecture::Forward {
            if !(0.001..=100.).contains(&c.threshold) || !(0.0..=1.0).contains(&c.memory_rate) {
                return Err("Check the goodness threshold and memory rate.");
            }
        } else if !(1..=c.width / 2).contains(&c.heads)
            || !c.width.is_multiple_of(2 * c.heads)
            || !(0.0..=1.0).contains(&c.weight_decay)
        {
            return Err("Each head needs an even width. Weight decay must be between 0 and 1.");
        }
        if c.rope_2d && (c.arch != Architecture::Looped || c.width / c.heads < 4) {
            return Err(
                "2D RoPE needs a Looped Transformer with at least four dimensions per head.",
            );
        }
        Ok(())
    }

    /// Only the fixed rotation tables change. All learned parameters stay in place.
    pub fn set_rope_2d(&mut self, rope_2d: bool) -> Result<(), &'static str> {
        let c = Config {
            rope_2d,
            ..self.config
        };
        Self::validate(c)?;
        if let Model::Attention(m) = &mut self.model {
            m.resize_context(&self.layout, &c);
        }
        self.config = c;
        Ok(())
    }

    /// Apply only settings that preserve the model's parameter layout.
    /// No optimizer moments, weights or random streams are restarted.
    pub fn tune(
        &mut self,
        bytes: usize,
        explore: F,
        threshold: F,
        memory_rate: F,
        weight_decay: F,
    ) -> Result<(), &'static str> {
        let c = Config {
            bytes,
            explore,
            threshold,
            memory_rate,
            weight_decay,
            ..self.config
        };
        Self::validate(c)?;
        match &mut self.model {
            Model::Forward(m) => m.tune(threshold, memory_rate),
            Model::Concept(m) => {
                self.optimizer.weight_decay = weight_decay;
                m.resize(bytes);
            }
            Model::Attention(m) => {
                self.optimizer.weight_decay = weight_decay;
                if c.bytes != self.config.bytes {
                    m.resize_context(&self.layout, &c);
                }
            }
        }
        self.config = c;
        Ok(())
    }

    pub fn new(c: Config, corpus: Vec<u8>) -> Result<Self, &'static str> {
        if corpus.is_empty() {
            return Err("Supply training data.");
        }
        Self::validate(c)?;
        let layout = Layout::new(c.flags, c.shuffle, c.seed);
        let mut model = Model::new(&layout, &c);
        let params = count(model.params());
        let mut optimizer = AdamW::new(c.weight_decay);
        if c.arch == Architecture::Forward {
            optimizer.beta2 = 0.999;
            optimizer.weight_decay = 0.;
        }
        Ok(Self {
            model,
            optimizer,
            selection: None,
            extra_orders: layout.extra_orders(c.seed),
            extra_rng: Rng::new(c.seed ^ 53),
            direction_rng: Rng::new(c.seed ^ 59),
            layout,
            params,
            config: c,
            alphabet: alphabet::contexts(&corpus),
            corpus,
            chunks: Rng::new(c.seed ^ 11),
            visits: HashMap::new(),
            padding: Rng::new(c.seed ^ 37),
            retry_rng: Rng::new(c.seed ^ 17),
            noise: FeedbackNoise::new(c.seed ^ 23, c.training_noise),
            cycle: NoiseCycle::new(c.seed ^ 31),
        })
    }

    /// One flag per saved weight. An empty slice restores full training.
    pub fn set_training_mask(&mut self, mask: &[u8]) -> bool {
        self.set_training_groups(mask, 0)
    }

    /// 0 stays frozen, 1 is primary, 2 is secondary. A positive phase length
    /// requires both groups and starts a new cycle at the next optimizer step.
    pub fn set_training_groups(&mut self, mask: &[u8], phase_steps: u32) -> bool {
        if mask.is_empty() && phase_steps == 0 {
            self.selection = None;
            return true;
        }
        if mask.len() != self.params
            || !mask.contains(&1)
            || mask.contains(&2) != (phase_steps > 0)
            || mask.iter().any(|&x| x > 2)
        {
            return false;
        }
        let params = self.model.params();
        self.selection = Some(TrainingMask {
            primary: Selection::new(params, mask, 1),
            secondary: (phase_steps > 0).then(|| Selection::new(params, mask, 2)),
            start: self.optimizer.t,
            phase_steps,
        });
        true
    }

    fn training_order(&mut self, start: usize) -> Vec<usize> {
        let c = self.config;
        let layout = &self.layout;
        let extra = c.extra_order == ExtraOrder::Reshuffle && layout.aux > 1;
        let bits = c.bit_order == BitOrder::Reshuffle;
        let mut order = if extra || bits {
            let visit = self
                .visits
                .entry((start, c.bytes, extra, bits))
                .or_default();
            let order = layout.chunk_order(c.seed, start, *visit, extra, bits);
            *visit += 1;
            order
        } else {
            layout.order.clone()
        };
        let (high, direct) = order.split_at_mut(layout.aux);
        match c.extra_order {
            ExtraOrder::Disabled => high.sort_unstable(),
            ExtraOrder::Pool(n) if n > 1 => {
                let index = self.extra_rng.below(n.min(self.extra_orders.len()));
                high.copy_from_slice(&self.extra_orders[index]);
            }
            _ => {}
        }
        match c.bit_order {
            BitOrder::Ascending => direct.sort_unstable(),
            BitOrder::EitherDirection => {
                direct.sort_unstable();
                if self.direction_rng.below(2) == 1 {
                    direct.reverse();
                }
            }
            _ => {}
        }
        order
    }

    pub fn train(&mut self, lr: F, stats: &mut Stats) -> Result<(), &'static str> {
        let c = self.config;
        if !(0.0000001..=0.1).contains(&lr) {
            return Err("Invalid learning rate");
        }
        self.noise.rate = if c.cycle_noise {
            self.cycle.next_rate()
        } else {
            c.training_noise
        };
        let start = self
            .chunks
            .below(self.corpus.len().saturating_sub(c.bytes) + 1);
        let chunk = (0..c.bytes)
            .map(|i| self.corpus[(start + i) % self.corpus.len()])
            .collect::<Vec<_>>();
        let shuffled;
        let order = if c.shuffle && self.layout.float_stream {
            shuffled = self.training_order(start);
            &shuffled
        } else {
            &self.layout.order
        };
        let layout = &self.layout;
        let keep = if c.random_padding {
            1 + self.padding.below(7) as u8
        } else {
            8
        };
        let chunk = Chunk::new(&chunk, layout, keep, order);
        stats.full_bytes += chunk.complete.len();
        let targets = chunk.complete.len() * layout.tasks.len() + chunk.first_order.len();
        let mut t = Training {
            stats,
            predicted_counts: layout.float_stream && layout.aux > 0 && c.predicted_counts,
            feedback: if layout.float_stream {
                c.training_feedback
            } else {
                BitFeedback::Original
            },
            target: 0.,
            scale: 1. / targets as F,
            rng: &mut self.retry_rng,
            explore: c.explore,
        };
        zero_grad(self.model.params());
        match &mut self.model {
            Model::Attention(m) => m.train(layout, &chunk, &mut self.noise, &mut t),
            Model::Concept(m) => m.train(layout, &chunk, &mut self.noise, &mut t),
            Model::Forward(m) => {
                let mut memory = m.memory();
                let mut h = chunk.prime(layout, &mut self.noise, |h, i| {
                    m.step(layout, h, &mut memory, i, &[], None);
                });
                for (byte, order) in chunk.examples() {
                    h.prefix = 0;
                    t.byte(layout, byte, order, |t, i, hints| {
                        let z = m.step(layout, h, &mut memory, i, hints, Some(t));
                        let task = layout.tasks[i];
                        let value = t.feedback_value(task, z);
                        h.feed(layout, byte, task, value, &mut self.noise);
                        z
                    });
                }
            }
        }
        let params = self.model.params();
        let unstable = "Training became unstable. Reset and lower the learning rate.";
        if !stats.loss.is_finite() {
            return Err(unstable);
        }
        if let Some(selected) = &mut self.selection {
            let active = selected.active(self.optimizer.t);
            if !active.step(params, &mut self.optimizer, lr) {
                return Err(unstable);
            }
        } else {
            if !clip_grad_norm(params, 1.).is_finite() {
                return Err(unstable);
            }
            self.optimizer.step(params, lr);
        }
        Ok(())
    }

    /// The callback supplies exactly one known or sampled bit after seeing
    /// its logit. No training RNG, optimizer or activations persist here.
    /// In split mode the direct bit precedes its inferred partner, whose
    /// deterministic probability (zero or one) has an infinite logit.
    /// Float streams deliver inferred bits at the end of each byte.
    pub fn stream(&mut self, bytes: usize, choose: impl FnMut(usize, u8, F) -> u8) {
        self.stream_with_feedback(bytes, &[], choose, |_, _, v| v);
    }

    fn stream_with_feedback(
        &mut self,
        bytes: usize,
        prompt: &[u8],
        mut choose: impl FnMut(usize, u8, F) -> u8,
        mut feedback: impl FnMut(usize, Task, F) -> F,
    ) {
        let mut state = self.new_context();
        for b in 0..bytes {
            if b == prompt.len() {
                state.plan.restart();
            }
            self.advance(
                &mut state,
                prompt.get(b).copied(),
                |k, z| choose(b, k, z),
                |task, v| feedback(b, task, v),
            );
        }
    }

    fn new_context(&self) -> Context {
        let mut state = Context::default();
        match &self.model {
            Model::Forward(m) => state.memory = m.memory(),
            Model::Attention(m) => state.caches = m.caches(),
            Model::Concept(_) => {}
        }
        state
    }

    /// Run one byte in execution order. Keep predictions in canonical slots
    /// separately from the feedback used for subsequent positions.
    fn advance(
        &mut self,
        state: &mut Context,
        known_byte: Option<u8>,
        mut choose: impl FnMut(u8, F) -> u8,
        mut feedback: impl FnMut(Task, F) -> F,
    ) -> [F; stream::MAX_ITEMS] {
        let layout = &self.layout;
        let mut known = 0;
        let mut values = [0.; stream::MAX_ITEMS];
        let mut forecasts = [0.; stream::MAX_ITEMS];
        if let Model::Concept(m) = &self.model {
            m.prepare(&mut state.plan);
        }
        for (seen, &i) in layout.order.iter().enumerate() {
            let task = layout.tasks[i];
            let z = match &mut self.model {
                Model::Concept(m) => m.step(
                    &state.plan,
                    layout,
                    state.h,
                    seen,
                    i,
                    &forecasts[..known],
                    None,
                ),
                Model::Forward(m) => m.step(
                    layout,
                    state.h,
                    &mut state.memory,
                    i,
                    &forecasts[..known],
                    None,
                ),
                Model::Attention(m) => {
                    m.step(layout, state.h, &mut state.caches, i, &forecasts[..known])
                }
            };
            forecasts[i] = sigmoid(z);
            if layout.float_stream {
                let v = match (task, known_byte) {
                    (Task::Bit(k), _) => choose(k, z) as F,
                    (_, Some(byte)) => task.target(byte),
                    _ => forecasts[i],
                };
                values[i] = v;
                // Keep the sampled bit for split reconstruction, even with soft feedback.
                let history = if known_byte.is_some() {
                    v
                } else {
                    self.config.generation_feedback.value(task, v, z)
                };
                state.h.push_float(feedback(task, history));
            } else if let Task::Bit(k) = task {
                let bit = choose(k, z);
                assert!(bit <= 1, "feedback must be a bit");
                let mut pair = bit << k;
                if layout.split {
                    let inferred = layout.partner(&forecasts, k, bit);
                    let fixed = if inferred == 1 {
                        F::INFINITY
                    } else {
                        F::NEG_INFINITY
                    };
                    let other = choose(k ^ 1, fixed);
                    assert!(other <= 1, "feedback must be a bit");
                    pair |= other << (k ^ 1);
                }
                for j in layout.feedback_bits(k) {
                    state
                        .h
                        .push(feedback(Task::Bit(j), ((pair >> j) & 1) as F) as u8, j);
                }
            } else {
                known += 1;
            }
        }
        if layout.float_stream && layout.split {
            for (i, &task) in layout.tasks.iter().enumerate().skip(layout.aux) {
                let Task::Bit(k) = task else { unreachable!() };
                let bit = layout.partner(&values, k, values[i] as u8);
                choose(
                    k ^ 1,
                    if bit == 1 {
                        F::INFINITY
                    } else {
                        F::NEG_INFINITY
                    },
                );
            }
        }
        if let Model::Concept(m) = &self.model {
            m.finish(&mut state.plan, layout, state.h, layout.tasks.len());
        }
        forecasts
    }

    pub fn generate(&mut self, prompt: &[u8], len: usize, temp: F, seed: u64) -> Vec<u8> {
        let prompt = &prompt[prompt.len().saturating_sub(self.config.bytes)..];
        let mut out = vec![0; len];
        let mut rng = Rng::new(seed);
        let mut feedback = FeedbackNoise::new(seed ^ 29, self.config.generation_noise);
        let float_stream = self.layout.float_stream;
        self.stream_with_feedback(
            prompt.len() + len,
            prompt,
            |b, k, z| {
                if b < prompt.len() {
                    return (prompt[b] >> k) & 1;
                }
                let bit = if temp == 0. || z.is_infinite() {
                    z > 0.
                } else {
                    rng.uniform() < sigmoid(z / temp)
                } as u8;
                out[b - prompt.len()] |= bit << k;
                bit
            },
            |b, task, v| {
                if b < prompt.len() {
                    v
                } else if float_stream {
                    feedback.scalar(task, v)
                } else {
                    feedback.apply(v as u8) as F
                }
            },
        );
        out
    }
}

#[cfg(test)]
mod tests {
    use super::{Architecture::*, *};
    const ALL: [Architecture; 4] = [Forward, Transformer, Looped, Ncm];

    #[test]
    fn alternating_groups_freeze_other_weights_and_moments() {
        fn state(net: &mut Session) -> Vec<(F, F, F)> {
            let mut values = Vec::new();
            net.model.params().visit(&mut |p| {
                for i in 0..p.w.len() {
                    values.push((p.w[i], p.m[i], p.v[i]));
                }
            });
            values
        }
        for arch in ALL {
            let config = Config {
                arch,
                width: 16,
                depth: 1,
                bytes: 4,
                weight_decay: 0.1,
                ..Config::default()
            };
            let mut net = Session::new(config, b"example".to_vec()).unwrap();
            // Warm up all moments. The first restricted step must still be A.
            net.train(0.001, &mut Stats::default()).unwrap();
            let mask: Vec<_> = (0..net.params).map(|i| (i % 3) as u8).collect();
            assert!(!net.set_training_mask(&mask));
            assert!(!net.set_training_groups(&vec![1; net.params], 1));
            assert!(!net.set_training_groups(&vec![2; net.params], 1));
            for length in [1, 3] {
                assert!(net.set_training_groups(&mask, length));
                for step in 0..4 * length {
                    let active = 1 + (step / length % 2) as u8;
                    let before = state(&mut net);
                    net.train(0.001, &mut Stats::default()).unwrap();
                    let after = state(&mut net);
                    assert!(before.iter().zip(&after).any(|(x, y)| x.0 != y.0));
                    for (i, &group) in mask.iter().enumerate() {
                        if group != active {
                            assert_eq!(before[i], after[i], "{arch:?} step {step}, weight {i}");
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn chunk_orders_exhaust_each_permutation_before_repeating() {
        for (flags, count) in [(FLOAT_STREAM, 40320), (FLOAT_STREAM | 256 | 128, 576)] {
            let layout = Layout::new(flags, true, 42);
            let mut seen = std::collections::HashSet::new();
            for visit in 0..count {
                let order = layout.chunk_order(42, 17, visit, true, true);
                assert_eq!(order.len(), layout.tasks.len());
                assert!(order
                    .iter()
                    .enumerate()
                    .all(|(step, &id)| (step < layout.aux) == (id < layout.aux)
                        && id < layout.tasks.len()));
                assert!(seen.insert(order));
            }
            assert_eq!(
                layout.chunk_order(42, 17, 0, true, true),
                layout.chunk_order(42, 17, count, true, true)
            );
            assert_ne!(
                layout.chunk_order(42, 17, 0, true, true),
                layout.chunk_order(42, 18, 0, true, true)
            );
        }
    }

    #[test]
    fn extra_pools_and_bit_directions_are_independent() {
        for flags in [FLOAT_STREAM | 255, FLOAT_STREAM | 256 | 128 | (5 << 12)] {
            let config = Config {
                arch: Looped,
                flags,
                bit_order: BitOrder::EitherDirection,
                ..Config::default()
            };
            let mut reference = Session::new(config, b"abc".to_vec()).unwrap();
            let split = reference.layout.aux;
            let up: Vec<_> = (split..reference.layout.tasks.len()).collect();
            let down: Vec<_> = up.iter().rev().copied().collect();
            let directions: Vec<_> = (0..4096)
                .map(|_| {
                    let order = reference.training_order(0);
                    assert_eq!(order[..split], reference.layout.order[..split]);
                    assert!(order[split..] == up || order[split..] == down);
                    order[split..] == up
                })
                .collect();
            assert!((1900..2200).contains(&directions.iter().filter(|&&b| b).count()));
            for n in 1..=4 {
                let mut net = Session::new(
                    Config {
                        extra_order: ExtraOrder::Pool(n),
                        ..config
                    },
                    b"abc".to_vec(),
                )
                .unwrap();
                let mut counts = vec![0; n];
                for &ascending in &directions {
                    let order = net.training_order(0);
                    assert_eq!(order[split..] == up, ascending);
                    let index = net
                        .extra_orders
                        .iter()
                        .position(|v| *v == order[..split])
                        .unwrap();
                    counts[index] += 1;
                }
                assert!(counts
                    .into_iter()
                    .all(|count: usize| count.abs_diff(4096 / n) < 150));
            }
            reference.config.extra_order = ExtraOrder::Disabled;
            reference.config.bit_order = BitOrder::Ascending;
            let numeric: Vec<_> = (0..reference.layout.tasks.len()).collect();
            for _ in 0..10 {
                assert_eq!(reference.training_order(0), numeric);
            }
        }
        for (flags, available) in [(0, 1), (1, 1), (3, 2), (7, 4)] {
            let layout = Layout::new(FLOAT_STREAM | flags, true, 42);
            assert_eq!(layout.extra_orders(42).len(), available);
        }
    }

    #[test]
    fn reshuffling_one_group_leaves_the_other_in_numeric_order() {
        let c = Config {
            flags: FLOAT_STREAM | 256,
            ..Config::default()
        };
        let mut net = Session::new(c, b"abc".to_vec()).unwrap();
        for (extra, bits, fixed) in [
            (ExtraOrder::Reshuffle, BitOrder::Ascending, 4..8),
            (ExtraOrder::Disabled, BitOrder::Reshuffle, 0..4),
        ] {
            net.config.extra_order = extra;
            net.config.bit_order = bits;
            let mut seen = std::collections::HashSet::new();
            for _ in 0..24 {
                let order = net.training_order(0);
                assert_eq!(order[fixed.clone()], fixed.clone().collect::<Vec<_>>());
                assert!(seen.insert(order));
            }
        }
    }

    #[test]
    fn revisits_match_training_with_the_expected_order_and_keep_generation_fixed() {
        for arch in ALL {
            for flags in [FLOAT_STREAM | 255, FLOAT_STREAM | 256 | 128] {
                let c = Config {
                    arch,
                    flags,
                    width: 16,
                    depth: 1,
                    bytes: 3,
                    rope_2d: arch == Looped,
                    random_padding: true,
                    predicted_counts: true,
                    extra_order: ExtraOrder::Reshuffle,
                    bit_order: BitOrder::Reshuffle,
                    ..Config::default()
                };
                let mut net = Session::new(c, b"abc".to_vec()).unwrap();
                let mut reference = Session::new(
                    Config {
                        extra_order: ExtraOrder::Pool(1),
                        bit_order: BitOrder::Seeded,
                        ..c
                    },
                    b"abc".to_vec(),
                )
                .unwrap();
                let fixed = net.layout.order.clone();
                for visit in 0..8 {
                    reference.layout.order = net.layout.chunk_order(c.seed, 0, visit, true, true);
                    if c.rope_2d {
                        reference.set_rope_2d(true).unwrap();
                    }
                    let mut actual = Stats::default();
                    let mut expected = Stats::default();
                    net.train(0.001, &mut actual).unwrap();
                    reference.train(0.001, &mut expected).unwrap();
                    assert_eq!(actual.loss, expected.loss);
                    assert_eq!(actual.errors, expected.errors);
                    assert_eq!(net.layout.order, fixed);
                    assert_eq!(net.visits[&(0, 3, true, true)], visit + 1);
                }
                assert!(net.replace_corpus(b"def".to_vec()));
                assert!(net.visits.is_empty());
            }
        }
    }

    #[test]
    fn padding_filters_by_bit_number_and_preserves_every_later_byte() {
        let bytes = *b"Example: 16 byte";
        for flags in [0, FLOAT_STREAM | 255] {
            let layout = Layout::new(flags, true, 42);
            for keep in 1..=7 {
                let chunk = Chunk::new(&bytes, &layout, keep, &layout.order);
                let mut examples = chunk.examples();
                let (partial, order) = examples.next().unwrap();
                assert_eq!(partial, bytes[0] & ((1 << keep) - 1));
                let positions: Vec<_> = order.iter().map(|&i| layout.tasks[i]).collect();
                assert_eq!(positions.len(), keep as usize);
                for k in 0..keep {
                    assert!(positions.contains(&Task::Bit(k)));
                }
                assert_eq!(
                    examples.collect::<Vec<_>>(),
                    bytes[1..]
                        .iter()
                        .map(|&b| (b, layout.order.as_slice()))
                        .collect::<Vec<_>>()
                );
            }
        }
    }

    #[test]
    fn discarded_bits_have_no_effect_on_training() {
        // Force a draw of three for the first chunk, regardless of architecture.
        let seed = (0..100)
            .find(|seed| Rng::new(seed ^ 37).below(7) == 2)
            .unwrap();
        for arch in ALL {
            for flags in [255, FLOAT_STREAM | 255, 0xffff, FLOAT_STREAM | 0xffff] {
                for feedback in [BitFeedback::Original, BitFeedback::Probability] {
                    let c = Config {
                        arch,
                        flags,
                        width: 16,
                        depth: 1,
                        bytes: 4,
                        seed,
                        random_padding: true,
                        training_noise: 0.,
                        explore: 1.,
                        training_feedback: feedback,
                        predicted_counts: feedback == BitFeedback::Probability,
                        ..Config::default()
                    };
                    let train = |first| {
                        let mut net = Session::new(c, vec![first, 0x81, 0xa5, 0x22]).unwrap();
                        let mut stats = Stats::default();
                        net.train(0.003, &mut stats).unwrap();
                        assert_eq!(stats.full_bytes, 3);
                        assert_eq!(stats.bits, if net.layout.split { 24 } else { 27 });
                        assert_eq!(stats.retries, if net.layout.split { 36 } else { 81 });
                        let mut values = vec![stats.loss];
                        net.model
                            .params()
                            .visit(&mut |p| values.extend_from_slice(&p.w));
                        values
                    };
                    let reference = train(0b0000_0101);
                    assert_eq!(reference, train(0b1111_1101));
                    assert!(
                        reference != train(0b0000_0001),
                        "{arch:?} {flags} {feedback:?}"
                    );
                }
            }
        }
    }

    #[test]
    fn noise_cycle_shuffles_once_per_five_updates() {
        let mut a = NoiseCycle::new(42);
        let mut b = NoiseCycle::new(42);
        let mut orders = std::collections::HashSet::new();
        for _ in 0..20 {
            let mut cycle = [0; 5];
            for v in &mut cycle {
                let rate = a.next_rate();
                assert_eq!(rate, b.next_rate());
                *v = (100. * rate).round() as u8;
            }
            orders.insert(cycle);
            cycle.sort();
            assert_eq!(cycle, [1, 2, 4, 8, 16]);
        }
        assert!(orders.len() > 1);
    }

    #[test]
    fn training_schedule_is_shared_across_models_and_pauses_in_fixed_mode() {
        let mut expected = NoiseCycle::new(42 ^ 31);
        let mut models = ALL.map(|arch| {
            Session::new(
                Config {
                    arch,
                    width: 16,
                    bytes: 2,
                    seed: 42,
                    cycle_noise: true,
                    ..Config::default()
                },
                b"abc".to_vec(),
            )
            .unwrap()
        });
        for step in 0..12 {
            let cycle = step != 3;
            let rate = if cycle { expected.next_rate() } else { 0.05 };
            for m in &mut models {
                m.config.cycle_noise = cycle;
                m.train(0.003, &mut Stats::default()).unwrap();
                assert_eq!(m.noise.rate, rate);
            }
        }
    }

    #[test]
    fn noise_randomizes_instead_of_always_flipping() {
        let c = Config::default();
        assert_eq!((c.training_noise, c.generation_noise), (0.05, 0.));
        let mut clean = FeedbackNoise::new(73, 0.);
        let mut low = FeedbackNoise::new(73, c.training_noise);
        let mut high = FeedbackNoise::new(73, 1.);
        let mut changed = 0;
        let mut ones = 0;
        for i in 0..100_000 {
            let bit = (i & 1) as u8;
            assert_eq!(clean.apply(bit), bit);
            let replacement = high.apply(bit);
            ones += replacement as usize;
            let observed = low.apply(bit);
            if observed != bit {
                assert_eq!(observed, replacement);
                changed += 1;
            }
        }
        assert!((2300..2700).contains(&changed));
        assert!((49_000..51_000).contains(&ones));
    }

    #[test]
    fn full_noise_hides_inputs_but_preserves_training_targets() {
        for arch in ALL {
            let c = Config {
                arch,
                bytes: 4,
                width: 16,
                training_noise: 1.,
                ..Config::default()
            };
            let mut zeros = Session::new(c, vec![0]).unwrap();
            let mut ones = Session::new(c, vec![255]).unwrap();
            let mut a = Stats::default();
            let mut b = Stats::default();
            zeros.train(0.003, &mut a).unwrap();
            ones.train(0.003, &mut b).unwrap();
            // Same random history and weights, opposite labels at every bit.
            assert_eq!(a.correct + b.correct, a.bits);
            assert_eq!(a.bits, 32);
            assert!(zeros.corpus == [0] && ones.corpus == [255]);
        }
    }

    #[test]
    fn all_positions_and_bit_targets() {
        let layout = Layout::new(255, true, 42);
        assert_eq!(layout.positions.len(), 16);
        assert_eq!(
            &layout.tasks[..7],
            &[
                Task::Transition(1),
                Task::Transition(2),
                Task::Transition(3),
                Task::Transition(4),
                Task::Min,
                Task::Max,
                Task::Count
            ]
        );
        let mut order = layout.positions.clone();
        order.sort();
        assert_eq!(order, Layout::new(255, false, 42).positions);
        assert_ne!(order, layout.positions);
        for b in 0..=255u8 {
            assert_eq!(Task::Count.target(b), b.count_ones() as F / 8.);
            for k in 1..=4 {
                let changes = (0..8)
                    .filter(|i| (b >> i) & 1 != (b >> ((i + k) % 8)) & 1)
                    .count();
                let task = Task::Transition(k);
                assert_eq!(task.target(b), changes as F / 8.);
                assert_eq!(task.target(b) * task.scale(), changes as F);
            }
            let mut h = History::default();
            for k in 0..8 {
                assert_eq!(h.prefix, b & ((1 << k) - 1));
                h.push(Task::Bit(k).target(b) as u8, k);
            }
            assert_eq!(h.recent, b.reverse_bits());
            assert_eq!(h.prefix, 0);
        }
        assert_eq!(Task::Min.grad(0.5, 0.625), 4. * Task::Max.grad(0.5, 0.625));
        assert_eq!(Task::Max.grad(0.5, 0.375), 4. * Task::Min.grad(0.5, 0.375));
    }

    #[test]
    fn split_counts_reconstruct_every_byte_for_every_choice() {
        use Task::*;
        assert_eq!(
            Layout::new(256, false, 42).tasks,
            [
                Count,
                Group(0, 4),
                Group(0, 2),
                Group(4, 2),
                Bit(0),
                Bit(2),
                Bit(4),
                Bit(6)
            ]
        );
        for choices in 0..128 {
            for extras in [0, 255] {
                let layout = Layout::new(256 | (choices << 9) | extras, true, 42);
                assert_eq!(layout.positions.len(), if extras == 0 { 8 } else { 15 });
                assert_eq!(layout.tasks.len() - layout.aux, 4);
                for byte in 0..=255u8 {
                    let hints: Vec<_> = layout.tasks[..layout.aux]
                        .iter()
                        .map(|t| t.target(byte))
                        .collect();
                    let mut decoded = 0;
                    let mut h = History::default();
                    let mut noise = FeedbackNoise::new(13, 0.);
                    for &task in &layout.tasks[layout.aux..] {
                        let Bit(k) = task else { panic!() };
                        let direct = task.target(byte) as u8;
                        let inferred = layout.partner(&hints, k, direct);
                        decoded |= direct << k | inferred << (k ^ 1);
                        h.observe(&layout, byte, k, &mut noise);
                    }
                    assert_eq!(decoded, byte);
                    assert_eq!(h.recent, byte.reverse_bits());
                    assert_eq!(h.prefix, 0);
                }
            }
        }
    }

    #[test]
    fn float_execution_shuffles_input_ids_with_fixed_task_meanings() {
        let flags = FLOAT_STREAM | 0x7f;
        let ordered = Layout::new(flags, false, 42);
        let shuffled = Layout::new(flags, true, 42);
        assert_eq!(ordered.tasks, shuffled.tasks);
        assert_eq!(ordered.positions, shuffled.positions);
        assert_eq!(ordered.order, (0..15).collect::<Vec<_>>());
        let inputs: Vec<_> = shuffled
            .order
            .iter()
            .map(|&i| shuffled.positions[i])
            .collect();
        assert_eq!(inputs, [1, 6, 5, 0, 4, 2, 3, 8, 9, 11, 12, 10, 14, 7, 13]);
        assert_eq!(shuffled.tasks[inputs[0]], Task::Transition(2));
        assert_eq!(shuffled.tasks[0], Task::Transition(1));
    }

    #[test]
    fn shuffle_keeps_high_level_predictions_before_direct_bits() {
        for flags in [0, 1, 0x7f, 0x1bf, 0x3e00ff, 0x3effff] {
            for mode in [0, FLOAT_STREAM] {
                let plain = Layout::new(flags | mode, false, 42);
                for seed in 0..64 {
                    let layout = Layout::new(flags | mode, true, seed);
                    let n = layout.tasks.len();
                    if layout.retry {
                        assert_eq!(layout.positions[n], n);
                    }
                    if layout.float_stream {
                        assert_eq!(layout.positions, plain.positions);
                    } else {
                        assert_eq!(layout.order, plain.order);
                    }
                    for (step, &i) in layout.order.iter().enumerate() {
                        let bit = matches!(layout.tasks[i], Task::Bit(_));
                        assert_eq!(bit, step >= layout.aux);
                        assert_eq!(bit, layout.positions[i] >= layout.aux);
                    }
                    let mut ids = layout
                        .order
                        .iter()
                        .map(|&i| layout.positions[i])
                        .collect::<Vec<_>>();
                    ids.sort_unstable();
                    assert_eq!(ids, plain.order);
                }
            }
        }
    }

    #[test]
    fn float_feedback_uses_prompt_then_predictions_in_shuffled_order() {
        for arch in ALL {
            for flags in [0, 255, 0x1bf, 0xffff] {
                let c = Config {
                    arch,
                    flags: FLOAT_STREAM | flags,
                    ..Config::default()
                };
                let mut model = Session::new(c, vec![b'A']).unwrap();
                let mut observed = vec![];
                model.stream_with_feedback(
                    2,
                    b"A",
                    |b, k, _| if b == 0 { (b'A' >> k) & 1 } else { 1 },
                    |b, task, v| {
                        observed.push((b, task, v));
                        v
                    },
                );
                let layout = &model.layout;
                assert_eq!(observed.len(), 2 * layout.tasks.len());
                for (j, &(b, task, v)) in observed.iter().enumerate() {
                    let pos = j % layout.tasks.len();
                    let i = layout.order[pos];
                    assert_eq!(task, layout.tasks[i]);
                    assert_eq!(layout.positions[i], i);
                    if b == 0 {
                        assert_eq!(v, task.target(b'A'));
                    } else if matches!(task, Task::Bit(_)) {
                        assert_eq!(v, 1.);
                    } else {
                        assert!(v > 0. && v < 1.);
                    }
                }
            }
        }
    }

    #[test]
    fn predicted_counts_match_inference_with_true_bits_and_clean_targets() {
        for arch in ALL {
            let text = b"ABZ";
            let config = Config {
                arch,
                bytes: text.len(),
                flags: FLOAT_STREAM | 0x7f,
                predicted_counts: true,
                training_noise: 0.,
                ..Config::default()
            };
            let mut session = Session::new(config, text.to_vec()).unwrap();
            let mut expected = Stats::default();
            let mut state = session.new_context();
            for &byte in text {
                // Inference sees predicted counts and only the bits already visited.
                let predictions =
                    session.advance(&mut state, None, |k, _| (byte >> k) & 1, |_, v| v);
                for (i, &task) in session.layout.tasks.iter().enumerate() {
                    let p = predictions[i];
                    let target = task.target(byte);
                    if matches!(task, Task::Bit(_)) {
                        expected.loss -= if target == 1. { p.ln() } else { (1. - p).ln() };
                    } else {
                        expected.errors[i] += (p - target).abs();
                    }
                }
            }
            let mut actual = Stats::default();
            session.train(0.003, &mut actual).unwrap();
            assert!((actual.loss - expected.loss).abs() < 1e-4);
            assert_eq!(expected.errors, actual.errors);
        }
    }

    #[test]
    fn predicted_bit_feedback_matches_sequential_inference_and_keeps_true_targets() {
        for arch in ALL {
            for mode in [BitFeedback::Probability, BitFeedback::Rounded] {
                let text = b"ABC";
                let config = Config {
                    arch,
                    bytes: text.len(),
                    flags: FLOAT_STREAM | 128, // shuffled bits and Retry
                    training_noise: 0.,
                    explore: 0.,
                    training_feedback: mode,
                    generation_feedback: mode,
                    ..Config::default()
                };
                let mut model = Session::new(config, text.to_vec()).unwrap();
                let mut predictions = vec![];
                let mut observed = vec![];
                // Deliberately write the less likely bit to distinguish it from feedback.
                model.stream_with_feedback(
                    text.len(),
                    &[],
                    |b, k, z| {
                        predictions.push((b, k, z));
                        (z < 0.) as u8
                    },
                    |_, _, v| {
                        observed.push(v);
                        v
                    },
                );
                let mut expected = Stats::default();
                for (&(b, k, z), &v) in predictions.iter().zip(&observed) {
                    let p = sigmoid(z);
                    assert_eq!(
                        v,
                        if mode == BitFeedback::Probability {
                            p
                        } else {
                            p.round()
                        }
                    );
                    expected.record(&model.layout, k as usize, z, text[b], &[]);
                }
                let mut stats = Stats::default();
                model.train(0.003, &mut stats).unwrap();
                assert_eq!(stats.bits, 8 * text.len());
                assert_eq!(stats.correct, expected.correct);
                assert!((stats.loss - expected.loss).abs() < 1e-5);
            }
        }
    }

    #[test]
    fn bit_feedback_preserves_prompt_and_auxiliary_values() {
        for mode in [BitFeedback::Probability, BitFeedback::Rounded] {
            let config = Config {
                flags: FLOAT_STREAM | 255,
                generation_feedback: mode,
                ..Config::default()
            };
            let mut model = Session::new(config, vec![b'A']).unwrap();
            model.stream_with_feedback(
                2,
                b"A",
                |_, k, _| (b'A' >> k) & 1,
                |b, task, v| {
                    if b == 0 {
                        assert_eq!(v, task.target(b'A'));
                    } else if !matches!(task, Task::Bit(_)) {
                        assert!(v > 0. && v < 1.);
                    }
                    v
                },
            );
        }
    }

    #[test]
    fn learns_and_generates_a_repeating_byte_bit_by_bit() {
        for arch in ALL {
            let c = Config {
                arch,
                bytes: 4,
                width: 16,
                ..Config::default()
            };
            let mut s = Session::new(c, b"Z".to_vec()).unwrap();
            let mut stats = Stats::default();
            for _ in 0..120 {
                s.train(0.005, &mut stats).unwrap();
            }
            assert_eq!(s.generate(b"ZZ", 5, 0., 0), b"ZZZZZ", "{arch:?}");
        }
    }

    #[test]
    fn training_only_exploration_and_no_sample_side_effects() {
        for arch in ALL {
            let c = Config {
                arch,
                bytes: 3,
                width: 16,
                flags: 255,
                explore: 1.,
                ..Config::default()
            };
            let make = || Session::new(c, b"Frankenstein".to_vec()).unwrap();
            let mut a = make();
            let mut b = make();
            b.config.explore = 0.;
            assert_eq!(a.generate(b"abc", 6, 1., 9), b.generate(b"abc", 6, 1., 9));
            b.config.explore = 1.;
            let mut stats = Stats::default();
            for _ in 0..8 {
                a.train(0.003, &mut stats).unwrap();
                a.generate(b"Test", 4, 1., 97);
                b.train(0.003, &mut Stats::default()).unwrap();
            }
            assert_eq!(stats.bits, 8 * 3 * 8);
            assert_eq!(stats.retries, stats.bits * 3);
            assert!(stats.random > 0);
            assert!(stats.errors[..a.layout.aux]
                .iter()
                .all(|e| e.is_finite() && *e > 0.));
            assert_eq!(a.generate(b"abc", 10, 1., 9), b.generate(b"abc", 10, 1., 9));
        }
    }
}
