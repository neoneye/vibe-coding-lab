//! Fractal: the Mandelbrot set and its relatives, placed by centre, zoom and rotation.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let kind = c.item(2);
    // The middle is where the set lies when the sliders are at 0. Fine sliders move less when zoomed in.
    let zoom = 2f64.powf(c.float(7) as f64 * 0.4);
    let middle = if kind == 1 { 0.0 } else { -0.6 };
    let (cx, cy) = (middle + c.float(3) as f64 * 0.02 + c.float(5) as f64 * 0.02 / zoom, -(c.float(4) as f64 * 0.02 + c.float(6) as f64 * 0.02 / zoom));
    let (sin, cos) = (c.float(8) as f64).to_radians().sin_cos();
    let julia = (c.float(9) as f64 * 0.01, c.float(10) as f64 * 0.01);
    let limit = c.int(11).clamp(1, 5000);
    let bands = c.float(12) * 0.01;
    let shift = c.float(13) * 0.01;
    let (one, two, inner) = (color(c, 14), color(c, 15), c.pixel(16));
    let ramp: Vec<Pixel> = (0..1024).map(|i| unpremultiply(blend(one, two, (1.0 - (i as f32 / 1024.0 * std::f32::consts::TAU).cos()) * 0.5))).collect();
    let scale = 2.6 / zoom / w.min(h) as f64;
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, px) in out.row_mut(y).iter_mut().enumerate() {
            let (u, v) = ((x as f64 + 0.5 - w as f64 * 0.5) * scale, (y as f64 + 0.5 - h as f64 * 0.5) * scale);
            let (pr, pi) = (cx + u * cos - v * sin, cy + u * sin + v * cos);
            let (mut a, mut b, cr, ci) = if kind == 1 { (pr, pi, julia.0, julia.1) } else { (0.0, 0.0, pr, pi) };
            if kind == 0 {
                // The two largest parts of the set need no counting.
                let q = (pr - 0.25) * (pr - 0.25) + pi * pi;
                if q * (q + pr - 0.25) <= 0.25 * pi * pi || (pr + 1.0) * (pr + 1.0) + pi * pi <= 0.0625 {
                    *px = inner;
                    continue;
                }
            }
            let mut n = 0;
            let (mut aa, mut bb) = (a * a, b * b);
            while n < limit && aa + bb < 256.0 {
                let ab = 2.0 * a * b;
                b = match kind {
                    2 => ab.abs() + ci,
                    3 => ci - ab,
                    _ => ab + ci,
                };
                a = aa - bb + cr;
                aa = a * a;
                bb = b * b;
                n += 1;
            }
            *px = if aa + bb < 256.0 {
                inner
            } else {
                // A fraction between two counts, so that the colours have no edges.
                let m = n as f32 + 1.0 - ((aa + bb).ln() as f32 / 256f32.ln()).log2();
                let t = (m.max(0.0) + 1.0).ln() * bands + shift;
                ramp[((t - t.floor()) * 1024.0) as usize & 1023]
            };
        }
    }
    Ok(out.into())
}
