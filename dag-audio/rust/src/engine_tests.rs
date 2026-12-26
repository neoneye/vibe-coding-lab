use crate::engine::{Engine, VOICE_LINK};
use crate::nodes::{
    TYPE_AMP, TYPE_ENV, TYPE_FILTER, TYPE_KEYBOARD, TYPE_MIC, TYPE_MIX, TYPE_OSC, TYPE_OUTPUT, TYPE_REVERB, TYPE_TEST, TYPE_GET_TRACK, TYPE_TRACKER,
};

const RATES: [f32; 3] = [44100.0, 48000.0, 96000.0];

/// Graph buffer builder: nodes as (id, code, params, links).
type N = (f32, u32, Vec<f32>, Vec<(f32, f32)>);

/// Graph buffer v2: nodes as ((id, code, params, links), voices).
fn graph_v(nodes: &[(N, usize)]) -> Vec<f32> {
    let mut b = vec![2.0, nodes.len() as f32];
    for ((id, code, params, links), voices) in nodes {
        b.push(*id);
        b.push(*code as f32);
        b.push(*voices as f32);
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

/// Graph buffer v2 with every node at 1 voice.
fn graph(nodes: &[N]) -> Vec<f32> {
    graph_v(&nodes.iter().map(|n| (n.clone(), 1)).collect::<Vec<_>>())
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

// ---- Graph v2 and voices ----

/// TestNode kind 4: outputs the constant `voice index + 1`.
fn vconst(id: f32) -> N {
    (id, TYPE_TEST, vec![4.0], vec![])
}
fn amp(id: f32, audio: f32, level: f32) -> N {
    (id, TYPE_AMP, vec![1.0], vec![(audio, 0.0), (level, 0.0)])
}
/// Last block of one voice of one output (test hook).
fn voice(e: &Engine, id: u32, v: usize) -> Vec<f32> {
    e.node_out(id, 0, v)
}

#[test]
fn v2_decode_rejects_v1() {
    let mut e = Engine::new(48000.0);
    let v1 = vec![1.0, 1.0, 5.0, TYPE_TEST as f32, 2.0, 0.0, 0.5, 0.0];
    assert_eq!(e.set_graph(&v1), 0);
    let mut v2 = graph(&[konst(5.0, 0.5)]);
    assert_eq!(e.set_graph(&v2), 1);
    // a v1 buffer does not replace the graph
    v2[0] = 1.0;
    assert_eq!(e.set_graph(&v2), 0);
    e.set_tap(5, 0);
    e.process(128);
    assert!((e.tap()[127] - 0.5).abs() < 1e-6);
}

#[test]
fn poly_per_voice() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph_v(&[(vconst(1.0), 3), (amp(2.0, 1.0, -1.0), 3)]));
    e.set_tap(2, 0);
    e.process(128);
    for v in 0..3 {
        let o = voice(&e, 2, v);
        assert_eq!(o.len(), 128);
        assert!(o.iter().all(|x| (x - (v as f32 + 1.0)).abs() < 1e-6), "voice {v}: {}", o[0]);
    }
    assert!(e.tap().iter().all(|x| (x - 6.0).abs() < 1e-5), "tap sums voices: {}", e.tap()[0]);
}

#[test]
fn flush_per_voice() {
    // a Mic impulse scaled per voice (1, 2, 3, 4) into a 4-voice Filter
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph_v(&[
        ((1.0, TYPE_MIC, vec![1.0, 1.0], vec![]), 1),
        (vconst(2.0), 4),
        (amp(3.0, 1.0, 2.0), 4),
        ((4.0, TYPE_FILTER, vec![1200.0, 0.95, 0.0], vec![(3.0, 0.0), (-1.0, 0.0)]), 4),
    ]));
    e.input_mut().fill(0.0);
    e.input_mut()[0] = 1.0;
    e.process(128);
    let s = e.node_state(4);
    assert_eq!(s.len(), 8);
    for v in 0..4 {
        assert!(s[2 * v].abs() > 1e-4, "voice {v} got the burst");
    }
    e.input_mut().fill(0.0);
    for _ in 0..(60.0 * sr) as usize / 4096 {
        e.process(4096);
    }
    let s = e.node_state(4);
    assert!(s.iter().all(|x| *x == 0.0), "state after 60 s: {s:?}");
    e.process(128);
    for v in 0..4 {
        assert!(e.node_out(4, 0, v).iter().all(|x| *x == 0.0), "voice {v} output");
    }
}

