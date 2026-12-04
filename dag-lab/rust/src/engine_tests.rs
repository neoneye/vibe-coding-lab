use crate::engine::Engine;
use crate::nodes::{TYPE_AMP, TYPE_MIX, TYPE_OUTPUT, TYPE_TEST};

const RATES: [f32; 3] = [44100.0, 48000.0, 96000.0];

/// Graph buffer builder: nodes as (id, code, params, links).
type N = (f32, u32, Vec<f32>, Vec<(f32, f32)>);

fn graph(nodes: &[N]) -> Vec<f32> {
    let mut b = vec![1.0, nodes.len() as f32];
    for (id, code, params, links) in nodes {
        b.push(*id);
        b.push(*code as f32);
        b.push(params.len() as f32);
        b.extend_from_slice(params);
        b.push(links.len() as f32);
        for (s, o) in links {
            b.push(*s);
            b.push(*o);
        }
    }
    b
}

fn konst(id: f32, v: f32) -> N {
    (id, TYPE_TEST, vec![0.0, v], vec![])
}
fn out(id: f32, src: f32) -> N {
    (id, TYPE_OUTPUT, vec![1.0], vec![(src, 0.0)])
}
fn run(e: &mut Engine, blocks: usize, frames: usize) -> Vec<f32> {
    let mut v = Vec::new();
    for _ in 0..blocks {
        v.extend_from_slice(e.process(frames));
    }
    v
}

/// Like `run`, but returns the tapped node output (the master bus has a DC blocker, so
/// constant test signals are observed on the Output node itself).
fn run_tap(e: &mut Engine, blocks: usize, frames: usize) -> Vec<f32> {
    let mut v = Vec::new();
    for _ in 0..blocks {
        e.process(frames);
        v.extend_from_slice(e.tap());
    }
    v
}

#[test]
fn set_graph_keeps_state_by_id() {
    let mut e = Engine::new(48000.0);
    let g = graph(&[(5.0, TYPE_TEST, vec![1.0, 0.0], vec![])]);
    e.set_graph(&g);
    e.set_tap(5, 0);
    e.process(128);
    let a = *e.tap().last().unwrap();
    e.set_graph(&g);
    e.process(128);
    let b = *e.tap().last().unwrap();
    assert!((a - 0.128).abs() < 1e-4, "{a}");
    assert!((b - 0.256).abs() < 1e-4, "ramp restarted: {b}");
}

#[test]
fn forward_link_is_empty() {
    let mut e = Engine::new(48000.0);
    let g = graph(&[
        (1.0, TYPE_AMP, vec![1.0], vec![(2.0, 0.0), (-1.0, 0.0)]),
        konst(2.0, 0.5),
    ]);
    e.set_graph(&g);
    e.set_tap(1, 0);
    e.process(128);
    assert!(e.tap().iter().all(|&x| x == 0.0));
}

#[test]
fn unknown_id_and_bad_output_index_are_empty() {
    let mut e = Engine::new(48000.0);
    let g = graph(&[
        konst(2.0, 0.5),
        (1.0, TYPE_AMP, vec![1.0], vec![(2.0, 3.0), (99.0, 0.0)]),
    ]);
    e.set_graph(&g);
    e.set_tap(1, 0);
    e.process(128);
    assert!(e.tap().iter().all(|&x| x == 0.0));
}

#[test]
fn amp_level_slot() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[
        konst(1.0, 0.5),
        konst(2.0, 0.5),
        (3.0, TYPE_AMP, vec![2.0], vec![(1.0, 0.0), (2.0, 0.0)]),
    ]));
    e.set_tap(3, 0);
    run(&mut e, 10, 128);
    assert!((e.tap()[127] - 0.5).abs() < 1e-5);
    e.set_graph(&graph(&[
        konst(1.0, 0.5),
        konst(2.0, 0.5),
        (3.0, TYPE_AMP, vec![2.0], vec![(1.0, 0.0), (-1.0, 0.0)]),
    ]));
    run(&mut e, 20, 128);
    assert!((e.tap()[127] - 1.0).abs() < 1e-5);
}

#[test]
fn mix_sums_levels() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[
        konst(1.0, 0.1),
        konst(2.0, 0.1),
        konst(3.0, 0.1),
        konst(4.0, 0.1),
        (5.0, TYPE_MIX, vec![1.0, 1.0, 1.0, 0.0], vec![(1.0, 0.0), (2.0, 0.0), (3.0, 0.0), (4.0, 0.0)]),
    ]));
    e.set_tap(5, 0);
    e.process(128);
    assert!((e.tap()[127] - 0.3).abs() < 1e-5);
}

