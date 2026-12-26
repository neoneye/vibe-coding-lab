//! Quadtree: large tiles where little happens and small ones where there is detail.
use super::tools::*;
use crate::ctx::*;
use std::collections::BinaryHeap;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(1, 100_000) as usize;
    let least = c.int(1).clamp(1, 256);
    let shape = c.item(2);
    let gap = c.float(3).max(0.0) * 0.5;
    let back = color(c, 4);
    let px = to_floats(src);
    // sums of everything above and to the left, so that any rectangle is added up in one go
    let row = w as usize + 1;
    let mut sums = vec![[0.0f64; 5]; row * (h as usize + 1)];
    for y in 0..h as usize {
        let mut t = [0.0f64; 5];
        for x in 0..w as usize {
            let p = px[y * w as usize + x];
            (0..4).for_each(|k| t[k] += p[k] as f64);
            t[4] += (p[0] * p[0] * 0.3 + p[1] * p[1] * 0.59 + p[2] * p[2] * 0.11 + p[3] * p[3] * 0.3) as f64;
            let up = sums[y * row + x + 1];
            sums[(y + 1) * row + x + 1] = std::array::from_fn(|k| t[k] + up[k]);
        }
    }
    let mean = |x0: i32, y0: i32, x1: i32, y1: i32| -> (Rgba, f64) {
        let (x0, y0, x1, y1) = (x0.max(0) as usize, y0.max(0) as usize, x1.min(w) as usize, y1.min(h) as usize);
        let s = |x: usize, y: usize| sums[y * row + x];
        let (a, b, c, d) = (s(x0, y0), s(x1, y0), s(x0, y1), s(x1, y1));
        let n = ((x1 - x0) * (y1 - y0)) as f64;
        let t: [f64; 5] = std::array::from_fn(|k| (d[k] - b[k] - c[k] + a[k]) / n);
        let spread = t[4] - (t[0] * t[0] * 0.3 + t[1] * t[1] * 0.59 + t[2] * t[2] * 0.11 + t[3] * t[3] * 0.3);
        ([t[0] as f32, t[1] as f32, t[2] as f32, t[3] as f32], spread.max(0.0) * n.powf(0.75))
    };
    // starts with squares as large as fit, always splits the one with the most detail
    let big = (w.min(h) as u32).next_power_of_two() as i32 / 2;
    let big = big.max(least).max(2);
    let mut heap: BinaryHeap<(u64, i32, i32, i32)> = BinaryHeap::new();
    let mut done: Vec<(i32, i32, i32)> = Vec::new();
    let (ox, oy) = (-((big - w % big) % big) / 2, -((big - h % big) % big) / 2);
    let add = |x: i32, y: i32, s: i32, heap: &mut BinaryHeap<_>, done: &mut Vec<_>| {
        if x >= w || y >= h || x + s <= 0 || y + s <= 0 {
            return;
        }
        let e = mean(x, y, x + s, y + s).1;
        if s / 2 < least || e < 1.0 { done.push((x, y, s)) } else { heap.push(((e * 16.0) as u64, x, y, s)) }
    };
    for y in (oy..h).step_by(big as usize) {
        for x in (ox..w).step_by(big as usize) {
            add(x, y, big, &mut heap, &mut done);
        }
    }
    while heap.len() + done.len() < count {
        let Some((_, x, y, s)) = heap.pop() else { break };
        let k = s / 2;
        for (i, j) in [(0, 0), (k, 0), (0, k), (k, k)] {
            add(x + i, y + j, k, &mut heap, &mut done);
        }
    }
    done.extend(heap.into_iter().map(|(_, x, y, s)| (x, y, s)));
    let mut out = vec![back; px.len()];
    for (x, y, s) in done {
        let p = mean(x, y, x + s, y + s).0;
        let half = s as f32 * 0.5;
        for j in y.max(0)..(y + s).min(h) {
            for i in x.max(0)..(x + s).min(w) {
                let (u, v) = (((i - x) as f32 + 0.5 - half).abs(), ((j - y) as f32 + 0.5 - half).abs());
                let e = match shape {
                    1 => half - u.hypot(v),
                    2 => {
                        let r = half * 0.35;
                        let (a, b) = ((u - half + r).max(0.0), (v - half + r).max(0.0));
                        if a > 0.0 && b > 0.0 { r - a.hypot(b) } else { half - u.max(v) }
                    }
                    3 => (half - (u + v)) * std::f32::consts::FRAC_1_SQRT_2,
                    _ => half - u.max(v),
                };
                let on = if shape == 0 && gap == 0.0 { 1.0 } else { (e - gap + 0.5).clamp(0.0, 1.0) };
                let q = &mut out[(j * w + i) as usize];
                *q = blend(*q, p, on);
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
