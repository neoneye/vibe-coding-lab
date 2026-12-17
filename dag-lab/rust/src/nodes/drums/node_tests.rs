//! Drum Machine node: sequencer timing, accent, shuffle, flam, choke, Run, edits mid-pass, outputs.
use super::voices::{Voice, VoiceKind};
use super::{DrumMachine, PARAMS, WORD_BASE};
use crate::engine::Engine;
use crate::node::{Ctx, Dsp};
use crate::nodes::{TYPE_AMP, TYPE_DRUMS, TYPE_KEYBOARD, TYPE_MIX, TYPE_OUTPUT, TYPE_TEST};

const KICK: usize = 0;
const SNARE: usize = 1;
const CHH: usize = 7;
const OHH: usize = 8;
const CYM: usize = 9;

/// The 97 params at their defaults (as the page sends them for a new Drum Machine).
fn defaults() -> Vec<f32> {
    let mut p = vec![1.0, 0.0, 120.0, 0.0, 0.0, 0.5, 16.0, 0.8, 0.0];
    for _ in 0..11 {
        p.extend_from_slice(&[0.0, 0.5, 0.5, 0.8]);
    }
    p.resize(PARAMS, 0.0);
    p
}

struct Rig {
    d: DrumMachine,
    ctx: Ctx,
    outs: Vec<Vec<f32>>,
    words: [[u32; 4]; 11],
}

impl Rig {
    fn new(sr: f32, tempo: f32) -> Rig {
        Rig::with(sr, &[(2, tempo)])
    }

    /// A new node given the defaults with `over` replaced, each param sent once (as the
    /// engine does on creation: the first value of a smoothed param snaps).
    fn with(sr: f32, over: &[(usize, f32)]) -> Rig {
        let mut p = defaults();
        for &(i, v) in over {
            p[i] = v;
        }
        let mut d = DrumMachine::new(sr);
        for (i, v) in p.iter().enumerate() {
            d.set_param(i, *v);
        }
        Rig {
            d,
            ctx: Ctx {
                sr,
                events: Vec::new(),
                loops: Vec::new(),
                loops_gen: 0,
                mic: Vec::new(),
                songs: Vec::new(),
                banks: Vec::new(),
                clock: Default::default(),
            },
            outs: (0..12).map(|_| vec![0.0; 128]).collect(),
            words: [[0; 4]; 11],
        }
    }

    fn set(&mut self, index: usize, value: f32) {
        self.d.set_param(index, value);
    }

    /// Sets step `s` of voice `k` to `state` (0 off, 1 on, 2 accent) via its pattern word.
    fn step(&mut self, k: usize, s: usize, state: u32) {
        let h = s >> 3;
        let sh = 2 * (s & 7);
        self.words[k][h] = (self.words[k][h] & !(3 << sh)) | (state << sh);
        let w = self.words[k][h];
        self.set(WORD_BASE + 4 * k + h, w as f32);
    }

    /// Renders `n` samples in blocks of 128 (the last one partial); returns the 12 outputs.
    fn run(&mut self, n: usize) -> Vec<Vec<f32>> {
        let mut r: Vec<Vec<f32>> = (0..12).map(|_| Vec::with_capacity(n)).collect();
        let mut left = n;
        while left > 0 {
            let f = left.min(128);
            self.d.process(&self.ctx, &[], &[], &mut self.outs, f);
            for (o, b) in r.iter_mut().zip(self.outs.iter()) {
                o.extend_from_slice(&b[..f]);
            }
            left -= f;
        }
        r
    }

    /// Renders `n` samples without keeping them.
    fn skip(&mut self, n: usize) {
        let mut left = n;
        while left > 0 {
            let f = left.min(128);
            self.d.process(&self.ctx, &[], &[], &mut self.outs, f);
            left -= f;
        }
    }

    /// Hits of voice `k` so far: (sample, step, velocity, grace).
    fn hits(&self, k: usize) -> Vec<(u64, usize, f32, bool)> {
        self.d
            .hits
            .iter()
            .filter(|h| h.k == k)
            .map(|h| (h.at, h.step, h.vel, h.grace))
            .collect()
    }
}

fn peak(x: &[f32]) -> f32 {
    x.iter().fold(0.0f32, |m, v| m.max(v.abs()))
}

fn max_step(x: &[f32]) -> f32 {
    x.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()))
}

/// Samples per 16th note.
fn spb16(sr: f32, tempo: f32) -> f64 {
    15.0 * sr as f64 / tempo as f64
}

/// A free voice at default knobs (Level 0.8), clocked `pre` silent samples, then hit at
/// `vel` and rendered for `n` samples: what the node's voice output is before Volume.
fn reference(kind: VoiceKind, model: u8, sr: f32, knobs: [f32; 4], pre: usize, vel: f32, n: usize) -> Vec<f32> {
    let mut v = Voice::new(kind, sr);
    v.set_model(model);
    v.set_knobs(knobs[0], knobs[1], knobs[2], knobs[3]);
    for _ in 0..pre {
        assert_eq!(v.next(), 0.0);
    }
    v.trigger(vel);
    (0..n).map(|_| v.next()).collect()
}

