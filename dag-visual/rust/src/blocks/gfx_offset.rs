//! Offset: shifts an image with wrap-around, to move the seams of a tiling texture.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (src.w, src.h);
    let left = ((w as f32 * (c.float(0) * 0.01)) as i32).clamp(0, w);
    let top = ((h as f32 * (c.float(1) * 0.01)) as i32).clamp(0, h);
    let (right, bottom) = (w - left, h - top);
    let mut out = Bitmap::new(w, h);
    copy_rect(&mut out, 0, 0, src, right, bottom, left, top);
    copy_rect(&mut out, left, 0, src, 0, bottom, right, top);
    copy_rect(&mut out, 0, top, src, right, 0, left, bottom);
    copy_rect(&mut out, left, top, src, 0, 0, right, bottom);
    Ok(out.into())
}
