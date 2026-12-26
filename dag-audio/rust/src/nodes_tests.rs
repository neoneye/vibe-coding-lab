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
        e.note_on(69, 0.8);
        let o = render(&mut e, 256);
        assert!((o[255] - 440.0).abs() < 0.01, "sr {sr} pitch {}", o[255]);
        e.set_tap(1, 1);
        assert!(render(&mut e, 128).iter().all(|&g| g == 1.0));
        e.set_tap(1, 2);
        assert!(render(&mut e, 128).iter().all(|&v| (v - 0.8).abs() < 1e-6));
        e.note_off(69);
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
    e.note_on(69, 0.8);
    let o = render(&mut e, 256);
    assert!((o[255] - 880.0).abs() < 0.02, "{}", o[255]);
}

#[test]
fn keyboard_glide() {
    for sr in RATES {
        let mut e = kbd_engine(sr, 0.0, 100.0, 0);
        e.note_on(69, 0.8);
        render(&mut e, secs(sr, 2.0));
        e.note_on(81, 0.8);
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
    e.note_on(60, 0.8);
    render(&mut e, 256);
    e.note_on(62, 0.8);
    let o = render(&mut e, 128);
    assert_eq!(o[0], 0.0);
    assert_eq!(o.iter().filter(|&&g| g == 0.0).count(), 1, "exactly one low sample");
    let o = render(&mut e, 128);
    assert!(o.iter().all(|&g| g == 1.0), "retrigger is cleared after the block");
    // releasing the newest note returns to the still-held 60 without a retrigger
    e.note_off(62);
    let o = render(&mut e, 128);
    assert!(o.iter().all(|&g| g == 1.0), "return to a held note: no dip");
    e.set_tap(1, 0);
    let o = render(&mut e, 128);
    assert!((o[127] - 261.6256).abs() < 0.01, "back on 60: {}", o[127]);
    // releasing a note that is not the newest changes nothing
    e.note_on(64, 0.8);
    render(&mut e, 128);
    e.note_off(60);
    e.set_tap(1, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 1.0), "older note released: gate stays");
    e.note_off(64);
    assert!(render(&mut e, 128).iter().all(|&g| g == 0.0), "last note released");
}

// ---- Polyphonic Keyboard and loop sequencer ----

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

/// Keyboard with all six params (octave 0, velocity 0.8) at `voices` voices.
fn pkbd(id: f32, voices: usize, glide: f32, lp: f32, tempo: f32) -> (N, usize) {
    ((id, TYPE_KEYBOARD, vec![0.0, glide, 0.8, voices as f32, lp, tempo], vec![]), voices)
}

fn poly_engine(sr: f32, voices: usize, glide: f32, lp: f32, tempo: f32) -> Engine {
    let mut e = Engine::new(sr);
    e.set_graph(&graph_v(&[pkbd(1.0, voices, glide, lp, tempo)]));
    e
}

/// Loops buffer: per loop (beats, notes as (start, length, note, velocity)).
fn loops_buf(loops: &[(f32, Vec<(f32, f32, f32, f32)>)]) -> Vec<f32> {
    let mut b = vec![1.0, loops.len() as f32];
    for (beats, notes) in loops {
        b.push(*beats);
        b.push(notes.len() as f32);
        for (s, l, n, v) in notes {
            b.extend_from_slice(&[*s, *l, *n, *v]);
        }
    }
    b
}

fn midi_hz(n: f32) -> f32 {
    440.0 * 2f32.powf((n - 69.0) / 12.0)
}

/// Keyboard 1, output `out` of voice `v` over the last block.
fn kv(e: &Engine, out: usize, v: usize) -> Vec<f32> {
    e.node_out(1, out, v)
}

/// Sample indices where `x` rises above 0.5 (true) or falls below it (false).
fn edges(x: &[f32]) -> Vec<(usize, bool)> {
    let mut v = Vec::new();
    let mut prev = false;
    for (i, &g) in x.iter().enumerate() {
        let hi = g > 0.5;
        if hi != prev {
            v.push((i, hi));
        }
        prev = hi;
    }
    v
}

