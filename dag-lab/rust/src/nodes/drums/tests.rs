use super::voices::{Voice, VoiceKind};

const RATES: [f32; 3] = [44100.0, 48000.0, 96000.0];
const MODELS: [u8; 2] = [0, 1];

/// A voice at default knobs (Tune 0, Decay 0.5, Tone 0.5) and Level 1.
fn voice(kind: VoiceKind, model: u8, sr: f32) -> Voice {
    let mut v = Voice::new(kind, sr);
    v.set_model(model);
    v.set_knobs(0.0, 0.5, 0.5, 1.0);
    v
}

fn render(v: &mut Voice, n: usize) -> Vec<f32> {
    (0..n).map(|_| v.next()).collect()
}

fn secs(sr: f32, s: f32) -> usize {
    (sr * s).round() as usize
}

/// One hit at `velocity`, rendered for `s` seconds.
fn hit_at(kind: VoiceKind, model: u8, sr: f32, s: f32, velocity: f32) -> Vec<f32> {
    let mut v = voice(kind, model, sr);
    v.trigger(velocity);
    render(&mut v, secs(sr, s))
}

fn hit(kind: VoiceKind, model: u8, sr: f32, s: f32) -> Vec<f32> {
    hit_at(kind, model, sr, s, 1.0)
}

fn peak(x: &[f32]) -> f32 {
    x.iter().fold(0.0f32, |m, v| m.max(v.abs()))
}

fn rms(x: &[f32]) -> f32 {
    (x.iter().map(|v| (*v as f64) * (*v as f64)).sum::<f64>() / x.len() as f64).sqrt() as f32
}

fn max_step(x: &[f32]) -> f32 {
    x.windows(2).fold(0.0f32, |m, w| m.max((w[1] - w[0]).abs()))
}

/// Seconds until the signal last reaches −40 dB below its peak.
fn t40(x: &[f32], sr: f32) -> f32 {
    let th = peak(x) * 0.01;
    let last = x.iter().rposition(|v| v.abs() >= th).unwrap_or(0);
    last as f32 / sr
}

/// Magnitude of the Hann-windowed DFT of `x` at `f` (f64 rotation recurrence).
fn dft_mag(x: &[f32], sr: f32, f: f64) -> f64 {
    let n = x.len();
    let w = std::f64::consts::TAU * f / sr as f64;
    let (s, c) = w.sin_cos();
    let (mut re, mut im) = (0.0f64, 0.0f64);
    let (mut cr, mut ci) = (1.0f64, 0.0f64);
    for (i, &v) in x.iter().enumerate() {
        let win = 0.5 - 0.5 * (std::f64::consts::TAU * i as f64 / n as f64).cos();
        let v = v as f64 * win;
        re += v * cr;
        im -= v * ci;
        let nr = cr * c - ci * s;
        ci = cr * s + ci * c;
        cr = nr;
    }
    (re * re + im * im).sqrt()
}

/// The strongest frequency in `lo..hi` Hz: a 0.5 % log sweep, then a 0.02 % refinement.
fn dominant(x: &[f32], sr: f32, lo: f64, hi: f64) -> f64 {
    let mut best = (lo, 0.0);
    let mut f = lo;
    while f <= hi {
        let m = dft_mag(x, sr, f);
        if m > best.1 {
            best = (f, m);
        }
        f *= 1.005;
    }
    let centre = best.0;
    let mut f = centre * 0.994;
    while f <= centre * 1.006 {
        let m = dft_mag(x, sr, f);
        if m > best.1 {
            best = (f, m);
        }
        f *= 1.0002;
    }
    best.0
}

/// Energy of the first 5 ms above ~2 kHz (two one-pole high-passes at 2 kHz).
fn hf_energy_5ms(x: &[f32], sr: f32) -> f64 {
    let a = 1.0 - (-std::f32::consts::TAU * 2000.0 / sr).exp();
    let (mut l1, mut l2) = (0.0f32, 0.0f32);
    let mut e = 0.0f64;
    for &v in &x[..secs(sr, 0.005)] {
        l1 += a * (v - l1);
        let h1 = v - l1;
        l2 += a * (h1 - l2);
        let h2 = h1 - l2;
        e += (h2 as f64) * (h2 as f64);
    }
    e
}