#[test]
fn step_timing() {
    // the absolute onset of step G (counted from Run) is round(G * samples per 16th): no drift
    for &(sr, tempo) in &[
        (48000.0f32, 120.0f32),
        (44100.0, 77.0),
        (96000.0, 300.0),
        (44100.0, 300.0),
        (96000.0, 77.0),
        (44100.0, 120.0),
    ] {
        let mut r = Rig::new(sr, tempo);
        for s in 0..16 {
            r.step(KICK, s, 1);
        }
        let spb = spb16(sr, tempo);
        let steps = 64 * 16;
        r.skip((steps as f64 * spb).round() as usize);
        let h = r.hits(KICK);
        assert_eq!(h.len(), steps, "{sr} {tempo}: one onset per step over 64 passes");
        for (g, &(at, step, vel, grace)) in h.iter().enumerate() {
            let x = g as f64 * spb;
            let want = x.round() as u64;
            // an exact half-sample tie may round either way
            let tie = (x - x.floor() - 0.5).abs() < 1e-6;
            assert!(
                at == want || (tie && at == want - 1),
                "{sr} {tempo}: step {g} at {at}, want {want}"
            );
            assert_eq!(step, g % 16);
            assert_eq!(vel, 0.75);
            assert!(!grace);
        }
    }
}

#[test]
fn onset_audio_matches_reference() {
    // the kick output is the free voice hit at the step's sample, times Volume (0.8)
    let sr = 48000.0;
    let mut r = Rig::new(sr, 120.0);
    r.step(KICK, 3, 1);
    let o = r.run(30000);
    let want = reference(VoiceKind::Kick, 0, sr, [0.0, 0.5, 0.5, 0.8], 18000, 0.75, 12000);
    assert!(o[1][..18000].iter().all(|&x| x == 0.0), "silent before the step");
    for (i, (a, b)) in o[1][18000..].iter().zip(&want).enumerate() {
        assert_eq!(*a, b * 0.8, "sample {}", 18000 + i);
    }
    assert!(peak(&o[1]) > 0.1);
    // every other voice output is silent
    for k in 1..11 {
        assert!(o[1 + k].iter().all(|&x| x == 0.0), "voice {k}");
    }
}

#[test]
fn params_reach_voices() {
    // model 1 (909), kick Tune 3, Decay 0.9, Tone 0.2, Level 0.6, Volume 0.5
    let sr = 44100.0;
    let mut r = Rig::with(sr, &[(1, 1.0), (9, 3.0), (10, 0.9), (11, 0.2), (12, 0.6), (7, 0.5)]);
    r.step(KICK, 1, 2);
    let o = r.run(5513 + 20000);
    // 5512.5 samples per 16th at 44.1 kHz: a half-sample tie, either neighbour is right
    let at = r.hits(KICK)[0].0 as usize;
    assert!(at == 5512 || at == 5513, "{at}");
    let o: Vec<f32> = o[1][..at + 20000].to_vec();
    let want = reference(VoiceKind::Kick, 1, sr, [3.0, 0.9, 0.2, 0.6], at, 1.0, 20000);
    for (i, (a, b)) in o[at..].iter().zip(&want).enumerate() {
        assert_eq!(*a, b * 0.5, "sample {}", at + i);
    }
}

#[test]
fn shuffle_offset() {
    for &(shuffle, late) in &[(1.0f32, 2000u64), (0.5, 1000)] {
        let mut r = Rig::new(48000.0, 120.0);
        r.set(3, shuffle);
        for s in 0..16 {
            r.step(KICK, s, 1);
        }
        r.skip(2 * 96000);
        let h = r.hits(KICK);
        assert_eq!(h.len(), 32);
        for (g, &(at, ..)) in h.iter().enumerate() {
            let want = 6000 * g as u64 + if g % 2 == 1 { late } else { 0 };
            assert_eq!(at, want, "shuffle {shuffle}: step {g}");
        }
    }
}

#[test]
fn flam_echo() {
    for &(sr, apart) in &[(48000.0f32, 960u64), (96000.0, 1920)] {
        let mut r = Rig::new(sr, 120.0);
        r.set(4, 20.0);
        r.step(SNARE, 4, 2);
        r.step(SNARE, 8, 1);
        let at4 = (4.0 * spb16(sr, 120.0)) as u64;
        let at8 = 2 * at4;
        let o = r.run(at8 as usize + 1000);
        let h = r.hits(SNARE);
        assert_eq!(
            h,
            vec![(at4 - apart, 4, 0.5, true), (at4, 4, 1.0, false), (at8, 8, 0.75, false)],
            "{sr}"
        );
        // the grace note is heard before the main hit
        assert!(o[2][..(at4 - apart) as usize].iter().all(|&x| x == 0.0));
        assert!(peak(&o[2][(at4 - apart) as usize..at4 as usize]) > 0.05);
    }
}

