//! Bricks: a wall with mortar, worn edges and bricks that differ. The result repeats.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let (bw, bh) = (c.float(2).max(4.0), c.float(3).max(3.0));
    let gap = c.float(4).max(0.0);
    let bond = c.item(5);
    let wear = c.float(6) * 0.01;
    let rough = c.float(7) * 0.01;
    let vary = c.float(8) * 0.01;
    let (one, two, mortar) = (color(c, 9), color(c, 10), color(c, 11));
    let seed = c.int(13);
    let cols = (w as f32 / bw).round().max(1.0);
    let step = if bond == 1 { 3.0 } else if bond == 2 { 1.0 } else { 2.0 };
    let rows = (h as f32 / bh / step).round().max(1.0) * step;
    let (bw, bh) = (w as f32 / cols, h as f32 / rows);
    // the noise is as wide as a brick is high, and fits the picture
    let cell = bh.max(4.0) * 0.7;
    let (nx, ny) = ((w as f32 / cell).round().max(1.0), (h as f32 / cell).round().max(1.0));
    let (fx, fy) = (nx / w as f32, ny / h as f32);
    let n = (w * h) as usize;
    let (mut out, mut z) = (Vec::with_capacity(n), Vec::with_capacity(n));
    let round = (wear * bh * 0.35).max(0.6);
    for y in 0..h {
        for x in 0..w {
            let (px, py) = (x as f32 + 0.5, y as f32 + 0.5);
            let bend = slopes(seed + 1, px * fx, py * fy, nx as i32, ny as i32);
            let other = slopes(seed + 2, px * fx, py * fy, nx as i32, ny as i32);
            let ty = (py + other * wear * bh * 0.09) / bh;
            let j = ty.floor();
            let row = (j as i32).rem_euclid(rows as i32);
            let shift = match bond {
                0 => (row & 1) as f32 * 0.5,
                1 => (row % 3) as f32 / 3.0,
                2 => 0.0,
                _ => (row & 1) as f32 * 0.5,
            };
            let mut tx = (px + bend * wear * bh * 0.09) / bw + shift;
            let mut i = tx.floor();
            let mut u = tx - i;
            let mut half = bw;
            if bond == 3 {
                // a long and a short one take turns
                half = if u < 2.0 / 3.0 { bw * 2.0 / 3.0 } else { bw / 3.0 };
                let short = u >= 2.0 / 3.0;
                u = if short { (u - 2.0 / 3.0) * 3.0 } else { u * 1.5 };
                tx = i;
                i = tx * 2.0 + short as i32 as f32;
            }
            let v = ty - j;
            let ex = (u - 0.5).abs() * half - half * 0.5 + gap * 0.5 + round;
            let ey = (v - 0.5).abs() * bh - bh * 0.5 + gap * 0.5 + round;
            let d = ex.max(0.0).hypot(ey.max(0.0)) + ex.max(ey).min(0.0) - round;
            let wrap = if bond == 3 { cols * 2.0 } else { cols };
            let id = hash(seed + 5, (i as i32).rem_euclid(wrap as i32), row);
            let grain = layers(seed + 3, px * fx, py * fy, nx as i32, ny as i32, 5, 0.75);
            let speck = unit(hash(seed, x, y)) - 0.5;
            let cover = (0.5 - d).clamp(0.0, 1.0);
            let shade = 1.0 + (unit(mix32(id)) - 0.5) * vary * 0.7 + rough * (grain * 0.22 + speck * 0.18);
            let brick = lit(blend(one, two, (unit(id) * vary + grain * 0.18 * rough).clamp(0.0, 1.0)), shade);
            out.push(blend(lit(mortar, 1.0 + rough * (speck * 0.3 + grain * 0.1)), brick, cover));
            let edge = smooth(1.0, -round - 1.0, d);
            z.push(edge * bh * 0.09 + rough * (grain * bh * 0.035 + speck * 0.7) + (unit(id ^ 77) - 0.5) * edge);
        }
    }
    for (p, l) in out.iter_mut().zip(relief(&z, w, h, c.float(12), true)) {
        *p = lit(*p, l);
    }
    Ok(to_bitmap(w, h, &out).into())
}
