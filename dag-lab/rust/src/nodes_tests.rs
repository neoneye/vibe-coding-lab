use crate::engine::Engine;
use crate::nodes::{TYPE_ENV, TYPE_KEYBOARD, TYPE_OSC, TYPE_TEST};

const RATES: [f32; 3] = [44100.0, 48000.0, 96000.0];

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

/// Renders `frames` frames in blocks of 128 (last block partial) and returns the tap.
fn render(e: &mut Engine, frames: usize) -> Vec<f32> {
    let mut v = Vec::with_capacity(frames);
    let mut left = frames;
    while left > 0 {
        let n = left.min(128);
        e.process(n);
        v.extend_from_slice(e.tap());
        left -= n;
    }
    v
}

fn secs(sr: f32, s: f32) -> usize {
    (s * sr).round() as usize
}

fn konst(id: f32, v: f32) -> N {
    (id, TYPE_TEST, vec![0.0, v], vec![])
}
fn kbd(id: f32, octave: f32, glide: f32) -> N {
    (id, TYPE_KEYBOARD, vec![octave, glide, 0.8], vec![])
}
/// wave, duty, freq, octave, semitone, fine, modDepth, level
fn osc(id: f32, p: [f32; 8], pitch: (f32, f32), modsrc: (f32, f32)) -> N {
    (id, TYPE_OSC, p.to_vec(), vec![pitch, modsrc])
}
const NONE: (f32, f32) = (-1.0, 0.0);

fn up_crossings(x: &[f32]) -> usize {
    x.windows(2).filter(|w| w[0] < 0.0 && w[1] >= 0.0).count()
}

fn kbd_engine(sr: f32, octave: f32, glide: f32, out: usize) -> Engine {
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[kbd(1.0, octave, glide)]));
    e.set_tap(1, out);
    e
}

#[test]
fn keyboard_outputs() {
    for sr in RATES {
        let mut e = kbd_engine(sr, 0.0, 0.0, 0);
        let o = render(&mut e, 256);
        assert!((o[255] - 130.8128).abs() < 0.01, "C3 before any note: {}", o[255]);
        e.note_on(69, 0.8, true);
        let o = render(&mut e, 256);
        assert!((o[255] - 440.0).abs() < 0.01, "sr {sr} pitch {}", o[255]);
        e.set_tap(1, 1);
        assert!(render(&mut e, 128).iter().all(|&g| g == 1.0));
        e.set_tap(1, 2);
        assert!(render(&mut e, 128).iter().all(|&v| (v - 0.8).abs() < 1e-6));
        e.note_off();
        e.set_tap(1, 1);
        assert!(render(&mut e, 128).iter().all(|&g| g == 0.0));
    }
}

#[test]
fn keyboard_before_any_note() {
    let mut e = kbd_engine(48000.0, 0.0, 0.0, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 0.0));
    e.set_tap(1, 2);
    assert!(render(&mut e, 128).iter().all(|&g| g == 0.0));
}

#[test]
fn keyboard_octave_param() {
    let mut e = kbd_engine(48000.0, 1.0, 0.0, 0);
    e.note_on(69, 0.8, true);
    let o = render(&mut e, 256);
    assert!((o[255] - 880.0).abs() < 0.02, "{}", o[255]);
}

#[test]
fn keyboard_glide() {
    for sr in RATES {
        let mut e = kbd_engine(sr, 0.0, 100.0, 0);
        e.note_on(69, 0.8, true);
        render(&mut e, secs(sr, 2.0));
        e.note_on(81, 0.8, true);
        let o = render(&mut e, secs(sr, 1.0) + 1);
        let at = o[secs(sr, 0.1)];
        let want = 440.0 * 2f32.powf(0.632_120_6);
        assert!((at / want - 1.0).abs() < 0.02, "sr {sr} at 100 ms {at} want {want}");
        assert!(o.windows(2).all(|w| w[1] >= w[0] - 1e-3), "monotonic");
        assert!((o[o.len() - 1] - 880.0).abs() < 0.5, "{}", o[o.len() - 1]);
    }
}

