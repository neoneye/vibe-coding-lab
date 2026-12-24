//! The arena engine: everything in `../rust/src` compiled as it is, plus
//!
//! - more arenas and goals than "everybody out", and one the visitor draws
//!   (`course`, `goal`),
//! - a trace of every instruction a creature executes (`interp`),
//! - the same genetic algorithm with its settings open and a record of who
//!   descends from whom (`breed`).
//!
//! `test.mjs` checks that this engine and `swarm_wasm.js` give the same
//! results on the ten original courses, tick for tick and program for program.

pub mod breed;
pub mod course;
pub mod ffi;
#[path = "../../rust/src/fitness.rs"]
pub mod fitness;
#[path = "../../rust/src/ga.rs"]
pub mod ga;
pub mod goal;
pub mod interp;
#[path = "../../rust/src/library.rs"]
pub mod library;
#[path = "../../rust/src/path.rs"]
pub mod path;
#[path = "../../rust/src/program.rs"]
pub mod program;
#[path = "../../rust/src/reference.rs"]
pub mod reference;
#[path = "../../rust/src/registry.rs"]
pub mod registry;
#[path = "../../rust/src/rng.rs"]
pub mod rng;
#[path = "../../rust/src/world.rs"]
pub mod world;
