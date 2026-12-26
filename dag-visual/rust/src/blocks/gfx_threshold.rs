//! Threshold: turns colours black or white by the sum of red, green and blue, with an adjustable ramp.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let limit = (100.0 - c.float(0)) / 100.0;
    let hardness = (100.0 - c.float(1)) / 100.0;
    let width = (765.0 * hardness) as i32;
    let start = (765i32.wrapping_sub(width) as f32 * limit) as i32;
    let table: [u8; 768] = std::array::from_fn(|i| {
        let i = i as i32;
        if i <= start {
            0
        } else if i > start.saturating_add(width) {
            255
        } else {
            (i.wrapping_sub(start) as f32 / width as f32 * 255.0) as i32 as u8
        }
    });
    let out = map_pixels(src, |p| {
        let v = table[p.r as usize + p.g as usize + p.b as usize];
        Pixel { r: v, g: v, b: v, a: p.a }
    });
    Ok(out.into())
}