#[test]
fn keyboard_retrigger_edge() {
    let mut e = kbd_engine(48000.0, 0.0, 0.0, 1);
    e.note_on(60, 0.8, true);
    render(&mut e, 256);
    e.note_on(62, 0.8, true);
    let o = render(&mut e, 128);
    assert_eq!(o[0], 0.0);
    assert_eq!(o.iter().filter(|&&g| g == 0.0).count(), 1, "exactly one low sample");
    let o = render(&mut e, 128);
    assert!(o.iter().all(|&g| g == 1.0), "retrigger is cleared after the block");
    e.note_on(64, 0.8, false);
    let o = render(&mut e, 128);
    assert!(o.iter().all(|&g| g == 1.0), "legato: no dip");
}

#[test]
fn osc_frequency() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[osc(1.0, [1.0, 0.5, 220.0, 0.0, 0.0, 0.0, 0.0, 0.5], NONE, NONE)]));
        e.set_tap(1, 0);
        let o = render(&mut e, secs(sr, 1.0));
        let n = up_crossings(&o) as f32;
        assert!((n - 220.0).abs() <= 1.0, "sr {sr} {n}");

        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            kbd(1.0, 0.0, 0.0),
            osc(2.0, [1.0, 0.5, 220.0, 0.0, 12.0, 0.0, 0.0, 0.5], (1.0, 0.0), NONE),
        ]));
        e.note_on(69, 0.8, true);
        e.set_tap(2, 0);
        let o = render(&mut e, secs(sr, 1.0));
        let n = up_crossings(&o) as f32;
        assert!((n - 880.0).abs() <= 2.0, "sr {sr} {n}");
    }
}

#[test]
fn osc_pitch_mod() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            konst(1.0, 1.0),
            osc(2.0, [1.0, 0.5, 220.0, 0.0, 0.0, 0.0, 1.0, 0.5], NONE, (1.0, 0.0)),
        ]));
        e.set_tap(2, 0);
        let n = up_crossings(&render(&mut e, secs(sr, 1.0))) as f32;
        assert!((n - 440.0).abs() <= 2.0, "sr {sr} {n}");
    }
}

#[test]
fn osc_duty() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[osc(1.0, [2.0, 0.25, 100.0, 0.0, 0.0, 0.0, 0.0, 0.5], NONE, NONE)]));
        e.set_tap(1, 0);
        let o = render(&mut e, secs(sr, 1.0));
        let mean = o.iter().sum::<f32>() / o.len() as f32;
        assert!(mean.abs() < 0.01, "mean {mean}");
        let hi = o.iter().filter(|&&x| x > mean).count() as f32 / o.len() as f32;
        assert!((hi - 0.25).abs() < 0.01, "sr {sr} duty {hi}");
    }
}

#[test]
fn osc_bounded() {
    for sr in RATES {
        for wave in [0.0, 1.0, 2.0] {
            let mut e = Engine::new(sr);
            e.set_graph(&graph(&[osc(1.0, [wave, 0.5, 5000.0, 0.0, 0.0, 0.0, 0.0, 0.5], NONE, NONE)]));
            e.set_tap(1, 0);
            let o = render(&mut e, secs(sr, 0.5));
            let m = o.iter().fold(0.0f32, |m, x| m.max(x.abs()));
            assert!(m <= 0.5 * 1.1 && m > 0.3, "sr {sr} wave {wave} max {m}");
        }
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[osc(1.0, [3.0, 0.5, 220.0, 0.0, 0.0, 0.0, 0.0, 0.5], NONE, NONE)]));
        e.set_tap(1, 0);
        let o = render(&mut e, secs(sr, 1.0));
        assert!(o.iter().all(|x| x.is_finite() && x.abs() <= 0.5));
        let mean = o.iter().sum::<f32>() / o.len() as f32;
        assert!(mean.abs() < 0.01, "noise mean {mean}");
        assert!(o.iter().any(|&x| x.abs() > 0.2));
    }
}