#[test]
fn poly_chord() {
    let mut e = poly_engine(48000.0, 8, 0.0, 0.0, 120.0);
    for n in [60, 64, 67] {
        e.note_on(n, 0.8);
    }
    e.process(128);
    let mut hz = Vec::new();
    for v in 0..8 {
        let g = kv(&e, 1, v);
        if g[0] == 1.0 {
            assert!(g.iter().all(|&x| x == 1.0), "voice {v} gate steady");
            hz.push(kv(&e, 0, v)[127]);
            assert!((kv(&e, 2, v)[127] - 0.8).abs() < 1e-6);
        } else {
            assert!(g.iter().all(|&x| x == 0.0), "voice {v} silent");
        }
    }
    hz.sort_by(|a, b| a.partial_cmp(b).unwrap());
    assert_eq!(hz.len(), 3, "{hz:?}");
    for (h, want) in hz.iter().zip([261.6256, 329.6276, 391.9954]) {
        assert!((h - want).abs() < 0.02, "{h} want {want}");
    }
}

#[test]
fn poly_release_by_note() {
    let mut e = poly_engine(48000.0, 8, 0.0, 0.0, 120.0);
    for n in [60, 64, 67] {
        e.note_on(n, 0.8);
    }
    e.process(128);
    e.note_off(64);
    e.process(128);
    let mut on = Vec::new();
    for v in 0..8 {
        let g = kv(&e, 1, v);
        let hz = kv(&e, 0, v)[127];
        if (hz - midi_hz(64.0)).abs() < 0.02 {
            assert!(g.iter().all(|&x| x == 0.0), "64 released");
        } else if g[127] == 1.0 {
            on.push(hz);
        }
    }
    assert_eq!(on.len(), 2, "60 and 67 still sound: {on:?}");
}

#[test]
fn poly_free_voice_preference() {
    let mut e = poly_engine(48000.0, 3, 0.0, 0.0, 120.0);
    for n in [60, 62, 64] {
        e.note_on(n, 0.8);
    }
    e.process(128);
    assert!((kv(&e, 0, 1)[127] - midi_hz(62.0)).abs() < 0.02, "62 on voice 1");
    e.note_off(62);
    e.process(128);
    e.note_off(60);
    e.process(128);
    e.note_on(65, 0.8);
    e.process(128);
    assert!((kv(&e, 0, 1)[127] - midi_hz(65.0)).abs() < 0.02, "voice 1 was released longest ago");
    assert!(kv(&e, 1, 1).iter().all(|&g| g == 1.0), "free voice: no dip");
    assert!(kv(&e, 1, 0).iter().all(|&g| g == 0.0), "voice 0 stays released");
    assert!((kv(&e, 0, 0)[127] - midi_hz(60.0)).abs() < 0.02, "voice 0 keeps its pitch");
}

#[test]
fn poly_steal_oldest() {
    let mut e = poly_engine(48000.0, 8, 0.0, 0.0, 120.0);
    for n in 60..68 {
        e.note_on(n, 0.8);
        e.process(16);
    }
    e.note_on(72, 0.8);
    e.process(128);
    let mut stolen = None;
    for v in 0..8 {
        let g = kv(&e, 1, v);
        let lows = g.iter().filter(|&&x| x == 0.0).count();
        if (kv(&e, 0, v)[127] - midi_hz(72.0)).abs() < 0.05 {
            assert_eq!(g[0], 0.0, "stolen voice dips on the first sample");
            assert_eq!(lows, 1, "exactly one low sample");
            stolen = Some(v);
        } else {
            assert_eq!(lows, 0, "voice {v} untouched");
        }
    }
    let v = stolen.expect("72 sounds");
    assert_eq!(v, 0, "60 (the oldest) was on voice 0");
    // releasing the stolen note does nothing; releasing 72 frees the voice
    e.note_off(60);
    e.process(128);
    assert!(kv(&e, 1, 0).iter().all(|&g| g == 1.0));
    e.note_off(72);
    e.process(128);
    assert!(kv(&e, 1, 0).iter().all(|&g| g == 0.0));
}

