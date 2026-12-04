use crate::engine::Engine;
use crate::nodes::{TYPE_MIC, TYPE_REVERB, TYPE_COMP, TYPE_ENV, TYPE_FILTER, TYPE_KEYBOARD, TYPE_OSC, TYPE_TEST};

const RATES: [f32; 3] = [44100.0, 48000.0, 96000.0];

type N = (f32, u32, Vec<f32>, Vec<(f32, f32)>);

/// Graph buffer v2 with every node at 1 voice.
fn graph(nodes: &[N]) -> Vec<f32> {
    let mut b = vec![2.0, nodes.len() as f32];
    for (id, code, params, links) in nodes {
        b.push(*id);
        b.push(*code as f32);
        b.push(1.0);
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

// ---- Filter and Compressor ----

fn sine_src(id: f32, amp: f32, freq: f32) -> N {
    (id, TYPE_TEST, vec![3.0, amp, freq], vec![])
}
fn filter_node(id: f32, p: [f32; 3], audio: (f32, f32), modsrc: (f32, f32)) -> N {
    (id, TYPE_FILTER, p.to_vec(), vec![audio, modsrc])
}
fn rms(x: &[f32]) -> f32 {
    (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
}
fn db(x: f32) -> f32 {
    20.0 * x.log10()
}
/// Gain in dB of filter output `out` for a sine of `freq`, measured after settling.
fn filter_gain_db(sr: f32, freq: f32, p: [f32; 3], out: usize, modv: Option<f32>) -> f32 {
    let mut nodes = vec![sine_src(1.0, 1.0, freq)];
    let mut modlink = NONE;
    if let Some(m) = modv {
        nodes.push(konst(3.0, m));
        modlink = (3.0, 0.0);
    }
    nodes.push(filter_node(2.0, p, (1.0, 0.0), modlink));
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&nodes));
    e.set_tap(2, out);
    render(&mut e, secs(sr, 0.3));
    let o = render(&mut e, secs(sr, 0.2));
    db(rms(&o) * std::f32::consts::SQRT_2)
}

#[test]
fn filter_lowpass_minus3db() {
    for sr in RATES {
        let p = [1000.0, 0.0, 0.0];
        let g = filter_gain_db(sr, 1000.0, p, 0, None);
        assert!((g + 3.0).abs() < 1.0, "sr {sr} at cutoff {g}");
        let g = filter_gain_db(sr, 100.0, p, 0, None);
        assert!(g > -0.5 && g < 0.0, "sr {sr} 100 Hz {g}");
        let g = filter_gain_db(sr, 10000.0, p, 0, None);
        assert!(g < -35.0, "sr {sr} 10 kHz {g}");
    }
}

#[test]
fn filter_highpass() {
    for sr in RATES {
        let p = [1000.0, 0.0, 0.0];
        let g = filter_gain_db(sr, 1000.0, p, 1, None);
        assert!((g + 3.0).abs() < 1.0, "sr {sr} at cutoff {g}");
        let g = filter_gain_db(sr, 10000.0, p, 1, None);
        assert!(g > -0.5 && g < 0.0, "sr {sr} 10 kHz {g}");
        let g = filter_gain_db(sr, 100.0, p, 1, None);
        assert!(g < -35.0, "sr {sr} 100 Hz {g}");
    }
}

#[test]
fn filter_four_outputs() {
    let sr = 48000.0;
    let (cutoff, res) = (1500.0f32, 0.6f32);
    let k = std::f32::consts::SQRT_2 * (1.0 - 0.985 * res);
    let mut outs = vec![];
    for out in 0..4 {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[sine_src(1.0, 0.8, 700.0), filter_node(2.0, [cutoff, res, 0.0], (1.0, 0.0), NONE)]));
        e.set_tap(2, out);
        outs.push(render(&mut e, 4000));
    }
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, 0.8, 700.0)]));
    e.set_tap(1, 0);
    let input = render(&mut e, 4000);
    for i in 0..4000 {
        let sum = outs[0][i] + outs[1][i] + k * outs[2][i];
        assert!((sum - input[i]).abs() < 1e-3, "i {i}: {sum} vs {}", input[i]);
        // notch = LP + HP
        assert!((outs[3][i] - outs[0][i] - outs[1][i]).abs() < 1e-3);
    }
    // the band-pass is not the low-pass
    assert!(outs[2].iter().zip(&outs[0]).any(|(a, b)| (a - b).abs() > 0.05));
}