#[test]
fn flam_step0_wraps() {
    // an accented step 0: its grace lands at the end of the previous pass; on the very first
    // pass there is no room before the step, so no grace (never one on the main hit's sample)
    let mut r = Rig::new(48000.0, 120.0);
    r.set(4, 20.0);
    r.step(KICK, 0, 2);
    r.skip(2 * 96000 + 10);
    let h = r.hits(KICK);
    assert_eq!(
        h,
        vec![
            (0, 0, 1.0, false),
            (96000 - 960, 0, 0.5, true),
            (96000, 0, 1.0, false),
            (192000 - 960, 0, 0.5, true),
            (192000, 0, 1.0, false),
        ]
    );
    // the same after a restart and after a length change
    r.d.restart();
    let t0 = r.d.clock;
    r.skip(128);
    r.set(6, 8.0);
    r.skip(48000 + 10);
    let h: Vec<_> = r.hits(KICK)[5..].iter().map(|h| (h.0 - t0, h.1, h.3)).collect();
    // length 8 at position 128 samples: the next pass starts 2 beats (48000 samples) after t0
    assert_eq!(h, vec![(0, 0, false), (48000 - 960, 0, true), (48000, 0, false)]);
}

#[test]
fn flam_grace_same_sample_skipped() {
    // a flam shorter than half a sample would put the grace on its main hit's sample: no grace
    for &flam in &[0.001f32, 0.01] {
        let mut r = Rig::new(48000.0, 120.0);
        r.set(4, flam);
        r.step(SNARE, 4, 2);
        r.step(SNARE, 0, 2);
        r.skip(2 * 96000);
        let h: Vec<_> = r.hits(SNARE).iter().map(|h| (h.0, h.3)).collect();
        assert_eq!(
            h,
            vec![(0, false), (24000, false), (96000, false), (120000, false)],
            "flam {flam} ms"
        );
    }
    // one sample of flam (1/48 ms) is room enough
    let mut r = Rig::new(48000.0, 120.0);
    r.set(4, 1000.0 / 48000.0);
    r.step(SNARE, 4, 2);
    r.skip(30000);
    let h: Vec<_> = r.hits(SNARE).iter().map(|h| (h.0, h.3)).collect();
    assert_eq!(h, vec![(23999, true), (24000, false)]);
}

#[test]
fn restart_rewinds() {
    // Dsp::restart: step 0 on the first sample of the next block, like Run 0 -> 1
    let mut r = Rig::new(48000.0, 120.0);
    for s in 0..16 {
        r.step(KICK, s, 1);
    }
    r.skip(30000 + 77);
    assert_eq!(r.d.readout(), 5.0);
    r.d.restart();
    assert_eq!(r.d.readout(), -1.0, "nothing fired since the restart");
    let t0 = r.d.clock;
    r.skip(6000 * 2 + 1);
    let h: Vec<(u64, usize)> = r.hits(KICK)[6..].iter().map(|h| (h.0 - t0, h.1)).collect();
    assert_eq!(h, vec![(0, 0), (6000, 1), (12000, 2)]);
    // with Run off it only rewinds: nothing fires, and Run on starts at step 0
    r.set(0, 0.0);
    r.skip(1000);
    r.d.restart();
    let n = r.d.hits.len();
    r.skip(20000);
    assert_eq!(r.d.hits.len(), n);
    assert_eq!(r.d.readout(), -1.0);
    r.set(0, 1.0);
    let t1 = r.d.clock;
    r.skip(128);
    assert_eq!(r.d.hits[n].at, t1);
    assert_eq!(r.d.hits[n].step, 0);
}

#[test]
fn accent_louder() {
    for &(accent, normal) in &[(0.5f32, 0.75f32), (1.0, 0.5), (0.0, 1.0)] {
        let mut r = Rig::new(48000.0, 120.0);
        r.set(5, accent);
        r.step(SNARE, 0, 2);
        r.step(SNARE, 8, 1);
        r.step(SNARE, 12, 3); // state 3 is treated as an accent
        let o = r.run(96000);
        let v: Vec<f32> = r.hits(SNARE).iter().map(|h| h.2).collect();
        assert_eq!(v, vec![1.0, normal, 1.0], "accent {accent}");
        let pa = peak(&o[2][..24000]);
        let pn = peak(&o[2][48000..72000]);
        if accent > 0.0 {
            assert!(pa > pn * 1.2, "accent {accent}: accented {pa} vs normal {pn}");
        } else {
            assert!((pa / pn - 1.0).abs() < 0.2, "accent 0: {pa} vs {pn}");
        }
    }
}