#[test]
fn source_separation() {
    for voices in [1, 8] {
        let sr = 48000.0;
        let mut e = poly_engine(sr, voices, 0.0, 1.0, 120.0);
        // loop note 60 from beat 0.5 to 1 in a 2-beat loop
        assert_eq!(e.set_loops(&loops_buf(&[(2.0, vec![(0.5, 0.5, 60.0, 0.5)])])), 1);
        e.set_tap(1, 1);
        e.note_on(60, 0.8);
        let o = render(&mut e, 36000);
        let both = if voices == 1 { 1.0 } else { 2.0 };
        assert_eq!(o[100], 1.0, "voices {voices}: key");
        assert_eq!(o[20000], both, "voices {voices}: key + loop");
        assert!(o[24000..].iter().all(|&g| g == 1.0), "voices {voices}: loop off leaves the key held");
        for v in 0..voices {
            if kv(&e, 1, v)[0] == 1.0 {
                assert_eq!(kv(&e, 2, v)[0], 0.8, "voices {voices}: the sounding voice is the key's");
            }
        }
        if voices == 1 {
            e.set_tap(1, 2);
            let o = render(&mut e, 128);
            assert!(o.iter().all(|&v| (v - 0.8).abs() < 1e-6), "back on the key's velocity");
            e.set_tap(1, 1);
        } else {
            render(&mut e, 128);
        }
        e.note_off(60);
        let o = render(&mut e, 128);
        assert!(o.iter().all(|&g| g == 0.0), "voices {voices}: key released");
        // a key off never releases the loop's note of the same pitch
        render(&mut e, 62000 - 36256); // into the second pass's loop note (60000..72000)
        e.note_on(60, 0.8);
        render(&mut e, 128);
        e.note_off(60);
        let o = render(&mut e, 128);
        assert!(o.iter().all(|&g| g == 1.0), "voices {voices}: key off keeps the loop note");
    }
}

#[test]
fn loop_timing() {
    for (sr, bpm) in [(48000.0f32, 120.0f32), (44100.0, 120.0), (96000.0, 120.0), (48000.0, 90.0), (44100.0, 77.0)] {
        for beat in [1.0f32, 0.123, 2.718] {
            let mut e = poly_engine(sr, 8, 0.0, 1.0, bpm);
            e.set_loops(&loops_buf(&[(4.0, vec![(beat, 0.5, 60.0, 0.9)])]));
            e.set_tap(1, 1);
            let spb = 60.0 / bpm as f64 * sr as f64;
            let o = render(&mut e, (4.0 * spb) as usize);
            let on = (beat as f64 * spb).round() as usize;
            let off = ((beat as f64 + 0.5) * spb).round() as usize;
            assert_eq!(edges(&o), vec![(on, true), (off, false)], "sr {sr} bpm {bpm} beat {beat}");
        }
    }
    // the velocity output carries the loop note's own velocity
    let mut e = poly_engine(48000.0, 1, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[(4.0, vec![(0.0, 1.0, 60.0, 0.3)])]));
    e.set_tap(1, 2);
    assert!(render(&mut e, 128).iter().all(|&v| (v - 0.3).abs() < 1e-6));
}

#[test]
fn loop_wrap_noteoff() {
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[(4.0, vec![(3.5, 1.0, 60.0, 0.8)])]));
    e.set_tap(1, 1);
    let o = render(&mut e, 200_000);
    assert_eq!(edges(&o), vec![(84000, true), (108000, false), (180000, true)]);
}