#[test]
fn voice_renders() {
    for &sr in &RATES {
        for &model in &MODELS {
            for &kind in &VoiceKind::ALL {
                let mut v = voice(kind, model, sr);
                v.trigger(1.0);
                let x = render(&mut v, secs(sr, 6.0));
                assert!(x.iter().all(|s| s.is_finite()), "{kind:?} m{model} {sr}: non-finite");
                let p = peak(&x);
                assert!(p > 0.05 && p <= 1.5, "{kind:?} m{model} {sr}: peak {p}");
                let loud = x.iter().rposition(|s| s.abs() >= 1e-4).unwrap_or(0);
                assert!(
                    loud < x.len() - secs(sr, 0.1),
                    "{kind:?} m{model} {sr}: still sounding at 6 s"
                );
                assert!(v.is_silent(), "{kind:?} m{model} {sr}: not silent after 6 s");
                assert!(
                    x[x.len() - 100..].iter().all(|&s| s == 0.0),
                    "{kind:?} m{model} {sr}: tail not flushed to 0"
                );
                assert_eq!(v.next(), 0.0);
            }
        }
    }
}

#[test]
fn silent_until_triggered() {
    for &kind in &VoiceKind::ALL {
        let mut v = voice(kind, 0, 48000.0);
        assert!(v.is_silent());
        assert!(render(&mut v, 4800).iter().all(|&s| s == 0.0), "{kind:?}");
    }
}

#[test]
fn decay_param() {
    let sr = 48000.0;
    for &model in &MODELS {
        for &kind in &[
            VoiceKind::Kick,
            VoiceKind::Snare,
            VoiceKind::Clap,
            VoiceKind::OpenHat,
            VoiceKind::Cymbal,
        ] {
            let t = |decay: f32| {
                let mut v = Voice::new(kind, sr);
                v.set_model(model);
                v.set_knobs(0.0, decay, 0.5, 1.0);
                v.trigger(1.0);
                t40(&render(&mut v, secs(sr, 8.0)), sr)
            };
            let (short, long) = (t(0.1), t(0.9));
            assert!(
                long >= 1.5 * short,
                "{kind:?} m{model}: decay 0.1 → {short} s, 0.9 → {long} s"
            );
        }
    }
}

#[test]
fn tune_param() {
    let sr = 48000.0;
    for &model in &MODELS {
        for &(kind, from, len, lo, hi) in &[
            (VoiceKind::Kick, 0.15, 0.3, 25.0, 400.0),
            (VoiceKind::LowTom, 0.08, 0.2, 40.0, 800.0),
            (VoiceKind::MidTom, 0.08, 0.2, 40.0, 800.0),
            (VoiceKind::HighTom, 0.08, 0.2, 40.0, 800.0),
            (VoiceKind::Cowbell, 0.01, 0.1, 200.0, 8000.0),
        ] {
            let f = |tune: f32| {
                let mut v = Voice::new(kind, sr);
                v.set_model(model);
                v.set_knobs(tune, 0.5, 0.5, 1.0);
                v.trigger(1.0);
                let x = render(&mut v, secs(sr, from + len));
                dominant(&x[secs(sr, from)..], sr, lo, hi)
            };
            let (f0, f12) = (f(0.0), f(12.0));
            let ratio = f12 / f0;
            assert!(
                (ratio - 2.0).abs() <= 0.1,
                "{kind:?} m{model}: {f0} Hz → {f12} Hz (×{ratio})"
            );
        }
    }
}

#[test]
fn toms_ordered() {
    let sr = 48000.0;
    for &model in &MODELS {
        let f = |kind| {
            let x = hit(kind, model, sr, 0.28);
            dominant(&x[secs(sr, 0.08)..], sr, 40.0, 800.0)
        };
        let (lo, mid, hi) = (f(VoiceKind::LowTom), f(VoiceKind::MidTom), f(VoiceKind::HighTom));
        assert!(lo < mid && mid < hi, "m{model}: {lo} {mid} {hi}");
    }
}