#[test]
fn choke_on_closed_hat() {
    let sr = 48000.0;
    let mut a = Rig::new(sr, 120.0);
    let mut b = Rig::new(sr, 120.0);
    for r in [&mut a, &mut b] {
        r.step(OHH, 0, 1);
    }
    a.step(CHH, 2, 1);
    let oa = a.run(30000);
    let ob = b.run(30000);
    // identical up to the closed hat, gone 5 ms (+1 sample) after it, ringing without it
    assert_eq!(oa[9][..12000], ob[9][..12000]);
    assert!(peak(&oa[9][12000 + 241..12000 + 4800]) < 1e-6, "open hat choked");
    assert!(
        peak(&ob[9][12000 + 241..12000 + 4800]) > 0.01,
        "open hat rings unchoked"
    );
    // the choke is a fade: no step beyond the ringing hat's own
    let sa = max_step(&oa[9][11900..12500]);
    let sb = max_step(&ob[9][11900..12500]);
    assert!(sa <= sb * 1.1 + 1e-4, "choke step {sa} vs ringing {sb}");
    // a closed and an open hat on the same step: the open hat still plays
    let mut c = Rig::new(sr, 120.0);
    c.step(CHH, 4, 1);
    c.step(OHH, 4, 1);
    let oc = c.run(30000);
    assert!(
        peak(&oc[9][24000 + 480..24000 + 4800]) > 0.01,
        "simultaneous open hat plays"
    );
}

#[test]
fn run_off_rings_out() {
    let sr = 48000.0;
    let mut a = Rig::new(sr, 120.0);
    let mut b = Rig::new(sr, 120.0);
    for r in [&mut a, &mut b] {
        r.step(CYM, 0, 1);
        for s in 0..16 {
            r.step(KICK, s, 1);
        }
    }
    let oa0 = a.run(4800);
    b.run(4800);
    assert!(peak(&oa0[10]) > 0.01, "cymbal sounding");
    a.set(0, 0.0);
    assert_eq!(a.d.readout(), -1.0, "Run off reads -1");
    let n_before = a.d.hits.len();
    let oa = a.run(6 * 48000);
    let ob = b.run(96000 - 4800);
    assert_eq!(a.d.hits.len(), n_before, "no new onsets while Run is off");
    // the cymbal decays exactly as it would have (no fade, no cut), then silence
    assert_eq!(oa[10][..96000 - 4800], ob[10][..]);
    let tail = 6 * 48000 - 4800;
    for o in oa.iter() {
        assert!(o[tail..].iter().all(|&x| x == 0.0), "silent within 6 s");
    }
    assert_eq!(a.d.readout(), -1.0);
    // Run on: step 0 fires at the start of the next block
    let t0 = a.d.clock;
    a.set(0, 1.0);
    a.run(128);
    let h: Vec<_> = a.d.hits[n_before..].iter().map(|h| (h.at, h.k, h.step)).collect();
    assert_eq!(h, vec![(t0, KICK, 0), (t0, CYM, 0)]);
    assert_eq!(a.d.readout(), 0.0);
}

#[test]
fn tempo_change_keeps_position() {
    // 120 -> 90 BPM halfway through step 5: 0.125 beats remain = 4000 samples at 90 BPM
    let mut r = Rig::new(48000.0, 120.0);
    for s in 0..16 {
        r.step(KICK, s, 1);
    }
    r.skip(33000);
    assert_eq!(r.hits(KICK).len(), 6);
    r.set(2, 90.0);
    r.skip(20000);
    let h: Vec<(u64, usize)> = r.hits(KICK)[6..].iter().map(|h| (h.0, h.1)).collect();
    assert_eq!(h, vec![(37000, 6), (45000, 7)]);
    // an arbitrary point: the remaining beats at the new tempo, rounded to a sample
    let mut r = Rig::new(48000.0, 120.0);
    for s in 0..16 {
        r.step(KICK, s, 1);
    }
    r.skip(31234);
    r.set(2, 90.0);
    r.skip(20000);
    let h: Vec<(u64, usize)> = r.hits(KICK)[6..].iter().map(|h| (h.0, h.1)).collect();
    let next = 31234 + ((36000.0 - 31234.0) * 32000.0 / 24000.0f64).round() as u64;
    assert_eq!(h, vec![(next, 6), (next + 8000, 7)]);
}

#[test]
fn length_shrink_wraps() {
    for &cut in &[123000usize, 120001] {
        // length 32, every step; at step 20 (5.0..5.25 beats) the length drops to 8 (2 beats):
        // the position wraps to step 4 and plays on at 5, 6, 7, 0, 1 with no extra onset
        let mut r = Rig::new(48000.0, 120.0);
        r.set(6, 32.0);
        for s in 0..32 {
            r.step(KICK, s, 1);
        }
        r.skip(cut);
        assert_eq!(r.hits(KICK).len(), 21);
        assert_eq!(r.d.readout(), 20.0);
        r.set(6, 8.0);
        assert_eq!(r.d.readout(), 4.0);
        r.skip(150000 + 10 - cut);
        let h: Vec<(u64, usize)> = r.hits(KICK)[21..].iter().map(|h| (h.0, h.1)).collect();
        assert_eq!(
            h,
            vec![(126000, 5), (132000, 6), (138000, 7), (144000, 0), (150000, 1)],
            "cut at {cut}"
        );
    }
    // a longer length mid-pass plays on past the old end
    let mut r = Rig::new(48000.0, 120.0);
    for s in 0..32 {
        r.step(KICK, s, 1);
    }
    r.skip(63000);
    r.set(6, 32.0);
    r.skip(192000 - 63000 + 10);
    let st: Vec<usize> = r.hits(KICK).iter().map(|h| h.1).collect();
    let want: Vec<usize> = (0..32).chain(0..1).collect();
    assert_eq!(st, want);
}