#[test]
fn filter_mod_and_clamp() {
    for sr in RATES {
        let p = [1000.0, 0.0, 1.0];
        let g = filter_gain_db(sr, 2000.0, p, 0, Some(1.0));
        assert!((g + 3.0).abs() < 1.0, "sr {sr} mod doubles cutoff: {g}");
        let g = filter_gain_db(sr, 1000.0, p, 0, Some(1.0));
        assert!(g > -1.5, "1 kHz passes when cutoff is 2 kHz: {g}");
        // cutoff 20000 stays finite and bounded
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[sine_src(1.0, 1.0, 5000.0), filter_node(2.0, [20000.0, 0.5, 0.0], (1.0, 0.0), NONE)]));
        for out in 0..4 {
            e.set_tap(2, out);
            let o = render(&mut e, 4096);
            assert!(o.iter().all(|x| x.is_finite() && x.abs() < 10.0), "sr {sr} out {out}");
        }
        assert_eq!(e.stats()[2], 0.0);
        // clamp: cutoff 20000 behaves like 0.45*sr, mod can push beyond without blowing up
        let g = filter_gain_db(sr, 1000.0, [20000.0, 0.0, 8.0], 0, Some(1.0));
        assert!(g.is_finite() && g > -1.0 && g < 1.0, "{g}");
    }
}

#[test]
fn filter_fast_sweep_stable() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[
            sine_src(1.0, 1.0, 1000.0),
            sine_src(3.0, 1.0, 137.0),
            filter_node(2.0, [632.0, 0.95, 5.0], (1.0, 0.0), (3.0, 0.0)),
        ]));
        for out in 0..4 {
            e.set_tap(2, out);
            let o = render(&mut e, secs(sr, 1.0));
            assert!(o.iter().all(|x| x.is_finite()), "sr {sr} out {out}");
            let m = o.iter().fold(0.0f32, |m, x| m.max(x.abs()));
            assert!(m < 10.0, "sr {sr} out {out} max {m}");
        }
    }
}

/// threshold, ratio, knee, attack, release, makeup
fn comp_node(id: f32, p: [f32; 6], audio: (f32, f32), side: (f32, f32)) -> N {
    (id, TYPE_COMP, p.to_vec(), vec![audio, side])
}
fn amp_of_db(d: f32) -> f32 {
    10f32.powf(d / 20.0)
}
fn peak(x: &[f32]) -> f32 {
    x.iter().fold(0.0f32, |m, v| m.max(v.abs()))
}
const COMP: [f32; 6] = [-24.0, 4.0, 0.0, 5.0, 150.0, 0.0];

#[test]
fn comp_static_curve() {
    for sr in RATES {
        for (level, expect) in [(-12.0f32, -21.0f32), (-30.0, -30.0)] {
            let mut e = Engine::new(sr);
            e.set_graph(&graph(&[sine_src(1.0, amp_of_db(level), 1000.0), comp_node(2.0, COMP, (1.0, 0.0), NONE)]));
            e.set_tap(2, 0);
            render(&mut e, secs(sr, 0.6));
            let o = render(&mut e, secs(sr, 0.1));
            let got = db(peak(&o));
            assert!((got - expect).abs() < 0.5, "sr {sr} in {level} dB -> {got} (want {expect})");
        }
    }
}