#[test]
fn kick_models_differ() {
    for &sr in &RATES {
        let k808 = hit(VoiceKind::Kick, 0, sr, 4.0);
        let k909 = hit(VoiceKind::Kick, 1, sr, 4.0);
        let (t808, t909) = (t40(&k808, sr), t40(&k909, sr));
        assert!(t808 > t909, "{sr}: −40 dB 808 {t808} s, 909 {t909} s");
        let (h808, h909) = (hf_energy_5ms(&k808, sr), hf_energy_5ms(&k909, sr));
        assert!(h909 > h808, "{sr}: energy above 2 kHz in 5 ms: 808 {h808}, 909 {h909}");
    }
}

/// Max step of one uninterrupted hit (its own attack included): the reference for click tests.
fn steady_step(kind: VoiceKind, model: u8, sr: f32) -> f32 {
    max_step(&hit(kind, model, sr, 1.0))
}

fn steady_step_at(kind: VoiceKind, model: u8, sr: f32, knobs: (f32, f32, f32, f32)) -> f32 {
    let mut v = Voice::new(kind, sr);
    v.set_model(model);
    v.set_knobs(knobs.0, knobs.1, knobs.2, knobs.3);
    v.trigger(1.0);
    max_step(&render(&mut v, secs(sr, 1.0)))
}

#[test]
fn retrigger_no_step() {
    for &sr in &RATES {
        for &model in &MODELS {
            for &kind in &VoiceKind::ALL {
                let reference = hit(kind, model, sr, 2.0);
                let steady = max_step(&reference);
                // mid-ring: 30 % of the way to −40 dB (about −12 dB), at least 5 ms in
                let at = secs(sr, (0.3 * t40(&reference, sr)).max(0.005));
                let mut v = voice(kind, model, sr);
                v.trigger(1.0);
                let mut x = render(&mut v, at);
                let before = peak(&x[at - secs(sr, 0.002)..]);
                v.trigger(1.0);
                x.extend(render(&mut v, secs(sr, 0.5)));
                let step = max_step(&x);
                assert!(
                    step <= 1.5 * steady,
                    "{kind:?} m{model} {sr}: step {step} vs steady {steady}"
                );
                // level: the new hit sounds at full level (no gap, no doubling); RMS over 20 ms, as
                // a noise burst's peak varies from hit to hit
                let w = secs(sr, 0.02);
                let after = rms(&x[at..at + w]);
                let r = rms(&reference[..w]);
                assert!(
                    after >= 0.8 * r && after <= 1.15 * r + 0.1 * before,
                    "{kind:?} m{model} {sr}: retrigger RMS {after} vs {r} (old tail peak {before})"
                );
                // the old tail's fade, measured exactly: retrigger at a negligible velocity, so the
                // output is the old hit × its fade gain; the gain is output / the free single hit
                let mut v = voice(kind, model, sr);
                v.trigger(1.0);
                let mut y = render(&mut v, at);
                v.trigger(1e-9);
                y.extend(render(&mut v, secs(sr, 0.006)));
                let thr = 1e-3 * peak(&reference[at - secs(sr, 0.002)..at + secs(sr, 0.006)]);
                let max_dg = 2.0 / (0.004 * sr);
                let (mut g_prev, mut i_prev) = (1.0f32, at - 1);
                let mut g2 = None;
                for i in at..at + secs(sr, 0.005) {
                    if reference[i].abs() <= thr {
                        continue;
                    }
                    let g = y[i] / reference[i];
                    assert!(
                        (-1e-4..=1.0 + 1e-4).contains(&g),
                        "{kind:?} m{model} {sr}: retrigger gain {g}"
                    );
                    assert!(
                        g <= g_prev + 1e-4,
                        "{kind:?} m{model} {sr}: retrigger gain rises {g_prev} → {g}"
                    );
                    let dg = (g_prev - g) / (i - i_prev) as f32;
                    assert!(
                        dg <= max_dg,
                        "{kind:?} m{model} {sr}: retrigger gain falls {dg}/sample (> {max_dg})"
                    );
                    if g2.is_none() && i >= at + secs(sr, 0.002) {
                        g2 = Some(g);
                    }
                    (g_prev, i_prev) = (g, i);
                }
                let g2 = g2.unwrap_or(0.0);
                assert!(
                    g2 > 0.3,
                    "{kind:?} m{model} {sr}: old tail at {g2} after 2 ms (fade too short)"
                );
                let rest = peak(&y[at + secs(sr, 0.005)..]);
                assert!(rest < 1e-6, "{kind:?} m{model} {sr}: old tail still {rest} after 5 ms");
            }
        }
    }
}