#[test]
fn pattern_edit_no_restart() {
    let mut r = Rig::new(48000.0, 120.0);
    r.step(KICK, 0, 1);
    r.skip(30000);
    assert_eq!(r.d.readout(), 4.0);
    r.step(KICK, 10, 1); // ahead: plays in this pass
    r.step(KICK, 2, 1); // behind: plays from the next pass
    assert_eq!(r.d.readout(), 4.0, "position unchanged");
    r.run(128);
    assert_eq!(r.d.readout(), 5.0);
    r.skip(96000 + 12000 + 10 - 30128);
    let h: Vec<(u64, usize)> = r.hits(KICK).iter().map(|h| (h.0, h.1)).collect();
    assert_eq!(h, vec![(0, 0), (60000, 10), (96000, 0), (108000, 2)]);
}

#[test]
fn outputs_sum_to_mix() {
    let mut r = Rig::new(48000.0, 133.0);
    r.set(3, 0.3);
    r.set(4, 12.0);
    let mut seed: u32 = 0x1234_5678;
    for k in 0..11 {
        for s in 0..16 {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            r.step(k, s, seed % 3);
        }
    }
    let o = r.run(2 * 48000);
    let mut loud = 0.0f32;
    for i in 0..o[0].len() {
        let sum: f32 = (1..12).map(|j| o[j][i]).sum();
        let mag: f32 = (1..12).map(|j| o[j][i].abs()).sum();
        assert!(
            (o[0][i] - sum).abs() <= 1e-6 * (1.0 + mag),
            "sample {i}: mix {} vs sum {sum}",
            o[0][i]
        );
        loud = loud.max(o[0][i].abs());
    }
    assert!(loud > 0.1);
    for k in 0..11 {
        assert!(peak(&o[1 + k]) > 0.0, "voice {k} sounded");
    }
}

#[test]
fn empty_pattern_silent() {
    let mut r = Rig::new(48000.0, 120.0);
    let o = r.run(2 * 48000 + 1);
    for x in o.iter() {
        assert!(x.iter().all(|&v| v == 0.0));
    }
    assert!(r.d.hits.is_empty());
    // the sequencer still runs: 2 s = one pass of 16, so step 0 again
    assert_eq!(r.d.readout(), 0.0);
}

#[test]
fn volume_change_smoothed() {
    // Volume 0.8 -> 0 under a ringing cymbal: the gain glides (10 ms), no step
    let sr = 48000.0;
    let mut a = Rig::new(sr, 120.0);
    let mut b = Rig::new(sr, 120.0);
    for r in [&mut a, &mut b] {
        r.step(CYM, 0, 1);
    }
    a.run(2400);
    b.run(2400);
    a.set(7, 0.0);
    let oa = a.run(4800);
    let ob = b.run(4800);
    let mut prev = 0.8f32;
    let mut worst = 0.0f32;
    for (x, y) in oa[10].iter().zip(&ob[10]) {
        if y.abs() > 1e-3 {
            let g = x / y * 0.8;
            worst = worst.max((g - prev).abs());
            prev = g;
        }
    }
    assert!(worst < 0.01, "gain moves {worst}/sample");
    assert!(
        peak(&oa[10][4000..]) < 1e-3 * peak(&ob[10][4000..]).max(1e-3),
        "faded out"
    );
}

#[test]
fn model_switch_next_hit() {
    // model 0 -> 1 while a kick rings: the ringing kick finishes as an 808, the next is a 909
    let sr = 48000.0;
    let mut r = Rig::new(sr, 120.0);
    r.step(KICK, 0, 1);
    r.step(KICK, 4, 1);
    let o1 = r.run(12000);
    r.set(1, 1.0);
    let o2 = r.run(24000);
    let mut o = o1[1].clone();
    o.extend_from_slice(&o2[1]);
    // the same calls on a free voice, with and without the switch
    let voice = |switch: bool| {
        let mut v = Voice::new(VoiceKind::Kick, sr);
        v.set_model(0);
        v.set_knobs(0.0, 0.5, 0.5, 0.8);
        v.trigger(0.75);
        let mut y: Vec<f32> = (0..12000).map(|_| v.next()).collect();
        if switch {
            v.set_model(1);
        }
        y.extend((0..12000).map(|_| v.next()));
        v.trigger(0.75);
        y.extend((0..12000).map(|_| v.next()));
        y
    };
    let (sw, keep) = (voice(true), voice(false));
    for i in 0..36000 {
        assert_eq!(o[i], sw[i] * 0.8, "sample {i}");
    }
    assert_eq!(sw[..24000], keep[..24000], "the ringing hit is unchanged by the switch");
    assert!(
        sw[24000..].iter().zip(&keep[24000..]).any(|(a, b)| a != b),
        "the next hit is a 909"
    );
}

