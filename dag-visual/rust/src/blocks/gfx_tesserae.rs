//! Roman Mosaic: small stones laid in rows that follow the outlines of the picture.
use super::tools::*;
use crate::ctx::*;
use std::collections::VecDeque;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let size = c.float(0).clamp(4.0, 100.0);
    let gap = c.float(1) * 0.01;
    let lines = c.float(2) * 0.01;
    let vary = c.float(3) * 0.01;
    let depth = c.float(4) * 0.01;
    let grout = color(c, 5);
    let seed = c.int(6);
    let n = (w * h) as usize;
    let px = to_floats(src);
    // the strongest outlines; the rows of stones begin there
    let mut soft: Vec<[f32; 3]> = px.iter().map(|p| [p[0], p[1], p[2]]).collect();
    soften(&mut soft, w, h, (size * 0.18).max(1.2));
    let mut edge = vec![0.0f32; n];
    for y in 1..h - 1 {
        for x in 1..w - 1 {
            let i = (y * w + x) as usize;
            let (a, b, d, e) = (soft[i - 1], soft[i + 1], soft[i - w as usize], soft[i + w as usize]);
            edge[i] = (0..3).map(|k| (b[k] - a[k]).powi(2) + (e[k] - d[k]).powi(2)).sum::<f32>().sqrt();
        }
    }
    let mut sorted: Vec<f32> = edge.iter().step_by(7).copied().collect();
    sorted.sort_unstable_by(f32::total_cmp);
    let cut = sorted.get((sorted.len() as f32 * (1.0 - lines * 0.22)) as usize).copied().unwrap_or(f32::MAX).max(1.5);
    let inside: Vec<bool> = edge.iter().map(|e| *e < cut).collect();
    let far = if inside.iter().all(|v| *v) { (0..n).map(|i| (i / w as usize) as f32).collect() } else { distance_inside(&inside, w, h) };
    let mut field: Vec<[f32; 1]> = far.iter().map(|d| [*d]).collect();
    soften(&mut field, w, h, size * 0.35);
    // the direction across the rows
    let across = |x: f32, y: f32| {
        let f = |a: f32, b: f32| sample(&field, w, h, x + a, y + b)[0];
        let (dx, dy) = (f(2.0, 0.0) - f(-2.0, 0.0), f(0.0, 2.0) - f(0.0, -2.0));
        let l = dx.hypot(dy);
        if l < 1e-3 { (0.0, 1.0) } else { (dx / l, dy / l) }
    };
    let mut out = vec![grout; n];
    let mut taken = vec![false; n];
    let mut r = Rng::new(seed);
    // lays one stone if there is room for it
    let mut lay = |x: f32, y: f32, s: f32, room: f32, taken: &mut [bool], out: &mut [Rgba]| -> bool {
        if x < -s * 0.3 || y < -s * 0.3 || x > w as f32 + s * 0.3 || y > h as f32 + s * 0.3 {
            return false;
        }
        let (nx, ny) = across(x, y);
        let half = s * 0.5;
        let box_ = half * 1.5;
        let (x0, x1) = (((x - box_) as i32).max(0), ((x + box_) as i32 + 1).min(w - 1));
        let (y0, y1) = (((y - box_) as i32).max(0), ((y + box_) as i32 + 1).min(h - 1));
        if x0 > x1 || y0 > y1 {
            return false;
        }
        let (mut full, mut all) = (0, 0);
        let mut sum = [0.0f32; 4];
        for j in y0..=y1 {
            for i in x0..=x1 {
                let (dx, dy) = (i as f32 + 0.5 - x, j as f32 + 0.5 - y);
                let (u, v) = (dx * nx + dy * ny, dy * nx - dx * ny);
                if u.abs() <= half * 0.92 && v.abs() <= half * 0.92 {
                    let k = (j * w + i) as usize;
                    all += 1;
                    full += taken[k] as i32;
                    (0..4).for_each(|q| sum[q] += px[k][q]);
                }
            }
        }
        if all == 0 || full as f32 > all as f32 * room {
            return false;
        }
        let base = sum.map(|v| v / all as f32);
        let l = 1.0 + (r.unit() - 0.5) * vary * 0.8;
        // no two stones are cut alike
        let mut cut = |k: f32| 1.0 - gap - r.unit() * k * vary;
        let (hu0, hu1, hv0, hv1) = (half * cut(0.25), half * cut(0.25), half * cut(0.3), half * cut(0.3));
        let skew = (r.unit() - 0.5) * 0.3 * vary;
        let (tx, ty) = ((r.unit() - 0.5) * 0.3, (r.unit() - 0.5) * 0.3);
        for j in y0..=y1 {
            for i in x0..=x1 {
                let (dx, dy) = (i as f32 + 0.5 - x, j as f32 + 0.5 - y);
                let (u, v) = (dx * nx + dy * ny, dy * nx - dx * ny);
                let k = (j * w + i) as usize;
                if u.abs() <= half && v.abs() <= half {
                    taken[k] = true;
                }
                let u = u + v * skew;
                let e = (hu0 + u).min(hu1 - u).min(hv0 + v).min(hv1 - v);
                let on = (e + 0.5).clamp(0.0, 1.0);
                if on > 0.0 {
                    let mut q = l + (dx * tx + dy * ty) / half * depth * 0.5;
                    if e < 2.0 {
                        // a worn edge, bright towards the light
                        let (gx, gy) = if (hu0 + u).min(hu1 - u) < (hv0 + v).min(hv1 - v) { (nx * u.signum(), ny * u.signum()) } else { (-ny * v.signum(), nx * v.signum()) };
                        q -= (gx + gy) * depth * 0.3 * (1.0 - e.max(0.0) * 0.5);
                    }
                    q += (unit(hash(seed + 4, i, j)) - 0.5) * 0.08 * vary;
                    out[k] = blend(out[k], lit(base, q.max(0.0)), on);
                }
            }
        }
        true
    };
    // starts next to the outlines, then grows sideways along the row and on to the next row
    let mut starts: Vec<u32> = (0..n as u32).step_by((size * 0.5) as usize | 1).collect();
    starts.sort_by_key(|i| ((far[*i as usize] / size) as i32, hash(seed, *i as i32, 2) >> 4));
    let mut todo: VecDeque<(f32, f32)> = VecDeque::new();
    for pass in 0..2 {
        // the second pass fills what is left with smaller stones
        let (s, room) = if pass == 0 { (size, 0.06) } else { (size * 0.62, 0.16) };
        for at in &starts {
            let i = *at as i32;
            if taken[i as usize] {
                continue;
            }
            todo.push_back(((i % w) as f32 + 0.5, (i / w) as f32 + 0.5));
            while let Some((mut x, mut y)) = todo.pop_front() {
                if pass == 0 {
                    // onto the middle of its row
                    let (nx, ny) = across(x, y);
                    let d = sample(&field, w, h, x, y)[0];
                    let want = ((d / size).floor() + 0.5) * size;
                    let k = (want - d).clamp(-size * 0.5, size * 0.5);
                    x += nx * k;
                    y += ny * k;
                }
                if lay(x, y, s, room, &mut taken, &mut out) && pass == 0 {
                    let (nx, ny) = across(x, y);
                    for (a, b) in [(-ny, nx), (ny, -nx), (nx, ny), (-nx, -ny)] {
                        todo.push_back((x + a * s, y + b * s));
                    }
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