#[test]
fn choke_fades() {
    for &sr in &RATES {
        for &model in &MODELS {
            let at = secs(sr, 0.05);
            let n = at + secs(sr, 0.03);
            let free = hit(VoiceKind::OpenHat, model, sr, n as f32 / sr);
            let mut v = voice(VoiceKind::OpenHat, model, sr);
            v.trigger(1.0);
            let mut x = render(&mut v, at);
            v.choke();
            x.extend(render(&mut v, n - at));
            // identical up to the choke (deterministic noise)
            assert_eq!(&x[..at], &free[..at]);
            // silent within 10 ms
            let quiet = at + secs(sr, 0.010);
            assert!(
                peak(&x[quiet..]) < 1e-3,
                "m{model} {sr}: {} after 10 ms",
                peak(&x[quiet..])
            );
            // the choke is a fade, not a cut: choked / free is a gain curve that never steps by > 0.05
            let mut g_prev = 1.0f32;
            let mut max_dg = 0.0f32;
            let mut g2 = None;
            for i in at..quiet {
                if free[i].abs() > 1e-4 {
                    let g = x[i] / free[i];
                    assert!((-1e-4..=1.0 + 1e-4).contains(&g), "m{model} {sr}: gain {g}");
                    max_dg = max_dg.max((g - g_prev).abs());
                    g_prev = g;
                    if g2.is_none() && i >= at + secs(sr, 0.002) {
                        g2 = Some(g);
                    }
                }
            }
            assert!(max_dg <= 0.05, "m{model} {sr}: choke gain step {max_dg}");
            let g2 = g2.unwrap_or(0.0);
            assert!(g2 > 0.3, "m{model} {sr}: choke gain {g2} after 2 ms (fade too short)");
            // and adds no transient: no step after the choke beyond the ringing just before it
            let ringing = max_step(&free[at - 1..quiet]);
            let after = max_step(&x[at - 1..]);
            assert!(
                after <= ringing * 1.02,
                "m{model} {sr}: step {after} after choke vs {ringing} unchoked"
            );
            assert!(v.is_silent() || peak(&render(&mut v, secs(sr, 0.01))) == 0.0);
        }
    }
}

/// Share of the energy below `fc` Hz: Hann-windowed DFT bins against the Parseval total.
fn energy_below(x: &[f32], sr: f32, fc: f32) -> f64 {
    let n = x.len();
    let y: Vec<f64> = (0..n)
        .map(|i| x[i] as f64 * (0.5 - 0.5 * (std::f64::consts::TAU * i as f64 / n as f64).cos()))
        .collect();
    let total = n as f64 * y.iter().map(|v| v * v).sum::<f64>();
    let kmax = (fc as f64 * n as f64 / sr as f64) as usize;
    let mut low = 0.0;
    for k in 0..=kmax {
        let w = std::f64::consts::TAU * k as f64 / n as f64;
        let (s, c) = w.sin_cos();
        let (mut re, mut im, mut cr, mut ci) = (0.0, 0.0, 1.0f64, 0.0f64);
        for &v in &y {
            re += v * cr;
            im -= v * ci;
            let nr = cr * c - ci * s;
            ci = cr * s + ci * c;
            cr = nr;
        }
        let m2 = re * re + im * im;
        low += if k == 0 { m2 } else { 2.0 * m2 };
    }
    low / total
}

