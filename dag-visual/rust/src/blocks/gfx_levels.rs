//! Levels: what counts as black, middle and white, for all colours or for one channel.
use super::gfx_bias::color_tools::{apply_luts, lut};
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let channel = c.item(0);
    let (black, white) = (c.float(1) * 0.01, c.float(2) * 0.01);
    // Equal ends make a hard step.
    let range = if (white - black).abs() < 0.004 { 0.004 } else { white - black };
    let gamma = 2f32.powf(-c.float(3) * 0.02);
    let (low, high) = (c.float(4) * 0.01, c.float(5) * 0.01);
    let curve = lut(|i| {
        let t = ((i as f32 / 255.0 - black) / range).clamp(0.0, 1.0).powf(gamma);
        byte((low + (high - low) * t).clamp(0.0, 1.0) * 255.0)
    });
    let same = lut(|i| i as u8);
    let pick = |n: usize| if channel == n || (channel == 0 && n < 4) { &curve } else { &same };
    Ok(apply_luts(src, pick(1), pick(2), pick(3), pick(4)).into())
}