#[test]
fn poly_to_merge_sums() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph_v(&[(vconst(1.0), 3), ((2.0, TYPE_OUTPUT, vec![1.0], vec![(1.0, 0.0)]), 1)]));
    e.set_tap(2, 0);
    run(&mut e, 20, 128); // past the Output's 20 ms fade-in
    assert!(e.tap().iter().all(|x| (x - 6.0).abs() < 1e-4), "Output = 1 + 2 + 3: {}", e.tap()[0]);
    assert!(voice(&e, 2, 0).iter().all(|x| (x - 6.0).abs() < 1e-4));
}

#[test]
fn mono_broadcast() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph_v(&[(vconst(1.0), 4), (konst(2.0, 0.5), 1), (amp(3.0, 1.0, 2.0), 4)]));
    e.set_tap(3, 0);
    e.process(128);
    for v in 0..4 {
        let want = (v as f32 + 1.0) * 0.5;
        assert!(voice(&e, 3, v).iter().all(|x| (x - want).abs() < 1e-6), "voice {v}");
    }
    assert!(e.tap().iter().all(|x| (x - 5.0).abs() < 1e-5));
}

#[test]
fn mono_osc_broadcast() {
    // the broadcast rule stands for every mono source but the Drum Machine: a 1-voice
    // Oscillator (an LFO, say) reaches every voice of a 4-voice Amp
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph_v(&[
        ((1.0, TYPE_OSC, vec![0.0, 0.5, 5.0, 0.0, 0.0, 0.0, 0.0, 0.5], vec![(-1.0, 0.0), (-1.0, 0.0)]), 1),
        ((2.0, TYPE_AMP, vec![1.0], vec![(1.0, 0.0), (-1.0, 0.0)]), 4),
    ]));
    e.set_tap(2, 0);
    for _ in 0..40 {
        e.process(128);
    }
    let src = e.node_out(1, 0, 0);
    assert!(src.iter().any(|x| x.abs() > 0.01), "the Osc runs");
    for v in 0..4 {
        assert!(voice(&e, 2, v).iter().zip(&src).all(|(a, b)| (a - b).abs() < 1e-6), "voice {v}");
    }
}

#[test]
fn fewer_voices_silent() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph_v(&[(vconst(1.0), 2), (amp(2.0, 1.0, -1.0), 4)]));
    e.set_tap(2, 0);
    e.process(128);
    let want = [1.0, 2.0, 0.0, 0.0];
    for v in 0..4 {
        assert!(voice(&e, 2, v).iter().all(|x| *x == want[v]), "voice {v}: {}", voice(&e, 2, v)[0]);
    }
}

#[test]
fn crossfade_per_voice_no_jump() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        // 1: 4 voices (1, 2, 3, 4); 5: 1 voice 0.5 (broadcast); 6: 2 voices (1, 2)
        let build = |src: f32| {
            graph_v(&[
                (vconst(1.0), 4),
                (konst(5.0, 0.5), 1),
                (vconst(6.0), 2),
                (amp(3.0, src, -1.0), 4),
            ])
        };
        e.set_graph(&build(1.0));
        e.set_tap(3, 0);
        let mut per: Vec<Vec<f32>> = vec![Vec::new(); 4];
        let step = |e: &mut Engine, blocks: usize, per: &mut Vec<Vec<f32>>| {
            for _ in 0..blocks {
                e.process(128);
                for (v, p) in per.iter_mut().enumerate() {
                    p.extend(voice(e, 3, v));
                }
            }
        };
        step(&mut e, 10, &mut per);
        e.set_graph(&build(5.0));
        step(&mut e, 2, &mut per); // rewire again mid-fade
        e.set_graph(&build(6.0));
        step(&mut e, 40, &mut per);
        let want = [1.0, 2.0, 0.0, 0.0];
        for (v, p) in per.iter().enumerate() {
            assert!(max_step(p) < 0.01, "sr {sr} voice {v} step {}", max_step(p));
            assert!((p.last().unwrap() - want[v]).abs() < 1e-4, "sr {sr} voice {v} ends at {}", p.last().unwrap());
        }
        // the fade really started from the old per-voice values
        assert!((per[3][1279] - 4.0).abs() < 1e-6);
    }
}

