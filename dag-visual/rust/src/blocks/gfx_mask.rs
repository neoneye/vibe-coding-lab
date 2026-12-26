//! Mask: crossfades between the first and the second input by the red channel of the third.
//! The result has no alpha.
use super::gfx_bias::color_tools::same_size;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(3, 3)?;
    same_size(c, &inputs)?;
    let (a, b, mask) = (inputs[0], inputs[1], inputs[2]);
    let unit: [f32; 256] = std::array::from_fn(|i| i as f32 / 255.0);
    let px = a
        .px
        .iter()
        .zip(&b.px)
        .zip(&mask.px)
        .map(|((pa, pb), pm)| {
            let t = unit[pm.r as usize];
            let mix = |x: u8, y: u8| {
                let (x, y) = (unit[x as usize], unit[y as usize]);
                let v = if pm.r == 255 { y } else { x + (y - x) * t };
                (v * 255.0) as i32 as u8
            };
            Pixel { r: mix(pa.r, pb.r), g: mix(pa.g, pb.g), b: mix(pa.b, pb.b), a: 0 }
        })
        .collect();
    Ok(Bitmap { w: a.w, h: a.h, px }.into())
}
