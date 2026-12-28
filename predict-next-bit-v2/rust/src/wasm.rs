//! One instance per browser worker. Copy bytes to input() immediately
//! before init/replace_corpus/sample, and read the output before another call into WASM.
use super::*;
use std::cell::RefCell;

#[derive(Default)]
struct State {
    session: Option<Session>,
    input: Vec<u8>,
    sample: Vec<u8>,
    report: Vec<F>,
    activity: Activity,
}
thread_local! { static STATE: RefCell<State> = RefCell::default(); }

#[derive(Default)]
struct Activity {
    baseline: Vec<F>,
    hits: Vec<u32>,
    secondary_hits: Vec<u32>,
    changes: Vec<(usize, f64)>,
}

impl Activity {
    fn measure(&mut self, model: &mut dyn Params) {
        self.changes.clear();
        let mut i = 0;
        model.visit(&mut |p| {
            for &w in &p.w {
                let delta = (w as f64 - self.baseline[i] as f64).abs();
                if delta > 0. {
                    self.changes.push((i, delta));
                }
                self.baseline[i] = w;
                i += 1;
            }
        });
        // Partition only the two rank bands. File position breaks ties at either cutoff.
        let mut band = self.changes.as_mut_slice();
        for (limit, counts) in [(100, &mut self.hits), (900, &mut self.secondary_hits)] {
            if band.len() > limit {
                band.select_nth_unstable_by(limit, |a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
            }
            let (selected, rest) = band.split_at_mut(band.len().min(limit));
            for &(index, _) in selected.iter() {
                counts[index] += 1;
            }
            band = rest;
        }
    }
}

#[no_mangle]
pub extern "C" fn input(len: usize) -> *mut u8 {
    STATE.with_borrow_mut(|s| {
        s.input.resize(len, 0);
        s.input.as_mut_ptr()
    })
}

fn architecture(id: u32) -> Option<Architecture> {
    match id {
        0 => Some(Architecture::Forward),
        1 => Some(Architecture::Transformer),
        2 => Some(Architecture::Looped),
        3 => Some(Architecture::Ncm),
        _ => None,
    }
}

/// Count the same parameters as training, without touching session or corpus state.
#[no_mangle]
pub extern "C" fn parameter_count(
    arch: u32,
    width: usize,
    depth: usize,
    heads: usize,
    flags: u32,
) -> usize {
    let Some(arch) = architecture(arch) else {
        return 0;
    };
    let c = Config {
        arch,
        width,
        depth,
        heads,
        flags,
        bytes: 1,
        ..Config::default()
    };
    if Session::validate(c).is_err() {
        return 0;
    }
    let layout = Layout::new(flags, false, c.seed);
    count(Model::new(&layout, &c).params())
}

#[no_mangle]
pub extern "C" fn init(
    arch: u32,
    width: usize,
    depth: usize,
    bytes: usize,
    seed: u32,
    flags: u32,
    shuffle: bool,
    explore: F,
    threshold: F,
    memory_rate: F,
    heads: usize,
    weight_decay: F,
    random_padding: bool,
    rope_2d: bool,
) -> usize {
    STATE.with_borrow_mut(|s| {
        let Some(arch) = architecture(arch) else {
            return 0;
        };
        let c = Config {
            arch,
            width,
            depth,
            bytes,
            seed: seed as u64,
            flags,
            shuffle,
            explore,
            threshold,
            memory_rate,
            heads,
            weight_decay,
            random_padding,
            rope_2d,
            ..Config::default()
        };
        let Ok(net) = Session::new(c, std::mem::take(&mut s.input)) else {
            return 0;
        };
        let params = net.params;
        s.activity = Activity {
            hits: vec![0; params],
            secondary_hits: vec![0; params],
            ..Activity::default()
        };
        s.report = net.layout.positions.iter().map(|&p| p as F).collect();
        s.session = Some(net);
        params
    })
}

#[no_mangle]
pub extern "C" fn set_rope_2d(enabled: bool) -> bool {
    STATE.with_borrow_mut(|s| {
        s.session
            .as_mut()
            .is_some_and(|net| net.set_rope_2d(enabled).is_ok())
    })
}

#[no_mangle]
pub extern "C" fn tune(
    bytes: usize,
    explore: F,
    threshold: F,
    memory_rate: F,
    weight_decay: F,
) -> bool {
    STATE.with_borrow_mut(|s| {
        s.session.as_mut().is_some_and(|net| {
            net.tune(bytes, explore, threshold, memory_rate, weight_decay)
                .is_ok()
        })
    })
}

#[no_mangle]
pub extern "C" fn replace_corpus() -> bool {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else {
            return false;
        };
        net.replace_corpus(std::mem::take(&mut s.input))
    })
}

#[no_mangle]
pub extern "C" fn report() -> *const F {
    STATE.with_borrow(|s| s.report.as_ptr())
}

#[no_mangle]
pub extern "C" fn activity_counts() -> *const u32 {
    STATE.with_borrow(|s| s.activity.hits.as_ptr())
}

#[no_mangle]
pub extern "C" fn secondary_counts() -> *const u32 {
    STATE.with_borrow(|s| s.activity.secondary_hits.as_ptr())
}

#[no_mangle]
pub extern "C" fn training_mask(phase_steps: u32) -> bool {
    STATE.with_borrow_mut(|s| {
        s.session
            .as_mut()
            .is_some_and(|net| net.set_training_groups(&s.input, phase_steps))
    })
}

/// Report tensor boundaries in exactly the same order as save_weights.
/// Keep empty tensors so their indices still match the model's parameter list.
#[no_mangle]
pub extern "C" fn parameter_sizes() -> usize {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else { return 0 };
        s.report.clear();
        net.model
            .params()
            .visit(&mut |p| s.report.push(p.w.len() as F));
        s.report.len()
    })
}

