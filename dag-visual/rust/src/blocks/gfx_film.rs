//! Film Look: the colours of films, papers and ways of developing them.
use super::tools::*;
use crate::ctx::*;

type Rgb = [f32; 3];
fn mix(a: Rgb, b: Rgb, t: f32) -> Rgb {
    blend(a, b, t)
}
fn gray(c: Rgb) -> f32 {
    c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114
}
/// More contrast in the middle: 0 leaves it as it is.
fn bend(v: f32, k: f32) -> f32 {
    v + (v * v * (3.0 - 2.0 * v) - v) * k
}
/// A colour for each brightness.
fn along(v: f32, list: &[(f32, Rgb)]) -> Rgb {
    let i = list.iter().rposition(|q| v >= q.0).unwrap_or(0).min(list.len() - 2);
    let (a, b) = (list[i], list[i + 1]);
    mix(a.1, b.1, ((v - a.0) / (b.0 - a.0)).clamp(0.0, 1.0))
}

fn look(kind: usize, c: Rgb) -> Rgb {
    let l = gray(c);
    match kind {
        // faded holiday photo
        0 => {
            let q = mix([l; 3], c, 0.75);
            [0.09 + q[0] * 0.88, 0.07 + q[1] * 0.84, 0.13 + q[2] * 0.68]
        }
        // slide film in the wrong bath
        1 => {
            let q = c.map(|v| bend(v, 0.9));
            [bend(q[0], 0.7), bend(q[1], 0.25) * 0.95 + 0.03, 0.16 + q[2] * 0.66]
        }
        // the silver stays in
        2 => {
            let g = bend(l, 1.0);
            c.map(|v| {
                let o = if g < 0.5 { 2.0 * v * g } else { 1.0 - 2.0 * (1.0 - v) * (1.0 - g) };
                o * 0.65 + g * 0.35
            })
        }
        // skin warm and everything else cold
        3 => {
            let warm = ((c[0] - c[2]) * 2.2).clamp(-1.0, 1.0);
            let t = mix([0.0, 0.34, 0.42], [1.0, 0.62, 0.32], warm * 0.5 + 0.5);
            let q = mix([l; 3], t.map(|v| (v * l * 1.9).min(1.0)), 0.45);
            mix(c, q, 0.62).map(|v| bend(v, 0.35))
        }
        4 => along(l, &[(0.0, [0.10, 0.05, 0.02]), (0.45, [0.52, 0.36, 0.22]), (0.8, [0.90, 0.78, 0.58]), (1.0, [1.0, 0.96, 0.86])]),
        5 => along(l, &[(0.0, [0.01, 0.07, 0.22]), (0.4, [0.06, 0.29, 0.53]), (0.75, [0.56, 0.75, 0.86]), (1.0, [0.96, 0.98, 0.97])]),
        // leaves shine and the sky is black
        6 => {
            let leaf = ((c[1] * 1.6 - c[2] * 0.9 - c[0] * 0.35) * 1.9).clamp(0.0, 1.0);
            let sky = ((c[2] - c[0]) * 1.6).clamp(0.0, 1.0);
            let v = bend((l * (1.0 - 0.7 * sky) + leaf * 0.75).min(1.0), 0.5);
            [v, v * 0.97, v * 0.95]
        }
        // red and green only, as in the first colour films
        7 => {
            let (r, g) = (bend(c[0], 0.5), bend(c[1] * 0.55 + c[2] * 0.45, 0.5));
            [r * 0.94 + g * 0.05, g * 0.80 + r * 0.12, g * 0.72 + r * 0.10]
        }
        // a night made at noon
        8 => {
            let q = mix([l; 3], c, 0.35);
            let v = [q[0] * 0.42, q[1] * 0.58, q[2] * 0.95 + 0.03];
            v.map(|v| (v * 0.72).powf(1.25))
        }
        // black and white with deep skies
        _ => {
            let v = bend((c[0] * 0.55 + c[1] * 0.4 + c[2] * 0.05).min(1.0), 0.8);
            [v; 3]
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let kind = c.item(0);
    let strength = c.float(1) * 0.01;
    let punch = c.float(2) * 0.01;
    let fade = c.float(3) * 0.01;
    let grain = c.float(4) * 0.01;
    let size = c.float(5).max(0.5);
    let leak = c.float(6) * 0.01;
    let seed = c.int(7);
    let mut out = src.clone();
    let (w, h) = (src.w, src.h);
    // the looks are smooth, so a table with 33 steps for each colour is exact enough
    const N: usize = 33;
    let table: Vec<Rgb> = (0..N * N * N).map(|i| look(kind, [(i % N) as f32 / 32.0, (i / N % N) as f32 / 32.0, (i / N / N) as f32 / 32.0])).collect();
    let (ax, ay) = (unit(hash(seed, 1, 0)), unit(hash(seed, 2, 0)));
    let k = 1.0 / size;
    for y in 0..h {
        for x in 0..w {
            let p = &mut out.px[(y * w + x) as usize];
            let q = [p.r, p.g, p.b].map(|v| v as f32 * (32.0 / 255.0));
            let i = q.map(|v| (v as usize).min(N - 2));
            let f = [q[0] - i[0] as f32, q[1] - i[1] as f32, q[2] - i[2] as f32];
            let at = |a: usize, b: usize, c: usize| table[i[0] + a + (i[1] + b) * N + (i[2] + c) * N * N];
            let line = |b: usize, c: usize| mix(at(0, b, c), at(1, b, c), f[0]);
            let t = mix(mix(line(0, 0), line(1, 0), f[1]), mix(line(0, 1), line(1, 1), f[1]), f[2]);
            let own = [p.r, p.g, p.b].map(|v| v as f32 / 255.0);
            let mut v = mix(own, t, strength).map(|v| bend(v.clamp(0.0, 1.0), punch));
            if leak > 0.0 {
                // light that got in through a gap at one side of the camera
                let (u, t) = (x as f32 / w as f32, y as f32 / h as f32);
                let u = if ax < 0.5 { u } else { 1.0 - u };
                let wave = 0.16 + 0.12 * (t * 5.0 + ay * 6.0).sin() + 0.06 * (t * 13.0 + ax * 9.0).sin();
                let g = (1.0 - u / (wave.max(0.03) * 2.2)).clamp(0.0, 1.0).powi(2) * leak;
                v = [v[0] + (1.0 - v[0]) * g.min(1.0), v[1] + (1.0 - v[1]) * (g * 0.55).min(1.0), v[2] + (1.0 - v[2]) * (g * 0.15).min(1.0)];
            }
            v = v.map(|v| fade * 0.22 + v * (1.0 - fade * 0.28));
            if grain > 0.0 {
                let g = (noise(seed + 3, x as f32 * k, y as f32 * k) + noise(seed + 4, x as f32 * k * 1.7, y as f32 * k * 1.7) - 1.0) * grain * 0.42;
                let l = gray(v);
                // grain shows most in the middle tones
                v = v.map(|q| q + g * (0.35 + 2.6 * l * (1.0 - l)));
            }
            (p.r, p.g, p.b) = (byte(v[0] * 255.0), byte(v[1] * 255.0), byte(v[2] * 255.0));
        }
    }
    Ok(out.into())
}
