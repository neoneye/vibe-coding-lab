//! Matched clean and single-error trials on unseen Frankenstein excerpts.
use ncm::rng::Rng;
use next_bit::{Architecture::*, Config, Session, Stats};

fn main() {
    let steps: usize = std::env::args()
        .nth(1)
        .map(|s| s.parse().unwrap())
        .unwrap_or(1000);
    let book = include_bytes!("../../train/frankenstein.txt");
    let end = book.windows(10).position(|w| w == b"*** END OF").unwrap();
    let (train, test) = book[..end].split_at(end * 9 / 10);
    let mut config = Config::default();
    if let Some(seed) = std::env::args().nth(2) {
        config.seed = seed.parse().expect("expected an integer seed");
    }
    let mut rng = Rng::new(73);
    // Warm up for at least 8 bytes. Vary which bit of the ninth byte is wrong.
    let trials: Vec<_> = (0..512)
        .map(|_| {
            let start = rng.below(test.len() - config.bytes + 1);
            (&test[start..start + config.bytes], 64 + rng.below(8))
        })
        .collect();
    println!(
        "Seed {}, {steps} updates, {} paired trials, accuracy over the next 8 bits",
        config.seed,
        trials.len()
    );
    println!("Model         Training noise      Clean     One error");
    for arch in [Forward, Transformer, Looped] {
        for training_noise in [0., 0.05] {
            let mut model = Session::new(
                Config {
                    arch,
                    training_noise,
                    ..config
                },
                train.to_vec(),
            )
            .unwrap();
            for _ in 0..steps {
                model.train(0.003, &mut Stats::default()).unwrap();
            }
            let mut accuracy = [0.; 2];
            for (flip, score) in accuracy.iter_mut().enumerate() {
                let mut hits = 0;
                for &(text, at) in &trials {
                    model.stream(text.len(), |b, k, logit| {
                        let pos = 8 * b + k as usize;
                        let bit = (text[b] >> k) & 1;
                        if pos > at && pos <= at + 8 {
                            hits += ((logit > 0.) as u8 == bit) as usize;
                        }
                        // Force one error in feedback, then feed correct bits again.
                        bit ^ ((pos == at) as u8 * flip as u8)
                    });
                }
                *score = 100. * hits as f64 / (8 * trials.len()) as f64;
            }
            println!(
                "{:<14} {:>12.0}% {:>10.2}% {:>11.2}%",
                format!("{arch:?}"),
                100. * training_noise,
                accuracy[0],
                accuracy[1]
            );
        }
    }
}
