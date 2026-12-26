//! RGB Cycle: runs red, green and blue through a cosine wave, like old-school colour cycling.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let wave = |begin: f32, end: f32| {
        lut(|i| {
            let angle = lerp_clamped(i as f32 / 256.0, begin, end) * PI + PI;
            remap(angle.cos(), -1.0, 1.0, 0.0, 255.0) as i32 as u8
        })
    };
    let r = wave(c.float(0), c.float(1));
    let g = wave(c.float(2), c.float(3));
    let b = wave(c.float(4), c.float(5));
    let a = lut(|i| i as u8);
    Ok(apply_luts(src, &r, &g, &b, &a).into())
}
