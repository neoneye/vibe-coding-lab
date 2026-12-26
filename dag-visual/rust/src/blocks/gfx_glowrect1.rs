//! Glow Rect1: a rectangle with soft edges; the padding is added around the given size.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let padding = c.int(2);
    let side = |i: usize| c.int(i).saturating_add(padding.saturating_mul(2)).clamp(4, MAX_SIZE);
    let mut out = Bitmap::new(side(0), side(1));
    super::gfx_glowrect::render(&mut out, padding, c.float(3), c.pixel(4), c.pixel(5));
    Ok(out.into())
}