#[test]
fn voice_count_change_keeps_state() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    // ramp source (kind 1, per-voice counters) into a resonant filter, both N voices
    let build = |n: usize| {
        graph_v(&[
            ((1.0, TYPE_TEST, vec![1.0, 0.0], vec![]), n),
            ((2.0, TYPE_FILTER, vec![1200.0, 0.9, 0.0], vec![(1.0, 0.0), (-1.0, 0.0)]), n),
            (amp(3.0, 1.0, -1.0), n),
        ])
    };
    e.set_graph(&build(8));
    e.set_tap(1, 0);
    run(&mut e, 10, 128);
    let ramp = e.tap()[127] / 8.0;
    let s8 = e.node_state(2);
    assert_eq!(s8.len(), 16);
    // 8 -> 4: voices 0..3 keep their state exactly (4..7 drain for 20 ms, then go)
    e.set_graph(&build(4));
    assert_eq!(e.node_state(2)[..8].to_vec(), s8[..8].to_vec());
    e.process(128);
    for v in 0..4 {
        let x = voice(&e, 1, v)[0];
        assert!((x - (ramp + 0.001)).abs() < 1e-4, "voice {v} ramp continues: {x} vs {}", ramp + 0.001);
    }
    run(&mut e, 10, 128); // past the drain
    let s4 = e.node_state(2);
    assert_eq!(s4.len(), 8, "drained voices are gone");
    // 4 -> 8: voices 0..3 keep their state, new voices start silent
    e.set_graph(&build(8));
    let s = e.node_state(2);
    assert_eq!(s[..8].to_vec(), s4);
    assert!(s[8..].iter().all(|x| *x == 0.0));
    e.process(128);
    for v in 4..8 {
        let o = voice(&e, 3, v);
        assert!(o[0].abs() < 1e-3, "new voice {v} starts at {}", o[0]);
    }
    let mut per: Vec<Vec<f32>> = vec![Vec::new(); 8];
    for _ in 0..10 {
        e.process(128);
        for (v, p) in per.iter_mut().enumerate() {
            p.extend(voice(&e, 1, v));
        }
    }
    for v in 4..8 {
        assert!(per[v].last().unwrap().abs() > 0.1, "new voice {v} runs: {}", per[v].last().unwrap());
    }

    // a mono source broadcast into voices added to an existing node: they fade in (20 ms)
    let build = |n: usize| graph_v(&[(konst(1.0, 0.5), 1), (amp(2.0, 1.0, -1.0), n)]);
    e.set_graph(&build(2));
    e.set_tap(2, 0);
    let mut o = run_tap(&mut e, 4, 128);
    assert!((o.last().unwrap() - 1.0).abs() < 1e-5);
    e.set_graph(&build(4));
    o.extend(run_tap(&mut e, 20, 128));
    assert!(max_step(&o) < 0.01, "added voices step {}", max_step(&o));
    assert!((o.last().unwrap() - 2.0).abs() < 1e-5, "4 voices of 0.5: {}", o.last().unwrap());
}

#[test]
fn nan_flag_poly() {
    let mut e = Engine::new(48000.0);
    // kind 5: voice 1 outputs NaN, the others voice index + 1
    e.set_graph(&graph_v(&[((7.0, TYPE_TEST, vec![5.0], vec![]), 3), (out(8.0, 7.0), 1)]));
    e.set_tap(7, 0);
    let o = e.process(128).to_vec();
    assert!(o.iter().all(|x| x.is_finite()));
    assert!(voice(&e, 7, 1).iter().all(|x| *x == 0.0));
    assert!(voice(&e, 7, 0).iter().all(|x| *x == 1.0));
    assert!(voice(&e, 7, 2).iter().all(|x| *x == 3.0));
    assert!(e.tap().iter().all(|x| *x == 4.0));
    assert_eq!(e.stats()[1], 1.0, "node flagged once");
    assert_eq!(e.stats()[2], 7.0);
    assert_eq!(e.stats()[3], 0.0);
}

