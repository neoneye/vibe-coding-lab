//! Causal decoder. The looped variant reuses one block's parameters at
//! every depth, with a distinct KV cache for each application.
use super::{rotary::Rotary, stream::*, Architecture, Chunk, Config, Training};
use ncm::{
    block::{incremental::Cache, Block},
    ops::{layernorm_fwd, linear_fwd, Rope, Seg},
    param::{pull_grads, Param, Params},
    rng::Rng,
    tape::{Id, Tape},
    F,
};
use std::rc::Rc;

pub struct Transformer {
    width: usize,
    depth: usize,
    blocks: Vec<Block>,
    float_stream: bool,
    token: Param,
    position: Param,
    prefix: Param,
    gain: Param,
    head: Param,
    outputs: usize,
    mask: Rc<Vec<Seg>>,
    rope: Rotary,
}

#[derive(Clone, Default)]
pub(super) struct DecoderCache {
    layers: Vec<Cache>,
    steps: usize,
}

impl Params for Transformer {
    fn visit(&mut self, f: &mut dyn FnMut(&mut Param)) {
        for p in [
            &mut self.token,
            &mut self.position,
            &mut self.prefix,
            &mut self.gain,
            &mut self.head,
        ] {
            f(p);
        }
        for block in &mut self.blocks {
            block.visit(f);
        }
    }
}

#[derive(Clone, Copy)]
struct Input {
    value: F,
    last: u32,
    pos: u32,
    prefix: u32,
}

impl Input {
    fn new(layout: &Layout, h: History, i: usize) -> Self {
        Self {
            value: h.floats[0],
            last: (h.recent & if layout.split { 3 } else { 1 }) as u32,
            pos: layout.positions[i] as u32,
            prefix: h.prefix as u32,
        }
    }
}

impl Transformer {
    pub fn new(layout: &Layout, config: &Config, rng: &mut Rng) -> Self {
        let (width, depth) = (config.width, config.depth);
        let looped = config.arch == Architecture::Looped;
        let (mask, rope) = Self::context(layout, config);
        let hints = if layout.float_stream { 0 } else { layout.aux };
        let outputs = (1 + hints).max(if layout.retry { LIMIT * 2 } else { 1 });
        let mut table = |n: usize| Param::normal(n * width, 0.02, rng);
        Self {
            width,
            depth,
            mask,
            rope,
            outputs,
            float_stream: layout.float_stream,
            token: table(if layout.float_stream {
                1
            } else if layout.split {
                4
            } else {
                2
            }),
            position: table(layout.positions.len()),
            prefix: table(if layout.float_stream { 0 } else { 128 }),
            gain: Param::ones(width),
            head: table(outputs),
            blocks: (0..if looped { 1 } else { depth })
                .map(|_| Block::new(width, config.heads, depth, rng))
                .collect(),
        }
    }

    fn context(layout: &Layout, config: &Config) -> (Rc<Vec<Seg>>, Rotary) {
        let direct = layout.tasks.len() - layout.aux;
        let steps = config.bytes * (layout.tasks.len() + direct * layout.retry as usize);
        let mask = Rc::new(
            (0..steps)
                .map(|i| Seg {
                    start: i,
                    len: 1,
                    prefix: i,
                })
                .collect(),
        );
        (mask, Rotary::new(layout, config, steps))
    }

    pub fn resize_context(&mut self, layout: &Layout, config: &Config) {
        (self.mask, self.rope) = Self::context(layout, config);
    }

    fn batch(&self, inputs: &[Input], rope: &Rc<Rope>) -> (Tape, Id) {
        let w = self.width;
        let mut t = Tape::new();
        let mut lookup = |p: &Param, field: fn(&Input) -> u32| {
            let table = t.param(p);
            t.embed(table, &inputs.iter().map(field).collect::<Vec<_>>(), w)
        };
        let pos = lookup(&self.position, |v| v.pos);
        let mut x = if self.float_stream {
            let values = t.constant(inputs.iter().map(|v| v.value).collect());
            let weights = t.param(&self.token);
            let projected = t.linear(values, weights, None, 1, w);
            t.add(projected, pos)
        } else {
            let bit = lookup(&self.token, |v| v.last);
            let prefix = lookup(&self.prefix, |v| v.prefix);
            let x = t.add(bit, pos);
            t.add(x, prefix)
        };
        // The attention kernel visits every mask entry, including during backprop.
        let mask = if inputs.len() == self.mask.len() {
            self.mask.clone()
        } else {
            Rc::new(self.mask[..inputs.len()].to_vec())
        };
        for l in 0..self.depth {
            x = self.blocks[l % self.blocks.len()].fwd(
                &mut t,
                x,
                1,
                inputs.len(),
                &mask,
                Some(rope),
            );
        }
        let gain = t.param(&self.gain);
        x = t.layernorm(x, gain, None, w);
        let head = t.param(&self.head);
        let out = t.linear(x, head, None, w, self.outputs);
        (t, out)
    }

