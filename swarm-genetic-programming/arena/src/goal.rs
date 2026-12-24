//! What a swarm is asked to do, and how well it did.

use crate::course::arena;
use crate::fitness::{self, Score, VALIDATION_SEEDS, VERIFY_ARRIVED};
use crate::program::Program;
use crate::world::{CreatureState, World, CREATURE, EMPTY, FOOD};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Goal {
    /// Everybody out through an exit (the goal of the ten courses).
    Escape,
    /// Eat all the food.
    Eat,
    /// Solve every riddle.
    Riddles,
    /// Leave a mark on every cell of the floor.
    Paint,
    /// End as one group: every member next to another one.
    Huddle,
    /// End with nobody closer than `ROOM` cells.
    Spread,
}

pub const ROOM: i32 = 3;

pub const GOALS: [Goal; 6] = [Goal::Escape, Goal::Eat, Goal::Riddles, Goal::Paint, Goal::Huddle, Goal::Spread];

impl Goal {
    pub fn from_index(i: usize) -> Goal {
        GOALS.get(i).copied().unwrap_or(Goal::Escape)
    }
    pub fn index(self) -> usize {
        GOALS.iter().position(|&g| g == self).unwrap()
    }
}

/// Fraction of the goal reached in the world as it stands, 0..=1.
pub fn reached(w: &World, goal: Goal) -> f64 {
    let n = w.creatures.len().max(1) as f64;
    match goal {
        Goal::Escape => w.arrived() as f64 / n,
        Goal::Eat => w.food_eaten as f64 / w.food_total.max(1) as f64,
        Goal::Riddles => w.stations.iter().filter(|s| s.solved).count() as f64 / w.stations.len().max(1) as f64,
        Goal::Paint => {
            let (mut floor, mut marked) = (0, 0);
            for (i, &k) in w.kind.iter().enumerate() {
                if matches!(k, EMPTY | CREATURE | FOOD) {
                    floor += 1;
                    marked += (w.marks[i] != 0) as usize;
                }
            }
            marked as f64 / floor.max(1) as f64
        }
        Goal::Huddle => largest_group(w) as f64 / n,
        Goal::Spread => distances(w).iter().filter(|&&d| d >= ROOM).count() as f64 / n,
    }
}

fn on_grid(w: &World) -> Vec<(i32, i32)> {
    w.creatures.iter().filter(|c| c.state != CreatureState::Out).map(|c| (c.x as i32, c.y as i32)).collect()
}

fn cheb(a: (i32, i32), b: (i32, i32)) -> i32 {
    (a.0 - b.0).abs().max((a.1 - b.1).abs())
}

/// Distance from every creature on the grid to its nearest neighbour.
fn distances(w: &World) -> Vec<i32> {
    let p = on_grid(w);
    (0..p.len()).map(|i| (0..p.len()).filter(|&j| j != i).map(|j| cheb(p[i], p[j])).min().unwrap_or(ROOM)).collect()
}

fn largest_group(w: &World) -> usize {
    let p = on_grid(w);
    let mut seen = vec![false; p.len()];
    let mut best = 0;
    for s in 0..p.len() {
        if seen[s] {
            continue;
        }
        seen[s] = true;
        let mut stack = vec![s];
        let mut size = 0;
        while let Some(i) = stack.pop() {
            size += 1;
            for j in 0..p.len() {
                if !seen[j] && cheb(p[i], p[j]) <= 1 {
                    seen[j] = true;
                    stack.push(j);
                }
            }
        }
        best = best.max(size);
    }
    best
}

/// Nothing is left to do, so the run may stop before the tick limit.
pub fn finished(w: &World, goal: Goal) -> bool {
    match goal {
        Goal::Eat => w.food_eaten >= w.food_total,
        Goal::Riddles => !w.stations.is_empty() && w.stations.iter().all(|s| s.solved),
        Goal::Paint => reached(w, goal) >= 1.0,
        _ => false,
    }
}