#[test]
fn loop_change_releases() {
    let sr = 48000.0;
    let mut e = poly_engine(sr, 8, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[
        (4.0, vec![(0.0, 3.0, 60.0, 0.8)]),
        (4.0, vec![(1.0, 1.0, 64.0, 0.8)]),
    ]));
    e.set_tap(1, 1);
    e.note_on(67, 0.8);
    let o = render(&mut e, 20000);
    assert_eq!(o[19999], 2.0, "key + loop 1");
    e.set_param(1, 4, 2.0);
    let o = render(&mut e, 30000);
    assert!(o[..24000].iter().all(|&g| g == 1.0), "loop 1 released at once, the key stays");
    assert_eq!(edges(&o.iter().map(|g| g - 1.0).collect::<Vec<_>>()), vec![(24000, true)], "loop 2 restarts at beat 0");
    // Off releases the loop's notes too
    e.set_param(1, 4, 0.0);
    let o = render(&mut e, 128);
    assert!(o.iter().all(|&g| g == 1.0), "only the key");
    // the same value again (every graph change resends params) is not a change: the
    // loop-1 note (beats 0..3) still ends 72000 samples after its start
    e.set_param(1, 4, 1.0);
    render(&mut e, 10000);
    e.set_param(1, 4, 1.0);
    let o = render(&mut e, 70000);
    assert_eq!(edges(&o.iter().map(|g| g - 1.0).collect::<Vec<_>>()), vec![(0, true), (62000, false)], "no restart");
}

#[test]
fn tempo_change_keeps_position() {
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[(4.0, vec![(2.0, 0.5, 60.0, 0.8)])]));
    e.set_tap(1, 1);
    let o = render(&mut e, 24000); // beat 1
    assert!(o.iter().all(|&g| g == 0.0));
    e.set_param(1, 5, 60.0);
    let o = render(&mut e, 80000);
    // one beat left at 60 BPM, then half a beat
    assert_eq!(edges(&o), vec![(48000, true), (72000, false)]);
}

#[test]
fn loop_without_table_silent() {
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    e.set_tap(1, 1);
    assert!(render(&mut e, 96000).iter().all(|&g| g == 0.0), "no table");
    // the position did not advance: the table starts the loop at beat 0
    e.set_loops(&loops_buf(&[(4.0, vec![(0.5, 0.5, 60.0, 0.8)])]));
    let o = render(&mut e, 30000);
    assert_eq!(edges(&o), vec![(12000, true), (24000, false)]);
    // a loop index past the table is silent
    e.set_param(1, 4, 3.0);
    assert!(render(&mut e, 96000).iter().all(|&g| g == 0.0), "loop 3 of 1");
}

#[test]
fn voices_shrink_drops_notes() {
    for small in [2, 1] {
        let mut e = poly_engine(48000.0, 8, 0.0, 0.0, 120.0);
        for n in 60..66 {
            e.note_on(n, 0.8);
        }
        e.set_tap(1, 1);
        assert_eq!(render(&mut e, 128)[127], 6.0);
        e.set_graph(&graph_v(&[pkbd(1.0, small, 0.0, 0.0, 120.0)]));
        let o = render(&mut e, 128);
        assert_eq!(o[127], small as f32, "voices {small}: the kept voices keep sounding");
        for n in 60..66 {
            e.note_off(n);
        }
        assert!(render(&mut e, 128).iter().all(|&g| g == 0.0), "voices {small}: no stuck gate");
        e.set_graph(&graph_v(&[pkbd(1.0, 8, 0.0, 0.0, 120.0)]));
        assert!(render(&mut e, 128).iter().all(|&g| g == 0.0), "voices {small}: regrown voices silent");
    }
}

