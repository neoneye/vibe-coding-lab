use ncm::F;
use next_bit::{Architecture::*, Config, Session, Stats};
use std::time::Instant;

fn main() {
    let steps = std::env::args()
        .nth(1)
        .map(|s| s.parse::<usize>().unwrap())
        .unwrap_or(1000);
    let flags = std::env::args()
        .nth(2)
        .map(|s| s.parse().unwrap())
        .unwrap_or(0);
    let book = include_bytes!("../../train/frankenstein.txt");
    for arch in [Forward, Transformer, Looped, Ncm] {
        let config = Config {
            arch,
            flags,
            ..Config::default()
        };
        let mut net = Session::new(config, book.to_vec()).unwrap();
        let start = Instant::now();
        let mut stats = Stats::default();
        for _ in 0..steps {
            net.train(0.003, &mut stats).unwrap();
        }
        let direct = if net.layout.split {
            stats.bits / 2
        } else {
            stats.bits
        };
        println!("{arch:?}, {} weights, {steps} steps in {:.2?}, {:.2}% training bit accuracy, {:.3} nats/direct bit, {} retries ({} random)",
            net.params,start.elapsed(),100.*stats.correct as F/stats.bits as F,stats.loss/direct as F,stats.retries,stats.random);
        let sample = net.generate(b"I was ", 160, 0.8, 42);
        println!("I was {}", String::from_utf8_lossy(&sample).escape_debug());
    }
}
