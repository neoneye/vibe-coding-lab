//! Lens Blur: what lies out of focus. Every point becomes a small disc in the shape of the aperture.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let radius = c.float(0).clamp(0.0, 80.0);
    let blades = [0, 3, 4, 5, 6, 8][c.item(1).min(5)];
    let turn = c.float(2).to_radians();
    let shine = c.float(3) * 0.01;
    let limit = c.float(4) * 0.01;
    let ring = c.float(5) * 0.01;
    if radius < 0.5 {
        return Ok(src.clone().into());
    }
    // the aperture as spans, one for each row
    let r = radius.ceil() as i32;
    let span = |scale: f32| -> Vec<(i32, i32, i32)> {
        let q = radius * scale;
        (-r..=r)
            .filter_map(|dy| {
                let inside = |dx: i32| {
                    let (x, y) = (dx as f32, dy as f32);
                    if blades == 0 {
                        return x.hypot(y) <= q + 0.3;
                    }
                    let step = std::f32::consts::TAU / blades as f32;
                    let a = (y.atan2(x) - turn).rem_euclid(step) - step * 0.5;
                    // the same area as the round one
                    let size = q * (step / step.sin()).sqrt() * (step * 0.5).cos();
                    x.hypot(y) * a.cos() <= size + 0.3
                };
                let wide = r * 2;
                let from = (-wide..=wide).find(|&x| inside(x))?;
                let to = (-wide..=wide).rev().find(|&x| inside(x))?;
                Some((dy, from, to))
            })
            .collect()
    };
    let full = span(1.0);
    let hole = if ring > 0.01 { span(0.8) } else { Vec::new() };
    let area = |s: &[(i32, i32, i32)]| s.iter().map(|q| (q.2 - q.1 + 1) as f32).sum::<f32>();
    let hollow = ring * 0.75;
    let norm = 1.0 / (area(&full) - hollow * area(&hole));
    // light adds up in a lens, bytes don't, so they are squared first. Whole numbers may overflow in the running
    // sums without harm, because only differences are used.
    let row = w as usize + 1;
    let mut sums = vec![[0u32; 4]; row * h as usize];
    for y in 0..h as usize {
        let mut s = [0u32; 4];
        for x in 0..w as usize {
            let p = premultiply(src.px[y * w as usize + x]);
            let m = p[0].max(p[1]).max(p[2]) / 255.0;
            let k = 1.0 + shine * 12.0 * smooth(limit - 0.06, limit + 0.1, m) * m * m;
            for i in 0..3 {
                s[i] = s[i].wrapping_add((p[i] * p[i] * k) as u32);
            }
            s[3] = s[3].wrapping_add((p[3] * 255.0) as u32);
            sums[y * row + x + 1] = s;
        }
    }
    // beyond the border the last pixel goes on
    let part = |s: &[[u32; 4]], from: i32, to: i32| -> [f32; 4] {
        let (a, b) = (from.clamp(0, w), (to + 1).clamp(0, w));
        let mut v: [f32; 4] = std::array::from_fn(|i| s[b as usize][i].wrapping_sub(s[a as usize][i]) as f32);
        let (left, right) = ((-from).clamp(0, to - from + 1), (to + 1 - w).clamp(0, to - from + 1));
        if left > 0 {
            (0..4).for_each(|i| v[i] += s[1][i] as f32 * left as f32);
        }
        if right > 0 {
            (0..4).for_each(|i| v[i] += s[w as usize][i].wrapping_sub(s[w as usize - 1][i]) as f32 * right as f32);
        }
        v
    };
    let mut out = Vec::with_capacity(src.px.len());
    let mut line = vec![[0.0f32; 4]; w as usize];
    for y in 0..h {
        line.fill([0.0; 4]);
        for (spans, weight) in [(&full, 1.0), (&hole, -hollow)] {
            for &(dy, from, to) in spans.iter() {
                let yy = (y + dy).clamp(0, h - 1) as usize;
                let s = &sums[yy * row..(yy + 1) * row];
                let (safe_from, safe_to) = ((-from).clamp(0, w), (w - to).clamp((-from).clamp(0, w), w));
                for x in (0..safe_from).chain(safe_to..w) {
                    let v = part(s, x + from, x + to);
                    (0..4).for_each(|i| line[x as usize][i] += v[i] * weight);
                }
                for x in safe_from..safe_to {
                    let (a, b) = (&s[(x + from) as usize], &s[(x + to + 1) as usize]);
                    let q = &mut line[x as usize];
                    for i in 0..4 {
                        q[i] += b[i].wrapping_sub(a[i]) as f32 * weight;
                    }
                }
            }
        }
        for q in &line {
            let a = (q[3] * norm / 255.0).clamp(0.0, 255.0);
            let v = [0, 1, 2].map(|i| (q[i] * norm).max(0.0).sqrt());
            // what is brighter than white keeps most of its hue
            let over = v[0].max(v[1]).max(v[2]) / a.max(1e-3);
            let v = if over > 1.0 { v.map(|v| (v / over * 0.75 + v * 0.25).min(a)) } else { v };
            out.push(unpremultiply([v[0], v[1], v[2], a]));
        }
    }
    Ok(crate::buffer::Bitmap { w, h, px: out }.into())
}
