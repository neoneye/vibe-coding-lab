//! Clamp: limits each channel to the span between two colours, optionally stretching it towards black and white.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (p, q) = (c.pixel(0), c.pixel(1));
    let dark = c.float(2) * 0.01;
    let bright = c.float(3) * 0.01;
    let curve = |from: u8, to: u8| {
        let low = lerp_clamped(dark, from as f32, 0.0);
        let high = lerp_clamped(bright, to as f32, 255.0);
        lut(|i| {
            if to <= from {
                return (low as i32).clamp(0, 255) as u8;
            }
            let v = (i as u8).clamp(from, to);
            (remap(v as f32, from as f32, to as f32, low, high) as i32).clamp(0, 255) as u8
        })
    };
    Ok(apply_luts(src, &curve(p.r, q.r), &curve(p.g, q.g), &curve(p.b, q.b), &curve(p.a, q.a)).into())
}