#[test]
fn output_sum_and_limiter() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            (1.0, TYPE_TEST, vec![3.0, 10.0, 440.0], vec![]),
            out(2.0, 1.0),
            out(3.0, 1.0),
        ]));
        let o = run(&mut e, 40, 128);
        assert!(o.iter().all(|x| x.is_finite()));
        let peak = o.iter().fold(0.0f32, |m, x| m.max(x.abs()));
        assert!(peak <= 0.8913 + 1e-4, "sr {sr} peak {peak}");
        assert!(peak > 0.5, "limiter should pass signal: {peak}");
        assert!(e.stats()[0] <= 0.8913 + 1e-4);
    }
}

#[test]
fn slot_crossfade_no_jump() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        let build = |src: f32| {
            graph(&[
                konst(1.0, 0.0),
                konst(2.0, 0.5),
                (3.0, TYPE_AMP, vec![1.0], vec![(src, 0.0), (-1.0, 0.0)]),
                out(4.0, 3.0),
            ])
        };
        e.set_graph(&build(1.0));
        e.set_tap(4, 0);
        run(&mut e, 40, 128);
        e.set_graph(&build(2.0));
        let o = run_tap(&mut e, 30, 128);
        let target = 0.5;
        let n20 = (0.02 * sr) as usize;
        let reach = o.iter().position(|&x| (x - target).abs() < 1e-4).unwrap();
        assert!(reach <= n20 + 1, "sr {sr} reached at {reach}, 20 ms = {n20}");
        assert!(reach + 100 > n20 / 2, "should fade, not jump");
        let max_step = o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()));
        assert!(max_step < 0.01, "step {max_step}");
        // disconnect to empty also fades
        e.set_graph(&build(-1.0));
        let o = run_tap(&mut e, 30, 128);
        let max_step = o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()));
        assert!(max_step < 0.01, "step {max_step}");
        assert!(o.last().unwrap().abs() < 1e-5);
    }
}

#[test]
fn nan_is_zeroed_and_flagged() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[(7.0, TYPE_TEST, vec![2.0, 0.0], vec![]), out(8.0, 7.0)]));
    e.set_tap(7, 0);
    let o = e.process(128).to_vec();
    assert!(o.iter().all(|x| x.is_finite()));
    assert!(e.tap().iter().all(|x| *x == 0.0));
    assert_eq!(e.stats()[1], 1.0);
    assert_eq!(e.stats()[2], 7.0);
}

#[test]
fn param_smoothing() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            konst(1.0, 0.5),
            (2.0, TYPE_AMP, vec![0.0], vec![(1.0, 0.0), (-1.0, 0.0)]),
            out(3.0, 2.0),
        ]));
        e.set_tap(3, 0);
        let o = run_tap(&mut e, 4, 128);
        assert!(o.iter().all(|x| *x == 0.0), "starts at its param");
        e.set_param(2, 0, 1.0);
        let n = (0.05 * sr) as usize;
        let o = run_tap(&mut e, n / 128 + 2, 128);
        let reach = o.iter().position(|&x| x >= 0.5 * 0.99).unwrap();
        assert!(reach <= n, "sr {sr} reach {reach} > {n}");
        let max_step = o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()));
        assert!(max_step < 0.05, "step {max_step}");
    }
}

#[test]
fn absent_node_type_reads_zero() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[(1.0, 42, vec![], vec![]), out(2.0, 1.0)]));
    let o = run(&mut e, 2, 128);
    assert!(o.iter().all(|x| *x == 0.0));
}

#[test]
fn rewire_mid_fade_no_jump() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        let build = |src: f32| {
            graph(&[
                konst(1.0, 0.0),
                konst(2.0, 1.0),
                konst(5.0, 0.5),
                (3.0, TYPE_AMP, vec![1.0], vec![(src, 0.0), (-1.0, 0.0)]),
                out(4.0, 3.0),
            ])
        };
        e.set_graph(&build(1.0));
        e.set_tap(4, 0);
        run(&mut e, 40, 128);
        e.set_graph(&build(2.0));
        let mut o = run_tap(&mut e, 1, (0.005 * sr) as usize);
        e.set_graph(&build(5.0));
        o.extend(run_tap(&mut e, 40, 128));
        let max_step = o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()));
        assert!(max_step < 0.01, "sr {sr} step {max_step}");
        assert!((o.last().unwrap() - 0.5).abs() < 1e-3, "settles on the last source");
    }
}