pub fn done(w: &World, goal: Goal) -> bool {
    w.done() || finished(w, goal)
}

fn run(course: usize, programs: &[Program], seed: u64, goal: Goal) -> World {
    let mut w = World::new(course, seed, programs.to_vec());
    while !done(&w, goal) {
        w.step();
    }
    w
}

/// 1000 × goal reached, plus smaller credit for getting nearer to it, less
/// 20 × time used and 0.5 per instruction (the weights of the courses).
fn score(w: &World, goal: Goal, program_len: usize) -> Score {
    let r = reached(w, goal);
    let hint = match goal {
        Goal::Riddles => {
            let k = w.stations.len().max(1) as f64;
            w.stations
                .iter()
                .map(|s| {
                    let close = match (s.solved, s.best_err) {
                        (true, _) => 1.0,
                        (false, i64::MAX) => 0.0,
                        (false, e) => 1.0 / (1.0 + (1.0 + e as f64).log2()),
                    };
                    50.0 * close + 30.0 * s.read as u8 as f64
                })
                .sum::<f64>()
                / k
        }
        Goal::Spread => {
            let d = distances(w);
            100.0 * d.iter().map(|&d| d.min(ROOM) as f64 / ROOM as f64).sum::<f64>() / d.len().max(1) as f64
        }
        Goal::Huddle => {
            // smaller spread around the middle of the swarm
            let p = on_grid(w);
            let n = p.len().max(1) as f64;
            let (mx, my) = (p.iter().map(|c| c.0 as f64).sum::<f64>() / n, p.iter().map(|c| c.1 as f64).sum::<f64>() / n);
            let r = p.iter().map(|c| (c.0 as f64 - mx).abs().max((c.1 as f64 - my).abs())).sum::<f64>() / n;
            100.0 / (1.0 + 0.3 * r)
        }
        _ => 0.0,
    };
    let ticks = if w.stalled && !matches!(goal, Goal::Huddle | Goal::Spread) { w.params.ticks } else { w.tick };
    let fitness = 1000.0 * r + hint - 20.0 * ticks as f64 / w.params.ticks.max(1) as f64 - 0.5 * program_len as f64;
    Score { fitness, arrived_frac: r, solved_frac: 0.0, ticks_used: ticks }
}

/// Mean score over `seeds`; the courses' own scoring where the goal is theirs.
pub fn evaluate(course: usize, p: &Program, seeds: &[u64]) -> Score {
    let goal = arena(course).goal;
    if goal == Goal::Escape {
        return fitness::evaluate(course, std::slice::from_ref(p), seeds);
    }
    let mut t = Score::default();
    for &seed in seeds {
        let s = score(&run(course, std::slice::from_ref(p), seed, goal), goal, p.instructions.len());
        t.fitness += s.fitness;
        t.arrived_frac += s.arrived_frac;
        t.ticks_used += s.ticks_used;
    }
    let k = seeds.len().max(1) as f64;
    Score { fitness: t.fitness / k, arrived_frac: t.arrived_frac / k, solved_frac: 0.0, ticks_used: (t.ticks_used as f64 / k).round() as u32 }
}

/// How much of the goal the program reaches on each held-out seed.
pub fn exam(course: usize, p: &Program) -> Vec<f64> {
    let goal = arena(course).goal;
    VALIDATION_SEEDS.iter().map(|&seed| reached(&run(course, std::slice::from_ref(p), seed, goal), goal)).collect()
}

pub fn verify(course: usize, p: &Program) -> bool {
    let goal = arena(course).goal;
    if goal == Goal::Escape {
        return fitness::verify(course, std::slice::from_ref(p));
    }
    VALIDATION_SEEDS.iter().all(|&seed| reached(&run(course, std::slice::from_ref(p), seed, goal), goal) >= VERIFY_ARRIVED)
}
