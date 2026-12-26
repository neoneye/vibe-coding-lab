//! Weave: threads that go over and under each other. With an input, the threads take the colours of the picture.
use super::tools::*;
use crate::ctx::*;

/// Whether the upright thread lies on top where two threads cross.
fn upright(pattern: usize, i: i32, j: i32) -> bool {
    match pattern {
        0 => (i + j) & 1 == 0,
        1 => (i + j).rem_euclid(4) < 2,
        2 => (i + 2 * j).rem_euclid(5) != 0,
        3 => ((i >> 1) + (j >> 1)) & 1 == 0,
        _ => {
            let k = i.rem_euclid(16);
            (if k < 8 { k } else { 15 - k } + j).rem_euclid(4) < 2
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let wide = c.float(2).max(2.0);
    let pattern = c.item(3);
    let order = c.item(4);
    let half = 0.5 - c.float(5) * 0.0045;
    let depth = c.float(6) * 0.01;
    let fuzz = c.float(7) * 0.01;
    let (warp, weft, back) = (color(c, 8), color(c, 9), color(c, 10));
    let seed = c.int(12);
    let round = |n: i32, step: i32| ((n as f32 / wide / step as f32).round().max(1.0) as i32 * step) as f32;
    let step = if order == 1 { 8 } else { [2, 4, 5, 4, 16][pattern.min(4)] };
    let (cols, rows) = (round(w, step), round(h, if pattern == 4 && order == 0 { 4 } else { step }));
    let (sx, sy) = (cols / w as f32, rows / h as f32);
    let small = picture.as_ref().map(|p| {
        let mut px = to_floats(p);
        soften(&mut px, w, h, wide * 0.5);
        px
    });
    let mut out = Vec::with_capacity((w * h) as usize);
    let mut z = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let (tx, ty) = ((x as f32 + 0.5) * sx, (y as f32 + 0.5) * sy);
            let (i, j) = (tx as i32, ty as i32);
            let (u, v) = (tx - i as f32 - 0.5, ty - j as f32 - 0.5);
            let on_top = upright(pattern, i, j);
            // one thread at this place: how high it is, or none where there is a gap
            let thread = |up: bool| -> Option<(f32, f32)> {
                let (across, along) = if up { (u, v) } else { (v, u) };
                if across.abs() >= half {
                    return None;
                }
                let s = if along > 0.0 { 1 } else { -1 };
                let next = if up { upright(pattern, i, j + s) } else { !upright(pattern, i + s, j) };
                let here = on_top == up;
                // it dives towards a neighbour where the other thread is on top
                let t = along.abs() * 2.0;
                let bend = if here == next { 1.0 } else { (t * std::f32::consts::FRAC_PI_2).cos() };
                let lift = if here { bend } else { -bend };
                let a = across / half;
                Some((lift * 0.45 + (1.0 - a * a).sqrt() * 0.55, a))
            };
            let (a, b) = (thread(true), thread(false));
            let up = match (&a, &b) {
                (Some(a), Some(b)) => a.0 > b.0,
                (Some(_), None) => true,
                _ => false,
            };
            let Some((height, across)) = (if up { a } else { b }) else {
                out.push(back);
                z.push(-0.6 * wide * 0.5 * depth);
                continue;
            };
            let base = match (&small, up) {
                (Some(px), _) => {
                    let (mx, my) = ((i as f32 + 0.5) / sx, (j as f32 + 0.5) / sy);
                    sample(px, w, h, mx, my)
                }
                (None, up) => {
                    let k = if up { i } else { j };
                    if order == 1 { if k.rem_euclid(8) < 4 { warp } else { weft } } else if up { warp } else { weft }
                }
            };
            // fibres that wind around the thread
            let (k, run) = if up { (i, ty) } else { (j + 7919, tx) };
            let twist = (run * 3.0 + across * 1.3 + unit(hash(seed, k, 3)) * 9.0) * std::f32::consts::TAU;
            let speck = unit(hash(seed, x, y)) - 0.5;
            let slub = unit(hash(seed, k, (run * 0.5) as i32)) - 0.5;
            let fine = if wide >= 5.0 { twist.sin() * 0.5 } else { 0.0 };
            out.push(lit(base, 1.0 + fuzz * (fine * 0.22 + speck * 0.28 + slub * 0.16)));
            z.push((height + fine * 0.05 * fuzz) * wide * 0.5 * depth);
        }
    }
    let bright = relief(&z, w, h, c.float(11), true);
    let low = 1.0 / (wide * 0.5 * depth).max(1e-3);
    for ((p, l), z) in out.iter_mut().zip(bright).zip(&z) {
        // less light reaches the places between the threads
        *p = lit(*p, l * (1.0 - 0.32 * depth.min(1.0) * (0.75 - z * low).clamp(0.0, 1.0)));
    }
    Ok(to_bitmap(w, h, &out).into())
}
