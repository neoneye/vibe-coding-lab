//! The genetic algorithm of `../rust/src/ga.rs`, step for step, with its
//! settings open and every program remembering its parents. With the default
//! settings it draws the same random numbers and finds the same programs.

use std::collections::{HashMap, HashSet};
use std::rc::Rc;

use crate::fitness::{Score, TRAIN_SEEDS, VERIFY_ARRIVED};
use crate::ga::{crossover, mutate, random_program, POPULATION};
use crate::goal::{evaluate, verify};
use crate::library::Library;
use crate::program::Program;
use crate::rng::Rng;

#[derive(Clone, Copy, Debug)]
pub struct Settings {
    pub population: usize,
    pub tournament: usize,
    pub crossover: f64,
    /// Chance that a child is a brand-new random program.
    pub strangers: f64,
    /// Extra cost per instruction when programs compete.
    pub brevity: f64,
}

impl Default for Settings {
    fn default() -> Self {
        Settings { population: POPULATION, tournament: 4, crossover: 0.3, strangers: 0.0, brevity: 0.0 }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Origin {
    Library,
    Random,
    Mutation,
    Crossover,
}

pub struct Body {
    pub id: u32,
    pub program: Program,
    pub score: Score,
    pub generation: u32,
    pub origin: Origin,
}

/// A program with its line of ancestors. Lines without living descendants are
/// freed on their own. Of a crossover the first parent carries the line; the
/// second is kept as a graft, without its own ancestors, or memory would grow
/// with every program ever tried.
pub struct Node {
    pub body: Rc<Body>,
    pub parent: Option<Rc<Node>>,
    pub graft: Option<Rc<Body>>,
}

impl Drop for Node {
    fn drop(&mut self) {
        // A loop instead of recursion: lines get thousands of ancestors long.
        let mut next = self.parent.take();
        while let Some(rc) = next {
            match Rc::try_unwrap(rc) {
                Ok(mut n) => next = n.parent.take(),
                Err(_) => break,
            }
        }
    }
}

pub struct Breeder {
    pub course: usize,
    pub settings: Settings,
    rng: Rng,
    pub population: Vec<Rc<Node>>,
    pending: Vec<(Program, Origin)>,
    pub generation: u32,
    pub history: Vec<f64>,
    pub best: Option<Rc<Node>>,
    pub verified_best: Option<Rc<Node>>,
    tried_verify: HashSet<String>,
    steps_in_generation: usize,
    pub evaluations: u64,
}

impl Breeder {
    pub fn new(course: usize, seed: u64, library_seeds: Vec<Program>, settings: Settings) -> Breeder {
        let mut rng = Rng::new(seed ^ 0x5EED_0000 ^ ((course as u64) << 32));
        let size = settings.population.max(8);
        let mut pending: Vec<_> = library_seeds.into_iter().take(size / 4).map(|p| (p, Origin::Library)).collect();
        while pending.len() < size {
            let len = rng.range_i64(2, 10) as usize;
            pending.push((random_program(&mut rng, len), Origin::Random));
        }
        pending.reverse();
        Breeder {
            course,
            settings: Settings { population: size, ..settings },
            rng,
            population: Vec::with_capacity(size),
            pending,
            generation: 0,
            history: Vec::new(),
            best: None,
            verified_best: None,
            tried_verify: HashSet::new(),
            steps_in_generation: 0,
            evaluations: 0,
        }
    }

    fn rank(&self, n: &Node) -> f64 {
        n.body.score.fitness - self.settings.brevity * n.body.program.instructions.len() as f64
    }

    fn tournament(&mut self, best: bool) -> usize {
        let mut pick = self.rng.below(self.population.len() as u64) as usize;
        for _ in 1..self.settings.tournament.max(1) {
            let j = self.rng.below(self.population.len() as u64) as usize;
            let better = self.rank(&self.population[j]) > self.rank(&self.population[pick]);
            if better == best {
                pick = j;
            }
        }
        pick
    }

    fn born(&mut self, program: Program, origin: Origin, parent: Option<Rc<Node>>, graft: Option<Rc<Body>>) -> Rc<Node> {
        self.evaluations += 1;
        let score = evaluate(self.course, &program, &TRAIN_SEEDS);
        let body = Rc::new(Body { id: self.evaluations as u32, program, score, generation: self.generation, origin });
        Rc::new(Node { body, parent, graft })
    }

    fn consider_best(&mut self, n: &Rc<Node>, library: &mut Library) {
        let s = n.body.score;
        if self.best.as_ref().map_or(true, |b| s.fitness > b.body.score.fitness) {
            self.best = Some(n.clone());
        }
        let best = self.best.as_ref().unwrap().body.score.fitness;
        let improves = self.verified_best.as_ref().map_or(true, |v| s.fitness > v.body.score.fitness);
        let near_best = s.fitness >= best - 0.02 * best.abs();
        if s.arrived_frac >= VERIFY_ARRIVED && near_best && improves && self.tried_verify.insert(n.body.program.serialize()) && verify(self.course, &n.body.program) {
            self.verified_best = Some(n.clone());
            library.offer(self.course, n.body.program.clone(), s.fitness, self.generation);
        }
    }

    pub fn step(&mut self, library: &mut Library) {
        if let Some((p, origin)) = self.pending.pop() {
            let n = self.born(p, origin, None, None);
            self.population.push(n.clone());
            self.consider_best(&n, library);
        } else {
            let strangers = self.settings.strangers;
            let n = if strangers > 0.0 && self.rng.chance(strangers) {
                let len = self.rng.range_i64(2, 10) as usize;
                let p = random_program(&mut self.rng, len);
                self.born(p, Origin::Random, None, None)
            } else {
                let a = self.tournament(true);
                let first = self.population[a].clone();
                if self.rng.chance(self.settings.crossover) {
                    let b = self.tournament(true);
                    let second = self.population[b].body.clone();
                    let c = crossover(&first.body.program, &second.program, &mut self.rng);
                    let child = mutate(&c, &mut self.rng);
                    self.born(child, Origin::Crossover, Some(first), Some(second))
                } else {
                    let child = mutate(&first.body.program, &mut self.rng);
                    self.born(child, Origin::Mutation, Some(first), None)
                }
            };
            let loser = self.tournament(false);
            if self.rank(&n) >= self.rank(&self.population[loser]) {
                self.population[loser] = n.clone();
            }
            self.consider_best(&n, library);
        }
        self.steps_in_generation += 1;
        if self.steps_in_generation >= self.settings.population {
            self.steps_in_generation = 0;
            self.generation += 1;
            self.history.push(self.best.as_ref().map_or(f64::NEG_INFINITY, |b| b.body.score.fitness));
        }
    }

    fn roots(&self) -> impl Iterator<Item = &Rc<Node>> {
        self.population.iter().chain(self.best.iter()).chain(self.verified_best.iter())
    }

    /// The family tree of everything alive: `TREE` numbers per node: id,
    /// parent (−1), ancestors skipped on the way to it, graft (−1),
    /// generation, fitness, goal reached, origin, flags (1 alive, 2 best,
    /// 4 best verified, 8 ancestor of the best), instructions. Ancestors with
    /// one child line are skipped, except on the best program's own line where
    /// the fitness changed.
    pub fn tree(&self) -> Vec<f64> {
        let mut nodes: HashMap<u32, &Rc<Node>> = HashMap::new();
        let mut children: HashMap<u32, u32> = HashMap::new();
        let mut flags: HashMap<u32, u32> = HashMap::new();
        for r in self.roots() {
            let mut n = r;
            while nodes.insert(n.body.id, n).is_none() {
                match &n.parent {
                    Some(p) => {
                        *children.entry(p.body.id).or_default() += 1;
                        n = p;
                    }
                    None => break,
                }
            }
        }
        for n in &self.population {
            *flags.entry(n.body.id).or_default() |= 1;
        }
        if let Some(b) = &self.best {
            *flags.entry(b.body.id).or_default() |= 2;
            let mut n = b;
            let mut child_fitness = f64::NAN;
            loop {
                let f = n.body.score.fitness;
                if f != child_fitness {
                    *flags.entry(n.body.id).or_default() |= 8;
                }
                child_fitness = f;
                match &n.parent {
                    Some(p) => n = p,
                    None => break,
                }
            }
        }
        if let Some(v) = &self.verified_best {
            *flags.entry(v.body.id).or_default() |= 4;
        }
        let keep = |n: &Node| n.parent.is_none() || flags.contains_key(&n.body.id) || children.get(&n.body.id).copied().unwrap_or(0) > 1;
        let mut ids: Vec<u32> = nodes.keys().copied().collect();
        ids.sort_unstable();
        let mut out = Vec::new();
        for id in ids {
            let n = nodes[&id];
            if !keep(n) {
                continue;
            }
            let (mut p, mut skipped) = (n.parent.as_ref(), 0);
            while let Some(q) = p {
                if keep(q) {
                    break;
                }
                skipped += 1;
                p = q.parent.as_ref();
            }
            let b = &n.body;
            out.extend_from_slice(&[
                id as f64,
                p.map_or(-1.0, |q| q.body.id as f64),
                skipped as f64,
                n.graft.as_ref().map_or(-1.0, |g| g.id as f64),
                b.generation as f64,
                b.score.fitness,
                b.score.arrived_frac,
                b.origin as u8 as f64,
                flags.get(&id).copied().unwrap_or(0) as f64,
                b.program.instructions.len() as f64,
            ]);
        }
        out
    }

    /// The program of a node of the tree, with its direct parent's and its
    /// graft's, separated by lines with `---`.
    pub fn node_text(&self, id: u32) -> Option<String> {
        for r in self.roots() {
            let mut n = Some(r);
            while let Some(q) = n {
                if q.body.id == id {
                    let text = |b: Option<&Rc<Body>>| b.map_or(String::new(), |b| b.program.serialize());
                    return Some(format!("{}\n---\n{}\n---\n{}", text(Some(&q.body)), text(q.parent.as_ref().map(|p| &p.body)), text(q.graft.as_ref())));
                }
                if q.body.id < id {
                    break; // ancestors are older still
                }
                n = q.parent.as_ref();
            }
        }
        None
    }
}

pub const TREE: usize = 10;
