//! Chain Mail: metal rings, each linked with four others.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, given) = canvas(c)?;
    let size = c.float(2).max(6.0);
    let wire = c.float(3) * 0.01 * 0.5;
    let metal = color(c, 4);
    let back = color(c, 5);
    let wear = c.float(6) * 0.01;
    let turn = c.float(7).to_radians();
    let seed = c.int(8);
    let px = given.as_ref().map(|b| {
        let mut p = to_floats(b);
        soften(&mut p, w, h, size * 0.25);
        p
    });
    let (ls, lk) = turn.sin_cos();
    let (lx, ly) = (ls * 0.62, -lk * 0.62);
    // in ring radii: the distance between rings in a row and between rows
    let r = size * 0.5;
    let (dx, dy) = (1.62f32, 0.82f32);
    let near = ((1.0 - wire * 2.7).max(0.0).powi(2), (1.0 + wire * 0.7).powi(2));
    let spots = coarse(w, h, 3, |x, y| [smooth(0.45, 0.8, noise(seed + 2, x * 0.02, y * 0.02) * 0.6 + noise(seed + 3, x * 0.12, y * 0.12) * 0.5)]);
    let look = |x: f32, y: f32| -> Rgba {
        let (u, v) = (x / r, y / r);
        let row = (v / dy).floor() as i32;
        let mut best = (-9.0f32, 0.0f32, 0.0f32, 0.0f32, 0i32, 0i32);
        let mut shade = 0.0f32;
        for j in row - 1..=row + 2 {
            let odd = j & 1;
            let shift = odd as f32 * 0.5 * dx;
            let i0 = ((u - shift) / dx).floor() as i32;
            for i in i0 - 1..=i0 + 2 {
                let (a, b) = (u - shift - i as f32 * dx, v - j as f32 * dy);
                // rings are seen a little from the side, rows leaning in turn to the left and to the right
                let a2 = a * 1.06;
                let far = a2 * a2 + b * b;
                if far < near.0 || far > near.1 {
                    continue;
                }
                let q = a2.hypot(b);
                let d = (q - (1.0 - wire)) / wire;
                if d.abs() < 1.7 {
                    let lean = if odd == 1 { 0.42 } else { -0.42 };
                    let z = a * lean;
                    if d.abs() < 1.0 {
                        let up = (1.0 - d * d).sqrt();
                        let z = z + up * wire;
                        if z > best.0 {
                            best = (z, d * a2 / q.max(0.01), d * b / q.max(0.01), up, i, j);
                        }
                    }
                    shade = shade.max((1.7 - d.abs()) / 0.7 * (z + 1.0) * 0.4);
                }
            }
        }
        if best.0 < -8.0 {
            let s = 1.0 - shade.clamp(0.0, 0.7);
            return [back[0] * s, back[1] * s, back[2] * s, back[3]];
        }
        let (_, nx, ny, nz, i, j) = best;
        let base = match &px {
            Some(p) => sample(p, w, h, (i as f32 * dx + (j & 1) as f32 * 0.5 * dx) * r, j as f32 * dy * r),
            None => metal,
        };
        let q = hash(seed, i, j);
        // a round wire: a broad light, a sharp one and a weak one from the other side
        let t = nx * lx + ny * ly + nz * 0.78;
        let mut l = 0.22 + 0.75 * t.max(0.0) + 0.22 * (-(nx * lx + ny * ly)).max(0.0);
        l *= 0.86 + 0.25 * (best.0 / 0.5 + 0.5).clamp(0.0, 1.0);
        l *= 1.0 - wear * 0.45 * unit(q);
        let rust = wear * spots((x as i32).min(w - 1), (y as i32).min(h - 1))[0] * 0.8;
        let p = blend(base, [122.0, 66.0, 34.0, 255.0].map(|v| v * base[3] / 255.0), rust.min(1.0));
        let p = lit(p, l);
        blend(p, [p[3]; 4], (t.max(0.0).powi(22) * 0.85 * (1.0 - rust)).min(1.0))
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
