//! Render Path2: draws a vector path stretched to the whole picture. The lines keep their width in pixels.
use super::gfx_rasterize::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (path, mut out) = inputs(c, c.int(0), c.int(1), 2)?;
    let span = |size: i32| if size < 10 { (-5.0, 10.0) } else { (0.0, size as f32) };
    let ((x, w), (y, h)) = (span(out.w), span(out.h));
    draw(&mut out, path, &View { x, y, w, h, stroke_scale: 1.0 }, &Look::from_params(c, 4, 3));
    Ok(out.into())
}