#[test]
fn mono_loop_chord_last_note() {
    let mut e = poly_engine(48000.0, 1, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[(4.0, vec![(0.0, 2.0, 60.0, 0.5), (0.0, 1.0, 64.0, 0.6), (0.0, 1.0, 67.0, 0.7)])]));
    let mut gate = Vec::new();
    let mut hz = Vec::new();
    let mut vel = Vec::new();
    for _ in 0..(50000 / 125) {
        e.process(125);
        gate.extend(kv(&e, 1, 0));
        hz.extend(kv(&e, 0, 0));
        vel.extend(kv(&e, 2, 0));
    }
    assert!((hz[1000] - midi_hz(67.0)).abs() < 0.02, "last note of the chord: {}", hz[1000]);
    assert!((vel[1000] - 0.7).abs() < 1e-6);
    assert!((hz[30000] - midi_hz(60.0)).abs() < 0.02, "back to the held 60: {}", hz[30000]);
    assert!((vel[30000] - 0.5).abs() < 1e-6);
    assert_eq!(edges(&gate), vec![(0, true), (48000, false)], "no retrigger on return");
}

#[test]
fn set_loops_malformed_returns_0() {
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    let good = loops_buf(&[(4.0, vec![(0.0, 1.0, 60.0, 0.8)]), (2.0, vec![])]);
    assert_eq!(e.set_loops(&good), 2);
    let bad: Vec<Vec<f32>> = vec![
        vec![],
        vec![1.0],
        vec![2.0, 1.0, 4.0, 0.0],                              // version
        vec![1.0, 2.0, 4.0, 0.0],                              // count past the end
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 1.0, 60.0],              // truncated note
        vec![1.0, 1.0, 4.0, 0.0, 9.0],                         // trailing data
        vec![1.0, 1.0, 0.0, 0.0],                              // beats 0
        vec![1.0, 1.0, f32::NAN, 0.0],                         // beats NaN
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 1.0, 128.0, 0.8],        // note out of range
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 1.0, 60.5, 0.8],         // fractional note
        vec![1.0, 1.0, 4.0, 1.0, 4.0, 1.0, 60.0, 0.8],         // start at the end
        vec![1.0, 1.0, 4.0, 1.0, -0.5, 1.0, 60.0, 0.8],        // negative start
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 0.0, 60.0, 0.8],         // zero length
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 5.0, 60.0, 0.8],         // longer than the loop
        vec![1.0, 1.0, 4.0, 1.0, 0.0, 1.0, 60.0, f32::NAN],    // velocity NaN
        vec![1.0, 1.0, 4.0, -1.0],                             // negative note count
    ];
    for b in &bad {
        assert_eq!(e.set_loops(b), 0, "{b:?}");
    }
    // the old table is kept
    e.set_tap(1, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 1.0), "loop 1 still plays");
}

#[test]
fn poly_glide_per_voice() {
    let sr = 48000.0;
    let mut e = poly_engine(sr, 2, 100.0, 0.0, 120.0);
    e.note_on(60, 0.8);
    e.note_on(64, 0.8);
    for _ in 0..(2 * 48000 / 128) {
        e.process(128);
    }
    assert!((kv(&e, 0, 0)[127] - midi_hz(60.0)).abs() < 0.01, "first notes snap");
    e.note_off(60);
    e.note_on(67, 0.8);
    let mut v0 = Vec::new();
    let mut v1 = Vec::new();
    for _ in 0..(48000 / 128) {
        e.process(128);
        v0.extend(kv(&e, 0, 0));
        v1.extend(kv(&e, 0, 1));
    }
    let at = v0[4799];
    let want = midi_hz(60.0) * 2f32.powf(7.0 / 12.0 * 0.632_120_6);
    assert!((at / want - 1.0).abs() < 0.01, "voice 0 at 100 ms {at} want {want}");
    assert!(v0.windows(2).all(|w| w[1] >= w[0] - 1e-3), "monotonic");
    assert!((v0[v0.len() - 1] - midi_hz(67.0)).abs() < 0.1);
    assert!(v1.iter().all(|&h| (h - midi_hz(64.0)).abs() < 1e-3), "voice 1 unaffected");
}

