//! Zoom: zooms and rotates an image at its own size, tiling it, without smoothing.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{deg2rad, remap};

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let cx = remap(c.float(0) * 0.01, -1.0, 1.0, 0.0, 1.0);
    let cy = remap(c.float(1) * 0.01, -1.0, 1.0, 0.0, 1.0);
    let zoom = c.float(2) * 0.01;
    let zoom0 = (zoom * 1.75f32.ln()).exp();
    let rad = deg2rad(c.float(3));
    let (cos, sin) = (rad.cos() * zoom0, rad.sin() * zoom0);
    let mut out = Bitmap::new(src.w, src.h);
    let (w, h) = (out.w, out.h);
    let (w2, h2) = (w as f32 / 2.0, h as f32 / 2.0);
    let source = &src.px[..out.px.len()];
    for (y, row) in out.px.chunks_exact_mut(w as usize).enumerate() {
        let y0 = y as f32 - h2;
        let x0 = 0.0 - w2;
        let mut sx = cx * w as f32 + y0 * sin + x0 * cos;
        let mut sy = cy * h as f32 + y0 * cos - x0 * sin;
        for d in row {
            let u = (sx as i32).rem_euclid(w);
            let v = (sy as i32).rem_euclid(h);
            *d = source[v as usize * w as usize + u as usize];
            sx += cos;
            sy -= sin;
        }
    }
    Ok(out.into())
}
