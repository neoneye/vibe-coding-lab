//! Scales: rows that overlap, like those of a fish, a dragon or a roof.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, given) = canvas(c)?;
    let size = c.float(2).max(4.0);
    let shape = c.item(3);
    let depth = c.float(4) * 0.01;
    let shine = c.float(5) * 0.01;
    let vary = c.float(6) * 0.01;
    let (one, two) = (color(c, 7), color(c, 8));
    let turn = c.float(9).to_radians();
    let seed = c.int(10);
    let (s, k) = turn.sin_cos();
    let px = given.as_ref().map(|b| {
        let mut p = to_floats(b);
        soften(&mut p, w, h, size * 0.2);
        p
    });
    // how far down a scale reaches, and how far apart the rows are
    let (long, rows) = match shape {
        1 => (0.72f32, 0.5f32),
        2 => (0.86, 0.72),
        3 => (0.62, 0.5),
        _ => (0.5, 0.5),
    };
    let bottom = |x: f32| -> f32 {
        // x is -0.5 to 0.5 across the scale
        let a = x.abs() * 2.0;
        match shape {
            1 => long * (1.0 - a.powf(1.5)),
            2 => long * (1.0 - 0.05 * a) - (a - 0.92).max(0.0) * 1.2,
            3 => long * (1.0 - a),
            _ => long * (1.0 - a * a).max(0.0).sqrt(),
        }
    };
    let table: Vec<f32> = (0..=513).map(|i| bottom(i as f32 / 1024.0)).collect();
    let bottom = |x: f32| {
        let t = x.abs() * 1024.0;
        let i = (t as usize).min(512);
        table[i] + (table[i + 1] - table[i]) * (t - i as f32)
    };
    let look = |x: f32, y: f32| -> Rgba {
        let (dx, dy) = (x - w as f32 * 0.5, y - h as f32 * 0.5);
        let (u, v) = ((dx * k + dy * s) / size, (dy * k - dx * s) / size);
        // the upper rows lie on the lower ones
        let mut j = ((v - long) / rows).floor() as i32;
        loop {
            let shift = if j & 1 == 0 { 0.0 } else { 0.5 };
            let i = (u - shift).round();
            let a = u - shift - i;
            let top = j as f32 * rows;
            let e = top + bottom(a) - v;
            if e >= 0.0 {
                let (i, q) = (i as i32, hash(seed, i as i32, j));
                let base = match &px {
                    Some(p) => {
                        let (cx, cy) = ((i as f32 + shift) * size, (top + long * 0.6) * size);
                        sample(p, w, h, w as f32 * 0.5 + cx * k - cy * s, h as f32 * 0.5 + cx * s + cy * k)
                    }
                    None => {
                        // the colour changes slowly over the skin, and a little from scale to scale
                        let t = noise(seed + 1, i as f32 * 0.16, j as f32 * 0.09);
                        blend(one, two, smooth(0.25, 0.75, t + (unit(q) - 0.5) * 0.5 * vary))
                    }
                };
                let mut l = 1.0 + (unit(mix32(q)) - 0.5) * 0.45 * vary;
                let down = ((v - top) / long).clamp(-0.6, 1.0);
                // bulges, and lies in the shadow of the row above
                let above = (e / long).min(1.0);
                l += depth * (0.35 * down - 0.30 + (1.0 - (a * 2.0).powi(2)) * 0.12);
                l -= depth * 0.5 * (1.0 - ((v - top + 0.04) / 0.22).clamp(0.0, 1.0)) * 0.6;
                let rim = (e * size).min(size);
                if rim < size * 0.09 {
                    l += depth * 0.35 * (1.0 - rim / (size * 0.09)) * (1.0 - shine);
                }
                if shape == 1 || shape == 3 {
                    // a ridge down the middle
                    l += depth * 0.3 * (0.10 - a.abs()).max(0.0) * 10.0 * if a < 0.0 { 1.0 } else { 0.2 };
                }
                let mut p = lit(base, l.max(0.0));
                if shine > 0.0 {
                    let g = (1.0 - ((a + 0.13) / 0.24).powi(2)).max(0.0) * (1.0 - ((above - 0.42) / 0.26).powi(2)).max(0.0);
                    p = blend(p, [p[3]; 4], (g * shine * 0.65).min(1.0));
                    // like a thin film: the colour depends on the place on the scale
                    let f = |n: f32| 1.0 + shine * 0.35 * ((down * 3.0 + a * 2.0 + n) * 2.1).sin();
                    p = [(p[0] * f(0.0)).clamp(0.0, p[3]), (p[1] * f(1.0)).clamp(0.0, p[3]), (p[2] * f(2.0)).clamp(0.0, p[3]), p[3]];
                }
                return p;
            }
            j += 1;
        }
    };
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let mut t = [0.0f32; 4];
            for (a, b) in [(0.375, 0.125), (0.875, 0.375), (0.625, 0.875), (0.125, 0.625)] {
                let q = look(x as f32 + a, y as f32 + b);
                (0..4).for_each(|n| t[n] += q[n] * 0.25);
            }
            out.push(t);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
