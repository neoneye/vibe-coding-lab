//! Radial: a radial gradient between an inner circle and the circle that fills the image.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    let cx = remap(c.float(2), -100.0, 100.0, -1.0, 1.0);
    let cy = remap(c.float(3), -100.0, 100.0, -1.0, 1.0);
    let radius = remap(c.float(4), 0.0, 100.0, 0.03, 1.0);
    let (inner, outer) = (c.pixel(5), c.pixel(6));
    let softness = remap(c.float(7), -100.0, 100.0, -1.0, 1.0);

    let two_w = 2.0 / (w - 1) as f32;
    let two_h = 2.0 / (h - 1) as f32;
    let ch = |p: Pixel| [p.r as f32, p.g as f32, p.b as f32, p.a as f32];
    let (a, b) = (ch(inner), ch(outer));
    let cc = cx * cx + cy * cy - 1.0 * 1.0;
    let ease = |v: f32| (1.0 - ((v as f64 * std::f64::consts::PI) as f32).cos()) * 0.5;
    let xs: Vec<f32> = (0..w).map(|x| x as f32 * two_w - 1.0).collect();

    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let dy = y as f32 * two_h - 1.0;
        for (d, &dx) in out.row_mut(y).iter_mut().zip(&xs) {
            if dx * dx + dy * dy >= 1.0 {
                *d = outer;
                continue;
            }
            let (ix, iy) = (dx - cx, dy - cy);
            let rv = (ix * ix + iy * iy).sqrt();
            if rv <= radius {
                *d = inner;
                continue;
            }
            // where the ray from the inner centre through this pixel leaves the outer circle
            let qa = ix * ix + iy * iy;
            let qb = 2.0 * (cx * ix + cy * iy);
            let disc = qb * qb - 4.0 * qa * cc;
            if disc < 0.0001 {
                *d = outer;
                continue;
            }
            let root = (-qb + disc.sqrt()) / (2.0 * qa);
            let (vx, vy) = (cx + root * ix - cx, cy + root * iy - cy);
            let diff = (vx * vx + vy * vy).sqrt() - radius;
            let p = if diff > 0.001 { (rv - radius) / diff } else { -1.0 };
            let v1 = ease(p);
            let v = if softness < 0.0 {
                p + (v1 - p) * (softness + 1.0)
            } else {
                v1 + (ease(v1) - v1) * softness
            };
            let mix = |k: usize| (a[k] + (b[k] - a[k]) * v) as i32;
            *d = Pixel::new(mix(0), mix(1), mix(2), mix(3));
        }
    }
    Ok(out.into())
}
