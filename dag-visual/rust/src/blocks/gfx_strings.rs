//! String Art: one long thread, wound around nails, draws the picture.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let size = c.int(0).clamp(64, MAX_SIZE);
    let nails = c.int(1).clamp(8, 400) as usize;
    let count = c.int(2).clamp(1, 20_000) as usize;
    let square = c.item(3) == 1;
    let weight = c.float(4) * 0.01;
    let contrast = 1.0 + c.float(5) * 0.02;
    let (thread, back) = (color(c, 6), color(c, 7));
    let show_nails = c.item(8) == 0;
    let bright = tone(thread) > tone(back);
    // the threads are planned in a small copy
    let n = 260i32;
    let (w, h) = (src.w, src.h);
    let side = w.min(h) as f32;
    let k = side / n as f32;
    let mut px: Vec<[f32; 1]> = to_floats(src).iter().map(|p| [tone(*p)]).collect();
    soften(&mut px, w, h, k * 0.5);
    let (ox, oy) = ((w as f32 - side) * 0.5, (h as f32 - side) * 0.5);
    let mut want: Vec<f32> = (0..n * n)
        .map(|i| {
            let v = sample(&px, w, h, ((i % n) as f32 + 0.5) * k + ox - 0.5, ((i / n) as f32 + 0.5) * k + oy - 0.5)[0];
            let v = ((v - 0.5) * contrast + 0.5).clamp(0.0, 1.0);
            if bright { v } else { 1.0 - v }
        })
        .collect();
    let nail = |i: usize| -> (f32, f32) {
        let t = i as f32 / nails as f32;
        if square {
            let q = t * 4.0;
            let f = q.fract() * 0.96 + 0.02;
            match q as i32 {
                0 => (f, 0.02),
                1 => (0.98, f),
                2 => (1.0 - f, 0.98),
                _ => (0.02, 1.0 - f),
            }
        } else {
            let (s, c) = (t * std::f32::consts::TAU).sin_cos();
            (0.5 + c * 0.485, 0.5 + s * 0.485)
        }
    };
    let points: Vec<(f32, f32)> = (0..nails).map(nail).collect();
    // each thread covers this much of a small pixel
    let step = 0.055 + weight * 0.10;
    let walk = |a: (f32, f32), b: (f32, f32), f: &mut dyn FnMut(usize)| {
        let (x0, y0, x1, y1) = (a.0 * n as f32, a.1 * n as f32, b.0 * n as f32, b.1 * n as f32);
        let l = (x1 - x0).abs().max((y1 - y0).abs()).max(1.0) as i32;
        let (dx, dy) = ((x1 - x0) / l as f32, (y1 - y0) / l as f32);
        for i in 0..=l {
            let (x, y) = ((x0 + dx * i as f32) as i32, (y0 + dy * i as f32) as i32);
            if x >= 0 && y >= 0 && x < n && y < n {
                f((y * n + x) as usize);
            }
        }
    };
    let mut lines: Vec<(usize, usize)> = Vec::with_capacity(count);
    let mut used = std::collections::HashSet::new();
    let mut now = 0usize;
    let skip = (nails / 12).max(1);
    while lines.len() < count {
        let mut best = (0.02f32, usize::MAX);
        for to in 0..nails {
            let apart = (to + nails - now) % nails;
            if apart < skip || apart > nails - skip || used.contains(&(now.min(to), now.max(to))) {
                continue;
            }
            let (mut sum, mut all) = (0.0f32, 0.0f32);
            walk(points[now], points[to], &mut |i| {
                sum += want[i];
                all += 1.0;
            });
            if sum / all > best.0 {
                best = (sum / all, to);
            }
        }
        if best.1 == usize::MAX {
            break;
        }
        walk(points[now], points[best.1], &mut |i| want[i] = (want[i] - step * 1.6).max(-0.35));
        used.insert((now.min(best.1), now.max(best.1)));
        lines.push((now, best.1));
        now = best.1;
    }
    // the real threads; crossing threads add up like layers of thin paint
    let s = size as f32;
    let mut left = vec![1.0f32; (size * size) as usize];
    let thick = (s / 700.0).max(0.35) * (0.5 + weight);
    for (a, b) in &lines {
        let (p, q) = (points[*a], points[*b]);
        let (x0, y0, x1, y1) = (p.0 * s, p.1 * s, q.0 * s, q.1 * s);
        let flat = (x1 - x0).abs() > (y1 - y0).abs();
        let (u0, v0, u1, v1) = if flat { (x0, y0, x1, y1) } else { (y0, x0, y1, x1) };
        let (u0, v0, u1, v1) = if u0 < u1 { (u0, v0, u1, v1) } else { (u1, v1, u0, v0) };
        let slope = (v1 - v0) / (u1 - u0).max(0.001);
        let wide = thick * (1.0 + slope * slope).sqrt() * 0.5;
        for u in (u0 as i32).max(0)..(u1.ceil() as i32).min(size) {
            let v = v0 + (u as f32 + 0.5 - u0) * slope;
            for j in ((v - wide - 0.5).floor() as i32).max(0)..=((v + wide + 0.5) as i32).min(size - 1) {
                let on = ((v + wide).min(j as f32 + 1.0) - (v - wide).max(j as f32)).clamp(0.0, 1.0);
                let i = if flat { j * size + u } else { u * size + j };
                left[i as usize] *= 1.0 - on * 0.8;
            }
        }
    }
    let mut out: Vec<Rgba> = left.iter().map(|l| blend(thread, back, *l)).collect();
    if show_nails {
        let r = (s * 0.0028).max(1.2);
        for (px, py) in &points {
            let (x, y) = (px * s, py * s);
            for j in ((y - r - 1.0) as i32).max(0)..((y + r + 2.0) as i32).min(size) {
                for i in ((x - r - 1.0) as i32).max(0)..((x + r + 2.0) as i32).min(size) {
                    let (dx, dy) = (i as f32 + 0.5 - x, j as f32 + 0.5 - y);
                    let on = (r - dx.hypot(dy) + 0.5).clamp(0.0, 1.0);
                    let l = 165.0 - (dx + dy) / r * 60.0;
                    let q = &mut out[(j * size + i) as usize];
                    *q = blend(*q, [l, l * 0.96, l * 0.88, 255.0], on);
                }
            }
        }
    }
    Ok(to_bitmap(size, size, &out).into())
}