#[test]
fn source_voice_change_crossfades() {
    // the link stays, only the source's voice count changes: each consumer voice fades
    // from the old read rule (broadcast of voice 0) to the new one (its own voice)
    for sr in RATES {
        let mut e = Engine::new(sr);
        let build = |n: usize| graph_v(&[(konst(1.0, 0.5), n), (vconst(2.0), 4), (amp(3.0, 1.0, 2.0), 4)]);
        e.set_graph(&build(1));
        let mut per: Vec<Vec<f32>> = vec![Vec::new(); 4];
        let step = |e: &mut Engine, blocks: usize, per: &mut Vec<Vec<f32>>| {
            for _ in 0..blocks {
                e.process(128);
                for (v, p) in per.iter_mut().enumerate() {
                    p.extend(voice(e, 3, v));
                }
            }
        };
        step(&mut e, 10, &mut per);
        e.set_graph(&build(4));
        step(&mut e, 40, &mut per);
        for (v, p) in per.iter().enumerate() {
            assert!(max_step(p) < 0.01, "sr {sr} raise: voice {v} step {}", max_step(p));
            let want = 0.5 * (v as f32 + 1.0);
            assert!((p.last().unwrap() - want).abs() < 1e-4, "sr {sr} voice {v} ends at {}", p.last().unwrap());
        }
        // lowering back: the source's removed voices drain while every consumer voice
        // fades over to the broadcast of voice 0
        let mut per: Vec<Vec<f32>> = vec![Vec::new(); 4];
        step(&mut e, 1, &mut per);
        e.set_graph(&build(1));
        step(&mut e, 40, &mut per);
        for (v, p) in per.iter().enumerate() {
            assert!(max_step(p) < 0.01, "sr {sr} lower: voice {v} step {}", max_step(p));
        }
        for (v, p) in per.iter().enumerate() {
            let want = 0.5 * (v as f32 + 1.0);
            assert!((p.last().unwrap() - want).abs() < 1e-4, "sr {sr} voice {v} back at {}", p.last().unwrap());
        }
    }
}

// ---- Removed voices fade out (drain) ----

#[test]
fn voice_shrink_fades_out() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        let build = |n: usize| graph_v(&[(konst(1.0, 0.1), n), (amp(2.0, 1.0, -1.0), n), (out(3.0, 2.0), 1)]);
        e.set_graph(&build(4));
        e.set_tap(3, 0);
        let mut master = run(&mut e, 40, 128);
        let mut tap = Vec::new();
        let mut per: Vec<Vec<f32>> = vec![Vec::new(); 4];
        for v in 0..4 {
            per[v].push(*voice(&e, 2, v).last().unwrap());
        }
        tap.push(*e.tap().last().unwrap());
        assert!((tap[0] - 0.4).abs() < 1e-5);
        e.set_graph(&build(1));
        let n20 = (0.02 * sr) as usize;
        for _ in 0..40 {
            master.extend_from_slice(e.process(128));
            tap.extend_from_slice(e.tap());
            for (v, p) in per.iter_mut().enumerate() {
                p.extend(voice(&e, 2, v));
            }
        }
        assert!(max_step(&tap) < 0.01, "sr {sr} Output step {}", max_step(&tap));
        assert!(max_step(&master) < 0.01, "sr {sr} master step {}", max_step(&master));
        assert!((tap.last().unwrap() - 0.1).abs() < 1e-5, "sr {sr} settles on 1 voice: {}", tap.last().unwrap());
        for (v, p) in per.iter().enumerate() {
            assert!(max_step(p) < 0.01, "sr {sr} voice {v} step {}", max_step(p));
        }
        for v in 1..4 {
            // per[v][0] is the last sample before the change
            let p = &per[v][1..];
            assert!(p.len() > n20 / 2, "sr {sr} voice {v} drains (ran {} samples)", p.len());
            assert!(p.len() <= n20 + 128, "sr {sr} voice {v} is gone after the drain ({} samples)", p.len());
            assert!(p[(n20 - 1).min(p.len() - 1)..].iter().all(|x| *x == 0.0), "sr {sr} voice {v} at 0 by 20 ms");
        }
    }
}

