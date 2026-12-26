//! Shear: slants an image sideways and up or down, tiling it at the edges.
use crate::blocks::gfx_transform::sample::{Sampler, TILE};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let shearx = remap(c.float(0), -100.0, 100.0, -2.0, 2.0);
    let sheary = remap(c.float(1), -100.0, 100.0, -2.0, 2.0);
    let s = Sampler::new(src, 0);
    let mut out = Bitmap::new(src.w, src.h);
    let (w2, h2) = (out.w as f32 / 2.0, out.h as f32 / 2.0);
    let w = out.w as usize;
    for (y, row) in out.px.chunks_exact_mut(w).enumerate() {
        let dy = y as f32 - h2;
        let skew = dy * shearx;
        for (x, d) in row.iter_mut().enumerate() {
            let dx = x as f32 - w2;
            let u = dx + skew + w2;
            let v = dx * sheary + dy + h2;
            *d = s.bilinear::<TILE>(u, v);
        }
    }
    Ok(out.into())
}
