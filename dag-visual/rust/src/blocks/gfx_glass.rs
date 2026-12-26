//! Textured Glass: the picture seen through ribbed, moulded, hammered, old or frosted glass.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let kind = c.item(0);
    let size = c.float(1).max(3.0);
    let strength = c.float(2) * 0.01;
    let shine = c.float(3) * 0.01;
    let turn = c.float(4).to_radians();
    let seed = c.int(5);
    let px = to_floats(src);
    let (s, k) = turn.sin_cos();
    let mut cells = Cells::new(seed, 256, 256, 0.9);
    let wave = |x: f32, y: f32| layers(seed, x, y, 4096, 4096, 3, 0.4);
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (fx, fy) = (x as f32 - w as f32 * 0.5, y as f32 - h as f32 * 0.5);
            let (u, v) = ((fx * k + fy * s) / size, (fy * k - fx * s) / size);
            // the slope of the glass at this place, in the turned directions
            let (a, b, dull) = match kind {
                0 => {
                    let t = u - u.floor() - 0.5;
                    (t * 1.8, 0.0, 0.0)
                }
                1 => {
                    let (t, q) = (u - u.floor() - 0.5, v - v.floor() - 0.5);
                    let rim = |t: f32| t * 0.55 + t.signum() * (t.abs() * 2.0).powi(8) * 1.1;
                    (rim(t), rim(q), smooth(0.47, 0.5, t.abs().max(q.abs())) * 0.45)
                }
                2 => {
                    let q = cells.at(u + 128.0, v + 128.0);
                    let e = smooth(0.0, 0.25, q.round);
                    (-q.to.0 * 1.5 * e, -q.to.1 * 1.5 * e, 0.0)
                }
                3 => {
                    let e = 0.02;
                    let z = wave(u * 0.35, v * 0.35);
                    ((wave(u * 0.35 + e, v * 0.35) - z) / e * 0.12, (wave(u * 0.35, v * 0.35 + e) - z) / e * 0.12, 0.0)
                }
                _ => {
                    let e = 0.03;
                    let z = wave(u, v);
                    ((wave(u + e, v) - z) / e * 0.14, (wave(u, v + e) - z) / e * 0.14, 0.04)
                }
            };
            let (gx, gy) = (a * k - b * s, a * s + b * k);
            let reach = strength * size;
            let p = if kind == 4 {
                // a rough surface scatters what comes through
                let mut sum = [0.0f32; 4];
                for n in 0..12 {
                    let r = hash(seed + n, x, y);
                    let (rx, ry) = ((r & 0xffff) as f32 / 65535.0 - 0.5, (r >> 16) as f32 / 65535.0 - 0.5);
                    let q = sample(&px, w, h, x as f32 + (gx + rx * 1.5) * reach, y as f32 + (gy + ry * 1.5) * reach);
                    (0..4).for_each(|i| sum[i] += q[i] / 12.0);
                }
                sum
            } else {
                sample(&px, w, h, x as f32 + gx * reach, y as f32 + gy * reach)
            };
            let bright = -(gx * 0.7 + gy * 0.7);
            let glint = (bright * 1.25 - 0.55).max(0.0);
            out.push(lit(p, (1.0 + shine * (bright * 0.22 + glint * 1.5) - dull * shine.min(1.0)).max(0.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