    pub fn caches(&self) -> DecoderCache {
        DecoderCache {
            layers: vec![Cache::default(); self.depth],
            steps: 0,
        }
    }

    fn incremental(&self, input: Input, caches: &mut [Cache], rope: &Rope) -> Vec<F> {
        let w = self.width;
        let mut x: Vec<_> = (0..w)
            .map(|i| {
                if self.float_stream {
                    return self.token.w[i] * input.value
                        + self.position.w[input.pos as usize * w + i];
                }
                self.token.w[input.last as usize * w + i]
                    + self.position.w[input.pos as usize * w + i]
                    + self.prefix.w[input.prefix as usize * w + i]
            })
            .collect();
        for (l, cache) in caches.iter_mut().enumerate() {
            self.blocks[l % self.blocks.len()].step(&mut x, cache, self.mask.len(), rope);
        }
        let x = layernorm_fwd(&x, &self.gain.w, None, w);
        linear_fwd(&x, &self.head.w, None, w, self.outputs)
    }

    pub fn step(
        &self,
        layout: &Layout,
        h: History,
        caches: &mut DecoderCache,
        i: usize,
        hints: &[F],
    ) -> F {
        let mut next = |index| {
            caches.steps += 1;
            let rope = self
                .rope
                .window(caches.steps.saturating_sub(self.mask.len()));
            self.incremental(Input::new(layout, h, index), &mut caches.layers, rope)
        };
        let mut row = next(i);
        if layout.retry && i >= layout.aux {
            row.extend(next(layout.tasks.len()));
        }
        self.decode(layout, i, &row, hints, None)
    }

