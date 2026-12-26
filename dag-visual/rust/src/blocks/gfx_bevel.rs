//! Bevel: gives a flat shape an edge with a profile, and lights it.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// Height of the edge, 0 at the outside and 1 where the flat part begins.
fn profile(kind: usize, t: f32) -> f32 {
    match kind {
        0 => (t * (2.0 - t)).max(0.0).sqrt(),
        1 => t,
        2 => 1.0 - (1.0 - t * t).max(0.0).sqrt(),
        3 => 1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0),
        4 => {
            // Three steps with short slopes between them.
            let s = t * 3.0;
            let f = s - s.floor();
            (s.floor() + ((f - 0.6) / 0.4).clamp(0.0, 1.0)).min(3.0) / 3.0
        }
        _ => t + (t * std::f32::consts::TAU * 2.0).sin() * 0.16,
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let limit = c.float(1) * 0.01;
    let inside: Vec<bool> = src
        .px
        .iter()
        .map(|p| match c.item(0) {
            0 => p.a as f32 / 255.0 > limit,
            1 => light(*p) * p.a as f32 / 255.0 > limit,
            _ => p.a > 127 && light(*p) <= limit,
        })
        .collect();
    let wide = c.float(2).max(0.5);
    let kind = c.item(3);
    let far = distance_inside(&inside, w, h);
    let mut height: Vec<[f32; 1]> = far.iter().map(|d| [if *d <= 0.0 { 0.0 } else { profile(kind, ((d - 0.5) / wide).min(1.0)) * wide }]).collect();
    soften(&mut height, w, h, c.float(6) * 0.01 * (wide * 0.5 + 1.0));
    let depth = c.float(4) * 0.01;
    let turn = deg2rad(c.float(5));
    // The lamp stands halfway up; 0 degrees is at the top.
    let lamp = [turn.sin() * 0.7071, -turn.cos() * 0.7071, 0.7071];
    let (bright, dark) = (color(c, 7), color(c, 8));
    let everywhere = c.item(9) == 1;
    let at = |x: i32, y: i32| height[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let mut q = premultiply(src.px[i]);
            if inside[i] || everywhere {
                let (gx, gy) = ((at(x + 1, y) - at(x - 1, y)) * 0.5 * depth, (at(x, y + 1) - at(x, y - 1)) * 0.5 * depth);
                let k = 1.0 / (gx * gx + gy * gy + 1.0).sqrt();
                let lit = ((-gx * lamp[0] - gy * lamp[1] + lamp[2]) * k - lamp[2]) / 0.7071;
                let (ink, t) = if lit > 0.0 { (bright, (lit * 2.4).min(1.0)) } else { (dark, (-lit).min(1.0)) };
                // Colour over the picture, as far as the picture is solid.
                let a = q[3] / 255.0;
                let t = t * ink[3] / 255.0;
                for k in 0..3 {
                    let full = if ink[3] > 0.0 { ink[k] * 255.0 / ink[3] } else { 0.0 };
                    q[k] += (full * a - q[k]) * t;
                }
            }
            out.px[i] = unpremultiply(q);
        }
    }
    Ok(out.into())
}
