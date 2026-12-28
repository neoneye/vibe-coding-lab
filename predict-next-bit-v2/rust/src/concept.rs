//! Small next-concept model for a byte stream. One plan covers four future
//! bytes. Each level predicts all of its discrete codes at once. The only
//! teacher information in the plan is in the loss, never in the forward pass.
use super::{stream::*, Chunk, Config, Training, MAX_BYTES, MAX_WIDTH};
use ncm::{
    ops::Seg,
    param::{pull_grads, Param, Params},
    rng::Rng,
    tape::{Id, Tape},
    F,
};
use std::rc::Rc;

const BLOCK: usize = 4;
const SCALES: [usize; 3] = [1, 2, 4];
const CODES: usize = 32;
const QUERIES: usize = 1 + 2 + 4 + BLOCK;
const LOCAL: usize = MAX_AUX + 8 + 2 * MAX_ITEMS;
type Vector = [F; 8];

/// The tokenizer works on the eight signed bits of each byte. Quantize the
/// mean residual of a span, then subtract that vector at every covered byte.
/// Code assignment is detached. Only the winning centroid gets a VQ gradient.
fn quantize(book: &mut Param, span: &mut [Vector], scale: F) -> usize {
    let mut mean = [0.; 8];
    for v in span.iter() {
        for j in 0..8 {
            mean[j] += v[j] / span.len() as F;
        }
    }
    let distance = |v: &Vector| {
        v.iter()
            .zip(mean)
            .map(|(x, y)| (x - y) * (x - y))
            .sum::<F>()
    };
    let (code, center) = book
        .w
        .as_chunks::<8>()
        .0
        .iter()
        .enumerate()
        .min_by(|a, b| distance(a.1).total_cmp(&distance(b.1)))
        .unwrap();
    for j in 0..8 {
        book.g[8 * code + j] += scale * (center[j] - mean[j]);
        for v in span.iter_mut() {
            v[j] -= center[j];
        }
    }
    code
}

// Bidirectional mixing within one resolution. The same stack is used at
// each scale, with distinct queries and classification heads per scale.
struct Layer {
    gain: Param,
    q: Param,
    k: Param,
    v: Param,
    mix: Param,
    expand: Param,
    reduce: Param,
}

impl Params for Layer {
    fn visit(&mut self, f: &mut dyn FnMut(&mut Param)) {
        for p in [
            &mut self.gain,
            &mut self.q,
            &mut self.k,
            &mut self.v,
            &mut self.mix,
            &mut self.expand,
            &mut self.reduce,
        ] {
            f(p);
        }
    }
}

impl Layer {
    fn new(w: usize, rng: &mut Rng) -> Self {
        let mut matrix = |n| Param::normal(n * w * w, 0.07, rng);
        Self {
            gain: Param::ones(w),
            q: matrix(1),
            k: matrix(1),
            v: matrix(1),
            mix: matrix(1),
            expand: matrix(2),
            reduce: matrix(2),
        }
    }

    fn forward(&self, t: &mut Tape, x: Id, n: usize, heads: usize) -> Id {
        let w = self.gain.w.len();
        let gain = t.param(&self.gain);
        let h = t.rmsnorm(x, gain, w);
        let mut project = |p: &Param| {
            let matrix = t.param(p);
            t.linear(h, matrix, None, w, w)
        };
        let (q, k, v) = (project(&self.q), project(&self.k), project(&self.v));
        let mask = Rc::new(vec![Seg {
            start: 0,
            len: n,
            prefix: 0,
        }]);
        let a = t.attn(q, k, v, 1, n, heads, w / heads, &mask, None);
        let mix = t.param(&self.mix);
        let a = t.linear(a, mix, None, w, w);
        let x = t.add(x, a);
        let h = t.rmsnorm(x, gain, w);
        let expand = t.param(&self.expand);
        let h = t.linear(h, expand, None, w, 2 * w);
        let h = t.gelu(h);
        let reduce = t.param(&self.reduce);
        let h = t.linear(h, reduce, None, 2 * w, w);
        t.add(x, h)
    }
}

pub(super) struct Concept {
    width: usize,
    heads: usize,
    window: usize,
    features: usize,
    current: usize,
    outputs: usize,
    context: Param,
    query: Param,
    projection: Param,
    layers: Vec<Layer>,
    gain: Param,
    books: Vec<Param>,
    classifiers: Vec<Param>,
    readout: Param,
    hidden: Param,
    local: Param,
}

impl Params for Concept {
    fn visit(&mut self, f: &mut dyn FnMut(&mut Param)) {
        for p in [
            &mut self.context,
            &mut self.query,
            &mut self.projection,
            &mut self.gain,
            &mut self.readout,
            &mut self.hidden,
            &mut self.local,
        ] {
            f(p);
        }
        self.books.visit(f);
        self.classifiers.visit(f);
        for layer in &mut self.layers {
            layer.visit(f);
        }
    }
}

