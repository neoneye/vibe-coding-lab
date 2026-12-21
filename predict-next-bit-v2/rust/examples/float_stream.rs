//! Paired free-running next-byte evaluation. No part of the target enters history.
use ncm::rng::Rng;
use next_bit::{Architecture::*, Config, Session, Stats, FLOAT_STREAM};

fn main() {
    let mut args = std::env::args().skip(1);
    let steps: usize = args.next().unwrap_or("2000".into()).parse().unwrap();
    let seed: u64 = args.next().unwrap_or("42".into()).parse().unwrap();
    let forward_only = args.next().as_deref() == Some("--forward");
    let book = include_bytes!("../../train/frankenstein.txt");
    let end = book.windows(10).position(|w| w == b"*** END OF").unwrap();
    let (train, test) = book[..end].split_at(end * 9 / 10);
    let mut rng = Rng::new(73);
    let bytes = 16;
    let prompts: Vec<_> = (0..512)
        .map(|_| {
            let start = rng.below(test.len() - bytes);
            (&test[start..start + bytes], test[start + bytes])
        })
        .collect();
    let mut majority = 0u8;
    for k in 0..8 {
        if train.iter().filter(|&&b| b & (1 << k) != 0).count() > train.len() / 2 {
            majority |= 1 << k;
        }
    }
    let hits: u32 = prompts
        .iter()
        .map(|&(_, target)| (majority ^ target).count_zeros())
        .sum();
    eprintln!(
        "Training majority per bit (0x{majority:02x}) scored {hits} of {} held-out bits",
        8 * prompts.len()
    );
    println!("architecture,seed,steps,mode,parameters,trials,correct_bits,correct_bytes,sample");
    for arch in [Forward, Transformer, Looped] {
        if forward_only && arch != Forward {
            continue;
        }
        for (mode, extra, shuffle) in [
            ("bits", 0, true),
            ("float", FLOAT_STREAM, true),
            ("ordered_float", FLOAT_STREAM, false),
        ] {
            let config = Config {
                arch,
                seed,
                bytes,
                shuffle,
                depth: if arch == Forward { 10 } else { 2 },
                flags: 0x1bf | extra, // split, T1–4, both bounds, Retry
                cycle_noise: true,
                ..Config::default()
            };
            let mut model = Session::new(config, train.to_vec()).unwrap();
            for _ in 0..steps {
                model.train(0.003, &mut Stats::default()).unwrap();
            }
            let mut bits = 0;
            let mut exact = 0;
            for &(prompt, target) in &prompts {
                let predicted = model.generate(prompt, 1, 0., 42)[0];
                bits += (predicted ^ target).count_zeros();
                exact += usize::from(predicted == target);
            }
            let sample = model.generate(b"I was ", 96, 0.8, 42);
            let text: String = String::from_utf8_lossy(&sample)
                .chars()
                .map(|c| if c.is_control() { '·' } else { c })
                .collect();
            println!(
                "{arch:?},{seed},{steps},{mode},{},{},{bits},{exact},\"{}\"",
                model.params,
                prompts.len(),
                text.replace('"', "\"\"")
            );
        }
    }
}