#[test]
fn readout_step() {
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    assert_eq!(e.stats().len(), 11);
    assert_eq!(e.stats()[10], -1.0, "nothing processed, nothing tapped");
    let mut g = vec![2.0, 2.0];
    g.extend_from_slice(&[1.0, TYPE_DRUMS as f32, 1.0, PARAMS as f32]);
    g.extend_from_slice(&defaults());
    g.push(0.0);
    g.extend_from_slice(&[2.0, TYPE_OUTPUT as f32, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0]);
    assert_eq!(e.set_graph(&g), 2);
    e.process(128);
    assert_eq!(e.stats()[10], -1.0, "no tap");
    e.set_tap(1, 3);
    let mut done = 128usize;
    for _ in 0..1600 {
        e.process(128);
        done += 128;
        let want = ((done - 1) / 6000 % 16) as f32;
        assert_eq!(e.stats()[10], want, "after {done} samples");
    }
    e.set_param(1, 0, 0.0);
    e.process(128);
    assert_eq!(e.stats()[10], -1.0, "Run off");
    e.set_param(1, 0, 1.0);
    e.process(128);
    assert_eq!(e.stats()[10], 0.0, "Run on restarts at step 0");
    e.set_tap(2, 0);
    e.process(128);
    assert_eq!(e.stats()[10], -1.0, "tapped node has no readout");
    e.set_tap(77, 0);
    e.process(128);
    assert_eq!(e.stats()[10], -1.0, "absent tap");
}

#[test]
fn engine_drums_sound() {
    // through the engine: a kick every beat reaches the master bus; 12 outputs, nothing flagged
    let sr = 48000.0;
    let mut e = Engine::new(sr);
    let mut p = defaults();
    p[WORD_BASE] = 257.0; // kick steps 0 and 4 (state 1 at bits 0 and 8)
    let mut g = vec![2.0, 2.0];
    g.extend_from_slice(&[1.0, TYPE_DRUMS as f32, 1.0, PARAMS as f32]);
    g.extend_from_slice(&p);
    g.push(0.0);
    g.extend_from_slice(&[2.0, TYPE_OUTPUT as f32, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0]);
    e.set_graph(&g);
    let mut peak_m = 0.0f32;
    for _ in 0..375 {
        peak_m = e.process(128).iter().fold(peak_m, |m, v| m.max(v.abs()));
    }
    assert!(peak_m > 0.1, "{peak_m}");
    assert_eq!(e.stats()[1], 0.0);
    assert_eq!(e.node_out(1, 11, 0).len(), 128, "12 outputs");
}

/// The drums (id 1) -> Output (id 2) graph, plus `extra` nodes.
fn drums_graph(words: &[(usize, f32)], extra: &[[f32; 8]]) -> Vec<f32> {
    let mut p = defaults();
    for &(i, v) in words {
        p[i] = v;
    }
    let mut g = vec![2.0, 2.0 + extra.len() as f32];
    g.extend_from_slice(&[1.0, TYPE_DRUMS as f32, 1.0, PARAMS as f32]);
    g.extend_from_slice(&p);
    g.push(0.0);
    g.extend_from_slice(&[2.0, TYPE_OUTPUT as f32, 1.0, 1.0, 1.0, 1.0, 1.0, 0.0]);
    for x in extra {
        g.extend_from_slice(x);
    }
    g
}

#[test]
fn engine_restart() {
    let mut e = Engine::new(48000.0);
    // kick on every step
    let words: Vec<(usize, f32)> = (0..2).map(|h| (WORD_BASE + h, 0x5555 as f32)).collect();
    e.set_graph(&drums_graph(&words, &[]));
    e.set_tap(1, 1);
    for _ in 0..300 {
        e.process(128);
    }
    assert_eq!(e.stats()[10], 6.0);
    e.restart(77); // absent id: nothing
    e.restart(2); // an Output: no-op
    e.process(128);
    assert_eq!(e.stats()[10], 6.0);
    e.restart(1);
    e.process(128);
    assert_eq!(e.stats()[10], 0.0, "step 0 on the next block");
    // the kick restarts on the block's first sample: the 4 ms cross-fade starts there
    let mut f = Engine::new(48000.0);
    f.set_graph(&drums_graph(&words, &[]));
    f.set_tap(1, 1);
    f.process(128);
    let a = e.tap().to_vec();
    let b = f.tap().to_vec();
    assert!(
        a.iter().zip(&b).skip(192).all(|(x, y)| x == y),
        "after the cross-fade the new hit alone sounds"
    );
}