#[derive(Clone, Default)]
pub(super) struct Plan {
    history: Vec<F>,
    rows: Vec<F>,
    cursor: usize,
}

impl Plan {
    pub fn restart(&mut self) {
        self.rows.clear();
        self.cursor = 0;
    }
}

impl Concept {
    pub fn new(layout: &Layout, c: &Config, rng: &mut Rng) -> Self {
        let w = c.width;
        let features = if layout.float_stream {
            layout.tasks.len()
        } else {
            8
        };
        // Split bit mode has four direct predictions but still feeds back
        // eight bit positions. Float mode feeds back one value per task.
        let current = if layout.float_stream {
            layout.tasks.len()
        } else {
            layout.aux + 8
        };
        let outputs = layout.tasks.len()
            + if layout.retry {
                2 * LIMIT * (layout.tasks.len() - layout.aux)
            } else {
                0
            };
        let mut books = Vec::new();
        for amplitude in [0.5, 0.35, 0.25] {
            let mut book = Param::normal(CODES * 8, amplitude, rng);
            book.decay = false;
            books.push(book);
        }
        Self {
            width: w,
            heads: c.heads,
            window: c.bytes,
            features,
            current,
            outputs,
            books,
            context: Param::normal(MAX_BYTES * features * w, 0.015, rng),
            query: Param::normal(QUERIES * w, 0.12, rng),
            projection: Param::normal(8 * w, 0.05, rng),
            layers: (0..c.depth).map(|_| Layer::new(w, rng)).collect(),
            gain: Param::ones(w),
            classifiers: SCALES
                .iter()
                .map(|_| Param::normal(w * CODES, 0.03, rng))
                .collect(),
            readout: Param::normal(w * outputs, 0.03, rng),
            hidden: Param::normal(w * (current + 2 * features), 0.1, rng),
            local: Param::normal(layout.tasks.len() * w, 0.05, rng),
        }
    }

    pub fn resize(&mut self, bytes: usize) {
        self.window = bytes;
    }

    // Predict codes from the observed left context and the accumulated
    // reconstruction of the coarser predicted codes. No same-level labels.
    fn predict(&self, plan: &Plan) -> (Tape, Vec<Id>, Id) {
        let w = self.width;
        let mut t = Tape::new();
        let mut history = plan.history.clone();
        // Short training chunks give the nearest bytes many more examples
        // than distant slots. Dampen distant slots, including at prompt time.
        for (lag, byte) in history.chunks_mut(self.features).enumerate() {
            for x in byte {
                *x /= (lag + 1) as F;
            }
        }
        history.resize(MAX_BYTES * self.features, 0.);
        let input = t.constant(history);
        let matrix = t.param(&self.context);
        let context = t.linear(input, matrix, None, MAX_BYTES * self.features, w);
        let query = t.param(&self.query);
        let projection = t.param(&self.projection);
        let gain = t.param(&self.gain);
        let mut reconstruction = [[0.; 8]; BLOCK];
        let mut codes = Vec::new();
        let mut first = 0;
        for (stage, n) in SCALES.into_iter().chain([BLOCK]).enumerate() {
            let slots = t.slice(query, 1, QUERIES, first, n, w);
            first += n;
            let prior = t.tile(context, n);
            let mut x = t.add(slots, prior);
            if stage > 0 {
                let v = t.constant((0..n).flat_map(|i| reconstruction[i * BLOCK / n]).collect());
                let up = t.linear(v, projection, None, 8, w);
                x = t.add(x, up);
            }
            for layer in &self.layers {
                x = layer.forward(&mut t, x, n, self.heads);
            }
            x = t.rmsnorm(x, gain, w);
            if stage == SCALES.len() {
                let head = t.param(&self.readout);
                let out = t.linear(x, head, None, w, self.outputs);
                return (t, codes, out);
            }
            let head = t.param(&self.classifiers[stage]);
            let logits = t.linear(x, head, None, w, CODES);
            codes.push(logits);
            for (row, span) in t
                .val(logits)
                .as_chunks::<CODES>()
                .0
                .iter()
                .zip(reconstruction.chunks_mut(BLOCK / n))
            {
                let code = row
                    .iter()
                    .enumerate()
                    .max_by(|a, b| a.1.total_cmp(b.1))
                    .unwrap()
                    .0;
                let center = &self.books[stage].w[8 * code..8 * code + 8];
                for v in span {
                    for j in 0..8 {
                        v[j] += center[j];
                    }
                }
            }
        }
        unreachable!()
    }

    pub fn prepare(&self, plan: &mut Plan) {
        if plan.rows.is_empty() {
            let (t, _, out) = self.predict(plan);
            plan.rows = t.val(out).to_vec();
        }
    }

