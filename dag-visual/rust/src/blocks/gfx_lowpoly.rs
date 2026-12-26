//! Low Poly: triangles that follow the outlines, each in one colour.
use super::tools::*;
use crate::ctx::*;

const NONE: usize = usize::MAX;

/// Joins points into triangles whose circles contain no other point (Delaunay), by adding one after another.
pub fn triangles(points: &[(f64, f64)]) -> Vec<[usize; 3]> {
    let n = points.len();
    let mut p = points.to_vec();
    p.extend([(-1e5, -1e5), (3e5, -1e5), (-1e5, 3e5)]);
    // corners run the same way around in every triangle, and next[t][i] lies opposite corner i
    let mut tri = vec![[n, n + 1, n + 2]];
    let mut next = vec![[NONE; 3]];
    let side = |a: (f64, f64), b: (f64, f64), c: (f64, f64)| (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0);
    let inside = |a: (f64, f64), b: (f64, f64), c: (f64, f64), d: (f64, f64)| {
        let (ax, ay, bx, by, cx, cy) = (a.0 - d.0, a.1 - d.1, b.0 - d.0, b.1 - d.1, c.0 - d.0, c.1 - d.1);
        let (a2, b2, c2) = (ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy);
        ax * (by * c2 - b2 * cy) - ay * (bx * c2 - b2 * cx) + a2 * (bx * cy - by * cx) > 1e-7
    };
    let mut at = 0;
    let mut stack: Vec<usize> = Vec::new();
    for i in 0..n {
        // walk towards the triangle that contains the point
        let mut steps = 0;
        'walk: loop {
            for k in 0..3 {
                let (a, b) = (tri[at][(k + 1) % 3], tri[at][(k + 2) % 3]);
                if next[at][k] != NONE && side(p[a], p[b], p[i]) < 0.0 {
                    at = next[at][k];
                    steps += 1;
                    if steps < 100_000 {
                        continue 'walk;
                    }
                }
            }
            break;
        }
        let [a, b, c] = tri[at];
        let [na, nb, nc] = next[at];
        let (t1, t2) = (tri.len(), tri.len() + 1);
        tri[at] = [i, b, c];
        next[at] = [na, t1, t2];
        tri.push([i, c, a]);
        next.push([nb, t2, at]);
        tri.push([i, a, b]);
        next.push([nc, at, t1]);
        let repoint = |t: usize, from: usize, to: usize, next: &mut Vec<[usize; 3]>| {
            if t != NONE {
                if let Some(k) = next[t].iter().position(|&q| q == from) {
                    next[t][k] = to;
                }
            }
        };
        repoint(nb, at, t1, &mut next);
        repoint(nc, at, t2, &mut next);
        stack.extend([at, t1, t2]);
        while let Some(t) = stack.pop() {
            let o = next[t][0];
            if o == NONE {
                continue;
            }
            let Some(j) = next[o].iter().position(|&q| q == t) else { continue };
            let [_, b, c] = tri[t];
            let d = tri[o][j];
            if !inside(p[i], p[b], p[c], p[d]) {
                continue;
            }
            // swap the edge between the two triangles
            let (oc, ob) = (next[o][(j + 1) % 3], next[o][(j + 2) % 3]);
            let (tb, tc) = (next[t][1], next[t][2]);
            tri[t] = [i, b, d];
            next[t] = [oc, o, tc];
            tri[o] = [i, d, c];
            next[o] = [ob, tb, t];
            repoint(oc, o, t, &mut next);
            repoint(tb, t, o, &mut next);
            stack.extend([t, o]);
        }
    }
    tri.retain(|t| t.iter().all(|&k| k < n));
    tri
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(0, 40_000) as usize;
    let edges = c.float(1) * 0.01;
    let facets = c.float(2) * 0.01;
    let line = c.float(3).max(0.0) * 0.5;
    let line_color = color(c, 4);
    let mut r = Rng::new(c.int(5));
    let px = to_floats(src);
    let mut l: Vec<[f32; 3]> = px.iter().map(|p| [p[0], p[1], p[2]]).collect();
    soften(&mut l, w, h, 1.6);
    let get = |x: i32, y: i32| l[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize];
    let mut need: Vec<[f32; 1]> = (0..w * h)
        .map(|i| {
            let (x, y) = (i % w, i / w);
            let (a, b, c, d) = (get(x - 1, y), get(x + 1, y), get(x, y - 1), get(x, y + 1));
            let g = (0..3).map(|k| (b[k] - a[k]).abs() + (d[k] - c[k]).abs()).sum::<f32>();
            [g.min(120.0)]
        })
        .collect();
    soften(&mut need, w, h, 1.5);
    let mean = need.iter().map(|v| v[0] as f64).sum::<f64>() / need.len() as f64 + 1e-6;
    let even = (1.0 - edges).max(0.02) as f64;
    // the same share of outline for each point
    let total: f64 = need.len() as f64 * (even + edges as f64);
    let step = total / count.max(1) as f64;
    let mut points: Vec<(f64, f64)> = Vec::new();
    let (mut sum, mut next) = (0.0, step * r.unit() as f64);
    // strips of some height, walked back and forth, keep neighbours together
    let tall = ((need.len() as f32 / count.max(1) as f32).sqrt() as i32).clamp(1, 64);
    let mut strip = 0;
    while strip * tall < h {
        for n in 0..w {
            let x = if strip & 1 == 0 { n } else { w - 1 - n };
            for y in strip * tall..((strip + 1) * tall).min(h) {
                sum += even + edges as f64 * need[(y * w + x) as usize][0] as f64 / mean;
                while sum > next && points.len() < count {
                    points.push((x as f64 + r.unit() as f64, y as f64 + r.unit() as f64));
                    next += step * (0.5 + r.unit() as f64);
                }
            }
        }
        strip += 1;
    }
    // points around the picture close the triangles at its border
    let gap = ((w * h) as f64 / (count + 4) as f64).sqrt().max(6.0) * 1.6;
    let (nx, ny) = ((w as f64 / gap).ceil() as i32, (h as f64 / gap).ceil() as i32);
    for i in 0..=nx {
        let x = w as f64 * i as f64 / nx as f64;
        points.push((x + 0.011 * i as f64, -1.0 - 0.003 * i as f64));
        points.push((x - 0.013 * i as f64, h as f64 + 1.0 + 0.002 * i as f64));
    }
    for i in 1..ny {
        let y = h as f64 * i as f64 / ny as f64;
        points.push((-1.5 - 0.003 * i as f64, y + 0.007 * i as f64));
        points.push((w as f64 + 1.5 + 0.003 * i as f64, y));
    }
    let tri = triangles(&points);
    let mut out = vec![[0.0f32; 4]; px.len()];
    let mut parts = vec![0.0f32; px.len()];
    for t in &tri {
        let q = t.map(|i| (points[i].0 as f32, points[i].1 as f32));
        let area = (q[1].0 - q[0].0) * (q[2].1 - q[0].1) - (q[1].1 - q[0].1) * (q[2].0 - q[0].0);
        if area.abs() < 1e-3 {
            continue;
        }
        let (x0, x1) = ((q.iter().map(|p| p.0).fold(f32::MAX, f32::min) as i32).max(0), (q.iter().map(|p| p.0).fold(f32::MIN, f32::max) as i32).min(w - 1));
        let (y0, y1) = ((q.iter().map(|p| p.1).fold(f32::MAX, f32::min) as i32).max(0), (q.iter().map(|p| p.1).fold(f32::MIN, f32::max) as i32).min(h - 1));
        // each side as a distance that is positive inside
        let sides: [[f32; 3]; 3] = std::array::from_fn(|i| {
            let (a, b) = (q[i], q[(i + 1) % 3]);
            let (ex, ey) = (b.0 - a.0, b.1 - a.1);
            let k = area.signum() / ex.hypot(ey).max(1e-6);
            [-ey * k, ex * k, (ey * a.0 - ex * a.1) * k]
        });
        let far = |x: f32, y: f32| sides.iter().map(|s| s[0] * x + s[1] * y + s[2]).fold(f32::MAX, f32::min);
        let (mut mean, mut n) = ([0.0f32; 4], 0.0f32);
        for y in y0..=y1 {
            for x in x0..=x1 {
                if far(x as f32 + 0.5, y as f32 + 0.5) >= 0.0 {
                    let p = px[(y * w + x) as usize];
                    (0..4).for_each(|i| mean[i] += p[i]);
                    n += 1.0;
                }
            }
        }
        let own = if n > 0.0 { mean.map(|v| v / n) } else { sample(&px, w, h, (q[0].0 + q[1].0 + q[2].0) / 3.0, (q[0].1 + q[1].1 + q[2].1) / 3.0) };
        let own = lit(own, 1.0 + (r.unit() - 0.5) * facets * 0.5);
        for y in y0..=y1 {
            for x in x0..=x1 {
                let i = (y * w + x) as usize;
                let middle = far(x as f32 + 0.5, y as f32 + 0.5);
                if middle < -0.8 {
                    continue;
                }
                for k in 0..4 {
                    let d = if middle > 0.8 && line <= 0.0 { 1.0 } else { far(x as f32 + 0.25 + (k & 1) as f32 * 0.5, y as f32 + 0.25 + (k >> 1) as f32 * 0.5) };
                    if d >= 0.0 {
                        let p = if line > 0.0 { blend(own, over(line_color, own), (line + 0.5 - d).clamp(0.0, 1.0) * (line * 2.0).min(1.0)) } else { own };
                        (0..4).for_each(|j| out[i][j] += p[j]);
                        parts[i] += 1.0;
                    }
                }
            }
        }
    }
    for ((o, n), p) in out.iter_mut().zip(&parts).zip(&px) {
        *o = if *n > 0.0 { o.map(|v| v / n) } else { *p };
    }
    Ok(to_bitmap(w, h, &out).into())
}