#[test]
fn voice_regrow_during_drain() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        // ramp source (kind 1: every voice counts +0.001 per sample) scaled by 0.01
        let build = |n: usize| {
            graph_v(&[
                ((1.0, TYPE_TEST, vec![1.0, 0.0], vec![]), n),
                ((2.0, TYPE_AMP, vec![0.01], vec![(1.0, 0.0), (-1.0, 0.0)]), n),
                (out(3.0, 2.0), 1),
            ])
        };
        e.set_graph(&build(8));
        e.set_tap(3, 0);
        run(&mut e, 10, 128);
        let mut tap = vec![*e.tap().last().unwrap()];
        let mut per: Vec<Vec<f32>> = (0..8).map(|v| vec![*voice(&e, 2, v).last().unwrap()]).collect();
        let go = |e: &mut Engine, frames: usize, blocks: usize, tap: &mut Vec<f32>, per: &mut Vec<Vec<f32>>| {
            for _ in 0..blocks {
                e.process(frames);
                tap.extend_from_slice(e.tap());
                for (v, p) in per.iter_mut().enumerate() {
                    p.extend(voice(e, 2, v));
                }
            }
        };
        e.set_graph(&build(2));
        go(&mut e, (0.008 * sr) as usize, 1, &mut tap, &mut per);
        e.set_graph(&build(8));
        go(&mut e, 128, 30, &mut tap, &mut per);
        assert!(max_step(&tap) < 0.01, "sr {sr} Output step {}", max_step(&tap));
        for (v, p) in per.iter().enumerate() {
            assert!(max_step(p) < 0.01, "sr {sr} voice {v} step {}", max_step(p));
        }
        // the draining voices were reused: their ramps kept counting with voice 0's
        let s = e.node_out(1, 0, 0);
        for v in 2..8 {
            let x = e.node_out(1, 0, v);
            assert!((x[127] - s[127]).abs() < 1e-4, "sr {sr} voice {v} ramp {} vs {}", x[127], s[127]);
        }
    }
}

#[test]
fn shrink_into_merge_continuous() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        // sine 50 Hz, level 0.05
        let build = |n: usize| {
            graph_v(&[
                ((1.0, TYPE_OSC, vec![0.0, 0.5, 50.0, 0.0, 0.0, 0.0, 0.0, 0.05], vec![(-1.0, 0.0), (-1.0, 0.0)]), n),
                (out(2.0, 1.0), 1),
            ])
        };
        e.set_graph(&build(8));
        e.set_tap(2, 0);
        let mut o = run_tap(&mut e, 40, 128);
        let before = o.iter().fold(0.0f32, |m, x| m.max(x.abs()));
        assert!(before > 0.3, "8 voices sound: {before}");
        e.set_graph(&build(1));
        o.extend(run_tap(&mut e, 80, 128));
        assert!(max_step(&o) < 0.01, "sr {sr} Output step {}", max_step(&o));
        let after = o[o.len() - 2000..].iter().fold(0.0f32, |m, x| m.max(x.abs()));
        assert!((after - 0.05).abs() < 0.005, "sr {sr} one voice left: {after}");
    }
}

// ---- Voice-count edits with notes sounding (no phantom notes) ----

/// Keyboard (n voices) → sine Osc + Envelope → Amp → Reverb (dry, the merge) → Output.
fn voice_chain(n: usize) -> Vec<f32> {
    graph_v(&[
        ((1.0, TYPE_KEYBOARD, vec![0.0, 0.0, 0.8, n as f32, 0.0, 120.0], vec![]), n),
        ((2.0, TYPE_OSC, vec![0.0, 0.5, 440.0, 0.0, 0.0, 0.0, 0.0, 0.1], vec![(1.0, 0.0), (-1.0, 0.0)]), n),
        ((3.0, TYPE_ENV, vec![0.005, 0.05, 0.7, 0.3, 1.0], vec![(1.0, 1.0)]), n),
        ((4.0, TYPE_AMP, vec![1.0], vec![(2.0, 0.0), (3.0, 0.0)]), n),
        ((5.0, TYPE_REVERB, vec![0.5, 0.5, 0.0, 0.0], vec![(4.0, 0.0)]), 1),
        ((6.0, TYPE_OUTPUT, vec![1.0], vec![(5.0, 0.0)]), 1),
    ])
}