#[test]
fn cymbal_high_passed() {
    // a cymbal has no body: below 1 kHz at least 20 dB under the total over the first 200 ms
    for &sr in &RATES {
        for &model in &MODELS {
            let x = hit(VoiceKind::Cymbal, model, sr, 0.2);
            let share = energy_below(&x, sr, 1000.0);
            let db = 10.0 * share.log10();
            assert!(db <= -20.0, "m{model} {sr}: energy below 1 kHz at {db:.1} dB");
        }
    }
}

#[test]
fn velocity_scales() {
    let sr = 48000.0;
    for &model in &MODELS {
        for &kind in &VoiceKind::ALL {
            let full = peak(&hit_at(kind, model, sr, 1.0, 1.0));
            let half = peak(&hit_at(kind, model, sr, 1.0, 0.5));
            let r = half / full;
            assert!((r - 0.5).abs() <= 0.1, "{kind:?} m{model}: velocity 0.5 peak ratio {r}");
        }
    }
}

#[test]
fn model_switch_no_step() {
    for &sr in &RATES {
        for &from in &MODELS {
            let to = 1 - from;
            for &kind in &VoiceKind::ALL {
                let steady = steady_step(kind, from, sr).max(steady_step(kind, to, sr));
                let mut v = voice(kind, from, sr);
                v.trigger(1.0);
                let mut x = render(&mut v, secs(sr, 0.03));
                v.set_model(to);
                x.extend(render(&mut v, secs(sr, 0.05)));
                // the ringing hit continues bit-identical to the free hit; the next hit uses the new model
                let free = hit(kind, from, sr, x.len() as f32 / sr);
                assert_eq!(x.len(), free.len());
                assert!(
                    x == free,
                    "{kind:?} {from}→{to} {sr}: the ringing hit changed with the model switch"
                );
                v.trigger(1.0);
                x.extend(render(&mut v, secs(sr, 0.3)));
                let step = max_step(&x);
                assert!(
                    step <= 1.5 * steady,
                    "{kind:?} {from}→{to} {sr}: step {step} vs steady {steady}"
                );
            }
        }
    }
}

#[test]
fn knob_moves_no_step() {
    let sr = 48000.0;
    for &model in &MODELS {
        for &kind in &VoiceKind::ALL {
            for &(tune, decay, tone, level) in &[(12.0, 1.0, 1.0, 1.0), (-12.0, 0.0, 0.0, 0.2), (0.0, 0.5, 0.0, 0.0)] {
                // a brighter or higher target legitimately has larger steps of its own
                let steady =
                    steady_step(kind, model, sr).max(steady_step_at(kind, model, sr, (tune, decay, tone, 1.0)));
                let mut v = voice(kind, model, sr);
                v.trigger(1.0);
                let mut x = render(&mut v, secs(sr, 0.01));
                // the node calls set_knobs once per 128-frame block
                for _ in 0..20 {
                    v.set_knobs(tune, decay, tone, level);
                    x.extend(render(&mut v, 128));
                }
                let step = max_step(&x);
                assert!(
                    step <= 1.5 * steady,
                    "{kind:?} m{model} {tune} {decay} {tone} {level}: step {step} vs {steady}"
                );
            }
        }
    }
}