#[test]
fn rewire_keeps_the_beat() {
    // mid-pass: the same graph again, a new node linked to a drum output, and the Output
    // re-picked: the Drum Machine keeps its position, pattern and ringing hits
    let words: Vec<(usize, f32)> = vec![(WORD_BASE, 0x1111 as f32), (WORD_BASE + 4, 0x0404 as f32)];
    let base = drums_graph(&words, &[]);
    let added = drums_graph(&words, &[[3.0, TYPE_OUTPUT as f32, 1.0, 1.0, 0.5, 1.0, 1.0, 2.0]]);
    let mut repick = drums_graph(&words, &[]);
    let n = repick.len();
    repick[n - 1] = 1.0; // Output reads the kick output instead of Mix
    let mut a = Engine::new(48000.0);
    let mut b = Engine::new(48000.0);
    for e in [&mut a, &mut b] {
        e.set_graph(&base);
        e.set_tap(1, 0);
    }
    for blk in 0..1500 {
        match blk {
            200 => assert_eq!(a.set_graph(&base), 2),
            450 => assert_eq!(a.set_graph(&added), 3),
            700 => assert_eq!(a.set_graph(&repick), 2),
            950 => assert_eq!(a.set_graph(&base), 2),
            _ => {}
        }
        a.process(128);
        b.process(128);
        assert_eq!(a.tap(), b.tap(), "block {blk}: drum Mix unchanged");
        assert_eq!(a.stats()[10], b.stats()[10], "block {blk}: step unchanged");
    }
}

/// One 4-beat loop: note 60 at beat 0 for half a beat (the loops buffer format).
const LOOP_TABLE: [f32; 8] = [1.0, 1.0, 4.0, 1.0, 0.0, 0.5, 60.0, 0.8];

/// `drums_graph` plus Keyboard 3 (1 voice, Loop 1, 120 BPM, no links).
fn drums_and_loop_graph(words: &[(usize, f32)]) -> Vec<f32> {
    let mut g = drums_graph(words, &[]);
    g[1] = 3.0;
    g.extend_from_slice(&[3.0, TYPE_KEYBOARD as f32, 1.0, 6.0, 0.0, 0.0, 0.8, 1.0, 1.0, 120.0, 0.0]);
    g
}

#[test]
fn audio_on_loops_restart_drums() {
    // audio on again sends a fresh loop table: every Keyboard restarts its loop at beat 0,
    // and the Drum Machine restarts at step 0 on the same block (equal tempos stay locked)
    let mut e = Engine::new(48000.0);
    let words: Vec<(usize, f32)> = (0..2).map(|h| (WORD_BASE + h, 0x5555 as f32)).collect();
    assert_eq!(e.set_loops(&LOOP_TABLE), 1);
    assert_eq!(e.set_graph(&drums_and_loop_graph(&words)), 3);
    e.set_tap(1, 0);
    for _ in 0..333 {
        e.process(128);
    }
    assert_eq!(e.stats()[10], 7.0, "mid-pass");
    assert!(e.node_out(3, 1, 0).iter().all(|&g| g == 0.0), "the loop note (beat 0..0.5) is over");
    assert_eq!(e.set_loops(&LOOP_TABLE), 1);
    e.process(128);
    assert_eq!(e.stats()[10], 0.0, "drums at step 0 on the next block");
    assert!(e.node_out(3, 1, 0).iter().all(|&g| g == 1.0), "the Keyboard loop restarts on the same block");
    // both on the same grid afterwards: step 4 and beat 1 start at sample 24000 after the restart
    for _ in 0..186 {
        e.process(128);
    }
    assert_eq!(e.stats()[10], 3.0, "last sample 23935");
    e.process(128);
    assert_eq!(e.stats()[10], 4.0, "last sample 24063");
    // a fresh table on a later block restarts again (no double restart in between)
    e.process(128);
    assert_eq!(e.stats()[10], 4.0);
}

#[test]
fn new_drums_after_loops_start_at_step0() {
    // a Drum Machine created after a loop table arrived starts like any new one: step 0 on
    // its first sample, played once (no skipped or repeated step 0)
    let words: Vec<(usize, f32)> = (0..2).map(|h| (WORD_BASE + h, 0x5555 as f32)).collect();
    let mut a = Engine::new(48000.0);
    a.set_graph(&drums_graph(&words, &[]));
    let mut b = Engine::new(48000.0);
    b.set_loops(&LOOP_TABLE);
    b.set_loops(&LOOP_TABLE);
    let kb_only = vec![2.0, 1.0, 3.0, TYPE_KEYBOARD as f32, 1.0, 6.0, 0.0, 0.0, 0.8, 1.0, 1.0, 120.0, 0.0];
    b.set_graph(&kb_only);
    for _ in 0..50 {
        b.process(128);
    }
    let g = drums_and_loop_graph(&words);
    // drums and Output first, the Keyboard last (it keeps its state by id)
    assert_eq!(b.set_graph(&g), 3);
    for e in [&mut a, &mut b] {
        e.set_tap(1, 0);
    }
    for blk in 0..800 {
        a.process(128);
        b.process(128);
        assert_eq!(a.tap(), b.tap(), "block {blk}: drum Mix");
        assert_eq!(a.stats()[10], b.stats()[10], "block {blk}: step");
    }
}

/// Graph buffer v2 from (id, code, voices, params, links).
fn graph_nodes(nodes: &[(f32, u32, usize, Vec<f32>, Vec<(f32, f32)>)]) -> Vec<f32> {
    let mut b = vec![2.0, nodes.len() as f32];
    for (id, code, voices, params, links) in nodes {
        b.extend_from_slice(&[*id, *code as f32, *voices as f32, params.len() as f32]);
        b.extend_from_slice(params);
        b.push(links.len() as f32);
        for (s, o) in links {
            b.extend_from_slice(&[*s, *o]);
        }
    }
    b
}

