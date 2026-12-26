//! DLA, diffusion-limited aggregation: particles wander at random until they touch the figure and stick.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

/// Particles far from the figure take long steps; the grid of blocks says where that is safe.
const BLOCK: i32 = 8;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let cell = c.int(2).clamp(1, 32);
    let points = c.int(3).clamp(0, 100_000);
    let start = c.item(4);
    let stick = (c.float(5) * 0.01).max(0.01);
    let mut rng = Rng::new(c.int(6));
    let (gw, gh) = (((w + cell - 1) / cell).max(1), ((h + cell - 1) / cell).max(1));
    let (bw, bh) = (gw / BLOCK + 1, gh / BLOCK + 1);
    let mut age = vec![0u32; gw as usize * gh as usize];
    let mut near = vec![false; bw as usize * bh as usize];
    let (cx, cy) = (gw / 2, gh / 2);
    let (mut radius, mut top) = (0.0f32, gh - 1);
    let mut put = |x: i32, y: i32, n: u32, age: &mut Vec<u32>, near: &mut Vec<bool>| {
        age[(y * gw + x) as usize] = n;
        for by in (y / BLOCK - 1).max(0)..=(y / BLOCK + 1).min(bh - 1) {
            for bx in (x / BLOCK - 1).max(0)..=(x / BLOCK + 1).min(bw - 1) {
                near[(by * bw + bx) as usize] = true;
            }
        }
        let d = ((x - cx) as f32).hypot((y - cy) as f32);
        radius = radius.max(d);
        top = top.min(y);
        (radius, top)
    };
    let mut grown = (0.0f32, gh - 1);
    match start {
        0 => grown = put(cx, cy, 1, &mut age, &mut near),
        1 => {
            for x in 0..gw {
                grown = put(x, gh - 1, 1, &mut age, &mut near);
            }
        }
        _ => {
            for x in 0..gw {
                put(x, 0, 1, &mut age, &mut near);
                grown = put(x, gh - 1, 1, &mut age, &mut near);
            }
            for y in 0..gh {
                put(0, y, 1, &mut age, &mut near);
                grown = put(gw - 1, y, 1, &mut age, &mut near);
            }
        }
    }
    let mut placed = 1u32;
    // Enough for every shape the sliders allow, and an end in any case.
    let mut budget = 60_000_000i64;
    'next: for _ in 0..points {
        let (radius, top) = grown;
        let (mut x, mut y);
        match start {
            0 => {
                let r = radius + 6.0;
                if r > gw.max(gh) as f32 * 0.72 {
                    break;
                }
                let a = rng.unit() * std::f32::consts::TAU;
                x = cx + (a.cos() * r) as i32;
                y = cy + (a.sin() * r) as i32;
            }
            1 => {
                if top < 2 {
                    break;
                }
                x = rng.below(gw);
                y = (top - 6).max(0);
            }
            _ => {
                // Anywhere that is still empty, as moisture is everywhere behind a window.
                let mut found = None;
                for _ in 0..400 {
                    let (i, j) = (rng.below(gw), rng.below(gh));
                    if !near[(j / BLOCK * bw + i / BLOCK) as usize] {
                        found = Some((i, j));
                        break;
                    }
                    if found.is_none() && age[(j * gw + i) as usize] == 0 {
                        found = Some((i, j));
                    }
                }
                let Some(at) = found else { break };
                (x, y) = at;
            }
        }
        let lost = (radius * 2.0 + 60.0) as i32;
        loop {
            budget -= 1;
            if budget < 0 {
                c.warn(format!("{} stopped early: this many points take too long.", c.label));
                break 'next;
            }
            // Outside the picture there is nothing to hit when growing from the middle; otherwise walls.
            let outside = x < 0 || y < 0 || x >= gw || y >= gh;
            if outside {
                if start == 0 {
                    if (x - cx).abs().max((y - cy).abs()) > lost.max(gw.max(gh)) {
                        continue 'next;
                    }
                } else {
                    x = if start == 1 { x.rem_euclid(gw) } else { x.clamp(0, gw - 1) };
                    y = y.clamp(0, gh - 1);
                }
            }
            let inside = x >= 0 && y >= 0 && x < gw && y < gh;
            let close = inside && near[(y / BLOCK * bw + x / BLOCK) as usize];
            let step = if close || (outside && x > -BLOCK && y > -BLOCK && x < gw + BLOCK && y < gh + BLOCK) { 1 } else { BLOCK - 1 };
            if close {
                let touch = [(1, 0), (-1, 0), (0, 1), (0, -1)].iter().any(|(i, j)| {
                    let (x, y) = (x + i, y + j);
                    x >= 0 && y >= 0 && x < gw && y < gh && age[(y * gw + x) as usize] > 0
                });
                if touch && age[(y * gw + x) as usize] == 0 && (stick >= 1.0 || rng.unit() < stick) {
                    placed += 1;
                    grown = put(x, y, placed, &mut age, &mut near);
                    continue 'next;
                }
            }
            let (mut nx, mut ny) = (x, y);
            match rng.next() >> 30 {
                0 => nx += step,
                1 => nx -= step,
                2 => ny += step,
                _ => ny -= step,
            }
            let taken = nx >= 0 && ny >= 0 && nx < gw && ny < gh && age[(ny * gw + nx) as usize] > 0;
            if !taken {
                x = nx;
                y = ny;
            }
        }
    }
    let (first, last, back) = (color(c, 7), color(c, 8), c.pixel(9));
    let ramp: Vec<Pixel> = (0..256).map(|i| unpremultiply(blend(first, last, i as f32 / 255.0))).collect();
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let a = age[(y / cell * gw + x as i32 / cell) as usize];
            *p = if a == 0 { back } else { ramp[(a as u64 * 255 / placed as u64) as usize] };
        }
    }
    Ok(out.into())
}
