//! Craters: ground that was hit by stones of all sizes for a long time.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let count = c.int(2).clamp(0, 20_000);
    let largest = c.float(3).max(2.0);
    let worn = c.float(4) * 0.01;
    let rough = c.float(5) * 0.01;
    let show = c.item(6);
    let turn = c.float(7);
    let steep = c.float(8) * 0.01;
    let (one, two) = (color(c, 9), color(c, 10));
    let seed = c.int(11);
    let k = largest * 2.2;
    let (pw, ph) = ((w as f32 / k).ceil().max(1.0), (h as f32 / k).ceil().max(1.0));
    let ground = coarse(w, h, 2, |x, y| [layers(seed, x * pw / w as f32, y * ph / h as f32, pw as i32, ph as i32, 6, 0.55)]);
    let mut z: Vec<f32> = (0..w * h).map(|i| ground(i % w, i / w)[0] * rough * largest * 0.09).collect();
    let mut dust: Vec<f32> = vec![0.0; z.len()];
    let mut r = Rng::new(seed + 1);
    for n in 0..count {
        // many small ones and few large ones; the large ones are mostly old
        let u = (n as f32 + r.unit()) / count as f32;
        let q = r.unit().max(1e-4);
        let size = (2.0 / q.powf(0.62)).min(largest) * (1.0 - u * 0.25);
        let (cx, cy) = (r.unit() * w as f32, r.unit() * h as f32);
        let old = (1.0 - u) * worn;
        let fresh = u > 0.93 && r.unit() < 0.5;
        let reach = size * if fresh { 5.0 } else { 2.3 };
        let depth = size * 0.36 * (1.0 - old * 0.75);
        let rays = 7.0 + r.unit() * 6.0;
        let phase = r.unit() * 6.28;
        let level = z[((cy as i32).min(h - 1) * w + (cx as i32).min(w - 1)) as usize];
        for y in (cy - reach).floor() as i32..=(cy + reach) as i32 {
            for x in (cx - reach).floor() as i32..=(cx + reach) as i32 {
                let (dx, dy) = (x as f32 + 0.5 - cx, y as f32 + 0.5 - cy);
                let mut d = dx.hypot(dy) / size;
                if d * size > reach {
                    continue;
                }
                let i = (y.rem_euclid(h) * w + x.rem_euclid(w)) as usize;
                if size > 6.0 {
                    d *= 1.0 + (noise(seed + n, dx / size * 2.0 + 9.0, dy / size * 2.0 + 9.0) - 0.5) * 0.22;
                }
                if d < 1.0 {
                    // a bowl; what was there before is gone
                    let mut bowl = (d * d - 1.0) * depth;
                    if size > largest * 0.55 {
                        // a flat floor with a hill in the middle
                        bowl = bowl.max(-depth * 0.72) + depth * 0.30 * (1.0 - d * 4.0).max(0.0);
                    }
                    let keep = smooth(0.75, 1.0, d) * 0.6 + old * 0.3;
                    z[i] = level + (z[i] - level) * keep.min(1.0) + bowl + depth * 0.25;
                } else if d < 2.3 {
                    let t = (2.3 - d) / 1.3;
                    z[i] += depth * 0.25 * t * t * t;
                }
                if fresh && size > 3.0 {
                    let a = (dy.atan2(dx) * rays + phase).sin() * 0.5 + 0.5;
                    let t = (1.0 - d / 5.0).max(0.0);
                    dust[i] = dust[i].max(t * t * (0.35 + 0.65 * a * a));
                }
            }
        }
    }
    let out: Vec<Rgba> = if show == 1 {
        let (lo, hi) = z.iter().fold((f32::MAX, f32::MIN), |a, v| (a.0.min(*v), a.1.max(*v)));
        let k = 255.0 / (hi - lo).max(1e-6);
        z.iter().map(|v| { let q = (v - lo) * k; [q, q, q, 255.0] }).collect()
    } else {
        z.iter_mut().for_each(|v| *v *= steep);
        let l = relief(&z, w, h, turn, true);
        l.iter()
            .enumerate()
            .map(|(i, l)| {
                let (x, y) = (i as i32 % w, i as i32 / w);
                let t = smooth(0.2, 0.8, ground(x, y)[0] * 0.35 + 0.5) + dust[i] * 0.8;
                let g = (unit(hash(seed, x, y)) - 0.5) * 0.10 * rough;
                lit(blend(one, two, t.min(1.0)), (l * 1.05 + g).max(0.0) + dust[i] * 0.15)
            })
            .collect()
    };
    Ok(to_bitmap(w, h, &out).into())
}