/// Sum over the running voices of the Envelope's last block, and the merge's (Reverb tap)
/// peak and largest sample step over the block.
fn chain_block(e: &mut Engine, prev: &mut f32) -> (f32, f32, f32) {
    e.process(128);
    let mut env = 0.0f32;
    for v in 0..8 {
        if let Some(x) = e.node_out(3, 0, v).last() {
            env += x;
        }
    }
    let (mut peak, mut step) = (0.0f32, 0.0f32);
    for x in e.tap() {
        peak = peak.max(x.abs());
        step = step.max((x - *prev).abs());
        *prev = *x;
    }
    (env, peak, step)
}

#[test]
fn voice_count_edit_no_phantom_notes() {
    // One note held: raising or lowering the Keyboard's Voices must not start notes in the
    // consumers' added or draining voices (the envelope sum stays at one sustained note, and
    // the merge's level holds).
    for sr in RATES {
        for (from, to) in [(1usize, 8usize), (1, 2), (8, 1), (2, 8)] {
            let mut e = Engine::new(sr);
            e.set_graph(&voice_chain(from));
            e.set_tap(5, 0);
            e.note_on(81, 0.8); // 880 Hz: a 128-frame block holds two periods or more
            let mut prev = 0.0;
            for _ in 0..(0.3 * sr) as usize / 128 {
                chain_block(&mut e, &mut prev);
            }
            let mut steady = 0.0f32;
            let mut env0 = 0.0;
            for _ in 0..10 {
                let (env, peak, _) = chain_block(&mut e, &mut prev);
                steady = steady.max(peak);
                env0 = env;
            }
            assert!((env0 - 0.7).abs() < 1e-3, "sr {sr} {from}->{to}: sustain {env0}");
            e.set_graph(&voice_chain(to));
            let (mut lo, mut hi, mut env_hi) = (f32::MAX, 0.0f32, 0.0f32);
            for _ in 0..(0.3 * sr) as usize / 128 {
                let (env, peak, _) = chain_block(&mut e, &mut prev);
                lo = lo.min(peak);
                hi = hi.max(peak);
                env_hi = env_hi.max(env);
            }
            assert!(env_hi < 0.7 * 1.01, "sr {sr} {from}->{to}: envelope sum rose to {env_hi}");
            assert!(hi < steady * 1.05 && lo > steady * 0.95, "sr {sr} {from}->{to}: merge level {lo}..{hi} vs steady {steady}");
        }
    }
}

#[test]
fn voice_lower_with_chord_held() {
    // An 8-note chord, then Voices 8 -> 2 or 8 -> 1: the Keyboard drops its removed voices
    // at once and its consumers fade theirs out; the envelopes never rise (no retrigger) and
    // the merge does not click.
    for sr in RATES {
        for to in [2usize, 1] {
            let mut e = Engine::new(sr);
            e.set_graph(&voice_chain(8));
            e.set_tap(5, 0);
            for n in [48, 52, 55, 59, 60, 64, 67, 71] {
                e.note_on(n, 0.8);
            }
            let mut prev = 0.0;
            let mut steady = 0.0f32;
            let mut env_before = 0.0;
            for i in 0..(0.3 * sr) as usize / 128 {
                let (env, _, step) = chain_block(&mut e, &mut prev);
                if i > 10 {
                    steady = steady.max(step);
                }
                env_before = env;
            }
            assert!((env_before - 8.0 * 0.7).abs() < 1e-2, "sr {sr}: chord sustain {env_before}");
            e.set_graph(&voice_chain(to));
            let mut last = env_before;
            let mut step = 0.0f32;
            for _ in 0..(0.1 * sr) as usize / 128 {
                let (env, _, s) = chain_block(&mut e, &mut prev);
                assert!(env <= last + 1e-4, "sr {sr} 8->{to}: envelope sum rose {last} -> {env}");
                last = env;
                step = step.max(s);
            }
            assert!((last - to as f32 * 0.7).abs() < 1e-2, "sr {sr} 8->{to}: settles on {to} notes ({last})");
            assert!(step < steady * 1.5 + 1e-3, "sr {sr} 8->{to}: merge step {step} (steady {steady})");
        }
    }
}