#[test]
fn new_keyboard_ignores_held_keys() {
    let mut e = Engine::new(48000.0);
    e.set_graph(&graph_v(&[pkbd(1.0, 8, 0.0, 0.0, 120.0)]));
    e.note_on(60, 0.8);
    e.process(128);
    e.set_graph(&graph_v(&[pkbd(1.0, 8, 0.0, 0.0, 120.0), pkbd(2.0, 8, 0.0, 0.0, 120.0)]));
    e.set_tap(2, 1);
    assert!(render(&mut e, 1024).iter().all(|&g| g == 0.0), "the new Keyboard is silent");
    e.set_tap(1, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 1.0), "the old one keeps its note");
    e.note_on(64, 0.8);
    e.set_tap(2, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 1.0), "the next on reaches the new one");
    e.set_tap(1, 1);
    assert!(render(&mut e, 128).iter().all(|&g| g == 2.0), "and the old one");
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
        e.note_on(69, 0.8);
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
        e.note_on(60, 0.8);
        let o = render(&mut e, secs(sr, 0.01) + 1);
        assert!(o[secs(sr, 0.01)] >= 0.99, "sr {sr} attack end {}", o[secs(sr, 0.01)]);
        assert!(o[secs(sr, 0.005)] > 0.4 && o[secs(sr, 0.005)] < 0.6, "linear ramp");
        let o2 = render(&mut e, secs(sr, 0.2));
        let at = o2[o2.len() - 1];
        assert!((at / 0.6 - 1.0).abs() < 0.02, "sr {sr} sustain {at}");
        render(&mut e, secs(sr, 0.5));
        let o3 = render(&mut e, 1);
        assert!((o3[0] - 0.6).abs() < 0.005, "holds sustain");
        e.note_off(60);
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
    e.note_on(60, 0.8);
    render(&mut e, secs(sr, 0.03));
    e.note_off(60);
    render(&mut e, secs(sr, 0.1));
    let before = render(&mut e, 1)[0];
    assert!(before > 0.1 && before < 0.5, "{before}");
    e.note_on(60, 0.8);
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
        e.note_on(60, 0.8);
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
    e.note_on(60, 0.8);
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

#[test]
fn poly_same_note_reuses_its_voice() {
    let mut e = poly_engine(48000.0, 8, 0.0, 0.0, 120.0);
    e.set_tap(1, 1);
    e.note_on(60, 0.8);
    render(&mut e, 128);
    e.note_on(60, 0.8);
    let o = render(&mut e, 128);
    assert_eq!(o[0], 0.0, "retriggered");
    assert!(o[1..].iter().all(|&g| g == 1.0), "one voice, not two");
    e.note_off(60);
    assert!(render(&mut e, 128).iter().all(|&g| g == 0.0), "one off releases it");
}

#[test]
fn loop_touching_notes_retrigger() {
    // same pitch end-to-start (R4): the note-off goes first, so the second note retriggers
    let table = loops_buf(&[(4.0, vec![(0.0, 1.0, 60.0, 0.8), (1.0, 1.0, 60.0, 0.8)])]);
    let mut e = poly_engine(48000.0, 1, 0.0, 1.0, 120.0);
    e.set_loops(&table);
    e.set_tap(1, 1);
    let o = render(&mut e, 60000);
    assert_eq!(edges(&o), vec![(0, true), (24000, false), (24001, true), (48000, false)], "mono dips one sample");
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    e.set_loops(&table);
    let (mut v0, mut v1) = (Vec::new(), Vec::new());
    for _ in 0..(60000 / 120) {
        e.process(120);
        v0.extend(kv(&e, 1, 0));
        v1.extend(kv(&e, 1, 1));
    }
    assert_eq!(edges(&v0), vec![(0, true), (24000, false)], "first note released");
    assert_eq!(edges(&v1), vec![(24000, true), (48000, false)], "second note on a fresh voice");
}

#[test]
fn set_loops_sorts_notes() {
    let mut e = poly_engine(48000.0, 8, 0.0, 1.0, 120.0);
    e.set_loops(&loops_buf(&[(4.0, vec![(2.0, 0.5, 64.0, 0.8), (1.0, 0.5, 60.0, 0.8)])]));
    e.set_tap(1, 1);
    let o = render(&mut e, 96000);
    assert_eq!(edges(&o), vec![(24000, true), (36000, false), (48000, true), (60000, false)]);
}

