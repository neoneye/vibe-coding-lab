//! Plain `extern "C"` exports. Those that `../rust/src/ffi.rs` has too keep
//! their names and meaning, so a page can talk to either engine.

use std::cell::RefCell;

use crate::breed::{Breeder, Settings, TREE};
use crate::course::{self, arena, courses};
use crate::fitness::TRAIN_SEEDS;
use crate::goal;
use crate::interp;
use crate::library::Library;
use crate::program::Program;
use crate::registry::FUNCTIONS;
use crate::world::{CreatureState, Flags, World};

#[derive(Default)]
struct State {
    breeder: Option<Breeder>,
    settings: Settings,
    use_library: Option<bool>,
    library: Option<Library>,
    replay: Option<World>,
    replay_goal: Option<goal::Goal>,
    flags: Flags,
    input: Vec<u8>,
    out: Vec<u8>,
    ints: Vec<i32>,
    marks: Vec<i32>,
    regs: Vec<i64>,
    floats: Vec<f64>,
}

impl State {
    fn library(&mut self) -> &mut Library {
        self.library.get_or_insert_with(Library::new)
    }
    fn set_out(&mut self, s: &str) -> u32 {
        self.out.clear();
        self.out.extend_from_slice(s.as_bytes());
        self.out.len() as u32
    }
    fn input_text(&self, len: u32) -> String {
        String::from_utf8_lossy(&self.input[..(len as usize).min(self.input.len())]).into_owned()
    }
}

thread_local! {
    static STATE: RefCell<State> = RefCell::new(State::default());
}

fn with<R>(f: impl FnOnce(&mut State) -> R) -> R {
    STATE.with(|s| f(&mut s.borrow_mut()))
}

fn clamp_course(i: u32) -> usize {
    (i as usize).min(courses().len() - 1)
}

