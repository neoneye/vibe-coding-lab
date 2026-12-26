//! Shape: the outline given by the "super formula", which covers circles, stars, flowers and more.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;
use std::f64::consts::PI as PI64;

const POINTS: usize = 1000;

pub fn eval(c: &Ctx) -> Out {
    let mut m = c.float(0);
    let (n1, n2, n3) = (c.float(1), c.float(2), c.float(3));
    let a = c.float(4).max(0.05);
    let b = c.float(5).max(0.05);
    let rotate = (deg2rad(c.float(6)) as f64 - PI64 * 0.5) as f32;
    if c.item(7) == 0 {
        m = m.round();
    }
    m = m.max(0.0);
    let tag = tag_name(c.item(8)).unwrap_or_else(|| "notag".into());

    let step = PI * 2.0 / (POINTS - 1) as f32;
    let sample = |phi: f32| -> (f32, f32) {
        let (sin, cos) = (m * phi / 4.0).sin_cos();
        let r = ((cos / a).abs().powf(n2) + (sin / b).abs().powf(n3)).powf(1.0 / n1);
        if r == 0.0 {
            return (0.0, 0.0);
        }
        let r = 1.0 / r;
        let (s, c) = (phi + rotate).sin_cos();
        (r * c, r * s)
    };

    // each point is the mean of three neighbouring samples, which rounds off needle-sharp tips
    let mut max_radius = 0.0f32;
    let raw: Vec<(f32, f32)> = (0..POINTS)
        .map(|i| {
            let (mut x, mut y) = (0.0f32, 0.0f32);
            for offset in [-1.3333f32, 0.0, 1.3333] {
                let (rx, ry) = sample((i as f32 + offset) * step);
                x += rx;
                y += ry;
            }
            x *= 0.33333;
            y *= 0.33333;
            if !(x.is_finite() && y.is_finite()) {
                (x, y) = (0.0, 0.0);
            }
            let radius = (x * x + y * y).sqrt();
            if radius > max_radius {
                max_radius = radius;
            }
            (x, y)
        })
        .collect();

    let mut path = Path::default();
    if max_radius > 0.01 && max_radius.is_finite() {
        // the largest radius becomes 0.95, leaving a margin
        let scale = ((1.0 / max_radius) as f64 * 0.95) as f32;
        let mut g = new_group(&tag);
        let mut last = (0.0f32, 0.0f32);
        for (i, (x, y)) in raw.into_iter().enumerate() {
            let (x, y) = (x * scale, y * scale);
            let (dx, dy) = (last.0 - x, last.1 - y);
            if i == 0 {
                g.segments.push(move_to(x, y, ""));
            } else if dx * dx + dy * dy < 0.0003 {
                continue;
            } else {
                g.segments.push(line_to(x, y, ""));
            }
            last = (x, y);
        }
        g.segments.push(Segment::Close);
        path.groups.push(g);
    }
    Ok(path.into())
}
