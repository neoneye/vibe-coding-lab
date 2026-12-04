use std::time::Instant;

use crate::engine::Engine;
use crate::nodes::{
    TYPE_AMP, TYPE_COMP, TYPE_ENV, TYPE_FILTER, TYPE_KEYBOARD, TYPE_MIC, TYPE_OSC, TYPE_OUTPUT,
    TYPE_REVERB,
};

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

/// The demo patch: Keyboard -> Osc(saw) + Envelope -> Amp -> Filter -> Reverb -> Output,
/// and Mic -> Compressor -> Filter -> Reverb -> Output.
fn demo_patch() -> Vec<f32> {
    let none = (-1.0, 0.0);
    graph(&[
        (1.0, TYPE_KEYBOARD, vec![0.0, 0.0, 0.8], vec![]),
        (2.0, TYPE_OSC, vec![1.0, 0.5, 220.0, 0.0, 0.0, 0.0, 0.0, 0.5], vec![(1.0, 0.0), none]),
        (3.0, TYPE_ENV, vec![0.01, 0.2, 0.6, 0.4, 1.0], vec![(1.0, 1.0)]),
        (4.0, TYPE_AMP, vec![1.0], vec![(2.0, 0.0), (3.0, 0.0)]),
        (5.0, TYPE_FILTER, vec![1200.0, 0.2, 0.0], vec![(4.0, 0.0), none]),
        (6.0, TYPE_REVERB, vec![0.6, 0.4, 20.0, 0.3], vec![(5.0, 0.0)]),
        (7.0, TYPE_OUTPUT, vec![0.7], vec![(6.0, 0.0)]),
        (8.0, TYPE_MIC, vec![1.0, 1.0], vec![]),
        (9.0, TYPE_COMP, vec![-24.0, 4.0, 6.0, 5.0, 150.0, 6.0], vec![(8.0, 0.0), none]),
        (10.0, TYPE_FILTER, vec![1200.0, 0.2, 0.0], vec![(9.0, 0.0), none]),
        (11.0, TYPE_REVERB, vec![0.6, 0.4, 20.0, 0.3], vec![(10.0, 0.0)]),
        (12.0, TYPE_OUTPUT, vec![0.7], vec![(11.0, 0.0)]),
    ])
}

#[test]
fn bench_demo_patch() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    assert_eq!(e.set_graph(&demo_patch()), 12);
    e.note_on(57, 0.8, true);
    // deterministic noise for the mic input
    let mut seed: u32 = 12345;
    let blocks = (10.0 * sr / 128.0) as usize;
    let mut peak = 0.0f32;
    let t = Instant::now();
    for _ in 0..blocks {
        for x in e.input_mut()[..128].iter_mut() {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            *x = (seed >> 8) as f32 / 8388608.0 - 1.0;
            *x *= 0.3;
        }
        let o = e.process(128);
        peak = o.iter().fold(peak, |m, v| m.max(v.abs()));
    }
    let elapsed = t.elapsed().as_secs_f64();
    let ratio = elapsed / 10.0;
    println!("bench_demo_patch: {:.3} s for 10 s of audio, ratio {:.4}", elapsed, ratio);
    assert!(peak > 0.01, "patch is audible: {peak}");
    assert!(e.stats()[1] == 0.0, "no node flagged");
    assert!(ratio < 0.10, "render ratio {ratio}");
}

/// 8 voices of Keyboard -> Osc(saw) + Envelope -> Amp -> Filter, merged by Reverb -> Output.
#[test]
fn bench_poly_chain() {
    let sr = 48000.0;
    let none = (-1.0, 0.0);
    let g = graph_v(&[
        ((1.0, TYPE_KEYBOARD, vec![0.0, 0.0, 0.8, 8.0, 0.0, 120.0], vec![]), 8),
        ((2.0, TYPE_OSC, vec![1.0, 0.5, 220.0, 0.0, 0.0, 0.0, 0.0, 0.2], vec![(1.0, 0.0), none]), 8),
        ((3.0, TYPE_ENV, vec![0.01, 0.2, 0.6, 0.4, 1.0], vec![(1.0, 1.0)]), 8),
        ((4.0, TYPE_AMP, vec![1.0], vec![(2.0, 0.0), (3.0, 0.0)]), 8),
        ((5.0, TYPE_FILTER, vec![1200.0, 0.2, 0.0], vec![(4.0, 0.0), none]), 8),
        ((6.0, TYPE_REVERB, vec![0.6, 0.4, 20.0, 0.3], vec![(5.0, 0.0)]), 1),
        ((7.0, TYPE_OUTPUT, vec![0.7], vec![(6.0, 0.0)]), 1),
    ]);
    let mut e = Engine::new(sr);
    assert_eq!(e.set_graph(&g), 7);
    e.note_on(57, 0.8, true);
    let blocks = (10.0 * sr / 128.0) as usize;
    let mut peak = 0.0f32;
    let t = Instant::now();
    for _ in 0..blocks {
        let o = e.process(128);
        peak = o.iter().fold(peak, |m, v| m.max(v.abs()));
    }
    let elapsed = t.elapsed().as_secs_f64();
    let ratio = elapsed / 10.0;
    println!("bench_poly_chain: {:.3} s for 10 s of audio, ratio {:.4}", elapsed, ratio);
    assert!(peak > 0.01, "patch is audible: {peak}");
    assert!(e.stats()[1] == 0.0, "no node flagged");
    assert!(ratio < 0.10, "render ratio {ratio}");
}
