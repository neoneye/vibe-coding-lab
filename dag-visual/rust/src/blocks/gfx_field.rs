//! Color Field: soft areas of colour that flow into each other.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let count = c.int(2).clamp(2, 6) as usize;
    let soft = c.float(3) * 0.01;
    let swirl = c.float(4) * 0.01;
    let grain = c.float(5) * 0.01;
    let time = c.float(6) * 0.01;
    let seed = c.int(7);
    // mixed as light, which keeps the middle between two colours clean
    let inks: Vec<Rgba> = (0..count).map(|i| { let p = color(c, 8 + i); [(p[0] / 255.0).powf(2.2), (p[1] / 255.0).powf(2.2), (p[2] / 255.0).powf(2.2), p[3] / 255.0] }).collect();
    let long = w.max(h) as f32;
    let (aw, ah) = (w as f32 / long, h as f32 / long);
    // each colour has two places, spread as evenly as chance allows
    let mut r = Rng::new(seed);
    let mut spots: Vec<(f32, f32, usize)> = Vec::new();
    for n in 0..count * 2 {
        let mut best = (-1.0f32, 0.0, 0.0);
        for _ in 0..12 {
            let (x, y) = ((r.unit() * 1.2 - 0.1) * aw, (r.unit() * 1.2 - 0.1) * ah);
            let d = spots.iter().map(|s| (s.0 - x).hypot(s.1 - y) * if s.2 == n % count { 0.5 } else { 1.0 }).fold(9.0f32, f32::min);
            if d > best.0 {
                best = (d, x, y);
            }
        }
        spots.push((best.1, best.2, n % count));
    }
    let tau = std::f32::consts::TAU;
    for (i, s) in spots.iter_mut().enumerate() {
        let a = unit(hash(seed, i as i32, 5)) * tau + time * tau * if i % 2 == 0 { 1.0 } else { -1.0 };
        let b = unit(hash(seed, i as i32, 5)) * tau;
        s.0 += (a.cos() - b.cos()) * 0.13;
        s.1 += (a.sin() - b.sin()) * 0.13;
    }
    let sharp = 1.0 / (0.012 + soft * soft * 0.10);
    let look = coarse(w, h, 4, |x, y| {
        let (mut u, mut v) = (x / long, y / long);
        for k in 0..3 {
            let f = 2.2 * 1.7f32.powi(k);
            let s = swirl * 0.22 / 1.5f32.powi(k);
            let (a, b) = (noise(seed + 20 + k, u * f + 3.0, v * f), noise(seed + 30 + k, u * f, v * f + 7.0));
            u += (a - 0.5) * s * 2.0;
            v += (b - 0.5) * s * 2.0;
        }
        let near = spots.iter().map(|s| (s.0 - u).powi(2) + (s.1 - v).powi(2)).fold(1e9f32, f32::min);
        let (mut sum, mut all) = ([0.0f32; 4], 0.0);
        for s in &spots {
            let d = (s.0 - u).powi(2) + (s.1 - v).powi(2);
            let k = (-(d - near) * sharp).exp();
            (0..4).for_each(|i| sum[i] += inks[s.2][i] * k);
            all += k;
        }
        sum.map(|v| v / all)
    });
    // a table is faster than a power for every pixel
    let gamma: Vec<f32> = (0..=1024).map(|i| (i as f32 / 1024.0).powf(1.0 / 2.2) * 255.0).collect();
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let p = look(x, y);
            let q = hash(seed + 2, x, y);
            // half a step of noise hides the bands that eight bits would leave
            let n = ((q & 0xffff) as f32 / 65536.0 - 0.5) * (1.0 + grain * 60.0);
            let f = |v: f32| {
                let t = v.clamp(0.0, 1.0) * 1023.99;
                let i = t as usize;
                (gamma[i] + (gamma[i + 1] - gamma[i]) * (t - i as f32) + n).clamp(0.0, 255.0 * p[3])
            };
            out.push([f(p[0]), f(p[1]), f(p[2]), p[3] * 255.0]);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