#[test]
fn rapid_retrigger_bounded() {
    // flam-like double hits 1..5 ms apart, then a regular 16th grid at 300 BPM
    let sr = 48000.0;
    for &model in &MODELS {
        for &kind in &VoiceKind::ALL {
            let steady = steady_step(kind, model, sr);
            let p = peak(&hit(kind, model, sr, 0.2));
            let mut v = voice(kind, model, sr);
            let mut x = Vec::new();
            for gap_ms in 1..=5 {
                v.trigger(0.6);
                x.extend(render(&mut v, secs(sr, gap_ms as f32 * 0.001)));
                v.trigger(1.0);
                x.extend(render(&mut v, secs(sr, 0.05)));
            }
            assert!(x.iter().all(|s| s.is_finite()));
            let step = max_step(&x);
            // worst case: a 0.6 hit still in its attack under a full one
            assert!(step <= 1.7 * steady, "{kind:?} m{model}: step {step} vs {steady}");
            assert!(peak(&x) <= 1.7 * p, "{kind:?} m{model}: peak {} vs {p}", peak(&x));
        }
    }
}

#[test]
fn bad_inputs_ignored() {
    let sr = 48000.0;
    for &kind in &VoiceKind::ALL {
        let mut v = voice(kind, 0, sr);
        v.set_knobs(f32::NAN, f32::INFINITY, f32::NAN, f32::NAN);
        v.set_model(7);
        v.trigger(f32::NAN);
        assert!(v.is_silent(), "{kind:?}: NaN velocity triggered");
        v.trigger(3.0);
        let x = render(&mut v, 4800);
        assert!(x.iter().all(|s| s.is_finite()), "{kind:?}");
        assert!(peak(&x) <= 1.5, "{kind:?}: velocity not clamped");
    }
}

/// `cargo test drum_voice_table -- --ignored --nocapture` prints the measurements of the report table.
#[test]
#[ignore]
fn drum_voice_table() {
    // cost: all 11 voices, both models, a hit every 125 ms for 10 s at 48 kHz (up to 3 hits per voice)
    let t0 = std::time::Instant::now();
    let mut sink = 0.0f32;
    for &model in &MODELS {
        let mut vs: Vec<Voice> = VoiceKind::ALL.iter().map(|&k| voice(k, model, 48000.0)).collect();
        for i in 0..480_000 {
            if i % 6000 == 0 {
                vs.iter_mut().for_each(|v| v.trigger(1.0));
            }
            for v in vs.iter_mut() {
                sink += v.next();
            }
        }
    }
    println!("cost: 2 × 10 s of 11 busy voices in {:?} (sink {sink})", t0.elapsed());
    for &sr in &RATES {
        println!("--- {sr} Hz");
        for &kind in &VoiceKind::ALL {
            for &model in &MODELS {
                let x = hit(kind, model, sr, 6.0);
                let f = dominant(&x[secs(sr, 0.02)..secs(sr, 0.25)], sr, 25.0, 12000.0);
                println!(
                    "{:?} {}: peak {:.3}  rms50ms {:.3}  t40 {:.3} s  dominant {:.1} Hz  max step {:.3}  hf5ms {:.4}",
                    kind,
                    if model == 0 { 808 } else { 909 },
                    peak(&x),
                    rms(&x[..secs(sr, 0.05)]),
                    t40(&x, sr),
                    f,
                    max_step(&x),
                    hf_energy_5ms(&x, sr)
                );
            }
        }
    }
}

#[test]
fn knob_extremes_bounded() {
    // every corner of Tune × Decay × Tone stays audible, bounded, and ends
    let sr = 48000.0;
    for &model in &MODELS {
        for &kind in &VoiceKind::ALL {
            for &tune in &[-12.0, 12.0] {
                for &decay in &[0.0, 1.0] {
                    for &tone in &[0.0, 1.0] {
                        let mut v = Voice::new(kind, sr);
                        v.set_model(model);
                        v.set_knobs(tune, decay, tone, 1.0);
                        v.trigger(1.0);
                        let x = render(&mut v, secs(sr, 15.0));
                        let p = peak(&x);
                        assert!(x.iter().all(|s| s.is_finite()));
                        assert!(
                            p > 0.02 && p <= 1.5,
                            "{kind:?} m{model} {tune} {decay} {tone}: peak {p}"
                        );
                        assert!(
                            v.is_silent(),
                            "{kind:?} m{model} {tune} {decay} {tone}: rings past 15 s"
                        );
                    }
                }
            }
        }
    }
}
