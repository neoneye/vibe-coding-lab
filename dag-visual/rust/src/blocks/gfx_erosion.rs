//! Erosion: rain runs down a landscape, carries soil away and leaves it where the water slows down.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, given) = canvas(c)?;
    let drops = (c.float(2) * 1000.0) as i32;
    let cut = c.float(3) * 0.01;
    let settle = c.float(4) * 0.01;
    let keep = c.float(5) * 0.01;
    let show = c.item(6);
    let turn = c.float(7);
    let seed = c.int(8);
    let wu = w as usize;
    // heights are 0 to 1, and slopes are as if the picture were 512 pixels wide
    let k = w.max(h) as f32 / 512.0;
    let mut z: Vec<f32> = match &given {
        Some(b) => {
            let mut t: Vec<[f32; 1]> = b.px.iter().map(|p| [light(*p)]).collect();
            // steps of one shade would guide the water
            soften(&mut t, w, h, 1.2 + k);
            t.iter().map(|v| v[0]).collect()
        }
        None => {
            let f = coarse(w, h, 2, |x, y| [layers(seed, x / (170.0 * k), y / (170.0 * k), 512, 512, 7, 0.5)]);
            (0..w * h).map(|i| (f(i % w, i / w)[0] * 0.42 + 0.5).clamp(0.0, 1.0)).collect()
        }
    };
    let steep = 512.0 * 0.12 * k.max(0.3) / k;
    let mut wet = vec![0.0f32; if show == 2 { z.len() } else { 0 }];
    if w >= 8 && h >= 8 {
        let mut r = Rng::new(seed);
        // a drop digs in a small round spot, so it doesn't leave thin scratches
        let rad = 2i32;
        let spot: Vec<(i32, i32, f32)> = {
            let mut s: Vec<(i32, i32, f32)> = (-rad..=rad).flat_map(|j| (-rad..=rad).map(move |i| (i, j, (2.6 - (i as f32).hypot(j as f32)).max(0.0)))).filter(|q| q.2 > 0.0).collect();
            let all: f32 = s.iter().map(|q| q.2).sum();
            s.iter_mut().for_each(|q| q.2 /= all);
            s
        };
        let steps = (40.0 * k.sqrt()).clamp(24.0, 110.0) as i32;
        for _ in 0..drops {
            let (mut x, mut y) = (r.unit() * (w - 2) as f32, r.unit() * (h - 2) as f32);
            let (mut dx, mut dy, mut speed, mut water, mut load) = (0.0f32, 0.0f32, 1.0f32, 1.0f32, 0.0f32);
            for _ in 0..steps {
                let (xi, yi) = (x as usize, y as usize);
                let (u, v) = (x - xi as f32, y - yi as f32);
                let i = yi * wu + xi;
                let (a, b, c2, d) = (z[i], z[i + 1], z[i + wu], z[i + wu + 1]);
                let (gx, gy) = ((b - a) * (1.0 - v) + (d - c2) * v, (c2 - a) * (1.0 - u) + (d - b) * u);
                let old = a * (1.0 - u) * (1.0 - v) + b * u * (1.0 - v) + c2 * (1.0 - u) * v + d * u * v;
                dx = dx * keep - gx * steep * (1.0 - keep);
                dy = dy * keep - gy * steep * (1.0 - keep);
                let l = dx.hypot(dy);
                if l < 1e-6 {
                    let a = r.unit() * std::f32::consts::TAU;
                    (dx, dy) = (a.cos(), a.sin());
                } else {
                    dx /= l;
                    dy /= l;
                }
                (x, y) = (x + dx, y + dy);
                if !(x >= 0.0 && y >= 0.0 && x < (w - 1) as f32 && y < (h - 1) as f32) {
                    break;
                }
                let j = y as usize * wu + x as usize;
                let (p, q) = (x.fract(), y.fract());
                let new = z[j] * (1.0 - p) * (1.0 - q) + z[j + 1] * p * (1.0 - q) + z[j + wu] * (1.0 - p) * q + z[j + wu + 1] * p * q;
                let fall = (new - old) * steep;
                let room = (-fall).max(0.008) * speed * water * 4.0;
                if show == 2 {
                    wet[i] += water;
                }
                if load > room || fall > 0.0 {
                    // too much to carry, or a hollow that has to be filled first
                    let put = if fall > 0.0 { fall.min(load) } else { (load - room) * 0.3 * settle };
                    load -= put;
                    let put = put / steep;
                    z[i] += put * (1.0 - u) * (1.0 - v);
                    z[i + 1] += put * u * (1.0 - v);
                    z[i + wu] += put * (1.0 - u) * v;
                    z[i + wu + 1] += put * u * v;
                } else {
                    let take = ((room - load) * 0.35 * cut).min(-fall);
                    for (a, b, k) in &spot {
                        let (px, py) = (xi as i32 + a, yi as i32 + b);
                        if px >= 0 && py >= 0 && px < w && py < h {
                            let n = (py * w + px) as usize;
                            let t = (take * k / steep).min(z[n]);
                            z[n] -= t;
                            load += t * steep;
                        }
                    }
                }
                speed = (speed * speed - fall * 4.0).max(0.0).sqrt().min(3.0);
                water *= 0.985;
            }
        }
    }
    let gray = |v: f32| { let q = v.clamp(0.0, 1.0) * 255.0; [q, q, q, 255.0] };
    let out: Vec<Rgba> = match show {
        0 => z.iter().map(|v| gray(*v)).collect(),
        1 => {
            let t: Vec<f32> = z.iter().map(|v| v * w.max(h) as f32 * 0.32).collect();
            let l = relief(&t, w, h, turn, false);
            z.iter().zip(&l).map(|(v, l)| {
                let base = blend([128.0, 104.0, 78.0, 255.0], [236.0, 226.0, 208.0, 255.0], v.clamp(0.0, 1.0));
                lit(base, 0.15 + l * 0.95)
            }).collect()
        }
        _ => {
            let mut t: Vec<[f32; 1]> = wet.iter().map(|v| [*v]).collect();
            soften(&mut t, w, h, 0.6);
            let k = drops.max(1) as f32 * 30.0 / z.len() as f32;
            t.iter().map(|v| gray(((v[0] / k - 0.8).max(0.0) * 0.45).sqrt() * 0.7)).collect()
        }
    };
    Ok(to_bitmap(w, h, &out).into())
}