/// Store parameters in the same visit order used by the optimizer.
#[no_mangle]
pub extern "C" fn save_weights() -> usize {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else { return 0 };
        s.report.clear();
        net.model
            .params()
            .visit(&mut |p| s.report.extend_from_slice(&p.w));
        s.report.len()
    })
}

/// Load into a newly initialized session. Validate the entire input before writing.
#[no_mangle]
pub extern "C" fn load_weights() -> bool {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else {
            return false;
        };
        if s.input.len() != net.params * size_of::<F>() {
            return false;
        }
        let (words, _) = s.input.as_chunks::<{ size_of::<F>() }>();
        let mut values = words.iter().copied().map(F::from_le_bytes);
        if !values.clone().all(F::is_finite) {
            return false;
        }
        net.model.params().visit(&mut |p| {
            for w in &mut p.w {
                *w = values.next().unwrap();
            }
        });
        true
    })
}

fn bit_feedback(mode: u32) -> BitFeedback {
    match mode {
        1 => BitFeedback::Probability,
        2 => BitFeedback::Rounded,
        _ => BitFeedback::Original,
    }
}

#[no_mangle]
pub extern "C" fn train(
    steps: usize,
    lr: F,
    noise: F,
    cycle: bool,
    feedback: u32,
    predicted_counts: bool,
    extra_order: i32,
    bit_order: i32,
) -> bool {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else {
            return false;
        };
        if !(0.0..=1.0).contains(&noise) {
            return false;
        }
        net.config.training_feedback = bit_feedback(feedback);
        net.config.predicted_counts = predicted_counts;
        // Omitted arguments from the native JS examples arrive as zero
        // and keep the original fixed seeded order.
        net.config.extra_order = match extra_order {
            -2 => ExtraOrder::Disabled,
            -1 => ExtraOrder::Reshuffle,
            0..=4 => ExtraOrder::Pool(extra_order.max(1) as usize),
            _ => return false,
        };
        net.config.bit_order = match bit_order {
            -2 => BitOrder::Ascending,
            -1 => BitOrder::Reshuffle,
            0 | 1 => BitOrder::Seeded,
            2 => BitOrder::EitherDirection,
            _ => return false,
        };
        net.config.training_noise = noise;
        net.config.cycle_noise = cycle;
        // Capture the starting point after any imported weights have loaded.
        if s.activity.baseline.is_empty() {
            net.model
                .params()
                .visit(&mut |p| s.activity.baseline.extend_from_slice(&p.w));
        }
        let mut stats = Stats::default();
        for _ in 0..steps {
            if net.train(lr, &mut stats).is_err() {
                return false;
            }
            if net.optimizer.t % 100 == 0 {
                s.activity.measure(net.model.params());
            }
        }
        s.report.clear();
        s.report.extend([
            stats.bits as F,
            stats.correct as F,
            stats.loss,
            stats.retries as F,
            stats.random as F,
        ]);
        s.report.extend(&stats.errors[..net.layout.aux]);
        if net.layout.split {
            s.report.push(stats.inferred_correct as F);
        }
        // Append six additive fields per enabled bound after the original metrics.
        for (task, directions) in net.layout.tasks.iter().zip(stats.bounds) {
            if task.is_bound() {
                for misses in directions {
                    s.report
                        .extend([misses.count as F, misses.distance, misses.penalty]);
                }
            }
        }
        // Per output, sum of absolute errors in count units, then rounded misses.
        for (i, task) in net.layout.tasks[..net.layout.aux].iter().enumerate() {
            let [low, high] = stats.rounded_misses[i];
            s.report
                .extend([stats.errors[i] * task.scale(), low as F, high as F]);
        }
        for interval in &stats.intervals[..net.layout.intervals.len()] {
            s.report.extend([interval.width_sum, interval.covered as F]);
        }
        if net.config.random_padding {
            s.report.push(stats.full_bytes as F);
        }
        true
    })
}

#[no_mangle]
pub extern "C" fn sample(
    len: usize,
    temp: F,
    seed: u32,
    noise: F,
    feedback: u32,
    alphabet: bool,
    ranked: bool,
) -> *const u8 {
    STATE.with_borrow_mut(|s| {
        let Some(net) = &mut s.session else {
            return std::ptr::null();
        };
        if !(0.0..=1.0).contains(&noise) {
            return std::ptr::null();
        }
        net.config.generation_feedback = bit_feedback(feedback);
        net.config.generation_noise = noise;
        s.sample = if ranked {
            net.generate_ranked(&s.input, len, seed as u64, alphabet)
        } else if alphabet {
            net.generate_alphabet(&s.input, len, temp, seed as u64)
        } else {
            net.generate(&s.input, len, temp, seed as u64)
        };
        s.sample.as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn sample_len() -> usize {
    STATE.with_borrow(|s| s.sample.len())
}

#[no_mangle]
pub extern "C" fn positions(flags: u32, shuffle: bool, seed: u32, byte: u8) -> usize {
    STATE.with_borrow_mut(|s| {
        let layout = Layout::new(flags, shuffle, seed as u64);
        s.report = layout.positions.iter().map(|&p| p as F).collect();
        // Preview the same clean targets used by both training paths.
        if layout.float_stream {
            s.report
                .extend(layout.tasks.iter().map(|task| task.target(byte)));
            // Execution order excludes Retry, which is a per-bit control.
            s.report.extend(layout.order.iter().map(|&i| i as F));
        }
        layout.positions.len()
    })
}
