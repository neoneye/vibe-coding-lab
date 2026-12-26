//! Dicol: grey picture of how close (or far) each pixel is from a chosen colour. Alpha is kept.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let target = c.pixel(0);
    let gamma = c.float(1) * 0.01;
    let contrast = c.float(2) * 0.01;
    let brightness = c.float(3) * 0.01;
    let far = c.item(4) != 0;

    let longest = |v: u8| {
        let v = if v > 127 { v as i32 } else { 255 - v as i32 };
        v * v
    };
    let max_distance = (longest(target.r) + longest(target.g) + longest(target.b)).max(1);
    let norm = (1.0 / (max_distance as f64).sqrt()) as f32;

    // The answer only depends on the squared distance, so each one is computed once.
    let mut table = vec![u16::MAX; 3 * 255 * 255 + 1];
    let out = map_pixels(src, |p| {
        let d0 = target.r as i32 - p.r as i32;
        let d1 = target.g as i32 - p.g as i32;
        let d2 = target.b as i32 - p.b as i32;
        let squared = (d0 * d0 + d1 * d1 + d2 * d2) as usize;
        let slot = &mut table[squared];
        if *slot == u16::MAX {
            let mut v = ((squared as f64).sqrt() * norm as f64) as f32;
            if !far {
                v = 1.0 - v;
            }
            let v = ((v.powf(gamma) - 0.5) * contrast + 0.5 + brightness) * 255.0;
            *slot = (v as i32).clamp(0, 255) as u16;
        }
        let v = *slot as u8;
        Pixel { r: v, g: v, b: v, a: p.a }
    });
    Ok(out.into())
}
