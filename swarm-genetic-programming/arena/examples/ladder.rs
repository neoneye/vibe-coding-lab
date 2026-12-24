//! Checks every arena's reference program and shows how far evolution gets.
//! cargo run --release --example ladder [max_generations] [seed] [first arena]
use swarm_arena::{breed::{Breeder, Settings}, course::{arena, courses}, goal, library::Library, program::Program};
fn main() {
    let a: Vec<u32> = std::env::args().skip(1).filter_map(|s| s.parse().ok()).collect();
    let (gens, seed, first) = (a.first().copied().unwrap_or(0), a.get(1).copied().unwrap_or(1), a.get(2).copied().unwrap_or(0) as usize);
    let mut lib = Library::new();
    for (i, c) in courses().iter().enumerate() {
        let p = Program::parse(arena(i).reference).unwrap();
        let e: Vec<String> = goal::exam(i, &p).iter().map(|v| format!("{:.2}", v)).collect();
        println!("{:>2} {:<16} reference {} {}", i, c.name, goal::verify(i, &p), e.join(" "));
        if gens == 0 || (i < 10 && i != 0 && i != 3 && i != 6 && first > 0) || (i >= 10 && i < first) || i == courses().len() - 1 { continue; }
        let t = std::time::Instant::now();
        let mut b = Breeder::new(i, seed as u64, lib.seeds_for(i), Settings::default());
        while b.generation < gens && b.verified_best.is_none() && t.elapsed().as_secs() < 25 { b.step(&mut lib); }
        let n = b.verified_best.as_ref().or(b.best.as_ref()).unwrap();
        println!("   evolved gen {:>3} evals {:>6} {:.1}s fitness {:.0} verified {} tree {}\n{}", b.generation, b.evaluations, t.elapsed().as_secs_f64(), n.body.score.fitness, b.verified_best.is_some(), b.tree().len() / 10, n.body.program.serialize());
    }
}
