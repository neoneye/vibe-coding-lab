//! Warp: bends shapes into an arch, a wave, a flag or a bulge.
use super::path_edit::common::*;
use super::path_rough::lines;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = flatten(c.paths(1, 1)?[0])?;
    let kind = c.item(0);
    let amount = c.float(1) * 0.01;
    let waves = c.float(2).max(0.1);
    let shift = c.float(3) * 0.01 * std::f32::consts::TAU;
    let upright = c.item(4) == 1;
    let pi = std::f32::consts::PI;
    let bend = |x: f32, y: f32| -> (f32, f32) {
        // x runs along the shape and y across it, both about -1 to 1
        match kind {
            1 => (x, y + (x * waves * pi + shift).sin() * amount * 0.35),
            2 => {
                // a flag is held on its left side
                let k = ((x + 1.0) * 0.5).clamp(0.0, 1.5);
                (x - (x * waves * pi + shift).cos() * amount * 0.06 * k, y + (x * waves * pi + shift).sin() * amount * 0.30 * k)
            }
            3 => {
                // swells in the middle; a negative amount pulls it in
                let k = 1.0 + amount * (1.0 - (x * x).min(1.0)) * 0.9 - amount.max(0.0) * 0.25;
                (x, y * k)
            }
            4 => {
                let r = x.hypot(y);
                let k = if amount >= 0.0 { 1.0 + amount * (1.0 - (r * r * 0.5).min(1.0)) * 0.8 } else { 1.0 / (1.0 - amount * (1.0 - (r * r * 0.5).min(1.0)) * 0.8) };
                (x * k, y * k)
            }
            5 => {
                // one end is narrower, as if it were further away
                let k = 1.0 / (1.0 + amount * 0.8 * (x + 1.0) * 0.5).max(0.05);
                ((x + 1.0) * k.sqrt() - 1.0, y * k)
            }
            6 => {
                let a = (x.hypot(y)) * amount * 2.4;
                let (s, k) = a.sin_cos();
                (x * k - y * s, x * s + y * k)
            }
            _ => {
                // around a circle; its size follows from how far the shape is bent
                let a = amount * pi * 0.5;
                if a.abs() < 1e-3 {
                    return (x, y);
                }
                let r = 1.0 / a;
                let (s, k) = (x * a).sin_cos();
                // y points up, so an arch has its middle at the top
                (s * (r + y), k * (r + y) - r + (1.0 - a.cos()) * r * 0.5)
            }
        }
    };
    let mut out = Path::default();
    for g in &src.groups {
        let mut d = empty_copy(g);
        for (points, closed, tags) in lines(g, 0.012)? {
            for (i, p) in points.iter().enumerate() {
                let q = if upright { let q = bend(p.y, p.x); pt(q.1, q.0) } else { let q = bend(p.x, p.y); pt(q.0, q.1) };
                d.segments.push(if i == 0 { Segment::Move { p: q, tags: tags.clone() } } else { Segment::Line { p: q, tags: tags.clone() } });
            }
            if closed {
                d.segments.push(Segment::Close);
            }
        }
        out.groups.push(d);
    }
    Ok(out.into())
}
