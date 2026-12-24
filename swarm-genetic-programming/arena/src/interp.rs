//! The interpreter of `../rust`, with an optional trace.
//!
//! Tracing steps through the program one instruction at a time and lets the
//! original interpreter execute each of them, so arithmetic, calls and errors
//! are the original's by construction; only the loop bookkeeping is repeated.

use std::cell::{Cell, RefCell};

use crate::program::{Instruction, Program, Src};

#[path = "../../rust/src/interp.rs"]
mod base;
pub use base::{EvalError, Host, RunOutcome, INSTRUCTION_CAP, MAX_LOOP_COUNT};

/// Numbers per trace record.
pub const RECORD: usize = 8;

thread_local! {
    static ON: Cell<bool> = const { Cell::new(false) };
    /// Records of `RECORD` numbers. A run starts with
    /// `[-1, x, y, 0, …]` and ends with `[-2, executed, error, hit_cap, …]`;
    /// in between `[pc, target, value, call id or -1, in 0, in 1, outputs, loop count]`.
    static TRACE: RefCell<Vec<f64>> = const { RefCell::new(Vec::new()) };
}

pub fn set_trace(on: bool) {
    ON.with(|t| t.set(on));
}

pub fn clear_trace() {
    TRACE.with(|t| t.borrow_mut().clear());
}

pub fn with_trace<R>(f: impl FnOnce(&Vec<f64>) -> R) -> R {
    TRACE.with(|t| f(&t.borrow()))
}

fn push(r: [f64; RECORD]) {
    TRACE.with(|t| t.borrow_mut().extend_from_slice(&r));
}

pub fn run(p: &Program, regs: &mut [i64; 16], host: &mut dyn Host, cap: u32) -> RunOutcome {
    if !ON.with(|t| t.get()) {
        return base::run(p, regs, host, cap);
    }
    // my_position has no side effects; it tells whose run this is.
    let mut at = [-1i64; 2];
    let _ = host.call(0, 0, 2, &[], &mut at);
    push([-1.0, at[0] as f64, at[1] as f64, 0.0, 0.0, 0.0, 0.0, 0.0]);
    let outcome = run_traced(p, regs, host, cap);
    push([-2.0, outcome.executed as f64, outcome.error.is_some() as u8 as f64, outcome.hit_cap as u8 as f64, 0.0, 0.0, 0.0, 0.0]);
    outcome
}

fn run_traced(p: &Program, regs: &mut [i64; 16], host: &mut dyn Host, cap: u32) -> RunOutcome {
    let mut outcome = RunOutcome { executed: 0, error: None, hit_cap: false };
    let mut loops: Vec<(usize, i64)> = Vec::new();
    let mut pc = 0;
    while pc < p.instructions.len() {
        if outcome.executed >= cap {
            outcome.hit_cap = true;
            break;
        }
        outcome.executed += 1;
        let ins = p.instructions[pc];
        let here = pc as f64;
        match ins {
            Instruction::LoopBegin(src) => {
                let count = match src {
                    Src::Reg(r) => regs[r as usize],
                    Src::Const(c) => c,
                }
                .clamp(0, MAX_LOOP_COUNT);
                push([here, -1.0, 0.0, -1.0, 0.0, 0.0, 0.0, count as f64]);
                if count == 0 {
                    pc = loop_end(p, pc);
                } else {
                    loops.push((pc, count));
                }
            }
            Instruction::LoopEnd => {
                push([here, -1.0, 0.0, -1.0, 0.0, 0.0, 0.0, 0.0]);
                if let Some(top) = loops.last_mut() {
                    top.1 -= 1;
                    if top.1 > 0 {
                        pc = top.0;
                    } else {
                        loops.pop();
                    }
                }
            }
            _ => {
                let (target, id, ins_, outs) = match ins {
                    Instruction::Calc { target, .. } => (target as usize, -1.0, [0.0; 2], 0.0),
                    Instruction::Call { inputs, outputs, target, source } => {
                        let s = source as usize;
                        let arg = |k: usize| if inputs as usize > k { regs[s + 1 + k] as f64 } else { 0.0 };
                        (target as usize, regs[s] as f64, [arg(0), arg(1)], outputs as f64)
                    }
                    _ => unreachable!(),
                };
                let one = Program { instructions: vec![ins] };
                let r = base::run(&one, regs, host, 1);
                push([here, target as f64, regs[target.min(15)] as f64, id, ins_[0], ins_[1], outs, 0.0]);
                if r.error.is_some() {
                    outcome.error = r.error;
                    break;
                }
            }
        }
        pc += 1;
    }
    outcome
}

fn loop_end(p: &Program, begin: usize) -> usize {
    let mut depth = 0;
    for (i, ins) in p.instructions.iter().enumerate().skip(begin) {
        match ins {
            Instruction::LoopBegin(_) => depth += 1,
            Instruction::LoopEnd => {
                depth -= 1;
                if depth == 0 {
                    return i;
                }
            }
            _ => {}
        }
    }
    p.instructions.len()
}
