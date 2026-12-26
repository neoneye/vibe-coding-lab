//! Caustics: the net of light on the floor of a pool. Every ray is bent by the waves and lands somewhere else.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, given) = canvas(c)?;
    let long = c.float(2).max(8.0);
    let depth = c.float(3) * 0.01;
    let detail = c.float(4) * 0.01;
    let time = c.float(5) * 0.01;
    let strength = c.float(6) * 0.01;
    let rainbow = c.float(7) * 0.01;
    let (floor, shine) = (color(c, 8), color(c, 9));
    let seed = c.int(10);
    let tau = std::f32::consts::TAU;
    // waves in all directions; short ones run slower, as on real water
    let mut r = Rng::new(seed);
    let waves: Vec<(f32, f32, f32, f32)> = (0..22)
        .map(|i| {
            let t = i as f32 / 21.0;
            let k = tau / long * (0.6 + t * (1.0 + detail * 2.4));
            let a = r.unit() * tau;
            let size = (0.9 - t * 0.55) / k / 22f32.sqrt();
            (k * a.cos(), k * a.sin(), r.unit() * tau + time * tau * (k * long / tau).sqrt() * 2.0, size)
        })
        .collect();
    let slope = coarse(w + 64, h + 64, 3, |x, y| {
        let (x, y) = (x - 32.0, y - 32.0);
        let (mut gx, mut gy) = (0.0, 0.0);
        for (a, b, p, s) in &waves {
            let q = (a * x + b * y + p).cos() * s;
            gx += a * q;
            gy += b * q;
        }
        [gx, gy]
    });
    let push = depth * long * 0.42;
    let mut sum = vec![[0.0f32; 3]; (w * h) as usize];
    // four rays for each pixel, also from a little outside
    let m = 32;
    let colors: &[(usize, f32)] = if rainbow > 0.0 { &[(0, -1.0), (1, 0.0), (2, 1.0)] } else { &[(3, 0.0)] };
    for j in -m * 2..(h + m) * 2 {
        for i in -m * 2..(w + m) * 2 {
            let (x, y) = (i as f32 * 0.5 + 0.25, j as f32 * 0.5 + 0.25);
            let (xi, yi) = ((x + 32.0).clamp(0.0, (w + 63) as f32) as i32, (y + 32.0).clamp(0.0, (h + 63) as f32) as i32);
            let g = slope(xi, yi);
            for (k, side) in colors {
                let t = push * (1.0 + side * rainbow * 0.12);
                let (u, v) = (x - g[0] * t - 0.5, y - g[1] * t - 0.5);
                if u < 0.0 || v < 0.0 || u >= (w - 1) as f32 || v >= (h - 1) as f32 {
                    continue;
                }
                let (a, b) = (u as usize, v as usize);
                let (p, q) = (u - a as f32, v - b as f32);
                let n = b * w as usize + a;
                for (o, e) in [(n, (1.0 - p) * (1.0 - q)), (n + 1, p * (1.0 - q)), (n + w as usize, (1.0 - p) * q), (n + w as usize + 1, p * q)] {
                    if *k == 3 {
                        sum[o][0] += e;
                    } else {
                        sum[o][*k] += e;
                    }
                }
            }
        }
    }
    // the outermost pixels got only part of their light
    for i in 0..(w * h) {
        let (x, y) = (i % w, i / w);
        if x == 0 || y == 0 || x == w - 1 || y == h - 1 {
            let n = (y.clamp(1, (h - 2).max(0)) .min(h - 1) * w + x.clamp(1, (w - 2).max(0)).min(w - 1)) as usize;
            sum[i as usize] = sum[n];
        }
    }
    soften(&mut sum, w, h, 0.7);
    let below = given.as_ref().map(|b| to_floats(b));
    let mut out = Vec::with_capacity(sum.len());
    for (i, s) in sum.iter().enumerate() {
        let s = if rainbow > 0.0 { *s } else { [s[0]; 3] };
        // the picture lies on the floor and is seen through the same waves
        let base = match &below {
            Some(b) => {
                let (x, y) = (i as i32 % w, i as i32 / w);
                let g = slope(x + 32, y + 32);
                sample(b, w, h, x as f32 + g[0] * push * 0.10, y as f32 + g[1] * push * 0.10)
            }
            None => floor,
        };
        let mut p = base;
        for k in 0..3 {
            let l = s[k] * 0.25;
            // light adds up without limit; a picture has one
            let l = 1.0 + (l - 1.0) * strength;
            p[k] = if l <= 1.0 { base[k] * (0.55 + 0.45 * l.max(0.0)) } else {
                let t = 1.0 - 1.0 / (1.0 + (l - 1.0) * 0.55);
                base[k] + (shine[k].max(base[k]) * base[3] / 255.0 - base[k]) * t * shine[3] / 255.0
            };
        }
        out.push(p);
    }
    Ok(to_bitmap(w, h, &out).into())
}