/// Drums 1 (kick on every step) and an `n`-voice source 4 (TestNode: voice index + 1) into
/// an `n`-voice Mixer 3 (slot 1 the source at level 0, slot 2 the drums Mix at 1), into
/// Output 2: a Keyboard column sharing a Mixer with the drums.
fn poly_mixer_graph(n: usize) -> Vec<f32> {
    let mut p = defaults();
    p[WORD_BASE] = 0x5555 as f32;
    p[WORD_BASE + 1] = 0x5555 as f32;
    graph_nodes(&[
        (1.0, TYPE_DRUMS, 1, p, vec![]),
        (4.0, TYPE_TEST, n, vec![4.0], vec![]),
        (3.0, TYPE_MIX, n, vec![0.0, 1.0, 1.0, 1.0], vec![(4.0, 0.0), (1.0, 0.0)]),
        (2.0, TYPE_OUTPUT, 1, vec![1.0], vec![(3.0, 0.0)]),
    ])
}

#[test]
fn drums_not_broadcast_to_poly() {
    // an N-voice node reading a drum output gets it on voice 0 only, so a merge downstream
    // (the Output) sums it once: the same level at any voice count
    let mut reference = Engine::new(48000.0);
    reference.set_graph(&poly_mixer_graph(1));
    reference.set_tap(2, 0);
    let want = run_engine_tap(&mut reference, 400);
    assert!(peak(&want) > 0.1, "the drums sound: {}", peak(&want));
    for n in [2, 8] {
        let mut e = Engine::new(48000.0);
        e.set_graph(&poly_mixer_graph(n));
        e.set_tap(2, 0);
        let got = run_engine_tap(&mut e, 400);
        let diff = got.iter().zip(&want).fold(0.0f32, |m, (a, b)| m.max((a - b).abs()));
        assert!(diff < 1e-6, "voices {n}: Output differs from 1 voice by {diff}");
        let mix0 = e.node_out(1, 0, 0);
        assert!(e.node_out(3, 0, 0).iter().zip(&mix0).all(|(a, b)| (a - b).abs() < 1e-6), "voices {n}: voice 0 reads the drums");
        for v in 1..n {
            assert!(e.node_out(3, 0, v).iter().all(|&x| x == 0.0), "voices {n}: voice {v} reads silence");
        }
    }
    // every drum output (Mix and the eleven voices) into a 4-voice Amp: voice 0 only
    for o in 0..12 {
        let mut p = defaults();
        for k in 0..11 {
            p[WORD_BASE + 4 * k] = 0x5555 as f32;
        }
        let mut e = Engine::new(48000.0);
        e.set_graph(&graph_nodes(&[
            (1.0, TYPE_DRUMS, 1, p, vec![]),
            (3.0, TYPE_AMP, 4, vec![1.0], vec![(1.0, o as f32), (-1.0, 0.0)]),
            (2.0, TYPE_OUTPUT, 1, vec![1.0], vec![(3.0, 0.0)]),
        ]));
        for _ in 0..20 {
            e.process(128);
        }
        let src = e.node_out(1, o, 0);
        assert!(peak(&src) > 0.0, "output {o} sounds");
        assert!(e.node_out(3, 0, 0).iter().zip(&src).all(|(a, b)| (a - b).abs() < 1e-6), "output {o}: voice 0");
        for v in 1..4 {
            assert!(e.node_out(3, 0, v).iter().all(|&x| x == 0.0), "output {o}: voice {v} silent");
        }
    }
}

#[test]
fn drums_level_steady_across_voice_count_change() {
    // the Keyboard's Voices raised and lowered while the drums play through the shared
    // Mixer: the Output stays on the 1-voice signal (no jump in level, no click)
    let mut base = Engine::new(48000.0);
    let mut e = Engine::new(48000.0);
    for x in [&mut base, &mut e] {
        x.set_graph(&poly_mixer_graph(1));
        x.set_tap(2, 0);
    }
    let mut worst = 0.0f32;
    for blk in 0..900 {
        match blk {
            200 => assert_eq!(e.set_graph(&poly_mixer_graph(8)), 4),
            450 => assert_eq!(e.set_graph(&poly_mixer_graph(2)), 4),
            600 => assert_eq!(e.set_graph(&poly_mixer_graph(1)), 4),
            _ => {}
        }
        base.process(128);
        e.process(128);
        for (a, b) in e.tap().iter().zip(base.tap()) {
            worst = worst.max((a - b).abs());
        }
    }
    assert!(worst < 1e-5, "Output differs from the steady 1-voice run by {worst}");
}

/// Renders `blocks` of 128 and returns the tap.
fn run_engine_tap(e: &mut Engine, blocks: usize) -> Vec<f32> {
    let mut v = Vec::new();
    for _ in 0..blocks {
        e.process(128);
        v.extend_from_slice(e.tap());
    }
    v
}