#[test]
fn comp_makeup_and_knee() {
    let sr = 48000.0;
    // makeup 6 dB lifts a below-threshold signal by 6 dB
    let mut p = COMP;
    p[5] = 6.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, amp_of_db(-30.0), 1000.0), comp_node(2.0, p, (1.0, 0.0), NONE)]));
    e.set_tap(2, 0);
    render(&mut e, secs(sr, 0.6));
    let g = db(peak(&render(&mut e, 4800)));
    assert!((g + 24.0).abs() < 0.5, "{g}");
    // soft knee: at threshold with a 12 dB knee the reduction is (1-1/4)*(6^2)/(2*12) = 1.125 dB
    let mut p = COMP;
    p[2] = 12.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, amp_of_db(-24.0), 1000.0), comp_node(2.0, p, (1.0, 0.0), NONE)]));
    e.set_tap(2, 0);
    render(&mut e, secs(sr, 0.6));
    let g = db(peak(&render(&mut e, 4800)));
    assert!((g + 24.0 + 1.125).abs() < 0.4, "{g}");
}

#[test]
fn comp_gain_reduction_output() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, amp_of_db(-6.0), 1000.0), comp_node(2.0, COMP, (1.0, 0.0), NONE)]));
    e.set_tap(2, 1);
    render(&mut e, secs(sr, 0.6));
    let gr = render(&mut e, 480);
    e.set_tap(2, 0);
    let out = render(&mut e, 480);
    let mut e2 = Engine::new(sr);
    e2.set_graph(&graph(&[sine_src(1.0, amp_of_db(-6.0), 1000.0)]));
    e2.set_tap(1, 0);
    render(&mut e2, secs(sr, 0.6) + 480);
    let inp = render(&mut e2, 480);
    // the gain reduction is steady and positive; compare at the loudest samples
    let mut checked = 0;
    for i in 0..480 {
        if inp[i].abs() > 0.3 {
            let g = 1.0 - out[i] / inp[i];
            assert!((g - gr[i]).abs() < 0.01, "i {i}: {g} vs {}", gr[i]);
            checked += 1;
        }
    }
    assert!(checked > 100);
    assert!(gr[0] > 0.3 && gr[0] < 0.8, "{}", gr[0]);
}

#[test]
fn comp_sidechain() {
    let sr = 48000.0;
    // quiet main (-40 dB) alone: no reduction
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[
        sine_src(1.0, amp_of_db(-40.0), 500.0),
        sine_src(3.0, amp_of_db(-6.0), 1000.0),
        comp_node(2.0, COMP, (1.0, 0.0), NONE),
    ]));
    e.set_tap(2, 0);
    render(&mut e, secs(sr, 0.6));
    let alone = peak(&render(&mut e, 4800));
    // loud sidechain ducks it
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[
        sine_src(1.0, amp_of_db(-40.0), 500.0),
        sine_src(3.0, amp_of_db(-6.0), 1000.0),
        comp_node(2.0, COMP, (1.0, 0.0), (3.0, 0.0)),
    ]));
    e.set_tap(2, 0);
    render(&mut e, secs(sr, 0.6));
    let ducked = peak(&render(&mut e, 4800));
    assert!((db(alone) + 40.0).abs() < 0.5, "{}", db(alone));
    assert!(db(alone) - db(ducked) > 10.0, "{} vs {}", db(alone), db(ducked));
    // empty sidechain: detects on the main signal
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, amp_of_db(-12.0), 1000.0), comp_node(2.0, COMP, (1.0, 0.0), NONE)]));
    e.set_tap(2, 0);
    render(&mut e, secs(sr, 0.6));
    assert!(db(peak(&render(&mut e, 4800))) < -18.0);
}

#[test]
fn comp_static_curve_non_default_threshold_ratio() {
    for sr in RATES {
        // threshold -18, ratio 8, input -6 dB: 12 dB over -> 12*(1-1/8) = 10.5 dB reduction
        let p = [-18.0, 8.0, 0.0, 5.0, 150.0, 0.0];
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[sine_src(1.0, amp_of_db(-6.0), 1000.0), comp_node(2.0, p, (1.0, 0.0), NONE)]));
        e.set_tap(2, 0);
        render(&mut e, secs(sr, 0.6));
        let got = db(peak(&render(&mut e, secs(sr, 0.1))));
        assert!((got + 16.5).abs() < 0.5, "sr {sr}: {got}");
    }
}

