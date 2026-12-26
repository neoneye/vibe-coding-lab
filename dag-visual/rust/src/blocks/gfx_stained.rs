//! Stained Glass: pieces of coloured glass held together by lead.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let size = c.float(0).max(4.0);
    let lead = c.float(1) * 0.5;
    let scatter = c.float(2) * 0.01;
    let vivid = c.float(3) * 0.01;
    let rough = c.float(4) * 0.01;
    let glow = c.float(5) * 0.01;
    let metal = color(c, 6);
    let seed = c.int(7);
    let (cols, rows) = (((w as f32 / size).ceil() as i32).max(1), ((h as f32 / size).ceil() as i32).max(1));
    let mut cells = Cells::new(seed, cols, rows, scatter);
    let px = to_floats(src);
    // each piece moves to an even spot, so that the outlines of the picture fall between the pieces
    let mut soft: Vec<[f32; 1]> = px.iter().map(|p| [p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11 + p[3] * 0.2]).collect();
    soften(&mut soft, w, h, size * 0.12);
    let step = size * 0.22;
    let uneven = |x: f32, y: f32| {
        let f = |dx: f32, dy: f32| sample(&soft, w, h, x + dx, y + dy)[0];
        (f(step, 0.0) - f(-step, 0.0)).abs() + (f(0.0, step) - f(0.0, -step)).abs()
    };
    if scatter > 0.0 {
        cells.shift(|u, v| {
            let mut best = (f32::MAX, u, v);
            for j in -2..=2 {
                for i in -2..=2 {
                    let (a, b) = (u + i as f32 * 0.17 * scatter, v + j as f32 * 0.17 * scatter);
                    let e = uneven(a * size, b * size) + (i * i + j * j) as f32 * 0.6;
                    if e < best.0 {
                        best = (e, a, b);
                    }
                }
            }
            (best.1, best.2)
        });
    }
    let count = (cols * rows) as usize;
    let mut sums = vec![[0.0f32; 5]; count];
    let inv = 1.0 / size;
    let mut near = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let n = cells.at((x as f32 + 0.5) * inv, (y as f32 + 0.5) * inv);
            let (q, p) = (&mut sums[n.id], px[(y * w + x) as usize]);
            (0..4).for_each(|k| q[k] += p[k]);
            q[4] += 1.0;
            near.push((n.id as u32, n.round * size, n.edge * size));
        }
    }
    let glass: Vec<Rgba> = sums
        .iter()
        .map(|q| {
            let p = [q[0], q[1], q[2], q[3]].map(|v| v / q[4].max(1.0));
            // glass has clearer colours than what it shows
            let l = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
            let f = |v: f32| (l + (v - l) * (1.0 + vivid * 1.4)).clamp(0.0, p[3]);
            [f(p[0]), f(p[1]), f(p[2]), p[3]]
        })
        .collect();
    let bumps = coarse(w, h, 3, |x, y| [noise(seed + 5, x * 0.045, y * 0.02) + noise(seed + 6, x * 0.11, y * 0.05) * 0.5]);
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (id, round, edge) = near[(y * w + x) as usize];
            let mut p = glass[id as usize];
            let tint = (unit(hash(seed + 9, id as i32, 1)) - 0.5) * 0.25 * rough;
            let mut l = 1.0 + tint + (bumps(x, y)[0] - 0.75) * rough * 0.7;
            // light comes through best in the middle of a piece
            l += glow * 0.55 * smooth(0.0, size * 0.42, edge) - glow * 0.25;
            // small bubbles
            if rough > 0.3 {
                let b = hash(seed + 3, x / 5, y / 5);
                if b % 97 == 0 {
                    let d = ((x % 5) as f32 - 2.0).hypot((y % 5) as f32 - 2.0);
                    l += 0.35 * (1.6 - d).clamp(0.0, 1.0);
                }
            }
            p = lit(p, l.max(0.0));
            if lead > 0.0 {
                let r = round.min(edge * 1.3);
                let on = (lead - r + 0.5).clamp(0.0, 1.0);
                if on > 0.0 {
                    // a rounded bar: bright along the middle
                    let t = (r / lead).min(1.0);
                    let shine = (1.0 - t * t).sqrt();
                    let m = lit(metal, 0.45 + shine * 0.9 + (unit(hash(seed, x / 2, y / 2)) - 0.5) * 0.12);
                    p = blend(p, m, on);
                } else {
                    p = lit(p, 1.0 - 0.45 * (1.0 - ((r - lead) / (size * 0.05).max(1.5)).min(1.0)));
                }
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