#[test]
fn osc_extreme_frequency_is_finite() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[osc(1.0, [1.0, 0.5, 20000.0, 4.0, 12.0, 100.0, 0.0, 0.5], NONE, NONE)]));
    e.set_tap(1, 0);
    let o = render(&mut e, 4096);
    assert!(o.iter().all(|x| x.is_finite() && x.abs() <= 0.6));
    assert_eq!(e.stats()[1], 0.0);
}

fn env_graph(a: f32, d: f32, s: f32, r: f32) -> Vec<f32> {
    graph(&[kbd(1.0, 0.0, 0.0), (2.0, TYPE_ENV, vec![a, d, s, r, 1.0], vec![(1.0, 1.0)])])
}

#[test]
fn env_adsr() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&env_graph(0.01, 0.2, 0.6, 0.4));
        e.set_tap(2, 0);
        e.note_on(60, 0.8, true);
        let o = render(&mut e, secs(sr, 0.01) + 1);
        assert!(o[secs(sr, 0.01)] >= 0.99, "sr {sr} attack end {}", o[secs(sr, 0.01)]);
        assert!(o[secs(sr, 0.005)] > 0.4 && o[secs(sr, 0.005)] < 0.6, "linear ramp");
        let o2 = render(&mut e, secs(sr, 0.2));
        let at = o2[o2.len() - 1];
        assert!((at / 0.6 - 1.0).abs() < 0.02, "sr {sr} sustain {at}");
        render(&mut e, secs(sr, 0.5));
        let o3 = render(&mut e, 1);
        assert!((o3[0] - 0.6).abs() < 0.005, "holds sustain");
        e.note_off();
        let o = render(&mut e, secs(sr, 0.4) + 2);
        assert!(o[0] < 0.601 && o[0] > 0.55, "release starts from sustain: {}", o[0]);
        assert!(o[o.len() - 1] < 0.01 * 0.6 * 1.02, "sr {sr} released {}", o[o.len() - 1]);
        assert!(o.windows(2).all(|w| w[1] <= w[0]), "monotonic release");
    }
}

#[test]
fn env_restarts_from_current_level() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&env_graph(0.1, 0.2, 0.6, 1.0));
    e.set_tap(2, 0);
    e.note_on(60, 0.8, true);
    render(&mut e, secs(sr, 0.03));
    e.note_off();
    render(&mut e, secs(sr, 0.1));
    let before = render(&mut e, 1)[0];
    assert!(before > 0.1 && before < 0.5, "{before}");
    e.note_on(60, 0.8, true);
    let o = render(&mut e, 256);
    assert!(o.iter().all(|&x| x >= before * 0.99), "no reset to 0");
    let max_step = o.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()));
    assert!(max_step < 0.001);
}

#[test]
fn env_rising_edge_only() {
    for sr in RATES {
        let attacks = |o: &[f32]| o.windows(2).filter(|w| w[0] < 0.95 && w[1] >= 0.95).count();
        let mut e = Engine::new(sr);
        e.set_graph(&env_graph(0.01, 0.2, 0.6, 0.05));
        e.set_tap(2, 0);
        e.note_on(60, 0.8, true);
        let o = render(&mut e, secs(sr, 1.0));
        assert_eq!(attacks(&o), 1, "held gate triggers once");

        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            osc(1.0, [2.0, 0.5, 2.0, 0.0, 0.0, 0.0, 0.0, 1.0], NONE, NONE),
            (2.0, TYPE_ENV, vec![0.01, 0.2, 0.6, 0.05, 1.0], vec![(1.0, 0.0)]),
        ]));
        e.set_tap(2, 0);
        let o = render(&mut e, secs(sr, 1.0));
        assert_eq!(attacks(&o), 2, "sr {sr}");
    }
}