/// Times (ms) for the gain reduction to reach 63 % of its final value after a loud step,
/// and to fall to 37 % of it after the signal stops.
fn comp_step_times(sr: f32, attack: f32, release: f32) -> (f32, f32) {
    let p = [-24.0, 4.0, 0.0, attack, release, 0.0];
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[sine_src(1.0, 0.0, 1000.0), comp_node(2.0, p, (1.0, 0.0), NONE)]));
    e.set_tap(2, 1);
    render(&mut e, 1024);
    e.set_param(1, 1, amp_of_db(-6.0));
    let up = render(&mut e, secs(sr, 3.0));
    let final_gr = up[up.len() - 1];
    let t_att = up.iter().position(|&g| g >= 0.63 * final_gr).unwrap() as f32 / sr * 1000.0;
    e.set_param(1, 1, 0.0);
    let down = render(&mut e, secs(sr, 5.0));
    let t_rel = down.iter().position(|&g| g <= 0.37 * final_gr).unwrap() as f32 / sr * 1000.0;
    (t_att, t_rel)
}

#[test]
fn comp_attack_and_release_times() {
    for sr in RATES {
        let (a, r) = comp_step_times(sr, 20.0, 400.0);
        assert!(a > 3.0 && a < 40.0, "sr {sr} attack time {a} ms");
        assert!(r > 100.0 && r < 800.0, "sr {sr} release time {r} ms");
        let (a2, r2) = comp_step_times(sr, 2.0, 50.0);
        assert!(a2 < a * 0.5, "shorter attack param is faster: {a2} vs {a}");
        assert!(r2 < r * 0.5, "shorter release param is faster: {r2} vs {r}");
    }
}

#[test]
fn filter_nan_input_recovers() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[
        sine_src(1.0, 0.5, 440.0),
        (3.0, TYPE_TEST, vec![2.0, 0.0, 0.0], vec![]),
        filter_node(2.0, [1000.0, 0.5, 0.0], (3.0, 0.0), NONE),
    ]));
    e.set_tap(2, 0);
    let o = render(&mut e, 1024);
    assert!(o.iter().all(|x| x.is_finite()), "NaN input must not reach the output");
    // swap the NaN source for a clean one: the filter state is not poisoned
    e.set_graph(&graph(&[
        sine_src(1.0, 0.5, 440.0),
        (3.0, TYPE_TEST, vec![3.0, 0.5, 440.0], vec![]),
        filter_node(2.0, [1000.0, 0.5, 0.0], (3.0, 0.0), NONE),
    ]));
    render(&mut e, 2048);
    let o = render(&mut e, 1024);
    assert!(o.iter().all(|x| x.is_finite()) && peak(&o) > 0.3);
}

// ---- Reverb and Microphone ----

fn mic_node(id: f32, enabled: f32, gain: f32) -> N {
    (id, TYPE_MIC, vec![enabled, gain], vec![])
}
fn reverb_node(id: f32, p: [f32; 4], audio: (f32, f32)) -> N {
    (id, TYPE_REVERB, p.to_vec(), vec![audio])
}

/// Mic (enabled, gain 1) -> Reverb; feeds a unit impulse at frame 0, renders `frames`
/// frames of the chosen reverb output.
fn reverb_impulse(sr: f32, p: [f32; 4], out: usize, frames: usize) -> Vec<f32> {
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[mic_node(1.0, 1.0, 1.0), reverb_node(2.0, p, (1.0, 0.0))]));
    e.set_tap(2, out);
    let mut v = Vec::with_capacity(frames);
    let mut left = frames;
    let mut first = true;
    while left > 0 {
        let n = left.min(128);
        e.input_mut().fill(0.0);
        if first {
            e.input_mut()[0] = 1.0;
            first = false;
        }
        e.process(n);
        v.extend_from_slice(e.tap());
        left -= n;
    }
    v
}

fn energy(x: &[f32]) -> f32 {
    x.iter().map(|v| v * v).sum::<f32>()
}

