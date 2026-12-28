//! Byte selection from Predict Next Bit v1. The network still runs one
//! position at a time. Only the sampler sees the set of possible next bytes.
use super::{stream::FeedbackNoise, Layout, Rng, Session, Task};
use ncm::F;

pub(super) fn contexts(text: &[u8]) -> Vec<u8> {
    let mut seen = [false; 256];
    // The reference collects bytes with a successor. Keep single-byte files usable.
    for &b in &text[..(text.len() - 1).max(1)] {
        seen[b as usize] = true;
    }
    (0..=255).filter(|&b| seen[b as usize]).collect()
}

fn scores(layout: &Layout, predictions: &[F], alphabet: &[u8], out: &mut [F]) {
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

fn pick(alphabet: &[u8], scores: &mut [F], temp: F, random: F) -> u8 {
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
        self.visits.clear();
        self.corpus = text;
        true
    }

    pub fn generate_alphabet(&mut self, prompt: &[u8], len: usize, temp: F, seed: u64) -> Vec<u8> {
        self.generate_scored(prompt, len, seed, &self.alphabet.clone(), Some(temp))
    }

    /// Return up to three complete rows in first-byte rank order.
    pub fn generate_ranked(
        &mut self,
        prompt: &[u8],
        len: usize,
        seed: u64,
        training_alphabet: bool,
    ) -> Vec<u8> {
        let candidates = if training_alphabet {
            self.alphabet.clone()
        } else {
            (0..=255).collect()
        };
        self.generate_scored(prompt, len, seed, &candidates, None)
    }

    fn generate_scored(
        &mut self,
        prompt: &[u8],
        len: usize,
        seed: u64,
        candidates: &[u8],
        temperature: Option<F>,
    ) -> Vec<u8> {
        if len == 0 {
            return Vec::new();
        }
        let temp = temperature.unwrap_or(0.);
        let mut state = self.new_context();
        let mut rng = Rng::new(seed);
        let mut draft_rng = Rng::new(seed ^ 13);
        let initial_noise = FeedbackNoise::new(seed ^ 29, self.config.generation_noise);
        let floats = self.layout.float_stream;
        let corrupt = |noise: &mut FeedbackNoise, task, value| {
            if floats {
                noise.scalar(task, value)
            } else {
                noise.apply(value as u8) as F
            }
        };
        let prompt = if prompt.is_empty() { b" " } else { prompt };
        for &b in &prompt[prompt.len().saturating_sub(self.config.bytes)..] {
            self.advance(&mut state, Some(b), |k, _| (b >> k) & 1, |_, v| v);
        }
        state.plan.restart();
        let mut weights = vec![0.; candidates.len()];
        let mut forecast =
            |net: &mut Self, state: &super::Context, noise: &FeedbackNoise, weights: &mut [F]| {
                // The original has no within-byte bit dependencies. Here collect
                // one causal forecast, then commit the chosen byte to the real
                // context. Never leave draft bits in the recurrent or KV state.
                let mut draft_noise = noise.clone();
                let predictions = net.advance(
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
                scores(&net.layout, &predictions, candidates, weights);
            };
        // Rank once from the same draft. Stable ties favor the lower byte,
        // matching pick at temperature zero.
        forecast(self, &state, &initial_noise, &mut weights);
        let starts = if temperature.is_none() {
            let mut indices: Vec<_> = (0..candidates.len()).collect();
            indices.sort_by(|&a, &b| weights[b].total_cmp(&weights[a]));
            indices
                .iter()
                .take(3)
                .map(|&i| candidates[i])
                .collect::<Vec<_>>()
        } else {
            vec![pick(candidates, &mut weights, temp, rng.uniform())]
        };
        let mut out = Vec::with_capacity(len * starts.len());
        for first in starts {
            let mut branch = state.clone();
            let mut noise = initial_noise.clone();
            for step in 0..len {
                let b = if step == 0 {
                    first
                } else {
                    forecast(self, &branch, &noise, &mut weights);
                    pick(candidates, &mut weights, temp, rng.uniform())
                };
                out.push(b);
                if step + 1 < len {
                    self.advance(
                        &mut branch,
                        Some(b),
                        |k, _| (b >> k) & 1,
                        |task, v| corrupt(&mut noise, task, v),
                    );
                }
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Architecture::*, BitFeedback, Config, Stats, FLOAT_STREAM};

    #[test]
    fn ranked_rows_choose_once_then_follow_their_own_best_bytes() {
        for arch in [Forward, Transformer, Looped, Ncm] {
            for flags in [0, FLOAT_STREAM | 0x1ffff] {
                let config = Config {
                    arch,
                    flags,
                    width: 16,
                    bytes: 4,
                    generation_feedback: BitFeedback::Probability,
                    ..Config::default()
                };
                let mut net = Session::new(config, b"abcde ".to_vec()).unwrap();
                let prompt = b"To ";
                for restricted in [true, false] {
                    let candidates: Vec<u8> = if restricted {
                        b"abcde".to_vec()
                    } else {
                        (0..=255).collect()
                    };
                    let rows = net.generate_ranked(prompt, 8, 42, restricted);
                    assert_eq!(rows.len(), 24);
                    if restricted {
                        assert_eq!(&rows[..8], net.generate_alphabet(prompt, 8, 0., 42));
                    }
                    for (rank, row) in rows.chunks_exact(8).enumerate() {
                        let mut state = net.new_context();
                        for &b in prompt {
                            net.advance(&mut state, Some(b), |k, _| (b >> k) & 1, |_, v| v);
                        }
                        state.plan.restart();
                        for (step, &b) in row.iter().enumerate() {
                            let draft = net.advance(
                                &mut state.clone(),
                                None,
                                |_, z| (z > 0.) as u8,
                                |_, v| v,
                            );
                            let mut logits = vec![0.; candidates.len()];
                            scores(&net.layout, &draft, &candidates, &mut logits);
                            // Count better choices independently of the sampler's sort.
                            let score = logits[candidates.iter().position(|&x| x == b).unwrap()];
                            let better = candidates
                                .iter()
                                .zip(logits)
                                .filter(|&(&x, s)| s > score || (s == score && x < b))
                                .count();
                            assert_eq!(better, if step == 0 { rank } else { 0 });
                            net.advance(&mut state, Some(b), |k, _| (b >> k) & 1, |_, v| v);
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn matches_goodness_bit_and_tree_candidate_scores() {
        // Fixtures from sampleSequence's log probabilities, inferTreeBits and
        // extraPenalty in Predict Next Bit v1 at 68b5db0. T1 + both bounds.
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
        for arch in [Forward, Transformer, Looped, Ncm] {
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
