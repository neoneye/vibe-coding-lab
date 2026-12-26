//! Solarize: inverts part of each channel's range, above or below a chosen colour.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;
use crate::mathx::remap;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let color = c.pixel(0);
    let below = c.item(1) != 0;
    let curve = |limit: u8| {
        lut(|i| {
            let i = i as i32;
            let limit = limit as i32;
            let from = if limit > i { 0 } else { 255 };
            if from == limit {
                return if below { 255 - i } else { i } as u8;
            }
            let (to0, to1) = if below { (255.0, 0.0) } else { (0.0, 255.0) };
            (remap(i as f32, from as f32, limit as f32, to0, to1) as i32).clamp(0, 255) as u8
        })
    };
    Ok(apply_luts(src, &curve(color.r), &curve(color.g), &curve(color.b), &curve(color.a)).into())
}
