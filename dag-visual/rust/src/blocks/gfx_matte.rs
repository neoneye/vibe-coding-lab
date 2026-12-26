//! Matte: multiplies or divides red, green and blue by the alpha channel.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let mode = c.item(0);
    if mode > 3 {
        return Ok(src.clone().into());
    }
    let divide = mode >= 2;
    let at_zero = if mode % 2 == 1 { 1.0f32 } else { 0.0 };

    // table[alpha][value]
    let mut table = vec![[0u8; 256]; 256];
    for (alpha, row) in table.iter_mut().enumerate() {
        let unit = alpha as f32 / 255.0;
        let scale = if alpha == 0 { at_zero } else if divide { 1.0 / unit } else { unit };
        for (v, out) in row.iter_mut().enumerate() {
            *out = ((v as f32 * scale) as i32).clamp(0, 255) as u8;
        }
    }
    let out = map_pixels(src, |p| {
        let row = &table[p.a as usize];
        Pixel { r: row[p.r as usize], g: row[p.g as usize], b: row[p.b as usize], a: p.a }
    });
    Ok(out.into())
}
