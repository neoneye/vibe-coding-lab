//! Lightning: a jagged channel with branches, and the light around it.
use super::tools::*;
use crate::ctx::*;

/// Adds a line that gets thinner, with soft sides.
fn line(px: &mut [[f32; 1]], w: i32, h: i32, a: (f32, f32), b: (f32, f32), ra: f32, rb: f32, power: f32) {
    let r = ra.max(rb) + 1.0;
    let (x0, x1) = (((a.0.min(b.0) - r).floor() as i32).max(0), ((a.0.max(b.0) + r).ceil() as i32).min(w - 1));
    let (y0, y1) = (((a.1.min(b.1) - r).floor() as i32).max(0), ((a.1.max(b.1) + r).ceil() as i32).min(h - 1));
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let l = (dx * dx + dy * dy).max(1e-6);
    for y in y0..=y1 {
        for x in x0..=x1 {
            let (ex, ey) = (x as f32 + 0.5 - a.0, y as f32 + 0.5 - a.1);
            let t = ((ex * dx + ey * dy) / l).clamp(0.0, 1.0);
            let d = (ex - dx * t).hypot(ey - dy * t);
            let v = (ra + (rb - ra) * t + 0.5 - d).clamp(0.0, 1.0) * power;
            let p = &mut px[y as usize * w as usize + x as usize][0];
            *p = p.max(v);
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let place = |i: usize| (w as f32 * (0.5 + c.float(i) * 0.005), h as f32 * (0.5 + c.float(i + 1) * 0.005));
    let (from, to) = (place(2), place(4));
    let jagged = c.float(6) * 0.01;
    let branches = c.float(7) * 0.01;
    let thick = c.float(8).max(0.1) * 0.5;
    let glow = c.float(9) * 0.01;
    let (light_color, back) = (color(c, 10), color(c, 11));
    let mut r = Rng::new(c.int(12));
    let mut px = vec![[0.0f32; 1]; (w * h) as usize];
    let mut todo = vec![(from, to, thick, 1.0f32, 0)];
    let mut drawn = 0;
    while let Some((a, b, radius, power, level)) = todo.pop() {
        let length = (b.0 - a.0).hypot(b.1 - a.1);
        let mut points = vec![a, b];
        let mut swing = length * 0.17 * jagged;
        // halve every piece and push its middle aside
        while points.len() < 1025 && length / points.len() as f32 > 3.0 {
            let mut next = Vec::with_capacity(points.len() * 2);
            for q in points.windows(2) {
                let (dx, dy) = (q[1].0 - q[0].0, q[1].1 - q[0].1);
                let l = dx.hypot(dy).max(1e-6);
                let s = (r.unit() + r.unit() - 1.0) * swing;
                next.push(q[0]);
                next.push(((q[0].0 + q[1].0) * 0.5 - dy / l * s, (q[0].1 + q[1].1) * 0.5 + dx / l * s));
            }
            next.push(b);
            points = next;
            swing *= 0.54;
        }
        let n = points.len();
        for (i, q) in points.windows(2).enumerate() {
            let taper = |i: usize| radius * if level == 0 { 1.0 } else { 1.0 - 0.85 * i as f32 / n as f32 };
            line(&mut px, w, h, q[0], q[1], taper(i), taper(i + 1), power);
            let left = 1.0 - i as f32 / n as f32;
            if level < 4 && drawn < 300 && r.unit() < branches * [14.0, 7.0, 4.0, 2.0][level] / n as f32 {
                let (dx, dy) = (b.0 - a.0, b.1 - a.1);
                let turn = (0.35 + r.unit() * 0.6) * if r.next() & 1 == 0 { 1.0 } else { -1.0 };
                let (s, k) = turn.sin_cos();
                let far = (0.25 + r.unit() * 0.45) * left.max(0.15);
                let end = (q[0].0 + (dx * k - dy * s) * far, q[0].1 + (dx * s + dy * k) * far);
                todo.push((q[0], end, (radius * (0.35 + 0.3 * r.unit())).max(0.25), power * 0.75, level + 1));
                drawn += 1;
            }
        }
    }
    let core = px.clone();
    let side = w.min(h) as f32;
    let halo: Vec<Vec<[f32; 1]>> = [0.008, 0.03, 0.11]
        .iter()
        .map(|k| {
            let mut p = core.clone();
            soften(&mut p, w, h, side * k + thick);
            p
        })
        .collect();
    let mut out = Vec::with_capacity(px.len());
    for i in 0..px.len() {
        let near = halo[0][i][0] * 1.6 + halo[1][i][0] * 2.6 + halo[2][i][0] * 4.5;
        let g = 1.0 - (-near * glow).exp();
        let white = core[i][0];
        let below = picture.as_ref().map_or(back, |p| premultiply(p.px[i]));
        let mut p = below;
        let cover = (light_color[3] * g + 255.0 * white).min(255.0);
        for k in 0..3 {
            // light adds up, but never beyond white
            let l = (light_color[k] * g * (1.0 + g) + 255.0 * white).min(255.0);
            p[k] = below[k] + l * (1.0 - below[k] / 255.0);
        }
        p[3] = below[3] + cover * (1.0 - below[3] / 255.0);
        for k in 0..3 {
            p[k] = p[k].min(p[3]);
        }
        out.push(p);
    }
    Ok(to_bitmap(w, h, &out).into())
}
