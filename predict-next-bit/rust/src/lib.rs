mod forward;
mod stream;
mod transformer;
#[cfg(target_arch = "wasm32")]
mod wasm;
use forward::Forward;
use ncm::{
    param::{clip_grad_norm, count, zero_grad, AdamW, Params},
    rng::Rng,
};
use stream::{sigmoid, FeedbackNoise, History};
pub use stream::{Layout, Stats, Task};
use transformer::Transformer;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Architecture {
    Forward,
    Transformer,
    Looped,
}

#[derive(Clone, Copy)]
pub struct Config {
    pub arch: Architecture,
    pub width: usize,
    pub depth: usize,
    pub bytes: usize,
    pub seed: u64,
    pub flags: u32,
    pub shuffle: bool,
    pub explore: f32,
    pub training_noise: f32,
    pub generation_noise: f32,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            arch: Architecture::Transformer,
            width: 32,
            depth: 2,
            bytes: 16,
            seed: 42,
            flags: 0,
            shuffle: true,
            explore: 0.1,
            training_noise: 0.05,
            generation_noise: 0.,
        }
    }
}

struct Training<'a> {
    stats: &'a mut Stats,
    target: f32,
    scale: f32,
    rng: &'a mut Rng,
    explore: f32,
}

impl Training<'_> {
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
}
impl Model {
    fn params(&mut self) -> &mut dyn Params {
        match self {
            Self::Forward(m) => m,
            Self::Attention(m) => m.as_mut(),
        }
    }
}

pub struct Session {
    model: Model,
    optimizer: AdamW,
    pub layout: Layout,
    pub params: usize,
    config: Config,
    corpus: Vec<u8>,
    chunks: Rng,
    retry_rng: Rng,
    noise: FeedbackNoise,
}

