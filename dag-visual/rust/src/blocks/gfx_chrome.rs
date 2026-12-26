//! Chrome: polished metal that mirrors a sky and a horizon, or a picture.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let bright = c.item(0) == 1;
    let metal = c.item(1);
    let width = c.float(2).max(1.0);
    let round = c.float(3) * 0.01;
    let ripple = c.float(4) * 0.01;
    let contrast = c.float(5) * 0.01;
    let own = c.pixel(6);
    let mask = shape_of(src, bright);
    let z = dome(&mask, w, h, width, round);
    let mirror = list.get(1).map(|b| (to_floats(&visible(b)), b.w, b.h));
    let tint: [f32; 3] = match metal {
        0 => [1.0, 1.0, 1.02],
        1 => [1.0, 0.80, 0.38],
        2 => [1.0, 0.62, 0.45],
        3 => [0.62, 0.76, 1.0],
        _ => [own.r, own.g, own.b].map(|v| v as f32 / 255.0),
    };
    // what a mirror shows when it looks up (1), at the horizon (0) and down (-1)
    let world = |t: f32| -> f32 {
        const L: [(f32, f32); 8] = [(-1.0, 0.78), (-0.45, 0.46), (-0.05, 0.13), (0.03, 0.16), (0.09, 1.0), (0.30, 0.93), (0.62, 0.55), (1.0, 0.34)];
        let i = L.iter().rposition(|q| t >= q.0).unwrap_or(0).min(L.len() - 2);
        let f = ((t - L[i].0) / (L[i + 1].0 - L[i].0)).clamp(0.0, 1.0);
        L[i].1 + (L[i + 1].1 - L[i].1) * f * f * (3.0 - 2.0 * f)
    };
    let mut out = Vec::with_capacity(src.px.len());
    let at = |x: i32, y: i32| z[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize];
    for y in 0..h {
        for x in 0..w {
            let m = mask[(y * w + x) as usize];
            if m <= 0.0 {
                out.push([0.0; 4]);
                continue;
            }
            let (fx, fy) = (x as f32, y as f32);
            let wave = |s: i32| (noise(s, fx * 0.018, fy * 0.018) + noise(s + 1, fx * 0.045, fy * 0.045) * 0.5 - 0.75) * ripple * 0.8;
            let nx = (at(x - 1, y) - at(x + 1, y)) * 0.5 + if ripple > 0.0 { wave(11) } else { 0.0 };
            let ny = (at(x, y - 1) - at(x, y + 1)) * 0.5 + if ripple > 0.0 { wave(21) } else { 0.0 };
            let l = (1.0 + nx * nx + ny * ny).sqrt();
            let (nx, ny, nz) = (nx / l, ny / l, 1.0 / l);
            // the direction in which the metal looks, seen from straight ahead
            let (rx, ry) = (2.0 * nz * nx, 2.0 * nz * ny);
            let place = -ry + (0.5 - fy / h as f32) * 0.9;
            let q = match &mirror {
                Some((b, bw, bh)) => {
                    let (u, v) = (0.5 + rx * 0.5 + (fx / w as f32 - 0.5) * 0.4, 0.5 + ry * 0.5 + (fy / h as f32 - 0.5) * 0.4);
                    let p = sample(b, *bw, *bh, u * *bw as f32, v * *bh as f32);
                    [p[0] / 255.0, p[1] / 255.0, p[2] / 255.0]
                }
                None => {
                    let v = world(place);
                    // the sky is a little blue and the ground a little brown
                    if place > 0.03 { [v * 0.93, v * 0.98, v * 1.05] } else { [v * 1.06, v, v * 0.93] }
                }
            };
            // a lamp at the upper left
            let shine = ((-nx * 0.45 - ny * 0.62 + nz * 0.64).max(0.0)).powi(60) * 0.9;
            let edge = (1.0 - nz).powi(3) * 0.25;
            let f = |k: usize| {
                let v = ((q[k] - 0.5) * (0.4 + contrast * 0.8) + 0.5).clamp(0.0, 1.0);
                // a coloured metal colours what it mirrors, most of all the dark parts
                let v = v * (tint[k] + (1.0 - tint[k]) * v * v * 0.55) + shine + edge * tint[k];
                (v * 255.0).clamp(0.0, 255.0) * m
            };
            out.push([f(0), f(1), f(2), 255.0 * m]);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
