//! Recurrent Forward-Forward. Each layer learns from its own goodness.
//! Prefix, memory and feedback features are detached from local gradients.
use super::stream::*;
use ncm::{
    ops::{axpy, dot},
    param::{Param, Params},
    rng::Rng,
};

struct Layer {
    weights: Param,
    bias: Param,
}

pub struct Forward {
    layers: Vec<Layer>,
    // Reuse activation buffers across all positions, bytes and chunks.
    passes: Vec<Pass>,
    width: usize,
    carry: usize,
    theta: f32,
    memory_rate: f32,
}

impl Params for Forward {
    fn visit(&mut self, f: &mut dyn FnMut(&mut Param)) {
        for layer in &mut self.layers {
            f(&mut layer.weights);
            f(&mut layer.bias);
        }
    }
}

struct Pass {
    features: Vec<(usize, f32)>,
    acts: Vec<Vec<f32>>,
    goodness: Vec<f32>,
    logit: f32,
}

impl Forward {
    pub fn new(layout: &Layout, config: &super::Config, rng: &mut Rng) -> Self {
        let (width, depth) = (config.width, config.depth);
        let carry = width / 4;
        let history = if layout.float_stream {
            layout.tasks.len()
        } else {
            384 + layout.aux
        };
        let mut inputs =
            history + layout.positions.len() + 2 * layout.retry as usize + carry * depth;
        let theta = config.threshold;
        let mut layers = Vec::new();
        for l in 0..depth {
            // Expected squared ReLU norm near theta for three active
            // lookup rows, or for a unit vector in the deeper layers.
            let std = (2. * theta / (width as f32 * if l == 0 { 3. } else { 1. })).sqrt();
            layers.push(Layer {
                weights: Param::normal(inputs * width, std, rng),
                bias: Param::zeros(width),
            });
            inputs = width;
        }
        Self {
            passes: (0..if layout.retry { 3 } else { 1 })
                .map(|_| Pass {
                    features: Vec::with_capacity(5 + layout.tasks.len() + carry * depth),
                    acts: vec![vec![0.; width]; depth],
                    goodness: vec![0.; depth],
                    logit: 0.,
                })
                .collect(),
            layers,
            width,
            carry,
            theta,
            memory_rate: config.memory_rate,
        }
    }

    pub fn tune(&mut self, threshold: f32, memory_rate: f32) {
        self.theta = threshold;
        self.memory_rate = memory_rate;
    }

    pub fn memory(&self) -> Vec<f32> {
        vec![0.; self.carry * self.layers.len()]
    }

    fn forward(
        &mut self,
        slot: usize,
        layout: &Layout,
        h: History,
        memory: &[f32],
        hints: &[f32],
        (pos, feedback): (usize, Option<(f32, usize)>),
    ) -> f32 {
        let Pass {
            features,
            acts,
            goodness,
            logit: result,
        } = &mut self.passes[slot];
        features.clear();
        let base = if layout.float_stream {
            // One byte's worth of rolling history, including across boundaries.
            let n = layout.tasks.len();
            let scale = (2. / n as f32).sqrt();
            features.push((layout.positions[pos], 1.));
            let base = layout.positions.len();
            for (i, &v) in h.floats[..n].iter().enumerate() {
                features.push((base + i, scale * v));
            }
            base + n
        } else {
            features.push((h.recent as usize, 1.));
            features.push((256 + h.prefix as usize, 1.));
            features.push((384 + layout.positions[pos], 1.));
            let base = 384 + layout.positions.len();
            for (i, &v) in hints.iter().enumerate() {
                features.push((base + i, v));
            }
            base + layout.aux
        };
        if let Some((p, n)) = feedback {
            features.push((base, p));
            features.push((base + 1, n as f32 / LIMIT as f32));
        }
        let base = base + 2 * layout.retry as usize;
        for (i, &v) in memory.iter().enumerate() {
            if v != 0. {
                features.push((base + i, v));
            }
        }
        let w = self.width;
        for (l, layer) in self.layers.iter().enumerate() {
            let (prev, rest) = acts.split_at_mut(l);
            let a = &mut rest[0];
            a.copy_from_slice(&layer.bias.w);
            let weights = &layer.weights.w;
            if l == 0 {
                for &(i, v) in features.iter() {
                    axpy(v, &weights[i * w..(i + 1) * w], a);
                }
            } else {
                let norm = goodness[l - 1].sqrt() + 1e-8;
                for (&v, row) in prev[l - 1].iter().zip(weights.chunks_exact(w)) {
                    if v > 0. {
                        axpy(v / norm, row, a);
                    }
                }
            }
            for v in a.iter_mut() {
                *v = v.max(0.);
            }
            goodness[l] = dot(a, a);
        }
        let mut logit = goodness.iter().map(|g| g - self.theta).sum::<f32>();
        if pos < layout.aux {
            logit /= self.layers.len() as f32;
        }
        *result = logit;
        logit
    }

    fn learn(&mut self, slot: usize, task: Task, y: f32, scale: f32) {
        let pass = &self.passes[slot];
        let w = self.width;
        for (l, layer) in self.layers.iter_mut().enumerate() {
            let p = sigmoid(pass.goodness[l] - self.theta);
            let grad = 2. * scale * task.grad(p, y);
            let a = &pass.acts[l];
            axpy(grad, a, &mut layer.bias.g);
            let dw = &mut layer.weights.g;
            if l == 0 {
                for &(i, v) in &pass.features {
                    axpy(v * grad, a, &mut dw[i * w..(i + 1) * w]);
                }
            } else {
                let norm = pass.goodness[l - 1].sqrt() + 1e-8;
                for (&v, row) in pass.acts[l - 1].iter().zip(dw.chunks_exact_mut(w)) {
                    if v > 0. {
                        axpy(v / norm * grad, a, row);
                    }
                }
            }
        }
    }

    pub fn step(
        &mut self,
        layout: &Layout,
        h: History,
        memory: &mut [f32],
        pos: usize,
        hints: &[f32],
        mut train: Option<&mut super::Training<'_>>,
    ) -> f32 {
        let task = layout.tasks[pos];
        // Keep the accepted pass available until the gate accepts its replacement.
        let (mut current, gate, mut next) = (0, 1, 2);
        self.forward(current, layout, h, memory, hints, (pos, None));
        if layout.retry && pos >= layout.aux {
            for n in 1..=LIMIT {
                let p = sigmoid(self.passes[current].logit);
                let feedback = Some((p, n));
                let again = self.forward(
                    gate,
                    layout,
                    h,
                    memory,
                    hints,
                    (layout.tasks.len(), feedback),
                ) > 0.;
                if !again && train.is_none() {
                    break;
                }
                let candidate = self.forward(next, layout, h, memory, hints, (pos, feedback));
                if let Some(t) = &mut train {
                    let (target, weight) = gate_target(p, sigmoid(candidate), t.target, n);
                    self.learn(gate, Task::Retry, target, weight * t.scale);
                    if !t.accept(again) {
                        break;
                    }
                }
                std::mem::swap(&mut current, &mut next);
            }
        }
        if let Some(t) = &mut train {
            self.learn(current, task, t.target, t.scale);
        }
        let pass = &self.passes[current];
        if layout.float_stream || pos >= layout.aux {
            for (dst, a) in memory.chunks_mut(self.carry).zip(&pass.acts) {
                for (s, &v) in dst.iter_mut().zip(a) {
                    *s = (1. - self.memory_rate) * *s + self.memory_rate * v;
                }
            }
        }
        pass.logit
    }
}