#[no_mangle]
pub extern "C" fn buf_alloc(len: u32) -> *mut u8 {
    with(|s| {
        s.input.resize(len as usize, 0);
        s.input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn out_ptr() -> *const u8 {
    with(|s| s.out.as_ptr())
}

#[no_mangle]
pub extern "C" fn out_len() -> u32 {
    with(|s| s.out.len() as u32)
}

#[no_mangle]
pub extern "C" fn course_count() -> u32 {
    courses().len() as u32
}

#[no_mangle]
pub extern "C" fn course_info(i: u32) -> u32 {
    let Some(c) = courses().get(i as usize) else { return with(|s| s.set_out("")) };
    let (w, h) = (c.map.lines().next().map_or(0, str::len), c.map.lines().count());
    let text = format!("{}\n{}\n{}\n{}\n{}\n{}\n{}", c.name, c.description, w, h, c.params.swarm, c.params.ticks, c.evolution);
    with(|s| s.set_out(&text))
}

/// Goal, parameters and map, in the form `custom_set` reads.
#[no_mangle]
pub extern "C" fn arena_text(i: u32) -> u32 {
    let text = course::describe(arena(i as usize));
    with(|s| s.set_out(&text))
}

/// Replaces the visitor's arena (the last one). 0, or 1 with a message in out.
#[no_mangle]
pub extern "C" fn custom_set(len: u32) -> i32 {
    with(|s| {
        let text = s.input_text(len);
        match course::set_custom(&text) {
            Err(e) => {
                s.set_out(&e);
                1
            }
            Ok(()) => {
                // programs verified on the arena as it was no longer count
                let i = course::custom_index();
                s.library().entries[i].clear();
                0
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn function_info() -> u32 {
    let text: Vec<String> = FUNCTIONS.iter().map(|f| format!("{}\tf{}{}\t{}\t{}", f.id, f.inputs, f.outputs, f.name, f.doc)).collect();
    with(|s| s.set_out(&text.join("\n")))
}

#[no_mangle]
pub extern "C" fn reference_text(i: u32) -> u32 {
    with(|s| s.set_out(arena(i as usize).reference))
}

/// The fixed program that half of the swarm runs on a mixed arena.
#[no_mangle]
pub extern "C" fn partner_text() -> u32 {
    with(|s| s.set_out(crate::reference::WANDERER))
}

// ---------- evolution ----------

#[no_mangle]
pub extern "C" fn ga_settings(population: u32, tournament: u32, crossover: f64, strangers: f64, brevity: f64, use_library: u32) {
    with(|s| {
        s.settings = Settings {
            population: (population as usize).clamp(8, 2000),
            tournament: (tournament as usize).clamp(1, 50),
            crossover: crossover.clamp(0.0, 1.0),
            strangers: strangers.clamp(0.0, 1.0),
            brevity: brevity.clamp(0.0, 100.0),
        };
        s.use_library = Some(use_library != 0);
    })
}

#[no_mangle]
pub extern "C" fn ga_new(i: u32, seed: u32) {
    with(|s| {
        let course = clamp_course(i);
        let seeds = if s.use_library.unwrap_or(true) { s.library().seeds_for(course) } else { vec![] };
        s.breeder = Some(Breeder::new(course, seed as u64, seeds, s.settings));
    })
}

#[no_mangle]
pub extern "C" fn ga_steps(n: u32) {
    with(|s| {
        let mut library = s.library.take().unwrap_or_default();
        if let Some(b) = s.breeder.as_mut() {
            for _ in 0..n {
                b.step(&mut library);
            }
        }
        s.library = Some(library);
    })
}

fn breeder<R>(none: R, f: impl FnOnce(&Breeder) -> R) -> R {
    with(|s| s.breeder.as_ref().map_or(none, f))
}

#[no_mangle]
pub extern "C" fn ga_generation() -> u32 {
    breeder(0, |b| b.generation)
}

#[no_mangle]
pub extern "C" fn ga_evaluations() -> f64 {
    breeder(0.0, |b| b.evaluations as f64)
}

#[no_mangle]
pub extern "C" fn ga_best_fitness() -> f64 {
    breeder(0.0, |b| b.best.as_ref().map_or(f64::NEG_INFINITY, |n| n.body.score.fitness))
}

#[no_mangle]
pub extern "C" fn ga_best_arrived() -> f64 {
    breeder(0.0, |b| b.best.as_ref().map_or(0.0, |n| n.body.score.arrived_frac))
}

#[no_mangle]
pub extern "C" fn ga_best_text() -> u32 {
    let text = breeder(String::new(), |b| b.best.as_ref().map_or(String::new(), |n| n.body.program.serialize()));
    with(|s| s.set_out(&text))
}

#[no_mangle]
pub extern "C" fn ga_has_verified() -> u32 {
    breeder(0, |b| b.verified_best.is_some() as u32)
}

#[no_mangle]
pub extern "C" fn ga_history_ptr() -> *const f64 {
    breeder(std::ptr::null(), |b| b.history.as_ptr())
}

#[no_mangle]
pub extern "C" fn ga_history_len() -> u32 {
    breeder(0, |b| b.history.len() as u32)
}

/// Builds the family tree; returns the number of nodes. Data at `floats_ptr`,
/// `tree_width` numbers per node.
#[no_mangle]
pub extern "C" fn ga_tree() -> u32 {
    with(|s| {
        s.floats = s.breeder.as_ref().map_or(Vec::new(), |b| b.tree());
        (s.floats.len() / TREE) as u32
    })
}

#[no_mangle]
pub extern "C" fn tree_width() -> u32 {
    TREE as u32
}

#[no_mangle]
pub extern "C" fn floats_ptr() -> *const f64 {
    with(|s| s.floats.as_ptr())
}

/// Program, parent and graft of a node (0 when it is no longer known).
#[no_mangle]
pub extern "C" fn ga_node_text(id: u32) -> u32 {
    let text = breeder(None, |b| b.node_text(id)).unwrap_or_default();
    with(|s| s.set_out(&text))
}

// ---------- library ----------

#[no_mangle]
pub extern "C" fn library_count(i: u32) -> u32 {
    with(|s| s.library().entries.get(i as usize).map_or(0, |l| l.len() as u32))
}

#[no_mangle]
pub extern "C" fn library_text() -> u32 {
    with(|s| {
        let text = s.library().to_text();
        s.set_out(&text)
    })
}

/// Merges a pasted library; every program is verified and scored again.
#[no_mangle]
pub extern "C" fn library_load(len: u32) -> i32 {
    with(|s| {
        let text = s.input_text(len);
        match Library::from_text(&text) {
            Err(e) => {
                s.set_out(&e.to_string());
                e.line.max(1) as i32
            }
            Ok(pasted) => {
                let (mut kept, mut rejected) = (0, 0);
                for (course, list) in pasted.entries.into_iter().enumerate() {
                    for entry in list {
                        if goal::verify(course, &entry.program) {
                            let fitness = goal::evaluate(course, &entry.program, &TRAIN_SEEDS).fitness;
                            s.library().offer(course, entry.program, fitness, entry.generation);
                            kept += 1;
                        } else {
                            rejected += 1;
                        }
                    }
                }
                s.set_out(&format!("kept {}, rejected {}", kept, rejected));
                0
            }
        }
    })
}

/// Runs the program in the input buffer on the eight held-out seeds of an
/// arena. Returns 8 (floats: goal reached on each) or 0 for a bad program.
#[no_mangle]
pub extern "C" fn exam(i: u32, len: u32) -> u32 {
    with(|s| {
        let Ok(p) = Program::parse(&s.input_text(len)) else { return 0 };
        s.floats = goal::exam(clamp_course(i), &p);
        s.floats.len() as u32
    })
}

// ---------- replay ----------

/// Which exchanges work in the next replay: 1 tell, 2 marks, 4 teach.
#[no_mangle]
pub extern "C" fn replay_flags(bits: u32) {
    with(|s| s.flags = Flags { tell: bits & 1 != 0, marks: bits & 2 != 0, teach: bits & 4 != 0 });
}

#[no_mangle]
pub extern "C" fn replay_new(i: u32, seed: u32, text_len: u32) -> i32 {
    with(|s| {
        let course = clamp_course(i);
        let program = if text_len == 0 {
            s.breeder.as_ref().and_then(|b| b.best.as_ref()).map(|n| n.body.program.clone()).unwrap_or_default()
        } else {
            match Program::parse(&s.input_text(text_len)) {
                Ok(p) => p,
                Err(e) => {
                    s.set_out(&e.to_string());
                    return e.line.max(1) as i32;
                }
            }
        };
        let mut w = World::new(course, seed as u64, vec![program]);
        w.flags = s.flags;
        interp::clear_trace();
        s.replay_goal = Some(arena(course).goal);
        s.replay = Some(w);
        0
    })
}

fn replay_done(s: &State) -> bool {
    match (&s.replay, s.replay_goal) {
        (Some(w), Some(g)) => goal::done(w, g),
        _ => true,
    }
}

/// Advances the replay one tick, recording the trace; 1 when it is finished.
#[no_mangle]
pub extern "C" fn replay_step() -> u32 {
    with(|s| {
        interp::clear_trace();
        if replay_done(s) {
            return 1;
        }
        interp::set_trace(true);
        s.replay.as_mut().unwrap().step();
        interp::set_trace(false);
        replay_done(s) as u32
    })
}

/// Copies the last tick's trace to `floats`; returns the number of records.
#[no_mangle]
pub extern "C" fn replay_trace() -> u32 {
    with(|s| {
        interp::with_trace(|t| {
            s.floats.clear();
            s.floats.extend_from_slice(t);
        });
        (s.floats.len() / interp::RECORD) as u32
    })
}

fn replay<R>(none: R, f: impl FnOnce(&World) -> R) -> R {
    with(|s| s.replay.as_ref().map_or(none, f))
}

/// Fraction of the goal reached now.
#[no_mangle]
pub extern "C" fn replay_reached() -> f64 {
    with(|s| match (&s.replay, s.replay_goal) {
        (Some(w), Some(g)) => goal::reached(w, g),
        _ => 0.0,
    })
}

#[no_mangle]
pub extern "C" fn replay_food_eaten() -> u32 {
    replay(0, |w| w.food_eaten)
}

#[no_mangle]
pub extern "C" fn replay_food_total() -> u32 {
    replay(0, |w| w.food_total)
}

#[no_mangle]
pub extern "C" fn replay_stalled() -> u32 {
    replay(0, |w| w.stalled as u32)
}

#[no_mangle]
pub extern "C" fn replay_tick() -> u32 {
    replay(0, |w| w.tick)
}

#[no_mangle]
pub extern "C" fn replay_w() -> u32 {
    replay(0, |w| w.w as u32)
}

#[no_mangle]
pub extern "C" fn replay_h() -> u32 {
    replay(0, |w| w.h as u32)
}

#[no_mangle]
pub extern "C" fn replay_arrived() -> u32 {
    replay(0, |w| w.arrived() as u32)
}

#[no_mangle]
pub extern "C" fn replay_creature_count() -> u32 {
    replay(0, |w| w.creatures.len() as u32)
}

#[no_mangle]
pub extern "C" fn replay_station_count() -> u32 {
    replay(0, |w| w.stations.len() as u32)
}

#[no_mangle]
pub extern "C" fn replay_cells_ptr() -> *const u8 {
    replay(std::ptr::null(), |w| w.kind.as_ptr())
}

#[no_mangle]
pub extern "C" fn replay_creatures_ptr() -> *const i32 {
    with(|s| {
        let Some(w) = s.replay.as_ref() else { return std::ptr::null() };
        s.ints.clear();
        for c in &w.creatures {
            let state = match c.state {
                CreatureState::Active => 0,
                CreatureState::Out => 1,
                CreatureState::Exhausted => 2,
            };
            s.ints.extend_from_slice(&[
                c.id as i32,
                c.x as i32,
                c.y as i32,
                state,
                c.energy.clamp(i32::MIN as i64, i32::MAX as i64) as i32,
                c.prog as i32,
                c.last_status as i32,
                c.last_error.is_some() as i32,
            ]);
        }
        s.ints.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn replay_regs_ptr(index: u32) -> *const i64 {
    with(|s| {
        let regs = s.replay.as_ref().and_then(|w| w.creatures.get(index as usize)).map(|c| c.regs);
        s.regs = regs.map_or(vec![0; 16], |r| r.to_vec());
        s.regs.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn replay_stations_ptr() -> *const i32 {
    with(|s| {
        let Some(w) = s.replay.as_ref() else { return std::ptr::null() };
        s.ints.clear();
        for st in &w.stations {
            let err = if st.best_err == i64::MAX { -1 } else { st.best_err.min(i32::MAX as i64) as i32 };
            s.ints.extend_from_slice(&[st.x as i32, st.y as i32, st.solved as i32, err]);
        }
        s.ints.as_ptr()
    })
}

/// The riddles: x, a0, a1, a2, a3 and the right answer, 6 floats each.
#[no_mangle]
pub extern "C" fn replay_tasks() -> u32 {
    with(|s| {
        s.floats.clear();
        let Some(w) = s.replay.as_ref() else { return 0 };
        for st in &w.stations {
            s.floats.extend(st.params.iter().map(|&v| v as f64));
            s.floats.push(st.truth().map_or(f64::NAN, |t| t as f64));
        }
        w.stations.len() as u32
    })
}

#[no_mangle]
pub extern "C" fn replay_marks_ptr() -> *const i32 {
    with(|s| {
        let Some(w) = s.replay.as_ref() else { return std::ptr::null() };
        s.marks = w.marks.iter().map(|&m| m.clamp(i32::MIN as i64, i32::MAX as i64) as i32).collect();
        s.marks.as_ptr()
    })
}
