//! Border: draws a frame with round corners along the edge of a picture. Without an input it makes a new picture.
use super::gfx_box::paint;
use crate::buffer::{Bitmap, Pixel};
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let mut out = match c.bitmaps(0, 1)?.first() {
        Some(b) => (*b).clone(),
        None => Bitmap::filled(c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE), Pixel::new(255, 255, 255, 255)),
    };
    let line_width = c.float(3).clamp(0.0, 40.0) as f64;
    let padding = c.int(7) as f64 + line_width * 0.5;
    let mut shape = Outline::new();
    shape.round_rect(padding, padding, out.w as f64 - 2.0 * padding, out.h as f64 - 2.0 * padding, c.float(2) as f64, 15);
    paint(&mut out, &shape, line_width, rgba(c.pixel(4)), rgba(c.pixel(5)), rgba(c.pixel(6)));
    Ok(out.into())
}
