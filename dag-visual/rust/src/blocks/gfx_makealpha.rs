//! Make Alpha: replaces the alpha channel with something made from red, green and blue.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let out = match c.item(0) {
        0 => map_pixels(src, |p| Pixel { a: ((p.r as u32 + p.g as u32 + p.b as u32) / 3) as u8, ..p }),
        1 => map_pixels(src, |p| Pixel { a: p.r.max(p.g).max(p.b), ..p }),
        2 => map_pixels(src, |p| Pixel { a: if p.r | p.g | p.b != 0 { 255 } else { 0 }, ..p }),
        3 => map_pixels(src, |p| Pixel { a: 255, ..p }),
        4 => map_pixels(src, |p| Pixel { a: 0, ..p }),
        _ => src.clone(),
    };
    Ok(out.into())
}