#[test]
fn set_param_ignores_nan() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[
        konst(1.0, 0.5),
        (2.0, TYPE_AMP, vec![1.0], vec![(1.0, 0.0), (-1.0, 0.0)]),
    ]));
    e.set_tap(2, 0);
    e.process(128);
    let before = e.tap()[127];
    e.set_param(2, 0, f32::NAN);
    e.set_param(2, 0, f32::INFINITY);
    e.process(128);
    assert!((e.tap()[127] - before).abs() < 1e-6);
    assert_eq!(e.stats()[1], 0.0);
}

fn max_step(o: &[f32]) -> f32 {
    o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()))
}

#[test]
fn new_output_fades_in() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        let a = [konst(1.0, 0.3), out(2.0, 1.0)];
        e.set_graph(&graph(&a));
        let before = run(&mut e, 40, 128);
        // a second Output under the same source: it must not start at full volume
        e.set_graph(&graph(&[a[0].clone(), a[1].clone(), out(3.0, 1.0)]));
        e.set_tap(3, 0);
        let mut o = vec![*before.last().unwrap()];
        let mut tap = Vec::new();
        for _ in 0..((0.04 * sr) as usize / 128 + 1) {
            o.extend_from_slice(e.process(128));
            tap.extend_from_slice(e.tap());
        }
        assert!(max_step(&o) <= 0.05, "sr {sr} master step {}", max_step(&o));
        assert!(tap[0].abs() <= 0.05, "sr {sr} first sample {}", tap[0]);
        let reach = tap.iter().position(|&x| (x - 0.3).abs() < 1e-4).unwrap();
        let n20 = (0.02 * sr) as usize;
        assert!(reach + 2 >= n20 && reach <= n20 + 2, "sr {sr} full volume at {reach}, 20 ms = {n20}");
    }
}

#[test]
fn master_dc_blocker() {
    for sr in RATES {
        // DC into an Output is removed from the master bus
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[konst(1.0, 0.5), out(2.0, 1.0)]));
        let o = run(&mut e, (sr as usize) / 128 + 1, 128);
        assert!(o.last().unwrap().abs() < 0.01, "sr {sr} DC after 1 s {}", o.last().unwrap());
        // a 100 Hz sine passes within 0.5 dB
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[(1.0, TYPE_TEST, vec![3.0, 0.5, 100.0], vec![]), out(2.0, 1.0)]));
        run(&mut e, (sr as usize) / 128, 128);
        let o = run(&mut e, (sr as usize) / 128, 128);
        let rms = (o.iter().map(|v| v * v).sum::<f32>() / o.len() as f32).sqrt();
        let db = 20.0 * (rms / (0.5 / 2f32.sqrt())).log10();
        assert!(db.abs() < 0.5, "sr {sr} 100 Hz gain {db} dB");
    }
}

#[test]
fn master_silence_is_exact_zero() {
    // after DC and a disconnect the master bus (DC blocker state) settles to exactly 0
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[konst(1.0, 0.5), out(2.0, 1.0)]));
    run(&mut e, 100, 128);
    e.set_graph(&graph(&[konst(1.0, 0.5), (2.0, TYPE_OUTPUT, vec![1.0], vec![(-1.0, 0.0)])]));
    run(&mut e, (60.0 * sr) as usize / 4096, 4096);
    let o = run(&mut e, 1, 128);
    assert!(o.iter().all(|x| *x == 0.0), "master after 60 s: {:e}", o.iter().fold(0.0f32, |m, x| m.max(x.abs())));
}

#[test]
fn smoother_to_zero_is_exact_zero() {
    // Amp gain glides 1 -> 0: the one-pole smoother must land on exactly 0, not a subnormal
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[
        konst(1.0, 1.0),
        (2.0, TYPE_AMP, vec![1.0], vec![(1.0, 0.0), (-1.0, 0.0)]),
    ]));
    e.set_tap(2, 0);
    run(&mut e, 10, 128);
    e.set_param(2, 0, 0.0);
    run(&mut e, (60.0 * sr) as usize / 4096, 4096);
    e.process(128);
    let m = e.tap().iter().fold(0.0f32, |m, x| m.max(x.abs()));
    assert!(m == 0.0, "amp after 60 s: {m:e}");
}