#[test]
fn reverb_decay_follows_size() {
    let sr = 48000.0;
    let at_1s = |size: f32| {
        let o = reverb_impulse(sr, [size, 0.4, 0.0, 1.0], 1, 60000);
        energy(&o[48000..50400])
    };
    let big = at_1s(0.9);
    let small = at_1s(0.2);
    let d = 10.0 * (big / small.max(1e-30)).log10();
    assert!(d > 20.0, "size 0.9 vs 0.2 at 1 s: {d} dB");
    let o = reverb_impulse(sr, [1.0, 0.4, 0.0, 1.0], 1, 48000 * 16);
    assert!(o.iter().all(|x| x.is_finite()));
    let early = o[..48000].iter().fold(0.0f32, |m, x| m.max(x.abs()));
    let tail = o[48000 * 15..].iter().fold(0.0f32, |m, x| m.max(x.abs()));
    assert!(tail < early * 1e-3, "tail {tail} vs early {early} (-60 dB)");
    assert!(tail > 0.0 || early > 0.0);
}

#[test]
fn reverb_mix_outputs() {
    let sr = 48000.0;
    // mix 0: output 0 is the dry signal
    let o = reverb_impulse(sr, [0.6, 0.4, 20.0, 0.0], 0, 2048);
    assert!((o[0] - 1.0).abs() < 1e-4, "dry impulse {}", o[0]);
    assert!(o[1..].iter().all(|x| x.abs() < 1e-4));
    // output 1 is wet only: silent until the predelay has passed
    let w = reverb_impulse(sr, [0.6, 0.4, 20.0, 0.0], 1, 4096);
    let pre = (0.020 * sr) as usize;
    assert!(w[..pre].iter().all(|x| *x == 0.0), "wet before predelay");
    assert!(w[pre..].iter().any(|x| x.abs() > 1e-3), "wet appears after predelay");
    // mix 1: output 0 has no dry impulse at frame 0
    let m = reverb_impulse(sr, [0.6, 0.4, 20.0, 1.0], 0, 256);
    assert!(m[0].abs() < 1e-6);
}

#[test]
fn reverb_rates() {
    // RT60 from the Schroeder backward-integrated decay: 3x the time from -5 to -25 dB
    let rt = |sr: f32| {
        let n = (sr * 8.0) as usize;
        let o = reverb_impulse(sr, [0.5, 0.0, 0.0, 1.0], 1, n);
        let mut edc = vec![0.0f64; n];
        let mut acc = 0.0f64;
        for i in (0..n).rev() {
            acc += (o[i] as f64) * (o[i] as f64);
            edc[i] = acc;
        }
        let at = |db: f64| edc.iter().position(|e| 10.0 * (e / edc[0]).log10() < db).unwrap() as f64 / sr as f64;
        3.0 * (at(-25.0) - at(-5.0))
    };
    let a = rt(44100.0);
    let b = rt(96000.0);
    assert!(a > 0.2 && b > 0.2, "rt {a} {b}");
    assert!((a - b).abs() / b < 0.10, "RT 44.1k {a} vs 96k {b}");
    let c = rt(48000.0);
    assert!((c - b).abs() / b < 0.10, "RT 48k {c} vs 96k {b}");
}

#[test]
fn mic_reads_input() {
    for sr in RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[mic_node(1.0, 1.0, 2.0)]));
        e.set_tap(1, 0);
        e.input_mut().fill(0.25);
        e.process(256);
        assert!(e.tap().iter().all(|v| (v - 0.5).abs() < 1e-6), "sr {sr}");
        e.set_param(1, 0, 0.0);
        e.process(128);
        assert!(e.tap().iter().all(|v| *v == 0.0));
    }
}

#[test]
fn mic_off_by_default_and_unwired_reverb_silent() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph(&[mic_node(1.0, 0.0, 1.0), (2.0, TYPE_REVERB, vec![0.6, 0.4, 20.0, 0.3], vec![NONE])]));
    e.input_mut().fill(0.5);
    e.set_tap(1, 0);
    e.process(128);
    assert!(e.tap().iter().all(|v| *v == 0.0));
    e.set_tap(2, 0);
    e.process(128);
    assert!(e.tap().iter().all(|v| *v == 0.0));
}