impl Session {
    pub fn new(c: Config, corpus: Vec<u8>) -> Result<Self, &'static str> {
        if corpus.is_empty()
            || !(8..=96).contains(&c.width)
            || !c.width.is_multiple_of(4)
            || !(1..=6).contains(&c.depth)
            || !(1..=32).contains(&c.bytes)
            || !(0.0..=1.0).contains(&c.explore)
            || !(0.0..=1.0).contains(&c.training_noise)
            || !(0.0..=1.0).contains(&c.generation_noise)
        {
            return Err("Check training data, dimensions, retry rate or noise rate.");
        }
        let layout = Layout::new(c.flags, c.shuffle, c.seed);
        let mut rng = Rng::new(c.seed);
        let mut model = match c.arch {
            Architecture::Forward => {
                Model::Forward(Forward::new(&layout, c.width, c.depth, &mut rng))
            }
            _ => Model::Attention(Box::new(Transformer::new(
                &layout,
                c.width,
                c.depth,
                c.bytes,
                c.arch == Architecture::Looped,
                &mut rng,
            ))),
        };
        let params = count(model.params());
        let mut optimizer = AdamW::new(0.01);
        if c.arch == Architecture::Forward {
            optimizer.beta2 = 0.999;
            optimizer.weight_decay = 0.;
        }
        Ok(Self {
            model,
            optimizer,
            layout,
            params,
            config: c,
            corpus,
            chunks: Rng::new(c.seed ^ 11),
            retry_rng: Rng::new(c.seed ^ 17),
            noise: FeedbackNoise::new(c.seed ^ 23, c.training_noise),
        })
    }

    pub fn train(&mut self, lr: f32, stats: &mut Stats) -> Result<(), &'static str> {
        let c = self.config;
        if !(0.000001..=0.1).contains(&lr) {
            return Err("Invalid learning rate");
        }
        let start = self
            .chunks
            .below(self.corpus.len().saturating_sub(c.bytes) + 1);
        let chunk = (0..c.bytes)
            .map(|i| self.corpus[(start + i) % self.corpus.len()])
            .collect::<Vec<_>>();
        let layout = &self.layout;
        let mut t = Training {
            stats,
            target: 0.,
            scale: 1. / (c.bytes * layout.tasks.len()) as f32,
            rng: &mut self.retry_rng,
            explore: c.explore,
        };
        zero_grad(self.model.params());
        match &mut self.model {
            Model::Attention(m) => m.train(layout, &chunk, &mut self.noise, &mut t),
            Model::Forward(m) => {
                let mut memory = m.memory();
                let mut h = History::default();
                for &byte in &chunk {
                    let mut hints = Vec::with_capacity(layout.aux);
                    for (i, &task) in layout.tasks.iter().enumerate() {
                        t.target = task.target(byte);
                        let z = m.step(layout, h, &mut memory, i, &hints, Some(&mut t));
                        t.stats.record(layout, i, z, t.target);
                        if let Task::Bit(k) = task {
                            h.push(self.noise.apply(t.target as u8), k);
                        } else {
                            hints.push(sigmoid(z));
                        }
                    }
                }
            }
        }
        let params = self.model.params();
        if !clip_grad_norm(params, 1.).is_finite() || !stats.loss.is_finite() {
            return Err("Training became unstable. Reset and lower the learning rate.");
        }
        self.optimizer.step(params, lr);
        Ok(())
    }

    /// The callback supplies exactly one known or sampled bit after seeing
    /// its logit. No training RNG, optimizer or activations persist here.
    pub fn stream(&mut self, bytes: usize, mut choose: impl FnMut(usize, u8, f32) -> u8) {
        let mut h = History::default();
        let mut memory = match &self.model {
            Model::Forward(m) => m.memory(),
            _ => vec![],
        };
        let mut caches = match &self.model {
            Model::Attention(m) => m.caches(),
            _ => vec![],
        };
        let layout = &self.layout;
        for b in 0..bytes {
            let mut hints = Vec::with_capacity(layout.aux);
            for (i, &task) in layout.tasks.iter().enumerate() {
                let z = match &mut self.model {
                    Model::Forward(m) => m.step(layout, h, &mut memory, i, &hints, None),
                    Model::Attention(m) => m.step(layout, h, &mut caches, i, &hints),
                };
                if let Task::Bit(k) = task {
                    let bit = choose(b, k, z);
                    assert!(bit <= 1, "feedback must be a bit");
                    h.push(bit, k);
                } else {
                    hints.push(sigmoid(z));
                }
            }
        }
    }

    pub fn generate(&mut self, prompt: &[u8], len: usize, temp: f32, seed: u64) -> Vec<u8> {
        let prompt = &prompt[prompt.len().saturating_sub(self.config.bytes)..];
        let mut out = vec![0; len];
        let mut rng = Rng::new(seed);
        let mut feedback = FeedbackNoise::new(seed ^ 29, self.config.generation_noise);
        self.stream(prompt.len() + len, |b, k, z| {
            if b < prompt.len() {
                return (prompt[b] >> k) & 1;
            }
            let bit = if temp == 0. {
                z > 0.
            } else {
                rng.uniform() < sigmoid(z / temp)
            } as u8;
            out[b - prompt.len()] |= bit << k;
            // The emitted bit stays intact. Only its copy in history can change.
            feedback.apply(bit)
        });
        out
    }
}

#[cfg(test)]
mod tests {
    use super::{Architecture::*, *};
    const ALL: [Architecture; 3] = [Forward, Transformer, Looped];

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
            assert_eq!(Task::Count.target(b), b.count_ones() as f32 / 8.);
            for k in 1..=4 {
                let rises = (0..8)
                    .filter(|i| (b >> i) & 1 == 0 && (b >> ((i + k) % 8)) & 1 == 1)
                    .count();
                assert_eq!(Task::Transition(k).target(b), rises as f32 / 4.);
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
            assert!(stats.errors.iter().all(|e| e.is_finite() && *e > 0.));
            assert_eq!(a.generate(b"abc", 10, 1., 9), b.generate(b"abc", 10, 1., 9));
        }
    }
}