    // One score plus context-dependent weights on detached earlier estimates.
    // The optional Retry token sees the same prefix as the proposed bit. It
    // provides three successive residual corrections and their stop/go logits.
    fn decode(
        &self,
        layout: &Layout,
        i: usize,
        row: &[F],
        hints: &[F],
        train: Option<(&mut Training<'_>, &mut [F])>,
    ) -> F {
        let mut z = row[0];
        for (j, &p) in hints.iter().enumerate() {
            z += p * row[1 + j];
        }
        let mut train = train;
        let mut accepted = 0;
        if layout.retry && i >= layout.aux {
            for n in 0..LIMIT {
                let j = self.outputs + 2 * n;
                let gate = row[j];
                let candidate = z + row[j + 1];
                let again = gate > 0.;
                if let Some((t, d)) = &mut train {
                    let (target, scale) =
                        gate_target(sigmoid(z), sigmoid(candidate), t.target, n + 1);
                    d[j] = t.scale * scale * (sigmoid(gate) - target);
                    if !t.accept(again) {
                        break;
                    }
                } else if !again {
                    break;
                }
                accepted += 1;
                z = candidate;
            }
        }
        if let Some((t, d)) = train {
            let g = layout.tasks[i].grad(sigmoid(z), t.target) * t.scale;
            d[0] = g;
            for (j, &p) in hints.iter().enumerate() {
                d[1 + j] = g * p;
            }
            for n in 0..accepted {
                d[self.outputs + 2 * n + 1] = g;
            }
        }
        z
    }

    fn append_inputs(inputs: &mut Vec<Input>, layout: &Layout, h: History, i: usize) {
        inputs.push(Input::new(layout, h, i));
        if layout.retry && i >= layout.aux {
            inputs.push(Input::new(layout, h, layout.tasks.len()));
        }
    }

    fn inputs(layout: &Layout, chunk: &Chunk<'_>, noise: &mut FeedbackNoise) -> Vec<Input> {
        let mut inputs = Vec::new();
        let mut h = chunk.prime(layout, noise, |h, i| inputs.push(Input::new(layout, h, i)));
        for (byte, order) in chunk.examples() {
            h.prefix = 0;
            for &i in order {
                let task = layout.tasks[i];
                Self::append_inputs(&mut inputs, layout, h, i);
                h.feed(layout, byte, task, task.target(byte), noise);
            }
        }
        inputs
    }

    // With predicted feedback each input depends on the preceding result.
    // Decode once in execution order, including training Retry decisions.
    // Replay the saved inputs as a batch for backpropagation, treating the
    // feedback scalars as constants. Targets and stats are counted once.
    fn predicted_inputs(
        &self,
        layout: &Layout,
        chunk: &Chunk<'_>,
        noise: &mut FeedbackNoise,
        t: &mut Training<'_>,
        rope: &Rope,
    ) -> (Vec<Input>, Vec<F>) {
        let mut caches = self.caches().layers;
        let mut inputs = Vec::with_capacity(self.mask.len());
        let mut h = chunk.prime(layout, noise, |h, i| {
            let input = Input::new(layout, h, i);
            self.incremental(input, &mut caches, rope);
            inputs.push(input);
        });
        let mut grad = vec![0.; self.mask.len() * self.outputs];
        let mut row = Vec::with_capacity(2 * self.outputs);
        for (byte, order) in chunk.examples() {
            h.prefix = 0;
            t.byte(layout, byte, order, |t, i, hints| {
                let start = inputs.len();
                Self::append_inputs(&mut inputs, layout, h, i);
                row.clear();
                for &input in &inputs[start..] {
                    row.extend(self.incremental(input, &mut caches, rope));
                }
                let offset = start * self.outputs;
                let d = &mut grad[offset..offset + row.len()];
                let z = self.decode(layout, i, &row, hints, Some((t, d)));
                let task = layout.tasks[i];
                let value = t.feedback_value(task, z);
                h.feed(layout, byte, task, value, noise);
                z
            });
        }
        grad.truncate(inputs.len() * self.outputs);
        (inputs, grad)
    }

    pub fn train(
        &mut self,
        layout: &Layout,
        chunk: &Chunk<'_>,
        noise: &mut FeedbackNoise,
        t: &mut Training<'_>,
    ) {
        let rope = &self.rope.for_chunk(layout, chunk);
        let (mut tape, out, grad) = if t.feedback == BitFeedback::Original && !t.predicted_counts {
            let (tape, out) = self.batch(&Self::inputs(layout, chunk, noise), rope);
            let grad = self.batch_grad(layout, chunk, t, tape.val(out));
            (tape, out, grad)
        } else {
            let (inputs, grad) = self.predicted_inputs(layout, chunk, noise, t, rope);
            let (tape, out) = self.batch(&inputs, rope);
            (tape, out, grad)
        };
        tape.backward_with_grad(out, grad);
        pull_grads(self, &tape);
    }

    fn batch_grad(
        &self,
        layout: &Layout,
        chunk: &Chunk<'_>,
        t: &mut Training<'_>,
        rows: &[F],
    ) -> Vec<F> {
        let mut grad = vec![0.; rows.len()];
        let mut offset = if layout.split && chunk.keep < 8 {
            chunk.keep as usize * self.outputs
        } else {
            0
        };
        for (byte, order) in chunk.examples() {
            t.byte(layout, byte, order, |t, i, hints| {
                let len = if layout.retry && i >= layout.aux {
                    2
                } else {
                    1
                } * self.outputs;
                let end = offset + len;
                let z = self.decode(
                    layout,
                    i,
                    &rows[offset..end],
                    hints,
                    Some((t, &mut grad[offset..end])),
                );
                offset = end;
                z
            });
        }
        grad
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn two_axes_follow_bytes_and_prediction_slots_across_window_shifts() {
        let flags = FLOAT_STREAM | 1 | 128;
        let layout = Layout::new(flags, true, 42);
        let config = Config {
            arch: Architecture::Looped,
            rope_2d: true,
            width: 48,
            heads: 4,
            bytes: 2,
            flags,
            random_padding: true,
            ..Config::default()
        };
        let (_, rope) = Transformer::context(&layout, &config);
        let mut slots = Vec::new();
        for &i in &layout.order {
            match layout.tasks[i] {
                Task::Bit(k) => slots.extend([1 + 2 * k, 2 + 2 * k]),
                _ => slots.push(0),
            }
        }
        assert_eq!(slots.len(), 17);
        for start in 0..34 {
            let r = rope.window(start);
            assert_eq!(r.half, 6);
            for row in 0..34 {
                let n = start % 17 + row;
                let byte = (n / 17) as F;
                let slot = slots[n % 17] as F;
                assert!((r.sin[row * 6] - byte.sin()).abs() < 1e-6);
                assert!((r.sin[row * 6 + 3] - slot.sin()).abs() < 1e-6);
            }
        }
        for keep in 1..8 {
            let r = rope.training(keep);
            let first = 2 * keep as usize * r.half;
            assert_eq!(&r.cos[first..], &rope.window(0).cos[17 * r.half..]);
            assert_eq!(&r.sin[first..], &rope.window(0).sin[17 * r.half..]);
        }
    }

    #[test]
    fn padded_two_axis_batches_match_cached_predictions() {
        for flags in [0, 255, FLOAT_STREAM | 0x1bf, FLOAT_STREAM | 4128881] {
            let layout = Layout::new(flags, true, 42);
            let config = Config {
                arch: Architecture::Looped,
                rope_2d: true,
                width: 48,
                heads: 8,
                bytes: 3,
                flags,
                random_padding: true,
                ..Config::default()
            };
            let m = Transformer::new(&layout, &config, &mut Rng::new(1));
            for keep in 1..=8 {
                let chunk = Chunk::new(b"abc", &layout, keep, &layout.order);
                let inputs = Transformer::inputs(&layout, &chunk, &mut FeedbackNoise::new(1, 0.));
                let rope = m.rope.training(keep);
                assert_eq!(inputs.len() * rope.half, rope.cos.len());
                let (t, out) = m.batch(&inputs, rope);
                let mut caches = m.caches().layers;
                for (&input, expected) in inputs.iter().zip(t.val(out).chunks_exact(m.outputs)) {
                    let actual = m.incremental(input, &mut caches, rope);
                    for (&a, &b) in actual.iter().zip(expected) {
                        assert!((a - b).abs() < 1e-5);
                    }
                }
            }
        }
    }

    #[test]
    fn causal_batch_matches_cached_inference_including_retry_positions() {
        for looped in [false, true] {
            for (flags, heads) in [
                (0, 1),
                (255, 2),
                (255, 4),
                (0, 8),
                (256, 2),
                (65535, 2),
                (FLOAT_STREAM, 2),
                (FLOAT_STREAM | 65535, 2),
            ] {
                let layout = Layout::new(flags, true, 11);
                let config = Config {
                    arch: if looped {
                        Architecture::Looped
                    } else {
                        Architecture::Transformer
                    },
                    width: 16,
                    depth: 3,
                    bytes: 3,
                    heads,
                    ..Config::default()
                };
                let m = Transformer::new(&layout, &config, &mut Rng::new(1));
                assert_eq!(m.blocks[0].heads, heads);
                assert_eq!(m.blocks.len(), if looped { 1 } else { 3 });
                let mut clean = FeedbackNoise::new(1, 0.);
                let inputs = Transformer::inputs(
                    &layout,
                    &Chunk::new(b"one", &layout, 8, &layout.order),
                    &mut clean,
                );
                let rope = m.rope.training(8);
                let (t, out) = m.batch(&inputs, rope);
                let mut caches = m.caches().layers;
                for (&input, expected) in inputs.iter().zip(t.val(out).chunks_exact(m.outputs)) {
                    let actual = m.incremental(input, &mut caches, rope);
                    for (&a, &b) in actual.iter().zip(expected) {
                        assert!((a - b).abs() < 1e-5);
                    }
                }
                if layout.float_stream {
                    let mut previous = 0.;
                    let mut iter = inputs.iter();
                    for &byte in b"one" {
                        for &i in &layout.order {
                            let input = iter.next().unwrap();
                            assert_eq!(input.value, previous);
                            assert_eq!(input.pos as usize, layout.positions[i]);
                            if layout.retry && i >= layout.aux {
                                assert_eq!(iter.next().unwrap().value, previous);
                            }
                            previous = 2. * layout.tasks[i].target(byte) - 1.;
                        }
                    }
                    assert!(iter.next().is_none());
                    continue;
                }
                // Toggle bit 3. No prediction for bits 0..=3 can change.
                let changed = Transformer::inputs(
                    &layout,
                    &Chunk::new(&[b'o' ^ 8, b'n', b'e'], &layout, 8, &layout.order),
                    &mut clean,
                );
                let (u, other) = m.batch(&changed, rope);
                let decisions = if layout.split { 2 } else { 4 };
                let n = (layout.aux + decisions * (1 + layout.retry as usize)) * m.outputs;
                assert_eq!(&t.val(out)[..n], &u.val(other)[..n]);
            }
        }
    }
}