// ---- Subnormals: recursive state settles to exactly 0 in silence ----

/// Feeds one unit impulse from an enabled Mic (id 1) into `node` (id 2), renders 60 s of
/// silence, then returns every output of node 2 over one block plus its internal state.
fn after_impulse_60s(node: N, nouts: usize) -> (Vec<Vec<f32>>, Vec<f32>) {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&graph(&[mic_node(1.0, 1.0, 1.0), node]));
    e.input_mut().fill(0.0);
    e.input_mut()[0] = 1.0;
    e.process(128);
    e.input_mut().fill(0.0);
    for _ in 0..(60.0 * sr) as usize / 4096 {
        e.process(4096);
    }
    let mut outs = Vec::new();
    for o in 0..nouts {
        e.set_tap(2, o);
        e.process(128);
        outs.push(e.tap().to_vec());
    }
    (outs, e.node_state(2))
}

fn assert_silent(label: &str, outs: &[Vec<f32>], state: &[f32]) {
    for (o, v) in outs.iter().enumerate() {
        let m = v.iter().fold(0.0f32, |m, x| m.max(x.abs()));
        assert!(m == 0.0, "{label} output {o} after 60 s: {m:e}");
    }
    let m = state.iter().fold(0.0f32, |m, x| m.max(x.abs()));
    assert!(m == 0.0, "{label} state after 60 s: {m:e}");
}

#[test]
fn filter_silence_is_exact_zero() {
    for res in [0.2, 0.95] {
        let (o, s) = after_impulse_60s(filter_node(2.0, [1200.0, res, 0.0], (1.0, 0.0), NONE), 4);
        assert_eq!(s.len(), 2);
        assert_silent("filter", &o, &s);
    }
}

#[test]
fn reverb_silence_is_exact_zero() {
    let (o, s) = after_impulse_60s(reverb_node(2.0, [0.6, 0.4, 20.0, 0.3], (1.0, 0.0)), 2);
    assert!(s.len() > 8);
    assert_silent("reverb", &o, &s);
}

#[test]
fn comp_silence_is_exact_zero() {
    let (o, s) = after_impulse_60s(comp_node(2.0, [-24.0, 4.0, 6.0, 5.0, 150.0, 6.0], (1.0, 0.0), NONE), 2);
    assert_eq!(s.len(), 2);
    assert_silent("compressor", &o, &s);
}

#[test]
fn env_decay_to_zero_sustain_is_exact_zero() {
    // gate held with sustain 0: the decay approaches 0 and must land on it
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    e.set_graph(&env_graph(0.01, 0.2, 0.0, 0.4));
    e.set_tap(2, 0);
    e.note_on(60, 0.8, true);
    for _ in 0..(60.0 * sr) as usize / 4096 {
        e.process(4096);
    }
    let o = render(&mut e, 128);
    assert_silent("envelope", &[o], &e.node_state(2));
}

// ---- Disconnecting an audio input fades (the engine crossfades the slot to silence) ----

fn disconnect_step(node: impl Fn((f32, f32)) -> N, out: usize) -> f32 {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    let src = sine_src(1.0, 0.5, 100.0);
    e.set_graph(&graph(&[src.clone(), node((1.0, 0.0))]));
    e.set_tap(2, out);
    // 4920 frames: the 100 Hz sine is near its peak when the input is cut
    let mut o = render(&mut e, 4920);
    e.set_graph(&graph(&[src, node(NONE)]));
    o.extend(render(&mut e, 4800));
    o[4800..].windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()))
}

#[test]
fn filter_input_disconnect_fades() {
    for out in 0..4 {
        let s = disconnect_step(|a| filter_node(2.0, [1200.0, 0.2, 0.0], a, NONE), out);
        assert!(s < 0.02, "filter output {out} step {s}");
    }
}

#[test]
fn reverb_input_disconnect_fades() {
    for out in 0..2 {
        let s = disconnect_step(|a| reverb_node(2.0, [0.6, 0.4, 0.0, 0.3], a), out);
        assert!(s < 0.02, "reverb output {out} step {s}");
    }
}