    // Only completed feedback enters the next plan. A short first byte
    // occupies one context slot; its discarded bits never enter the model.
    pub fn finish(&self, plan: &mut Plan, layout: &Layout, h: History, seen: usize) {
        let cold = plan.history.is_empty();
        plan.history.resize(self.window * self.features, 0.);
        plan.history.rotate_right(self.features);
        let slot = &mut plan.history[..self.features];
        slot.fill(0.);
        if layout.float_stream {
            slot[..seen].copy_from_slice(&h.floats[..seen]);
        } else {
            for (j, v) in slot.iter_mut().take(seen.min(8)).enumerate() {
                *v = 2. * ((h.recent >> j) & 1) as F - 1.;
            }
        }
        plan.cursor += 1;
        // The first byte primes the model. For very short chunks, replan
        // before reaching any slots that never receive training examples.
        if cold || plan.cursor == self.window.saturating_sub(1).clamp(1, BLOCK) {
            plan.restart();
        }
    }

    // A small causal readout refines each parallel byte proposal with the
    // positions already supplied within that byte, including optional Retry.
    #[allow(clippy::too_many_arguments)]
    pub fn step(
        &mut self,
        plan: &Plan,
        layout: &Layout,
        h: History,
        seen: usize,
        i: usize,
        hints: &[F],
        train: Option<(&mut Training<'_>, &mut [F])>,
    ) -> F {
        let row = &plan.rows[plan.cursor * self.outputs..];
        let slot = layout.positions[i];
        let start = slot * self.width;
        let mut local = [0.; LOCAL];
        if layout.float_stream {
            for (dst, src) in local[..seen].iter_mut().zip(h.floats[..seen].iter().rev()) {
                *dst = *src;
            }
        } else {
            local[..hints.len()].copy_from_slice(hints);
            for j in 0..8 {
                local[layout.aux + j] = ((h.prefix >> j) & 1) as F;
            }
        }
        // A shared nonlinear decoder conditions the proposed logits on
        // earlier positions and the two most recent completed bytes.
        let current = self.current;
        let size = current + 2 * self.features;
        let input = &mut local[..size];
        if !plan.history.is_empty() {
            let n = plan.history.len().min(2 * self.features);
            input[current..current + n].copy_from_slice(&plan.history[..n]);
        }
        let mut hidden = [0.; MAX_WIDTH];
        let mut z = row[slot];
        for (j, weights) in self.hidden.w.chunks_exact(size).enumerate() {
            let a = weights
                .iter()
                .zip(input.iter())
                .map(|(w, x)| w * x)
                .sum::<F>();
            hidden[j] = a.max(0.);
            z += hidden[j] * self.local.w[start + j];
        }
        let mut accepted = 0;
        let mut train = train;
        if layout.retry && i >= layout.aux {
            let base = layout.tasks.len() + 2 * LIMIT * (slot - layout.aux);
            for attempt in 0..LIMIT {
                let j = base + 2 * attempt;
                let candidate = z + row[j + 1];
                let again = row[j] > 0.;
                if let Some((t, d)) = &mut train {
                    let (target, scale) =
                        gate_target(sigmoid(z), sigmoid(candidate), t.target, attempt + 1);
                    d[j] = t.scale * scale * (sigmoid(row[j]) - target);
                    if !t.accept(again) {
                        break;
                    }
                } else if !again {
                    break;
                }
                z = candidate;
                accepted += 1;
            }
        }
        if let Some((t, d)) = train {
            let g = t.scale * layout.tasks[i].grad(sigmoid(z), t.target);
            d[slot] = g;
            for (j, weights) in self.hidden.g.chunks_exact_mut(size).enumerate() {
                if hidden[j] > 0. {
                    self.local.g[start + j] += hidden[j] * g;
                    let delta = self.local.w[start + j] * g;
                    for (dw, x) in weights.iter_mut().zip(input.iter()) {
                        *dw += delta * x;
                    }
                }
            }
            for attempt in 0..accepted {
                d[layout.tasks.len() + 2 * (LIMIT * (slot - layout.aux) + attempt) + 1] = g;
            }
        }
        z
    }

    // Online residual VQ and next-level cross entropy. A short final span
    // contributes in proportion to the number of complete bytes it contains.
    fn concept_loss(&mut self, tape: &mut Tape, codes: &[Id], bytes: &[u8], scale: F) -> Vec<Id> {
        let mut residual: Vec<Vector> = bytes
            .iter()
            .map(|b| std::array::from_fn(|j| 2. * ((b >> j) & 1) as F - 1.))
            .collect();
        let mut losses = Vec::new();
        for (level, &n) in SCALES.iter().enumerate() {
            let len = BLOCK / n;
            let mut targets = vec![0; n];
            let mut weights = vec![0.; n];
            for (i, span) in residual.chunks_mut(len).enumerate() {
                targets[i] = quantize(&mut self.books[level], span, scale) as u32;
                weights[i] = span.len() as F;
            }
            if weights[0] > 0. {
                losses.push(tape.xent(codes[level], &targets, &weights, CODES));
            }
        }
        losses
    }

    pub fn train(
        &mut self,
        layout: &Layout,
        chunk: &Chunk<'_>,
        noise: &mut FeedbackNoise,
        t: &mut Training<'_>,
    ) {
        let mut plan = Plan::default();
        let mut h = chunk.prime(layout, noise, |_, _| {});
        if layout.split && chunk.keep < 8 {
            self.finish(&mut plan, layout, h, chunk.keep as usize);
        }
        let examples: Vec<_> = chunk.examples(layout).collect();
        let mut rest = examples.as_slice();
        while !rest.is_empty() {
            let len = if plan.history.is_empty() {
                1
            } else {
                BLOCK.min(rest.len())
            };
            let (group, tail) = rest.split_at(len);
            rest = tail;
            let (mut tape, codes, out) = self.predict(&plan);
            plan.rows = tape.val(out).to_vec();
            let mut grad = vec![0.; BLOCK * self.outputs];
            for &(byte, order) in group {
                h.prefix = 0;
                let offset = plan.cursor * self.outputs;
                let mut seen = 0;
                t.byte(layout, byte, order, |t, i, hints| {
                    let z = self.step(
                        &plan,
                        layout,
                        h,
                        seen,
                        i,
                        hints,
                        Some((t, &mut grad[offset..])),
                    );
                    seen += 1;
                    let task = layout.tasks[i];
                    h.feed(layout, byte, task, t.feedback_value(task, z), noise);
                    z
                });
                self.finish(
                    &mut plan,
                    layout,
                    h,
                    if !layout.float_stream && layout.split {
                        8
                    } else {
                        seen
                    },
                );
            }
            let targets: Vec<_> = group
                .iter()
                .filter(|(_, order)| order.len() == layout.tasks.len())
                .map(|x| x.0)
                .collect();
            let scale = 0.04 / self.window as F;
            let losses = self.concept_loss(&mut tape, &codes, &targets, scale);
            let mut parts = vec![(out, grad.len())];
            for loss in losses {
                parts.push((loss, 1));
                grad.push(scale);
            }
            let root = tape.concat(&parts, 1, 1);
            tape.backward_with_grad(root, grad);
            pull_grads(self, &tape);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Architecture, Model, Session, Stats};

    #[test]
    fn quantization_subtracts_the_chosen_mean_from_every_byte() {
        let mut book = Param::from_vec([[-1.; 8], [0.25; 8]].concat(), false);
        let mut span = [[0.; 8], [1.; 8]];
        assert_eq!(quantize(&mut book, &mut span, 0.5), 1);
        assert_eq!(span, [[-0.25; 8], [0.75; 8]]);
        assert_eq!(book.g, [[0.; 8], [-0.125; 8]].concat());
    }

    #[test]
    fn predicted_codes_condition_finer_levels_and_byte_proposals() {
        let layout = Layout::new(0, false, 42);
        let mut m = Concept::new(&layout, &Config::default(), &mut Rng::new(42));
        let plan = Plan::default();
        for level in 0..SCALES.len() {
            let (before, codes, out) = m.predict(&plan);
            assert_eq!(before.val(codes[level]).len(), SCALES[level] * CODES);
            // Change the meaning of this level's codes, keeping the predictor fixed.
            m.books[level].w.fill(0.);
            let (after, other, next) = m.predict(&plan);
            for k in 0..=level {
                assert_eq!(before.val(codes[k]), after.val(other[k]));
            }
            if level + 1 < SCALES.len() {
                assert_ne!(before.val(codes[level + 1]), after.val(other[level + 1]));
            }
            assert_ne!(before.val(out), after.val(next));
        }
    }

    #[test]
    fn every_codebook_and_classifier_learns_from_complete_bytes() {
        let config = Config {
            arch: Architecture::Ncm,
            weight_decay: 0.,
            ..Config::default()
        };
        let mut net = Session::new(config, b"one two three! ".to_vec()).unwrap();
        let weights = |s: &Session| {
            let Model::Concept(m) = &s.model else {
                unreachable!()
            };
            m.books
                .iter()
                .chain(&m.classifiers)
                .map(|p| p.w.clone())
                .collect::<Vec<_>>()
        };
        let initial = weights(&net);
        net.train(0.002, &mut Stats::default()).unwrap();
        for (old, new) in initial.into_iter().zip(weights(&net)) {
            assert_ne!(old, new);
        }
    }
}
