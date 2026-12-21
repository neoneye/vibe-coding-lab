//! Byte selection from forward-forward-goodness. The network still runs one
//! position at a time. Only the sampler sees the set of possible next bytes.
use super::{stream::FeedbackNoise, Layout, Rng, Session, Task};

pub(super) fn contexts(text: &[u8]) -> Vec<u8> {
    let mut seen = [false; 256];
    // The reference collects bytes with a successor. Keep single-byte files usable.
    for &b in &text[..(text.len() - 1).max(1)] {
        seen[b as usize] = true;
    }
    (0..=255).filter(|&b| seen[b as usize]).collect()
}

fn scores(layout: &Layout, predictions: &[f32], alphabet: &[u8], out: &mut [f32]) {
    let mut probabilities = [0.; 8];
    for (&task, &p) in layout.tasks.iter().zip(predictions).skip(layout.aux) {
        let Task::Bit(k) = task else { unreachable!() };
        probabilities[k as usize] = p;
        if layout.split {
            probabilities[(k ^ 1) as usize] = (layout.pair_count(predictions, k) - p).clamp(0., 1.);
        }
    }
    // As in the original sampleSequence, score the eight bits and the
    // optional transitions/bounds. Structural counts already inform the bits.
    let logs = probabilities.map(|p| {
        let p = p.clamp(1e-6, 1. - 1e-6);
        [(1. - p).ln(), p.ln()]
    });
    let count = layout.aux - if layout.split { 4 } else { 0 };
    for (&byte, score) in alphabet.iter().zip(out) {
        *score = logs
            .iter()
            .enumerate()
            .map(|(k, log)| log[((byte >> k) & 1) as usize])
            .sum();
        for (&task, &p) in layout.tasks[..count].iter().zip(predictions) {
            if task != Task::Count {
                let d = p - task.target(byte);
                *score -= task.bound_weight(d) * d * d;
            }
        }
    }
}

fn pick(alphabet: &[u8], scores: &mut [f32], temp: f32, random: f32) -> u8 {
    let mut best = 0;
    for i in 1..scores.len() {
        if scores[i] > scores[best] {
            best = i;
        }
    }
    if temp <= 0. {
        return alphabet[best];
    }
    let max = scores[best];
    let mut sum = 0.;
    for s in &mut *scores {
        *s = ((*s - max) / temp.max(0.01)).exp();
        sum += *s;
    }
    let mut r = random * sum;
    for (&byte, &weight) in alphabet.iter().zip(scores.iter()) {
        r -= weight;
        if r < 0. {
            return byte;
        }
    }
    alphabet[best]
}

impl Session {
    pub fn replace_corpus(&mut self, text: Vec<u8>) -> bool {
        if text.is_empty() {
            return false;
        }
        self.alphabet = contexts(&text);
        self.corpus = text;
        true
    }

    pub fn generate_alphabet(
        &mut self,
        prompt: &[u8],
        len: usize,
        temp: f32,
        seed: u64,
    ) -> Vec<u8> {
        let mut state = self.new_context();
        let mut rng = Rng::new(seed);
        let mut draft_rng = Rng::new(seed ^ 13);
        let mut noise = FeedbackNoise::new(seed ^ 29, self.config.generation_noise);
        let floats = self.layout.float_stream;
        let corrupt = |noise: &mut FeedbackNoise, task, value| {
            if floats {
                noise.scalar(task, value)
            } else {
                noise.apply(value as u8) as f32
            }
        };
        let prompt = if prompt.is_empty() { b" " } else { prompt };
        for &b in &prompt[prompt.len().saturating_sub(self.config.bytes)..] {
            self.advance(&mut state, Some(b), |k, _| (b >> k) & 1, |_, v| v);
        }
        let mut out = Vec::with_capacity(len);
        let mut weights = vec![0.; self.alphabet.len()];
        for _ in 0..len {
            // The original has no within-byte bit dependencies. Here collect
            // one causal forecast, then commit the chosen byte to the real
            // context. Never leave draft bits in the recurrent or KV state.
            let mut draft_noise = noise.clone();
            let predictions = self.advance(
                &mut state.clone(),
                None,
                |_, z| {
                    if temp == 0. || z.is_infinite() {
                        (z > 0.) as u8
                    } else {
                        (draft_rng.uniform() < super::sigmoid(z / temp)) as u8
                    }
                },
                |task, v| corrupt(&mut draft_noise, task, v),
            );
            scores(&self.layout, &predictions, &self.alphabet, &mut weights);
            let b = pick(&self.alphabet, &mut weights, temp, rng.uniform());
            out.push(b);
            self.advance(
                &mut state,
                Some(b),
                |k, _| (b >> k) & 1,
                |task, v| corrupt(&mut noise, task, v),
            );
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Architecture::*, BitFeedback, Config, Stats, FLOAT_STREAM};

    #[test]
    fn matches_goodness_bit_and_tree_candidate_scores() {
        // Fixtures from sampleSequence's log probabilities, inferTreeBits and
        // extraPenalty in forward-forward-goodness at 68b5db0. T1 + both bounds.
        let alphabet = [0, 32, 65, 122, 255];
        for (flags, predictions, expected) in [
            (
                49,
                [
                    0.31, 0.45, 0.52, 0.47, 0.28, 0.76, 0.32, 0.35, 0.13, 0.82, 0.22,
                ],
                [-6.689666, -7.94375, -4.280963, -8.180975, -9.780981],
            ),
            (
                49 | 256,
                [
                    0.31, 0.45, 0.52, 0.5, 0.5, 0.45, 0.55, 0.47, 0.76, 0.35, 0.82,
                ],
                [-8.035086, -6.289599, -5.626383, -5.773736, -8.550423],
            ),
        ] {
            let layout = Layout::new(flags | FLOAT_STREAM, true, 42);
            let mut actual = [0.; 5];
            scores(&layout, &predictions, &alphabet, &mut actual);
            for (score, want) in actual.iter().zip(expected) {
                assert!((score - want).abs() < 2e-6);
            }
            assert_eq!(pick(&alphabet, &mut actual, 0., 0.9), 65);
        }
    }

    #[test]
    fn alphabet_tracks_corpus_without_affecting_training() {
        assert_eq!(contexts(b"BBAC"), b"AB");
        for arch in [Forward, Transformer, Looped] {
            for flags in [0, FLOAT_STREAM | 0x1ffff] {
                let config = Config {
                    arch,
                    flags,
                    width: 16,
                    bytes: 3,
                    predicted_counts: true,
                    generation_feedback: BitFeedback::Probability,
                    ..Config::default()
                };
                let mut a = Session::new(config, b"ABABC".to_vec()).unwrap();
                let mut b = Session::new(config, b"ABABC".to_vec()).unwrap();
                let out = a.generate_alphabet(b"Z", 16, 1.0, 12);
                assert!(out.iter().all(|v| b"AB".contains(v)));
                assert_eq!(out, a.generate_alphabet(b"Z", 16, 1.0, 12));
                let (mut x, mut y) = (Stats::default(), Stats::default());
                a.train(0.003, &mut x).unwrap();
                b.train(0.003, &mut y).unwrap();
                assert_eq!((x.correct, x.loss, x.errors), (y.correct, y.loss, y.errors));
                assert!(a.replace_corpus(vec![b'X']));
                assert!(!a.replace_corpus(vec![]));
                assert_eq!(a.generate_alphabet(b"", 3, 0., 12), b"XXX");
            }
        }
    }
}
