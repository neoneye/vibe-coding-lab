//! Gamma: gamma correction per colour channel, then contrast and brightness.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let contrast = c.float(3) * 0.01;
    let brightness = c.float(4) * 0.01;
    let curve = |gamma: f32| {
        lut(|i| {
            let v = (i as f32 / 255.0).powf(gamma);
            let v = (v - 0.5) * contrast + 0.5 + brightness;
            (v.clamp(0.0, 1.0) * 255.0) as u8
        })
    };
    let r = curve(c.float(0) * 0.01);
    let g = curve(c.float(1) * 0.01);
    let b = curve(c.float(2) * 0.01);
    let a = lut(|i| i as u8);
    Ok(apply_luts(src, &r, &g, &b, &a).into())
}
