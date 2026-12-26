//! Galaxy: a disc of stars with spiral arms, dust and pink clouds, seen from any side.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let arms = c.int(2).clamp(1, 8);
    let wind = c.float(3) * 0.01;
    let loose = c.float(4) * 0.01;
    let core = c.float(5) * 0.01;
    let tilt = c.float(6).to_radians();
    let turn = c.float(7).to_radians();
    let zoom = c.float(8) * 0.01;
    let dust = c.float(9) * 0.01;
    let far = c.float(10) * 0.01;
    let (middle, outer, back) = (color(c, 11), color(c, 12), color(c, 13));
    let seed = c.int(14);
    let tau = std::f32::consts::TAU;
    let size = w.min(h) as f32 * 0.46 * zoom;
    let (st, ct) = tilt.sin_cos();
    let (sr, cr) = turn.sin_cos();
    let (mx, my) = (w as f32 * 0.5, h as f32 * 0.5);
    let n = (w * h) as usize;
    let mut sum = vec![[0.0f32; 3]; n];
    let mut dark = vec![[0.0f32; 1]; n];
    let mut r = Rng::new(seed);
    let phase = r.unit() * tau;
    let put = |x: f32, y: f32, z: f32| {
        let (u, v) = (x, y * ct - z * st);
        (mx + (u * cr - v * sr) * size, my + (u * sr + v * cr) * size)
    };
    let add = |x: f32, y: f32, c: [f32; 3], sum: &mut [[f32; 3]]| {
        let (x, y) = (x - 0.5, y - 0.5);
        if x < 0.0 || y < 0.0 || x >= (w - 1) as f32 || y >= (h - 1) as f32 {
            return;
        }
        let (i, j) = (x as usize, y as usize);
        let (p, q) = (x - i as f32, y - j as f32);
        let k = j * w as usize + i;
        for (o, e) in [(k, (1.0 - p) * (1.0 - q)), (k + 1, p * (1.0 - q)), (k + w as usize, (1.0 - p) * q), (k + w as usize + 1, p * q)] {
            (0..3).for_each(|m| sum[o][m] += c[m] * e);
        }
    };
    let gauss = |r: &mut Rng| r.unit() + r.unit() + r.unit() + r.unit() - 2.0;
    let area = size * size;
    let stars = (area * 3.0).clamp(20_000.0, 900_000.0) as i32;
    let share = area * 9.0 / stars as f32;
    let warm = [middle[0], middle[1], middle[2]].map(|v| v / 255.0);
    let cold = [outer[0], outer[1], outer[2]].map(|v| v / 255.0);
    // an arm turns by the same angle whenever the distance grows by the same factor
    let arm = |d: f32, r: &mut Rng| (r.below(arms) as f32 / arms as f32) * tau + phase + (d.max(0.03) / 0.03).ln() * wind * 2.6;
    for i in 0..stars {
        let kind = r.unit();
        if kind < 0.34 {
            // the bulge: old, yellow stars in a ball
            let d = 0.28 * core * (-(1.0 - r.unit()).max(1e-5).ln()).powf(1.5) * 0.45;
            let (a, z) = (r.unit() * tau, r.unit() * 2.0 - 1.0);
            let q = (1.0 - z * z).sqrt();
            let (x, y) = put(d * q * a.cos(), d * q * a.sin(), d * z * 0.7);
            let k = share * 0.013;
            add(x, y, warm.map(|v| v * k), &mut sum);
        } else {
            let d = (-(1.0 - r.unit() * 0.985).ln()) * 0.27 + 0.02;
            let in_arm = kind > 0.52;
            let a = if in_arm { arm(d, &mut r) + gauss(&mut r) * (0.12 + loose * 0.75) } else { r.unit() * tau };
            // clumps, since stars are born in groups
            let g = (noise(seed + 7, d * a.cos() * 16.0, d * a.sin() * 16.0) * 1.6 - 0.2).clamp(0.05, 1.6);
            let (x, y) = put(d * a.cos(), d * a.sin(), gauss(&mut r) * 0.012);
            let t = smooth(0.08, 0.62, d);
            let big = if i % 37 == 0 { 7.0 } else { 1.0 };
            let k = share * if in_arm { 0.105 * g } else { 0.026 } * big * (0.22 + 0.78 * smooth(0.0, 0.42, d));
            let mut p = blend(warm, cold, t);
            if in_arm && i % 11 == 0 && g > 0.8 {
                // glowing gas around young stars
                p = [1.0, 0.32, 0.45];
            }
            add(x, y, p.map(|v| v * k), &mut sum);
        }
    }
    if dust > 0.0 {
        // dark lanes along the inner side of the arms
        for _ in 0..stars / 3 {
            let d = r.unit().sqrt() * 0.8 + 0.05;
            let a = arm(d, &mut r) - 0.32 + gauss(&mut r) * 0.2;
            let (gx, gy) = (d * a.cos(), d * a.sin());
            // torn into threads
            let g = noise(seed + 9, gx * 34.0, gy * 34.0) * 0.5 + noise(seed + 10, gx * 90.0, gy * 90.0) * 0.5;
            let (x, y) = put(d * a.cos(), d * a.sin(), 0.0);
            let (i, j) = (x as i32, y as i32);
            if g > 0.35 && x >= 0.0 && y >= 0.0 && i < w && j < h {
                dark[(j * w + i) as usize][0] += share * 0.26 * (g - 0.35) * smooth(0.04, 0.2, d) * (1.1 - d);
            }
        }
        soften(&mut dark, w, h, size * 0.004 + 0.6);
    }
    // the light of all the stars that are too faint to be seen one by one
    let mut glow = sum.clone();
    soften(&mut glow, w, h, size * 0.02 + 0.7);
    let mut wide = glow.clone();
    soften(&mut wide, w, h, size * 0.09);
    let mut sky = vec![[0.0f32; 3]; n];
    let count = (w * h) as f32 * 0.0022 * far;
    for _ in 0..count as i32 {
        let (x, y) = (r.unit() * w as f32, r.unit() * h as f32);
        let l = 0.08 / (r.unit() + 0.05);
        let t = r.unit();
        let q = [0.8 + 0.3 * t, 0.9, 1.15 - 0.3 * t].map(|v| v * l);
        add(x, y, q, &mut sky);
        if l > 0.9 {
            for (a, b) in [(1.0, 0.0), (-1.0, 0.0), (0.0, 1.0), (0.0, -1.0)] {
                add(x + a, y + b, q.map(|v| v * 0.35), &mut sky);
            }
        }
    }
    let mut out = Vec::with_capacity(n);
    for i in 0..n {
        let block = (-dark[i][0] * dust * 1.6).exp();
        let f = |k: usize| {
            let v = (sum[i][k] * 0.30 + glow[i][k] * 0.62 + wide[i][k] * 0.30) * block + sky[i][k];
            // bright places don't lose their colour at once
            1.0 - (-v * 1.7).exp()
        };
        let q = [f(0), f(1), f(2)];
        let m = q[0].max(q[1]).max(q[2]);
        out.push(over([q[0] * 255.0, q[1] * 255.0, q[2] * 255.0, m * 255.0], back));
    }
    Ok(to_bitmap(w, h, &out).into())
}
