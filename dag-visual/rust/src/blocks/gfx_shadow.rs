//! Shadow: puts the picture on a plain background, with a soft shadow below the parts that aren't transparent.
use crate::buffer::Bitmap;
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let mut out = Bitmap::filled(src.w, src.h, c.pixel(0));
    draw_with_shadow(&mut out, src, 0, 0, Some(&shadow_params(c, 2, 1)));
    Ok(out.into())
}

/// A shadow from the parameters blur, direction and distance, in that order from `first`.
pub fn shadow_params(c: &Ctx, first: usize, color: usize) -> Shadow {
    let angle = (c.float(first + 1) as f64).to_radians();
    let distance = c.float(first + 2) as f64;
    Shadow { dx: angle.cos() * distance, dy: angle.sin() * distance, blur: c.float(first) as f64, color: rgba(c.pixel(color)) }
}