#[test]
fn second_edit_during_drain_no_step() {
    // A 4-voice source into a 4-voice Amp; rewire the Amp to a mono source (Amp -> 1 voice,
    // its voices 1..4 drain), and 10 ms later to another mono source: the drain ends while
    // the second slot fade runs, and the Output must not step.
    for sr in RATES {
        let mut e = Engine::new(sr);
        let build = |src: f32, n: usize| {
            graph_v(&[
                (konst(1.0, 0.1), 4),
                (konst(5.0, 0.1), 1),
                (konst(6.0, 0.1), 1),
                (amp(2.0, src, -1.0), n),
                (out(3.0, 2.0), 1),
            ])
        };
        e.set_graph(&build(1.0, 4));
        e.set_tap(3, 0);
        let mut o = run_tap(&mut e, 20, 128);
        assert!((o.last().unwrap() - 0.4).abs() < 1e-5);
        e.set_graph(&build(5.0, 1));
        o.extend(run_tap(&mut e, 1, (0.01 * sr) as usize));
        e.set_graph(&build(6.0, 1));
        o.extend(run_tap(&mut e, 40, 128));
        assert!(max_step(&o) < 0.01, "sr {sr} Output step {}", max_step(&o));
        assert!((o.last().unwrap() - 0.1).abs() < 1e-5, "sr {sr} settles at {}", o.last().unwrap());
    }
}

#[test]
fn voice_edit_during_rewire_fade_no_step() {
    // A rewire, then within the 20 ms fade a voice-count edit on the same node: the voices
    // that drain keep reading what they read (case 1), and voices grown back mid-fade fade
    // the new source in (case 2). The Output must not step either way.
    for sr in RATES {
        for case in 0..2 {
            let mut e = Engine::new(sr);
            let build = |src: f32, n: usize| {
                graph_v(&[(konst(1.0, 0.1), 4), (konst(5.0, 0.2), 1), (amp(2.0, src, -1.0), n), (out(3.0, 2.0), 1)])
            };
            e.set_graph(&build(1.0, 4));
            e.set_tap(3, 0);
            let mut o = run_tap(&mut e, 20, 128);
            let (first, second) = if case == 0 { ((5.0, 4), (5.0, 1)) } else { ((5.0, 1), (5.0, 4)) };
            e.set_graph(&build(first.0, first.1));
            o.extend(run_tap(&mut e, 1, (0.008 * sr) as usize));
            e.set_graph(&build(second.0, second.1));
            o.extend(run_tap(&mut e, 40, 128));
            assert!(max_step(&o) < 0.01, "sr {sr} case {case} Output step {}", max_step(&o));
            let want = 0.2 * second.1 as f32;
            assert!((o.last().unwrap() - want).abs() < 1e-4, "sr {sr} case {case} settles at {}", o.last().unwrap());
        }
    }
}

// ---- tracker songs, banks and voice-range links

fn tracker_song(cells: &[(usize, usize, f32, f32)]) -> Vec<f32> {
    let mut b = vec![1.0, 0.0, 1.0, 0.0, 1.0, 4.0];
    let at = b.len();
    b.extend(std::iter::repeat(0.0).take(4 * 16 * 2));
    for &(row, track, a, fx) in cells {
        b[at + (row * 16 + track) * 2] = a;
        b[at + (row * 16 + track) * 2 + 1] = fx;
    }
    b.extend(std::iter::repeat(64.0).take(32));
    b
}

#[test]
fn song_and_bank_buffers_are_checked() {
    let mut e = Engine::new(48000.0);
    let good = tracker_song(&[(0, 0, 60.0 + 128.0, 0.0)]);
    assert!(e.set_song(1, &good));
    for (i, v) in [(0, 2.0), (1, 1.0), (2, 2.0), (3, 1.0), (5, 0.0), (5, 5.0), (6, -1.0), (6, f32::NAN), (6, 1e9)] {
        let mut bad = good.clone();
        bad[i] = v;
        assert!(!e.set_song(1, &bad), "[{i}] = {v}");
    }
    assert!(!e.set_song(1, &good[..good.len() - 1]));
    assert!(!e.set_song(1, &[]));
    assert!(e.set_bank(1, &[1.0, 0.0]));
    assert!(e.set_bank(1, &[1.0, 1.0, 3.0, 8363.0, 1.0, 2.0, 3.0, 0.1, 0.2, 0.3]));
    assert!(!e.set_bank(1, &[1.0, 1.0, 3.0, 8363.0, 2.0, 2.0, 3.0, 0.1, 0.2, 0.3]), "loop past the end");
    assert!(!e.set_bank(1, &[1.0, 1.0, 3.0, 8363.0, 0.0, 0.0, 9.0, 0.1]), "length past the buffer");
    assert!(!e.set_bank(1, &[1.0, 1.0, 0.0, 8363.0, 0.0, 0.0, 0.0]), "sample 0");
}

