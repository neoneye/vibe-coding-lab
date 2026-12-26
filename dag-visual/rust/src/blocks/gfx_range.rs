//! Range: maps each channel from 0..255 onto the span between two colours.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (p, q) = (c.pixel(0), c.pixel(1));
    let ramp = |x: u8, y: u8| lut(|i| lerp_clamped(i as f32 / 255.0, x as f32, y as f32) as u8);
    Ok(apply_luts(src, &ramp(p.r, q.r), &ramp(p.g, q.g), &ramp(p.b, q.b), &ramp(p.a, q.a)).into())
}