#[test]
fn loop_no_drift() {
    // 40 passes: every note-on stays on round(beat · 60 / tempo · sr) from the loop start
    let (sr, bpm, beat) = (44100.0f32, 77.0f32, 0.123f32);
    let mut e = poly_engine(sr, 8, 0.0, 1.0, bpm);
    e.set_loops(&loops_buf(&[(4.0, vec![(beat, 0.5, 60.0, 0.9)])]));
    e.set_tap(1, 1);
    let spb = 60.0 / bpm as f64 * sr as f64;
    let o = render(&mut e, (160.0 * spb) as usize);
    let ons: Vec<usize> = edges(&o).into_iter().filter(|e| e.1).map(|e| e.0).collect();
    let want: Vec<usize> = (0..40).map(|p| ((p as f64 * 4.0 + beat as f64) * spb).round() as usize).collect();
    assert_eq!(ons, want);
}

#[test]
fn math_in_engine() {
    use crate::nodes::TYPE_MATH;
    for &sr in &RATES {
        let mut e = Engine::new(sr);
        e.set_graph(&graph(&[konst(1.0, 6.0), konst(2.0, 3.0), (3.0, TYPE_MATH, vec![3.0, 4.0], vec![(1.0, 0.0), (2.0, 0.0)])]));
        e.set_tap(3, 0);
        let y = render(&mut e, secs(sr, 0.1));
        assert!((y[y.len() - 1] - 2.0).abs() < 1e-6, "{sr}: 6 ÷ 3, got {}", y[y.len() - 1]);
        e.set_graph(&graph(&[konst(1.0, 6.0), konst(2.0, 3.0), (3.0, TYPE_MATH, vec![3.0, 4.0], vec![(1.0, 0.0), NONE])]));
        let y = render(&mut e, secs(sr, 0.2));
        assert!((y[y.len() - 1] - 1.5).abs() < 1e-4, "{sr}: 6 ÷ knob 4, got {}", y[y.len() - 1]);
    }
}

/// Plugging B mid-play: the Math node's own glide from the knob is the only fade (the engine must not
/// also fade the new input in from 0, which dipped Multiply by −6 dB and bumped Divide to ×2).
#[test]
fn math_plug_b_in_engine() {
    use crate::nodes::TYPE_MATH;
    for &sr in &RATES {
        // (op, knob, source) and the check on the output while B is plugged in
        for &(op, knob, src) in &[(2.0f32, 1.0f32, 1.0f32), (3.0, 1.0, 1.0), (0.0, 2.0, 5.0)] {
            let mut e = Engine::new(sr);
            let empty = graph(&[konst(1.0, 1.0), konst(2.0, src), (3.0, TYPE_MATH, vec![op, knob], vec![(1.0, 0.0), NONE])]);
            let plugged = graph(&[konst(1.0, 1.0), konst(2.0, src), (3.0, TYPE_MATH, vec![op, knob], vec![(1.0, 0.0), (2.0, 0.0)])]);
            e.set_graph(&empty);
            e.set_tap(3, 0);
            let before = render(&mut e, secs(sr, 0.05));
            let start = before[before.len() - 1];
            e.set_graph(&plugged);
            let y = render(&mut e, secs(sr, 0.06));
            let end = y[y.len() - 1];
            let lo = start.min(end) - 0.01 * start.abs().max(end.abs());
            let hi = start.max(end) + 0.01 * start.abs().max(end.abs());
            let worst = y.iter().fold((f32::MAX, f32::MIN), |(a, b), &v| (a.min(v), b.max(v)));
            assert!(worst.0 >= lo && worst.1 <= hi, "{sr} op {op}: {start} -> {end} went through {worst:?}");
            assert!(y.windows(2).all(|w| (w[1] - w[0]) * (end - start) >= -1e-6), "{sr} op {op}: not monotone");
        }
    }
}