#[test]
fn get_track_reads_a_range_of_the_trackers_voices() {
    let mut e = Engine::new(48000.0);
    // tracks 0..3 hold C4, D4, E4, F4
    let cells: Vec<_> = [60.0, 62.0, 64.0, 65.0].iter().enumerate().map(|(t, n)| (0, t, n + 128.0, 0.0)).collect();
    assert!(e.set_song(1, &tracker_song(&cells)));
    let link = |first: usize, o: usize| (VOICE_LINK * (first + 1) + o) as f32;
    let graph = |first: usize, voices: usize| {
        let mut g = vec![2.0, 2.0, 1.0, TYPE_TRACKER as f32, 4.0, 7.0, 1.0, 125.0, 6.0, 0.0, 4.0, 0.0, 1.0, 0.0];
        g.extend_from_slice(&[2.0, TYPE_GET_TRACK as f32, voices as f32, 4.0, 0.0, 0.0, 0.0, 0.0, 5.0]);
        for o in 0..5 {
            g.extend_from_slice(&[1.0, link(first, o)]);
        }
        g
    };
    let hz = |m: f32| 440.0 * ((m - 69.0) / 12.0).exp2();
    let near = |x: f32, m: f32| assert!((x / hz(m) - 1.0).abs() < 1e-4, "{x} is not note {m}");
    assert_eq!(e.set_graph(&graph(2, 1)), 2);
    e.process(128);
    near(e.node_out(2, 0, 0)[127], 64.0);
    assert_eq!(e.node_out(2, 1, 0)[127], 1.0);
    assert_eq!(e.readout(1).floor(), 0.0);
    assert_eq!(e.set_graph(&graph(1, 3)), 2);
    for _ in 0..10 {
        e.process(128);
    }
    for (v, m) in [(0, 62.0), (1, 64.0), (2, 65.0)] {
        near(e.node_out(2, 0, v)[127], m);
    }
    // a range past the last track reads silence there
    assert_eq!(e.set_graph(&graph(3, 2)), 2);
    for _ in 0..10 {
        e.process(128);
    }
    near(e.node_out(2, 0, 0)[127], 65.0);
    assert_eq!(e.node_out(2, 1, 1)[127], 0.0);
    e.command(1, 1, 3, 72, 2);
    e.process(128);
    near(e.node_out(2, 0, 0)[127], 72.0);
    e.command(99, 1, 3, 72, 2);
    assert_eq!(e.readout(99), -1.0);
}

#[test]
fn a_note_into_an_envelope_scales_with_its_velocity() {
    let mut e = Engine::new(48000.0);
    // note 60 at volume 32 (stored as 33)
    assert!(e.set_song(1, &tracker_song(&[(0, 0, 60.0 + 128.0 + 33.0 * 4096.0, 0.0)])));
    let l = VOICE_LINK as f32;
    let g = [
        2.0, 3.0, 1.0, TYPE_TRACKER as f32, 4.0, 7.0, 1.0, 125.0, 6.0, 0.0, 4.0, 0.0, 1.0, 0.0, //
        2.0, TYPE_GET_TRACK as f32, 1.0, 0.0, 5.0, 1.0, l, 1.0, l + 1.0, 1.0, l + 2.0, 1.0, l + 3.0, 1.0, l + 4.0, //
        3.0, crate::nodes::TYPE_ENV as f32, 1.0, 5.0, 0.001, 0.001, 1.0, 0.1, 1.0, 2.0, 2.0, 1.0, 2.0, 2.0,
    ];
    assert_eq!(e.set_graph(&g), 3);
    for _ in 0..8 {
        e.process(128);
    }
    assert!((e.node_out(3, 0, 0)[127] - 0.5).abs() < 1e-3);
}
